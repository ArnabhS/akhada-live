"use client";

import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import type { Moment } from "@/lib/api";
import { readSetting, subscribeToSettings, writeSetting } from "@/lib/storage";
import type { Check, BuiltIn } from "@/tracking/exercises";
import { DUEL_SECONDS, type Phase } from "./duel";
import { sampleRep } from "@/tracking/sample";
import { ghostFor, ghostNow, ghostRep, parseRuns, withRun, type Ghost, type Run, type Runs } from "./ghost";
import type { DuelLink } from "./use-duel";

const STORAGE_KEY = "akhada.ghosts";
const COUNTDOWN_MS = 6000;
// The umpire gets this long to rule on the last reps.
const COUNTING_MS = 4000;

const NONE: Runs = {};
let cached: { saved: string | null; runs: Runs } = { saved: null, runs: NONE };
function currentRuns(): Runs {
  const saved = readSetting(STORAGE_KEY);
  if (saved !== cached.saved) cached = { saved, runs: parseRuns(saved) };
  return cached.runs;
}

/** The player's best 60-second run in each exercise, kept on this device. */
export const useRuns = () => useSyncExternalStore(subscribeToSettings, currentRuns, () => NONE);
export function keepRun(exercise: BuiltIn, run: Run) {
  const runs = withRun(currentRuns(), exercise, run);
  if (runs) writeSetting(STORAGE_KEY, JSON.stringify(runs));
}

/**
 * A race against a recorded run. It looks just like a live duel to the screen, but runs on this
 * phone: nothing goes over a connection except the facts for each commentary line.
 */
export function useGhost({
  exercise,
  pending,
  names,
  say,
}: {
  exercise: BuiltIn | null;
  /** The umpire still has to rule on a rep. */
  pending: boolean;
  names: { you: string; self: string; chhotu: string };
  say: (moment: Omit<Moment, "language">, urgent?: boolean) => void;
}): DuelLink {
  const next = ghostFor(useRuns(), exercise ?? "squats");
  // The opponent stays the same until the rematch, even once this run has become the best one.
  const [racing, setRacing] = useState<Ghost | null>(null);
  const ghost = racing ?? next;
  const [{ phase, endsAt }, setStage] = useState<{ phase: Phase; endsAt: number }>({ phase: "ready", endsAt: 0 });
  const [clean, setClean] = useState(0);
  const [ghostClean, setGhostClean] = useState(0);
  const cleanRef = useRef(0);
  const phaseRef = useRef<Phase>("ready");

  function enter(to: Phase, ms = 0) {
    phaseRef.current = to;
    setStage({ phase: to, endsAt: Date.now() + ms });
  }

  function call(kind: "start" | "rep" | "matchOver", rep: number, against: Ghost, theirs: number, left: number, faults: Check[] = []) {
    say(
      {
        kind,
        exercise: exercise!,
        rep: Math.min(100, rep),
        target: Math.max(1, Math.min(100, against.run.length)),
        clean: cleanRef.current,
        faults,
        combo: 0,
        race: { against: against.who, clean: theirs, left },
      },
      kind !== "rep",
    );
  }

  const nextStage = useEffectEvent(() => {
    if (phase === "countdown") enter("live", DUEL_SECONDS * 1000);
    else if (phase === "live") {
      setGhostClean(ghost.run.length);
      enter("counting", COUNTING_MS);
    } else if (phase === "counting") {
      enter("over");
      call("matchOver", cleanRef.current, ghost, ghost.run.length, 0);
    }
  });
  const settled = phase === "counting" && !pending;
  useEffect(() => {
    if (phase !== "countdown" && phase !== "live" && phase !== "counting") return;
    const timer = setTimeout(() => nextStage(), settled ? 0 : Math.max(0, endsAt - Date.now()));
    return () => clearTimeout(timer);
  }, [phase, endsAt, settled]);

  const { run } = ghost;
  useEffect(() => {
    if (phase !== "live") return;
    const timer = setInterval(() => setGhostClean(ghostNow(run, DUEL_SECONDS - (endsAt - Date.now()) / 1000)), 200);
    return () => clearInterval(timer);
  }, [phase, endsAt, run]);

  const player = { online: true, ready: phase !== "ready", again: false };
  return {
    room: exercise && {
      code: "",
      exercise,
      phase,
      left: 0,
      endsAt,
      you: { ...player, name: names.you, clean },
      rival: { ...player, name: names[ghost.who], clean: ghostClean, ghost: ghost.who },
    },
    end: null,
    online: true,
    ready: () => {
      if (phaseRef.current !== "ready") return;
      setRacing(next);
      enter("countdown", COUNTDOWN_MS);
      call("start", 0, next, 0, DUEL_SECONDS);
    },
    again: () => {
      cleanRef.current = 0;
      setClean(0);
      setGhostClean(0);
      setRacing(null);
      enter("ready");
    },
    leave: () => {},
    pose: () => {},
    figure: () => exercise && { body: sampleRep(exercise, phase === "live" ? ghostRep(run, DUEL_SECONDS - (endsAt - Date.now()) / 1000) : 0), fresh: true },
    rep: (n, isClean, fault) => {
      if (phaseRef.current !== "live" && phaseRef.current !== "counting") return;
      if (isClean) setClean((cleanRef.current += 1));
      const left = Math.round((endsAt - Date.now()) / 1000);
      // Mistakes always get a cue. Clean reps get a call now and then, so the voice keeps up.
      if (left > 3 && (fault || n % 3 === 0)) call("rep", n, ghost, ghostNow(ghost.run, DUEL_SECONDS - left), left, fault ? [fault] : []);
    },
  };
}
