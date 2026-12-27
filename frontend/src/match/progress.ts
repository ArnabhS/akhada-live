import type { Exercise } from "../tracking/exercises.ts";
import type { Pattern } from "../tracking/eye.ts";
import { PATTERNS } from "../tracking/eye.ts";
import type { Match, RoundResult } from "./history.ts";

/** An average over a session is steadier than one rep, but a smaller change than this can still be the camera. */
const REAL_CHANGE = 8;

/** `before` is the last session with the same exercise, seen from the same side. */
export type Progress = { exercise: Exercise; range: number; apart?: number; before?: { at: string; change: number; trend: "more" | "less" | "same" } };

const isMeasured = (round: RoundResult) => Number.isFinite(round.measured?.range);

/** How far the player went in each exercise of the newest match, against the time before. */
export function progressOf([last, ...earlier]: Match[]): Progress[] {
  const seen = new Set<Exercise>();
  return (last?.rounds ?? []).flatMap((round): Progress[] => {
    if (!isMeasured(round) || seen.has(round.exercise)) return [];
    seen.add(round.exercise);
    const { range, apart, front } = round.measured!;
    for (const { at, rounds } of earlier) {
      const same = rounds.find((old) => old.exercise === round.exercise && isMeasured(old) && old.measured!.front === front);
      if (!same) continue;
      const change = range - same.measured!.range;
      return [{ exercise: round.exercise, range, apart, before: { at, change: Math.abs(change), trend: Math.abs(change) < REAL_CHANGE ? "same" : change > 0 ? "more" : "less" } }];
    }
    return [{ exercise: round.exercise, range, apart }];
  });
}

/** The first thing Drona noticed in a match. Nothing if the player spoke of pain. */
export const noticedIn = (match: Match): Pattern | null =>
  (!match.hurt && match.rounds.map(({ noticed }) => noticed).find((pattern) => PATTERNS.includes(pattern as Pattern))) || null;
