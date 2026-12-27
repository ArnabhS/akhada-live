"use client";

import { webLanguage } from "@/lib/languages";
import type { Match } from "@/match/history";
import { noticedIn, progressOf } from "@/match/progress";
import { useLanguage } from "./language-provider";
import { useExerciseName } from "./use-exercise-name";

/** What Drona saw in the newest match: one thing to try, and how far each movement went against the time before. */
export function EyeCard({ matches }: { matches: Match[] }) {
  const { language, t } = useLanguage();
  const nameOf = useExerciseName();
  const pattern = matches[0] ? noticedIn(matches[0]) : null;
  const progress = progressOf(matches);
  if (!pattern && !progress.length) return null;
  const dateOf = (at: string) => new Intl.DateTimeFormat(webLanguage(language), { day: "numeric", month: "short", numberingSystem: "latn" }).format(new Date(at));
  return (
    <section data-testid="eye-card" className="shrink-0 rounded-[22px] bg-white px-[18px] py-3.5">
      <h2 className="text-[0.82rem] font-extrabold text-clay uppercase">{t("eyeTitle")}</h2>
      {pattern && <p className="mt-1 text-[1.15rem] leading-[1.35] font-bold">{t(`eye_${pattern}`)}</p>}
      {progress.length > 0 && (
        <>
          <ul className="mt-1.5 divide-y divide-line">
            {progress.map(({ exercise, range, apart, before }) => (
              <li key={exercise} className="flex items-center gap-3 py-2 leading-tight">
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{nameOf(exercise)}</p>
                  {before && (
                    <p className={`mt-0.5 text-sm ${before.trend === "more" ? "font-bold text-green" : "text-muted"}`}>
                      {t(`range_${before.trend}`, { n: before.change, date: dateOf(before.at) })}
                    </p>
                  )}
                  {apart !== undefined && <p className="mt-0.5 text-sm text-muted">{t("eyeApart", { n: apart })}</p>}
                </div>
                <p className="shrink-0 text-xl font-extrabold tabular-nums">{range}°</p>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-sm leading-snug text-muted">{t("eyeNote")}</p>
        </>
      )}
    </section>
  );
}
