r"""Prepares the common commentary lines, so the app can play them with no wait.

Run it once, and again after changing a prompt or a voice. It only makes what is missing:

    docker compose run --rm -v "$PWD/frontend/public/lines:/lines" -v /tmp/raw:/raw \
        -v "$PWD/frontend/src/i18n:/screens" backend python -m backend.make_lines /lines /raw /screens
    frontend/scripts/pack-lines.sh /tmp/raw frontend/public/lines

Add `-e ONLY=eye,cheer` to make only the lines whose names start like that.

Each language gets a JSON file, {moment: [{"text", "file"}]}. To replace a line, delete it there and run this again, or write your own over it.
Read the new demos before you ship them: some of these were corrected by hand.
Lines hold no numbers, because the same one is used at any point of a match.
"""

import asyncio
import hashlib
import json
import os
import re
import sys
import time
from difflib import SequenceMatcher
from pathlib import Path

from .coach import ELBOW_STEMS, EXERCISES, FAULTS, HOW_TO, Moment, commentary_prompt, style
from .eye import EYE
from .languages import DRONA, LANGUAGES, calling, written_in
from .sarvam import Sarvam, SarvamError

COMMON = {"depth", "back", "knees", "hands", "feet", "height", "elbows", "chest", "hips", "elbowsUp", "handsOnShoulders"}

# Form tips are never left to the model: when it wrote them, a few named the wrong direction. They are the advice
# the app shows on screen, after one of these. Written by hand: "Not quite!", "Careful!" and Drona's "Once more."
OPENERS: dict[str, tuple[str, str, str]] = {
    "hi-IN": ("अरे, थोड़ी कसर रह गई!", "ज़रा ध्यान से!", "एक बार फिर करो।"),
    "bn-IN": ("আরে, একটু বাকি রয়ে গেল!", "একটু খেয়াল করে!", "আর একবার করো।"),
    "ta-IN": ("அடடா, கொஞ்சம் குறைஞ்சிடுச்சு!", "கொஞ்சம் கவனமா!", "இன்னொரு முறை செய்."),
    "te-IN": ("అరెరే, కొంచెం తగ్గింది!", "కొంచెం జాగ్రత్తగా!", "ఇంకోసారి చెయ్యి."),
    "mr-IN": ("अरे, थोडं कमी पडलं!", "जरा लक्ष देऊन!", "पुन्हा एकदा कर."),
    "gu-IN": ("અરે, થોડું બાકી રહી ગયું!", "જરા ધ્યાનથી!", "ફરી એક વાર કરો."),
    "kn-IN": ("ಅಯ್ಯೋ, ಸ್ವಲ್ಪ ಕಡಿಮೆಯಾಯ್ತು!", "ಸ್ವಲ್ಪ ಗಮನವಿಟ್ಟು!", "ಇನ್ನೊಮ್ಮೆ ಮಾಡು."),
    "ml-IN": ("അയ്യോ, ഇത്തിരി കുറഞ്ഞുപോയി!", "ഒന്ന് ശ്രദ്ധിച്ച്!", "ഒന്നുകൂടി ചെയ്യൂ."),
    "pa-IN": ("ਓਹੋ, ਥੋੜ੍ਹੀ ਕਸਰ ਰਹਿ ਗਈ!", "ਜ਼ਰਾ ਧਿਆਨ ਨਾਲ!", "ਇੱਕ ਵਾਰ ਫਿਰ ਕਰੋ।"),
    "od-IN": ("ଆରେ, ଟିକେ କମ୍ ହୋଇଗଲା!", "ଟିକେ ଧ୍ୟାନ ଦେଇ!", "ଆଉ ଥରେ କର।"),
    "en-IN": ("Oh, not quite!", "Careful now!", "Try that once more."),
}
assert set(OPENERS) == set(LANGUAGES)

