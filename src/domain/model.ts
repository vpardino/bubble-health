import { z } from "zod";

export const loadTypes = ["weighted", "bodyweight", "assisted"] as const;
export const goals = [
  "Build strength",
  "Build muscle",
  "Stay active",
  "Improve endurance",
] as const;
export const levels = ["Beginner", "Intermediate", "Advanced"] as const;
export const setTypes = ["working", "warm-up", "drop", "failure"] as const;
export const id = z.string().uuid();
const name = z.string().trim().min(1).max(100);
const note = z.string().max(3000);
const kg = z.number().finite().nonnegative().max(10000);
const positive = z.number().int().min(1).max(999);
const instant = z.string().datetime();
export const profileSchema = z.object({
  name,
  goal: z.enum(goals),
  experience: z.enum(levels),
  weekly: z.number().int().min(1).max(14),
  unit: z.enum(["kg", "lb"]),
  theme: z.enum(["dark", "light", "system"]),
  rest: z.number().int().min(0).max(1800),
  age: z.number().int().min(1).max(125).nullable(),
  height: z.number().positive().max(300).nullable(),
  current: z.number().positive().max(650).nullable(),
  target: z.number().positive().max(650).nullable(),
});
export type Profile = z.infer<typeof profileSchema>;
export const defaults: Profile = {
  name: "",
  goal: "Build strength",
  experience: "Beginner",
  weekly: 3,
  unit: "kg",
  theme: "dark",
  rest: 90,
  age: null,
  height: null,
  current: null,
  target: null,
};
export const exerciseSchema = z.object({
  id,
  name,
  muscle: name,
  equipment: name,
  load: z.enum(loadTypes),
  instructions: z.string().trim().min(1).max(1200),
});
export type Exercise = z.infer<typeof exerciseSchema>;
export const targetSchema = z.object({
  exercise: exerciseSchema,
  sets: z.number().int().min(1).max(40),
  reps: positive,
  kg: kg.nullable(),
  rest: z.number().int().min(0).max(1800),
});
export type Target = z.infer<typeof targetSchema>;
export const planSchema = z.object({
  id,
  name,
  days: z.array(z.number().int().min(0).max(6)).max(7),
  items: z.array(targetSchema).min(1).max(80),
});
export type Plan = z.infer<typeof planSchema>;
export const setSchema = z.object({
  id,
  kg: kg.nullable(),
  reps: z.number().int().min(0).max(999).nullable(),
  done: z.boolean(),
  kind: z.enum(setTypes),
});
export type WorkSet = z.infer<typeof setSchema>;
export const blockSchema = z.object({
  id,
  exercise: exerciseSchema,
  sets: z.array(setSchema).max(100),
  previous: z.array(setSchema),
  notes: note,
  rest: z.number().int().min(0).max(1800),
});
export type Block = z.infer<typeof blockSchema>;
export const sessionSchema = z.object({
  id,
  name,
  planId: id.nullable(),
  start: instant,
  end: instant.nullable(),
  pausedAt: z.number().nonnegative().nullable().default(null),
  pausedMs: z.number().nonnegative().default(0),
  restEnd: z.number().nonnegative().nullable(),
  notes: note,
  blocks: z.array(blockSchema).max(80),
});
export type Session = z.infer<typeof sessionSchema>;
export function validSet(set: WorkSet, exercise: Exercise) {
  return (
    set.reps !== null &&
    Number.isInteger(set.reps) &&
    set.reps > 0 &&
    (exercise.load === "bodyweight" ||
      (set.kg !== null && Number.isFinite(set.kg) && set.kg >= 0))
  );
}
export const finishedSchema = sessionSchema.superRefine((s, c) => {
  const complete = s.blocks.flatMap((b) =>
    b.sets.filter((x) => x.done).map((x) => validSet(x, b.exercise)),
  );
  if (!s.end || s.end < s.start || !complete.length || complete.includes(false))
    c.addIssue({
      code: "custom",
      message:
        "Complete at least one valid set. Each checked set needs reps and its load.",
    });
});
export const measurementSchema = z.object({
  id,
  at: instant,
  kg: z.number().positive().max(650),
});
export type Measurement = z.infer<typeof measurementSchema>;
export const schemas = {
  profile: profileSchema,
  plan: planSchema,
  exercise: exerciseSchema,
  session: finishedSchema,
  measurement: measurementSchema,
  favorite: z.object({ id, enabled: z.boolean().default(true) }),
};
export type Kind = keyof typeof schemas;
export type Entities = { [K in Kind]: z.infer<(typeof schemas)[K]> };
export const kinds = Object.keys(schemas) as Kind[];
export function validate<K extends Kind>(kind: K, input: unknown): Entities[K] {
  return schemas[kind].parse(input) as Entities[K];
}
export function message(e: unknown) {
  return e instanceof z.ZodError
    ? e.issues.map((i) => i.message).join(" · ")
    : e instanceof Error
      ? e.message
      : "Something went wrong. Please try again.";
}
