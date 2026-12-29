"""The week-long tournament: names and scores in MongoDB. Everything here is optional for the rest of the app."""

import hashlib
import os
from collections.abc import Callable
from datetime import datetime, timedelta, timezone
from typing import Annotated

from pydantic import BaseModel, Field, model_validator
from pymongo import AsyncMongoClient, DESCENDING
from pymongo.errors import DuplicateKeyError

from .coach import Counted
from .names import BadName, Names, skeleton

INDIA = timezone(timedelta(hours=5, minutes=30))  # no daylight saving, so a fixed offset is right
FIRST_DAY = datetime(2026, 12, 25, tzinfo=INDIA)  # a new tournament starts every CUP_DAYS from here
CUP_DAYS = 7
SHOWN = 10
CHAMPIONS = 3
FASTEST_REP = 0.5  # seconds; the app itself ignores anything under 0.4
MATCHES_A_DAY = 40
REP_POINTS = 10
COMBO_AT = 5

# A long random secret made by the device. It is never shown and only its hash is stored.
Device = Annotated[str, Field(pattern=r"^[0-9a-f]{32}$")]


class Join(BaseModel):
    device: Device
    name: str = Field(max_length=60)


class Player(BaseModel):
    device: Device


class Viewer(BaseModel):
    device: Device | None = None


class Played(BaseModel):
    exercise: Counted
    reps: int = Field(ge=1, le=30)
    clean: int = Field(ge=0, le=30)


class Score(BaseModel):
    device: Device
    match: str = Field(pattern=r"^[0-9TZ:.\-]{20,30}$")  # when it ended, which also stops a repeat
    points: int = Field(ge=0)
    # A plan has at most 8 rounds, and each exercise swapped half way adds one.
    rounds: list[Played] = Field(min_length=1, max_length=16)

    @model_validator(mode="after")
    def possible(self) -> "Score":
        if any(played.clean > played.reps for played in self.rounds):
            raise ValueError("more clean reps than reps")
        clean = sum(played.clean for played in self.rounds)
        # All in one run is the most a match can be worth, no runs at all the least.
        most = clean * REP_POINTS + max(0, clean - COMBO_AT + 1) * REP_POINTS
        if self.points % REP_POINTS or not clean * REP_POINTS <= self.points <= most:
            raise ValueError("points do not match the reps")
        return self


class Refused(Exception):
    """The score cannot be real, or there are too many."""


def cup_of(now: datetime) -> tuple[str, str, datetime]:
    """The first day of the tournament that is on and today, as dates in India, and when it ends."""
    today = now.astimezone(INDIA).replace(hour=0, minute=0, second=0, microsecond=0)
    starts = today - timedelta(days=(today - FIRST_DAY).days % CUP_DAYS)
    return starts.date().isoformat(), today.date().isoformat(), starts + timedelta(days=CUP_DAYS)


