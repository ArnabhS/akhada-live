import assert from "node:assert/strict";
import { test } from "node:test";
import type { Exercise } from "./exercises.ts";
import { SQUAT } from "./moves.ts";
import { angle, POINTS, RepCounter, visibleSides, type Landmark, type Rep } from "./rep-counter.ts";

const rad = (degrees: number) => (degrees * Math.PI) / 180;
const point = (x: number, y: number, z = 0): Landmark => ({ x, y, z, visibility: 1 });

type Shape = { knee?: number; shin?: number; lean?: number; kneesIn?: number; arms?: number; elbow?: number; stance?: number };

/** Builds a front-facing body. Knees bend towards the camera, so depth is in z. `shin` is how far it leans from upright. */
function body({ knee = 175, shin = (180 - knee) * 0.17, lean = 5, kneesIn = 1, arms = 10, elbow = 175, stance = 0.3 }: Shape): Landmark[] {
  const points = Array.from({ length: 33 }, () => point(0, 0));
  ([0, 1] as const).forEach((side) => {
    const s = side ? -1 : 1;
    const thigh = rad(180 - knee - shin);
    const ankle = point((s * stance) / 2, 0.8);
    const kneeAt = point((s * stance * kneesIn) / 2, 0.8 - 0.4 * Math.cos(rad(shin)), -0.4 * Math.sin(rad(shin)));
    const hip = point(s * 0.1, kneeAt.y - 0.4 * Math.cos(thigh), kneeAt.z + 0.4 * Math.sin(thigh));
    const shoulder = point(s * 0.17, hip.y - 0.5 * Math.cos(rad(lean)), hip.z - 0.5 * Math.sin(rad(lean)));
    const lift = (degrees: number, from: Landmark, length: number) =>
      point(from.x + s * length * Math.sin(rad(degrees)), from.y + length * Math.cos(rad(degrees)), from.z);
    const elbowAt = lift(arms, shoulder, 0.28);
    const wrist = lift(arms + (180 - elbow), elbowAt, 0.25);
    Object.entries({ shoulder, elbow: elbowAt, wrist, hip, knee: kneeAt, ankle }).forEach(([part, value]) => {
      points[POINTS[part as keyof typeof POINTS][side]] = value;
    });
  });
  return points;
}

/** Plays reps at 30 frames a second, easing between a rest and a peak shape. */
function play(exercise: Exercise, rest: Shape, peak: Shape, times = 1, noise = 0, turn = (point: Landmark) => point): Verdict[] {
  const counter = new RepCounter(exercise);
  const reps: Verdict[] = [];
  const FRAMES = 60;
  for (let frame = 0; frame <= FRAMES * times + 10; frame += 1) {
    const t = frame > FRAMES * times ? 0 : (1 - Math.cos((frame / FRAMES) * 2 * Math.PI)) / 2;
    const shape = Object.fromEntries(
      Object.keys(peak).map((key) => {
        const k = key as keyof Shape;
        const from = rest[k] ?? { knee: 175, shin: 1, lean: 5, kneesIn: 1, arms: 10, elbow: 175, stance: 0.3 }[k];
        return [k, from + (peak[k]! - from) * t];
      }),
    );
    const points = body(shape).map(turn).map((p, i) => ({ ...p, y: p.y + noise * Math.sin(frame * 7 + i) }));
    const rep = counter.update(points, visibleSides(exercise, points)!, frame * 33);
    if (rep) reps.push({ faults: rep.faults, closeCall: rep.closeCall });
  }
  return reps;
}

type Verdict = Pick<Rep, "faults" | "closeCall">;
const CLEAN = { faults: [], closeCall: null };


test("angle at a joint", () => {
  assert.equal(Math.round(angle(point(1, 0), point(0, 0), point(0, 1))), 90);
  assert.equal(Math.round(angle(point(1, 0), point(0, 0), point(-1, 0))), 180);
});

