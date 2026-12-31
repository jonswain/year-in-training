"""Made-up athletes, written out as Strava exports. Nothing here comes from a real person."""

from __future__ import annotations

import csv
import datetime as dt
import math
import random
import shutil
from dataclasses import dataclass, field
from pathlib import Path
from zoneinfo import ZoneInfo

from .config import template
from .paths import UserError

HEADER = ["Activity ID", "Activity Date", "Activity Name", "Activity Type", "Activity Description", "Elapsed Time", "Distance", "Filename",
          "Elapsed Time", "Moving Time", "Distance", "Elevation Gain", "Elevation Low", "Elevation High", "Competition"]
YEAR = 2025
HOME = ("Edinburgh", 55.95, -3.19, "Europe/London")


@dataclass
class Plan:
    """type: chance per day, typical hours, km/h (0 = none), climb m/km, usual start hours"""
    sports: dict[str, tuple[float, float, float, float, tuple[int, ...]]]
    gps: bool = True
    trip: tuple[str, str, float, float, str, float] | None = ("2025-05-10", "2025-05-24", 39.57, 2.65, "Europe/Madrid", 420)  # from, to, lat, lon, zone, base altitude
    gaps: list[tuple[str, str]] = field(default_factory=list)
    end: str = "2025-12-31"
    extra: str = ""
    faster: float = 0  # how much speed is gained over the year
    since: int = YEAR  # first year on Strava; earlier years are lighter, with no files
    growth: float = 1.15  # how much busier each year is than the one before


TRI = '''
[[events]]
name = "Harbour Triathlon"
from = 2025-06-15
races = [{ label = "Standard distance", place = 3, time = "2:21:08" }]
[[events]]
name = "Autumn Marathon"
from = 2025-10-05
races = [{ label = "Marathon", time = "3:28:44" }]
[[events]]
name = "Winter 10K"
from = 2025-12-07
races = [{ label = "10 km", place = 1, time = "41:17" }]
[[bests]]
name = "5 km run"
value = "19:52"
date = 2025-09-06
[[bests]]
name = "1500 m swim"
value = "25:31"
date = 2025-04-12
'''
ROW = '''
[[events]]
name = "Spring Head"
from = 2025-03-08
races = [{ label = "Eight", place = 4, time = "18:22.1" }]
[[events]]
name = "City Regatta"
from = 2025-06-07
to = 2025-06-08
races = [{ label = "Double", place = 1, time = "7:01.3" }, { label = "Quad", place = 2, time = "6:24.9" }, { label = "Eight", place = 1 }, { label = "Single", place = 5 }]
[[events]]
name = "Lakes Regatta"
from = 2025-07-19
races = [{ label = "Double", place = 3 }, { label = "Quad", place = 1 }, { label = "Eight" }]
[[events]]
name = "Autumn Sprints"
from = 2025-09-27
races = [{ label = "Single", place = 2 }, { label = "Mixed eight", place = 1 }, { label = "Quad final", place = 6 }]
[switch]
from = ["water", "erg"]
to = ["ride"]
date = 2025-10-13
lines = ["Off the water,", "onto the bike."]
'''
EARLY, LATE = (6, 7, 7, 8), (17, 18, 18, 19)
PERSONAS = {
    "triathlete": Plan({"Run": (0.34, 0.8, 11.5, 9, EARLY), "Ride": (0.26, 1.9, 27, 9, (8, 9, 9, 10)), "Swim": (0.24, 0.9, 2.9, 0, EARLY), "Weight Training": (0.2, 0.8, 0, 0, LATE),
                        "Hike": (0.035, 3.2, 4.2, 55, (9, 10))}, extra=TRI, since=2020),
    "cyclist": Plan({"Ride": (0.8, 2.2, 28, 12, (6, 7, 8, 9)), "Virtual Ride": (0.3, 1.1, 34, 8, LATE), "Weight Training": (0.15, 0.7, 0, 0, LATE)}, since=2023),
    "runner": Plan({"Run": (0.62, 0.8, 11, 8, EARLY)}, trip=None, extra='[home_turf]\nsport = "run"\nname = "round the loch"\n', faster=0.15, since=2017, growth=1.1),
    "swimgym": Plan({"Weight Training": (0.45, 1.1, 0, 0, LATE), "Swim": (0.3, 0.8, 2.6, 0, EARLY), "Pilates": (0.1, 0.8, 0, 0, LATE)}, gps=False, trip=None),
    "beginner": Plan({"Run": (0.07, 0.5, 9, 6, LATE), "Walk": (0.05, 1.0, 5, 8, (11, 14))}, trip=None),
    "gaps": Plan({"Run": (0.3, 0.7, 10, 8, EARLY), "Rock Climbing": (0.15, 1.8, 0, 0, LATE)}, trip=None, gaps=[("2025-02-10", "2025-03-16"), ("2025-08-04", "2025-08-31")]),
    "rower": Plan({"Rowing": (0.45, 1.3, 10, 0, (6, 6, 7)), "Virtual Row": (0.3, 0.9, 0, 0, LATE), "Weight Training": (0.25, 1.0, 0, 0, LATE), "Ride": (0.12, 1.7, 26, 8, (9, 10)), "Run": (0.08, 0.6, 11, 6, LATE),
                   "Walk": (0.06, 1.0, 5, 10, (12, 14)), "Yoga": (0.05, 0.6, 0, 0, LATE)}, extra=ROW, since=2021),
    "busy": Plan({"Run": (0.9, 0.7, 12, 10, EARLY), "Ride": (0.9, 1.2, 25, 9, (8, 12, 17)), "Swim": (0.5, 0.9, 3, 0, EARLY), "Hike": (0.3, 1.5, 5, 40, (12, 13)), "Alpine Ski": (0.1, 4, 12, 60, (9,)),
                  "Surfing": (0.1, 1.4, 0, 0, (14,)), "Tennis": (0.15, 1.2, 0, 0, LATE), "Workout": (0.4, 0.5, 0, 0, LATE)}),
}
NAMES = {"Run": ["Easy run", "Intervals", "Tempo", "Long run"], "Ride": ["Morning ride", "Hilly loop", "Coffee ride"], "Hike": ["Pentland ridge", "Hill day", "Coast path"], "Swim": ["Pool", "Open water"],
         "Rowing": ["Steady state", "Technique", "Pieces"], "Alpine Ski": ["Powder day"]}


