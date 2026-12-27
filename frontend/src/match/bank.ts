import type { LanguageCode } from "../lib/languages";
import type { Moment } from "../lib/api";
import { isOwn, type Check, type Exercise } from "../tracking/exercises.ts";
import { isTimed, moveOf } from "../tracking/moves.ts";
import { PATTERNS, SLIPS } from "../tracking/eye.ts";
import { COMBO_AT } from "./combo.ts";

/** The common lines, written and recorded beforehand (backend/make_lines.py), so they play with no wait. */
type PreparedLine = { text: string; file: string };
type Bank = Record<string, PreparedLine[]>;

/** Calls that need the numbers of this match stay live: every tenth clean rep in a row, and now and then the race with a rival. */
const LIVE_RUN = 10;
const RIVAL_CALL_EVERY = 4;

/** The prepared line that fits this moment, or null if Sarvam should write one for it. */
export function preparedFor(moment: Omit<Moment, "language">): string | null {
  const { kind, exercise, rep, target, faults, combo, demo, eye, rival, race } = moment;
  const fault = faults[0];
  if (eye) return `eye-${eye}`;
  if (demo) return fault ? `fix-${fault}` : `demo-${isOwn(exercise) ? "own" : exercise}`;
  if (kind === "rep" && fault) return `fault-${fault}`;
  if (race || kind === "matchOver") return null;
  if (kind === "start") return rival ? null : isTimed(exercise) ? "hold" : "start";
  if (kind === "roundOver") return "rest";
  if (combo === COMBO_AT) return "double";
  if (target - rep === 1) return "oneLeft";
  if (combo > 0 && combo % LIVE_RUN === 0) return null;
  if (rival && rep % RIVAL_CALL_EVERY === 0) return null;
  if (rep * 2 === target) return "half";
  return combo > COMBO_AT ? "fire" : "clean";
}

/** Everything a match of these exercises may need, the first things first. */
export function neededFor(exercises: Exercise[]): string[] {
  const each = [...new Set(exercises)];
  const checks = [...new Set(each.flatMap((exercise): readonly Check[] => {
    const move = moveOf(exercise);
    return move.timed ? [] : move.checks;
  }))];
  return [
    ...each.map((exercise) => `demo-${isOwn(exercise) ? "own" : exercise}`),
    "start",
    ...checks.map((check) => `fault-${check}`),
    "clean",
    ...checks.map((check) => `fix-${check}`),
    "half", "oneLeft", "rest", "double", "fire",
    ...(checks.length ? [...SLIPS, ...PATTERNS].map((line) => `eye-${line}`) : []),
    ...(each.some(isTimed) ? ["hold"] : []),
  ];
}

const banks = new Map<LanguageCode, Promise<Bank>>();
const clips = new Map<string, Promise<Blob>>();
const turns = new Map<string, number>();

/** Asks once and remembers the answer, but tries again after a failure. */
function once<K, V>(store: Map<K, Promise<V>>, key: K, load: () => Promise<V>): Promise<V> {
  const known = store.get(key);
  if (known) return known;
  const asked = load();
  store.set(key, asked);
  asked.catch(() => store.delete(key));
  return asked;
}

async function get(path: string): Promise<Response> {
  const response = await fetch(`/lines/${path}`, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`No prepared line at ${path}`);
  return response;
}
const bankOf = (language: LanguageCode) => once(banks, language, async () => (await get(`${language}.json`)).json());
const clipOf = (language: LanguageCode, file: string) =>
  once(clips, `${language}/${file}`, async () => new Blob([await (await get(`${language}/${file}`)).arrayBuffer()], { type: "audio/mp4" }));

/** Fetches the lines for these exercises, a few at a time. Nothing breaks if it fails: the lines are then written live. */
export async function prepare(language: LanguageCode, exercises: Exercise[], signal: AbortSignal) {
  const bank = await bankOf(language).catch(() => null);
  const files = neededFor(exercises).flatMap((key) => bank?.[key] ?? []);
  const next = files.values();
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (const { file } of next) {
        if (signal.aborted) return;
        await clipOf(language, file).catch(() => {});
      }
    }),
  );
}

const WAIT_MS = 1200;

/** A prepared line and its voice, a different one each time. Null if there is none, or it is not here soon. */
export async function preparedLine(language: LanguageCode, key: string): Promise<{ text: string; clip: Blob } | null> {
  const late = new Promise<null>((done) => setTimeout(() => done(null), WAIT_MS));
  const find = async () => {
    const lines = (await bankOf(language))[key];
    if (!lines?.length) return null;
    const turn = turns.get(key) ?? Math.floor(Math.random() * lines.length);
    turns.set(key, turn + 1);
    const { text, file } = lines[turn % lines.length];
    return { text, clip: await clipOf(language, file) };
  };
  return Promise.race([find().catch(() => null), late]);
}
