import { safeExercise, type Part } from "./changes.ts";

/** What comes next: a question, or what to do. The backend decides the same way for spoken answers (backend/pain.py). */
export type PainStep = "where" | "howMuch" | "spare" | "strong" | "stop" | "urgent";

const URGENT: Part[] = ["chest", "breath", "head"];

/** The parts the player can tap. The last one covers chest, head and breathing. */
export const SORE = ["knee", "leg", "hip", "back", "shoulder", "arm", "neck", "chest"] as const satisfies readonly Part[];
export const SORE_NAMES = {
  knee: "partKnee",
  leg: "partLeg",
  hip: "partHip",
  back: "partBack",
  shoulder: "partShoulder",
  arm: "partArm",
  neck: "partNeck",
  chest: "partChest",
} as const;

/** The step after the player tapped where it hurts, or how much. */
export function painStep(part: Part, howBad?: "mild" | "strong"): PainStep {
  if (URGENT.includes(part)) return "urgent";
  if (howBad === "strong") return "strong";
  if (part === "other") return "where";
  if (!safeExercise(part)) return "stop";
  return howBad ? "spare" : "howMuch";
}
