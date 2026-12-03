"""Two people, head to head. A duel is a folder in people/ whose settings name two others; it holds no training data of its own."""

from __future__ import annotations

import datetime as dt
import tomllib
from pathlib import Path

import pandas as pd

from . import choose, colours, config, sessions, stats
from .paths import UserError, person_dir
from .sports import BLUE, FAMILIES, ORANGE

KEYS = {"duel", "title", "names", "colours", "rounds", "end", "captions", "watermark", "round", "story"}
ROUND_KEYS = {"id", "title", "values", "unit", "wins", "quip", "labels", "picture", "foot"}
PICTURES = ("bars", "capsize", "words")
BARS = {"duel-title": 3, "duel-hours": 4, "duel-weeks": 3, "duel-finale": 5}
ROUND_BARS = 3

TEMPLATE = '''# A head-to-head between two people who are already set up. Corrections go in their own settings.
duel = ["{a}", "{b}"]
# names = ["{A}", "{B}"]           # as shown on screen
# colours = ["#3987e5", "#e0652f"]   # one each
# rounds = ["office-hours", "climbing", "words"]  # which rounds, in order. `build` lists them all. Hours and weeks always come first
# watermark = false
# story = """How they know each other, and what they tease each other about."""

# Your own rounds. Every number must be counted, or given by one of them.
# [[round]]
# id = "swimming"
# title = "Accidental swimming lessons"
# values = [1, 1]
# quip = "Both passed."              # the joke, shown last
# labels = ["", ""]                  # a few words under each name
# wins = "most"                      # or "least"
# picture = "capsize"                # or "words" (a pile of them). Bars if left out
# unit = ""
# foot = "As remembered by both"

# The same block with a built-in id changes only its words.
# [[round]]
# id = "office-hours"
# labels = ["has a job", "doesn't"]
'''


def is_duel(folder: Path) -> bool:
    try:
        return "duel" in tomllib.loads((folder / "config.toml").read_text(encoding="utf-8"))
    except tomllib.TOMLDecodeError:
        return False  # the usual loader explains what is wrong


def load(path: Path) -> dict:
    try:
        c = tomllib.loads(path.read_text(encoding="utf-8"))
    except tomllib.TOMLDecodeError as e:
        raise UserError(f"{path} is not valid TOML: {e}") from None
    if set(c) - KEYS:
        raise UserError(f"config.toml: a head-to-head has no setting {', '.join(sorted(set(c) - KEYS))}. It can have {', '.join(sorted(KEYS))}")

    def pair(d: dict, key: str, where: str = "") -> None:
        if key in d and (not isinstance(d[key], list) or len(d[key]) != 2):
            raise UserError(f"config.toml: {where}{key} needs two entries, one for each person")

    for k in ("duel", "names", "colours"):
        pair(c, k)
    if c["duel"][0] == c["duel"][1]:
        raise UserError("config.toml: duel needs two different people")
    c.setdefault("names", [n.replace("_", " ").replace("-", " ").title() for n in c["duel"]])
    if "colours" in c:
        c["colours"] = [colours.check(v, "colours") for v in c["colours"]]
    c.setdefault("watermark", True)
    if "end" in c:
        c["end"] = config.day(c["end"], "end")
    c["captions"] = config.captions(c.get("captions", {}))
    for r in c.setdefault("round", []):
        where = f"round {r.get('id', '?')}: "
        if "id" not in r or set(r) - ROUND_KEYS:
            raise UserError(f"config.toml: {where}needs an id, and can have {', '.join(sorted(ROUND_KEYS - {'id'}))}")
        pair(r, "values", where), pair(r, "labels", where)
        if any(isinstance(v, bool) or not isinstance(v, (int, float)) or v < 0 for v in r.get("values", [])):
            raise UserError(f"config.toml: {where}values should be two numbers")
        if r.get("wins", "most") not in ("most", "least") or r.get("picture", "bars") not in PICTURES:
            raise UserError(f'config.toml: {where}wins is "most" or "least", and picture is one of {", ".join(PICTURES)}')
    ids = [r["id"] for r in c["round"]]
    if len(set(ids)) < len(ids):
        raise UserError("config.toml: two rounds have the same id")
    return c


