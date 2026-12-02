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

Use the SDK 58 Expo Go client or a matching development build. The current source uses Expo 58.1.0, React Native 0.88.1 and React 19.3. Press **a** for a configured Android emulator. An iOS simulator requires macOS and Xcode. For an optional desktop preview, run `npm run web`. Use one browser tab per local log; SQLite's web file handle is exclusive. The Metro dev server provides the isolation headers required by SQLite on web. Static web hosting must provide the same COOP `same-origin` and COEP `require-corp` headers. SQLite now includes the response-length fix upstream; no postinstall patch is needed. Ignored validation archives are excluded from Metro's module index.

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

The `preview` profile in `eas.json` requests an installable APK with the JavaScript bundle embedded; the installed app does not need Metro for device-only logging. The first Android cloud build succeeded on 2026-12-02. [Download the 1.0.0 preview APK](https://expo.dev/artifacts/eas/jgz9Kj1BguwrjRwvKygfYrdSSKzO87FTeMuTgKmeoUU.apk) or inspect [the build result](https://expo.dev/accounts/vindi.dev/projects/bubble-health/builds/a357d1d1-7411-4236-857a-daec8ca6a310). The downloaded APK is 89,343,143 bytes and contains its Android manifest, DEX and native libraries for ARM64, ARMv7, x86 and x86_64. SHA-256: `57d334f19081a25d1bb50c16eb8f9d94a71f37c4e515d9386f6440b615b06d7e`. Installation/launch on an actual phone has **not** been verified. `.easignore` excludes local secrets, signing files and generated artifacts from uploads.

With Node 24 selected and an Expo account, run:

```powershell
npx.cmd eas-cli@latest login
$env:EAS_NO_VCS = '1'
npx.cmd eas-cli@latest build --platform android --profile preview
```

`EAS_NO_VCS` is needed only while this workspace has no Git repository. The first build requires linking a project to your Expo account and choosing Android signing credentials. Do not share passwords or signing keys in chat. Download the APK from the successful build's artifact link. Open it on Android and permit installation from that download source when prompted. This is a preview, not a store release. Cloud Auth stays unavailable unless public Supabase environment values are configured for the build.

### Physical iPhone preview

The source is upgraded to SDK 58 for the App Store Expo Go. Apple's app metadata checked on 2026-12-02 reports Expo Go 58.0.5 supporting SDK 58 and requiring iOS 16.4 or later. iPhone 13 meets the hardware requirement; its installed iOS must meet that minimum. Physical iPhone execution is still a manual acceptance check.

1. Install or update [Expo Go from the App Store](https://apps.apple.com/app/expo-go/id982107779).
2. Sign in to Expo Go with the same Expo account used by the local CLI (currently `vindi.dev`). [Expo requires matching accounts for physical iPhone dev-server sessions](https://docs.expo.dev/troubleshooting/expo-go-sign-in-required/).
3. With Node 24 selected, run `npm run start:iphone` on the development computer. It starts a public HTTPS Expo tunnel for the current development session, so the phone need not be on the same Wi-Fi.
4. Scan the QR shown by the CLI with the iPhone camera, or open the tunnel's `/_expo/loading?platform=ios` page in Safari and select Expo Go. Choose **Train on this device** in the app. A session QR supplied in chat is temporary: restarting the server can change its URL. The computer and dev server must remain running during preview; this is not a standalone installer.

APK files only install on Android. A standalone iPhone `.ipa`/TestFlight build still needs Apple signing and the relevant distribution setup. No paid Apple Developer account or iOS signing credential has been used for the Expo Go preview. The linked Android APK above was built from the earlier SDK 54 source and remains unchanged; rebuild Android to package SDK 58 source.

### Manual smoke checklist

1. Install on a small Android device and on iOS. Register a disposable cloud account, confirm its email, log out, sign in, and test password recovery. Force-close midway through onboarding and check that the name and choices return.
2. Create a routine, reorder exercises, set targets, schedule two weekdays, duplicate it, and edit the copy. Verify that the source routine and its template keep their original contents.
3. Turn off networking, start the routine, log a warm-up and two working sets. Add an exercise, reorder sets, write a note, pause/resume elapsed time, and start a rest timer. Minimize and force-stop the app. Reopen and verify values and wall-clock countdown.
4. Finish offline. Inspect the summary, history, trend charts and PRs. Restore connectivity and retry sync twice. A second signed-in device should show exactly one completed session.
5. Edit the same historical workout on two offline devices and reconnect. Review the conflict. Test both resolutions and deletion while another device has unsent edits. Check that a deleted workout stays deleted.
6. Log a weigh-in in lb, switch back to kg, change the date range and inspect the value table. Check light/dark/system at enlarged font sizes, with a screen reader and the numeric keyboard.
7. Leave an account with pending changes and sign in to a second account. Verify that drafts, profile, routines, workouts, measurements and queued changes stay isolated. Delete the disposable account after password confirmation and verify the other account remains available.

## Implementation status

The source covers Phases 0–6; acceptance checks remain in progress. Completed verification and remaining release gates are recorded in [the task checklist](docs/TASKS.md). Current SDK 58 checks pass on Node 24.15.0: TypeScript, lint (zero warnings), 27 tests, Expo package compatibility, and Expo Doctor (20/20). The upgraded source exports Android/iOS Hermes bundles and 24 static web routes. The Expo Go tunnel responds with an SDK 58 iOS manifest and serves the iOS development bundle (HTTP 200). These are delivery/compilation checks; physical iPhone execution remains unverified. Earlier SDK 54 Chrome smoke testing verified onboarding, copying Push, logging 40 kg × 8, reload/rest recovery, completion, history, and consistent 320 kg volume / 50.7 kg estimated 1RM. That test created an explicitly named `Local smoke test` browser-only log, not production seed data. Native device inspection and live Supabase email flows remain open. Android has a downloadable preview APK from SDK 54; no iOS standalone installer or store release has been produced.

[Architecture](docs/ARCHITECTURE.md) · [Database](docs/DATABASE.md) · [Decisions](docs/DECISIONS.md) · [Design reference](docs/design/ui-reference.jpg)
