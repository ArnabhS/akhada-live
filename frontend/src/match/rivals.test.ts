import assert from "node:assert/strict";
import { test } from "node:test";
import { isWon, parseMatches, type Match } from "./history.ts";
import { beatRival, findRival, ladder, RIVALS, rivalFinal, rivalNow, standing, type RivalId } from "./rivals.ts";

const fight = (id: RivalId, clean: number, rival: number, points = 100): Match => ({
  at: "2026-12-25T10:00:00.000Z",
  rounds: [{ exercise: "squats", target: 30, reps: 30, clean, faults: {} }],
  points,
  rival: { id, clean: rival },
});
const states = (matches: Match[]) => ladder(matches).map(({ state }) => state).join();

test("beating a rival opens the next one, and a draw does not", () => {
  assert.equal(states([]), "next,locked,locked");
  assert.equal(states([fight("chhotu", 14, 14)]), "next,locked,locked");
  assert.equal(states([fight("chhotu", 15, 14)]), "beaten,next,locked");
  assert.equal(states([fight("rustam", 25, 24), fight("bijli", 20, 19), fight("chhotu", 15, 14)]), "beaten,beaten,beaten");
});

test("a link cannot skip the ladder", () => {
  assert.equal(findRival("rustam", []), null);
  assert.equal(findRival("nobody", []), null);
  assert.equal(findRival(null, []), null);
  assert.equal(findRival("chhotu", [fight("chhotu", 15, 14)])?.id, "chhotu");
});

test("every rival can be beaten, and gets harder in order", () => {
  for (const target of [28, 40, 75]) {
    const scores = RIVALS.map((rival) => rivalFinal(rival, target));
    assert.deepEqual(scores, [...scores].sort((a, b) => a - b));
    assert.ok(scores.every((score) => score < target));
  }
});

test("a slow player faces the same final score", () => {
  assert.equal(rivalNow(RIVALS[1], 28, 0), 0);
  assert.equal(rivalNow(RIVALS[1], 28, 10), 4);
  assert.equal(rivalNow(RIVALS[1], 28, 9999), rivalFinal(RIVALS[1], 28));
});

test("a match against a rival is won by beating them", () => {
  assert.equal(isWon(fight("chhotu", 15, 14)), true);
  assert.equal(isWon(fight("chhotu", 13, 14)), false);
});

test("rank follows points", () => {
  assert.deepEqual([standing([]).rank.id, standing([]).next?.id], ["chela", "pehelwan"]);
  assert.equal(standing([fight("chhotu", 15, 14, 500)]).rank.id, "pehelwan");
  assert.equal(standing([fight("chhotu", 15, 14, 9000)]).next, undefined);
});

test("a damaged rival is dropped but the match is kept", () => {
  const good = fight("chhotu", 15, 14);
  const [kept] = parseMatches(JSON.stringify([{ ...good, rival: { id: "nobody", clean: "x" } }]));
  assert.equal(kept.rival, undefined);
  assert.equal(beatRival(kept), false);
  assert.deepEqual(parseMatches(JSON.stringify([good])), [good]);
});
