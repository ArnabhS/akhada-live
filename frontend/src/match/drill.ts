import { isLibrary, isOwn, type Check, type LibraryExercise } from "../tracking/exercises.ts";
import { MOVES, moveOf, onFloor, type Move } from "../tracking/moves.ts";
import { MAX_ROUNDS } from "./changes.ts";
import type { Match, Round } from "./history.ts";

/** How often one mistake was made in the last few matches, newest first. Only numbers and fixed names leave the phone. */
export type Mistake = { exercise: LibraryExercise; check: Check; missed: number[]; reps: number[] };
/** One short round for a mistake. `target` is in seconds for a hold. */
export type Drill = { check: Check; exercise: LibraryExercise; target: number };
/** `at` is the match it came from. It is only for the match right after that one. */
export type SavedDrill = Drill & { at: string; answer?: "yes" | "no" };

const LOOK_BACK = 3;
const MOST_MISTAKES = 6;
/** Once can be bad luck, or the camera. */
const OFTEN = 2;

/** The mistakes of the last match that are worth a drill, the most frequent first. */
export function mistakesOf(matches: Match[]): Mistake[] {
  const recent = matches.slice(0, LOOK_BACK);
  const found = new Map<string, Mistake>();
  for (const { exercise, faults } of recent[0]?.hurt ? [] : (recent[0]?.rounds ?? [])) {
    if (isOwn(exercise)) continue;
    for (const [name, count] of Object.entries(faults ?? {})) {
      const check = name as Check;
      const move = moveOf(exercise);
      if (!count || move.timed || !move.checks.includes(check)) continue;
      const same = recent.map(({ rounds }) => rounds.filter((round) => round.exercise === exercise));
      const reps = same.map((rounds) => rounds.reduce((sum, round) => sum + round.reps, 0));
      const missed = same.map((rounds, i) => Math.min(reps[i], rounds.reduce((sum, round) => sum + (round.faults?.[check] ?? 0), 0)));
      found.set(`${exercise} ${check}`, { exercise, check, missed, reps });
    }
  }
  const total = (list: number[]) => list.reduce((sum, n) => sum + n, 0);
  return [...found.values()]
    .filter(({ missed }) => total(missed) >= OFTEN)
    .sort((a, b) => total(b.missed) / total(b.reps) - total(a.missed) / total(a.reps))
    .slice(0, MOST_MISTAKES);
}

const CHECKS: Check[] = Object.values<Move>(MOVES).flatMap((move) => (move.timed ? [] : move.checks));

/** Checks a drill from the server or from storage. Anything unexpected becomes undefined. */
export function toDrill(value: unknown, checks = CHECKS): Drill | undefined {
  const { check, exercise, target } = (value ?? {}) as Record<string, unknown>;
  if (!isLibrary(exercise) || !checks.includes(check as Check)) return;
  if (!Number.isInteger(target) || (target as number) < 3 || (target as number) > 30) return;
  return { check: check as Check, exercise, target: target as number };
}

export function parseDrill(saved: string | null): SavedDrill | null {
  try {
    const value = JSON.parse(saved ?? "null");
    const drill = toDrill(value);
    if (!drill || typeof value.at !== "string") return null;
    return { ...drill, at: value.at, answer: value.answer === "yes" || value.answer === "no" ? value.answer : undefined };
  } catch {
    return null;
  }
}

/** Puts the drill first, while the player is fresh. A drill on the floor goes just before the other floor rounds. */
export function withDrill(rounds: Round[], drill: Drill | null | undefined): Round[] {
  if (!drill || !rounds.length || rounds.length >= MAX_ROUNDS) return rounds;
  const round: Round = { exercise: drill.exercise, target: drill.target, drill: drill.check };
  if (!onFloor(drill.exercise)) return [round, ...rounds];
  const floor = rounds.findIndex(({ exercise }) => onFloor(exercise));
  return floor < 0 ? [...rounds, round] : [...rounds.slice(0, floor), round, ...rounds.slice(floor)];
}
