# Team plan: real QR payments in BolPay

Written 13 December 2026 for a team of four: **Lead** (Prajwal), **Frontend**, **Backend A** and **Backend B**. About 4 hours, with cut lines if time is short.

Where this disagrees with `IMPLEMENTATION.md` about QR codes and UPI links, this file wins.

## 0. Already built (13 December, 9:45 am)

All three features in section 1 now work in code, with tests. **The team's job has changed from building to testing, polishing and the demo.**

- **Cashfree checkout**: a full sandbox payment was made and confirmed. Everyone needs their own test keys in `.env` and `PAYMENT_PROVIDER=cashfree`.
- **Scan and pay**: `/api/scan`, `server/scan/`, `app/src/app/scan-pay.tsx`. **Get paid**: `/api/receive`, `server/receive/`, `app/src/app/get-paid.tsx`. Checked in a web copy with two people.
- Small changes from the contract below: saving your UPI ID is `POST /api/receive/me`; our QR carries its reference in the note (`tn`), not `tr`; both features share migration 005, so **the next free migration is 006**.
- **Not checked yet: anything on a real phone with a real UPI app.** Section 3 is still the first thing to do.

| Person | Now |
|---|---|
| Lead + Backend A | Section 3 test with ₹1, then a full run on two phones |
| Frontend | Walk every new screen on a phone; fix spacing, wording and large text |
| Backend B | Cashfree failure cases (`testfailure@gocash`, closing the page); own keys on a second laptop |

## 1. What we will show

> Kamala points BolPay at a shop's normal UPI QR code.
> BolPay says: "This code is for Ravi Stores. Ten rupees. Shall I pay?"
> She says "haan". Google Pay opens with everything filled in. She types her PIN there.
> **Real money moves.** The shop's phone asks "Did ₹10 arrive?" The shopkeeper taps Yes, and Kamala hears that it reached them.

Three features make that work:

| | Feature | Real money? | How we know it worked |
|---|---|---|---|
| **1** | **Scan and pay**: scan a real UPI QR, hear it, say yes, finish in GPay / PhonePe / Paytm | Yes | The person who was paid confirms |
| **2** | **Get paid**: BolPay shows a real QR with name and amount; *anyone* can scan it with *any* UPI app, even a judge | Yes | The person who was paid confirms |
| **3** | **Gateway checkout** for bills: the real Cashfree payment page in sandbox | No, test money | Automatically, from Cashfree |

**The line that wins judges:** the common scam is "scan this to *receive* money". BolPay says out loud, before every scan payment: "Scanning sends money. You never scan to receive money."

## 2. What UPI will and will not let us do

Read this before coding. It decides the design.

