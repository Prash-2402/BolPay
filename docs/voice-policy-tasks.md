# Voice policy for BolPay: tasks from "PhonePe × Voice Automation" (bpay.md)

Source: the user's note `bpay.md` (Dec 2026), which sorts each payment-app feature into
**full voice**, **voice-assisted** (voice fills in, the screen finishes) and **no voice execution**.
This file maps that note onto BolPay, says what is already built, and lists what is still to do.
Nothing here overrides `IMPLEMENTATION.md`; tasks that change the plan need the user's "green".

## Already in line with the note

| Note says | BolPay today |
|---|---|
| Voice is input, not authorization; money moves only after PIN | A spoken yes only creates the order. The UPI PIN is typed in the person's own UPI app (`IMPLEMENTATION.md` UPI intent). Rule 1, rule 2. |
| Read back what was heard, on screen, large | Confirm screen shows biller, amount and due date in large type, and BolPay reads them aloud before the yes. |
| Bills and recharges are good full-voice tasks | Electricity, water, gas and mobile recharge by voice; amount always from the latest server fetch (rule 2), recharge must equal plan price. |
| Never voice-enable collect requests | Collect requests are not supported at all (`PRODUCTION_README.md`). |
| New payees get a visual step and cool-off | Family payees only, with cooling-off and limits (rule 14); new phone waits 24 h (rule 18). |
| Value tiers | Per-payment and daily limits on the server. |
| Scam coaching is the main threat | Scam question before the first payment (rule 17); repeated "BolPay never calls" warnings. |
| Emergency action should be easiest | Spoken or tapped "Stop all payments" (rule 16; `band karo` / `நிறுத்து` / `বন্ধ` in `shared/nlu.js`). |
| Transaction questions are the best voice use | "Did I pay the electricity bill?" (`detectPaidQuestion` in `shared/nlu.js`). |
| Vernacular first, code-mixed speech | Hindi, Tamil, Bengali and English, mixed mode for speech. |

## Pending tasks (priority order)

1. ~~**Silent mode ("show, don't speak").**~~ **Done** (commit 4511c0f; Settings, phone-only). Still open: a quick toggle on home. A setting, and a quick toggle on home, that shows replies on screen
   instead of speaking them. Default: amounts and names are never spoken when silent mode is on.
   Files: `app/src/state/session.ts` (profile field), server profile settings allow-list, `use-talk.ts`.
2. **Spend questions by voice.** "How much did I spend on electricity this month / last month?" Read-only,
   answered from `/api/history`. Extend `detectPaidQuestion` into a spend intent; add translations and tests.
3. ~~**"I've been scammed" emergency phrase.**~~ **Done** (commit a964c4c; stops all payments, 1930 helpline, tests). Map scam phrases (all four languages) to Stop all payments plus a
   support screen, the same as "band karo". Add NLU tests so a long sentence containing "scam" still triggers.
4. **Pay all bills due this week.** One summary screen listing every due bill and the total, one spoken yes,
   then one UPI handoff per bill (UPI needs a PIN for each). Needs server work: one order per bill, same rules.
5. **Guard list in code.** A single list of actions voice may never perform (turn off safety, raise limits,
   remove the 24 h wait, add a family payee, change phone). Have the dialogue refuse them by voice and point to
   the screen; add tests.
6. **Lower the speaking of private data in public.** When not in silent mode, still say "your bill is ready"
   instead of the consumer number; never read out the UPI ID.
7. **Home icons in a grid style.** Draw an original icon set (electricity, water, gas, recharge, history,
   family, stop payments) in BolPay's black-to-wine palette for a quick-actions grid on home.
   Do **not** copy PhonePe's icons or artwork: they are PhonePe's copyrighted brand assets.
8. **Driving check (later).** Limit voice to read-only while moving. Needs a motion or Android Auto signal,
   so a new package; ask the user first.

## Not applicable to BolPay

Loans, mutual funds, stocks, insurance, credit cards, UPI Lite, international UPI, Tap to Pay, ITR, merchant
tools: BolPay does not offer these, so there is nothing to voice-enable or block.
