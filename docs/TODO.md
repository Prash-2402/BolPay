# BolPay: what is left to do

Updated 13 December 2026. Branch: `Rama` (latest pushed commit `21be2c7`). All 479 tests pass (`npm test`).
Detail behind each item: `docs/features-1-2-5-6-8-plan.md`, `docs/feature-plan-2026-12.md`, `docs/voice-policy-tasks.md`.

## Ready to build (nothing needed from you)

| # | Task | What done looks like |
|---|---|---|
| 1 | **History questions by voice** | "Did I pay the grocery shop yesterday?", "What did I spend last week?", "Read my last three payments" answered from real records, with the matching list on screen; says "no match" instead of guessing |
| 2 | **More voice navigation + Repeat** | "Open reminders", "show my history", "open settings" go to the screen; a Repeat button replays the last reply; "No, I meant 500" corrections |
| 3 | **Pay all bills due this week** | One summary with every due bill and the total, one yes, then one UPI step per bill (UPI needs a PIN each); server makes one order per bill with the usual rules |
| 4 | **Voice refuse-list** | One list of things voice may never do (turn off safety, raise limits, remove the 24 h wait, add a family payee, change phone); voice says to use the screen instead; tests |
| 5 | **Don't speak private data** | Even with silent mode off, never read out consumer numbers or UPI IDs; say "your bill is ready" instead |
| 6 | **Original quick-action icons** | A new icon set in the BolPay colours (our own drawings, not copied from any other app) |
| 7 | ~~**Silent mode switch on Home**~~ **Done** | One tap on Home turns silent mode on or off (it is in Settings today) |
| 8 | ~~**Bill reminders: one-time dates**~~ **Done** | The server already accepts a single date; add it to the screen (today the screen sets monthly only) |

## Needs your decision or a key first

| Task | What is needed |
|---|---|
| **Scan a bill and pay** | Choose OCR: Gemini (key already in `.env`, but bill photos go to Google) or on-phone text reading (new app package) |
| **Smarter assistant (AI model)** | Agree to send what people say to an AI model; it would stay limited to the fixed list of allowed actions |
| **Today's news headlines (Circle)** | A news source whose terms allow showing its headlines (for example PIB press releases, or a paid licensed news API and its key) |
| **Email receipts for family payments** | An email service (for example Amazon SES, Postmark or Resend), its key, and an email-address field for users |
| **Save the Get Paid QR as an image** | Approve a new app package |
| **Reminders that work with no internet** | Approve `expo-notifications` for reminders scheduled on the phone (server push works already) |
| **Driving check** | Approve a new package to tell when the phone is in a moving vehicle |
| **UPI ID verification for Get Paid** | A verification provider (for example Cashfree's VPA check, a paid product); until then the QR says "Not checked by BolPay" |
| **Balance in the app** | Not possible through Cashfree; stays as "check in your UPI app or *99#" unless a licensed account-access provider is added |

## Checks still to do

- **Test on a real Android phone.** Everything so far is checked by tests and the browser preview only: camera scanning, UPI apps opening, *99# dialling, speech and push notifications are untested on a device.
- **Click through Bill reminders** in the app (server rules are tested; the screen was not clicked through).
- **Check every pension scheme** in `shared/schemes.js` against its official page before release, and update `LAST_CHECKED`.
- **Kannada, Malayalam, Marathi and Telugu** are not installed; the app has Hindi, Tamil, Bengali and English.
- **Rotate the keys** that were pasted into chat earlier (Gemini, Sarvam, `APP_SECRET`, `DATA_KEY`).
- On other machines run `npm run migrate` (new migrations `005_saved_merchants.sql` and `006_user_reminders.sql`).

## Done in this round (for reference)

Silent mode; "I was scammed" stops all payments; Check balance; pension and scheme finder; family requests (decline,
take back, 7-day expiry, status); pay for family (elder told after); saved shops (scan, save, pay, rename, remove);
"pay my grocery shop 200" by voice; Get Paid QR; read my last 3 payments aloud; payment risk warnings; bill reminders.
