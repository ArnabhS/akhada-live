"use client";

import { Phone, PhoneOff } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { canCall } from "@/lib/api";
import { LiveCall } from "@/match/live-call";
import { withTurn, type Turn } from "@/match/press";
import { firstLine, ringFacts, type Ring } from "@/match/ring";
import { useNextRounds } from "@/match/use-diary";
import { updateMatch, useMatches } from "@/match/use-matches";
import { useRing } from "@/match/use-ring";
import { useLanguage } from "./language-provider";
import { Turns } from "./turns";
import { Face } from "./wrestler";

/** A server that is still asleep does not hold the call up: the rival then calls in writing. */
const ASK_MS = 4000;
/** After a win the player sees the score first. */
const SCORE_MS = 6000;

/**
 * A rival calls, inside the app: a banner to accept or decline. It covers the top of the page instead of moving it,
 * so "Start match" never jumps away from under a finger.
 */
export function RivalCall({ why }: { why: Ring["why"] }) {
  const [ring, done] = useRing(why);
  const [taken, setTaken] = useState<{ ring: Ring; live: boolean } | null>(null);
  if (taken) return <CallRoom {...taken} onClose={() => setTaken(null)} />;
  if (!ring) return null;
  return (
    <Incoming
      key={ring.rival.id}
      ring={ring}
      onAnswer={(live) => {
        done(ring);
        setTaken({ ring, live });
      }}
      onDecline={() => done(ring)}
    />
  );
}

function Incoming({ ring, onAnswer, onDecline }: { ring: Ring; onAnswer: (live: boolean) => void; onDecline: () => void }) {
  const { t } = useLanguage();
  const [live, setLive] = useState<boolean | null>(null);
  const [due, setDue] = useState(ring.why === "tease");
  const { id } = ring.rival;
  useEffect(() => {
    if (due) return;
    const wait = setTimeout(() => setDue(true), SCORE_MS);
    return () => clearTimeout(wait);
  }, [due]);
  useEffect(() => {
    const request = new AbortController();
    const late = setTimeout(() => setLive((known) => known ?? false), ASK_MS);
    canCall(id, request.signal).then((can) => !request.signal.aborted && setLive((known) => known ?? can));
    return () => {
      clearTimeout(late);
      request.abort();
    };
  }, [id]);

  // The notice about the voice has to be there before the call can be accepted.
  if (live === null || !due) return null;
  const button = "press flex min-h-13 min-w-0 flex-1 items-center justify-center gap-2 rounded-[18px] px-3 py-2 text-[1.1rem] leading-tight font-extrabold text-white";
  return (
    <section
      role="alert"
      data-testid="rival-ring"
      className="ring-down fixed inset-x-0 top-0 z-40 mx-auto max-h-dvh w-full max-w-[480px] overflow-y-auto rounded-b-[30px] bg-ink px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4 text-left text-white shadow-[0_10px_30px_rgb(43_22_8/0.35)]"
    >
      <div className="flex items-center gap-3.5">
        <span className="pop shrink-0">
          <Face name={id} className="h-18 w-18 border-[3px] border-white" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[1.6rem] leading-tight font-extrabold">{t(id)}</h2>
          <p className="mt-0.5 leading-snug">{t(ring.why === "excuse" ? "rivalExcuse" : "rivalOffer")}</p>
        </div>
      </div>
      {live && <p className="mt-3 text-sm leading-snug text-white/80">{t("rivalNotice", { name: t(id) })}</p>}
      <div className="mt-3.5 flex gap-2.5">
        <button type="button" data-testid="rival-decline" onClick={onDecline} className={`${button} bg-clay`}>
          <PhoneOff aria-hidden size={20} strokeWidth={2.6} className="shrink-0" />
          {t("decline")}
        </button>
        <button type="button" data-testid="rival-accept" onClick={() => onAnswer(live)} className={`${button} bg-green`}>
          <Phone aria-hidden size={20} strokeWidth={2.6} className="shrink-0" />
          {t("accept")}
        </button>
      </div>
    </section>
  );
}

type Step = "calling" | "talking" | "ending" | "writing" | "over" | "pain";

const main = "press flex min-h-15 w-full shrink-0 items-center justify-center rounded-[20px] px-4 py-2 text-center text-[1.2rem] leading-tight font-extrabold text-white";
const plain = "press min-h-13 w-full shrink-0 rounded-[18px] border border-line bg-sand px-3 py-2 text-[1.05rem] leading-tight font-bold";
const ANSWERS = ["rivalA1", "rivalA2", "rivalA3"] as const;

