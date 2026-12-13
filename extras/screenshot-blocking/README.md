# Screenshot blocking (ready, switched off)

On screens with a payment or a code, screenshots, screen recordings and screen sharing come out black. A scammer watching a shared screen sees nothing.

**It is not part of the app yet.** Use it when people see the app on the phone itself. Leave it off when the phone is shown on a projector or recorded for a video, because these screens would be black there too.

- Blocked: paying a bill or recharge, the UPI step, sending money to family, saving a UPI ID, sign-in code, turning payments back on.
- Not blocked: everything else, including receipts, so people can share them.

## Switch on

1. From the project folder: `git apply --3way extras/screenshot-blocking/screenshot-blocking.patch`
2. `cd app`, then `npm ci`
3. `npm test` in the project folder, then commit.
4. Build and install a new APK (about 10 minutes): in `app`, `npx eas-cli build --profile development --platform android`

Older APKs keep working with the change; they just do not block.

## Switch off

Undo the commit. No new APK is needed: without this code, the phone allows screenshots again.

## What it changes

Adds Expo's `expo-screen-capture` package, `app/src/components/private-screen.ts`, `shared/private-screens.js` (the list of screens), one line in `app/src/app/_layout.tsx`, a blocked photo permission in `app/app.config.ts`, and a test.

Checked on 13 December 2026: type check, tests and the Android bundle. Not compiled into an APK or tried on a phone.
