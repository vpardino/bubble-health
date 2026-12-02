# docs/TASKS.md — bubble health MVP execution checklist

Status legend: `[ ]` not completed; `[x]` completed and verified. Record in-progress/blocked details in the status log, not by prematurely checking boxes. IDs are stable. Start at the first incomplete unblocked item; run quality gates at each phase. Existing implementation was inspected on 2026-12-02; unchecked implementation tasks still need their complete acceptance checks.

## Milestones

| Phase | Goal | Depends on | Initial status |
|---|---|---|---|
| 0 | Repository discovery | — | Not started |
| 1 | Foundation/design system/schema | 0 | Not started |
| 2 | Auth/onboarding | 1 | Not started |
| 3 | Exercise library/plans | 1, 2 | Not started |
| 4 | Offline workout engine/sync | 2, 3 | Not started |
| 5 | History/dashboard/analytics | 4 | Not started |
| 6 | Settings, testing, release handoff | 2–5 | Not started |

## Phase 0 — Discovery

- [x] **P0-01** Inspect existing code, Git status, installed Node/package manager, Expo SDK and repository instructions. Document current state; avoid overwrites.
- [x] **P0-02** Extract/reconcile `AGENTS.md`, `docs/TASKS.md`, `docs/design/ui-reference.jpg`; visually inspect reference. Record scope and constraints in README/decisions.
- [x] **P0-03** Identify credentials, simulator/device access and local Supabase setup. List blockers and proceed with unblocked local work.

Gate: repository state documented; implementation plan matches actual repo.

## Phase 1 — Foundation and design system

- [x] **P1-01** Initialize or adapt Expo/Expo Router project with strict TS, compatible dependencies, lockfile and scripts (`typecheck`, `lint`, `test`). Verify app launch or document platform blocker.
- [x] **P1-02** Create feature-based structure, environment validation, `.env.example`, secret exclusions, Supabase client and auth storage adapter.
- [ ] **P1-03** Implement semantic dark/light/system tokens, typography, spacing, icon and reusable component primitives; inspect dark and light contrast.
- [ ] **P1-04** Build five bottom tabs and auth/onboarding route groups, stack routes, safe-area and keyboard behavior. No dead navigation actions.
- [ ] **P1-05** Create versioned Postgres migrations, constraints, indexes, RLS, owner relationships, read-only shared catalog and safe deletion rules; generated TS types where possible.
- [x] **P1-06** Set up SQLite schema/migrations and user-scoped repositories for catalog, routines, session/set snapshots, body measurements if cached and outbox. Verify migration on fresh/existing local DB.
- [ ] **P1-07** Implement shared error/loading/empty/offline states; initialize README, architecture, database and decisions docs.

Gate: app opens into navigable shell; schema and local storage initialize; checks pass. Remote migration is not required without authorization.

## Phase 2 — Authentication and onboarding

- [ ] **P2-01** Register/login/email verification/reset password; validate forms, show actionable errors, handle deep-link redirects and restored auth session.
- [ ] **P2-02** Onboarding: name, optional body metrics, goal, experience, workout target, weight unit. Persist draft; resume if interrupted; route completed users correctly.
- [ ] **P2-03** Profile bootstrap and settings persistence; user isolation across auth changes; clear/isolate cache on logout with pending-data handling.
- [ ] **P2-04** Verify auth paths and two-user RLS isolation using local/test backend when available. Mark any live integration checks blocked if credentials absent.

Gate: new or returning user reaches Home, sees their own profile, and cannot access another user's private data.

## Phase 3 — Exercises and planning

- [ ] **P3-01** Seed >=50 common exercises, muscle/equipment taxonomy, load type, original instructions. Use licensed assets or neutral placeholders. Validate seed uniqueness and repeatability.
- [ ] **P3-02** Exercise search, combined filters, details, favorite and custom exercise creation, ownership rules, cached browsing offline.
- [ ] **P3-03** Seed 8 editable routine templates (Push/Pull/Legs/Upper/Lower/Full Body/Beginner 3-day/PPL). Ensure templates are not overwritten by edits.
- [ ] **P3-04** Routine create/edit/duplicate/delete; exercise picker and reorder; sets/reps/weight/rest targets, input validation. Preserve history on routine edits/deletes.
- [ ] **P3-05** Weekday scheduling and Plan screen (Routines/Schedule) with empty state, unscheduled workouts and today's routine selection.
- [ ] **P3-06** Validate routine CRUD, scheduling, search/filters and cached reads; verify against design reference and small-screen layout.