def winner(a: float, b: float, wins: str = "most") -> int | None:
    return None if a == b else int((b > a) == (wins == "most"))


def gap(r: dict) -> float:
    a, b = r["values"]
    return abs(a - b) / max(a, b, 1e-9)


def race(a: pd.DataFrame, b: pd.DataFrame, days: pd.DatetimeIndex) -> dict:
    """How far the first person is ahead on hours at the end of each day, and how often the lead changed hands."""
    diff = (a.groupby("date")["h"].sum().reindex(days, fill_value=0) - b.groupby("date")["h"].sum().reindex(days, fill_value=0)).cumsum().round(2)
    ahead = [d > 0 for d in diff if d]
    return {"diff": [float(d) for d in diff], "changes": sum(x != y for x, y in zip(ahead, ahead[1:]))}


def weeks(a: pd.DataFrame, b: pd.DataFrame, days: pd.DatetimeIndex) -> list[int | None]:
    """Who trained longer in each week, Monday to Sunday. None if level."""
    def by_week(m: pd.DataFrame) -> pd.Series:
        return m.groupby(m["date"] - pd.to_timedelta(m["date"].dt.day_of_week, unit="D"))["h"].sum()

    every = pd.date_range(days[0] - pd.Timedelta(days=days[0].day_of_week), days[-1], freq="7D")
    x, y = (by_week(m).reindex(every, fill_value=0).round(2) for m in (a, b))
    return [winner(p, q) for p, q in zip(x, y)]


def serious(d: list[dict], m: list[pd.DataFrame]) -> list[list[dict]]:
    """Groups of possible rounds. Anything either person has no figure for is left out."""
    def both(id_: str, title: str, f, dp: int = 0, unit: str = "", foot: str = "", at_least: float = 0) -> list[dict]:
        v = [round(float(f(i)), dp) for i in (0, 1)]
        return [{"id": id_, "title": title, "values": v, "dp": dp, "unit": unit, "foot": foot, "funny": False}] if min(v) > at_least else []

    hr = [x["start"].dt.hour for x in m]
    far = [x[x["km"] > 0].groupby("sport").agg(km=("km", "max"), n=("km", "size"), h=("h", "sum")) for x in m]
    shared = [s for s in far[0].index.intersection(far[1].index) if min(f.loc[s, "n"] for f in far) >= 3 and s not in ("gym", "ball", "other", "climb")]
    top = max(shared, key=lambda s: sum(f.loc[s, "h"] for f in far), default=None)
    return [
        both("big-week", "Biggest week", lambda i: d[i]["bigWeek"]["h"], 1, "h", "Hours, Monday to Sunday")
        + both("big-day", "Biggest day", lambda i: d[i]["bigDay"]["h"], 1, "h", "Hours in one day")
        + (both("longest", f"Longest {FAMILIES[top].one}", lambda i: far[i].loc[top, "km"], 1, "km", "In one session") if top else []),
        both("streak", "Longest daily streak", lambda i: d[i]["streak"]["days"], unit="days", foot="Days in a row with a session")
        + both("days", "Days trained", lambda i: d[i]["activeDays"], foot=f"Out of {d[0]['days']}"),
        both("climbing", "Metres climbed", lambda i: d[i]["vert"]["m"], unit="m", foot="Total climbing", at_least=500)
        + both("highest", "Highest point", lambda i: d[i]["peaks"][0]["m"] if d[i]["peaks"] else 0, unit="m", foot="Highest altitude recorded", at_least=500),
        both("distance", "Total distance", lambda i: d[i]["distance"]["km"], unit="km", foot="All sports", at_least=100)
        + (both("countries", "Countries trained in", lambda i: len(d[i]["places"]), foot="Where sessions started") if max(len(x["places"]) for x in d) > 1 else [])
        + both("races", "Races", lambda i: sum(len(e["races"]) for e in d[i]["events"]), foot="Number of races, not results"),
        both("early", "Starts before 7 am", lambda i: ((hr[i] >= 3) & (hr[i] < 7)).sum(), foot="Local time", at_least=4)
        + both("late", "Starts after 8 pm", lambda i: ((hr[i] >= 20) | (hr[i] < 3)).sum(), foot="Local time", at_least=4),
    ]


