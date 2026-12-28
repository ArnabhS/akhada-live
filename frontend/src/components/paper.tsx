"use client";

import { useEffect, useState } from "react";
import { getPaper, type Paper } from "@/lib/api";
import { webLanguage, type LanguageCode } from "@/lib/languages";
import { useLanguage } from "./language-provider";

/** Akhada Samachar, the morning paper. Shows nothing until there is one, so the board never waits for it. */
export function MorningPaper() {
  const { language, t } = useLanguage();
  const [got, setGot] = useState<{ language: LanguageCode; paper: Paper | null } | null>(null);
  useEffect(() => {
    const request = new AbortController();
    getPaper(language, request.signal).then((paper) => !request.signal.aborted && setGot({ language, paper }));
    return () => request.abort();
  }, [language]);

  const paper = got?.language === language ? got.paper : null;
  if (!paper) return null;
  const date = new Intl.DateTimeFormat(webLanguage(language), { day: "numeric", month: "long", numberingSystem: "latn", timeZone: "UTC" }).format(new Date(paper.day));
  return (
    <article data-testid="paper" className="rise mt-4 bg-white px-5 pt-3 pb-4 shadow-[0_3px_0_var(--color-line)]">
      <header className="flex items-baseline justify-between gap-3 border-b-2 border-ink pb-1.5 leading-tight font-bold">
        <span className="text-[1.05rem] font-extrabold">{t("paperName")}</span>
        <time dateTime={paper.day} className="shrink-0 text-sm">
          {date}
        </time>
      </header>
      <div lang={webLanguage(paper.language)}>
        <h2 className="mt-3 text-[1.6rem] leading-[1.2] font-extrabold break-words">{paper.headline}</h2>
        <p className="mt-2 leading-snug whitespace-pre-line break-words">{paper.story}</p>
      </div>
      {paper.quotes.map(({ name, text }) => (
        <figure key={name} className="mt-3 border-t border-line pt-3">
          <blockquote className="text-[1.15rem] leading-snug font-extrabold break-words">“{text}”</blockquote>
          <figcaption className="mt-1 text-sm text-muted">{name}</figcaption>
        </figure>
      ))}
      <p className="mt-3 text-sm leading-snug text-muted">{t("paperBy")}</p>
    </article>
  );
}
