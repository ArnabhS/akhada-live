import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { LIBRARY, type Exercise } from "../tracking/exercises.ts";
import { neededFor, preparedFor } from "./bank.ts";
import { HERO_LINES } from "./hero-lines.ts";

const rep = { kind: "rep", exercise: "squats", rep: 2, target: 8, clean: 2, faults: [], combo: 2 } as const;
const at = (change: object) => preparedFor({ ...rep, ...change } as unknown as Parameters<typeof preparedFor>[0]);
const FOLDER = new URL("../../public/lines/", import.meta.url);
const ALL: Exercise[] = [...LIBRARY, "own:abcd1234"];

test("common moments use a prepared line", () => {
  assert.equal(at({}), "clean");
  assert.equal(at({ faults: ["knees"], combo: 6 }), "fault-knees");
  assert.equal(at({ rep: 5, combo: 5 }), "double");
  assert.equal(at({ rep: 6, combo: 6 }), "fire");
  assert.equal(at({ rep: 4, combo: 3 }), "half");
  assert.equal(at({ rep: 7, combo: 1 }), "oneLeft");
  assert.equal(at({ kind: "roundOver", rep: 8 }), "rest");
  assert.equal(at({ kind: "start", rep: 0 }), "start");
  assert.equal(at({ kind: "start", rep: 0, exercise: "plank" }), "hold");
  assert.equal(at({ kind: "start", demo: true, exercise: "own:abcd1234" }), "demo-own");
  assert.equal(at({ kind: "start", demo: true, faults: ["depth"] }), "fix-depth");
});

test("what Drona notices has its own line", () => {
  assert.equal(at({ eye: "smaller" }), "eye-smaller");
  assert.equal(at({ kind: "roundOver", rep: 8, eye: "left" }), "eye-left");
});

test("moments about this very match stay live", () => {
  const rival = { id: "chhotu", clean: 3, player: 4 };
  assert.equal(at({ kind: "matchOver" }), null);
  assert.equal(at({ kind: "start", rep: 0, rival }), null);
  assert.equal(at({ rep: 4, combo: 1, rival }), null);
  assert.equal(at({ rep: 10, target: 25, combo: 10 }), null);
  const race = { against: "self", clean: 3, left: 20 };
  assert.equal(at({ race }), null);
  assert.equal(at({ race, faults: ["knees"] }), "fault-knees");
});

test("every language has every line, with its voice", () => {
  const banks = readdirSync(FOLDER).filter((name) => name.endsWith(".json"));
  assert.equal(banks.length, 11);
  for (const name of banks) {
    const bank = JSON.parse(readFileSync(new URL(name, FOLDER), "utf8"));
    for (const key of neededFor(ALL)) {
      // Not recorded yet: the server has the same words and speaks them live.
      if (key.startsWith("eye-") && !bank[key]) continue;
      assert.ok(bank[key]?.length, `${name} ${key}`);
      for (const { text, file } of bank[key]) {
        assert.ok(text && !/\d/.test(text), `${name} ${key}: ${text}`);
        assert.ok(existsSync(new URL(`${name.replace(".json", "")}/${file}`, FOLDER)), `${name} ${file}`);
      }
    }
  }
});

test("the lines on the first page are still in the bank", () => {
  for (const [language, { text, file }] of Object.entries(HERO_LINES)) {
    const bank = JSON.parse(readFileSync(new URL(`${language}.json`, FOLDER), "utf8"));
    assert.ok(bank.clean.some((line: { text: string; file: string }) => line.text === text && line.file === file), language);
  }
});
