# BolPay

Pay a household bill by speaking English, Hindi, Tamil or Bengali.

For someone who reads little or struggles with small type, finding the right biller can be harder than paying the bill. Asking a relative for help also means waiting for them to be available. BolPay reads the bill aloud, names the amount and due date, and waits for the person paying to confirm.

- Speak in a native script or mix local words and English, including “bijli ka bill” and “recharge”.
- Pay a demo electricity, water or gas bill, or choose a mobile recharge from ₹10 to ₹5,000.
- Hear unusually high amounts a second time and alert a family contact.
- Use a four-digit **made-up demo PIN** and receive a receipt with a mock SMS preview.
- Answer a simulated reminder three days before the water bill comes due.

*Screenshot placeholder — BolPay reading the ₹840 electricity bill.*

## Run it

From this directory with Docker Desktop or Docker Engine and Compose running:

```sh
docker compose up --build
```

Open [BolPay](http://localhost:3000) in Chrome or Edge, choose a language and allow microphone access. Open [Family view](http://localhost:3000/family) in another tab of the same browser before making a payment. Use Settings in the main tab to save a **demo** 10-digit family number.

**No keys or installation steps are required by the app.** The first Docker build needs the Node 20 Alpine base image. With Node 20 or newer already installed, you can also launch the same server directly:

```sh
npm start
```

The microphone needs localhost or HTTPS. At a plain HTTP LAN address, select a language and use **Type what the user would say** in the **Test panel** at the bottom of the page. It starts closed, so select its title to open it. Submitting text pauses automatic microphone capture. Tap the microphone to return to voice.

### Optional cloud voice: Gemini, with Wispr Flow as backup

Copy `.env.example` to `.env`, enter your own `GEMINI_API_KEY`, and run `docker compose up --build` again. Add a `WISPR_API_KEY` too if you have one. BolPay tries Gemini first, then Wispr Flow, then the browser's own speech recognition. Keys stay on the Node server. `GEMINI_MODEL` changes the Gemini model (default `gemini-3.5-flash-lite`). `WISPR_LANG_MODE=single` restricts Wispr to the selected language. For direct Node startup, set these variables in the shell.

## A two-minute demo

1. Choose **हिन्दी**, tap the microphone and say **“Bijli ka bill bharna hai.”** For a silent demo, open the **Test panel** at the bottom and enter the same phrase there.
2. Say **“Haan”** to confirm electricity. Listen for **₹840** and the due date. Say **“Haan, bhar do”** to confirm that exact amount.
3. Enter **1234** as a fictitious PIN. Check the receipt, family tab and spoken fraud reminder. Say **“Nahi”** to finish.
4. Try **“Gas” → “Haan” → “Haan”**. The ₹2,950 bill exceeds last month’s ₹980. The family tab receives an alert, and BolPay waits for a second confirmation.
5. Try **“Recharge” → “Haan” → “Do sau”**. BolPay reads back ₹200 before confirming. In the Test panel, select **Force next payment to fail** to exercise the retry. Ordinary demo payments also have a 10% chance of a mock decline.
6. Open the **Test panel**, tap the bell and answer the simulated call. Say **“Haan”** to hear the ₹320 water bill due in three days.
7. Type **“தமிழ்”** during a question and listen to the same question in Tamil. **“Aamaa”** means yes. Choose Bengali and try **“na”** for no.
8. In the Test panel, select **Reset**, then **Simulate silence** twice. Pick one of the four large bill buttons. The amount still requires a spoken or simulated voice confirmation.

## How it works

```mermaid
flowchart TD
  Mic["Microphone"] --> Provider{"Voice engine"}
  Provider --> Browser["Browser recognition"]
  Provider --> Node["Node proxy /api/stt"]
  Node --> Gemini["Gemini"]
  Node -.->|backup| Wispr["Wispr Flow"]
  Gemini -->|transcript via proxy| Dialogue
  Browser --> Dialogue["Browser dialogue controller"]
  Wispr -->|transcript via proxy| Dialogue
  Typed["Test panel input"] --> Dialogue
  Dialogue --> Readback["Speech and visible read-back"]
  Dialogue --> Payment["Guarded mock payment"]
  Payment --> Family["Receipt and live family view"]
```

The local server serves the frontend, exposes `GET /healthz` and `GET /api/config`, and proxies optional transcription. There are zero npm dependencies, no frontend build and no database. Session data lives in memory.

| Dialogue states | What happens |
| --- | --- |
| `LANG_SELECT`, `IDLE`, `ASK_BILL` | Choose a language, start a conversation and identify the bill. |
| `CONFIRM_INTENT`, `ASK_AMOUNT` | Repeat the bill type and ask for the amount of a recharge. |
| `CONFIRM_PAY`, `SHOCK_CONFIRM` | Read back the exact amount and due date. An unusual amount needs a second yes. |
| `ASK_PIN`, `PROCESSING`, `PAY_FAILED` | Accept a masked demo PIN, guard the confirmed amount and allow a retry after a decline. |
| `DONE_ASK_MORE`, `REMINDER` | Start another bill, finish the conversation or act on a reminder. |

The language module normalizes Indic numerals, matches bill keywords and common misspellings, and interprets number words across all four languages. Negative answers take precedence over positive ones. The controller accepts language names, script changes, repeat, help, slower speech and stop commands. After two unsuccessful turns it offers buttons appropriate to the current question. After four it returns to idle.

### Speech and fallback behavior

With a configured key, the browser captures mono audio, estimates the room noise level and ends the turn after 1.2 seconds of silence. It sends 16 kHz PCM WAV through the Node proxy. Silent recordings stay on the device. The server tries Gemini first. If that fails and a Wispr key is set, it sends the same recording to Wispr. After two consecutive failed requests, the session switches to Web Speech. Removing the keys also selects Web Speech, including when running cost is a concern. A new speech provider can implement the existing `listen` and `stop` interface. Browser speech synthesis reads each reply and the screen shows the same words.

Gemini uses the general `gemini-3.5-flash-lite` model because Tamil is not in the published language list for `gemini-3.5-transcribe`. Requests set `store: false`. [Gemini audio](https://ai.google.dev/gemini-api/docs/audio) · [Transcription languages](https://ai.google.dev/gemini-api/docs/transcribe)

Wispr’s vocabulary field is `context.dictionary_context`. BolPay sends no vocabulary to either service on demo PIN turns. [Request schema](https://api-docs.wisprflow.ai/request_schema) · [REST API](https://api-docs.wisprflow.ai/rest_api_transcribe)

### Natural conversation and voice

With a `GEMINI_API_KEY`, BolPay also understands free speech, such as “the lights went out and I still owe them money”. It answers questions about the bill and replies in its own words. Gemini speaks the replies in English, Hindi, Tamil and Bengali. If a request fails or takes too long, BolPay uses its built-in understanding or the browser voice. After two failures in a row, it waits a minute before trying that AI conversation or voice service again. Without a key it always does.

AI only suggests what the user meant. The app's own code decides everything about money:

- Only the user's own clear yes, recognised by BolPay's code, can approve a payment. The AI can stop a payment but never approve one.
- Bill amounts, high-bill warnings, the PIN prompt and payment results always use fixed wording. If the AI picks up a recharge amount, the app still reads it back and asks for approval.
- The app does not speak an AI reply that is in the wrong script, contains a number that is not in the app's facts, writes a larger amount in words, mentions a PIN or OTP, or uses a known phrase saying an unpaid bill is paid. These checks reduce mistakes but cannot catch every one.
- PIN turns are never sent to the conversation service. Outside the recharge-amount question, a message with four or more digits is sent only when those digits are clearly money, such as “1000 rupees”, or include the amount just read out. A message that mentions a PIN together with four digits is not sent. Spoken audio still goes to the speech-to-text service, so type the demo PIN.

### Protecting AI usage

These limits apply only when an API key is set. The rest of BolPay stays open to everyone.

- **Access code:** set `DEMO_ACCESS_CODE` to at least 12 random characters. Visitors enter it in **Settings**, or open a private link ending in `#code=YOUR_CODE`. It lasts 12 hours. Anyone with that link can use your AI quota, so never post it publicly. Render sets `RENDER`, so AI stays off there until a valid code is set. To skip the code there, leave it empty and set `AI_WITHOUT_CODE=true`. **Anyone who finds the site can then use your AI quota, up to the limits below.** **Set a code on any other public host too, because BolPay cannot detect those.** Changing the code signs everyone out.
- **Per visitor:** `AI_REQUESTS_PER_MINUTE` (default 30) applies to each unlocked session. Without a code, it applies to each network address. Behind a proxy such as Render’s, visitors may share one address and one limit. Someone with the code can start more sessions, so the daily cap is the overall limit.
- **Daily cap:** `AI_DAILY_LIMIT` (default 500) counts every Gemini and Wispr call by all visitors, including retries. It resets at midnight in India.
- **Wrong codes:** after 60 wrong codes in a minute across all visitors, unlocking pauses until that minute ends.

When AI is locked or a limit is reached, BolPay uses its built-in replies and browser voice. Counts are kept in memory, so **they reset when the server restarts, including after Render's free plan goes to sleep**. With more than one server, each keeps its own counts. Also set quotas and budget alerts with the API provider. Alerts alone may not stop charges.

### Keeping AI on topic

- **Questions:** Gemini marks each message as related to BolPay or not. For off-topic messages, the server throws away Gemini's answer, and the app says it only helps with bills and recharges. Each check still uses one small request, and Gemini can sometimes get this wrong.
- **Repeated questions:** after five off-topic messages in a row, AI conversation pauses for two minutes for that visitor. One related message resets the count. Speech recognition and spoken replies can still use AI during the pause.
- **Voice:** the server only speaks BolPay's own lines and AI replies that passed its checks.
- **Size:** messages sent to the AI are limited to 300 characters, AI text output to 500 tokens and audio uploads to 1 MB. Only known bill details are sent as facts. Speech recognition only transcribes, but it can still transcribe off-topic speech.

### Choosing English

Choose **English** at the start, tap **En**, or say “English”. Everyday words such as “OK” and “recharge” do not switch the app to English. In English, “I’ll pay it myself” and “my son will do it” do not approve a payment.

### Changing your mind

- While approving a recharge, users can ask for another amount, such as “no, make it 500”. **That never counts as a yes.** BolPay reads out the new amount and asks again.
- Electricity, water and gas bills must be paid in full in this demo. If the user asks for another amount, BolPay says so and asks again.
- If the user asks for a different bill, BolPay checks which bill they mean before reading it out.

### Payment safeguards

BolPay repeats the bill type and amount, requires explicit amount approval and checks the amount again inside `mockPay`. A bill more than twice the previous amount, or over ₹2,000 and higher than last month, triggers another confirmation. Mobile recharges above ₹2,000 get a high-value warning. The payment log masks PIN turns. Each successful payment includes a spoken reminder that BolPay never calls asking for a PIN.

## Known limitations

- All billers, payments, calls and SMS messages are simulated. The family tab uses a same-origin `BroadcastChannel`. It must be open in the same browser profile when an event occurs. Refreshing clears its history.
- Browser speech recognition availability depends on the browser, vendor service, network and microphone permissions. It may send speech to the browser vendor. With a Gemini key, message text, bill details and reply text are also sent to Gemini. With a cloud voice key, recorded speech, including a spoken demo PIN, goes through the Node proxy to Gemini. If Gemini fails, it goes to Wispr when that key is set. Google may use data sent on the Gemini free tier to improve its products. Use **only invented demo PINs**, or enter a demo PIN with the keypad to keep its digits out of the transcription request. Real UPI authorization belongs on the bank’s secure PIN screen.
- Browser recognition listens in one language per turn. Saying a language name or tapping a language chip changes it. Some systems lack a matching Tamil or Bengali voice. Replies remain visible and the device may use a default voice.
- The bell simulates the three-day reminder on demand. The prototype has no background scheduler, remote phone notifications or persistent family contacts.

## Tests

```sh
npm test
```

Node’s built-in test runner covers script and language detection, intent scoring, mixed yes/no, number words, PIN parsing, date rollover, unusual amounts, receipt identifiers and the payment guard. No package installation is needed.

## Future plan

These features are not part of this demo:

- Sign-in with a mobile number and one-time code, plus saved billers and payment history
- Real bills and payments through licensed Bharat Connect and UPI partners, with the UPI PIN entered only on the secure UPI screen
- Real reminders, and receipts sent to family members who have agreed to receive them

## Project structure

| Path | Responsibility |
| --- | --- |
| `server/server.js` | Static files, health, configuration the Gemini/Wispr speech proxy, AI conversation and spoken replies |
| `public/index.html`, `public/css/styles.css` | Language picker and accessible payment interface |
| `public/js/app.js` | Dialogue, recovery, microphone interaction and payment flow |
| `public/js/nlu.js`, `strings.js`, `billers.js` | Pure parsing, translations and mock transactions |
| `public/js/assistant.js` | AI understanding, with checks on every reply |
| `public/js/stt*.js`, `tts.js` | Speech input providers and spoken output |
| `public/family.html`, `public/js/family.js`, `bus.js` | Family activity feed and cross-tab events |
| `server/limits.js` | Access code, visitor limit and daily AI cap |
| `server/scope.js` | Keeps AI requests about BolPay |
| `tests/*.test.js` | Unit tests |
| `Dockerfile`, `docker-compose.yml`, `.env.example` | Container startup and optional configuration |

## License

[MIT](LICENSE)

## Acceptance checklist

| Check | Result |
| --- | --- |
| Run `npm test` | Passed all 375 tests, including the exact-amount payment guard. |
| Start without secrets | Node started without `.env`. The HTTP server returned the app HTML, healthy status, no cloud voice engine and a 503 `key_not_set` for a valid transcription request. |
| Launch via Docker on port 3000 | Compose validated with no `.env`. Container startup and direct localhost HTTP remain unverified here. Docker Desktop’s Linux engine was unavailable and the test environment blocked loopback HTTP. |
| Complete the Hindi flow | Passed in headless Chrome using typed turns, including the ₹840 read-back, receipt, farewell and return to idle. |
| Refuse a bill or refuse payment | Passed at both confirmation steps. |
| Recharge using “do sau” | Passed with the ₹200 read-back and recharge-specific receipt message. |
| Confirm an unusually high gas bill | Passed, including the second confirmation and a live alert in the family tab. |
| Recover from unknown words and silence | Passed, including four bill choices after two silence events, selection by button and reset after four failures. |
| Force a decline and retry | Passed, including re-entry through the keypad. |
| Answer the water reminder | Passed with ₹320 due in three days. |
| Switch to Tamil and Bengali | Passed mid-conversation, including “aamaa” and “na”. |
| Deliver the family receipt and mask the PIN | Passed across two tabs. The test PIN was absent from the conversation log and visible document text. The app does not log PINs to the console. |
| Check mobile sizing | Passed at 360 px wide with a 162 px microphone, 26 px reply text and no horizontal overflow. |
| Exclude credentials | The source includes `.gitignore`, `.dockerignore` and a placeholder-only `.env.example`. |
| Exercise speech providers | Synthetic audio passed silence detection, WAV-format and provider-fallback checks. Real microphone capture, audible language quality and live Gemini and Wispr services still need a device test. |

Browser dialogue checks used simulated voice input and the actual Node route handlers. HTTP transport was checked separately over a local named pipe. The checks used Node 24 and Chrome 158. The Dockerfile targets Node 20.
