/** The four in every usual match, and in duels. */
export const BUILT_IN = ["squats", "jumpingJacks", "armRaises", "pushups"] as const;
/** More that the camera can count. Each is one big, simple movement, which is what a phone tracks well. */
export const EXTRA = ["shoulderCircles", "lunges", "kneeRaises", "sideLegRaises", "toeTouches", "sideBends", "curls"] as const;
/** Holds and floor moves the camera cannot judge reliably. They run on a timer and earn no points. */
export const TIMED = ["plank", "wallSit", "gluteBridge", "treePose"] as const;
export const LIBRARY = [...BUILT_IN, ...EXTRA, ...TIMED] as const;

export type BuiltIn = (typeof BUILT_IN)[number];
export type LibraryExercise = (typeof LIBRARY)[number];
/** One the player made. What it is called and how it is counted are kept on the device. */
export type OwnExercise = `own:${string}`;
export type Exercise = LibraryExercise | OwnExercise;

export type Check =
  | "depth" | "back" | "knees" | "hands" | "feet" | "height" | "elbows" | "chest" | "hips"
  | "lungeDeep" | "kneeHigh" | "legHigh" | "reachLow" | "legsStraight" | "tall" | "bendMore" | "curlFull" | "fullRange" | "elbowsUp" | "handsOnShoulders";

export const isOwn = (value: unknown): value is OwnExercise => typeof value === "string" && /^own:[a-z0-9]{4,12}$/.test(value);
export const isLibrary = (value: unknown): value is LibraryExercise => LIBRARY.includes(value as LibraryExercise);
export const isExercise = (value: unknown): value is Exercise => isLibrary(value) || isOwn(value);
