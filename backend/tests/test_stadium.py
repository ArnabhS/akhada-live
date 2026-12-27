import base64
import json
import time

import httpx
import pytest
from fastapi.testclient import TestClient

from backend import stadium
from backend.main import create_app
from backend.sarvam import Sarvam

STATE = {"do": "state", "phase": "playing", "exercise": "squats", "round": 1, "rounds": 4, "target": 8, "reps": 3, "clean": 2, "combo": 2, "seconds": 20}
MOMENT = {"language": "hi-IN", "kind": "matchOver", "exercise": "squats", "rep": 8, "target": 8, "clean": 7}
POSE = [0, -160, *range(24)]
CLIP = {"content-type": "audio/webm"}


@pytest.fixture
def sent(monkeypatch):
    monkeypatch.setenv("SARVAM_API_KEY", "placeholder")
    return []


def make_client(sent, heard="शाबाश", rude=0.1, written="What a match!"):
    replies = {
        "/v2/chat/completions": {"choices": [{"message": {"content": written}}]},
        "/speech-to-text": {"transcript": heard, "language_code": "hi-IN", "language_probability": 0.99},
        "/translate": {"translated_text": "சபாஷ்"},
        "/v2/systemone": {"answers": {"answer": {"noul": rude}}},
        "/text-to-speech": {"audios": [base64.b64encode(b"mp3").decode()]},
    }

    def handler(request: httpx.Request) -> httpx.Response:
        sent.append(request)
        if request.url.path == "/v2/systemone" and "RUDE" in json.loads(request.content)["state"]:
            return httpx.Response(200, json={"answers": {"answer": {"noul": 0.95}}})
        return httpx.Response(200, json=replies[request.url.path])

    return TestClient(create_app(Sarvam(httpx.MockTransport(handler))))


def get(socket, name):
    """The next message with this in it."""
    for _ in range(50):
        message = socket.receive_json()
        if name in message:
            return message[name]
    raise AssertionError(f"no {name}")


def show(socket, language="ta-IN"):
    socket.send_json({"do": "show", "language": language, "poses": True})
    first = socket.receive_json()
    assert first["poses"] and first["watch"] != first["seat"]["room"]
    return first


def watch(socket, code, language="hi-IN", who="grandmother"):
    socket.send_json({"do": "watch", "room": code, "language": language, "who": who})
    return get(socket, "you")["key"]


def test_a_friend_sees_the_match(sent):
    with make_client(sent) as client, client.websocket_connect("/api/duel") as player:
        code = show(player)["watch"]
        player.send_json(STATE)
        with client.websocket_connect("/api/duel") as fan:
            watch(fan, code)
            assert get(fan, "state") == {**{k: v for k, v in STATE.items() if k != "do"}, "held": 0}  # how it stood before they came
            while get(player, "watching") != 1:
                pass
            player.send_json({"do": "pose", "p": POSE})
            assert get(fan, "pose") == POSE
            player.send_json({"do": "call", "key": "fault-depth"})
            assert get(fan, "key") == "fault-depth"
        assert get(player, "watching") == 0  # and the match goes on
        player.send_json(STATE)
        assert sent == []  # none of this costs anything


def test_a_live_line_is_written_once_for_each_language(sent):
    with make_client(sent) as client:
        line = client.post("/api/commentary", json={**MOMENT, "language": "ta-IN"}).json()
        sent.clear()
        with client.websocket_connect("/api/duel") as player, client.websocket_connect("/api/duel") as one:
            code = show(player)["watch"]
            watch(one, code, "ta-IN")
            with client.websocket_connect("/api/duel") as two, client.websocket_connect("/api/duel") as three:
                watch(two, code, "hi-IN")
                watch(three, code, "hi-IN")
                player.send_json({"do": "call", "moment": {**MOMENT, "language": "ta-IN"}, "line": line["id"]})
                assert get(one, "line") == line  # the player's own language needs nothing new
                assert get(two, "line") == get(three, "line")
        assert len(sent) == 1 and "Hindi" in sent[0].content.decode()


def test_a_tap_reaches_everyone_but_not_too_often(sent):
    with make_client(sent) as client, client.websocket_connect("/api/duel") as player, client.websocket_connect("/api/duel") as fan:
        watch(fan, show(player)["watch"])
        for _ in range(3):
            fan.send_json({"do": "cheer", "tap": "more"})
        assert get(player, "cheer") == get(fan, "cheer") == {"who": "grandmother", "tap": "more"}
        fan.send_json({"do": "here"})
        player.send_json(STATE)
        assert "state" in fan.receive_json()  # the other two were left out
        assert sent == []


