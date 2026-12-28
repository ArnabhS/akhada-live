"use client";

import { useEffect, useRef } from "react";
import type { Turn } from "@/match/press";
import { useLanguage } from "./language-provider";

/** What was said on a call, newest at the bottom. */
export function Turns({ turns, agent }: { turns: Turn[]; agent: string }) {
  const { t } = useLanguage();
  const listRef = useRef<HTMLOListElement>(null);
  // Also when the list gets smaller, as buttons appear below it.
  useEffect(() => {
    const list = listRef.current!;
    const down = () => list.scrollTo({ top: list.scrollHeight });
    down();
    const size = new ResizeObserver(down);
    size.observe(list);
    return () => size.disconnect();
  }, [turns]);
  return (
    <ol ref={listRef} className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto" aria-live="polite">
      {turns.map(({ who, text }, i) => (
        <li
          key={i}
          className={`max-w-[88%] rounded-[22px] px-4 py-3 ${who === "you" ? "self-end rounded-br-md bg-sand" : "self-start rounded-bl-md bg-white"}`}
        >
          <p className="text-[0.82rem] font-bold text-muted">{who === "you" ? t("you") : agent}</p>
          <p className="text-[1.15rem] leading-snug font-bold">{text}</p>
        </li>
      ))}
    </ol>
  );
}
