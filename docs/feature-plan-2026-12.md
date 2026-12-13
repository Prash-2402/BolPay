# Plan: six integration features + pension finder (draft for review)

Source: `BolPay_Feature_Integration_README.md` (user, Dec 2026) plus the user's pension request.
Status: **plan only.** No code until the user says "green" (CLAUDE.md) and answers the decisions below.
Not committed: the README asks for review before any commit.

## Progress (2026-12-13)

- Done: Check balance (B), pension and scheme finder, family requests (A: decline, take back, 7-day expiry, status on both sides),
  saved shops (E: scan, save, pay by tap, rename/remove), Get Paid QR (D: UPI ID kept on the phone, optional amount, share link).
- Also done: voice "pay my grocery shop 200" opens that shop with the amount filled in.
- Also done: "Pay for family" without being asked (helpers and approvers only); the elder is told after it is paid.
- Not done: Save QR as an image (needs a package);
  news headlines (C: needs a licensed source); email receipts (F: needs an email provider and key).

## What the code has today (inspected)

| Area | Exists | Notes |
|---|---|---|
| Pay | `pay/[billId]`, `pay/recharge`, `pay/upi`, `pay/receipt` | Bills and recharge only; payment via the user's own UPI app (PIN there). No "Get Paid", no QR. |
| Family | `ask`, `requests`, `approve`, `send`, `payee`, `received`, `invite` | "Ask a helper to pay" already exists and is tested (one request, amount locked, never paid twice). |
| Money | `(tabs)/money` | History only. |
| Circle | `(tabs)/circle`, `circle/*` | Voice notes, quiz. No news. |
| Receipts | `receipts` table, created only after the biller confirms (rule 20) | **No email sending anywhere** in the server. |
| Languages | Hindi, Tamil, Bengali, English | Kannada, Malayalam, Marathi, Telugu are **not** installed, so the plan covers the four. |
| Packages | No QR drawing, no camera | Both features 1 and 4 need new app packages (ask first, CLAUDE.md). |

## Conflicts with decisions already in PRODUCTION_README.md (need the user's call)

1. **Balance check (feature 6)** is marked *Avoid: done inside the user's UPI app*. Cashfree gives no access to a
   person's bank balance. Proposal: a **Check balance** button that explains this and opens the person's own
   UPI app, where the balance is shown after their PIN. No number is ever shown in BolPay.
2. **Scan QR to pay a shop (feature 4)** is marked *P2: new fraud surface*. Proposal: allow it with guards:
   read out the payee name from the QR, show the masked UPI ID large, warn when a saved shop's UPI ID changes,
   per-payment and daily limits, scam question first time, and the PIN only in the UPI app.
3. **Get Paid QR (feature 1)** is not a collect request (the payer starts it), so it does not break the
   *no collect requests* rule. But BolPay cannot verify that a typed UPI ID belongs to the user without a
   verification product (for example Cashfree's VPA verification, a separate paid product). Proposal: the
   user enters their UPI ID, BolPay checks the format and shows the account name **only if** a verification
   provider is configured; otherwise it labels the QR "Not verified by BolPay".

## Feature plans (in build order)

**A. Family: request a bill / pay for family (feature 2).** Extend the existing ask-a-helper flow rather than
add a new table: add `declined`, `expired` and `cancelled` states, a "Pay for family" entry, notifications with
Review & Pay / Decline, and status for both sides. Server-side membership checks already exist; add tests for
non-members, decline, expiry and double taps.

**B. Money: Check balance (feature 6)**, as in conflict 1. Small; no new provider.

**C. Circle: Today's headlines (feature 5).** Server fetches a licensed feed every 30 minutes, caches it,
and serves headline, publisher, IST time and link; text-only cards; "Last updated"; offline shows the cache
marked as older. Read-aloud uses the existing voice. **Needs the user to pick a source whose terms allow
display** (to check: PIB press releases RSS, DD News / AIR News feeds, or a paid licensed news API with a key).
No translation of headlines unless the source provides it.

**D. Get Paid QR (feature 1)**, as in conflict 3. Needs a QR-drawing package (for example
`react-native-qrcode-svg`, which works on top of the existing `react-native-svg`). Static QR
`upi://pay?pa=…&pn=…`, optional amount to make it amount-specific; Share and Save use existing Expo sharing if
present, otherwise a new package. Payment status is never inferred from the QR.

**E. Saved merchants (feature 4)**, as in conflict 2. Needs a camera package (`expo-camera`). Parse and validate
`upi://pay` payloads (scheme, `pa` format, reject unknown schemes); store per user on the server, encrypted
like consumer numbers (`DATA_KEY`). Voice: "pay my grocery shop" resolves a nickname, asks which one if
several match, reads the name and amount back, waits for a yes, then the normal UPI handoff.

**F. Email receipts for family payments (feature 3).** BolPay sends no email today, and Cashfree only emails
the customer on orders it collects itself. Needs an **email provider and key** (for example Amazon SES,
Postmark or Resend), the payer's email address (BolPay does not collect one now), and consent settings.
Sent once per receipt row (idempotent on `receipts.order_id`).

## Pension and scheme finder (new)

**What it does:** the person answers a few questions (age, state, gender, rough yearly income, BPL or
Antyodaya card yes/no, widow or disability yes/no, worked in the unorganised sector yes/no), BolPay lists
the government schemes they may be eligible for, why, and a button that opens the **official** application page.

**How the scheme list is kept (proposal):**
- A curated list in the code, each scheme with its eligibility rules, its official source page and the date it
  was last checked. Central schemes first, for example: Indira Gandhi National Old Age Pension (NSAP), widow
  and disability pensions under NSAP, Atal Pension Yojana, PM Shram Yogi Maan-dhan, Senior Citizens' Savings
  Scheme, and the Ayushman Bharat cover for people aged 70+. Every entry is checked against its official page
  before it ships. Closed schemes are not listed.
- **Not** scraping websites at run time from the phone. Government pages change and scraping them is fragile
  and may break their terms. If myScheme (myscheme.gov.in) or API Setu offers an official API we may use, switch
  to it later.
- State schemes in a second step, one state at a time.

**Privacy:** the answers stay on the phone and are not sent to the server; nothing is shared with family.
Results always say "You may be eligible; the office decides" and never promise money.

**Voice:** "pension" or "पेंशन" opens the finder; questions can be answered by voice.

## Blocked until the user provides or approves

- New app packages: QR drawing (feature 1), camera (feature 4), possibly sharing/saving.
- A licensed news source (feature 5).
- An email provider, its key and the email-address field (feature 3).
- A UPI ID verification provider (feature 1, optional).
- No consumer bank-balance provider exists for this app (feature 6): handled by opening the UPI app.
