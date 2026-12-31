# Android app (APK)

The game is wrapped as an Android app with [Capacitor](https://capacitorjs.com) 7. The web game is
unchanged; `tools/build-web.mjs` copies it into `www/`, and `npx cap sync android` puts it inside the
Android project in `android/`.

## Getting an APK

Every push to GitHub runs the **Android APK** workflow (`.github/workflows/android.yml`). When it
finishes, open the run on the repository's **Actions** tab and download the `porchlight-birds-apk`
artifact (a zip with the `.apk` inside). Copy it to the phone and open it to install (Android asks
once to allow installs from that app).

## Upgrades install over the old version and keep progress

Android only installs a new APK over an existing app when all of these hold. Each one is enforced:

| Rule | How it is enforced |
| --- | --- |
| Same app id | `appId` / `applicationId` is fixed at `com.monticore.porchlightbirds`. Never change it. |
| Same signing key | Every APK is signed with the one release key stored in the repo secrets. The workflow refuses to build without it and checks the signed APK's certificate fingerprint against the expected one. Debug builds are never published (their keys differ per machine). |
| Higher version code | `versionCode` is the number of minutes since 2026-01-01 at build time, so a later build is always higher. `versionName` comes from `package.json`. |
| Same storage origin | The save lives in the WebView's localStorage for `https://localhost`. `capacitor.config.json` pins `androidScheme: "https"` and `hostname: "localhost"` so a Capacitor upgrade can't move the origin and hide the save. |
| Old saves still load | The save key `porchlight.save.v1` never changes. `engine.migrate` upgrades older saves, and `tests/save-upgrade.test.js` (run on every build) checks old saves keep their progress. Before overwriting a save from an older version, the game keeps a backup copy. |

Players can also export and import their save from the in-game Settings (gear button), as a
safety net.

## What the app can touch (security, 1.6.2; one permission since 1.32.0)

The game is fully offline. Since 1.32.0 it asks the phone for one thing: leave to show notifications (phone alerts for
rare bird news and an empty feeder, approved by Monti 2026-12-31). Everything else below still holds. Checked on 2026-12-22 against the 1.6.1 APK
from Monti's PC and the code:

- **Phone alerts (1.32.0): `POST_NOTIFICATIONS` only.** Android 13 and up ask the player (after the game's own card
  asks first); older phones allow it unless the player switched the app's notifications off. Our own code books them:
  `AlertsPlugin` (status, ask, plan, clear, open the phone's settings) and `AlertReceiver` (not exported: only the
  app's own alarms reach it), using Android's alarm clock with inexact alarms, so no exact-alarm permission (an alert
  can come a few minutes late while the phone sleeps) and no start-at-boot permission (after a restart they come back
  the next time the game is opened). Three channels, "Rare bird news", "Empty feeder" and "Stream over", show in the phone's
  settings for the app. The build fails if the APK loses this permission or gains any other.
- **Permissions: nothing else.** Since 1.6.2 the APK no longer has `INTERNET` (Capacitor adds it by default; the
  game never used it). The game is served from inside the APK at `https://localhost`, which Capacitor
  answers without any network, so the app cannot reach the internet at all. The manifest removes it with
  `tools:node="remove"`, and the build fails if the finished APK asks for any permission but notifications.
- **Nothing other apps can call.** The only exported parts are the launcher screen (opens the game, takes
  no data) and AndroidX's profile installer (only the system can use it). The file provider is not
  exported and since 1.6.2 can only point at the app's own private folders, never shared storage.
- **No outside plugins, no analytics, no ads.** The only native code of our own is in `MainActivity`,
  `AlertsPlugin` and `AlertReceiver` (phone alerts, above) and `SaveFilePlugin` ("Download .json": Android's own screen asks where to put the save, and the app can write only to
  the file the player picks). In `MainActivity`, the Back
  button asks the page to close an open card or return to the porch (`porchlightBack` in `js/main.js`) and
  otherwise sends the app to the background. On Android 15 and up it also tells the page how tall the system bars
  are and keeps it above the keyboard. It reads no data and needs no permission.
- **The save stays in the app.** It lives in the WebView's own storage. It leaves only when the player
  copies or downloads it from Settings, or through Android's normal app backup (`allowBackup`, kept on so
  a new phone can restore progress).
- **A save file from elsewhere can't do harm.** Imports go through `engine.migrate`, which keeps only
  known bird, item and region ids, and every name shown on screen is escaped. A save with HTML/script in
  every text field was loaded into the real game and every screen opened: nothing ran.
- **Build tools:** `npm audit` flags `tar` and `plist` inside `@capacitor/cli`. They are build-time only,
  run on GitHub's machine on our own files, and are not in the APK (shipped packages: 0 issues).

## One-time setup: the release key

The release key is a file (`porchlight-release.jks`) and a password. It must be added to the GitHub
repository as two secrets, under **Settings → Secrets and variables → Actions → New repository secret**:

- `PORCHLIGHT_KEYSTORE_B64`: the contents of `keystore_b64.txt` (the key file, base64-encoded)
- `PORCHLIGHT_KEYSTORE_PASSWORD`: the password

**Keep a backup of the key file and password somewhere safe (for example a password manager).**
If the key is lost, no future APK can install over the existing app; players would have to
export their save, uninstall, install the new app and import the save.

The certificate fingerprint (SHA-256) is
`2c4de9a3a6413cf852119b5d8f8ba38f3a6ed1ee38fd6005788cdf5969b43db1`.

## Building locally (optional)

Needs Node 22, JDK 21 and the Android SDK.

```sh
npm ci
npm run android:sync        # copies the web game into the Android project
cd android && ./gradlew assembleRelease   # with PORCHLIGHT_KEYSTORE_PATH / _PASSWORD set for a signed build
```
