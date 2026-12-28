"use client";

import { useSyncExternalStore } from "react";
import { readSetting, subscribeToSettings, writeSetting } from "@/lib/storage";
import { answered, parseRung, ringNow, type Ring } from "./ring";
import { useLatestNote } from "./use-diary";
import { currentMatches, useMatches } from "./use-matches";

const STORAGE_KEY = "akhada.rung";
/** The day on the player's own clock. */
const today = () => new Date().toLocaleDateString("en-CA");
const read = () => `${today()} ${readSetting(STORAGE_KEY) ?? ""}`;

/** The rival who is calling, and a way to say the call was answered or declined. */
export function useRing(why: Ring["why"]): [Ring | null, (ring: Ring) => void] {
  // Unknown while the page is being built, so nobody calls then.
  const state = useSyncExternalStore(subscribeToSettings, read, () => null);
  const matches = useMatches();
  const sore = useLatestNote()?.advice?.change === "avoid";
  const ring = state === null ? null : ringNow(why, matches, parseRung(state.slice(11) || null), state.slice(0, 10), sore);
  return [ring, (done) => writeSetting(STORAGE_KEY, JSON.stringify(answered(done, parseRung(readSetting(STORAGE_KEY)), currentMatches(), today())))];
}
