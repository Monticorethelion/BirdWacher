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
