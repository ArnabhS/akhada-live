import type { MessageKey } from "../i18n/index.ts";
import type { Exercise } from "../tracking/exercises.ts";
import { isTimed } from "../tracking/moves.ts";
import { planToRounds, type PlanItem } from "./plan.ts";
import type { Round } from "./history.ts";

const set = (exercise: Exercise, sets: number, reps: number): PlanItem => ({ exercise, sets, reps });

/** Ready-made workouts. Short, needing no equipment, and small enough for one match. The player can change any of them. `figure` stands for the whole workout. */
export const WORKOUTS = [
  // Baithaks and dands are the heart of a pehelwan's training.
  { id: "akhadaClassics", figure: "pushups", items: [set("squats", 3, 12), set("lunges", 1, 8), set("pushups", 2, 6), set("plank", 1, 20)] },
  { id: "easyStart", figure: "armRaises", items: [set("armRaises", 1, 8), set("kneeRaises", 1, 10), set("sideBends", 1, 6), set("squats", 1, 6)] },
  { id: "strongLegs", figure: "lunges", items: [set("squats", 2, 10), set("lunges", 2, 8), set("sideLegRaises", 2, 10), set("wallSit", 1, 20)] },
  { id: "deskBreak", figure: "sideBends", items: [set("shoulderCircles", 1, 10), set("sideBends", 1, 8), set("toeTouches", 1, 6), set("treePose", 1, 20)] },
  { id: "quickSweat", figure: "jumpingJacks", items: [set("jumpingJacks", 3, 15), set("kneeRaises", 2, 16), set("squats", 2, 10)] },
  { id: "armsAndCore", figure: "curls", items: [set("curls", 2, 10), set("pushups", 2, 6), set("gluteBridge", 1, 30), set("plank", 2, 20)] },
] as const satisfies readonly { id: MessageKey; figure: Exercise; items: PlanItem[] }[];

const REP_SECONDS = 3;
const BETWEEN_SECONDS = 20;
/** Roughly how long a match takes, with the rests. */
export const minutesOf = (rounds: Round[]) =>
  Math.max(1, Math.round((rounds.reduce((sum, { exercise, target }) => sum + target * (isTimed(exercise) ? 1 : REP_SECONDS), 0) + BETWEEN_SECONDS * (rounds.length - 1)) / 60));
export const roundsOf = (items: readonly PlanItem[]) => planToRounds([...items]);
