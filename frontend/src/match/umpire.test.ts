import assert from "node:assert/strict";
import { test } from "node:test";
import { Umpire } from "./umpire.ts";

const yes = async () => ({ clean: true, percent: 80 });
const no = async () => ({ clean: false, percent: 80 });

test("a third close call is refused, without asking", async () => {
  const umpire = new Umpire();
  assert.equal((await umpire.rule(yes))?.clean, true);
  assert.equal((await umpire.rule(no))?.clean, false);
  assert.equal(umpire.isDone, false, "a refused one does not use up the limit");
  assert.equal((await umpire.rule(yes))?.clean, true);
  assert.equal(umpire.isDone, true);
  assert.equal(await umpire.rule(() => assert.fail("asked")), null);
});

test("three close calls waiting at once still give only two", async () => {
  const umpire = new Umpire();
  const verdicts = await Promise.all([umpire.rule(yes), umpire.rule(yes), umpire.rule(yes)]);
  assert.deepEqual(verdicts.map((verdict) => verdict?.clean ?? null), [true, true, null]);
});

test("a call that fails does not use up the limit", async () => {
  const umpire = new Umpire();
  await assert.rejects(umpire.rule(() => Promise.reject(new Error("offline"))));
  assert.equal(umpire.isDone, false);
});
