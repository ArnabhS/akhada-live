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
HOW_TO: dict[str, str] = {
    "squats": "stand with feet shoulder-width apart, sit back and down until the thighs are level with the floor, "
    "keep the chest up and the knees out, then stand up",
    "jumpingJacks": "jump the feet wide while swinging both hands above the head, then jump back with the arms down",
    "armRaises": "stand tall, lift both straight arms until they point up, then lower them slowly",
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


RIVALS: dict[str, str] = {
    "chhotu": "Chhotu Chela, a cheeky beginner who blames luck",
    "bijli": "Bijli Bai, a lightning-quick show-off",
    "rustam": "Rustam, a proud old champion of few words",
}

COMBO_AT = 5  # the same number as in frontend/src/match/combo.ts


class Rival(BaseModel):
    """The bot rival's clean reps in the whole match, and the player's own."""

    id: Literal["chhotu", "bijli", "rustam"]
    clean: int = Field(ge=0, le=300)
    player: int = Field(ge=0, le=300)


class Moment(BaseModel):
    language: LanguageCode
    kind: Literal["start", "rep", "roundOver", "matchOver"]
    exercise: Exercise
    rep: int = Field(ge=0, le=100)
    target: int = Field(ge=1, le=100)
    clean: int = Field(ge=0, le=300)
    faults: list[Check] = Field(default_factory=list, max_length=3)
    # Clean reps in a row with this one, or the run that this bad rep ended.
    combo: int = Field(default=0, ge=0, le=300)
    rival: Rival | None = None
    # Before a round: explain the move or, with faults, how to fix the practice rep.
    demo: bool = False

    @property
    def on_fire(self) -> bool:
        """Points count double, so the commentator gets louder."""
        return self.combo >= COMBO_AT and not self.faults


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
            f"Say {'two short, simple sentences, at most 28 words' if moment.demo else 'exactly one short line, at most 16 words'}, "
            f"in everyday spoken {language} in its native script.",
            "Think in the language; do not translate from English. Everyday English gym words are fine.",
            "Shout with joy, as if the crowd is on its feet. Vary how you begin."
            if moment.on_fire
            else "Sound warm and clear, like a patient coach."
            if moment.demo
            else "Sound excited, in short bursts, and vary how you begin.",
            "Speak to the player as 'you'. Never call them by a name, a nickname or any word for their looks, "
            "skin, age or gender: you cannot see them.",
            "Say only what the facts below say. Do not add faults, tips, numbers or events of your own.",
            "Tease warmly, but never mention the person's body, weight or appearance, and never insult them.",
            "Give no medical advice.",
            "Reply with the line only: no quotes, emoji, labels or translation.",
        ]
    )
    exercise = EXERCISES[moment.exercise]
    if moment.kind == "start" and moment.demo and moment.faults:
        faults = "; ".join(FAULTS[fault] for fault in moment.faults)
        facts = (
            f"Facts: the player just did a practice rep of {exercise}, and the form was not right: {faults}. "
            f"The right way: {HOW_TO[moment.exercise]}. "
            "Task: in the first sentence, tell them kindly how to fix only that mistake. In the second, ask for one more try."
        )
    elif moment.kind == "start" and moment.demo:
        facts = (
            f"Facts: the player is about to learn {exercise}. How to do it: {HOW_TO[moment.exercise]}. "
            "Task: in the first sentence, give those steps as direct instructions, adding no other body position. "
            "In the second, ask them to do one whole rep, start to finish, along with you. Do not describe the screen."
        )
    elif moment.kind == "start":
        facts = f"Facts: a round of {moment.target} {exercise} starts now. Task: send the player off with excitement."
    elif moment.kind == "rep":
        left = max(0, moment.target - moment.rep)
        facts = f"Facts: {exercise}, rep {moment.rep} of {moment.target} is done, {left} to go. "
        if moment.faults:
            faults = "; ".join(FAULTS[fault] for fault in moment.faults)
            facts += f"Fault on this rep: {faults}. Task: call that fault and say how to fix it."
            if moment.combo >= COMBO_AT:
                facts += f" It also ended a run of {moment.combo} clean reps in a row, so mention that."
        elif moment.on_fire:
            facts += (
                f"That makes {moment.combo} clean reps in a row, and points now count double. "
                "Task: celebrate the run. Do not correct anything."
            )
        else:
            facts += "The rep was clean. Task: praise it. Do not correct anything."
    elif moment.kind == "roundOver":
        facts = (
            f"Facts: the round is over. {moment.rep} {exercise} done, {moment.clean} of them clean. "
            "Task: sum up the round and send the player for a short rest."
        )
    else:
        facts = f"Facts: the whole match is over with {moment.clean} clean reps. Task: close the show and congratulate the player."
    return system, facts + _rival_facts(moment)


# Plain English lines for when Sarvam-105B cannot write one. Mayura puts them into the player's
# language. Keep them short and literal: it garbles slang, and a wrong form tip could hurt someone.
BACKUP_HOW_TO: dict[str, str] = {
    "squats": "Stand with your feet apart. Bend your knees and sit down low. Then stand up.",
    "jumpingJacks": "Jump and spread your feet. Raise both hands above your head. Then jump back.",
    "armRaises": "Stand straight. Raise both arms above your head. Then lower them slowly.",
}
BACKUP_TIPS: dict[str, str] = {
    "depth": "Bend your knees more and go lower.",
    "back": "Lift your chest and keep your back straight.",
    "knees": "Keep your knees wide apart.",
    "hands": "Raise both hands above your head.",
    "feet": "Jump with your feet wider apart.",
    "height": "Raise your arms straight up.",
    "elbows": "Keep your elbows straight.",
}
BACKUP_LINES: dict[str, str] = {
    "start": "Get ready. Let's begin!",
    "rep": "Very good! Keep going.",
    "roundOver": "This round is complete. Take some rest.",
    "matchOver": "The match is complete. Well done!",
}


def backup_line(moment: Moment) -> str:
    if moment.kind in ("start", "rep") and moment.faults:
        return BACKUP_TIPS[moment.faults[0]]
    if moment.demo:
        return BACKUP_HOW_TO[moment.exercise]
    return BACKUP_LINES[moment.kind]


def _rival_facts(moment: Moment) -> str:
    rival = moment.rival
    if not rival:
        return ""
    name = RIVALS[rival.id]
    if moment.kind == "start":
        return f" The player is up against a made-up bot rival: {name}. Name the rival."
    score = f"{rival.player} clean reps for the player, {rival.clean} for the rival"
    if moment.kind == "matchOver":
        result = "The player beat" if rival.player > rival.clean else "The player did not beat"
        return f" {result} the bot rival {name}: {score}. Say who won and name the rival."
    lead = "ahead of" if rival.player > rival.clean else "behind" if rival.player < rival.clean else "level with"
    return f" In the whole match the player is {lead} the bot rival {name}: {score}. You may mention the race."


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
