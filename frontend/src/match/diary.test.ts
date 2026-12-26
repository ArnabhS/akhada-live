import assert from "node:assert/strict";
import { test } from "node:test";
import { isOpen, latestNote, mustRest, parseNotes, plannedRounds, toAdvice, withNote, type Advice, type Note } from "./diary.ts";
import { nextRounds, type Match } from "./history.ts";

const AT = "2026-12-26T10:00:00.000Z";
const MATCHES: Match[] = [{ at: AT, planned: 4, rounds: [{ exercise: "squats", target: 8, reps: 8, clean: 4, faults: {} }] }];
const PLAN = nextRounds(MATCHES);
const note = (advice?: Advice, answer?: "yes" | "no"): Note => ({ at: AT, text: "It was fine.", advice, answer });
const plan = (advice: Advice, answer?: "yes" | "no") => plannedRounds(MATCHES, [note(advice, answer)]);

test("nothing changes until the player says yes", () => {
  assert.deepEqual(plan({ change: "easier" }), PLAN);
  assert.deepEqual(plan({ change: "easier" }, "no"), PLAN);
  assert.notDeepEqual(plan({ change: "easier" }, "yes"), PLAN);
});

test("easier and harder move every round", () => {
  assert.ok(plan({ change: "easier" }, "yes").every((round, i) => round.target < PLAN[i].target));
  assert.ok(plan({ change: "harder" }, "yes").every((round, i) => round.target > PLAN[i].target));
});

test("a swap keeps the number of rounds and leaves the disliked exercise out", () => {
  const rounds = plan({ change: "swap", exercise: "squats" }, "yes");
  assert.equal(rounds.length, PLAN.length);
  assert.ok(rounds.every(({ exercise }) => exercise !== "squats"));
});

test("pain leaves only what is safe, or a rest", () => {
  assert.deepEqual(plan({ change: "avoid", part: "knee" }, "yes").map((round) => round.exercise), ["armRaises"]);
  assert.equal(mustRest({ change: "avoid", part: "knee" }), false);
  assert.equal(mustRest({ change: "avoid", part: "back" }), true);
});

test("only a note about the last match counts", () => {
  const newer: Match = { ...MATCHES[0], at: "2026-12-27T10:00:00.000Z" };
  assert.equal(latestNote([newer, ...MATCHES], [note()]), undefined);
  assert.deepEqual(plannedRounds([newer, ...MATCHES], [note({ change: "easier" }, "yes")]), nextRounds([newer, ...MATCHES]));
});

test("there is an offer only for a change that is not answered", () => {
  assert.equal(isOpen(note({ change: "harder" })), true);
  assert.equal(isOpen(note({ change: "same" })), false);
  assert.equal(isOpen(note({ change: "harder" }, "no")), false);
  assert.equal(isOpen(note()), false);
});

test("advice and saved notes are checked", () => {
  assert.equal(toAdvice({ change: "swap", exercise: "deadlift" }), undefined);
  assert.equal(toAdvice({ change: "avoid", part: "nothing" }), undefined);
  assert.equal(toAdvice(null), undefined);
  assert.deepEqual(parseNotes("oops"), []);
  assert.deepEqual(parseNotes(JSON.stringify([null, { at: "x", text: "a" }, { at: AT, text: "" }])), []);
  assert.equal(parseNotes(JSON.stringify([{ ...note(), advice: { change: "fly" } }]))[0].advice, undefined);
});

test("a match has one note", () => {
  const notes = withNote(withNote([], note()), { at: AT, text: "Edited." });
  assert.deepEqual(notes.map(({ text }) => text), ["Edited."]);
});
