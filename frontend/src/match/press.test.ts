import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseMatches, type Match } from "./history.ts";
import { pressFacts, pressQuestions, withTurn } from "./press.ts";

const match: Match = {
  at: "2026-12-28T10:00:00.000Z",
  bestCombo: 4,
  comeback: true,
  rival: { id: "chhotu", clean: 4 },
  rounds: [
    { exercise: "squats", target: 8, reps: 8, clean: 5, faults: { depth: 2, knees: 1 } },
    { exercise: "squats", target: 8, reps: 2, clean: 1, faults: {} },
    { exercise: "own:abc:kneeBend" as Match["rounds"][number]["exercise"], target: 5, reps: 0, clean: 0, faults: {} },
  ],
};

test("the reporter gets numbers and fixed names only", () => {
  const facts = pressFacts(match);
  assert.equal(facts.clean, 6);
  assert.equal(facts.reps, 10);
  assert.equal(facts.run, 4);
  assert.equal(facts.mistake, "depth");
  assert.equal(facts.comeback, true);
  assert.deepEqual(facts.rival, { id: "chhotu", clean: 4 });
  assert.equal(facts.exercises[0], "squats");
  assert.ok(facts.exercises.length <= 2);
  assert.ok(!("hurt" in facts));
});

test("a match without a run, mistake or rival", () => {
  const facts = pressFacts({ at: match.at, rounds: [{ exercise: "plank", target: 20, reps: 0, clean: 0, faults: {}, held: 20 }] });
  assert.deepEqual([facts.run, facts.mistake, facts.rival, facts.comeback], [0, undefined, undefined, false]);
});

test("three questions, and the second one fits the match", () => {
  assert.deepEqual(pressQuestions(true).map(({ ask }) => ask), ["pressHow", "pressMistake", "pressMessage"]);
  assert.deepEqual(pressQuestions(false).map(({ ask }) => ask), ["pressHow", "pressSecret", "pressMessage"]);
});

test("a turn grows in place", () => {
  const turns = withTurn(withTurn([], 0, { who: "you", text: "I" }), 0, { who: "you", text: "I won" });
  assert.deepEqual(turns, [{ who: "you", text: "I won" }]);
});

test("a damaged quote is dropped, and the match stays", () => {
  const saved = (quote: unknown) => parseMatches(JSON.stringify([{ ...match, rounds: match.rounds.slice(0, 1), quote }]))[0];
  assert.equal(saved("The floor moved, not me.").quote, "The floor moved, not me.");
  assert.equal(saved({ a: 1 }).quote, undefined);
  assert.equal(saved("x".repeat(500)).quote, undefined);
  assert.equal(saved("").quote, undefined);
});

test("the greeting is the same on the server and in writing", async () => {
  const spoken = JSON.parse(readFileSync(new URL("../../../backend/press.json", import.meta.url), "utf8"));
  for (const [code, { hello, how }] of Object.entries<{ hello: string; how: string }>(spoken)) {
    const words = (await import(`../i18n/${code.slice(0, 2)}.ts`))[code.slice(0, 2)];
    assert.equal(words.pressHello, hello, code);
    assert.equal(words.pressHow, how, code);
  }
});
