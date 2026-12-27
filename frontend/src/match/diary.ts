import { isLibrary, type LibraryExercise } from "../tracking/exercises.ts";
import { isTimed, moveOf } from "../tracking/moves.ts";
import { otherExercise, safeExercise, type Part } from "./changes.ts";
import { withDrill, type SavedDrill } from "./drill.ts";
import { nextRounds, type Match, type Round } from "./history.ts";
import { planToRounds, type PlanItem } from "./plan.ts";

/** What Drona makes of a note. `avoid` is for pain. */
export type Advice =
  | { change: "easier" | "same" | "harder" }
  | { change: "swap"; exercise: LibraryExercise }
  | { change: "avoid"; part: Part };

/**
 * One note. `at` is the match it is about. `raw` is what was said before tidying: it is kept only until Drona has
 * read the note. `answer` is what the player said to Drona's offer.
 */
export type Note = { at: string; text: string; raw?: string; advice?: Advice; answer?: "yes" | "no" };

export const MAX_NOTE = 600;
const MAX_NOTES = 60;
const MOST_REPS = 25;
const MOST_SECONDS = 60;

const PARTS: Part[] = ["knee", "leg", "ankle", "hip", "back", "shoulder", "arm", "neck", "chest", "breath", "head", "other"];

/** Checks advice from the server or from storage. Anything unexpected becomes undefined. */
export function toAdvice(value: unknown): Advice | undefined {
  const { change, exercise, part } = (value ?? {}) as Record<string, unknown>;
  if (change === "easier" || change === "same" || change === "harder") return { change };
  if (change === "swap" && isLibrary(exercise)) return { change, exercise };
  if (change === "avoid" && PARTS.includes(part as Part)) return { change, part: part as Part };
}

/** Reads saved notes, newest first. Anything damaged is skipped. */
export function parseNotes(saved: string | null): Note[] {
  try {
    const list: unknown = JSON.parse(saved ?? "[]");
    if (!Array.isArray(list)) return [];
    return list
      .filter((note) => !Number.isNaN(Date.parse(note?.at)) && typeof note.text === "string" && note.text)
      .map(({ at, text, raw, advice, answer }) => ({
        at,
        text,
        raw: typeof raw === "string" ? raw : undefined,
        advice: toAdvice(advice),
        answer: answer === "yes" || answer === "no" ? answer : undefined,
      }));
  } catch {
    return [];
  }
}

/** Adds a note, or replaces the one about the same match. */
export const withNote = (notes: Note[], note: Note): Note[] =>
  [note, ...notes.filter(({ at }) => at !== note.at)].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, MAX_NOTES);

/** The note that can shape the next match: only one about the match just before it. */
export const latestNote = (matches: Match[], notes: Note[]) => notes.find(({ at }) => at === matches[0]?.at);

/** There is nothing safe to offer, so the only advice is to rest. */
export const mustRest = (advice: Advice) => advice.change === "avoid" && !safeExercise(advice.part);

/** Drona has something to say about the next match, and the player has not answered. */
export const isOpen = (note: Note | undefined): note is Note & { advice: Advice } =>
  !!note?.advice && note.advice.change !== "same" && !note.answer;

/** `usual` is the match without a plan. It has squats and jumping jacks, so there is always something to change to. */
function adjust(rounds: Round[], advice: Advice, usual: Round[]): Round[] {
  switch (advice.change) {
    case "same":
      return rounds;
    case "easier":
      return rounds.map((round) => ({ ...round, target: Math.max(3, Math.floor(round.target * 0.7)) }));
    case "harder":
      return rounds.map((round) => {
        const [more, most] = isTimed(round.exercise) ? [10, MOST_SECONDS] : [3, MOST_REPS];
        return { ...round, target: Math.max(round.target, Math.min(most, round.target + more)) };
      });
    case "swap": {
      const instead = [...rounds, ...usual].find(({ exercise }) => exercise === otherExercise(advice.exercise));
      return instead ? rounds.map((round) => (round.exercise === advice.exercise ? { ...instead } : round)) : rounds;
    }
    case "avoid": {
      const exercise = safeExercise(advice.part);
      if (!exercise) return [];
      const kept = rounds.filter((round) => round.exercise === exercise);
      return kept.length ? kept : [{ exercise, target: moveOf(exercise).amount }];
    }
  }
}

/** The next match: the player's own plan or the usual rounds, with Drona's change and his drill if the player said yes to them. */
export function plannedRounds(matches: Match[], notes: Note[], plan: PlanItem[] | null = null, drill: SavedDrill | null = null): Round[] {
  const usual = nextRounds(matches);
  const rounds = plan ? planToRounds(plan) : usual;
  const note = latestNote(matches, notes);
  const advice = note?.advice;
  const agreed = note?.answer === "yes";
  // Pain wins, even if the player said they are fine. An exercise they asked to swap does not come back as a drill.
  const unwanted = advice?.change === "avoid" || (agreed && advice?.change === "swap" && advice.exercise === drill?.exercise);
  const all = drill?.answer === "yes" && drill.at === matches[0]?.at && !unwanted ? withDrill(rounds, drill) : rounds;
  return advice && agreed ? adjust(all, advice, usual) : all;
}
