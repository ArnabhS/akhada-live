"use client";

import { Athlete } from "@/components/athlete";
import { useLanguage } from "@/components/language-provider";

export default function DuelPage() {
  const { t } = useLanguage();
  return (
    <>
      <div className="mt-2 grid grid-cols-2 overflow-hidden rounded-[1.75rem]">
        <div className="bg-cam pt-6">
          <Athlete exercise="squats" still className="w-full" />
        </div>
        <div className="bg-flame pt-6">
          <Athlete exercise="squats" still className="w-full -scale-x-100" />
        </div>
      </div>
      <h1 className="mt-6 text-[2rem] leading-[1.1] font-bold tracking-tight">{t("duelTitle")}</h1>
      <p className="mt-2 text-lg leading-snug text-muted">{t("duelBody")}</p>
    </>
  );
}
