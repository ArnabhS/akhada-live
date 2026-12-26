"use client";

import { useEffect, useRef, useState } from "react";
import { writeDiaryNote } from "@/lib/api";
import { useRecorder } from "@/lib/use-recorder";
import { MAX_NOTE } from "@/match/diary";
import { removeNote, saveNote, skipNote, useLatestNote, useNotes, useSkipped } from "@/match/use-diary";
import { MicIcon } from "./ask-drona";
import { useLanguage } from "./language-provider";
import { NoteCard } from "./note-card";

// Sarvam Dictate takes up to 30 seconds. The recorder can run a moment over.
const NOTE_SECONDS = 29;
// People tap "Done" on their last word, and that word may be "hurts".
const TAIL_MS = 500;
const EARLIER = 5;

type View =
  | { step: "idle" }
  | { step: "starting" | "recording" | "writing" }
  | { step: "editing"; draft: string }
  | { step: "trouble"; message: "notHeard" | "micBlocked" | "diaryFailed" };

const main = "press flex min-h-13 min-w-0 flex-1 items-center justify-center gap-2 rounded-[18px] bg-green px-3 py-2 text-[1.05rem] leading-tight font-extrabold text-white disabled:bg-muted";
const plain = "press min-h-13 min-w-0 flex-1 rounded-[18px] border border-line bg-sand px-3 py-2 text-[1.05rem] leading-tight font-bold text-ink";

