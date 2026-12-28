"""A rival calls before a match to tease, or after losing with an excuse. Each rival is an agent of their own, for their own voice."""

import json
import os
from collections.abc import Callable
from pathlib import Path
from typing import Literal

from fastapi import WebSocket
from pydantic import BaseModel, Field

from . import calls
from .coach import Played, name_of
from .languages import LANGUAGES, LanguageCode
from .sarvam import Sarvam

RivalId = Literal["chhotu", "bijli", "rustam"]
AGENTS: dict[str, str] = {"chhotu": "AGENT_CHHOTU_ID", "bijli": "AGENT_BIJLI_ID", "rustam": "AGENT_RUSTAM_ID"}
# Under a minute, because Sarvam bills whole minutes: about 3.50 rupees a call.
CALL_SECONDS = 45

# Their first words, the same as `rivalHello` and the `_taunt` and `_beaten` lines in frontend/src/i18n; a test there checks it.
WORDS: dict[str, dict[str, dict[str, str]]] = json.loads(Path(__file__).with_name("rivals.json").read_text("utf-8"))
assert set(WORDS) == set(LANGUAGES)


class Score(BaseModel):
    player: int = Field(ge=0, le=5000)
    rival: int = Field(ge=0, le=5000)


class Ring(BaseModel):
    """What the rival may know. Only fixed names and numbers, and never anything about pain."""

    do: Literal["start"]
    language: LanguageCode
    rival: RivalId
    exercises: list[Played] = Field(min_length=1, max_length=20)
    target: int = Field(ge=0, le=5000)  # the rival's own clean reps in the match to come
    last: Score | None = None  # the last match between the two


def lost(ring: Ring) -> bool:
    return ring.last is not None and ring.last.player > ring.last.rival


def facts(ring: Ring) -> dict[str, str]:
    """The variables of the agent, by the names set in its dashboard."""
    last = ring.last
    result = "none"
    if last:
        result = "player won" if last.player > last.rival else "draw" if last.player == last.rival else "you won"
    return {
        "exercise": ", ".join(dict.fromkeys(name_of(exercise) for exercise in ring.exercises)),
        "reps_to_beat": str(ring.target),
        "last_result": result,
        "player_reps": str(last.player) if last else "none",
        "rival_reps": str(last.rival) if last else "none",
    }


def greeting(ring: Ring) -> str:
    words = WORDS[ring.language][ring.rival]
    return f"{words['hello']} {words['beaten' if lost(ring) else 'taunt']}"


def calls_a_day() -> int:
    return int(os.environ.get("RIVAL_CALLS_PER_DAY") or 10)


class Rivals:
    def __init__(self, client: Sarvam, seconds: float = CALL_SECONDS) -> None:
        self._client = client
        self._seconds = seconds

    def is_open(self, rival: str) -> bool:
        return calls_a_day() > 0 and calls.settings(AGENTS[rival]) is not None

    @property
    def ready(self) -> list[str]:
        return [rival for rival in AGENTS if self.is_open(rival)]

    async def serve(self, socket: WebSocket, spend: Callable[[], None]) -> None:
        def read(text: str) -> calls.Brief:
            ring = Ring.model_validate_json(text)
            return calls.Brief(AGENTS[ring.rival], ring.language, facts(ring), greeting(ring), self._seconds, self.is_open(ring.rival))

        await calls.serve(self._client, socket, read, lambda _: spend())
