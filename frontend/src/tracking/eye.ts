import type { CountedMove } from "./moves.ts";

/**
 * Drona's eye: what a trainer would notice in a set, from the numbers of each rep. No model decides any of this.
 * A phone is off by 5 to 11 degrees, so small differences are ignored and one odd rep is never enough.
 */

/** How a rep was done. `peak` is how far it went, in degrees. Times are in milliseconds. */
export type Trace = {
  peak: number;
  /** From leaving the start to the far end, and from there back. */
  out: number;
  back: number;
  /** How far the left and the right went, if the player faced the camera. */
  sides: [left: number, right: number] | null;
  /** The knee gap divided by the ankle gap at the far end. */
  kneeWidth: number | null;
  front: boolean;
};
export type Seen = Trace & { clean: boolean | null };

/** Reasons to end a set, compared with the player's own first reps. */
export const SLIPS = ["smaller", "slower", "uneven"] as const;
export type Slip = (typeof SLIPS)[number];
/** Things to say after a round, the most useful first. */
export const PATTERNS = ["fading", "left", "right", "knees", "rushing"] as const;
export type Pattern = (typeof PATTERNS)[number];
export type EyeLine = Slip | Pattern;

const FIRST = 3; // clean reps that show what this player can do
const IN_A_ROW = 2;
export const CLEAR = 15; // degrees, well above what the camera gets wrong
const SLOWER = 1.6;
const SLOWER_BY = 600;
const RUSHED = 350; // the measured part of the way down starts when the joint is already bent a little
const KNEES_BY = 0.2;
const LEAST_REPS = 3;

const mean = (list: number[]) => list.reduce((sum, value) => sum + value, 0) / list.length;
const gap = ({ sides }: Trace) => (sides ? Math.abs(sides[0] - sides[1]) : null);
const time = ({ out, back }: Trace) => out + back;

/** Only for arms seen from the front. The left and right of a leg cannot be told apart well enough. */
const comparesSides = ({ signal, follow }: CountedMove) => follow === "average" && (signal === "armLift" || signal === "elbowCircle");
/** Movements that start by going down. */
const goesDown = ({ signal, lying }: CountedMove) => signal === "kneeBend" || !!lying;

/** Whether the last reps are clearly worse than the player's own first clean ones, with the two numbers to show. */
export function slipping(move: CountedMove, reps: Seen[]): { why: Slip; from: number; to: number } | null {
  const first = reps.filter(({ clean }) => clean).slice(0, FIRST);
  const last = reps.slice(-IN_A_ROW);
  if (first.length < FIRST || last.some((rep) => first.includes(rep))) return null;

  const far = mean(first.map(({ peak }) => peak));
  if (last.every(({ peak }) => far - peak >= CLEAR)) return { why: "smaller", from: far, to: mean(last.map(({ peak }) => peak)) };

  if (comparesSides(move)) {
    const before = first.map(gap);
    const after = last.map(gap);
    if (before.every((value) => value !== null) && after.every((value) => value !== null)) {
      const usual = mean(before);
      if (after.every((value) => value - usual >= CLEAR)) return { why: "uneven", from: usual, to: mean(after) };
    }
  }

  const usual = mean(first.map(time));
  if (last.every((rep) => time(rep) >= usual * SLOWER && time(rep) - usual >= SLOWER_BY)) return { why: "slower", from: usual, to: mean(last.map(time)) };
  return null;
}

/** The one thing worth saying about a round, or null. */
export function noticed(move: CountedMove, reps: Seen[]): Pattern | null {
  if (reps.length < LEAST_REPS) return null;
  const often = (matches: (rep: Seen) => boolean) => {
    const count = reps.filter(matches).length;
    return count >= LEAST_REPS && count * 2 >= reps.length;
  };

  if (slipping(move, reps)?.why === "smaller") return "fading";
  if (comparesSides(move)) {
    if (often(({ sides }) => !!sides && sides[1] - sides[0] >= CLEAR)) return "left";
    if (often(({ sides }) => !!sides && sides[0] - sides[1] >= CLEAR)) return "right";
  }
  if (move.checks.includes("knees") && reps.length >= FIRST + IN_A_ROW) {
    const first = reps.slice(0, FIRST).map(({ kneeWidth }) => kneeWidth);
    const last = reps.slice(-IN_A_ROW).map(({ kneeWidth }) => kneeWidth);
    if (first.every((width) => width !== null) && last.every((width) => width !== null)) {
      const usual = mean(first);
      if (last.every((width) => usual - width >= KNEES_BY)) return "knees";
    }
  }
  if (goesDown(move) && often(({ out }) => out < RUSHED)) return "rushing";
  return null;
}

/** What is kept of a round, to compare with the next one: the average range, and how far apart left and right were. */
export type Measured = { range: number; apart?: number; front: boolean };

export function measured(move: CountedMove, reps: Seen[]): Measured | null {
  if (reps.length < LEAST_REPS) return null;
  const gaps = comparesSides(move) ? reps.map(gap).filter((value) => value !== null) : [];
  return {
    range: Math.round(mean(reps.map(({ peak }) => peak))),
    apart: gaps.length * 2 > reps.length ? Math.round(mean(gaps)) : undefined,
    front: reps.filter(({ front }) => front).length * 2 > reps.length,
  };
}
