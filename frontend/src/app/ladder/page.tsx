"use client";

import { Check, Lock } from "lucide-react";
import Link from "next/link";
import { useLanguage } from "@/components/language-provider";
import { Medal, type Metal } from "@/components/medal";
import { Poster } from "@/components/poster";
import { RivalCall } from "@/components/rival-call";
import { Face } from "@/components/wrestler";
import { ladder, RANKS, rivalFinal, standing } from "@/match/rivals";
import { useNextRounds } from "@/match/use-diary";
import { useMatches } from "@/match/use-matches";
import { useEntry } from "@/match/use-tournament";

const RANK_METAL: Metal[] = ["bronze", "silver", "gold", "gold"];

export default function LadderPage() {
  const { t } = useLanguage();
  const matches = useMatches();
  const me = useEntry()?.name ?? "you";
  const steps = ladder(matches);
  const { points, rank, next } = standing(matches);
  const target = useNextRounds().reduce((sum, round) => sum + round.target, 0);
  // With everyone beaten, the champion is up for a rematch.
  const opponent = (steps.find(({ state }) => state === "next") ?? steps[steps.length - 1]).rival;
  const others = steps.filter(({ rival }) => rival.id !== opponent.id);
  const rankIndex = RANKS.findIndex(({ id }) => id === rank.id);
  const rankName = t(`rank_${rank.id}`);
  // How far along the path of four medals: whole steps for ranks reached, plus the part to the next one.
  const along = next ? (rankIndex + (points - rank.from) / (next.from - rank.from)) / (RANKS.length - 1) : 1;

  return (
    <div className="flex flex-1 flex-col gap-3.5">
      <RivalCall why="tease" />
      <Poster title={t("rivalLadder")} className="bg-green pb-5">
        <div className="mt-3 flex items-center gap-4">
          <Medal metal={RANK_METAL[rankIndex]} stars={rankIndex + 1} className="stand h-28 w-28 shrink-0" />
          <p className="min-w-0 text-[1.1rem] leading-snug font-bold">
            {next
              ? t("rankLine", { rank: rankName, n: points, goal: next.from, next: t(`rank_${next.id}`) })
              : t("rankTop", { rank: rankName, n: points })}
          </p>
        </div>
        <div className="relative mt-4">
          <div aria-hidden className="absolute top-[22px] right-[12.5%] left-[12.5%] h-2 -translate-y-1/2 overflow-hidden rounded-full bg-black/25">
            <div className="you h-full rounded-full bg-[#F0B441]" style={{ width: `${along * 100}%` }} />
          </div>
          <ol className="relative grid grid-cols-4">
            {RANKS.map(({ id, from }, index) => (
              <li key={id} aria-current={index === rankIndex || undefined} className="flex flex-col items-center gap-1 px-0.5 text-center">
                <Medal metal={index <= rankIndex ? RANK_METAL[index] : "plain"} stars={index + 1} className="h-11 w-11" />
                <span className={`text-[0.8rem] leading-tight ${index === rankIndex ? "font-extrabold" : "font-medium"}`}>{t(`rank_${id}`)}</span>
                <span className="text-[0.8rem] leading-none tabular-nums">{from}</span>
              </li>
            ))}
          </ol>
        </div>
      </Poster>

      <section className="rise overflow-hidden rounded-[28px] bg-clay text-white">
        <div className="rays flex items-end justify-center gap-3 px-4 pt-5">
          <Fighter name={me} label={t("you")} />
          <span aria-hidden className="score mb-12 text-[2rem] italic">
            VS
          </span>
          <Fighter name={opponent.id} label={t(opponent.id)} />
        </div>
        <div className="px-4 pt-3 pb-4 text-center">
          <p className="rounded-[18px] bg-black/20 px-3 py-2 text-[1.05rem] leading-snug font-bold">“{t(`${opponent.id}_taunt`)}”</p>
          <p className="my-3 leading-snug">{t("needMore", { name: t(opponent.id), n: rivalFinal(opponent, target) })}</p>
          <Link
            href={`/match?vs=${opponent.id}`}
            className="press flex min-h-15 items-center justify-center rounded-[20px] bg-white px-4 py-2 text-[1.2rem] leading-tight font-extrabold text-clay"
          >
            {t("fight", { name: t(opponent.id) })}
          </Link>
        </div>
      </section>

      <ul className="grid grid-cols-2 gap-3">
        {others.map(({ rival, state }) => (
          <li key={rival.id} className={`flex flex-col items-center rounded-[24px] px-3 py-4 text-center ${state === "locked" ? "bg-sand" : "bg-white"}`}>
            <span className="relative">
              <Face name={rival.id} className={`h-20 w-20 ${state === "locked" ? "opacity-45 grayscale" : ""}`} />
              <span className={`absolute -right-1 -bottom-1 flex h-8 w-8 items-center justify-center rounded-full text-white ${state === "locked" ? "bg-muted" : "bg-green"}`}>
                {state === "locked" ? <Lock aria-hidden size={16} strokeWidth={2.6} /> : <Check aria-hidden size={18} strokeWidth={3} />}
              </span>
            </span>
            <h2 className="mt-2.5 text-[1.1rem] leading-tight font-extrabold">{t(rival.id)}</h2>
            <p className={`text-sm font-bold ${state === "locked" ? "text-muted" : "text-green"}`}>{t(state === "locked" ? "locked" : "beaten")}</p>
            <p className="mt-1.5 text-sm leading-snug">“{t(state === "beaten" ? `${rival.id}_beaten` : `${rival.id}_taunt`)}”</p>
          </li>
        ))}
      </ul>

      <Later title={t("dailyChallenge")} body={t("dailySquats")} className="border-2 border-dashed border-line" />
      <Later title={t("nextUnlock", { rank: t("rank_pehelwan") })} body={t("announcerVoice")} className="border-2 border-dashed border-line" />

      <Link href="/today" className="mt-auto flex min-h-11 items-center justify-center text-green">
        {t("backToToday")}
      </Link>
    </div>
  );
}

function Fighter({ name, label }: { name: string; label: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
      <Face name={name} className="h-26 w-26 border-4 border-white" />
      <p className="flex min-h-10 items-center text-[1.05rem] leading-tight font-extrabold">{label}</p>
    </div>
  );
}

/** Part of the design that is not built yet, and says so. */
function Later({ title, body, className }: { title: string; body: string; className: string }) {
  const { t } = useLanguage();
  return (
    <section className={`flex items-center gap-3 rounded-[22px] px-4 py-3 ${className}`}>
      <div className="min-w-0 flex-1">
        <h2 className="text-[0.9rem] leading-tight font-extrabold text-clay">{title}</h2>
        <p className="text-lg leading-tight font-bold">{body}</p>
      </div>
      <p className="max-w-24 text-right text-sm leading-tight font-medium text-muted">{t("comingSoon")}</p>
    </section>
  );
}
