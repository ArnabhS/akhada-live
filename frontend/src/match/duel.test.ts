import assert from "node:assert/strict";
import { test } from "node:test";
import { barWidth, result, retryDelay, toExercise, type Room } from "./duel.ts";

const player = (clean: number) => ({ name: "x", online: true, ready: true, again: false, clean });
const room = (mine: number, theirs: number): Room => ({ code: "c", exercise: "squats", phase: "over", left: 0, you: player(mine), rival: player(theirs) });

test("the most clean reps wins, and level is a draw", () => {
  assert.deepEqual([result(room(5, 4)), result(room(3, 4)), result(room(4, 4))], ["won", "lost", "draw"]);
});

test("only exercises the camera counts can be raced", () => {
  assert.equal(toExercise("pushups"), "pushups");
  for (const wrong of [null, "", "plank", "toString"]) assert.equal(toExercise(wrong), null);
});

test("waits grow but stay short enough to come back into a 60-second race", () => {
  assert.deepEqual([0, 1, 2, 9].map(retryDelay), [500, 1000, 2000, 8000]);
});

test("bars never run over", () => {
  assert.equal(barWidth(10, 5), "50%");
  assert.equal(barWidth(40, 10), "100%");
  assert.equal(barWidth(10, 40), "25%");
});
