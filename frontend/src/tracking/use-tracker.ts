"use client";

import type { PoseLandmarker } from "@mediapipe/tasks-vision";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { drawBody } from "./draw";
import type { BuiltIn, Check } from "./exercises";
import { mainAngle, RepCounter, visibleSides, type Counted, type Landmark, type Rep } from "./rep-counter";
import { SAMPLE_PICTURE, sampleBody, sampleEffort, sampleRepSeconds, toPicture } from "./sample";

// How long the part that went wrong stays red. Short enough to be gone in the next rep.
const RED_MS = 1800;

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
  onBody,
  whole = false,
  samplePeak,
  bar,
  wrong,
}: {
  video: React.RefObject<HTMLVideoElement | null>;
  canvas: React.RefObject<HTMLCanvasElement | null>;
  /** A stable value: a new object starts the count afresh. */
  exercise: Counted;
  running: boolean;
  onRep: (rep: Rep) => void;
  /** Every body found, with joints in metres. */
  onBody?: (body: Landmark[]) => void;
  /** The video shows the whole picture, with nothing cropped. */
  whole?: boolean;
  /** Follow the sample player instead of the camera. Says how far the next rep goes. */
  samplePeak?: () => number;
  /** Show how much further the rep has to go. */
  bar?: "left" | "right";
  /** The mistakes in the last rep. A new list turns that part of the body red for a moment. */
  wrong?: Check[];
}) {
  const [inView, setInView] = useState(true);
  // Unlike `inView`, false until the whole body has been found.
  const [seen, setSeen] = useState(false);
  const [failed, setFailed] = useState(false);
  const counterRef = useRef<RepCounter | null>(null);
  const reportRep = useEffectEvent(onRep);
  const reportBody = useEffectEvent((body: Landmark[]) => onBody?.(body));
  const sampled = samplePeak !== undefined;
  const latest = useEffectEvent(() => ({ bar, wrong }));
  const nextPeak = useEffectEvent(() => samplePeak?.() ?? 0);

  useEffect(() => {
    if (!running) return;
    const counter = new RepCounter(exercise);
    counterRef.current = counter;
    let frame = 0;
    let stopped = false;
    let lastTime = -1;
    let lastSeen = performance.now();
    // A mistake from before a pause is old news.
    let known = latest().wrong;
    let redUntil = 0;
    const marks = (now: number) => {
      const { bar, wrong } = latest();
      if (wrong !== known) {
        known = wrong;
        redUntil = now + RED_MS;
      }
      return { bar, progress: counter.progress, wrong: now < redUntil ? wrong : undefined };
    };
    const stop = () => {
      stopped = true;
      cancelAnimationFrame(frame);
    };

    if (sampled) {
      // Stand for a moment, then one rep after another. Frames can be missed, so go by the clock.
      let from = performance.now() + 700;
      let peak: number | null = null;
      const move = (now: number) => {
        if (stopped) return;
        frame = requestAnimationFrame(move);
        if (now - from >= sampleRepSeconds(exercise as BuiltIn) * 1000) {
          from = now;
          peak = null;
        }
        if (now >= from) peak ??= nextPeak();
        const body = sampleBody(exercise as BuiltIn, sampleEffort(exercise as BuiltIn, peak ?? 0, Math.max(0, now - from) / 1000));
        if (canvas.current) {
          drawBody(canvas.current, SAMPLE_PICTURE, toPicture(exercise as BuiltIn, body), exercise, (side) => mainAngle(exercise, body, side), true, true, marks(now));
        }
        reportBody(body);
        const rep = counter.update(body, visibleSides(exercise, body)!, now);
        if (rep) reportRep(rep);
      };
      frame = requestAnimationFrame(move);
      return stop;
    }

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
          drawBody(surface, source, picture, exercise, (side) => mainAngle(exercise, world, side), false, whole, marks(now));

          const sides = world ? visibleSides(exercise, world) : null;
          if (sides) {
            lastSeen = now;
            setInView(true);
            setSeen(true);
            reportBody(world!);
            const rep = counter.update(world, sides, now);
            if (rep) reportRep(rep);
          } else if (now - lastSeen > 900) {
            // Ignore a blink; forget the rep if the person really left.
            counter.reset();
            setInView(false);
            setSeen(false);
          }
        };
        look();
      },
      () => {
        if (!stopped) setFailed(true);
      },
    );

    return stop;
  }, [running, exercise, video, canvas, sampled, whole]);

  return { inView, seen, failed };
}
