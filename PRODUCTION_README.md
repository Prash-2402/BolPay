# BolPay: production handover

**Read this whole file before changing anything.** It records what BolPay is, what is already built and tested, the rules that keep payments safe, and the plan for turning the hackathon prototype into a production-level product for the finale. A new session should not need any earlier chat.

Status labels used below:
- **Built**: in the code at commit `40fdc96`, and covered by tests or a manual check.
- **Planned**: not built yet.
- **Verify**: a fact, rule or partner detail to confirm from an official source before relying on it.

---

## 1. Quick facts

| Item | Value |
|---|---|
| Product | BolPay, a voice assistant that helps older people pay household bills |
| Code | https://github.com/Prash-2402/BolPay (public, branch `main`) |
| Live demo | https://bolpay-072y.onrender.com (Render, Docker) |
| Last submitted code | Commit `40fdc96` (round 2, submitted by 30 Nov 2026) |
| Languages | English, Hindi, Kannada, Tamil, Bengali |
| Server | Node.js, built-in modules only, no npm packages |
| Front end | Plain HTML, CSS and JavaScript modules, no build step |
| Tests | `npm test`: 375 passing |
| Pitch deck | `BolPay-Pitch-Deck.pdf` in the project folder (not in git) |
| Hackathon theme chosen | Everyday access for all |
| Sponsor | Wispr Flow (a speech-to-text company) |

**Payments, bills, reminders, text messages and family alerts are all simulated today. No real money moves.**

---

## 2. The problem

Many older people in India find payment apps hard to use. They meet menus, forms, small text and English labels. Many depend on their children or neighbours to pay electricity, water, gas and mobile bills, or they queue at counters. Late payments can mean fees or disconnection. Older people are also common targets for payment fraud, so trust matters as much as ease.

Evidence used in the pitch deck (figures come from search summaries of named sources. **Verify each one on the source page before reusing it**):

