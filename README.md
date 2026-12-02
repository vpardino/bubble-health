# bubble health

An offline-first strength training log for Android and iOS. Build a weekly plan, take a workout to the gym, log sets without a connection, and see how your performance changes. The app opens to an empty personal log. It includes 55 exercises and eight editable starting programs.

## Run locally

Use Node **24.15.0** and npm. The test suite uses Node’s built-in SQLite implementation. On Windows with NVM, select the installed Node 24 version in your own terminal.

```powershell
nvm use 24.15.0
npm.cmd ci
npx.cmd expo install --check
npm.cmd start
```

Choose a compatible SDK 54 Expo Go client or a development build. Press **a** for a configured Android emulator. An iOS simulator requires macOS and Xcode. For an optional desktop preview, run `npm run web`. Use one browser tab per local log; SQLite's web file handle is exclusive. The Metro dev server provides the isolation headers required by SQLite on web. Static web hosting must provide the same COOP `same-origin` and COEP `require-corp` headers. Installation applies a narrowly scoped SDK 54 SQLite web response-length fix, verified by a regression test; do not skip install scripts.

**Train on this device** opens a persistent, device-only log. Complete onboarding, then choose **Plan → Templates → Use Push template**. Open the routine and tap **Start saved routine**. Enter load and reps, check a set, and finish. The session appears in Home, History and Progress.

## Cloud accounts

Supply the public Supabase project address and publishable/anon key in a local `.env`, using `.env.example` as the template. Restart Expo after changing environment values. Native tokens use SecureStore. The optional web preview keeps auth in session storage for the current browser tab.

For a fresh **local development** backend, install Supabase CLI and start Docker. Run these commands from the project root.

```shell
supabase start
supabase status
supabase migration up --local
```

The local CLI initializes a new project with the migrations and `supabase/seed.sql`. For an existing local database, apply the pending migration and run the repeatable seed against that local instance. `npm run seed` regenerates the SQL from the app catalog. The checked-in migration belongs to this application. Review it before applying it to an existing project.

Use the API URL reachable **from the phone**. On the standard Android emulator use the host alias `10.0.2.2` for a backend on your development PC. On a physical device use an accessible LAN address. Register the exact callback URL for your client with Supabase Auth. The standalone scheme is `bubblehealth://auth-callback`, with `?flow=recovery` for password resets. Expo Go uses its development URL with `/--/auth-callback`. Open verification and recovery links on the device that requested them. A fresh device needs one online sign-in and profile restore. Device-only and cloud logs are separate.

## Validation

```shell
npm run typecheck
npm run lint
npm test
npm run doctor
npx expo export --platform android
npx expo export --platform ios
```

Tests exercise the production schemas, calculations, SQLite repository and sync worker. PostgreSQL tests apply the actual migration and seed to PGlite, supply test auth roles and identities, and exercise RLS, idempotency and recent-auth account deletion. The release checklist also requires real GoTrue email flows and native device testing.

For native development builds use `npx expo run:android` on a machine with Android SDK/JDK 17, or `npx expo run:ios` on macOS with Xcode. Use release signing credentials only in your approved release environment.

## Device acceptance run

### Android APK preview

The `preview` profile in `eas.json` requests an installable APK with the JavaScript bundle embedded; the installed app does not need Metro for device-only logging. This profile has not yet been built or tested on a phone. `.easignore` excludes local secrets, signing files and generated artifacts from uploads.

With Node 24 selected and an Expo account, run:

```powershell
npx.cmd eas-cli@latest login
$env:EAS_NO_VCS = '1'
npx.cmd eas-cli@latest build --platform android --profile preview
```

`EAS_NO_VCS` is needed only while this workspace has no Git repository. The first build requires linking a project to your Expo account and choosing Android signing credentials. Do not share passwords or signing keys in chat. Download the APK from the successful build's artifact link. Open it on Android and permit installation from that download source when prompted. This is a preview, not a store release. Cloud Auth stays unavailable unless public Supabase environment values are configured for the build.

### Physical iPhone preview

APK files only install on Android. A standalone iPhone build requires iOS signing and distribution through a registered device or TestFlight. Expo Go is an alternative only when its SDK matches this project (currently SDK 54). The App Store Expo Go tracks the latest SDK; do not assume that scanning this project's QR code will work with it. Older SDK 54 Expo Go distribution through `eas go` also requires Apple Developer membership. Upgrading the project's SDK for the current App Store Expo Go is separate work and has not been performed.

### Manual smoke checklist

1. Install on a small Android device and on iOS. Register a disposable cloud account, confirm its email, log out, sign in, and test password recovery. Force-close midway through onboarding and check that the name and choices return.
2. Create a routine, reorder exercises, set targets, schedule two weekdays, duplicate it, and edit the copy. Verify that the source routine and its template keep their original contents.
3. Turn off networking, start the routine, log a warm-up and two working sets. Add an exercise, reorder sets, write a note, pause/resume elapsed time, and start a rest timer. Minimize and force-stop the app. Reopen and verify values and wall-clock countdown.
4. Finish offline. Inspect the summary, history, trend charts and PRs. Restore connectivity and retry sync twice. A second signed-in device should show exactly one completed session.
5. Edit the same historical workout on two offline devices and reconnect. Review the conflict. Test both resolutions and deletion while another device has unsent edits. Check that a deleted workout stays deleted.
6. Log a weigh-in in lb, switch back to kg, change the date range and inspect the value table. Check light/dark/system at enlarged font sizes, with a screen reader and the numeric keyboard.
7. Leave an account with pending changes and sign in to a second account. Verify that drafts, profile, routines, workouts, measurements and queued changes stay isolated. Delete the disposable account after password confirmation and verify the other account remains available.

## Implementation status

The source covers Phases 0–6; acceptance checks remain in progress. Completed verification and remaining release gates are recorded in [the task checklist](docs/TASKS.md). Dependencies and the npm lockfile are now installed with Node 24.15.0. TypeScript, lint (zero warnings), all 27 tests, Expo dependency compatibility, and Expo Doctor (18/18) pass. Android/iOS bundles and 24 static web routes export successfully. Chrome smoke testing verified local onboarding, copying Push, logging 40 kg × 8, reload recovery including the rest timer, completion, history, and consistent 320 kg volume / 50.7 kg estimated 1RM in Progress. This created an explicitly named `Local smoke test` device-only log in the test browser, not production seed data. Native device inspection and live Supabase email flows remain open. The project has no remote deployment or signed mobile release.

[Architecture](docs/ARCHITECTURE.md) · [Database](docs/DATABASE.md) · [Decisions](docs/DECISIONS.md) · [Design reference](docs/design/ui-reference.jpg)
