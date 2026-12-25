import { matchPoints, totalClean, type Match } from "./history.ts";

/**
 * `pace` is how many seconds the rival takes for each clean rep, so the race feels different
 * with each one. `form` is the share of the match they do cleanly. It alone decides their final
 * score, so nobody wins or loses by rushing.
 */
export const RIVALS = [
  { id: "chhotu", pace: 5, form: 0.5 },
  { id: "bijli", pace: 2.5, form: 0.7 },
  { id: "rustam", pace: 3.5, form: 0.85 },
] as const;
export type Rival = (typeof RIVALS)[number];
export type RivalId = Rival["id"];

export const RANKS = [
  { id: "chela", from: 0 },
  { id: "pehelwan", from: 500 },
  { id: "ustaad", from: 1500 },
  { id: "hindKesari", from: 4000 },
] as const;

/** The rival's clean reps when the match is over. */
export const rivalFinal = (rival: Rival, target: number) => Math.floor(target * rival.form);
/** The rival's clean reps after this many seconds of play. */
export const rivalNow = (rival: Rival, target: number, seconds: number) =>
  Math.min(rivalFinal(rival, target), Math.floor(seconds / rival.pace));

export const beatRival = (match: Match) => !!match.rival && totalClean(match) > match.rival.clean;

/** Where every rival stands. Beating one opens the next. */
export function ladder(matches: Match[]): { rival: Rival; state: "beaten" | "next" | "locked" }[] {
  const beaten = new Set(matches.filter(beatRival).map((match) => match.rival!.id));
  const next = RIVALS.findIndex(({ id }) => !beaten.has(id));
  return RIVALS.map((rival, index) => ({
    rival,
    state: next < 0 || index < next ? "beaten" : index === next ? "next" : "locked",
  }));
}

/** The rival named in a link, unless they are still locked. */
export function findRival(id: string | null, matches: Match[]): Rival | null {
  return ladder(matches).find(({ rival, state }) => rival.id === id && state !== "locked")?.rival ?? null;
}

export function standing(matches: Match[]) {
  const points = matches.reduce((sum, match) => sum + matchPoints(match), 0);
  const index = RANKS.findLastIndex(({ from }) => points >= from);
  return { points, rank: RANKS[index], next: RANKS.at(index + 1) };
}
