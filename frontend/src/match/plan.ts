import { isExercise, type Exercise } from "../tracking/exercises.ts";
import { isTimed, moveOf, onFloor } from "../tracking/moves.ts";
import { MAX_ROUNDS } from "./changes.ts";
import type { Round } from "./history.ts";

/** One line of the player's own plan: so many sets of so many reps. For an exercise on a timer, `reps` is seconds. */
export type PlanItem = { exercise: Exercise; sets: number; reps: number };
/** A line as read from the photo. `exercise` is null if the camera cannot count it. */
export type PaperRow = { name: string; day: string | null; sets: number | null; reps: number | null; exercise: Exercise | null };

/** How much of an exercise one set may be: reps, or seconds for one on a timer. */
export const amounts = (exercise: Exercise) => (isTimed(exercise) ? { low: 10, high: 60, step: 5 } : { low: 3, high: 25, step: 1 });

export const newItem = (exercise: Exercise): PlanItem => ({ exercise, sets: 1, reps: moveOf(exercise).amount });
export const countSets = (items: PlanItem[]) => items.reduce((sum, { sets }) => sum + sets, 0);
const between = (low: number, value: number, high: number) => Math.max(low, Math.min(high, Math.round(value)));

/** Brings a plan down to what one match can hold, taking sets from the longest exercise first. */
function trim(items: PlanItem[]): PlanItem[] {
  const kept = items.map((item) => {
    const { low, high } = amounts(item.exercise);
    return { ...item, sets: between(1, item.sets, MAX_ROUNDS), reps: between(low, item.reps, high) };
  });
  while (countSets(kept) > MAX_ROUNDS) kept.reduce((most, item) => (item.sets > most.sets ? item : most)).sets -= 1;
  return kept;
}

/** The days on the page, if there is more than one with something to count. */
export function planDays(rows: PaperRow[]): string[] {
  const days = [...new Set(rows.filter(({ exercise, day }) => exercise && day).map(({ day }) => day!))];
  return days.length > 1 ? days : [];
}

/** The part of the page the camera can count, and the names of the rest. */
export function fromPaper(rows: PaperRow[], day?: string): { items: PlanItem[]; others: string[] } {
  const today = day ? rows.filter((row) => row.day === day) : rows;
  const items: PlanItem[] = [];
  for (const { exercise, sets, reps } of today) {
    if (!exercise) continue;
    const same = items.find((item) => item.exercise === exercise);
    if (same) same.sets += sets || 1;
    else items.push({ exercise, sets: sets || 1, reps: reps || moveOf(exercise).amount });
  }
  return { items: trim(items), others: [...new Set(today.filter(({ exercise }) => !exercise).map(({ name }) => name))] };
}

/** Reads the saved plan. Null if there is none, or if it is damaged. */
export function parsePlan(saved: string | null): PlanItem[] | null {
  try {
    const list: unknown = JSON.parse(saved ?? "null");
    if (!Array.isArray(list)) return null;
    const items = list.filter(
      (item): item is PlanItem => isExercise(item?.exercise) && Number.isFinite(item.sets) && Number.isFinite(item.reps),
    );
    const single = items.filter((item, i) => items.findIndex(({ exercise }) => exercise === item.exercise) === i);
    return single.length ? trim(single) : null;
  } catch {
    return null;
  }
}

/** One round for each set. Floor exercises come last, because the phone has to move for them. */
export function planToRounds(items: PlanItem[]): Round[] {
  const last = (item: PlanItem) => Number(onFloor(item.exercise));
  return [...items]
    .sort((a, b) => last(a) - last(b))
    .flatMap(({ exercise, sets, reps }) => Array.from({ length: sets }, () => ({ exercise, target: reps })));
}
