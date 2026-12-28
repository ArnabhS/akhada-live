import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Match } from "./history.ts";
import { answered, firstLine, parseRung, ringFacts, ringNow } from "./ring.ts";
import { RIVALS } from "./rivals.ts";

const TODAY = "2026-12-28";
const match = (clean: number, rival?: Match["rival"], more: Partial<Match> = {}): Match => ({
  at: `at-${clean}`,
  rounds: [{ exercise: "squats", target: 10, reps: 10, clean, faults: {} }],
  rival,
  ...more,
});
const beaten = match(8, { id: "chhotu", clean: 5 });
const lost = match(3, { id: "chhotu", clean: 5 });

test("the next rival teases, once a day", () => {
  assert.equal(ringNow("tease", [], {}, TODAY, false)?.rival.id, "chhotu");
  assert.equal(ringNow("tease", [beaten], {}, TODAY, false)?.rival.id, "bijli");
  const rung = answered(ringNow("tease", [], {}, TODAY, false)!, {}, [], TODAY);
  assert.equal(ringNow("tease", [], rung, TODAY, false), null);
  assert.ok(ringNow("tease", [], rung, "2026-12-29", false));
});

test("after losing, the rival calls once with an excuse", () => {
  assert.equal(ringNow("excuse", [lost], {}, TODAY, false), null);
  assert.equal(ringNow("excuse", [], {}, TODAY, false), null);
  const ring = ringNow("excuse", [beaten], { tease: TODAY }, TODAY, false)!;
  assert.equal(ring.rival.id, "chhotu");
  const rung = answered(ring, { tease: TODAY }, [beaten], TODAY);
  assert.deepEqual(rung, { tease: TODAY, excuse: beaten.at });
  assert.equal(ringNow("excuse", [beaten], rung, TODAY, false), null);
});

test("nobody calls after pain", () => {
  for (const why of ["tease", "excuse"] as const) {
    assert.equal(ringNow(why, [{ ...beaten, hurt: true }], {}, TODAY, false), null);
    assert.equal(ringNow(why, [beaten], {}, TODAY, true), null);
  }
});

test("the rival gets numbers and fixed names only", () => {
  const rounds = [
    { exercise: "squats" as const, target: 10 },
    { exercise: "own:abc:kneeBend" as Match["rounds"][number]["exercise"], target: 10 },
  ];
  const facts = ringFacts(RIVALS[0], rounds, [match(1), { ...beaten, quote: "The floor moved" }]);
  assert.equal(facts.target, 10);
  assert.deepEqual(facts.last, { player: 8, rival: 5 });
  assert.deepEqual(Object.keys(facts).sort(), ["exercises", "last", "rival", "target"]);
  assert.equal(facts.exercises[0], "squats");
  assert.equal(firstLine(facts), "chhotu_beaten");
  assert.equal(firstLine(ringFacts(RIVALS[1], rounds, [beaten])), "bijli_taunt");
});

test("damaged storage means nobody has called yet", () => {
  for (const saved of [null, "", "null", "[1", '{"tease":5}']) assert.deepEqual(parseRung(saved), {});
});

test("the first words are the same on the server and in writing", async () => {
  const spoken = JSON.parse(readFileSync(new URL("../../../backend/rivals.json", import.meta.url), "utf8"));
  assert.equal(Object.keys(spoken).length, 11);
  for (const [code, rivals] of Object.entries<Record<string, Record<string, string>>>(spoken)) {
    const words = (await import(`../i18n/${code.slice(0, 2)}.ts`))[code.slice(0, 2)];
    for (const [id, { hello, taunt, beaten: excuse }] of Object.entries(rivals)) {
      assert.equal(hello, words.rivalHello.replace("{name}", words[id]), code);
      assert.equal(taunt, words[`${id}_taunt`], code);
      assert.equal(excuse, words[`${id}_beaten`], code);
    }
  }
});
