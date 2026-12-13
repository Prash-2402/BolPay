# BolPay mobile app: implementation plan

> **Code word gate.** Do not write or change code for this plan until the user says **green** in the chat. Reading, planning and answering questions are fine before that.

This file is the build plan for turning BolPay from a browser prototype into an Android app. It was agreed with the user on 11 Dec 2026. Read it with `PRODUCTION_README.md`, which holds the product background, the 12 safety rules (section 8) and the testing history. Where the two files disagree, **this file wins** for anything about structure, tools and the build order.

Labels:
- **Decided**: agreed with the user. Do not reopen without asking.
- **Default**: chosen by Claude because the user left it open. Change only if there is a good reason, and say so.
- **Verify**: a fact about an outside service (API shape, price, limit, rule) that must be checked in its current official docs before coding against it.

---

## 1. Decisions

| # | Decision | Status |
|---|---|---|
| 1 | Android app built with **Expo (React Native) using a development build**, not Expo Go. One-time APK install, then live reload for every change. | Decided |
| 2 | Testing phone: **Android only**. No iPhone work. | Decided |
| 3 | Bill payments: **Cashfree BBPS sandbox**. | Decided |
| 4 | UPI collection: **Cashfree Payment Gateway (sandbox)**, so one partner covers bills and UPI. | Decided |
| 5 | AI-assisted code is allowed in the finale. | Decided |
| 6 | Family features, including **sending money to family**, are in scope. | Decided |
| 7 | Friends ("Circle"): family-vouched friends **and** senior-centre circles joined by **QR code**. No strangers. No money in circles. | Decided |
| 8 | **Many natural voices per language**, in the user's mother tongue. Provider chosen after a listening test. | Decided |
| 9 | Companion name: chosen later. Use the placeholder **"Saathi"** in code via one constant / string key. | Decided |
| 10 | npm packages and a build step are allowed (the user left this to Claude). Docker is optional. | Decided |
| 11 | Server: keep plain Node `http` (no web framework). Allowed server packages: **`pg`** only, plus anything later approved one by one. App: Expo packages as listed in section 6. | Default |
| 12 | Database: **PostgreSQL** (local in Docker, hosted on Neon or Render for the phone/demo). | Default |
| 13 | Language for new code: **TypeScript in the app**, plain **JavaScript (ES modules) on the server and in `shared/`**, so today's modules and 375 tests keep working unchanged. | Default |
| 14 | Hosting for phone testing and the demo: **Render web service + hosted Postgres**. Upgrade to a paid plan for the finale week so it does not sleep (**Verify** current plans). | Default |
| 15 | Keep the old browser demo (`public/`) working until the app replaces it. | Default |

Things never to change (from `PRODUCTION_README.md` section 8, plus new ones in section 12 below): the voice-consent rules, the server-side amount check, never collecting the UPI PIN in real mode, never saying "paid" before the partner confirms.

---

## 2. What the product is

BolPay is a warm voice companion for older people in India that **pays bills, keeps family close and keeps them safe**. The older person talks; BolPay listens, reads back exactly what will happen and waits for a clear "yes". Licensed partners (Cashfree) move the money. The PIN is typed only in the user's own UPI app. The user should feel looked after, not processed.

Two kinds of people use the same app:

| User | Home screen | What they do |
|---|---|---|
| **Elder** (main user) | Big mic, today's card, five tabs | Pay bills, recharge, send money to family, talk to friends, check history, stay safe |
| **Family helper** (child, grandchild, carer) | "Maa's day" status, alerts, receipts | Set up bills and reminders, see receipts and alerts, pay a bill the elder asked them to pay, send money to the elder, vouch for friends |

One phone number = one account. An account picks a mode at onboarding ("I'm setting this up for myself" / "I'm helping a parent or relative"); a helper can also be an elder for someone else later, so mode is a profile setting, not a separate app.

---

## 3. Big picture

```
                         ┌─────────────────────────────────────┐
   Elder  ───voice───►   │      BolPay Android app (Expo)      │  ◄─── Family helper (same app,
                         │  voice loop · big UI · 4 languages  │       helper mode, own phone)
                         │  shared/ dialogue + safety rules    │
                         └──────────────┬──────────────────────┘
                                        │ HTTPS + bearer token
                         ┌──────────────▼──────────────────────┐
                         │      BolPay server (Node, no fw)    │
                         │ auth · profiles · bills · payments  │
                         │ family · circle · reminders · voice │
                         │ AI gateway · audit log · scheduler  │
                         └──┬───────┬────────┬───────┬──────┬──┘
                            │       │        │       │      │
                 ┌──────────▼┐ ┌────▼─────┐ ┌▼─────┐ ┌▼────┐ ┌▼────────────┐
                 │ Postgres  │ │ Cashfree │ │Cash- │ │Expo │ │ Voice / AI  │
                 │           │ │ BBPS     │ │free  │ │push │ │ Sarvam,     │
                 │           │ │ (bills)  │ │PG    │ │     │ │ Gemini, ... │
                 └───────────┘ └──────────┘ └──┬───┘ └─────┘ └─────────────┘
                                               │ UPI intent link
                                      ┌────────▼────────┐
                                      │ Elder's own UPI │ ◄── PIN typed only here
                                      │ app (GPay etc.) │
                                      └─────────────────┘
```

Every outside service sits behind a **provider switch** with a `demo` provider that needs no keys:

| Switch | Values | Default with no keys |
|---|---|---|
| `PAYMENT_PROVIDER` | `demo`, `cashfree` | `demo` |
| `BILL_PROVIDER` | `demo`, `cashfree_bbps` | `demo` |
| `OTP_PROVIDER` | `dev`, `msg91`, `twilio` (**Verify** which handles India DLT) | `dev` |
| `TTS_PROVIDER` | `device`, `gemini`, `sarvam`, `google`, `azure` | `device` |
| `STT_PROVIDER` | `device`, `gemini`, `sarvam`, `wispr` | `device` |
| `PUSH_PROVIDER` | `log`, `expo` | `log` |
| `STORAGE_PROVIDER` (voice notes, photos, voice packs) | `db`, `disk` | `db` |

So the app always works end to end in **demo mode**, labelled "Practice mode" in the UI.

---

## 4. Repository layout (target)

```
BolPay/
├─ IMPLEMENTATION.md          this plan
├─ PRODUCTION_README.md       product background and safety rules
├─ CLAUDE.md
├─ package.json               root: server + shared + tests (scripts: start, test, migrate)
├─ docker-compose.yml         postgres + server (optional for local work)
├─ Dockerfile                 server image (Node 22 LTS or newer; Verify current LTS)
├─ .env.example
│
├─ shared/                    pure JS, no DOM, no React Native, used by app AND server AND web demo
│  ├─ nlu.js                  moved from public/js/nlu.js (unchanged logic)
│  ├─ strings.js              moved from public/js/strings.js, extended with all new screens
│  ├─ billers.js              demo billers + amount guard (mockPay guard stays)
│  ├─ dialogue.js             NEW: the state machine extracted from public/js/app.js handle()
│  ├─ safety.js               NEW: consent helpers, limits, cooling-off, scam-question rules
│  ├─ money.js                NEW: paise <-> rupees, formatting per language
│  └─ voices.js               NEW: voice catalog types + line ids for voice packs
│
├─ server/
│  ├─ server.js               http server, router, static web demo, SIGTERM
│  ├─ http/                   router.js, json.js (body limits), auth-middleware.js, errors.js
│  ├─ db/                     pool.js, migrate.js, migrations/001_init.sql, 002_..., seed-demo.sql
│  ├─ auth/                   otp.js, sessions.js, devices.js, providers/{dev,msg91,twilio}.js
│  ├─ users/                  profiles.js
│  ├─ bills/                  saved-bills.js, fetch.js, providers/{demo,cashfree-bbps}.js
│  ├─ payments/               orders.js, state.js, webhooks.js, reconcile.js, limits.js,
│  │                          providers/{demo,cashfree}.js
│  ├─ family/                 links.js, invites.js, requests.js (ask-to-pay), transfers.js
│  ├─ circle/                 circles.js, invites.js (QR tokens), posts.js, checkins.js,
│  │                          games.js, moderation.js
│  ├─ reminders/              reminders.js, scheduler.js
│  ├─ notify/                 notify.js, providers/{log,expo}.js
│  ├─ voice/                  tts.js, stt.js, packs.js, providers/{gemini,sarvam,google,azure,wispr}.js
│  ├─ ai/                     assistant.js (from today's /api/assistant), scope.js, limits.js
│  ├─ media/                  store.js (voice notes, photos), providers/{db,disk}.js
│  └─ audit/                  audit.js (append-only)
│
├─ app/                       Expo app (TypeScript)
│  ├─ app.json / app.config.ts
│  ├─ eas.json                build profiles: development, preview, production
│  ├─ metro.config.js         watchFolders: ['../shared'] so the app imports shared/
│  ├─ plugins/with-upi-queries.js   config plugin: Android <queries> for the upi:// scheme
│  ├─ assets/                 fonts, icons, demo voice clips, sounds
│  └─ src/
│     ├─ app/                 expo-router screens (section 7)
│     ├─ components/          BigButton, MicButton, BillCard, AmountText, VoiceBubble, SafetyBanner, ...
│     ├─ voice/               recorder.ts, player.ts, voice-loop.ts, voice-pack-cache.ts
│     ├─ api/                 client.ts (fetch + token refresh), one file per server area
│     ├─ state/               session.ts, profile.ts, dialogue-store.ts
│     ├─ theme/               colours, type scale (3 sizes), spacing
│     └─ i18n/                thin wrapper over shared/strings.js
│
├─ public/                    old browser demo; imports shared/ via /shared/ URL until retired
├─ scripts/                   build-voice-pack.js, listen-test.js, seed-demo.js
└─ tests/                     node --test suites (existing 375 + new server/shared tests)
```

