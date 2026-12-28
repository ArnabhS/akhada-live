import type { BuiltIn } from "./exercises.ts";
import { SQUAT } from "./moves.ts";
import { POINTS, type Landmark } from "./rep-counter.ts";

/**
 * The sample player: a drawn figure whose joints go to the rep counter in place of the camera's.
 * Finding a body in a picture is skipped. Counting, form checks and everything after them are real.
 */

/** How far each move goes, in degrees: the bend of the knee or elbow, or the lift of the arms. */
const MOVES: Record<BuiltIn, { rest: number; full: number; seconds: number }> = {
  squats: { rest: 6, full: 180 - SQUAT.knee + 7, seconds: 2.5 },
  jumpingJacks: { rest: 12, full: 168, seconds: 1.5 },
  armRaises: { rest: 12, full: 172, seconds: 2.4 },
  pushups: { rest: 12, full: 96, seconds: 2.4 },
};
const PAUSE_SECONDS = 0.45;

const CLOSE_CALL = 180 - SQUAT.knee - SQUAT.close / 2; // short by half of what the umpire may decide
const SHALLOW = 62;
const TIRED = 150;
/** One clean rep, a close call for the umpire, then the same mistake twice so that Drona steps in. */
const SCRIPT: Partial<Record<BuiltIn, (number | null)[]>> = {
  squats: [null, CLOSE_CALL, null, SHALLOW, SHALLOW],
  // Still clean, but clearly less than the first three, so Drona ends the set.
  jumpingJacks: [null, null, null, TIRED, TIRED],
};
/** The left arm stays this many degrees lower at the top, for Drona to notice after the round. */
const LAG: Partial<Record<BuiltIn, number>> = { armRaises: 24 };

export const SAMPLE_ROUNDS: { exercise: BuiltIn; target: number }[] = [
  { exercise: "squats", target: 8 },
  { exercise: "jumpingJacks", target: 8 },
  { exercise: "armRaises", target: 3 },
  { exercise: "pushups", target: 3 },
];

/** How far the sample player goes in this rep of the round, counted from 0. Unscripted ones are clean. */
export const samplePeak = (exercise: BuiltIn, rep: number) => SCRIPT[exercise]?.[rep] ?? MOVES[exercise].full;

/** Standing still, as the sample player does once Drona has ended the set. */
export const sampleRest = (exercise: BuiltIn) => MOVES[exercise].rest;

export const sampleRepSeconds = (exercise: BuiltIn) => MOVES[exercise].seconds + PAUSE_SECONDS;

/** The joint angle this many seconds into a rep: down and back, then a short stand. */
export function sampleEffort(exercise: BuiltIn, peak: number, seconds: number): number {
  const { rest, seconds: length } = MOVES[exercise];
  const t = Math.min(1, seconds / length);
  return rest + ((peak - rest) * (1 - Math.cos(t * 2 * Math.PI))) / 2;
}

/** One clean rep of the figure, `share` of the way through: 0 and 1 are both standing. */
export const sampleRep = (exercise: BuiltIn, share: number) => sampleBody(exercise, sampleEffort(exercise, MOVES[exercise].full, share * MOVES[exercise].seconds));

export type Point = [x: number, y: number];
const rad = (degrees: number) => (degrees * Math.PI) / 180;
/** A point `length` metres from another. 0 degrees is straight up, 90 is forwards. */
export const from = ([x, y]: Point, degrees: number, length: number): Point => [x + length * Math.sin(rad(degrees)), y - length * Math.cos(rad(degrees))];

/** Where two equal halves of an arm meet, to join two points. */
export function between(a: Point, b: Point, half: number): Point {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const far = Math.hypot(dx, dy) || 1;
  const out = Math.sqrt(Math.max(0, half ** 2 - (far / 2) ** 2)) / far;
  return [a[0] + dx / 2 + dy * out, a[1] + dy / 2 - dx * out];
}

export type Side = Record<keyof typeof POINTS, Point>;

