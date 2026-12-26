import { useOwn } from "@/match/use-own";
import { isOwn, type Exercise } from "@/tracking/exercises";
import { useLanguage } from "./language-provider";

/** The name to show for an exercise: ours in the chosen language, or the player's own words. */
export function useExerciseName() {
  const { t } = useLanguage();
  const own = useOwn();
  return (exercise: Exercise): string => (isOwn(exercise) ? (own.find(({ id }) => id === exercise)?.name ?? t("ownExercise")) : t(exercise));
}
