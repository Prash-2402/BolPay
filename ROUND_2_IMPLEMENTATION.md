# BolPay: Round 2 Implementation

Written 13 December 2026, 11:20 am. **Nothing here is built yet. Work starts when Prajwal approves.**

Sources: Prajwal's list, the language pack v2 from the team (`CLAUDE_CODE_INSTRUCTIONS.md`), and checks of the code, the teammates' branches, Cashfree and Sarvam.

---

## 1. What I understood

| # | You said | What I will do | Part |
|---|---|---|---|
| 1 | A failed payment keeps loading | BolPay knows within seconds that it failed, says so, and offers to try again | A1 |
| 2 | Chat messages appear only after going back and coming in again | New messages appear by themselves | A2 |
| 3 | Remove the 24 hours after login | Payments work straight after signing in on any phone | A3 |
| 4 | Commands from the homepage should take me there, like voice search | Say where you want to go or what you want, on any screen | B1, B2 |
| 5 | Everything voice-based; audit it | Every screen speaks and listens; the audit is in section 3 | B3 |
| 6 | More languages from the pack | Malayalam, Marathi and Telugu, making 8 (Kannada is done) | C1 |
| 7 | More voices: Khushi, Rahul and so on | Choose from 2 or 3 voices in each language, with a sample | C2 |
| 8 | The bill amount is not in the regional language | Amounts in the language's own numbers and words | C3 |
| 9 | Long-press any text or number to convert it | Press and hold, see it in English or any other language, and hear it | C4 |
| 10 | Real service providers for recharge | Choose Jio, Airtel, Vi or BSNL, then the number, then a plan | D1 |
| 11 | Refine the backend | Section D, with real bill fetching in test mode | D1–D3 |
| 12 | An inbuilt scanner to join a circle | Scan from inside Circle, by tapping or by voice | E1 |
| 13 | One question a day, but I can answer or add more | One question first, then "Another question" and "Add my own" | E3 |
| 14 | Circles need a proper structure | A clean list of circles; each opens as its own chat | E1, E2 |
| 15 | "I am fine today" belongs inside the circle | Moved inside each circle | E2 |
| 16 | "Start a friends circle" is too big | A small **+** at the top | E1 |
| 17 | Refine the layout everywhere | Section F, on top of your teammate's new design | F |

If I got any of these wrong, tell me before I start.

---

## 2. Found while checking

1. **The payment that kept loading did fail.** Cashfree recorded your ₹199 recharge as declined at 10:54:52. Cashfree keeps the *order* open for 20 more minutes so people can retry, and BolPay checked only the order, not each payment attempt. It finally showed "Expired" at 11:14.
2. **Chat loads once**, when the screen opens, and never again.
3. **Only 5 of 33 screens both speak and listen.** Three more only speak. The other 25 are silent.
4. **Sarvam, the AI voice, has no credits left** (I tested it: "No credits available"). Gemini's free voice allows 10 lines a day. So today BolPay speaks with the phone's own voice.
5. **Your teammate's new design is on the branch `Rama`** and is not merged. It conflicts with my work in one file, `home.tsx`. It adds packages (`expo-blur`, `expo-font`, two Google fonts, and web preview packages), so it needs **your approval and a new APK**.
6. **Cashfree prepaid recharge is not switched on** for your account ("Recharge is not enabled for this account"). Cashfree's account manager must do that.
7. **Cashfree's bill network does work with your keys**, in test mode. It can fetch a bill for a customer number and pay it, the way the real network does. Its test companies have made-up names.
8. The language pack says not to push automatically and not to invent voice names. I will follow both.

---

## 3. Voice audit

| Screens | Today | After Round 2 |
|---|---|---|
| Home, bill, recharge, scan and pay, after the UPI app | Speak and listen | Also accept any command |
| Receipt, daily question, settings | Speak only | Also listen |
| Pay, Family, Circle, Money, Safety | Silent | Read out on request, and accept commands |
| Send money, get paid, ask family, requests, approvals, "did the money arrive" | Silent | Speak, and take amounts, names and yes/no by voice |
| Circle chat | Voice notes only | Dictate a message, and have messages read out |
| Language, name | Silent | Language by voice; name by voice |
| Phone number, OTP, turning payments back on | Silent | **Stay silent.** Codes are never spoken or heard (safety rule 19) |

---

## 4. The changes

### Part A: Fixes first

**A1. Failed payments**
- While waiting, the server also asks Cashfree about each payment *attempt*.
- If an attempt failed and none is running, close the Cashfree order first, so it cannot be paid later by accident. Then mark it failed.
- If closing shows it was paid after all, treat it as paid.
- The app says "The payment did not go through", and offers **Try again** and **Back to home**. Trying again reads the amount out and needs a new yes.
- If the person comes back without paying, offer "Open the payment page" and "Cancel this payment" instead of an endless spinner.
- *Tests:* failed, failed then paid, closed page, cancelled, slow network.

