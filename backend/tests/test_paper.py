import pytest

from backend.tests.test_tournament import A, B, cup, join, play  # noqa: F401  `cup` is a fixture

KEY = {"X-Paper-Key": "editor"}
STORY = {
    "language": "en-IN",
    "headline": "Toofani Tiger rules the akhada",
    "story": "Toofani Tiger did 10 clean reps for 100 points. Bijli Falcon did 6 and blames the floor. The floor has no comment today.",
}


@pytest.fixture
def paper(cup, monkeypatch):  # noqa: F811
    """An app where two players have played, on the morning after."""
    monkeypatch.setenv("PAPER_KEY", "editor")

    def start(**options):
        app = cup(**options)
        join(app, A, "Toofani Tiger"), join(app, B, "Bijli Falcon")
        play(app, A, clean=10, points=100), play(app, B, clean=6, points=60)
        app.said = lambda device, text: app.post("/api/paper/quote", json={"device": device, "quote": text})
        app.submit = lambda **change: app.post("/api/paper", json={**STORY, **change}, headers=KEY)
        app.read = lambda language="en-IN": app.get("/api/paper", params={"language": language}).json()
        return app

    return start


def test_the_facts_are_yesterday_on_the_board(paper):
    app = paper()
    app.clock.wait(days=1)
    facts = app.get("/api/paper/facts", headers=KEY).json()
    assert facts["date_of_the_news"] == "2026-12-25" and facts["day_of_the_tournament"] == 1
    assert (facts["players_yesterday"], facts["matches_yesterday"], facts["clean_reps_yesterday"]) == (2, 2, 16)
    assert facts["best_yesterday"][0] == {"place": 1, "name": "Toofani Tiger", "points": 100, "clean_reps": 10}
    assert facts["favourite_exercise_yesterday"] == "squats" and not facts["tournament_ended_yesterday"]
    app.clock.wait(days=6)
    facts = app.get("/api/paper/facts", headers=KEY).json()
    assert facts["day_of_the_tournament"] == 7 and facts["tournament_ended_yesterday"]
    # Nobody played yesterday, and it says so.
    assert facts["players_yesterday"] == 0 and facts["best_yesterday"] == [] and len(facts["tournament_so_far"]) == 2


def test_only_the_agent_can_write(paper, monkeypatch):
    app = paper()
    for headers in ({}, {"X-Paper-Key": "wrong"}, {"X-Paper-Key": ""}):
        assert app.get("/api/paper/facts", headers=headers).status_code == 403
        assert app.post("/api/paper", json=STORY, headers=headers).status_code == 403
    monkeypatch.delenv("PAPER_KEY")
    assert app.get("/api/paper/facts", headers={"X-Paper-Key": ""}).status_code == 403


def test_a_paper_is_printed_and_gets_old(paper):
    app = paper()
    assert app.read() == {}
    app.clock.wait(days=1)
    assert app.submit().json() == {"ok": True}
    assert app.read()["headline"] == STORY["headline"] and app.read()["day"] == "2026-12-26"
    # Another language reads the English one until its own is there.
    assert app.read("hi-IN")["language"] == "en-IN"
    hindi = {"headline": "Toofani Tiger का जलवा", "story": "Toofani Tiger ने १० साफ़ रेप किए और 100 अंक पाए। Bijli Falcon ने 6 किए और फ़र्श को दोष दिया। फ़र्श चुप है।"}
    assert app.submit(language="hi-IN", **hindi).status_code == 200
    assert app.read("hi-IN")["story"] == hindi["story"]
    # It stays, with its own date, while nobody writes a new one: also when the next tournament has started.
    app.clock.wait(days=13)
    assert app.read()["day"] == "2026-12-26"
    app.clock.wait(days=1)
    assert app.read() == {}