/** The note about the last match, spoken or typed, and the ones before it. `at` is that match. */
export function Diary({ at, formatDate }: { at: string; formatDate: (at: string) => string }) {
  const { t } = useLanguage();
  const notes = useNotes();
  const note = useLatestNote();
  const skipped = useSkipped() === at;
  const earlier = notes.filter((item) => item.at !== at).slice(0, EARLIER);
  const [view, setView] = useState<View>({ step: "idle" });
  const [left, setLeft] = useState(NOTE_SECONDS);
  const clipRef = useRef<Blob | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const recorder = useRecorder(write, { seconds: NOTE_SECONDS, endOnQuiet: false });

  useEffect(() => () => requestRef.current?.abort(), []);
  useEffect(() => {
    if (!recorder.recording) return;
    const started = Date.now();
    const timer = setInterval(() => setLeft(Math.max(0, NOTE_SECONDS - Math.floor((Date.now() - started) / 1000))), 250);
    return () => clearInterval(timer);
  }, [recorder.recording]);

  async function speak() {
    clipRef.current = null;
    setLeft(NOTE_SECONDS);
    setView({ step: "starting" });
    if (await recorder.start()) setView((now) => (now.step === "starting" ? { step: "recording" } : now));
    else setView({ step: "trouble", message: "micBlocked" });
  }

  function finish() {
    setView({ step: "writing" });
    setTimeout(recorder.stop, TAIL_MS);
  }

  async function write(clip: Blob) {
    clipRef.current = clip;
    const request = new AbortController();
    requestRef.current = request;
    setView({ step: "writing" });
    try {
      const { text, raw } = await writeDiaryNote(clip, request.signal);
      if (request.signal.aborted) return;
      clipRef.current = null;
      if (!text) return setView({ step: "trouble", message: "notHeard" });
      saveNote({ at, text, raw });
      setView({ step: "idle" });
    } catch {
      if (!request.signal.aborted) setView({ step: "trouble", message: "diaryFailed" });
    }
  }

  function save(draft: string) {
    const text = draft.trim();
    // An unchanged note keeps what Drona made of it.
    if (text && text !== note?.text) saveNote({ at, text });
    setView({ step: "idle" });
  }

  function cancel() {
    recorder.cancel();
    requestRef.current?.abort();
    setView({ step: "idle" });
  }

  const typeIt = (
    <button type="button" onClick={() => setView({ step: "editing", draft: note?.text ?? "" })} className={plain}>
      {t("diaryType")}
    </button>
  );

  return (
    <>
      {(!skipped || note) && (
        <NoteCard title={t("diaryTitle")}>
          <div aria-live="polite">
            {view.step === "editing" ? (
              <textarea
                autoFocus
                onFocus={({ target }) => target.setSelectionRange(target.value.length, target.value.length)}
                aria-label={t("diaryTitle")}
                value={view.draft}
                maxLength={MAX_NOTE}
                rows={4}
                onChange={(event) => setView({ step: "editing", draft: event.target.value })}
                className="mt-1 w-full resize-none rounded-[14px] border border-line bg-mitti px-3 py-2 text-[1.1rem] leading-snug font-medium"
              />
            ) : view.step === "recording" || view.step === "starting" ? (
              <p className="flex items-center gap-3">
                <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full text-white ${recorder.recording ? "listening bg-clay" : "bg-muted"}`}>
                  <MicIcon />
                </span>
                {recorder.recording ? (
                  <span aria-live="off" className="tabular-nums">{t("secondsLeft", { n: left })}</span>
                ) : (
                  t("micStarting")
                )}
              </p>
            ) : view.step === "writing" ? (
              <p>{t("diaryWriting")}</p>
            ) : view.step === "trouble" ? (
              <p role="alert">{t(view.message)}</p>
            ) : (
              <p data-testid="diary-note" className="break-words whitespace-pre-line">{note ? note.text : t("diaryAsk")}</p>
            )}
          </div>

          <div className="mt-3 flex gap-2.5">
            {view.step === "editing" ? (
              <>
                <button type="button" disabled={!view.draft.trim()} onClick={() => save(view.draft)} className={main}>
                  {t("save")}
                </button>
                <button type="button" onClick={cancel} className={plain}>
                  {t("cancel")}
                </button>
              </>
            ) : view.step === "recording" || view.step === "starting" ? (
              <>
                <button type="button" disabled={!recorder.recording} onClick={finish} className={main}>
                  {t("doneTalking")}
                </button>
                <button type="button" onClick={cancel} className={plain}>
                  {t("cancel")}
                </button>
              </>
            ) : view.step === "writing" ? (
              <button type="button" onClick={cancel} className={plain}>
                {t("cancel")}
              </button>
            ) : view.step === "trouble" ? (
              <>
                <button type="button" onClick={() => (clipRef.current ? write(clipRef.current) : speak())} className={main}>
                  {t("tryAgain")}
                </button>
                {typeIt}
              </>
            ) : note ? (
              <>
                <button type="button" onClick={() => setView({ step: "editing", draft: note.text })} className={plain}>
                  {t("edit")}
                </button>
                <button type="button" onClick={() => removeNote(at)} className={`${plain} text-clay`}>
                  {t("remove")}
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={speak} className={main}>
                  <MicIcon /> {t("diarySpeak")}
                </button>
                {typeIt}
              </>
            )}
          </div>
          {!note && view.step === "idle" && (
            <button type="button" onClick={() => skipNote(at)} className="press mt-1 min-h-11 w-full text-[1.05rem] font-bold text-muted">
              {t("skip")}
            </button>
          )}
          <p className="mt-2 text-[0.82rem] leading-snug font-medium text-muted">{t("diaryPrivacy")}</p>
        </NoteCard>
      )}

      {earlier.length > 0 && (
        <section className="rounded-[22px] border border-line px-4 py-3.5">
          <h2 className="font-extrabold">{t("earlierNotes")}</h2>
          <ul className="mt-1 divide-y divide-line">
            {earlier.map((item) => (
              <li key={item.at} className="flex items-start gap-3 py-2.5 leading-snug">
                <span className="shrink-0 text-sm text-muted">{formatDate(item.at)}</span>
                <span className="min-w-0 flex-1 break-words">{item.text}</span>
                <button type="button" onClick={() => removeNote(item.at)} className="press -my-2 min-h-11 shrink-0 font-bold text-clay">
                  {t("remove")}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
