// Pure dialogue state machine for the app, ported from handle()/onHeard() in public/js/app.js.
// No DOM, no timers, no network. Input: (ctx, event). Output: { ctx, say, effects, listen }.
//   say:     [{ key, vars, varied }]  -> the adapter turns these into text with t()/varied() and speaks them
//   effects: [{ type, ... }]          -> fetchBill {intent, amount?}, createOrder {intent, amount, consentText},
//                                        paidTotal {last, intent} (what was paid this or last month), stopAll (lock payments now), familyAlert {...}, askAI (adapter-side, see needsAi)
//   listen:  true when the app should listen for an answer next
// Events:
//   { type:'heard', text, ai? }   ai = checked assistant result or null (adapter calls needsAi() first)
//   { type:'tap', action, value? } action: 'bill' | 'amount' | 'yes' | 'no' | 'cancel' | 'stop'
//   { type:'silence' }            nothing understood / no speech
//   { type:'bill', bill }         server fetch result: { name, amount, lastMonthAmount, due }
//   { type:'paid', result }       { ok: true } only after the partner confirms; { ok:false } otherwise
//   { type:'paidTotal', rupees }  answer to the paidTotal effect; null when it could not be read
//   { type:'lang', lang }
// Safety: only the user's own clear yes moves CONFIRM_PAY/SHOCK_CONFIRM to createOrder. The AI can only stop.
import { detectIntent, detectLanguageName, detectScript, looksMarathi, romanHint, tokens, detectYesNo, detectCommand, detectScam, detectRetry, hasAmountWord, pinDigits, afterCorrection, chosenAmount, mentionsAmount, detectPaidQuestion } from './nlu.js';
import { unusual } from './billers.js';

export const STATES = ['IDLE', 'ASK_BILL', 'CONFIRM_INTENT', 'ASK_AMOUNT', 'FETCHING', 'CONFIRM_PAY', 'SHOCK_CONFIRM', 'PROCESSING', 'PAY_FAILED', 'DONE_ASK_MORE', 'REMINDER'];
const AWAITS = ['ASK_BILL', 'CONFIRM_INTENT', 'ASK_AMOUNT', 'CONFIRM_PAY', 'SHOCK_CONFIRM', 'PAY_FAILED', 'DONE_ASK_MORE', 'REMINDER'];

const freshBill = () => ({ intent: null, bill: null, amount: null, confirmedAmount: null, wantedAmount: null, consentText: null, firstYes: null });
export function initial(lang = 'hi') { return { ...freshBill(), state: 'IDLE', lang, failCount: 0, slower: false }; }

const inRange = a => a != null && a >= 10 && a <= 5000;

function out(ctx) { return { ctx, say: [], effects: [], listen: false }; }
const line = (r, key, vars, varied = false) => { r.say.push({ key, vars, varied }); return r; };

// The app's own question for the current state.
export function question(ctx) {
  const amt = ctx.amount, last = ctx.bill?.lastMonthAmount;
  switch (ctx.state) {
    case 'ASK_BILL': return { key: 'greet', varied: true };
    case 'CONFIRM_INTENT': return { key: 'confirmIntent', vars: { intent: ctx.intent }, varied: true };
    case 'ASK_AMOUNT': return { key: 'askAmount' };
    case 'CONFIRM_PAY': return ctx.intent === 'scan' ? { key: 'scanRead', vars: { name: ctx.bill?.name, amt } } : ctx.intent === 'mobile' ? { key: 'rechargeRead', vars: { amt } } : { key: 'billRead', vars: { intent: ctx.intent, amt, due: ctx.bill?.due } };
    case 'SHOCK_CONFIRM': return last ? { key: 'billShock', vars: { last } } : { key: 'high' };
    case 'PAY_FAILED': return { key: 'payFail' };
    case 'DONE_ASK_MORE': return { key: 'more', varied: true };
    case 'REMINDER': return { key: 'reminder' };
    default: return { key: 'ready' };
  }
}