@pytest.mark.parametrize("change, why", [
    ({"story": STORY["story"].replace("10 clean", "12 clean")}, "12"),
    ({"language": "hi-IN"}, "Hindi"),
    ({"headline": "A quiet day in the akhada", "story": STORY["story"].replace("Toofani Tiger", "The leader")}, "Toofani Tiger"),
    ({"story": STORY["story"] + " Desi Rocket 42 cheered."}, "Desi Rocket 42"),
    ({"story": STORY["story"] + " More on www.example.com"}, "links"),
    ({"story": STORY["story"] + " Well done, brother."}, "man or a woman"),
])
def test_what_is_not_true_or_kind_is_refused_with_the_reason(paper, change, why):
    app = paper()
    app.clock.wait(days=1)
    answer = app.submit(**change)
    assert answer.status_code == 422 and why in answer.json()["detail"]
    assert app.read() == {}


def test_prism_has_the_last_word(paper):
    for rude, status in ((0.9, 422), (None, 503)):
        app = paper()
        app.clock.wait(days=1)
        from backend.sarvam import Sarvam
        import httpx
        answer = lambda _: httpx.Response(200, json={"answers": {"answer": {"noul": rude}}}) if rude else httpx.Response(500, json={})  # noqa: E731
        app.app.state.paper._client = Sarvam(httpx.MockTransport(answer))
        assert app.submit().status_code == status
        assert app.read() == {}


def test_quotes_are_printed_the_next_day_in_the_players_words(paper):
    app = paper()
    assert app.said("d" * 32, "I never joined").status_code == 409
    assert app.said(A, "Call me on 98765 43210").status_code == 422
    assert app.said(A, "The floor moved, not me.").status_code == 200
    assert app.said(A, "Bring water.\n You will need it.").status_code == 200
    assert app.said(B, "I will be back.").status_code == 200
    assert app.said(B, None).status_code == 200  # changed their mind
    app.clock.wait(days=1)
    # The agent never sees them.
    assert "water" not in app.get("/api/paper/facts", headers=KEY).text
    app.submit()
    assert app.read()["quotes"] == [{"name": "Toofani Tiger", "text": "Bring water. You will need it."}]


def test_leaving_takes_the_player_out_of_the_paper(paper):
    app = paper()
    app.said(A, "The floor moved, not me.")
    app.clock.wait(days=1)
    app.submit()
    assert "players" not in app.read()
    # Also under a new name: the paper still has the old one.
    app.clock.wait(minutes=1)
    assert join(app, A, "Desi Rocket").status_code == 200
    app.post("/api/tournament/leave", json={"device": A})
    assert app.read() == {}
    assert "Toofani" not in app.get("/api/paper/facts", headers=KEY).text


def test_only_so_many_texts_a_day(paper, monkeypatch):
    monkeypatch.setattr("backend.paper.A_DAY", 2)
    app = paper()
    app.clock.wait(days=1)
    assert [app.submit().status_code for _ in range(3)] == [200, 200, 429]


@pytest.mark.parametrize("line", [
    "Find me on t.me/champion", "T . me / champion is me", "champion.com is mine", "Ｗｗｗ．champion．com", "Call 98.76.54.32.10", "Call 9_8_7_6_5_4_3_2",
    "I am fu\u200bck", "f\u200duck the floor", "won \u202eenalp", "\u2066hi there",
    "fu\u034fck", "fu\ufe01ck", "fu\u3164ck", "f\u0443ck the floor", "fu\u094dck", "\U0001f175\U0001f184ck",
])
def test_quotes_cannot_hide_links_numbers_or_rude_words(paper, line):
    assert paper().said(A, line).status_code == 422


@pytest.mark.parametrize("line", ["My legs went on strike... but I won!", "मैंने 10 रेप किए। क्\u200dया बात है!", "ഞാൻ ജയിച്ചു. ഇനി ചായ!", "I won ❤️ 💪", "Plankमें मज़ा आया"])
def test_ordinary_quotes_are_kept(paper, line):
    app = paper()
    assert app.said(A, line).status_code == 200


def test_a_player_who_leaves_during_the_check_is_not_printed(paper):
    app = paper()
    app.clock.wait(days=1)
    editor = app.app.state.paper
    real = editor._client.probability

    async def slow(**question):
        from backend.tournament import Player
        await editor._cup.leave(Player(device=A))
        return await real(**question)

    editor._client.probability = slow
    assert app.submit().status_code == 409 and app.read() == {}
    join(app, A, "Toofani Tiger")
    assert app.said(A, "The floor moved, not me.").status_code == 409
