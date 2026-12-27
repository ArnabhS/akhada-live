import assert from "node:assert/strict";
import { test } from "node:test";
import { BUILT_IN } from "./exercises.ts";
import { isPose, PoseTrack, toPose } from "./pose.ts";
import { mainAngle } from "./rep-counter.ts";
import { sampleBody } from "./sample.ts";

test("a body keeps its shape on the way, in a small message", () => {
  for (const exercise of BUILT_IN) {
    for (const effort of [15, 60, 90]) {
      const body = sampleBody(exercise, effort);
      const pose = toPose(body);
      assert.ok(isPose(pose) && pose.every(Number.isInteger));
      assert.ok(JSON.stringify({ do: "pose", p: pose }).length < 200);
      const track = new PoseTrack();
      track.add(pose, 0);
      const drawn = track.figure(1000)!.body;
      assert.ok(Math.abs(mainAngle(exercise, drawn, 0) - mainAngle(exercise, body, 0)) < 5, `${exercise} ${effort}`);
    }
  }
});

test("a joint far outside the picture stays within what the server takes", () => {
  const body = sampleBody("squats", 10);
  body[15].x = 40;
  assert.equal(Math.max(...toPose(body)), 250);
});

test("moves smoothly between poses, then waits, then fades", () => {
  const track = new PoseTrack();
  assert.equal(track.figure(0), null);
  track.add(Array(26).fill(0), 1000);
  track.add(Array(26).fill(100), 1100);
  const x = (now: number) => track.figure(now)!.body[0].x;
  assert.equal(x(1140), 0);
  assert.ok(Math.abs(x(1200) - 0.5) < 0.001);
  assert.equal(x(1400), 1);
  assert.equal(track.figure(1400)!.fresh, true);
  assert.equal(track.figure(2700)!.fresh, false);
});

test("refuses anything that is not a pose", () => {
  for (const bad of [null, [], Array(25).fill(1), Array(26).fill("1"), Array(26).fill(null)]) assert.equal(isPose(bad), false);
});
