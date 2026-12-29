import json
import os
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient
from pymongo import MongoClient

from backend.main import create_app
from backend.names import Names
from backend.sarvam import Sarvam
from backend.tournament import Score, Tournament, cup_of

URI = os.environ.get("LOCAL_MONGODB_URI", "")
A, B, C = ("a" * 32, "b" * 32, "c" * 32)


class Clock:
    now = datetime(2026, 12, 25, 6, 30, tzinfo=timezone.utc)  # Friday noon in India

    def __call__(self):
        return self.now

    def wait(self, **time):
        self.now += timedelta(**time)


def sarvam(rude=0.05, names=("Turbo Peacock", "Dhakad Tiger")):
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/v2/systemone":
            return httpx.Response(200, json={"answers": {"answer": {"noul": rude}}}) if rude is not None else httpx.Response(500, json={})
        return httpx.Response(200, json={"choices": [{"message": {"content": json.dumps({"names": names})}}]})

    return Sarvam(httpx.MockTransport(handler))


@pytest.fixture
def cup(monkeypatch):
    """Starts an app on an empty database of its own."""
    monkeypatch.setenv("SARVAM_API_KEY", "placeholder")
    if not URI:
        pytest.skip("needs LOCAL_MONGODB_URI, which docker compose sets")
    mongo = MongoClient(URI, serverSelectionTimeoutMS=2000)
    mongo.admin.command("ping")
    database, open_clients = f"test_{uuid4().hex}", []

    def start(**options):
        client, clock = sarvam(**options), Clock()
        app = TestClient(create_app(client, Tournament(Names(client), URI, database, clock)))
        app.__enter__()
        open_clients.append(app)
        app.clock = clock
        return app

    yield start
    for app in open_clients:
        app.__exit__(None, None, None)
    mongo.drop_database(database)


def join(app, device, name):
    return app.post("/api/tournament/join", json={"device": device, "name": name})


def play(app, device, clean=10, points=None, reps=None, at=None):
    app.clock.wait(minutes=3)
    points = clean * 10 if points is None else points
    body = {"device": device, "match": at or app.clock.now.isoformat().replace("+00:00", "Z"), "points": points,
            "rounds": [{"exercise": "squats", "reps": reps or max(1, clean), "clean": clean}]}
    return app.post("/api/tournament/score", json=body)


def board(app, device=None):
    return app.post("/api/tournament", json={"device": device}).json()


def names(rows):
    return [row["name"] for row in rows]


def test_players_are_ranked_by_points_then_clean_reps(cup):
    app = cup()
    assert board(app)["all"] == []
    for device, name in ((A, "Toofani Tiger"), (B, "Bijli Falcon"), (C, "Desi Rocket")):
        assert join(app, device, name).json() == {"name": name}
    play(app, A, clean=10, points=100)
    play(app, B, clean=6, points=80)
    play(app, B, clean=2, points=20)
    play(app, C, clean=10, points=160)
    seen = board(app, B)
    assert names(seen["all"]) == ["Desi Rocket", "Toofani Tiger", "Bijli Falcon"]
    assert [row["me"] for row in seen["all"]] == [False, False, True] and seen["name"] == "Bijli Falcon"
    assert not any("id" in key for row in seen["all"] for key in row)


def test_a_player_outside_the_top_ten_still_sees_their_place(cup):
    app = cup()
    for number in range(12):
        join(app, f"{number:032x}", f"Player {number:02}")
        play(app, f"{number:032x}", clean=20 - number)
    seen = board(app, f"{11:032x}")["all"]
    assert [row["rank"] for row in seen] == [*range(1, 11), 12] and seen[-1]["me"]
    assert len(board(app)["all"]) == 10


def test_a_tournament_lasts_seven_days_in_india(cup):
    app = cup()
    join(app, A, "Toofani Tiger")
    app.clock.now = datetime(2026, 12, 24, 18, 30, tzinfo=timezone.utc)  # the first minute of 25 December in India
    play(app, A)
    assert board(app)["secondsLeft"] == 7 * 86400 - 180
    app.clock.wait(days=1)
    assert names(board(app)["all"]) == ["Toofani Tiger"] and board(app)["today"] == []
    app.clock.now = datetime(2026, 12, 31, 18, 29, tzinfo=timezone.utc)  # 23:59 on 31 December in India
    assert names(board(app)["all"]) == ["Toofani Tiger"] and board(app)["secondsLeft"] == 60
    app.clock.wait(minutes=1)
    fresh = board(app)
    assert fresh["all"] == [] and names(fresh["champions"]) == ["Toofani Tiger"]
    assert cup_of(app.clock.now)[0] == "2027-01-01"