Gate: user can browse exercises, create a custom routine, select a template and schedule training.

## Phase 4 — Core workout engine (highest product priority)

- [ ] **P4-01** Implement session domain/repository, client UUIDs, start from routine or empty, prevent duplicate active sessions, snapshot exercises/targets and prior performance.
- [ ] **P4-02** Build active workout UI: elapsed time, session stats, editable set rows, completion toggles, set types, add/remove/reorder exercises and sets, notes. Correct numeric keyboard behavior.
- [ ] **P4-03** Persist active session and every meaningful edit in SQLite atomically; recover after navigation, app kill/restart, screen lock. Provide resume/minimize and confirmed cancellation.
- [ ] **P4-04** Rest countdown and elapsed timer from persisted timestamps; start on completion, adjust/skip/stop; restore on foreground/restart. Test with simulated elapsed time.
- [ ] **P4-05** Finalize locally with one transaction, validate completed sets, display summary and save history while offline. Handle repeated finish requests idempotently.
- [ ] **P4-06** Implement user-scoped outbox, ordered idempotent upserts/deletes, connectivity-triggered sync, bounded retries, status indicators. Handle partial failure and auth expiry.
- [ ] **P4-07** Implement version-aware conflict resolution and tombstone/deletion behavior; document policy; ensure no duplicate records or resurrection. Provide retry/recovery for permanent failures.
- [ ] **P4-08** Test full offline path: routine → start → log → app kill/restart → resume → finish offline → reconnect → sync once. Test two accounts, multiple attempts, edits and failed operations.

Gate: no network required for core logging; local data survives restart; eventual sync is verified in test environment or explicitly marked blocked.

## Phase 5 — History, dashboard and progress

- [ ] **P5-01** Implement pure metrics: volume, load-type handling, Epley 1RM, PRs, conversion, calendar/week/streak. Add unit tests for edge cases, timezones and invalid inputs.
- [ ] **P5-02** Summary: duration, exercises, completed sets, reps, volume, PRs, matching previous session comparison where available. Real data only.
- [ ] **P5-03** History list/date/routine filters, detail, edit/delete with confirmation and repeat previous workout; calendar view if core paths stable. Refresh metrics after history mutation.
- [ ] **P5-04** Home dashboard: today's plan, weekly target, weekly calendar, streak, volume, recent workouts, active session resume. Correct no-data states.
- [ ] **P5-05** Body weight entry/history/chart; validation and kg/lb presentation; date ranges.
- [ ] **P5-06** Exercise strength history, estimated 1RM, PRs, volume/frequency and muscle distribution charts. Provide readable units, labels, accessible summaries and empty series.
- [ ] **P5-07** Verify metrics against known fixture datasets, edits/deletes, offline completion, reconnect, timezone change and unit conversion. Review visual hierarchy across screens.

Gate: completed sessions are visible and all key dashboard/progress metrics are reproducible from stored data.

## Phase 6 — Settings and production-readiness checks

- [ ] **P6-01** Settings: edit profile/goals, target, theme, unit, default rest, logout, pending sync handling. Secure account deletion flow with confirmation and authenticated server-side execution; verify deletion behavior.
- [ ] **P6-02** Polish UI against reference: consistent cards, spacing, dark/light, small screens, safe areas, keyboard, empty/loading/error, accessibility and touch sizes. Inspect five primary screens and workout editor.
- [ ] **P6-03** Security review: RLS for all private tables, parent ownership, secrets, cache partitioning, safe logs, permissions, dependency checks. Run local two-user security tests.
- [ ] **P6-04** Automated regression suite for auth, domain, local persistence, recovery, sync and history; add smoke tests or documented reproducible manual scripts for native paths.
- [ ] **P6-05** Run typecheck, lint, tests and Expo diagnostics; fix blockers. Verify Android/iOS launch or build where available. Record commands, versions and actual results; never claim untested platforms.
- [ ] **P6-06** Update README with install/run commands, env vars, local Supabase/migrations/seed, test/build steps and architecture/decisions; document known limitations and release blockers.
- [ ] **P6-07** Complete acceptance checklist below; provide final implementation summary and remaining user actions. Do not publish or deploy without authorization.

