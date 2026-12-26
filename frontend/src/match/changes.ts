import type { Exercise, LibraryExercise } from "../tracking/exercises.ts";
import { moveOf } from "../tracking/moves.ts";
import type { Round } from "./history.ts";

export type Part =
  | "knee" | "leg" | "ankle" | "hip" | "back" | "shoulder" | "arm" | "neck" | "chest" | "breath" | "head" | "other";

/** What Drona may change. `avoid` is for pain. */
export type Change =
  | { action: "fewer_reps"; reps: number }
  | { action: "swap" | "add"; exercise: Exercise }
  | { action: "avoid"; part: Part };

/** Exercises that leave a sore part alone. For anything not listed, the only safe choice is to stop. */
const SAFE: Partial<Record<Part, LibraryExercise>> = {
  knee: "armRaises",
  leg: "armRaises",
  ankle: "armRaises",
  hip: "armRaises",
  shoulder: "squats",
  arm: "squats",
};
export const safeExercise = (part: Part): LibraryExercise | null => SAFE[part] ?? null;

const EASY_TARGET = 6;
/** The backend takes no more than this in one match. */
export const MAX_ROUNDS = 8;

/** What to do instead when the player names nothing. Never push-ups, as the phone would have to move. */
export const otherExercise = (exercise: Exercise): LibraryExercise => (exercise === "squats" ? "jumpingJacks" : "squats");
export const halfLeft = (done: number, target: number) => done + Math.floor((target - done) / 2);

/**
 * Changes the rest of the match. `done` is the reps already counted in the round at `index`;
 * a round that was started stays in the plan, so its reps are kept. `restart` means a
 * different round is up now.
 */
export function applyChange(rounds: Round[], index: number, done: number, change: Change) {
  const usual = (exercise: Exercise) => {
    const move = moveOf(exercise);
    return move.timed ? move.amount : EASY_TARGET;
  };
  const planned = (exercise: Exercise) => rounds.find((round) => round.exercise === exercise)?.target ?? usual(exercise);
  const played = rounds.slice(0, done ? index + 1 : index);
  const later = rounds.slice(index + 1);

  switch (change.action) {
    case "fewer_reps": {
      const target = Math.max(done + 1, change.reps);
      return { rounds: rounds.map((round, i) => (i === index ? { ...round, target } : round)), index, restart: false };
    }
    case "add":
      return {
        rounds: [...rounds, { exercise: change.exercise, target: planned(change.exercise) }],
        index,
        restart: false,
      };
    case "swap":
      return {
        rounds: [...played, { exercise: change.exercise, target: planned(change.exercise) }, ...later],
        index: played.length,
        restart: true,
      };
    case "avoid": {
      const safe = safeExercise(change.part);
      if (!safe) return { rounds, index, restart: false };
      const kept = later.filter((round) => round.exercise === safe);
      return {
        rounds: [...played, ...(kept.length ? kept : [{ exercise: safe, target: EASY_TARGET }])],
        index: played.length,
        restart: true,
      };
    }
  }
}
