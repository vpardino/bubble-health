import * as SQLite from "expo-sqlite";
import { randomUUID } from "expo-crypto";
import { migrate, Repository, type Database } from "../repositories/database";
import { catalog } from "../domain/templates";
import { exerciseSchema } from "../domain/model";
let database: Database | undefined;
let opening: Promise<Database> | undefined;
export function initializeDatabase(): Promise<Database> {
  if (database) return Promise.resolve(database);
  if (!opening) {
    opening = SQLite.openDatabaseAsync("bubble-health-v1.db")
      .then(prepareDatabase)
      .catch((error: unknown) => {
        opening = undefined;
        throw error;
      });
  }
  return opening;
}
function prepareDatabase(native: SQLite.SQLiteDatabase): Database {
  const db: Database = {
    exec: (s) => native.execSync(s),
    run: (s, ...args) => {
      native.runSync(s, ...args);
    },
    all: <T>(s: string, ...args: (string | number | null)[]) =>
      native.getAllSync<T>(s, ...args),
  };
  migrate(db);
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const e of catalog)
      db.run(
        "INSERT OR REPLACE INTO catalog VALUES(?,?)",
        e.id,
        JSON.stringify(e),
      );
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  database = db;
  return db;
}
export function databaseReady(): Database {
  if (!database) throw new Error("The training database is still opening. Try again.");
  return database;
}
export function cachedCatalog() {
  return databaseReady()
    .all<{ body: string }>("SELECT body FROM catalog ORDER BY id")
    .map((r) => exerciseSchema.parse(JSON.parse(r.body)));
}
export const deviceOwner = "00000000-0000-4000-8000-000000000001";
export const repository = (owner: string, changed: () => void) =>
  new Repository(
    databaseReady(),
    owner,
    randomUUID,
    changed,
    owner === deviceOwner,
  );
