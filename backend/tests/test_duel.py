import json
import time

import httpx
import pytest
from starlette.websockets import WebSocketDisconnect

from backend.duel import Times
from backend.main import create_app
from backend.sarvam import Sarvam
from fastapi.testclient import TestClient

FAST = Times(countdown=0.1, live=0.8, counting=0.15, between_lines=0.1, look=0.05, fastest_rep=0.05)


@pytest.fixture
def prompts(monkeypatch):
    monkeypatch.setenv("SARVAM_API_KEY", "placeholder")
    return []


def make_client(prompts, times=FAST):
    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        if request.url.path != "/v2/chat/completions" or "response_format" in body:
            return httpx.Response(500, json={})
        prompts.append(body["messages"])
        return httpx.Response(200, json={"choices": [{"message": {"content": "What a race!"}}]})

    return TestClient(create_app(Sarvam(httpx.MockTransport(handler)), duel_times=times))


def until(socket, wanted, lines=None):
    """Reads until the room is as wanted, and returns it."""
    for _ in range(200):
        message = socket.receive_json()
        if "line" in message and lines is not None:
            lines.append(message["line"]["text"])
        if "end" in message:
            raise AssertionError(message)
        if "room" in message and wanted(message["room"]):
            return message["room"]
    raise AssertionError("never happened")


def phase(name):
    return lambda room: room["phase"] == name


def open_room(socket, language="hi-IN"):
    socket.send_json({"do": "open", "language": language, "exercise": "squats"})
    return socket.receive_json()["seat"]


def test_a_whole_duel(prompts):
    with make_client(prompts) as client, client.websocket_connect("/api/duel") as one, client.websocket_connect("/api/duel") as two:
        seat = open_room(one)
        assert until(one, phase("waiting"))["rival"] is None
        two.send_json({"do": "join", "language": "ta-IN", "room": seat["room"]})
        assert two.receive_json()["seat"]["key"] != seat["key"]
        joined = until(two, phase("ready"))
        assert joined["exercise"] == "squats" and joined["you"]["name"] != joined["rival"]["name"]
        assert not any(char.isdigit() for char in joined["you"]["name"])

        one.send_json({"do": "rep", "n": 1, "clean": True})  # too early, so it is ignored
        for player in (one, two):
            player.send_json({"do": "ready"})
        assert until(one, phase("live"))["you"]["clean"] == 0
        for n, clean in [(1, True), (2, False), (3, True), (3, True)]:  # the last is a repeat
            one.send_json({"do": "rep", "n": n, "clean": clean})
        two.send_json({"do": "rep", "n": 1, "clean": True})
        lines = []
        mine, theirs = until(one, phase("over"), lines), until(two, phase("over"))
        assert (mine["you"]["clean"], mine["rival"]["clean"]) == (2, 1) == (theirs["rival"]["clean"], theirs["you"]["clean"])
        assert lines

        one.send_json({"do": "again"})
        assert until(two, lambda room: room["rival"]["again"])["phase"] == "over"
        two.send_json({"do": "again"})
        assert until(one, phase("ready"))["you"] == {**mine["you"], "clean": 0, "ready": False, "again": False}
    # Each player hears it in their own language.
    said = [system["content"] for system, _ in prompts]
    assert any("Hindi" in text for text in said) and any("Tamil" in text for text in said)
    assert any("wins with 2 clean reps" in facts["content"] for _, facts in prompts)


def test_a_dropped_player_comes_back_to_their_seat(prompts):
    with make_client(prompts) as client, client.websocket_connect("/api/duel") as two:
        with client.websocket_connect("/api/duel") as one:
            seat = open_room(one)
        two.send_json({"do": "join", "language": "hi-IN", "room": seat["room"]})
        assert until(two, phase("ready"))["rival"]["online"] is False
        with client.websocket_connect("/api/duel") as back:
            back.send_json({"do": "back", "language": "hi-IN", **seat})
            assert back.receive_json()["seat"] == seat
            assert until(two, lambda room: room["rival"]["online"])
            back.send_json({"do": "leave"})
            while "end" not in (message := two.receive_json()):
                pass
            assert message == {"end": "left"}


@pytest.mark.parametrize(
    "hello, reason",
    [
        ({"do": "join", "language": "hi-IN", "room": "nope"}, "gone"),
        ({"do": "open", "language": "hi-IN"}, "busy"),
        ({"do": "open", "language": "hi-IN", "exercise": "say anything"}, "gone"),
        ({"do": "ready"}, "gone"),
    ],
)
def test_bad_greetings_are_refused(prompts, hello, reason):
    with make_client(prompts) as client, client.websocket_connect("/api/duel") as socket:
        socket.send_json(hello)
        assert socket.receive_json() == {"end": reason}


def test_a_room_takes_two_and_a_seat_needs_its_key(prompts):
    with make_client(prompts) as client:
        connect = lambda: client.websocket_connect("/api/duel")
        with connect() as one, connect() as two, connect() as three, connect() as thief:
            seat = open_room(one)
            two.send_json({"do": "join", "language": "hi-IN", "room": seat["room"]})
            until(two, phase("ready"))
            three.send_json({"do": "join", "language": "hi-IN", "room": seat["room"]})
            assert three.receive_json() == {"end": "full"}
            thief.send_json({"do": "back", "language": "hi-IN", "room": seat["room"], "key": "guess"})
            assert thief.receive_json() == {"end": "gone"}


