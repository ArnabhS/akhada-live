"use client";

import { useEffect, useSyncExternalStore } from "react";
import { askDrill } from "@/lib/api";
import { readSetting, subscribeToSettings, writeSetting } from "@/lib/storage";
import { mistakesOf, parseDrill, type SavedDrill } from "./drill";
import type { Match } from "./history";
import { currentMatches, useMatches } from "./use-matches";

const STORAGE_KEY = "akhada.drill";
let cached: { saved: string | null; drill: SavedDrill | null } = { saved: null, drill: null };

function currentDrill(): SavedDrill | null {
  const saved = readSetting(STORAGE_KEY);
  if (saved !== cached.saved) cached = { saved, drill: parseDrill(saved) };
  return cached.drill;
}
const save = (drill: SavedDrill) => writeSetting(STORAGE_KEY, JSON.stringify(drill));
export const answerDrill = (drill: SavedDrill, answer: SavedDrill["answer"]) => save({ ...drill, answer });

/** The drill that belongs to the last match, answered or not. */
export function useSavedDrill(): SavedDrill | null {
  const drill = useSyncExternalStore(subscribeToSettings, currentDrill, () => null);
  const [last] = useMatches();
  return drill && drill.at === last?.at ? drill : null;
}

const asking = new Set<string>();

/** Asks once for each match. If it fails there is no offer, and it is asked again on the next visit. */
async function ask(matches: Match[]) {
  const { at } = matches[0];
  const mistakes = mistakesOf(matches);
  if (!mistakes.length || asking.has(at)) return;
  asking.add(at);
  try {
    const drill = await askDrill(mistakes);
    if (drill && currentMatches()[0]?.at === at && currentDrill()?.at !== at) save({ ...drill, at });
  } catch {
    // The next match simply has no drill.
  } finally {
    asking.delete(at);
  }
}

/** The drill to offer after the last match. Never after pain. */
export function useDrill(hurt: boolean): SavedDrill | null {
  const matches = useMatches();
  const drill = useSavedDrill();
  const wanted = !!matches.length && !drill && !hurt;
  useEffect(() => {
    if (wanted) void ask(matches);
  }, [wanted, matches]);
  return hurt ? null : drill;
}
