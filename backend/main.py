"""Akhada Live backend: a small FastAPI service in front of the Sarvam APIs."""

import asyncio
import os
import secrets
import time
from collections import OrderedDict
from collections.abc import Callable
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request, Response, WebSocket
from fastapi.responses import JSONResponse
from pymongo.errors import PyMongoError

from .calls import address, settings
from .coach import CloseCall, Moment, backup_line, commentary_prompt, fixed_backup, names_wrong_joint, umpire_question
from .diary import CONTEXT, MAX_NOTE, RULES, SYSTEM, Note, choose, note_question
from .diary import FORMAT as DIARY_FORMAT
from .eye import EYE
from .exercise import FORMAT as EXERCISE_FORMAT
from .exercise import SYSTEM as EXERCISE_SYSTEM
from .exercise import Named, how_to_count, known_exercise
from .drill import MODEL as DRILL_MODEL
from .drill import Mistake, Mistakes, drill_question, plan_drill
from .drona import FORMAT, Ask, decide, drona_prompt, pain_question, reply_language
from .duel import Duels, Times
from .languages import DRONA, LANGUAGES, LanguageCode, Voice, assumes_gender, calling, written_in
from .limits import Limits
from .names import BLOCKED, RUDE, BadName, Names, skeleton
from .sarvam import EDITOR, Sarvam, SarvamError
from .pain import Sore
from .press import AGENT as REPORTER
from .press import Press
from .press import calls_a_day as press_calls_a_day
from .paper import Paper, Quote, Story
from .plan import FORMAT as PLAN_FORMAT
from .plan import MAX_ASKED, ROWS, known, matched, read_rows
from .plan import SYSTEM as PLAN_SYSTEM
from .rivals import RivalId, Rivals
from .rivals import calls_a_day as rival_calls_a_day
from .stadium import CONTACT, cheer_prompt, cheer_question, may_be_said, name_of_fan, trimmed
from .tournament import Join, Player, Refused, Score, Tournament, Viewer

MAX_KEPT_LINES = 500
MAX_KEPT_VOICES = 20
MAX_CLIP_BYTES = 1_000_000  # the app stops recording after 10 seconds
MAX_CHEER_BYTES = 400_000  # and a cheer after 5
MAX_NOTE_BYTES = 2_000_000  # and a diary note after 30
MAX_PHOTO_BYTES = 4_000_000  # the app shrinks photos to well under this
SAMPLE_PLAN = Path(__file__).with_name("sample-plan.jpg")  # for the status page
STATUS_KEPT_SECONDS = 300
PRESS_CALLS_EACH = 2  # a day, for one address
RIVAL_CALLS_EACH = 2
CHAT_SECONDS = 6  # a line later than this is stale; it normally takes under one second


