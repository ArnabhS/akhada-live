import { readSetting } from "../lib/storage.ts";
import { isOwn, type Check, type Exercise, type LibraryExercise, type OwnExercise } from "./exercises.ts";

/** The movements the app knows how to measure. Every exercise it counts is one of these. */
export const SIGNALS = ["kneeBend", "armLift", "elbowBend", "kneeLift", "legOut", "hipHinge", "sideBend"] as const;
export type Signal = (typeof SIGNALS)[number];
/** Everything that can be measured. The last one is only for shoulder circles, so players cannot choose it for their own. */
export type Motion = Signal | "elbowCircle";
export type Part = "shoulder" | "elbow" | "wrist" | "hip" | "knee" | "ankle";

/** How the player should stand. `floor` is side-on with the phone low down. */
type View = "any" | "front" | "side" | "floor";

/** Counted from joint angles. A rep starts past `leave`, must get past `reach`, and ends back inside `rest`. All in degrees. */
export type CountedMove = {
  timed: false;
  signal: Motion;
  view: View;
  parts: Part[];
  /** Which sides must be seen: both, at least one, or only the one nearer the camera. */
  sides: "both" | "one" | "near";
  /** Legs that take turns are followed by whichever is moving most. */
  follow: "average" | "most";
  rest: number;
  leave: number;
  reach: number;
  /** A clean rep goes this far. A miss of up to `close` goes to the umpire. */
  full: number;
  close: number;
  range: Check;
  checks: readonly Check[];
  /** The most the body may lean, and the fault if it leans more. */
  lean?: { check: "back" | "tall"; most: number };
  /** The most the thigh may be above level at the lowest point. More is the `range` fault, without asking the umpire. */
  thigh?: number;
  /** Only count while the body is lying down, so that standing arm bends are not push-ups. */
  lying?: boolean;
  /** The usual number of reps. */
  amount: number;
};
/** Not judged by the camera. `amount` is in seconds. */
export type TimedMove = { timed: true; view: View; amount: number };
export type Move = CountedMove | TimedMove;

const CLOSE = 12;
/**
 * The limits for a squat, in degrees. Change them here: the sample player and the tests follow.
 * `knee`: a clean squat bends the knee to this angle or less.
 * `thigh`: at the lowest point, the thigh may be this far above level at most.
 * `close`: a knee that misses by up to this much goes to the umpire.
 */
export const SQUAT = { knee: 95, thigh: 25, close: 6 };

const counted = (move: Omit<CountedMove, "timed" | "close" | "follow"> & { close?: number; follow?: "most" }): CountedMove => ({
  timed: false,
  close: CLOSE,
  follow: "average",
  ...move,
});

export const MOVES = {
  squats: counted({
    signal: "kneeBend", view: "any", parts: ["shoulder", "hip", "knee", "ankle"], sides: "one",
    rest: 25, leave: 45, reach: 55, full: 180 - SQUAT.knee, close: SQUAT.close, thigh: SQUAT.thigh, range: "depth", checks: ["depth", "back", "knees"], lean: { check: "back", most: 50 }, amount: 8,
  }),
  jumpingJacks: counted({
    signal: "armLift", view: "front", parts: ["shoulder", "wrist", "hip", "ankle"], sides: "both",
    rest: 50, leave: 70, reach: 110, full: 145, range: "hands", checks: ["hands", "feet"], amount: 12,
  }),
  armRaises: counted({
    signal: "armLift", view: "front", parts: ["shoulder", "elbow", "wrist", "hip"], sides: "both",
    rest: 50, leave: 70, reach: 110, full: 155, range: "height", checks: ["height", "elbows"], amount: 8,
  }),
  pushups: counted({
    signal: "elbowBend", view: "floor", parts: ["shoulder", "elbow", "wrist", "hip", "knee"], sides: "near",
    rest: 45, leave: 60, reach: 65, full: 80, range: "chest", checks: ["chest", "hips"], lying: true, amount: 6,
  }),
  // Followed by how high the elbows go, once for each circle. The camera cannot tell a circle from a plain lift.
  shoulderCircles: counted({
    signal: "elbowCircle", view: "front", parts: ["shoulder", "elbow", "wrist", "hip"], sides: "both",
    rest: 55, leave: 70, reach: 85, full: 115, range: "elbowsUp", checks: ["elbowsUp", "handsOnShoulders"], amount: 10,
  }),
  lunges: counted({
    signal: "kneeBend", view: "side", parts: ["shoulder", "hip", "knee", "ankle"], sides: "one", follow: "most",
    rest: 30, leave: 45, reach: 55, full: 75, range: "lungeDeep", checks: ["lungeDeep", "tall"], lean: { check: "tall", most: 35 }, amount: 8,
  }),
  kneeRaises: counted({
    signal: "kneeLift", view: "any", parts: ["shoulder", "hip", "knee"], sides: "both", follow: "most",
    rest: 28, leave: 42, reach: 52, full: 75, range: "kneeHigh", checks: ["kneeHigh", "tall"], lean: { check: "tall", most: 25 }, amount: 12,
  }),
  sideLegRaises: counted({
    signal: "legOut", view: "front", parts: ["shoulder", "hip", "knee", "ankle"], sides: "both", follow: "most",
    rest: 16, leave: 21, reach: 24, full: 32, close: 4, range: "legHigh", checks: ["legHigh", "tall"], lean: { check: "tall", most: 22 }, amount: 10,
  }),
  toeTouches: counted({
    signal: "hipHinge", view: "side", parts: ["shoulder", "hip", "knee", "ankle"], sides: "near",
    rest: 20, leave: 35, reach: 45, full: 75, range: "reachLow", checks: ["reachLow", "legsStraight"], amount: 8,
  }),
  sideBends: counted({
    signal: "sideBend", view: "front", parts: ["shoulder", "hip"], sides: "both",
    rest: 8, leave: 13, reach: 16, full: 22, close: 4, range: "bendMore", checks: ["bendMore"], amount: 10,
  }),
  curls: counted({
    signal: "elbowBend", view: "side", parts: ["shoulder", "elbow", "wrist", "hip"], sides: "near",
    rest: 45, leave: 65, reach: 85, full: 115, range: "curlFull", checks: ["curlFull"], amount: 10,
  }),
  plank: { timed: true, view: "floor", amount: 20 },
  wallSit: { timed: true, view: "any", amount: 20 },
  gluteBridge: { timed: true, view: "any", amount: 30 },
  treePose: { timed: true, view: "any", amount: 20 },
} as const satisfies Record<LibraryExercise, Move>;

