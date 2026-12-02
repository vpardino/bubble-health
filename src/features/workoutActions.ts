import { randomUUID } from "expo-crypto";
import { router } from "expo-router";
import { useApp, useAction } from "../services/app";
import { repeat, start } from "../domain/workout";
import type { Plan, Session } from "../domain/model";
export function useWorkoutActions() {
  const a = useApp(),
    act = useAction();
  return {
    begin: (plan: Plan | null) =>
      act(() => {
        a.repo!.begin(start(plan, a.sessions, randomUUID));
        router.push("/workout-session");
      }),
    again: (s: Session) =>
      act(() => {
        a.repo!.begin(repeat(s, a.sessions, randomUUID));
        router.push("/workout-session");
      }),
  };
}
export const shortDate = (time: string) =>
  new Date(time).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
export const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
