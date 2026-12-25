"""Wrestler names for the tournament: a ready batch from Sarvam-105B, and a check on typed ones."""

import asyncio
import json
import random
import re
import time
import unicodedata
from collections import OrderedDict
from collections.abc import Callable

from fastapi import HTTPException

from .sarvam import Sarvam, SarvamError

BATCH = 20
REFILL_BELOW = 6
REFILL_GAP = 60  # seconds between batches, so a failing one is not asked for again and again
MAX_LENGTH = 20
RUDE = 0.4  # Prism: how likely a name is rude before we refuse it

# Used until the first batch is ready, and whenever Sarvam cannot be reached.
FIRST = "Toofani Bijli Dhakad Desi Fauladi Zordar Mast Rangeela Garjan Jugadu Shandar Turbo Damdar Bindaas Khiladi".split()
SECOND = "Tiger Pehelwan Cheetah Mongoose Ustaad Sitara Falcon Rocket Yoddha Peacock Eagle Champion Toofan Bagheera Gada".split()

# The worst words, for when Prism is not needed to tell.
BLOCKED = re.compile(
    r"fuck|bitch|cunt|nigg|fagg|porn|penis|vagina|slut|whore|nazi|hitler"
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


# English letters and digits, or one Indian script. Mixing scripts is how look-alike names are made.
SCRIPTS = re.compile("[A-Za-z0-9 ]+|" + "|".join(f"[0-9 {chr(first)}-{chr(first + 0x7F)}]+" for first in range(0x0900, 0x0D80, 0x80)))
LOOKALIKES = str.maketrans("01357", "oiest")


def tidy(name: str) -> str:
    # Phone keyboards add invisible joiners to Indian scripts. They would make two names look the same.
    return " ".join(unicodedata.normalize("NFKC", name).replace("\u200c", "").replace("\u200d", "").split())


def skeleton(name: str) -> str:
    """The same for names that read the same, such as "Toofani Tiger" and "T00fani tiger"."""
    return name.casefold().replace(" ", "").translate(LOOKALIKES)


class Names:
    def __init__(self, sarvam: Sarvam) -> None:
        self._sarvam = sarvam
        self._ready: list[str] = []
        self._refilling: asyncio.Task | None = None
        self._refilled_at = -float(REFILL_GAP)
        # Names we made ourselves need no second check when they come back.
        self._ours: OrderedDict[str, None] = OrderedDict()

    def suggest(self, spend: Callable[[int], None]) -> str:
        """A name straight away. More are written in the background when few are left.

        `spend` counts Sarvam calls and raises when the limit is used up.
        """
        if len(self._ready) < REFILL_BELOW and time.monotonic() - self._refilled_at >= REFILL_GAP:
            try:
                spend(2)
                self._refilled_at = time.monotonic()
                self._refilling = asyncio.create_task(self._refill())  # kept, so it is not thrown away half done
            except HTTPException:
                pass  # the word list is free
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

    async def check(self, typed: str, spend: Callable[[int], None]) -> str:
        """The name to show, or BadName. Names from suggest() cost nothing."""
        name = tidy(typed)
        if name in self._ours:
            return name
        if not 3 <= len(name) <= MAX_LENGTH:
            raise BadName("nameLength")
        # No links, emoji or phone numbers.
        real = all(char == " " or unicodedata.category(char)[0] in "LMN" for char in name)
        if not real or not SCRIPTS.fullmatch(name) or sum(map(str.isdigit, name)) > 4:
            raise BadName("nameLetters")
        if BLOCKED.search(skeleton(name)):
            raise BadName("nameRude")
        try:
            spend(1)
            rude = await self._rude(name)
        except (SarvamError, HTTPException):
            raise BadName("nameUnchecked") from None
        if rude >= RUDE:
            raise BadName("nameRude")
        return name
