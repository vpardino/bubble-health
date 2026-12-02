import {
  sessionSchema,
  validSet,
  type Session,
  type Target,
  type WorkSet,
  type Exercise,
  type Plan,
} from "./model.ts";
export type IdFactory = () => string;
export const makeSet = (
  id: IdFactory,
  kg: number | null = null,
  reps: number | null = null,
): WorkSet => ({ id: id(), kg, reps, done: false, kind: "working" });
export const baseTarget = (exercise: Exercise, rest = 90): Target => ({
  exercise,
  sets: 3,
  reps: 8,
  kg: null,
  rest,
});
export function blockFrom(t: Target, history: Session[], id: IdFactory) {
  const recent = [...history]
    .sort((a, b) => (b.end ?? "").localeCompare(a.end ?? ""))
    .flatMap((s) => s.blocks)
    .find((b) => b.exercise.id === t.exercise.id && b.sets.some((s) => s.done));
  return {
    id: id(),
    exercise: { ...t.exercise },
    notes: "",
    rest: t.rest,
    previous: recent?.sets.filter((s) => s.done).map((s) => ({ ...s })) ?? [],
    sets: Array.from({ length: t.sets }, () =>
      makeSet(id, t.exercise.load === "bodyweight" ? null : t.kg, t.reps),
    ),
  };
}
export function start(
  plan: Plan | null,
  history: Session[],
  id: IdFactory,
  now = new Date(),
): Session {
  return sessionSchema.parse({
    id: id(),
    planId: plan?.id ?? null,
    name: plan?.name ?? "Open workout",
    start: now.toISOString(),
    end: null,
    notes: "",
    restEnd: null,
    blocks: plan?.items.map((t) => blockFrom(t, history, id)) ?? [],
  });
}
export function repeat(
  s: Session,
  history: Session[],
  id: IdFactory,
  now = new Date(),
): Session {
  return {
    ...start(null, history, id, now),
    name: s.name,
    planId: s.planId,
    blocks: s.blocks.map((b) => ({
      ...blockFrom({ ...baseTarget(b.exercise, b.rest), sets: 1 }, history, id),
      sets: b.sets.map((set) => ({ ...set, id: id(), done: false })),
    })),
  };
}
export function toggle(
  s: Session,
  blockId: string,
  setId: string,
  now = Date.now(),
) {
  const b = s.blocks.find((x) => x.id === blockId),
    set = b?.sets.find((x) => x.id === setId);
  if (!b || !set) throw new Error("Set no longer exists.");
  if (!set.done && !validSet(set, b.exercise))
    throw new Error(
      "Enter reps and a nonnegative load before checking this set.",
    );
  set.done = !set.done;
  if (set.done && !s.end) s.restEnd = b.rest ? now + b.rest * 1000 : null;
}
export function pauseTimer(s: Session, now = Date.now()) {
  if (s.end) return;
  if (s.pausedAt === null) s.pausedAt = now;
  else {
    s.pausedMs += Math.max(0, now - s.pausedAt);
    s.pausedAt = null;
  }
}
export function move<T>(list: T[], index: number, delta: number) {
  if (
    index < 0 ||
    index >= list.length ||
    index + delta < 0 ||
    index + delta >= list.length
  )
    return;
  const [item] = list.splice(index, 1);
  list.splice(index + delta, 0, item);
}
