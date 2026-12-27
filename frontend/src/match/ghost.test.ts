import assert from "node:assert/strict";
import { test } from "node:test";
import { ghostFor, ghostNow, parseRuns, withRun, ghostRep } from "./ghost.ts";

test("the first race is against the bot rival, then against your own best run", () => {
  const first = ghostFor({}, "squats");
  assert.equal(first.who, "chhotu");
  assert.deepEqual([ghostNow(first.run, 4), ghostNow(first.run, 30), ghostNow(first.run, 60)], [0, 6, 12]);
  assert.deepEqual(ghostFor({ squats: [3, 7] }, "squats"), { who: "self", run: [3, 7] });
  assert.equal(ghostFor({ squats: [3, 7] }, "pushups").who, "chhotu");
});

test("the ghost scores when the recorded reps landed", () => {
  assert.deepEqual([0, 3, 6.9, 60].map((at) => ghostNow([3, 7, 9], at)), [0, 1, 1, 3]);
});

test("only a better run is kept, one for each exercise", () => {
  assert.deepEqual(withRun({ pushups: [1] }, "squats", [2, 4]), { pushups: [1], squats: [2, 4] });
  assert.equal(withRun({ squats: [2, 4] }, "squats", [1, 2]), null);
  assert.equal(withRun({}, "squats", []), null);
});

test("damaged runs are skipped", () => {
  assert.deepEqual(parseRuns('{"squats":[1,2],"pushups":["x"],"armRaises":[99],"plank":[1],"jumpingJacks":[]}'), { squats: [1, 2] });
  for (const wrong of [null, "", "null", "[]", "7", "{"]) assert.deepEqual(parseRuns(wrong), {});
});

test("the ghost ends each rep just when it scores, and waits in between", () => {
  const run = [1, 2, 10];
  assert.equal(ghostRep(run, 0), 0);
  assert.equal(ghostRep(run, 0.5), 0.5);
  assert.ok(ghostRep(run, 1.99) > 0.98);
  assert.equal(ghostRep(run, 5), 0);
  assert.ok(ghostRep(run, 8.75) === 0.5);
  assert.equal(ghostRep(run, 30), 0);
});
