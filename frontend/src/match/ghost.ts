import type { BuiltIn } from "../tracking/exercises.ts";
import { DUEL_SECONDS, toExercise } from "./duel.ts";
import { RIVALS } from "./rivals.ts";

/** A recorded race: the second at which each clean rep landed. */
export type Run = number[];
export type Runs = Partial<Record<BuiltIn, Run>>;
export type Ghost = { who: "self" | "chhotu"; run: Run };

const isRun = (value: unknown): value is Run =>
  Array.isArray(value) && value.length > 0 && value.length <= 300 && value.every((at) => Number.isFinite(at) && at >= 0 && at <= DUEL_SECONDS);

/** Reads the saved best runs. Anything damaged is skipped. */
export function parseRuns(saved: string | null): Runs {
  try {
    const all: unknown = JSON.parse(saved ?? "{}");
    if (!all || typeof all !== "object") return {};
    return Object.fromEntries(Object.entries(all).filter(([exercise, run]) => toExercise(exercise) && isRun(run)));
  } catch {
    return {};
  }
}

/** The runs with this one added, or null if it is no better than the best so far. */
export function withRun(runs: Runs, exercise: BuiltIn, run: Run): Runs | null {
  return run.length > (runs[exercise]?.length ?? 0) ? { ...runs, [exercise]: run } : null;
}

/** Who to race: your own best run, or the first bot rival at a steady pace until there is one. */
export function ghostFor(runs: Runs, exercise: BuiltIn): Ghost {
  const own = runs[exercise];
  if (own) return { who: "self", run: own };
  const { pace } = RIVALS[0];
  return { who: "chhotu", run: Array.from({ length: Math.floor(DUEL_SECONDS / pace) }, (_, i) => (i + 1) * pace) };
}

/** The longest a ghost takes over one rep. With more time than that, it stands and waits. */
const REP_SECONDS = 2.5;
/** How far the ghost is through a rep, from 0 to 1, so that each one ends just when it scores. */
export function ghostRep(run: Run, seconds: number): number {
  const next = run.findIndex((at) => at > seconds);
  if (next < 0) return 0;
  const length = Math.min(REP_SECONDS, run[next] - (run[next - 1] ?? 0));
  return Math.max(0, 1 - (run[next] - seconds) / length);
}

/** The ghost's clean reps after this many seconds. */
export const ghostNow = (run: Run, seconds: number) => run.filter((at) => at <= seconds).length;