Notes:
- `shared/` must stay free of DOM, React Native and Node-only APIs, so it runs in all three places. The server serves it at `/shared/` for the web demo.
- Money is stored and passed as **integer paise** everywhere new. Convert only for display and speech.

---

## 5. Daily development loop (how the user tests changes)

```
 ONE TIME                                         EVERY CHANGE
 ────────                                         ────────────
 1. Create a free Expo account (user does this)   Claude edits code
 2. cd app && npx eas build --profile             Metro reloads the phone in seconds
    development --platform android                (Fast Refresh)
 3. Install the "BolPay Dev" APK on the phone     Server change: restart server, pull to refresh in app
 4. Start Postgres + server locally
 5. cd app && npx expo start --dev-client
    Phone opens BolPay Dev → scans QR

 REBUILD THE DEV APK ONLY WHEN                    SHARING / DEMO
 ─────────────────────────────                    ──────────────
 A native package is added or app.json            npx eas build --profile preview → APK link/QR
 native config changes                            npx eas update --channel preview → over-the-air
```

Networking:
- Phone and laptop on the same Wi-Fi: set `EXPO_PUBLIC_API_URL=http://<laptop LAN IP>:3000`. If the network blocks this, use `npx expo start --tunnel` for the app and the hosted staging server for the API.
- Cashfree webhooks need a public HTTPS URL. Use the **hosted staging server** (Render) for anything involving webhooks, or a tunnel such as `cloudflared` (user installs; **Verify**).
- Android blocks plain `http://` by default in release builds; allow cleartext only in the development profile.

EAS free plan has build-queue limits (**Verify**). If builds become slow, a local build with Android Studio is the fallback.

---

## 6. App packages (Expo)

Use `npx expo install <name>` so versions match the Expo SDK. Check each against the current Expo SDK docs (**Verify**).

| Package | Use |
|---|---|
| `expo-router` | File-based navigation and tabs |
| `expo-dev-client` | Development build |
| `expo-audio` | Record speech, play voices and voice notes |
| `expo-speech-recognition` (community) | On-device speech recognition fallback (needs dev build; **Verify** package and Indian language support) |
| `expo-speech` | Last-resort phone voice |
| `expo-secure-store` | Refresh token, device id |
| `expo-local-authentication` | Fingerprint / face unlock of the app |
| `expo-notifications` | Push (receipts, alerts, reminders) |
| `expo-camera` | QR scanning for circle invites and family invites |
| `react-native-qrcode-svg` + `react-native-svg` | Show invite QR codes |
| `expo-linking` | Open UPI intent links, handle `bolpay://` return links |
| `expo-contacts` | Pick a family member's number when inviting (optional, ask permission) |
| `expo-font` + `@expo-google-fonts/unbounded` + `@expo-google-fonts/manrope` | Heading font (Unbounded) and body font (Manrope) (approved 2026-12-13; Latin only, Indian scripts fall back to Noto) |
| `expo-blur` | Frosted-glass panels on the gradient and the tab bar (approved 2026-12-13) |
| `react-dom` + `react-native-web` | Browser preview of the screens only (`npm run web` in app/; approved 2026-12-13) |
| `expo-image-picker`, `expo-image` | Family photos in Circle / Family |
| `expo-file-system` | Cache voice packs on the phone |
| `expo-haptics` | Gentle feedback on taps and "yes" |
| `expo-font` | Noto Sans + Noto Sans Devanagari / Tamil / Bengali |
| `expo-localization` | Suggest a starting language |
| `expo-updates` | Over-the-air updates |
| `@tanstack/react-query` | Server data caching and refetch on focus |
| `zustand` | Small local state (dialogue, session) |

Testing: `jest-expo` + `@testing-library/react-native` for a few key screens. Optional later: Maestro for end-to-end flows on the phone.

### UPI intent on Android
- Android 11+ hides other apps unless the app declares `<queries>` for the `upi` scheme. Add a small config plugin (`plugins/with-upi-queries.js`) that adds:
  `<queries><intent><action android:name="android.intent.action.VIEW"/><data android:scheme="upi"/></intent></queries>`
- Open the provider's link with `Linking.openURL(link)`. Do not build or edit UPI links in the app.
- Returning from the UPI app proves nothing. Always ask the server for the order status (section 10).
- Option to evaluate: Cashfree's React Native SDK, which may handle UPI intent and app choice (**Verify** package name, Expo compatibility, sandbox behaviour). Use it only if the plain-link approach does not work in sandbox.

---

## 7. Screens (every section and its features)

Navigation for the elder: **five tabs**, each with an icon **and** a word, plus a **shield button** (Help & Safety) top-right on every screen, plus the **mic** that can reach anything by voice.

```
 Onboarding ─► Home ┬─ Pay ─────── bill detail ─► confirm ─► UPI waiting ─► receipt
                    ├─ Family ──── member ─► send money / ask to pay / invite
                    ├─ Circle ──── circle ─► voice notes / check-in / game / join by QR
                    ├─ Money ───── history ─► payment detail ─► receipt / complaint
                    └─ 🛡 Safety ── stop all / limits / scam lessons / complaints / settings
```

### 7.1 Onboarding (`src/app/(onboarding)/`)
| Screen | Features |
|---|---|
| `welcome` | Logo, "Namaste" in many scripts, one big "Start" button, Practice-mode notice when the server is in demo mode |
| `language` | English, Hindi, Tamil, Bengali as big cards; speaking the language name also works; suggested from phone locale |
| `voice` | **Voice picker**: cards per voice (name, warm/calm/cheerful, male/female), ▶ sample line in the chosen language, speed slow/normal. Changeable later |
| `mode` | "For myself" / "Helping a parent or relative" |
| `phone` | Phone number entry with big keypad |
| `otp` | One-time code entry (typed, never spoken back; BolPay never reads codes aloud) |
| `name` | "What should I call you?" by voice or typing (e.g. "Kamala ji") |
| `permissions` | Mic, notifications, optional contacts, each explained in one line before the system prompt |
| `guide` | Three steps from today: Speak, Listen, Say yes, plus "BolPay never asks for your PIN" |
| `lock` (optional) | Turn on fingerprint unlock |

### 7.2 Home (`(tabs)/home`)
- Greeting by name and time of day, in the chosen voice: "Shubh prabhat, Kamala ji".
- **Big mic** with the reply text under it (every spoken line is also shown as text).
- **Today card** (one card at a time, swipe or "next" by voice): bill due soon, family message, circle check-in, festival of the day.
- "All bills paid this month 🎉" celebration card.
- Practice-mode banner in demo mode.
- Helper mode home instead shows: elder's status (last seen, last check-in), alerts, pending "ask to pay" requests, upcoming bills.

