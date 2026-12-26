"use client";

import Link from "next/link";
import { useLanguage } from "@/components/language-provider";
import { Diary } from "@/components/diary";
import { Gada } from "@/components/gada";
import { Logo } from "@/components/logo";
import { NoteCard } from "@/components/note-card";
import { PageTitle } from "@/components/top-bar";
import { webLanguage } from "@/lib/languages";
import { cleanPercent, isWon, matchPoints, topFault, totalClean } from "@/match/history";
import { beatRival } from "@/match/rivals";
import { useMatches } from "@/match/use-matches";
import { useEntry } from "@/match/use-tournament";

const SHOWN = 5;
const RING = 2 * Math.PI * 70;
const CONFETTI = [
  [30, 10, 0, "fill-clay"],
  [110, 0, 0.6, "fill-green"],
  [200, 4, 1.3, "fill-green"],
  [280, 0, 0.3, "fill-green"],
  [330, 8, 1.8, "fill-clay"],
] as const;

const action = "press flex min-h-15 shrink-0 items-center justify-center rounded-[20px] bg-clay px-5 text-center text-[1.2rem] leading-tight font-extrabold text-white";

export default function ScoresPage() {
  const { language, t } = useLanguage();
  const matches = useMatches();
  const [last, previous] = matches;
  const entry = useEntry();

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
  const percent = cleanPercent(last);
  const won = isWon(last);
  const change = previous ? totalClean(last) - totalClean(previous) : 0;
  const fault = topFault(last);
  const recent = matches.slice(0, SHOWN).reverse();
  const best = Math.max(1, ...recent.map(totalClean));

  return (
    <div className="flex flex-1 flex-col gap-3.5">
      <PageTitle title={last.rival ? t(won ? "beatRival" : "lostTo", { name: t(last.rival.id) }) : t(won ? "matchWon" : "lastMatch")} note={formatDate(last.at)} />

      <section className="relative flex min-h-[210px] items-center justify-center gap-6 overflow-hidden rounded-[28px] bg-panel px-4">
        <svg viewBox="0 0 160 160" role="img" aria-label={`${t("cleanForm")}: ${percent}%`} className="w-40 min-w-0 shrink">
          <circle cx="80" cy="80" r="70" className="fill-none stroke-line" strokeWidth="14" />
          {percent > 0 && (
            <circle
              cx="80"
              cy="80"
              r="70"
              className="ring-in fill-none stroke-green"
              strokeWidth="14"
              strokeLinecap="round"
              strokeDasharray={`${(percent / 100) * RING} 440`}
              transform="rotate(-90 80 80)"
            />
          )}
          <text x="80" y="86" textAnchor="middle" className="fill-ink text-[42px] font-extrabold">
            {percent}%
          </text>
          <text x="80" y="108" textAnchor="middle" className="fill-muted text-[13px]">
            {t("cleanForm")}
          </text>
        </svg>
        <div className="min-w-0">
          <p className="score text-[4rem] text-clay">{totalClean(last)}</p>
          <p className="leading-tight text-muted">{t("cleanRepsLabel")}</p>
          <p className="mt-2 leading-tight font-extrabold">{t("pointsWon", { n: matchPoints(last) })}</p>
          {previous && (
            <p className={`mt-1 leading-tight font-extrabold ${change < 0 ? "text-clay" : "text-green"}`}>
              {t("vsLast", { n: change > 0 ? `+${change}` : change < 0 ? `−${-change}` : "0" })}
            </p>
          )}
        </div>
        {won && (
          <svg viewBox="0 0 358 210" preserveAspectRatio="none" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full">
            {CONFETTI.map(([x, y, delay, color]) => (
              <rect key={x} className={`fall ${color}`} style={{ animationDelay: `${delay}s` }} x={x} y={y} width="7" height="12" />
            ))}
          </svg>
        )}
      </section>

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
        {fault ? `${t(fault)}: ${t(`advice_${fault}`)}` : t("noFault")}
      </NoteCard>

      <Diary key={last.at} at={last.at} formatDate={formatDate} />

      <ul className="divide-y divide-line rounded-[22px] border border-line px-4">
        {last.rounds.map((round, index) => (
          <li key={index} className="flex items-baseline justify-between gap-3 py-2.5 leading-tight">
            <span className="font-bold">{t(round.exercise)}</span>
            <span className="text-muted tabular-nums">
              {round.clean} / {round.reps}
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
