import { isExercise, type Check, type Exercise } from "../tracking/exercises.ts";
import { REP_POINTS } from "./combo.ts";
import type { RivalId } from "./rivals.ts";

/** `target` is in seconds for an exercise that runs on a timer. */
export type Round = { exercise: Exercise; target: number };
/** `held` is how many seconds of a timed round were done. Those have no reps and earn no points. */
export type RoundResult = Round & { reps: number; clean: number; faults: Partial<Record<Check, number>>; held?: number };
/**
 * `at` is when the match ended, as an ISO time. `planned` is how many rounds it had.
 * Older matches have no points, and no `planned`: they all had three rounds.
 */
export type Match = { at: string; rounds: RoundResult[]; planned?: number; points?: number; bestCombo?: number; rival?: { id: RivalId; clean: number } };

// Points and the ladder are worked out from these, so keep plenty.
export const MAX_KEPT = 1000;

const RIVAL_IDS: RivalId[] = ["chhotu", "bijli", "rustam"];

const FIRST_TARGETS: Round[] = [
  { exercise: "squats", target: 8 },
  { exercise: "jumpingJacks", target: 12 },
  { exercise: "armRaises", target: 8 },
  { exercise: "pushups", target: 6 },
];
const HARDEST = 25;

const sum = (match: Match, key: "reps" | "clean") =>
  match.rounds.reduce((total, round) => total + round[key], 0);
export const totalReps = (match: Match) => sum(match, "reps");
export const totalClean = (match: Match) => sum(match, "clean");
export const totalHeld = (match: Match) => match.rounds.reduce((total, { held }) => total + (held || 0), 0);
export const cleanPercent = (match: Match) =>
  totalReps(match) ? Math.round((totalClean(match) / totalReps(match)) * 100) : 0;

export const matchPoints = (match: Match) =>
  Number.isFinite(match.points) ? match.points! : totalClean(match) * REP_POINTS;

/** Reads saved matches, newest first. Anything damaged is skipped. */
export function parseMatches(saved: string | null): Match[] {
  try {
    const list: unknown = JSON.parse(saved ?? "[]");
    if (!Array.isArray(list)) return [];
    return list.filter(
      (match): match is Match =>
        !Number.isNaN(Date.parse(match?.at)) &&
        Array.isArray(match.rounds) &&
        match.rounds.every(
          (round: RoundResult) =>
            isExercise(round?.exercise) &&
            [round.target, round.reps, round.clean].every(Number.isFinite),
        ),
    ).map(({ rival, ...match }) =>
      rival && RIVAL_IDS.includes(rival.id) && Number.isFinite(rival.clean) ? { ...match, rival } : match,
    );
  } catch {
    return [];
  }
}

/**
 * Today's rounds: the four built-in exercises, set by how each went last time and led by a new one each match.
 * Push-ups come last, because the phone has to move to the floor for them.
 */
export function nextRounds(matches: Match[]): Round[] {
  const rounds = FIRST_TARGETS.map(({ exercise, target }) => {
    const last = matches
      .flatMap((match) => match.rounds)
      .find((round) => round.exercise === exercise && round.reps > 0);
    if (!last) return { exercise, target };
    const strong = last.reps >= last.target && last.clean / last.reps >= 0.8;
    return { exercise, target: Math.min(HARDEST, last.target + (strong ? 2 : 0)) };
  });
  const standing = rounds.filter(({ exercise }) => exercise !== "pushups");
  const lead = matches.length % standing.length;
  return [...standing.slice(lead), ...standing.slice(0, lead), ...rounds.filter(({ exercise }) => exercise === "pushups")];
}

const dayNumber = (date: Date) =>
  Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);

/** Days in a row with a match. Today still counts as open until midnight. */
export function streakDays(matches: Match[], now = new Date()): number {
  const played = new Set(matches.map((match) => dayNumber(new Date(match.at))));
  let day = dayNumber(now);
  if (!played.has(day)) day -= 1;
  let streak = 0;
  while (played.has(day - streak)) streak += 1;
  return streak;
}

export function recordClean(matches: Match[]): number {
  return Math.max(0, ...matches.map(totalClean));
}

/** The rival was beaten or, without one, every planned round was played to its target. */
export const isWon = (match: Match) =>
  match.rival ? totalClean(match) > match.rival.clean :
  match.rounds.length === (match.planned ?? 3) && match.rounds.every((round) => (round.held ?? round.reps) >= round.target);

/** The form fault that came up most often in a match. */
export function topFault(match: Match): Check | null {
  const totals = new Map<Check, number>();
  for (const round of match.rounds) {
    for (const [check, count] of Object.entries(round.faults ?? {})) {
      totals.set(check as Check, (totals.get(check as Check) ?? 0) + count);
    }
  }
  return [...totals].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
