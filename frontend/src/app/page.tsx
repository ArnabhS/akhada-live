"use client";

import { Trophy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Athlete } from "@/components/athlete";
import { useLanguage } from "@/components/language-provider";
import { nextRounds, recordClean } from "@/match/history";
import { useMatches } from "@/match/use-matches";

export default function TodayPage() {
  const { t } = useLanguage();
  const matches = useMatches();
  const rounds = nextRounds(matches);
  const record = recordClean(matches);
  const [shown, setShown] = useState(0);
  const current = rounds[shown];
  // About three seconds a rep, plus the rests between rounds.
  const minutes = Math.max(1, Math.round((rounds.reduce((sum, r) => sum + r.target, 0) * 3 + 60) / 60));

  return (
    <>
      <h1 className="pt-2 text-[2rem] leading-[1.1] font-bold tracking-tight">{t("todaysMatch")}</h1>
      <p className="mt-0.5 text-muted">{t("roundsAndMinutes", { rounds: rounds.length, minutes })}</p>

      <div className="relative mt-4 overflow-hidden rounded-[1.75rem] bg-cam">
        <Athlete key={current.exercise} exercise={current.exercise} className="mx-auto h-[clamp(13rem,34dvh,20rem)]" />
        <div className="absolute top-5 left-5">
          <p className="score text-7xl">{current.target}</p>
          <p className="mt-2 text-muted">{t("reps")}</p>
        </div>
        <div className="flex gap-1 p-1.5" role="group" aria-label={t("todaysMatch")}>
          {rounds.map(({ exercise }, index) => (
            <button
              key={exercise}
              type="button"
              aria-pressed={index === shown}
              onClick={() => setShown(index)}
              className={`min-h-13 min-w-min flex-auto rounded-[1.35rem] px-1.5 wrap-break-word text-[0.95rem] leading-tight [font-stretch:88%] ${
                index === shown ? "bg-white font-bold" : "text-muted"
              }`}
            >
              {t(exercise)}
            </button>
          ))}
        </div>
      </div>

      <Link
        href="/match"
        className="press mt-4 flex min-h-16 items-center justify-center rounded-2xl bg-orange px-5 text-center text-xl leading-tight font-bold text-white"
      >
        {t("startMatch")}
      </Link>

      <section className="mt-4 flex items-center gap-3 rounded-2xl bg-cream px-4 py-3.5">
        <Trophy aria-hidden size={24} className="shrink-0 text-orange-deep" />
        <h2 className="min-w-0 flex-1 leading-tight">{t("recordToBeat")}</h2>
        <p className="min-w-0 text-right leading-tight font-bold">
          {record ? t("cleanReps", { n: record }) : t("noRecord")}
        </p>
      </section>
    </>
  );
}
