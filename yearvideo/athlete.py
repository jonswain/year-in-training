"""What kind of athlete their start times say they are, and when the sun rose and set where they were."""

from __future__ import annotations

import datetime as dt
import math
from zoneinfo import ZoneInfo

import pandas as pd

from . import geo

# type -> headline, share of sessions that makes someone clearly this type, and how to say what counted
TYPES = {
    "early": (["Early", "bird."], 0.20, "started before 7 am"),
    "morning": (["Morning", "person."], 0.45, "started between 7 and 11 am"),
    "lunch": (["Lunchtime", "athlete."], 0.18, "started around midday on a weekday"),
    "afternoon": (["Afternoon", "athlete."], 0.35, "started between 2 and 5 pm"),
    "after-work": (["After-work", "athlete."], 0.30, "started between 5 and 8 pm on a weekday"),
    "night": (["Night", "owl."], 0.12, "started after 8 pm"),
    "weekend": (["Weekend", "warrior."], 0.55, "were at the weekend"),
}


def sun(day: dt.date, lat: float, lon: float, zone: str) -> tuple[float, float]:
    """Sunrise and sunset as local clock hours, to a few minutes. Equal if the sun never rises, 0 and 24 if it never sets."""
    g = 2 * math.pi / 365 * (day.timetuple().tm_yday - 0.5)
    late = 229.18 * (0.000075 + 0.001868 * math.cos(g) - 0.032077 * math.sin(g) - 0.014615 * math.cos(2 * g) - 0.040849 * math.sin(2 * g))
    tilt = (0.006918 - 0.399912 * math.cos(g) + 0.070257 * math.sin(g) - 0.006758 * math.cos(2 * g) + 0.000907 * math.sin(2 * g) - 0.002697 * math.cos(3 * g) + 0.00148 * math.sin(3 * g))
    la = math.radians(lat)
    x = (math.cos(math.radians(90.833)) - math.sin(la) * math.sin(tilt)) / (math.cos(la) * math.cos(tilt))
    offset = dt.datetime.combine(day, dt.time(12), ZoneInfo(zone)).utcoffset().total_seconds() / 3600
    noon = 12 - lon / 15 - late / 60 + offset
    if x >= 1:
        return noon, noon
    if x <= -1:
        return 0.0, 24.0
    half = math.degrees(math.acos(x)) / 15
    return max(0.0, noon - half), min(24.0, noon + half)


def where(m: pd.DataFrame, home: dict) -> list[tuple[float, float, str]]:
    """Where each session was: its GPS, else the last place in the same time zone, else home or somewhere in that zone."""
    seen: dict[str, tuple[float, float]] = {home["timezone"]: tuple(home["at"])}
    out = []
    for r in m.itertuples():
        if pd.notna(r.lat):
            seen[r.zone] = (r.lat, r.lon)
        elif r.zone not in seen:
            c = geo.country_of(r.zone)
            seen[r.zone] = c["at"] if c else tuple(home["at"])
        out.append((*seen[r.zone], r.zone))
    return out


def athlete(m: pd.DataFrame, start: pd.Timestamp, end: pd.Timestamp, home: dict) -> dict | None:
    if len(m) < 20:
        return None
    h, weekend = m["start"].dt.hour + m["start"].dt.minute / 60, m["start"].dt.day_of_week >= 5
    is_type = {
        "early": h.between(3, 7, inclusive="left"), "morning": h.between(7, 11, inclusive="left"), "lunch": h.between(11.5, 14, inclusive="left") & ~weekend,
        "afternoon": h.between(14, 17, inclusive="left"), "after-work": h.between(17, 20, inclusive="left") & ~weekend, "night": (h >= 20) | (h < 3), "weekend": weekend,
    }
    strength = {k: float(v.mean()) / TYPES[k][1] for k, v in is_type.items()}
    kind = max(strength, key=strength.get)

    at = where(m, home)
    light = [sun(d.date(), *p) for d, p in zip(m["date"], at)]
    by_day = dict(zip(m["date"], at))
    place, days = at[0], []
    for d in pd.date_range(start, end):
        place = by_day.get(d, place)
        days.append([round(x, 2) for x in sun(d.date(), *place)])

    if strength[kind] < 1:
        hours = int(m["start"].dt.hour.nunique())
        return {"kind": "any", "lines": ["All-hours", "athlete."], "sub": f"I started sessions in {hours} different hours of the day.", "on": [True] * len(m), "sun": days,
                "strength": strength[kind], "note": f"all-hours athlete: {hours} different hours"}
    on = is_type[kind]
    lines, _, what = TYPES[kind]
    dark = sum(bool(o) and (t < rise if kind == "early" else t > set_ or t < rise) for o, t, (rise, set_) in zip(on, h, light)) if kind in ("early", "after-work", "night") else 0
    sub = f"{int(on.sum())} of my {len(m)} sessions {what}" + (f", {dark} of them {'before sunrise' if kind == 'early' else 'in the dark'}." if dark >= 5 and dark < on.sum() else ".")
    return {"kind": kind, "lines": lines, "sub": sub, "on": [bool(x) for x in on], "sun": days, "strength": strength[kind],
            "note": f"{' '.join(lines).lower()[:-1]}: {on.mean() * 100:.0f}% {what}"}
