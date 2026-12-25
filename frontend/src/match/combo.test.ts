import assert from "node:assert/strict";
import { test } from "node:test";
import { tally } from "./combo.ts";

const reps = (marks: string) => [...marks].map((mark) => ({ clean: mark === "?" ? null : mark === "+" }));

test("points double from the fifth clean rep in a row", () => {
  assert.deepEqual(tally([]), { run: 0, best: 0, points: 0 });
  assert.deepEqual(tally(reps("++++")), { run: 4, best: 4, points: 40 });
  assert.deepEqual(tally(reps("++++++")), { run: 6, best: 6, points: 80 });
});

test("a bad rep scores nothing and ends the run", () => {
  assert.deepEqual(tally(reps("+++++-+")), { run: 1, best: 5, points: 70 });
});

test("a rep waiting for the umpire neither counts nor breaks the run", () => {
  assert.deepEqual(tally(reps("++++?")), { run: 4, best: 4, points: 40 });
  assert.deepEqual(tally(reps("++++?+")), { run: 5, best: 5, points: 60 });
});
