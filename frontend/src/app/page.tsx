"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Athlete } from "@/components/athlete";
import { DiaryOffer } from "@/components/diary-offer";
import { useLanguage } from "@/components/language-provider";
import { Medal } from "@/components/medal";
import { TopBar } from "@/components/top-bar";
import { Face } from "@/components/wrestler";
import { recordClean } from "@/match/history";
import { ladder, standing } from "@/match/rivals";
import type { Exercise } from "@/tracking/exercises";
import { isTimed } from "@/tracking/moves";
import { minutesOf } from "@/match/workouts";
import { useExerciseName } from "@/components/use-exercise-name";
import { cupSecondsLeft, timeLeft } from "@/match/tournament";
import { useLatestNote, useNextRounds } from "@/match/use-diary";
import { usePlan } from "@/match/use-plan";
import { useMatches } from "@/match/use-matches";

const never = () => () => {};
// To the minute, so that it stays the same between two renders. Unknown while the page is being built.
const readTimeLeft = () => cupSecondsLeft(Math.floor(Date.now() / 60_000) * 60_000);

export default function TodayPage() {
  const secondsLeft = useSyncExternalStore(never, readTimeLeft, () => null);
  const { t } = useLanguage();
  const nameOf = useExerciseName();
  const matches = useMatches();
  const rounds = useNextRounds();
  const note = useLatestNote();
  const record = recordClean(matches);
  const plan = usePlan();
  // Several sets of one exercise share a button.
  const kinds = rounds.filter(({ exercise }, i) => rounds.findIndex((round) => round.exercise === exercise) === i);
  const setsOf = (exercise: Exercise) => rounds.filter((round) => round.exercise === exercise).length;
  const [shown, setShown] = useState(0);
  // Drona's change can leave fewer exercises than before.
  const current = kinds[shown] ?? kinds[0];
  const nextRival = ladder(matches).find(({ state }) => state === "next")?.rival;
  const rank = t(`rank_${standing(matches).rank.id}`);
  const minutes = minutesOf(rounds);

  return (
    <div className="flex flex-1 flex-col sm:px-1">
      <TopBar />
      <div className="rise pt-1.5">
        <h1 className="headline">{t("todaysMatch")}</h1>
        {/* Someone new needs to know what this is. After a match they do. */}
        {matches.length === 0 && <p className="mt-1.5 leading-snug font-bold text-balance" data-testid="home-intro">{t("homeIntro")}</p>}
        <p className="mt-1 text-muted">{t("roundsAndMinutes", { rounds: rounds.length, minutes })}</p>
      </div>

      <div className="mt-3 empty:hidden">
        <DiaryOffer note={note} />
      </div>

      <div
        className="rise relative mt-3.5 rounded-[28px] bg-[radial-gradient(circle_at_50%_0%,#FBF1E1,#EFDCBC_70%)] p-2"
        style={{ animationDelay: "0.08s" }}
      >
        <div className="absolute top-4 left-5">
          <p className="score text-[4rem] text-green">{current.target}</p>
          <p className="text-sm text-muted">{t(isTimed(current.exercise) ? "seconds" : "reps")}</p>
        </div>
        <Athlete key={current.exercise} exercise={current.exercise} className={`${matches.length === 0 ? "h-[clamp(6.5rem,calc(50dvh-14rem),15rem)]" : "h-[clamp(12rem,30dvh,17.5rem)]"} w-full`} />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("todaysMatch")}>
          {kinds.map(({ exercise }, index) => (
            <button
              key={exercise}
              type="button"
              aria-pressed={exercise === current.exercise}
              onClick={() => setShown(index)}
              className={`min-h-[46px] min-w-min flex-auto rounded-[20px] px-1.5 py-1 text-sm leading-tight font-bold wrap-break-word ${
                exercise === current.exercise ? "bg-white" : "bg-ink/8"
              }`}
            >
              {nameOf(exercise)}
              {setsOf(exercise) > 1 && <span className="whitespace-nowrap text-clay"> ×{setsOf(exercise)}</span>}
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
      <Link href="/match?sample=1" data-testid="sample-link" className="press mt-2.5 flex min-h-13 items-center justify-center rounded-[18px] border-2 border-green px-4 py-2 text-center text-[1.05rem] leading-tight font-extrabold text-green">
        {t("sampleWatch")}
      </Link>

      <Link href="/plan" data-testid="plan-link" className="press mt-2.5 flex min-h-14 items-center gap-3 rounded-[18px] border border-line px-4 py-2 leading-tight">
        <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden className="shrink-0 fill-none stroke-green" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 3h9l4 4v14H6zM9.5 11h6M9.5 15h6M9.5 7H12" />
        </svg>
        <span className="min-w-0 flex-1 font-bold">{t(plan ? "planOn" : "planHook")}</span>
        <span className="shrink-0 font-extrabold text-green underline underline-offset-4">{t(plan ? "edit" : "planAdd")}</span>
      </Link>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <EventCard href="/tournament" className="bg-white" badge={<Medal metal="gold" place={1} className="h-14 w-14" />} title={t("fiveDayTournament")}>
          {secondsLeft !== null && t("endsIn", timeLeft(secondsLeft))}
        </EventCard>
        <EventCard
          href="/ladder"
          className="bg-green text-white"
          badge={nextRival ? <Face name={nextRival.id} className="h-14 w-14" /> : <Medal metal="gold" stars={4} className="h-14 w-14" />}
          title={rank}
        >
          {nextRival ? t("nextUp", { name: t(nextRival.id) }) : t("rivalLadder")}
        </EventCard>
      </div>

      <section className="mt-3 flex items-center gap-3 rounded-[18px] border border-line px-4 py-3">
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden className="shrink-0 fill-none stroke-green" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0zM7 6H4v2a3 3 0 003 3M17 6h3v2a3 3 0 01-3 3" />
        </svg>
        <h2 className="w-[42%] shrink-0 leading-tight text-muted">{t("recordToBeat")}</h2>
        <p className="min-w-0 flex-1 text-right leading-tight font-bold">
          {record ? t("cleanReps", { n: record }) : t("noRecord")}
        </p>
      </section>
    </div>
  );
}

function EventCard({ href, className, badge, title, children }: { href: string; className: string; badge: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={`press flex flex-col items-start gap-2 rounded-[22px] p-3 ${className}`}>
      {badge}
      <span className="min-w-0 leading-tight">
        <span className="block text-[1.05rem] font-extrabold">{title}</span>
        <span className="mt-0.5 block min-h-[1.2em] text-[0.9rem]">{children}</span>
      </span>
    </Link>
  );
}