**A2. Live chat**
- New messages appear within about 2 seconds while a chat is open. Your own appear at once, with "sending" and "try again".
- The server sends only messages newer than the last one seen, so it stays light.
- An unread count on each circle. Family requests and "Get paid" refresh the same way.
- *Tests:* two people, order, no repeats, blocked people, someone who left.

**A3. Remove the 24-hour wait after login**
- Payments work at once on a new phone. The code, its messages and tests change together.
- **What this gives up:** today, a thief who steals someone's SIM cannot pay for 24 hours. I will keep a cheap replacement: family is told "BolPay was opened on a new phone", and the fingerprint and the scam question stay.
- There is a *second*, separate 24-hour wait: paying a family member's UPI ID that was just saved. See question 1.

### Part B: Voice everywhere

**B1. One command brain**
- New `shared/commands.js` understands commands in all 8 languages: *where to go* ("open my family", "show my payments"), *what to do* ("pay the gas bill", "recharge 199", "send 500 to Ravi", "read my messages", "stop all payments", "scan", "get paid", "bigger text", "speak slowly", "change to Kannada"), and *go back / repeat / help / stop*.
- It carries details along: "recharge Jio 199" opens recharge with Jio and ₹199 already chosen.
- If the rules are not sure, Gemini suggests which command was meant. It may only choose from our list. **It can never approve a payment.** If it is slow or off, BolPay asks again.

**B2. A mic on every screen**
- Home keeps the big mic. Every other screen gets the same small mic, in the same place.
- It opens with a short greeting, shows the words as they are heard, and says where it is going.
- The sign-in code and unlock screens have no mic.

**B3. Make each screen talk** (see section 3)
- Speak a short line on opening only when the person came by voice, so it does not talk over people who tap.
- Say amounts, names, yes and no instead of typing. Amounts and names are always read back.
- Tune listening: accept the phone's second-best guess when the first makes no sense, stop when the person stops, ignore BolPay's own voice, and give clear words for "no internet" and "no microphone".
- *Tests:* each command in 8 languages, plus a list of sentences that must **not** trigger anything.

### Part C: Languages, voices, numbers

**C1. Malayalam, Marathi, Telugu**
- Same method as Kannada: all spoken lines, about 300 screen lines, the quiz, numbers, yes/no and doubt, for each language. Missing text falls back to English.
- Marathi shares its script with Hindi, so switching by script alone is not possible. It uses the chosen language and typical Marathi words.
- The server, database, speech services, website and tests all accept the 8 languages.
- **A native speaker should read each one.** I can write them, but not certify them.

**C2. Choose a voice**
- Settings and first-time setup: pick a language, then a voice, each with **Play a sample**. The choice is saved to the account and used for everything BolPay says.
- Two sources, best available first:
  1. **Sarvam** (natural, needs credits):

| Language | Voices on offer in Sarvam's list |
|---|---|
| English, Hindi | Many, including **Rahul** (Hindi), Ishita, Ritu, Shubh |
| Kannada | Chaitra, Chetan, Suchitra |
| Tamil | Aravind, Gokul, Vijay |
| Telugu | Kavitha, Pooja, Tarun |
| Marathi | Ishita, Nilesh, Rupali |
| Bengali | Arnab, Roopa, Bimal |
| Malayalam | Shubh, Ishita (older model only) |

  2. **The phone's own voices** (free, instant, work today). Phones often have several per language. They have no names, so they show as "Voice 1", "Voice 2".
- **Khushi is not in Sarvam's list.** I will not show a name that is not real. The closest are Ishita, Ritu and Kavya.
- Never send a voice that does not support the language. If a voice fails, use that language's default and say so.

**C3. Amounts in the regional language**
- Big amounts use the language's own digits, with the words underneath: **₹೮೪೦** and "ಎಂಟುನೂರ ನಲವತ್ತು ರೂಪಾಯಿ".
- Dates too. UPI IDs, phone numbers and codes stay as they are, because people copy them.
- A switch in Settings returns to 0–9, as many people read those more easily.
- What is paid never changes; only how it looks.

**C4. Press and hold to convert**
- Press and hold any text, name, amount or chat message. A sheet opens with the word you pressed, and the whole sentence below it.
- Tap a language to see it there. **Listen** speaks it. English comes first, then the rest.
- App text uses our own translations, so it is instant and works offline. Amounts use our number code. Chat messages and names use Gemini through our server, with a daily limit and nothing stored.
- Buttons still work with a normal tap. A yes/pay button never opens the sheet, so a slow press cannot confuse a payment.
- *Check:* this must not clash with screen readers.

