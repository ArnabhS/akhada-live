"use client";

import Link from "next/link";
import { useState } from "react";
import { Athlete } from "@/components/athlete";
import { useLanguage } from "@/components/language-provider";
import { PageTitle } from "@/components/top-bar";
import { EXERCISES } from "@/match/plan";
import { useRuns } from "@/match/use-ghost";
import type { Exercise } from "@/tracking/exercises";

export default function DuelPage() {
  const { t } = useLanguage();
  const [exercise, setExercise] = useState<Exercise>("squats");
  const best = useRuns()[exercise];
  return (
    <div className="flex flex-1 flex-col gap-3.5 pb-3">
      <PageTitle title={t("duelTitle")} note={t("duelBody")} />

      {/* Two wrestlers face to face, doing the same move. */}
      <div className="ground relative grid min-h-36 flex-1 grid-cols-2 items-center overflow-hidden rounded-[28px] px-2">
        <Athlete key={`you-${exercise}`} exercise={exercise} className="in-l h-[clamp(7.5rem,22dvh,15rem)] w-full" />
        <div className="-scale-x-100">
          <Athlete key={`friend-${exercise}`} exercise={exercise} className="in-l h-[clamp(7.5rem,22dvh,15rem)] w-full" />
        </div>
        <span
          aria-hidden
          className="absolute top-1/2 left-1/2 grid h-[54px] w-[54px] -translate-1/2 place-items-center rounded-full border-3 border-green bg-white text-xl font-extrabold text-green"
        >
          VS
        </span>
      </div>

      <div role="group" aria-labelledby="duel-pick">
        <h2 id="duel-pick" className="font-extrabold">
          {t("duelPick")}
        </h2>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {EXERCISES.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={item === exercise}
              onClick={() => setExercise(item)}
              className={`min-h-12 rounded-[16px] px-3 py-1.5 leading-tight font-bold ${item === exercise ? "bg-green text-white" : "bg-sand"}`}
            >
              {t(item)}
            </button>
          ))}
        </div>
      </div>

      <Link
        href={`/duel/live?new=${exercise}`}
        data-testid="invite"
        className="press flex min-h-15 shrink-0 items-center justify-center rounded-[20px] bg-clay px-4 py-2 text-center text-[1.2rem] leading-tight font-extrabold text-white"
      >
        {t("inviteFriend")}
      </Link>
      <Link
        href={`/duel/live?ghost=${exercise}`}
        data-testid="ghost"
        className="press flex min-h-13 shrink-0 items-center justify-center rounded-[18px] border border-line bg-sand px-4 py-2 text-center text-[1.05rem] leading-tight font-bold"
      >
        {best ? t("raceBest", { n: best.length }) : t("raceGhost", { name: t("chhotu") })}
      </Link>
      <p className="text-center text-[0.95rem] leading-snug text-muted">{t("duelHow")}</p>
    </div>
  );
}
