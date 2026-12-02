import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { Repository, migrate } from "../src/repositories/database.ts";
import { start } from "../src/domain/workout.ts";
export const uuid = randomUUID;
export const catalog = JSON.parse(
  readFileSync(new URL("../src/domain/catalog.json", import.meta.url)),
);
export const programs = JSON.parse(
  readFileSync(new URL("../src/domain/programs.json", import.meta.url)),
);
export function open(path = ":memory:") {
  const sqlite = new DatabaseSync(path);
  const db = {
    exec: (s) => sqlite.exec(s),
    run: (s, ...p) => sqlite.prepare(s).run(...p),
    all: (s, ...p) => sqlite.prepare(s).all(...p),
  };
  migrate(db);
  return {
    db,
    sqlite,
    repo: (owner, local = false) =>
      new Repository(db, owner, uuid, () => {}, local),
  };
}
export const makePlan = () => ({
  id: uuid(),
  name: "Push",
  days: [0, 4],
  items: [{ exercise: catalog[0], sets: 2, reps: 8, kg: 60, rest: 90 }],
});
export function workout(plan = makePlan(), date = "2026-01-12T10:00:00.000Z") {
  const s = start(plan, [], uuid, new Date(date));
  s.blocks[0].sets[0].done = true;
  return s;
}
export function finished(plan = makePlan(), date = "2026-01-12T10:00:00.000Z") {
  const s = workout(plan, date);
  s.end = new Date(Date.parse(date) + 30 * 60000).toISOString();
  return s;
}
export function wire() {
  const rows = new Map(),
    receipts = new Map();
  let writes = 0,
    drop = false;
  return {
    rows,
    receipts,
    get writes() {
      return writes;
    },
    dropReply() {
      drop = true;
    },
    async push(op, expected) {
      if (receipts.has(op.op)) return receipts.get(op.op);
      const key = op.kind + op.id,
        old = rows.get(key);
      if (
        (old?.version ?? 0) !== expected ||
        (old?.body === null && op.body !== null)
      )
        return { conflict: true, row: old };
      const row = {
        kind: op.kind,
        id: op.id,
        version: expected + 1,
        body: JSON.parse(op.body),
      };
      rows.set(key, row);
      const ack = { conflict: false, row };
      receipts.set(op.op, ack);
      writes++;
      if (drop) {
        drop = false;
        throw Error("connection lost after commit");
      }
      return ack;
    },
    async pull() {
      return { rows: [...rows.values()], next: null };
    },
  };
}