function setState(ctx, state) { return { ...ctx, state, failCount: 0, ...(state === 'IDLE' ? freshBill() : {}) }; }

// enter(): move to a state, optionally say a lead line, then ask that state's question.
function enter(ctx, state, lead) {
  const r = out(setState(ctx, state));
  if (lead) line(r, 'aiReply', { text: lead });
  const q = question(r.ctx); r.say.push(q);
  r.listen = AWAITS.includes(state);
  return r;
}
function reask(ctx, lead, ask) {
  const r = out(ctx);
  if (lead) line(r, 'aiReply', { text: lead });
  r.say.push(ask || question(ctx));
  r.listen = AWAITS.includes(ctx.state);
  return r;
}
function fail(ctx, keys = ['notHeard']) {
  const c = { ...ctx, failCount: ctx.failCount + 1 };
  if (c.failCount >= 4) { const r = enter({ ...c, ...freshBill() }, 'IDLE'); r.say.unshift(...keys.map(key => ({ key }))); return r; }
  const r = out(c);
  for (const key of keys) line(r, key);
  if (c.failCount >= 2) line(r, 'showButtons'); // adapter shows backup buttons when failCount >= 2
  r.listen = AWAITS.includes(c.state);
  return r;
}
function converse(ctx, lead) {
  const c = { ...ctx, failCount: ctx.failCount + 1 };
  return reask(c, lead, c.state === 'ASK_BILL' ? { key: 'options' } : question(c));
}

function chooseIntent(ctx, text, intent, ai) {
  const amount = intent === 'mobile' ? chosenAmount(text, ctx.lang) ?? ai?.amount ?? null : null;
  return enter({ ...ctx, ...freshBill(), intent, wantedAmount: inRange(amount) ? amount : null }, 'CONFIRM_INTENT', ai?.reply);
}
// Bills come from the server; recharges use the amount the user chose.
function loadBill(ctx) {
  if (ctx.intent !== 'mobile') { const r = out(setState(ctx, 'FETCHING')); r.effects.push({ type: 'fetchBill', intent: ctx.intent }); line(r, 'checkingBill'); return r; }
  if (ctx.wantedAmount) return readBill(ctx, { name: null, amount: ctx.wantedAmount, lastMonthAmount: null, due: null });
  return enter(ctx, 'ASK_AMOUNT');
}
function readBill(ctx, bill, amount) {
  const a = amount ?? bill.amount;
  return enter({ ...ctx, bill, amount: a, confirmedAmount: a }, 'CONFIRM_PAY'); // snapshot the amount actually presented
}
function cancelPayment(ctx) {
  const r = out(setState({ ...ctx, ...freshBill() }, 'DONE_ASK_MORE'));
  line(r, 'cancelled'); r.say.push(question(r.ctx)); r.listen = true;
  return r;
}
// A different amount while approving never counts as approval: read out again, needs its own yes.
function changeAmount(ctx, amount) {
  if (ctx.intent === 'scan') return reask(ctx); // the amount cannot be changed by talking: hear it again, or say no
  if (ctx.intent !== 'mobile') { const r = reask(ctx); r.say.unshift({ key: 'fullBill' }); return r; }
  if (amount === null) { const r = reask(ctx); r.say.unshift({ key: 'amountUnclear' }); return r; }
  if (!inRange(amount)) { const r = reask(ctx); r.say.unshift({ key: 'amountRange' }); return r; }
  const r = readBill(ctx, { ...(ctx.bill || {}), amount }, amount);
  r.say.unshift({ key: 'amountChanged' });
  return r;
}
function asksForOther(text) {
  const rest = afterCorrection(text);
  return rest !== text.trim() && tokens(rest).length >= 2;
}

