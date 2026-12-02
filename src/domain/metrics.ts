import type { Session, WorkSet, Profile } from "./model.ts";
export const toKg = (n: number, unit: Profile["unit"]) =>
  unit === "lb" ? n * 0.45359237 : n;
export const displayLoad = (kg: number, unit: Profile["unit"]) =>
  unit === "lb" ? kg / 0.45359237 : kg;
export const rounded = (n: number) => Math.round(n * 100) / 100;
export const quantity = (kg: number, unit: Profile["unit"]) =>
  displayLoad(kg, unit).toLocaleString(undefined, {
    maximumFractionDigits: 1,
  }) +
  " " +
  unit;
export function estimate(s: WorkSet) {
  if (!s.done || s.kind === "warm-up" || !s.kg || !s.reps || s.reps > 10)
    return null;
  return s.reps === 1 ? s.kg : s.kg * (1 + s.reps / 30);
}
export function totals(s: Session) {
  let sets = 0,
    reps = 0,
    volume = 0,
    exercises = 0;
  for (const block of s.blocks) {
    if (block.sets.some((set) => set.done)) exercises++;
    for (const set of block.sets.filter((x) => x.done)) {
      sets++;
      reps += set.reps ?? 0;
      if (block.exercise.load === "weighted")
        volume += (set.kg ?? 0) * (set.reps ?? 0);
    }
  }
  return { sets, reps, volume, exercises };
}
export type RecordEntry = { value: number; session: string; date: string };
export function records(sessions: Session[]) {
  const best = new Map<string, RecordEntry>();
  for (const s of [...sessions]
    .filter((s) => s.end)
    .sort((a, b) => a.end!.localeCompare(b.end!) || a.id.localeCompare(b.id))) {
    const put = (key: string, value: number) => {
      if (value > (best.get(key)?.value ?? -1))
        best.set(key, { value, session: s.id, date: s.end! });
    };
    for (const b of s.blocks)
      for (const set of b.sets) {
        if (!set.done || set.kind === "warm-up" || !set.reps) continue;
        put(b.exercise.id + "/reps/" + (set.kg ?? 0), set.reps);
        if (b.exercise.load !== "weighted" || !set.kg) continue;
        put(b.exercise.id + "/load", set.kg);
        const value = estimate(set);
        if (value !== null) put(b.exercise.id + "/e1rm", value);
      }
  }
  return best;
}
export const dayKey = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
export function offsetDay(date: Date, n: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  d.setHours(0, 0, 0, 0);
  return d;
}
export const weekday = (d: Date) => (d.getDay() + 6) % 7;
export const monday = (d: Date) => offsetDay(d, -weekday(d));
export function streak(sessions: Session[], today = new Date()) {
  const dates = new Set(
    sessions.filter((s) => s.end).map((s) => dayKey(new Date(s.end!))),
  );
  let date = offsetDay(today, dates.has(dayKey(today)) ? 0 : -1),
    count = 0;
  while (dates.has(dayKey(date))) {
    count++;
    date = offsetDay(date, -1);
  }
  return count;
}
export const restSeconds = (end: number | null, now = Date.now()) =>
  end === null ? 0 : Math.max(0, Math.ceil((end - now) / 1000));
export const elapsed = (s: Session, now = Date.now()) =>
  Math.max(
    0,
    Math.floor(
      ((s.end ? Date.parse(s.end) : (s.pausedAt ?? now)) -
        Date.parse(s.start) -
        s.pausedMs) /
        1000,
    ),
  );
export const clock = (sec: number) =>
  [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
export function rangeStart(days: number, now = new Date()) {
  return days === Infinity ? 0 : offsetDay(now, 1 - days).getTime();
}
