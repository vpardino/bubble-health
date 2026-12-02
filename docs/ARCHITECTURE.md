# Application architecture

| Layer | Responsibility |
|---|---|
| Expo Router | Guard authentication, onboarding and trained-user routes. Five persistent tabs lead to the routine editor, exercise library, focused session, history and sync review. |
| React Native UI | Safe areas, keyboard-aware scrolling, shared semantic tokens, 48-point controls, system fonts and explicit selection states. Reanimated respects system reduced-motion settings. |
| Domain | Zod validates snapshots and input boundaries. Pure functions calculate elapsed time, volume, records, local day boundaries and unit conversion. |
| SQLite repository | Sole durable local store for active sessions, cached documents, draft profile/routine/history edits, catalog and outbox. A single immediate transaction commits an edit and its pending operation. |
| Services | Supabase Auth manages PKCE and refresh. React Query caches the public exercise catalog read. Zustand holds transient UI notices. The repository signals React after committed local transactions. |
| PostgreSQL | RLS protects accounts, views expose relational read models, and restricted RPCs enforce ownership, expected versions and deletion. |

## Workout lifecycle

Startup awaits the shared asynchronous SQLite open before exposing an identity or creating repositories. Migrations and catalog seeding complete before the app leaves its loading state. This lets the web worker load its WASM without a synchronous main-thread spin; subsequent repository transactions retain their existing synchronous atomic contract. Failed opening can be retried.

Starting creates one owner-scoped active draft and copies the routine’s targets and prior completed sets. Starting again reopens that draft. Each accepted input synchronously commits through Expo SQLite. The database owns rest deadlines, pause duration and UTC timestamps. Foreground changes refresh the displayed clock.

Finish validates every checked set, writes the immutable-at-finish session snapshot, enqueues its upload and removes the active draft in one transaction. Repeated finish requests address the same client UUID. History edits create separate drafts and revalidate on save. Charts and records use the locally visible completed sessions, including unsynced changes.

## Synchronization

The worker runs on foreground, reconnection, queued edits and a periodic check. One worker per repository drains operations in sequence. A paused record leaves unrelated records eligible to sync. Transient failures use exponentially increasing delays capped at five minutes, with manual retry after eight attempts. Authorization and validation failures pause immediately. The UI exposes conflicts, queued writes and retry controls.

The first background sync is scheduled after the React commit. Cleanup cancels that scheduled start when the repository/account changes; the sync worker also checks the active owner before applying responses.

The server serializes writes per authenticated owner. A receipt makes retries after a lost response safe. Server revisions detect competing edits. Each change gets a monotonic sequence within an owner’s serialized stream. The client reads at most 200 rows per page and commits each page and its pull cursor together. It skips dirty local rows until their pending writes reconcile with the cloud.

## Scope of verification

The test transport injects disconnects and out-of-order account changes. An embedded PostgreSQL test runs the same SQLite worker against the real SQL RPC. Node SQLite tests close and reopen an on-disk database. The remaining native and live-auth checks are listed in the README.
