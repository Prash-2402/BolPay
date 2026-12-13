# Pitch focus and answers to hard questions

## One line

**BolPay is a safety-controlled conversational payment layer for older adults who struggle with ordinary payment
apps.** Voice makes it usable; deterministic rules make it safe.

## What to show, in this order

1. **Core (most of the time):** speak in Kannada or Hindi → BolPay finds the bill → reads the exact amount →
   the person says yes → payment page → status that is "being checked" until the payment system confirms →
   receipt only after the biller confirms.
2. **Safety differentiators:** a much higher bill needs a second yes; "haan lekin..." or "800 nahi, 80" never pays;
   a caller pushing them ("bank wale bol rahe hain") makes BolPay ask again; the scam question; limits; Stop all
   payments; family approver adds a second yes but can never approve for the person.
3. **Supporting features (one slide, at the end):** circles, news, pension finder, reminders. Present them as the
   reason an older person opens the app on days with no bill, not as the product.

Keep the demo labelled: "Practice payment" or "Cashfree test money". Never call it a real settlement.

## The five hard questions

**1. Why BolPay and not the voice features of existing apps?**
Existing apps let you *start* a payment by voice and then hand you the same screens. BolPay keeps the whole
payment in the conversation, in eight Indian languages, and puts rules around the one moment that matters: the
yes. Doubt, a question, a changed amount, or someone else pushing never counts as a yes. A family member can watch
and add a second yes without taking over the person's money.

**2. How many older people have used it?**
None yet in a structured study, and we say so. The protocol is in `docs/USABILITY_STUDY.md` with measures chosen
in advance; we will report what we find, including failures.

**3. Can you show a real provider-backed payment?**
The Cashfree integration is written and its full lifecycle is tested against a fake Cashfree: order, checkout,
signed webhook, tampered webhook refused, wrong amount refused, retried webhook paid once, lost webhook recovered
by polling. A live sandbox run needs the account keys set on the server. Real bill settlement needs a licensed
Bharat Connect (BBPS) partner: a payment gateway collects money, it does not pay billers.

**4. What stops an authenticated client from sending a fake "yes"?**
Nothing can prove *who* spoke from text alone, and we do not claim it. What the server enforces: the yes must
answer a single-use challenge the server issued for this signed-in phone, this exact payee or bill and this exact
amount, within five minutes; it is re-checked on the server, refused if it contains any doubt, and its hash is
stored. Identity comes from the signed-in phone (OTP plus a device key) and the phone's own lock, which is
recorded with the payment. And money moves only when the person types their UPI PIN in their own UPI app, which
BolPay never sees. Voice consent is an accessibility layer, not an identity check.

**5. Where is the new-phone rule enforced?**
In `server/payments/orders.js` (`checkDevice`), on order creation and again when the payment starts. It is off by
default (`NEW_DEVICE_WAIT_MINUTES`), because a 24-hour wait locked out people who changed phones; family is told
at once about every new phone either way. The README says exactly this.

## Evidence to point at

- `docs/TEST_REPORT.md`: tests run, passed, failed, skipped, with the database used and the commit.
- Consent benchmark: false authorisations reported separately from accuracy.
- `IMPROVEMENT_PLAN.md`: what the outside review found and what changed.