### Part D: Backend

**D1. Recharge with real operators**
- Choose the number (own or another), the operator (**Jio, Airtel, Vi, BSNL**), then the plan. By voice: "recharge my Jio with 199".
- Saved numbers remember their operator.
- Behind it, one interface with two sources: sample plans now, and **Cashfree's live operators and plans** as soon as they enable recharge on your account. Switching is one setting.
- Until then, plans are labelled "sample plan". We will not present made-up prices as real ones.
- The server checks the number, operator and price. One payment can never recharge twice.

**D2. Real bills in test mode**
- Add a bill by company and customer number, through Cashfree's bill network. Fetch it, hear it, pay it, and get the network's reference on the receipt.
- The four sample bills stay for the demo, because the test network's company names look odd.
- Handles: bill already paid, wrong customer number, company not answering, payment still processing.

**D3. Clean-up**
- One clear state for every payment: waiting, paid, failed, cancelled or refund. Nothing can wait for ever.
- Same error style everywhere, in the person's language. Time limits on every outside call. Useful logs without private details.
- Old stuck test orders are closed.

### Part E: Circles

**E1. Circle list**
- Top: the title, with **+** and **scan** beside it. **+** opens: Start a circle, Join with a code, Scan to join.
- Then one row per circle: name, last message, time, unread count.
- One slim card for today's question. Blocked people move to Settings.
- **Scan** opens the camera inside BolPay and asks "Join Morning Walk?" before joining.

**E2. Inside a circle**
- A proper chat: newest at the bottom, your messages on the right, day headings, voice notes in line.
- One bar at the bottom: type, or press the mic to record or dictate.
- **I am fine today** is a small button at the top of that circle, once a day.
- Members, invite, leave and report move to a circle details page, opened from the name.

**E3. Questions**
- One question a day, as now. After answering: **Another question** goes to the next one. Answers by voice or tap.
- **Add my own**: write or say a question, the right answer and one or two wrong ones, then share it to a circle. Friends answer there.
- The same checks as messages apply: no links, numbers or money talk.

### Part F: Layout

- Build on your teammate's design on `Rama`. I will not redo colours or fonts; I will fix structure.
- One main action per screen. Second-level actions go behind **+** or a details page.
- The same order everywhere: title, main thing, list, extras.
- Home: mic, what needs attention, bills, then Scan and Get paid side by side.
- Every screen checked in 8 languages, at the largest text size, with nothing cut off.

---

## 5. Order of work

Each step ends with all tests passing, a check in the web copy, and a commit on `real-payments`.

| Step | What | Why here |
|---|---|---|
| **1** | A1, A2, A3 | You hit these today |
| **2** | Merge `Rama`, new APK | Everything after it touches the same screens |
| **3** | B1, B2, then B3 | The main feature |
| **4** | E1, E2, E3 | Circles |
| **5** | C3, C4 | Amounts and press-and-hold |
| **6** | D1, D2, D3 | Recharge and bills |
| **7** | C2, then C1 | Voices, then three languages |
| **8** | F, full test in every language | Final polish |

**If time runs short, I would drop in this order:** C1 (three more languages), D2, "Add my own" in E3, C4. Steps 1 and 3 are never dropped.

**Working with your team:** tell the person on `Rama` that I will merge it in step 2, and ask them to push first. After that, they should work from `real-payments`.

---

## 6. What I need from you

**Decisions**

| | Question | My recommendation |
|---|---|---|
| 1 | Remove the *other* 24-hour wait too (a newly saved family UPI ID)? | **Keep it** for real use, but cut it to 10 minutes for the demo |
| 2 | Approve the packages on `Rama`: `expo-blur`, `expo-font`, the Manrope and Unbounded fonts, and `react-dom` / `react-native-web` for web preview? | **Yes.** It needs one new APK |
| 3 | Amounts: regional digits with words below? | **Yes**, with the switch in Settings |
| 4 | When is judging? | If it is under 5 hours away, I will use the drop list in section 5 |

**Only you can do these**

1. **Sarvam credits**, for the named voices. Use a **new key**: the old one was pasted in chat. Without credits we use the phone's voices.
2. **Ask Cashfree to enable prepaid recharge** for your account (dashboard → support). It may not happen today.
3. **Two phones** for testing chat, circles and payments.
4. **Native speakers** for Kannada, Malayalam, Marathi and Telugu, if you can find them in the room.

**Promises that stay the same in Round 2**

- Nothing is paid without the person's own clear yes to the exact amount.
- BolPay never says "paid" until it is confirmed.
- No code or PIN is ever spoken, heard or stored.
- No keys in the app or on GitHub, and nothing goes to `main` without your word.

---

**To start, reply "approved", plus your answers to the four questions.** "Approved, go with your recommendations" is enough.
