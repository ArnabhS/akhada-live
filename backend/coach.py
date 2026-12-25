"""Turns tracked reps into the words sent to Sarvam.

The browser sends numbers and fixed names only, never free text, so a shared
link cannot be used as an open chatbot.
"""

from typing import Literal

from pydantic import BaseModel, Field

from .languages import LANGUAGES, LanguageCode

Exercise = Literal["squats", "jumpingJacks", "armRaises"]
Check = Literal["depth", "back", "knees", "hands", "feet", "height", "elbows"]

EXERCISES: dict[str, str] = {
    "squats": "squats",
    "jumpingJacks": "jumping jacks",
    "armRaises": "overhead arm raises",
}
FAULTS: dict[str, str] = {
    "depth": "did not go low enough",
    "back": "leaned too far forward, chest dropped",
    "knees": "knees caved inwards",
    "hands": "hands did not reach overhead",
    "feet": "feet did not jump wide enough",
    "height": "arms did not reach all the way up",
    "elbows": "elbows were bent",
}


class Moment(BaseModel):
    language: LanguageCode
    kind: Literal["start", "rep", "roundOver", "matchOver"]
    exercise: Exercise
    rep: int = Field(ge=0, le=100)
    target: int = Field(ge=1, le=100)
    clean: int = Field(ge=0, le=300)
    faults: list[Check] = Field(default_factory=list, max_length=3)


class CloseCall(BaseModel):
    exercise: Exercise
    rep: int = Field(ge=1, le=100)
    check: Literal["depth", "hands", "height"]
    measured: int = Field(ge=0, le=180)
    standard: int = Field(ge=0, le=180)


def commentary_prompt(moment: Moment) -> tuple[str, str]:
    language = LANGUAGES[moment.language].name
    system = " ".join(
        [
            f"You are a much-loved local cricket commentator calling a home workout live in {language}.",
            f"Say exactly one short line, at most 16 words, in everyday spoken {language} in its native script.",
            "Think in the language; do not translate from English. Everyday English gym words are fine.",
            "Sound excited, in short bursts, and vary how you begin.",
            "Speak to the player as 'you'. Never use a name for them, because you do not know it.",
            "Say only what the facts below say. Do not add faults, tips, numbers or events of your own.",
            "Tease warmly, but never mention the person's body, weight or appearance, and never insult them.",
            "Give no medical advice.",
            "Reply with the line only: no quotes, emoji, labels or translation.",
        ]
    )
    exercise = EXERCISES[moment.exercise]
    if moment.kind == "start":
        facts = f"Facts: a round of {moment.target} {exercise} is about to start. Task: welcome the player and build excitement."
    elif moment.kind == "rep":
        left = max(0, moment.target - moment.rep)
        facts = f"Facts: {exercise}, rep {moment.rep} of {moment.target} is done, {left} to go. "
        if moment.faults:
            faults = "; ".join(FAULTS[fault] for fault in moment.faults)
            facts += f"Fault on this rep: {faults}. Task: call that fault and say how to fix it."
        else:
            facts += "The rep was clean. Task: praise it. Do not correct anything."
    elif moment.kind == "roundOver":
        facts = (
            f"Facts: the round is over. {moment.rep} {exercise} done, {moment.clean} of them clean. "
            "Task: sum up the round and send the player for a short rest."
        )
    else:
        facts = f"Facts: the whole match is over with {moment.clean} clean reps. Task: close the show and congratulate the player."
    return system, facts


def umpire_question(call: CloseCall) -> dict[str, str]:
    standard = {
        "depth": f"The knee bent to {call.measured} degrees at the lowest point. A clean squat bends to "
        f"{call.standard} degrees or less; a smaller number is deeper.",
        "hands": f"The arms rose to {call.measured} degrees. A clean rep reaches {call.standard} degrees or more.",
        "height": f"The arms rose to {call.measured} degrees. A clean rep reaches {call.standard} degrees or more.",
    }[call.check]
    return {
        "state": f"Exercise: {EXERCISES[call.exercise]}. {standard} Every other form check passed. "
        "The camera measurement can be wrong by about 8 degrees.",
        "question": "Should the umpire count this as a clean rep?",
        "yes": "The rep meets the standard, or misses it by less than the camera could be wrong",
        "no": "The rep clearly misses the standard",
    }
