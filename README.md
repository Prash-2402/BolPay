# BolPay

**Pay your bills by speaking.** BolPay is a voice companion that helps older people in India pay household bills in their own language, stay close to family and stay safe from scams.

*Bol* means "speak". You say which bill you want to pay, BolPay reads the exact amount back, and nothing is paid until you clearly say yes.

| Choose a language | Home | Check before paying |
| --- | --- | --- |
| ![Language screen](docs/language.jpg) | ![Home screen with the microphone](docs/home.jpg) | ![Confirm screen warning about a high bill](docs/pay.jpg) |

*Screens shown with sample data.*

> **BolPay is a prototype.** Bills are sample bills, and bill payments are practice payments or Cashfree *test* money. Scan-and-pay and saved shops open the person's own UPI app with real money, unless the site sets `REAL_UPI=off` (recommended for a public demo). See [What works today](#what-works-today).

## Why it exists

Many older people find payment apps hard to use: small text, English labels, menus and forms. Many depend on a child or neighbour to pay for electricity, water, gas and mobile recharges, or they queue at a counter. They are also common targets for payment fraud .

BolPay is built around a conversation instead of a menu:

> **You:** बिजली का बिल भरना है *(I want to pay my electricity bill)*
> **BolPay:** आपका बिल 840 रुपये का है। क्या मैं भर दूँ? *(Your bill is ₹840. Shall I pay it?)*
> **You:** हाँ, भर दो *(Yes, pay it)*

These problems are our starting assumptions. BolPay has not been tested with older people yet; the study we will run, and the measures chosen in advance, are in [docs/USABILITY_STUDY.md](docs/USABILITY_STUDY.md).

## Who it is for

| Person | What BolPay gives them |
| --- | --- |
| **The older person** | One large microphone, large text, spoken amounts and simple yes or no choices |
| **A family helper** | Payment updates, requests to pay a bill, and a second approval for large payments. Only ever with the older person's agreement |

It supports **English, Hindi, Kannada, Tamil, Telugu, Malayalam, Marathi and Bengali**, including mixed speech such as "bijli ka bill".

## What you can do

- **Pay bills** for electricity, water and gas, and recharge a mobile.
- **Hear the amount** before paying. An unusually high bill needs a second yes.
- **See your money:** what you paid this month, receipts and complaints.
- **Scan and pay** real UPI QR codes: BolPay reads out the name and amount, waits for a yes, then opens the person's own UPI app.
- **Get paid** by showing a UPI QR code for an exact amount.
- **Connect family** by QR code or invite code. The older person confirms every link and can remove it at any time.
- **Send money to family**, only to saved people. `PAYEE_WAIT_MINUTES=1440` adds a 24-hour wait for newly saved ones.
- **Ask how much you paid** this month or last month, by voice.
- **Join or start a circle**, such as a senior centre or friends group: a daily "I am fine today" check-in, messages, voice notes and a question of the day. Circles have no money features.
- **Change the language, voice speed and text size** in Settings.
- **Stop all payments** with one button.

## Safety rules

These rules are the core of BolPay. The server checks payments itself and does not rely on the app.

1. **Only your own clear yes approves a payment.** Doubt, delay, "my son will do it", a different amount, or someone on a call pushing you is not a yes. AI can stop a payment but never approve one. The server re-checks the words, and the yes must answer a single-use code the server issued for this phone, this payee or bill and this exact amount, valid for 5 minutes.
2. **You pay exactly the amount you heard.** A changed amount is read out again and needs a new yes.
3. **BolPay never asks for your UPI PIN in the phone app.** With real payments, you type it only in your own UPI app.
4. **It never says "paid" until the payment is confirmed.**
5. **It checks for scams.** Before a first or large bill or family payment it asks, "Is anyone on a call telling you to make this payment?"
6. **A new phone is reported to family at once.** A waiting time before a new phone can pay is enforced by the server when `NEW_DEVICE_WAIT_MINUTES` is set (for example 1440 for 24 hours). It is off by default, because it locked out people who simply changed phones.
7. **A helper can never approve a payment for the older person.** An approver can only add a second yes, or say no.
8. **Before paying, the phone's own lock is asked for**: fingerprint or face, otherwise the phone's PIN or pattern. A phone with no lock at all can still pay, so nobody is locked out, and the server records which check was used.

