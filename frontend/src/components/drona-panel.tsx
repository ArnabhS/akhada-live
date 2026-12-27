"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { askDrona, hear, type Decision } from "@/lib/api";
import { webLanguage } from "@/lib/languages";
import { useRecorder } from "@/lib/use-recorder";
import { halfLeft, otherExercise, safeExercise, type Change, type Part } from "@/match/changes";
import { SORE, SORE_NAMES, painStep } from "@/match/pain";
import type { useCommentator } from "@/match/use-commentator";
import type { Check, Exercise } from "@/tracking/exercises";
import { isTimed } from "@/tracking/moves";
import { MicIcon } from "./ask-drona";
import { useLanguage } from "./language-provider";
import { useExerciseName } from "./use-exercise-name";

type Simple = "rest" | "pause" | "resume" | "end" | "nothing";
export type Choice = { [Action in Simple]: { action: Action } }[Simple] | Change;

/** The round the player is talking about, and how far along it is. */
export type Situation = { exercise: Exercise; rep: number; target: number; faults: Check[] };

export const BREAK_SECONDS = 30;
// The player may be far from the phone, so a change they asked for happens by itself.
const GO_SECONDS = 5;

type View =
  | { step: "listening" }
  | { step: "thinking"; heard: string }
  | { step: "answer"; heard: string; decision: Decision; spoken: boolean }
  | { step: "trouble"; message: "notHeard" | "micBlocked" | "dronaFailed" };