def test_reps_faster_than_a_person_do_not_count(prompts):
    slow = Times(countdown=0.05, live=0.5, counting=0.05, between_lines=9, look=0.05, fastest_rep=0.5)
    with make_client(prompts, slow) as client, client.websocket_connect("/api/duel") as one, client.websocket_connect("/api/duel") as two:
        seat = open_room(one)
        two.send_json({"do": "join", "language": "hi-IN", "room": seat["room"]})
        until(two, phase("ready"))
        for player in (one, two):
            player.send_json({"do": "ready"})
        until(one, phase("live"))
        for n in range(1, 40):
            one.send_json({"do": "rep", "n": n, "clean": True})
        assert until(one, phase("over"))["you"]["clean"] <= 4


def test_only_our_frontend_may_connect(prompts, monkeypatch):
    monkeypatch.setenv("PROXY_SECRET", "secret")
    with make_client(prompts) as client:
        with pytest.raises(WebSocketDisconnect), client.websocket_connect("/api/duel"):
            pass
        with client.websocket_connect("/api/duel", headers={"x-proxy-secret": "secret"}) as socket:
            assert open_room(socket)["room"]


def test_two_players_share_one_voice(prompts):
    spoken = []

    def handler(request):
        if request.url.path == "/text-to-speech":
            spoken.append(request)
            return httpx.Response(200, json={"audios": ["bXAz"]})
        return httpx.Response(200, json={"choices": [{"message": {"content": "Go!"}}]})

    client = TestClient(create_app(Sarvam(httpx.MockTransport(handler))))
    line = {"language": "hi-IN", "kind": "start", "exercise": "squats", "rep": 0, "target": 8, "clean": 0}
    with client:
        line_id = client.post("/api/commentary", json=line).json()["id"]
        assert [client.get(f"/api/speech/{line_id}").content for _ in range(2)] == [b"mp3", b"mp3"]
    assert len(spoken) == 1


def test_one_address_cannot_fill_every_room(prompts):
    with make_client(prompts) as client:
        answers = []
        for _ in range(9):
            with client.websocket_connect("/api/duel") as socket:
                socket.send_json({"do": "open", "language": "hi-IN", "exercise": "squats"})
                answers.append(socket.receive_json())
        assert all("seat" in answer for answer in answers[:8]) and answers[8] == {"end": "busy"}


def test_an_empty_room_is_dropped_sooner(prompts, monkeypatch):
    monkeypatch.setattr("backend.duel.EMPTY_SECONDS", 0)
    with make_client(prompts) as client:
        with client.websocket_connect("/api/duel") as one:
            seat = open_room(one)
        with client.websocket_connect("/api/duel") as two:
            two.send_json({"do": "join", "language": "hi-IN", "room": seat["room"]})
            assert two.receive_json() == {"end": "gone"}


POSE = [0, -160, *range(24)]


def test_a_friend_sees_the_player_move(prompts):
    with make_client(prompts) as client, client.websocket_connect("/api/duel") as one, client.websocket_connect("/api/duel") as two:
        one.send_json({"do": "open", "language": "hi-IN", "exercise": "squats", "poses": True})
        first = one.receive_json()
        assert first["poses"] is True
        one.send_json({"do": "pose", "p": POSE})  # nobody is there to see it
        two.send_json({"do": "join", "language": "hi-IN", "room": first["seat"]["room"], "poses": True})
        until(two, phase("ready"))
        until(one, phase("ready"))
        time.sleep(0.1)
        one.send_json({"do": "pose", "p": POSE})
        assert two.receive_json() == {"pose": POSE}
        # Faster than anyone can see is not passed on, and neither player hears their own.
        time.sleep(0.1)
        for _ in range(5):
            two.send_json({"do": "pose", "p": POSE})
        two.send_json({"do": "ready"})
        assert one.receive_json() == {"pose": POSE}
        assert "room" in one.receive_json()


def test_an_older_app_gets_no_poses(prompts):
    with make_client(prompts) as client, client.websocket_connect("/api/duel") as one, client.websocket_connect("/api/duel") as two:
        two_room = open_room(one)["room"]
        two.send_json({"do": "join", "language": "hi-IN", "room": two_room, "poses": True})
        until(two, phase("ready"))
        until(one, phase("ready"))
        two.send_json({"do": "pose", "p": POSE})
        two.send_json({"do": "ready"})
        assert "room" in one.receive_json()


@pytest.mark.parametrize("pose", [POSE[:-1], [*POSE, 1], [*POSE[:-1], 251], [*POSE[:-1], "x"], None])
def test_a_pose_that_makes_no_sense_ends_the_visit(prompts, pose):
    with make_client(prompts) as client, client.websocket_connect("/api/duel") as one:
        open_room(one)
        until(one, phase("waiting"))
        one.send_json({"do": "pose", "p": pose})
        assert one.receive_json() == {"end": "gone"}
