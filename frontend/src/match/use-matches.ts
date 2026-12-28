"use client";

import { useSyncExternalStore } from "react";
import { readSetting, subscribeToSettings, writeSetting } from "@/lib/storage";
import { MAX_KEPT, parseMatches, type Match } from "./history";

const STORAGE_KEY = "akhada.matches";
const NONE: Match[] = [];

let cached: { saved: string | null; matches: Match[] } = { saved: null, matches: NONE };

export function currentMatches(): Match[] {
  const saved = readSetting(STORAGE_KEY);
  if (saved !== cached.saved) cached = { saved, matches: parseMatches(saved) };
  return cached.matches;
}

/** Matches played on this device, newest first. */
export function useMatches(): Match[] {
  return useSyncExternalStore(subscribeToSettings, currentMatches, () => NONE);
}

export function saveMatch(match: Match) {
  writeSetting(STORAGE_KEY, JSON.stringify([match, ...currentMatches()].slice(0, MAX_KEPT)));
}

/** Changes a saved match, such as the headline the player chose. */
export function updateMatch(at: string, change: Partial<Pick<Match, "quote" | "hurt" | "inPaper">>) {
  writeSetting(STORAGE_KEY, JSON.stringify(currentMatches().map((match) => (match.at === at ? { ...match, ...change } : match))));
}
