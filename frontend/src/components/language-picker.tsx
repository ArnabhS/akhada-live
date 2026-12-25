"use client";

import { Languages } from "lucide-react";
import { useEffect, useRef } from "react";
import { LANGUAGES, webLanguage, type LanguageCode } from "@/lib/languages";
import { setLanguage, useLanguage } from "./language-provider";

/** A round button that opens the phone's own list of languages. */
export function LanguagePicker() {
  const { language, t } = useLanguage();
  return (
    <div className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sand text-green has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-green">
      <Languages aria-hidden size={20} strokeWidth={2.4} />
      <select
        aria-label={t("language")}
        value={language}
        onChange={(event) => setLanguage(event.target.value as LanguageCode)}
        className="absolute inset-0 cursor-pointer appearance-none text-base text-ink opacity-0"
      >
        {LANGUAGES.map(({ code, nativeName }) => (
          <option key={code} value={code}>
            {nativeName}
          </option>
        ))}
      </select>
    </div>
  );
}

/** All languages in one row that scrolls sideways, for switching during a match. */
export function LanguageRow() {
  const { language, t } = useLanguage();
  const rowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = rowRef.current;
    const chosen = row?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (row && chosen) row.scrollLeft = chosen.offsetLeft - (row.clientWidth - chosen.offsetWidth) / 2;
  }, [language]);
  return (
    <div
      ref={rowRef}
      role="group"
      aria-label={t("language")}
      className="relative -mx-4 flex shrink-0 gap-2 overflow-x-auto px-4 [scrollbar-width:none]"
    >
      {LANGUAGES.map(({ code, nativeName }) => (
        <button
          key={code}
          type="button"
          lang={webLanguage(code)}
          aria-pressed={code === language}
          onClick={() => setLanguage(code)}
          className={`h-11 min-w-26 shrink-0 rounded-[14px] border px-4 text-[0.95rem] font-bold ${
            code === language ? "border-green bg-green text-white" : "border-line"
          }`}
        >
          {nativeName}
        </button>
      ))}
    </div>
  );
}
