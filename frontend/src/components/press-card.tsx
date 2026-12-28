"use client";

import { useEffect, useRef, useState } from "react";
import { canCall, sendQuote } from "@/lib/api";
import { totalClean, type Match } from "@/match/history";
import { pressFacts, pressQuestions, withTurn, type Turn } from "@/match/press";
import { LiveCall } from "@/match/live-call";
import { deviceId, useEntry } from "@/match/use-tournament";
import { useLanguage } from "./language-provider";
import { Turns } from "./turns";

type Change = { quote?: string; hurt?: true; inPaper?: boolean };

/**
 * After a match: a reporter with three questions, by voice or in writing. Never by itself, and never after pain.
 * Without `onChange` nothing is saved, as after the sample match.
 */
export function PressCard({ match, onChange, onOpen }: { match: Match; onChange?: (change: Change) => void; onOpen?: () => void }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [mine, setMine] = useState<Change>({});
  // Asked ahead of the tap. It also wakes up the free server.
  const [live, setLive] = useState(false);
  useEffect(() => {
    const request = new AbortController();
    canCall("press", request.signal).then((can) => !request.signal.aborted && setLive(can));
    return () => request.abort();
  }, []);

  function change(next: Change) {
    setMine({ ...mine, ...next });
    onChange?.(next);
  }
  const { quote, hurt } = onChange ? match : mine;
  if (hurt && !open) return null;
  return (
    <>
      {quote ? (
        <section className="shrink-0" data-testid="press-quote">
          <Clipping quote={quote} clean={totalClean(match)} />
          <div className="mt-2 flex items-center gap-3 pl-1 leading-tight">
            <p className="min-w-0 flex-1 text-sm text-muted">{t(onChange ? "pressOnCard" : "pressSample")}</p>
            <button type="button" disabled={!!match.inPaper} onClick={() => change({ quote: undefined })} className="press min-h-11 shrink-0 rounded-[14px] px-3 font-extrabold text-clay disabled:opacity-40">
              {t("undo")}
            </button>
          </div>
          {onChange && <ForThePaper quote={quote} given={!!match.inPaper} onChange={(inPaper) => change({ inPaper })} />}
        </section>
      ) : (
        <button
          type="button"
          data-testid="press-open"
          onClick={() => {
            onOpen?.();
            setOpen(true);
          }}
          className="press flex shrink-0 items-center gap-3 overflow-hidden rounded-[22px] bg-ink pl-[18px] text-left text-white"
        >
          <span className="min-w-0 flex-1 py-4">
            <span className="block text-[1.3rem] leading-tight font-extrabold">{t("pressFace")}</span>
            <span className="mt-1 block leading-snug">{t("pressOffer")}</span>
          </span>
          <Microphones className="h-24 w-28 shrink-0 self-end" />
        </button>
      )}
      {open && <PressRoom match={match} live={live} saved={!!onChange} onChange={change} onClose={() => setOpen(false)} />}
    </>
  );
}

type View =
  | { step: "notice" }
  | { step: "calling" }
  | { step: "talking" }
  | { step: "picking" }
  | { step: "writing"; at: number; failed: boolean }
  | { step: "headline"; lines: string[]; at: number }
  | { step: "pain" };

const main = "press min-h-15 w-full rounded-[20px] px-4 py-2 text-[1.2rem] leading-tight font-extrabold text-white disabled:bg-muted";
const plain = "press min-h-13 w-full min-w-0 rounded-[18px] border border-line bg-sand px-3 py-2 text-[1.05rem] leading-tight font-bold";

