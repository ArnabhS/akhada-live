"use client";

import { useLanguage } from "./language-provider";

/** A designed button whose feature is not built yet. It says so instead of pretending. */
export function SoonButton({ label, className }: { label: string; className: string }) {
  const { t } = useLanguage();
  return (
    <button type="button" disabled className={`flex min-h-15 shrink-0 flex-col items-center justify-center rounded-[20px] px-4 py-1.5 leading-tight ${className}`}>
      <span className="text-[1.15rem] font-extrabold">{label}</span>
      <span className="text-sm font-medium">{t("comingSoon")}</span>
    </button>
  );
}
