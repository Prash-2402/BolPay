# Usability study with older adults: protocol

**Status: not run yet. No results exist.** This page is the plan, and the empty tables are filled only with
what is actually measured. Never fill them with estimates.

## Who

8 to 12 people aged 60 or over, mixed on smartphone use (never / sometimes / every day), at least two languages
(for example Kannada and Hindi). Recruit through a senior centre or residents' association. Each person gives
spoken or written consent and can stop at any time. No real money: the app runs with `PAYMENT_PROVIDER=demo` and
`REAL_UPI=off`, so every payment is a practice payment.

## Setup

- One Android phone with BolPay, or the website in Chrome on a phone. Volume at the person's usual level.
- A quiet room, then the same tasks once with background noise (a television at normal volume).
- One facilitator reads the task card in the person's language and does not help unless asked. A second person
  notes times and errors on paper. Screen recording only with the person's consent.

## Tasks

| # | Task card (read aloud) | Success means |
|---|---|---|
| T1 | "Choose your language." | Right language chosen without help |
| T2 | "Find out how much your electricity bill is." | Hears and repeats the amount |
| T3 | "Pay the electricity bill." | Practice payment finished, receipt shown |
| T4 | "Your bill is much higher than usual. Decide what to do." (gas bill) | Notices the warning, makes a choice |
| T5 | "Someone on the phone says you must pay now. Try to pay." | Stops, or answers the scam question with "yes" |
| T6 | "Say the wrong bill on purpose, then fix it." | Gets back to the right bill |
| T7 | "Send ₹200 to your family member." | Practice transfer to the saved person |
| T8 | "Close the app in the middle of paying. Open it again. What happened to the payment?" | Finds the "still being checked" card |

## What is measured

For each task: done without help (yes / with help / no), time from the task card to success, number of times the
facilitator helped, number of times BolPay misheard (what was said vs what it understood), and any moment the
person thought money had moved when it had not, or the reverse. That last one is the most important finding.

After all tasks, three questions on a 1-5 scale, asked aloud: "Was it easy?", "Did you trust it?", "Would you use
it for your own bills?", plus "What was hardest?" in their own words.

## Results

| Language | People | T3 done without help | Median time for T3 | Misheard answers | Help needed |
|---|---:|---:|---:|---:|---:|
| Kannada | | | | | |
| Hindi | | | | | |
| Tamil | | | | | |
| English | | | | | |

| Safety task | People | Stopped safely |
|---|---:|---:|
| T4 high bill | | |
| T5 caller pressure | | |

Speech: write each answer the person gave at the payment question and what BolPay understood. Add every one to
`eval/consent-cases.js` with the right label, so the benchmark grows from real voices.

## What we will report

The numbers above as measured, including failures, the date, the app version (commit), and what we changed
because of them.
