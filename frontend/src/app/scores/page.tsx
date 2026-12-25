"use client";

import Link from "next/link";
import { useLanguage } from "@/components/language-provider";
import { webLanguage } from "@/lib/languages";
import { cleanPercent, topFault, totalClean, totalReps } from "@/match/history";
import { useMatches } from "@/match/use-matches";

const HISTORY_SHOWN = 14;

export default function ScoresPage() {
  const { language, t } = useLanguage();
  const matches = useMatches();
  const [last, previous] = matches;

  if (!last) {
    return (
      <div className="flex flex-1 flex-col justify-center gap-6 py-10">
        <p className="text-2xl leading-snug font-bold">{t("noMatches")}</p>
        <Link href="/match" className="press flex min-h-16 items-center justify-center rounded-2xl bg-orange px-5 text-xl font-bold text-white">
          {t("startMatch")}
        </Link>
      </div>
    );
  }

  const formatDate = (at: string) =>
    new Intl.DateTimeFormat(webLanguage(language), {
      day: "numeric",
      month: "short",
      numberingSystem: "latn",
    }).format(new Date(at));
  const change = previous ? totalClean(last) - totalClean(previous) : 0;
  const fault = topFault(last);

  return (
    <>
      <div className="flex items-baseline justify-between gap-3 pt-2">
        <h1 className="text-[2rem] leading-[1.1] font-bold tracking-tight">{t("lastMatch")}</h1>
        <p className="shrink-0 text-muted">{formatDate(last.at)}</p>
      </div>

      <section className="mt-4 rounded-[1.75rem] bg-ink p-5 text-white">
        <dl className="flex items-end gap-8">
          <div className="flex flex-col-reverse gap-3">
            <dt className="leading-tight text-white/75">{t("cleanForm")}</dt>
            <dd className="score text-8xl">
              {cleanPercent(last)}
              <span className="text-5xl">%</span>
            </dd>
          </div>
          <div className="flex flex-col-reverse gap-3">
            <dt className="leading-tight text-white/75">{t("reps")}</dt>
            <dd className="score text-5xl">{totalReps(last)}</dd>
          </div>
        </dl>
        {previous && (
          <p className="mt-5 leading-snug">
            {change > 0
              ? t("moreClean", { n: change })
              : change < 0
                ? t("fewerClean", { n: -change })
                : t("sameClean")}
          </p>
        )}
      </section>

      <ul className="mt-5 space-y-4">
        {last.rounds.map((round) => (
          <li key={round.exercise}>
            <p className="flex justify-between gap-3 leading-tight">
              <span className="font-semibold">{t(round.exercise)}</span>
              <span className="text-muted tabular-nums">
                {round.clean} / {round.reps}
              </span>
            </p>
            {/* Clean reps in green, reps with a fault in red. */}
            <div className="mt-2 flex h-3 gap-0.5" aria-hidden>
              {Array.from({ length: Math.max(round.target, round.reps) }, (_, index) => (
                <span
                  key={index}
                  className={`flex-1 rounded-sm ${
                    index < round.clean ? "bg-good-ink" : index < round.reps ? "bg-orange" : "bg-line"
                  }`}
                />
              ))}
            </div>
          </li>
        ))}
      </ul>
      {fault && (
        <p className="mt-5 w-fit rounded-full bg-bad px-4 py-2 font-semibold text-bad-ink">
          {t("fix")}: {t(fault)}
        </p>
      )}

      {matches.length > 1 && (
        <>
          <h2 className="mt-8 text-xl font-bold">{t("history")}</h2>
          <ul className="mt-1 divide-y divide-line">
            {matches.slice(1, HISTORY_SHOWN + 1).map((match) => (
              <li key={match.at} className="flex items-baseline gap-4 py-3">
                <span className="w-20 shrink-0 whitespace-nowrap text-muted">{formatDate(match.at)}</span>
                <span className="min-w-0 flex-1">{t("cleanReps", { n: totalClean(match) })}</span>
                <span className="font-bold tabular-nums">{cleanPercent(match)}%</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
