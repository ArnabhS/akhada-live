"use client";

import { useSyncExternalStore } from "react";
import { readSetting, subscribeToSettings, writeSetting } from "@/lib/storage";
import { parsePlan, type PlanItem } from "./plan";

const STORAGE_KEY = "akhada.plan";
let cached: { saved: string | null; plan: PlanItem[] | null } = { saved: null, plan: null };

function currentPlan(): PlanItem[] | null {
  const saved = readSetting(STORAGE_KEY);
  if (saved !== cached.saved) cached = { saved, plan: parsePlan(saved) };
  return cached.plan;
}

/** The player's own plan, kept on this device. Null means the app picks each match. */
export const usePlan = () => useSyncExternalStore(subscribeToSettings, currentPlan, () => null);
export const savePlan = (plan: PlanItem[] | null) => writeSetting(STORAGE_KEY, JSON.stringify(plan));
