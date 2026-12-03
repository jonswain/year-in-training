"""Time zones, countries, cities and distances. All offline."""

from __future__ import annotations

import csv
import math
from functools import lru_cache
from importlib.resources import files
from zoneinfo import ZoneInfo

import pandas as pd
import pycountry
from tzfpy import get_tz

EARTH_R = 6371.0
NAMES = {"GB": "UK", "US": "USA", "RU": "Russia", "AE": "UAE", "CZ": "Czechia", "TR": "Türkiye", "CD": "DR Congo"}


def km_between(a: tuple[float, float], b: tuple[float, float]) -> float:
    """Great-circle distance between two (lat, lon) points."""
    (la, lo), (lb, lp) = [tuple(map(math.radians, p)) for p in (a, b)]
    h = math.sin((lb - la) / 2) ** 2 + math.cos(la) * math.cos(lb) * math.sin((lp - lo) / 2) ** 2
    return 2 * EARTH_R * math.asin(min(1.0, math.sqrt(h)))


def zone_at(lat: float, lon: float) -> str | None:
    z = get_tz(lon, lat)
    if z == "Asia/Bangkok" and lat > 17.5 and lon > 104.9:
        return "Asia/Ho_Chi_Minh"  # northern Vietnam shares Bangkok's zone, but the zone decides the country here
    return z if z and not z.startswith("Etc/") else None


def valid_zone(name: str) -> bool:
    try:
        ZoneInfo(name)
        return True
    except Exception:  # noqa: BLE001  zoneinfo raises several types for bad names
        return False


def to_local(utc: pd.Timestamp, zone: str) -> pd.Timestamp:
    return utc.tz_localize("UTC").tz_convert(ZoneInfo(zone)).tz_localize(None)


def _dms(s: str) -> float:
    sign, d = (-1 if s[0] == "-" else 1), s[1:]
    deg, rest = (d[:2], d[2:]) if len(d) in (4, 6) else (d[:3], d[3:])
    return sign * (int(deg) + int(rest[:2]) / 60)


@lru_cache
def _zones() -> dict[str, tuple[str, float, float]]:
    out = {}
    for line in files("tzdata").joinpath("zoneinfo", "zone.tab").read_text(encoding="utf-8").splitlines():
        if line.startswith("#"):
            continue
        code, at, zone = line.split("\t")[:3]
        cut = max(at.rfind("+"), at.rfind("-"))
        out[zone] = (code, _dms(at[:cut]), _dms(at[cut:]))
    return out


def country_of(zone: str) -> dict | None:
    """Country for a time zone: code, name, the numeric id used by the map, and a point in it (lat, lon)."""
    z = _zones().get(zone)
    c = z and pycountry.countries.get(alpha_2=z[0])
    if not c:
        return None
    return {"code": z[0], "name": NAMES.get(z[0]) or getattr(c, "common_name", c.name).split(",")[0], "iso": c.numeric, "at": (z[1], z[2])}


@lru_cache
def cities() -> dict[str, tuple[float, float]]:
    with files("yearvideo").joinpath("cities.csv").open(encoding="utf-8") as f:
        return {r["name"]: (float(r["lat"]), float(r["lon"])) for r in csv.DictReader(f)}


def find_city(name: str) -> tuple[float, float] | None:
    return next((at for n, at in cities().items() if n.casefold() == name.strip().casefold()), None)


def nearest_city(at: tuple[float, float]) -> tuple[str, float]:
    name = min(cities(), key=lambda n: km_between(at, cities()[n]))
    return name, km_between(at, cities()[name])


def furthest_reached(home: tuple[float, float], km: float) -> tuple[str, float] | None:
    """The furthest listed city that `km` is enough to reach. None if it would be less than 40% of the way there."""
    reach = [(km_between(home, at), n) for n, at in cities().items()]
    d, name = max((x for x in reach if x[0] <= km * 0.995), default=(0, ""))
    return (name, d) if d >= 0.4 * km or d > 12_000 else None
