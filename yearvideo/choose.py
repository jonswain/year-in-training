"""Turn the session table and settings into the video's data file: colours, wording, and which scenes have enough data."""

from __future__ import annotations

import datetime as dt
import re
from pathlib import Path

import pandas as pd

from . import colours, geo, history, pick, sessions, stats
from .athlete import athlete
from .paths import UserError
from .pick import ORDER
from .progress import progress
from .sports import FAMILIES, HUES
from .stats import day_str
from .tracks import svg, trim

REST = "rest"
WATERMARK = "Make your own: github.com/jonswain/year-in-training"



def n0(x: float) -> str:
    return f"{x:,.0f}"


def km_text(x: float) -> str:
    return f"{x:,.0f}" if x >= 20 else f"{x:,.1f}"


def hm(h: float) -> str:
    mins = round(h * 60)
    return f"{mins // 60} h {mins % 60:02d} min" if mins >= 60 else f"{mins} min"


def join(words: list[str]) -> str:
    return words[0] if len(words) == 1 else ", ".join(words[:-1]) + " and " + words[-1]


def plural(n: int, one: str, many: str | None = None) -> str:
    return f"{n:,} {one if n == 1 else many or one + 's'}"


def colour_groups(m: pd.DataFrame) -> tuple[list[dict], dict[str, str]]:
    """Up to five colours: the top sports by hours, with any beyond that sharing the last one."""
    fams = list(m.groupby("sport")["h"].sum().sort_values(ascending=False).index)
    alone = fams if len(fams) <= 5 else fams[:4]
    rest = fams[len(alone):]
    cats, free = [], list(HUES)
    if rest:  # gold is kept for the shared group
        free.remove(HUES[-1])
    for f in alone:
        hue = FAMILIES[f].hue if FAMILIES[f].hue in free else free[0]
        free.remove(hue)
        cats.append({"id": f, "label": FAMILIES[f].label, "color": hue})
    if rest:
        cats.append({"id": REST, "label": "On foot" if set(rest) <= {"run", "hike"} else "Other", "color": HUES[-1]})
    return cats, {f: f if f in alone else REST for f in fams}


def sport_names(m: pd.DataFrame, of: pd.DataFrame | None = None) -> pd.Series:
    """Each session's sport as a headline, with rowing on the water and on the erg counted together if `m` has both.
    `of` names another table's sessions the same way."""
    both = {"water", "erg"} <= set(m["sport"])
    return (m if of is None else of)["sport"].map(lambda s: "Rowing" if both and s in ("water", "erg") else FAMILIES[s].big)


def sport_split(m: pd.DataFrame) -> list[dict]:
    """Share of hours by sport, with rowing on the water and on the erg counted together."""
    name = sport_names(m)
    g = m.groupby(name).agg(h=("h", "sum"), n=("id", "size")).sort_values("h", ascending=False)
    return [{"name": k, "h": float(r.h), "n": int(r.n), "pct": float(r.h / m["h"].sum() * 100)} for k, r in zip(g.index, g.itertuples())]


def top_sports(m: pd.DataFrame, last: pd.DataFrame | None, year: int) -> list[dict]:
    """Up to five sports by the number of days done, as Strava ranks them: distance if most sessions have one, else hours,
    and the gain on the same weeks last year."""
    name = sport_names(m)
    before = sport_names(m, last) if last is not None else None
    out = []
    for n, g in m.groupby(name):
        use_km = (g["km"] > 0).mean() > 0.6 and g["km"].sum() >= 1
        col = "km" if use_km else "h"
        v = float(g[col].sum())
        old = last[before == n] if last is not None else None
        then = None if old is None or (use_km and len(old) and not history.fair_km(old, g)) else float(old[col].sum())
        change = "New" if old is not None and old.empty and g["date"].nunique() >= 5 else history.gain(v, then, year - 1)
        out.append({"name": n, "cat": g.groupby("cat")["h"].sum().idxmax(), "days": int(g["date"].nunique()), "h": float(g["h"].sum()),
                    "value": v, "unit": "km" if use_km else "hours", "dp": 0 if v >= 20 else 1, "change": change})
    out.sort(key=lambda r: (-r["days"], -r["h"]))
    return [{k: v for k, v in r.items() if k != "h"} for r in out[:5]]


