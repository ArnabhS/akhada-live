import type { Check, Exercise } from "./exercises.ts";
import type { Trace } from "./eye.ts";
import { moveOf, type CountedMove, type Motion, type Part } from "./moves.ts";

/** One body point. World points are in metres, y grows downwards. */
export type Landmark = { x: number; y: number; z: number; visibility?: number };

/** A miss so small that the camera could be wrong. The third umpire decides. */
export type CloseCall = { check: Check; measured: number; standard: number };

export type Rep = { faults: Check[]; closeCall: CloseCall | null } & Trace;

export const POINTS = {
  shoulder: [11, 12],
  elbow: [13, 14],
  wrist: [15, 16],
  hip: [23, 24],
  knee: [25, 26],
  ankle: [27, 28],
} as const satisfies Record<Part, readonly [number, number]>;

type Side = 0 | 1;

/** A library exercise, one of the player's own, or a movement that is still being taught. */
export type Counted = Exercise | CountedMove;
function counted(what: Counted): CountedMove {
  const move = typeof what === "string" ? moveOf(what) : what;
  if (move.timed) throw new Error("This exercise is not counted.");
  return move;
}

const MIN_KNEE_WIDTH = 0.75; // knee gap divided by ankle gap
const MIN_JACK_STANCE = 1.4; // ankle gap divided by shoulder gap
const MIN_ELBOW = 145;
const MIN_BODY_LINE = 150; // shoulder, hip and knee; 180 is a straight body
const LYING = 50; // how far the torso must be from upright, so standing arm bends are not push-ups
const MOST_ELBOW = 95; // with the hands on the shoulders, well above what a folded arm shows
const MOST_KNEE_BEND = 40; // with straight legs, allowing for a soft bend
const MIN_REP_MS = 400;

const minus = (a: Landmark, b: Landmark) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const size = (v: { x: number; y: number; z: number }) => Math.hypot(v.x, v.y, v.z);

/** The angle at `joint` between two other points, in degrees. */
export function angle(a: Landmark, joint: Landmark, b: Landmark): number {
  const u = minus(a, joint);
  const v = minus(b, joint);
  const cosine = (u.x * v.x + u.y * v.y + u.z * v.z) / (size(u) * size(v) || 1);
  return (Math.acos(Math.min(1, Math.max(-1, cosine))) * 180) / Math.PI;
}

const flat = (point: Landmark): Landmark => ({ ...point, z: 0 });

/** The straight way from upright, in degrees, of a line between two points. */
const tilt = (top: Landmark, bottom: Landmark) => (Math.atan2(Math.abs(top.x - bottom.x), bottom.y - top.y) * 180) / Math.PI;
const between = (a: Landmark, b: Landmark): Landmark => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 });

/** How far into the movement one side of the body is, in degrees. Near zero at rest. */
function effortOf(signal: Motion, points: Landmark[], side: Side): number {
  const at = (part: Part) => points[POINTS[part][side]];
  switch (signal) {
    case "kneeBend":
      return 180 - angle(at("hip"), at("knee"), at("ankle"));
    case "armLift":
      return angle(at("hip"), at("shoulder"), at("wrist"));
    case "elbowCircle":
      return angle(at("hip"), at("shoulder"), at("elbow"));
    // Seen from the side or straight on, the picture is more exact than the guessed distance.
    case "elbowBend":
      return 180 - angle(flat(at("shoulder")), flat(at("elbow")), flat(at("wrist")));
    case "legOut":
      return 180 - angle(flat(at("shoulder")), flat(at("hip")), flat(at("ankle")));
    case "hipHinge":
      return tilt(at("shoulder"), at("hip"));
    case "kneeLift":
      return 180 - angle(at("shoulder"), at("hip"), at("knee"));
    case "sideBend":
      return tilt(
        between(points[POINTS.shoulder[0]], points[POINTS.shoulder[1]]),
        between(points[POINTS.hip[0]], points[POINTS.hip[1]]),
      );
  }
}

/** Knees and elbows are read as the angle of the joint: 180 is straight. */
const asJoint = (signal: Motion) => signal === "kneeBend" || signal === "elbowBend";
const shown = (signal: Motion, effort: number) => (asJoint(signal) ? 180 - effort : effort);

