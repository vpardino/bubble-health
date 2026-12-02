# Database contract

## Local SQLite version 1

| Table | Key | Contents |
|---|---|---|
| `catalog` | exercise UUID | Bundled shared exercise definitions refreshed at initialization |
| `local_docs` | owner, kind, id | Current validated document, last accepted remote version, nullable tombstone |
| `drafts` | owner, kind | Active workout, onboarding inputs, routine drafts, history drafts and bases, bootstrap and incremental pull checkpoints |
| `outbox` | sequence and unique operation UUID | Owner, target, intended immutable payload, attempt count, absolute retry time, permanent failure or conflict snapshot |

Migrations inspect `PRAGMA user_version`. Fresh initialization and reopening an initialized database are tested. Device-only accounts omit cloud operations. Leaving a log preserves isolated pending edits. Confirmed erasure removes that owner’s private local records.

## PostgreSQL

`training_records` has a composite owner/kind/UUID key, owner-scoped change sequence, version, timestamps and nullable body. The owner references `auth.users` with cascade deletion. `change_receipts` references the same owner and records acknowledged operations. The app reads through owner policies. Application writes run through the `apply_change` function, with a fixed search path and authenticated owner checks.

Shared catalog tables store muscles, exercises, templates and ordered template exercises. Shared data is read-only to app identities. Security-invoker views expose profiles, settings, combined shared/custom exercises, exercise muscles, favorites, routines, weekday schedules, session exercises, sets and measurements. An embedded child inherits ownership from its parent snapshot. The child position comes from array ordinality. Editing a plan or exercise leaves finished sessions intact. Optional targets can be null. Zod and database validation enforce completion and load constraints.

A null document body denotes a permanent tombstone. Pulls only advance clean local rows to a newer revision. Conflict review lets the user take the server version or explicitly resubmit their local version. Recovering an edited workout after remote deletion creates a fresh UUID. Favoriting is stored as an enabled flag so un-favorite and re-favorite remain reversible.

`delete_my_account` requires the authenticated user and a recent password authentication claim. The caller supplies no target user ID. The function deletes the caller’s auth user and cascades private documents and receipts. RLS and role permissions are exercised with two test identities.

The mobile TypeScript contract describes the record projection and RPC signatures used by the client. Runtime schemas validate server data on pull. The local Supabase CLI can generate a complete project type file when a full development instance is running.