def sectors(m: pd.DataFrame, cats: list[dict]) -> list[dict]:
    """Donut slices, kept next to others of their colour. Sports under 4% of hours share a slice."""
    out, total = [], m["h"].sum()
    for c in cats:
        g = m[m["cat"] == c["id"]].groupby("sport")["h"].sum().sort_values(ascending=False)
        big = [s for s in g.index if g[s] / total >= 0.04 or len(g) == 1]
        small = [s for s in g.index if s not in big]
        out += [{"name": FAMILIES[s].label, "c": c["id"], "s": [s]} for s in big]
        if small:
            out.append({"name": FAMILIES[small[0]].label if len(small) == 1 else "Other", "c": c["id"], "s": small})
    return out


def tiles(m: pd.DataFrame, cats: list[dict], core: dict, race_days: int) -> list[dict]:
    out = []
    for c in cats:
        g = m[m["cat"] == c["id"]]
        fam = FAMILIES.get(c["id"])
        k = f"{c['label']} · {plural(len(g), fam.one if fam and len(fam.one) < 8 else 'session', fam.many if fam and len(fam.many) < 9 else 'sessions')}"
        # distance only means something if most of the sessions have one
        use_km = (g["km"] > 0).mean() > 0.6 and g["km"].sum() >= 1
        v = float(g["km"].sum() if use_km else g["h"].sum())
        out.append({"c": c["id"], "k": k, "v": v, "u": "km" if use_km else "hours", "dp": 0 if v >= 20 else 1})
    spare = [{"c": None, "k": "Race days", "v": race_days, "u": "day" if race_days == 1 else "days", "dp": 0, "ring": True}] if race_days else []
    spare += [{"c": None, "k": "Active days", "v": core["activeDays"], "u": "days", "dp": 0}, {"c": None, "k": "Average week", "v": core["hours"] / (core["days"] / 7), "u": "hours", "dp": 1},
              {"c": None, "k": "Longest daily streak", "v": core["streak"]["days"], "u": "days", "dp": 0}]
    return (out + spare)[: 4 if len(out) <= 4 else 6]


def countries(m: pd.DataFrame, cfg: dict) -> list[dict]:
    out: dict[str, dict] = {}
    for zone, g in m.groupby("zone"):
        c = geo.country_of(zone)
        if not c:
            continue
        s = out.setdefault(c["code"], {"name": c["name"], "iso": c["iso"], "zone_at": c["at"], "first": "9999", "h": 0.0, "n": 0, "pts": []})
        s["first"] = min(s["first"], day_str(g["date"].min()))
        s["h"] += float(g["h"].sum())
        s["n"] += len(g)
        s["pts"] += list(g[["lat", "lon"]].dropna().itertuples(index=False, name=None))
    for s in out.values():
        pts, at = pd.DataFrame(s.pop("pts"), columns=["lat", "lon"]), s.pop("zone_at")
        lat, lon = (pts["lat"].median(), pts["lon"].median()) if len(pts) else at
        s["at"] = [round(float(lon)), round(float(lat))]  # whole degrees: enough to point the globe, not to find anyone
    return sorted(out.values(), key=lambda s: s["first"])


def home_turf(m: pd.DataFrame, cfg: dict) -> dict | None:
    want = cfg.get("home_turf", {})
    sport = want.get("sport", "water")
    g = m[(m["sport"] == sport) & m["track"].map(lambda t: len(t) > 1)]
    if len(g) < 8:
        return None
    starts = list(zip(g["lat"], g["lon"]))
    near = max(([geo.km_between(s, t) < 5 for t in starts] for s in dict.fromkeys((round(a, 2), round(b, 2)) for a, b in starts)), key=sum)
    g = g[near]
    if len(g) < 8:
        return None
    # a boathouse is public; a front door isn't
    shape = svg([trim(t, 0 if sport == "water" else 0.5) for t in g["track"]])
    if not shape:
        return None
    total = float(m.loc[m["sport"] == sport, "km"].sum())
    fam = FAMILIES[sport]
    return {**shape, "sessions": len(g), "km": float(g["km"].sum()), "on": want.get("name") or ("on home water" if sport == "water" else "close to home"),
            "eyebrow": "Home water" if sport == "water" else "Home turf", "sub": f"{fam.many if len(fam.many) < 9 else 'sessions'} on one stretch",
            "foot": f"{n0(total)} km {fam.did} in total"}


