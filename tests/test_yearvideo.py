import datetime as dt
import json

import pandas as pd
import pytest

from yearvideo import check, choose, colours, config, demo, geo, pick, sessions, stats
from yearvideo.paths import UserError
from yearvideo.sources import intervals, strava
from yearvideo.sports import family_of
from yearvideo.tracks import svg, trim

COLS = ["Activity ID", "Activity Date", "Activity Name", "Activity Type", "Elapsed Time", "Distance", "Filename", "Elapsed Time", "Moving Time", "Distance", "Elevation Gain", "Elevation High"]


def person(tmp_path, rows, toml="", home='[home]\ncity = "London"\n'):
    (tmp_path / "strava").mkdir(exist_ok=True)
    lines = [",".join(COLS)] + [",".join(f'"{v}"' for v in r) for r in rows]
    (tmp_path / "strava" / "activities.csv").write_text("\n".join(lines), encoding="utf-8")
    (tmp_path / "config.toml").write_text(f'year = 2025\nsource = "strava"\n{home}{toml}', encoding="utf-8")
    return tmp_path, config.load(tmp_path / "config.toml")


def row(i, when, kind="Run", hours=1.0, km=10.0, name="Session", high=50):
    return [i, when, name, kind, int(hours * 3600), km, "", int(hours * 3600), int(hours * 3600), km * 1000, 100, high]


@pytest.mark.parametrize("persona", sorted(demo.PERSONAS))
def test_every_made_up_athlete_builds(persona, tmp_path):
    folder = tmp_path / persona
    demo.write(folder, persona)
    data, left_out, _ = choose.build(folder, config.load(folder / "config.toml"))
    json.dumps(data, allow_nan=False)
    assert set(data["profile"]["scenes"]) | set(left_out) == set(choose.ORDER)
    assert sum(data["profile"]["bars"].values()) * 2 <= 120
    assert len(data["profile"]["tiles"]) in (4, 6) and len(data["profile"]["finale"]) % 2 == 0
    assert len({c["color"] for c in data["profile"]["cats"]}) == len(data["profile"]["cats"]) <= 5


def test_demo_never_overwrites_real_settings(tmp_path):
    (tmp_path / "config.toml").write_text("year = 2025")
    with pytest.raises(UserError):
        demo.write(tmp_path, "runner")


def test_longest_run():
    assert stats.longest_run([True, False, True, True, False, True, True]) == (2, 2)
    assert stats.longest_run([False]) == (0, 0)


def test_streak_has_gaps(tmp_path):
    d, cfg = person(tmp_path, [row(i, f"{w:%b %d, %Y}, 9:00:00 AM") for i, w in enumerate(pd.to_datetime(["2025-01-06", "2025-01-13", "2025-01-27", "2025-02-03", "2025-02-10"]))])
    s = choose.build(d, cfg, dt.date(2025, 2, 10))[0]["streak"]
    assert (s["weeks"], s["start"]) == (3, 4)
    assert s["flags"] == [False, True, True, False, True, True, True]


def test_local_time_moves_sessions_between_days_and_years(tmp_path):
    rows = [row(1, "Dec 31, 2024, 8:00:00 PM", name="new year in Tokyo"), row(2, "Jul 1, 2025, 11:30:00 PM", name="after midnight in London"), row(3, "Dec 31, 2025, 11:00:00 PM")]
    trip = '[[trips]]\nfrom = 2025-01-01\nto = 2025-01-05\ntimezone = "Asia/Tokyo"\n'
    d, cfg = person(tmp_path, rows, trip)
    m = sessions.load(d, cfg)
    assert [str(s) for s in m["start"]] == ["2025-01-01 05:00:00", "2025-07-02 00:30:00", "2025-12-31 23:00:00"]


def test_watch_clock_wins_when_there_is_no_gps():
    m = pd.DataFrame({"utc": pd.to_datetime(["2025-05-01 12:00", "2025-05-02 12:00", "2025-05-03 12:00"]), "clock": [1.0, -7.0, -7.0], "lat": [51.5, None, 34.05], "lon": [-0.1, None, -118.2]})
    zones, starts = sessions.localise(m, {"home": {"timezone": "Europe/London"}, "trips": []})
    assert zones == ["Europe/London", "America/Los_Angeles", "America/Los_Angeles"]
    assert starts[1] == pd.Timestamp("2025-05-02 05:00")