function CallRoom({ ring, live, onClose }: { ring: Ring; live: boolean; onClose: () => void }) {
  const { language, t } = useLanguage();
  const matches = useMatches();
  const [facts] = useState(ringFacts(ring.rival, useNextRounds(), matches));
  const { id } = ring.rival;
  const name = t(id);
  const opening: Turn[] = [{ who: "agent", text: `${t("rivalHello", { name })} ${t(firstLine(facts))}` }];
  const dialogRef = useRef<HTMLDialogElement>(null);
  const callRef = useRef<LiveCall | null>(null);
  const [step, setStep] = useState<Step>(live ? "calling" : "writing");
  const [failed, setFailed] = useState(false);
  const [turns, setTurns] = useState<Turn[]>(live ? [] : opening);
  const [speaking, setSpeaking] = useState(false);
  const [left, setLeft] = useState(0);

  // The tap on "Accept" has just opened this, so the browser still lets sound play.
  const start = useRef(() => {
    callRef.current = new LiveCall("rival", language, facts, {
      onStart: (seconds) => {
        setLeft(seconds);
        setStep("talking");
      },
      onTurn: (at, turn) => setTurns((all) => withTurn(all, at, turn)),
      onSpeaking: setSpeaking,
      onOver: () => setStep("ending"),
      onEnd: (why) => {
        setSpeaking(false);
        if (why === "pain") {
          // No drill and no other call after pain.
          if (matches[0]) updateMatch(matches[0].at, { hurt: true });
          setStep("pain");
        } else if (why === "done") setStep("over");
        else {
          setTurns(opening);
          setFailed(true);
          setStep("writing");
        }
      },
    });
  });
  useEffect(() => {
    dialogRef.current?.showModal();
    if (live) start.current();
    return () => callRef.current?.close();
  }, [live]);

  const talking = step === "talking";
  useEffect(() => {
    if (!talking) return;
    const timer = setInterval(() => setLeft((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => clearInterval(timer);
  }, [talking]);

  function leave() {
    callRef.current?.close();
    onClose();
  }
  const status = step === "calling" ? t("rivalCalling") : talking ? (speaking ? t("rivalTurn", { name }) : t("pressYourTurn")) : step === "over" ? t("rivalOver") : "";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="rival-name"
      onCancel={(event) => {
        event.preventDefault();
        leave();
      }}
      className="mx-auto h-dvh max-h-none w-full max-w-[480px] overflow-hidden bg-mitti text-left text-ink backdrop:bg-ink/60"
    >
      <div className="flex h-full flex-col">
        <header className="relative shrink-0 rounded-b-[34px] bg-ink px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-5 text-center text-white">
          <div aria-hidden className="rays absolute inset-0 rounded-b-[34px]" />
          <Face name={id} className={`relative mx-auto h-28 w-28 border-4 border-white ${speaking ? "listening" : ""}`} />
          <h1 id="rival-name" className="headline relative mt-2.5 text-[2.1rem]">
            {name}
          </h1>
          {talking && <p className="relative mt-1.5 font-bold tabular-nums">{t("nSeconds", { n: left })}</p>}
        </header>

        <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {step === "pain" ? (
            <p role="alert" className="my-auto rounded-[22px] bg-clay px-[18px] py-4 text-[1.35rem] leading-[1.35] font-extrabold text-white">
              {t("stopAdvice")}
            </p>
          ) : (
            <>
              {failed && step === "writing" && <p className="rounded-[18px] bg-sand px-4 py-3 leading-snug font-bold">{t("rivalNoCall", { name })}</p>}
              <Turns turns={turns} agent={name} />
              <p role="status" className="text-center text-[1.15rem] leading-snug font-extrabold empty:hidden">
                {status}
              </p>
            </>
          )}

          {step === "writing" &&
            ANSWERS.map((key) => (
              <button
                key={key}
                type="button"
                data-testid="rival-answer"
                onClick={() => {
                  setTurns([...turns, { who: "you", text: t(key) }, { who: "agent", text: t("rivalBye") }]);
                  setStep("over");
                }}
                className={plain}
              >
                {t(key)}
              </button>
            ))}
          {(step === "calling" || talking) && (
            <button type="button" data-testid="rival-end" onClick={() => (talking ? callRef.current?.end() : leave())} className={`${main} bg-clay`}>
              {t("rivalEnd")}
            </button>
          )}
          {step === "over" && (
            <Link href={`/match?vs=${id}`} data-testid="rival-fight" className={`${main} bg-green`}>
              {t("fight", { name })}
            </Link>
          )}
          {(step === "over" || step === "writing" || step === "pain") && (
            <button type="button" onClick={leave} className={plain}>
              {t("close")}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
