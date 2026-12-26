import assert from "node:assert/strict";
import { test } from "node:test";
import { SORE, painStep } from "./pain.ts";

test("pain is asked about before anything is offered", () => {
  assert.equal(painStep("other"), "where");
  assert.equal(painStep("knee"), "howMuch");
  assert.equal(painStep("knee", "mild"), "spare");
  assert.equal(painStep("knee", "strong"), "strong");
});

test("chest, head and breath stop at once, and a sore back is never trained", () => {
  for (const part of ["chest", "head", "breath"] as const) assert.equal(painStep(part, "mild"), "urgent");
  for (const part of ["back", "neck"] as const) assert.equal(painStep(part, "mild"), "stop");
  assert.ok(SORE.every((part) => painStep(part) !== "spare"));
});
