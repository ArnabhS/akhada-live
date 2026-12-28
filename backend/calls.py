"""Live calls with an agent on Sarvam Voice Agents: the reporter after a match, and the rivals before one.

A call runs through here. The browser sends only sound, and gets back sound and the words, so the key, the ids and
what the agent is told stay on the server, and the call ends in time whatever the browser does. Nothing is kept.
"""

import asyncio
import base64
import json
import logging
import os
import secrets
import time
from collections import Counter
from collections.abc import Awaitable, Callable
from typing import NamedTuple

import httpx
from fastapi import HTTPException, WebSocket, WebSocketDisconnect
from pydantic import ValidationError
from websockets.asyncio.client import ClientConnection, connect
from websockets.exceptions import WebSocketException

from .drona import SURE, pain_question
from .languages import LANGUAGES
from .sarvam import Sarvam, SarvamError

CONNECT_SECONDS = 20  # the app gives up a little later and goes on in writing
START_SECONDS = 9
ANSWER_SECONDS = 6
RATE = 16_000  # samples a second, both ways
MAX_FRAME = 16_000
MAX_TURNS = 40
MAX_TURN = 600

# Only the kinds of messages are logged, never a word of what was said.
log = logging.getLogger("uvicorn.error")


class Brief(NamedTuple):
    """One call: which agent, what they are told, and how they begin."""

    agent: str  # the setting that holds the agent's id
    language: str
    variables: dict[str, str]
    greeting: str
    seconds: float
    open: bool = True


def settings(agent: str) -> dict[str, str] | None:
    """The key and ids for an agent, or None if it is not set up."""
    names = {"key": "AGENT_API_KEY", "org": "AGENT_ORG_ID", "workspace": "AGENT_WORKSPACE_ID", "app": agent}
    found = {name: os.environ.get(variable, "").strip() for name, variable in names.items()}
    return found if all(found.values()) else None


async def address(client: Sarvam, agent: str) -> str:
    """A signed address for one call. Asking for it starts no call and costs nothing."""
    ids = settings(agent)
    if not ids:
        raise SarvamError(503, "This voice agent is not set up on the backend.")
    return await client.call_address(ids["key"], ids["org"], ids["workspace"], ids["app"])