def longest(m: pd.DataFrame) -> list[dict]:
    fams = m[m["km"] > 0].groupby("sport").agg(km=("km", "sum"), n=("id", "size"), h=("h", "sum")).sort_values("h", ascending=False)
    out = []
    for s in [s for s in fams.index if fams.loc[s, "n"] >= 3 and s not in ("gym", "ball", "other", "climb")][:3]:
        r = m.loc[m[m["sport"] == s]["km"].idxmax()]
        one = "walk" if s == "hike" and "walk" in str(r["type"]).lower() else FAMILIES[s].one
        out.append({"name": f"Longest {one}", "value": f"{r['km']:.1f} km", "detail": hm(r["h"]), "date": day_str(r["date"])})
    return out


def race_list(cfg: dict, m: pd.DataFrame) -> tuple[list[dict], set[str]]:
    trained = {day_str(d) for d in m["date"]}
    days: set[str] = set()
    events = []
    for e in cfg["events"]:
        if not (str(cfg["year"]) == e["from"][:4]):
            raise UserError(f"config.toml: {e['name']} is not in {cfg['year']}")
        dated = {r["date"] for r in e["races"] if r.get("date")}
        # a one-day event counts even if nothing was recorded; over several days, count the ones with a session
        days |= dated or ({e["from"]} if e["from"] == e["to"] else {d for d in trained if e["from"] <= d <= e["to"]})
        events.append({"name": e["name"], "from": e["from"], "to": e["to"],
                       "races": [{"label": str(r["label"]), "place": r.get("place"), "time": str(r["time"]) if r.get("time") else None} for r in e["races"]]})
    return events, days


def switch(m: pd.DataFrame, cfg: dict) -> dict | None:
    s = cfg.get("switch")
    if not s:
        return None
    after, new, old = m["date"] >= s["date"], m["sport"].isin(s["to"]), m["sport"].isin(s["from"])
    a, b = FAMILIES[s["from"][0]], FAMILIES[s["to"][0]]
    if {*s["from"], *s["to"]} <= {"water", "erg"}:
        names = [a.label, b.label]
    else:
        names = ["Rowing" if set(x) == {"water", "erg"} else f.big for x, f in ((s["from"], a), (s["to"], b))]
    names = s.get("names") or names
    return {"date": s["date"], "from": s["from"], "to": s["to"], "fromName": names[0], "toName": names[1], "notes": s["notes"],
            "lines": s.get("lines") or [f"From {a.big.lower()}", f"to {b.big.lower()}."],
            "stats": [[int((after & new).sum()), "", b.many], [float(m.loc[after & new, "km"].sum()), "km", b.did], [int((after & old).sum()), "", a.many if (after & old).sum() != 1 else a.one]]}


