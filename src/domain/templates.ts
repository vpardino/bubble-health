import raw from "./catalog.json";
import { exerciseSchema, type Plan } from "./model";
import { instantiate } from "./planning";
import programs from "./programs.json";
export const catalog = exerciseSchema.array().parse(raw);
export { default as templates } from "./programs.json";
export function copyTemplate(
  index: number,
  id: () => string,
  rest: number,
): Plan[] {
  return instantiate(programs[index], catalog, id, rest);
}
