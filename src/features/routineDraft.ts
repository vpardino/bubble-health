import { z } from "zod";
import { planSchema, targetSchema } from "../domain/model";
export const routineDraft = planSchema.extend({
  name: z.string().max(100) /* A routine can be incomplete while editing. */,
  items: z
    .array(
      targetSchema.extend({
        sets: z.number(),
        reps: z.number(),
        rest: z.number(),
        kg: z.number().nullable(),
      }),
    )
    .max(80),
});
export const draftKey = (id: string) => "routine:" + id;
