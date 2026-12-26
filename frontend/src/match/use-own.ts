"use client";

import { useSyncExternalStore } from "react";
import { subscribeToSettings, writeSetting } from "@/lib/storage";
import type { OwnExercise } from "@/tracking/exercises";
import { currentOwn, MAX_NAME, MAX_OWN, OWN_KEY, type Own } from "@/tracking/moves";

const NONE: Own[] = [];
const keep = (own: Own[]) => writeSetting(OWN_KEY, JSON.stringify(own));

/** The exercises the player made, kept on this device. Newest first. */
export const useOwn = () => useSyncExternalStore(subscribeToSettings, currentOwn, () => NONE);

/** Saves a new one and returns its id. */
export function addOwn({ name, signal, full }: Omit<Own, "id">): OwnExercise {
  const id: OwnExercise = `own:${Array.from(crypto.getRandomValues(new Uint8Array(4)), (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
  keep([{ id, name: name.trim().slice(0, MAX_NAME), signal, full }, ...currentOwn()].slice(0, MAX_OWN));
  return id;
}
export const removeOwn = (id: OwnExercise) => keep(currentOwn().filter((own) => own.id !== id));
