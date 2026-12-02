import {z} from "zod";
import {
  checkedRow,
  type CloudRow,
  type Outbox,
  type Repository,
} from "../repositories/database.ts";
export interface Transport {
  push(
    op: Outbox,
    expected: number,
  ): Promise<{ conflict: boolean; row: CloudRow }>;
  pull(
    after: string | null,
  ): Promise<{ rows: CloudRow[]; next: string | null; checkpoint?: string }>;
}
export class SyncFailure extends Error {
  permanent: boolean;
  constructor(message: string, permanent: boolean) {
    super(message);
    this.permanent = permanent;
  }
}
const running = new WeakMap<Repository, Promise<void>>();
export function sync(
  repo: Repository,
  wire: Transport,
  now = Date.now,
  authorized = () => true,
) {
  const existing = running.get(repo);
  if (existing) return existing;
  const work = drain(repo, wire, now, authorized).finally(() =>
    running.delete(repo),
  );
  running.set(repo, work);
  return work;
}
async function drain(
  repo: Repository,
  wire: Transport,
  now: () => number,
  authorized: () => boolean,
) {
  if (repo.localOnly || !authorized()) return;
  const blocked = new Set<string>();
  for (const op of repo.queue()) {
    if (!authorized()) return;
    const key = op.kind + op.id;
    if (blocked.has(key)) continue;
    if (op.problem || op.retry_at > now()) {
      blocked.add(key);
      continue;
    }
    try {
      const result = await wire.push(op, repo.version(op.kind, op.id));
      if (!authorized()) return;
      const row = checkedRow(result.row);
      if (row.kind !== op.kind || row.id !== op.id)
        throw new SyncFailure("Unexpected server response.", true);
      if (result.conflict) {
        repo.issue(op, "Conflicting edits", 0, row);
        blocked.add(key);
      } else repo.acknowledge(op, row.version);
    } catch (e) {
      if (!authorized()) return;
      const stop = (e instanceof SyncFailure && e.permanent) || op.attempt >= 7;
      repo.issue(
        op,
        stop ? "Sync paused. Review connection and account, then retry." : null,
        stop ? 0 : now() + Math.min(300000, 2000 * 2 ** op.attempt),
      );
      blocked.add(key);
      if (!stop) throw e;
    }
  }
  let cursor = repo.draft("pull-cursor", z.string());
  do {
    if (!authorized()) return;
    const page = await wire.pull(cursor);
    if (!authorized()) return;
    if (page.rows.length) repo.importRows(page.rows,page.checkpoint);
    cursor = page.next;
  } while (cursor);
}