function squat(bend: number): { side: Side; head: Point } {
  const depth = bend / MOVES.squats.full;
  const ankle: Point = [0, -0.08];
  // The shins stay steep, so that the thighs come close to level.
  const shin = bend * 0.17;
  const knee = from(ankle, shin, 0.42);
  const hip = from(knee, shin - bend, 0.43);
  const lean = 3 + 33 * depth;
  const shoulder = from(hip, lean, 0.5);
  const elbow = from(shoulder, 172 - 72 * depth, 0.27);
  return { side: { ankle, knee, hip, shoulder, elbow, wrist: from(elbow, 165 - 80 * depth, 0.25) }, head: from(shoulder, lean, 0.24) };
}

function pushup(bend: number): { side: Side; head: Point } {
  const [half, body] = [0.28, 1.3];
  const ankle: Point = [0.68, -0.08];
  const reach = (degrees: number) => 2 * half * Math.cos(rad(degrees / 2));
  const wrist: Point = [ankle[0] - Math.sqrt(body ** 2 - reach(0) ** 2), -0.03];
  // Straight from shoulder to ankle, as low as the bent arm allows.
  const rise = reach(bend) - 0.05;
  const shoulder: Point = [ankle[0] - Math.sqrt(body ** 2 - rise ** 2), ankle[1] - rise];
  const along = (share: number): Point => [shoulder[0] + (ankle[0] - shoulder[0]) * share, shoulder[1] + (ankle[1] - shoulder[1]) * share];
  return { side: { ankle, knee: along(0.68), hip: along(0.38), shoulder, elbow: between(shoulder, wrist, half), wrist }, head: along(-0.18) };
}

/** Seen from the front, so the two sides mirror each other. This is the one on the right. */
function front(lift: number, jumping: boolean): { side: Side; head: Point } {
  const spread = jumping ? Math.max(0, Math.min(1, (lift - 12) / 140)) : 0;
  const leg = 2 + 18 * spread;
  const hip: Point = [0.1, -0.08 - 0.85 * Math.cos(rad(leg))];
  const down = (degrees: number, start: Point, length: number) => from(start, 180 - degrees, length);
  const shoulder: Point = [0.18, hip[1] - 0.5];
  const elbow = down(lift, shoulder, 0.27);
  return {
    side: { hip, shoulder, elbow, wrist: down(lift, elbow, 0.25), knee: down(leg, hip, 0.43), ankle: down(leg, hip, 0.85) },
    head: [0, shoulder[1] - 0.24],
  };
}

const NOSE = 0;

/** The figure's joints in metres, the way the tracker reports them. The floor is at y = 0. */
export function sampleBody(exercise: BuiltIn, effort: number): Landmark[] {
  const facing = exercise === "jumpingJacks" || exercise === "armRaises";
  const { side, head } = exercise === "squats" ? squat(effort) : exercise === "pushups" ? pushup(effort) : front(effort, exercise === "jumpingJacks");
  const points: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }));
  points[NOSE] = { x: head[0], y: head[1], z: 0, visibility: 1 };
  const lag = ((LAG[exercise] ?? 0) * effort) / MOVES[exercise].full;
  const left = lag ? front(effort - lag, false).side : side;
  for (const [part, [x, y]] of Object.entries(side) as [keyof typeof POINTS, Point][]) {
    points[POINTS[part][0]] = { x: left[part][0], y: left[part][1], z: 0, visibility: 1 };
    points[POINTS[part][1]] = { x: facing ? -x : x, y, z: 0, visibility: 1 };
  }
  return points;
}

/** The sample has no camera, so its picture is a square of this size. */
export const SAMPLE_PICTURE = { videoWidth: 480, videoHeight: 480 };
/** How much of the picture's height one metre takes. */
export const METRE = 0.36;

/** Places the figure clear of the count at the top left, and of the umpire and form chips at the bottom. */
export function toPicture(exercise: BuiltIn, points: Landmark[]): Landmark[] {
  const floor = exercise === "squats" ? 0.71 : exercise === "pushups" ? 0.75 : 0.8;
  // The picture is shown mirrored, so this turns a squat to face right.
  const [middle, turn] = exercise === "squats" ? [0.44, -1] : [0.5, 1];
  return points.map((point) => ({ ...point, x: middle + turn * point.x * METRE, y: floor + point.y * METRE }));
}
