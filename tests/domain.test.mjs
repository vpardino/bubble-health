import test from "node:test";
import assert from "node:assert/strict";
import {
  exerciseSchema,
  planSchema,
  profileSchema,
  defaults,
  finishedSchema,
  validSet,
} from "../src/domain/model.ts";
import {
  estimate,
  totals,
  records,
  streak,
  monday,
  dayKey,
  offsetDay,
  rangeStart,
  toKg,
  displayLoad,
  elapsed,
  restSeconds,
} from "../src/domain/metrics.ts";
import { start, repeat, toggle, move, pauseTimer } from "../src/domain/workout.ts";
import { searchExercises, instantiate } from "../src/domain/planning.ts";
import { parseCallback } from "../src/services/auth-link.ts";
import { catalog, programs, finished, makePlan, uuid } from "./helpers.mjs";
test("55 original exercises have unique identifiers, names and instructions; all eight templates resolve", () => {
  assert.equal(catalog.length, 55);
  for (const x of catalog) exerciseSchema.parse(x);
  for (const prop of ["id", "name", "instructions"])
    assert.equal(new Set(catalog.map((e) => e[prop])).size, catalog.length);
  assert.equal(programs.length, 8);
  for (const p of programs)
    for (const day of p.days) {
      assert.ok(day.days.every((d) => d >= 0 && d < 7));
      for (const n of day.exercises) assert.ok(catalog[n - 1]);
    }
});
test("completed weighted sets and warmups contribute volume; assisted, bodyweight and unchecked sets do not", () => {
  const s = finished(),
    b = s.blocks[0];
  b.sets[1].kind = "warm-up";
  b.sets[1].done = true;
  s.blocks.push(
    { ...structuredClone(b), exercise: catalog[7] },
    { ...structuredClone(b), exercise: catalog[4] },
  );
  b.sets.push({ ...b.sets[0], done: false });
  assert.deepEqual(totals(s), { sets: 6, reps: 48, exercises: 3, volume: 960 });
  const r = records([s]);
  assert.equal(r.get(catalog[0].id + "/load").value, 60);
  assert.equal(r.get(catalog[7].id + "/e1rm"), undefined);
});
test("Epley is restricted to completed non-warmup sets of 1–10 reps, ties keep the earliest record", () => {
  const s = finished(),
    x = s.blocks[0].sets[0];
  for (const [reps, n] of [
    [1, 60],
    [2, 64],
    [10, 80],
    [11, null],
  ])
    assert.equal(estimate({ ...x, reps }), n);
  assert.equal(estimate({ ...x, kind: "warm-up" }), null);
  assert.equal(estimate({ ...x, done: false }), null);
  const next = structuredClone(s);
  next.id = uuid();
  next.end = "2026-01-13T12:00:00.000Z";
  assert.equal(records([next, s]).get(catalog[0].id + "/load").session, s.id);
});
test("canonical kg survives display switching, and previous sets and repeats are independent snapshots", () => {
  assert.equal(toKg(1, "lb"), 0.45359237);
  assert.ok(Math.abs(toKg(displayLoad(87.5, "lb"), "lb") - 87.5) < 1e-10);
  const p = makePlan(),
    s = finished(p),
    r = repeat(s, [s], uuid),
    fresh = start(p, [s], uuid);
  assert.equal(fresh.blocks[0].previous[0].kg, 60);
  assert.notEqual(s.id, r.id);
  assert.equal(r.blocks[0].sets[0].done, false);
  p.name = "Changed";
  p.items[0].exercise = { ...catalog[1] };
  assert.equal(s.name, "Push");
  assert.equal(s.blocks[0].exercise.name, catalog[0].name);
});
test("calendar uses local Monday and distinct days across DST and duplicate sessions", () => {
  const previous = process.env.TZ;
  try {
    process.env.TZ = "America/New_York";
    const now = new Date("2026-03-10T02:00:00.000Z");
    assert.equal(dayKey(now), "2026-03-09");
    assert.equal(dayKey(monday(now)), "2026-03-09");
    const sessions = [
      "2026-03-08T01:00:00Z",
      "2026-03-08T17:00:00Z",
      "2026-03-08T18:00:00Z",
    ].map((d) => finished(makePlan(), d));
    assert.equal(streak(sessions, now), 2);
    assert.equal(streak(sessions, offsetDay(now, 1)), 0);
    assert.equal(dayKey(new Date(rangeStart(7, now))), "2026-03-03");
    process.env.TZ = "Asia/Jakarta";
    assert.equal(dayKey(new Date("2026-01-01T19:00:00Z")), "2026-01-02");
  } finally {
    if (previous) process.env.TZ = previous;
    else delete process.env.TZ;
  }
});
test("set completion validates reps and load, restores timers after a foreground gap", () => {
  const s = finished(),
    b = s.blocks[0],
    x = b.sets[1];
  s.end = null;
  x.kg = null;
  assert.throws(() => toggle(s, b.id, x.id, 1000));
  assert.equal(validSet(x, catalog[4]), true);
  x.kg = 40;
  toggle(s, b.id, x.id, 1000);
  assert.equal(restSeconds(s.restEnd, 11501), 80);
  assert.equal(restSeconds(s.restEnd, 200000), 0);
  assert.equal(elapsed(s, Date.parse(s.start) + 65000), 65);
  const a = [1, 2, 3];
  move(a, 0, -1);
  move(a, 2, -1);
  assert.deepEqual(a, [1, 3, 2]);
});
test("invalid finished sessions, targets, profile, and nonfinite loads are rejected", () => {
  const s = finished(),
    b = s.blocks[0];
  b.sets[0].kg = Infinity;
  assert.equal(finishedSchema.safeParse(s).success, false);
  b.sets[0].kg = null;
  b.sets[0].done = false;
  assert.equal(finishedSchema.safeParse(s).success, false);
  const p = makePlan();
  p.items[0].sets = -2;
  assert.equal(planSchema.safeParse(p).success, false);
  assert.equal(
    profileSchema.safeParse({ ...defaults, name: "A", age: null }).success,
    true,
  );
  assert.equal(
    profileSchema.safeParse({ ...defaults, weekly: 0 }).success,
    false,
  );
});
test("only the registered callback path accepts a one-time auth code and recognizes recovery", () => {
  const target = "bubblehealth://auth-callback";
  assert.deepEqual(parseCallback(target + "?code=abc&flow=recovery", target), {
    code: "abc",
    recovery: true,
  });
  for (const url of [
    "https://other.site/?code=x",
    "bubblehealth://different?code=x",
    target + "/unexpected?code=x",
    target,
  ])
    assert.equal(parseCallback(url, target), null);
  assert.throws(
    () => parseCallback(target + "?error_description=Link%20expired", target),
    /expired/,
  );
});

test("template copies have independent schedules and targets; combined filters include favorites", () => {
  const plans = instantiate(programs[7], catalog, uuid, 75);
  assert.equal(plans.length, 3);
  assert.equal(new Set(plans.map((p) => p.id)).size, 3);
  plans.forEach((p) => planSchema.parse(p));
  plans[0].days.push(6);
  plans[0].items[0].exercise.name = "Local";
  assert.equal(programs[7].days[0].days.length, 1);
  assert.equal(catalog[0].name, "Barbell bench press");
  const match = searchExercises(catalog, "  BENCH ", "Chest", "Barbell", [
    catalog[0].id,
  ]);
  assert.deepEqual(match, [catalog[0]]);
  assert.equal(
    searchExercises(catalog, "bench", "Back", "Barbell", null).length,
    0,
  );
});
test("pause and resume exclude wall-clock gaps from training duration", () => {
  const s = start(null, [], uuid, new Date(0));
  pauseTimer(s, 65000);
  assert.equal(elapsed(s, 3600000), 65);
  pauseTimer(s, 365000);
  assert.equal(elapsed(s, 370000), 70);
});
