"use client";

import { useSyncExternalStore } from "react";
import { readSetting, subscribeToSettings, writeSetting } from "@/lib/storage";

const STORAGE_KEY = "akhada.demo";

/** Whether each exercise starts with a demo and a practice rep. On unless the player turns it off. */
export function useDemoSetting(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(
    subscribeToSettings,
    () => readSetting(STORAGE_KEY) !== "off",
    () => true,
  );
  return [on, (next) => writeSetting(STORAGE_KEY, next ? "on" : "off")];
}
