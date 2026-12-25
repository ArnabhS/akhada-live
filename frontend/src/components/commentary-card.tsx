"use client";

import { Volume2, VolumeX } from "lucide-react";
import { webLanguage } from "@/lib/languages";
import type { Line } from "@/match/use-commentator";
import { useLanguage } from "./language-provider";

const BARS = [14, 26, 11, 30, 18, 24, 9, 28, 16, 21];

export function CommentaryCard({
  line,
  failed,
  speaking,
  muted,
  onToggleMuted,
}: {
  line: Line | null;
  failed: boolean;
  speaking: boolean;
  muted: boolean;
  onToggleMuted: () => void;
}) {
  const { t } = useLanguage();
  const VoiceIcon = muted ? VolumeX : Volume2;
  return (
    <section className="mt-3 rounded-2xl bg-cream py-3 pr-3 pl-4">
      <div className="flex items-center gap-3">
        <h2 className="font-semibold text-orange-deep">{t("commentary")}</h2>
        <span aria-hidden className={`flex h-8 flex-1 items-center gap-1 ${speaking ? "speaking" : ""}`}>
          {BARS.map((height, index) => (
            <span
              key={index}
              className={`w-[3px] rounded-full ${speaking ? "bg-orange" : "bg-orange/30"}`}
              style={{ height: speaking ? height : 4, animationDelay: `${index * -83}ms` }}
            />
          ))}
        </span>
        <button
          type="button"
          onClick={onToggleMuted}
          aria-label={t(muted ? "voiceOn" : "voiceOff")}
          className="press grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white"
        >
          <VoiceIcon aria-hidden size={20} />
        </button>
      </div>
      <div aria-live="polite" className="pr-1 pb-1">
        {line ? (
          <p lang={webLanguage(line.language)} className="text-[1.35rem] leading-snug font-semibold">
            {line.text}
          </p>
        ) : (
          !failed && <p className="text-lg leading-snug">{t("commentaryIntro")}</p>
        )}
        {failed && <p className="mt-1 text-bad-ink">{t("lineFailed")}</p>}
      </div>
    </section>
  );
}
