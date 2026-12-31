"""What the years before add, from a Strava export: last year's figures to compare with, a streak carried into the year, and lifetime totals.

Only gains are shown. A drop on last year can have reasons the data doesn't know, so it is left for the person to bring up.
"""

from __future__ import annotations

import pandas as pd

from .stats import EVEREST_M, day_str, longest_run

MIN_LAST = 10  # sessions in the same weeks last year, below which there is nothing fair to compare with
MIN_LIFETIME = 20  # sessions in earlier years, below which "lifetime" is just this year
FAIR_KM = 0.8  # last year's share of sessions with a distance, against this year's, below which distances aren't compared


def gain(now: float, then: float | None, year: int) -> str | None:
    """"+18% on 2025", or None if it isn't up by at least 5%."""
    if not then or then <= 0 or now < then * 1.05:
        return None
    return f"{now / then:.1f}× {year}" if now >= then * 3 else f"+{(now / then - 1) * 100:.0f}% on {year}"


def last_span(old: pd.DataFrame | None, start: pd.Timestamp, end: pd.Timestamp) -> pd.DataFrame | None:
    """The same days a year earlier, so a year still going is compared with the same part of last year."""
    if old is None:
        return None
    a, b = start - pd.DateOffset(years=1), end - pd.DateOffset(years=1)
    g = old[(old["date"] >= a) & (old["date"] <= b)]
    return g if len(g) >= MIN_LAST else None


def fair_km(then: pd.DataFrame, now: pd.DataFrame) -> bool:
    """False if far fewer sessions had a distance last year, as when an export leaves out the erg's: a gain would be the gap in the data."""
    return bool((then["km"] > 0).mean() >= FAIR_KM * (now["km"] > 0).mean())


def summary(g: pd.DataFrame | None, start: pd.Timestamp, end: pd.Timestamp, m: pd.DataFrame) -> dict | None:
    if g is None:
        return None
    return {"year": start.year - 1, "to": day_str(end - pd.DateOffset(years=1)), "hours": float(g["h"].sum()), "sessions": len(g),
            "activeDays": int(g["date"].nunique()), "km": float(g["km"].sum()) if fair_km(g, m) else None, "up": float(g["up"].sum())}


def carry(streak: dict, old: pd.DataFrame | None, start: pd.Timestamp) -> dict:
    """Strava counts a streak of weeks that began before 1 January. If the year opens with a run that, with the weeks before it,
    is the longest, those weeks are added, `carried` says how many and `since` is the Monday it began. The first week counts if it was active on either side of New Year."""
    streak = {**streak, "carried": 0}
    if old is None or old.empty:
        return streak
    monday = start - pd.Timedelta(days=start.weekday())
    weeks = set(old["date"] - pd.to_timedelta(old["date"].dt.day_of_week, unit="D"))
    flags = [streak["flags"][0] or monday in weeks, *streak["flags"][1:]]
    lead = next((i for i, f in enumerate(flags) if not f), len(flags))
    carried, w = 0, monday - pd.Timedelta(days=7)
    while w in weeks:
        carried, w = carried + 1, w - pd.Timedelta(days=7)
    best = longest_run(flags)[0]
    if lead and carried and lead + carried >= best:
        streak.update(weeks=lead + carried, start=0, carried=carried, flags=flags, since=day_str(monday - pd.Timedelta(days=7 * carried)))
    return streak


def lifetime(old: pd.DataFrame | None, m: pd.DataFrame) -> dict | None:
    """Everything recorded on Strava, this year included."""
    if old is None or len(old) < MIN_LIFETIME:
        return None
    every = pd.concat([old[["date", "h", "km", "up"]], m[["date", "h", "km", "up"]]], ignore_index=True)
    first, this = int(every["date"].dt.year.min()), int(m["date"].dt.year.max())
    per = every.groupby(every["date"].dt.year)["h"].sum()
    return {"since": first, "first": day_str(every["date"].min()), "sessions": len(every), "hours": float(every["h"].sum()), "km": float(every["km"].sum()) if fair_km(old, m) else None,
            "up": float(every["up"].sum()), "everests": float(every["up"].sum()) / EVEREST_M,
            "years": [{"y": y, "h": float(per.get(y, 0))} for y in range(first, this + 1)]}
