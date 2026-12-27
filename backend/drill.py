"""Drona's drill: one short round in the next match, for the mistake that needs it most.

An open-weight model on Sarvam's Token Factory makes the choice. It sees only numbers and fixed names, and may
only pick from the options below, so nothing it writes ever reaches the player.
"""

from typing import Literal

from pydantic import BaseModel, Field, ValidationError, model_validator

from .coach import EXERCISES, FAULTS, TIMED, Check, Counted
from .drona import _one_of

# The newest DeepSeek Flash on Token Factory. Unlike the GLM models, its thinking can be turned off.
MODEL = "deepseekv4.1-flash-1214"

# What may help with each mistake, besides the exercise it was made in. Only from the library, and nothing on the
# floor for a standing exercise, so the phone does not have to move.
HELPS: dict[str, tuple[str, ...]] = {
    "depth": ("wallSit",),
    "back": ("wallSit",),
    "knees": ("sideLegRaises", "wallSit"),
    "hands": ("armRaises",),
    "feet": ("sideLegRaises",),
    "height": ("shoulderCircles",),
    "elbows": (),
    "chest": ("plank",),
    "hips": ("plank",),
    "lungeDeep": ("squats", "wallSit"),
    "kneeHigh": (),
    "legHigh": (),
    "reachLow": (),
    "legsStraight": (),
    "tall": ("treePose",),
    "bendMore": (),
    "curlFull": (),
    "elbowsUp": ("armRaises",),
    "handsOnShoulders": (),
}
REPS = {"short": 4, "medium": 6, "long": 8}
SECONDS = {"short": 15, "medium": 20, "long": 30}


class Mistake(BaseModel):
    """How often one mistake was made, in up to three matches, newest first."""

    exercise: Counted
    check: Check
    missed: list[int] = Field(min_length=1, max_length=3)
    reps: list[int] = Field(min_length=1, max_length=3)

    @model_validator(mode="after")
    def adds_up(self):
        if self.check not in HELPS or len(self.missed) != len(self.reps):
            raise ValueError("That mistake has no drill.")
        if any(not 0 <= missed <= reps <= 500 for missed, reps in zip(self.missed, self.reps)):
            raise ValueError("Those numbers do not add up.")
        return self

    @property
    def options(self) -> tuple[str, ...]:
        return (self.exercise, *HELPS[self.check])

    @property
    def rate(self) -> float:
        return sum(self.missed) / max(1, sum(self.reps))


class Mistakes(BaseModel):
    mistakes: list[Mistake] = Field(min_length=1, max_length=6)


class Choice(BaseModel):
    mistake: int
    exercise: str
    length: Literal["short", "medium", "long"]


SYSTEM = """You are a trainer planning one short drill for a home workout app. The player's mistakes are numbered, with how many reps had each one, newest match first.

mistake: the number of the one to work on. Prefer one that happens in a large share of the reps, and one that is not getting better. Weigh a high share of many reps above the same share of very few.
exercise: what to practise. It must be one of the options listed for that mistake. Usually the exercise itself, done slowly. Pick another option when the mistake keeps coming back match after match, because then the player needs to build up to it.
length: short if the mistake is rare or getting better, long if it is in most reps and not getting better, otherwise medium.

Reply with JSON only."""


def drill_question(mistakes: list[Mistake]) -> tuple[str, str, dict]:
    """The system prompt, the facts, and the form the reply must have."""
    facts = "\n".join(
        f"{number}. {EXERCISES[one.exercise]}: {FAULTS[one.check]}. "
        + ", ".join(f"{missed} of {reps} reps" for missed, reps in zip(one.missed, one.reps))
        + f". Options: {', '.join(one.options)}."
        for number, one in enumerate(mistakes, 1)
    )
    shape = {
        "type": "json_schema",
        "json_schema": {
            "name": "drill",
            "strict": True,
            "schema": {
                "type": "object",
                "additionalProperties": False,
                "required": ["mistake", "exercise", "length"],
                "properties": {
                    "mistake": {"type": "integer", "enum": list(range(1, len(mistakes) + 1))},
                    "exercise": _one_of(*dict.fromkeys(option for one in mistakes for option in one.options)),
                    "length": _one_of(*REPS),
                },
            },
        },
    }
    return SYSTEM, facts, shape


def plan_drill(raw: str | None, mistakes: list[Mistake]) -> dict:
    """The drill, checked. If the reply is missing or not one of the options, the most frequent mistake gets a plain one."""
    by = "model"
    try:
        choice = Choice.model_validate_json(raw or "")
        one = mistakes[choice.mistake - 1] if 1 <= choice.mistake <= len(mistakes) else None
    except ValidationError:
        one = None
    if one and choice.exercise in one.options:
        exercise, length = choice.exercise, choice.length
    else:
        by, one = "rule", max(mistakes, key=lambda mistake: mistake.rate)
        exercise, length = one.exercise, "medium"
    amount = (SECONDS if exercise in TIMED else REPS)[length]
    return {"check": one.check, "source": one.exercise, "exercise": exercise, "target": amount, "by": by}
