"use client";

import Link from "next/link";
import { useLanguage } from "@/components/language-provider";
import { PageTitle } from "@/components/top-bar";
import { nextRounds } from "@/match/history";
import { ladder, rivalFinal, standing } from "@/match/rivals";
import { useMatches } from "@/match/use-matches";

const CARD = {
  locked: "bg-sand",
  next: "bg-clay text-white",
  beaten: "bg-white",
};

export default function LadderPage() {
  const { t } = useLanguage();
  const matches = useMatches();
  const steps = ladder(matches);
  const { points, rank, next } = standing(matches);
  const target = nextRounds(matches).reduce((sum, round) => sum + round.target, 0);
  // With everyone beaten, the champion is up for a rematch.
  const opponent = (steps.find(({ state }) => state === "next") ?? steps[steps.length - 1]).rival;
  const rankName = t(`rank_${rank.id}`);

  return (
    <div className="flex flex-1 flex-col gap-3">
      <PageTitle
        title={t("rivalLadder")}
        note={
          next
            ? t("rankLine", { rank: rankName, n: points, goal: next.from, next: t(`rank_${next.id}`) })
            : t("rankTop", { rank: rankName, n: points })
        }
      />
      <div aria-hidden className="h-3.5 shrink-0 overflow-hidden rounded-full bg-sand">
        <div className="you h-full rounded-full bg-green" style={{ width: next ? `${(points / next.from) * 100}%` : "100%" }} />
      </div>

      <ol className="flex flex-col gap-3">
        {[...steps].reverse().map(({ rival, state }, index) => (
          <li
            key={rival.id}
            className={`rise flex items-center gap-3 rounded-[22px] px-4 py-3.5 ${CARD[state]}`}
            style={{ animationDelay: `${index * 0.1}s` }}
          >
            <div className="min-w-0 flex-1">
              <h2 className="text-[1.3rem] leading-tight font-extrabold">{t(rival.id)}</h2>
              <p className="mt-0.5 text-[0.95rem] leading-snug">
                “{t(state === "beaten" ? `${rival.id}_beaten` : `${rival.id}_taunt`)}”
              </p>
            </div>
            <p className="shrink-0 text-sm font-extrabold uppercase">{t(state === "next" ? "nextRival" : state)}</p>
          </li>
        ))}
      </ol>

      <Later title={t("dailyChallenge")} body={t("dailySquats")} className="border-2 border-dashed border-clay" />
      <Later title={t("nextUnlock", { rank: t("rank_pehelwan") })} body={t("announcerVoice")} className="bg-white" />

      <div className="mt-auto flex flex-col gap-1 pt-1 text-center">
        <p className="pb-2 leading-snug font-bold">
          {t("needMore", { name: t(opponent.id), n: rivalFinal(opponent, target) })}
        </p>
        <Link
          href={`/match?vs=${opponent.id}`}
          className="press flex min-h-15 items-center justify-center rounded-[20px] bg-clay px-4 text-[1.2rem] leading-tight font-extrabold text-white"
        >
          {t("fight", { name: t(opponent.id) })}
        </Link>
        <Link href="/" className="flex min-h-11 items-center justify-center text-green">
          {t("backToToday")}
        </Link>
      </div>
    </div>
  );
}

/** Part of the design that is not built yet, and says so. */
function Later({ title, body, className }: { title: string; body: string; className: string }) {
  const { t } = useLanguage();
  return (
    <section className={`flex items-center gap-3 rounded-[22px] px-4 py-3 ${className}`}>
      <div className="min-w-0 flex-1">
        <h2 className="text-[0.82rem] font-extrabold text-clay uppercase">{title}</h2>
        <p className="text-lg leading-tight font-bold">{body}</p>
      </div>
      <p className="max-w-24 text-right text-sm leading-tight font-medium text-muted">{t("comingSoon")}</p>
    </section>
  );
}
