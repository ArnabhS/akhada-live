import type { Exercise } from "../tracking/exercises.ts";
import { matchPoints, type Match } from "./history.ts";

export type BoardRow = { rank: number; name: string; points: number; clean: number; me: boolean };
export type Board = {
  secondsLeft: number;
  /** The player's own name, if they have joined. */
  name: string | null;
  week: BoardRow[];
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

export const toScore = (match: Match): Score => ({
  match: match.at,
  points: matchPoints(match),
  rounds: match.rounds.map(({ exercise, reps, clean }) => ({ exercise, reps, clean })),
});

/** Rounded up to the next hour, so it never says zero while the week is still on. */
export function timeLeft(seconds: number): { days: number; hours: number } {
  const hours = Math.max(1, Math.ceil(seconds / 3600));
  return { days: Math.floor(hours / 24), hours: hours % 24 };
}