# How many lines each moment gets, and what happened. The same names as in frontend/src/match/bank.ts.
MOMENTS: dict[str, tuple[int, str]] = {
    "clean": (10, "the rep that just ended was clean. Task: praise it."),
    "double": (2, "the player has done several clean reps in a row, and from now on points count double. Task: celebrate it. Every line must say that points are double."),
    "fire": (4, "the player is on a long run of clean reps, and points count double. Task: celebrate the run."),
    "half": (2, "exactly half of the round is done, and the last rep was clean. Task: tell them half is done and spur them on."),
    "oneLeft": (3, "only one rep of this round is left, and the last one was clean. Task: call for one last good rep. Every line must say that one is left."),
    "start": (3, "the round starts now. Task: send the player off with excitement."),
    "hold": (2, "a round where the player holds one position starts now. Task: send the player off and tell them to hold steady."),
    "rest": (4, "the round is over. Task: praise the effort and tell the player to take a short rest now. Every line must say to rest."),
}
# Words the model kept using although it was told not to: "bro" and "mate", forms that assume a man, and calls to
# go faster, when points come from good form.
UNWANTED = {
    "hi-IN": "भाई|यार|दोस्त|जल्दी", "bn-IN": "ভাই|দোস্ত|স্পিড|দৌড়|দাঁড়া,", "ta-IN": "டேய்|சீக்கிர|வேகமா", "te-IN": "ఫాస్ట్|స్పీడ్|ఎగిరి|వెంటనే",
    "mr-IN": "मित्रा|तोस|लास|तोय|लवकर", "gu-IN": "ભાઈ|દોસ્ત|દો દો|જલ્દી|ફટાફટ", "kn-IN": "ಓಡು|ಬೇಗ|ಗುರು", "ml-IN": "എടാ|വേഗം|മോനേ",
    "pa-IN": "ਰਿਹਾ|ਟਿਕਿਆ|ਤੇਜ਼ੀ|ਵੀਰ|ਯਾਰ", "od-IN": "ଜଲ୍ଦି|ଜଲଦି|ଭାଇ", "en-IN": r"\b(fast|quick|mate|bro|buddy)|, you[,!]",
}
assert set(UNWANTED) == set(LANGUAGES)
CHEERS = ("more", "shabash")  # what a tap from the stands says; a clap is only a sound
LOUD = {"double", "fire", *(f"cheer-{tap}" for tap in CHEERS)}
SHAPE = {
    "type": "json_schema",
    "json_schema": {
        "name": "lines", "strict": True,
        "schema": {
            "type": "object", "additionalProperties": False, "required": ["lines"],
            "properties": {"lines": {"type": "array", "items": {"type": "string"}}},
        },
    },
}
ONLY = tuple(filter(None, os.environ.get("ONLY", "").split(",")))
TEXT_ONLY = bool(os.environ.get("TEXT_ONLY"))  # to read the lines before paying for the voices
GOOD_TIP = 0.6  # Prism's score that a tip says the right thing
HEARD = 0.7  # how much of the text Saaras must hear back in the voice


def wanted() -> dict[str, int]:
    return {
        **{f"demo-{exercise}": 1 for exercise in (*EXERCISES, "own")},
        **{f"fix-{check}": 1 for check in FAULTS},
        **{f"fault-{check}": 2 if check in COMMON else 1 for check in FAULTS},
        **{f"eye-{line}": 1 for line in EYE["en-IN"]},
        **{f"cheer-{tap}": 1 for tap in CHEERS},
        **{key: count for key, (count, _) in MOMENTS.items()},
    }


def tips(language: str, screens: Path) -> dict[str, str]:
    """The advice shown on screen for each check, and the words on the cheer buttons."""
    code = language.split("-")[0]
    found = dict(re.findall(r'^  (\w+): (".*"),$', (screens / f"{code}.ts").read_text(), re.M))
    return {
        **{check: json.loads(found[f"advice_{check}"]) for check in FAULTS},
        **{f"cheer_{tap}": json.loads(found[f"cheer_{tap}"]) for tap in CHEERS},
    }


def composed(key: str, count: int, language: str, advice: dict[str, str]) -> list[str]:
    kind, _, check = key.partition("-")
    if kind == "eye":
        return [EYE[language][check]]
    if kind == "cheer":
        return [advice[f"cheer_{check}"]]
    first, second, again = OPENERS[language]
    return [f"{advice[check]} {again}"] if kind == "fix" else [f"{opener} {advice[check]}" for opener in (first, second)[:count]]


def prompt(key: str, language: str, count: int, have: list[str]) -> tuple[str, str]:
    kind, _, name = key.partition("-")
    if kind == "demo":
        return commentary_prompt(Moment(language=language, kind="start", exercise=name, rep=0, target=8, clean=0, demo=True))
    facts = (
        f"Facts: {MOMENTS[key][1]} Do not correct anything. Name no exercise and no part of the body. "
        "Never tell them to hurry or go faster, as only good form counts. Do not assume a man or a woman. "
        "Use no numbers, neither digits nor words such as 'ten'."
    )
    if have:
        facts += " Do not repeat these: " + " / ".join(have)
    lines = f" Here, write {count} different line{'s' if count > 1 else ''}, each on its own, in the list 'lines'."
    return style(language, False, key in LOUD) + lines, facts


def problem(key: str, language: str, line: str) -> str | None:
    if not written_in(line, language):
        return "script"
    if any(letter.isdigit() for letter in line) or len(line) > (240 if key.startswith("demo") else 130):
        return "number or length"
    if not key.startswith("demo") and re.search(UNWANTED[language], line, re.I):
        return "unwanted word"
    if key == "clean" and re.search("round|ரவுண்ட்", line):
        return "not about a rep"
    stem = ELBOW_STEMS.get(language)
    if stem and stem not in line and key in ("demo-pushups", "demo-shoulderCircles"):
        return "elbow"
    return None


