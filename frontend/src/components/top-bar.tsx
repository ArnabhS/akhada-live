"use client";

import { ChevronDown, Flame } from "lucide-react";
import Link from "next/link";
import { LANGUAGES, type LanguageCode } from "@/lib/languages";
import { streakDays } from "@/match/history";
import { useMatches } from "@/match/use-matches";
import { setLanguage, useLanguage } from "./language-provider";

export function TopBar() {
  const { language, t } = useLanguage();
  const streak = streakDays(useMatches());
  return (
    <header className="flex items-center gap-2 px-5 pt-3 pb-2">
      <Link href="/" className="mr-auto py-2 text-[1.35rem] leading-none font-extrabold tracking-tight">
        Akhada Live
      </Link>
      <div className="relative">
        <select
          aria-label={t("language")}
          value={language}
          onChange={(event) => setLanguage(event.target.value as LanguageCode)}
          className="h-11 w-28 appearance-none rounded-full border border-line bg-white pr-7 pl-3.5 text-base font-medium"
        >
          {LANGUAGES.map(({ code, nativeName }) => (
            <option key={code} value={code}>
              {nativeName}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden size={16} className="pointer-events-none absolute top-3.5 right-3" />
      </div>
      <p
        title={t("streak", { n: streak })}
        className="flex h-11 items-center gap-1 rounded-full bg-flame pr-4 pl-3 text-lg font-bold"
      >
        <Flame aria-hidden size={20} className={streak ? "fill-orange text-orange" : "text-orange-deep"} />
        <span aria-hidden>{streak}</span>
        <span className="sr-only">{t("streak", { n: streak })}</span>
      </p>
    </header>
  );
}