## MVP acceptance checklist

- [ ] User can register/login, reset password, resume auth, complete onboarding.
- [ ] User can search exercises, customize a template or create/schedule a routine.
- [ ] User can log sets/reps/weights, use rest timer and finish from a routine or empty session.
- [ ] Active workout persists offline across restart; completion works offline; reconnect creates exactly one session.
- [ ] User can view/edit/delete history and see analytics update correctly.
- [ ] User can log body weight, see progress/PRs, change unit/theme/goals.
- [ ] Two users cannot access each other's private remote or local data.
- [ ] All core flows have real persistence, error/empty/loading/offline states and usable controls.
- [ ] Automated quality gates pass; manual/native/platform verification results recorded honestly.
- [ ] Known integration/release blockers documented; no out-of-scope features silently added.

## Future backlog — not part of MVP acceptance

- V1.1: workout reminders, progress photos (private), calendar polish if deferred.
- V1.2: optional nutrition tracking.
- V2: AI workout generator, personal trainer, progressive-overload suggestions with safety guardrails; wearables/health integrations, community, subscriptions.

## Status log (append during implementation)

| Date | Task IDs | Status / actual evidence | Next action / blocker |
|---|---|---|---|
| Initial | P0-01 | Not started; bootstrap supplied | Inspect repository, then implement |
| 2026-12-02 | P0-01–03 | Resumed existing Expo SDK 54 / React Native 0.81.5 implementation. No Git metadata. Default shell Node is 16.20.2; commands explicitly use installed Node 24.15.0 / npm 11.12.1. Reference JPEG visually inspected; extracted instructions already match the repository. | No configured `.env`; `adb` and Supabase CLI absent from PATH; iOS simulator unavailable on Windows. Docker CLI exists. Native and live Auth acceptance remain open. |
| 2026-12-02 | P1-01,02,06; P4/P5 validation in progress | Installed dependencies and npm lockfile, fixed lint imports, awaited SQLite startup, enabled isolated root HTML via static web output, patched SDK 54 SQLite worker response-length truncation with a production-code regression test. Chrome smoke verified local onboarding → Push template → 40 kg × 8 → reload/resume/rest timer → finish → summary/history/Home/Progress. | First unchecked task P1-03: finish dark/light and accessibility inspection. Other source flows exist but their full acceptance is not yet checked. Real native restart/offline/email/sync/device gates remain open. Browser OPFS supports one active tab per log. |
| 2026-12-02 | User-requested iPhone 13 compatibility (P1-01, P6-05/06) | Migrated SDK 54 → SDK 58 for current App Store Expo Go. Expo 58.1.0 / RN 0.88.1 / React 19.3 / TS 6.0.3; aligned native versions, removed obsolete SQLite postinstall patch, patched Zod, deferred initial sync after commit, excluded validation backups from Metro. | Requires iOS 16.4+, Expo Go supporting SDK 58, and the same Expo account in Go/CLI. Preview uses an active development tunnel; standalone iOS signing/TestFlight and actual iPhone install/launch remain unverified. Previous Android APK is unchanged SDK 54. |

## Validation log (append actual command output summaries)

