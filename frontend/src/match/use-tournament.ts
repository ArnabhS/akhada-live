"use client";

import { useSyncExternalStore } from "react";
import { ApiError, joinTournament, leaveTournament, sendScore } from "@/lib/api";
import { readSetting, subscribeToSettings, writeSetting } from "@/lib/storage";
import { fitsBoard, parseEntry, toScore, unsent, type Entry } from "./tournament";
import { currentMatches } from "./use-matches";

const DEVICE_KEY = "akhada.device";
const ENTRY_KEY = "akhada.tournament";

let cached: { saved: string | null; entry: Entry | null } = { saved: null, entry: null };

function currentEntry(): Entry | null {
  const saved = readSetting(ENTRY_KEY);
  if (saved !== cached.saved) cached = { saved, entry: parseEntry(saved) };
  return cached.entry;
}

const saveEntry = (entry: Entry | null) => writeSetting(ENTRY_KEY, JSON.stringify(entry));

/** The player's tournament entry on this device, or null if they have not joined. */
export function useEntry(): Entry | null {
  return useSyncExternalStore(subscribeToSettings, currentEntry, () => null);
}

/** The random id that stands for this device. Made only when the player joins. */
export const deviceId = (): string | null => (currentEntry() ? readSetting(DEVICE_KEY) : null);

function makeDeviceId(): string {
  const kept = readSetting(DEVICE_KEY);
  if (kept) return kept;
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
  writeSetting(DEVICE_KEY, id);
  return id;
}

/** Joins, or changes the name. The match just played counts too. */
export async function join(name: string) {
  const { name: accepted } = await joinTournament(makeDeviceId(), name);
  saveEntry({ name: accepted, sent: currentEntry()?.sent ?? "" });
  await sendScores();
}

/** Takes the name and every score off the server. */
export async function leave() {
  const device = deviceId();
  if (device) await leaveTournament(device);
  saveEntry(null);
}

let sending: Promise<void> | null = null;

/** Hands in matches not sent yet. Does nothing for players who have not joined, and never throws. */
export function sendScores(): Promise<void> {
  sending ??= handIn().finally(() => {
    sending = null;
  });
  return sending;
}

async function handIn() {
  const device = deviceId();
  const entry = currentEntry();
  if (!device || !entry) return;
  for (const match of unsent(currentMatches(), entry)) {
    try {
      if (fitsBoard(match)) await sendScore(device, toScore(match));
    } catch (error) {
      // Refused for good: move on. Anything else is tried again the next time.
      if (!(error instanceof ApiError && [409, 422].includes(error.status))) return;
    }
    // The player may have left or changed their name meanwhile.
    const latest = currentEntry();
    if (!latest) return;
    saveEntry({ ...latest, sent: match.at });
  }
}
