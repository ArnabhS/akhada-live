"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { drawFigure } from "@/tracking/draw";
import type { BuiltIn } from "@/tracking/exercises";
import type { Figure } from "@/tracking/pose";
import { sampleRep } from "@/tracking/sample";

/** The opponent, moving as they move. Faded and still while there is nothing to go by. */
export function FriendFigure({ exercise, figure, label }: { exercise: BuiltIn; figure: () => Figure | null; label: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const latest = useEffectEvent(figure);
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const now = latest();
      canvas.style.opacity = now?.fresh ? "1" : "0.35";
      drawFigure(canvas, now?.body ?? sampleRep(exercise, 0), exercise);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [exercise]);
  return <canvas ref={canvasRef} role="img" aria-label={label} data-testid="friend" className="absolute inset-0 h-full w-full transition-opacity duration-300" />;
}
