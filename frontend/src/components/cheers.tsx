"use client";

import type { ShownCheer } from "@/match/stadium";
import { useLanguage } from "./language-provider";

/** The newest cheers from the stands. */
export function Cheers({ cheers, className = "" }: { cheers: ShownCheer[]; className?: string }) {
  const { t } = useLanguage();
  return (
    <ul aria-live="polite" data-testid="cheers" className={`pointer-events-none flex flex-col items-end gap-1.5 ${className}`}>
      {cheers.map((cheer) => (
        <li key={cheer.n} className="rise max-w-full rounded-[16px] rounded-br-[4px] bg-green px-3 py-1.5 text-right leading-tight font-bold break-words text-white">
          {t(`who_${cheer.who}`)}: {"tap" in cheer ? t(`cheer_${cheer.tap}`) : cheer.text}
        </li>
      ))}
    </ul>
  );
}
