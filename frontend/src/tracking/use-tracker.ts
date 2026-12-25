"use client";

import type { PoseLandmarker } from "@mediapipe/tasks-vision";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { drawBody } from "./draw";
import type { Exercise } from "./exercises";
import { angle, POINTS, RepCounter, visibleSides, type Rep } from "./rep-counter";

let loading: Promise<PoseLandmarker> | null = null;

/** Loads once and is kept for the visit. The first load is about 10 MB. */
export function loadTracker(): Promise<PoseLandmarker> {
  loading ??= (async () => {
    const { PoseLandmarker } = await import("@mediapipe/tasks-vision");
    const engine = {
      wasmLoaderPath: "/mediapipe/vision_wasm_internal.js",
      wasmBinaryPath: "/mediapipe/vision_wasm_internal.wasm",
    };
    const create = (delegate: "GPU" | "CPU") =>
      PoseLandmarker.createFromOptions(engine, {
        baseOptions: { modelAssetPath: "/models/pose_landmarker_lite.task", delegate },
        runningMode: "VIDEO",
        numPoses: 1,
      });
    return create("GPU").catch(() => create("CPU"));
  })().catch((error) => {
    loading = null;
    throw error;
  });
  return loading;
}

/**
 * Follows the body in the video while `running`. Every frame is handled on the
 * device: nothing is recorded or sent.
 */
export function useTracker({
  video,
  canvas,
  exercise,
  running,
  onRep,
}: {
  video: React.RefObject<HTMLVideoElement | null>;
  canvas: React.RefObject<HTMLCanvasElement | null>;
  exercise: Exercise;
  running: boolean;
  onRep: (rep: Rep) => void;
}) {
  const [inView, setInView] = useState(true);
  const [failed, setFailed] = useState(false);
  const counterRef = useRef<RepCounter | null>(null);
  const reportRep = useEffectEvent(onRep);

  useEffect(() => {
    if (!running) return;
    const counter = new RepCounter(exercise);
    counterRef.current = counter;
    let frame = 0;
    let stopped = false;
    let lastTime = -1;
    let lastSeen = performance.now();

    loadTracker().then(
      (tracker) => {
        const look = () => {
          if (stopped) return;
          frame = requestAnimationFrame(look);
          const source = video.current;
          const surface = canvas.current;
          if (!source || !surface || source.readyState < 2 || source.currentTime === lastTime) return;
          lastTime = source.currentTime;
          const now = performance.now();
          let result;
          try {
            result = tracker.detectForVideo(source, now);
          } catch {
            stopped = true;
            loading = null;
            setFailed(true);
            return;
          }
          const picture = result.landmarks[0];
          const world = result.worldLandmarks[0]?.map((point, index) => ({
            ...point,
            visibility: picture?.[index]?.visibility ?? point.visibility,
          }));
          drawBody(surface, source, picture, exercise, (side) => {
            const at = (part: keyof typeof POINTS) => world[POINTS[part][side]];
            return exercise === "squats"
              ? angle(at("hip"), at("knee"), at("ankle"))
              : angle(at("hip"), at("shoulder"), at("wrist"));
          });

          const sides = world ? visibleSides(exercise, world) : null;
          if (sides) {
            lastSeen = now;
            setInView(true);
            const rep = counter.update(world, sides, now);
            if (rep) reportRep(rep);
          } else if (now - lastSeen > 900) {
            // Ignore a blink; forget the rep if the person really left.
            counter.reset();
            setInView(false);
          }
        };
        look();
      },
      () => {
        if (!stopped) setFailed(true);
      },
    );

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
    };
  }, [running, exercise, video, canvas]);

  return { inView, failed };
}