def test_a_spoken_cheer_arrives_in_the_players_language(sent, monkeypatch):
    monkeypatch.setattr(stadium, "VOICE_SECONDS", 0)
    with make_client(sent) as client, client.websocket_connect("/api/duel") as player, client.websocket_connect("/api/duel") as fan:
        code = show(player)["watch"]
        headers = {**CLIP, "x-room": code, "x-fan": watch(fan, code)}
        assert client.post("/api/cheer", content=b"clip", headers=headers).json() == {"text": "शाबाश"}
        cheer = get(player, "cheer")
        assert (cheer["who"], cheer["text"]) == ("grandmother", "சபாஷ்")
        assert get(fan, "cheer") == {"who": "grandmother", "text": "शाबाश"}
        client.get(f"/api/speech/{cheer['id']}")
        assert json.loads(sent[-1].content)["text"] == "பாட்டி: சபாஷ்"
        # Three from one viewer is all, and nobody without a place in the crowd may send one.
        assert [client.post("/api/cheer", content=b"clip", headers=headers).status_code for _ in range(3)] == [200, 200, 409]
        assert client.post("/api/cheer", content=b"clip", headers={**headers, "x-fan": "nobody"}).status_code == 404


@pytest.mark.parametrize("heard, rude", [("some abuse", 0.95), ("call me 98765 43210", 0.0), ("see www.example.com", 0.0)])
def test_abuse_and_contact_details_are_not_passed_on(sent, heard, rude):
    with make_client(sent, heard, rude) as client, client.websocket_connect("/api/duel") as player, client.websocket_connect("/api/duel") as fan:
        code = show(player)["watch"]
        headers = {**CLIP, "x-room": code, "x-fan": watch(fan, code)}
        assert client.post("/api/cheer", content=b"clip", headers=headers).status_code == 422
        fan.send_json({"do": "cheer", "tap": "clap"})
        assert get(player, "cheer") == {"who": "grandmother", "tap": "clap"}
        assert client.post("/api/cheer", content=b"clip", headers=headers).json() == {"detail": "wait"}


@pytest.mark.parametrize(
    "written, said",
    [
        ("சபாஷ் கண்ணா!", "சபாஷ் கண்ணா!"),
        ("<cheer>சபாஷ் கண்ணா!</cheer>", "சபாஷ் கண்ணா!"),
        ("சபாஷ் கண்ணா! இன்னும் ஒன்னு பண்ணு. நல்லா பண்ணிட்டு இருக்க. உன்னால முடியும்.", "சபாஷ் கண்ணா! இன்னும் ஒன்னு பண்ணு."),
        ("Here is the translation", "சபாஷ்"),  # not in Tamil, so Mayura does it
        ("சபாஷ் www.example.com", "சபாஷ்"),
        ("சபாஷ் " * 30, "சபாஷ்"),
        ("சபாஷ் RUDE", "சபாஷ்"),  # Prism refuses the translation, though the cheer itself was fine
    ],
)
def test_a_cheer_is_put_into_the_players_language(sent, written, said):
    with make_client(sent, written=written) as client, client.websocket_connect("/api/duel") as player, client.websocket_connect("/api/duel") as fan:
        code = show(player)["watch"]
        client.post("/api/cheer", content=b"clip", headers={**CLIP, "x-room": code, "x-fan": watch(fan, code)})
        assert get(player, "cheer")["text"] == said


def test_silence_is_not_counted(sent):
    with make_client(sent, heard="") as client, client.websocket_connect("/api/duel") as player, client.websocket_connect("/api/duel") as fan:
        code = show(player)["watch"]
        headers = {**CLIP, "x-room": code, "x-fan": watch(fan, code)}
        assert [client.post("/api/cheer", content=b"clip", headers=headers).json() for _ in range(5)] == [{"text": ""}] * 5


def test_the_watch_link_cannot_play_and_the_crowd_has_a_limit(sent, monkeypatch):
    monkeypatch.setattr("backend.duel.MAX_VIEWERS", 1)
    with make_client(sent) as client, client.websocket_connect("/api/duel") as player, client.websocket_connect("/api/duel") as fan:
        first = show(player)
        watch(fan, first["watch"])
        for hello, end in [
            ({"do": "watch", "room": first["watch"]}, "full"),
            ({"do": "watch", "room": "nope"}, "gone"),
            ({"do": "join", "room": first["watch"]}, "gone"),
            ({"do": "join", "room": first["seat"]["room"]}, "gone"),
        ]:
            with client.websocket_connect("/api/duel") as other:
                other.send_json({"language": "hi-IN", **hello})
                assert other.receive_json() == {"end": end}


def test_the_player_ends_it_for_everyone(sent):
    with make_client(sent) as client, client.websocket_connect("/api/duel") as player, client.websocket_connect("/api/duel") as fan:
        first = show(player)
        watch(fan, first["watch"])
        fan.send_json({"do": "state", "phase": "done"})  # a viewer may not do this, and is let go
        with client.websocket_connect("/api/duel") as other:
            watch(other, first["watch"])
            player.send_json({"do": "leave"})
            assert get(other, "end") == "over"


def test_the_player_can_come_back(sent):
    with make_client(sent) as client, client.websocket_connect("/api/duel") as fan:
        with client.websocket_connect("/api/duel") as player:
            first = show(player)
            watch(fan, first["watch"])
            assert get(fan, "online") is True
        while get(fan, "online"):
            pass
        with client.websocket_connect("/api/duel") as back:
            back.send_json({"do": "back", "language": "ta-IN", **first["seat"]})
            assert back.receive_json()["watch"] == first["watch"]
            assert get(fan, "online") is True
            time.sleep(0.06)
            back.send_json({"do": "pose", "p": POSE})
            assert get(fan, "pose") == POSE
