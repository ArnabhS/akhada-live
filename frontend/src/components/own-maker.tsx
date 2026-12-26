"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { hear, nameExercise } from "@/lib/api";
import { useRecorder } from "@/lib/use-recorder";
import { addOwn } from "@/match/use-own";
import { isLibrary, type Exercise, type LibraryExercise } from "@/tracking/exercises";
import { EXAMPLE, MAX_NAME, SIGNALS, taught, teachingMove, type Signal } from "@/tracking/moves";
import { useCamera } from "@/tracking/use-camera";
import { loadTracker, useTracker } from "@/tracking/use-tracker";
import { MicIcon } from "./ask-drona";
import { Athlete } from "./athlete";
import { useLanguage } from "./language-provider";

type How = Signal | "timed";
type Step = "name" | "finding" | "known" | "movement" | "teach";
const TEACHING_REPS = 2;

const main = "press flex min-h-15 w-full shrink-0 items-center justify-center rounded-[20px] bg-green px-4 py-2 text-center text-[1.2rem] leading-tight font-extrabold text-white disabled:bg-muted";
const plain = "press min-h-13 w-full shrink-0 rounded-[18px] border border-line bg-sand px-3 py-2 text-[1.05rem] leading-tight font-bold";

/** Makes an exercise of the player's own: name it, check the movement, then teach how far it goes with two reps. */
export function OwnMaker({ onDone, onCancel }: { onDone: (exercise: Exercise) => void; onCancel: () => void }) {
  const { t } = useLanguage();
  const [step, setStep] = useState<Step>("name");
  const [name, setName] = useState("");
  const [how, setHow] = useState<How | null>(null);
  const [known, setKnown] = useState<LibraryExercise>("squats");
  const [problem, setProblem] = useState<"ownNone" | "ownFailed" | "notHeard" | "micBlocked" | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const recorder = useRecorder(write, { seconds: 6 });
  useEffect(() => () => requestRef.current?.abort(), []);

  function newRequest() {
    requestRef.current?.abort();
    requestRef.current = new AbortController();
    return requestRef.current.signal;
  }

  async function write(clip: Blob) {
    const signal = newRequest();
    try {
      const { text } = await hear(clip, signal);
      if (signal.aborted) return;
      const said = text.replace(/[.।?!]+\s*$/, "").trim().slice(0, MAX_NAME);
      if (said) setName(said);
      setProblem(said ? null : "notHeard");
    } catch {
      if (!signal.aborted) setProblem("notHeard");
    }
  }

  async function listen() {
    setProblem(null);
    if (!(await recorder.start())) setProblem("micBlocked");
  }

  async function find() {
    recorder.cancel();
    const signal = newRequest();
    setProblem(null);
    setStep("finding");
    try {
      const kind = await nameExercise(name.trim(), signal);
      if (signal.aborted) return;
      if (kind === "none") {
        setProblem("ownNone");
        return setStep("name");
      }
      if (isLibrary(kind)) {
        setKnown(kind);
        return setStep("known");
      }
      setHow(kind);
      setStep("movement");
    } catch {
      if (signal.aborted) return;
      setProblem("ownFailed");
      setHow(null);
      setStep("movement");
    }
  }

  function save(full: number) {
    if (how) onDone(addOwn({ name, signal: how, full }));
  }

  const back = (
    <button type="button" onClick={onCancel} className={plain}>
      {t("cancel")}
    </button>
  );
  const notice = problem && (
    <p role="alert" className="rounded-[18px] bg-white px-4 py-3 leading-snug font-bold text-clay">
      {t(problem)}
    </p>
  );
  const movements = (
    <>
      <p className="leading-snug font-extrabold">{t("ownPick")}</p>
      <div className="grid grid-cols-2 gap-2.5">
        {([...SIGNALS, "timed"] as const)
          .filter((option) => option !== how)
          .map((option) => (
            <button
              key={option}
              type="button"
              data-testid={`movement-${option}`}
              onClick={() => {
                setHow(option);
                setProblem(null);
                setStep("movement");
              }}
              className="press flex flex-col items-center rounded-[20px] bg-white p-2 text-center leading-tight font-bold"
            >
              {option === "timed" ? <Clock /> : <Athlete exercise={EXAMPLE[option]} className="h-24 w-full" />}
              {t(option === "timed" ? "timer" : EXAMPLE[option])}
            </button>
          ))}
      </div>
    </>
  );

  if (step === "teach" && how && how !== "timed") return <Teacher name={name} signal={how} onSave={save} onCancel={() => setStep("movement")} />;

  return (
    <section className="flex flex-1 flex-col gap-3.5" aria-live="polite">
      {(step === "name" || step === "finding") && (
        <form
          className="flex flex-1 flex-col gap-3.5"
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim()) void find();
          }}
        >
          <label className="flex flex-col gap-2 text-[1.2rem] leading-tight font-extrabold">
            {t("ownName")}
            <input
              value={name}
              onChange={({ target }) => setName(target.value)}
              maxLength={MAX_NAME}
              disabled={step === "finding"}
              placeholder={t("ownExample")}
              autoComplete="off"
              data-testid="own-name"
              className="min-h-15 w-full rounded-[18px] border border-line bg-white px-4 text-[1.15rem] font-bold placeholder:font-medium placeholder:text-muted"
            />
          </label>
          <button type="button" disabled={step === "finding"} onClick={recorder.recording ? recorder.stop : listen} className={`${plain} flex items-center justify-center gap-2`}>
            <MicIcon size={22} />
            {t(recorder.recording ? "dronaListening" : "ownSay")}
          </button>
          {notice}
          {problem === "ownNone" && movements}
          {step === "finding" && <p className="text-center text-[1.2rem] leading-snug font-extrabold">{t("ownFinding")}</p>}
          <div className="mt-auto flex flex-col gap-2.5">
            <button type="submit" disabled={!name.trim() || step === "finding"} className={main} data-testid="own-find">
              {t("ownNext")}
            </button>
            {back}
            <p className="text-center text-[0.82rem] leading-snug text-muted">{t("ownPrivacy")}</p>
          </div>
        </form>
      )}

      {step === "known" && (
        <>
          <div className="ground rounded-[28px] p-4 text-center">
            <Athlete exercise={known} className="h-52 w-full" />
            <p className="mt-2 text-[1.2rem] leading-snug font-extrabold">{t("ownKnown", { name: t(known) })}</p>
          </div>
          <button type="button" onClick={() => onDone(known)} className={main} data-testid="own-known">
            {t("ownAdd")}
          </button>
          {movements}
          {back}
        </>
      )}

      {step === "movement" && (
        <>
          {notice}
          {how && (
            <>
              <div className="ground rounded-[28px] p-4 text-center">
                <h2 className="text-[1.3rem] leading-tight font-extrabold break-words">{name}</h2>
                {how === "timed" ? <Clock large /> : <Athlete key={how} exercise={EXAMPLE[how]} className="h-52 w-full" />}
                <p className="mt-2 leading-snug font-bold">{t(how === "timed" ? "ownTimer" : "ownCounts")}</p>
              </div>
              <button type="button" onClick={() => (how === "timed" ? save(0) : setStep("teach"))} className={main} data-testid="own-go">
                {t(how === "timed" ? "ownSave" : "ownTeach")}
              </button>
            </>
          )}
          {movements}
          {back}
        </>
      )}
    </section>
  );
}

