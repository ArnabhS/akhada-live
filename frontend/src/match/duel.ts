import { BUILT_IN, type BuiltIn } from "../tracking/exercises.ts";

export type Phase = "waiting" | "ready" | "countdown" | "live" | "counting" | "over";
/** `ghost` marks a recorded opponent: your own best run, or the first bot rival. */
export type Player = { name: string; online: boolean; ready: boolean; again: boolean; clean: number; ghost?: "self" | "chhotu" };
/** A duel as the server sees it. `left` is the time to the end of this phase, in milliseconds. */
export type Room = { code: string; exercise: BuiltIn; phase: Phase; left: number; you: Player; rival: Player | null };
/** Why the server closed the duel for good. */
export type End = "gone" | "full" | "busy" | "left" | "moved";
export type Seat = { room: string; key: string };
/** `poses` means the server can pass on where the players' joints are. */
export type Message = { seat: Seat; poses?: boolean } | { pose: unknown } | { room: Room } | { line: { id: string; text: string } } | { end: End };

export const DUEL_SECONDS = 60;

export const toExercise = (value: string | null): BuiltIn | null => BUILT_IN.find((exercise) => exercise === value) ?? null;

export function result({ you, rival }: Room): "won" | "lost" | "draw" {
  const lead = you.clean - (rival?.clean ?? 0);
  return lead > 0 ? "won" : lead < 0 ? "lost" : "draw";
}

/** How long to wait before the next try at connecting: longer each time, up to 8 seconds. */
export const retryDelay = (tries: number) => Math.min(8000, 500 * 2 ** tries);

/** How full a player's bar is. Twenty clean reps fill it, or the leader's count once someone passes that. */
export const barWidth = (clean: number, other: number) => `${(clean / Math.max(20, clean, other)) * 100}%`;
