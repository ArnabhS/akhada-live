import assert from "node:assert/strict";
import { test } from "node:test";
import type { Match, RoundResult } from "./history.ts";
import { noticedIn, progressOf } from "./progress.ts";

const round = (range?: number, change: Partial<RoundResult> = {}): RoundResult => ({
  exercise: "squats", target: 8, reps: 8, clean: 8, faults: {}, measured: range === undefined ? undefined : { range, front: false }, ...change,
});
const match = (day: number, ...rounds: RoundResult[]): Match => ({ at: `2026-12-${day}T10:00:00Z`, rounds });

test("compares with the last session of the same exercise and view", () => {
  const [first] = progressOf([match(27, round(100)), match(26, round(undefined)), match(25, round(88)), match(24, round(60))]);
  assert.deepEqual(first, { exercise: "squats", range: 100, apart: undefined, before: { at: "2026-12-25T10:00:00Z", change: 12, trend: "more" } });
  assert.equal(progressOf([match(27, round(100)), match(26, round(95))])[0].before?.trend, "same");
  assert.equal(progressOf([match(27, round(80)), match(26, round(95))])[0].before?.trend, "less");
  assert.equal(progressOf([match(27, round(100)), match(26, round(80, { measured: { range: 80, front: true } }))])[0].before, undefined);
  assert.deepEqual(progressOf([match(27, round(undefined))]), []);
  assert.deepEqual(progressOf([]), []);
});

test("says nothing about form after pain", () => {
  const seen = match(27, round(100), round(100, { noticed: "rushing" }));
  assert.equal(noticedIn(seen), "rushing");
  assert.equal(noticedIn({ ...seen, hurt: true }), null);
  assert.equal(noticedIn(match(27, round(100, { noticed: "odd" as never }))), null);
});
