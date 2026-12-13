# BolPay: handover

Written 13 December 2026 for the next Claude session. **Read this first.** Where it disagrees with the older documents, this file is right. It holds no keys and no personal contact details, because the repository is public.

## 1. Start here

**What BolPay is:** a voice companion that helps older Indians pay bills and send money by speaking, in 8 languages, with family help and protection from scams. It was built for a hackathon with judging on 13 December 2026. **Judges are given only the website link**, so the website must do what the phone app does.

| | |
|---|---|
| Live website | https://bolpay-072y.onrender.com (Render, Docker, deploys by itself from `main`) |
| Repository | https://github.com/Prash-2402/BolPay (public) |
| Working branch | `real-payments`, kept equal to `main` |
| Last pushed commit | Run `git log -1 origin/main`. Everything in this file is on `main` |
| Tests | 529 pass, 0 fail (`npm test`) |

### Latest session (13 December 2026, after an outside review): merged from `sam` into `main`

`IMPROVEMENT_PLAN.md` lists every change and why. In short: server-issued payment challenge for every yes
(migration `009`, `server/payments/challenge.js`); `NEW_DEVICE_WAIT_MINUTES` enforced on the server (off by
default, as the owner wants); phone lock falls back to the phone's PIN and is recorded; screen codes refused with
any real-money setting; `startUpi` no longer holds a lock while calling Cashfree; `REAL_UPI=off` for the demo
site; news older than 7 days hidden; Tamil and Malayalam default to 0-9; phone numbers and payment details no
longer in page addresses; security headers; one screen for risk warning plus scam question; "payment still being
checked" card on Home; consent benchmark (`npm run bench:consent`); `npm run test:report`; GitHub Action.
**Set `REAL_UPI=off` on Render.** Migration `009` runs by itself on deploy (the Docker start runs `migrate.js`).

Fixed while merging: "send 500 to Ram" from Home (the details were still passed in the address), and voice notes, which the
new security headers had blocked. Cashfree sandbox is confirmed on the live site, and a family payment was completed on it
from start to finish. On a phone, Cashfree's page offers `testsuccess@gocash`; on a laptop it shows a QR code instead.

### Earlier work (pushed 13 December 2026, least tested by hand)

Run `git status` before anything destructive, in case a later session left work uncommitted.

1. **Payment result screen** (`app/src/app/pay/receipt/[id].tsx`): "Payment successful" when the payment system confirms it (or the receiver says it came), a **Check status** button while pending, labels for practice and Cashfree test payments, and no more "wait for them to confirm". It also no longer goes blank when a payment cannot be loaded.
2. **Today's news** in Circle (`server/news/news.js`, `app/src/app/circle/news.tsx`, `app/src/state/news*.ts`, `GET /api/news`).
3. **Family payments through Cashfree's test page** when `PAYMENT_PROVIDER=cashfree` and Cashfree is in sandbox. Refused in production, because a gateway pays businesses, not people.
4. **Shops by voice**: "scan and save the shop", "pay grocery 200", and typing a UPI ID when the camera fails.
5. **One camera box for every scan screen** (`app/src/components/code-camera.tsx`) that says why the camera did not open and can retry.
6. **Reload after an update** (`app/src/app/_layout.tsx`): a page left open during a deploy reloads instead of going blank. Not tested.

## 2. How the user wants you to work

- Writes short, informal messages. Wants **short, plain answers**, a recommendation rather than a list of options, and few tokens.
- **Never put Claude in a commit or pull request**: no co-author line, no "Generated with". They asked twice, and the history was once rewritten to remove it.
- **Commit, push or deploy only after an explicit yes for that change.** A push to `main` is a deploy of the live site.
- Commits use the author and committer email `215960949+Prash-2402@users.noreply.github.com`. The laptop's default git email is private, so set `GIT_COMMITTER_EMAIL` and `--author`:

  ```sh
  E=215960949+Prash-2402@users.noreply.github.com
  GIT_COMMITTER_EMAIL=$E git commit --author="Prash-2402 <$E>" -m "..."
  git push origin HEAD:main HEAD:real-payments
  ```
- **Packages:** the server may use only `pg`. The app may use only what is in `app/package.json` (IMPLEMENTATION.md section 6). Ask before adding any.
- Never ask for keys in chat, print them or commit them. Keys live in `.env` on the laptop and in Render's Environment page.
- The pitch deck PDF stays out of git. Screenshot blocking is kept in `extras/screenshot-blocking/` and is added only if asked.
- Say honestly what was and was not tested.

