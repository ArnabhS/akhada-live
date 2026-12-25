import assert from "node:assert/strict";
import { test } from "node:test";
import { isWon, nextRounds, parseMatches, recordClean, streakDays, topFault, type Match } from "./history.ts";

const match = (at: string, clean = 8, reps = 8): Match => ({
  at,
  rounds: [{ exercise: "squats", target: 8, reps, clean, faults: { knees: reps - clean } }],
});
const local = (day: number, hour = 12) => new Date(2026, 11, day, hour).toISOString();

test("streak counts days in a row and survives until today is over", () => {
  const now = new Date(2026, 11, 25, 9);
  assert.equal(streakDays([], now), 0);
  assert.equal(streakDays([match(local(25)), match(local(25, 8)), match(local(24, 23))], now), 2);
  assert.equal(streakDays([match(local(24)), match(local(23))], now), 2);
  assert.equal(streakDays([match(local(23))], now), 0);
});

test("targets rise only after a finished, clean round", () => {
  const target = (matches: Match[]) => nextRounds(matches).find((r) => r.exercise === "squats")!.target;
  assert.equal(target([]), 8);
  assert.equal(target([match(local(24), 8)]), 10);
  assert.equal(target([match(local(24), 4)]), 8);
  assert.equal(target([match(local(24), 4, 4)]), 8);
  assert.equal(nextRounds([match(local(24))])[0].exercise, "jumpingJacks");
});

test("every match has all four exercises, and push-ups always come last", () => {
  const names = (played: number) =>
    nextRounds(Array.from({ length: played }, (_, i) => match(local(24 - i)))).map(({ exercise }) => exercise).join(" ");
  assert.deepEqual([0, 1, 2, 3].map(names), [
    "squats jumpingJacks armRaises pushups",
    "jumpingJacks armRaises squats pushups",
    "armRaises squats jumpingJacks pushups",
    "squats jumpingJacks armRaises pushups",
  ]);
});

test("record and most common fault come from real rounds", () => {
  assert.equal(recordClean([match(local(24), 5), match(local(23), 7)]), 7);
  assert.equal(topFault(match(local(24), 5)), "knees");
});

test("damaged saved data is skipped", () => {
  assert.deepEqual(parseMatches("{oops"), []);
  assert.deepEqual(parseMatches(null), []);
  const good = match(local(24));
  assert.deepEqual(parseMatches(JSON.stringify([null, { at: "x" }, { at: local(1), rounds: [{ exercise: "nope" }] }, good])), [good]);
});

test("a match is won only when all its rounds reach their target", () => {
  const round = match(local(24)).rounds[0];
  const played = (...reps: number[]) => ({ at: local(24), rounds: reps.map((n) => ({ ...round, reps: n })) });
  assert.equal(isWon(played(8, 8, 8)), true);
  assert.equal(isWon(played(8, 8, 7)), false);
  assert.equal(isWon(played(8)), false);
  // Ended before the push-ups.
  assert.equal(isWon({ ...played(8, 8, 8), planned: 4 }), false);
  assert.equal(isWon({ ...played(8, 8, 8, 8), planned: 4 }), true);
});
