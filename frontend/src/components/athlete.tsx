"use client";

import { useEffect, useRef } from "react";
import type { Exercise } from "@/tracking/exercises";

type Point = [x: number, y: number];
type Body = { head: Point; torso: Point[]; limbs: Point[][] };

const move = ([x, y]: Point, degrees: number, length: number): Point => {
  const angle = (degrees * Math.PI) / 180;
  return [x + length * Math.cos(angle), y + length * Math.sin(angle)];
};
const mix = (from: number, to: number, t: number) => from + (to - from) * t;

/** A side-on squat. Angles are in degrees: 0 points right, 90 points down. */
function squat(t: number): Body {
  const ankle: Point = [172, 372];
  const knee = move(ankle, mix(-89, -72, t), 88);
  const hip = move(knee, mix(-91, -176, t), 84);
  const shoulder = move(hip, mix(-89, -62, t), 98);
  const elbow = move(shoulder, mix(84, 12, t), 56);
  const wrist = move(elbow, mix(76, -6, t), 52);
  return {
    head: move(shoulder, mix(-86, -68, t), 50),
    torso: [shoulder, hip],
    limbs: [[shoulder, elbow, wrist], [hip, knee, ankle, move(ankle, 8, 34)]],
  };
}

/** A body facing the camera. Arms and legs are lifted by degrees from hanging. */
function front(arms: number, legs: number): Body {
  const spread = (legs * Math.PI) / 180;
  const hipY = 372 - 172 * Math.cos(spread);
  const side = (s: 1 | -1) => {
    const shoulder: Point = [180 + s * 34, hipY - 98];
    const hip: Point = [180 + s * 17, hipY];
    const elbow = move(shoulder, 90 - s * arms, 56);
    const knee = move(hip, 90 - s * legs, 86);
    return {
      shoulder,
      hip,
      arm: [shoulder, elbow, move(elbow, 90 - s * Math.min(178, arms * 1.05), 52)],
      leg: [hip, knee, move(knee, 90 - s * legs, 86)],
    };
  };
  const left = side(-1);
  const right = side(1);
  return {
    head: [180, hipY - 150],
    torso: [left.shoulder, right.shoulder, right.hip, left.hip, left.shoulder],
    limbs: [left.arm, right.arm, left.leg, right.leg],
  };
}

const MOVES: Record<Exercise, (t: number) => Body> = {
  squats: squat,
  jumpingJacks: (t) => front(mix(14, 160, t), mix(4, 24, t)),
  armRaises: (t) => front(mix(10, 172, t), 7),
};

const FRAMES = Array.from({ length: 17 }, (_, i) => (1 - Math.cos((i / 16) * 2 * Math.PI)) / 2);
const STILL = 8; // the most telling moment: bottom of the squat, arms overhead
const SECONDS: Record<Exercise, number> = { squats: 2.8, jumpingJacks: 1.6, armRaises: 2.6 };

const path = (points: Point[]) => points.map((point) => point.map((n) => n.toFixed(1)).join(",")).join(" ");

/** An athlete showing the move, wearing the same lines the camera draws on you. */
export function Athlete({ exercise, still = false, className = "" }: { exercise: Exercise; still?: boolean; className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const frames = FRAMES.map(MOVES[exercise]);
  const body = frames[STILL];
  const seconds = `${SECONDS[exercise]}s`;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      ref.current?.pauseAnimations();
      ref.current?.setCurrentTime(SECONDS[exercise] / 2);
    }
  }, [exercise]);

  const animate = (name: string, read: (frame: Body) => string | number) =>
    still ? null : (
      <animate attributeName={name} values={frames.map(read).join(";")} dur={seconds} repeatCount="indefinite" />
    );
  const chain = (read: (frame: Body) => Point[]) => ({
    points: path(read(body)),
    children: animate("points", (frame) => path(read(frame))),
  });
  const joints = body.limbs.flatMap((limb, i) => limb.slice(0, 3).map((_, j) => [i, j] as const));

  return (
    <svg ref={ref} viewBox="0 0 360 400" aria-hidden className={className}>
      <ellipse cx="180" cy="386" rx="104" ry="7" className="fill-ink/10" />
      <g className="fill-none stroke-ink" strokeLinecap="round" strokeLinejoin="round">
        <polyline strokeWidth={exercise === "squats" ? 50 : 30} className={exercise === "squats" ? "" : "fill-ink"} {...chain((f) => f.torso)} />
        {body.limbs.map((limb, i) => (
          <polyline key={i} strokeWidth={limb.length > 3 || i > 1 ? 32 : 24} {...chain((f) => f.limbs[i].slice(0, 3))} />
        ))}
        {exercise === "squats" && <polyline strokeWidth="18" {...chain((f) => f.limbs[1].slice(2))} />}
      </g>
      <circle cx={body.head[0]} cy={body.head[1]} r="27" className="fill-ink">
        {animate("cx", (f) => f.head[0].toFixed(1))}
        {animate("cy", (f) => f.head[1].toFixed(1))}
      </circle>
      <g className="fill-none stroke-bone" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
        <polyline {...chain((f) => f.torso)} />
        {body.limbs.map((_, i) => (
          <polyline key={i} {...chain((f) => f.limbs[i].slice(0, 3))} />
        ))}
      </g>
      <g className="fill-orange stroke-white" strokeWidth="2.5">
        {joints.map(([i, j]) => (
          <circle key={`${i}-${j}`} cx={body.limbs[i][j][0]} cy={body.limbs[i][j][1]} r="8">
            {animate("cx", (f) => f.limbs[i][j][0].toFixed(1))}
            {animate("cy", (f) => f.limbs[i][j][1].toFixed(1))}
          </circle>
        ))}
      </g>
    </svg>
  );
}
