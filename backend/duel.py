"""Dangal: 60-second duels between two friends, one room each. A match for one player that friends watch is a room too.

Rooms live in memory: there is one backend instance, and a duel is over in minutes. A room outlives a
dropped connection, because phones cut a page off while its link is being sent in another app.
"""

import asyncio
import json
import secrets
import time
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from typing import Annotated, Literal

from fastapi import HTTPException, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field, ValidationError

from .coach import EXERCISES, BuiltIn
from .coach import Moment
from .languages import LANGUAGES, LanguageCode
from .stadium import LIVE_LANGUAGES, MAX_VIEWERS, Call, Crowd, State, Viewer, ViewerSaid, Who

MAX_ROOMS = 200
MAX_ROOMS_EACH = 8  # for one address, which a whole family or office can share
EMPTY_SECONDS = 5 * 60  # for a room nobody is connected to; long enough to send the link in another app
KEPT_SECONDS = 20 * 60  # after the last thing that happened in the room
HELLO_SECONDS = 10
MAX_MESSAGE = 500
POSE_NUMBERS = 26  # the head and 12 joints, across and down, in centimetres. The same as in frontend/src/tracking/pose.ts
POSE_SECONDS = 0.05  # the least time between two poses that are passed on; the app sends one every 0.08

Phase = Literal["waiting", "ready", "countdown", "live", "counting", "over"]
Kind = Literal["start", "update", "last", "over"]
# Writes a line in one language and returns its id and text, or None. Spends the players' Sarvam calls.
Caller = Callable[[LanguageCode, str, str, bool, Callable[[int], None]], Awaitable[dict | None]]
# Writes the line for a moment of a match, in the language of the moment. Returns its id and text, or None.
Writer = Callable[[Moment, Callable[[int], None]], Awaitable[dict | None]]
# The text and language of a line written before, by its id.
Finder = Callable[[str], tuple[str, str] | None]


@dataclass(frozen=True)
class Times:
    countdown: float = 6
    live: float = 60
    counting: float = 4  # for close calls the umpire is still deciding
    between_lines: float = 9
    look: float = 0.5
    fastest_rep: float = 0.5


class Hello(BaseModel):
    """The first message: open a room, join one, come back to a seat, show a match to friends, or watch one."""

    do: Literal["open", "join", "back", "show", "watch"]
    language: LanguageCode
    exercise: BuiltIn | None = None
    room: str = Field(default="", max_length=20)
    key: str = Field(default="", max_length=40)
    who: Who = "friend"  # what the player calls this viewer
    poses: bool = False  # this app can draw the friend; an older one would take a pose for the end of the duel


class Said(BaseModel):
    do: Literal["here", "ready", "rep", "again", "leave"]
    n: int = Field(default=0, ge=0, le=300)
    clean: bool = False


class Pose(BaseModel):
    """Where the player's joints are now. Passed on to the friend and never kept."""

    do: Literal["pose"]
    p: list[Annotated[int, Field(ge=-250, le=250)]] = Field(min_length=POSE_NUMBERS, max_length=POSE_NUMBERS)


@dataclass(eq=False)
class Seat:
    name: str
    language: LanguageCode
    socket: WebSocket | None
    spend: Callable[[int], None]
    key: str = field(default_factory=lambda: secrets.token_urlsafe(16))
    ready: bool = False
    again: bool = False
    reps: dict[int, bool] = field(default_factory=dict)
    poses: bool = False
    posed: float = 0  # when this player's last pose was passed on
    drawing: asyncio.Task | None = None  # a pose on its way to this player

    @property
    def clean(self) -> int:
        return sum(self.reps.values())

    def seen(self) -> dict:
        return {
            "name": self.name, "online": self.socket is not None, "ready": self.ready,
            "again": self.again, "clean": self.clean,
        }  # fmt: skip


