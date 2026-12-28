"""A rival calls before a match to tease, or after losing with an excuse. One agent plays all three, unless a rival has an agent, and so a voice, of their own."""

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
SHARED = "AGENT_RIVAL_ID"
CHARACTERS: dict[str, str] = {
    "chhotu": "Chhotu Chela, a cheeky young beginner, a man. Quick, excited and a little too confident. "
    "You blame everything on luck: the floor, the wind, your slippers.",
    "bijli": "Bijli Bai, a lightning-quick show-off, a woman. Playful and sharp. "
    "You brag about your speed, and when you lose, you were only warming up.",
    "rustam": "Rustam, a proud old champion of few words, a man. Slow and dry. "
    "You are hard to impress, and when you lose, you admit it with respect.",
}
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


def agent_of(rival: str) -> str:
    """The setting with the id of the agent who plays this rival."""
    return AGENTS[rival] if os.environ.get(AGENTS[rival], "").strip() else SHARED


def lost(ring: Ring) -> bool:
    return ring.last is not None and ring.last.player > ring.last.rival


def facts(ring: Ring) -> dict[str, str]:
    """The variables of the agent, by the names set in its dashboard."""
    last = ring.last
    result = "none"
    if last:
        result = "player won" if last.player > last.rival else "draw" if last.player == last.rival else "you won"
    return {
        "character": CHARACTERS[ring.rival],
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
        return calls_a_day() > 0 and calls.settings(agent_of(rival)) is not None

    @property
    def ready(self) -> dict[str, str]:
        """The agents who can take a call, by name, for the status page. A shared one is there once."""
        open_now = {rival: agent_of(rival) for rival in AGENTS if self.is_open(rival)}
        return {"rivals" if agent == SHARED else f"rival {rival}": agent for rival, agent in open_now.items()}

    async def serve(self, socket: WebSocket, spend: Callable[[], None]) -> None:
        def read(text: str) -> calls.Brief:
            ring = Ring.model_validate_json(text)
            return calls.Brief(agent_of(ring.rival), ring.language, facts(ring), greeting(ring), self._seconds, self.is_open(ring.rival))

        await calls.serve(self._client, socket, read, lambda _: spend())