test("counts each clean squat once, even with a shaky picture", () => {
  assert.deepEqual(play("squats", {}, { knee: 85, lean: 30 }, 5, 0.01), Array(5).fill(CLEAN));
});

test("names squat faults", () => {
  assert.deepEqual(play("squats", {}, { knee: 85, lean: 65 }), [{ faults: ["back"], closeCall: null }]);
  assert.deepEqual(play("squats", {}, { knee: 85, kneesIn: 0.5 }), [{ faults: ["knees"], closeCall: null }]);
  assert.deepEqual(play("squats", {}, { knee: 118 }), [{ faults: ["depth"], closeCall: null }]);
});

test("sends a narrow miss to the umpire, unless another fault settles it", () => {
  const [rep] = play("squats", {}, { knee: SQUAT.knee + 3 });
  assert.deepEqual(rep.faults, []);
  assert.equal(rep.closeCall?.check, "depth");
  assert.equal(rep.closeCall?.standard, SQUAT.knee);
  assert.deepEqual(play("squats", {}, { knee: SQUAT.knee + 3, lean: 70 }), [{ faults: ["back"], closeCall: null }]);
});

for (const [view, turn] of [
  ["front", (p: Landmark) => p],
  ["side", (p: Landmark) => ({ ...p, x: p.z, z: -p.x })],
] as const) {
  const squat = (peak: Shape) => play("squats", {}, peak, 1, 0, turn);
  const SHALLOW = [{ faults: ["depth"], closeCall: null }];

  test(`a shallow squat never counts, seen from the ${view}`, () => {
    // The real case: 106 to 108 degrees, however level the thighs are.
    for (const knee of [106, 107, 108]) for (const shin of [0, 15, 35]) assert.deepEqual(squat({ knee, shin }), SHALLOW, `${knee} ${shin}`);
  });

  test(`a squat with level thighs counts, seen from the ${view}`, () => {
    assert.deepEqual(squat({ knee: 90, shin: 0 }), [CLEAN]);
    assert.deepEqual(squat({ knee: 80, shin: 30 }), [CLEAN]);
  });

  test(`thighs far from level are a fault even if the knee bends enough, seen from the ${view}`, () => {
    assert.deepEqual(squat({ knee: 88, shin: SQUAT.thigh + 6 }), SHALLOW);
    assert.deepEqual(squat({ knee: SQUAT.knee + 3, shin: SQUAT.thigh }), SHALLOW, "no umpire");
  });
}

test("small dips and standing still are not reps", () => {
  assert.deepEqual(play("squats", {}, { knee: 140 }, 3), []);
  assert.deepEqual(play("squats", {}, { knee: 172 }, 3, 0.01), []);
});

test("jumping jacks check hands and feet", () => {
  assert.deepEqual(play("jumpingJacks", {}, { arms: 168, stance: 0.8 }, 3), Array(3).fill(CLEAN));
  assert.deepEqual(play("jumpingJacks", {}, { arms: 168, stance: 0.35 }), [{ faults: ["feet"], closeCall: null }]);
  assert.deepEqual(play("jumpingJacks", {}, { arms: 122, stance: 0.8 }), [{ faults: ["hands"], closeCall: null }]);
});

test("arm raises check height and elbows", () => {
  assert.deepEqual(play("armRaises", {}, { arms: 172 }, 2), Array(2).fill(CLEAN));
  assert.deepEqual(play("armRaises", {}, { arms: 150, elbow: 120 }), [{ faults: ["elbows"], closeCall: null }]);
  // Hips are narrower than shoulders, which adds about 8 degrees to the arm angle.
  assert.equal(play("armRaises", {}, { arms: 140 })[0].closeCall?.check, "height");
});

test("a pause drops the half-finished rep", () => {
  const counter = new RepCounter("squats");
  const down = body({ knee: 85 });
  const up = body({});
  for (let i = 0; i < 10; i += 1) counter.update(down, [0, 1], i * 100);
  counter.reset();
  for (let i = 10; i < 20; i += 1) assert.equal(counter.update(up, [0, 1], i * 100), null);
});