1. **Nobody can skip the UPI app.** The PIN is typed only in GPay, PhonePe or another UPI app. We hand over a link and the person finishes there.
2. **The UPI app does not reliably tell us the result.** Only a payment gateway can. So for features 1 and 2 we say "sent" and never "paid" until the receiver confirms. The order states `SENT_UNVERIFIED` and `RECEIVED_CONFIRMED` already exist for this.
3. **A link to a *personal* UPI ID may be refused.** Developers report GPay and PhonePe declining app-opened payments to personal IDs "for security reasons" ([example](https://github.com/azhar1038/UPI-Plugin-Flutter/issues/42), [another](https://github.com/PatilShreyas/EasyUpiPayment-Android/issues/109)). Shop (merchant) QRs are the intended use. We did not find an official NPCI page that settles it, so **we test first** (section 3).
4. **Scanning a QR with the UPI app's own camera is the normal way to pay**, so feature 2 is the safest real-money demo.
5. **Automatic confirmation of real money needs an approved business account** (KYC) at Cashfree or Razorpay. If someone on the team already has a live one, tell the Lead now. Otherwise the sandbox proves the automatic part.
6. Bills stay sample bills. Real ones need BBPS approval. Say so if a judge asks.

## 3. First 20 minutes: the test that decides everything

Lead and one other person, two phones, ₹1 each, before any feature code is merged. Try with at least two UPI apps.

| Test | GPay | PhonePe | Paytm |
|---|---|---|---|
| A. Shop QR: open its `upi://` link from a web page or app | | | |
| B. Personal QR: open its `upi://` link the same way | | | |
| C. Personal QR *with an amount*, scanned by the UPI app's camera | | | |

- **A works:** feature 1 is the star. Use a shop QR in the demo (a venue stall, or a teammate's business QR).
- **A fails:** feature 2 becomes the star: the judge scans BolPay's QR. Feature 1 still reads the code aloud and warns, then shows the UPI ID to pay by hand.
- **B fails:** expected. Do not demo feature 1 with a personal QR.

Write the results in this table and commit it. Pay only people you know, and keep it to ₹1.

## 4. Who does what

Each person owns files. **If you need a change in someone else's file, ask them.** That is what keeps merges painless.

| Person | Builds | Owns these files |
|---|---|---|
| **Frontend** | Scan-and-pay screens, Get-paid screens, buttons on Home and Pay | `app/src/app/scan.tsx`, `app/src/app/scan-pay/*` (new), `app/src/app/get-paid/*` (new), `app/src/app/pay/upi.tsx`, `app/src/app/(tabs)/*`, `app/src/api/scan.ts` (new), `shared/screens.js` |
| **Backend A** | Reading UPI QRs, scan orders, what BolPay says | `shared/upi-qr.js` (new), `shared/dialogue.js`, `shared/strings.js`, `server/scan/*` (new), `server/payments/orders.js`, `server/payments/state.js`, migration `005_scan.sql`, `tests/scan.test.js` (new) |
| **Backend B** | Get paid, then Cashfree checkout | `server/receive/*` (new), `server/payments/providers/*`, `server/payments/webhooks.js`, `server/checkout/*` (new), migration `006_receive.sql`, `tests/receive.test.js` (new) |
| **Lead** | Section 3 test, phones, reviewing and merging, demo script | `server/routes.js`, `package.json`, `.env.example`, all `.md` files |

`server/routes.js` has one owner because everyone needs it. Backend A and B each export their handlers, and the Lead adds the routes in the first hour.

## 5. The contract

Agree on this **before** anyone codes. Frontend builds against pretend answers in exactly this shape, so nobody waits for anybody. Money is always whole paise. All calls need sign-in.

**Backend A: scan and pay**

```
POST /api/scan            { "text": "upi://pay?pa=ravi@okbank&pn=Ravi%20Stores&am=10" }
 200 { "scanId": "12", "name": "Ravi Stores", "vpa": "ra***@okbank", "amountPaise": 1000,
       "amountFixed": true, "merchant": true, "firstTime": true }
 400 not_upi        "This is not a UPI payment code."
 400 bad_code       "This code does not look right. Please do not pay it."
 403 above_limit    "This is above the limit for scanned codes."

POST /api/orders          { "kind": "scan", "scan_id": "12", "amount_paise": 1000, "idempotency_key", "consent" }
 201 { "id": "40", "state": "APPROVED" }        same answers and errors as today

POST /api/orders/40/upi
 200 { "intentLink": "upi://pay?...", "practice": false }

POST /api/orders/40/returned   { "answer": "sent" | "failed" | "unsure" }
 200 { "state": "SENT_UNVERIFIED" | "UPI_FAILED" | "UPI_PENDING" }
```

**Backend B: get paid**

```
PUT  /api/receive/me      { "vpa": "ravi@okbank", "name": "Ravi Stores" }        200 { "vpa": "ra***@okbank", "name" }
GET  /api/receive/me      200 { "vpa": null | "ra***@okbank", "name" }
POST /api/receive         { "amount_paise": 1000, "note": "Tea" }
 201 { "id": "7", "qrText": "upi://pay?pa=...&pn=...&am=10.00&cu=INR&tr=BP7X...", "expiresAt": "..." }
GET  /api/receive/7       200 { "state": "waiting" | "sent" | "received" | "not_received" | "expired", "amountPaise", "from": null | "Kamala" }
POST /api/receive/7/answer   { "received": true | false }                         200 { "state" }
```

**Backend A calls Backend B** in two places. B adds these as empty functions in the first 15 minutes, so A can import them:

```js
// server/receive/receive.js
export async function matchScan(c, { ref, vpa, amountPaise }) {}  // is this one of our own QRs? returns a receive id or null
export async function markSent(c, receiveId, orderId) {}          // the payer says it went; the receiver's phone now asks
```

When the receiver answers, B moves the linked order to `RECEIVED_CONFIRMED` or `DISPUTED` with `transition()`. Both phones check every 3 seconds.

## 6. The work

### Backend A: scan and pay
1. `shared/upi-qr.js`: `readUpiQr(text)` returns the parts, or a reason it was refused. Accept only `upi://pay` with a valid `pa`, INR, and ₹1 to ₹2,000. Refuse a repeated field, any other action (such as `mandate`), and codes over 1,000 characters.
2. Migration 005: add `scan` to the allowed order kinds; table `scans` (encrypted link and UPI ID, name, amount, expiry of 10 minutes).
3. `POST /api/scan` and `kind: 'scan'` in `createOrder`. **Keep every existing check:** stop-all, limits, new-phone hold, approver, scam question, the person's own yes.
4. The link is built **on the server only**. Pass the original through unchanged. Add an amount only when the code has none and is not signed (`sign=`). If it is signed and has no amount, the person types it in the UPI app.
5. `POST /api/orders/:id/returned`. "unsure" stays pending and BolPay says not to pay again.
6. Choose the provider by order kind: `scan` and `family` open the UPI link directly; bills and recharges use `PAYMENT_PROVIDER`. (Today, family payments would wrongly go to the shop account if Cashfree were switched on.)
7. New spoken lines in four languages: the read-back ("This code is for {name}. {amt} rupees. Shall I pay?"), the sending warning, "Did your UPI app say the payment was successful?".

### Backend B: get paid, then Cashfree
1. The two empty functions from section 5, then migration 006: `receive_profiles` (encrypted UPI ID) and `receive_requests`.
2. The five `/api/receive` calls. Build the QR text with `URLSearchParams`-style encoding and a fresh random `tr`.
3. Only the receiver may answer. An old or answered request never changes again.
4. **Then Cashfree sandbox.** Our current code needs a special permission (S2S) that Cashfree must switch on. Avoid the wait: create the order as now, then serve a small page at `/checkout/:token` that opens [Cashfree's hosted checkout](https://www.cashfree.com/docs/payments/online/web/redirect). The phone opens that page in its browser. Pay with the [test UPI ID](https://www.cashfree.com/docs/payments/online/resources/sandbox-environment) `testsuccess@gocash`.
5. The result comes from polling, which is already built (`orderStatus`, `pollPending`), so no public web address is needed. Webhooks are a bonus.
6. Cashfree asks for website domains to be allowed. Check early whether sandbox accepts our address.

### Frontend
1. Pretend answers in `app/src/api/scan.ts` with one switch, `MOCK`, so you can start immediately. It must be `false` before your last pull request.
2. **Scan:** the existing scan screen also accepts payment codes. Friends' and family invites keep working. Today it says "BolPay never pays by scanning"; remove that line.
3. **Confirm:** large name and amount, "Scanning sends money", then the spoken question. Reuse `useConfirmTalk` and `usePayment`; they already handle the voice, the fingerprint and the scam question. If the code has no amount, ask for it first. Show "Name written in the code. Check it again in your UPI app", because anyone can print any name.
4. **Coming back from the UPI app:** "Did your UPI app say the payment was successful?" Yes / No / Not sure. Then a waiting screen until the receiver confirms.
5. **Get paid:** save UPI ID once, type an amount, show a big QR (dark on white so every camera reads it), then "Did ₹10 arrive? Check your bank app first."
6. Buttons: **Scan and pay** and **Get paid** on Home and Pay.
7. Every new sentence goes in `shared/screens.js` in all four languages. `npm test` fails if one is missing. Backend people: send Frontend your error messages.

### Lead
1. Section 3 test. 2. Add teammates on GitHub. 3. Add the routes. 4. Merge. 5. Try every merge on a real phone. 6. Write and rehearse the demo.

**No new package and no new APK are needed.** The camera, QR drawing and UPI links are already in the APK built this morning.

## 7. Working together on GitHub

**One time**
1. Lead: GitHub → repo → Settings → Collaborators → add the three teammates.
2. Lead: create the shared branch `real-payments` from `main`. **Nobody pushes to `main`:** every push there redeploys the live website.
3. Everyone: install Node 22 or newer, Git and Docker Desktop, then:

```powershell
git clone https://github.com/Prash-2402/BolPay.git
cd BolPay
git checkout real-payments
npm ci
copy .env.example .env
docker compose up -d postgres
npm run migrate
npm start
```

Frontend also runs `cd app; npm ci`, then from the main folder `node scripts/start-app.js`, and installs the APK on their phone.

In `.env`, everyone sets their own `APP_SECRET` and `DATA_KEY`, and test sign-in numbers in `OTP_TEST_NUMBERS`. **Never commit `.env` or send keys in a group chat.** The Lead hands over the Cashfree sandbox keys in person.

**Every change**

```powershell
git checkout real-payments
git pull
git checkout -b scan-backend
```

Work, run `npm test`, commit, `git push -u origin scan-backend`, and open a pull request **into `real-payments`**. Branch names: `scan-backend`, `receive-backend`, `qr-screens`.

- Small pull requests, at least one an hour. A huge one at the end is how hackathon demos die.
- The Lead merges. After each merge everyone runs `git pull origin real-payments` in their branch.
- Conflict? Call the file's owner over and fix it together. Never "accept mine" blindly.
- Never edit an existing migration. A uses 005, B uses 006, the next free one is 007.

## 8. Timeline

| Time | Frontend | Backend A | Backend B | Lead |
|---|---|---|---|---|
| **0:00 – 0:30** | Set up, APK | Set up | Set up, empty functions | Section 3 test, branch, access |
| **0:30 – 1:30** | Scan and confirm screens (pretend data) | QR reader, `/api/scan`, tests | `/api/receive`, tests | Routes, review |
| **1:30 – 2:00** | **Everyone: join up.** Scan a QR on the phone and reach the UPI app | | | Runs it |
| **2:00 – 3:00** | Coming back, Get paid | `returned`, spoken lines | Link scan to receive, then Cashfree page | ₹1 tests |
| **3:00 – 3:30** | **Everyone: full run on two phones** | | | Decides what is cut |
| **3:30 – 4:00** | Bugs only | Bugs only | Bugs only | Rehearse 3 times, record a backup video, merge to `main` |

**If time is short, cut in this order:** 1. Cashfree checkout. 2. Coming-back polish and languages beyond English and Hindi on a *separate demo branch*. 3. Scan-and-pay to the UPI app (keep reading the code aloud). **Never cut:** Get paid with a real QR, and the spoken warning.

## 9. Safety rules that must have a test

1. Nothing opens a UPI app without the person's own clear yes to the exact name and amount read out.
2. BolPay never says "paid" for a scan payment. It says "sent", then "received" once the receiver confirms.
3. Codes that are broken, not INR, over the limit, or not `upi://pay` are refused.
4. The amount in the link always equals the amount agreed to. Scanning again needs a new yes.
5. The scam question is asked the first time someone is paid, and for large amounts.
6. Stop all payments, limits and the new-phone hold cover scan payments too.
7. UPI IDs are encrypted in the database, never written to logs, and partly hidden in answers.
8. QR codes are still not allowed in circles.

## 10. Demo day

- Two charged phones: Kamala's (BolPay, GPay with a small balance) and the shop's (BolPay, signed in as the shop).
- Use your own hotspot. UPI also needs internet on the paying phone.
- Fixed ₹10. Print the shop QR large as well.
- Do one full payment an hour before. A new phone or a reinstall blocks payments for 24 hours, by design, so do not reinstall.
- Keep a screen recording of a full run, in case the network fails.
- Be straight with judges: "Real UPI payments today. Automatic confirmation runs in Cashfree's sandbox until our business account is approved. Bills are samples until BBPS approval."

## 11. If you use Claude Code

Open it in the repo folder and paste the line for your role:

- **Frontend:** `Read CLAUDE.md and TEAM_PLAN.md. I am Frontend. Build my part of section 6 against the contract in section 5, touching only the files I own in section 4. Start with MOCK on. green`
- **Backend A:** `Read CLAUDE.md and TEAM_PLAN.md. I am Backend A. Build my part of section 6 to the contract in section 5, with the tests in section 9, touching only the files I own in section 4. green`
- **Backend B:** `Read CLAUDE.md and TEAM_PLAN.md. I am Backend B. Build my part of section 6 to the contract in section 5, with tests, touching only the files I own in section 4. Finish /api/receive before Cashfree. green`