**Team:** Karan works on the frontend in branch `Rama`; another teammate uses branch `sam`. `night-work` and `android-app` are old. Karan's `Rama` work is already in `main`, but as rewritten copies (Claude lines removed), so **Karan must start new work from `main`**. Merging the old `Rama` again will bring the same clashes back.

## 3. How it fits together

```
app/      Expo SDK 58 / React Native 0.88 / expo-router. Android app AND the website (react-native-web)
server/   Plain Node http server, one package (pg). API, payments, family, circles, reminders, news
shared/   Pure JavaScript used by app, server and web: language understanding, dialogue, rules, translations
public/   Old voice demo (index.html, js/, css/), checkout.html for Cashfree, and app/ = the built website
tests/    node --test. Server tests need Postgres and WIPE the database in DATABASE_URL_TEST
scripts/  start-app.js (Expo for the phone), build-web.js (website), translate.js (Gemini translations)
```

**Which page is shown at `/`** (`pageFor` in `server/server.js`): with `DATABASE_URL` set and `public/app` built, it is the real app. Without a database it is the old voice demo, which is always at `/demo`, `/demo/pension` and `/demo/family`.

### The website is a build. Remember to rebuild it.

After any change in `app/` or `shared/`, run `npm run build:web` and commit `public/app`, or the website keeps the old version. The script renames two folders on purpose: `assets/node_modules` to `assets/packages` (Git and Docker skip any `node_modules`) and `js/web` to `js/site`.

Files ending in `.web.ts` replace the phone version in a browser: `voice/phone-ear` (browser speech recognition), `voice/files` (recordings become 16 kHz WAV) and `state/news`. `app/web-shims/secure-store.js` uses localStorage. `components/wide.ts` has `ON_WEB` and the 460-wide phone frame.

### Where things are

