# Tally

Android app that forces you to tag every UPI payment. It reads UPI and bank notifications, so even the small payments that never get an SMS are caught. Everything stays on the device.

- Expo SDK 58 / React Native 0.88 / TypeScript, plus a local Kotlin module (`app/modules/tally-capture`)
- Dark / Light / Auto themes, insights, nightly full-screen check, drag-to-reorder categories, sections and split groups, CSV and JSON export

## Build
```
cd app && npm install
cd android && ./gradlew assembleRelease
adb install -r app/build/outputs/apk/release/app-release.apk
```
After install, grant notification access (Android may need App info -> menu -> "Allow restricted settings" first).
