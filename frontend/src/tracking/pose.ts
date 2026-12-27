import type { Landmark } from "./rep-counter.ts";

/**
 * A body small enough to send many times a second: the head and 12 joints, across and down, in whole
 * centimetres from the middle of the hips. It says nothing about the room, the face or how far away the player is.
 */
export type Pose = number[];
/** A body to draw. `fresh` is false once nothing new has come for a while. */
export type Figure = { body: Landmark[]; fresh: boolean };

/** The nose, then shoulders, elbows, wrists, hips, knees and ankles. */
const JOINTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
const FURTHEST = 250;

const toCentimetres = (metres: number) => Math.round(Math.max(-FURTHEST, Math.min(FURTHEST, metres * 100))) || 0;

export const toPose = (body: Landmark[]): Pose => JOINTS.flatMap((joint) => [toCentimetres(body[joint].x), toCentimetres(body[joint].y)]);

export const isPose = (value: unknown): value is Pose => Array.isArray(value) && value.length === JOINTS.length * 2 && value.every(Number.isFinite);

function toBody(pose: Pose): Landmark[] {
  const body: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }));
  JOINTS.forEach((joint, i) => (body[joint] = { x: pose[i * 2] / 100, y: pose[i * 2 + 1] / 100, z: 0, visibility: 1 }));
  return body;
}

/** Shown this much late, so there is nearly always a next pose to move towards. */
const BEHIND_MS = 150;
const STALE_MS = 1500;
const KEPT = 8;

/** Turns poses that arrive unevenly into one smooth movement. All times are in milliseconds. */
export class PoseTrack {
  private poses: { pose: Pose; at: number }[] = [];

  add(pose: Pose, at: number) {
    this.poses = [...this.poses, { pose, at }].slice(-KEPT);
  }

  figure(now: number): Figure | null {
    const last = this.poses.at(-1);
    if (!last) return null;
    const time = now - BEHIND_MS;
    const next = this.poses.findIndex(({ at }) => at > time);
    const fresh = now - last.at < STALE_MS;
    if (next < 0) return { body: toBody(last.pose), fresh };
    const to = this.poses[next];
    const from = this.poses[Math.max(0, next - 1)];
    const share = from === to ? 1 : (time - from.at) / (to.at - from.at);
    return { body: toBody(from.pose.map((value, i) => value + (to.pose[i] - value) * share)), fresh };
  }
}