def create_app(sarvam: Sarvam | None = None, tournament: Tournament | None = None, duel_times: Times | None = None, press: Press | None = None, rivals: Rivals | None = None) -> FastAPI:
    client = sarvam or Sarvam()
    limits = Limits()
    cup = tournament or Tournament(Names(client))
    paper = Paper(cup, client)
    # Looking at the board costs no Sarvam credits, so it has its own, wider limits.
    board_limits = Limits(per_minute=60, per_day=50_000, per_day_each=3000)
    # Opening, joining and coming back to a duel room.
    duel_limits = Limits(per_minute=40, per_day=20_000, per_day_each=1000)
    plan_limits = Limits(per_minute=4, per_day=150, per_day_each=15)  # each photo costs about a rupee
    join_limits = Limits(per_minute=30, per_day=2000, per_day_each=300)  # many players can share one Wi-Fi
    # A call with the reporter costs up to 7 rupees, so there are only a few a day.
    reporter = press or Press(client)
    press_limits = Limits(per_minute=2, per_day=max(1, press_calls_a_day()), per_day_each=PRESS_CALLS_EACH)
    callers = rivals or Rivals(client)
    rival_limits = Limits(per_minute=2, per_day=max(1, rival_calls_a_day()), per_day_each=RIVAL_CALLS_EACH)
    # Speech is only made for lines written here, so nobody can send their own text.
    lines: OrderedDict[str, tuple[str, str, Voice]] = OrderedDict()

    # The voices for those lines. Both players in a duel ask for the same one.
    voices: OrderedDict[str, asyncio.Task[bytes]] = OrderedDict()

    # What players said, for the same reason: the text Drona reads always came from a voice clip.
    heard: OrderedDict[str, tuple[str, str | None]] = OrderedDict()

    # Each of those with Drona's reply, so a follow-up such as "why?" makes sense.
    talks: OrderedDict[str, tuple[str, str]] = OrderedDict()
    # What hurts, by the id of what the player said.
    sore: OrderedDict[str, Sore] = OrderedDict()

    def keep(store: OrderedDict, value, key: str = "") -> str:
        key = key or secrets.token_urlsafe(12)
        store[key] = value
        while len(store) > MAX_KEPT_LINES:
            store.popitem(last=False)
        return key

    # The backup lines are fixed, so each needs translating only once per language.
    translated_lines: dict[tuple[str, str], str] = {}

    async def write_line(moment: Moment, spend: Callable[[int], None]) -> str:
        """Sarvam-105B writes the line. If it cannot, Mayura translates a plain one. The first try is already counted."""
        if moment.eye:
            return EYE[moment.language][moment.eye]
        try:
            async with asyncio.timeout(CHAT_SECONDS):
                for attempt in range(2):
                    if attempt:
                        spend(1)
                    line = await client.chat(*commentary_prompt(moment))
                    if not names_wrong_joint(moment, line) and not assumes_gender(line, moment.language):
                        return line
            failure = SarvamError(502, "Sarvam wrote a line we cannot use.")
        except HTTPException:
            failure = SarvamError(429, "No calls left for another try.")
        except (SarvamError, TimeoutError) as error:
            failure = error if isinstance(error, SarvamError) else SarvamError(504, "Sarvam took too long to answer.")
        if fixed := fixed_backup(moment):
            return fixed
        plain = backup_line(moment)
        if moment.language == "en-IN":
            return plain
        key = (plain, moment.language)
        if key not in translated_lines:
            try:
                translated = await client.translate(plain, "en-IN", moment.language, mode="formal")
            except SarvamError:
                raise failure from None
            if not translated:
                raise failure
            translated_lines[key] = translated
        return translated_lines[key]

    async def call_duel(language: LanguageCode, system: str, facts: str, loud: bool, spend: Callable[[int], None]) -> dict | None:
        """One line of a duel. The score is on the screen, so a late or failed line is simply left out."""
        try:
            async with asyncio.timeout(CHAT_SECONDS):
                text = (await client.chat(system, facts))[:400]
                if assumes_gender(text, language):
                    spend(1)
                    text = (await client.chat(system, facts))[:400]
        except (SarvamError, TimeoutError, HTTPException):
            return None
        if assumes_gender(text, language):
            return None
        return {"id": keep(lines, (text, language, calling(language, loud))), "text": text}

    async def write_for_viewers(moment: Moment, spend: Callable[[int], None]) -> dict | None:
        try:
            text = (await write_line(moment, spend))[:400]
        except SarvamError:
            return None
        return {"id": keep(lines, (text, moment.language, DRONA if moment.eye else calling(moment.language, moment.on_fire))), "text": text}

    duels = Duels(cup.names.suggest, call_duel, duel_times, write_for_viewers, lambda line_id: lines[line_id][:2] if line_id in lines else None)

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        yield
        await cup.close()
        await client.close()

    app = FastAPI(title="Akhada Live", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
    app.state.paper = paper

    # On Render this service has its own public address. Without the value that
    # only our nginx knows, a direct call could fake its IP and dodge the limits.
    expected = os.environ.get("PROXY_SECRET", "").encode()

    @app.middleware("http")
    async def only_through_our_frontend(request: Request, call_next):
        given = request.headers.get("x-proxy-secret", "").encode()
        if expected and request.scope["path"] != "/api/health" and not secrets.compare_digest(given, expected):
            return JSONResponse({"detail": "Please use the app."}, status_code=403)
        return await call_next(request)

    last_status: dict = {"until": 0.0, "results": []}

    @app.exception_handler(SarvamError)
    async def sarvam_failed(_: Request, error: SarvamError) -> JSONResponse:
        return JSONResponse({"detail": error.message}, status_code=error.status)

    @app.exception_handler(PyMongoError)
    async def database_failed(_: Request, __: PyMongoError) -> JSONResponse:
        return JSONResponse({"detail": "The tournament is not open right now."}, status_code=503)

    @app.exception_handler(BadName)
    async def bad_name(_: Request, error: BadName) -> JSONResponse:
        return JSONResponse({"detail": error.reason}, status_code=422 if error.reason != "nameTaken" else 409)

    @app.exception_handler(Refused)
    async def refused(_: Request, error: Refused) -> JSONResponse:
        return JSONResponse({"detail": str(error)}, status_code=409)

    def must_be_open() -> None:
        if not cup.is_set_up:
            raise HTTPException(503, "The tournament is not open right now.")

    @app.get("/api/health")
    async def health() -> dict[str, bool]:
        return {"ok": True}

    @app.post("/api/commentary")
    async def commentary(moment: Moment, request: Request) -> dict[str, str]:
        limits.spend(request)
        text = await write_line(moment, lambda calls: limits.spend(request, calls))
        voice = DRONA if moment.demo or moment.eye else calling(moment.language, moment.on_fire)
        line_id = keep(lines, (text[:400], moment.language, voice))
        return {"id": line_id, "text": text}

    @app.get("/api/speech/{line_id}")
    async def speech(line_id: str, request: Request) -> Response:
        if line_id not in lines:
            raise HTTPException(404, "That line is no longer available.")
        if line_id not in voices:
            limits.spend(request)
            text, language, voice = lines[line_id]
            voices[line_id] = asyncio.create_task(client.speak(text, language, voice))
            while len(voices) > MAX_KEPT_VOICES:
                voices.popitem(last=False)
        try:
            # Shielded, so one player leaving does not take the voice away from the other.
            audio = await asyncio.shield(voices[line_id])
        except SarvamError:
            voices.pop(line_id, None)
            raise
        return Response(audio, media_type="audio/mpeg", headers={"Cache-Control": "no-store"})

    async def in_time(call):
        """The answer, or None if it fails or takes too long."""
        try:
            async with asyncio.timeout(CHAT_SECONDS):
                return await call
        except (SarvamError, TimeoutError):
            return None

    async def read_body(request: Request, most: int, family: str = "audio/", calls: int = 1) -> tuple[str, bytes]:
        """The type and bytes of a voice clip or photo sent as the whole body. Counts it as `calls` Sarvam calls."""
        kind = request.headers.get("content-type", "").split(";")[0].strip().lower()
        if not kind.startswith(family):
            raise HTTPException(415, "That kind of file does not work here.")
        limits.spend(request, calls)
        body = bytearray()
        async for chunk in request.stream():
            body += chunk
            if len(body) > most:
                raise HTTPException(413, "That file is too big.")
        if not body:
            raise HTTPException(400, "That file is empty.")
        return kind, bytes(body)

    @app.post("/api/hear")
    async def hear(request: Request) -> dict[str, str]:
        """Turns a short voice clip into text. The clip is passed on and never stored."""
        kind, clip = await read_body(request, MAX_CLIP_BYTES)
        # Players may speak another language than the one on screen, or mix two.
        words, spoken = await client.transcribe(clip, "unknown", kind)
        text = words.strip()[:300]
        return {"id": keep(heard, (text, spoken)) if text else "", "text": text}

    async def cheer_in(language: str, text: str, source: str) -> str:
        """The cheer in the player's language. Mayura is the backup, and then the words as they were said."""

        async def passes(said: str | None) -> bool:
            # The words that will be spoken are checked again: a model could have been talked into others.
            if not said or not may_be_said(said, text):
                return False
            rude = await in_time(client.probability(**cheer_question(said)))
            return rude is not None and rude < RUDE

        said = trimmed(await in_time(client.chat(*cheer_prompt(text, language))) or "", text)
        if said and written_in(said, language) and await passes(said):
            return said
        said = await in_time(client.translate(text, source, language))
        return said if await passes(said) else text

    @app.post("/api/cheer")
    async def cheer(request: Request) -> dict[str, str]:
        """A spoken cheer from someone watching. The clip is passed on and never stored."""
        found = duels.fan(request.headers.get("x-room", ""), request.headers.get("x-fan", ""))
        if not found:
            raise HTTPException(404, "gone")
        room, viewer = found
        if reason := room.crowd.take_voice(viewer):
            raise HTTPException(409, reason)
        try:
            kind, clip = await read_body(request, MAX_CHEER_BYTES, calls=6)
            words, spoken = await client.transcribe(clip, "unknown", kind)
            text = " ".join(words.split())[:120]
            if not text:
                room.crowd.give_back(viewer)
                return {"text": ""}
            # If Prism cannot be asked, the cheer is not passed on.
            rude = BLOCKED.search(skeleton(text)) or CONTACT.search(text) or await client.probability(**cheer_question(text)) >= RUDE
        except (HTTPException, SarvamError):
            room.crowd.give_back(viewer)
            raise
        if rude:
            raise HTTPException(422, "rude")
        source = spoken if spoken in LANGUAGES else viewer.language

        async def put(language: str) -> dict:
            said = text if language == source else await cheer_in(language, text, source)
            line = f"{name_of_fan(viewer.who, language)}: {said}"[:400]
            return {"text": said, "id": keep(lines, (line, language, calling(language)))}

        languages = list({seat.language for seat in room.seats})
        ready = dict(zip(languages, await asyncio.gather(*map(put, languages))))
        await duels.cheer(room, {"who": viewer.who, "text": text}, ready)
        return {"text": text}

    @app.post("/api/drona")
    async def drona(ask: Ask, request: Request) -> dict[str, str | int]:
        """Answers in the language the player spoke, which may not be the one on screen."""
        if ask.heard not in heard:
            raise HTTPException(404, "Please say that again.")
        limits.spend(request, calls=2)
        said, spoken = heard[ask.heard]
        hurt = sore.get(ask.after)
        ask = ask.model_copy(update={"language": reply_language(said, spoken, ask.language)})

        # Two opinions on pain. One failing must not hide the other.
        choice, pain = await asyncio.gather(
            in_time(client.chat(*drona_prompt(ask, said, talks.get(ask.after)), FORMAT)), in_time(client.probability(**pain_question(said)))
        )
        decision = decide(choice, pain, ask, hurt)
        if not decision:
            # Now and then the reply is cut off half way, or mixes two languages. A second try, without the earlier talk, is normally fine.
            limits.spend(request)
            decision = decide(await in_time(client.chat(*drona_prompt(ask, said), FORMAT)), pain, ask, hurt)
        if not decision:
            raise HTTPException(502, "Drona could not answer.")
        keep(talks, (said, decision["text"]), ask.heard)
        if decision["action"] == "pain":
            keep(sore, Sore(decision["part"], decision["step"] in ("where", "howMuch")), ask.heard)
        return {**decision, "language": ask.language, "id": keep(lines, (decision["text"], ask.language, DRONA))}

    @app.post("/api/diary")
    async def diary(request: Request) -> dict[str, str]:
        """Writes down what the player says after a match. The clip is passed on and never stored, and neither is the note."""
        kind, clip = await read_body(request, MAX_NOTE_BYTES)
        text, raw = await client.dictate(clip, kind, RULES, CONTEXT)
        return {"text": text[:MAX_NOTE], "raw": raw[:2000]}

    @app.post("/api/diary/advice")
    async def advice(note: Note, request: Request) -> dict[str, str]:
        """The one change Drona offers for the next match."""
        limits.spend(request, calls=2)
        ask = lambda: in_time(client.chat(SYSTEM, f'The note: """{note.text}"""', DIARY_FORMAT))
        choice, pain = await asyncio.gather(ask(), in_time(client.probability(**note_question(note))))
        change = choose(choice, pain)
        if not change:
            limits.spend(request)
            change = choose(await ask(), pain)
        if not change:
            raise HTTPException(502, "Drona could not read the note.")
        return change

    def ask_for_drill(mistakes: list[Mistake]):
        return client.chat(*drill_question(mistakes), model=DRILL_MODEL)

    @app.post("/api/drill")
    async def drill(played: Mistakes, request: Request) -> dict[str, str | int]:
        """A short round for the mistake that needs it most. An open-weight model on Token Factory picks it from fixed options."""
        limits.spend(request)
        return plan_drill(await in_time(ask_for_drill(played.mistakes)), played.mistakes)

    async def read_plan(photo: bytes, request: Request) -> list[dict]:
        rows = read_rows(await client.extract(photo, "image/jpeg", ROWS))
        found = {row.name: known(row.name) for row in rows}
        some = asyncio.Semaphore(6)

        async def find(name: str) -> None:
            # One name at a time: given a whole list, the model loses its place in it.
            async with some:
                try:
                    limits.spend(request)
                except HTTPException:
                    return  # it is then listed as one the camera cannot count, and the player can add it
                found[name] = matched(await in_time(client.chat(PLAN_SYSTEM, f'The name: """{name}"""', PLAN_FORMAT)))

        await asyncio.gather(*(find(name) for name in [name for name in found if not found[name]][:MAX_ASKED]))
        return [{**row.model_dump(), "exercise": found[row.name]} for row in rows]

    @app.post("/api/plan")
    async def plan(request: Request) -> dict[str, list[dict]]:
        """Reads a photo of the player's own workout plan. We pass the photo on and never store it."""
        plan_limits.spend(request)
        _, photo = await read_body(request, MAX_PHOTO_BYTES, "image/jpeg", calls=3)
        return {"items": await read_plan(photo, request)}

    @app.post("/api/exercise")
    async def exercise(named: Named, request: Request) -> dict[str, str]:
        """How to count an exercise the player names. Only a fixed choice comes back, never text."""
        if found := known_exercise(named.name):
            return {"kind": found}
        for _ in range(2):
            limits.spend(request)
            if kind := how_to_count(await in_time(client.chat(EXERCISE_SYSTEM, f'The name: """{named.name}"""', EXERCISE_FORMAT))):
                return {"kind": kind}
        raise HTTPException(502, "That exercise could not be looked up.")

    @app.post("/api/umpire")
    async def umpire(call: CloseCall, request: Request) -> dict[str, bool | int]:
        limits.spend(request)
        chance = await client.probability(**umpire_question(call))
        clean = chance >= 0.5
        return {"clean": clean, "percent": round((chance if clean else 1 - chance) * 100)}

    # Device ids travel in the body, so they never end up in an address or a log.
    @app.post("/api/tournament")
    async def board(viewer: Viewer, request: Request) -> dict:
        board_limits.spend(request)
        return await cup.board(viewer) if cup.is_set_up else {"open": False}

    @app.post("/api/tournament/name")
    async def suggest_name(request: Request) -> dict[str, str]:
        board_limits.spend(request)
        return {"name": cup.names.suggest(lambda calls: limits.spend(request, calls))}

    @app.post("/api/tournament/join")
    async def join(join: Join, request: Request) -> dict[str, str]:
        must_be_open()
        join_limits.spend(request)
        return {"name": await cup.join(join, lambda calls: limits.spend(request, calls))}

    @app.post("/api/tournament/leave")
    async def leave(player: Player, request: Request) -> dict[str, bool]:
        must_be_open()
        board_limits.spend(request)
        await cup.leave(player)
        return {"ok": True}

    @app.post("/api/tournament/score")
    async def add_score(score: Score, request: Request) -> dict[str, bool]:
        must_be_open()
        board_limits.spend(request)
        await cup.add(score)
        return {"ok": True}

    @app.get("/api/paper")
    async def read_paper(request: Request, language: LanguageCode) -> dict:
        """The morning paper, or nothing while there is none."""
        board_limits.spend(request)
        return await paper.read(language) if cup.is_set_up else {}

    def only_the_editor(request: Request) -> None:
        board_limits.spend(request)
        if not paper.may_edit(request.headers.get("x-paper-key", "")):
            raise HTTPException(403, "Only the editor's agent can use this.")
        must_be_open()

    @app.get("/api/paper/facts")
    async def paper_facts(request: Request) -> dict:
        only_the_editor(request)
        return await paper.facts()

    @app.post("/api/paper")
    async def print_paper(request: Request, story: Story) -> dict[str, bool]:
        only_the_editor(request)
        await paper.print(story)
        return {"ok": True}

    @app.post("/api/paper/quote")
    async def send_quote(quote: Quote, request: Request) -> dict[str, bool]:
        must_be_open()
        (limits if quote.quote else board_limits).spend(request)
        await paper.quote(quote)
        return {"ok": True}

    @app.websocket("/api/duel")
    async def duel(socket: WebSocket) -> None:
        # The check above covers ordinary requests only.
        given = socket.headers.get("x-proxy-secret", "").encode()
        if expected and not secrets.compare_digest(given, expected):
            return await socket.close()

        def visit() -> str:
            duel_limits.spend(socket)
            return duel_limits.client_ip(socket)

        await duels.serve(socket, lambda calls: limits.spend(socket, calls), visit)

    @app.get("/api/press")
    async def press_is_open(request: Request) -> dict[str, bool]:
        """Whether the reporter can take a call now. If not, the app asks in writing and never needs the microphone."""
        return {"live": reporter.is_open and press_limits.has_room(request)}

    @app.websocket("/api/press/call")
    async def press_call(socket: WebSocket) -> None:
        given = socket.headers.get("x-proxy-secret", "").encode()
        if expected and not secrets.compare_digest(given, expected):
            return await socket.close()
        await reporter.serve(socket, lambda: press_limits.spend(socket))

    @app.get("/api/rival")
    async def rival_is_open(request: Request, who: RivalId) -> dict[str, bool]:
        """Whether this rival can call by voice now. If not, they call in writing."""
        return {"live": callers.is_open(who) and rival_limits.has_room(request)}

    @app.websocket("/api/rival/call")
    async def rival_call(socket: WebSocket) -> None:
        given = socket.headers.get("x-proxy-secret", "").encode()
        if expected and not secrets.compare_digest(given, expected):
            return await socket.close()
        await callers.serve(socket, lambda: rival_limits.spend(socket))

    @app.post("/api/status")
    async def status(request: Request) -> list[dict]:
        """Calls each Sarvam product once with a tiny input. A full pass is reused for a while."""
        if time.monotonic() < last_status["until"]:
            return last_status["results"]
        limits.spend(request, calls=10)

        async def check(product: str, model: str, call) -> tuple[dict, object]:
            started = time.perf_counter()
            result = None
            try:
                result = await call
                ok = bool(result) or isinstance(result, float)
                detail = "Empty reply." if not ok else f"{len(result) // 1024} KB of audio" if isinstance(result, bytes) else str(result)
            except SarvamError as error:
                ok, detail = False, error.message
            ms = round((time.perf_counter() - started) * 1000)
            return {"product": product, "model": model, "ok": ok, "detail": detail, "ms": ms}, result

        async def transcribe(audio: bytes) -> str:
            return (await client.transcribe(audio, "hi-IN"))[0]

        async def dictate(audio: bytes) -> str:
            return (await client.dictate(audio, "audio/mpeg", RULES, CONTEXT))[0]

        async def voice() -> list[dict]:
            # Saaras and Dictate write down the clip Bulbul just made.
            spoken, audio = await check(
                "Bulbul", "bulbul:v4-flash", client.speak("नमस्ते, अखाड़ा लाइव में आपका स्वागत है।", "hi-IN", calling("hi-IN"))
            )
            if not isinstance(audio, bytes):
                skipped = {"product": "Saaras", "model": "saaras:v4", "ok": False, "detail": "Not tested: no clip from Bulbul.", "ms": 0}
                return [spoken, skipped, {**skipped, "product": "Dictate", "model": "dictate-v1"}]
            heard, noted = await asyncio.gather(
                check("Saaras", "saaras:v4", transcribe(audio)),
                check("Dictate", "dictate-v1", dictate(audio)),
            )
            return [spoken, heard[0], noted[0]]

        sample = Moment(language="hi-IN", kind="rep", exercise="squats", rep=7, target=12, clean=6, faults=["knees"])
        close_call = CloseCall(exercise="squats", rep=6, check="depth", measured=98, standard=95)
        async def read_sample() -> str:
            return ", ".join(row.name for row in read_rows(await client.extract(SAMPLE_PLAN.read_bytes(), "image/jpeg", ROWS)))

        async def reach(agent: str) -> str:
            await address(client, agent)
            return "Ready. No call was started."

        agents = {"press reporter": REPORTER, **callers.ready}

        habit = Mistake(exercise="squats", check="depth", missed=[3, 4], reps=[8, 10])
        chat, voices, translated, decided, read, opened, *agent = await asyncio.gather(
            check("Sarvam-105B", "sarvam-105b", client.chat(*commentary_prompt(sample))),
            voice(),
            check("Mayura", "mayura:v1", client.translate("Start the match", "en-IN", "hi-IN")),
            check("Prism", "sarvam-prism", client.probability(**umpire_question(close_call))),
            check("Document AI", "sarvam-vision-v1", read_sample()),
            check("Token Factory", DRILL_MODEL, ask_for_drill([habit])),
            *(check("Voice Agents", name, reach(agent)) for name, agent in agents.items() if settings(agent)),
            *([check("Managed Agents", "morning paper", client.find_editor(EDITOR))] if os.environ.get("PAPER_KEY", "").strip() else []),
        )
        results = [chat[0], *voices, translated[0], decided[0], read[0], opened[0], *(result for result, _ in agent)]
        if all(result["ok"] for result in results):
            last_status.update(until=time.monotonic() + STATUS_KEPT_SECONDS, results=results)
        return results

    return app


app = create_app()