| Topic | Files |
|---|---|
| Understanding speech | `shared/nlu.js` (yes/no, amounts, bills, scams), `shared/commands.js` (spoken commands), `shared/names.js` (people's names across scripts), `shared/shop-voice.js` |
| Conversation about a bill | `shared/dialogue.js`; the phone side is `app/src/voice/{use-talk,voice,navigate,phone-ear}.ts`, `components/{voice-mic,confirm-talk}` |
| Orders and payment states | `server/payments/{orders,state,webhooks,risk,merchants}.js`, `providers/{demo,cashfree}.js` |
| Scan and pay, get paid | `server/scan/scan.js`, `server/receive/receive.js`, `shared/upi-qr.js`; saved shops use `shared/shop-qr.js` |
| Family | `server/family/family.js` (invites, payees, approvals, pay requests, pay for family) |
| Sign-in | `server/auth/{otp,sessions,tokens}.js` |
| Design | `app/src/theme/index.ts`, `app/src/components/ui.tsx` (Screen, Row, BigButton, Choice, Card, Notice, Facts) |
| Text | Write it in English; translations are in `shared/{screens,strings,kn,translations}.js` |
| Pension finder | `shared/pensions.js`, `app/src/app/pension/`, `public/js/pension.js` |

**A `Screen` in one line:** `say` is what it speaks, `hear(texts, lang)` takes the answer (return a line to speak, `true` when done, `false` to treat it as a command), `mute` removes the mic.

### Adding new text

1. Write the English line in the screen. 2. Add it to `scripts/new-lines.json`. 3. Run `npm run translate` (run it again for lines Gemini skipped). 4. Read the payment, consent and safety lines yourself: the machine has written "payment was done" before paying, "salary" for pension, and "hospital" for phone. Tests fail if a language is missing or has English letters inside a word.

## 4. Running it

```sh
docker compose up -d postgres      # container bolpay-postgres
npm install && npm run migrate
npm start                          # http://localhost:3000
node scripts/start-app.js          # phone app server; prints the address to type in BolPay Dev
npm test
npm run build:web
```

- In Claude Code use the preview servers `bolpay` (3000) and `expo` (8081) from `.claude/launch.json`.
- The phone and laptop must share a Wi-Fi network; the address changes with the network. `start-app.js` finds it, so ignore the old address in `app/.env`.
- The phone needs a **new APK** for the camera, blur and similar parts. The newest: https://expo.dev/accounts/prash2428/projects/bolpay/builds/c4609302-8fc4-47f5-85f3-06d260ed572a. The user's phone was on an older one when last checked.
- On Windows, stop Expo before `npm ci`. `typescript` is not installed in the project, so there is no type check command.

### Settings

`.env.example` explains every setting. On **Render** these are set by hand:

| Setting | State |
|---|---|
| `DATABASE_URL`, `APP_SECRET`, `DATA_KEY`, `OTP_PROVIDER=screen` | Set and working. **Never change `DATA_KEY`**: saved UPI IDs and customer numbers could not be read again |
| Gemini key, `AI_WITHOUT_CODE` | Set |
| `PAYMENT_PROVIDER=cashfree`, `CASHFREE_ENV=sandbox`, `CASHFREE_PG_APP_ID`, `CASHFREE_PG_SECRET` | The user was told how to add them. **Not confirmed.** Without them the live site uses practice payments |

`OTP_PROVIDER=screen` shows the sign-in code on the page because no SMS is sent. It refuses to work when `CASHFREE_ENV=production`.

## 5. What works

Sign-in, bills, recharge, sending to family, saved shops, scan and pay, get paid by QR, family roles and second approval, pay requests, pay for family, circles with text and voice notes, questions and quiz, Today's news, bill reminders, pension finder (5 national and 3 Karnataka schemes), check balance (by the person's own UPI app or *99#), limits, stop all payments, complaints, risk warnings, silent mode, text size, 8 languages (en hi kn ta te ml mr bn).

### What kind of money each payment uses

| Payment | Today |
|---|---|
| Electricity, water, gas, recharge | Sample bills. Practice screen, or Cashfree test money |
| Send to family | Practice screen, or Cashfree test money (only with `PAYMENT_PROVIDER=cashfree`) |
| **Scan and pay, saved shops** | **Real money**: opens the person's own UPI app. BolPay cannot see the result, so it asks |

Real bills (BBPS) are not built and need a licensed partner. Cashfree recharge is not enabled on the account.

## 6. Safety rules that must never break

1. Only the person's own clear yes approves a payment. AI can stop a payment, never approve one.
2. The amount paid is exactly the amount read out. A changed amount needs a new yes.
3. BolPay never asks for a UPI PIN in the app, and never reads codes or PINs aloud.
4. "Paid" or "successful" is shown only when a payment system or the receiver confirms it.
5. The scam question is asked for a first or large payment.
6. A helper never approves for the older person; an approver only adds a second yes or says no.
7. "I was scammed" stops all payments at once, from any screen, in every language.
8. Test money is always labelled. Never say real money moved when it did not.

The user removed two waits on purpose: the 24-hour hold on a new phone, and the 24-hour wait before paying a newly saved family member (`PAYEE_WAIT_MINUTES=1440` brings the second back). Do not add them again without asking.

## 7. What to fix, most important first

### Now, before or during judging

| # | Problem | What to do |
|---|---|---|
| 1 | The newest work in section 1 has had little testing by hand | On the live site: sign in, pay a bill, open its receipt, open the news, save a shop, send to family |
| 2 | **The user's camera said "No camera was found"** in Shops. The laptop camera works in Windows, so the likely causes are an old APK on the phone, or the browser inside the Claude app | Ask where it was seen. Phone: install the new APK above. Laptop: use Chrome or Edge. The message for an old APK has since been corrected |
| 3 | **Real microphone and camera are untested on the website.** All checks used simulated ones | Try both by hand in Chrome and Edge, on a laptop and on a phone, over https |
| 4 | **BolPay's own voice is often silent on the server**: Gemini's free plan allows about 10 spoken lines a day, and Sarvam has no credits (error 402) | Add Sarvam credits or Gemini billing. Until then the browser's voice speaks: Edge usually has Indian voices, and many Chrome laptops lack Kannada, Tamil and others |
| 5 | Cashfree on the live site is not confirmed, and a family payment was never completed on Cashfree's real test page (only the "paid" answer was simulated) | Confirm the four settings, then pay one bill and one family transfer on the live link |
| 6 | A judge could move **real money** by scanning a real code or paying a saved shop | Add a setting that makes both practice-only on the demo site, or show a clear "real money" warning and extra tap |
| 7 | "Today's news" shows items weeks or months old | Hide anything older than 7 days; show the empty message if nothing is left. Change the filter in `todaysNews()` |

### Soon

| # | Problem | What to do |
|---|---|---|
| 8 | With codes shown on screen, **anyone can sign in as any number** and see that account | Fine for a demo. For real use add an SMS provider in `server/auth/providers/` and remove `screen` |
| 9 | Malayalam and Tamil show amounts in old-style digits many people cannot read | Make `0 1 2 3` the default for `ml` and `ta` (`regionalNumbers`, `shared/regional.js`). Recommended to the user, not answered yet |
| 10 | Translations are by machine, with the risky lines corrected by hand | A native speaker checks each language, starting with payment, consent and safety lines |
| 11 | Payment and phone details appear in page addresses on the website (`/otp?phone=`, `/scan-pay?name=&vpa=&amount=`, `/family/send?words=`) | Pass them in memory, as `app/src/state/pension.ts` does |
| 12 | The website keeps its sign-in token in localStorage and sends no security headers | Add Content-Security-Policy, `frame-ancestors`, HSTS and Referrer-Policy in `server/server.js`; allow Cashfree's script on `checkout.html` and the QR reader's WASM from jsDelivr. Later move the token to an HttpOnly cookie |
| 13 | Scanning in a browser without its own QR reader downloads one from jsDelivr | Serve that file from BolPay, so scanning does not depend on another site |
| 14 | News feeds: reuse terms for PIB, UN News, Global Voices and RBI were **not read and confirmed** | Read each site's terms before a public launch. `NEWS_FEEDS` replaces the list. PIB is often down |
| 15 | Pension finder covers only Karnataka besides national schemes. Karan's version also listed Ayushman 70+ and Senior Citizens' Savings, which were dropped in the merge | Check both on official pages, add them to `shared/pensions.js` with a source, then add more states. Never add a scheme without a source |
| 16 | Render's free service sleeps, and its free database expires (about 30 days; check the dashboard) | Open the site a few minutes before a demo. Move to a paid plan or back up the database before it expires |

### Code health

| # | Problem | What to do |
|---|---|---|
| 17 | The website build is committed by hand and easily goes stale | Build it in the Dockerfile or in a GitHub Action |
| 18 | No automatic checks on GitHub, and no type check | Add a GitHub Action that runs `npm test` with Postgres. Ask the user before adding `typescript` |
| 19 | Two QR readers (`upi-qr.js` and `shop-qr.js`) with slightly different rules | Merge into one, keeping the stricter rules and both test files |
| 20 | A risk warning and the scam question can both appear for one payment, which is a lot for an older person | Show one screen that covers both |
| 21 | The old web demo has its own copy of the conversation (`public/js/app.js`) | Remove `/demo` once the app website is trusted, or move it to `shared/dialogue.js` |
| 22 | README.md is out of date: 481 tests, "a new phone waits 24 hours", "Android only", Cashfree "not yet tested". `docs/TODO.md` is out of date too | Update from this file |
| 23 | `shared/translations.js` is about 5,900 lines and goes to every visitor | Split by language and load only the chosen one |

### Bigger features, not started

History questions by voice ("did I pay the milkman?"), paying all bills due this week in one go, real bills through a licensed BBPS partner, photo of a bill, push notifications (needs Firebase), iPhone app, choosing a voice during first-time setup, and testing with 3 to 5 older people. `docs/TODO.md` has Karan's notes.

## 8. Lessons that cost time

- **Blank page on the website** usually means a screen rendered nothing while loading or after an error. Always show a spinner, a message and a way out.
- A voice problem is often the wrong command being matched first. Order matters in `detectCommandFor`: "scan and save the shop" once opened scan-and-pay because of the word "scan".
- Do not test with `sleep`-style guesses. To test voice in a browser, replace `SpeechRecognition.prototype.start`, `speechSynthesis.speak` and `navigator.mediaDevices.getUserMedia`, then click the mic.
- Test against a separate database, never the live one: create one in the `bolpay-postgres` container and start the server with its `DATABASE_URL`, `PORT=3100`, `OTP_PROVIDER=screen`.
- Database steps in `server/db/migrations/` run by name, once each. The live database has 001 to 008. Add `009_...`; never edit an old one.
- Windows sometimes holds a file for a moment, so the build and translate scripts retry.
- If Cashfree reports nothing, the server also asks Cashfree itself (`checkNow`, `checkOrder`), so a missing webhook does not lose a payment.

## 9. Other documents

`CLAUDE.md` (rules for Claude), `IMPLEMENTATION.md` (full build plan and progress log), `ROUND_2_IMPLEMENTATION.md`, `PRODUCTION_README.md` (product background and safety rules), `TEAM_PLAN.md`, `docs/` (Karan's plans). They are useful background but older than this file. The "code word green" rule in `CLAUDE.md` applied to the original plan, which the user has long since approved.
