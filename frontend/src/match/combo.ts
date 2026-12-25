export const COMBO_AT = 5;
export const REP_POINTS = 10;

/**
 * Points come from clean reps only. From the fifth clean rep in a row they count double,
 * and a bad rep ends the run. Reps the umpire has not ruled on (`null`) are left out until then.
 */
export function tally(reps: { clean: boolean | null }[]): { run: number; best: number; points: number } {
  let run = 0;
  let best = 0;
  let points = 0;
  for (const { clean } of reps) {
    if (clean === null) continue;
    run = clean ? run + 1 : 0;
    best = Math.max(best, run);
    if (clean) points += run >= COMBO_AT ? REP_POINTS * 2 : REP_POINTS;
  }
  return { run, best, points };
}
