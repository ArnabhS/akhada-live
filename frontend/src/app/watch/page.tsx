"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { MicIcon } from "@/components/ask-drona";
import { Athlete } from "@/components/athlete";
import { Cheers } from "@/components/cheers";
import { CommentaryCard } from "@/components/commentary-card";
import { FriendFigure } from "@/components/friend-figure";
import { LanguagePicker, LanguageRow } from "@/components/language-picker";
import { useLanguage } from "@/components/language-provider";
import { Logo } from "@/components/logo";
import { PageTitle } from "@/components/top-bar";
import { ApiError, sendCheer } from "@/lib/api";
import { clap, unlockClap } from "@/lib/clap";
import { useRecorder } from "@/lib/use-recorder";
import { COMBO_AT } from "@/match/combo";
import { CHEER_SECONDS, FANS, TAPS, VOICES_EACH, type Fan } from "@/match/stadium";
import { useCheers } from "@/match/use-cheers";
import { useCommentator } from "@/match/use-commentator";
import { useWatch } from "@/match/use-watch";
import { BUILT_IN, isLibrary, type BuiltIn } from "@/tracking/exercises";
import { isTimed, onFloor } from "@/tracking/moves";

const TAP_MS = 1500;
const main = "press flex min-h-15 w-full shrink-0 items-center justify-center gap-2.5 rounded-[20px] px-4 py-2 text-center text-[1.2rem] leading-tight font-extrabold text-white disabled:bg-muted";

export default function WatchPage() {
  return (
    <Suspense>
      <Stands />
    </Suspense>
  );
}

type CheerNote = "cheerSent" | "cheerWait" | "cheerRude" | "cheerFailed" | "notHeard" | "micBlocked";