function PressRoom({
  match,
  live,
  saved,
  onChange,
  onClose,
}: {
  match: Match;
  live: boolean;
  saved: boolean;
  onChange: (change: Change) => void;
  onClose: () => void;
}) {
  const { language, t } = useLanguage();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const callRef = useRef<LiveCall | null>(null);
  const [view, setView] = useState<View>(live ? { step: "notice" } : { step: "writing", at: 0, failed: false });
  const [turns, setTurns] = useState<Turn[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [left, setLeft] = useState(0);

  useEffect(() => {
    dialogRef.current?.showModal();
    return () => callRef.current?.close();
  }, []);

  const talking = view.step === "talking";
  useEffect(() => {
    if (!talking) return;
    const timer = setInterval(() => setLeft((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => clearInterval(timer);
  }, [talking]);

  function talk() {
    setView({ step: "calling" });
    callRef.current = new LiveCall("press", language, pressFacts(match), {
      onStart: (seconds) => {
        setLeft(seconds);
        setView({ step: "talking" });
      },
      onTurn: (at, turn) => setTurns((all) => withTurn(all, at, turn)),
      onSpeaking: setSpeaking,
      onOver: () => setView({ step: "picking" }),
      onEnd: (why, lines) => {
        setSpeaking(false);
        if (why === "pain") {
          onChange({ hurt: true });
          setView({ step: "pain" });
        } else if (why === "done") setView({ step: "headline", lines, at: 0 });
        else {
          setTurns([]);
          setView({ step: "writing", at: 0, failed: true });
        }
      },
    });
  }

  function leave() {
    callRef.current?.close();
    onClose();
  }

  const { mistake } = pressFacts(match);
  const questions = pressQuestions(!!mistake);
  const question = view.step === "writing" ? questions[view.at] : null;
  const asked = question ? t(question.ask, { check: mistake ? t(mistake) : "" }) : "";

  function answer(text: string) {
    if (view.step !== "writing") return;
    const said: Turn[] = [...turns, { who: "agent", text: asked }, { who: "you", text }];
    setTurns(said);
    if (view.at + 1 < questions.length) setView({ ...view, at: view.at + 1 });
    // The last answer is a message to the rival, which makes the best headline.
    else setView({ step: "headline", lines: said.filter(({ who }) => who === "you").map((turn) => turn.text).reverse(), at: 0 });
  }

  const headline = view.step === "headline" ? view.lines[view.at] : undefined;
  const status =
    view.step === "calling" ? t("pressCalling") : view.step === "picking" ? t("pressPicking") : talking ? t(speaking ? "pressSpeaking" : "pressYourTurn") : "";
  const shown: Turn[] = question ? [...turns, { who: "agent", text: view.step === "writing" && view.at === 0 ? `${t("pressHello")} ${asked}` : asked }] : turns;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="press-title"
      onCancel={(event) => {
        event.preventDefault();
        leave();
      }}
      className="mx-auto h-dvh max-h-none w-full max-w-[480px] overflow-hidden bg-mitti text-ink backdrop:bg-ink/60"
    >
      <div className="flex h-full flex-col">
        <header className="relative shrink-0 rounded-b-[34px] bg-ink px-4 pt-5 text-white">
          <div aria-hidden className="rays absolute inset-0 rounded-b-[34px]" />
          <div className="relative flex items-start gap-3">
            <h1 id="press-title" className="headline min-w-0 flex-1 text-[2.3rem]">
              {t("pressTitle")}
            </h1>
            {talking ? (
              <p className="shrink-0 rounded-[10px] bg-clay px-3 py-1.5 font-extrabold tabular-nums">{t("nSeconds", { n: left })}</p>
            ) : (
              <button type="button" onClick={leave} aria-label={t("close")} className="press grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-white/15">
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden className="fill-none stroke-white" strokeWidth="3" strokeLinecap="round">
                  <path d="M5 5l14 14M19 5L5 19" />
                </svg>
              </button>
            )}
          </div>
          <Microphones live={talking && !speaking} className="relative mx-auto h-28 w-40" />
        </header>

        <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {view.step === "notice" && (
            <>
              <div className="my-auto">
                <p className="text-[1.5rem] leading-snug font-extrabold">{t("pressOffer")}</p>
                <p className="mt-3 leading-snug">{t("pressNotice")}</p>
              </div>
              <button type="button" onClick={talk} data-testid="press-talk" className={`${main} bg-green`}>
                {t("pressTalk")}
              </button>
              <button type="button" onClick={() => setView({ step: "writing", at: 0, failed: false })} className={plain}>
                {t("pressTap")}
              </button>
            </>
          )}

          {(view.step === "calling" || talking || view.step === "picking" || question) && (
            <>
              {view.step === "writing" && view.failed && <p className="rounded-[18px] bg-sand px-4 py-3 leading-snug font-bold">{t("pressNoCall")}</p>}
              <Turns turns={shown} agent={t("pressReporter")} />
              {status && (
                <p role="status" className="text-center text-[1.2rem] leading-snug font-extrabold">
                  {status}
                </p>
              )}
              {question && (
                <div className="flex shrink-0 flex-col gap-2.5">
                  {question.answers.map((key) => (
                    <button key={key} type="button" onClick={() => answer(t(key))} data-testid="press-answer" className={plain}>
                      {t(key)}
                    </button>
                  ))}
                </div>
              )}
              {talking && (
                <button type="button" onClick={() => callRef.current?.end()} data-testid="press-end" className={`${main} shrink-0 bg-clay`}>
                  {t("pressEnd")}
                </button>
              )}
            </>
          )}

          {view.step === "headline" && (
            <>
              <p className="text-[1.15rem] leading-snug font-bold">{t(headline ? "pressThanks" : "pressNoLine")}</p>
              {headline ? (
                <>
                  <div className="my-auto" aria-live="polite">
                    <h2 className="mb-2 font-extrabold text-clay">{t("pressHeadline")}</h2>
                    <Clipping key={headline} quote={headline} clean={totalClean(match)} />
                    {!saved && <p className="mt-3 text-sm leading-snug text-muted">{t("pressSample")}</p>}
                  </div>
                  <button
                    type="button"
                    data-testid="press-use"
                    onClick={() => {
                      onChange({ quote: headline });
                      leave();
                    }}
                    className={`${main} shrink-0 bg-green`}
                  >
                    {t("pressUse")}
                  </button>
                  <div className="flex shrink-0 gap-2.5">
                    {view.lines.length > 1 && (
                      <button type="button" onClick={() => setView({ ...view, at: (view.at + 1) % view.lines.length })} className={plain}>
                        {t("pressAnother")}
                      </button>
                    )}
                    <button type="button" onClick={leave} className={plain}>
                      {t("pressDrop")}
                    </button>
                  </div>
                </>
              ) : (
                <button type="button" onClick={leave} className={`${main} mt-auto shrink-0 bg-green`}>
                  {t("close")}
                </button>
              )}
            </>
          )}

          {view.step === "pain" && (
            <>
              <p role="alert" className="my-auto rounded-[22px] bg-clay px-[18px] py-4 text-[1.35rem] leading-[1.35] font-extrabold text-white">
                {t("stopAdvice")}
              </p>
              <button type="button" onClick={leave} className={`${main} shrink-0 bg-green`}>
                {t("close")}
              </button>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}

/** A second question, apart from the share card: may the morning paper print this line? Only for players in the tournament. */
function ForThePaper({ quote, given, onChange }: { quote: string; given: boolean; onChange: (given: boolean) => void }) {
  const { t } = useLanguage();
  const entry = useEntry();
  const [state, setState] = useState<"ready" | "sending" | "failed">("ready");
  const device = deviceId();
  if (!entry || !device) return null;

  async function send() {
    setState("sending");
    try {
      await sendQuote(device!, given ? null : quote);
      onChange(!given);
      setState("ready");
    } catch {
      setState("failed");
    }
  }
  return (
    <div className="mt-2 rounded-[18px] border border-line px-4 py-3" data-testid="paper-ask">
      <p className="leading-snug">{t(given ? "paperIn" : "paperAsk")}</p>
      <button type="button" disabled={state === "sending"} onClick={send} className={`${plain} mt-2.5 disabled:opacity-60`}>
        {t(given ? "paperBack" : "paperPrint")}
      </button>
      {state === "failed" && (
        <p role="alert" className="mt-2 text-sm leading-snug font-bold text-clay">
          {t("paperFailed")}
        </p>
      )}
    </div>
  );
}

/** The headline as it would look cut out of a newspaper. */
function Clipping({ quote, clean }: { quote: string; clean: number }) {
  const { t } = useLanguage();
  return (
    <figure className="rise -rotate-1 bg-white px-5 pt-3 pb-4 shadow-[0_3px_0_var(--color-line)]">
      <figcaption className="flex justify-between gap-3 border-b-2 border-ink pb-1.5 text-sm leading-tight font-bold">
        <span>Akhada Live</span>
        <span>{t("cleanReps", { n: clean })}</span>
      </figcaption>
      <blockquote className="mt-3 text-[1.9rem] leading-[1.2] font-extrabold">“{quote}”</blockquote>
    </figure>
  );
}

const MICS = [
  { x: 62, tilt: -27, cube: "fill-marigold" },
  { x: 98, tilt: 27, cube: "fill-green" },
  { x: 80, tilt: 0, cube: "fill-clay" },
];

/** A bunch of reporters' microphones. They lean in when it is the player's turn. */
function Microphones({ live = false, className }: { live?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 160 112" aria-hidden className={className}>
      {MICS.map(({ x, tilt, cube }) => (
        <g key={x} transform={`rotate(${tilt} ${x} 112)`}>
          <g className={live ? "pop" : undefined} style={{ transformOrigin: `${x}px 112px` }}>
            <path d={`M${x} 60V124`} className="stroke-bar" strokeWidth="9" strokeLinecap="round" />
            <rect x={x - 14} y="56" width="28" height="22" rx="4" className={cube} />
            <circle cx={x} cy="38" r="17" className="fill-sand" />
            <path d={`M${x - 16} 34h32M${x - 16} 42h32M${x} 22v32`} className="stroke-bar" strokeWidth="2" />
          </g>
        </g>
      ))}
    </svg>
  );
}
