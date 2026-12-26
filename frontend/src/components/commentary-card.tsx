"use client";

import { Volume2, VolumeX } from "lucide-react";
import { webLanguage } from "@/lib/languages";
import type { Line } from "@/match/use-commentator";
import { useLanguage } from "./language-provider";
import { NoteCard } from "./note-card";

const BAR_DELAYS = [0, 0.2, 0.45, 0.1, 0.35, 0.6];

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
    <NoteCard
      title={t(line?.coach ? "dronaSays" : "commentary")}
      className="relative min-h-33"
      extra={
        <>
          <svg width="70" height="18" viewBox="0 0 70 18" aria-hidden className="fill-clay">
            {BAR_DELAYS.map((delay, index) => (
              <rect
                key={index}
                className={speaking ? "bar" : ""}
                style={{ animationDelay: `${delay}s` }}
                x={index * 11}
                y={speaking ? 0 : 7}
                width="4"
                height={speaking ? 18 : 4}
                rx="2"
              />
            ))}
          </svg>
          <button
            type="button"
            onClick={onToggleMuted}
            aria-label={t(muted ? "voiceOn" : "voiceOff")}
            className="press absolute top-1 right-1.5 grid h-11 w-11 place-items-center rounded-full text-clay"
          >
            <VoiceIcon aria-hidden size={20} />
          </button>
        </>
      }
    >
      <div aria-live="polite">
        {line ? (
          <p lang={webLanguage(line.language)} className={line.text.length > 75 ? "text-[1.1rem]" : ""}>
            {line.text}
          </p>
        ) : (
          !failed && <p>{t("commentaryIntro")}</p>
        )}
        {failed && <p className="text-base font-medium text-clay">{t("lineFailed")}</p>}
      </div>
    </NoteCard>
  );
}
