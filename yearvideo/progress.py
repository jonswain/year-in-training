"""Did they get faster? Compares like with like, and only says yes when the trend is clear."""

from __future__ import annotations

import pandas as pd

from .sports import FAMILIES

MON = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
# sport -> shortest session that counts (km), metres per pace unit (None for km/h), and how to say the unit
KINDS = {"run": (3, 1000, "km"), "ride": (10, None, "km/h"), "swim": (0.5, 100, "100 m"), "erg": (2, 500, "500 m"), "water": (3, 500, "500 m"), "hike": (3, 1000, "km")}
AUTO = ["run", "ride", "swim", "erg"]  # tide, wind and terrain decide the others, so those are only used when asked for


def clock(seconds: float) -> str:
    s = round(seconds)
    return f"{s // 60}:{s % 60:02d}"


def one(m: pd.DataFrame, sport: str, match: str | None, asked: bool) -> dict | bool | None:
    """The improvement, False if there wasn't a clear one, or None if there are too few sessions to tell."""
    shortest, unit, per = KINDS[sport]
    g = m[(m["sport"] == sport) & (m["km"] >= shortest) & (m["h"] >= 0.1)]
    if match:
        g = g[g["name"].str.contains(match, case=False, regex=False)]
    elif len(g) and sport != "erg":
        g = g[~g["virtual"]]
        g = g[g["type"] == g["type"].mode().iloc[0]] if len(g) else g  # not trail runs against road runs
    g = g.assign(v=g["km"] / g["h"])
    g = g[g["v"].between(g["v"].median() * 0.6, g["v"].median() * 1.6)]
    months = g.groupby(g["date"].dt.month).agg(km=("km", "sum"), h=("h", "sum"), n=("km", "size"))
    months = months[months["n"] >= (1 if match else 3)]
    if len(months) < (2 if asked else 4) or len(g) < (4 if asked else 15):
        return None
    k = 2 if len(months) >= 4 else 1
    a, b = months.iloc[:k].sum(), months.iloc[-k:].sum()
    va, vb = a["km"] / a["h"], b["km"] / b["h"]
    gain, trend = vb / va - 1, g["date"].rank().corr(g["v"].rank())
    shorter = (b["km"] / b["n"]) / (a["km"] / a["n"])
    if gain < 0.005 or (not asked and (gain < 0.03 or trend < 0.25 or shorter < 0.7)):
        return False

    def span(part: pd.DataFrame) -> str:
        return MON[part.index[0] - 1] + (f" and {MON[part.index[-1] - 1]}" if len(part) > 1 else "")

    fam = FAMILIES[sport]
    if unit:
        ta, tb = (clock(3600 / v * unit / 1000) for v in (va, vb))
        saved = round(3600 / va * unit / 1000) - round(3600 / vb * unit / 1000)
        if saved < 1:
            return False
        big, rest, unit_text = f"{saved} second{'s' if saved != 1 else ''}", f"faster per {per}.", f"per {per}"
        sub = f"Average {fam.one} pace: {ta} per {per} in {span(months.iloc[:k])}, {tb} in {span(months.iloc[-k:])}."
    else:
        big, rest, unit_text = f"{vb - va:.1f} km/h", "faster.", "km/h"
        ta, tb = f"{va:.1f}", f"{vb:.1f}"
        sub = f"Average {fam.one} speed: {ta} km/h in {span(months.iloc[:k])}, {tb} in {span(months.iloc[-k:])}."
    note = f"{fam.big.lower()} {gain * 100:.0f}% faster, {ta} to {tb}" + (f", though sessions got {100 - shorter * 100:.0f}% shorter" if shorter < 0.9 else "")
    return {"sport": sport, "big": big, "rest": rest, "sub": sub, "foot": f"Each dot is a {fam.one}" + (f" with “{match}” in its name" if match else "") + ". Higher is faster",
            "points": [{"d": f"{d:%Y-%m-%d}", "v": round(float(v), 3)} for d, v in zip(g["date"], g["v"])],
            "months": [{"m": int(i), "v": float(r.km / r.h), "t": clock(3600 / (r.km / r.h) * unit / 1000) if unit else f"{r.km / r.h:.1f}"} for i, r in zip(months.index, months.itertuples())],
            "name": fam.big, "change": f"{big} {rest[:-1]}", "values": f"{ta} to {tb} {unit_text}", "gain": float(gain), "hours": float(g["h"].sum()), "note": note}


NUMBER = {2: "two", 3: "three", 4: "four"}


def progress(m: pd.DataFrame, cfg: dict) -> dict | None:
    """Every sport that clearly improved, most hours first: one large chart, or a small one each."""
    want = cfg.get("progress") or {}
    asked = want.get("sport", AUTO)
    tried = [one(m, s, want.get("match"), bool(want)) for s in ([asked] if isinstance(asked, str) else asked)]
    charts = sorted((p for p in tried if p), key=lambda p: -p["hours"])
    if not charts:
        return None
    out = {"charts": charts, "gain": max(p["gain"] for p in charts), "note": "; ".join(p["note"] for p in charts)}
    if len(charts) == 1:
        return out | {k: charts[0][k] for k in ("big", "rest", "sub", "foot")}
    n, of = len(charts), sum(p is not None for p in tried)
    if n < of:
        big, rest = f"Faster at {NUMBER[n]}", f"out of {NUMBER[of]}."
    else:
        big, rest = "Faster", "at both." if n == 2 else f"at all {NUMBER[n]}."
    return out | {"big": big, "rest": rest, "sub": "Average speed, start of the year to the end.", "foot": "Each dot is a session. Higher is faster"}
