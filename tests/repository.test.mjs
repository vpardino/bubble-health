import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { open, uuid, makePlan, workout, wire, finished } from "./helpers.mjs";
import { migrate } from "../src/repositories/database.ts";
import { sync, SyncFailure } from "../src/services/sync.ts";
import { totals, records } from "../src/domain/metrics.ts";
test("file-backed SQLite survives a close/reopen with a live workout; duplicate start/finish and lost remote acknowledgement are idempotent", async () => {
  const dir = mkdtempSync(join(tmpdir(), "bubble-test-")),
    path = join(dir, "training.db"),
    owner = uuid(),
    p = makePlan();
  let h = open(path);
  try {
    let repo = h.repo(owner);
    repo.save("plan", p.id, p);
    const s = workout(p);
    repo.begin(s);
    assert.equal(repo.begin(workout()).id, s.id);
    repo.editActive(s.id, (d) => {
      d.notes = "Recover me";
      d.restEnd = 123456;
      d.blocks[0].sets[0].kg = 75;
    });
    h.sqlite.close();
    h = open(path);
    migrate(h.db);
    repo = h.repo(owner);
    assert.equal(repo.active().notes, "Recover me");
    assert.equal(repo.active().restEnd, 123456);
    const done = repo.finish(s.id);
    assert.equal(repo.finish(s.id).id, done.id);
    assert.equal(repo.active(), null);
    assert.equal(totals(done).volume, 600);
    assert.equal(repo.queue().length, 2);
    const server = wire();
    server.dropReply();
    await assert.rejects(sync(repo, server, () => 100));
    assert.ok(repo.queue()[0].retry_at > 100);
    await Promise.all([
      sync(repo, server, () => 99999),
      sync(repo, server, () => 99999),
    ]);
    assert.equal(server.writes, 2);
    assert.equal(repo.queue().length, 0);
    assert.equal(repo.list("session").length, 1);
  } finally {
    h.sqlite.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
test("invalid finish and failed outbox insert roll back all local writes", () => {
  const h = open(),
    repo = h.repo(uuid()),
    s = workout();
  s.blocks[0].sets[0].done = false;
  repo.begin(s);
  assert.throws(() => repo.finish(s.id));
  assert.ok(repo.active());
  assert.equal(repo.list("session").length, 0);
  h.db.exec(
    "CREATE TRIGGER force_fail BEFORE INSERT ON outbox BEGIN SELECT RAISE(ABORT,'test failure'); END",
  );
  const p = makePlan();
  assert.throws(() => repo.save("plan", p.id, p));
  assert.deepEqual(repo.list("plan"), []);
  h.sqlite.close();
});
test("two accounts isolate drafts, workouts, queues and erase; local-only log never queues", () => {
  const h = open(),
    a = h.repo(uuid()),
    b = h.repo(uuid()),
    local = h.repo(uuid(), true),
    p = makePlan();
  a.begin(workout(p));
  a.save("plan", p.id, p);
  assert.equal(b.active(), null);
  assert.deepEqual(b.list("plan"), []);
  assert.equal(b.queue().length, 0);
  b.begin(workout());
  local.save("plan", p.id, p);
  assert.equal(local.queue().length, 0);
  a.erase();
  assert.ok(b.active());
  assert.ok(local.list("plan").length);
  h.sqlite.close();
});
test("conflicts preserve edits, block later operations on that record, and allow unrelated changes", async () => {
  const h = open(),
    a = h.repo(uuid()),
    server = wire(),
    p = makePlan();
  a.save("plan", p.id, p);
  await sync(a, server);
  const key = "plan" + p.id;
  server.rows.set(key, {
    ...server.rows.get(key),
    version: 2,
    body: { ...p, name: "Changed online" },
  });
  a.save("plan", p.id, { ...p, name: "Local edit" });
  a.save("plan", p.id, { ...p, name: "Latest edit" });
  const q = makePlan();
  a.save("plan", q.id, q);
  await sync(a, server);
  assert.equal(a.queue().length, 2);
  assert.ok(a.queue()[0].remote);
  assert.equal(a.list("plan")[0].name, "Latest edit");
  a.resolve(a.queue()[0], true);
  await sync(a, server);
  assert.equal(server.rows.get(key).body.name, "Latest edit");
  assert.equal(server.rows.get(key).version, 3);
  h.sqlite.close();
});
test("remote tombstone is preserved; choosing local creates a new record, discard takes remote", async () => {
  const h = open(),
    a = h.repo(uuid()),
    server = wire(),
    p = makePlan();
  a.save("plan", p.id, p);
  await sync(a, server);
  const k = "plan" + p.id;
  server.rows.set(k, { ...server.rows.get(k), body: null, version: 2 });
  a.save("plan", p.id, p);
  await sync(a, server);
  a.resolve(a.queue()[0], true);
  await sync(a, server);
  assert.equal(server.rows.get(k).body, null);
  const copy = a.list("plan")[0];
  assert.notEqual(copy.id, p.id);
  const ck = "plan" + copy.id;
  server.rows.set(ck, {
    ...server.rows.get(ck),
    body: { ...copy, name: "Cloud" },
    version: 2,
  });
  a.save("plan", copy.id, { ...copy, name: "Phone" });
  await sync(a, server);
  a.resolve(a.queue()[0], false);
  assert.equal(a.list("plan")[0].name, "Cloud");
  assert.equal(a.queue().length, 0);
  h.sqlite.close();
});
test("history edits and deletes immediately change volume, records and tombstones", async () => {
  const h = open(),
    a = h.repo(uuid()),
    server = wire(),
    s = finished();
  a.save("session", s.id, s);
  s.blocks[0].sets[0].kg = 80;
  a.save("session", s.id, s);
  assert.equal(totals(a.list("session")[0]).volume, 640);
  assert.equal(records(a.list("session")).size, 3);
  a.save("session", s.id, null);
  await sync(a, server);
  assert.equal(server.rows.get("session" + s.id).body, null);
  assert.equal(records(a.list("session")).size, 0);
  h.sqlite.close();
});
test("permanent failures pause until explicit retry; stale account response cannot be applied", async () => {
  const h = open(),
    a = h.repo(uuid()),
    server = wire(),
    p = makePlan();
  a.save("plan", p.id, p);
  let calls = 0;
  const bad = {
    ...server,
    push: async () => {
      calls++;
      throw new SyncFailure("invalid", true);
    },
  };
  await sync(a, bad);
  await sync(a, bad);
  assert.equal(calls, 1);
  assert.ok(a.queue()[0].problem);
  a.retry();
  let active = true;
  await sync(
    a,
    {
      ...server,
      push: async (...args) => {
        const result = await server.push(...args);
        active = false;
        return result;
      },
    },
    Date.now,
    () => active,
  );
  assert.equal(a.queue().length, 1);
  await sync(a, server);
  assert.equal(server.writes, 1);
  assert.equal(a.queue().length, 0);
  h.sqlite.close();
});
