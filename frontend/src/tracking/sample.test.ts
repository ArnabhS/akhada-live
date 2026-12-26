import assert from "node:assert/strict";
import { test } from "node:test";
import { RepCounter, visibleSides, type Rep } from "./rep-counter.ts";
import { SAMPLE_ROUNDS, sampleBody, sampleEffort, samplePeak, sampleRepSeconds, toPicture } from "./sample.ts";

for (const fps of [60, 15]) {
  test(`the real rep counter sees what the sample player is meant to do, at ${fps} frames a second`, () => {
    for (const { exercise, target } of SAMPLE_ROUNDS) {
      const counter = new RepCounter(exercise);
      const reps: Rep[] = [];
      let now = 0;
      for (let rep = 0; rep < target; rep += 1) {
        for (let at = 0; at < sampleRepSeconds(exercise); at += 1 / fps) {
          const body = sampleBody(exercise, sampleEffort(exercise, samplePeak(exercise, rep), at));
          const found = counter.update(body, visibleSides(exercise, body)!, (now += 1000 / fps));
          if (found) reps.push(found);
        }
        assert.equal(reps.length, rep + 1, `${exercise} rep ${rep + 1} is counted before the next one starts`);
      }
      const seen = reps.map(({ faults, closeCall }) => (closeCall ? "close" : faults.join() || "clean"));
      const clean = Array(target).fill("clean");
      assert.deepEqual(seen, exercise === "squats" ? ["clean", "close", "clean", "depth", "depth", ...clean.slice(5)] : clean, exercise);
    }
  });
}

test("the figure stays inside its picture", () => {
  for (const { exercise } of SAMPLE_ROUNDS)
    for (let effort = 6; effort <= 172; effort += 2) {
      if ((exercise === "squats" || exercise === "pushups") && effort > 96) break;
      for (const { x, y, visibility } of toPicture(exercise, sampleBody(exercise, effort))) if (visibility) assert.ok(x > 0.05 && x < 0.95 && y > 0.05 && y < 0.95, `${exercise} ${effort}`);
    }
});
