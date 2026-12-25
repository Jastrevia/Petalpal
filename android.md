# Android — release progress

iOS is the main platform. Android reuses the same Expo / React Native code and must never change
iOS behaviour, picture quality or stability. Every Android change is Android-only configuration
or Android-only native code, and is checked against the iOS build inputs.

Read first: `WARNING.md`, `AGENTS.md`, `CLAUDE.md`, `MOBILE.md`,
`docs/APP_STORE_RELEASE_READINESS.md`, `docs/release/STORE_SUBMISSION_CHECKLIST.md`
(Google Play gates), `INTEGRATION_OPTIMIZATION.md` (Garden performance rules: never lower
quality). Building or submitting needs the owner's separate approval; nothing here was pushed,
built in the cloud or submitted.

## Status — 2026-12-25 (branch `feat/holiday-sets`, version 1.0.2, not pushed)

| Area | Status |
|---|---|
| Google Play fields, texts and answers | Ready to paste: `docs/release/GOOGLE_PLAY_LISTING.md` |
| Texture budget on Android | 1 GB ceiling (was 1.5 GB). Not measured on a phone yet |
| Closed test (12 testers, 14 days in a row) | NOT STARTED — needs the owner's Play account; it decides the release date |
| Store AAB with the 1.0.2 code | NOT BUILT — after the backend, then `eas build --platform android --profile production` |

The older table below is kept as it was written.

## Status — 2026-12-16 (branch `feat/android-release-v2` from `main` 8d392128, local only)

Goal: Android shows exactly what the released iOS 1.0 (build 4, released 2026-12-11) shows.
The 2026-11-08 branch `feat/android-release` is superseded: its changes are re-applied here on
current `main`.

| Area | Status |
|---|---|
| Same code as iOS (Expo SDK 57, React Native 0.86, new architecture, Hermes) | YES — no Android fork |
| Android JavaScript bundle (`expo export --platform android`, synthetic config) | PASS — Hermes bytecode, 11 MB |
| Native project generation (`expo prebuild --platform android`, synthetic config) | PASS |
| Target / compile SDK | 36 (React Native 0.86 default) — meets Google Play's API 36 rule for 2026 |
| Min SDK | 24 (Android 7.0) |
| NDK | r27 (27.1.12297006) — 16 KB memory pages by default; still verify the built AAB |
| Edge-to-edge | on (required at target 36) |
| Release permissions | INTERNET, RECORD_AUDIO (voice entry), MODIFY_AUDIO_SETTINGS (expo-audio), VIBRATE, READ_EXTERNAL_STORAGE only up to Android 12 (photo picker). CAMERA, SYSTEM_ALERT_WINDOW and WRITE_EXTERNAL_STORAGE removed |
| Android auto backup | OFF — sign-in state and private Garden cache never go to Google Drive backups |
| Garden GPU texture budget | Android patch added, same idea as the measured iOS fix (below). NOT measured on a device yet |
| Gradle / native compile | NOT RUN — no Android SDK on this Mac (see "Owner steps") |
| Signed AAB, install, device acceptance | NOT VERIFIED |
| Adaptive icon | PetalPal painting (foreground + background). Template monochrome layer removed, so Android 13+ themed icons show the full-colour icon instead of the Expo mark |
| Splash | The round app icon with a gold ring on plum `#4A3560`. `src/components/opening/StorybookOpening.tsx` takes over from it without a seam: the icon becomes a storybook that opens into the Garden (iOS too). The web keeps `public/index.html` |
| Redeem a code | Web only. Hidden on Android as on iOS (Play Payments policy, like App Review 3.1.1) |
| Same-as-iOS checks | `mobile/test/androidParity.test.mjs` |

## What changed in this branch
1. `mobile/app.json` → `expo.android` only:
   - `allowBackup: false` — Android's automatic cloud backup would copy Firebase sign-in
     persistence and the device's private flower cache; restoring them on another phone is a
     privacy and session risk. iOS is untouched.
   - `blockedPermissions`: `SYSTEM_ALERT_WINDOW` (template permission, not used; Play treats it
     as sensitive) and `WRITE_EXTERNAL_STORAGE` (not needed; photo picking reads only).
2. `mobile/patches/@shopify+react-native-skia+2.6.2.patch` — adds an Android hunk to the
   existing patch: after the OpenGL `GrDirectContext` is made
   (`android/cpp/rnskia-android/OpenGLContext.h`), its resource cache limit is a quarter of the
   phone's memory, 256 MB to 1.5 GB. On iOS the default budget made every frame evict and
   re-decode Garden textures (93% of main-thread time on an iPhone 15 Pro); a ceiling that fills
   on demand removed it with no quality change. The iOS hunk is byte-for-byte unchanged
   (checked: reverse + re-apply gives the same patched `MetalContext.mm` as `main`).
   The snippet compiles with clang (C++17); the full NDK build is not run yet.
   `mobile/test/usabilityTesting.test.mjs` now checks both hunks.
3. This file and `hongmeng.md`.