@dataclass(eq=False)
class Room:
    code: str
    exercise: BuiltIn
    seats: list[Seat]
    opener: str
    phase: Phase = "waiting"
    started: float = 0
    ends: float = 0
    touched: float = field(default_factory=time.monotonic)
    show: asyncio.Task | None = None
    calls: set[asyncio.Task] = field(default_factory=set)
    solo: bool = False  # one player and a crowd
    crowd: Crowd = field(default_factory=Crowd)


def duel_prompt(kind: Kind, room: Room, left: int) -> tuple[str, str]:
    """`{language}` in the first part is filled in for each listener."""
    system = (
        "You are a much-loved local wrestling and cricket commentator calling a live 60-second duel between two friends "
        "in {language}. Say exactly one short line, at most 16 words, in everyday spoken {language} in its native script. "
        "Think in the language; do not translate from English. Everyday English gym words are fine. "
        "Sound thrilled, and vary how you begin. Call the players only by the ring names given, in the script of "
        "{language}. You cannot see them: never guess their gender, looks, age or weight, and never insult them. Never say boys, girls, bro, brother or any such word. "
        "Say only what the facts say. Do not add numbers, faults, tips or events of your own. Give no medical advice. "
        "Reply with the line only: no quotes, emoji, labels or translation."
    )
    one, two = room.seats
    exercise = EXERCISES[room.exercise]
    if kind == "start":
        return system, f"Facts: {one.name} against {two.name}, {exercise}, about to start. Task: introduce both and fire them up."
    lead = abs(one.clean - two.clean)
    ahead, behind = (one, two) if one.clean >= two.clean else (two, one)
    if kind == "over":
        if not lead:
            return system, f"Facts: time is up. It is a draw, {one.clean} clean reps each. Task: praise both {one.name} and {two.name}."
        return system, (
            f"Facts: time is up. {ahead.name} wins with {ahead.clean} clean reps. {behind.name} has {behind.clean}. "
            f"Task: crown {ahead.name} and praise {behind.name}'s fight."
        )
    score = (
        f"{one.name} and {two.name} are level with {one.clean} clean reps each"
        if not lead
        else f"{ahead.name} leads with {ahead.clean} clean reps. {behind.name} has {behind.clean}"
    )
    hurry = "Only the last seconds are left. " if kind == "last" else ""
    return system, f"Facts: {exercise} duel, {left} seconds left. {hurry}{score}. Task: call the race as it stands."