/** `/watch?room=…`: a friend's match as a moving figure, called in the viewer's own language, with ways to cheer. */
function Stands() {
  const { language, t } = useLanguage();
  const code = useSearchParams().get("room");
  const [who, setWho] = useState<Fan>("friend");
  const [seated, setSeated] = useState(false);
  const [resting, setResting] = useState(false);
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState<CheerNote | null>(null);
  const [voices, setVoices] = useState(0);
  const requestRef = useRef<AbortController | null>(null);
  const { cheers, add } = useCheers();

  const watch = useWatch({
    room: seated ? code : null,
    language,
    who,
    onKey: (key) => !recorder.recording && void commentator.playKey(key),
    onLine: (line) => !recorder.recording && void commentator.reply(line),
    onCheer: (cheer) => {
      add(cheer);
      if (!recorder.recording) clap();
    },
  });
  const { show } = watch;
  const exercise = show && isLibrary(show.exercise) ? show.exercise : null;
  const commentator = useCommentator(language, exercise ? [exercise] : []);
  const recorder = useRecorder(cheerWith, { seconds: CHEER_SECONDS });

  useEffect(() => () => requestRef.current?.abort(), []);

  async function cheerWith(clip: Blob) {
    if (!code || !watch.fan) return;
    const request = new AbortController();
    requestRef.current = request;
    setSending(true);
    try {
      const { text } = await sendCheer(clip, code, watch.fan, request.signal);
      if (request.signal.aborted) return;
      setNote(text ? "cheerSent" : "notHeard");
      if (text) setVoices((n) => n + 1);
    } catch (error) {
      if (request.signal.aborted) return;
      const reason = error instanceof ApiError ? error.message : "";
      if (reason === "enough") setVoices(VOICES_EACH);
      setNote(reason === "rude" ? "cheerRude" : reason === "wait" ? "cheerWait" : reason === "enough" ? null : "cheerFailed");
      // A cheer that was refused still used one up.
      if (reason === "rude") setVoices((n) => n + 1);
    }
    setSending(false);
  }
  async function speak() {
    if (recorder.recording) return recorder.stop();
    setNote(null);
    commentator.stop();
    if (!(await recorder.start())) setNote("micBlocked");
  }

  if (!seated || !code) {
    return (
      <div className="flex flex-1 flex-col gap-3.5 pb-4">
        <PageTitle title={t("watchTitle")} note={t(code ? "watchIntro" : "watchGone")} />
        <div className="ground grid min-h-32 flex-1 place-items-center rounded-[28px] p-4">
          <Logo swing className="h-28 w-28" />
        </div>
        {code && (
          <>
            <LanguageRow />
            <div role="group" aria-labelledby="who">
              <h2 id="who" className="font-extrabold">
                {t("watchWho")}
              </h2>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {FANS.map((fan) => (
                  <button
                    key={fan}
                    type="button"
                    aria-pressed={fan === who}
                    onClick={() => setWho(fan)}
                    className={`min-h-11 rounded-[16px] px-3 py-1.5 leading-tight font-bold ${fan === who ? "bg-green text-white" : "bg-sand"}`}
                  >
                    {t(`who_${fan}`)}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              data-testid="sit"
              onClick={() => {
                commentator.unlock();
                unlockClap();
                setSeated(true);
              }}
              className={`${main} bg-clay`}
            >
              {t("watchStart")}
            </button>
            <p className="text-center text-[0.82rem] leading-snug text-muted">{t("watchPrivacy")}</p>
          </>
        )}
      </div>
    );
  }

  const over = watch.end !== null || show?.phase === "done";
  if (watch.end && !show) return <Closed text={t(watch.end === "full" ? "watchFull" : "watchGone")} />;

  const name = !show ? "" : exercise ? t(exercise) : t("ownExercise");
  const timed = !!exercise && isTimed(exercise);
  const lying = !!exercise && onFloor(exercise);
  const built: BuiltIn = lying ? "pushups" : (BUILT_IN.find((item) => item === exercise) ?? "squats");
  const moving = show?.phase === "playing" || show?.phase === "practice" || show?.phase === "paused";
  // While nobody is being tracked there is no figure to follow, so show how the exercise goes.
  const followed = moving && !timed;
  const message = !watch.online
    ? "reconnecting"
    : !watch.playerOnline
      ? "watchOffline"
      : !show || show.phase === "ready"
        ? "watchWaiting"
        : show.phase === "demo"
          ? "watchFirst"
          : show.phase === "practice"
            ? "notCounted"
            : show.phase === "rest"
              ? "rest"
              : show.phase === "paused"
                ? "countPaused"
                : null;

  return (
    <div className="flex flex-1 flex-col gap-3 pt-4 pb-3">
      <header className="flex items-center gap-2.5">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl leading-tight font-extrabold break-words uppercase">{name || t("watchTitle")}</h1>
          <p className="text-[0.82rem] leading-tight text-muted">
            {show && `${t("round", { n: show.round, total: show.rounds })}, `}
            {t("watching", { n: watch.watching })}
          </p>
        </div>
        <LanguagePicker />
      </header>

      <div className="ground relative min-h-64 flex-1 overflow-hidden rounded-[28px]">
        {followed ? (
          <FriendFigure exercise={built} figure={watch.figure} label={name} />
        ) : (
          <div className={`absolute inset-0 grid place-items-center p-4 ${message ? "pb-18" : ""}`}>
            {exercise && !over ? <Athlete exercise={exercise} className="h-full max-h-64 w-full" /> : <Logo swing className="h-28 w-28" />}
          </div>
        )}
        {show && show.phase !== "ready" && !over && (
          <div className="absolute top-3 left-3 rounded-[22px] bg-mitti/85 px-4 pt-2.5 pb-2">
            <p key={show.clean} data-testid="watch-clean" className={`score text-[4.6rem] text-green tabular-nums ${show.clean && !timed ? "rep-landed" : ""}`}>
              {timed ? Math.max(0, show.target - Math.max(0, show.held)) : show.clean}
            </p>
            <p className="text-[0.95rem] leading-tight">{t(timed ? "secondsLeft" : "cleanRepsLabel")}</p>
          </div>
        )}
        {show && show.combo > 1 && !over && (
          <div className={`absolute top-3 right-3 rounded-2xl px-3.5 py-2 text-center ${show.combo >= COMBO_AT ? "pop bg-clay text-white" : "bg-sand"}`}>
            <p className="text-2xl leading-none font-extrabold">x{show.combo >= COMBO_AT ? 2 : 1}</p>
            <p className="mt-0.5 text-xs font-bold">{t("inARow", { n: show.combo })}</p>
          </div>
        )}
        {message && !over && (
          <p role="status" className="absolute inset-x-3 bottom-3 rounded-[18px] bg-white px-4 py-2.5 text-center text-[1.1rem] leading-tight font-extrabold">
            {t(message)}
          </p>
        )}
        {over && (
          <div data-testid="watch-over" className="ground absolute inset-0 flex flex-col items-center justify-center gap-2 p-5 text-center">
            <p className="score text-[7rem] text-green">{show?.clean ?? 0}</p>
            <p className="text-[1.05rem]">{t("cleanRepsLabel")}</p>
            <p className="mt-2 text-[1.5rem] leading-snug font-extrabold">{t("watchOver")}</p>
          </div>
        )}
        <Cheers cheers={cheers} className={`absolute right-3 max-w-[75%] ${message && !over ? "bottom-18" : "bottom-3"}`} />
      </div>

      <CommentaryCard
        line={commentator.line}
        failed={commentator.failed}
        speaking={commentator.speaking}
        muted={commentator.muted}
        onToggleMuted={commentator.toggleMuted}
      />

      {over ? (
        <Link href="/today" className={`${main} bg-clay`}>
          {t("watchPlay")}
        </Link>
      ) : (
        <>
          <div className="grid shrink-0 grid-cols-3 gap-2">
            {TAPS.map((tap) => (
              <button
                key={tap}
                type="button"
                data-testid={`tap-${tap}`}
                disabled={resting || !watch.online}
                onClick={() => {
                  unlockClap();
                  watch.tap(tap);
                  setResting(true);
                  setTimeout(() => setResting(false), TAP_MS);
                }}
                className="press min-h-13 rounded-[18px] border border-line bg-sand px-1.5 py-1 leading-tight font-extrabold disabled:text-muted"
              >
                {t(`cheer_${tap}`)}
              </button>
            ))}
          </div>
          {voices < VOICES_EACH ? (
            <button type="button" onClick={speak} disabled={sending || !watch.fan || !watch.online} data-testid="speak-cheer" className={`${main} ${recorder.recording ? "listening bg-clay" : "bg-ink"}`}>
              <MicIcon />
              {t(sending ? "cheerSending" : recorder.recording ? "cheerListening" : "cheerTalk")}
            </button>
          ) : (
            <p className="text-center leading-snug text-muted">{t("cheerEnough")}</p>
          )}
          {note && (
            <p role="status" className="text-center leading-snug font-bold">
              {t(note)}
            </p>
          )}
        </>
      )}
    </div>
  );
}

function Closed({ text }: { text: string }) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-1 flex-col gap-3.5 pb-4">
      <PageTitle title={t("watchTitle")} />
      <div className="ground flex min-h-56 flex-1 flex-col items-center justify-center gap-4 rounded-[28px] p-5 text-center">
        <Logo swing className="h-28 w-28" />
        <p className="text-[1.5rem] leading-snug font-extrabold">{text}</p>
      </div>
      <Link href="/today" className={`${main} bg-clay`}>
        {t("watchPlay")}
      </Link>
    </div>
  );
}