/** The angle that decides a rep, on one side of the body, as it is written on the screen. */
export function mainAngle(what: Counted, points: Landmark[], side: Side): number {
  const { signal } = counted(what);
  return shown(signal, effortOf(signal, points, side));
}

const JOINT: Record<Motion, Part> = {
  kneeBend: "knee", armLift: "shoulder", elbowBend: "elbow", kneeLift: "hip", legOut: "hip", hipHinge: "hip", sideBend: "hip", elbowCircle: "shoulder",
};
export const mainJoint = (what: Counted): Part => JOINT[counted(what).signal];

/** Which sides of the body can be seen well enough, or null if the person is out of view. */
export function visibleSides(what: Counted, points: Landmark[]): Side[] | null {
  const { parts, sides: needed } = counted(what);
  const sides = ([0, 1] as const).filter((side) =>
    parts.every((part) => (points[POINTS[part][side]]?.visibility ?? 0) > 0.5),
  );
  if (needed === "near" && sides.length === 2) {
    // The far arm is mostly hidden behind the body, so follow the near one.
    const clear = (side: Side) => Math.min(...parts.map((part) => points[POINTS[part][side]].visibility ?? 0));
    return [clear(0) >= clear(1) ? 0 : 1];
  }
  return sides.length >= (needed === "both" ? 2 : 1) ? sides : null;
}

/** How far into the rep the body is: 0 at rest, 1 where the range is good enough. `enough` stays true until the rep is over. */
export type Progress = { filled: number; enough: boolean; down: boolean };

type Frame = {
  /** How far into the movement the body is, in degrees. */
  effort: number;
  /** The same for the left and the right, if both can be seen. */
  efforts: number[];
  facing: boolean;
  lean: number;
  kneeWidth: number | null;
  stance: number;
  elbow: number;
  bodyLine: number;
  kneeBend: number;
  /** How far the thigh is above level, in degrees: 90 when standing, 0 when level, less when the hip is below the knee. */
  thigh: number;
};

function measure({ signal, follow }: CountedMove, points: Landmark[], sides: Side[]): Frame {
  const at = (part: Part, side: Side) => points[POINTS[part][side]];
  const average = (read: (side: Side) => number) =>
    sides.reduce<number>((sum, side) => sum + read(side), 0) / sides.length;
  const gap = (part: Part) => size(minus(at(part, 0), at(part, 1)));

  const lean = average((side) => {
    const torso = minus(at("shoulder", side), at("hip", side));
    return (Math.atan2(Math.hypot(torso.x, torso.z), -torso.y) * 180) / Math.PI;
  });
  // Knee tracking only means something when the person faces the camera.
  const across = minus(at("shoulder", 0), at("shoulder", 1));
  const facing = sides.length === 2 && Math.abs(across.x) > 0.75 * size(across);

  const efforts = sides.map((side) => effortOf(signal, points, side));

  return {
    effort: follow === "most" ? Math.max(...efforts) : efforts.reduce((sum, effort) => sum + effort, 0) / efforts.length,
    efforts,
    facing,
    lean,
    kneeWidth: facing ? gap("knee") / (gap("ankle") || 1) : null,
    stance: gap("ankle") / (gap("shoulder") || 1),
    elbow: average((side) => angle(at("shoulder", side), at("elbow", side), at("wrist", side))),
    bodyLine: average((side) => angle(flat(at("shoulder", side)), flat(at("hip", side)), flat(at("knee", side)))),
    kneeBend: average((side) => effortOf("kneeBend", points, side)),
    // Measured in all three directions, so it is the same from the front and from the side.
    thigh: average((side) => {
      const { x, y, z } = minus(at("knee", side), at("hip", side));
      return (Math.atan2(y, Math.hypot(x, z)) * 180) / Math.PI;
    }),
  };
}

/** Counts reps for one exercise and checks the form of each. */
export class RepCounter {
  private smoothed: number | null = null;
  private smoothedSides: number[] = [];
  private smoothedThigh = 90;
  private moving: { since: number; peakAt: number; peak: Frame; maxLean: number; maxStance: number; sides: number[]; facing: boolean } | null = null;

  private readonly move: CountedMove;

  constructor(what: Counted) {
    this.move = counted(what);
  }

  /** Forget a half-finished rep, for example after a pause. */
  reset() {
    this.smoothed = null;
    this.smoothedSides = [];
    this.moving = null;
  }

