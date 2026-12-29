"""Akhada Samachar, the morning paper. An agent on Sarvam Managed Agents reads yesterday's results here and sends its story back.

The agent only writes. What it may say is checked here in code, because a prompt is not a guarantee: a text with a number
that is not on the board is refused, with the reason, and the agent can try again. Players' quotes never go to the agent.
"""

import hashlib
import os
import re
import secrets
import unicodedata
from collections import Counter
from datetime import timedelta

from fastapi import HTTPException
from pydantic import BaseModel, Field
from pymongo import DESCENDING

from .coach import EXERCISES
from .languages import LANGUAGES, LanguageCode, assumes_gender, written_in
from .names import BLOCKED, RUDE, skeleton
from .press import quote_question
from .sarvam import Sarvam, SarvamError
from .stadium import CONTACT
from .tournament import CUP_DAYS, INDIA, Device, Refused, Tournament, cup_of

TOP = 3
FRESH_DAYS = 14  # the latest paper stays until there is a new one, and always shows its date
QUOTES = 2
A_DAY = 80  # texts the agent may send in a day; each one is checked by Prism
# A ready-made nickname such as "Toofani Tiger 42". One that is not on the board was made up.
NICKNAME = re.compile(r"\b[A-Z][a-z]+ [A-Z][a-z]+ \d+\b")

JOINERS = "\u200c\u200d"  # Indian scripts need these two; every other hidden character is refused
LINK = re.compile(r"[a-z0-9-]+\s?\.\s?[a-z]{2,}\s?/|\b[a-z0-9-]+\.[a-z]{2,}\b", re.IGNORECASE)
# A letter, mark or digit that is neither plain English nor Indian: look-alikes, invisible fillers and marks that split a word.
INDIAN = "\u0900-\u0d7f"
MARK_ON_ENGLISH = re.compile(f"[A-Za-z][{JOINERS}]*[{INDIAN}]")
PHONE = re.compile(r"\d(?:[\W_]*\d){6,}")


class Story(BaseModel):
    language: LanguageCode
    headline: str = Field(min_length=8, max_length=90)
    story: str = Field(min_length=60, max_length=700)


class Quote(BaseModel):
    device: Device
    quote: str | None = Field(min_length=2, max_length=160)  # nothing takes it back


def numbers(text: str) -> set[int]:
    """Every number written in digits, in any Indian script too."""
    return {int(found) for found in re.findall(r"\d+", text)}


def tidy(text: str) -> str:
    """One plain form of the text, so look-alike and full-width letters cannot slip past the checks."""
    plain = unicodedata.normalize("NFKC", text).replace("\ufe0f", "")  # that one only colours an emoji
    return " ".join(plain.split())


def foreign(letter: str) -> bool:
    kind = unicodedata.category(letter)
    if kind[0] == "C":
        return letter not in JOINERS
    if "\U0001f100" <= letter <= "\U0001f1ff":  # letters in boxes and circles
        return True
    return kind[0] in "LMN" and not (letter.isascii() or "\u0900" <= letter <= "\u0d7f")


def unprintable(text: str) -> bool:
    """Links, contact details, rude words and hidden characters. For stories and quotes, after `tidy`."""
    if any(map(foreign, text)) or any(unicodedata.category(found[0][-1])[0] == "M" for found in MARK_ON_ENGLISH.finditer(text)):
        return True
    bare = re.sub(f"[{JOINERS}]", "", text)
    return any(pattern.search(bare) for pattern in (CONTACT, LINK)) or bool(BLOCKED.search(skeleton(bare)))


def print_question(text: str) -> dict[str, str]:
    """For Prism: abuse, as at the press conference, and ways to reach somebody."""
    asked = quote_question(text)
    return {
        **asked,
        "question": asked["question"] + " Or does it give a link, a social media name, a phone number or an address?",
        "yes": asked["yes"] + " Or it tells people how to contact or find someone.",
    }


