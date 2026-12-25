"use client";

import { streakDays } from "@/match/history";
import { useMatches } from "@/match/use-matches";
import { LanguagePicker } from "./language-picker";
import { useLanguage } from "./language-provider";
import { Logo } from "./logo";

/** The brand row on Today. */
export function TopBar() {
  return (
    <header className="flex items-center gap-2 pt-4 pb-2">
      <Logo className="h-10 w-10 shrink-0" />
      <p className="mr-auto text-[1.3rem] leading-none font-extrabold whitespace-nowrap [font-stretch:115%] max-[370px]:text-lg">
        AKHADA <span className="text-clay">LIVE</span>
      </p>
      <Streak />
      <LanguagePicker />
    </header>
  );
}

function Streak() {
  const { t } = useLanguage();
  const streak = streakDays(useMatches());
  return (
    <p
      title={t("streak", { n: streak })}
      className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-sand px-3 text-[1.05rem] font-extrabold text-green"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden className="fill-current">
        <path d="M12 2c1 4 7 6.5 7 12.5A7 7 0 015 14c0-3 1.5-4.5 3-6 0 2.5 1 3.5 2 4C10 8 10.5 5 12 2z" />
      </svg>
      <span aria-hidden>{streak}</span>
      <span className="sr-only">{t("streak", { n: streak })}</span>
    </p>
  );
}

/** The title row on every other tab, with the language button beside it. */
export function PageTitle({ title, note }: { title: string; note?: string }) {
  return (
    <header className="flex items-start gap-3 pt-5">
      <div className="min-w-0 flex-1">
        <h1 className="headline">{title}</h1>
        {note && <p className="mt-0.5 leading-snug text-muted">{note}</p>}
      </div>
      <LanguagePicker />
    </header>
  );
}
