import type { Check, Exercise } from "./exercises";

/** One body point. World points are in metres, y grows downwards. */
export type Landmark = { x: number; y: number; z: number; visibility?: number };

/** A miss so small that the camera could be wrong. The third umpire decides. */
export type CloseCall = { check: "depth" | "hands" | "height" | "chest"; measured: number; standard: number };

export type Rep = { faults: Check[]; closeCall: CloseCall | null };

export const POINTS = {
  shoulder: [11, 12],
  elbow: [13, 14],
  wrist: [15, 16],
  hip: [23, 24],
  knee: [25, 26],
  ankle: [27, 28],
} as const;

type Part = keyof typeof POINTS;
type Side = 0 | 1;

const NEEDED: Record<Exercise, { parts: Part[]; bothSides: boolean }> = {
  // Side-on squats hide the far leg, so one clear side is enough.
  squats: { parts: ["shoulder", "hip", "knee", "ankle"], bothSides: false },
  jumpingJacks: { parts: ["shoulder", "wrist", "hip", "ankle"], bothSides: true },
  armRaises: { parts: ["shoulder", "elbow", "wrist", "hip"], bothSides: true },
  // Seen from the side, down to the knee, so push-ups on the knees work too.
  pushups: { parts: ["shoulder", "elbow", "wrist", "hip", "knee"], bothSides: false },
};

/** A rep starts past `leave`, must get past `reach`, and ends back inside `rest`. */
const MOVEMENT = {
  squats: { rest: 25, leave: 45, reach: 55 }, // knee bend: 180 minus the knee angle
  jumpingJacks: { rest: 50, leave: 70, reach: 110 }, // how far the arms are lifted
  armRaises: { rest: 50, leave: 70, reach: 110 },
  pushups: { rest: 45, leave: 60, reach: 65 }, // elbow bend: 180 minus the elbow angle
} as const;

const SQUAT_ANGLE = 100;
const JACK_ARMS = 145;
const RAISE_ARMS = 155;
const PUSHUP_ELBOW = 100;
const CLOSE = 12;
const MAX_LEAN = 50;
const MIN_KNEE_WIDTH = 0.75; // knee gap divided by ankle gap
const MIN_JACK_STANCE = 1.4; // ankle gap divided by shoulder gap
const MIN_ELBOW = 145;
const MIN_BODY_LINE = 150; // shoulder, hip and knee; 180 is a straight body
const LYING = 50; // how far the torso must be from upright, so standing arm bends are not push-ups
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

/** The joint that decides a rep, and its angle on one side of the body. */
export function mainAngle(exercise: Exercise, points: Landmark[], side: Side): number {
  const at = (part: Part) => points[POINTS[part][side]];
  if (exercise === "squats") return angle(at("hip"), at("knee"), at("ankle"));
  // Push-ups are seen from the side, where the picture is more exact than the guessed distance.
  if (exercise === "pushups") return angle(flat(at("shoulder")), flat(at("elbow")), flat(at("wrist")));
  return angle(at("hip"), at("shoulder"), at("wrist"));
}

export const mainJoint = (exercise: Exercise): Part =>
  exercise === "squats" ? "knee" : exercise === "pushups" ? "elbow" : "shoulder";

/** Which sides of the body can be seen well enough, or null if the person is out of view. */
export function visibleSides(exercise: Exercise, points: Landmark[]): Side[] | null {
  const { parts, bothSides } = NEEDED[exercise];
  const sides = ([0, 1] as const).filter((side) =>
    parts.every((part) => (points[POINTS[part][side]]?.visibility ?? 0) > 0.5),
  );
  if (exercise === "pushups" && sides.length === 2) {
    // The far arm is mostly hidden behind the body, so follow the near one.
    const clear = (side: Side) => Math.min(...parts.map((part) => points[POINTS[part][side]].visibility ?? 0));
    return [clear(0) >= clear(1) ? 0 : 1];
  }
  return sides.length >= (bothSides ? 2 : 1) ? sides : null;
}

