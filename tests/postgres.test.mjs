import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { sync } from "../src/services/sync.ts";
import { open, uuid, makePlan, finished } from "./helpers.mjs";
const db = new PGlite(),
  a = uuid(),
  b = uuid();
const sql = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
async function login(owner) {
  await db.exec("reset role; set role authenticated;");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
    owner,
  ]);
}
async function write(owner, kind, id, version, data, op = uuid()) {
  const { rows } = await db.query(
    "select public.apply_change($1,$2,$3,$4,$5,$6::jsonb) as result",
    [owner, op, kind, id, version, data === null ? null : JSON.stringify(data)],
  );
  return rows[0].result;
}
before(async () => {
  await db.exec(`create role anon;create role authenticated;create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
 grant usage on schema auth to authenticated;
 grant execute on function auth.uid() to authenticated;`);
  await db.query("insert into auth.users values ($1),($2)", [a, b]);
  await db.exec(sql("../supabase/migrations/202612020001_training_log.sql"));
  const seed = sql("../supabase/seed.sql");
  await db.exec(seed);
  await db.exec(seed);
});
after(() => db.close());
test("Postgres migration and repeatable seeds expose 55 shared exercises and eight immutable templates", async () => {
  await login(a);
  assert.equal(
    (await db.query("select count(*)::int as n from public.exercises")).rows[0]
      .n,
    55,
  );
  assert.equal(
    (await db.query("select count(*)::int as n from public.workout_templates"))
      .rows[0].n,
    8,
  );
  await assert.rejects(
    db.exec("delete from public.shared_exercises"),
    /permission denied/,
  );
});
test("Postgres RPC is idempotent with real CAS, valid sessions, tombstones and ownership-scoped child views", async () => {
  await login(a);
  const plan = makePlan(),
    s = finished(plan),
    op = uuid();
  const result = await write(a, "session", s.id, 0, s, op);
  assert.equal(result.row.version, 1);
  assert.deepEqual(await write(a, "session", s.id, 0, s, op), result);
  assert.equal(
    (await db.query("select count(*)::int as n from public.workout_sets"))
      .rows[0].n,
    2,
  );
  assert.equal((await write(a, "session", s.id, 0, s)).conflict, true);
  await login(b);
  assert.equal(
    (await db.query("select * from public.workout_sets")).rows.length,
    0,
  );
  assert.equal(
    (
      await db.query("select * from public.training_records where owner=$1", [
        a,
      ])
    ).rows.length,
    0,
  );
  await assert.rejects(write(a, "session", s.id, 1, null), /Access denied/);
  await assert.rejects(
    db.exec("update public.training_records set body=null"),
    /permission denied/,
  );
  await assert.rejects(
    db.exec("select * from public.change_receipts"),
    /permission denied/,
  );
  await login(a);
  const bad = structuredClone(s);
  bad.blocks[0].sets[0].reps = -1;
  await assert.rejects(
    write(a, "session", s.id, 1, bad),
    /Invalid training record/,
  );
  assert.equal((await write(a, "session", s.id, 1, null)).row.version, 2);
  assert.equal((await write(a, "session", s.id, 2, s)).conflict, true);
});
test("SQLite completion reconnects to real PostgreSQL once after a committed response is lost", async () => {
  await login(b);
  const h = open(),
    repo = h.repo(b),
    p = makePlan(),
    s = finished(p);
  s.end = null;
  repo.begin(s);
  repo.finish(s.id);
  let lost = true;
  const wire = {
    async push(op, expected) {
      const result = await write(
        b,
        op.kind,
        op.id,
        expected,
        JSON.parse(op.body),
        op.op,
      );
      if (lost) {
        lost = false;
        throw Error("disconnected");
      }
      return result;
    },
    async pull() {
      const result = await db.query(
        "select kind,id,body,version::int from public.training_records where owner=$1",
        [b],
      );
      return { rows: result.rows, next: null };
    },
  };
  await assert.rejects(sync(repo, wire, () => 1));
  await sync(repo, wire, () => 99999);
  await sync(repo, wire);
  assert.equal(repo.queue().length, 0);
  assert.equal(repo.list("session").length, 1);
  assert.equal(
    (
      await db.query(
        "select version::int from public.training_records where owner=$1 and id=$2",
        [b, s.id],
      )
    ).rows[0].version,
    1,
  );
  h.sqlite.close();
});
test("an authenticated account deletion cascades its records and receipts while preserving another user", async () => {
  const p = makePlan(),
    q = makePlan();
  await login(a);
  await write(a, "plan", p.id, 0, p);
  await login(b);
  await write(b, "plan", q.id, 0, q);
  await login(a);
  await assert.rejects(
    db.exec("select public.delete_my_account()"),
    /Reauthenticate/,
  );
  await db.query("select set_config('request.jwt.claims',$1,false)", [
    JSON.stringify({
      amr: [{ method: "password", timestamp: Math.floor(Date.now() / 1000) }],
    }),
  ]);
  await db.exec("select public.delete_my_account()");
  await db.exec("reset role");
  assert.equal(
    (await db.query("select * from auth.users where id=$1", [a])).rows.length,
    0,
  );
  assert.equal(
    (
      await db.query("select * from public.training_records where owner=$1", [
        a,
      ])
    ).rows.length,
    0,
  );
  assert.equal(
    (await db.query("select * from public.change_receipts where owner=$1", [a]))
      .rows.length,
    0,
  );
  await login(b);
  assert.equal(
    (await db.query("select * from public.workout_plans")).rows.length,
    1,
  );
  await db.exec("reset role;set role anon");
  await assert.rejects(
    db.exec("select public.delete_my_account()"),
    /permission denied/,
  );
});