/** Watches two reps and works out how far a full one goes. */
function Teacher({ name, signal, onSave, onCancel }: { name: string; signal: Signal; onSave: (full: number) => void; onCancel: () => void }) {
  const { t } = useLanguage();
  const { videoRef, state: camera, start } = useCamera();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [on, setOn] = useState(false);
  const [peaks, setPeaks] = useState<number[]>([]);
  const move = useMemo(() => teachingMove(signal), [signal]);
  const learned = peaks.length >= TEACHING_REPS;
  const { inView, failed } = useTracker({
    video: videoRef,
    canvas: canvasRef,
    exercise: move,
    running: on && camera === "on" && !learned,
    onRep: ({ peak }) => setPeaks([...peaks, peak]),
  });

  async function begin() {
    setLoading(true);
    setLoadFailed(false);
    const [cameraOn, ready] = await Promise.all([
      camera === "on" || start(),
      loadTracker().then(
        () => true,
        () => false,
      ),
    ]);
    setLoading(false);
    setLoadFailed(!ready);
    setOn(cameraOn && ready);
  }

  const problem = camera === "denied" ? "cameraDenied" : camera === "unavailable" ? "cameraUnavailable" : loadFailed || failed ? "trackerFailed" : null;
  const watching = on && !problem;

  return (
    <section className="flex flex-1 flex-col gap-3.5">
      <h2 className="text-[1.3rem] leading-tight font-extrabold break-words">{name}</h2>
      <div className="ground relative min-h-80 flex-1 overflow-hidden rounded-[28px]">
        <video ref={videoRef} autoPlay muted playsInline className={`absolute inset-0 h-full w-full -scale-x-100 object-cover ${camera === "on" ? "" : "invisible"}`} />
        <canvas ref={canvasRef} aria-hidden className={`absolute inset-0 h-full w-full ${watching && !learned ? "" : "invisible"}`} />
        {!watching && (
          <div className="ground absolute inset-0 flex flex-col p-4 text-center">
            <Athlete exercise={EXAMPLE[signal]} className="min-h-24 w-full flex-1" />
            <p role={problem ? "alert" : undefined} className="mt-2 text-lg leading-snug font-bold">
              {t(problem ?? "ownTeachIntro")}
            </p>
            <p className="mt-1 text-sm leading-snug text-muted">{t("cameraPrivacy")}</p>
          </div>
        )}
        {watching && (
          <>
            <div className="ground absolute top-3 right-3 w-[34%] rounded-[18px] border-2 border-green p-1.5">
              <Athlete exercise={EXAMPLE[signal]} className="w-full" />
            </div>
            <p data-testid="taught" className="score absolute top-3 left-3 rounded-[22px] bg-mitti/85 px-4 pt-2.5 pb-2 text-[4.5rem] text-green" aria-live="polite">
              {peaks.length}/{TEACHING_REPS}
            </p>
            <p role="status" className={`absolute inset-x-3 bottom-3 rounded-[22px] p-3 text-center text-[1.15rem] leading-tight font-extrabold ${learned ? "bg-green text-white" : "bg-mitti/90"}`}>
              {t(learned ? "ownTaught" : inView ? "ownTeachIntro" : "stepBack")}
            </p>
          </>
        )}
      </div>
      {learned ? (
        <>
          <button type="button" onClick={() => onSave(taught(signal, peaks))} className={main} data-testid="own-save">
            {t("ownSave")}
          </button>
          <button type="button" onClick={() => setPeaks([])} className={plain}>
            {t("ownAgain")}
          </button>
        </>
      ) : (
        !watching && (
          <button type="button" onClick={begin} disabled={loading} className={main} data-testid="own-camera">
            {t(loading ? (camera === "starting" ? "cameraStarting" : "loadingTracker") : problem ? "tryAgain" : "turnOnCamera")}
          </button>
        )
      )}
      <button type="button" onClick={onCancel} className={plain}>
        {t("cancel")}
      </button>
    </section>
  );
}

/** Stands for a timer, where there is no movement to show. */
export function Clock({ large }: { large?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={`mx-auto fill-none stroke-ink ${large ? "h-40" : "h-24 p-3"}`} strokeWidth="7" strokeLinecap="round">
      <circle cx="50" cy="56" r="34" className="fill-white" />
      <path d="M50 56V36M50 56l13 9" className="stroke-clay" />
      <path d="M42 10h16M50 10v11" />
    </svg>
  );
}
