import datetime as dt
import json

import pandas as pd
import pytest

from yearvideo import check, choose, config, demo, geo, sessions, stats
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
    data, left_out = choose.build(folder, config.load(folder / "config.toml"))
    json.dumps(data, allow_nan=False)
    assert set(data["profile"]["scenes"]) | set(left_out) == set(choose.ORDER)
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
