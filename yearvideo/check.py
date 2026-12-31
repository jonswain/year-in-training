"""A plain-text look over the data before making a video: totals, and anything worth asking the person about."""

from __future__ import annotations

import re
from pathlib import Path

import pandas as pd

from . import geo, history, sessions, stats
from .sources import intervals
from .sports import FAMILIES, known

RACE = re.compile(r"\b(?:race|racing|regatta|marathon|half|parkrun|10k|triathlon|ironman|final|heat|champ\w*|nationals|worlds|cup|sportive|fondo|time trial|tt|bumps|head of)\b", re.I)


def line(r) -> str:
    return f"  {r.start:%Y-%m-%d %H:%M}  {FAMILIES[r.sport].label:<11} {r.h:5.2f} h {r.km:7.1f} km  {r.name_}  [id {r.id}]"


def show(title: str, rows: pd.DataFrame, limit: int = 15) -> None:
    if len(rows):
        print(f"\n{title} ({len(rows)})")
        for r in rows.head(limit).itertuples():
            print(line(r))
        if len(rows) > limit:
            print(f"  ... and {len(rows) - limit} more")


def report(person: Path, cfg: dict) -> None:
    m = sessions.load(person, cfg).rename(columns={"name": "name_"})
    print(f"{len(m)} sessions, {m['h'].sum():.1f} h, {m['km'].sum():,.0f} km, {m['up'].sum():,.0f} m climbed, {m['start'].min().date()} to {m['start'].max().date()}")
    g = m.groupby("sport").agg(n=("id", "size"), h=("h", "sum"), km=("km", "sum"), no_km=("km", lambda s: int((s <= 0).sum())), types=("type", lambda s: ", ".join(sorted(set(s)))))
    print("\nBy sport")
    for s, r in zip(g.index, g.itertuples()):
        print(f"  {s:<7} {r.n:4d} sessions {r.h:7.1f} h {r.km:8,.0f} km   {r.no_km} without distance   from: {r.types}")
    old = sessions.earlier(person, cfg)
    if old is not None and len(old):
        start, end = stats.date_range(m, cfg)
        last = history.last_span(old, start, end)
        print(f"\nEarlier years: {len(old):,} sessions since {old['date'].min():%Y}, for comparisons, a carried-over streak and lifetime totals (history = false turns them off)")
        if last is not None:
            print(f"  Same weeks of {start.year - 1}: {len(last)} sessions, {last['h'].sum():.1f} h, {last['km'].sum():,.0f} km")
    where = m.groupby("zone").agg(n=("id", "size"), a=("date", "min"), b=("date", "max")).sort_values("a")
    print("\nTime zones")
    for z, r in zip(where.index, where.itertuples()):
        print(f"  {z:<24} {(geo.country_of(z) or {}).get('name', '?'):<16} {r.n:4d} sessions, {r.a.date()} to {r.b.date()}")
    show("Somewhere else, going by the watch's clock. Add [[trips]] to count the country", m[m["zone"].isna()])
    if not m["track"].map(len).any():
        print("  No GPS tracks. Times use the home time zone, so add [[trips]] for any time away.")

    if cfg["source"] == "intervals" and (n := intervals.stubs(person)):
        print(f"\n{n} activities reached intervals.icu from Strava, which doesn't let it pass them on. They are missing here."
              + (" That's a lot: use the Strava export instead." if n > 0.05 * len(m) else " Add any that matter with [[add]]."))
    show("Types I don't recognise: choose a sport with [[fix]]", m[~m["type"].map(known) & (m["type"] != "Added")])
    end = m["start"] + pd.to_timedelta(m["elapsed_h"], unit="h")
    clash = m["start"] < end.cummax().shift() - pd.Timedelta(minutes=2)
    show("Sessions that overlap each other, both listed: the same workout recorded twice, or a watch left running?", m[clash | clash.shift(-1, fill_value=False)])
    show("Over six hours: real, or a watch left running?", m[m["h"] > 6])
    speed = m["km"] / m["h"]
    limit = m["sport"].map({"run": 22, "hike": 12, "water": 24, "erg": 24, "swim": 7, "ride": 60}).fillna(150)
    show("Faster than seems possible", m[speed > limit])
    show("Might be races: ask, then add as [[events]]", m[m["race"] | m["name_"].str.contains(RACE)], 40)
    title = stats.titles(m.rename(columns={"name_": "name"}), cfg["places"])
    big = m[m["date"] == m.groupby("date")["h"].sum().idxmax()].nlargest(1, "h").iloc[0]
    shown = [(p["date"], p["name"], f"{p['m']:,.0f} m") for p in stats.highest(m, title)] + [(str(big["date"].date()), title[big["id"]], "biggest day")]
    print("\nNames that will appear on screen. Change them in [places]")
    for d, n, why in shown:
        print(f"  {d}  {n}  ({why})")