def test_impossible_scores_are_refused(cup):
    app = cup()
    join(app, A, "Toofani Tiger")
    assert play(app, B).status_code == 409  # never joined
    assert play(app, A, clean=10, points=170).status_code == 422  # the most is 160
    assert play(app, A, clean=10, points=90).status_code == 422
    assert play(app, A, clean=9, reps=5).status_code == 422
    assert play(app, A, clean=31).status_code == 422
    assert play(app, A, clean=20, at="2026-12-25T07:00:00.000Z").status_code == 200
    assert play(app, A, clean=20, at="2026-12-25T07:00:00.000Z").status_code == 200  # a repeat is not counted twice
    app.clock.wait(minutes=-3, seconds=-175)
    assert play(app, A, clean=20).status_code == 409  # 20 reps in 5 seconds
    assert board(app)["all"][0]["points"] == 200


def test_exercises_swapped_half_way_still_count():
    """A plan of 8 rounds becomes 9 when one is swapped after its first rep."""
    rounds = [{"exercise": "squats", "reps": 3, "clean": 0}] * 9
    assert len(Score(device="a" * 32, match="2026-12-25T06:30:00.000Z", points=0, rounds=rounds).rounds) == 9


def test_scores_sent_at_the_same_moment_count_once(cup):
    app = cup()
    join(app, A, "Toofani Tiger")
    app.clock.wait(minutes=3)

    def send(number):
        body = {"device": A, "match": f"2026-12-25T06:3{number}:00.000Z", "points": 100, "rounds": [{"exercise": "squats", "reps": 10, "clean": 10}]}
        return app.post("/api/tournament/score", json=body).status_code

    with ThreadPoolExecutor(8) as pool:
        assert sorted(pool.map(send, range(8))) == [200] + [409] * 7
    assert board(app)["all"][0]["points"] == 100


def test_there_is_a_daily_cap(cup):
    app = cup()
    join(app, A, "Toofani Tiger")
    app.clock.now = datetime(2026, 12, 25, 1, tzinfo=timezone.utc)
    assert [play(app, A, clean=1).status_code for _ in range(41)] == [200] * 40 + [409]
    app.clock.wait(days=1)
    assert play(app, A).status_code == 200


def test_name_checks_count_as_sarvam_calls(cup, monkeypatch):
    monkeypatch.setenv("CALLS_PER_MINUTE", "1")
    app = cup()
    assert join(app, A, "Dhakad Rani").status_code == 200
    assert join(app, B, "Bijli Rani").json() == {"detail": "nameUnchecked"}
    name = app.post("/api/tournament/name").json()["name"]  # the free word list
    assert join(app, B, name).status_code == 200


def test_names_are_checked(cup):
    app = cup()
    assert join(app, A, "  बिजली   रानी ").json() == {"name": "बिजली रानी"}
    assert join(app, A, "Dhakad Rani").json() == {"name": "Dhakad Rani"}  # a change of name
    assert board(app, A)["name"] == "Dhakad Rani"
    for typed, reason in (("dhakad rani", "nameTaken"), ("ab", "nameLength"), ("x" * 21, "nameLength"), ("me@home.com", "nameLetters"),
                          ("Call 98765", "nameLetters"), ("F uck you", "nameRude"), ("DHAKADRAN1", "nameTaken"),
                          ("Dh\u0430kad Rani", "nameLetters"), ("Dhakad\u3164Rani", "nameLetters"), ("Dhakad रानी", "nameLetters")):
        assert join(app, B, typed).json() == {"detail": reason}
    assert join(cup(rude=0.9), B, "Something Mean").json() == {"detail": "nameRude"}
    assert join(cup(rude=None), B, "Cannot Check").json() == {"detail": "nameUnchecked"}


def test_a_suggested_name_works_even_when_sarvam_is_down(cup):
    app = cup(rude=None)
    name = app.post("/api/tournament/name").json()["name"]
    assert join(app, A, name).json() == {"name": name}


def test_leaving_deletes_everything(cup):
    app = cup()
    join(app, A, "Toofani Tiger")
    play(app, A)
    app.post("/api/tournament/leave", json={"device": A})
    assert board(app, A)["all"] == [] and board(app, A)["name"] is None


@pytest.mark.parametrize("uri", ["", "mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=100"])
def test_without_a_database_only_the_tournament_is_closed(monkeypatch, uri):
    monkeypatch.setenv("SARVAM_API_KEY", "placeholder")
    client = sarvam()
    with TestClient(create_app(client, Tournament(Names(client), uri))) as app:
        seen = app.post("/api/tournament", json={})
        assert seen.json().get("open") is False or seen.status_code == 503
        assert join(app, A, "Toofani Tiger").status_code == 503
        line = {"language": "hi-IN", "kind": "rep", "exercise": "squats", "rep": 7, "target": 12, "clean": 6, "faults": []}
        assert app.post("/api/commentary", json=line).status_code == 200
