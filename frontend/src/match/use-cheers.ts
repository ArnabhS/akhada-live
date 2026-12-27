"use client";

import { useEffect, useState } from "react";
import { withCheer, type Cheer, type ShownCheer } from "./stadium";

const SHOWN_MS = 6000;

/** The cheers on the screen. They go away once no new one has come for a while. */
export function useCheers() {
  const [cheers, setCheers] = useState<ShownCheer[]>([]);
  const last = cheers.at(-1)?.n;
  useEffect(() => {
    if (!last) return;
    const timer = setTimeout(() => setCheers([]), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [last]);
  return { cheers, add: (cheer: Cheer) => setCheers((all) => withCheer(all, cheer)) };
}