// Whether the adapter should ask the AI before calling step() with this text (port of understand()).
export function needsAi(ctx, text) {
  if (['IDLE', 'PROCESSING', 'FETCHING'].includes(ctx.state)) return false;
  const yesNo = detectYesNo(text, ctx.lang);
  const refusingPayment = yesNo === 'no' && ['CONFIRM_PAY', 'SHOCK_CONFIRM'].includes(ctx.state) && !mentionsAmount(text) && !detectIntent(text) && !asksForOther(text);
  if (refusingPayment || (yesNo && tokens(text).length <= 4 && !detectIntent(text) && !mentionsAmount(text) && !asksForOther(text))) return false;
  return true;
}

function heard(ctx0, text0, ai) {
  let ctx = ctx0, text = String(text0 || '').trim();
  const pre = [];
  const named = tokens(text).length <= 3 && detectLanguageName(text);
  const script = detectScript(text);
  const lang = named || (script === 'hi' && (ctx.lang === 'mr' || looksMarathi(text)) ? 'mr' : script) || romanHint(text);
  if (lang && lang !== ctx.lang) { ctx = { ...ctx, lang }; pre.push({ key: 'langSet' }); }
  const withPre = r => { r.say.unshift(...pre); return r; };
  if (named && !detectIntent(text) && !detectYesNo(text, ctx.lang) && !detectCommand(text)) return withPre(reask({ ...ctx, failCount: 0 }));

  const choosing = ['IDLE', 'ASK_BILL', 'DONE_ASK_MORE'].includes(ctx.state);
  // "How much did I pay this month?" only reads history; it is never heard as an answer while paying.
  const asked = choosing && detectPaidQuestion(text);
  if (asked) { const r = out({ ...setState(ctx, 'DONE_ASK_MORE'), ...freshBill(), asked }); r.effects.push({ type: 'paidTotal', ...asked }); return withPre(r); }
  // Fraud comes first, in every state: stop all payments, then show where to get help.
  if (detectScam(text)) { const r = out(setState({ ...ctx, failCount: 0 }, 'IDLE')); r.say = [{ key: 'scamStop' }]; r.listen = false; r.effects.push({ type: 'stopAll' }); return withPre(r); }
  const command = detectCommand(text);
  const cmd = choosing && command !== 'stop' && detectIntent(text) ? null : command;
  const retry = ctx.state === 'PAY_FAILED' && cmd === 'repeat' && !mentionsAmount(text) && detectRetry(text, ctx.lang);
  if (retry) return withPre(decide(ctx, retry, null));
  if (cmd && !(cmd === 'repeat' && ctx.state === 'PAY_FAILED' && mentionsAmount(text))) {
    ctx = { ...ctx, failCount: 0 };
    if (cmd === 'stop') return withPre(enter(ctx, 'IDLE'));
    if (cmd === 'repeat') { const r = reask(ctx); r.effects.push({ type: 'repeatLast' }); r.say = []; return withPre(r); }
    if (cmd === 'slower') ctx = { ...ctx, slower: true };
    const r = reask(ctx); r.say.unshift({ key: cmd }); return withPre(r);
  }
  if (ctx.state === 'IDLE') {
    ctx = setState(ctx, 'ASK_BILL');
    if (!detectIntent(text) && !ai) return withPre(reask(ctx));
  }
  return withPre(decide(ctx, text, ai));
}