## Owner steps (in order)
1. **Install the Android toolchain** (needs your consent to Google's SDK licence): Android
   Studio or command-line tools, SDK Platform 36, Build-Tools 36.0.0, NDK 27.1.12297006,
   an emulator image (API 36) — and a real mid-range phone for heat/frame-rate checks.
   JDK 21 (Temurin) is already installed; AGP 8.12 accepts it.
2. **Decide the package name** (`PETALPAL_ANDROID_PACKAGE`, e.g. reverse domain you own) and
   register it in the Play Console under the verified developer identity. Do not reuse
   `com.jastrevia.petalpal.synthetic` (test only).
3. **Signing**: either let EAS manage the upload key (`eas credentials`) or create a local
   upload keystore yourself and keep it out of the repo (`*.jks` is ignored). Enroll in Play
   App Signing. Agents must not create or handle these keys.
4. **Firebase**: no Android app registration is needed for the JS SDK sign-in used today, but
   confirm the custom-token sign-in and the API host work from an Android build.
5. **Local debug run** (after approval): from `mobile/`, `npx expo run:android` on the
   emulator and the phone. Then the acceptance list below.
6. **Release build** (separate approval): `eas build --platform android --profile production --local`
   with the store environment variables required by `release-config.cjs`
   (`PETALPAL_ANDROID_PACKAGE`, `PETALPAL_ANDROID_VERSION_CODE`, the URLs and public Firebase
   fields). Inspect the AAB: target SDK 36, 16 KB alignment
   (`zipalign -c -P 16 -v 4`), merged permissions as listed above, no dev routes.
7. **Play Console**: Data safety (matches iOS privacy answers), content rating, target
   audience, app access instructions (name + PP number test account), account-deletion URL
   that works after uninstall, UGC and AI-content reporting declarations — see
   `docs/release/STORE_SUBMISSION_CHECKLIST.md` "Google Play — additional gates".

## Test APK for real phones (2026-12-23, branch `feat/android-test-apk`)
`eas.json` profile `android-test`: the store app (production variables, the same store checks) as an
installable APK on its own update channel. The `preview` profile cannot be used: its EAS environment is
empty, so the app would have no API or Firebase. It talks to the PRODUCTION backend: use a test account.

1. Owner approves the cloud build, then from `mobile/`:
   `npx eas-cli build --platform android --profile android-test`. The first run asks to create an
   Android keystore: let EAS create and keep it (do not delete it later).
2. Download the APK from the build page.
3. Samsung Remote Test Lab (free, real Galaxy phones in the browser, Samsung account needed):
   https://developer.samsung.com/remotetestlab/devices . Start a phone, install the APK, go through the
   list below. Heat cannot be judged there, and frame rate only roughly, because the picture is streamed.
4. Remove the test account's sign-in from the remote phone (sign out, uninstall) before ending.

## Device acceptance (to do on Android, never by lowering quality)
- [ ] Garden at full quality: frame rate at rest and while panning, phone temperature after
      10 minutes, memory; compare with and without the Skia budget patch (keep it only if it
      measurably helps and no low-memory device is killed).
- [ ] Keyboard: Events text, sign-up/sign-in fields, journal writing pages, mailbox — with
      edge-to-edge on Android 15/16 the window may no longer resize for the keyboard; several
      screens use `KeyboardAvoidingView` with no Android behaviour (`behavior` is only set for
      iOS). If a field is covered, fix Android-only (`behavior` for `android`), never touch iOS.
- [ ] Hardware back / back gesture: every panel closes (all `Modal`s have `onRequestClose`;
      the treehouse handles `hardwareBackPress`); predictive back is off.
- [ ] Fonts: many styles name `Georgia`, which Android does not ship. Check whether Android maps
      it to its serif (Noto Serif) or falls back to sans; if sans, add an Android-only alias.
- [ ] Voice entry (RECORD_AUDIO prompt and denial), photo attach (Android 13+ photo picker,
      Android 12 and below storage prompt), sharing, secure storage.
- [ ] Sign-up, name/PP sign-in, sign-out, account deletion, Socket.IO visits, offline retry.
- [ ] TalkBack labels and order, large text, small screens (360 dp wide), dark mode.
- [ ] Cold start time and the Garden loading screen on a mid-range phone.

## Log
- 2026-12-24 — First run on a real phone: HONOR V30 PRO (HarmonyOS 4.2 = Android 12, Kirin 990, 8 GB, 360 dp wide),
  the EAS APK with its JavaScript replaced locally. Found and fixed:
  - Garden 14 frames a second: water, spray and moving blurs are painted once and moved; every paint waits for the
    frame's animation step. Now 30 at rest, about 50 while dragging or zooming.
  - Memory grew until the app was closed: moving blurs left their masks with the graphics driver, and Hermes put off
    collecting. Now level.
  - Sign-in at 360 dp: links pushed off the card, hints cut, English errors in Chinese; the back key left the app.
  - The keyboard covered the lower fields (create account, panels, journal paper): `keyboardPadding.ts`.
  - Treehouse arrows, menus and padlocks were empty: Android opens inline drawings only as base64 (`inlineSvg.ts`).
  - Also wrong on iPhone and web: the signed-out Garden had no fairy, and taps on treehouse, mailbox and swing did nothing.
  - `plugins/withOptionalHardware.js` (needs a new cloud build): stores offer the app to devices without a microphone,
    a position or a touchscreen.
  - Taps waited for seconds: each redraw read over a hundred animated values one at a time, each waiting for a frame.
    They are read in one go now, and the walkable ground is baked. 16 taps in a row: longest wait 3.1 s -> 0.5-0.7 s;
    opening the Garden: about 14-20 s of waits in all -> 2-3 s. Tapping a puppy: none.
  - A resting Garden works out its animations 30 times a second, not 60 (`useGardenFrame.ts`).
  - An Event with a mood only was refused (migration `202612240001_mood_only_events`); sign-in without Google.
  - Letters, locked Moments, and panels under the status bar: see the commits of this date.
  - Held sideways, a phone hides its status bar on Android too (`SidewaysStatusBar.tsx`; iOS does it by itself): it took 45 of 360
    points and the taps of the buttons under it. Every panel (Events, Friends, Me, Collection, the Fairy's...) keeps its upright width there (`uprightWidth.ts`, iOS too); the mailbox keeps
    clear of the navigation keys. Checked on the HONOR V30 PRO.
  - Frames that never reached the screen (Garden at night, HONOR V30 PRO, over 34 s: 16 stalls over 100 ms before, 1 after; 27.6 to
    29.1 frames a second of at most 30). Two causes: each time an animal changed what it was doing, copying 200 animated values held
    the UI thread for 50 to 90 ms (`gardenCanvasValues.ts` and our Skia patch); and Skia emptied Android's frame queue before each
    frame, shown or not (`opaque` in `GardenCanvas.tsx`).
  - Opened on the phone signed in, all without a crash: Events, Friends, Fairy, Me, tarot, letters, Collection,
    calendar, Our Bond, bookshelf with weekly and monthly books, treehouse journal.
  - About 300-400 MB more after each return to the Garden from another page: Skia's cache ceiling on Android is now
    1 GB, not 1.5 GB (the Garden itself keeps about 650 MB). In the next cloud build; to measure on the phone.
  - 2026-12-25, measured with that ceiling: resting, dragging and the mailbox (three visits) add nothing, but each time the
    Garden is built anew (the Refresh button; a friend's Garden is built the same way) memory grew by 250-580 MB, 3.3 GB after
    six. Part one, fixed: the closed canvas's native view kept its last picture until Java collected it, so
    `closeGardenCanvas` takes the picture away first. After six: 2.6 GB, native heap 364 MB instead of 504.
    Part two, fixed in native code (cloud build 325dd900): Skia's cache is emptied when a Garden closes (`letGoIfClosing`,
    `purgeCache`). About 200 MB still stayed each time, 3.2 GB after twelve. Part three, fixed: Skia's container keeps its last
    frame and its drawing list after the canvas is gone, and they name the land snapshots (110 MB) and the pictures made
    ahead (40 MB); `letGo` in our patch empties both. Six Gardens opened and closed as a guest, native part included:
    1.1 to 1.3 GB open, 0.5 GB closed, no growth. Needs the next cloud build to be in a real package.
    Two traps when measuring: `runOnUISync` runs on the JS thread, which has a graphics context of its own; and about
    20 Garden openings in 15 minutes reach the server's request limit.
  - Open: rotation, voice entry, photos and friend visits not tried on the phone.
  - Sizes checked in the web preview with sample data: 320x640 to 1920x1080, foldable sizes and landscape included.
- 2026-12-23 — `android-test` APK profile. Prebuild PASS on main 1849572c with synthetic config
  (permissions and package checked in the generated manifest); `expo export --platform android` PASS,
  362 MB in all, almost all pictures. Within Google Play's limit (500 MB compressed for the base module, checked
  2026-12-25; over 200 MB it only warns people on mobile data), so no Play Asset Delivery is needed. This does not stop the test APK. Still no Gradle build or device test.
- 2026-12-16 — Branch `feat/android-release-v2` from `main` 8d392128: re-applied the 11-08 changes, Redeem a code
  web only, template monochrome icon removed, PetalPal splash (native + JS overlay), parity test.
  TypeScript 0 errors; androidParity + usabilityTesting tests pass; `expo export --platform android`
  PASS (Hermes, 11 MB, fresh cache). Still no Android SDK here: no Gradle build, device test,
  signing or upload.
- 2026-11-08 — Branch `feat/android-release` from `origin/main` 1ba06d07. Prebuild and Android
  export PASS with synthetic config. Android-only manifest tightening and Skia texture budget
  patch. Mobile tests compared with `main`: no new failures (pre-existing environment failures
  are the same set). No Gradle build, no device test, no signing, no upload.