def sound(chunk: bytes) -> bytes:
    """Plain 16-bit samples. A chunk may come as a small WAV file."""
    if chunk[:4] == b"RIFF" and (at := chunk.find(b"data", 12)) > 0:
        chunk = chunk[at + 8 :]
    return chunk[: len(chunk) // 2 * 2]


# Any of these means he has picked up.
ANSWERS = {
    "server.action.interaction_connected", "server.media.audio_chunk", "server.media.audio", "server.event.transcription",
}


class Talk:
    """The words of one call, as turns. They are gone when the call is."""

    def __init__(self) -> None:
        self.turns: list[tuple[str, str]] = []

    def add(self, who: str, text: str) -> dict | None:
        """Adds what was heard. It may be a new part of the turn, or the whole turn so far."""
        text = " ".join(text.split())[:MAX_TURN]
        if not text:
            return None
        last_who, last = self.turns[-1] if self.turns else ("", "")
        if last_who == who:
            whole = text if text.startswith(last) else last if last.endswith(text) else f"{last} {text}"[:MAX_TURN]
            self.turns[-1] = (who, whole)
        elif len(self.turns) < MAX_TURNS:
            self.turns.append((who, text))
        else:
            return None
        return {"who": who, "turn": len(self.turns) - 1, "text": self.turns[-1][1]}

    @property
    def said(self) -> list[str]:
        return [text for who, text in self.turns if who == "you"]


async def in_time(call):
    try:
        async with asyncio.timeout(ANSWER_SECONDS):
            return await call
    except (SarvamError, TimeoutError):
        return None


async def serve(
    client: Sarvam,
    socket: WebSocket,
    read: Callable[[str], Brief],
    spend: Callable[[Brief], None],
    after: Callable[[Talk], Awaitable[dict]] | None = None,
) -> None:
    """One call. It ends with {"end": why}, where why is done, failed, full or pain. `after` adds to that when it went well."""
    await socket.accept()
    try:
        async with asyncio.timeout(START_SECONDS):
            brief = read(await socket.receive_text())
    except (ValidationError, WebSocketDisconnect, KeyError, TimeoutError):
        return await _close(socket, "failed")
    if not brief.open or not settings(brief.agent):
        return await _close(socket, "full")
    try:
        spend(brief)
    except HTTPException:
        return await _close(socket, "full")

    talk = Talk()
    agent: asyncio.Future[ClientConnection] = asyncio.get_running_loop().create_future()
    sore = asyncio.Event()
    checks: list[asyncio.Task] = []

    async def check(text: str) -> None:
        # The agent's prompt says to stop at pain. This makes sure of it.
        pain = await in_time(client.probability(**pain_question(text)))
        if pain is not None and pain >= SURE:
            sore.set()

    listening = asyncio.create_task(_from_player(socket, agent, brief.seconds))
    calling = asyncio.create_task(
        _from_agent(client, socket, brief, agent, talk, lambda text: checks.append(asyncio.create_task(check(text))))
    )
    hurting = asyncio.create_task(sore.wait())
    tasks = (listening, calling, hurting)
    try:
        await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
        left = listening.done() and not listening.result()
        why = "done" if listening.done() or hurting.done() else calling.result()
    finally:
        # Hanging up comes first: time on the line is paid for.
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
    if left:
        for task in checks:
            task.cancel()
        return
    # What was said last may still be with Prism.
    await asyncio.gather(*checks)
    if sore.is_set():
        return await _close(socket, "pain")
    await _close(socket, why, **(await after(talk) if after and why == "done" else {}))


async def _reach(client: Sarvam, brief: Brief) -> ClientConnection:
    """Opens the line and says who is calling. They have picked up once they answer."""
    signed = httpx.URL(await address(client, brief.agent)).copy_merge_params(
        {
            # A new one for each call, so calls cannot be tied to one person.
            "user_identifier": secrets.token_hex(8),
            "user_identifier_type": "custom",
            "input_sample_rate": str(RATE),
            "output_sample_rate": str(RATE),
            "interaction_type": "call",
        }
    )
    line = await connect(str(signed), max_size=4_000_000)
    try:
        await _tell(
            line,
            "client.action.interaction_start",
            agent_variables=brief.variables,
            initial_language_name=LANGUAGES[brief.language].name,
            initial_bot_message=brief.greeting,
        )
        return line
    except BaseException:
        await line.close()
        raise


async def _from_agent(
    client: Sarvam, socket: WebSocket, brief: Brief, agent: asyncio.Future, talk: Talk, heard: Callable[[str], None]
) -> str:
    """Passes the agent on to the player, until the talk or the time is over."""
    line = None
    picked_up = False
    kinds: Counter[str] = Counter()
    why = ""
    try:
        async with asyncio.timeout(CONNECT_SECONDS) as limit:
            line = await _reach(client, brief)
            # The player's sound goes out at once, as in Sarvam's own SDK. They may only answer when they get some.
            agent.set_result(line)
            async for raw in line:
                message = json.loads(raw)
                kind = str(message.get("type"))
                kinds[kind] += 1
                if not picked_up and kind in ANSWERS:
                    picked_up = True
                    limit.reschedule(asyncio.get_running_loop().time() + brief.seconds)
                    await socket.send_json({"on": True, "seconds": int(brief.seconds)})
                if kind in ("server.media.audio_chunk", "server.media.audio"):
                    await socket.send_bytes(sound(base64.b64decode(message.get("audio_base64") or "")))
                elif kind == "server.event.transcription":
                    who = "you" if message.get("role") == "user" else "agent"
                    if news := talk.add(who, str(message.get("content") or "")):
                        await socket.send_json(news)
                        if who == "you":
                            heard(news["text"])
                elif kind == "server.event.user_interrupt":
                    await socket.send_json({"hush": True})
                elif kind == "server.system.ping":
                    await _pong(line, message)
                elif kind == "server.action.interaction_end":
                    return "done"
        why = f"they hung up, {line.close_code} {line.close_reason}"
        return "done" if talk.said else "failed"
    except TimeoutError:
        why = "time is over" if picked_up else "no answer" if line else "the line did not open"
        return "done" if picked_up else "failed"
    except (SarvamError, WebSocketException, WebSocketDisconnect, OSError, RuntimeError, ValueError) as error:
        why = error.message if isinstance(error, SarvamError) else type(error).__name__
        return "done" if talk.said else "failed"
    finally:
        log.info("call with %s in %s: %s; got %s", brief.agent, brief.language, why or "ended", dict(kinds))
        if line:
            await _hang_up(line)


async def _hang_up(line: ClientConnection) -> None:
    try:
        async with asyncio.timeout(2):
            await _tell(line, "client.action.interaction_end")
            await line.close()
    except (WebSocketException, OSError, TimeoutError):
        pass


async def _tell(line: ClientConnection, kind: str, **more) -> None:
    await line.send(json.dumps({"type": kind, "origin": "client", "timestamp": time.time(), **more}, ensure_ascii=False))


async def _pong(line: ClientConnection, ping: dict) -> None:
    await _tell(line, "client.system.pong", event_id=ping.get("event_id"))


async def _from_player(socket: WebSocket, agent: asyncio.Future, seconds: float) -> bool:
    """Passes the player's voice on. True when they end the call, False when they have left."""
    left = int(2 * RATE * seconds * 1.5)  # bytes; nobody can speak faster than this
    try:
        while True:
            message = await socket.receive()
            if message["type"] == "websocket.disconnect":
                return False
            if message.get("text"):
                return True  # after the start, the only words the app sends are "end"
            clip = message.get("bytes") or b""
            left -= len(clip)
            # What was said before the agent picked up is dropped.
            if clip and agent.done() and left > 0 and len(clip) <= MAX_FRAME:
                await _tell(
                    agent.result(),
                    "client.media.audio_chunk",
                    audio_base64=base64.b64encode(clip).decode(),
                    format="audio/wav",
                    sample_rate=RATE,
                )
    except WebSocketException:
        # The agent has hung up. The other half of the call sees that too, and ends it.
        return await asyncio.Event().wait()
    except (WebSocketDisconnect, RuntimeError):
        return False


async def _close(socket: WebSocket, why: str, **more) -> None:
    try:
        await socket.send_json({"end": why, **more})
        await socket.close()
    except (WebSocketDisconnect, RuntimeError):
        pass
