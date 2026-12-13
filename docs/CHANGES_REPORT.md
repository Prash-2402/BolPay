# What was changed (13 December 2026)

Done after an outside review scored BolPay 62/100. The plan is in `IMPROVEMENT_PLAN.md`; test numbers are in
`docs/TEST_REPORT.md`.

## Result

- **529 tests: 529 passed, 0 failed, 0 skipped**, server tests included, against a real Postgres.
- **Consent benchmark:** 130 answers in 8 languages, 0 false authorisations. The first run found 4 (a caller
  pushing the person, and the split word "yes terday"); they were fixed in `shared/nlu.js`. Because they were fixed
  against this same set, it now guards against them coming back; it is not an independent accuracy figure.
- Checked by hand on the website: sign-in, a normal bill, the high gas bill (second yes + scam question), receipt,
  and the new Home card. No console errors under the new security headers.

## Security and payments

| Change | Files |
|---|---|
| Every yes must answer a one-time server code for this phone, this bill or person and this exact amount (5 minutes, single use) | `server/payments/challenge.js`, `orders.js`, `routes.js`, migration `009`, `app/src/components/pay.tsx` |
| New-phone wait enforced by the server when `NEW_DEVICE_WAIT_MINUTES` is set (off by default, as before) | `server/payments/orders.js` |
| Phone lock falls back to the phone's PIN or pattern; the server records which check was used | `app/src/state/lock.ts` |
| Codes on screen refused whenever any real-money setting is on | `server/auth/otp.js` |
| No database lock held while Cashfree is called; failed call can be retried; a cancel wins | `server/payments/orders.js` |
| `REAL_UPI=off`: scan-and-pay and saved shops become practice, labelled practice | `orders.js`, `scan-pay.tsx`, `shops/[id].tsx` |
| Security headers (CSP, frame-ancestors, HSTS, Referrer-Policy, Permissions-Policy) | `server/server.js` |
| Phone numbers and payment details no longer in page addresses | `app/src/state/handoff.ts` and the sign-in, scan and family-send screens |

## For the person using it

- Home shows "A payment is still being checked" until a half-finished payment settles; the practice screen can be reopened.
- Risk warning and scam question are one screen.
- "Someone on the phone told me to pay" answers never count as yes.
- Tamil and Malayalam default to 0-9 digits (Settings can change it).
- News older than 7 days is hidden.
- **Check balance** shows a practice balance of ₹15,000 (less payments made in BolPay), hidden until unlocked with the fingerprint or phone lock. On the website it uses the browser's own fingerprint / Windows Hello / Touch ID check; it is always labelled practice, and the real bank balance (UPI app or *99#) is still explained.

## Evidence and docs

- `npm run test:report` writes `docs/TEST_REPORT.md`; `npm run bench:consent` runs the benchmark.
- Full payment lifecycle tested against a fake Cashfree: order, checkout, signed webhook, forged and wrong-amount webhooks refused, repeats paid once.
- GitHub Action runs every test with Postgres on each push.
- `docs/PITCH_AND_JUDGE_QA.md`: what to demo and answers to the five hard questions.
- `docs/USABILITY_STUDY.md`: study plan for older adults (not run yet; tables empty on purpose).
- README and HANDOVER now match the code.

## Still open

- A payment on the real Cashfree sandbox (needs account keys).
- Testing with older people, and real microphones and cameras.
- Native-speaker check of translations, including the four new lines.
- A new Android APK build. No TypeScript type check exists in the project.
- **On Render, set `REAL_UPI=off`.** Migration `009` runs by itself on deploy.
