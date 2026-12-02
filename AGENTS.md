# AGENTS.md — bubble health

## Mission and scope

Build a usable, polished mobile MVP for individual gym users. Core loop: onboard, create or choose a routine, log a workout, finish and synchronize, inspect progress, repeat. Target Android and iOS. A functional end-to-end experience takes precedence over a large number of screens. Not a gym business/membership management app.

Read `docs/TASKS.md` before starting. Use `docs/design/ui-reference.jpg` as the visual reference. If requirements conflict, follow the user's latest explicit instruction, applicable repository rules, then this document. Do not silently change scope.

## Working agreement

- Inspect repository, package manager, lockfile, Expo SDK and existing instructions first. Preserve established conventions when compatible. Never overwrite unrelated work or run destructive Git commands.
- Implement in vertical slices, starting with the first incomplete task whose dependencies are met. No plan-only deliverables. Keep changes focused and avoid unnecessary abstractions.
- Use stable, mutually compatible versions. Verify against the installed Expo SDK; prefer Expo-compatible installation commands. Do not upgrade major dependencies without a reason.
- Use TypeScript strict mode; do not hide errors with `any`, blanket casts, or disabled rules. Validate boundary data with Zod. Keep UI, domain, repository and storage responsibilities separate.
- Track progress in `docs/TASKS.md`. Mark a checkbox only after its acceptance criteria are met. Add blockers, validation commands/results, and remaining work. Continue unblocked tasks if an external dependency is missing.
- Document setup in `README.md`; create/update `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, and `docs/DECISIONS.md` as decisions become concrete. Do not create redundant spec files.
- Do not invent credentials, test results, backend deployments or simulator/device verification. Do not publish, deploy remotely, run destructive migrations, or expose secrets without explicit authorization.
- If Git is available, use small logical commits only when permitted; never force-push or commit credentials.

## Stack and architecture

- React Native + Expo + Expo Router; TypeScript; React Hook Form + Zod.
- Supabase Auth, PostgreSQL, Storage (only where needed); use generated database types when schema is available.
- TanStack Query for server/cache state; Zustand for lightweight session/UI state; SQLite as durable local source of truth for active sessions and pending sync; Expo SecureStore or an appropriate supported secure auth storage adapter.
- Reanimated for necessary motion; Lucide-compatible icons; select a maintained Expo-compatible chart library. Prefer native controls and minimal dependencies.
- Do not duplicate durable workout state across Zustand and SQLite without one canonical source. Do not add a separate backend service unless required.

Suggested layout (adapt to existing repository):

```text
app/
  (auth)/
  (onboarding)/
  (tabs)/               # home, plan, workout, progress, profile
  exercise/
  workout-session/
  workout-summary/
src/
  components/ui/
  components/charts/
  features/{auth,onboarding,home,exercises,plans,workouts,history,analytics,profile}/
  domain/               # pure workout calculations and entities
  repositories/
  services/{supabase,database,sync}/
  stores/
  theme/
  types/
  utils/
