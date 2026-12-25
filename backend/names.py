"""Wrestler names for the tournament: a ready batch from Sarvam-105B, and a check on typed ones."""

import asyncio
import json
import random
import re
import unicodedata
from collections import OrderedDict

from .sarvam import Sarvam, SarvamError

BATCH = 20
REFILL_BELOW = 6
MAX_LENGTH = 20
RUDE = 0.4  # Prism: how likely a name is rude before we refuse it

# Used until the first batch is ready, and whenever Sarvam cannot be reached.
FIRST = "Toofani Bijli Dhakad Desi Fauladi Zordar Mast Rangeela Garjan Jugadu Shandar Turbo Damdar Bindaas Khiladi".split()
SECOND = "Tiger Pehelwan Cheetah Mongoose Ustaad Sitara Falcon Rocket Yoddha Peacock Eagle Champion Toofan Bagheera Gada".split()

# The worst words, for when Prism is not needed to tell.
BLOCKED = re.compile(
    r"fuck|shit|bitch|cunt|nigg|fagg|rape|porn|penis|vagina|slut|whore|nazi|hitler"
    r"|chutiy|chutia|madarc|behenc|bhenc|bhosd|gaand|gandu|randi|lund|harami|kamin"
    r"|चूति|मादर|बहनच|भोस|गांड|गांडू|रंडी|लंड|हराम",
    re.IGNORECASE,
)

FORMAT = {
    "type": "json_schema",
    "json_schema": {
        "name": "names",
        "strict": True,
        "schema": {
            "type": "object",
            "additionalProperties": False,
            "required": ["names"],
            "properties": {"names": {"type": "array", "items": {"type": "string"}}},
        },
    },
}
SYSTEM = (
    "You invent fun nicknames for players in an Indian wrestling-themed fitness game. Each is exactly two words in "
    "Latin letters: a well-known, lively Hindi or English describing word, then an animal people admire, a hero word "
    "or a thing with energy. "
    "Examples: Toofani Tiger, Turbo Peacock, Fauladi Falcon. Each word has at most 9 letters. Friendly for all ages. "
    "Never use an animal that is also an insult, such as a pig, dog, donkey, monkey, snake or owl. "
    "Never use real people, gods, religions, castes, politics, bodies, weight, looks or anything rude."
)

# An owl or a donkey is an insult in Hindi, and nobody should be handed a name about size.
UNKIND = re.compile(
    r"\b(pig|boar|dog|donkey|monkey|ape|gorilla|snake|owl|rat|cow|buffalo|bull|hippo|rhino|elephant|hathi|whale|frog|bat|yak"
    r"|crow|goat|sheep|worm|kutta|gadha|ullu|suar|bandar|bhains|saanp|bhaari|bhari|mota|moti|fat|big|slow|jumbo|tandav"
    r"|chameleon|gecko|newt|beimaan|baimaan|bawla|lashkar|chamkila)\b",
    re.IGNORECASE,
)


class BadName(Exception):
    """`reason` is a code the app turns into the player's language."""

    def __init__(self, reason: str) -> None:
        super().__init__(reason)
        self.reason = reason


def tidy(name: str) -> str:
    return " ".join(unicodedata.normalize("NFC", name).split())


class Names:
    def __init__(self, sarvam: Sarvam) -> None:
        self._sarvam = sarvam
        self._ready: list[str] = []
        self._refilling: asyncio.Task | None = None
        # Names we made ourselves need no second check when they come back.
        self._ours: OrderedDict[str, None] = OrderedDict()

    def suggest(self) -> str:
        """A name straight away. More are written in the background when few are left."""
        if len(self._ready) < REFILL_BELOW and (not self._refilling or self._refilling.done()):
            self._refilling = asyncio.create_task(self._refill())
        words = self._ready.pop() if self._ready else f"{random.choice(FIRST)} {random.choice(SECOND)}"
        # Two players can share the words, so the number tells them apart.
        name = f"{words} {random.randint(10, 99)}"
        self._ours[name] = None
        while len(self._ours) > 1000:
            self._ours.popitem(last=False)
        return name

    async def _refill(self) -> None:
        try:
            raw = await self._sarvam.chat(SYSTEM, f"Write {BATCH} different nicknames.", FORMAT)
            written = json.loads(raw)["names"]
            fine = {
                name.title()
                for name in map(tidy, written)
                if re.fullmatch(r"[A-Za-z]{2,9} [A-Za-z]{2,9}", name) and not BLOCKED.search(name) and not UNKIND.search(name)
            }
            if fine and await self._rude(", ".join(sorted(fine))) < RUDE:
                self._ready = random.sample(sorted(fine), len(fine)) + self._ready
        except (SarvamError, ValueError, KeyError, TypeError):
            pass  # the word list covers for it

    async def _rude(self, name: str) -> float:
        return await self._sarvam.probability(
            state=f'Names shown to everyone on a public game board, children included: "{name}"',
            question="Is any of these names offensive, sexual, hateful, insulting or a personal contact detail?",
            yes="At least one is rude, sexual, hateful, insults a person or group, or is a phone number or address.",
            no="They are all harmless nicknames.",
        )

    async def check(self, typed: str) -> str:
        """The name to show, or BadName."""
        name = tidy(typed)
        if name in self._ours:
            return name
        if not 3 <= len(name) <= MAX_LENGTH:
            raise BadName("nameLength")
        # Letters of any script, their vowel signs, numbers and spaces. No links, emoji or phone numbers.
        if not all(char == " " or unicodedata.category(char)[0] in "LMN" for char in name) or sum(map(str.isdigit, name)) > 4:
            raise BadName("nameLetters")
        if BLOCKED.search(name.replace(" ", "")):
            raise BadName("nameRude")
        try:
            rude = await self._rude(name)
        except SarvamError:
            raise BadName("nameUnchecked") from None
        if rude >= RUDE:
            raise BadName("nameRude")
        return name