type Frame = {
  /** How far into the movement the body is, in degrees. */
  effort: number;
  lean: number;
  kneeWidth: number | null;
  stance: number;
  elbow: number;
  bodyLine: number;
};

function measure(exercise: Exercise, points: Landmark[], sides: Side[]): Frame {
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

  const main = average((side) => mainAngle(exercise, points, side));

  return {
    effort: exercise === "squats" || exercise === "pushups" ? 180 - main : main,
    lean,
    kneeWidth: facing ? gap("knee") / (gap("ankle") || 1) : null,
    stance: gap("ankle") / (gap("shoulder") || 1),
    elbow: average((side) => angle(at("shoulder", side), at("elbow", side), at("wrist", side))),
    bodyLine: average((side) => angle(flat(at("shoulder", side)), flat(at("hip", side)), flat(at("knee", side)))),
  };
}

/** Counts reps for one exercise and checks the form of each. */
export class RepCounter {
  private smoothed: number | null = null;
  private moving: { since: number; peak: Frame; maxLean: number; maxStance: number } | null = null;

  private readonly exercise: Exercise;

  constructor(exercise: Exercise) {
    this.exercise = exercise;
  }

  /** Forget a half-finished rep, for example after a pause. */
  reset() {
    this.smoothed = null;
    this.moving = null;
  }

  /** Feed one video frame. Returns a rep when one has just been completed. */
  update(points: Landmark[], sides: Side[], now: number): Rep | null {
    const frame = measure(this.exercise, points, sides);
    if (this.exercise === "pushups" && frame.lean < LYING) {
      this.reset();
      return null;
    }
    // Even out jitter between frames.
    this.smoothed = this.smoothed === null ? frame.effort : (this.smoothed + frame.effort) / 2;
    const effort = this.smoothed;
    const { rest, leave, reach } = MOVEMENT[this.exercise];

    if (!this.moving) {
      if (effort > leave) {
        this.moving = {
          since: now,
          peak: { ...frame, effort },
          maxLean: frame.lean,
          maxStance: frame.stance,
        };
      }
      return null;
    }

    const { moving } = this;
    moving.maxLean = Math.max(moving.maxLean, frame.lean);
    moving.maxStance = Math.max(moving.maxStance, frame.stance);
    if (effort > moving.peak.effort) moving.peak = { ...frame, effort };
    if (effort > rest) return null;

    this.moving = null;
    if (moving.peak.effort < reach || now - moving.since < MIN_REP_MS) return null;
    return this.judge(moving.peak, moving.maxLean, moving.maxStance);
  }

  private judge(peak: Frame, maxLean: number, maxStance: number): Rep {
    const faults: Check[] = [];
    let closeCall: CloseCall | null = null;
    const range = (check: CloseCall["check"], measured: number, standard: number, missBy: number) => {
      if (missBy <= 0) return;
      if (missBy <= CLOSE) {
        closeCall = { check, measured: Math.round(measured), standard };
      } else {
        faults.push(check);
      }
    };

    if (this.exercise === "squats") {
      const knee = 180 - peak.effort;
      range("depth", knee, SQUAT_ANGLE, knee - SQUAT_ANGLE);
      if (maxLean > MAX_LEAN) faults.push("back");
      if (peak.kneeWidth !== null && peak.kneeWidth < MIN_KNEE_WIDTH) faults.push("knees");
    } else if (this.exercise === "jumpingJacks") {
      range("hands", peak.effort, JACK_ARMS, JACK_ARMS - peak.effort);
      if (maxStance < MIN_JACK_STANCE) faults.push("feet");
    } else if (this.exercise === "pushups") {
      const elbow = 180 - peak.effort;
      range("chest", elbow, PUSHUP_ELBOW, elbow - PUSHUP_ELBOW);
      if (peak.bodyLine < MIN_BODY_LINE) faults.push("hips");
    } else {
      range("height", peak.effort, RAISE_ARMS, RAISE_ARMS - peak.effort);
      if (peak.elbow < MIN_ELBOW) faults.push("elbows");
    }
    // Another clear fault settles it without the umpire.
    return { faults, closeCall: faults.length ? null : closeCall };
  }
}
