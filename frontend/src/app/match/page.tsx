"use client";

import { Check as CheckIcon, Pause, Play, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Athlete } from "@/components/athlete";
import { CommentaryCard } from "@/components/commentary-card";
import { useLanguage } from "@/components/language-provider";
import { askUmpire } from "@/lib/api";
import { nextRounds, type Round, type RoundResult } from "@/match/history";
import { useCommentator } from "@/match/use-commentator";
import { saveMatch, useMatches } from "@/match/use-matches";
import { CHECKS, type Check } from "@/tracking/exercises";
import type { Rep } from "@/tracking/rep-counter";
import { useCamera } from "@/tracking/use-camera";
import { loadTracker, useTracker } from "@/tracking/use-tracker";

const REST_SECONDS = 15;

type Phase = "ready" | "loading" | "playing" | "rest" | "done";
/** `clean` is null while the umpire is deciding. */
type ScoredRep = { clean: boolean | null; faults: Check[] };
type Ruling = { rep: number } & (
  | { state: "checking" | "failed" }
  | { state: "decided"; clean: boolean; percent: number }
);

const cleanCount = (reps: ScoredRep[]) => reps.filter((rep) => rep.clean).length;

const clock = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

function toResult(round: Round, reps: ScoredRep[]): RoundResult {
  const faults: RoundResult["faults"] = {};
  for (const check of reps.flatMap((rep) => rep.faults)) faults[check] = (faults[check] ?? 0) + 1;
  return { ...round, reps: reps.length, clean: cleanCount(reps), faults };
}