/** Talk to Drona: listens, shows what was heard and what will change, and speaks the answer. */
export function DronaPanel({
  now,
  full,
  commentator,
  onChoose,
}: {
  now: Situation;
  /** No more rounds fit in this match. */
  full: boolean;
  commentator: Pick<ReturnType<typeof useCommentator>, "reply" | "stop" | "speaking">;
  /** `hurt` is true if the player spoke of pain. */
  onChoose: (choice: Choice, hurt: boolean) => void;
}) {
  const { language, t } = useLanguage();
  const nameOf = useExerciseName();
  const timed = isTimed(now.exercise);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const requestRef = useRef<AbortController | null>(null);
  const lastHeardRef = useRef<string>(undefined);
  const [view, setView] = useState<View>({ step: "listening" });
  const [goIn, setGoIn] = useState(GO_SECONDS);
  const recorder = useRecorder(understand);

  async function listen() {
    requestRef.current?.abort();
    commentator.stop();
    setView({ step: "listening" });
    if (!(await recorder.start())) setView({ step: "trouble", message: "micBlocked" });
  }

  async function understand(clip: Blob) {
    const request = new AbortController();
    requestRef.current = request;
    setView({ step: "thinking", heard: "" });
    try {
      const { id, text } = await hear(clip, request.signal);
      if (request.signal.aborted) return;
      if (!text) return setView({ step: "trouble", message: "notHeard" });
      setView({ step: "thinking", heard: text });
      const decision = await askDrona({ heard: id, after: lastHeardRef.current, language, ...now }, request.signal);
      if (request.signal.aborted) return;
      lastHeardRef.current = id;
      setGoIn(GO_SECONDS);
      setView({ step: "answer", heard: text, decision, spoken: false });
      await commentator.reply(decision, true);
      if (!request.signal.aborted) setView({ step: "answer", heard: text, decision, spoken: true });
    } catch {
      if (!request.signal.aborted) setView({ step: "trouble", message: "dronaFailed" });
    }
  }

  function choose(choice: Choice) {
    requestRef.current?.abort();
    recorder.cancel();
    onChoose(choice, decision?.action === "pain");
  }

  /** The same questions and advice as for spoken pain, without needing the network. */
  function hurts(part: Part = "other", howBad?: "mild" | "strong") {
    requestRef.current?.abort();
    recorder.cancel();
    commentator.stop();
    const step = painStep(part, howBad);
    const exercise = safeExercise(part);
    const text = {
      where: t("painWhere"),
      howMuch: t("painHowMuch"),
      spare: t("painSpare", { name: exercise ? t(exercise) : "" }),
      strong: t("painStrong"),
      stop: t("stopAdvice"),
      urgent: t("painUrgent"),
    }[step];
    setView({ step: "answer", heard: "", decision: { action: "pain", part, step, id: "", text, language }, spoken: true });
  }

  const listenFirst = useEffectEvent(listen);
  useEffect(() => {
    dialogRef.current?.showModal();
    const timer = setTimeout(() => void listenFirst(), 0);
    return () => {
      clearTimeout(timer);
      requestRef.current?.abort();
    };
  }, []);

  const decision = view.step === "answer" ? view.decision : null;
  const change = decision ? toChoice(decision, full, now.exercise) : null;
  // Ending the match, and anything about pain, always waits for a tap.
  const goes = !!change && change.action !== "end";
  const counting = goes && view.step === "answer" && view.spoken && !commentator.speaking;
  const countDown = useEffectEvent(() => {
    if (goIn > 1) setGoIn(goIn - 1);
    else if (change) choose(change);
  });
  useEffect(() => {
    if (!counting) return;
    const timer = setInterval(countDown, 1000);
    return () => clearInterval(timer);
  }, [counting]);

  const summary = (choice: Choice) => {
    switch (choice.action) {
      case "rest":
        return t("restFor", { n: BREAK_SECONDS });
      case "fewer_reps":
        return t(timed ? "roundSeconds" : "roundReps", { n: choice.reps });
      case "swap":
        return t("switchTo", { name: nameOf(choice.exercise) });
      case "add":
        return t("oneMore", { name: nameOf(choice.exercise) });
      case "pause":
        return t("pauseMatch");
      case "end":
        return t("finishMatch");
      default:
        return t("carryOn");
    }
  };

  const main = "press min-h-15 w-full rounded-[20px] px-4 py-2 text-[1.2rem] leading-tight font-extrabold text-white";
  const plain = "press min-h-13 w-full min-w-0 rounded-[18px] border border-line bg-sand px-3 py-2 text-[1.05rem] leading-tight font-bold";
  const pain = decision?.action === "pain" ? decision : null;
  const safe = pain && pain.step !== "strong" ? safeExercise(pain.part) : null;
  const asking = pain?.step === "where" || pain?.step === "howMuch";
  const heard = view.step === "thinking" || view.step === "answer" ? view.heard : "";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="drona-title"
      onCancel={(event) => {
        event.preventDefault();
        // Pain is not something to dismiss by accident.
        if (decision?.action !== "pain") choose({ action: "nothing" });
      }}
      className="mx-auto h-dvh max-h-none w-full max-w-[480px] bg-mitti text-ink backdrop:bg-ink/60"
    >
      <div className="flex min-h-full flex-col gap-3.5 px-4 pt-5 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <h1 id="drona-title" className="headline text-[2.3rem]">
          {t(decision ? "dronaSays" : "askDrona")}
        </h1>

        {heard && (
          <div className="self-end rounded-[22px] rounded-br-md bg-sand px-4 py-3 text-right">
            <p className="text-[0.82rem] font-bold text-muted">{t("youSaid")}</p>
            <p className="text-[1.15rem] leading-snug font-bold break-words">{heard}</p>
          </div>
        )}

        <div className="flex flex-1 flex-col justify-center gap-3" aria-live="polite">
          {view.step === "listening" && (
            <div className="flex flex-col items-center gap-3 text-center">
              <span className={`grid h-28 w-28 place-items-center rounded-full text-white ${recorder.recording ? "listening bg-clay" : "bg-muted"}`}>
                <MicIcon size={52} />
              </span>
              <p className="text-[1.7rem] leading-tight font-extrabold">{t(recorder.recording ? "dronaListening" : "micStarting")}</p>
              <p className="leading-snug font-medium">{t("sayLike")}</p>
            </div>
          )}
          {view.step === "thinking" && <p className="text-center text-[1.4rem] leading-snug font-extrabold">{t("dronaThinking")}</p>}
          {view.step === "trouble" && (
            <p role="alert" className="text-center text-[1.3rem] leading-snug font-extrabold">
              {t(view.message)}
            </p>
          )}
          {decision && (
            <p
              lang={webLanguage(decision.language ?? language)}
              className={`rounded-[22px] rounded-bl-md px-[18px] py-4 text-[1.35rem] leading-[1.35] font-extrabold ${
                decision.action === "pain" ? "bg-clay text-white" : "bg-white"
              }`}
            >
              {decision.action === "add" && full ? t("matchFull") : decision.text}
            </p>
          )}
        </div>

        {pain ? (
          <>
            {asking && (
              <>
                <PainAnswers part={pain.step === "where" ? null : pain.part} className={plain} onAnswer={hurts} />
                <button type="button" onClick={listen} className={`${main} bg-green`}>
                  {t("replyToDrona")}
                </button>
              </>
            )}
            {safe && !asking && (
              <button
                type="button"
                onClick={() => choose({ action: "avoid", part: pain.part })}
                className={pain.step === "spare" ? `${main} bg-green` : `${plain} order-1`}
              >
                {t("switchTo", { name: t(safe) })}
              </button>
            )}
            <button type="button" onClick={() => choose({ action: "end" })} className={asking || pain.step === "spare" ? plain : `${main} bg-green`}>
              {t("finishMatch")}
            </button>
            <div className="order-2 flex gap-2.5">
              {!asking && (
                <button type="button" onClick={listen} className={plain}>
                  {t("sayAgain")}
                </button>
              )}
              <button type="button" onClick={() => choose({ action: "nothing" })} className={plain}>
                {t("iAmFine")}
              </button>
            </div>
          </>
        ) : change ? (
          <>
            <button type="button" onClick={() => choose(change)} className={`${main} bg-green`} data-testid="drona-go">
              {summary(change)}
              {goes && ` (${goIn})`}
            </button>
            <div className="flex gap-2.5">
              <button type="button" onClick={listen} className={plain}>
                {t(change.action === "nothing" ? "replyToDrona" : "sayAgain")}
              </button>
              {change.action !== "nothing" && (
                <button type="button" onClick={() => choose({ action: "nothing" })} className={plain}>
                  {t("goBack")}
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            {view.step === "listening" && (
              <button type="button" onClick={recorder.stop} disabled={!recorder.recording} className={`${main} bg-green disabled:bg-muted`}>
                {t("doneTalking")}
              </button>
            )}
            {view.step === "trouble" && (
              <button type="button" onClick={listen} className={`${main} bg-green`}>
                {t("sayAgain")}
              </button>
            )}
            {/* Everything urgent also works without the microphone. */}
            <p className="text-sm font-bold text-muted">{t("tapInstead")}</p>
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" onClick={() => hurts()} className={`${plain} text-clay`}>
                {t("somethingHurts")}
              </button>
              <button type="button" onClick={() => choose({ action: "rest" })} className={plain}>
                {t("rest")}
              </button>
              <button
                type="button"
                disabled={now.target - now.rep < 2}
                onClick={() => choose({ action: "fewer_reps", reps: halfLeft(now.rep, now.target) })}
                className={`${plain} disabled:text-muted`}
              >
                {t(timed ? "shorter" : "fewerReps")}
              </button>
              <button
                type="button"
                disabled={full}
                onClick={() => choose({ action: "swap", exercise: otherExercise(now.exercise) })}
                className={`${plain} disabled:text-muted`}
              >
                {t("changeExercise")}
              </button>
            </div>
            <button type="button" onClick={() => choose({ action: "nothing" })} className={plain}>
              {t("goBack")}
            </button>
            <p className="text-center text-[0.82rem] leading-snug text-muted">{t("voicePrivacy")}</p>
          </>
        )}
      </div>
    </dialog>
  );
}

/** Buttons for where it hurts, or for how much once the part is known. */
function PainAnswers({
  part,
  className,
  onAnswer,
}: {
  part: Part | null;
  className: string;
  onAnswer: (part: Part, howBad?: "mild" | "strong") => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {part ? (
        <>
          <button type="button" onClick={() => onAnswer(part, "mild")} className={className}>
            {t("painLittle")}
          </button>
          <button type="button" onClick={() => onAnswer(part, "strong")} className={className}>
            {t("painLot")}
          </button>
        </>
      ) : (
        SORE.map((sore) => (
          <button key={sore} type="button" onClick={() => onAnswer(sore)} className={className}>
            {t(SORE_NAMES[sore])}
          </button>
        ))
      )}
    </div>
  );
}

function toChoice(decision: Decision, full: boolean, current: Exercise): Choice | null {
  switch (decision.action) {
    case "pain":
      return null;
    case "answer":
      return { action: "nothing" };
    case "fewer_reps":
      return { action: "fewer_reps", reps: decision.reps };
    case "swap":
    case "add":
      return full ? { action: "nothing" } : { action: decision.action, exercise: decision.exercise === "own" ? current : decision.exercise };
    default:
      return { action: decision.action };
  }
}
