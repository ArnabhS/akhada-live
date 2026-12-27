import assert from "node:assert/strict";
import { test } from "node:test";
import { plannedRounds, type Advice } from "./diary.ts";
import { mistakesOf, parseDrill, toDrill, withDrill, type SavedDrill } from "./drill.ts";
import { nextRounds, type Match, type Round, type RoundResult } from "./history.ts";

const squats = (reps: number, faults: RoundResult["faults"]): RoundResult => ({ exercise: "squats", target: 8, reps, clean: 0, faults });
const match = (at: string, ...rounds: RoundResult[]): Match => ({ at, rounds, planned: rounds.length });
const [NEW, MID, OLD, OLDEST] = ["27", "26", "25", "24"].map((day) => `2026-12-${day}T10:00:00.000Z`);

test("counts a mistake over the last three matches, newest first", () => {
  const matches = [match(NEW, squats(8, { depth: 3 })), match(MID), match(OLD, squats(10, { depth: 5 })), match(OLDEST, squats(8, { depth: 8 }))];
  assert.deepEqual(mistakesOf(matches), [{ exercise: "squats", check: "depth", missed: [3, 0, 5], reps: [8, 0, 10] }]);
});

test("needs a mistake in the last match, made at least twice", () => {
  assert.deepEqual(mistakesOf([]), []);
  assert.deepEqual(mistakesOf([match(NEW, squats(8, { depth: 1 }))]), []);
  assert.deepEqual(mistakesOf([match(NEW, squats(8, {})), match(MID, squats(8, { depth: 6 }))]), []);
  assert.equal(mistakesOf([match(NEW, squats(8, { depth: 1 })), match(MID, squats(8, { depth: 1 }))]).length, 1);
});

test("never after pain, and never for the player's own exercise", () => {
  assert.deepEqual(mistakesOf([{ ...match(NEW, squats(8, { depth: 5 })), hurt: true }]), []);
  assert.deepEqual(mistakesOf([match(NEW, { ...squats(8, { fullRange: 5 }), exercise: "own:abcd" })]), []);
});

test("puts the most frequent mistake first, and never sends more misses than reps", () => {
  const [first] = mistakesOf([match(NEW, squats(8, { knees: 2, depth: 9 }))]);
  assert.deepEqual([first.check, first.missed], ["depth", [8]]);
});

test("refuses a drill that is not one of the fixed choices", () => {
  const good = { check: "depth", exercise: "squats", target: 6 };
  assert.deepEqual(toDrill({ ...good, by: "model" }, ["depth"]), good);
  for (const bad of [null, {}, { ...good, exercise: "own:abcd" }, { ...good, target: 500 }, { ...good, target: 4.5 }, { ...good, check: "x" }])
    assert.equal(toDrill(bad), undefined);
  assert.equal(toDrill(good, ["back"]), undefined);
  assert.equal(parseDrill("{"), null);
  assert.equal(parseDrill(JSON.stringify(good)), null);
});

const ROUNDS: Round[] = [{ exercise: "squats", target: 8 }, { exercise: "jumpingJacks", target: 12 }, { exercise: "pushups", target: 6 }];
const names = (rounds: Round[]) => rounds.map(({ exercise }) => exercise);

test("a standing drill comes first, one on the floor just before the other floor work", () => {
  assert.deepEqual(withDrill(ROUNDS, { check: "depth", exercise: "squats", target: 6 })[0], { exercise: "squats", target: 6, drill: "depth" });
  assert.deepEqual(names(withDrill(ROUNDS, { check: "hips", exercise: "plank", target: 20 })), ["squats", "jumpingJacks", "plank", "pushups"]);
  const full = Array.from({ length: 8 }, () => ROUNDS[0]);
  assert.equal(withDrill(full, { check: "depth", exercise: "squats", target: 6 }), full);
});

test("only joins the match right after, once the player agrees, and never after pain", () => {
  const matches = [match(NEW, squats(8, { depth: 4 }))];
  const drill: SavedDrill = { at: NEW, check: "depth", exercise: "squats", target: 6, answer: "yes" };
  const usual = nextRounds(matches);
  const plan = (given: SavedDrill, advice?: Advice, answer?: "yes" | "no") =>
    plannedRounds(matches, advice ? [{ at: NEW, text: "x", advice, answer }] : [], null, given);
  assert.equal(plan(drill).length, usual.length + 1);
  assert.deepEqual(plan({ ...drill, answer: undefined }), usual);
  assert.deepEqual(plan({ ...drill, at: OLD }), usual);
  assert.deepEqual(plan(drill, { change: "avoid", part: "knee" }, "no"), usual);
  assert.equal(plan(drill, { change: "easier" }, "yes")[0].target, 4);
  assert.ok(!names(plan(drill, { change: "swap", exercise: "squats" }, "yes")).includes("squats"));
});

test("a drill does not change how many reps the usual round asks for", () => {
  const played = match(NEW, { ...squats(4, {}), target: 4, clean: 4, drill: "depth" }, squats(8, { depth: 1 }));
  assert.equal(nextRounds([played])[0].target, 8);
});
