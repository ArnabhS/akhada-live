"use client";

import Link from "next/link";
import { useState } from "react";
import { Athlete } from "@/components/athlete";
import { Gada } from "@/components/gada";
import { useLanguage } from "@/components/language-provider";
import { TopBar } from "@/components/top-bar";
import { nextRounds, recordClean } from "@/match/history";
import { ladder, standing } from "@/match/rivals";
import { useMatches } from "@/match/use-matches";

export default function TodayPage() {
  const { t } = useLanguage();
  const matches = useMatches();
  const rounds = nextRounds(matches);
  const record = recordClean(matches);
  const [shown, setShown] = useState(0);
  const current = rounds[shown];
  const nextRival = ladder(matches).find(({ state }) => state === "next")?.rival;
  const rank = t(`rank_${standing(matches).rank.id}`);
  // About three seconds a rep, plus the rests between rounds.
  const minutes = Math.max(1, Math.round((rounds.reduce((sum, r) => sum + r.target, 0) * 3 + 60) / 60));

  return (
    <div className="flex flex-1 flex-col sm:px-1">
      <TopBar />
      <div className="rise pt-1.5">
        <h1 className="headline">{t("todaysMatch")}</h1>
        <p className="mt-1 text-muted">{t("roundsAndMinutes", { rounds: rounds.length, minutes })}</p>
      </div>

      <div
        className="rise relative mt-3.5 rounded-[28px] bg-[radial-gradient(circle_at_50%_0%,#FBF1E1,#EFDCBC_70%)] p-2"
        style={{ animationDelay: "0.08s" }}
      >
        <div className="absolute top-4 left-5">
          <p className="score text-[4rem] text-green">{current.target}</p>
          <p className="text-sm text-muted">{t("reps")}</p>
        </div>
        <Athlete key={current.exercise} exercise={current.exercise} className="h-[clamp(13rem,34dvh,17.5rem)] w-full" />
        <div className="flex gap-1.5" role="group" aria-label={t("todaysMatch")}>
          {rounds.map(({ exercise }, index) => (
            <button
              key={exercise}
              type="button"
              aria-pressed={index === shown}
              onClick={() => setShown(index)}
              className={`min-h-[46px] min-w-min flex-auto rounded-[20px] px-1.5 py-1 text-sm leading-tight font-bold wrap-break-word ${
                index === shown ? "bg-white" : "bg-ink/8"
              }`}
            >
              {t(exercise)}
            </button>
          ))}
        </div>
      </div>

      <Link
        href="/match"
        className="press glow mt-4 flex min-h-16 items-center justify-center gap-2.5 rounded-[22px] bg-clay px-5 text-center text-2xl leading-tight font-extrabold text-white uppercase not-lang-en:text-[1.3rem]"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden className="shrink-0 fill-current">
          <path d="M6 3l15 9-15 9z" />
        </svg>
        {t("startMatch")}
      </Link>

      <Link
        href="/ladder"
        className="press mt-3 flex min-h-12 items-center justify-center rounded-[18px] bg-green px-4 py-2 text-center text-[1.05rem] leading-tight font-extrabold text-white"
      >
        {nextRival ? t("rankAndRival", { rank, name: t(nextRival.id) }) : t("ladderDone", { rank })}
      </Link>

      <Link
        href="/tournament"
        className="press mt-3 flex min-h-12 items-center justify-center gap-2.5 rounded-[18px] bg-sand px-4 py-2 text-center text-[1.05rem] leading-tight font-extrabold"
      >
        <Gada className="h-6 w-6 shrink-0 text-clay" />
        {t("fiveDayTournament")}
      </Link>

      <section className="mt-3 flex items-center gap-3 rounded-[18px] border border-line px-4 py-3">
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden className="shrink-0 fill-none stroke-green" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0zM7 6H4v2a3 3 0 003 3M17 6h3v2a3 3 0 01-3 3" />
        </svg>
        <h2 className="min-w-0 flex-1 leading-tight text-muted">{t("recordToBeat")}</h2>
        <p className="min-w-0 text-right leading-tight font-bold">
          {record ? t("cleanReps", { n: record }) : t("noRecord")}
        </p>
      </section>
    </div>
  );
}
