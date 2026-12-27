"use client";

import { useEffect, useState } from "react";
import { askDrill } from "@/lib/api";
import type { Drill, Mistake } from "@/match/drill";
import { useLatestNote } from "@/match/use-diary";
import { answerDrill, useDrill } from "@/match/use-drill";
import { isTimed } from "@/tracking/moves";
import { Athlete } from "./athlete";
import { useLanguage } from "./language-provider";

function DrillCard({ drill, children }: { drill: Drill; children?: React.ReactNode }) {
  const { t } = useLanguage();
  return (
    <section data-testid="drill" className="shrink-0 rounded-[22px] bg-white px-[18px] py-4 text-left">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-[0.95rem] leading-tight font-extrabold text-clay">{t("drillTitle")}</h2>
          <p className="mt-1.5 text-[1.2rem] leading-snug font-extrabold">
            {t(isTimed(drill.exercise) ? "drillHold" : "drillReps", { name: t(drill.exercise), n: drill.target })}
          </p>
          <p className="mt-0.5 leading-snug text-muted">{t("drillWhy", { check: t(drill.check) })}</p>
        </div>
        <Athlete exercise={drill.exercise} className="ground h-22 w-24 shrink-0 rounded-[18px] p-1" />
      </div>
      {children}
    </section>
  );
}

/** After a match: one short round for the mistake that needs it most, if the player wants it. */
export function DrillOffer() {
  const { t } = useLanguage();
  const drill = useDrill(useLatestNote()?.advice?.change === "avoid");
  if (!drill || drill.answer === "no") return null;
  if (drill.answer === "yes") {
    return (
      <section className="flex shrink-0 items-center gap-3 rounded-[18px] bg-sand py-1.5 pr-2 pl-4 text-left leading-tight">
        <p className="min-w-0 flex-1 font-bold">{t("drillAdded")}</p>
        <button type="button" onClick={() => answerDrill(drill, "no")} className="press min-h-11 shrink-0 rounded-[14px] px-3 font-extrabold text-clay">
          {t("undo")}
        </button>
      </section>
    );
  }
  const button = "press min-h-13 min-w-0 flex-1 rounded-[18px] px-3 py-2 text-[1.05rem] leading-tight font-extrabold";
  return (
    <DrillCard drill={drill}>
      <div className="mt-3 flex gap-2.5">
        <button type="button" onClick={() => answerDrill(drill, "yes")} className={`${button} bg-green text-white`}>
          {t("drillAdd")}
        </button>
        <button type="button" onClick={() => answerDrill(drill, "no")} className={`${button} border border-line bg-sand`}>
          {t("drillNo")}
        </button>
      </div>
    </DrillCard>
  );
}

/** After the sample match: what Drona would add. Nothing is saved. */
export function SampleDrill({ mistakes }: { mistakes: Mistake[] }) {
  const [drill, setDrill] = useState<Drill>();
  const facts = JSON.stringify(mistakes);
  useEffect(() => {
    const asked: Mistake[] = JSON.parse(facts);
    if (!asked.length) return;
    let left = false;
    askDrill(asked).then((found) => !left && setDrill(found), () => {});
    return () => {
      left = true;
    };
  }, [facts]);
  return drill ? <DrillCard drill={drill} /> : null;
}