**What a spoken yes is, and is not.** It is the person's consent, checked by rules. It is not proof of who spoke: that comes from the signed-in phone (sign-in code plus a device key), the phone's lock, and, for real money, the UPI PIN typed in the person's own UPI app.

The full list is in [PRODUCTION_README.md](PRODUCTION_README.md) (section 8) and [IMPLEMENTATION.md](IMPLEMENTATION.md) (section 12).

## What works today

| Area | Status |
| --- | --- |
| The app, on Android and as a website | Built. Sign-in, home, pay, recharge, family, circle, money, safety. Judges use the website |
| Bills and payments | **Sample bills.** Payments are practice, or Cashfree test money with `PAYMENT_PROVIDER=cashfree` and `CASHFREE_ENV=sandbox` |
| Cashfree (sandbox) | Full lifecycle tested against a fake Cashfree: order, checkout, signed webhook, tampered and wrong-amount webhooks refused, retries paid once, lost webhooks found by polling. **Not yet run with a real sandbox account** |
| Scan and pay, saved shops | Real UPI codes open the person's own UPI app (real money). `REAL_UPI=off` makes them practice |
| Real bills through Bharat Connect (BBPS) | Not built. It needs a licensed partner: a payment gateway collects money, it does not pay billers |
| Sign-in codes | `OTP_PROVIDER=screen` shows the code on the page (demo only; refused as soon as any real-money setting is on). No SMS provider yet |
| Listening | The phone's or browser's speech recognition, Sarvam AI and Gemini as server backups. Confirmed on a phone in English; other languages still need testing with native speakers |
| Understanding yes and no | Rules in `shared/nlu.js`, checked by a consent benchmark of 130 answers in 8 languages (see [Tests](#tests)) |
| Speaking | The phone's own voice, or Gemini or Sarvam AI when they have credit |
| Notifications to family phones | Code written. It needs a Firebase setup |
| Translations | All 8 languages, by machine with the payment and safety lines corrected by hand. Waiting for native speakers |
| Testing with older people | Not done yet. [Protocol](docs/USABILITY_STUDY.md) ready |

## How it works

```mermaid
flowchart LR
  Person["Person speaks"] --> App["BolPay Android app"]
  App --> Rules["Shared dialogue and safety rules"]
  App --> Server["BolPay server"]
  Server --> DB[("PostgreSQL")]
  Server --> Voice["Voice: Sarvam AI, Gemini"]
  Server --> Pay["Payments: practice or Cashfree sandbox"]
  Pay -.-> UPI["Person's own UPI app, where the PIN is typed"]
```

- **App:** Expo (React Native) and TypeScript: the Android app, and the same app as a website.
- **Server:** plain Node.js with one package, `pg`.
- **Shared code:** one set of language, dialogue and safety rules in `shared/`. The app uses its dialogue; the old web demo at `/demo` keeps its own copy for now.
- **Web demo:** the original browser version, still served by the same server.

## Run it

### Web demo

You need Docker. No keys are required.

```sh
docker compose up --build
```

Open http://localhost:3000 in Chrome or Edge, choose a language and allow the microphone. Use a **made-up** PIN in the web demo. The live version is at https://bolpay-072y.onrender.com.

### The app as a website

With a database, `/` is the phone app itself, sign-in included. Without one, `/` is the earlier voice demo, which is always at `/demo`.

- After changing anything in `app/` or `shared/`, run `npm run build:web` and commit `public/app`.
- On Render, set `DATABASE_URL`, `APP_SECRET`, `DATA_KEY` and `OTP_PROVIDER=screen`.
- `OTP_PROVIDER=screen` shows the sign-in code on the page, because no SMS is sent. Anyone can then sign in with any number, so use it for a demo only. It is refused when any real-money setting is on (`CASHFREE_ENV=production`, a real bill provider, or live recharge).
- For a public demo, also set `REAL_UPI=off`, so scanning a real code cannot move real money.

### Android app

You need Node 22.9 or newer, Docker, a free [Expo](https://expo.dev) account and an Android phone.

1. Create your settings file. Copy `.env.example` to `.env` and fill in:
   - `APP_SECRET`: a long random value
   - `DATA_KEY`: 32 random bytes in base64
   - `OTP_TEST_NUMBERS`: for example `9999900001:123456`
   - Clear the two placeholder keys (`GEMINI_API_KEY`, `WISPR_API_KEY`) unless you have real ones
2. Install the packages and prepare the database:

   ```sh
   npm install
   docker compose up -d postgres
   npm run migrate
   ```

3. Build the development app once and install the APK on your phone. To use your own Expo account, first change `owner`, `projectId` and the updates URL in `app/app.config.ts`.

   ```sh
   cd app
   npm install
   npx eas-cli login
   npx eas-cli build --profile development --platform android
   ```

4. Start both servers from the project folder, each in its own terminal:

   ```sh
   npm start
   ```
   ```sh
   node scripts/start-app.js
   ```

5. Connect the phone and the laptop to the same Wi-Fi. In **BolPay Dev**, choose **Enter URL manually** and type the address that the second command prints. Some college and office networks block this, so use a phone hotspot there.

### Optional keys

Everything in practice mode works without keys. Keys go only in `.env`, which is never committed.

| Setting | What it turns on |
| --- | --- |
| `SARVAM_API_KEY` | Listening and speaking for Indian languages |
| `GEMINI_API_KEY` | Conversation in the web demo, speaking, and backup listening |
| `CASHFREE_PG_APP_ID`, `CASHFREE_PG_SECRET` | UPI sandbox payments, with `PAYMENT_PROVIDER=cashfree` |

## Tests

```sh
npm test
```

The tests cover understanding speech in eight languages, consent, payment rules, the payment challenge, the new-phone rule, family permissions, webhooks, a full payment lifecycle against a fake Cashfree, and translations. The server tests need `DATABASE_URL_TEST`. They **wipe that database**, so use a separate one. Without it, they are skipped, and the report says so.

```sh
npm run test:report    # runs everything and writes docs/TEST_REPORT.md: executed, passed, failed, skipped, commit, database
npm run bench:consent  # the consent benchmark: false authorisations counted on their own
```

The latest numbers are in [docs/TEST_REPORT.md](docs/TEST_REPORT.md). GitHub runs the same tests with Postgres on every push.

## Project layout

| Path | What is inside |
| --- | --- |
| `app/` | Android app |
| `server/` | API, payments, family, circles, reminders and voice |
| `shared/` | Language understanding, dialogue, translations and practice bills |
| `public/` | Web demo |
| `tests/` | Automated tests |
| `scripts/` | Development helpers |

## Privacy

- API keys stay on the server. BolPay's server does not store or log recordings from the microphone button.
- Customer numbers and family UPI IDs are encrypted in the database.
- Recognising speech may send audio to an outside service: Google through the phone's speech recognition, or Sarvam AI or Gemini through the server. Each follows its own data policy, which must be reviewed before real use.

## What comes next

1. Run the [usability study](docs/USABILITY_STUDY.md) with 8 to 12 older people and publish what we measure.
2. Choose the best voices with native speakers.
3. Run a payment on the real Cashfree sandbox, then real bills through a licensed partner.
4. Pilot with one senior centre or housing group.

BolPay will not offer loans, investments, rewards or ads.

## Documents

- [IMPLEMENTATION.md](IMPLEMENTATION.md): the build plan and progress log
- [PRODUCTION_README.md](PRODUCTION_README.md): product background, safety rules and testing history
- [IMPROVEMENT_PLAN.md](IMPROVEMENT_PLAN.md): what an outside review found and what was changed
- [docs/PITCH_AND_JUDGE_QA.md](docs/PITCH_AND_JUDGE_QA.md): what to demo, and answers to hard questions

## License

[MIT](LICENSE)
