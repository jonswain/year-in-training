"""uv run year-video <command> <name>"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import shutil
import subprocess
import sys

from . import check, choose, config, demo
from .paths import ROOT, UserError, person_dir
from .pick import BAR
from .sources import intervals

VIDEO = ROOT / "video"


def settings(name: str):
    d = person_dir(name)
    return d, config.load(d / "config.toml")


def new(a) -> None:
    d = person_dir(a.name, must_exist=False)
    if (d / "config.toml").exists():
        raise UserError(f"{d / 'config.toml'} already exists.")
    for folder in ("strava", "extras"):
        (d / folder).mkdir(parents=True, exist_ok=True)
    (d / "config.toml").write_text(config.template(a.name, a.year, a.source), encoding="utf-8")
    print(f"Created {d}")
    if a.source == "strava":
        print(f"1. Copy activities.csv (and the activities folder, for maps) from the Strava export into {d / 'strava'}")
    else:
        print(f"1. Copy .env.example to {d / '.env'} and fill it in, then: uv run year-video fetch {a.name}")
    print(f"2. Set the home city in {d / 'config.toml'}\n3. uv run year-video check {a.name}")


def fetch(a) -> None:
    d, cfg = settings(a.name)
    if cfg["source"] != "intervals":
        raise UserError('Only needed when source = "intervals". Strava exports are read straight from the folder.')
    intervals.fetch(d, cfg["year"])


def build(a) -> None:
    d, cfg = settings(a.name)
    data, left_out, notes = choose.build(d, cfg)
    (d / "year.json").write_text(json.dumps(data, separators=(",", ":"), allow_nan=False, ensure_ascii=False), encoding="utf-8")
    print(f"{data['sessions']} sessions, {data['hours']:.0f} hours, {data['distance']['km']:,.0f} km, {data['range'][0]} to {data['range'][1]}")
    p = data["profile"]
    length = sum(p["bars"].values()) * BAR
    print(f"\nThe video: {length // 60} min {length % 60:02d} s, {'in your order' if cfg.get('scenes', {}).get('order') else 'chosen automatically'}")
    for s in p["scenes"]:
        print(f"  {s:<15} {p['bars'][s] * BAR:2d} s  {notes[s]}")
    for s in notes["colours"]:
        print(f"  Colours: {s}")
    print("\nLeft out")
    for s, why in left_out.items():
        print(f"  {s:<15} {why}")


def node(a, *args: str) -> None:
    d = person_dir(a.name)
    if not (d / "year.json").is_file():
        raise UserError(f"Nothing to show yet. Run: uv run year-video build {a.name}")
    npm, node_ = shutil.which("npm"), shutil.which("node")
    if not npm or not node_:
        raise UserError("Node.js is needed to draw the video. Install it from https://nodejs.org and try again.")
    if not (VIDEO / "node_modules" / "remotion").is_dir():
        print("Installing the video tools (first time only, a few minutes)")
        subprocess.run([npm, "ci", "--no-audit", "--no-fund"], cwd=VIDEO, check=True)
    env = {**os.environ, "YEAR_DATA": str((d / "year.json").resolve()), "YEAR_OUT": str((d / "video").resolve())}
    cmd = [npm, "run", "studio"] if args == ("studio",) else [node_, "render.mjs", *args]
    r = subprocess.run(cmd, cwd=VIDEO, env=env)
    if r.returncode:
        sys.exit(r.returncode)


def make_demo(a) -> None:
    d = person_dir(a.name, must_exist=False)
    demo.write(d, a.persona)
    print(f"Made-up athlete written to {d}")
    build(a)


def main() -> None:
    p = argparse.ArgumentParser(prog="year-video", description="Turn a year of training into an animated video.")
    sub = p.add_subparsers(dest="cmd", required=True)

    def add(name: str, fn, text: str):
        s = sub.add_parser(name, help=text, description=text)
        s.add_argument("name", help="whose video: a folder name inside people/")
        s.set_defaults(fn=fn)
        return s

    today = dt.date.today()
    s = add("new", new, "create people/<name>/ with a settings file")
    s.add_argument("--source", choices=["strava", "intervals"], default="strava")
    s.add_argument("--year", type=int, default=today.year if today.month > 2 else today.year - 1)
    add("fetch", fetch, "download the year from intervals.icu")
    add("check", lambda a: check.report(*settings(a.name)), "show totals and anything that looks odd")
    add("build", build, "work out the numbers and choose the scenes")
    s = add("stills", lambda a: node(a, "stills", *a.scenes), "draw one picture per scene, to check before rendering")
    s.add_argument("scenes", nargs="*", help="scene names, or all of them")
    s = add("render", lambda a: node(a, *a.scenes), "make the full video, clips, GIFs and stills")
    s.add_argument("scenes", nargs="*", help='"full" or scene names, or everything')
    add("studio", lambda a: node(a, "studio"), "live preview in the browser")
    s = add("demo", make_demo, "make up an athlete, to try it without any data")
    s.add_argument("--persona", choices=sorted(demo.PERSONAS), default="triathlete")
    a = p.parse_args()
    for stream in (sys.stdout, sys.stderr):  # Windows consoles may not default to UTF-8, and session titles are full of emoji
        stream.reconfigure(encoding="utf-8", errors="replace")
    a.fn(a)


if __name__ == "__main__":
    main()