export default function MatchPage() {
  const { language, t } = useLanguage();
  const router = useRouter();
  const matches = useMatches();
  const { videoRef, state: camera, start: startCamera } = useCamera();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const commentator = useCommentator(language);
  const stoppedRef = useRef(false);

  const [phase, setPhase] = useState<Phase>("ready");
  const [plan, setPlan] = useState<Round[] | null>(null);
  const [scored, setScored] = useState<ScoredRep[][]>([[], [], []]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [restLeft, setRestLeft] = useState(REST_SECONDS);
  const [ruling, setRuling] = useState<Ruling | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const rounds = plan ?? nextRounds(matches);
  const round = rounds[roundIndex];
  const reps = scored[roundIndex];
  // Nothing to show on the form chips until the umpire has ruled.
  const lastRep = reps.at(-1)?.clean === null ? undefined : reps.at(-1);
  const tracking = phase === "playing" && !paused && camera === "on";
  const { inView, failed: trackerFailed } = useTracker({
    video: videoRef,
    canvas: canvasRef,
    exercise: round.exercise,
    running: tracking,
    onRep: handleRep,
  });
  const cameraLost = camera === "denied" || camera === "unavailable";
  const problem =
    camera === "denied"
      ? t("cameraDenied")
      : camera === "unavailable"
        ? t("cameraUnavailable")
        : loadFailed || trackerFailed
          ? t("trackerFailed")
          : null;

  async function begin() {
    commentator.unlock();
    setLoadFailed(false);
    setPhase("loading");
    // Ask for the camera and fetch the rep counter at the same time.
    const loaded = loadTracker().then(
      () => true,
      () => false,
    );
    const cameraOn = camera === "on" || (await startCamera());
    const ready = await loaded;
    if (!cameraOn || !ready) {
      setLoadFailed(!ready);
      setPhase("ready");
      return;
    }
    setPlan(rounds);
    startRound(roundIndex, rounds);
  }

  function startRound(index: number, from: Round[]) {
    setRoundIndex(index);
    setRuling(null);
    setPaused(false);
    setPhase("playing");
    const { exercise, target } = from[index];
    void commentator.say({ kind: "start", exercise, target, rep: 0, clean: 0, faults: [] }, true);
  }

  function handleRep({ faults, closeCall }: Rep) {
    if (reps.length >= round.target) return;
    const index = roundIndex;
    const { exercise, target } = round;
    const rep = reps.length + 1;
    const next = [...reps, { clean: closeCall ? null : faults.length === 0, faults }];
    setScored(scored.map((list, i) => (i === index ? next : list)));

    const isRoundOver = rep >= target;
    const isLast = isRoundOver && index === rounds.length - 1;

    const announce = (clean: boolean, found: Check[]) => {
      if (stoppedRef.current) return;
      const earlier = isLast ? cleanCount(scored.flat()) : cleanCount(reps);
      void commentator.say(
        {
          kind: isLast ? "matchOver" : isRoundOver ? "roundOver" : "rep",
          exercise,
          target,
          rep,
          clean: earlier + (clean ? 1 : 0),
          faults: isRoundOver ? [] : found,
        },
        isRoundOver,
      );
    };

    if (closeCall) {
      // The commentator waits for the ruling before calling this rep.
      setRuling({ rep, state: "checking" });
      const settle = (clean: boolean, result: Ruling) => {
        const found = clean ? [] : [closeCall.check];
        setScored((all) =>
          all.map((list, i) =>
            i === index ? list.map((item, j) => (j === rep - 1 ? { clean, faults: found } : item)) : list,
          ),
        );
        setRuling(result);
        announce(clean, found);
      };
      askUmpire({ ...closeCall, exercise, rep }).then(
        ({ clean, percent }) => settle(clean, { rep, state: "decided", clean, percent }),
        () => settle(false, { rep, state: "failed" }),
      );
    } else {
      announce(faults.length === 0, faults);
    }

    if (!isRoundOver) return;
    if (isLast) {
      setPhase("done");
    } else {
      setRestLeft(REST_SECONDS);
      setPhase("rest");
    }
  }

  // One clock for the match and the rests.
  const tick = useEffectEvent(() => {
    if (phase === "playing") setSeconds((value) => value + 1);
    else if (restLeft > 1) setRestLeft(restLeft - 1);
    else startRound(roundIndex + 1, rounds);
  });
  const ticking = tracking || (phase === "rest" && !paused);
  useEffect(() => {
    stoppedRef.current = false;
    return () => {
      stoppedRef.current = true;
    };
  }, []);
  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [ticking]);

  // Keep the phone awake while it is propped up.
  useEffect(() => {
    if (!ticking || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let over = false;
    navigator.wakeLock.request("screen").then(
      (granted) => {
        if (over) void granted.release();
        else lock = granted;
      },
      () => {},
    );
    return () => {
      over = true;
      void lock?.release();
    };
  }, [ticking]);

  // Save once every close call is settled, then let the last line be heard.
  const settled = scored.flat().every((rep) => rep.clean !== null);
  const savedRef = useRef(false);
  const save = useEffectEvent(() => {
    if (savedRef.current) return;
    savedRef.current = true;
    const played = rounds.map((item, i) => toResult(item, scored[i])).filter((item) => item.reps > 0);
    if (played.length) saveMatch({ at: new Date().toISOString(), rounds: played });
  });
  useEffect(() => {
    if (phase !== "done" || !settled) return;
    save();
    const timer = setTimeout(() => router.push("/scores"), 6000);
    return () => clearTimeout(timer);
  }, [phase, settled, router]);

  function finishEarly() {
    stoppedRef.current = true;
    commentator.stop();
    setPhase("done");
  }

  const inMatch = phase !== "ready" && phase !== "loading";
  return (
    <>
      <div className="flex items-center justify-between gap-3 pt-1 pb-3">
        <h1 className="min-w-0 leading-tight">
          <span className="block text-muted">{t("round", { n: roundIndex + 1, total: rounds.length })}</span>
          <span className="text-2xl leading-tight font-bold tracking-tight">{t(round.exercise)}</span>
        </h1>
        <p className="score shrink-0 rounded-xl bg-ink px-3 py-3 text-3xl text-white">{clock(seconds)}</p>
      </div>

      <div className="relative h-[clamp(19rem,46dvh,32rem)] overflow-hidden rounded-[1.75rem] bg-cam">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className={`absolute inset-0 h-full w-full -scale-x-100 object-cover ${camera === "on" ? "" : "invisible"}`}
        />
        <canvas
          ref={canvasRef}
          aria-hidden
          className={`absolute inset-0 h-full w-full ${phase === "playing" ? "" : "invisible"}`}
        />

        {!inMatch && (
          <div className="absolute inset-0 flex flex-col bg-cam p-5">
            {problem ? (
              <p role="alert" className="my-auto text-xl leading-snug font-bold">
                {problem}
              </p>
            ) : (
              <>
                <Athlete exercise={round.exercise} className="mx-auto min-h-0 flex-1" />
                <p className="mt-3 text-center text-lg leading-snug font-semibold">{t("cameraIntro")}</p>
              </>
            )}
            <button
              type="button"
              onClick={begin}
              disabled={phase === "loading"}
              className="press mt-4 min-h-15 rounded-2xl bg-orange px-4 text-xl leading-tight font-bold text-white disabled:bg-ink"
            >
              {phase === "loading"
                ? t(camera === "starting" ? "cameraStarting" : "loadingTracker")
                : t(problem ? "tryAgain" : "turnOnCamera")}
            </button>
          </div>
        )}

        {phase === "playing" && (
          <>
            <div className="absolute top-4 left-4 rounded-2xl bg-white px-4 pt-4 pb-2.5">
              <p key={reps.length} className={`score text-7xl ${reps.length ? "rep-landed" : ""}`} aria-live="polite">
                {reps.length}
              </p>
              <p className="mt-2.5 text-muted">{t("ofReps", { n: round.target })}</p>
            </div>
            {(problem || (!inView && !paused)) && (
              <p role="status" className="absolute inset-x-4 top-1/2 rounded-2xl bg-ink px-4 py-3 text-center text-lg leading-snug font-semibold text-white">
                {problem ?? t("stepBack")}
              </p>
            )}
            <ul className="absolute inset-x-3 bottom-3 flex flex-wrap gap-1.5">
              {CHECKS[round.exercise].map((check) => {
                const fault = lastRep?.faults.includes(check);
                const Icon = fault ? X : CheckIcon;
                return (
                  <li
                    key={check}
                    className={`flex items-center gap-1 rounded-full px-3 py-1.5 leading-tight font-semibold ${
                      !lastRep ? "bg-white/90 text-muted" : fault ? "bg-bad text-bad-ink" : "bg-good text-good-ink"
                    }`}
                  >
                    {t(check)}
                    {lastRep && <Icon aria-hidden size={17} strokeWidth={3} />}
                    {lastRep && <span className="sr-only">{t(fault ? "fix" : "good")}</span>}
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {phase === "rest" && (
          <div className="absolute inset-0 flex flex-col justify-end gap-4 bg-ink/85 p-5 text-white">
            <p className="text-xl">{t("rest")}</p>
            <p className="score text-[8rem]">{restLeft}</p>
            <p className="text-xl leading-snug font-bold">
              {t("nextUp", { name: t(rounds[roundIndex + 1].exercise) })}
            </p>
            <button
              type="button"
              onClick={() => startRound(roundIndex + 1, rounds)}
              className="press min-h-15 rounded-2xl bg-white px-4 text-xl font-bold text-ink"
            >
              {t("skipRest")}
            </button>
          </div>
        )}

        {phase === "done" && (
          <div className="absolute inset-0 flex flex-col justify-end gap-4 bg-ink/85 p-5 text-white">
            <p className="score text-[8rem]">{cleanCount(scored.flat())}</p>
            <p className="text-2xl leading-snug font-bold">
              {t("cleanReps", { n: cleanCount(scored.flat()) })}
            </p>
          </div>
        )}
      </div>
      {!inMatch && <p className="mt-2 text-sm leading-snug text-muted">{t("cameraPrivacy")}</p>}

      <CommentaryCard
        line={commentator.line}
        failed={commentator.failed}
        speaking={commentator.speaking}
        muted={commentator.muted}
        onToggleMuted={commentator.toggleMuted}
      />

      {ruling && (
        <p role="status" className="mt-3 rounded-2xl border border-line bg-white px-4 py-3 leading-snug">
          <span className="font-bold">{t("thirdUmpire")}: </span>
          {ruling.state === "decided"
            ? t(ruling.clean ? "repCounts" : "repNotClean", { n: ruling.rep, percent: ruling.percent })
            : t(ruling.state === "checking" ? "umpireChecking" : "umpireFailed", { n: ruling.rep })}
        </p>
      )}

      {(phase === "playing" || phase === "rest") && (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={cameraLost || trackerFailed ? () => location.reload() : () => setPaused(!paused)}
            className="press flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-ink px-3 text-lg leading-tight font-bold text-white"
          >
            {cameraLost || trackerFailed ? (
              t("tryAgain")
            ) : (
              <>
                {paused ? <Play aria-hidden size={20} /> : <Pause aria-hidden size={20} />}
                {t(paused ? "resume" : "pause")}
              </>
            )}
          </button>
          <button
            type="button"
            onClick={finishEarly}
            className="press min-h-14 rounded-2xl border border-line bg-white px-3 text-lg leading-tight font-bold"
          >
            {t("finishMatch")}
          </button>
        </div>
      )}
    </>
  );
}
