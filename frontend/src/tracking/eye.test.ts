import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { bn } from "../i18n/bn.ts";
import { en } from "../i18n/en.ts";
import { gu } from "../i18n/gu.ts";
import { hi } from "../i18n/hi.ts";
import { kn } from "../i18n/kn.ts";
import { ml } from "../i18n/ml.ts";
import { mr } from "../i18n/mr.ts";
import { od } from "../i18n/od.ts";
import { pa } from "../i18n/pa.ts";
import { ta } from "../i18n/ta.ts";
import { te } from "../i18n/te.ts";
import { measured, noticed, PATTERNS, SLIPS, slipping, type Seen } from "./eye.ts";
import { MOVES } from "./moves.ts";
import { RepCounter, visibleSides, type Rep } from "./rep-counter.ts";
import { sampleBody, sampleEffort, samplePeak, sampleRepSeconds, SAMPLE_ROUNDS } from "./sample.ts";

const rep = (change: Partial<Seen> = {}): Seen => ({ peak: 100, out: 800, back: 800, sides: null, kneeWidth: null, front: false, clean: true, ...change });
const times = (n: number, change?: Partial<Seen>) => Array.from({ length: n }, () => rep(change));

test("two clearly smaller reps in a row end the set, even if they are clean", () => {
  const { squats } = MOVES;
  assert.deepEqual(slipping(squats, [...times(3), ...times(2, { peak: 84 })]), { why: "smaller", from: 100, to: 84 });
  assert.equal(slipping(squats, [...times(3), rep({ peak: 84 })]), null, "one is not enough");
  assert.equal(slipping(squats, [...times(3), rep({ peak: 84 }), rep(), rep({ peak: 84 })]), null, "not in a row");
  assert.equal(slipping(squats, [...times(3), ...times(2, { peak: 90 })]), null, "the camera could be that wrong");
  assert.equal(slipping(squats, [...times(2), ...times(2, { peak: 60, clean: false })]), null, "nothing to compare with yet");
  assert.equal(slipping(squats, [rep({ peak: 60, clean: false }), ...times(3), ...times(2, { peak: 80 })])?.why, "smaller", "bad reps are no measure");
});

test("slowing down and one arm falling behind count too", () => {
  assert.equal(slipping(MOVES.squats, [...times(3), ...times(2, { back: 2000 })])?.why, "slower");
  assert.equal(slipping(MOVES.jumpingJacks, [...times(3, { out: 200, back: 200 }), ...times(2, { out: 400, back: 400 })]), null, "a short rep changes easily");
  const arms = (left: number): Partial<Seen> => ({ peak: 160, sides: [left, 170] });
  assert.equal(slipping(MOVES.armRaises, [...times(3, arms(168)), ...times(2, arms(148))])?.why, "uneven");
  assert.equal(slipping(MOVES.squats, [...times(3, arms(168)), ...times(2, arms(148))]), null, "legs are not compared");
});

test("a round has at most one thing to say, and often none", () => {
  assert.equal(noticed(MOVES.squats, times(8)), null);
  assert.equal(noticed(MOVES.squats, [...times(6), ...times(2, { peak: 82, out: 200 })]), "fading");
  assert.equal(noticed(MOVES.armRaises, times(3, { sides: [150, 170] })), "left");
  assert.equal(noticed(MOVES.armRaises, times(3, { sides: [170, 150] })), "right");
  assert.equal(noticed(MOVES.armRaises, [...times(5, { sides: [165, 170] }), rep({ sides: [140, 170] })]), null);
  assert.equal(noticed(MOVES.squats, times(4, { out: 250 })), "rushing");
  assert.equal(noticed(MOVES.armRaises, times(4, { out: 250 })), null, "arm raises do not start by going down");
  assert.equal(noticed(MOVES.squats, [...times(3, { kneeWidth: 1.1 }), ...times(2, { kneeWidth: 0.85 })]), "knees");
  assert.equal(noticed(MOVES.squats, times(2, { out: 100 })), null, "too few reps");
});

test("keeps the average of a round to compare with later", () => {
  assert.deepEqual(measured(MOVES.armRaises, times(3, { peak: 160.4, sides: [155, 165], front: true })), { range: 160, apart: 10, front: true });
  assert.deepEqual(measured(MOVES.squats, times(3)), { range: 100, apart: undefined, front: false });
  assert.equal(measured(MOVES.squats, times(2)), null);
});

for (const fps of [60, 15]) {
  test(`the sample match shows both, at ${fps} frames a second`, () => {
    const found = SAMPLE_ROUNDS.map(({ exercise, target }) => {
      const counter = new RepCounter(exercise);
      const reps: Seen[] = [];
      let now = 0;
      for (let i = 0; i < target; i += 1)
        for (let at = 0; at < sampleRepSeconds(exercise); at += 1 / fps) {
          const body = sampleBody(exercise, sampleEffort(exercise, samplePeak(exercise, i), at));
          const done: Rep | null = counter.update(body, visibleSides(exercise, body)!, (now += 1000 / fps));
          if (!done) continue;
          reps.push({ ...done, clean: !done.closeCall && !done.faults.length });
          const slip = slipping(MOVES[exercise], reps);
          if (slip && target - reps.length >= 2) return `${slip.why} at ${reps.length}`;
        }
      return noticed(MOVES[exercise], reps);
    });
    assert.deepEqual(found, [null, "smaller at 5", "left", null]);
  });
}

test("the server says the same words as the screen", () => {
  const spoken = JSON.parse(readFileSync(new URL("../../../backend/eye.json", import.meta.url), "utf8"));
  for (const [code, texts] of Object.entries({ en, hi, bn, ta, te, mr, gu, kn, ml, pa, od }))
    for (const line of [...SLIPS, ...PATTERNS]) assert.equal(spoken[`${code}-IN`][line], texts[`eye_${line}`], `${code} ${line}`);
});