test("knows when the body is out of view", () => {
  const points = body({});
  points[POINTS.ankle[0]].visibility = 0.1;
  assert.deepEqual(visibleSides("squats", points), [1]);
  assert.equal(visibleSides("jumpingJacks", points), null);
  assert.equal(visibleSides("squats", []), null);
});

/** Side view on the floor: `elbow` is the bend of the arm, `line` the angle at the hip, `lean` how far from upright. */
function pushup(elbow: number, line = 176, lean = 80): Landmark[] {
  const points = Array.from({ length: 33 }, (): Landmark => ({ ...point(0, 0), visibility: 0 }));
  const along = (from: Landmark, degrees: number, length: number) =>
    point(from.x + length * Math.sin(rad(degrees)), from.y + length * Math.cos(rad(degrees)));
  const shoulder = point(0, 0);
  const hip = along(shoulder, lean, 0.5);
  const elbowAt = along(shoulder, 0, 0.28);
  Object.entries({ shoulder, hip, knee: along(hip, lean + 180 - line, 0.4), elbow: elbowAt, wrist: along(elbowAt, 180 - elbow, 0.25) }).forEach(
    ([part, value]) => {
      points[POINTS[part as keyof typeof POINTS][0]] = value;
    },
  );
  return points;
}

function playPushups(bottom: number, times = 1, line?: number, lean?: number): Verdict[] {
  const counter = new RepCounter("pushups");
  const reps: Verdict[] = [];
  for (let frame = 0; frame <= 60 * times + 5; frame += 1) {
    const t = frame > 60 * times ? 0 : (1 - Math.cos((frame / 60) * 2 * Math.PI)) / 2;
    const points = pushup(150 + (bottom - 150) * t, line, lean);
    const rep = counter.update(points, visibleSides("pushups", points)!, frame * 33);
    if (rep) reps.push({ faults: rep.faults, closeCall: rep.closeCall });
  }
  return reps;
}

test("push-ups are counted from the side", () => {
  assert.deepEqual(playPushups(75, 3), Array(3).fill(CLEAN));
  assert.equal(playPushups(105)[0].closeCall?.check, "chest");
  assert.deepEqual(playPushups(135, 2), []);
  assert.deepEqual(playPushups(75, 1, 135), [{ faults: ["hips"], closeCall: null }]);
});

test("bending the arms while standing is not a push-up", () => {
  assert.deepEqual(playPushups(75, 3, 176, 10), []);
});

test("the bar is green exactly when the rep has the range, and never for one that is too small", () => {
  const furthest = (knee: number, shin?: number) => {
    const counter = new RepCounter("squats");
    let [most, green, rep] = [0, false, null as Rep | null];
    for (let frame = 0; frame <= 70; frame += 1) {
      const t = frame > 60 ? 0 : (1 - Math.cos((frame / 60) * 2 * Math.PI)) / 2;
      const points = body({ knee: 175 + (knee - 175) * t, ...(shin === undefined ? {} : { shin: shin * t }) });
      rep = counter.update(points, visibleSides("squats", points)!, frame * 33) ?? rep;
      most = Math.max(most, counter.progress.filled);
      green ||= counter.progress.enough;
    }
    assert.equal(counter.progress.enough, false);
    assert.ok(counter.progress.filled < 0.1 && counter.progress.down);
    return { most, green, clean: rep?.faults.length === 0 && !rep.closeCall };
  };
  assert.deepEqual(furthest(SQUAT.knee - 10), { most: 1, green: true, clean: true });
  const short = furthest(SQUAT.knee + 20);
  assert.ok(!short.green && !short.clean && short.most > 0.6 && short.most < 0.94);
  // Bent knees with the hips still high, from pushing the knees far forward.
  assert.deepEqual(furthest(SQUAT.knee - 5, 50), { most: 0.94, green: false, clean: false });
});
