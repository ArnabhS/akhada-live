import type { Check, Exercise } from "@/tracking/exercises";
import type { CloseCall } from "@/tracking/rep-counter";
import type { RivalId } from "@/match/rivals";
import type { Part } from "@/match/changes";
import { toAdvice, type Advice } from "@/match/diary";
import type { PaperRow } from "@/match/plan";
import type { Board, Score } from "@/match/tournament";
import type { LanguageCode } from "./languages";

export type Moment = {
  language: LanguageCode;
  kind: "start" | "rep" | "roundOver" | "matchOver";
  exercise: Exercise;
  rep: number;
  target: number;
  clean: number;
  faults: Check[];
  /** Clean reps in a row with this one, or the run that this bad rep ended. */
  combo: number;
  /** Before a round: explain the move or, with faults, how to fix the practice rep. */
  demo?: boolean;
  /** The bot rival and their clean reps in the whole match, with the player's own. */
  rival?: { id: RivalId; clean: number; player: number };
  /** A 60-second ghost race: who the player is up against, their clean reps so far, and the seconds left. */
  race?: { against: "self" | "chhotu"; clean: number; left: number };
};

export type ProductStatus = { product: string; model: string; ok: boolean; detail: string; ms: number };

const TIMEOUT_MS = 25_000;
const PHOTO_TIMEOUT_MS = 60_000;

export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function call(path: string, body?: object | Blob, signal?: AbortSignal, ms = TIMEOUT_MS): Promise<Response> {
  const timeout = AbortSignal.timeout(ms);
  const clip = body instanceof Blob;
  const response = await fetch(`/api/${path}`, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": clip ? body.type || "audio/webm" : "application/json" } : undefined,
    body: clip ? body : body && JSON.stringify(body),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(typeof data?.detail === "string" ? data.detail : `The server answered ${response.status}.`, response.status);
  }
  return response;
}

export async function writeLine(moment: Moment, signal: AbortSignal): Promise<{ id: string; text: string }> {
  return (await call("commentary", moment, signal)).json();
}

export async function speakLine(id: string, signal: AbortSignal): Promise<Blob> {
  return (await call(`speech/${id}`, undefined, signal)).blob();
}

export async function askUmpire(
  question: CloseCall & { exercise: Exercise; rep: number },
): Promise<{ clean: boolean; percent: number }> {
  return (await call("umpire", question)).json();
}

/** What Drona decided. `text` is the reply, and `id` gets it spoken. */
export type Decision = { id: string; text: string } & (
  | { action: "rest" | "pause" | "resume" | "end" | "answer" }
  | { action: "fewer_reps"; reps: number }
  | { action: "swap" | "add"; exercise: Exercise }
  | { action: "pain"; part: Part }
);

/** Turns a voice clip into text. The text is empty if nothing was heard. */
export async function hear(clip: Blob, signal: AbortSignal): Promise<{ id: string; text: string }> {
  return (await call("hear", clip, signal)).json();
}

/** `heard` is the id from `hear`. `after` is the id of what was said just before, for "why?" and "less than that". */
export async function askDrona(
  question: { heard: string; after?: string; language: LanguageCode; exercise: Exercise; rep: number; target: number; faults: Check[] },
  signal: AbortSignal,
): Promise<Decision> {
  return (await call("drona", question, signal)).json();
}

/** Sarvam Dictate's tidy note, and the words before tidying. Both are empty if nothing was heard. */
export async function writeDiaryNote(clip: Blob, signal: AbortSignal): Promise<{ text: string; raw: string }> {
  return (await call("diary", clip, signal)).json();
}

/** The one change Drona would make to the next match. */
export async function readDiaryNote(note: { text: string; raw?: string }): Promise<Advice | undefined> {
  return toAdvice(await (await call("diary/advice", note)).json());
}

/** Reads a photo of a workout plan. Empty if there is no exercise on it. */
export async function readPlanPhoto(photo: Blob, signal: AbortSignal): Promise<PaperRow[]> {
  return (await (await call("plan", photo, signal, PHOTO_TIMEOUT_MS)).json()).items;
}

export async function checkProducts(): Promise<ProductStatus[]> {
  return (await call("status", {})).json();
}

/** The tournament board, or null while there is none. */
export async function getBoard(device: string | null): Promise<Board | null> {
  const { open, ...board } = await (await call("tournament", { device })).json();
  return open ? board : null;
}

export async function suggestName(): Promise<string> {
  return (await (await call("tournament/name", {})).json()).name;
}

export async function joinTournament(device: string, name: string): Promise<{ name: string }> {
  return (await call("tournament/join", { device, name })).json();
}

export async function leaveTournament(device: string): Promise<void> {
  await call("tournament/leave", { device });
}

export async function sendScore(device: string, score: Score): Promise<void> {
  await call("tournament/score", { device, ...score });
}
