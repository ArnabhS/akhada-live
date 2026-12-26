"use client";

import { otherExercise, safeExercise } from "@/match/changes";
import { isOpen, mustRest, type Advice, type Note } from "@/match/diary";
import { saveNote } from "@/match/use-diary";
import { useLanguage } from "./language-provider";

/** Before a match: the one change Drona offers after reading the latest note, and a way to take it back. */
export function DiaryOffer({ note }: { note: Note | undefined }) {
  const { t } = useLanguage();
  if (!note?.advice) return null;
  const answer = (value: Note["answer"]) => saveNote({ ...note, answer: value });

  if (note.answer === "yes") {
    return (
      <section className="flex shrink-0 items-center gap-3 rounded-[18px] bg-sand py-1.5 pr-2 pl-4 text-left leading-tight">
        <p className="min-w-0 flex-1 font-bold">{t("matchChanged")}</p>
        <button type="button" onClick={() => answer("no")} className="press min-h-11 shrink-0 rounded-[14px] px-3 font-extrabold text-clay">
          {t("undo")}
        </button>
      </section>
    );
  }
  if (!isOpen(note)) return null;

  const rest = mustRest(note.advice);
  const why = (advice: Advice) => {
    switch (advice.change) {
      case "swap":
        return t("whySwap", { name: t(advice.exercise), other: t(otherExercise(advice.exercise)) });
      case "avoid": {
        const safe = safeExercise(advice.part);
        return safe ? t("whyAvoid", { name: t(safe) }) : t("whyRest");
      }
      default:
        return t(advice.change === "harder" ? "whyHarder" : "whyEasier");
    }
  };
  const button = "press min-h-13 min-w-0 flex-1 rounded-[18px] px-3 py-2 text-[1.05rem] leading-tight font-extrabold";

  return (
    <section data-testid="diary-offer" className="shrink-0 rounded-[22px] bg-white px-[18px] py-4 text-left">
      <h2 className="text-[0.95rem] leading-tight font-extrabold text-clay">{t("offerTitle")}</h2>
      <p className="mt-1.5 line-clamp-2 leading-snug break-words text-muted">“{note.text}”</p>
      <p className="mt-2 text-[1.2rem] leading-snug font-extrabold">{why(note.advice)}</p>
      <div className="mt-3 flex gap-2.5">
        {!rest && (
          <button type="button" onClick={() => answer("yes")} className={`${button} bg-green text-white`}>
            {t("acceptChange")}
          </button>
        )}
        <button type="button" onClick={() => answer("no")} className={`${button} border border-line bg-sand`}>
          {t(rest ? "iAmFine" : "keepMatch")}
        </button>
      </div>
    </section>
  );
}
