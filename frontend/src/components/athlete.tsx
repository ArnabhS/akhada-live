"use client";

import { useEffect, useRef } from "react";
import type { Exercise } from "@/tracking/exercises";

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
type Pose = ReturnType<typeof squat>;
const POSES = Array.from({ length: 17 }, (_, i) => squat((1 - Math.cos((i / 16) * 2 * Math.PI)) / 2));
const BOTTOM = POSES[8];
const line = (points: Point[]) => points.map((point) => point.map(Math.round).join(",")).join(" ");

function Animated({ name, read }: { name: string; read: (pose: Pose) => string }) {
  return <animate attributeName={name} values={POSES.map(read).join(";")} dur={`${SQUAT_SECONDS}s`} repeatCount="indefinite" />;
}

function Squatter() {
  const parts: [string, number, (pose: Pose) => Point[]][] = [
    ["stroke-ink", 26, (p) => [ANKLE, p.knee, p.hip]],
    ["stroke-clay", 46, (p) => [p.hip, p.shoulder]],
    ["stroke-ink", 22, (p) => [p.shoulder, p.elbow, p.hand]],
  ];
  return (
    <g transform="translate(34 5) scale(0.68)" strokeLinecap="round" strokeLinejoin="round">
      <path d="M200 360H228" className="stroke-ink" strokeWidth="22" />
      {parts.map(([color, width, read]) => (
        <polyline key={color + width} points={line(read(BOTTOM))} strokeWidth={width} className={`fill-none ${color}`}>
          <Animated name="points" read={(pose) => line(read(pose))} />
        </polyline>
      ))}
      <circle cx={BOTTOM.head[0]} cy={BOTTOM.head[1]} r="31" className="fill-ink">
        <Animated name="cx" read={(p) => p.head[0].toFixed(1)} />
        <Animated name="cy" read={(p) => p.head[1].toFixed(1)} />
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
  useEffect(() => {
    // CSS handles the other two moves. The squat runs on the SVG clock.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      ref.current?.pauseAnimations();
      ref.current?.setCurrentTime(SQUAT_SECONDS / 2);
    }
  }, [exercise]);
  return (
    <svg ref={ref} viewBox="0 0 340 280" aria-hidden className={className}>
      <ellipse cx="170" cy="252" rx="110" ry="12" className="fill-green/20" />
      {exercise === "squats" ? <Squatter /> : <FrontFigure jumping={exercise === "jumpingJacks"} />}
    </svg>
  );
}