def test_fixes_and_added_sessions(tmp_path):
    rows = [row(1, "Mar 1, 2025, 9:00:00 AM", name="left running", hours=9), row(2, "Mar 2, 2025, 9:00:00 AM", "Water Sport"), row(3, "Mar 3, 2025, 9:00:00 AM", "Rowing", km=0, high="")]
    toml = '[[fix]]\nname = "left running"\ndrop = true\n[[fix]]\ntype = "Water Sport"\nsport = "water"\n[[fix]]\nid = "3"\nkm = 12.5\n[[add]]\nstart = 2025-03-04T10:00:00\nsport = "water"\nhours = 0.2\nkm = 2\n'
    d, cfg = person(tmp_path, rows, toml)
    m = sessions.load(d, cfg)
    assert list(m["sport"]) == ["water", "erg", "water"] and list(m["km"]) == [10, 12.5, 2]
    cfg["fix"].append({"name": "no such session", "drop": True})
    with pytest.raises(UserError, match="no session matches"):
        sessions.load(d, cfg)


@pytest.mark.parametrize("toml, message", [
    ("[[bests]]\nname = 'x'\n", "needs value, date"), ("colour = 1\n", "unknown setting"), ("[[trips]]\nfrom = 2025-01-01\nto = 2025-01-02\ntimezone = 'Mars/Base'\n", "unknown time zone"),
    ("[captions.title]\nsub = 'x'\n", "except title and finale"), ("[captions.months]\ncolour = 'x'\n", "can set eyebrow"),
    ("[[fix]]\nid = 1\nsport = 'chess'\n", "unknown sport"), ("[[events]]\nname = 'x'\nfrom = 'soon'\nraces = []\n", "should be a date"),
])
def test_config_mistakes_are_explained(tmp_path, toml, message):
    first, rest = (toml, "") if toml.startswith("colour") else ("", toml)
    with pytest.raises(UserError, match=message):
        person(tmp_path, [], rest, first + '[home]\ncity = "London"\n')


def test_strava_changes_stop_the_build(tmp_path):
    d, cfg = person(tmp_path, [row(1, "Mar 1, 2025, 9:00:00 AM")])
    f = d / "strava" / "activities.csv"
    f.write_text(f.read_text(encoding="utf-8").replace("Activity Date", "Date de l'activité"), encoding="utf-8")
    with pytest.raises(UserError, match="no column called Activity Date"):
        sessions.load(d, cfg)


def test_gpx_and_tcx():
    gpx = b'<gpx xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg><trkpt lat="1" lon="2"/><trkpt lat="1.1" lon="2.1"/></trkseg></trk></gpx>'
    # Strava's TCX files can start with spaces, which XML doesn't allow
    tcx = b'   <?xml version="1.0"?><T xmlns="x"><Position><LatitudeDegrees>1</LatitudeDegrees><LongitudeDegrees>2</LongitudeDegrees></Position></T>'
    assert strava.read_xml(gpx)[1] == [(1.0, 2.0), (1.1, 2.1)]
    assert strava.read_xml(tcx)[1] == [(1.0, 2.0)]


def test_intervals_skips_strava_stubs_and_virtual_places(tmp_path):
    (tmp_path / "intervals" / "tracks").mkdir(parents=True)
    ride = {"id": "i1", "type": "VirtualRide", "name": "Zwift", "start_date": "2025-03-01T18:00:00Z", "start_date_local": "2025-03-01T18:00:00", "moving_time": 3600, "distance": 30000, "max_altitude": 2000, "stream_types": ["latlng"]}
    (tmp_path / "intervals" / "activities.json").write_text(json.dumps([ride, {"id": "i2", "source": "STRAVA"}]))
    (tmp_path / "intervals" / "tracks" / "i1.json").write_text("[[-11.6, 166.9], [-11.7, 166.9]]")
    (tmp_path / "config.toml").write_text('year = 2025\nsource = "intervals"\n[home]\ncity = "London"\n')
    m = sessions.load(tmp_path, config.load(tmp_path / "config.toml"))
    assert intervals.stubs(tmp_path) == 1
    assert len(m) == 1 and m["sport"][0] == "ride" and m["zone"][0] == "Europe/London" and pd.isna(m["max_altitude"][0])