class Slowly:
    """At most this many calls a minute, so players on the live site keep their share."""

    def __init__(self, per_minute: int) -> None:
        self.gap, self.next = 60 / per_minute, 0.0

    async def turn(self) -> None:
        now = time.monotonic()
        self.next = max(self.next + self.gap, now)
        await asyncio.sleep(self.next - now)


async def main(out: Path, raw: Path, screens: Path) -> None:
    client = Sarvam()
    chat, speech, hearing, judge = Slowly(45), Slowly(90), Slowly(90), Slowly(90)

    async def tip_score(key: str, language: str, line: str) -> float:
        what = f"how to do this exercise: {HOW_TO[key.partition('-')[2]]}"
        await judge.turn()
        return await client.probability(
            state=f'A fitness coach wants to tell the player {what}.\nThe line, in {LANGUAGES[language].name}: "{line}"',
            question="Does the line say this correctly, with the right body part and the right direction?",
            yes="It tells the player the right thing to do.",
            no="It names a wrong body part, says the opposite, or says something else.",
        )

    async def write(key: str, count: int, language: str, bank: dict) -> None:
        kept: list[dict] = bank.setdefault(key, [])
        for _ in range(6):
            missing = count - len(kept)
            if missing <= 0:
                return
            await chat.turn()
            try:
                system, facts = prompt(key, language, missing, [line["text"] for line in kept])
                if "-" in key:
                    answer = [await client.chat(system, facts, most_tokens=300)]
                else:
                    answer = json.loads(await client.chat(system, facts, SHAPE, most_tokens=1500))["lines"]
                for text in answer[:missing]:
                    text = " ".join(text.split())
                    if why := problem(key, language, text) or ("repeat" if any(text == line["text"] for line in kept) else None):
                        print("again", language, key, why, text, flush=True)
                    elif "-" in key and (score := await tip_score(key, language, text)) < GOOD_TIP:
                        print("again", language, key, f"tip {score:.2f}", text, flush=True)
                    else:
                        kept.append({"text": text})
            except (SarvamError, ValueError, KeyError) as error:
                print("again", language, key, error, flush=True)
        if len(kept) < count:
            print("MISSING", language, key, len(kept), "of", count, flush=True)

    async def say(key: str, language: str, line: dict) -> None:
        voice = DRONA if key.startswith(("demo", "fix", "eye")) else calling(language, key in LOUD)
        name = f"{key}-{hashlib.sha256(f'{line["text"]}{voice}'.encode()).hexdigest()[:8]}"
        line["file"] = f"{name}.m4a"
        clip = raw / language / f"{name}.wav"
        if clip.exists() or (out / language / line["file"]).exists():
            return
        best = (0.0, b"")
        for _ in range(3):
            try:
                await speech.turn()
                audio = await client.speak(line["text"], language, voice, "wav")
                await hearing.turn()
                heard, _ = await client.transcribe(audio, language, "audio/wav")
            except SarvamError as error:
                print("again", language, key, error, flush=True)
                await asyncio.sleep(5)
                continue
            best = max(best, (SequenceMatcher(None, *("".join(filter(str.isalpha, text)) for text in (line["text"], heard))).ratio(), audio))
            if best[0] >= HEARD:
                break
        if best[0] < HEARD:
            print("UNCLEAR", language, key, f"{best[0]:.2f}", line["text"], flush=True)
        if best[1]:
            clip.parent.mkdir(parents=True, exist_ok=True)
            clip.write_bytes(best[1])

    async def prepare(language: str) -> None:
        advice = tips(language, screens)
        path = out / f"{language}.json"
        bank = json.loads(path.read_text()) if path.exists() else {}
        bank = {key: bank.get(key, []) for key in wanted()}
        todo = {key: count for key, count in wanted().items() if key.startswith(ONLY or "")}
        for key, lines in bank.items():
            if key not in todo:
                continue
            bank[key] = [line for line in lines if not problem(key, language, line["text"])]
        for key, count in todo.items():
            if key.startswith(("fix", "fault", "eye", "cheer")):
                bank[key] = [{"text": text} for text in composed(key, count, language, advice)]
        await asyncio.gather(*(write(key, count, language, bank) for key, count in todo.items()))
        save = lambda: path.write_text(json.dumps(bank, ensure_ascii=False, indent=1) + "\n")
        save()
        if TEXT_ONLY:
            return print("written", language, flush=True)
        await asyncio.gather(*(say(key, language, line) for key in todo for line in bank[key]))
        save()
        print("done", language, sum(map(len, bank.values())), "lines", sum(len(line["text"]) for lines in bank.values() for line in lines), "letters", flush=True)

    await asyncio.gather(*(prepare(language) for language in sys.argv[4:] or LANGUAGES))
    await client.close()


if __name__ == "__main__":
    asyncio.run(main(Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])))
