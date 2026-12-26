"use client";

import { useLanguage } from "./language-provider";

export function MicIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="shrink-0 fill-none stroke-current" strokeWidth="2.5" strokeLinecap="round">
      <path d="M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3zM5 11a7 7 0 0014 0M12 18v3" />
    </svg>
  );
}

export function AskDrona({ onClick }: { onClick: () => void }) {
  const { t } = useLanguage();
  return (
    <button
      type="button"
      onClick={onClick}
      className="press flex min-h-15 min-w-0 flex-1 items-center justify-center gap-2.5 rounded-[20px] bg-ink px-3 text-[1.2rem] leading-tight font-extrabold text-white"
    >
      <MicIcon />
      {t("askDrona")}
    </button>
  );
}
