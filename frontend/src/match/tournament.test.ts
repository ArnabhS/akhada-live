import assert from "node:assert/strict";
import { test } from "node:test";
import type { Match } from "./history.ts";
import { cupSecondsLeft, parseEntry, timeLeft, toScore, unsent } from "./tournament.ts";

const NOW = Date.parse("2026-12-25T12:00:00.000Z");
const match = (minutesAgo: number): Match => ({
  at: new Date(NOW - minutesAgo * 60_000).toISOString(),
  rounds: [{ exercise: "squats", target: 8, reps: 9, clean: 7, faults: { knees: 2 } }],
  points: 90,
  rival: { id: "chhotu", clean: 5 },
});

test("only fresh matches that were not handed in yet are sent, oldest first", () => {
  const matches = [match(1), match(10), match(30), match(90)];
  const sent = match(20).at;
  assert.deepEqual(unsent(matches, { name: "A", sent }, NOW).map(({ at }) => at), [match(10).at, match(1).at]);
  assert.equal(unsent(matches, { name: "A", sent: "" }, NOW).length, 3);
  assert.equal(unsent(matches, { name: "A", sent: match(1).at }, NOW).length, 0);
});

test("a score carries nothing beyond points and reps", () => {
  assert.deepEqual(toScore(match(1)), {
    match: match(1).at,
    points: 90,
    rounds: [{ exercise: "squats", reps: 9, clean: 7 }],
  });
});

test("the countdown never says zero", () => {
  assert.deepEqual(timeLeft(2 * 86400 + 20.5 * 3600), { days: 2, hours: 21 });
  assert.deepEqual(timeLeft(86400 - 60), { days: 1, hours: 0 });
  assert.deepEqual(timeLeft(5), { days: 0, hours: 1 });
});

test("the calendar matches the server: 25 to 29 December in India, then again", () => {
  assert.equal(cupSecondsLeft(Date.parse("2026-12-24T18:30:00Z")), 5 * 86400);
  assert.equal(cupSecondsLeft(Date.parse("2026-12-29T18:29:00Z")), 60);
  assert.equal(cupSecondsLeft(Date.parse("2026-12-29T18:30:00Z")), 5 * 86400);
});

test("a damaged entry counts as not joined", () => {
  for (const saved of [null, "", "{", "[]", '{"name":3}']) assert.equal(parseEntry(saved), null);
  assert.deepEqual(parseEntry('{"name":"Turbo Peacock 12","sent":""}'), { name: "Turbo Peacock 12", sent: "" });
});