assets/
supabase/migrations/
supabase/seed.sql
docs/
tests/
```

## Product requirements

**Auth/onboarding:** email registration, login, password reset, session restoration, logout; name, optional age/height/current and target weight, experience, goal, weekly workout target, kg/lb. Validate inputs, handle email verification and deep links. Onboarding must resume when interrupted; never require sensitive body measurements to use the tracker.

**Home:** today's scheduled routine (or empty-state CTA), weekly workout completion, activity calendar, streak, weekly volume, recent sessions and start workout. All metrics must come from real data. Provide meaningful empty states.

**Exercise library:** search, muscle/equipment filters, exercise detail and original instructions, favorite/custom exercises. Seed at least 50 common exercises with original descriptions; neutral placeholders until asset licenses are verified. No unlicensed copied media.

**Plan:** routine CRUD, duplicate, reorder exercises, sets/reps/optional weight/rest targets, weekday scheduling. Seed editable Push, Pull, Legs, Upper, Lower, Full Body, Beginner 3-day and PPL templates. Provide an unscheduled workout option.

**Active workout:** start from routine or empty, add/remove/reorder exercises and sets, weight/reps, previous completed performance, completed checkbox, rest timer, warm-up/working/drop/failure set type, exercise/session notes, elapsed time, cancel confirmation, finish, resume. Persist every meaningful edit locally. Do not let users create two accidental active sessions. Editing a routine must not mutate historical workout snapshots.

**Summary/history:** completed-set count, reps, duration, weighted volume, PRs, optional comparison with a matching earlier routine. Chronological history, date/routine filters, detail, edit/delete, repeat; calendar if practical. Recalculate affected analytics and PRs after edits/deletions.

**Progress:** weight entries and charts, strength per exercise, workout frequency, weekly/monthly volume, personal records, muscle distribution; range filters 7D/30D/90D/1Y/All. No invented data or misleading charts.

**Profile:** profile/goal/settings edits, theme, kg/lb, default rest, logout, safe account deletion using an authenticated server-side path; never place admin credentials in the client. If account deletion backend is not configured, mark it blocked and do not show a fake success.

### Explicitly out of scope for MVP

AI coaching and generation, nutrition, progress photo analysis, social feed, leaderboards, paid subscriptions, wearable/health-platform integration, gym memberships. Keep extension points simple; no speculative framework.

## UI and interaction contract

Reference: `docs/design/ui-reference.jpg`. Treat the generated mockup as inspiration; sample text, names, numbers, dates and charts are illustrative. Adapt layout for real safe areas, fonts and screen sizes. Do not copy third-party logos or assets. Use working title bubble health; name availability is not verified.

### Design tokens

| Token | Dark | Light suggestion |
|---|---|---|
| Background | `#0D0F0E` | `#F6F8F5` |
| Surface | `#191D1A` | `#FFFFFF` |
| Elevated surface | `#222823` | `#E9EEE8` |
| Primary accent | `#BAF779` | `#356D13` |
| Text on accent | `#11180D` | `#FFFFFF` |
| Primary text | `#FFFFFF` | `#151A16` |
| Secondary text | `#9CA3AF` | `#525E55` |
| Border | `#303831` | `#D9E1D8` |
| Error | `#FF7B80` | `#B4232D` |

Dark default; light/system available. Use semantic theme tokens, not scattered hex values. System font or properly licensed Inter. Suggested type scale: 28–32 display, 22–24 title, 16 body, 13–14 caption; scale with accessibility settings. Spacing scale 4/8/12/16/20/24/32; cards radius 16, controls 12; 44pt/48dp minimum touch targets. Maintain accessible contrast, visible focus, and non-color status cues.

### Main navigation and screen hierarchy

Five tabs: Home, Plan, Workout, Progress, Profile. Use simple outline icons, lime active state with label, native safe-area handling. The active workout is a dedicated focus screen (tab bar may be hidden), with clear back/minimize and resume behavior. Keep ongoing-session access available across tabs; prevent accidental abandonment.

| Screen | Layout and priorities |
|---|---|
| Home | Greeting; weekly goal card with progress/calendar; today's workout card; primary Start Workout; streak and volume cards; recent workout. |
| Plan | Routines/Schedule switch; weekly strip; routine cards with muscles/count; context actions; Create Routine CTA. |
| Workout | Routine title, elapsed timer, session metrics; exercise card and previous/weight/reps/completed rows; add set; rest countdown; next exercise; finish action. Keep input fields visible above keyboard and never cram tiny touch targets. |
| Progress | Date filters, weight chart, exercise strength chart, volume/frequency cards, PR/history entry points. Label units and empty series clearly. |
| Profile | Profile summary; fitness goals, experience, weekly target; weight units/theme/rest settings; account controls; destructive actions separated. |

Reusable components: AppScreen, AppHeader, Button, Card, TextField, NumberField, Chip, SegmentedControl, SetRow, ExerciseCard, RestTimer, StatCard, ProgressChart, EmptyState, ErrorState, OfflineIndicator, ConfirmationSheet. Naming can follow existing conventions. No dead buttons. Charts must have readable labels and accessible text summaries. Use illustrations sparingly and never block a user flow on image assets.

## Domain and data contracts

Use UUIDs generated on client for offline-created entities. Canonical internal weight unit: kg; convert for display using 1 lb = 0.45359237 kg. Avoid repeated conversion drift. Record timestamps as UTC, compute display/day boundaries with the user's local time zone; document timezone handling for streak and schedule.

Core schema: `profiles`, `muscle_groups`, `exercises`, `exercise_muscles`, `exercise_favorites`, `workout_templates`, `workout_template_exercises`, `workout_plans`, `workout_plan_exercises`, `workout_plan_schedule`, `workout_sessions`, `workout_session_exercises`, `workout_sets`, `body_measurements`, `user_settings`. `personal_records` may be a derived query or persisted cache with explicit invalidation, not two conflicting sources of truth.

