"""Numbers that only need the session table."""

from __future__ import annotations

import datetime as dt

import pandas as pd

EARTH_KM = 40_075  # equatorial circumference
EVEREST_M = 8_849
DOW = "Monday Tuesday Wednesday Thursday Friday Saturday Sunday".split()
PARTS = [("morning", 0, 12), ("afternoon", 12, 17), ("evening", 17, 24)]


def day_str(d) -> str:
    return pd.Timestamp(d).strftime("%Y-%m-%d")


def longest_run(flags: list[bool]) -> tuple[int, int]:
    """Length and start index of the longest run of True. The first one wins a tie."""
    best = start = run = 0
    for i, f in enumerate(flags):
        run = run + 1 if f else 0
        if run > best:
            best, start = run, i - run + 1
    return best, start


def date_range(m: pd.DataFrame, cfg: dict, today: dt.date | None = None) -> tuple[pd.Timestamp, pd.Timestamp]:
    """1 January to 31 December, or to the last session while the year is still going."""
    last = pd.Timestamp(year=cfg["year"], month=12, day=31)
    if cfg.get("end"):
        last = pd.Timestamp(cfg["end"])
    elif (today or dt.date.today()) <= last.date():
        last = m["date"].max()
    return pd.Timestamp(year=cfg["year"], month=1, day=1), last


def by_cat(df: pd.DataFrame, cats: list[str]) -> dict[str, float]:
    g = df.groupby("cat")["h"].sum()
    return {c: round(float(g.get(c, 0)), 3) for c in cats}


def titles(m: pd.DataFrame, places: dict[str, str]) -> dict[str, str]:
    """Each session's name on screen: from [places] if its date is there, else its own title."""
    return {i: places.get(day_str(d)) or n for i, n, d in zip(m["id"], m["name"], m["date"])}


def highest(m: pd.DataFrame, title: dict[str, str]) -> list[dict]:
    """Up to three peaks, from different days and places, and far enough apart in height for their labels to fit."""
    peaks: list[dict] = []
    for r in m.dropna(subset=["max_altitude"]).sort_values("max_altitude", ascending=False, kind="stable").itertuples():
        if len(peaks) < 3 and all(title[r.id] != p["name"] and day_str(r.date) != p["date"] and p["m"] - r.max_altitude >= 140 for p in peaks):
            peaks.append({"name": title[r.id], "date": day_str(r.date), "m": float(r.max_altitude)})
    return peaks


def core(m: pd.DataFrame, start: pd.Timestamp, end: pd.Timestamp, cats: list[str], race_days: set[str], places: dict[str, str]) -> dict:
    """`m` is the session table plus a `cat` column, the colour group each session belongs to."""
    hours, km, up = float(m["h"].sum()), float(m["km"].sum()), float(m["up"].sum())
    title = titles(m, places)

    week = m["date"] - pd.to_timedelta(m["date"].dt.day_of_week, unit="D")
    all_weeks = pd.date_range(start - pd.Timedelta(days=start.weekday()), end, freq="7D")
    trained = set(week)
    flags = [w in trained for w in all_weeks]
    run, run_start = longest_run(flags)
    days = pd.date_range(start, end)
    active = set(m["date"])

    # ranked by hours, not by number of sessions, so separately recorded warm-ups don't count double
    part = m["start"].dt.hour.map(lambda h: next(p for p, a, b in PARTS if a <= h < b)).rename("part")
    slots = m.groupby([m["start"].dt.day_of_week, part]).agg(h=("h", "sum"), n=("id", "size"))
    (fav_dow, fav_part), fav = slots["h"].idxmax(), slots.loc[slots["h"].idxmax()]

    wk_h = m.groupby(week)["h"].sum()
    bw = wk_h.idxmax()
    bw_df = m[week == bw]
    d_h = m.groupby("date")["h"].sum()
    bd_df = m[m["date"] == d_h.idxmax()]
    main = bd_df.loc[bd_df["h"].idxmax()]

    month = m["date"].dt.month

    return {
        "range": [day_str(start), day_str(end)],
        "hours": hours, "sessions": len(m), "activeDays": len(active), "days": len(days), "timeDays": hours / 24,
        "distance": {"km": km, "laps": km / EARTH_KM},
        "streak": {"weeks": run, "start": run_start, "flags": flags, "days": longest_run([d in active for d in days])[0]},
        "favourite": {"dow": DOW[fav_dow], "dowIdx": int(fav_dow), "part": fav_part, "h": float(fav["h"]), "n": int(fav["n"])},
        "vert": {"m": up, "everests": up / EVEREST_M, "everestM": EVEREST_M},
        "peaks": highest(m, title),
        "months": [{"m": i, "cats": by_cat(m[month == i], cats), "h": float(m.loc[month == i, "h"].sum())} for i in range(1, end.month + 1)],
        "bigWeek": {"start": day_str(bw), "end": day_str(bw + pd.Timedelta(days=6)), "h": float(wk_h.max()),
                    "days": [by_cat(bw_df[bw_df["date"] == bw + pd.Timedelta(days=i)], cats) for i in range(7)]},
        "bigDay": {"date": day_str(main["date"]), "h": float(d_h.max()), "km": float(bd_df["km"].sum()), "up": float(bd_df["up"].sum()),
                   "n": len(bd_df), "cat": main["cat"], "where": title[main["id"]]},
        "dots": [{"d": day_str(r.date), "c": r.cat, "s": r.sport, "h": round(r.h, 3), "dow": int(r.start.weekday()),
                  "hr": round(r.start.hour + r.start.minute / 60, 2), "race": day_str(r.date) in race_days} for r in m.itertuples()],
    }
