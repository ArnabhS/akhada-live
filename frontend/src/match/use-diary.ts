"use client";

import { useEffect, useSyncExternalStore } from "react";
import { readDiaryNote } from "@/lib/api";
import { readSetting, subscribeToSettings, writeSetting } from "@/lib/storage";
import { latestNote, parseNotes, plannedRounds, withNote, type Note } from "./diary";
import type { Round } from "./history";
import { useSavedDrill } from "./use-drill";
import { usePlan } from "./use-plan";
import { useMatches } from "./use-matches";

const STORAGE_KEY = "akhada.diary";
const SKIPPED_KEY = "akhada.diary.skipped";
const NONE: Note[] = [];

let cached: { saved: string | null; notes: Note[] } = { saved: null, notes: NONE };

function currentNotes(): Note[] {
  const saved = readSetting(STORAGE_KEY);
  if (saved !== cached.saved) cached = { saved, notes: parseNotes(saved) };
  return cached.notes;
}
const keep = (notes: Note[]) => writeSetting(STORAGE_KEY, JSON.stringify(notes));

/** Notes kept on this device, newest first. */
export const useNotes = () => useSyncExternalStore(subscribeToSettings, currentNotes, () => NONE);
export const saveNote = (note: Note) => keep(withNote(currentNotes(), note));
export const removeNote = (at: string) => keep(currentNotes().filter((note) => note.at !== at));

/** The match the player chose not to write about. */
export const useSkipped = () => useSyncExternalStore(subscribeToSettings, () => readSetting(SKIPPED_KEY), () => null);
export const skipNote = (at: string) => writeSetting(SKIPPED_KEY, at);

const reading = new Set<string>();

/** Has Drona read a note once. If it fails there is no offer, and the match stays as it was. */
async function read({ at, text, raw }: Note) {
  const key = `${at} ${text}`;
  if (reading.has(key)) return;
  reading.add(key);
  try {
    const advice = await readDiaryNote({ text, raw });
    // The player may have changed or deleted the note meanwhile.
    const now = currentNotes().find((note) => note.at === at);
    if (advice && now?.text === text && !now.advice) saveNote({ at, text, advice });
  } catch {
    // Read again on the next visit to one of these screens.
  } finally {
    reading.delete(key);
  }
}

/** The note about the last match. It is read by Drona as soon as it is there, so the offer is ready in time. */
export function useLatestNote(): Note | undefined {
  const note = latestNote(useMatches(), useNotes());
  useEffect(() => {
    if (note && !note.advice) void read(note);
  }, [note]);
  return note;
}

/** The rounds of the next match. */
export const useNextRounds = (): Round[] => plannedRounds(useMatches(), useNotes(), usePlan(), useSavedDrill());