def test_sport_names_from_both_sources():
    assert family_of("Weight Training", False) == family_of("WeightTraining", False) == "gym"
    assert family_of("Rowing", True) == "water" and family_of("Rowing", False) == "erg"
    assert {family_of(t, False) for t in ("Run", "Trail Run", "Virtual Run", "Treadmill")} == {"run"}
    assert {family_of(t, False) for t in ("Ride", "VirtualRide", "Gravel Ride", "Indoor Cycling", "E-Bike Ride")} == {"ride"}
    assert family_of("Indoor Rowing", True) == "erg"
    assert family_of("Underwater Hockey", True) == "other"


def test_cities_are_where_they_should_be():
    assert len(geo.cities()) > 200
    assert all(geo.zone_at(*at) for at in geo.cities().values())
    assert geo.country_of(geo.zone_at(*geo.find_city("hanoi")))["name"] == "Vietnam"
    name, km = geo.furthest_reached(geo.find_city("London"), 400)
    assert 160 <= km <= 400 and name
    assert geo.furthest_reached(geo.find_city("Honolulu"), 500) is None


def test_home_is_trimmed_off_tracks():
    track = [(51.5 + i / 1000, -0.1) for i in range(40)]  # a point every 111 m
    cut = trim(track, 0.5)
    assert cut and min(geo.km_between(p, e) for p in cut for e in (track[0], track[-1])) > 0.5
    assert trim(track[:5], 0.5) == [] and svg([[]]) is None


def test_run_maps_are_only_drawn_on_request(tmp_path):
    demo.write(tmp_path / "r", "runner")
    cfg = config.load(tmp_path / "r" / "config.toml")
    assert choose.build(tmp_path / "r", cfg)[0]["homeTurf"]
    del cfg["home_turf"]
    data = choose.build(tmp_path / "r", cfg)[0]
    assert data["homeTurf"] is None and "track" not in json.dumps(data)


def test_check_names_the_same_peaks_as_the_video(tmp_path, capsys):
    demo.write(tmp_path / "t", "triathlete")
    cfg = config.load(tmp_path / "t" / "config.toml")
    peaks = choose.build(tmp_path / "t", cfg)[0]["peaks"]
    check.report(tmp_path / "t", cfg)
    out = capsys.readouterr().out
    assert len(peaks) > 1 and all(f"{p['date']}  {p['name']}  ({p['m']:,.0f} m)" in out for p in peaks)
    assert "overlap" not in out


def test_own_scenes_and_captions(tmp_path):
    demo.write(tmp_path / "r", "rower")
    cfg = config.load(tmp_path / "r" / "config.toml")
    (tmp_path / "r" / "scenes").mkdir()
    (tmp_path / "r" / "scenes" / "coffee.tsx").write_text("", encoding="utf-8")
    cfg["scenes"] = {"keep": ["months"]}
    cfg["captions"] = {"months": {"sub": "Busy."}, "coffee": {"foot": "x"}}
    p = choose.build(tmp_path / "r", cfg)[0]["profile"]
    assert p["scenes"][-2:] == ["coffee", "finale"] and p["captions"]["months"]["sub"] == "Busy."
    cfg["scenes"] = {"order": ["title", "coffee", "year", "finale"]}
    assert choose.build(tmp_path / "r", cfg)[0]["profile"]["scenes"] == ["title", "coffee", "year", "finale"]
    cfg["captions"] = {"tea": {"sub": "x"}}
    with pytest.raises(UserError, match="unknown scene tea"):
        choose.build(tmp_path / "r", cfg)


def test_scenes_are_picked_for_the_person(tmp_path):
    def scenes(name, rows):
        (tmp_path / name).mkdir()
        return choose.build(*person(tmp_path / name, rows))[0]["profile"]["scenes"]

    days = [f"{d:%b %d, %Y}, 9:00:00 AM" for d in pd.date_range("2025-01-06", "2025-12-20", freq="2D")]
    track = [row(i, d, "Swim" if i % 2 else "Run", high=40) for i, d in enumerate(days)]
    hills = [row(i, d, "Hike" if i % 5 == 0 else "Run", hours=7 if i % 5 == 0 else 1, high=3000 if i == 50 else 60) for i, d in enumerate(days)]
    assert "highest" not in scenes("track", track) and "highest" in scenes("hills", hills)


def test_agreed_order_is_never_trimmed(tmp_path):
    demo.write(tmp_path / "t", "triathlete")
    cfg = config.load(tmp_path / "t" / "config.toml")
    cfg["scenes"] = {"order": pick.ORDER}
    assert sum(choose.build(tmp_path / "t", cfg)[0]["profile"]["bars"].values()) * 2 > 120


