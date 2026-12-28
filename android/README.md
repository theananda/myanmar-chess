# Android app

A small Android app (`org.sittuyin.app`, Android 7 and later) that opens https://www.sittuyin.org full screen, using Chrome or another browser that supports [Trusted Web Activities](https://developer.chrome.com/docs/android/trusted-web-activity). The game itself comes from the site, so a normal site release updates the app too. A new APK is needed only when something in this folder changes.

## Build a new APK

1. Raise `versionCode` by 1 in `app/build.gradle`, and set `versionName`.
2. Build with JDK 17 or later and the Android SDK (platform 36):

   ```sh
   SITTUYIN_KEYSTORE_PROPERTIES=/path/to/keystore.properties ./gradlew assembleRelease
   ```

   The properties file has `storeFile` (relative to that file), `storePassword`, `keyAlias` and `keyPassword`.
3. Copy `app/build/outputs/apk/release/app-release.apk` to `sittuyin/download/sittuyin.apk`.

## Signing key

The key is not in this repository and must never be added. Phones accept an update only when it is signed with the same key as the installed app. `sittuyin/.well-known/assetlinks.json` holds the key's public fingerprint. Without a match, the app shows a browser address bar. If Google Play signs the app with any other key, add that key's fingerprint to the file as well.

## Google Play

Play takes an app bundle, signed with a separate upload key (not the release key above):

```sh
SITTUYIN_KEYSTORE_PROPERTIES=/path/to/play-upload.properties ./gradlew bundleRelease
```

In Play Console, choose the release key above as the app signing key before the first open test or production release. The Play version and the APK from the site then update each other, and `assetlinks.json` stays the same. Every upload needs a new `versionCode`, shared with the APK.
