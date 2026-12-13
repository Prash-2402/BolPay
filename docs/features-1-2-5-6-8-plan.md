# Plan: scam warnings, bill reminders, scan a bill, assistant, spoken history

Source: `BolPay_Features_1_2_5_6_8_README.md` (Dec 2026). Not committed: the README asks for review first.

## What exists already

| Feature | Already in BolPay | Gap |
|---|---|---|
| 1 Scam warnings | Server rules: scam question before first and large payments, "unusual bill" needs two yeses, stop-all, new-phone hold, limits, duplicate (idempotency) checks, QR collect links refused, swapped shop QR warning, "I was scammed" phrase | A risk check that explains *why* on the review screen (new recipient, unusual amount, same amount to same payee twice today) with Cancel / Review / Ask family / Continue, read aloud |
| 2 Bill reminders | `reminders` table and a minute scheduler (`server/reminders/scheduler.js`) that sends reminders from fetched due dates | A Bill Reminders screen: create / edit / pause / delete, user-entered schedules ("5th of every month") labelled user-entered, voice entry read back before saving |
| 5 Scan a bill | Nothing | Needs an OCR provider (see blockers). Then: photo, editable review form, verify with the bill provider, normal payment |
| 6 Assistant | Constrained voice dialogue (`shared/dialogue.js`): pay bills, recharge, "how much did I pay", shop by name, stop-all, scam phrase; all payments still need the screen's yes | More navigation intents (open reminders, history, settings), Repeat button, "No, I meant 500" corrections everywhere |
| 8 Spoken history | "How much did I pay this month?" by voice; Money list with statuses | **Done now:** "Read my last 3 payments" with real statuses, silent mode respected, shop rows fixed. Still: questions like "did I pay the grocery shop yesterday", date filters |

## Blockers needing the owner

- **OCR for bill scanning:** choose a provider. Options: Google Cloud Vision / Gemini (a Gemini key is already in `.env`; sending bill photos to Google needs a privacy decision), or on-device ML Kit (new app package). Either way, a new package or server call must be approved (CLAUDE.md).
- **LLM for the assistant:** the current assistant needs no model. Using Gemini to understand freer speech would send transcripts to Google; it must stay behind the allowlisted actions above.
- **Local notifications for reminders:** push already exists; scheduling on the phone needs `expo-notifications` (check IMPLEMENTATION.md section 6).

## Order for the next session

1. ~~Risk check endpoint + warning card~~ **Done** (server/payments/risk.js; every payment through the shared payment step).
2. Bill Reminders screen on top of the existing table and scheduler (migration only if pause/recurrence columns are missing).
3. History questions by voice (reuse `detectPaidQuestion`, add shop names and "yesterday / last week").
4. Assistant navigation intents and Repeat.
5. Scan a bill, once OCR is chosen.