def loop(rng: random.Random, lat: float, lon: float, km: float, straight: bool) -> list[tuple[float, float]]:
    """An invented route of about the right length: an out-and-back along a bending river, or a wobbly loop."""
    n, k = 80, math.cos(math.radians(lat))
    if straight:
        half = min(km / 2, 7) / 111
        out = [(lat + half * t / n + 0.0025 * math.sin(t / 9), lon + (half * 0.7 * t / n + 0.004 * math.sin(t / 13)) / k) for t in range(n)]
        return [(a + rng.gauss(0, 5e-5), b + rng.gauss(0, 5e-5)) for a, b in out + out[::-1]]
    r, turn = km / (2 * math.pi) / 111 * 0.8, rng.random() * 6.28
    wob = [(rng.uniform(0.05, 0.2), rng.randint(2, 5), rng.random() * 6) for _ in range(3)]
    pts = []
    for i in range(n + 1):
        a = i / n * 2 * math.pi
        q = r * (1 + sum(w * math.sin(f * a + p) for w, f, p in wob))
        pts.append((lat + q * math.sin(a + turn) - r * math.sin(turn), lon + (q * math.cos(a + turn) - r * math.cos(turn)) / k))
    return pts


def gpx(track: list[tuple[float, float]]) -> str:
    pts = "".join(f'<trkpt lat="{a:.6f}" lon="{b:.6f}"/>' for a, b in track)
    return f'<?xml version="1.0"?><gpx xmlns="http://www.topografix.com/GPX/1/1" version="1.1"><trk><trkseg>{pts}</trkseg></trk></gpx>'


