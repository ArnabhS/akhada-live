import type { Check, Exercise } from "@/tracking/exercises";
import type { CloseCall } from "@/tracking/rep-counter";
import type { RivalId } from "@/match/rivals";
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
};

export type ProductStatus = { product: string; model: string; ok: boolean; detail: string; ms: number };

const TIMEOUT_MS = 25_000;

async function call(path: string, body?: object, signal?: AbortSignal): Promise<Response> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const response = await fetch(`/api/${path}`, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(typeof data?.detail === "string" ? data.detail : `The server answered ${response.status}.`);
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

export async function checkProducts(): Promise<ProductStatus[]> {
  return (await call("status", {})).json();
}