def funny(m: list[pd.DataFrame]) -> list[dict]:
    office = [int(((x["start"].dt.day_of_week < 5) & (x["start"].dt.hour >= 9) & (x["start"].dt.hour < 17)).sum()) for x in m]
    words = [int(x["words"].sum()) for x in m]
    out = [{"id": "office-hours", "title": "Sessions in office hours", "values": office, "quip": "Flexible working.", "foot": "Weekday sessions started between 9 and 5"}]
    out += [{"id": "words", "title": "Words written in captions", "values": words, "quip": "Some sessions need explaining.", "foot": "Words in session descriptions", "picture": "words"}]
    return [{"dp": 0, "unit": "", "funny": True, **r} for r in out if max(r["values"]) > 0]


def pick(groups: list[list[dict]], jokes: list[dict]) -> list[dict]:
    """The closest contest from each group, then the closest of those. It never looks at who wins. Funny rounds go in between."""
    level = lambda r: (gap(r) == 0, gap(r))  # noqa: E731  a draw is the least interesting
    best = sorted((min(g, key=level) for g in groups if g), key=level)
    n = min(3, max(2, 6 - len(jokes)))
    best = best[:n]
    if jokes:
        last = max(jokes, key=gap)
        jokes = [r for r in jokes if r is not last] + [last]
    out: list[dict] = []
    while best or jokes:  # alternate, so that a funny one comes last
        if len(jokes) >= len(best):
            out.append(jokes.pop(0))
        else:
            out.append(best.pop(0))
    return out


def rounds(cfg: dict, d: list[dict], m: list[pd.DataFrame]) -> tuple[list[dict], list[dict]]:
    """The rounds in order, and the ones not used."""
    groups, counted = serious(d, m), funny(m)
    ready = {r["id"]: r for r in [*(r for g in groups for r in g), *counted]}
    made = []
    for r in cfg["round"]:
        if r["id"] in ready:
            ready[r["id"]].update(r)
        else:
            if "title" not in r or "values" not in r:
                raise UserError(f"config.toml: round {r['id']} needs a title and values, unless its id is one of {', '.join(ready)}")
            new = {"dp": 0 if all(float(v).is_integer() for v in r["values"]) else 1, "unit": "", "foot": "", "funny": True, **r}
            ready[r["id"]] = new
            made.append(new)
    if cfg.get("rounds") is not None:
        unknown = [i for i in cfg["rounds"] if i not in ready]
        if unknown or len(set(cfg["rounds"])) < len(cfg["rounds"]):
            raise UserError(f"config.toml: rounds has {'an unknown or unavailable round ' + ', '.join(unknown) if unknown else 'a repeat'}. Choose from {', '.join(ready)}")
        out = [ready[i] for i in cfg["rounds"]]
    else:
        out = pick(groups, made + counted)
    return out, [r for r in ready.values() if not any(r is o for o in out)]


def pair_colours(cfg: dict, people: list[dict]) -> tuple[list[str], list[str]]:
    given = cfg.get("colours") or [p["colours"].get("main") for p in people]
    defaults = [BLUE, ORANGE]
    out = [colours.lighten(g or fallback, colours.BG, 4.5) for g, fallback in zip(given, defaults)]
    says = []
    if colours.apart(*out) < 0.17:
        if cfg.get("colours"):
            says.append(f"the two colours ({out[0]} and {out[1]}) are hard to tell apart")
        else:
            k = 0 if given[1] and not given[0] else 1
            was = out[k]
            out[k] = max((colours.lighten(s, colours.BG, 4.5) for s in colours.SPARE), key=lambda s: colours.apart(s, out[1 - k]))
            says.append(f"{cfg['names'][k]} has {out[k]}, because {was} is too close to {cfg['names'][1 - k]}'s colour")
    return out, says