def earlier(plan: Plan, persona: str) -> list[list]:
    """Years before, from `since`, at home and with no files: only the table is read for those. Each year is lighter than the next,
    and the swims and gym only began last year, so the comparisons have something new to show."""
    rng, rows, n = random.Random(f"{persona} before"), [], 1
    for year in range(plan.since, YEAR):
        scale = plan.growth ** (year - YEAR)
        day = dt.date(year, 1, 1)
        while day.year == year:
            weekend = day.weekday() >= 5
            season = 0.75 + 0.35 * math.sin((day.timetuple().tm_yday - 80) / 365 * 2 * math.pi)
            for kind, (p, hrs, speed, climb, starts) in plan.sports.items():
                if (kind in ("Swim", "Weight Training") and year < YEAR - 1) or rng.random() > p * scale * season * (1.35 if weekend else 0.9):
                    continue
                h = max(0.25, rng.gauss(hrs, hrs * 0.25))
                km, n = h * speed * rng.uniform(0.85, 1.0), n + 1
                outdoors = speed > 0 and kind not in ("Swim", "Virtual Ride", "Virtual Row")
                start = dt.datetime.combine(day, dt.time(rng.choice(starts), rng.randrange(60)), ZoneInfo(HOME[3])).astimezone(dt.timezone.utc)
                secs = round(h * 3600)
                rows.append([n, start.strftime("%b %d, %Y, %I:%M:%S %p"), rng.choice(NAMES.get(kind, [kind])), kind, "", round(secs * 1.05), round(km, 2), "", round(secs * 1.05), secs,
                             round(km * 1000, 1), round(km * climb, 1), 60 if outdoors else "", 120 if outdoors else "", 0])
            day += dt.timedelta(days=1)
    return rows


def write(folder: Path, persona: str) -> None:
    plan, rng = PERSONAS[persona], random.Random(persona)
    out = folder / "strava"
    if folder.exists():
        if any(folder.iterdir()) and not (folder / ".demo").exists():
            raise UserError(f"{folder} isn't a demo, so it won't be overwritten. Choose another name.")
        shutil.rmtree(folder)
    (out / "activities").mkdir(parents=True)
    (folder / ".demo").touch()
    rows, day, n = [], dt.date(YEAR, 1, 1), 1_000_000
    while day.isoformat() <= plan.end:
        iso = day.isoformat()
        away = plan.trip and plan.trip[0] <= iso <= plan.trip[1]
        lat, lon, zone, base = (plan.trip[2], plan.trip[3], plan.trip[4], plan.trip[5]) if away else (HOME[1], HOME[2], HOME[3], 60)
        season = 0.75 + 0.35 * math.sin((day.timetuple().tm_yday - 80) / 365 * 2 * math.pi)
        weekend = day.weekday() >= 5
        busy: list[tuple[dt.datetime, dt.datetime]] = []  # today's sessions so far, so that none overlap
        for kind, (p, hrs, speed, climb, starts) in plan.sports.items():
            if any(a <= iso <= b for a, b in plan.gaps) or rng.random() > p * season * (1.35 if weekend else 0.9):
                continue
            h = max(0.25, rng.gauss(hrs, hrs * 0.25) * (1.5 if weekend and speed else 1))
            km = h * speed * rng.uniform(0.92, 1.06) * (1 + plan.faster * day.timetuple().tm_yday / 365)
            up = km * climb * rng.uniform(0.5, 1.5)
            start = dt.datetime.combine(day, dt.time(rng.choice(starts), rng.randrange(60)), ZoneInfo(zone)).astimezone(dt.timezone.utc)
            length = dt.timedelta(hours=h * 1.05 + 0.25)
            for a, b in sorted(busy):
                if start < b and a < start + length:
                    start = b
            busy.append((start, start + length))
            outdoors = speed > 0 and kind not in ("Swim", "Virtual Ride", "Virtual Row")
            name, n = "", n + 1
            if plan.gps and outdoors:
                name = f"activities/{n}.gpx"
                j = 0 if kind == "Rowing" else 0.01
                (out / name).write_text(gpx(loop(rng, lat + rng.gauss(0, j), lon + rng.gauss(0, j), km, kind == "Rowing")))
            secs = round(h * 3600)
            high = base + up * rng.uniform(0.3, 0.7) if outdoors else ""
            rows.append([n, start.strftime("%b %d, %Y, %I:%M:%S %p"), rng.choice(NAMES.get(kind, [kind])), kind, "", round(secs * 1.05), round(km, 2), name, round(secs * 1.05), secs, round(km * 1000, 1),
                         round(up, 1), base if outdoors else "", round(high, 1) if outdoors else "", 0])
        day += dt.timedelta(days=1)
    rows = earlier(plan, persona) + rows
    with (out / "activities.csv").open("w", newline="", encoding="utf-8") as f:
        csv.writer(f).writerows([HEADER, *rows])
    cfg = template(folder.name, YEAR, "strava").replace('city = ""', f'city = "{HOME[0]}"').replace('title = "My year in training"', 'title = "A made-up year in training"')
    (folder / "config.toml").write_text(cfg + plan.extra, encoding="utf-8")
