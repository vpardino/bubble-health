import { z } from "zod";
import {
  kinds,
  schemas,
  sessionSchema,
  validate,
  type Kind,
  type Entities,
  type Session,
} from "../domain/model.ts";
type Param = string | number | null;
export interface Database {
  exec(sql: string): void;
  run(sql: string, ...args: Param[]): void;
  all<T>(sql: string, ...args: Param[]): T[];
}
export function migrate(db: Database) {
  const version = db.all<{ user_version: number }>("pragma user_version")[0]
    .user_version;
  if (version > 1)
    throw new Error("Update bubble health to open this database.");
  if (version === 1) return;
  db.exec(`BEGIN IMMEDIATE;
    CREATE TABLE local_docs(owner TEXT NOT NULL,kind TEXT NOT NULL,id TEXT NOT NULL,body TEXT,version INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(owner,kind,id));
    CREATE TABLE drafts(owner TEXT NOT NULL,kind TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(owner,kind));
    CREATE TABLE outbox(seq INTEGER PRIMARY KEY AUTOINCREMENT,owner TEXT NOT NULL,op TEXT NOT NULL UNIQUE,kind TEXT NOT NULL,id TEXT NOT NULL,body TEXT,attempt INTEGER NOT NULL DEFAULT 0,retry_at INTEGER NOT NULL DEFAULT 0,problem TEXT,remote TEXT);
    CREATE INDEX outbox_owner ON outbox(owner,seq);
    CREATE TABLE catalog(id TEXT PRIMARY KEY,body TEXT NOT NULL);
    PRAGMA user_version=1; COMMIT;`);
}
export type Outbox = {
  seq: number;
  owner: string;
  op: string;
  kind: Kind;
  id: string;
  body: string | null;
  attempt: number;
  retry_at: number;
  problem: string | null;
  remote: string | null;
};
export const cloudRow = z.object({
  kind: z.enum(kinds as [Kind, ...Kind[]]),
  id: z.string().uuid(),
  body: z.unknown(),
  version: z.number().int().positive(),
});
export type CloudRow = z.infer<typeof cloudRow>;
export function checkedRow(input: unknown) {
  const row = cloudRow.parse(input);
  if (row.body !== null) {
    const entity = validate(row.kind, row.body);
    if ("id" in entity && entity.id !== row.id)
      throw new Error("Record ID mismatch.");
  }
  return row;
}
export class Repository {
  db: Database;
  owner: string;
  uuid: () => string;
  localOnly: boolean;
  changed: () => void;
  constructor(
    db: Database,
    owner: string,
    uuid: () => string,
    changed = () => {},
    localOnly = false,
  ) {
    this.db = db;
    this.owner = owner;
    this.uuid = uuid;
    this.changed = changed;
    this.localOnly = localOnly;
  }
  transaction<T>(work: () => T) {
    this.db.exec("BEGIN IMMEDIATE");
    let result: T;
    try {
      result = work();
      this.db.exec("COMMIT");
    } catch (e) {
      this.db.exec("ROLLBACK");
      throw e;
    }
    this.changed();
    return result;
  }
  list<K extends Kind>(kind: K): Entities[K][] {
    return this.db
      .all<{ body: string }>(
        "SELECT body FROM local_docs WHERE owner=? AND kind=? AND body IS NOT NULL ORDER BY rowid",
        this.owner,
        kind,
      )
      .map((r) => validate(kind, JSON.parse(r.body)));
  }
  draft<T>(kind: string, schema: z.ZodType<T>): T | null {
    const row = this.db.all<{ body: string }>(
      "SELECT body FROM drafts WHERE owner=? AND kind=?",
      this.owner,
      kind,
    )[0];
    return row ? schema.parse(JSON.parse(row.body)) : null;
  }
  putDraft(kind: string, body: unknown) {
    this.db.run(
      "INSERT INTO drafts VALUES(?,?,?) ON CONFLICT(owner,kind) DO UPDATE SET body=excluded.body",
      this.owner,
      kind,
      JSON.stringify(body),
    );
  }
  clearDraft(kind: string) {
    this.db.run(
      "DELETE FROM drafts WHERE owner=? AND kind=?",
      this.owner,
      kind,
    );
  }
  active() {
    return this.draft("active", sessionSchema);
  }
  editHistory(id: string, edit: (session: Session) => void) {
    this.transaction(() => {
      const key = "history:" + id;
      let draft = this.draft(key, sessionSchema);
      if (!draft) {
        draft = this.list("session").find(s => s.id === id) ?? null;
        if (!draft) throw new Error("This workout was removed.");
        this.putDraft("history-base:" + id, JSON.stringify(draft));
      }
      edit(draft);
      this.putDraft(key, sessionSchema.parse(draft));
    });
  }
  historyDiverged(id: string) {
    const base = this.draft("history-base:" + id, z.string());
    return base !== null && base !== JSON.stringify(this.list("session").find(s => s.id === id));
  }
  discardHistory(id: string) {
    this.clearDraft("history:" + id);
    this.clearDraft("history-base:" + id);
  }
  saveHistory(id: string, copy = false) {
    return this.transaction(() => {
      const draft = this.draft("history:" + id, sessionSchema);
      if (!draft) return id;
      if (!copy && this.historyDiverged(id)) throw new Error("This workout changed. Save your edits as a separate workout.");
      if (copy) draft.id = this.uuid();
      this.write("session", draft.id, schemas.session.parse(draft));
      this.discardHistory(id);
      return draft.id;
    });
  }
  begin(s: Session) {
    return this.transaction(() => {
      const existing = this.active();
      if (existing) return existing;
      this.putDraft("active", sessionSchema.parse(s));
      return s;
    });
  }
  editActive(id: string, edit: (s: Session) => void) {
    return this.transaction(() => {
      const s = this.active();
      if (!s || s.id !== id)
        throw new Error("This workout is no longer active.");
      edit(s);
      this.putDraft("active", sessionSchema.parse(s));
      return s;
    });
  }
  finish(id: string, now = new Date()) {
    return this.transaction(() => {
      const s = this.active();
      if (!s || s.id !== id) {
        const saved = this.list("session").find((x) => x.id === id);
        if (saved) return saved;
        throw new Error("Workout unavailable.");
      }
      if (s.pausedAt !== null) {
        s.pausedMs += Math.max(0, now.getTime() - s.pausedAt);
        s.pausedAt = null;
      }
      s.end = now.toISOString();
      s.restEnd = null;
      this.write("session", id, schemas.session.parse(s));
      this.clearDraft("active");
      return s;
    });
  }
  write<K extends Kind>(kind: K, id: string, entity: Entities[K] | null) {
    const data = entity === null ? null : validate(kind, entity);
    if (data && "id" in data && data.id !== id)
      throw new Error("Mismatched entity ID.");
    if (kind === "profile" && id !== this.owner)
      throw new Error("Mismatched profile.");
    const body = data === null ? null : JSON.stringify(data);
    this.db.run(
      "INSERT INTO local_docs(owner,kind,id,body) VALUES(?,?,?,?) ON CONFLICT(owner,kind,id) DO UPDATE SET body=excluded.body",
      this.owner,
      kind,
      id,
      body,
    );
    if (!this.localOnly)
      this.db.run(
        "INSERT INTO outbox(owner,op,kind,id,body) VALUES(?,?,?,?,?)",
        this.owner,
        this.uuid(),
        kind,
        id,
        body,
      );
  }
  save<K extends Kind>(kind: K, id: string, data: Entities[K] | null) {
    this.transaction(() => this.write(kind, id, data));
  }
  queue() {
    return this.db.all<Outbox>(
      "SELECT * FROM outbox WHERE owner=? ORDER BY seq",
      this.owner,
    );
  }
  version(kind: Kind, id: string) {
    return (
      this.db.all<{ version: number }>(
        "SELECT version FROM local_docs WHERE owner=? AND kind=? AND id=?",
        this.owner,
        kind,
        id,
      )[0]?.version ?? 0
    );
  }
  acknowledge(op: Outbox, version: number) {
    this.transaction(() => {
      this.db.run(
        "UPDATE local_docs SET version=? WHERE owner=? AND kind=? AND id=?",
        version,
        this.owner,
        op.kind,
        op.id,
      );
      this.db.run(
        "DELETE FROM outbox WHERE owner=? AND op=?",
        this.owner,
        op.op,
      );
    });
  }
  importRows(rows: CloudRow[], checkpoint?:string) {
    this.transaction(() => {
      for (const input of rows) {
        const r = checkedRow(input);
        if (r.kind === "profile" && r.id !== this.owner)
          throw new Error("Unexpected profile.");
        this.db.run(
          `INSERT INTO local_docs(owner,kind,id,body,version) SELECT ?,?,?,?,? WHERE NOT EXISTS
        (SELECT 1 FROM outbox WHERE owner=? AND kind=? AND id=?) ON CONFLICT(owner,kind,id) DO UPDATE SET body=excluded.body,version=excluded.version WHERE excluded.version>local_docs.version`,
          this.owner,
          r.kind,
          r.id,
          r.body === null ? null : JSON.stringify(r.body),
          r.version,
          this.owner,
          r.kind,
          r.id,
        );
      }
      if(checkpoint) this.putDraft("pull-cursor",checkpoint);
    });
  }
  issue(
    op: Outbox,
    reason: string | null,
    at: number,
    remote: CloudRow | null = null,
  ) {
    this.transaction(() =>
      this.db.run(
        "UPDATE outbox SET attempt=attempt+1,problem=?,retry_at=?,remote=? WHERE owner=? AND op=?",
        reason,
        at,
        remote ? JSON.stringify(remote) : null,
        this.owner,
        op.op,
      ),
    );
  }
  retry() {
    this.transaction(() =>
      this.db.run(
        "UPDATE outbox SET problem=NULL,retry_at=0,attempt=0 WHERE owner=? AND remote IS NULL",
        this.owner,
      ),
    );
  }
  resolve(op: Outbox, keep: boolean) {
    if (!op.remote || op.owner !== this.owner)
      throw new Error("Conflict is unavailable.");
    const remote = checkedRow(JSON.parse(op.remote));
    this.transaction(() => {
      const body =
        this.db.all<{ body: string | null }>(
          "SELECT body FROM local_docs WHERE owner=? AND kind=? AND id=?",
          this.owner,
          op.kind,
          op.id,
        )[0]?.body ?? null;
      this.db.run(
        "DELETE FROM outbox WHERE owner=? AND kind=? AND id=?",
        this.owner,
        op.kind,
        op.id,
      );
      this.db.run(
        "UPDATE local_docs SET body=?,version=? WHERE owner=? AND kind=? AND id=?",
        remote.body === null ? null : JSON.stringify(remote.body),
        remote.version,
        this.owner,
        op.kind,
        op.id,
      );
      if (keep) {
        const copy = body === null ? null : validate(op.kind, JSON.parse(body));
        if (remote.body === null && copy) {
          if (op.kind === "profile" || op.kind === "favorite")
            throw new Error(
              "This record was deleted remotely. Use the cloud version.",
            );
          const newId = this.uuid();
          this.write(op.kind, newId, validate(op.kind, { ...copy, id: newId }));
        } else if (copy !== null || remote.body !== null)
          this.write(op.kind, op.id, copy);
      }
    });
  }
  erase() {
    this.transaction(() => {
      for (const table of ["local_docs", "drafts", "outbox"])
        this.db.run("DELETE FROM " + table + " WHERE owner=?", this.owner);
    });
  }
}
