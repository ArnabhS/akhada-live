"use client";

import { useLanguage } from "@/components/language-provider";
import { cleanPercent, matchPoints, totalClean, totalHeld, totalReps, type Match } from "@/match/history";

const RING = 2 * Math.PI * 70;
const CONFETTI = [
  [30, 10, 0, "fill-clay"],
  [110, 0, 0.6, "fill-green"],
  [200, 4, 1.3, "fill-green"],
  [280, 0, 0.3, "fill-green"],
  [330, 8, 1.8, "fill-clay"],
] as const;

/** One match: how much of it had clean form, the clean reps and the points. */
export function ScoreCard({ match, previous, won }: { match: Match; previous?: Match; won: boolean }) {
  const { t } = useLanguage();
  const percent = cleanPercent(match);
  const change = previous ? totalClean(match) - totalClean(previous) : 0;
  // Only holds: there are no reps to judge, just the time.
  if (!totalReps(match) && totalHeld(match)) {
    return (
      <section className="flex min-h-[170px] flex-col items-center justify-center rounded-[28px] bg-panel px-4 text-center">
        <p className="score text-[5rem] text-green">{totalHeld(match)}</p>
        <p className="leading-tight font-extrabold">{t("secondsHeld")}</p>
        <p className="mt-2 text-sm leading-snug text-muted">{t("timerNote")}</p>
      </section>
    );
  }
  return (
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
        <p className="score text-[4rem] text-clay">{totalClean(match)}</p>
        <p className="leading-tight text-muted">{t("cleanRepsLabel")}</p>
        <p className="mt-2 leading-tight font-extrabold">{t("pointsWon", { n: matchPoints(match) })}</p>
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
  );
}