def problem(story: Story, facts: dict) -> str | None:
    """Why this text cannot be printed, in words the agent can act on."""
    text = f"{story.headline}\n{story.story}"
    names = facts["names"]
    if not written_in(story.story, story.language) or not written_in(story.headline, story.language):
        return f"Write the headline and the story in {LANGUAGES[story.language].name}, in its own script. Only names may be in English letters."
    if assumes_gender(text, story.language):
        return "Do not call a player a man or a woman, brother, boy or girl. Nobody knows who they are."
    if missing := [name for name in names[:1] if name not in text]:
        return f"Name the player in first place exactly as on the board: {missing[0]}."
    if made_up := set(NICKNAME.findall(text)) - set(names):
        return f"These players are not on the board: {', '.join(sorted(made_up))}."
    rest = text
    for name in sorted(names, key=len, reverse=True):
        rest = rest.replace(name, " ")
    if wrong := numbers(rest) - facts["numbers"]:
        return f"These numbers are not in the facts: {', '.join(map(str, sorted(wrong)))}. Use only numbers from the facts."
    if unprintable(tidy(text)):
        return "Remove links, contact details and rude words."
    return None


class Paper:
    def __init__(self, cup: Tournament, client: Sarvam) -> None:
        self._cup, self._client = cup, client

    @staticmethod
    def may_edit(key: str) -> bool:
        expected = os.environ.get("PAPER_KEY", "").strip()
        return bool(expected) and secrets.compare_digest(key.encode(), expected.encode())

    async def facts(self) -> dict:
        """All the agent may write about: yesterday, and the tournament so far."""
        return (await self._board())[0]

    async def _board(self) -> tuple[dict, dict[str, str]]:
        """The facts, and which player each name in them belongs to. The ids never leave the server."""
        before = self._cup.now() - timedelta(days=1)
        cup, day, ends = cup_of(before)
        db = await self._cup.db()
        rows = await db.scores.find({"cup": cup, "day": day}).to_list()
        kinds = Counter(exercise for row in rows for exercise in row["exercises"])

        def shown(ranking: list[dict]) -> list[dict]:
            return [{"place": row["rank"], "name": row["name"], "points": row["points"], "clean_reps": row["clean"]} for row in ranking[:TOP]]

        yesterday, so_far = await self._cup.ranking(cup=cup, day=day), await self._cup.ranking(cup=cup)
        number = CUP_DAYS - (ends.date() - before.astimezone(INDIA).date()).days + 1
        who = {row["name"]: row["_id"] for row in [*yesterday[:TOP], *so_far[:TOP]]}
        facts = {
            "date_of_the_news": day,
            "day_of_the_tournament": number,
            "days_in_a_tournament": CUP_DAYS,
            "tournament_ended_yesterday": number == CUP_DAYS,
            "players_yesterday": len(yesterday),
            "matches_yesterday": len(rows),
            "clean_reps_yesterday": sum(row["clean"] for row in rows),
            "favourite_exercise_yesterday": EXERCISES[kinds.most_common(1)[0][0]] if kinds else None,
            "best_yesterday": shown(yesterday),
            "tournament_so_far": shown(so_far),
            "players_in_the_tournament": len(so_far),
        }
        return facts, who

    async def _all_still_in(self, players: list[str]) -> bool:
        """Asked after saving, as somebody may have left while Prism was reading."""
        return await (await self._cup.db()).players.count_documents({"_id": {"$in": players}}) == len(players)

    @staticmethod
    def allowed(facts: dict) -> dict:
        """The names and numbers a text may use."""
        rows = [*facts["best_yesterday"], *facts["tournament_so_far"]]
        # Not the date: its 12 or 25 would let a wrong count of reps through. The page shows the date itself.
        found = {value for value in facts.values() if type(value) is int}
        for row in rows:
            found |= {row["place"], row["points"], row["clean_reps"]}
        for list_of in (facts["best_yesterday"], facts["tournament_so_far"]):
            # How far apart two players are, which a reporter would work out.
            found |= {abs(a[key] - b[key]) for a in list_of for b in list_of for key in ("points", "clean_reps")}
        return {"names": list(dict.fromkeys(row["name"] for row in rows)), "numbers": found}

    async def print(self, story: Story) -> None:
        """Checks and saves one language of today's paper. Raises HTTPException with the reason."""
        db, today = await self._cup.db(), cup_of(self._cup.now())[1]
        sent = await db.papers_sent.find_one_and_update({"_id": today}, {"$inc": {"count": 1}}, upsert=True, return_document=True)
        if sent["count"] > A_DAY:
            raise HTTPException(429, "That is enough for today.")
        facts, who = await self._board()
        allowed = self.allowed(facts)
        if why := problem(story, allowed):
            raise HTTPException(422, why)
        text = f"{story.headline}\n{story.story}"
        try:
            rude = await self._client.probability(**print_question(text))
        except SarvamError:
            raise HTTPException(503, "The text could not be checked. Send it again in a moment.") from None
        if rude >= RUDE:
            raise HTTPException(422, "This may read as mocking someone. Tease about reps and excuses only.")
        entry = {"_id": f"{today}:{story.language}"}
        # By id, so that a player who changes their name and then leaves is still found.
        players = sorted({who[name] for name in allowed["names"] if name in text})
        await db.papers.replace_one(
            entry,
            {"day": today, "language": story.language, "headline": story.headline.strip(), "story": story.story.strip(),
             "players": players},
            upsert=True,
        )
        if not await self._all_still_in(players):
            await db.papers.delete_one(entry)
            raise HTTPException(409, "A player in this text has just left. Get the facts again.")

    async def read(self, language: str) -> dict:
        """The latest paper in this language, or in English, with what players said the day before."""
        db, now = await self._cup.db(), self._cup.now()
        oldest = cup_of(now - timedelta(days=FRESH_DAYS - 1))[1]
        found = {paper["language"]: paper async for paper in db.papers.find({"day": {"$gte": oldest}, "language": {"$in": [language, "en-IN"]}}).sort("day", 1)}
        paper = found.get(language) or found.get("en-IN")
        if not paper:
            return {}
        quotes = await (await db.quotes.aggregate([
            {"$match": {"paper": paper["day"]}},
            {"$sort": {"at": DESCENDING}},
            {"$limit": QUOTES},
            {"$lookup": {"from": "players", "localField": "player", "foreignField": "_id", "as": "who"}},
            {"$unwind": "$who"},
            {"$project": {"_id": 0, "name": "$who.name", "text": 1}},
        ])).to_list()
        return {"day": paper["day"], "language": paper["language"], "headline": paper["headline"], "story": paper["story"], "quotes": quotes}

    async def quote(self, quote: Quote) -> None:
        """Keeps a player's own line for tomorrow's paper, or takes it back. One for each player and day; a new one replaces it."""
        db, player, now = await self._cup.db(), hashlib.sha256(quote.device.encode()).hexdigest(), self._cup.now()
        if quote.quote is None:
            await db.quotes.delete_many({"player": player})
            return
        if not await db.players.find_one({"_id": player}):
            raise Refused("Join the tournament first.")
        text = tidy(quote.quote)
        # The app has checked it already, but anything can be sent here.
        if len(text) < 2 or unprintable(text) or PHONE.search(text):
            raise HTTPException(422, "This line cannot be printed.")
        try:
            rude = await self._client.probability(**print_question(text))
        except SarvamError:
            raise HTTPException(503, "The line could not be checked. Try again in a moment.") from None
        if rude >= RUDE:
            raise HTTPException(422, "This line cannot be printed.")
        paper = cup_of(now + timedelta(days=1))[1]
        await db.quotes.replace_one({"_id": f"{player}:{paper}"}, {"player": player, "paper": paper, "text": text, "at": now}, upsert=True)
        if not await self._all_still_in([player]):
            await db.quotes.delete_many({"player": player})
            raise Refused("Join the tournament first.")