  /** For the bar on the screen. It goes by the same numbers as the ruling, so it is never green for a rep that is too small. */
  get progress(): Progress {
    const { signal, lying, rest, full, thigh } = this.move;
    const peak = this.moving?.peak;
    const enough = !!peak && peak.effort >= full && (thigh === undefined || peak.thigh <= thigh);
    const filled = Math.min(1, Math.max(0, ((this.smoothed ?? rest) - rest) / (full - rest)));
    return {
      // Almost full is not full: a bent knee with the hips still high needs a little more.
      filled: enough ? filled : Math.min(0.94, filled),
      enough,
      down: signal === "kneeBend" || signal === "hipHinge" || signal === "sideBend" || !!lying,
    };
  }

  /** Feed one video frame. Returns a rep when one has just been completed. */
  update(points: Landmark[], sides: Side[], now: number): Rep | null {
    const frame = measure(this.move, points, sides);
    if (this.move.lying && frame.lean < LYING) {
      this.reset();
      return null;
    }
    // Even out jitter between frames.
    const first = this.smoothed === null;
    this.smoothed = this.smoothed === null ? frame.effort : (this.smoothed + frame.effort) / 2;
    const effort = this.smoothed;
    this.smoothedThigh = first ? frame.thigh : (this.smoothedThigh + frame.thigh) / 2;
    frame.thigh = this.smoothedThigh;
    this.smoothedSides = frame.efforts.map((side, i) => (frame.efforts.length === this.smoothedSides.length ? (this.smoothedSides[i] + side) / 2 : side));
    const both = frame.facing && this.smoothedSides.length === 2;
    const { rest, leave, reach } = this.move;

    if (!this.moving) {
      if (effort > leave) {
        this.moving = {
          since: now,
          peakAt: now,
          peak: { ...frame, effort },
          maxLean: frame.lean,
          maxStance: frame.stance,
          sides: this.smoothedSides,
          facing: both,
        };
      }
      return null;
    }

    const { moving } = this;
    moving.maxLean = Math.max(moving.maxLean, frame.lean);
    moving.maxStance = Math.max(moving.maxStance, frame.stance);
    // One side out of view for a moment is enough to leave the comparison out.
    moving.facing &&= both;
    if (both && moving.sides.length === 2) moving.sides = moving.sides.map((side, i) => Math.max(side, this.smoothedSides[i]));
    if (effort > moving.peak.effort) {
      moving.peak = { ...frame, effort };
      moving.peakAt = now;
    }
    if (effort > rest) return null;

    this.moving = null;
    if (moving.peak.effort < reach || now - moving.since < MIN_REP_MS) return null;
    const { peak, peakAt, since, sides: far, facing } = moving;
    return {
      ...this.judge(peak, moving.maxLean, moving.maxStance),
      peak: peak.effort,
      out: peakAt - since,
      back: now - peakAt,
      sides: facing ? [far[0], far[1]] : null,
      kneeWidth: peak.kneeWidth,
      front: facing,
    };
  }

  private judge(peak: Frame, maxLean: number, maxStance: number): Pick<Rep, "faults" | "closeCall"> {
    const { signal, full, close, range, checks, lean, thigh } = this.move;
    const faults: Check[] = [];
    let closeCall: CloseCall | null = null;

    const missBy = full - peak.effort;
    if (missBy > close || (thigh !== undefined && peak.thigh > thigh)) faults.push(range);
    else if (missBy > 0) closeCall = { check: range, measured: Math.round(shown(signal, peak.effort)), standard: Math.round(shown(signal, full)) };

    if (lean && maxLean > lean.most) faults.push(lean.check);
    const wrong: Partial<Record<Check, boolean>> = {
      knees: peak.kneeWidth !== null && peak.kneeWidth < MIN_KNEE_WIDTH,
      feet: maxStance < MIN_JACK_STANCE,
      hips: peak.bodyLine < MIN_BODY_LINE,
      elbows: peak.elbow < MIN_ELBOW,
      handsOnShoulders: peak.elbow > MOST_ELBOW,
      legsStraight: peak.kneeBend > MOST_KNEE_BEND,
    };
    for (const check of checks) if (wrong[check]) faults.push(check);
    // Another clear fault settles it without the umpire.
    return { faults, closeCall: faults.length ? null : closeCall };
  }
}
