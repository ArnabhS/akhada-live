export type Exercise = "squats" | "jumpingJacks" | "armRaises" | "pushups";
export type Check = "depth" | "back" | "knees" | "hands" | "feet" | "height" | "elbows" | "chest" | "hips";

export const CHECKS: Record<Exercise, readonly Check[]> = {
  squats: ["depth", "back", "knees"],
  jumpingJacks: ["hands", "feet"],
  armRaises: ["height", "elbows"],
  pushups: ["chest", "hips"],
};