class Duels:
    def __init__(self, suggest: Callable[[Callable[[int], None]], str], call: Caller, times: Times | None = None, write: Writer | None = None, find: Finder | None = None) -> None:
        self._suggest = suggest
        self._call = call
        self._write = write
        self._find = find
        self.times = times or Times()
        self.rooms: dict[str, Room] = {}
        self._goodbyes: set[asyncio.Task] = set()

    async def serve(self, socket: WebSocket, spend: Callable[[int], None], spend_visit: Callable[[], str]) -> None:
        """`spend_visit` counts this visit and returns the visitor's address."""
        await socket.accept()
        try:
            hello = Hello.model_validate(await asyncio.wait_for(self._read(socket), HELLO_SECONDS))
            address = spend_visit()
            if hello.do == "watch":
                return await self._watch(hello, socket, spend)
            found = self._sit(hello, socket, spend, address)
        except (ValidationError, ValueError, TimeoutError):
            return await self._refuse(socket, "gone")
        except HTTPException:
            return await self._refuse(socket, "busy")
        except WebSocketDisconnect:
            return
        if isinstance(found, str):
            return await self._refuse(socket, found)

        room, seat = found
        old, seat.socket = seat.socket, socket
        seat.poses = hello.poses
        if old and old is not socket:
            await self._refuse(old, "moved")
        await self._send(seat, {"seat": {"room": room.code, "key": seat.key}, "poses": True, **({"watch": room.crowd.code} if room.solo else {})})
        await self._changed(room)
        try:
            while room.code in self.rooms:
                message = await self._read(socket)
                if isinstance(message, dict) and message.get("do") == "pose":
                    self._pass_on(room, seat, Pose.model_validate(message).p)
                    continue
                if room.solo and isinstance(message, dict) and message.get("do") in ("state", "call"):
                    self._show(room, seat, message)
                    continue
                said = Said.model_validate(message)
                if said.do == "leave":
                    return await self._close(room, seat)
                if self._heard(room, seat, said):
                    await self._changed(room)
        except (ValidationError, ValueError):
            await self._refuse(socket, "gone")
        except (WebSocketDisconnect, RuntimeError):
            pass
        finally:
            if seat.socket is socket:
                seat.socket = None
                if room.phase == "ready":
                    seat.ready = False
                await self._changed(room)

    @staticmethod
    async def _read(socket: WebSocket) -> dict:
        text = await socket.receive_text()
        if len(text) > MAX_MESSAGE:
            raise ValueError("too long")
        return json.loads(text)

    def _sit(self, hello: Hello, socket: WebSocket, spend: Callable[[int], None], address: str) -> tuple[Room, Seat] | str:
        now = time.monotonic()
        for room in list(self.rooms.values()):
            empty = not any(seat.socket for seat in room.seats)
            if now - room.touched > (EMPTY_SECONDS if empty else KEPT_SECONDS):
                self._forget(room)

        if hello.do in ("open", "show"):
            solo = hello.do == "show"
            theirs = sum(room.opener == address for room in self.rooms.values())
            if not (hello.exercise or solo) or len(self.rooms) >= MAX_ROOMS or theirs >= MAX_ROOMS_EACH:
                return "busy"
            seat = Seat("" if solo else self._name(spend), hello.language, socket, spend)
            room = Room(secrets.token_urlsafe(8), hello.exercise or "squats", [seat], address, solo=solo)
            self.rooms[room.code] = room
            return room, seat

        room = self.rooms.get(hello.room)
        if not room:
            return "gone"
        if hello.do == "back":
            seat = next((seat for seat in room.seats if secrets.compare_digest(seat.key.encode(), hello.key.encode())), None)
            if not seat:
                return "gone"
            seat.language, seat.spend = hello.language, spend
            return room, seat
        if room.solo:
            return "gone"
        if len(room.seats) == 2:
            return "full"
        seat = Seat(self._name(spend, room.seats[0].name), hello.language, socket, spend)
        room.seats.append(seat)
        room.phase = "ready"
        return room, seat

    def _name(self, spend: Callable[[int], None], taken: str = "") -> str:
        """A ready-made ring name. Without its number, which would sound like a score."""
        while (name := self._suggest(spend).rsplit(" ", 1)[0]) == taken:
            pass
        return name

    def _pass_on(self, room: Room, seat: Seat, pose: list[int]) -> None:
        """Shows a player to their friend. A pose that cannot go at once is dropped, as the next one is better."""
        now = time.monotonic()
        if room.solo:
            if now - seat.posed >= POSE_SECONDS:
                seat.posed = now
                room.crowd.show({"pose": pose})
            return
        friend = next((other for other in room.seats if other is not seat), None)
        if not friend or not friend.socket or not friend.poses or now - seat.posed < POSE_SECONDS:
            return
        if friend.drawing and not friend.drawing.done():
            return
        seat.posed = now
        friend.drawing = asyncio.create_task(self._send(friend, {"pose": pose}))

    def _show(self, room: Room, seat: Seat, message: dict) -> None:
        """Passes a match on to the friends watching it."""
        room.touched = time.monotonic()
        crowd = room.crowd
        if message["do"] == "state":
            crowd.state = State.model_validate(message).model_dump(exclude={"do"})
            return crowd.tell({"state": crowd.state})
        call = Call.model_validate(message)
        if call.key:
            return crowd.tell({"key": call.key})  # each app has these recorded in every language
        if not call.moment or not crowd.viewers:
            return
        moment = call.moment
        said = self._find(call.line) if self._find else None
        if said and said[1] == moment.language:
            crowd.tell({"line": {"id": call.line, "text": said[0]}}, moment.language)

        async def write(language: LanguageCode) -> None:
            try:
                seat.spend(1)
            except HTTPException:
                return
            if line := self._write and await self._write(moment.model_copy(update={"language": language}), seat.spend):
                crowd.tell({"line": line}, language)

        for language in [language for language in crowd.languages if language != moment.language][: LIVE_LANGUAGES - 1]:
            task = asyncio.create_task(write(language))
            room.calls.add(task)
            task.add_done_callback(room.calls.discard)

    async def _watch(self, hello: Hello, socket: WebSocket, spend: Callable[[int], None]) -> None:
        """One friend's visit. They can see and cheer, and nothing they do can end the match."""
        room = next((room for room in self.rooms.values() if room.solo and secrets.compare_digest(room.crowd.code.encode(), hello.room.encode())), None)
        if not room:
            return await self._refuse(socket, "gone")
        crowd = room.crowd
        if len(crowd.viewers) >= MAX_VIEWERS:
            return await self._refuse(socket, "full")
        viewer = Viewer(socket, hello.language, hello.who, spend)
        crowd.viewers[viewer.key] = viewer
        viewer.tell({"you": {"key": viewer.key}})
        if crowd.state:
            viewer.tell({"state": crowd.state})
        writer = asyncio.create_task(viewer.write())
        try:
            await self._changed(room)
            while room.code in self.rooms and not viewer.lost:
                said = ViewerSaid.model_validate(await self._read(socket))
                if said.do == "cheer" and crowd.may_tap(viewer):
                    await self.cheer(room, {"who": viewer.who, "tap": said.tap})
        except (ValidationError, ValueError, WebSocketDisconnect, RuntimeError):
            pass
        finally:
            crowd.viewers.pop(viewer.key, None)
            writer.cancel()
            await self._changed(room)

    def fan(self, code: str, key: str) -> tuple[Room, Viewer] | None:
        """The viewer with this key, if they are watching this match now."""
        for room in self.rooms.values():
            if secrets.compare_digest(room.crowd.code.encode(), code.encode()) and (viewer := room.crowd.viewers.get(key)):
                return room, viewer
        return None

    async def cheer(self, room: Room, cheer: dict, spoken: dict[str, dict] | None = None) -> None:
        """Shows a cheer to everyone. `spoken` has it in each player's language, ready to be said."""
        room.crowd.tell({"cheer": cheer})
        await asyncio.gather(*(self._send(seat, {"cheer": {**cheer, **(spoken or {}).get(seat.language, {})}}) for seat in room.seats))

    def _heard(self, room: Room, seat: Seat, said: Said) -> bool:
        """Applies a message. True if anything changed."""
        if said.do == "ready" and room.phase == "ready" and not seat.ready:
            seat.ready = True
            if len(room.seats) == 2 and all(seat.ready and seat.socket for seat in room.seats):
                room.show = asyncio.create_task(self._run(room))
            return True
        if said.do == "again" and room.phase == "over" and not seat.again:
            seat.again = True
            if all(seat.again for seat in room.seats):
                for each in room.seats:
                    each.ready = each.again = False
                    each.reps = {}
                room.phase = "ready"
            return True
        if said.do == "rep" and room.phase in ("live", "counting") and said.n not in seat.reps:
            # Reps can arrive together after a dropped connection, so only the total is held to a human pace.
            if len(seat.reps) < 2 + (time.monotonic() - room.started) / self.times.fastest_rep:
                seat.reps[said.n] = said.clean
                return True
        return False

    async def _run(self, room: Room) -> None:
        """One duel, from the countdown to the result."""
        times = self.times
        await self._enter(room, "countdown", times.countdown)
        self._announce(room, "start")
        await asyncio.sleep(times.countdown)
        room.started = time.monotonic()
        await self._enter(room, "live", times.live)
        called_at, called_score, last_called = room.started, (0, 0), False
        while (left := room.ends - time.monotonic()) > 0:
            await asyncio.sleep(min(left, times.look))
            left, now = room.ends - time.monotonic(), time.monotonic()
            score = tuple(seat.clean for seat in room.seats)
            last = left <= times.live / 5 and not last_called
            # Too late for a line to be heard before the bell.
            if left < times.live / 12 or not (last or (now - called_at >= times.between_lines and score != called_score)):
                continue
            self._announce(room, "last" if last else "update", round(left))
            called_at, called_score, last_called = now, score, last_called or last
        await self._enter(room, "counting", times.counting)
        await asyncio.sleep(times.counting)
        await self._enter(room, "over", 0)
        self._announce(room, "over")

    async def _enter(self, room: Room, phase: Phase, seconds: float) -> None:
        room.phase, room.ends = phase, time.monotonic() + seconds
        await self._changed(room)

    def _announce(self, room: Room, kind: Kind, left: int = 0) -> None:
        """Has each language in the room called, without holding up the duel."""
        system, facts = duel_prompt(kind, room, left)

        async def call(language: LanguageCode) -> None:
            listeners = [seat for seat in room.seats if seat.language == language]
            try:
                listeners[0].spend(1)
            except HTTPException:
                return
            line = await self._call(language, system.replace("{language}", LANGUAGES[language].name), facts, kind != "update", listeners[0].spend)
            if line:
                await asyncio.gather(*(self._send(seat, {"line": line}) for seat in listeners))

        for language in {seat.language for seat in room.seats}:
            task = asyncio.create_task(call(language))
            room.calls.add(task)
            task.add_done_callback(room.calls.discard)

    async def _changed(self, room: Room) -> None:
        """Tells both players how the room stands now."""
        if room.code not in self.rooms:
            return
        room.touched = time.monotonic()
        crowd = {"watching": len(room.crowd.viewers)}
        if room.solo:
            room.crowd.tell({**crowd, "online": room.seats[0].socket is not None})
            return await self._send(room.seats[0], crowd)
        left = max(0, round((room.ends - room.touched) * 1000))

        def view(me: Seat) -> dict:
            rival = next((seat for seat in room.seats if seat is not me), None)
            return {
                "code": room.code, "exercise": room.exercise, "phase": room.phase, "left": left,
                "you": me.seen(), "rival": rival and rival.seen(),
            }  # fmt: skip

        await asyncio.gather(*(self._send(seat, {"room": view(seat)}) for seat in room.seats))

    async def _close(self, room: Room, leaver: Seat) -> None:
        self._forget(room)
        for seat in room.seats:
            if seat.socket:
                await self._refuse(seat.socket, "gone" if seat is leaver else "left")

    def _forget(self, room: Room) -> None:
        self.rooms.pop(room.code, None)
        for task in (room.show, *room.calls):
            if task:
                task.cancel()
        for viewer in list(room.crowd.viewers.values()):
            task = asyncio.create_task(self._refuse(viewer.socket, "over"))
            self._goodbyes.add(task)
            task.add_done_callback(self._goodbyes.discard)

    @staticmethod
    async def _send(seat: Seat, message: dict) -> None:
        if not seat.socket:
            return
        try:
            await asyncio.wait_for(seat.socket.send_text(json.dumps(message, ensure_ascii=False)), 3)
        except (WebSocketDisconnect, RuntimeError, TimeoutError):
            pass  # their own loop notices and clears the seat

    @staticmethod
    async def _refuse(socket: WebSocket, reason: str) -> None:
        """`reason` is a code the app turns into the player's language."""
        try:
            await socket.send_text(json.dumps({"end": reason}))
            await socket.close()
        except (WebSocketDisconnect, RuntimeError):
            pass
