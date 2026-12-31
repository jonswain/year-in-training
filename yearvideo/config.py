"""people/<name>/config.toml: everything a computer can't work out from the data."""

from __future__ import annotations

import datetime as dt
import tomllib
from pathlib import Path

from . import colours
from .geo import find_city, valid_zone, zone_at
from .paths import UserError
from .progress import KINDS
from .sports import FAMILIES

KEYS = {
    "title", "year", "end", "source", "strava_folder", "home", "trips", "scenes", "events", "bests", "places", "fix", "add", "switch",
    "home_turf", "sports", "captions", "story", "colours", "progress", "watermark", "history",
}
TEMPLATE = '''# Settings for one person's video. Only [home] is required; delete or ignore the rest.
title = "My year in training"
year = {year}
source = "{source}"                # "strava" or "intervals"
# strava_folder = '/path/to/export'  # if the export is not in people/{name}/strava/. Keep the single quotes, for Windows paths.
#                                    With source = "intervals", earlier years come from here

# watermark = false              # removes the small link to this project
# history = false                # Strava only: ignore earlier years (no comparisons with last year, carried-over streak or lifetime totals)

# How the year went, in your own words. It isn't shown: it gives whoever writes the captions something to work from.
# story = """Trained for a first marathon in spring, then discovered swimming."""

[home]
city = ""                        # where the distance line starts, e.g. "London"
# at = [51.51, -0.13]            # latitude, longitude; only needed if the city is not in yearvideo/cities.csv
# timezone = "Europe/London"     # worked out from the city if left out

# Time away, if the sessions have no GPS. Sessions with GPS work this out themselves.
# [[trips]]
# from = 2026-02-10
# to = 2026-02-17
# timezone = "Europe/Madrid"

# Races and other events. `place` and `time` are optional. Never guess them.
# [[events]]
# name = "City Marathon"
# from = 2026-04-26
# races = [{{ label = "Marathon", time = "3:45:10" }}]
#
# [[events]]
# name = "Spring Regatta"
# from = 2026-03-07
# to = 2026-03-08
# races = [{{ label = "Double", place = 2, time = "7:01.3" }}, {{ label = "Eight", place = 1 }}]

# Up to three best times. Longest sessions are added automatically.
# [[bests]]
# name = "5 km run"
# value = "21:34"
# date = 2026-06-14

# Better names for the highest points and biggest day, by date. They use the session's title otherwise.
# [places]
# 2026-07-04 = "Ben Nevis"

# Corrections. Match on id, date, type or name (all that are given must match), then drop it or change it.
# [[fix]]
# name = "Watch left running"
# drop = true
# [[fix]]
# type = "Water Sport"
# sport = "water"                # {families}
# [[fix]]
# id = "1234567890"
# km = 12.0

# Sessions that were never recorded.
# [[add]]
# start = 2026-03-07T10:30:00
# sport = "water"
# hours = 0.15
# km = 2.0
# name = "Final"

# The scenes that stand out most for you are fitted into two minutes. `uv run year-video build {name}` shows the choice.
# [scenes]
# seconds = 120
# keep = ["highest"]             # always in
# skip = ["time"]                # never in
# order = ["title", "year", "finale"]   # or the exact running order, whatever its length
# Any people/{name}/scenes/<scene>.tsx is an extra scene. With `order`, list it there.

# Your own words on any scene except the title and finale. Give only the parts to change. *Stars* add colour.
# [captions.months]
# headline = ["*Peak* week fever"]    # no more lines than the scene already has; replaces a counting number
# eyebrow = "Month by month"
# sub = "It got a bit much in May."
# foot = ""

# Club or favourite colours. The rest of the scheme is worked out from these. Each line is optional.
# [colours]
# main = "#c8102e"               # headlines, maps and your biggest sport
# second = "#f1c232"             # your next biggest sport
# background = "#101010"         # must be dark
# sports = {{ run = "#c8102e" }}   # or choose by sport

# [progress]                     # getting faster. Automatic if there is a clear improvement in running, cycling, swimming or erging
# sport = "run"                  # or ride, swim, erg, water, hike, or a list: ["run", "swim"]
# match = "parkrun"              # only sessions with this in the title, to compare like with like

# [switch]                       # the story of changing sport
# from = ["run"]
# to = ["ride", "swim"]
# date = 2026-06-01
# lines = ["Fewer runs,", "more rides."]
# names = ["Running", "Cycling"]  # labels on the chart
# notes = [{{ date = 2026-08-15, text = "one last parkrun" }}]   # up to three, pointing at a week. side = "below" moves one

# [home_turf]                    # a map of every track on one stretch. Automatic for rowing only, because run and
# sport = "run"                  # ride tracks can show where someone lives. Their first and last 500 m are cut off.
# name = "in the park"           # finishes the headline "640 km ..."
'''


def template(name: str, year: int, source: str) -> str:
    return TEMPLATE.format(name=name, year=year, source=source, families=", ".join(FAMILIES))


def day(v, where: str) -> str:
    if isinstance(v, dt.datetime):
        v = v.date()
    try:
        return (v if isinstance(v, dt.date) else dt.date.fromisoformat(str(v))).isoformat()
    except ValueError:
        raise UserError(f"config.toml: {where} should be a date like 2026-04-26, not {v!r}") from None


def need(d: dict, keys: list[str], where: str) -> None:
    missing = [k for k in keys if k not in d]
    if missing:
        raise UserError(f"config.toml: {where} needs {', '.join(missing)}")


