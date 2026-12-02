import type { Exercise, Plan } from "./model.ts";
import { baseTarget, type IdFactory } from "./workout.ts";
export type Program = {
  name: string;
  days: { name: string; days: number[]; exercises: number[] }[];
};
export function instantiate(
  program: Program,
  catalog: Exercise[],
  uuid: IdFactory,
  rest: number,
): Plan[] {
  return program.days.map((day) => ({
    id: uuid(),
    name: day.name,
    days: [...day.days],
    items: day.exercises.map((n) => baseTarget({ ...catalog[n - 1] }, rest)),
  }));
}
export function searchExercises(
  exercises: Exercise[],
  query: string,
  muscle: string,
  equipment: string,
  favorites: string[] | null,
) {
  const text = query.trim().toLowerCase();
  return exercises.filter(
    (e) =>
      e.name.toLowerCase().includes(text) &&
      (muscle === "All" || e.muscle === muscle) &&
      (equipment === "All" || e.equipment === equipment) &&
      (!favorites || favorites.includes(e.id)),
  );
}
