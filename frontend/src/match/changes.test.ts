import assert from "node:assert/strict";
import { test } from "node:test";
import { applyChange, halfLeft, otherExercise, safeExercise } from "./changes.ts";
import type { Round } from "./history.ts";

const PLAN: Round[] = [
  { exercise: "squats", target: 8 },
  { exercise: "jumpingJacks", target: 12 },
  { exercise: "armRaises", target: 8 },
];
const names = (rounds: Round[]) => rounds.map(({ exercise }) => exercise).join();

test("fewer reps shortens this round only, and never below what is done", () => {
  assert.deepEqual(applyChange(PLAN, 0, 3, { action: "fewer_reps", reps: 5 }).rounds.map((r) => r.target), [5, 12, 8]);
  assert.equal(applyChange(PLAN, 0, 6, { action: "fewer_reps", reps: 2 }).rounds[0].target, 7);
});

test("a swap keeps reps that were already counted", () => {
  const fresh = applyChange(PLAN, 0, 0, { action: "swap", exercise: "armRaises" });
  assert.deepEqual([names(fresh.rounds), fresh.index], ["armRaises,jumpingJacks,armRaises", 0]);
  const started = applyChange(PLAN, 0, 3, { action: "swap", exercise: "armRaises" });
  assert.deepEqual([names(started.rounds), started.index], ["squats,armRaises,jumpingJacks,armRaises", 1]);
});

test("after knee pain nothing that loads the knee is left", () => {
  const change = { action: "avoid", part: "knee" } as const;
  assert.deepEqual(applyChange(PLAN, 0, 0, change), { rounds: [PLAN[2]], index: 0, restart: true });
  const started = applyChange(PLAN, 1, 5, change);
  assert.deepEqual([names(started.rounds), started.index], ["squats,jumpingJacks,armRaises", 2]);
  // Already past the arm raises: an easy round of them is added.
  const lead = [PLAN[2], PLAN[0], PLAN[1]];
  assert.deepEqual(applyChange(lead, 1, 0, change).rounds, [PLAN[2], { exercise: "armRaises", target: 6 }]);
});

test("a sore back, chest or head offers no exercise at all", () => {
  for (const part of ["back", "neck", "chest", "breath", "head", "other"] as const) assert.equal(safeExercise(part), null);
  assert.equal(safeExercise("shoulder"), "squats");
});

test("an added round goes last and nothing restarts", () => {
  const added = applyChange(PLAN, 1, 4, { action: "add", exercise: "squats" });
  assert.deepEqual([added.rounds.at(-1), added.index, added.restart], [PLAN[0], 1, false]);
});

test("the buttons pick something sensible by themselves", () => {
  assert.deepEqual([halfLeft(4, 12), halfLeft(0, 8), halfLeft(6, 8)], [8, 4, 7]);
  assert.deepEqual([otherExercise("squats"), otherExercise("pushups")], ["jumpingJacks", "squats"]);
});

test("knee pain also takes push-ups off the plan", () => {
  const plan: Round[] = [...PLAN, { exercise: "pushups", target: 6 }];
  assert.equal(names(applyChange(plan, 0, 3, { action: "avoid", part: "knee" }).rounds), "squats,armRaises");
});