// Port of handle(): every safety rule from PRODUCTION_README.md section 8 applies here.
function decide(ctx, text, ai) {
  const finalWords = afterCorrection(text);
  let yesNo = detectYesNo(text, ctx.lang), intent = detectIntent(finalWords) ?? detectIntent(text);
  const paying = ['CONFIRM_PAY', 'SHOCK_CONFIRM'].includes(ctx.state);
  if (ai?.offTopic) ai = { ...ai, reply: null, offTopicLine: true };
  const said = mentionsAmount(text);
  const newAmount = chosenAmount(text, ctx.lang) ?? (said || asksForOther(text) ? ai?.amount ?? null : null);
  if (paying || ctx.state === 'PAY_FAILED') {
    const agreed = yesNo === 'yes' || (!paying && ai?.answer === 'yes');
    const otherBill = ai?.intent ?? detectIntent(finalWords);
    if (otherBill && otherBill !== ctx.intent && !agreed) return chooseIntent(ctx, text, otherBill, ai);
    if (newAmount !== null && newAmount !== ctx.amount && newAmount >= 10) return changeAmount(ctx, newAmount);
    if (said && agreed && newAmount !== ctx.amount) return changeAmount(ctx, null);
    if (agreed && otherBill && otherBill !== ctx.intent) return reask(ctx);
  }
  if (paying) {
    if (yesNo === 'yes' && ((ai && ai.answer !== 'yes') || (intent && intent !== ctx.intent))) yesNo = null;
    if (!yesNo && ai?.answer === 'no') yesNo = 'no';
  } else if (ai) {
    if (ai.answer !== 'unclear' && yesNo !== 'no') yesNo = ai.answer;
    intent = ai.intent ?? intent;
  }
  const lead = ai?.offTopicLine ? null : ai?.reply;
  const offTopic = r => { if (ai?.offTopicLine) r.say.unshift({ key: 'unknown' }); return r; };
  switch (ctx.state) {
    case 'ASK_BILL':
      if (intent) return chooseIntent(ctx, text, intent, ai);
      if (lead) return converse(ctx, lead);
      return offTopic(fail(ctx, ['unknown', 'options']));
    case 'CONFIRM_INTENT':
      if (intent && intent !== ctx.intent) return chooseIntent(ctx, text, intent, ai);
      if (ctx.intent === 'mobile' && inRange(newAmount)) return loadBill({ ...ctx, wantedAmount: newAmount });
      if (yesNo === 'no') return enter({ ...ctx, ...freshBill() }, 'ASK_BILL');
      if (yesNo === 'yes') return loadBill(ctx);
      break;
    case 'ASK_AMOUNT': {
      const refused = yesNo === 'no';
      const amount = chosenAmount(text, ctx.lang) ?? (refused && !said ? null : ai?.amount ?? null);
      if (amount === null && refused && !pinDigits(text) && !hasAmountWord(text)) return cancelPayment(ctx);
      if (amount === null && lead) return converse(ctx, lead);
      if (amount === null) return fail(ctx, ['amountUnclear']);
      if (amount < 10 || amount > 5000) return fail(ctx, ['amountRange']);
      return readBill(ctx, { name: null, amount, lastMonthAmount: null, due: null }, amount);
    }
    case 'CONFIRM_PAY':
    case 'SHOCK_CONFIRM':
      if (yesNo === 'no') return cancelPayment(ctx);
      if (yesNo === 'yes') {
        if (ctx.state === 'CONFIRM_PAY' && ctx.bill?.lastMonthAmount != null && unusual(ctx.intent, ctx.amount, ctx.bill.lastMonthAmount)) {
          const r = enter({ ...ctx, firstYes: { utterance: text, lang: ctx.lang } }, 'SHOCK_CONFIRM');
          r.effects.push({ type: 'familyAlert', intent: ctx.intent, amount: ctx.amount, lastMonthAmount: ctx.bill.lastMonthAmount });
          return r;
        }
        // Rule 2: the amount approved is exactly the amount read out.
        if (ctx.amount !== ctx.confirmedAmount) return changeAmount(ctx, ctx.amount);
        const r = out(setState({ ...ctx, consentText: text }, 'PROCESSING'));
        line(r, 'processing');
        r.effects.push({ type: 'createOrder', intent: ctx.intent, amount: ctx.confirmedAmount, consentText: text, lang: ctx.lang, firstYes: ctx.state === 'SHOCK_CONFIRM' ? ctx.firstYes : null });
        return r;
      }
      break;
    case 'PAY_FAILED':
      if (yesNo === 'yes') return enter(ctx, 'CONFIRM_PAY'); // read out again; a new yes is needed
      if (yesNo === 'no') return enter({ ...ctx, ...freshBill() }, 'DONE_ASK_MORE');
      break;
    case 'DONE_ASK_MORE':
      if (intent && (yesNo !== 'no' || ai?.intent)) return chooseIntent(ctx, text, intent, ai);
      if (yesNo === 'no') { const r = out(setState(ctx, 'IDLE')); line(r, 'bye'); return r; }
      if (yesNo === 'yes') return enter({ ...ctx, ...freshBill() }, 'ASK_BILL');
      break;
    case 'REMINDER':
      if (yesNo === 'yes') return loadBill({ ...ctx, intent: ctx.intent || 'water' });
      if (yesNo === 'no') { const r = out(setState(ctx, 'IDLE')); line(r, 'cancelled'); return r; }
      break;
    default: return out(ctx);
  }
  if (lead) return converse(ctx, lead);
  return offTopic(fail(ctx, ['yesNo']));
}