### 7.3 Pay (`(tabs)/pay`, `pay/*`)
| Screen | Features |
|---|---|
| `pay/index` | Saved bills as big cards (biller, amount, due date, status); "Add a bill"; "Recharge"; mic |
| `pay/add-bill` | Choose category → choose biller (from partner list, searchable by voice) → enter consumer number (or family helper sets it up remotely) → fetch to check → save |
| `pay/[billId]` | Fresh bill fetch, biller name from partner, amount, due date, last month's amount, unusual-bill warning |
| `pay/recharge` | Operator + plans read aloud ("₹199 for 28 days"), pick by voice or tap |
| `pay/confirm` | Exact read-back, scam question when needed, "yes" by voice or big Yes button + clear No |
| `pay/upi` | "Open your UPI app" button (after approval only), then "Still checking, please don't pay again" while polling |
| `pay/receipt/[id]` | Paid ✓ only after partner confirms; reference number; read aloud; share to family; "Back to home" |
| `pay/practice-pin` | **Demo mode only**, labelled "Practice": today's PIN pad. Never present in cashfree mode |

### 7.4 Family (`(tabs)/family`, `family/*`)
| Screen | Features |
|---|---|
| `family/index` | Family members with photo, role, last message; "Invite"; incoming photos and voice notes |
| `family/invite` | Invite by phone number or contact pick, or show a QR the relative scans; choose role; **elder must confirm** |
| `family/[memberId]` | Role, permissions summary, "Remove" (elder can always remove), send money, voice note |
| `family/send` | Send money to a saved family member: name read from server, amount read back, limits, cooling-off for new payees, then UPI |
| `family/ask` | "Ask Beta to pay this bill": sends a request to a helper, who pays from their own phone |
| `family/requests` | Helper side: incoming "ask to pay" requests and approvals |
| `family/approvals` | Approver role: second approval for payments above the elder's set limit |

Roles: **viewer** (receipts, alerts), **helper** (viewer + set up bills and reminders), **approver** (helper + second approval above a limit). A helper can never approve a payment *for* the elder.

### 7.5 Circle (`(tabs)/circle`, `circle/*`)
| Screen | Features |
|---|---|
| `circle/index` | My circles (family-vouched friends circle + senior-centre circles); today's check-ins |
| `circle/join` | Scan a QR (camera) or enter a short code; shows circle name and organiser before joining |
| `circle/create` | Organiser (verified senior centre / housing society) creates a circle and its QR. Organiser accounts are approved by the BolPay team (admin flag) |
| `circle/[circleId]` | Feed of voice notes and photos; record a voice note (max 60 s); reactions (🙏 ❤️ 👍); events list |
| `circle/checkin` | "I'm fine today 👍" daily check-in; family alerted if missed (setting) |
| `circle/game` | Quiz of the day, riddle, antakshari prompt, played by voice, in all four languages |
| `circle/friend-invite` | Family-vouched friend: a helper adds a friend's number; the friend accepts |

Circle rules (enforced on the server): no money features, no links, no phone numbers or UPI IDs in text (filtered), report and block on every item, family helpers see reports, no searching for strangers.

### 7.6 Money (`(tabs)/money`, `money/*`)
- "How much did I pay this month?" answered by voice from real history.
- List grouped by month with big amounts, biller icons and plain status words (Paid, Pending, Failed, Refunded).
- `money/[paymentId]`: timeline of states in plain words, receipt PDF/share, "Raise a complaint".
- Plain activity log: "Today you paid ₹840 for electricity."

### 7.7 Help & Safety (`safety/*`, `settings/*`)
| Screen | Features |
|---|---|
| `safety/index` | 🛑 **Stop all payments** (tap or say it), daily limit, per-payment limit, scam lessons, complaints |
| `safety/stop` | Locks all payments; unlock needs fingerprint/OTP + 1-hour wait (Default; tune later) |
| `safety/lessons` | 30-second voice stories: "BolPay never calls you", "Never share your PIN or OTP", "Nobody needs your screen" |
| `safety/complaint` | Raise a complaint for a failed payment, track refund with reference |
| `settings/*` | Language, voice, speed, text size (3 steps), simple mode, fingerprint lock, notifications, family sharing consents, export my data, delete account, sign out |

### 7.8 Developer menu (hidden; long-press the logo 5 times in dev and preview builds)
Today's test panel: type instead of speaking, simulate silence, force payment failure, simulate reminder, reset, conversation log, switch server URL.

---

## 8. Voice system

### 8.1 Voice loop on the phone
```
 tap mic ─► record (expo-audio, 16 kHz mono) ─► POST /api/stt ─► text
      └─ (no server STT) ─► expo-speech-recognition on device ─► text
 text ─► shared/dialogue.js (same state machine as today) ─► optional /api/assistant (AI checks)
      ─► next state + reply line id + values
 reply ─► voice-pack clip for fixed lines (cached on phone)
       └─ live line (amounts, names, AI replies) ─► POST /api/tts ─► audio
       └─ fallback ─► expo-speech (phone voice)
```
Rules from today carry over: speech split into short parts, never cut off; repeat / slower / stop / help commands; backup buttons after two failed turns; PIN never sent anywhere.

### 8.2 Voice catalog
`shared/voices.js` exports the catalog shape; the server returns the live catalog from `GET /api/voices?lang=ta`:
```
{ id: 'sarvam-ta-meera', provider: 'sarvam', providerVoice: '<provider name>', lang: 'ta',
  label: { ta: '...', en: 'Meera' }, gender: 'female', style: 'warm', sampleLineId: 'voice.sample' }
```
- Target: at least **4 voices per language** (2 female, 2 male, different warmth/age) at launch.
- Gemini TTS voices can also take a style instruction ("speak warmly and slowly") from the server, never from the user's text.

### 8.3 Voice packs (solves cost, speed and the HTTP 429 limit)
- Every fixed line in `shared/strings.js` gets a stable **line id**. Lines with values use slots: `pay.readBack = "{biller} bill is {amount}, due {date}. Shall I pay?"`.
- `scripts/build-voice-pack.js <voiceId>` renders every fixed line for that voice and stores it (`STORAGE_PROVIDER`). Packs are versioned by a hash of the strings.
- The app downloads the pack for the chosen voice once (`GET /api/voices/:id/pack` → manifest of line ids → clip URLs) and caches it with `expo-file-system`. Practice mode works offline with the cached pack.
- Lines with values are spoken live through `/api/tts`; results cached on the server by `hash(voiceId + text)`.
- Server checks from today stay: `/api/tts` speaks only the app's own lines (by line id + slot values) or AI replies that passed the checks.

### 8.4 Choosing providers (listening test)
`scripts/listen-test.js` renders the same 10 lines (greeting, amount read-back with ₹2,950, due date, scam warning, celebration) in each language for each configured provider into `listen-test/<lang>/<provider>-<voice>.wav`. The user listens and picks. Candidates (**Verify** current languages, voices, prices, terms for customer data):

| Provider | Expected strength |
|---|---|
| Sarvam AI (Bulbul TTS, Saarika STT) | Built for Indian languages and accents |
| Google Gemini TTS | Expressive, style prompts; already integrated; watch rate limits |
| Google Cloud TTS (Chirp HD) | Many Indian voices, reliable |
| Microsoft Azure Neural TTS | Named voices per Indian language, mature |
| ElevenLabs | Most human; costly |

---

## 9. Backend design

### 9.1 Conventions
- Plain Node `http` with a tiny router (`server/http/router.js`): method + path pattern → handler. JSON bodies capped (default 64 KB; audio 1 MB; media 2 MB).
- Auth: `Authorization: Bearer <access token>` (15 min, HMAC-signed, no package) + refresh token (30 days, random, **stored hashed**, bound to device id, rotated on use).
- Every write that matters goes in `audit_log`.
- Errors: `{ error: 'code', message }` with plain codes (`key_not_set`, `limit_reached`, `payments_stopped`, `cooling_off`, ...).
- Times stored in UTC; "today" and reminders computed in `Asia/Kolkata`.
- Money in integer paise.
- No logging of keys, audio, transcripts, OTPs or PINs. Phone numbers masked in logs (`98xxxxxx21`).