class Tournament:
    def __init__(self, names: Names, uri: str | None = None, database: str = "akhada", now: Callable[[], datetime] | None = None):
        self.names = names
        self._uri = uri if uri is not None else os.environ.get("MONGODB_URI") or os.environ.get("LOCAL_MONGODB_URI") or ""
        self._database = database
        self.now = now or (lambda: datetime.now(timezone.utc))
        self._client: AsyncMongoClient | None = None
        self._ready = False

    @property
    def is_set_up(self) -> bool:
        return bool(self._uri)

    async def db(self):
        if not self._client:
            self._client = AsyncMongoClient(self._uri, serverSelectionTimeoutMS=4000, connectTimeoutMS=4000, socketTimeoutMS=8000, maxPoolSize=10)
        db = self._client[self._database]
        if not self._ready:
            await db.players.create_index("key", unique=True)
            await db.scores.create_index([("cup", DESCENDING)])
            await db.scores.create_index("player")
            self._ready = True
        return db

    async def close(self) -> None:
        if self._client:
            await self._client.close()

    @staticmethod
    def _id(device: str) -> str:
        return hashlib.sha256(device.encode()).hexdigest()

    async def join(self, join: Join, spend: Callable[[int], None]) -> str:
        """Joins, or changes the name. Raises BadName."""
        name = await self.names.check(join.name, spend)
        db = await self.db()
        try:
            await db.players.update_one(
                {"_id": self._id(join.device)},
                {"$set": {"name": name, "key": skeleton(name)}, "$setOnInsert": {"joined": self.now()}},
                upsert=True,
            )
        except DuplicateKeyError:
            raise BadName("nameTaken") from None
        return name

    async def leave(self, player: Player) -> None:
        db = await self.db()
        me = self._id(player.device)
        # The player first: a paper or quote being saved right now checks for them afterwards.
        await db.players.delete_one({"_id": me})
        # A morning paper that names them goes too.
        await db.papers.delete_many({"players": me})
        await db.quotes.delete_many({"player": me})
        await db.scores.delete_many({"player": me})

    async def add(self, score: Score) -> None:
        db, player, now = await self.db(), self._id(score.device), self.now()
        if not await db.players.find_one({"_id": player}):
            raise Refused("Join the tournament first.")
        entry = f"{player}:{score.match}"
        if await db.scores.find_one({"_id": entry}):
            return
        cup, day, _ = cup_of(now)
        reps = sum(played.reps for played in score.rounds)
        # Checked and counted in one step, so scores sent at the same moment cannot all pass.
        allowed = await db.players.find_one_and_update(
            {
                "_id": player,
                "$and": [
                    {"$or": [{"last": None}, {"last": {"$lte": now - timedelta(seconds=reps * FASTEST_REP)}}]},
                    {"$or": [{"day": {"$ne": day}}, {"matches": {"$lt": MATCHES_A_DAY}}]},
                ],
            },
            [{"$set": {"last": now, "day": day, "matches": {"$cond": [{"$eq": ["$day", day]}, {"$add": ["$matches", 1]}, 1]}}}],
        )
        if not allowed:
            raise Refused("That was too fast, or too many matches for one day.")
        try:
            await db.scores.insert_one({
                "_id": entry, "player": player, "cup": cup, "day": day, "at": now, "points": score.points,
                "clean": sum(played.clean for played in score.rounds),
                "exercises": sorted({played.exercise for played in score.rounds}),
            })
        except DuplicateKeyError:
            pass  # the same match, sent twice at once

    async def ranking(self, **when: str) -> list[dict]:
        db = await self.db()
        rows = await db.scores.aggregate([
            {"$match": when},
            {"$group": {"_id": "$player", "points": {"$sum": "$points"}, "clean": {"$sum": "$clean"}, "at": {"$max": "$at"}}},
            {"$match": {"points": {"$gt": 0}}},
            # Level on points: more clean reps first, then whoever got there first.
            {"$sort": {"points": -1, "clean": -1, "at": 1, "_id": 1}},
            {"$lookup": {"from": "players", "localField": "_id", "foreignField": "_id", "as": "who"}},
            {"$unwind": "$who"},
            {"$project": {"points": 1, "clean": 1, "name": "$who.name"}},
        ])
        return [{**row, "rank": rank} for rank, row in enumerate(await rows.to_list(), start=1)]

    async def board(self, viewer: Viewer) -> dict:
        now = self.now()
        cup, day, ends = cup_of(now)
        me = self._id(viewer.device) if viewer.device else None

        def shown(rows: list[dict], count: int = SHOWN) -> list[dict]:
            # The hash stays here; the app only learns which row is its own.
            return [
                {"rank": row["rank"], "name": row["name"], "points": row["points"], "clean": row["clean"], "me": row["_id"] == me}
                for row in rows
                if row["rank"] <= count or row["_id"] == me
            ]

        player = await (await self.db()).players.find_one({"_id": me}) if me else None
        return {
            "open": True,
            "secondsLeft": int((ends - now).total_seconds()),
            "name": player["name"] if player else None,
            "all": shown(await self.ranking(cup=cup)),
            "today": shown(await self.ranking(cup=cup, day=day)),
            "champions": shown(await self.ranking(cup=cup_of(now - timedelta(days=CUP_DAYS))[0]), CHAMPIONS)[:CHAMPIONS],
        }
