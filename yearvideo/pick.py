"""Which scenes earn their place. Each is scored on how much it stands out for this person, and the best are fitted into the time."""

from __future__ import annotations

import math

import pandas as pd

from .sports import FAMILIES

ORDER = ["title", "year", "time", "distance", "places", "sport", "top-sports", "streak", "athlete-type", "favourite-time", "vertical", "highest", "months", "progress", "biggest-week",
         "biggest-day", "home-turf", "races", "switch", "best", "longest", "lifetime", "finale"]
BAR = 2  # seconds; every scene is a whole number of bars
BARS = {"title": 3, "year": 4, "time": 3, "distance": 4, "places": 4, "sport": 4, "top-sports": 4, "streak": 3, "athlete-type": 3, "favourite-time": 3, "vertical": 4, "highest": 3, "months": 4, "progress": 4,
        "biggest-week": 3, "biggest-day": 3, "home-turf": 3, "races": 4, "switch": 4, "best": 4, "longest": 4, "lifetime": 4, "finale": 4}
SECONDS = 120
# each pair says much the same thing, so one is enough: when someone trains, and what they do most
SAME = {"athlete-type": "favourite-time", "favourite-time": "athlete-type", "sport": "top-sports", "top-sports": "sport"}
ALWAYS = {"title": "opening", "year": "the year at a glance", "finale": "closing summary", "races": "you gave these", "switch": "you gave this", "best": "you gave these"}


def ramp(x: float, lo: float, hi: float) -> float:
    """0 at lo, 1 at hi, straight between."""
    return min(1.0, max(0.0, (x - lo) / (hi - lo)))


def scores(d: dict, m: pd.DataFrame) -> dict[str, tuple[float, str]]:
    """Scene -> how notable it is from 0 to 1, and why. These are starting points for a person to overrule."""
    weekly = d["hours"] / (d["days"] / 7)
    weeks, of = d["streak"]["weeks"], len(d["streak"]["flags"])
    countries, big = len(d["places"]), [s for s in d["sports"] if s["pct"] >= 5]
    fav = d["favourite"]["h"] / d["hours"]
    peak = d["peaks"][0]["m"] if d["peaks"] else 0
    usual = float(m["max_altitude"].median()) if m["max_altitude"].notna().any() else 0.0
    month = [x["h"] for x in d["months"]]
    swing = max(month) / (sum(month) / len(month))
    turf, day, week = d["homeTurf"], d["bigDay"], d["bigWeek"]["h"] / weekly
    tops, life = d["topSports"], (d["before"] or {}).get("lifetime")
    gains = sum(bool(r["change"]) for r in tops)
    # ranked by days, the order can differ from the donut's, which is by hours
    reorder = [r["name"] for r in tops] != [s["name"] for s in d["sports"][: len(tops)]]
    years = sum(y["h"] > 0 for y in life["years"]) if life else 0
    carried = d["streak"].get("carried", 0)
    # the longest session of each sport, against a distance most people would call long
    far = {"run": 42, "ride": 160, "water": 30, "erg": 21, "swim": 5, "hike": 30}
    runs = m[m["sport"].isin(far) & (m["km"] > 0)].groupby("sport")["km"].max()
    reach = max(((km / far[s], s, km) for s, km in runs.items()), default=(0, "", 0))
    return {
        "time": (0.35 + 0.35 * ramp(d["timeDays"], 5, 35), f"{d['timeDays']:.1f} days non-stop"),
        "distance": (0.5 + 0.35 * ramp(d["distance"]["km"], 500, 10000), f"{d['distance']['km']:,.0f} km"),
        "places": (0.45 + 0.5 * ramp(countries, 1, 5), f"{countries} countries"),
        "sport": (0.25 + 0.45 * ramp(len(big), 1, 5), f"{len(big)} sport{'s' if len(big) != 1 else ''} over 5% of the time"),
        "streak": (0.15 + 0.6 * ramp(weeks / of, 0.3, 1), f"{weeks} weeks in a row" + (f", {carried} of them before {d['range'][0][:4]}" if carried else f" of {of}")),
        "top-sports": (min(0.85, 0.25 + 0.2 * ramp(len(tops), 2, 5) + 0.15 * min(gains, 2) + 0.1 * reorder), f"{len(tops)} sports by days" + (f", {gains} up on last year" if gains else "")),
        "lifetime": (0.35 + 0.5 * ramp(years, 2, 8) if life else 0, f"{years} years since {life['since']}, {life['sessions']:,} sessions" if life else ""),
        "favourite-time": (0.25 + 0.45 * ramp(fav, 0.08, 0.25), f"{fav * 100:.0f}% of hours on {d['favourite']['dow']} {d['favourite']['part']}s"),
        "athlete-type": (0.4 + 0.45 * ramp(d["athlete"]["strength"], 0.8, 2) if d["athlete"] else 0, d["athlete"]["note"] if d["athlete"] else ""),
        "vertical": (0.1 + 0.8 * ramp(math.sqrt(d["vert"]["everests"]), 0.4, 2.6), f"{d['vert']['everests']:.1f} Everests"),
        "highest": (0.9 * ramp(peak - usual, 300, 2500), f"{peak:,.0f} m, {max(0, peak - usual):,.0f} m above a normal session"),
        "months": (0.3 + 0.3 * ramp(swing, 1.1, 2.2), f"biggest month {swing:.1f} times the average"),
        "progress": (min(0.95, 0.35 + 0.55 * ramp(d["progress"]["gain"], 0.03, 0.12) + 0.1 * (len(d["progress"]["charts"]) - 1)) if d["progress"] else 0, d["progress"]["note"] if d["progress"] else ""),
        "biggest-week": (0.2 + 0.5 * ramp(week, 1.3, 3), f"{week:.1f} times a normal week"),
        "biggest-day": (0.1 + 0.75 * ramp(day["h"], 1.5, 8), f"{day['h']:.1f} hours in a day"),
        "home-turf": (0.4 + 0.45 * ramp(turf["sessions"], 8, 60) if turf else 0, f"{turf['sessions']} sessions on one stretch" if turf else ""),
        "longest": (0.2 + 0.6 * ramp(reach[0], 0.4, 1.2), f"longest {FAMILIES[reach[1]].one} {reach[2]:.0f} km" if reach[1] else "no distances"),
    }


def choose(possible: list[str], score: dict[str, tuple[float, str]], bars: dict[str, int], seconds: int, keep: list[str]) -> list[str]:
    """The highest-scoring scenes that fit, in their usual order. Anything given by the person goes in whatever the length."""
    fixed = [s for s in possible if s in ALWAYS or s in keep or s not in ORDER]
    room = seconds // BAR - sum(bars[s] for s in fixed)
    picked = set(fixed)
    for s in sorted((s for s in possible if s not in picked), key=lambda s: -score[s][0]):
        if score[s][0] >= 0.25 and bars[s] <= room and SAME.get(s) not in picked:
            picked.add(s)
            room -= bars[s]
    return [s for s in possible if s in picked]
