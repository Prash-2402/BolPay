# BolPay: improvement plan (13 December 2026)

This file says what will be changed before judging, and why. It answers two inputs:
the fix list in `HANDOVER.md` section 7, and an outside evaluation (62/100) that named the gaps below.

Rules kept from `HANDOVER.md`: the server uses only `pg`, the app adds no packages, nothing is committed
or pushed without the owner's yes, no keys in the repository, and every claim in the README must match the code.

## What the evaluation found, and what we do about each

| # | Finding | Action | Where |
|---|---|---|---|
| E1 | The server checks only that the client *sent* the word "yes"; it cannot tell a real spoken yes from a made-up one | **Server-issued payment challenge**: before the yes is accepted, the server issues a single-use code bound to this user, this phone, the kind of payment, the exact payee or bill, and the exact amount, valid for 5 minutes. `POST /api/orders` refuses consent without a matching, unused, unexpired challenge. The README now says plainly that a spoken yes is *consent*, not proof of identity; identity is the signed-in phone plus the phone's own lock, and money moves only after the UPI PIN in the person's own UPI app | `server/payments/challenge.js`, `orders.js`, `routes.js`, migration `009`, `app/src/components/pay.tsx` |
| E2 | README says "a new phone waits 24 hours" but the code only notifies family | The owner removed the wait on purpose (HANDOVER section 6), so it stays **off by default**, but it is now a real server rule: `NEW_DEVICE_WAIT_MINUTES` blocks order creation *and* UPI start from a phone signed in less than that long ago. README corrected to say what is true: family is told at once, and the wait exists when switched on | `orders.js`, `.env.example`, README |
| E3 | Phone lock returns "ok" when no fingerprint is set up, and the server never learns what happened | The app now falls back to the phone's own PIN or pattern when there is no fingerprint. It tells the server which check was used (`biometric`, `device_credential`, `none`), and the server stores it with the payment event. The policy is written down: "none" is allowed (people without a screen lock must not be locked out) and is recorded for audit | `app/src/state/lock.ts`, `pay.tsx`, `orders.js` |
| E4 | Screen-shown sign-in codes could leak into a real-money setup through one flag | `OTP_PROVIDER=screen` is now refused when *any* real-money path is on: Cashfree production, a real bill provider, or live recharge | `server/auth/otp.js` |
| E5 | `startUpi()` holds a row lock while calling the payment partner over the network | Split into claim (short transaction) → call partner (no transaction) → record (short transaction). A second concurrent start is refused; a failed partner call releases the claim so the person can retry | `orders.js`, migration `009` |
| E6 | No evidence that ambiguous or tricky answers never authorise a payment | **Consent safety benchmark**: 130 labelled answers in 8 languages (clear yes, clear no, doubt, amount corrections such as "800 nahi, 80", someone-else-is-pushing cues, mixed language, speech-recognition errors). It runs through the real dialogue engine and reports **false authorisations separately** from ordinary accuracy. A test fails if any false authorisation appears | `eval/consent-benchmark.js`, `eval/consent-cases.js`, `tests/consent-benchmark.test.js`, results in `docs/TEST_REPORT.md` |
| E7 | "481 tests" is a number, not a report; server tests are skipped without a database | `npm run test:report` writes `docs/TEST_REPORT.md`: executed, passed, failed, skipped, date, commit, Node version, database used. This run uses a real Postgres so the server tests are counted | `scripts/test-report.js`, `docs/TEST_REPORT.md` |
| E8 | No full payment lifecycle test against a payment partner | Integration test with a **fake Cashfree** (local HTTP stub that speaks Cashfree's API): order → partner checkout → signed webhook → biller paid → receipt; plus a tampered webhook, an amount mismatch and a lost webhook recovered by polling. This proves our side; a real sandbox run still needs the owner's keys | `tests/lifecycle.test.js` |
| E9 | Not tested with older people | We cannot invent results. Added a ready-to-run usability study protocol with tasks, measures and an empty results table to fill in honestly | `docs/USABILITY_STUDY.md` |
| E10 | Product looks unfocused | Pitch guide: core (voice → bill → amount → yes → pay → verified status), safety differentiators, then supporting features. Answers to the five hard judge questions | `docs/PITCH_AND_JUDGE_QA.md` |
| E11 | Interrupted payments: can someone who closed the app resume safely? | Home shows a persistent "a payment is still being checked" card for any order left in UPI_PENDING or BILL_PENDING, linking to its status screen | `server/payments/orders.js` (`GET /api/orders/open`), `app/src/app/(tabs)/home.tsx` |

## Handover fix list (section 7)

| # | Fix | Action |
|---|---|---|
| H6 | Judges can move real money by scanning a real code or paying a saved shop | New `REAL_UPI=off` setting: scan-and-pay and saved shops use the practice screen, clearly labelled. When real money is on, the app shows a **"This is real money"** step with an extra tap |
| H7 | News shows items weeks old | Hide anything older than 7 days (undated items stay, they are a feed's newest) |
| H9 | Malayalam and Tamil amounts in old-style digits | Default to 0-9 for `ml` and `ta` |
| H11 | Phone numbers and payment details in page addresses | Passed in memory instead of the URL for sign-in (`/otp`), scan-and-pay and family send |
| H12 | No security headers | Content-Security-Policy, `frame-ancestors 'none'`, HSTS (https only), Referrer-Policy, nosniff, Permissions-Policy; Cashfree's script allowed only on `checkout.html` |
| H18 | No automatic checks on GitHub | GitHub Action that runs `npm test` with a Postgres service |
| H20 | Risk warning and scam question both shown for one payment | One screen: the risk warning also asks the scam question, and its "No, nobody" answer counts for the server |
| H22 | README out of date | Rewritten from the code: test numbers from the report, correct new-phone rule, website + Android, Cashfree status |

Not changed, and why: H1-H5, H8, H10, H14-H16 need a person, keys, a phone or a partner (listed in the README as open);
H13, H17, H19, H21, H23 are larger refactors with real risk of breaking the site hours before judging.

## How it is tested

1. Unit and engine tests (`npm test`) plus the new benchmark and lifecycle tests.
2. Server tests against a real local Postgres (`DATABASE_URL_TEST`), so none are skipped.
3. One pass of the website in a browser: sign in, pay a bill, receipt, scan with practice mode, family send, headers present.
4. `docs/TEST_REPORT.md` written from that run.