/** The exercise that shows what a movement looks like. The player's own ones start from it. */
export const EXAMPLE: Record<Signal | "timed", LibraryExercise> = {
  kneeBend: "squats",
  armLift: "armRaises",
  elbowBend: "curls",
  kneeLift: "kneeRaises",
  legOut: "sideLegRaises",
  hipHinge: "toeTouches",
  sideBend: "sideBends",
  timed: "treePose",
};

/** An exercise the player made. `full` is how far their own reps went when they taught it. */
export type Own = { id: OwnExercise; name: string; signal: Signal | "timed"; full: number };

const base = (signal: Signal): CountedMove => {
  const move: Move = MOVES[EXAMPLE[signal]];
  if (move.timed) throw new Error(signal);
  const own = { ...move, view: "any" as const, range: "fullRange" as const, checks: ["fullRange"] as const, lean: undefined };
  // A knee bend of the player's own is not a squat, so the limits for squats do not apply.
  return signal === "kneeBend" ? { ...own, follow: "most", close: CLOSE, thigh: undefined } : own;
};

/** Counts every rep that is clearly a rep, however far it goes. Used while the player teaches one. */
export const teachingMove = (signal: Signal): CountedMove => {
  const move = base(signal);
  return { ...move, leave: move.rest + (move.leave - move.rest) / 2, reach: move.leave, full: 0 };
};

/** The least and most a taught range may be, so one odd rep cannot make an exercise impossible or pointless. */
const limits = ({ leave, full }: CountedMove) => ({ least: leave + 5, most: Math.max(full, 170) });

/** The range to ask for after the player showed these reps: a little less than the smaller one. */
export function taught(signal: Signal, peaks: number[]): number {
  const move = base(signal);
  const { least, most } = limits(move);
  return Math.round(Math.max(least, Math.min(most, move.rest + (Math.min(...peaks) - move.rest) * 0.92)));
}

function ownMove({ signal, full }: Own): Move {
  if (signal === "timed") return { timed: true, view: "any", amount: 20 };
  const move = base(signal);
  const way = full - move.rest;
  return { ...move, full, leave: move.rest + way * 0.35, reach: move.rest + way * 0.55, close: Math.min(move.close, way * 0.2) };
}

export const OWN_KEY = "akhada.exercises";
export const MAX_NAME = 40;
export const MAX_OWN = 12;

/** Reads the player's exercises. Anything damaged is skipped. */
export function parseOwn(saved: string | null): Own[] {
  try {
    const list: unknown = JSON.parse(saved ?? "[]");
    if (!Array.isArray(list)) return [];
    return list.filter((own): own is Own => {
      if (!isOwn(own?.id) || typeof own.name !== "string" || !own.name.trim() || own.name.length > MAX_NAME) return false;
      if (own.signal === "timed") return true;
      if (!SIGNALS.includes(own.signal) || !Number.isFinite(own.full)) return false;
      const { least, most } = limits(base(own.signal));
      return own.full >= least && own.full <= most;
    });
  } catch {
    return [];
  }
}

const NONE: Own[] = [];
let cached: { saved: string | null; own: Own[] } = { saved: null, own: NONE };
export function currentOwn(): Own[] {
  const saved = readSetting(OWN_KEY);
  if (saved !== cached.saved) cached = { saved, own: parseOwn(saved) };
  return cached.own;
}

/** How an exercise is counted. One of the player's own that was deleted runs on a timer. */
export function moveOf(exercise: Exercise): Move {
  if (!isOwn(exercise)) return MOVES[exercise];
  const own = currentOwn().find(({ id }) => id === exercise);
  return own ? ownMove(own) : { timed: true, view: "any", amount: 20 };
}
export const isTimed = (exercise: Exercise) => moveOf(exercise).timed;
export const onFloor = (exercise: Exercise) => moveOf(exercise).view === "floor" || exercise === "gluteBridge";
/** The library exercise whose figure to show. */
export function figureOf(exercise: Exercise): LibraryExercise {
  if (!isOwn(exercise)) return exercise;
  return EXAMPLE[currentOwn().find(({ id }) => id === exercise)?.signal ?? "timed"];
}
