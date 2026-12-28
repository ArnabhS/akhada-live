"use client";

import Link from "next/link";
import { useLanguage } from "@/components/language-provider";
import { Diary } from "@/components/diary";
import { DrillOffer } from "@/components/drill-offer";
import { EyeCard } from "@/components/eye-card";
import { Gada } from "@/components/gada";
import { Logo } from "@/components/logo";
import { NoteCard } from "@/components/note-card";
import { ScoreCard } from "@/components/score-card";
import { PressCard } from "@/components/press-card";
import { RivalCall } from "@/components/rival-call";
import { PageTitle } from "@/components/top-bar";
import { webLanguage } from "@/lib/languages";
import { isWon, topFault, totalClean, totalReps } from "@/match/history";
import { beatRival } from "@/match/rivals";
import { updateMatch, useMatches } from "@/match/use-matches";
import { useExerciseName } from "@/components/use-exercise-name";
import { fitsBoard } from "@/match/tournament";
import { useLatestNote } from "@/match/use-diary";
import { useEntry } from "@/match/use-tournament";

const SHOWN = 5;
const action = "press flex min-h-15 shrink-0 items-center justify-center rounded-[20px] bg-clay px-5 text-center text-[1.2rem] leading-tight font-extrabold text-white";

export default function ScoresPage() {
  const { language, t } = useLanguage();
  const nameOf = useExerciseName();
  const matches = useMatches();
  const [last, previous] = matches;
  const entry = useEntry();
  // Pain in the diary note counts like pain in the match: no reporter after it.
  const sore = useLatestNote()?.advice?.change === "avoid";

  if (!last) {
    return (
      <div className="flex flex-1 flex-col gap-6">
        <PageTitle title={t("scores")} />
        <div className="my-auto flex flex-col items-center gap-6 py-6 text-center">
          <Logo swing className="h-36 w-36" />
          <p className="text-xl leading-snug font-bold">{t("noMatches")}</p>
        </div>
        <Link href="/match" className={action}>
          {t("startMatch")}
        </Link>
      </div>
    );
  }

  const formatDate = (at: string) =>
    new Intl.DateTimeFormat(webLanguage(language), { day: "numeric", month: "short", numberingSystem: "latn" }).format(new Date(at));
  const won = isWon(last);
  const fault = topFault(last);
  const recent = matches.slice(0, SHOWN).reverse();
  const best = Math.max(1, ...recent.map(totalClean));

  return (
    <div className="flex flex-1 flex-col gap-3.5">
      <PageTitle title={last.rival ? t(won ? "beatRival" : "lostTo", { name: t(last.rival.id) }) : t(won ? "matchWon" : "lastMatch")} note={formatDate(last.at)} />

      <RivalCall why="excuse" />

      <ScoreCard match={last} previous={previous} won={won} />

      {sore ? null : <PressCard key={last.at} match={last} onChange={(change) => updateMatch(last.at, change)} />}

      {recent.length > 1 && (
        <section className="rounded-[22px] border border-line px-4 py-3.5">
          <h2 className="font-extrabold">{t("lastMatches", { n: recent.length })}</h2>
          <ul className="mt-2 flex gap-3">
            {recent.map((match, index) => (
              <li key={match.at} className="flex min-w-0 flex-1 flex-col items-center">
                <span className="flex h-28 w-full flex-col justify-end text-center font-bold tabular-nums">
                  {totalClean(match)}
                  <span
                    aria-hidden
                    className={`col block w-full rounded-lg ${index === recent.length - 1 ? "bg-green" : "bg-bar"}`}
                    style={{ height: `${Math.max(4, (totalClean(match) / best) * 78)}%`, animationDelay: `${index * 0.1}s` }}
                  />
                </span>
                <span className="mt-1.5 text-xs whitespace-nowrap text-muted">{formatDate(match.at)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <NoteCard title={t("dronaNote")}>
        {fault ? `${t(fault)}: ${t(`advice_${fault}`)}` : t(totalReps(last) ? "noFault" : "holdDone")}
      </NoteCard>

      <EyeCard matches={matches} />

      <DrillOffer />

      <Diary key={last.at} at={last.at} formatDate={formatDate} />

      <ul className="divide-y divide-line rounded-[22px] border border-line px-4">
        {last.rounds.map((round, index) => (
          <li key={index} className="flex items-baseline justify-between gap-3 py-2.5 leading-tight">
            <span className="font-bold">{nameOf(round.exercise)}</span>
            <span className="shrink-0 whitespace-nowrap text-muted tabular-nums">
              {round.held ? t("nSeconds", { n: round.held }) : `${round.clean} / ${round.reps}`}
            </span>
          </li>
        ))}
        {last.rival && (
          <li className="flex items-baseline justify-between gap-3 py-2.5 leading-tight">
            <span className="font-bold text-clay">{t(last.rival.id)}</span>
            <span className="text-muted">{t("cleanReps", { n: last.rival.clean })}</span>
          </li>
        )}
      </ul>

      {entry && !fitsBoard(last) && <p className="text-center text-sm leading-snug text-muted">{t("notOnBoard")}</p>}
      <Link
        href="/tournament"
        className="press flex min-h-14 shrink-0 items-center gap-3 rounded-[20px] bg-green px-4 py-2 text-[1.05rem] leading-tight font-extrabold text-white"
      >
        <Gada className="h-7 w-7 shrink-0" />
        {t(entry ? "seePlace" : "joinTournament")}
      </Link>
      <Link href="/share" className={`mt-auto ${action}`}>
        {t(beatRival(last) ? "shareWin" : "shareScore")}
      </Link>
    </div>
  );
}
