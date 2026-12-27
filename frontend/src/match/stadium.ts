import type { Moment } from "../lib/api";
import type { Exercise } from "../tracking/exercises.ts";

/** Who is watching, as the player sees and hears it. Picked from a list, so nobody types a name. */
export const FANS = ["friend", "mother", "father", "grandmother", "grandfather", "sister", "brother", "coach"] as const;
export type Fan = (typeof FANS)[number];
export const TAPS = ["clap", "more", "shabash"] as const;
export type Tap = (typeof TAPS)[number];

/** The most spoken cheers from one viewer in one match. The server has the last word. */
export const VOICES_EACH = 3;
export const CHEER_SECONDS = 5;

/** How the player's match stands, for the people watching. `held` is for holds; below zero they are getting ready. */
export type Show = {
  phase: "ready" | "demo" | "practice" | "playing" | "paused" | "rest" | "done";
  exercise: Exercise | "own";
  round: number;
  rounds: number;
  target: number;
  reps: number;
  clean: number;
  combo: number;
  seconds: number;
  held: number;
};

/** `id` gets a spoken cheer said in the player's language. */
export type Cheer = { who: Fan } & ({ tap: Tap } | { text: string; id?: string });
export type ShownCheer = Cheer & { n: number };

/** What the commentator said: a prepared line by its name, or one written live. */
export type Said = { key: string } | { moment: Omit<Moment, "language">; id: string };

const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T => list.includes(value as T);

/** Checks a cheer from the server. Someone we do not know yet is a friend. */
export function toCheer(value: unknown): Cheer | null {
  const { who, tap, text, id } = (value ?? {}) as Record<string, unknown>;
  const fan = { who: isOneOf(FANS, who) ? who : "friend" } as const;
  if (typeof text === "string" && text) return { ...fan, text, id: typeof id === "string" ? id : undefined };
  return isOneOf(TAPS, tap) ? { ...fan, tap } : null;
}

export const SHOWN_CHEERS = 3;
/** The newest cheers, the last one at the end. */
export const withCheer = (list: ShownCheer[], cheer: Cheer): ShownCheer[] => [...list, { ...cheer, n: (list.at(-1)?.n ?? 0) + 1 }].slice(-SHOWN_CHEERS);
