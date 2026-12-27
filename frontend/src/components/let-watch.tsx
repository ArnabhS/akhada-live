"use client";

import { Eye } from "lucide-react";
import { useState } from "react";
import type { useShow } from "@/match/use-show";
import { useLanguage } from "./language-provider";

/** The player's side of the stands: turn it on, send the link, see how many are there, stop. */
export function LetWatch({ show, small }: { show: ReturnType<typeof useShow>; small: boolean }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const { link } = show;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link!);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  async function share() {
    if (typeof navigator.share !== "function") return copy();
    try {
      await navigator.share({ text: t("stadiumInvite"), url: link! });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) await copy();
    }
  }

  const count = (
    <p role="status" data-testid="watching" className="flex min-w-0 flex-1 items-center gap-2 leading-tight font-extrabold">
      <Eye aria-hidden size={20} className="shrink-0 text-green" />
      {show.online ? t("watching", { n: show.watching }) : t("reconnecting")}
    </p>
  );
  const stop = (
    <button type="button" onClick={show.stop} className="press min-h-11 shrink-0 rounded-[14px] px-2.5 font-extrabold text-clay">
      {t("stadiumStop")}
    </button>
  );
  const send = (
    <button type="button" onClick={share} disabled={!link} data-testid="send-watch" className="press min-h-11 shrink-0 rounded-[14px] bg-green px-3.5 py-1 leading-tight font-extrabold text-white disabled:bg-muted">
      {t(copied ? "linkCopied" : "stadiumShare")}
    </button>
  );

  if (small) {
    if (!show.on) return null;
    return (
      <section className="flex shrink-0 items-center gap-1 rounded-[16px] bg-white py-0.5 pr-1 pl-3">
        {count}
        {stop}
      </section>
    );
  }
  return (
    <section className="shrink-0 rounded-[18px] bg-white px-4 py-3 leading-tight">
      {show.on ? (
        <>
          <div className="flex items-center gap-1">
            {count}
            {stop}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
            {send}
            {link && (
              <a href={link} target="_blank" rel="noreferrer" data-testid="open-watch" className="inline-flex min-h-11 items-center font-bold text-green underline underline-offset-4">
                {t("stadiumOpen")}
              </a>
            )}
          </div>
        </>
      ) : (
        <div>
          <div className="flex items-center gap-2">
            <Eye aria-hidden size={22} className="shrink-0 text-green" />
            <h2 className="min-w-0 flex-1 font-extrabold">{t("stadiumTitle")}</h2>
          </div>
          <p className="mt-1 mb-2 text-sm leading-snug text-muted">{t(show.failed ? "stadiumFailed" : "stadiumPrivacy")}</p>
          <button type="button" onClick={show.start} data-testid="let-watch" className="press min-h-11 shrink-0 rounded-[14px] bg-green px-3.5 font-extrabold text-white">
            {t("stadiumOn")}
          </button>
        </div>
      )}
    </section>
  );
}