def build(folder: Path, cfg: dict, today: dt.date | None = None) -> tuple[dict, dict]:
    """The data file (the first person's, plus `duel`), and what to tell whoever ran it."""
    where = [person_dir(n) for n in cfg["duel"]]
    if any(is_duel(w) for w in where):
        raise UserError("config.toml: duel needs two people, not another head-to-head")
    people = [config.load(w / "config.toml") for w in where]
    if people[0]["year"] != people[1]["year"]:
        raise UserError(f"{cfg['names'][0]} is set up for {people[0]['year']} and {cfg['names'][1]} for {people[1]['year']}. They need the same year.")
    last = [stats.date_range(sessions.load(w, p), p, today)[1] for w, p in zip(where, people)]
    end = min([*last, *([pd.Timestamp(cfg["end"])] if cfg.get("end") else [])])
    for p in people:  # the same days for both
        p["end"] = end.strftime("%Y-%m-%d")
    d = [choose.build(w, p, today)[0] for w, p in zip(where, people)]
    m = [sessions.load(w, p) for w, p in zip(where, people)]
    days = pd.date_range(f"{people[0]['year']}-01-01", end)

    run, won = race(*m, days), weeks(*m, days)
    hours = [round(x["hours"]) for x in d]
    tally = [won.count(0), won.count(1)]
    chosen, spare = rounds(cfg, d, m)
    for r in chosen:
        r.setdefault("wins", "most"), r.setdefault("quip", ""), r.setdefault("labels", ["", ""]), r.setdefault("picture", "bars")
        r["winner"] = winner(*r["values"], r["wins"])
    points = [winner(round(d[0]["hours"], 2), round(d[1]["hours"], 2)), winner(*tally), *(r["winner"] for r in chosen)]
    score = [[0, 0]]
    for p in points:
        score.append([score[-1][0] + (p == 0), score[-1][1] + (p == 1)])

    cols, says = pair_colours(cfg, people)
    own = sorted(p.stem for p in (folder / "scenes").glob("*.tsx"))
    keys = ["duel-title", "duel-hours", "duel-weeks", *(f"round-{r['id']}" for r in chosen), *own, "duel-finale"]
    if unknown := [k for k in cfg["captions"] if k not in keys]:
        raise UserError(f"config.toml: captions for unknown scene {', '.join(unknown)}. Choose from {', '.join(keys)}")
    bars = {k: BARS.get(k, ROUND_BARS) for k in keys} | {k: choose.own_bars(folder, k) for k in own}
    total = {"hours": d[0]["hours"] + d[1]["hours"], "sessions": d[0]["sessions"] + d[1]["sessions"], "km": d[0]["distance"]["km"] + d[1]["distance"]["km"], "everests": d[0]["vert"]["everests"] + d[1]["vert"]["everests"]}
    # both people's dots, with a person where a sport would be, so the video's dot layouts work as they are
    dots = sorted(({**x, "c": f"p{i}"} for i in (0, 1) for x in d[i]["dots"]), key=lambda x: (x["d"], x["hr"]))
    data = {
        **d[0], "dots": dots,
        "profile": {**d[0]["profile"], "title": cfg.get("title") or " v ".join(cfg["names"]), "captions": cfg["captions"], "colours": None, "sectors": [],
                    "cats": [{"id": f"p{i}", "label": cfg["names"][i], "color": cols[i]} for i in (0, 1)],
                    "watermark": choose.WATERMARK if cfg["watermark"] else "", "scenes": keys, "bars": bars},
        "duel": {
            "people": [{"name": n, "color": c, "sessions": x["sessions"], "hours": h} for n, c, x, h in zip(cfg["names"], cols, d, hours)],
            "race": {**run, "by": abs(d[0]["hours"] - d[1]["hours"]), "winner": points[0]}, "weeks": {"won": won, "tally": tally, "winner": points[1]},
            "rounds": chosen, "score": score, "total": total,
        },
    }
    return data, {"spare": spare, "colours": says, "end": end, "last": last}