Define primary/foreign keys, constraints, ownership, indexes, timestamps and deletion behavior. Preserve historical exercise/routine snapshots. Use nullable targets when appropriate, explicit exercise load type (weighted, bodyweight, assisted), and consistent ordering fields. Set number/reps must be non-negative integers as applicable; weight must be finite and nonnegative for weighted exercises. Completed sessions require valid completed-set values. Separate draft and completed states.

Metric definitions:

- Weighted volume = sum of weight_kg × reps for completed eligible weighted sets. Specify conventions for dumbbell/unilateral exercises; do not guess total load. Exclude bodyweight/assistance from weighted volume unless separately defined and clearly labeled. Exclude incomplete sets.
- Epley estimated 1RM = weight × (1 + reps/30) for suitable completed weighted sets (use actual load for one rep; restrict estimate to a documented sensible rep range such as 2–10). No estimates for assisted/bodyweight without an explicit model.
- PRs: highest eligible load, rep record at a comparable load, and estimated 1RM; deterministic tie behavior. Decide and document whether warm-up sets count; default exclude warm-ups from PRs while including eligible completed warm-ups in clearly labeled total volume.
- Streak: consecutive local calendar days with completed workouts; rest days break a daily streak. Label as daily streak, not weekly adherence. Weekly goal counts completed distinct sessions in a documented local week (Monday start by default); do not silently substitute days.
- Recompute or invalidate analytics after history changes, synchronization and unit setting changes. Empty periods show no data rather than fabricated zeros where unknown.

## Offline/sync contract

- SQLite holds active session, sets, timestamps, cached routines/library, completed local sessions, pending operations and sync status. Scope all private local rows by authenticated user ID. Restore active workout at app launch and after process death. Existing authenticated users may work offline; first login requires connectivity. On logout clear/isolate private cache and handle unsynced data explicitly.
- Use atomic SQLite transactions for local changes plus outbox entry; complete session transaction locally before network request. UUID/idempotency prevents duplicates. Use user-scoped operations; preserve ordering for parent/child changes and deletions. Retry with capped exponential backoff; distinguish transient from permanent errors. Do not retry auth/validation failures endlessly.
- Conflict policy: use a documented server version/updated-at check, never silently overwrite conflicting edits to completed sessions. Surface conflicts for user resolution or preserve recoverable copies. Handle tombstones or another explicit deletion protocol to avoid resurrection. Test retry after partial failure and account switching.
- Store elapsed start/pause timestamps and rest end timestamps. Derive timer from wall-clock timestamps and app foreground events; don't rely on JS interval ticking in background. Do not promise background notification delivery without platform support and permissions.
- Provide nonblocking Pending/Syncing/Synced/Error states and retry actions. Core logging must not need a network request.

## Security and privacy

Enable RLS on every private Supabase table; validate auth.uid() ownership for read/write and parent-child references. Shared exercise/template seeds are read-only to ordinary users; custom exercises are owner scoped. Test with two identities. Use only public client key/URL in client; never service role/admin secrets. Store auth session safely, avoid logging tokens or personal fitness data. Provide `.env.example`, ignore actual secrets. Use minimal data collection, explicit account deletion and private caches. No unauthorized external deployments or destructive operations.

## Quality gates

- Relevant loading, empty, error, validation, offline and retry states for every user-facing flow. Handle keyboard, safe areas, small screens, font scaling, screen reader labels and touch targets.
- Unit tests for metrics, units, streak/timezone, PRs, timer restoration and validation. Repository/integration tests for SQLite recovery, outbox atomicity/idempotency, sync ordering/conflicts/deletes and user isolation; test RLS using authorized local/test Supabase.
- Smoke flows: signup/login, onboarding, create routine, log offline, kill/relaunch/resume, finish offline, reconnect/sync once, history edit/delete, progress refresh, logout/account isolation.
- Run package-specific typecheck, lint, tests and Expo diagnostics. Build/launch Android and iOS only when suitable environment is available; distinguish verified vs unverified. No claims of store readiness without real device and release validation.
- Definition of done per task: functional code, no known blocking errors, relevant tests pass, checklist updated, limitations documented. Never use mock analytics in production. Demo seed/sample data must be explicitly separated from user data.
