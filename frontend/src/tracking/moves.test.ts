import assert from "node:assert/strict";
import { test } from "node:test";
import { EXTRA, LIBRARY, TIMED } from "./exercises.ts";
import { EXAMPLE, moveOf, MOVES, parseOwn, SIGNALS, taught, teachingMove, type CountedMove } from "./moves.ts";
import { poseOf, toLandmarks, type Pose, type Posed } from "./poses.ts";
import { RepCounter, visibleSides, type Counted, type Rep } from "./rep-counter.ts";

/** Plays reps the way the figure on screen does them. `depth` is how much of the way it goes, `swap` lets the legs take turns. */
function play(what: Counted, figure: Posed, depth = 1, { times = 1, noise = 0, swap = false, change = (pose: Pose) => pose } = {}): Rep[] {
  const counter = new RepCounter(what);
  const reps: Rep[] = [];
  for (let frame = 0; frame <= 60 * times + 8; frame += 1) {
    const t = frame > 60 * times ? 0 : (1 - Math.cos((frame / 60) * 2 * Math.PI)) / 2;
    const pose = change(poseOf(figure, t * depth, frame % 60 > 30));
    const turned = swap && Math.floor(frame / 60) % 2 ? { ...pose, near: pose.far, far: pose.near } : pose;
    const points = toLandmarks(turned).map((point, i) => ({ ...point, y: point.y + noise * Math.sin(frame * 7 + i) }));
    const rep = counter.update(points, visibleSides(what, points)!, frame * 33);
    if (rep) reps.push(rep);
  }
  return reps;
}
const seen = (reps: Rep[]) => reps.map(({ faults, closeCall }) => (closeCall ? "close" : faults.join() || "clean"));
const signalOf = (exercise: Posed) => (moveOf(exercise) as CountedMove).signal;

test("doing what the figure does is a clean rep, even with a shaky picture", () => {
  for (const exercise of EXTRA) {
    assert.deepEqual(seen(play(exercise, exercise, 1, { times: 4, noise: 0.008 })), Array(4).fill("clean"), exercise);
  }
});

test("legs that take turns each score", () => {
  for (const exercise of ["lunges", "kneeRaises"] as const) assert.equal(play(exercise, exercise, 1, { times: 4, swap: true }).length, 4, exercise);
});

test("going only part of the way is a fault, and a little of it is no rep", () => {
  const part = { shoulderCircles: 0.45, lunges: 0.21, kneeRaises: 0.61, sideLegRaises: 0.38, toeTouches: 0.52, sideBends: 0.51, curls: 0.64 };
  for (const exercise of EXTRA) {
    assert.deepEqual(seen(play(exercise, exercise, part[exercise])), [(moveOf(exercise) as CountedMove).range], exercise);
    assert.deepEqual(play(exercise, exercise, 0.1, { times: 2 }), [], exercise);
  }
});

test("leaning in a lunge, and bending the knees in a toe touch, are faults", () => {
  const leaning = (pose: Pose): Pose => {
    const lean = (side: Pose["near"]) => ({ ...side, shoulder: [side.hip[0] + 0.35, side.hip[1] - 0.35] as [number, number] });
    return { ...pose, near: lean(pose.near), far: lean(pose.far) };
  };
  assert.ok(seen(play("lunges", "lunges", 1, { change: leaning }))[0].includes("tall"));
  const bent = (pose: Pose): Pose => ({ ...pose, near: { ...pose.near, knee: [pose.near.knee[0] + 0.25, pose.near.knee[1]] }, far: { ...pose.far, knee: [pose.far.knee[0] + 0.25, pose.far.knee[1]] } });
  assert.deepEqual(seen(play("toeTouches", "toeTouches", 1, { change: bent })), ["legsStraight"]);
});

test("shoulder circles need the hands on the shoulders", () => {
  const straight = (pose: Pose): Pose => {
    const reach = (side: Pose["near"]) => ({ ...side, wrist: [2 * side.elbow[0] - side.shoulder[0], 2 * side.elbow[1] - side.shoulder[1]] as [number, number] });
    return { ...pose, near: reach(pose.near), far: reach(pose.far) };
  };
  assert.deepEqual(seen(play("shoulderCircles", "shoulderCircles", 1, { change: straight })), ["handsOnShoulders"]);
});

test("an exercise can be taught with two reps, and is then checked against them", () => {
  for (const exercise of EXTRA) {
    const signal = signalOf(exercise);
    // Not one of the movements a player can choose.
    if (signal === "elbowCircle") continue;
    const shown = play(teachingMove(signal), exercise, 0.9, { times: 2 });
    assert.equal(shown.length, 2, exercise);
    const full = taught(signal, shown.map(({ peak }) => peak));
    const [own] = parseOwn(JSON.stringify([{ id: "own:abcd12", name: "Mine", signal, full }]));
    assert.ok(own, `${exercise} ${full}`);
  }
});

test("every movement has a figure, and holds are never counted", () => {
  for (const signal of SIGNALS) assert.equal((moveOf(EXAMPLE[signal]) as CountedMove).signal, signal);
  for (const exercise of LIBRARY) assert.equal(moveOf(exercise).timed, (TIMED as readonly string[]).includes(exercise));
  assert.throws(() => new RepCounter("plank"));
  // Deleted by the player, but still in a plan.
  assert.equal(moveOf("own:gone12").timed, true);
});

test("a knee bend of the player's own is not held to the limits of a squat", () => {
  const own = teachingMove("kneeBend");
  assert.equal(own.thigh, undefined);
  assert.equal(own.close, MOVES.lunges.close);
});

test("damaged exercises are skipped", () => {
  const good = { id: "own:abcd12", name: "Calf raises", signal: "timed", full: 0 };
  const wrong = [null, 7, { ...good, id: "squats" }, { ...good, name: " " }, { ...good, name: "x".repeat(41) }, { ...good, signal: "fly" }, { ...good, signal: "kneeBend", full: 2 }, { ...good, signal: "kneeBend" }];
  assert.deepEqual(parseOwn(JSON.stringify([good, ...wrong.slice(0, 7)])), [good]);
  for (const saved of [null, "{", "{}", "null"]) assert.deepEqual(parseOwn(saved), []);
});
