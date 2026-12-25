"use client";

import { useLanguage } from "./language-provider";

/**
 * Voice coaching is not built yet, so this does nothing but say so: on hover, or on a tap,
 * since phones have no hover. `aria-disabled` rather than `disabled` keeps it reachable for both.
 */
export function AskDrona() {
  const { t } = useLanguage();
  return (
    <div className="group relative min-w-0 flex-1">
      <button
        type="button"
        aria-disabled
        aria-describedby="ask-drona-soon"
        className="flex min-h-15 w-full cursor-not-allowed items-center justify-center gap-2.5 rounded-[20px] bg-muted px-3 text-[1.2rem] leading-tight font-extrabold text-white"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden className="shrink-0 fill-none stroke-current" strokeWidth="2.5" strokeLinecap="round">
          <path d="M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3zM5 11a7 7 0 0014 0M12 18v3" />
        </svg>
        {t("askDrona")}
      </button>
      <span
        id="ask-drona-soon"
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 rounded-xl bg-ink px-3.5 py-2 text-sm font-bold whitespace-nowrap text-white opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
      >
        {t("comingSoon")}
      </span>
    </div>
  );
}
