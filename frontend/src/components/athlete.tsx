"use client";

import { useEffect, useRef } from "react";
import type { Exercise } from "@/tracking/exercises";
import { figureOf } from "@/tracking/moves";
import { PosedFigure } from "./posed-figure";

type Point = [x: number, y: number];

// The squat from the match design, from standing (t = 0) to the bottom (t = 1).
const ANKLE: Point = [200, 360];
const SQUAT_SECONDS = 2.4;
const squat = (t: number) => {
  const mix = (from: Point, to: Point): Point => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
  const shoulder = mix([198, 116], [186, 192]);
  return {
    knee: mix([198, 278], [236, 288]),
    hip: mix([194, 204], [150, 278]),
    shoulder,
    elbow: mix([212, 170], [238, 212]),
    hand: mix([216, 222], [292, 200]),
    head: [shoulder[0] + 8, shoulder[1] - 46] as Point,
  };
};
/** One whole rep, from start (t = 0) to the bottom and back, as 17 still pictures. */
const wholeRep = <T,>(pose: (t: number) => T) => Array.from({ length: 17 }, (_, i) => pose((1 - Math.cos((i / 16) * 2 * Math.PI)) / 2));
const SQUATS = wholeRep(squat);

// The push-up, seen from the side. Hand and toes stay on the floor and the body stays one straight line.
const HAND: Point = [112, 244];
const HEEL: Point = [290, 232];
const ARM = 47; // each half
const pushup = (t: number) => {
  const shoulder: Point = [112 - 8 * t, 151 + 58 * t];
  const reach = [HAND[0] - shoulder[0], HAND[1] - shoulder[1]];
  const far = Math.hypot(reach[0], reach[1]);
  const out = Math.sqrt(Math.max(0, ARM ** 2 - (far / 2) ** 2)) / far;
  const body = [HEEL[0] - shoulder[0], HEEL[1] - shoulder[1]];
  const length = Math.hypot(body[0], body[1]);
  return {
    shoulder,
    elbow: [shoulder[0] + reach[0] / 2 + reach[1] * out, shoulder[1] + reach[1] / 2 - reach[0] * out] as Point,
    hip: [shoulder[0] + body[0] * 0.48, shoulder[1] + body[1] * 0.48] as Point,
    head: [shoulder[0] - (body[0] / length) * 40, shoulder[1] - (body[1] / length) * 40] as Point,
  };
};
const PUSHUPS = wholeRep(pushup);
const line = (points: Point[]) => points.map((point) => point.map(Math.round).join(",")).join(" ");

function Animated<T>({ name, poses, read }: { name: string; poses: T[]; read: (pose: T) => string }) {
  return <animate attributeName={name} values={poses.map(read).join(";")} dur={`${SQUAT_SECONDS}s`} repeatCount="indefinite" />;
}

function Squatter() {
  const bottom = SQUATS[8];
  const parts: [string, number, (pose: typeof bottom) => Point[]][] = [
    ["stroke-ink", 26, (p) => [ANKLE, p.knee, p.hip]],
    ["stroke-clay", 46, (p) => [p.hip, p.shoulder]],
    ["stroke-ink", 22, (p) => [p.shoulder, p.elbow, p.hand]],
  ];
  return (
    <g transform="translate(34 5) scale(0.68)" strokeLinecap="round" strokeLinejoin="round">
      <path d="M200 360H228" className="stroke-ink" strokeWidth="22" />
      {parts.map(([color, width, read]) => (
        <polyline key={color + width} points={line(read(bottom))} strokeWidth={width} className={`fill-none ${color}`}>
          <Animated name="points" poses={SQUATS} read={(pose) => line(read(pose))} />
        </polyline>
      ))}
      <circle cx={bottom.head[0]} cy={bottom.head[1]} r="31" className="fill-ink">
        <Animated name="cx" poses={SQUATS} read={(p) => p.head[0].toFixed(1)} />
        <Animated name="cy" poses={SQUATS} read={(p) => p.head[1].toFixed(1)} />
      </circle>
    </g>
  );
}

function Pusher() {
  const top = PUSHUPS[0];
  const parts: [string, number, (pose: typeof top) => Point[]][] = [
    ["stroke-ink", 20, (p) => [p.hip, HEEL, [HEEL[0] + 8, 244]]],
    ["stroke-clay", 34, (p) => [p.shoulder, p.hip]],
    ["stroke-ink", 16, (p) => [p.shoulder, p.elbow, HAND]],
  ];
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      {parts.map(([color, width, read]) => (
        <polyline key={color + width} points={line(read(top))} strokeWidth={width} className={`fill-none ${color}`}>
          <Animated name="points" poses={PUSHUPS} read={(pose) => line(read(pose))} />
        </polyline>
      ))}
      <circle cx={top.head[0]} cy={top.head[1]} r="22" className="fill-ink">
        <Animated name="cx" poses={PUSHUPS} read={(p) => p.head[0].toFixed(1)} />
        <Animated name="cy" poses={PUSHUPS} read={(p) => p.head[1].toFixed(1)} />
      </circle>
    </g>
  );
}

function FrontFigure({ jumping }: { jumping: boolean }) {
  return (
    <>
      <g className="fill-none stroke-ink" strokeWidth="18" strokeLinecap="round">
        <path className={jumping ? "arm-l" : "raise-l"} d="M150 82L84 82" />
        <path className={jumping ? "arm-r" : "raise-r"} d="M190 82L256 82" />
        <path className={jumping ? "leg-l" : ""} d="M158 150L158 244" />
        <path className={jumping ? "leg-r" : ""} d="M182 150L182 244" />
      </g>
      <path d="M148 74h44l-8 82h-28z" className="fill-clay stroke-clay" strokeWidth="12" strokeLinejoin="round" />
      <circle cx="170" cy="40" r="22" className="fill-ink" />
      <path d="M149 36h42" className="stroke-clay" strokeWidth="7" />
    </>
  );
}

/** The pehelwan showing the move. */
export function Athlete({ exercise, className = "" }: { exercise: Exercise; className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const figure = figureOf(exercise);
  const wide = figure === "pushups";
  // Low on the floor, so the empty space above is cut off.
  const low = figure === "plank" || figure === "gluteBridge";
  useEffect(() => {
    // CSS handles the two moves seen from the front. The others run on the SVG clock.
    const drawing = ref.current;
    drawing?.pauseAnimations();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      drawing?.setCurrentTime(SQUAT_SECONDS / 2);
      return;
    }
    // Chrome leaves a figure that is added after the page has loaded standing still, unless it is paused for a frame.
    const frame = requestAnimationFrame(() => drawing?.unpauseAnimations());
    return () => cancelAnimationFrame(frame);
  }, [exercise]);
  return (
    <svg ref={ref} viewBox={wide ? "24 100 300 172" : low ? "45 125 250 150" : "0 0 340 280"} aria-hidden className={className}>
      <ellipse cx={wide ? 195 : 170} cy="252" rx={wide ? 130 : 110} ry="12" className="fill-green/20" />
      {figure === "squats" ? (
        <Squatter />
      ) : figure === "pushups" ? (
        <Pusher />
      ) : figure === "jumpingJacks" || figure === "armRaises" ? (
        <FrontFigure jumping={figure === "jumpingJacks"} />
      ) : (
        <PosedFigure key={figure} exercise={figure} />
      )}
    </svg>
  );
}
