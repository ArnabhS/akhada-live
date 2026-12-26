import type { BuiltIn, Check, LibraryExercise } from "./exercises.ts";
import { POINTS, type Landmark } from "./rep-counter.ts";
import { between, from, type Point, type Side } from "./sample.ts";

/** The exercises drawn from joint positions. The first four have their own drawings. */
export type Posed = Exclude<LibraryExercise, BuiltIn>;
/** One moment of an exercise, in metres with the floor at y = 0. `near` and `far` are the two sides of the body. */
export type Pose = { near: Side; far: Side; head: Point };

const LEG = 0.425; // each half
const [UPPER, LOWER] = [0.27, 0.25];
const TORSO = 0.5;
const ANKLE = -0.08;
const HIP = -0.92;

const arm = (shoulder: Point, upper: number, lower: number) => {
  const elbow = from(shoulder, upper, UPPER);
  return { elbow, wrist: from(elbow, lower, LOWER) };
};
const leg = (hip: Point, ankle: Point) => ({ hip, ankle, knee: between(hip, ankle, LEG) });
const share = (a: Point, b: Point, part: number): Point => [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part];

/** `t` is how far into the movement, from 0 to 1. `down` is the way back, for the one exercise where that looks different. */
const POSES: Record<Posed, (t: number, down?: boolean) => Pose> = {
  // Each elbow draws a circle, seen from the front: up close to the face, then down and out.
  shoulderCircles: (t, down) => {
    const y = HIP - TORSO;
    const out = 0.16 + 0.18 * Math.sqrt(Math.max(0, t * (1 - t))) * (down ? 1 : -1);
    const side = (way: 1 | -1): Side => ({
      hip: [0.1 * way, HIP], knee: [0.12 * way, HIP + 0.42], ankle: [0.13 * way, ANKLE],
      shoulder: [0.17 * way, y], elbow: [(0.17 + out) * way, y + 0.21 - 0.42 * t], wrist: [0.2 * way, y - 0.05],
    });
    return { near: side(1), far: side(-1), head: [0, y - 0.24] };
  },
  lunges: (t) => {
    const hip: Point = [0, HIP + 0.42 * t];
    const shoulder = from(hip, 2, TORSO);
    const arms = arm(shoulder, 180 + 28 * t, 176 - 70 * t);
    return {
      near: { ...leg(hip, [0.42 * t, ANKLE]), shoulder, ...arms },
      far: { ...leg(hip, [-0.42 * t, ANKLE - 0.12 * t]), shoulder, ...arms },
      head: from(shoulder, 2, 0.24),
    };
  },
  kneeRaises: (t) => {
    const hip: Point = [0, HIP];
    const shoulder = from(hip, 0, TORSO);
    const knee = from(hip, 178 - 90 * t, 0.42);
    return {
      near: { hip, knee, ankle: from(knee, 182, 0.42), shoulder, ...arm(shoulder, 180 + 30 * t, 176 - 60 * t) },
      far: { ...leg(hip, [0, ANKLE]), shoulder, ...arm(shoulder, 180 - 30 * t, 176 - 100 * t) },
      head: from(shoulder, 2, 0.24),
    };
  },
  sideLegRaises: (t) => {
    const out = 176 - 42 * t;
    const hip: Point = [0.1, HIP];
    const shoulder: Point = [0.17 - 0.04 * t, HIP - TORSO];
    const other: Point = [-0.17 - 0.04 * t, HIP - TORSO];
    return {
      near: { hip, knee: from(hip, out, LEG), ankle: from(hip, out, 2 * LEG), shoulder, ...arm(shoulder, 128, 236) },
      far: { hip: [-0.1, HIP], knee: [-0.1, HIP + 0.42], ankle: [-0.1, ANKLE], shoulder: other, ...arm(other, 232, 124) },
      head: [-0.04 * t, HIP - TORSO - 0.24],
    };
  },
  toeTouches: (t) => {
    const back = -0.14 * t;
    const hip: Point = [back, ANKLE - Math.sqrt(0.84 ** 2 - back ** 2)];
    const lean = 3 + 104 * t;
    const shoulder = from(hip, lean, TORSO);
    const side = { ...leg(hip, [0, ANKLE]), shoulder, ...arm(shoulder, 178, 176) };
    return { near: side, far: side, head: from(shoulder, lean + 12 * t, 0.24) };
  },
  sideBends: (t) => {
    const bend = 34 * t;
    const middle = from([0, HIP], bend, TORSO);
    const shoulder = from(middle, bend + 90, 0.17);
    const other = from(middle, bend - 90, 0.17);
    const up = -175 + 205 * t;
    return {
      near: { hip: [0.1, HIP], knee: [0.12, HIP + 0.42], ankle: [0.14, ANKLE], shoulder, ...arm(shoulder, 176, 182) },
      far: { hip: [-0.1, HIP], knee: [-0.12, HIP + 0.42], ankle: [-0.14, ANKLE], shoulder: other, ...arm(other, up, up + 18 * t) },
      head: from(middle, bend, 0.24),
    };
  },
  curls: (t) => {
    const hip: Point = [0, HIP];
    const shoulder = from(hip, 0, TORSO);
    const side = { ...leg(hip, [0, ANKLE]), shoulder, ...arm(shoulder, 182, 172 - 134 * t) };
    return { near: side, far: side, head: from(shoulder, 2, 0.24) };
  },
  plank: () => {
    const shoulder: Point = [-0.55, -0.36];
    const ankle: Point = [0.7, ANKLE];
    const side = { shoulder, ankle, hip: share(shoulder, ankle, 0.39), knee: share(shoulder, ankle, 0.69), elbow: [-0.55, -0.05] as Point, wrist: [-0.8, -0.04] as Point };
    return { near: side, far: side, head: share(shoulder, ankle, -0.19) };
  },
  wallSit: () => {
    const side: Side = { hip: [-0.15, -0.5], shoulder: [-0.15, -1], knee: [0.28, -0.5], ankle: [0.28, ANKLE], elbow: [-0.07, -0.74], wrist: [0.14, -0.58] };
    return { near: side, far: side, head: [-0.13, -1.24] };
  },
  gluteBridge: () => {
    const hip: Point = [-0.13, -0.37];
    const side = { ...leg(hip, [0.32, ANKLE]), shoulder: [-0.58, -0.11] as Point, elbow: [-0.33, -0.05] as Point, wrist: [-0.09, -0.04] as Point };
    return { near: side, far: side, head: [-0.82, -0.12] };
  },
  treePose: () => {
    const y = HIP - TORSO;
    return {
      near: { hip: [0.1, HIP], knee: [0.43, HIP + 0.27], ankle: [0.02, HIP + 0.4], shoulder: [0.17, y], elbow: [0.23, y - 0.27], wrist: [0.04, y - 0.46] },
      far: { hip: [-0.1, HIP], knee: [-0.07, HIP + 0.42], ankle: [-0.04, ANKLE], shoulder: [-0.17, y], elbow: [-0.23, y - 0.27], wrist: [-0.04, y - 0.46] },
      head: [0, y - 0.22],
    };
  },
};

