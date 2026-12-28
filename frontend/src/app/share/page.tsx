"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/components/language-provider";
import { PageTitle } from "@/components/top-bar";
import { SITE_HOST, SITE_URL } from "@/lib/site";
import { totalClean } from "@/match/history";
import { beatRival } from "@/match/rivals";
import { drawCard } from "@/match/share-card";
import { useMatches } from "@/match/use-matches";

const canSend = (file: File) => typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });

export default function SharePage() {
  const { t } = useLanguage();
  const last = useMatches().at(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [notice, setNotice] = useState<"cardSaved" | "cardFailed" | null>(null);

  const won = !!last && beatRival(last);
  const headline = won && last.rival ? t("iBeat", { name: t(last.rival.id) }) : t("myMatch");
  const reps = last ? totalClean(last) : 0;
  const challenge = t("canYou");
  const quote = last?.quote;

  // The file is made ahead of the tap, because phones only open the share sheet straight after one.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let stale = false;
    drawCard(canvas, { headline, reps, challenge, link: SITE_HOST, quote }, () => stale).then(
      () =>
        !stale &&
        canvas.toBlob((blob) => {
          if (stale) return;
          setFile(blob && new File([blob], "akhada-live.png", { type: "image/png" }));
          setNotice(blob ? null : "cardFailed");
        }, "image/png"),
      () => !stale && setNotice("cardFailed"),
    );
    return () => {
      stale = true;
    };
  }, [headline, reps, challenge, quote]);

  async function share() {
    if (!file) return;
    setNotice(null);
    if (canSend(file)) {
      try {
        await navigator.share({ files: [file], text: `${headline}: ${reps} ${challenge} ${SITE_URL}` });
        return;
      } catch (error) {
        // Closing the share sheet is not a failure. For anything else, save the card instead.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setNotice("cardSaved");
  }

  return (
    <div className="flex flex-1 flex-col gap-3">
      <PageTitle title={t(won ? "shareWin" : "shareScore")} />
      {last ? (
        <>
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={`Akhada Live. ${headline}. ${reps} ${challenge} ${quote ? `“${quote}” ` : ""}${SITE_HOST}`}
            className="rise aspect-[9/10] w-full rounded-[28px] bg-clay"
          />
          <p className="text-center text-muted">{t("noCameraImage")}</p>
        </>
      ) : (
        <p className="my-auto text-center text-xl leading-snug font-bold">{t("noMatches")}</p>
      )}

      <div className="mt-auto flex flex-col gap-1 text-center">
        <p role="status" className="min-h-6 font-bold">
          {notice && t(notice)}
        </p>
        {last && (
          <button
            type="button"
            onClick={share}
            disabled={!file}
            className="press min-h-15 rounded-[20px] bg-green px-4 text-[1.2rem] leading-tight font-extrabold text-white disabled:bg-muted"
          >
            {t(file && !canSend(file) ? "saveCard" : "shareCard")}
          </button>
        )}
        <Link href="/ladder" className="flex min-h-11 items-center justify-center text-green">
          {t("seeLadder")}
        </Link>
      </div>
    </div>
  );
}