export function step(ctx, event) {
  switch (event.type) {
    case 'heard': return heard(ctx, event.text, event.ai || null);
    case 'silence': return fail(ctx);
    case 'lang': return reask({ ...ctx, lang: event.lang }, null);
    case 'bill':
      if (ctx.state !== 'FETCHING') return out(ctx);
      if (!event.bill) return fail(setState(ctx, 'ASK_BILL'), ['billUnavailable']);
      return readBill(ctx, event.bill);
    case 'paid': {
      if (ctx.state !== 'PROCESSING') return out(ctx);
      // Rule 11: "paid" only after the partner confirms.
      if (!event.result?.ok) return enter(ctx, 'PAY_FAILED');
      const r = out(setState(ctx, 'DONE_ASK_MORE'));
      line(r, ctx.intent === 'mobile' ? 'successRecharge' : 'success', { amt: ctx.amount, intent: ctx.intent });
      line(r, 'scamWarning');
      r.say.push(question(r.ctx)); r.listen = true;
      return r;
    }
    case 'paidTotal': {
      if (!ctx.asked) return out(ctx);
      const { last, intent } = ctx.asked, amt = event.rupees, when = last ? 'paidLast' : 'paidThis';
      const r = out({ ...ctx, asked: null });
      if (amt == null) line(r, 'paidUnknown'); else if (intent) line(r, when + 'Item', { amt, intent }); else line(r, amt ? when : when + 'None', { amt });
      r.say.push(question(r.ctx)); r.listen = true;
      return r;
    }
    case 'tap': {
      const { action, value } = event;
      if (action === 'stop') return enter(ctx, 'IDLE');
      if (action === 'cancel' && ['CONFIRM_PAY', 'SHOCK_CONFIRM'].includes(ctx.state)) return cancelPayment(ctx);
      if (action === 'bill') return loadBill({ ...ctx, ...freshBill(), intent: value });
      if (action === 'amount' && ctx.state === 'ASK_AMOUNT' && inRange(value)) return readBill(ctx, { name: null, amount: value, lastMonthAmount: null, due: null }, value);
      // A tapped Yes on the confirm screen counts as the user's own yes (big Yes button, section 7.3).
      if (action === 'yes' || action === 'no') return decide(ctx, action === 'yes' ? 'yes' : 'no', null);
      return out(ctx);
    }
    default: return out(ctx);
  }
}

// Turns a say entry into text: intent -> item name, due -> date.
import { t, varied, ITEM_NAMES, formatDate } from './strings.js';
export function lineText(lang, s) {
  if (s.key === 'aiReply') return String(s.vars?.text ?? ''); // AI replies are checked on the server before speaking
  const v = { ...(s.vars || {}) };
  if (v.intent) v.item = ITEM_NAMES[lang][v.intent] ?? ''; // a scanned bill of another kind is just "your bill"
  if (v.due) v.date = formatDate(lang, new Date(v.due));
  return (s.varied ? varied(lang, s.key, v) : t(lang, s.key, v)).replace(/ {2,}/g, ' ');
}