### 9.2 Data model (`server/db/migrations/001_init.sql`)
```
users            id, phone (unique), created_at, deleted_at
devices          id, user_id, name, push_token, created_at, last_seen_at, revoked_at
sessions         id, user_id, device_id, refresh_hash, expires_at, revoked_at
otp_requests     id, phone, code_hash, expires_at, attempts, used_at
profiles         user_id, name, lang, voice_id, voice_speed, text_size, simple_mode, mode ('elder'|'helper'),
                 payments_stopped_at, daily_limit_paise, per_payment_limit_paise, approver_limit_paise
consents         id, user_id, kind ('voice_ai','family_sharing','circle'), granted_at, revoked_at
family_links     id, elder_id, member_id, role ('viewer'|'helper'|'approver'), relation, invited_by,
                 consent_at, revoked_at
family_invites   id, elder_id, phone, role, token_hash, expires_at, accepted_at
billers          id, provider, provider_biller_id, name, category, logo_url, verified
saved_bills      id, user_id, biller_id, consumer_ref (encrypted), nickname, created_by, created_at, deleted_at
bill_fetches     id, saved_bill_id, amount_paise, due_date, customer_name, provider_ref, fetched_at, raw (redacted)
payees           id, user_id, family_link_id, name, vpa (encrypted), added_at, usable_after   -- cooling-off
orders           id, user_id, kind ('bill'|'recharge'|'family'), saved_bill_id, payee_id, amount_paise,
                 currency, state, idempotency_key (unique), provider_order_id, created_at, paid_by_user_id
payment_events   id, order_id, from_state, to_state, source ('app'|'webhook'|'poll'|'reconcile'|'admin'),
                 provider_event_id (unique nullable), payload (redacted), created_at   -- append-only
approvals        id, order_id, approver_id, decision, created_at
pay_requests     id, elder_id, helper_id, saved_bill_id, order_id, state, created_at   -- "ask Beta to pay"
receipts         id, order_id, reference, biller_ref, pdf_key, created_at
reminders        id, user_id, saved_bill_id, kind, remind_at, sent_at, created_by
notifications    id, user_id, kind, title, body, data, sent_at, read_at
circles          id, name, kind ('friends'|'centre'), owner_id, organisation, verified, created_at
circle_members   circle_id, user_id, role ('member'|'organiser'), joined_at, left_at, vouched_by
circle_invites   id, circle_id, token_hash, expires_at, max_uses, uses
posts            id, circle_id, author_id, kind ('voice'|'photo'|'text'|'checkin'|'event'), media_key, text,
                 created_at, hidden_at
reactions        post_id, user_id, emoji
reports          id, post_id, reporter_id, reason, created_at, handled_at
blocks           blocker_id, blocked_id
game_plays       id, user_id, game_id, day, score
media            key, owner_id, mime, bytes, size, created_at, expires_at   -- for STORAGE_PROVIDER=db
voice_cache      key (hash), voice_id, mime, bytes, created_at
complaints       id, order_id, user_id, provider_ref, state, created_at, updated_at
audit_log        id, actor_id, action, target, detail (redacted), created_at, prev_hash, hash   -- hash chain
rate_limits      key, window_start, count                                  -- replaces in-memory limits
```
Encrypt `consumer_ref` and `vpa` with AES-256-GCM using `DATA_KEY` (built-in `crypto`).

### 9.3 API routes
Auth and profile
```
POST /api/auth/otp/start        {phone}                    → {sent:true}  (dev provider: code in server log; test numbers in .env)
POST /api/auth/otp/verify       {phone, code, device}      → {access, refresh, user}
POST /api/auth/refresh          {refresh}                  → {access, refresh}
POST /api/auth/logout
GET  /api/me                    → user + profile + family summary + server mode
PATCH /api/me/profile           {name, lang, voice_id, voice_speed, text_size, simple_mode, mode}
POST /api/me/push-token         {token}
GET  /api/me/export             → JSON of my data
DELETE /api/me                  → delete account (soft, then purge job)
```
Voice and AI
```
GET  /api/voices?lang=          catalog
GET  /api/voices/:id/pack       manifest
POST /api/stt                   {audio base64, lang} (existing, moved behind auth)
POST /api/tts                   {lineId, slots, lang, voiceId} | {aiReplyId}
POST /api/assistant             (existing, moved behind auth; refuses PIN states)
```
Bills and payments
```
GET  /api/billers?category=&q=
GET  /api/bills                 saved bills with last fetch
POST /api/bills                 {biller_id, consumer_ref, nickname}       (elder or helper)
POST /api/bills/:id/fetch       → fresh amount, due date, customer name
GET  /api/recharge/plans?operator=&circle=
POST /api/orders                {kind, saved_bill_id|payee_id|plan_id, amount_paise, idempotency_key,
                                 consent:{utterance_hash, lang, at}}        → order (+ needs_approval)
POST /api/orders/:id/upi        → {intent_link}   (only in APPROVED; returns provider link)
GET  /api/orders/:id            → state + plain message key
POST /api/orders/:id/cancel
POST /api/webhooks/cashfree/pg     signed webhook
POST /api/webhooks/cashfree/bbps   signed webhook (if offered; else polling)
POST /api/demo/orders/:id/complete {result:'success'|'fail'}   demo provider only
GET  /api/history?month=
GET  /api/receipts/:id          (+ /pdf)
POST /api/complaints            {order_id, reason}
```
Family
```
GET  /api/family
POST /api/family/invites        {phone, role, relation}   → {qr_token}
POST /api/family/invites/accept {token}
POST /api/family/links/:id/confirm   elder confirms
PATCH /api/family/links/:id     {role}
DELETE /api/family/links/:id    elder or member removes
GET  /api/family/payees
POST /api/family/payees         {family_link_id, vpa, name}   → usable_after (cooling-off)
POST /api/pay-requests          {saved_bill_id, helper_id}    "ask Beta to pay"
POST /api/pay-requests/:id/accept    helper → creates order with paid_by_user_id = helper
POST /api/approvals/:orderId    {decision}                    approver role
POST /api/family/transfers/:orderId/received   family member confirms money arrived
```
Circle
```
GET  /api/circles
POST /api/circles               {name, kind}               (organiser flag needed for 'centre')
POST /api/circles/:id/invites   → {qr_token, code, expires_at}
POST /api/circles/join          {token|code}               → preview first, then confirm
GET  /api/circles/:id/posts?before=
POST /api/circles/:id/posts     {kind, text?, media_key?}
POST /api/media                 upload (voice ≤60 s, photo ≤2 MB) → {media_key}
GET  /api/media/:key            (auth + membership check)
POST /api/posts/:id/react  /report      POST /api/users/:id/block
POST /api/checkins              GET /api/games/today   POST /api/games/:id/answer
```
Safety and reminders
```
POST /api/safety/stop           GET /api/safety   PATCH /api/safety {limits}
POST /api/safety/unlock         (fingerprint confirmed on device + OTP; waits per rule)
GET/POST/DELETE /api/reminders
```
Admin (protected by `ADMIN_TOKEN`, P1): order states, failures, complaints, organiser approvals, reports.

### 9.4 Scheduler (`server/reminders/scheduler.js`)
One `setInterval` per minute. Each job takes a Postgres advisory lock so two server copies never double-send.
- Bill reminders: 3 days and 1 day before due, morning 9:00 IST.
- Missed check-in alert to family (if enabled) at 8:00 PM IST.
- Payment polling for orders stuck in `UPI_PENDING` / `BILL_PENDING` (backoff 10 s → 5 min, expire after 24 h).
- Daily reconciliation at 2:00 AM IST.
- Purge: expired OTPs, invites, media past retention (voice notes 90 days, Default), deleted accounts after 30 days.

