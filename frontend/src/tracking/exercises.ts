export type Exercise = "squats" | "jumpingJacks" | "armRaises";
export type Check = "depth" | "back" | "knees" | "hands" | "feet" | "height" | "elbows";

export const CHECKS: Record<Exercise, readonly Check[]> = {
  squats: ["depth", "back", "knees"],
  jumpingJacks: ["hands", "feet"],
  armRaises: ["height", "elbows"],
};
