"""What kind of athlete their start times say they are. All in local time, wherever they were."""

from __future__ import annotations

import pandas as pd

# type -> headline, hours of the day, weekdays only, share of sessions that makes someone clearly this type, and how to say what counted
TYPES = {
    "early": (["Early", "bird."], (3, 7), False, 0.20, "started before 7 am"),
    "morning": (["Morning", "person."], (7, 11), False, 0.45, "started between 7 and 11 am"),
    "lunch": (["Lunchtime", "athlete."], (11.5, 14), True, 0.18, "started around midday on a weekday"),
    "afternoon": (["Afternoon", "athlete."], (14, 17), False, 0.35, "started between 2 and 5 pm"),
    "after-work": (["After-work", "athlete."], (17, 20), True, 0.30, "started between 5 and 8 pm on a weekday"),
    "night": (["Night", "owl."], (20, 27), False, 0.12, "started after 8 pm"),  # to 3 am
    "weekend": (["Weekend", "warrior."], None, False, 0.55, "were at the weekend"),
}


def athlete(m: pd.DataFrame) -> dict | None:
    if len(m) < 20:
        return None
    h, weekend = m["start"].dt.hour + m["start"].dt.minute / 60, m["start"].dt.day_of_week >= 5

    def counts(hours: tuple[float, float] | None, weekdays: bool) -> pd.Series:
        if hours is None:
            return weekend
        a, b = hours
        return (h.between(a, b, inclusive="left") | (h < b - 24)) & ~(weekend & weekdays)

    on = {k: counts(hours, weekdays) for k, (_, hours, weekdays, _, _) in TYPES.items()}
    strength = {k: float(v.mean()) / TYPES[k][3] for k, v in on.items()}
    kind = max(strength, key=strength.get)
    if strength[kind] < 1:
        n = int(m["start"].dt.hour.nunique())
        return {"kind": "any", "lines": ["All-hours", "athlete."], "sub": f"I started sessions in {n} different hours of the day.", "on": [True] * len(m), "band": None,
                "strength": strength[kind], "note": f"all-hours athlete: {n} different hours"}
    lines, hours, _, _, what = TYPES[kind]
    return {"kind": kind, "lines": lines, "sub": f"{int(on[kind].sum())} of my {len(m)} sessions {what}.", "on": [bool(x) for x in on[kind]], "band": hours,
            "strength": strength[kind], "note": f"{' '.join(lines).lower()[:-1]}: {on[kind].mean() * 100:.0f}% {what}"}
