import { isOwn, type Exercise } from "../tracking/exercises.ts";
import { totalClean, type Match, type Round } from "./history.ts";
import { beatRival, ladder, rivalFinal, RIVALS, type Rival, type RivalId } from "./rivals.ts";

/** A rival who is calling: to tease before a match, or with an excuse after losing one. */
export type Ring = { rival: Rival; why: "tease" | "excuse" };
/** What was already answered or declined: the day of the last tease, and the match of the last excuse. */
export type Rung = { tease?: string; excuse?: string };

export function parseRung(saved: string | null): Rung {
  try {
    const { tease, excuse } = JSON.parse(saved ?? "{}") ?? {};
    return { ...(typeof tease === "string" && { tease }), ...(typeof excuse === "string" && { excuse }) };
  } catch {
    return {};
  }
}

/** Who is calling now, if anyone. One tease a day, one excuse for each win, and nobody calls after pain. */
export function ringNow(why: Ring["why"], matches: Match[], rung: Rung, today: string, sore: boolean): Ring | null {
  const last = matches[0];
  if (sore || last?.hurt) return null;
  if (why === "excuse") {
    const rival = last && beatRival(last) && rung.excuse !== last.at && RIVALS.find(({ id }) => id === last.rival!.id);
    return rival ? { rival, why } : null;
  }
  if (rung.tease === today) return null;
  const steps = ladder(matches);
  // With everyone beaten, the champion calls for a rematch, as on the ladder.
  return { rival: (steps.find(({ state }) => state === "next") ?? steps[steps.length - 1]).rival, why };
}

export const answered = (ring: Ring, rung: Rung, matches: Match[], today: string): Rung =>
  ring.why === "tease" ? { ...rung, tease: today } : { ...rung, excuse: matches[0]?.at };

/** All the rival is told. Fixed names and numbers only: no name, no diary note, nothing about pain. */
export type RingFacts = {
  rival: RivalId;
  exercises: (Exercise | "own")[];
  target: number;
  last?: { player: number; rival: number };
};

export function ringFacts(rival: Rival, rounds: Round[], matches: Match[]): RingFacts {
  const last = matches.find((match) => match.rival?.id === rival.id);
  return {
    rival: rival.id,
    exercises: [...new Set(rounds.map(({ exercise }) => (isOwn(exercise) ? "own" : exercise)))],
    target: rivalFinal(rival, rounds.reduce((sum, round) => sum + round.target, 0)),
    last: last && { player: totalClean(last), rival: last.rival!.clean },
  };
}

/** The first words in writing: the rival who has just lost to the player makes an excuse, the others tease. */
export const firstLine = ({ rival, last }: RingFacts) =>
  `${rival}_${last && last.player > last.rival ? "beaten" : "taunt"}` as const;
