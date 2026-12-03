import json

import pandas as pd
import pytest

from yearvideo import choose, cli, config, demo, duel, paths
from yearvideo.paths import UserError
from yearvideo.sports import caption_words


@pytest.fixture
def people(tmp_path, monkeypatch):
    monkeypatch.setattr(paths, "PEOPLE", tmp_path)
    return tmp_path


def pair(people, a="runner", b="triathlete", toml=""):
    for p in (a, b):
        if not (people / p).exists():
            demo.write(people / p, p)
    d = people / f"{a}-v-{b}"
    d.mkdir(exist_ok=True)
    (d / "config.toml").write_text(f'duel = ["{a}", "{b}"]\n{toml}', encoding="utf-8")
    return duel.build(d, duel.load(d / "config.toml"))


def table(hours: dict[str, float]) -> pd.DataFrame:
    return pd.DataFrame({"date": pd.to_datetime(list(hours)), "h": list(hours.values())})


def test_lead_changes_and_weeks_by_hand():
    days = pd.date_range("2025-01-01", "2025-01-14")  # a Wednesday, so the first week is five days
    a = table({"2025-01-01": 1, "2025-01-03": 2, "2025-01-07": 1})
    b = table({"2025-01-02": 2, "2025-01-03": 1, "2025-01-08": 1, "2025-01-09": 1, "2025-01-13": 1})
    r = duel.race(a, b, days)
    assert r["diff"] == [1, -1, 0, 0, 0, 0, 1, 0, -1, -1, -1, -1, -2, -2]
    assert r["changes"] == 3  # being level in between doesn't count
    assert duel.weeks(a, b, days) == [None, 1, 1]


def test_winner():
    assert [duel.winner(2, 1), duel.winner(1, 2), duel.winner(1, 1), duel.winner(7, 1, "least")] == [0, 1, None, 1]


def test_caption_words():
    assert caption_words("easy run 🎃 - 10 km") == 4
    assert caption_words("with [strava://athletes/123/10]Jane Smith and the dog") == 4
    assert [caption_words(x) for x in (None, float("nan"), "")] == [0, 0, 0]


def test_both_stop_on_the_same_day_and_totals_add_up(people):
    demo.write(people / "runner", "runner")
    f = people / "runner" / "config.toml"
    f.write_text("end = 2025-09-30\n" + f.read_text(encoding="utf-8"), encoding="utf-8")
    data, info = pair(people)
    assert data["range"][1] == "2025-09-30" and max(x["d"] for x in data["dots"]) <= "2025-09-30"
    x = data["duel"]
    assert len(x["race"]["diff"]) == data["days"]
    for i, who in enumerate(("runner", "triathlete")):
        cfg = config.load(people / who / "config.toml") | {"end": "2025-09-30"}
        own = choose.build(people / who, cfg)[0]
        assert x["people"][i]["sessions"] == own["sessions"] == sum(d["c"] == f"p{i}" for d in data["dots"])
        x["total"]["hours"] -= own["hours"]
    assert x["total"]["hours"] == pytest.approx(0)


def test_swapping_people_swaps_the_score_but_not_the_rounds(people):
    one, two = pair(people)[0]["duel"], pair(people, "triathlete", "runner")[0]["duel"]
    assert [r["id"] for r in one["rounds"]] == [r["id"] for r in two["rounds"]]
    assert [s[::-1] for s in one["score"]] == two["score"]
    assert one["race"]["changes"] == two["race"]["changes"]


@pytest.mark.parametrize("a, b", [("beginner", "busy"), ("swimgym", "runner"), ("rower", "cyclist")])
def test_unequal_pairs(people, a, b):
    data, info = pair(people, a, b)
    json.dumps(data, allow_nan=False)
    rounds = data["duel"]["rounds"]
    assert 2 <= len(rounds) and all(max(r["values"]) > 0 for r in rounds)
    assert 45 <= sum(data["profile"]["bars"].values()) * 2 <= 70
    if a == "swimgym":  # no GPS or altitude, so nothing to climb or travel to
        assert not {"climbing", "highest", "countries"} & {r["id"] for r in rounds + info["spare"]}


def test_made_up_rounds_and_new_words_for_counted_ones(people):
    toml = '''rounds = ["cake", "office-hours"]
[[round]]
id = "cake"
title = "Cakes burnt"
values = [3, 1]
wins = "least"
[[round]]
id = "office-hours"
quip = "Busy."
'''
    data, _ = pair(people, toml=toml)
    cake, office = data["duel"]["rounds"]
    assert cake["winner"] == 1 and office["quip"] == "Busy." and office["values"][0] >= 0
    assert data["profile"]["scenes"] == ["duel-title", "duel-hours", "duel-weeks", "round-cake", "round-office-hours", "duel-finale"]


@pytest.mark.parametrize("toml, message", [
    ('rounds = ["chess"]', "unknown"), ('names = ["One"]', "two entries"), ('[[round]]\nid = "x"\ntitle = "X"', "needs a title and values"), ('[[round]]\nid = "x"\ntitle = "X"\nvalues = [1, "b"]', "two numbers"),
    ('home = 1', "no setting"), ('[captions.months]\nsub = "x"', "unknown scene"), ('[[round]]\nid = "x"\npicture = "cat"', "picture is one of"),
])
def test_mistakes_are_explained(people, toml, message):
    with pytest.raises(UserError, match=message):
        pair(people, toml=toml)


def test_different_years(people):
    demo.write(people / "runner", "runner")
    f = people / "runner" / "config.toml"
    f.write_text(f.read_text(encoding="utf-8").replace("year = 2025", "year = 2024"), encoding="utf-8")
    with pytest.raises(UserError, match="same year"):
        pair(people)


def test_similar_colours_are_separated(people):
    for p in ("runner", "triathlete"):
        demo.write(people / p, p)
        with (people / p / "config.toml").open("a", encoding="utf-8") as f:
            f.write('\n[colours]\nmain = "#c8102e"\n')
    data, info = pair(people)
    assert info["colours"] and len({p["color"] for p in data["duel"]["people"]}) == 2


def test_command(people, capsys, monkeypatch):
    def run(*args):
        monkeypatch.setattr("sys.argv", ["year-video", *args])
        cli.main()

    demo.write(people / "runner", "runner"), demo.write(people / "beginner", "beginner")
    run("duel", "runner", "beginner")
    assert "Final score" in capsys.readouterr().out and (people / "runner-v-beginner" / "year.json").exists()
    with pytest.raises(SystemExit):
        run("check", "runner-v-beginner")