def runs(speeds, **kw):
    return [row(i, f"{d:%b %d, %Y}, 9:00:00 AM", km=v, **kw) for i, (d, v) in enumerate(zip(pd.date_range("2025-01-06", periods=len(speeds), freq="5D"), speeds))]


def progress_of(folder, rows, toml=""):
    folder.mkdir()
    return choose.build(*person(folder, rows, toml))[0]["progress"]


def test_getting_faster(tmp_path):
    p = progress_of(tmp_path / "faster", runs([10 + 2 * i / 59 for i in range(60)]))
    assert [c["sport"] for c in p["charts"]] == ["run"] and p["charts"][0]["months"][0]["t"] == "5:57" and p["big"].endswith("seconds") and p["rest"] == "faster per km."
    assert progress_of(tmp_path / "same", runs([10 + (i % 3) for i in range(60)])) is None
    assert progress_of(tmp_path / "slower", runs([12 - 2 * i / 59 for i in range(60)])) is None
    # tide and wind decide speed on the water, so that has to be asked for
    rowing = runs([10 + 2 * i / 59 for i in range(60)], kind="Rowing")
    assert progress_of(tmp_path / "water", rowing) is None
    assert progress_of(tmp_path / "asked", rowing, '[progress]\nsport = "water"\n')["rest"] == "faster per 500 m."


@pytest.mark.parametrize("want", [{"main": "#00205b", "second": "#ffffff"}, {"main": "#c8102e", "second": "#000000"}, {"main": "#c8102e", "second": "#d4182f"}, {"main": "#ffd100", "background": "#1b0f2e"}])
def test_club_colours_can_be_read_and_told_apart(want):
    cats = [{"id": i, "label": i, "color": c} for i, c in zip(["run", "ride", "swim", "gym", "rest"], ["#3987e5", "#e0652f", "#1fae7b", "#d39200", "#c65bb0"])]
    got, says = colours.scheme(want, cats)
    assert colours.contrast(got["accent"], got["bg"]) >= 4.5 and colours.contrast("#eef3f6", got["bg"]) >= 10
    assert all(colours.contrast(c["color"], got["bg"]) >= 2.95 for c in cats)
    clash = want.get("second") == "#d4182f"
    assert any("hard to tell apart" in s for s in says) == clash


def test_bad_colours_are_explained(tmp_path):
    for bad, why in (('main = "red"', "should be a colour"), ('background = "#ffffff"', "too light"), ('shirt = "#123456"', "can set")):
        with pytest.raises(UserError, match=why):
            person(tmp_path, [], f"[colours]\n{bad}\n")


def test_every_sport_that_got_faster_is_shown(tmp_path):
    def year(*kinds):  # (type, speed at the start, gain)
        return [[f"{k}{r[0]}", *r[1:]] for k, v, gain in kinds for r in runs([v * (1 + gain * i / 59) for i in range(60)], kind=k)]

    run, ride, swim = ("Run", 10, 0.2), ("Ride", 25, 0.1), ("Swim", 2.5, 0.15)
    tri = progress_of(tmp_path / "three", year(run, ride, swim))
    assert tri["rest"] == "at all three." and len(tri["charts"]) == 3
    assert progress_of(tmp_path / "two", year(run, ride, ("Swim", 2.5, 0)))["rest"] == "out of three."
    assert progress_of(tmp_path / "both", year(run, ride))["rest"] == "at both."
    assert progress_of(tmp_path / "one", year(run, ("Ride", 25, 0)))["rest"] == "faster per km."
    assert len(progress_of(tmp_path / "list", year(run, ride, swim), '[progress]\nsport = ["run", "swim"]\n')["charts"]) == 2
    with pytest.raises(UserError, match="needs a sport"):
        progress_of(tmp_path / "bad", year(run), '[progress]\nsport = ["run", "chess"]\n')


@pytest.mark.parametrize("clock, freq, kind", [("6:15:00 AM", "3D", "early"), ("9:00:00 AM", "3D", "morning"), ("12:30:00 PM", "B", "lunch"), ("3:00:00 PM", "3D", "afternoon"), ("6:00:00 PM", "B", "after-work"), ("9:30:00 PM", "3D", "night"), ("12:30:00 AM", "3D", "night")])
def test_athlete_types(tmp_path, clock, freq, kind):
    rows = [row(i, f"{d:%b %d, %Y}, {clock}") for i, d in enumerate(pd.date_range("2025-01-06", "2025-03-20", freq=freq))]
    data = choose.build(*person(tmp_path, rows), dt.date(2025, 3, 25))[0]
    a = data["athlete"]
    assert a["kind"] == kind and len(a["on"]) == len(data["dots"])