| Date | Command / test | Result | Notes |
|---|---|---|---|
| — | — | Not run | Repository not available in bootstrap authoring session |
| 2026-12-02 | `npm test` (Node 24.15.0) | PASS: 26 tests, 0 failed | Domain, SQLite recovery/atomicity/isolation, sync retries/conflicts/tombstones, auth storage, and embedded PostgreSQL migration/RLS/deletion. Does not verify live Supabase Auth or native UI. |
| 2026-12-02 | `npm install --no-audit --no-fund`; lockfile refresh offline | PASS | 952 packages installed; no major version changes. `npm ci` applies the checked-in SQLite patch using postinstall. |
| 2026-12-02 | `npm run typecheck`; `npm run lint`; `npm test` after fixes | PASS: strict types; 0 lint warnings; 27/27 tests | New test executes the installed SQLite worker response writer for >255-byte ASCII and Unicode results. |
| 2026-12-02 | `npx expo install --check`; `npx expo-doctor` | PASS: dependencies up to date; 18/18 Doctor checks | Node 24.15.0; no native simulator/device launch implied. |
| 2026-12-02 | `npx expo export --platform all --max-workers 2` after fixes | PASS: Android + iOS Hermes bundles, web + worker, 24 static routes | Output `dist/` is ignored. This is bundling, not a signed native build or device test. |
| 2026-12-02 | Chrome UI smoke and HTTP root headers | PASS | Profile `Local smoke test`, saved Push routine, completed set and countdown survived reload. Summary/history/Home show 320 kg; Progress shows 50.7 kg estimated 1RM and 1 workout. Root returns COOP same-origin + COEP require-corp. Test data stays in browser-local SQLite; no remote writes. |
| 2026-12-02 | Android/iPhone installer preparation (P6-05/06) | Configured, build pending | Added internal APK `preview` profile and explicit cloud upload exclusions. This Windows environment has Java 8, no Android SDK/adb/Gradle and no configured Android SDK paths. No APK has been generated. User has no Apple Developer membership and prefers Expo Go for iPhone; SDK 54 compatibility with current App Store Expo Go remains a blocker. No SDK upgrade, remote build, project creation, signing, or store submission performed. |
| 2026-12-02 | APK profile validation and Expo account check | Profile valid; authentication blocked | `eas.json` parses and specifies internal APK output. `npx eas-cli@latest whoami` completed with `Not logged in`. Expo login is required before cloud project linking/signing/build. No credentials requested in chat or uploaded. |
| 2026-12-02 | Android preview APK build (P6-05/06, partial native gate) | PASS: EAS build FINISHED; APK downloaded and structurally checked | User completed Expo login. Linked `@vindi.dev/bubble-health`, project ID `0b691375-6613-4bc2-a6c4-c65cb3632e02`; EAS created and retained the Android signing keystore remotely. Build `a357d1d1-7411-4236-857a-daec8ca6a310` succeeded using the preview profile. Download: https://expo.dev/artifacts/eas/jgz9Kj1BguwrjRwvKygfYrdSSKzO87FTeMuTgKmeoUU.apk . Local file: `C:/Users/ThinkPad/Downloads/bubble-health-preview-1.0.0-a357d1d1.apk`; 89,343,143 bytes. ZIP check found AndroidManifest.xml, classes.dex and all four native ABIs; SHA-256 `57d334f19081a25d1bb50c16eb8f9d94a71f37c4e515d9386f6440b615b06d7e`. No native device install/launch or APK signature verification tool was available. No store publication. Cloud accounts remain unconfigured in this build; test device-only logging. iPhone remains blocked on SDK/Expo Go compatibility or Apple signing. |
| 2026-12-02 | SDK 58: `npm run typecheck`, `npm run lint`, `npm test`, `expo install --check`, `expo-doctor` | PASS: strict types, 0 lint errors/warnings, 27/27 tests, dependencies current, 20/20 Doctor checks | SDK compatibility warning resolved with `expo install --fix` to 58.1.0. No rules disabled. SQLite upstream response writer passes the existing large ASCII/Unicode regression test without the old patch. |
| 2026-12-02 | SDK 58: `expo export --platform all --output-dir .validation/sdk58-export --max-workers 2` | PASS | iOS + Android Hermes bundles, 23 split web bundles including worker, 24 static routes. No native iOS build or device launch implied. |
| 2026-12-02 | iPhone preview delivery through `expo start --go --tunnel --port 8081 --max-workers 2` | PASS: remote iOS manifest and development bundle HTTP 200; loading page HTTP 200 with Expo Go action | Manifest reports SDK 58.0.0 / bubble health. Warmed iOS development bundle delivered through tunnel (14,812,448 bytes). CLI reports ready and signed in as `vindi.dev`. Session URL: https://c-vindidev-lqwmcb-mx5yhl6oolop874g.on.expo.app ; QR at ignored `.validation/iphone-expo-go.png`. URL requires the live server and may change on restart. User still needs to install/open Expo Go on their iPhone; device acceptance is not claimed. |
| 2026-12-02 | Dependency audit after SDK upgrade | High/critical: 0; moderate: 3 | Zod memory-exhaustion advisory fixed by patching to 4.6.7, then regression suite passed. Remaining advisories are the Expo/fingerprint/minimatch tooling chain. No forced SDK downgrade or untested major transitive override applied. |

## Decision log pointer

Record architecture changes, metric definitions, version choices, conflict/deletion policy and scope tradeoffs in `docs/DECISIONS.md`. Do not hide deviations from this spec.
