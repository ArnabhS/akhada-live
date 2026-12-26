import assert from "node:assert/strict";
import { test } from "node:test";
import { plannedRounds, type Advice } from "./diary.ts";
import type { Match } from "./history.ts";
import { countSets, fromPaper, parsePlan, planDays, planToRounds, type PaperRow, type PlanItem } from "./plan.ts";
import { minutesOf, roundsOf, WORKOUTS } from "./workouts.ts";

const row = (exercise: PaperRow["exercise"], sets: number | null, reps: number | null, day: string | null = null, name = "x"): PaperRow => ({ name, day, sets, reps, exercise });

test("a page becomes sets and reps, and the rest is listed", () => {
  const { items, others } = fromPaper([row("squats", 3, 12), row(null, 3, null, null, "Plank"), row("jumpingJacks", null, null), row(null, 1, 1, null, "Plank")]);
  assert.deepEqual(items, [{ exercise: "squats", sets: 3, reps: 12 }, { exercise: "jumpingJacks", sets: 1, reps: 12 }]);
  assert.deepEqual(others, ["Plank"]);
});

test("wild numbers are brought down to one match", () => {
  const { items } = fromPaper([row("squats", 900, 9999), row("pushups", 4, 1), row("squats", 2, 10)]);
  assert.equal(countSets(items), 8);
  assert.ok(items.every(({ sets, reps }) => sets >= 1 && reps >= 3 && reps <= 25));
  assert.ok(fromPaper([row("squats", -4, -10)]).items[0].sets === 1);
});

test("a weekly plan is played one day at a time", () => {
  const week = [row("squats", 4, 12, "Mon"), row(null, null, null, "Tue"), row("squats", 2, 15, "Fri")];
  assert.deepEqual(planDays(week), ["Mon", "Fri"]);
  assert.deepEqual(fromPaper(week, "Fri").items, [{ exercise: "squats", sets: 2, reps: 15 }]);
  assert.deepEqual(planDays([row("squats", 1, 8, "My plan"), row("pushups", 1, 8, "My plan")]), []);
});

test("each set is a round, with push-ups last", () => {
  const rounds = planToRounds([{ exercise: "pushups", sets: 1, reps: 6 }, { exercise: "squats", sets: 2, reps: 10 }]);
  assert.deepEqual(rounds.map(({ exercise, target }) => `${exercise} ${target}`), ["squats 10", "squats 10", "pushups 6"]);
});

test("a damaged plan is not used", () => {
  for (const saved of [null, "oops", "[]", "{}", '[{"exercise":"deadlift","sets":1,"reps":5}]']) assert.equal(parsePlan(saved), null);
});

test("Drona's change also works on the player's own plan", () => {
  const at = "2026-12-26T10:00:00.000Z";
  const matches: Match[] = [{ at, planned: 1, rounds: [{ exercise: "squats", target: 8, reps: 8, clean: 8, faults: {} }] }];
  const plan: PlanItem[] = [{ exercise: "squats", sets: 3, reps: 12 }];
  const next = (advice: Advice) => plannedRounds(matches, [{ at, text: "x", advice, answer: "yes" }], plan).map(({ exercise }) => exercise);
  assert.deepEqual(plannedRounds(matches, [], plan).length, 3);
  // The plan has nothing that spares the knee, so the usual safe exercise is used. Never the squats.
  assert.deepEqual(next({ change: "avoid", part: "knee" }), ["armRaises"]);
  assert.deepEqual(next({ change: "swap", exercise: "squats" }), ["jumpingJacks", "jumpingJacks", "jumpingJacks"]);
});

test("holds are planned in seconds, and floor exercises come last", () => {
  const plan = parsePlan('[{"exercise":"plank","sets":2,"reps":5},{"exercise":"curls","sets":1,"reps":90},{"exercise":"own:abcd12","sets":1,"reps":20}]')!;
  assert.deepEqual(plan.map(({ reps }) => reps), [10, 25, 20]);
  assert.deepEqual(planToRounds(plan).map(({ exercise }) => exercise), ["curls", "own:abcd12", "plank", "plank"]);
});

test("every ready-made workout fits in one match as it is", () => {
  for (const { id, items } of WORKOUTS) {
    assert.deepEqual(parsePlan(JSON.stringify(items)), items, id);
    assert.ok(minutesOf(roundsOf(items)) <= 8, id);
  }
});
