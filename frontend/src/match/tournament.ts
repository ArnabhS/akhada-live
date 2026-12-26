import { isOwn, type Exercise } from "../tracking/exercises.ts";
import { matchPoints, type Match } from "./history.ts";

export type BoardRow = { rank: number; name: string; points: number; clean: number; me: boolean };
export type Board = {
  secondsLeft: number;
  /** The player's own name, if they have joined. */
  name: string | null;
  all: BoardRow[];
  today: BoardRow[];
  champions: BoardRow[];
};
/** Kept on the device. `sent` is when the newest match already handed in ended. */
export type Entry = { name: string; sent: string };
export type Score = {
  match: string;
  points: number;
  rounds: { exercise: Exercise; reps: number; clean: number }[];
};

const FRESH_MS = 60 * 60 * 1000;

export function parseEntry(saved: string | null): Entry | null {
  try {
    const entry = JSON.parse(saved ?? "null");
    return typeof entry?.name === "string" && typeof entry.sent === "string" ? { name: entry.name, sent: entry.sent } : null;
  } catch {
    return null;
  }
}

/** Matches still to hand in, oldest first. Older ones are left out, because the server counts a match on the day it arrives. */
export function unsent(matches: Match[], entry: Entry, now = Date.now()): Match[] {
  return matches
    .filter(({ at }) => Date.parse(at) > (Date.parse(entry.sent) || 0) && now - Date.parse(at) < FRESH_MS)
    .reverse();
}

/** The board needs at least one counted rep, and only takes exercises that are the same for everyone. */
export const fitsBoard = ({ rounds }: Match) => rounds.some(({ reps }) => reps > 0) && !rounds.some(({ exercise }) => isOwn(exercise));

export const toScore = (match: Match): Score => ({
  match: match.at,
  points: matchPoints(match),
  rounds: match.rounds.filter(({ reps }) => reps > 0).map(({ exercise, reps, clean }) => ({ exercise, reps, clean })),
});

/** Rounded up to the next hour, so it never says zero while it is still on. */
export function timeLeft(seconds: number): { days: number; hours: number } {
  const hours = Math.max(1, Math.ceil(seconds / 3600));
  return { days: Math.floor(hours / 24), hours: hours % 24 };
}

// The same calendar as CUP_DAYS and FIRST_DAY in backend/tournament.py, so Today can show it without a request.
const FIRST_DAY = Date.parse("2026-12-25T00:00:00+05:30");
const CUP_SECONDS = 5 * 86_400;

export function cupSecondsLeft(now: number): number {
  const gone = Math.floor((now - FIRST_DAY) / 1000) % CUP_SECONDS;
  return CUP_SECONDS - (gone < 0 ? gone + CUP_SECONDS : gone);
}