def test_weekend_warrior_and_all_hours(tmp_path):
    def kind(name, whens):
        (tmp_path / name).mkdir()
        return choose.build(*person(tmp_path / name, [row(i, f"{w:%b %d, %Y, %I:%M:%S %p}") for i, w in enumerate(whens)]))[0]["athlete"]

    days = pd.date_range("2025-01-01", "2025-12-30", freq="D")
    assert kind("weekend", [d + pd.Timedelta(hours=8 + i % 12) for i, d in enumerate(days) if d.day_of_week >= 5])["kind"] == "weekend"
    assert kind("all", [d + pd.Timedelta(hours=[6, 8, 9, 10, 12, 14, 15, 16, 18, 19][i % 10]) for i, d in enumerate(days[::2])])["kind"] == "any"
    assert kind("few", days[:10]) is None


def weekly(start, end, kind="Run", hours=1.0, km=10.0, first=1):
    return [row(first + i, f"{d:%b %d, %Y}, 9:00:00 AM", kind, hours, km) for i, d in enumerate(pd.date_range(start, end, freq="7D"))]


def test_streak_carries_over_from_the_year_before(tmp_path):
    rows = weekly("2024-10-07", "2025-02-24") + weekly("2025-04-07", "2025-05-05", first=100)
    d, cfg = person(tmp_path, rows)
    s = choose.build(d, cfg, dt.date(2025, 5, 31))[0]["streak"]
    # 9 weeks in 2025 (6 Jan to 24 Feb, plus the week of 1 January, which had a session on 30 December) and 12 before it
    assert (s["weeks"], s["carried"], s["start"], s["since"]) == (21, 12, 0, "2024-10-07")
    cfg["history"] = False
    s = choose.build(d, cfg, dt.date(2025, 5, 31))[0]["streak"]
    assert (s["weeks"], s["carried"]) == (8, 0)


def test_a_longer_streak_later_in_the_year_wins(tmp_path):
    rows = weekly("2024-12-02", "2025-01-13") + weekly("2025-03-03", "2025-06-30", first=100)
    s = choose.build(*person(tmp_path, rows), dt.date(2025, 6, 30))[0]["streak"]
    assert (s["weeks"], s["carried"]) == (18, 0)


def test_gains_on_last_year_and_lifetime_totals(tmp_path):
    rows = weekly("2023-01-02", "2023-12-25", "Run", km=8) + weekly("2024-01-01", "2024-12-23", "Run", km=8, first=100) + weekly("2024-01-03", "2024-12-25", "Ride", 2, 60, first=200)
    rows += weekly("2025-01-06", "2025-12-29", "Run", km=12, first=300) + weekly("2025-01-08", "2025-12-31", "Ride", 2, 40, first=400) + weekly("2025-01-10", "2025-12-26", "Swim", 1, 2, first=500)
    data = choose.build(*person(tmp_path, rows))[0]
    tops = {r["name"]: r["change"] for r in data["topSports"]}
    assert tops == {"Running": "+50% on 2024", "Cycling": None, "Swimming": "New"}  # cycling fell, which is never said
    life = data["before"]["lifetime"]
    assert life["since"] == 2023 and [y["y"] for y in life["years"]] == [2023, 2024, 2025] and life["sessions"] == 52 + 104 + 155
    gains = {s[3]: s[4] if len(s) > 4 else None for s in data["profile"]["finale"]}
    assert gains["covered"] is None  # fewer km: 2,806 against 3,536
    assert (gains["of training"], gains["on 155 days"]) == ("+33% on 2024", "+49% on 2024")


def test_no_history_without_earlier_years(tmp_path):
    data, left_out, _ = choose.build(*person(tmp_path, weekly("2025-01-06", "2025-12-29")))
    assert data["before"] == {"last": None, "lifetime": None} and data["streak"]["carried"] == 0
    assert "lifetime" in left_out and "top-sports" in left_out


def test_distance_not_compared_when_last_year_lacks_it():
    import pandas as pd
    from yearvideo import history
    now = pd.DataFrame({"km": [10.0] * 8 + [0.0] * 2})
    assert history.fair_km(pd.DataFrame({"km": [9.0] * 7 + [0.0] * 3}), now)
    assert not history.fair_km(pd.DataFrame({"km": [9.0] * 2 + [0.0] * 8}), now)