export const poseOf = (exercise: Posed, t: number, down = false): Pose => POSES[exercise](t, down);

const circle = POSES.shoulderCircles(1);
const armsOut: Pose = {
  ...circle,
  near: { ...circle.near, elbow: [0.4, HIP - TORSO - 0.12], wrist: [0.6, HIP - TORSO - 0.25] },
  far: { ...circle.far, elbow: [-0.4, HIP - TORSO - 0.12], wrist: [-0.6, HIP - TORSO - 0.25] },
};

/** The two joints of a pose where the tracker would put them. */
export function toLandmarks({ near, far }: Pose): Landmark[] {
  const points: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }));
  [near, far].forEach((side, i) => {
    for (const [part, [x, y]] of Object.entries(side) as [keyof typeof POINTS, Point][]) points[POINTS[part][i]] = { x, y, z: 0, visibility: 1 };
  });
  return points;
}

/** For each fault that comes from a drawn exercise: the wrong pose and the right one. */
export const FAULT_POSES: Partial<Record<Check, { bad: Pose; good: Pose }>> = {
  handsOnShoulders: { bad: armsOut, good: circle },
  ...Object.fromEntries(
  (
    [
      ["elbowsUp", "shoulderCircles", 0.35],
      ["lungeDeep", "lunges", 0.5],
      ["kneeHigh", "kneeRaises", 0.45],
      ["legHigh", "sideLegRaises", 0.35],
      ["reachLow", "toeTouches", 0.45],
      ["bendMore", "sideBends", 0.3],
      ["curlFull", "curls", 0.5],
    ] as const
  ).map(([check, exercise, t]) => [check, { bad: poseOf(exercise, t), good: poseOf(exercise, 1) }]),
  ),
};
