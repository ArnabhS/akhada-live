import { isOwn, type Check, type Exercise } from "../tracking/exercises.ts";
import { totalClean, totalReps, topFault, type Match } from "./history.ts";
import type { RivalId } from "./rivals.ts";

/** All the reporter is told. Fixed names and numbers only: no name, no diary note, nothing about pain. */
export type PressFacts = {
  exercises: (Exercise | "own")[];
  reps: number;
  clean: number;
  run: number;
  mistake?: Check;
  rival?: { id: RivalId; clean: number };
  comeback: boolean;
};

export function pressFacts(match: Match): PressFacts {
  const clean = totalClean(match);
  return {
    exercises: [...new Set(match.rounds.map(({ exercise }) => (isOwn(exercise) ? "own" : exercise)))],
    reps: totalReps(match),
    clean,
    run: Math.min(clean, match.bestCombo ?? 0),
    mistake: topFault(match) ?? undefined,
    rival: match.rival && { id: match.rival.id, clean: match.rival.clean },
    comeback: !!match.comeback,
  };
}

/** The questions in writing, each with answers to tap. The second one is about the mistake, if there was one. */
export const pressQuestions = (mistake: boolean) =>
  [
    { ask: "pressHow", answers: ["pressA1", "pressA2", "pressA3"] },
    mistake
      ? ({ ask: "pressMistake", answers: ["pressB1", "pressB2", "pressB3"] } as const)
      : ({ ask: "pressSecret", answers: ["pressC1", "pressC2", "pressC3"] } as const),
    { ask: "pressMessage", answers: ["pressD1", "pressD2", "pressD3"] },
  ] as const;

export type Turn = { who: "you" | "reporter"; text: string };

/** Puts a turn in its place. The server sends a turn again as it grows. */
export function withTurn(turns: Turn[], at: number, turn: Turn): Turn[] {
  const next = turns.slice();
  next[at] = turn;
  return next;
}
