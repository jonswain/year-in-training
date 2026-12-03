"""Activity types grouped into families. Strava ("Weight Training") and intervals.icu ("WeightTraining") names both work."""

from __future__ import annotations

import re
from dataclasses import dataclass

BLUE, ORANGE, MAGENTA, GREEN, GOLD = "#3987e5", "#e0652f", "#c65bb0", "#1fae7b", "#d39200"
HUES = [BLUE, ORANGE, MAGENTA, GREEN, GOLD]  # checked for colour-blind separation against the video's background


@dataclass(frozen=True)
class Family:
    label: str  # in legends
    big: str  # as a headline: "Favourite sport: ..."
    one: str  # "Longest ..."
    many: str  # "12 ..."
    did: str  # "... 100 km"
    hue: str


FAMILIES = {
    "run": Family("Run", "Running", "run", "runs", "run", ORANGE),
    "ride": Family("Bike", "Cycling", "ride", "rides", "ridden", MAGENTA),
    "water": Family("Water", "Rowing", "row", "rows", "rowed", BLUE),
    "erg": Family("Erg", "Erging", "erg", "ergs", "erged", ORANGE),
    "swim": Family("Swim", "Swimming", "swim", "swims", "swum", BLUE),
    "gym": Family("Gym", "Gym", "gym session", "sessions", "lifted", GREEN),
    "hike": Family("Hike/walk", "Hiking and walking", "hike", "hikes and walks", "walked", GOLD),
    "climb": Family("Climb", "Climbing", "climb", "climbs", "climbed", GOLD),
    "ski": Family("Snow", "Snow sports", "ski", "ski days", "skied", BLUE),
    "paddle": Family("Paddle/sail", "Water sports", "outing", "outings", "paddled", BLUE),
    "ball": Family("Ball sports", "Ball sports", "game", "games", "played", GOLD),
    "other": Family("Other", "Other", "session", "sessions", "moved", GOLD),
}

TYPES = {
    "run": "run trailrun virtualrun treadmill treadmillrun treadmillrunning indoorrun indoorrunning trackrun running",
    "ride": "ride virtualride mountainbikeride gravelride ebikeride emountainbikeride trackride cyclocross handcycle velomobile indoorride indoorcycling indoorbike stationarybike spinning spin cycling",
    "water": "rowing",
    "erg": "virtualrow indoorrow indoorrowing rowerg ergometer",
    "swim": "swim openwaterswim poolswim lapswimming swimming",
    "gym": "weighttraining workout crossfit highintensityintervaltraining hiit pilates yoga elliptical stairstepper physicaltherapy",
    "hike": "hike walk snowshoe",
    "climb": "rockclimbing rockclimb climbing bouldering",
    "ski": "alpineski backcountryski nordicski snowboard rollerski virtualski",
    "paddle": "canoeing canoe kayaking kayak standuppaddling surfing surf windsurf kitesurf sail watersport",
    "ball": "tennis soccer footballsoccer football pickleball squash badminton padel racquetball tabletennis basketball volleyball cricket golf",
}
_FAMILY = {t: fam for fam, names in TYPES.items() for t in names.split()}


def norm(activity_type: str) -> str:
    return re.sub(r"[^a-z]", "", str(activity_type).lower())


def family_of(activity_type: str, outdoors: bool) -> str:
    """`outdoors` only matters for rowing, where it separates the water from the erg."""
    fam = _FAMILY.get(norm(activity_type), "other")
    return "erg" if fam == "water" and not outdoors else fam


def known(activity_type: str) -> bool:
    return norm(activity_type) in _FAMILY


def caption_words(text) -> int:
    """Words in a session's description. Strava writes a tagged person as [strava://athletes/id/n] and then their name, n letters long; those don't count."""
    if not isinstance(text, str):
        return 0
    while tag := re.search(r"\[strava://[^\]]*/(\d+)\]", text):
        text = text[: tag.start()] + " " + text[tag.end() + int(tag[1]):]
    return sum(any(ch.isalnum() for ch in w) for w in text.split())


def is_virtual(activity_type: str) -> bool:
    """Zwift and the like: real effort, but the place and altitude are made up."""
    return norm(activity_type).startswith("virtual")
