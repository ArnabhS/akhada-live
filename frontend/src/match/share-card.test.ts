import assert from "node:assert/strict";
import { test } from "node:test";
import { wrap } from "./share-card.ts";

test("card text wraps at spaces and never loses a word", () => {
  const fits = (line: string) => line.length <= 12;
  assert.deepEqual(wrap("I beat Chhotu Chela", fits), ["I beat", "Chhotu Chela"]);
  assert.deepEqual(wrap("short", fits), ["short"]);
  assert.deepEqual(wrap("extraordinarily long", fits), ["extraordinarily", "long"]);
});
