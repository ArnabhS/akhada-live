"use client";

import { useLanguage } from "@/components/language-provider";
import { NoteCard } from "@/components/note-card";
import { SoonButton } from "@/components/soon-button";
import { PageTitle } from "@/components/top-bar";

// Sample numbers from the design, labelled as a sample on the screen. Live duels are a later phase.
const SAMPLE = { you: 14, ghost: 12, outOf: 20 };

export default function DuelPage() {
  const { t } = useLanguage();
  const width = (reps: number) => ({ width: `${(reps / SAMPLE.outOf) * 100}%` });
  return (
    <div className="flex flex-1 flex-col gap-4">
      <PageTitle title={t("duelTitle")} note={t("duelBody")} />
      <p className="rounded-[14px] bg-sand px-4 py-2.5 leading-snug font-bold">{t("sampleBattle")}</p>

      <div className="relative grid grid-cols-2 gap-2.5 text-center text-white">
        <Side className="in-l bg-clay" name={t("you")} reps={SAMPLE.you} label={t("cleanRepsLabel")} />
        <Side className="in-r bg-green" name={t("ghostName")} reps={SAMPLE.ghost} label={t("ghostRival")} />
        <span
          aria-hidden
          className="absolute top-1/2 left-1/2 grid h-[54px] w-[54px] -translate-1/2 place-items-center rounded-full border-3 border-green bg-white text-xl font-extrabold text-green"
        >
          VS
        </span>
      </div>

      <div className="flex flex-col gap-3" aria-hidden>
        <div className="h-4 rounded-lg bg-sand">
          <div className="you h-4 rounded-lg bg-clay" style={width(SAMPLE.you)} />
        </div>
        <div className="h-4 rounded-lg bg-sand">
          <div className="foe h-4 rounded-lg bg-green" style={width(SAMPLE.ghost)} />
        </div>
      </div>

      <NoteCard title={t("commentary")}>{t("duelLine")}</NoteCard>

      <div className="mt-auto flex flex-col gap-2.5">
        <SoonButton label={t("inviteFriend")} className="bg-green text-white" />
        <SoonButton label={t("rematch")} className="border border-line" />
      </div>
    </div>
  );
}

function Side({ className, name, reps, label }: { className: string; name: string; reps: number; label: string }) {
  return (
    <div className={`flex min-w-0 flex-col rounded-3xl px-3 py-5 ${className}`}>
      <p className="my-auto text-lg leading-tight font-extrabold uppercase">{name}</p>
      <p className="score mt-1 text-[5rem]">{reps}</p>
      <p className="text-sm font-bold">{label}</p>
    </div>
  );
}
