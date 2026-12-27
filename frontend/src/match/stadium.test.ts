import assert from "node:assert/strict";
import { test } from "node:test";
import { toCheer, withCheer, type ShownCheer } from "./stadium.ts";

test("reads taps and spoken cheers, and refuses the rest", () => {
  assert.deepEqual(toCheer({ who: "grandmother", tap: "more" }), { who: "grandmother", tap: "more" });
  assert.deepEqual(toCheer({ who: "mother", text: "Shabash!", id: "a1" }), { who: "mother", text: "Shabash!", id: "a1" });
  assert.equal(toCheer({ who: "someone new", tap: "clap" })?.who, "friend");
  for (const bad of [null, {}, { who: "mother" }, { who: "mother", tap: "boo" }, { who: "mother", text: "" }]) assert.equal(toCheer(bad), null);
});

test("shows only the newest few, each with its own number", () => {
  let list: ShownCheer[] = [];
  for (let i = 0; i < 5; i++) list = withCheer(list, { who: "friend", tap: "clap" });
  assert.deepEqual(list.map(({ n }) => n), [3, 4, 5]);
});