### 9.5 Notifications
`notify(userId, kind, data)` writes `notifications` and sends Expo push (server `fetch` to Expo's push API; **Verify** endpoint and receipt checks). Family events fan out to linked members whose role allows that kind. The app refetches on focus and polls every 15 s on screens showing live state (no WebSocket needed).

---

## 10. Payments with Cashfree

### 10.1 Bill payment flow
```
 Elder            App                 BolPay server              Cashfree BBPS       Cashfree PG       UPI app
  │ "bijli bill"   │                        │                          │                  │
  │──────────────► │ POST /bills/:id/fetch ►│── fetch bill ──────────► │                  │
  │                │ ◄── ₹840, MSEB, Fri ───│ ◄── amount, name, ref ── │                  │
  │ ◄ read-back ── │                        │                          │                  │
  │ "haan" ──────► │ shared/dialogue: yes   │                          │                  │
  │                │ POST /orders ────────► │ checks: stop, limits, cooling-off, amount == latest fetch,
  │                │                        │ idempotency → order APPROVED (or AWAITING_SECOND_APPROVAL)
  │                │ POST /orders/:id/upi ► │── create PG order + UPI intent ───────────► │
  │                │ ◄── intent link ───────│ ◄──────────────────────────────────────────  │
  │ [Open UPI app] │── Linking.openURL ─────────────────────────────────────────────────────────────► │
  │                                                     PIN typed in UPI app ─────────────────────────│
  │                │ poll GET /orders/:id   │ ◄── signed webhook PAYMENT_SUCCESS ──────── │
  │                │                        │ verify signature, order id, amount, currency → UPI_PAID
  │                │                        │── pay bill (BBPS) ─────► │
  │                │                        │ ◄── confirmed + ref ──── │ → BILL_CONFIRMED, receipt, notify family
  │ ◄ "Your bill is paid ✓" + receipt ──────│
```
How the bill payment is funded and settled through Cashfree BBPS (from collected PG funds, a prefunded balance, or a combined product) must be confirmed with Cashfree (**Verify**). Code the `payments/providers/cashfree.js` and `bills/providers/cashfree-bbps.js` modules against their current sandbox docs; keep the state machine independent of that detail.

### 10.2 Order states (`server/payments/state.js`)
```
CREATED → AWAITING_SECOND_APPROVAL? → APPROVED → UPI_PENDING → UPI_PAID → BILL_PENDING → BILL_CONFIRMED
   exits: CANCELLED (before UPI) · EXPIRED · UPI_FAILED · BILL_FAILED → REFUND_PENDING → REFUNDED
 family transfer: APPROVED → UPI_PENDING → SENT_UNVERIFIED → RECEIVED_CONFIRMED | DISPUTED
```
- One function `transition(orderId, to, source, eventId)` checks the allowed-transition table, writes `payment_events` and updates `orders.state` in **one transaction** with `SELECT ... FOR UPDATE`.
- Duplicate `provider_event_id` → ignored (unique index).
- What the user hears per state comes from `shared/strings.js` keys (`state.upiPending` = "Still checking. Please don't pay again." etc., from `PRODUCTION_README.md` section 10).

### 10.3 Server-side guards on `POST /api/orders`
1. `payments_stopped_at` is null.
2. Amount equals the **latest server fetch** (bill) or the plan price (recharge) or the read-back value stored with the consent (family). The browser/app amount is only compared, never trusted.
3. Consent record present: utterance hash, language, the exact amount and payee that were read back. The server re-runs `shared/nlu.js` yes-detection on the stored utterance as a second check (Default).
4. Daily and per-payment limits; amounts above `approver_limit_paise` need an approver's yes.
5. New payee within cooling-off (Default 24 h) → refused with `cooling_off`.
6. Idempotency key unique per user.

### 10.4 Webhooks
- Verify Cashfree's signature with the raw body and timestamp using HMAC-SHA256 and the secret (**Verify** exact header names and string to sign), constant-time compare, reject old timestamps (>5 min).
- Match order id, amount and currency to our order; mismatch → `audit_log` + alert, no state change.
- Respond 200 quickly; work done in the same request but idempotently.

### 10.5 Sending money to family
Primary (Default):
1. Elder picks a saved family payee (VPA stored encrypted, added with cooling-off).
2. Read back name **from the server** and amount; scam question if the amount is large or the payee is new; clear yes.
3. Server creates a `family` order and returns a payment link from the Cashfree provider if its sandbox supports paying out to a VPA for this case (**Verify**: Cashfree Payouts or a collect-then-payout flow may need extra approval and may make BolPay hold funds, which section 10 of `PRODUCTION_README.md` forbids). Otherwise fall back to:
4. A direct UPI P2P intent link to the family VPA. BolPay cannot see the result, so the state becomes `SENT_UNVERIFIED` and the **family member confirms** in their app ("Did you get ₹500 from Maa?") → `RECEIVED_CONFIRMED`. **Verify** whether UPI apps accept amount-filled P2P intent links from third-party apps today.
- No "request money from the elder" feature. Money requests only flow *to* the elder (helper sends money) or as "ask Beta to pay a bill".

### 10.6 Modes
| Mode | `PAYMENT_PROVIDER` / `BILL_PROVIDER` | Behaviour |
|---|---|---|
| Practice (demo) | `demo` / `demo` | Mock billers from `shared/billers.js`, practice PIN screen, fake UPI screen inside the app, 1-in-10 failure kept |
| Sandbox | `cashfree` / `cashfree_bbps` with sandbox keys | Real API calls, test UPI flow (**Verify** what Cashfree sandbox shows for UPI intent on a phone) |
| Live | production keys | Only after Cashfree approves and a security review is done; low limits |

---

## 11. Security and privacy checklist
- Keys only in server env vars; never in the app bundle (`EXPO_PUBLIC_*` must hold only the API URL).
- HTTPS only outside local dev; HSTS on the server.
- OTP: 6 digits, 5 min expiry, 5 attempts, resend after 30 s, per-phone and per-IP limits in `rate_limits`.
- Refresh tokens hashed; rotate on use; revoke all on "sign out everywhere" and on account deletion.
- App lock with fingerprint (optional) and lock after 5 minutes in background.
- Android: `FLAG_SECURE` on payment and OTP screens (no screenshots/screen sharing; helps against screen-share scams). **Verify** how to set it in Expo (a small native config or module).
- Media URLs require auth and membership; no public buckets.
- Encrypt consumer numbers and VPAs; never return full values to helpers (mask).
- DPDP Act consent screens for voice AI, family sharing and circles; export and delete (**Verify** current rules).
- Audit log hash chain; tamper check script.
- Threats to test: coached elder, fake biller, SIM swap (new device → 24 h payment hold, Default), helper misuse (helper actions audited and visible to the elder), prompt injection through speech (AI never approves), webhook replay, double tap / double payment.

---

## 12. Safety rules (all must have tests)
Rules 1–12 from `PRODUCTION_README.md` section 8 stay. New rules:
13. **No money in circles.** No pay, request, UPI ID, phone number or link can be posted or sent in a circle.
14. **Family send needs a saved payee past cooling-off**, and the payee name read out comes from the server.
15. **A helper can never approve a payment for the elder.** Only the elder's own yes creates an approved order; an approver can only add a second yes or say no.
16. **Stop all payments** blocks every new order on the server immediately.
17. **Scam question** ("Is anyone on a call telling you to make this payment?") before a first payment to a new biller or payee and above a size threshold (Default ₹5,000). "Yes" or doubt → pause and alert family.
18. **New device → 24 h hold** on payments (Default), with family notified.
19. **BolPay never reads out or asks for OTPs**, and never shows a PIN pad outside practice mode.
20. **Receipts and "paid" messages only after `BILL_CONFIRMED`** (or `RECEIVED_CONFIRMED` for family).

---

## 13. Build phases

Each phase ends with: `npm test` green (old + new tests), app checks on the phone, a short note added to the "Progress log" at the end of this file, and a commit **only when the user asks**.

### Phase 0: Foundation (no visible new features)
1. Update `CLAUDE.md` rules (packages allowed per section 1; tests command).
2. Move `nlu.js`, `strings.js`, `billers.js` from `public/js/` to `shared/`; update imports in `public/` and tests; serve `/shared/` from the server. All 375 tests still pass; web demo still works.
3. **Extract the dialogue state machine** from `public/js/app.js` into `shared/dialogue.js`:
   - Input: `(state, event)` where event is `{type:'heard', text}` | `{type:'tap', action}` | `{type:'ai', result}` | `{type:'silence'}` | `{type:'paid', result}`.
   - Output: `{state, say: [{lineId, slots}], effects: [...]}` (effects such as `fetchBill`, `askAI`, `createOrder`, `openPractice`), no DOM, no timers.
   - The web demo's `app.js` becomes a thin adapter. Port existing behaviour exactly; add tests for every case in `PRODUCTION_README.md` section 6.
4. Add stable line ids to every string in `shared/strings.js`.
5. Postgres: `docker-compose.yml` adds `postgres` service + volume; `server/db/` pool, migration runner (`npm run migrate`), `001_init.sql` (section 9.2).
6. Reorganise the server into the folders in section 4; tiny router; move rate limits to Postgres.
7. Create the Expo app in `app/` (TypeScript, expo-router, dev client), `metro.config.js` watching `../shared`, theme, fonts, the UPI `<queries>` plugin, `eas.json` with development/preview profiles.
8. User builds and installs the development APK (Claude gives exact commands; user runs EAS login).
**Done when:** the phone shows a BolPay Dev screen that calls `GET /healthz` on the laptop server and says "Connected", and all tests pass.

### Phase 1: Accounts, onboarding, voice loop
1. OTP auth (dev provider), sessions, devices, profile APIs; tests.
2. Onboarding screens 7.1 (voice picker with device voices first).
3. Home screen with greeting and mic.
4. Voice loop 8.1 with server STT/TTS (Gemini, existing code) + device fallback.
5. `/api/tts` by line id + slots; `/api/assistant` behind auth.
**Done when:** a fresh install → language → voice → phone + code → name → home greets by name, and "bijli ka bill" is understood by voice on the phone.

### Phase 2: Pay in practice mode (first full demo on the phone)
1. Demo bill provider + saved bills seeded per new user (electricity ₹840, water ₹320, gas ₹2,950 with shock warning, mobile).
2. Pay screens 7.3 end to end with `PAYMENT_PROVIDER=demo` (practice PIN, fake UPI screen).
3. Orders + state machine + `payment_events` + server guards (10.3), even in demo.
4. Money tab: history, receipts, "how much did I pay this month?".
**Done when:** the full round-2 demo works on the phone, with history that survives app restarts.

### Phase 3: Cashfree sandbox
1. User creates Cashfree sandbox accounts (PG and BBPS) and puts keys in `.env` (Claude never handles live keys).
2. `cashfree-bbps` provider: billers, fetch, pay, status (**Verify** every endpoint).
3. `cashfree` PG provider: create order, UPI intent link, order status, webhooks with signature checks.
4. Deploy staging to Render with hosted Postgres; set webhook URL there.
5. Polling + reconciliation jobs; complaint creation.
6. Webhook replay, duplicate, wrong amount, late webhook tests.
**Done when:** on the phone, a sandbox electricity bill is fetched from Cashfree, approved by voice, paid through the sandbox UPI flow and shows a receipt only after confirmation.

### Phase 4: Family
1. Invites (number + QR), elder confirmation, roles, removal; helper mode home.
2. Expo push notifications; receipts and alerts to family phones; shock-bill alert.
3. Helper sets up bills and reminders remotely.
4. "Ask Beta to pay" requests.
5. Approver second approval above a limit.
6. Send money to family (10.5), with payees, cooling-off and family confirmation.
**Done when:** two phones (elder + helper) show receipts, alerts and requests to each other live.

### Phase 5: Reminders and notifications
Scheduler (9.4), bill reminders by push and voice greeting, missed-check-in alert, notification centre on Home.

### Phase 6: Circle
Circles, organiser approval, QR join, voice notes and photos, reactions, check-ins, quiz/riddle/antakshari (content JSON in four languages under `shared/content/`), moderation filters, report/block.
**Done when:** a senior-centre circle created on one phone is joined by QR on another and they exchange voice notes.

### Phase 7: Safety extras and Help
Stop all payments, limits screen, scam question, new-device hold, scam lessons (voice), complaints screen, `FLAG_SECURE`, app lock.

### Phase 8: Voices
Provider modules (Sarvam, Google, Azure as keys allow), `listen-test.js`, user picks voices, voice packs (8.3), catalog with ≥4 voices per language, offline practice pack.

### Phase 9: Polish and demo
Accessibility pass (TalkBack, large text, contrast, touch targets ≥ 56 dp), simple mode, warm copy review by native speakers, test with 3–5 older people and write findings, preview APK + EAS Update channel for judges, demo script, update `PRODUCTION_README.md`, README and pitch deck.

---

## 14. Environment variables (`.env.example` to add)
```
# Server
PORT=3000
DATABASE_URL=postgres://bolpay:bolpay@localhost:5432/bolpay
APP_SECRET=            # signs access tokens and QR tokens (32+ random bytes)
DATA_KEY=              # AES-256-GCM key for consumer numbers and VPAs (32 bytes, base64)
PUBLIC_BASE_URL=       # https URL of this server, for webhooks and links
ADMIN_TOKEN=

# Providers (all optional; demo values used when empty)
PAYMENT_PROVIDER=demo
BILL_PROVIDER=demo
CASHFREE_ENV=sandbox
CASHFREE_PG_APP_ID=
CASHFREE_PG_SECRET=
CASHFREE_PG_WEBHOOK_SECRET=
CASHFREE_BBPS_CLIENT_ID=
CASHFREE_BBPS_SECRET=
OTP_PROVIDER=dev
OTP_TEST_NUMBERS=      # e.g. 9999900001:123456 (dev and sandbox only)
MSG91_AUTH_KEY=
PUSH_PROVIDER=log
EXPO_ACCESS_TOKEN=
TTS_PROVIDER=device
STT_PROVIDER=device
GEMINI_API_KEY=  GEMINI_MODEL=  GEMINI_TTS_MODEL=
SARVAM_API_KEY=
GOOGLE_TTS_KEY=
AZURE_SPEECH_KEY=  AZURE_SPEECH_REGION=
WISPR_API_KEY=  WISPR_LANG_MODE=mixed
AI_REQUESTS_PER_MINUTE=30
AI_DAILY_LIMIT=500
STORAGE_PROVIDER=db

# App (app/.env, only public values)
EXPO_PUBLIC_API_URL=http://192.168.1.10:3000
```
The existing `DEMO_ACCESS_CODE` / `AI_WITHOUT_CODE` gate stays for the web demo; the app uses accounts instead.

---

## 15. Testing plan
- `npm test` runs `node --test tests/**/*.test.js` (update the script when new test files are added).
- **shared/**: every safety rule (1–20) and every dialogue path; existing 375 tests kept.
- **server/**: route tests against a test database (`DATABASE_URL_TEST`; each test file runs in a transaction or a fresh schema); payment state machine table tests; webhook signature, replay, mismatch; limits, cooling-off, stop-all; family permissions matrix (who can see/do what); circle filters.
- **app/**: `jest-expo` tests for the confirm screen (no Yes before read-back finishes, practice PIN absent in cashfree mode) and the voice loop adapter.
- **Phone checks** per phase: written as short checklists in the progress log.
- **Elder testing** (Phase 9): 3–5 people, tasks: pay a bill, check last month's total, send a voice note, stop all payments. Record time, help needed, errors, comments.

---

## 16. Things the user must do (Claude cannot)
- Create accounts: Expo, Cashfree (sandbox PG + BBPS), Render, Neon (if used), voice providers, SMS provider. Accept their terms. Put keys in `.env` and Render's environment page.
- Run `eas login` and approve builds.
- Install APKs on the phone.
- Recruit and run elder test sessions.
- Approve any new npm package not listed in section 6 or section 1.

---

## 17. Open questions (answer when reached)
1. Companion name (placeholder "Saathi").
2. Final voice providers after the listening test (Phase 8).
3. Limits: default daily limit, scam-question threshold (₹5,000), approver threshold, cooling-off (24 h): confirm with the user in Phase 7.
4. Finale date and judging format, to size the phases.
5. Whether to keep the web demo after the app reaches parity.

---

## Progress log
(Add one short entry per finished phase: date, what works, what was tested on the phone, known issues.)

### 2026-12-11: Phase 0 (most) and Phase 1–2 server core, untested
Written without running anything (user asked for code only, no tests, to save tokens).
- `nlu.js`, `strings.js`, `billers.js` moved to `shared/`; web demo, server and tests import from there; server serves `/shared/`. Dockerfile on Node 22, copies `shared/`, installs `pg`, runs migrations on start.
- Postgres: `docker-compose.yml` adds `postgres`; `server/db/` pool, migration runner (`npm run migrate`), `001_init.sql`, Postgres rate limits.
- `server/http/` router, JSON helpers, errors, auth middleware; `server/routes.js` wired into `server.js` for `/api/auth/*`, `/api/me*`, `/api/billers`, `/api/bills*`, `/api/orders*`, `/api/demo/orders/:id/complete`, `/api/history`, `/api/safety*`.
- OTP (dev provider, test numbers), HMAC access tokens, hashed rotating refresh tokens, devices, hash-chained audit log, AES-GCM for consumer numbers.
- Orders: state machine with `payment_events`, guards from 10.3 (stop-all, latest-fetch amount, server re-check of the yes, limits, approver limit, cooling-off, scam question, new-device hold, idempotency), demo UPI completion, receipts only after `BILL_CONFIRMED`, history.
- Expo app skeleton in `app/` (config, EAS profiles, metro watching `../shared`, UPI `<queries>` plugin, theme, API client, "Connected" check screen).
Not done yet: dialogue extraction into `shared/dialogue.js` (Phase 0 step 3), line ids in `strings.js`, `state.*` strings referenced by `server/payments/state.js`, server folder reorganisation of existing `limits.js`/`scope.js`, all tests for new code, every app screen after the check screen.
Known: `npm install` is now needed before `npm start`/`npm test` because `server/routes.js` loads `pg`.

### 2026-12-11 (later): dialogue, app screens, family, scheduler, circle, media, untested
Still written without running anything.
- `shared/dialogue.js`: pure state machine ported from `handle()`/`onHeard()` (events heard/tap/silence/bill/paid/lang; effects fetchBill, createOrder, familyAlert, repeatLast; `needsAi`, `lineText`). Payment goes to `createOrder` instead of a PIN state. The web demo still uses its own `app.js` (not yet switched to the adapter).
- `shared/strings.js`: `aiReply`, `checkingBill`, `billUnavailable` and `state.*` lines in four languages (needs native-speaker review).
- App screens: language, phone, otp, name+mode; tabs Home (typed stand-in for the mic using `shared/dialogue.js`), Pay list, bill confirm with scam question, UPI waiting with practice buttons, receipt, Money history, Family (invite QR, accept, confirm, remove), Circle (check-in, join by code with preview, feed with reactions/report), Safety (stop all).
- Server: family links/invites/roles/payees (24 h cooling-off), second approvals, "ask to pay", notifications (log push), scheduler (9:00 IST reminders, 20:00 missed check-in, order expiry, purge) with advisory locks, circles (organisers from `ORGANISER_PHONES` until an admin page exists, QR token + 8-digit code, text filter for rule 13), media upload/read with membership check.
Not done: Cashfree PG/BBPS providers and webhooks (need current docs: Verify), voice loop with `expo-audio`/STT/TTS, voice catalog and packs, recharge plans, family send-money flow screens, complaints, unlock screen, FLAG_SECURE, app lock, games, tests for all new code, web demo adapter.
App packages used so far: expo-router, expo-secure-store, zustand, react-native-qrcode-svg + react-native-svg (all in section 6).

### 2026-12-11 (checks)
- `npm test`: 375/375 pass (moved the `{text}` AI-reply line out of `strings.js`; it is spoken as the checked AI text).
- Postgres in Docker, `001_init.sql` applied. API run-through on the laptop passed: OTP sign-in with a test number, demo bills seeded, fetch, no-consent / wrong amount / scam question / duplicate refused correctly, practice payment to `BILL_CONFIRMED` with receipt and history, stop-all blocks orders, circle text filter, check-in, invites.
- `npx expo export --platform android` bundles the app (1,469 modules), so imports including `../shared` resolve. No TypeScript type-check yet (`typescript` not installed; needs approval).
- `.env` created locally with generated `APP_SECRET`/`DATA_KEY` (not committed). `npm start`/`npm run migrate` read `.env`. Compose now always uses the internal Postgres URL.

### 2026-12-11 (round 3)
- Tests: `tests/dialogue.test.js` (17) and `tests/server.test.js` (rules 1, 2, 13–18, 20, idempotency, state machine, tokens, family permissions, recharge, family send, complaints, webhook signature and replay, audit chain) against `DATABASE_URL_TEST`. `npm test`: 414/414 pass.
- Server: recharge plans (demo), family send with `SENT_UNVERIFIED` → member confirms, complaints, approver notifications, Expo push provider (`PUSH_PROVIDER=expo`), Cashfree PG provider (create order, Order Pay UPI `link` → `data.payload.default`, Get Order polling every minute, signed webhook with amount/currency match and replay protection), `/api/stt` accepts m4a from the phone (`mime: 'audio/mp4'`, Gemini only).
- App: voice loop on Home (tap mic → expo-audio m4a → `/api/stt` → `shared/dialogue.js` → `/api/tts` or phone voice), recharge, send to family, requests to pay, second approval, safety (limits, unlock with fingerprint + code, lessons, complaints, sign out), notifications and helper home, fingerprint before paying, push registration.
- Docs checked for: Expo audio, file system, push sending/setup, local authentication; Cashfree PG orders, Order Pay, Get Order, webhooks.
Still open (Verify or user action):
- Cashfree webhook signing string: samples sign `timestamp + rawBody`, one page shows `timestamp.rawBody`; both accepted. Confirm with a real sandbox webhook.
- Cashfree Order Pay needs the S2S flag enabled by Cashfree support. Sandbox UPI intent on a real phone is not documented.
- Gemini accepting `audio/mp4` (m4a) for speech-to-text: test on the phone.
- Cashfree BBPS provider (bills stay on the demo provider), voice catalog/packs and provider listening test (Phase 8), FLAG_SECURE, games, hidden developer menu, web demo switched to `shared/dialogue.js`, accessibility pass, elder testing.
- Push on Android needs Firebase: `app/google-services.json` and an FCM V1 key uploaded with `eas credentials`.
- App packages added: expo-audio, expo-file-system, expo-speech, expo-notifications, expo-local-authentication (all in section 6). Installed with `--legacy-peer-deps` because of a react-dom peer conflict.
- Cashfree BBPS (docs read 2026-12-11, not built): base `https://sandbox.cashfree.com` / `https://api.cashfree.com`, paths under `/bbps/cou/v1/` (billers/categories, billers/info, billers/request/bill-fetch + billers/response/bill-fetch polling by `ref_id`, billers/request/bill-payment + billers/response/bill-payment polling by `transaction_ref_id`), headers `x-client-id`, `x-client-secret`, `x-api-version` (2025-01-01; 2026-01-01 for some responses). Needs: onboarding as an Agent Institution via the Cashfree account manager (sandbox agent ids exist), a funding model (prefunded wallet or postfunding escrow), a PG order with a `bbps` block whose `cf_payment_id` goes into `head.pg_reference_id`. Webhooks: hex HMAC-SHA256 of `timestamp + "." + rawBody`, dedupe on `webhook_id`; the HMAC key is not named in the docs. Before coding: read the bill-fetch request/response, biller info, Create Order `bbps` block and error-code pages, and ask Cashfree which key signs BBPS webhooks.

### 2026-12-12: first run on a phone, and the new look
- Phone: development APK built with EAS; the app loads on the user's Android phone over their hotspot (college Wi-Fi blocks phone-to-laptop traffic). Start with `npm start` and `node scripts/start-app.js` (offline mode, finds the laptop's address itself). Sign-in and payment on the phone: not confirmed yet.
- Look: the web version's maroon/cream palette, serif type, logo, line icons and "speak" word wall, in `app/src/theme`, `components/brand.tsx` and `components/ui.tsx`. All screens restyled, no emoji. System serif/sans fonts are used, so no font package.
- All screen text and server messages in four languages in `shared/screens.js`; `tests/screens.test.js` fails when a screen line is missing a translation. Needs native-speaker review.
- Behaviour: bill and recharge amounts are spoken on the confirm screen; unusual bills need a second yes (rule 6) in the app; one shared payment step (`components/pay.tsx`); rotated refresh tokens are saved, so people are not signed out after the first refresh.
- Screens were checked in a browser copy with sample data at phone size, not on the phone.
- Known: signing in again on the same phone counts as a new phone (24 h hold). App icon and splash still need images and a new APK.

### 2026-12-12 (voice)
- `server/voice/sarvam.js`: Sarvam listening (saaras:v4) and speaking (bulbul:v3 default; `SARVAM_TTS_MODEL`, `SARVAM_SPEAKER`). Order: Sarvam, then Gemini, then Wispr; `STT_PROVIDER` / `TTS_PROVIDER` (sarvam or gemini) choose which goes first. Docs read 2026-12-12; tests in `tests/sarvam.test.js` use a fake service.
- Not compared yet: the Sarvam account has no credits (HTTP 402). Gemini understands the phone's m4a but took 13 to 40+ s per short clip on 2026-12-12, so the last listening engine now gets 30 s.
- Before real users: set Sarvam data retention to none and turn off training (docs: data is kept until the owner sets a period).
- Phone speech recognition: `expo-speech-recognition` 58.x (`app/src/voice/phone-ear.ts`) listens first; if the phone cannot do that language, the mic records and the server listens. Needs the APK built on or after 2026-12-12; older APKs go straight to the server. The README does not list Hindi, Tamil or Bengali, so check each on real phones. Audio may go to Google's speech service unless on-device recognition is required.
- App icon from `public/logo.svg` in `app/assets/`.

### 2026-12-12 (hands-free talking, after the first spoken test on the phone)
- One tap starts a conversation: `app/src/voice/use-talk.ts` (speak, listen, interrupt), `components/confirm-talk.ts` (amount read-back and yes/no through `shared/dialogue.js`), Home loops the same way. The scam question listens too. Two silences end it. The person's own words are sent as the consent text.
- `GET /api/pay/ready` is checked before the fingerprint; a blocked account gets its own screen. Migration 003: a per-phone secret, so signing in again on the same phone is not a new phone (rule 18).
- Faster voice: lines are saved on the server (`voice_cache`) and on the phone, likely lines are fetched ahead, and after 1.5 s the phone's own voice speaks instead. Gemini's free plan allows 10 spoken lines a day (HTTP 429 after that), so local testing uses `TTS_PROVIDER=device`: the phone's own voice.
- Confirmed on the phone in English: one tap through to the practice payment for the electricity bill. Still to try on the phone: the unusual-bill second yes, Hindi, Tamil and Bengali.
- In development builds the app logs `[talk]` steps (mic opened, ended, error codes), never words.

### 2026-12-13: night build (local branch `night-work`), nothing tried on a phone
One commit per item. No new migration. One new app package, `expo-camera` (section 6).
- **Settings** (`app/src/app/settings.tsx`, from Help and safety): language, voice speed, text size. Used at once and saved; a spoken line shows the new voice speed or language.
- **Family:** choose a role when inviting (`family/invite`), save a UPI ID with the 24-hour wait explained (`family/payee`), ask a helper from the bill screen (`family/ask`), "Did the money arrive?" on the member's Home (`family/received`). New route `GET /api/family/transfers`.
- **Server fixes found on the way:** someone removed from the family can no longer be paid; a helper pays only the amount they saw; one bill cannot be paid twice through two requests; a helper's own payment shows as "Paid by family" and is left out of the elder's monthly total and daily limit; error codes are never shown as text.
- **"How much did I pay this month?"** on Home, in four languages: this or last month, all bills or one kind (`detectPaidQuestion`, the `paidTotal` effect). Only confirmed payments count. Without a month word it is not recognised.
- **Circles:** start a friends circle, QR and 8-digit code, voice notes (`components/voice-note.tsx`): record, hear, send. 60 seconds at most; the server reads the length from the recording.
- **Scanning** (`app/src/app/scan.tsx`): reads only BolPay invites, and joining still needs a yes. `components/scanner.ts` loads the camera only if the APK has it; older APKs show no scan button. The phone's own camera can open an invite too (`+native-intent.ts`).
- **Question of the day** (`shared/quiz.js`): 28 questions and riddles, read aloud, answered by tapping; nothing stored.
- **Accessibility:** text size and the phone's font size are capped together; labels; 56 dp targets; contrast; a screen reader no longer announces text while the microphone is open.
- **Tests:** 447 pass. New `tests/rules.test.js` for rules 3, 7, 9, 10, 11, 12 and 19.
- How it was checked: `npm test`; the Android bundle exports; a type check and a walk through the screens in a web copy outside the repo with sample people (at the largest text size and 390 dp wide: every main screen in Hindi, Tamil and Bengali, most in English; one cut-off tab label found and fixed).
- **Not checked:** anything on a phone. Most of all: recording and playing voice notes, the camera, TalkBack, spoken month questions in Hindi, Tamil and Bengali, invite links opened from the phone's camera.
- **Not built: blocking screenshots (FLAG_SECURE).** Doing it for single screens needs Expo's `expo-screen-capture` (not in section 6) or our own Android code, which could not be compiled here. Recommended: approve the package.
- Known: text filters cannot hear what is said in a voice note; people can report it. All new lines need a native-speaker check.

### 2026-12-13 (morning): the night build's leftovers
- Rule 6 on the server: migration 004 marks unusual bills when they are fetched; `POST /api/orders` refuses them (`second_yes_needed`) unless `consent.first_yes` is also a clear yes. "Last month" is now the last bill with a different due date, so checking a bill twice no longer makes it look usual.
- Circles: leave (`POST /api/circles/:id/leave`, the organiser role passes to whoever joined first), block and unblock (`/api/users/:id/block`, `GET /api/blocks`).
- Home shows family requests and approvals only while they still wait for an answer.
- Checked: 450 tests pass, type check, and a walk through block, unblock, leave and a two-yes gas bill in a web copy. Not tried on a phone.
- Screenshot blocking is written but switched off, in `extras/screenshot-blocking/` (a patch and its README). The user approved keeping it there on 2026-12-13 and will say when to switch it on; it needs the `expo-screen-capture` package and a new APK.

### 2026-12-13: real payments (branch `real-payments`, plan in `TEAM_PLAN.md`)
- **Cashfree, test mode:** bills and recharges open Cashfree's hosted page (`public/checkout.html`), UPI only. No S2S permission needed; `CASHFREE_S2S=true` keeps the direct link. The server asks Cashfree while the person waits and checks the amount; the app can never mark such an order paid. A sandbox payment was confirmed end to end in a browser.
- Live mode refuses sample bills, recharges and family money, so real money is never collected for something BolPay cannot pay.
- **Scan and pay** (`shared/upi-qr.js`, `server/scan`): real UPI codes up to ₹2,000, all existing checks, link built on the server. The payer says what their UPI app showed, so the order is only "sent" until the other side confirms.
- **Get paid** (`server/receive`): a QR for an exact amount that any UPI app can scan. Only the receiver can say it came; that also closes the payer's order.
- Migration 005. No new package and no new APK. 462 tests pass, type check clean, walked through in a web copy.
- **Not checked:** any real UPI app, or anything on a phone. Screenshot blocking (`extras/`) does not cover `/scan-pay` yet.

### 2026-12-13: Kannada, and voice gaps closed
- **Kannada (`kn`)** everywhere: all text in `shared/kn.js`; understanding in `shared/nlu.js` (bills, yes and no, doubt, numbers such as "ನೂರ ತೊಂಬತ್ತೊಂಬತ್ತು", corrections, commands, monthly total); phone speech `kn-IN`, Sarvam and Gemini; the web demo. `tests/kannada.test.js`. Needs a native-speaker check.
- Kannada joins "no" to the verb (ಕಟ್ಟಬೇಡಿ) and uses "do" after any noun (ಮಗನಿಗೆ ಫೋನ್ ಮಾಡಿ, "call my son"), so "do" is a yes only beside words about paying.
- **A phone without a voice for the language** used to stay silent. The app now asks the server for that line (`needed`), and Home and Settings show how to add the voice. A line the server refuses, such as a scanned name, no longer turns its voice off for ten minutes.
- "Scan" and "get paid" open those screens by voice, and the question after the UPI app is spoken and answered by voice.
- Checked with real audio through the server (Gemini): 8 of 8 English phrases and 1 of 1 Kannada phrase understood, about 2 seconds each. Gemini's free voice limit (10 a day) stopped more Kannada audio. A Kannada payment was walked through by typing in a web copy; every main screen fits in Kannada.
- **Not checked:** speaking and listening on a phone in Kannada, Hindi, Tamil or Bengali.

### 2026-12-13: Round 2 (plan in `ROUND_2_IMPLEMENTATION.md`)
- Built: failed and cancelled payments end at once (the Cashfree order is closed first), live circles with unread counts, questions made by members, commands by voice from any screen (`shared/commands.js`, `/api/command`), amounts in each language (`shared/regional.js`), press and hold to convert (`/api/translate`), recharge companies, voice choice (`shared/voices.js`), Malayalam, Marathi and Telugu, and the `Rama` design.
- Rule 18 changed at the user's request: no 24-hour wait on a new phone; family is told instead. `PAYEE_WAIT_MINUTES` shortens the wait for a new family UPI ID.
- `npm run translate` fills `shared/translations.js` with Gemini and refuses lines that mix scripts or lose a placeholder. Payment lines in the three new languages were written by hand. All need native speakers.
- Checked: 481 tests; a walk through commands, live chat, a question, a Kannada bill, press and hold, and a real sandbox cancel in a web copy.
- **Not built:** bills from Cashfree's bill network (D2), choosing a voice during first-time setup, the three new languages on the website. **Not checked:** a phone. Sarvam has no credits and Cashfree recharge is not enabled on the account.