| Figure | Scope | Source |
|---|---|---|
| 48.9% of people aged 15+ say they can bank online | Everyone 15+, not only older people | Government survey (CMS Telecom, Jan–Mar 2025), via [Business Standard](https://www.business-standard.com/finance/news/upi-usage-15-29-age-group-india-nss-2025-survey-125052901936_1.html) |
| 149 million people aged 60+ in 2022, projected 347 million by 2050 | India, age 60+ | UNFPA, via [CNBC](https://www.cnbc.com/2023/10/02/indias-elderly-population-will-double-and-overtake-children-by-2050.html) |
| ₹7,465 crore lost to cyber fraud in 2023, ₹22,845 crore in 2024 | All reported cyber fraud, all ages | Government reply to Parliament, via [Scroll](https://scroll.in/latest/1084796/indians-lost-rs-22845-crore-to-cyber-fraud-in-2024-a-206-rise-from-previous-year-centre) |
| 25.47 billion UPI payments in October 2026 | All UPI payments | NPCI data, via [Entrepreneur India](https://india.entrepreneur.com/business-news/upi-hits-record-25-47-bn-transactions-in-october-daily-value-crosses-inr-1-l-cr) |

The problems in the deck (confusing steps, hard-to-read screens, depending on others) are **our hypotheses**. They have **not been tested with older people yet**.

---

## 3. Who it is for

- **Main users:** older people who pay household bills but find payment apps difficult, starting with speakers of our four languages.
- **Family helpers:** adult children and carers who set BolPay up and want receipts and alerts, with the older person's consent.
- **Size:** 149 million people aged 60+ (2022) is the upper limit, not a forecast. The real number who need BolPay is smaller and unknown until a pilot.

**Product promise:** *"Their voice, their independence."* An older person says which bill to pay, hears the exact amount and approves it with a clear "yes". Nothing is paid without that.

---

## 4. What is expected at the end of the finale

The finale rules have not been recorded here. **Ask the user for them first.** Until then, assume the round 2 rules still apply, plus a stronger product:

### Round 2 rules (met at `40fdc96`)
- Public GitHub repo with `docker-compose.yml`; `docker compose up --build` starts the app.
- App served on a port in the compose file (we use `3000:3000`) showing the app, not a default page.
- **The app must start and show its main screen with no secret keys and no `.env` file.** Features needing a key show "key not set".
- `.env.example` with placeholder values.
- About 300+ lines of code written during the hackathon (we have about 3,000 including tests).
- Demo video on YouTube, 3 minutes or less, public or unlisted.
- Pitch deck PDF covering: problem and solution, who it is for and how many, what it depends on and what happens if those services get costly or stop, and the launch plan. Judges read the words, not the pictures.
- Optional live link.

### Suggested finale definition of done (confirm with the user)
1. Real accounts: phone sign-in, saved preferences, saved bills, payment history.
2. Family features across devices, with consent.
3. A real payment flow in **sandbox or test mode** with a licensed partner (bill fetch, UPI intent, server-side verification, receipts). Real money only if a partner and the rules allow it.
4. Persistent storage, persistent rate limits and audit logs.
5. Every safety rule in section 8 still enforced and tested.
6. Still starts with `docker compose up --build` and no keys, in demo mode.
7. Tested with at least a few older people, with findings written down.

**Open question for the AI agent and user:** an AI coding assistant (Codex, then Claude) wrote most of the code, and commits list Claude as co-author. Check that the finale rules allow AI-assisted code.

---

## 5. What is built today (Built)

### User journey
1. Landing page (laptop-first, works on phones): "speak" written in many Indian scripts, the BolPay logo, a sample conversation, how it works, trust points, future plans and a demo notice.
2. **Open BolPay** → choose a language → a three-step guide (Speak, Listen, Say yes) → main screen.
3. Main screen: a maroon voice panel with a large mic and the reply text, and a list of upcoming bills with amounts and due dates.
4. The user taps the mic and speaks, for example "Bijli ka bill bharna hai".
5. BolPay confirms the bill type, reads out the amount and due date, and asks to pay.
6. Unusually high bills (gas ₹2,950 vs ₹980 last month) get a warning and a second "yes", and an alert to the family page if a family number is saved.
7. After a clear "yes", a PIN pad appears. **The demo accepts any made-up 4 digits.**
8. A mock payment runs (fails 1 time in 10 on purpose, or always with the test switch). Then a receipt, an optional family receipt, a spoken scam warning ("BolPay never calls you to ask for your PIN") and a **Back to home** button.

### Features
| Area | Built |
|---|---|
| Languages | English, Hindi, Tamil, Bengali; switch by saying the language name, tapping a chip, or speaking another script. Words like "OK" or "recharge" do not switch to English. |
| Bills | Electricity ₹840, water ₹320, gas ₹2,950, mobile recharge ₹10–₹5,000 (all mock, in `public/js/billers.js`) |
| Understanding | Keyword and fuzzy matching, number words in four languages, corrections such as "500 instead of 1000", Tamil and Bengali number endings, doubt and delay detection |
| AI (optional) | Gemini for speech-to-text, conversation and spoken replies, with a Wispr Flow speech-to-text backup (tested only with a simulated service) |
| Voice output | Gemini voice first, then the browser's voice; speech split into short parts so it is never cut off |
| Recovery | Backup buttons after two failed turns; repeat, help, slower and stop commands; payment retry |
| Trust | Exact read-back, voice approval, bill-shock warning, scam warning, family receipts and alerts, PIN masked in logs |
| Accessibility | Large mic and text, high contrast, keyboard focus, screen reader labels, slower speech, reduced motion |
| Family view | `/family` page receives receipts, alerts and reminders **only in the same browser** (BroadcastChannel) |
| Test panel | Type what the user would say, simulate silence, force a payment failure, simulate a reminder call, reset, conversation log |
| Deployment | Docker (Node 20 Alpine, non-root user, health check), Render live link |

### Architecture
```
Browser (public/)                               Node server (server/)
┌───────────────────────────────────┐           ┌────────────────────────────────────┐
│ app.js       dialogue state machine│  fetch   │ server.js  static files, API routes │
│ nlu.js       understanding, numbers│ ───────► │ limits.js  access code, rate limits │
│ assistant.js AI result checks      │          │ scope.js   on-topic AI, allowed     │
│ stt*.js      speech input          │          │            spoken text, clean facts │
│ tts.js       speech output         │          └───────────────┬────────────────────┘
│ strings.js   all text, 4 languages │                          │
│ billers.js   mock bills, mockPay   │                          ▼
│ intro.js     landing and guide     │          Gemini Interactions API, Wispr Flow
│ bus.js, family.js  family view     │
└───────────────────────────────────┘
```

### Files
| Path | Purpose |
|---|---|
| `server/server.js` | Static server, `/healthz`, `/api/config`, `/api/stt`, `/api/assistant`, `/api/tts`, `/api/unlock`, Gemini and Wispr calls, SIGTERM handling |
| `server/limits.js` | Access code with signed 12-hour sessions, per-visitor limit, shared daily cap, wrong-code limit |
| `server/scope.js` | Allowed spoken text, off-topic pause, cleaning of facts sent to AI |
| `public/index.html`, `public/css/styles.css` | Landing page, guide, app screens |
| `public/js/app.js` | Dialogue states and turn loop, rendering, test panel |
| `public/js/nlu.js` | Pure functions: intents, yes/no, numbers, PIN digits, corrections, language detection |
| `public/js/assistant.js` | Calls `/api/assistant`, checks every AI reply before it is spoken |
| `public/js/strings.js` | All user text in four languages, reply variants, `splitSpeech` |
| `public/js/billers.js` | Mock billers, `getBill`, `unusual`, `mockPay` with its guard |
| `public/js/stt.js`, `stt-browser.js`, `stt-wispr.js` | Speech input providers and fallback |
| `public/js/tts.js` | Gemini voice, browser voice, retry after a pause |
| `public/js/intro.js`, `bus.js`, `family.js` | Landing, cross-tab events, family page |
| `tests/*.test.js` | `node --test` suites (375 tests) |

### API routes
| Route | Notes |
|---|---|
| `GET /healthz` | `{"ok":true}` |
| `GET /api/config` | `{wispr, gemini, engine, locked}`; never returns keys |
| `POST /api/stt` | `{audio: base64 WAV, languages, dictionary}` → Gemini first, then Wispr. 1 MB cap. `503 key_not_set` without keys |
| `POST /api/assistant` | `{text, lang, state, facts, history}`. Refuses PIN states. Returns checked `{intent, answer, amount, reply, offTopic}` |
| `POST /api/tts` | `{text, lang}`. Speaks only the app's own lines or checked AI replies. Returns WAV |
| `POST /api/unlock` | `{code}` → HttpOnly, SameSite=Strict session cookie |

### Dialogue states (`app.js`)
`LANG_SELECT, IDLE, ASK_BILL, CONFIRM_INTENT, ASK_AMOUNT, CONFIRM_PAY, SHOCK_CONFIRM, ASK_PIN, PROCESSING, PAY_FAILED, DONE_ASK_MORE, REMINDER`

### Environment variables (`.env.example`; all optional)
| Name | Default | Meaning |
|---|---|---|
| `PORT` | 3000 | Server port (Render sets its own) |
| `GEMINI_API_KEY` | none | Turns on Gemini speech, conversation and voice |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Speech-to-text and conversation model |
| `GEMINI_TTS_MODEL` | `gemini-3.8-flash-lite-tts` | Spoken replies |
| `WISPR_API_KEY`, `WISPR_LANG_MODE` | none, `mixed` | Optional Wispr Flow backup |
| `DEMO_ACCESS_CODE` | none | 12+ characters; AI needs this code (or a link ending `#code=...`) |
| `AI_WITHOUT_CODE` | none | `true` allows AI on Render without a code |
| `AI_REQUESTS_PER_MINUTE` | 30 | Per visitor |
| `AI_DAILY_LIMIT` | 500 | All AI calls for everyone, resets at midnight India time |

On Render (detected by the `RENDER` variable), AI stays off unless a 12+ character code is set or `AI_WITHOUT_CODE=true`. Check the live site's AI settings in Render's Environment page. Never write them, or any access code, in this public repo.

### How to run
```powershell
docker compose up --build
```
Open http://localhost:3000 in Chrome or Edge. Tests: `npm test` (Node 20+). To use Gemini locally, copy `.env.example` to `.env`, add a key, and run the compose command again. Never commit `.env`.

---

## 6. Testing history and what we learned

Testing found real safety bugs, all fixed and covered by tests:
- "500 का कर दो" while approving ₹1,000 counted as **yes to ₹1,000**. Now a new amount is read back and needs a new yes.
- "नहीं, 500 का करो" cancelled instead of changing the amount.
- "1000 रुपये का रिचार्ज" was never sent to AI because the PIN filter mistook 1000 for a PIN.
- Tamil "சரி, ஆனா ரொம்ப அதிகம்" ("okay, but too much") opened the PIN screen. "ஐநூறுக்கு" ("for 500") was not understood.
- "do sau ka recharge kar do" read as ₹202; "do din baad" counted as yes; "जल्दी" matched water.
- English "I'll pay it myself" and "not 500" were risky; now handled.
- Browser speech was cut off by a timer; Gemini voice turned off for the whole session after two errors (now retries after a minute).

Live Gemini checks (typed, small sample): understood 6 of 6 questions in the last check. **Gemini's voice hit a usage limit (HTTP 429) during testing.** Tamil speech-to-text sometimes changed words. Nothing has been tested with older people, real accents, background noise or real phones at scale.

---

## 7. Known limitations (be honest about these)

- All bills, payments, reminders, SMS and family alerts are mock data.
- The PIN pad and spoken PIN are prototype-only. **A real product must never collect a UPI PIN.**
- Family view works only within one browser.
- No accounts, database or persistent history. Rate-limit and daily counts are in memory and reset on restart (Render's free plan sleeps after 15 minutes).
- Without a code on Render, visitors may share one rate limit behind Render's proxy.
- Browser voices differ by device; Tamil and Bengali voices are often missing on Windows.
- Wispr Flow has not been tested with a real key.
- The landing page and app still describe BolPay more generally in places; the deck is focused on older people.
- On the developer's PC, Docker Desktop sometimes crashes with "rename ... sailor-ingest.sock ... file cannot be accessed". Fix: quit Docker, rename `%LOCALAPPDATA%\Docker\run` and `%LOCALAPPDATA%\docker-secrets-engine` with an `.old-<date>` suffix (only if they hold only empty socket files), start Docker again. **Never use "Reset to factory defaults".** This does not affect the app.

---

## 8. Safety rules that must never break

These are the core of the product. Every change must keep them and keep their tests passing.

1. **Only the user's own clear "yes" approves a payment.** AI can stop a payment but can never approve one. The code in `handle()` (`app.js`) decides.
2. **The amount approved is the exact amount read out.** `mockPay` throws if `amountConfirmed !== true` or the amount differs from `confirmedAmount`. Any real payment code needs the same guard on the server.
3. **A changed amount or bill is never a yes.** It is read back and needs a new yes (`changeAmount`, `chooseIntent`).
4. **Doubt, delay, questions and someone else paying are not consent** ("kal", "baad mein", "but", "too much", "I'll pay it myself", "my son will do it", "?").
5. **Refusal wins** when a message has both yes and no words.
6. **Unusual bills need a second yes**, and can alert family.
7. **The PIN is never logged, stored, spoken back or sent to AI.** In production the PIN is entered only in the user's UPI app.
8. **AI replies are checked before they are spoken**: right script, no numbers that are not in the facts, no amounts written in words, no PIN/OTP/password requests, no false "paid" claims, no questions or phone-number requests. Off-topic replies are thrown away.
9. **API keys stay on the server.** The browser never sees them. Never log keys, audio or transcripts.
10. **The app works without AI.** Built-in understanding and browser voices take over.
11. **Never say "paid" until the payment is confirmed** (in production, until the bill partner confirms).
12. **Never say "no money was taken" unless the provider confirms it.** Use "pending" when the result is unknown.

---

## 9. Making it a complete app: feature plan (Planned)

BolPay should cover what people do in apps like Google Pay, but only where it helps older people and can be made safe. Priority: **P0** for the finale, **P1** next, **P2** later, **Avoid** for now.

### Compared with a typical UPI app
| Feature in typical UPI apps | BolPay plan | Priority | Why |
|---|---|---|---|
| Pay bills (electricity, water, gas, broadband, DTH, LPG, insurance, municipal tax) | Real bill fetch through a Bharat Connect partner, by voice | P0 | Core product |
| Mobile and DTH recharge | Operator plan lists read out by voice ("₹199 for 28 days") | P0 | Common monthly task |
| Transaction history | "How much did I pay last month?" answered by voice, plus a simple list | P0 | Trust and memory support |
| Receipts | Saved receipts, PDF download, share with family | P0 | Proof of payment |
| Bill reminders | Real reminders before due dates (push, SMS, WhatsApp or a voice call) | P0 | Avoid late fees |
| Pay through UPI | Open the user's own UPI app (Google Pay, PhonePe, BHIM) with the amount filled in; PIN entered there | P0 | Safe, standard way to pay |
| Multiple bank accounts, balance check | Done inside the user's UPI app, not BolPay | Avoid | Needs PIN and bank access |
| Scan QR to pay a shop | Later: read out the merchant name and amount before paying | P2 | Useful but new fraud surface |
| Send money to contacts | Only to saved, trusted family contacts, with a cooling-off period and limits | P2 | High scam risk for older people |
| Request money / collect requests | Do not support | Avoid | Common scam method |
| UPI AutoPay (mandates) | Later, with a monthly cap, voice summary and easy cancel | P2 | Convenient but must be clear |
| UPI Lite, tap to pay, cards | Not needed | Avoid | Not our users' problem |
| Rewards, cashback, scratch cards | Do not add | Avoid | Distracting and confusing |
| Loans, gold, investments | Do not add | Avoid | Not appropriate; regulated |
| Offers and ads | Do not add | Avoid | Trust |
| Help and complaints | Voice help, raise a complaint for a failed bill payment, track refunds | P1 | Support for failures |

### Accounts and profile (P0)
- Phone-number sign-in with a one-time code. Indian SMS needs DLT registration (**Verify**). Do not let BolPay read or ask for codes by voice.
- Optional app lock using device biometrics or passkeys (WebAuthn).
- Profile: language, voice speed, text size, family contacts, saved bills.
- Sign-out, account deletion and data export.

### Family and care features (P0/P1)
- Invite a family helper by phone number. **The older person must agree**, and can remove the helper at any time.
- Roles: *viewer* (receipts and alerts), *helper* (can set up saved bills and reminders), *approver* (optional: a second approval for payments above a limit).
- Receipts, alerts, failed payments and reminders delivered across devices (server-sent events or WebSocket, plus push or WhatsApp).
- Helper can set things up remotely, but **can never approve a payment on the older person's behalf** unless a regulated delegation feature allows it (explore NPCI UPI Circle; **Verify** current rules and limits).

### Extra protection for older people (P0/P1)
- Before a first payment to a new biller, or a large one, ask: *"Is anyone on a call telling you to make this payment?"* If yes, pause and alert family.
- Daily and per-payment limits set by the user (and optionally by a helper, with consent).
- Cooling-off period for new billers and new payees.
- Read out the biller or payee name from the partner, not from user input.
- One-tap or spoken "Stop all payments" that locks the account until the user unlocks it.
- Plain-language activity log: "Today you paid ₹840 for electricity."
- Verified-biller badges from the bill partner.
- Repeated scam warnings: BolPay never calls, never asks for PIN or OTP.

### Accessibility (P0)
- Large text option, high contrast, simple mode with fewer choices.
- Works with screen readers; every voice step also visible as text.
- Voice speed, repeat, help, and "speak slower" by voice.
- Assisted mode: a helper sitting with the user can see each step.
- Test with older users with low vision, hearing loss and tremors.

### Channels (P1/P2)
- Installable web app (PWA) first; Android app later via a Trusted Web Activity (Bubblewrap needs a live HTTPS site and Digital Asset Links) or a native app.
- Voice call channel for feature phones (explore UPI 123Pay and NPCI Hello! UPI; **Verify** current support and languages).
- WhatsApp reminders and receipts through an approved business provider.

### Operations (P1)
- Admin dashboard: payment states, failures, refunds, complaints (no PINs, no audio).
- Monitoring, error alerts and uptime checks.
- Support flow and incident runbook.

---

## 10. Real payments: secure design (Planned)

**BolPay never holds money and never collects the UPI PIN.** Licensed partners do the regulated work. Exact steps depend on the partner; follow their current documents.

### Partners to evaluate (**Verify** eligibility, sandbox access, fees, allowed payment methods)
- Bills: a Bharat Connect (BBPS) partner. Examples seen in research: [Cashfree BBPS](https://www.cashfree.com/docs/api-reference/other-apis/bbps-cou/overview), [PayU Connect agent API](https://docs.payu.in/docs/connect-agent-api-integration). RBI calls the customer-facing role an *Agent Institution* ([RBI master direction](https://www.rbi.org.in/SCRIPTs/BS_ViewMasDirections.aspx?id=12616), [Bharat Connect](https://www.npci.org.in/who-we-are/group-companies/npci-bharat-billpay-ltd/bharat-Connect-overview)).
- UPI collection: a payment provider with UPI Intent, such as [Razorpay](https://razorpay.com/docs/payments/payment-gateway/s2s-integration/payment-methods/upi/intent.md) or [Juspay](https://docs.juspay.io/api-reference/docs/express-checkout/upi-intent).
- For the finale, use **sandbox or test mode** unless a partner has approved live payments.

### Flow
1. **Fetch the bill** from the bill partner (amount, due date, biller name, customer name).
2. **Read it out** and get a clear voice "yes" (all section 8 rules).
3. **Create an order on the server** with a unique ID and an idempotency key. Re-fetch the bill; if the amount changed, read it out again. Never trust an amount sent by the browser.
4. **Open the UPI app** using the link the payment provider returns, for example:
   `upi://pay?pa=MERCHANT_UPI_ID&pn=MERCHANT_NAME&mc=CODE&tr=ORDER_ID&am=840.00&cu=INR&tn=Electricity%20bill`
   Use the provider's exact link; do not build or edit it in the browser. Show an "Open UPI app" button after voice approval. Android can show an app chooser; on iPhone each app needs its own scheme ([Google Pay Android guide](https://developers.google.com/pay/india/api/android/in-app-payments), [iOS guide](https://developers.google.com/pay/india/api/ios/in-app-payments)).
5. **The user enters the PIN in their UPI app.** Remove BolPay's PIN pad.
6. **Verify on the server**: check the signed webhook, or poll the provider's status API. Returning from the UPI app proves nothing.
7. **Pay the biller** through the bill partner, then wait for its confirmation.
8. **Receipt and family notice** only after the bill partner confirms.

### Payment states (store every change in an append-only event table)
`CREATED → AWAITING_APPROVAL → APPROVED → UPI_PENDING → UPI_PAID → BILL_PENDING → BILL_CONFIRMED`
with exits `UPI_FAILED`, `EXPIRED`, `BILL_FAILED → REFUND_PENDING → REFUNDED`.

| State | What the user hears |
|---|---|
| UPI pending | "Still checking. Please don't pay again." |
| UPI failed | "The payment did not go through." (only say no money was taken if confirmed) |
| Paid, bill pending | "Your money was received; the bill is not confirmed yet." |
| Bill failed | "The bill payment failed. A refund has been started." plus a reference |
| Bill confirmed | "Your bill is paid." plus receipt |

### Must-haves
- Idempotency on order creation and webhooks; ignore duplicate notifications.
- Match order ID, amount and currency on every webhook.
- Daily reconciliation against provider and bill partner reports.
- Refund and complaint handling with reference numbers.
- Limits per payment and per day; new-biller cooling-off.

---

## 11. Security, privacy and compliance (Planned)

| Area | Requirement |
|---|---|
| Secrets | Keys only in environment variables or a secret manager; rotate; never in git, logs or the browser |
| Transport | HTTPS only; HSTS; secure, HttpOnly, SameSite cookies |
| Web security | Content Security Policy, no inline scripts where possible, CSRF protection (keep the `Sec-Fetch-Site` check), input size limits, path traversal checks (already present) |
| Auth | OTP with rate limits and lockouts; short sessions; device binding; optional passkeys |
| Rate limits | Move from memory to a database or Redis so restarts do not reset them |
| Data | Store the minimum: no audio, no PIN, no full transcripts by default; encrypt sensitive columns; retention limits; deletion on request |
| Logging | Structured logs without personal data, keys, audio or PINs; tamper-evident audit log of payment events and family-permission changes |
| Privacy law | Follow India's Digital Personal Data Protection Act 2023: clear consent for voice and family sharing, purpose limits, user rights (**Verify** current rules) |
| Payment rules | Follow RBI and NPCI rules through the partners; payment data storage in India (**Verify**); partner security reviews |
| AI | Keep server-side checks on every AI reply; keep AI away from approval; set provider spend caps; choose provider terms suitable for customer data |
| Threats to design for | Phone scammers coaching the user, fake billers, account takeover, SIM swap, a helper misusing access, prompt injection through speech, replayed webhooks, double payments |
| Testing | Unit tests for every safety rule, tests for each payment state, webhook replay tests, accessibility checks, a security review before real money |

---

## 12. Technical decisions to make first (ask the user)

1. **Finale rules and deadline** (do they still require Docker with no keys? Is AI-assisted code allowed?).
2. **Dependencies:** `CLAUDE.md` says "Do not add npm dependencies or a frontend build step." A production database, OTP or partner SDK may need packages. Options:
   - Keep zero dependencies: use Node's built-in `node:sqlite` (needs a newer Node than the Dockerfile's Node 20; **Verify** the Node version where it is stable) and plain `fetch` for partner APIs.
   - Or change the rule and add a small, audited set of packages (for example a PostgreSQL driver).
   **Do not change this rule without the user's approval.**
3. **Database:** SQLite file in a Docker volume (simple) or PostgreSQL (hosted). Render's free disk is not persistent (**Verify**).
4. **Hosting:** Render paid plan (no sleeping), or another host with HTTPS and a persistent database.
5. **Partners:** which bill and UPI partners give sandbox access in time.
6. **Messaging:** SMS/OTP provider (DLT), WhatsApp provider, push notifications.
7. **AI budget:** Gemini limits and spend cap; keep Wispr Flow as backup if a key arrives.

### Suggested data model
`users`, `devices`, `sessions`, `profiles` (language, voice speed, text size), `family_links` (role, consent time, revoked time), `billers`, `saved_bills`, `bill_fetches`, `orders`, `payment_events` (append-only), `receipts`, `reminders`, `notifications`, `consents`, `audit_log`, `complaints`.

### Suggested build order for the finale
1. Database, accounts (OTP), profiles, saved bills, history, real receipts. Keep a **demo mode** that works with no keys.
2. Family links with consent; cross-device receipts and alerts.
3. Reminders (scheduler) and notifications.
4. Sandbox bill fetch and UPI intent payment with webhooks and the state machine. Remove the PIN pad from the real flow (keep it only in demo mode, clearly labelled).
5. Extra protection features (scam question, limits, stop-all-payments).
6. PWA install, accessibility pass, test with older people, update the deck and README.

---

## 13. Launch plan (from the pitch deck)

1. **First users:** parents, grandparents and neighbours try the demo with help; learn what is difficult; demo payments only.
2. **Local pilot:** one senior centre, housing group or charity; small guided sessions.
3. **Family growth:** children and carers set BolPay up and invite other families; short video guides in local languages.
4. **Partner growth:** real payments with approved partners and low limits; reach through banks and utilities; add places and languages step by step.

Grow only if older people can pay safely without help and come back. Metrics: bills completed without help, whether users can explain the amount, wrong bills or amounts, repeat use next month. No pilot or partnership exists yet.

Business ideas (untested): free for older people; partner fees or commission where allowed; banks, utilities or senior-care groups paying to offer BolPay.

---

## 14. Working rules for the next session

- Read this file and `README.md` first. Then run `npm test` and `docker compose up --build` to confirm the baseline.
- Follow `CLAUDE.md`: keys only in `.env` (never committed), no new npm packages or front-end build step without the user's approval, run `npm test`.
- Keep the app starting with no keys and no `.env`.
- Keep every rule in section 8. Add a test for every new safety case.
- Use plain language in the app in all four languages; never put meaning in colour alone.
- Commit only when the user asks. Use the GitHub no-reply email for commits (the repo is public). Never commit `.env`, keys, or the user's personal email.
- Before deploying, test on a real phone with a real voice, and test Docker from a fresh clone.
- Mark anything not yet verified as such when explaining it to the user.