def finale(core: dict, events: list[dict], places: list[dict], longest_: list[dict], last: dict | None = None) -> list[list]:
    """Up to eight figures. With last year to compare, a gain on it is a fifth item."""
    races = [r for e in events for r in e["races"]]
    wins = sum(r["place"] == 1 for r in races)
    v, s, peaks = core["vert"], core["streak"], core["peaks"]

    def up(now: float, key: str) -> list[str]:
        g = history.gain(now, last[key], last["year"]) if last else None
        return [g] if g else []

    options = [
        (True, [core["hours"], 0, "hours", "of training", *up(core["hours"], "hours")]),
        (True, [core["sessions"], 0, "sessions", f"on {core['activeDays']} days", *up(core["sessions"], "sessions")]),
        (core["distance"]["km"] >= 50, [core["distance"]["km"], 0, "km", "covered", *up(core["distance"]["km"], "km")]),
        (v["everests"] >= 0.3, [v["everests"], 2, "Everests", "climbed", *up(v["m"], "up")]),
        (s["weeks"] >= 4, [s["weeks"], 0, "weeks", "in a row"]),
        (bool(peaks) and peaks[0]["m"] >= 500, [peaks[0]["m"] if peaks else 0, 0, "m", "highest point"]),
        (True, [core["bigWeek"]["h"], 1, "hours", "biggest week"]),
        (bool(races), [wins, 0, "win" if wins == 1 else "wins", f"from {plural(len(races), 'race')}"] if wins else [len(races), 0, "race" if len(races) == 1 else "races", f"at {plural(len(events), 'event')}"]),
        (len(places) > 1, [len(places), 0, "countries", "trained in"]),
        (True, [core["bigDay"]["h"], 1, "hours", "biggest day"]),
        (bool(longest_), [float(longest_[0]["value"].split()[0]) if longest_ else 0, 1, "km", longest_[0]["name"].lower() if longest_ else ""]),
        (s["days"] > 1, [s["days"], 0, "days", "longest daily streak"]),
        (True, [core["hours"] / (core["days"] / 7), 1, "hours", "average week"]),
    ]
    good = [o for ok, o in options if ok][:8]
    return good[: len(good) // 2 * 2]


def own_bars(person: Path, scene: str) -> int:
    found = re.search(r"export const bars\s*=\s*(\d+)", (person / "scenes" / f"{scene}.tsx").read_text(encoding="utf-8"))
    return int(found[1]) if found else 3


def build(person: Path, cfg: dict, today: dt.date | None = None) -> tuple[dict, dict[str, str], dict[str, str]]:
    """The data file, the reason for each scene left out, and what is notable about each scene (and, under "colours", any warnings)."""
    m = sessions.load(person, cfg)
    start, end = stats.date_range(m, cfg, today)
    cats, group = colour_groups(m)
    m["cat"] = m["sport"].map(group)
    events, race_days = race_list(cfg, m)
    core = stats.core(m, start, end, [c["id"] for c in cats], race_days, cfg["places"])
    old = sessions.earlier(person, cfg)
    last_g = history.last_span(old, start, end)
    core["streak"] = history.carry(core["streak"], old, start)
    before = {"last": history.summary(last_g, start, end, m), "lifetime": history.lifetime(old, m)} if old is not None else None
    tops = top_sports(m, last_g, cfg["year"])
    split, places, long_ = sport_split(m), countries(m, cfg), longest(m)
    turf, sw, faster = home_turf(m, cfg), switch(m, cfg), progress(m, cfg)
    kind = athlete(m)
    palette, says = colours.scheme(cfg["colours"], cats)
    km, vert, peaks = core["distance"]["km"], core["vert"], core["peaks"]

    home = cfg["home"]
    via = geo.furthest_reached(home["at"], km)
    by_km = m[m["km"] > 0].groupby("sport")["km"].sum().sort_values(ascending=False)
    moved = [s for s in by_km.index if by_km[s] >= 0.01 * km and FAMILIES[s].did not in ("lifted", "played", "moved")][:5]
    done = join([FAMILIES[s].did for s in moved]).capitalize() + "." if moved else ""
    hrs = m.groupby("sport")["h"].sum()
    top = split[0]
    nth = f"{n0(top['h'])} hours" + (f": {n0(hrs['water'])} on the water and {n0(hrs['erg'])} on the erg." if top["name"] == "Rowing" and "erg" in hrs else f" over {plural(top['n'], 'session')}.")
    races = [r for e in events for r in e["races"]]
    foot = [plural(len(events), "event"), plural(len(races), "race")] if races else []
    foot += [plural(len(places), "country", "countries")] if len(places) > 1 else []
    foot += [f"{core['hours'] / (core['days'] / 7):.1f} hours a week"] if len(foot) < 3 else []

    why = {  # scene -> reason it can't be made
        "distance": None if km >= 100 else f"only {km:.0f} km of distance",
        "places": None if len(places) > 1 else "all in one country (or no GPS and no [[trips]])",
        "sport": None if len(split) > 1 else "only one sport",
        "streak": None if core["streak"]["weeks"] >= 3 else "no run of three weeks or more",
        "top-sports": None if len(tops) > 1 else "only one sport",
        "lifetime": None if before and before["lifetime"] else "needs a Strava export with at least 20 sessions from earlier years" if cfg["source"] == "strava" or cfg.get("strava_folder") else "needs a Strava export (strava_folder)",
        "athlete-type": None if kind else "fewer than 20 sessions",
        "vertical": None if vert["m"] >= 1000 else f"only {vert['m']:.0f} m of climbing",
        "highest": None if peaks and peaks[0]["m"] >= 500 else "nothing above 500 m",
        "months": None if len(core["months"]) >= 3 else "fewer than three months",
        "home-turf": None if turf else "needs eight GPS sessions from one place; only automatic for rowing (see [home_turf])",
        "races": None if races else "no [[events]] in config.toml",
        "progress": None if faster else "no clear improvement in pace or speed, or too few sessions to tell",
        "switch": None if sw else "no [switch] in config.toml",
        "best": None if cfg["bests"] else "no [[bests]] in config.toml",
        "longest": None if long_ else "no sport with distances",
    }
    left_out = {s: r for s, r in why.items() if r}
    want = cfg.get("scenes", {})
    own = sorted(p.stem for p in (person / "scenes").glob("*.tsx"))  # extra scenes made for this person
    if clash := set(own) & set(ORDER):
        raise UserError(f"scenes/{min(clash)}.tsx has the name of a built-in scene. Rename it, and skip the built-in one if it replaces it")
    everything = [*ORDER[:-1], *own, ORDER[-1]]
    unknown = [s for s in [*want.get("skip", []), *want.get("order", []), *want.get("keep", []), *cfg["captions"]] if s not in everything]
    if unknown:
        raise UserError(f"config.toml: unknown scene {', '.join(unknown)}. Choose from {', '.join(everything)}")
    bars = dict(pick.BARS)
    for s in own:
        bars[s] = own_bars(person, s)
    bests = [{"name": b["name"], "value": str(b["value"]), "detail": b.get("detail", ""), "date": b["date"]} for b in cfg["bests"]]
    score = pick.scores({**core, "sports": split, "places": places, "homeTurf": turf, "progress": faster, "athlete": kind, "topSports": tops, "before": before}, m)
    notes = {s: pick.ALWAYS.get(s) or (score[s][1] if s in score else "made for you") for s in everything}
    possible = [s for s in everything if s not in left_out and s not in want.get("skip", [])]
    if want.get("order"):  # agreed with the person, so nothing is trimmed
        order = [s for s in want["order"] if s in possible]
    else:
        order = pick.choose(possible, score, bars, want.get("seconds", pick.SECONDS), [*want.get("keep", []), *(["progress"] if cfg.get("progress") else [])])
    for s in everything:
        if s not in order and s not in left_out:
            left_out[s] = ("skipped in config.toml" if s in want.get("skip", []) else "not in your order" if want.get("order") else "didn't make the cut") + f" ({notes[s]})"
    if not order:
        raise UserError("config.toml: no scenes left to show")

    data = {
        "profile": {
            "title": cfg["title"], "captions": cfg["captions"], "colours": palette, "watermark": WATERMARK if cfg["watermark"] else "", "cats": cats, "scenes": order, "bars": {s: bars[s] for s in order}, "sectors": sectors(m, cats), "tiles": tiles(m, cats, core, len(race_days)),
            "yearFoot": " · ".join(foot), "distanceSub": f"{home['city']} to {via[0]}, and a bit more." if via and via[1] > 0.93 * km else done,
            "distanceFoot": " · ".join(f"{FAMILIES[s].label} {km_text(by_km[s])}" for s in by_km.index[:3]) + " km",
            "sportSub": nth,
            "route": {"from": {"name": home["city"], "at": [home["at"][1], home["at"][0]]}, "via": {"name": via[0], "at": list(reversed(geo.cities()[via[0]]))} if via else None},
            "finale": finale(core, events, places, long_, before and before["last"]),
        },
        **core, "sports": split, "events": events, "places": places, "homeTurf": turf, "switch": sw, "progress": faster, "athlete": kind,
        "bests": bests, "longest": long_, "topSports": tops, "before": before,
    }
    check_totals(data, m)
    return data, left_out, {**notes, "colours": says}


def check_totals(data: dict, m: pd.DataFrame) -> None:
    """The same total reached by different routes. A difference is a bug, so refuse to make a video from it."""
    dots, sec = data["dots"], data["profile"]["sectors"]
    pairs = {
        "hours by month": (sum(x["h"] for x in data["months"]), data["hours"]),
        "hours by colour": (sum(sum(x["cats"].values()) for x in data["months"]), data["hours"]),
        "hours by sport": (sum(s["h"] for s in data["sports"]), data["hours"]),
        "sessions by slice": (sum(d["c"] == s["c"] and d["s"] in s["s"] for d in dots for s in sec), len(m)),
        "biggest week": (sum(sum(d.values()) for d in data["bigWeek"]["days"]), data["bigWeek"]["h"]),
    }
    bad = {k: v for k, v in pairs.items() if abs(v[0] - v[1]) > 0.05}
    if bad:
        raise RuntimeError(f"Totals disagree: {bad}. This is a bug in year-in-training.")