def sports(v, where: str) -> list[str]:
    v = [v] if isinstance(v, str) else list(v)
    bad = [s for s in v if s not in FAMILIES]
    if bad:
        raise UserError(f"config.toml: {where} has unknown sport {', '.join(bad)}. Choose from {', '.join(FAMILIES)}")
    return v


def captions(c: dict) -> dict:
    for k, v in c.items():
        if k in ("title", "finale") or not isinstance(v, dict) or set(v) - {"eyebrow", "headline", "sub", "foot"}:
            raise UserError(f"config.toml: [captions.{k}] can set eyebrow, headline, sub and foot, on any scene except title and finale")
        if "headline" in v:
            v["headline"] = [v["headline"]] if isinstance(v["headline"], str) else [str(line) for line in v["headline"]]
    return c


def load(path: Path) -> dict:
    try:
        c = tomllib.loads(path.read_text(encoding="utf-8"))
    except tomllib.TOMLDecodeError as e:
        raise UserError(f"{path} is not valid TOML: {e}") from None
    if set(c) - KEYS:
        raise UserError(f"config.toml: unknown setting {', '.join(sorted(set(c) - KEYS))}")
    need(c, ["year", "source"], "the file")
    if c["source"] not in ("strava", "intervals"):
        raise UserError('config.toml: source should be "strava" or "intervals"')
    c.setdefault("title", "My year in training")

    home = c.setdefault("home", {})
    home["at"] = tuple(home["at"]) if home.get("at") else find_city(home.get("city") or "")
    if not home.get("city") or not home["at"]:
        raise UserError(
            "config.toml: [home] needs a city. " + (f"{home['city']} is not in the built-in list, so add its position: at = [latitude, longitude]" if home.get("city") else "")
        )
    home.setdefault("timezone", zone_at(*home["at"]))

    for i, t in enumerate(c.setdefault("trips", []), 1):
        need(t, ["from", "to", "timezone"], f"trip {i}")
        t["from"], t["to"] = day(t["from"], f"trip {i} from"), day(t["to"], f"trip {i} to")
    for z in [home["timezone"], *(t["timezone"] for t in c["trips"])]:
        if not z or not valid_zone(z):
            raise UserError(f"config.toml: unknown time zone {z!r}. Use names like Europe/London")

    for i, e in enumerate(c.setdefault("events", []), 1):
        need(e, ["name", "from", "races"], f"event {i}")
        e["from"] = day(e["from"], f"event {i} from")
        e["to"] = day(e.get("to", e["from"]), f"event {i} to")
        for r in e["races"]:
            need(r, ["label"], f"each race in {e['name']}")
            if r.get("date"):
                r["date"] = day(r["date"], f"{e['name']} race date")
    c["events"].sort(key=lambda e: e["from"])

    for i, b in enumerate(c.setdefault("bests", []), 1):
        need(b, ["name", "value", "date"], f"best {i}")
        b["date"] = day(b["date"], f"best {i} date")
    if len(c["bests"]) > 3:
        raise UserError("config.toml: there is room for three [[bests]]")
    c["places"] = {day(k, "[places]"): v for k, v in c.get("places", {}).items()}

    for i, f in enumerate(c.setdefault("fix", []), 1):
        if not {"id", "date", "type", "name"} & set(f):
            raise UserError(f"config.toml: fix {i} needs an id, date, type or name to match")
        if not {"drop", "sport", "km"} & set(f):
            raise UserError(f"config.toml: fix {i} needs drop, sport or km")
        if "sport" in f:
            sports(f["sport"], f"fix {i}")
        if "date" in f:
            f["date"] = day(f["date"], f"fix {i} date")
    for i, a in enumerate(c.setdefault("add", []), 1):
        need(a, ["start", "sport", "hours"], f"add {i}")
        sports(a["sport"], f"add {i}")

    if "switch" in c:
        s = c["switch"]
        need(s, ["from", "to", "date"], "[switch]")
        s["notes"] = [{"date": day(n.get("date"), "[switch] note"), "text": str(n.get("text", "")), **({"side": n["side"]} if n.get("side") in ("above", "below") else {})} for n in s.get("notes", [])]
        if len(s["notes"]) > 3 or any(len(s.get(k, ["", ""])) != 2 for k in ("lines", "names")):
            raise UserError("config.toml: [switch] takes two lines, two names and up to three notes")
        s["from"], s["to"], s["date"] = sports(s["from"], "[switch] from"), sports(s["to"], "[switch] to"), day(s["date"], "[switch] date")
    if c.get("home_turf", {}).get("sport"):
        c["home_turf"]["sport"] = sports(c["home_turf"]["sport"], "[home_turf]")[0]
    c["colours"] = colours.read(c.get("colours", {}))
    c.setdefault("watermark", True)
    if not isinstance(c.setdefault("history", True), bool):
        raise UserError("config.toml: history should be true or false")
    if "progress" in c:
        want = c["progress"].get("sport")
        want = want if isinstance(want, list) else [want]
        if not want or len(set(map(str, want))) < len(want) or len(want) > 4 or any(s not in KINDS for s in want) or set(c["progress"]) - {"sport", "match"}:
            raise UserError(f"config.toml: [progress] needs a sport, or a list of up to four ({', '.join(KINDS)}), and can have match")
    s = c.setdefault("scenes", {})
    if set(s) - {"seconds", "keep", "skip", "order"} or not isinstance(s.get("seconds", 1), int):
        raise UserError("config.toml: [scenes] can set seconds (a whole number), keep, skip and order")
    c["captions"] = captions(c.get("captions", {}))
    if "end" in c:
        c["end"] = day(c["end"], "end")
    return c
