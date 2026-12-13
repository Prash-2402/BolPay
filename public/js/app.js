import { LOCALES, ITEM_NAMES, ENGLISH, t, varied, formatDate } from '../../shared/strings.js';
import { detectIntent, detectLanguageName, detectScript, romanHint, looksMarathi, tokens, detectYesNo, detectCommand, detectRetry, parsePin, pinDigits, hasAmountWord, afterCorrection, chosenAmount, mentionsAmount, mayHoldPin } from '../../shared/nlu.js';
import { getBill, unusual, mockPay } from '../../shared/billers.js';
import { publish } from './bus.js';
import { speak, stopSpeaking, canSpeak, setCloud } from './tts.js';
import * as stt from './stt.js';
import * as assistant from './assistant.js';
import { closeIntro, initIntro, lineIcon } from './intro.js';
import { screenText } from '../../shared/screens.js';
import { detectCommandFor } from '../../shared/commands.js';

const $ = id => document.getElementById(id);
const pickerLine = 'भाषा चुनिए · ಭಾಷೆ ಆಯ್ಕೆ ಮಾಡಿ · மொழியைத் தேர்ந்தெடுக்கவும் · భాషను ఎంచుకోండి · ഭാഷ തിരഞ്ഞെടുക്കുക · भाषा निवडा · ভাষা বেছে নিন · Choose a language';
const pickerShort = 'भाषा चुनिए · Choose a language';
const fresh = () => ({ intent:null, biller:null, amount:null, confirmedAmount:null, amountConfirmed:false, wantedAmount:null, failCount:0, receipt:null });
const ctx = { ...fresh(), state:'LANG_SELECT', lang:'hi', lastSpoken:'', ttsRate:0.95, familyNumber:'', forceFail:false };
let generation = 0, mode = 'idle', typed = false, pin = '', micBlocked = false;
let turns = []; // recent conversation for the AI, never including PIN turns
const stale = Symbol('interrupted');
const item = () => ITEM_NAMES[ctx.lang][ctx.intent];
const tr = (key, vars) => t(ctx.lang,key,vars);
const money = amount => '₹' + amount.toLocaleString('en-IN');
const mask = number => '+91 ' + number.slice(0,2) + 'xxx xx' + number.slice(-3);
const awaitsAnswer = () => !['IDLE','PROCESSING','LANG_SELECT'].includes(ctx.state);
function log(line) {
  const row = document.createElement('div');
  row.textContent = line;
  $('log').append(row);
  $('log').scrollTop = $('log').scrollHeight;
}
function element(tag, value, className) {
  const el = document.createElement(tag);
  el.textContent = value;
  if (className) el.className = className;
  return el;
}
function button(text, action, className) {
  const el = element('button', text, className);
  el.type = 'button';
  el.addEventListener('click', action);
  return el;
}
function show(id, visible) { $(id).hidden = !visible; }
function check(id) { if (id !== generation) throw stale; }
function interrupt() {
  ++generation;
  stopSpeaking(); stt.stop(); setMode('idle');
  return generation;
}
// Each UI action owns one turn. Late recognizer results, payment delays and
// cancelled speech continuations cannot advance a newer turn.
async function run(action) {
  const id = interrupt();
  try { await action(id); }
  catch (error) {
    if (error === stale || id !== generation) return;
    log('System: error (' + (error?.name || 'unexpected') + ')');
    interrupt(); clearBill(); setState('IDLE'); display(tr('ready'));
  }
}
function setMode(next) {
  mode = next;
  $('mic').dataset.mode = next;
  $('micUse').setAttribute('href', next === 'speaking' ? '#i-speaker' : '#i-mic');
  const key = { idle:'ready', listening:'listening', thinking:'thinking', speaking:'speaking' }[next];
  const label = tr(key);
  $('micLabel').textContent = ctx.state === 'LANG_SELECT' && next === 'idle' ? '' : label;
  $('mic').setAttribute('aria-label', ctx.state === 'LANG_SELECT' && next === 'idle' ? pickerLine : label);
  show('level', next === 'listening' && stt.recording());
}
function display(text) {
  $('said').textContent = text;
  $('said').classList.toggle('long', text.length > 140);
}
async function utter(id, text, lang = ctx.lang) {
  check(id); ctx.lastSpoken = text;
  display(text); log('BolPay: ' + text); setMode('speaking');
  await speak(text,lang,ctx.ttsRate);
  check(id); setMode('idle');
}
const say = (id,key,vars) => utter(id,varied(ctx.lang,key,vars));
function clearBill() { Object.assign(ctx,fresh()); pin = ''; }
const isWide = () => window.matchMedia('(min-width: 900px)').matches;
function setState(state) {
  // On phones, go back up to the mic and reply at each new step, unless someone is using the test panel.
  if (state !== ctx.state && state !== 'ASK_PIN' && !isWide() && !$('judges').contains(document.activeElement)) window.scrollTo(0,0);
  if (ctx.state === 'ASK_PIN' && state !== 'ASK_PIN') $('testInput').value = '';
  ctx.state = state;
  ctx.failCount = 0;
  if (state === 'IDLE') turns = [];
  if (state !== 'ASK_PIN') pin = '';
  render();
}
function warnings() {
  const lines = [];
  if (!window.isSecureContext) lines.push('Microphone needs https or http://localhost. Typing works meanwhile.');
  if (!stt.supported()) lines.push('Voice input needs Chrome or Edge. You can type below to test.');
  if (micBlocked) lines.push('Microphone access is blocked. Enable it in the browser or type below.');
  if (ctx.state !== 'LANG_SELECT' && !canSpeak(ctx.lang)) lines.push(tr('noVoice'));
  const panel = $('judges');
  if (ctx.state !== 'LANG_SELECT' && !panel.dataset.openedForMic &&
      (!window.isSecureContext || !stt.supported() || micBlocked)) {
    panel.open = true;
    panel.dataset.openedForMic = 'true';
  }
  $('warnings').replaceChildren(...lines.map(line => {
    const warning = element('p',line);
    warning.prepend(lineIcon('alert'));
    return warning;
  }));
  $('engine').textContent = stt.badge.replace(/✓\s*/u, '');
}
// Upcoming bills. Choosing one only reads it out: paying still needs a spoken yes.
function renderHome() {
  const visible = !ctx.receipt && (ctx.state === 'IDLE' || (ctx.state === 'ASK_BILL' && ctx.failCount < 2));
  show('home',visible); show('pensionLink',visible);
  if (!visible) return;
  $('home').replaceChildren(...['electricity','water','gas','mobile'].map(intent => {
    const bill = getBill(intent);
    const row = button('',() => run(id => { clearBill(); ctx.intent = intent; return loadBill(id); }),'due-bill');
    row.append(lineIcon(intent),element('strong',ITEM_NAMES[ctx.lang][intent]));
    if (bill.amount) row.append(element('small',tr('dueLabel') + ': ' + formatDate(ctx.lang,bill.due)),element('b',money(bill.amount)));
    return row;
  }));
  const words = element('span','','row-text'), badge = element('span','','badge');
  badge.append(lineIcon('receipt'));
  words.append(element('strong',screenText(ctx.lang,'Pension schemes')),element('small',screenText(ctx.lang,'Find pensions that may fit you')));
  $('pensionLink').href = '/demo/pension?lang=' + ctx.lang;
  $('pensionLink').replaceChildren(badge,words,lineIcon('arrow'));
}
function renderBill() {
  const visible = ctx.biller && ctx.amount !== null && !ctx.receipt && ['CONFIRM_PAY','SHOCK_CONFIRM','ASK_PIN','PROCESSING','PAY_FAILED'].includes(ctx.state);
  show('bill',visible);
  if (!visible) return;
  $('bill').replaceChildren(element('h2',ctx.biller.name),element('p',tr('consumer') + ' · ' + ctx.biller.consumer,'detail'),
    element('div',money(ctx.amount),'big-amount'),element('div',tr('dueLabel') + ' · ' + formatDate(ctx.lang,ctx.biller.due),'due'));
}
function renderReceipt() {
  const r = ctx.receipt;
  show('receipt',Boolean(r));
  if (!r) return;
  const sms = 'BolPay: Rs ' + r.amount + ' paid to ' + r.biller.name + ' for ' + r.biller.consumer + '. Txn ' + r.txnId + '. BolPay never asks for your PIN on a call.';
  const receipt = $('receipt');
  const previous = receipt.querySelector('details');
  const details = document.createElement('details');
  details.dataset.txnId = r.txnId;
  details.open = previous?.dataset.txnId === r.txnId && previous.open;
  details.append(element('summary',tr('sms')),element('p',tr('consumer') + ' · ' + r.biller.consumer,'detail'),
    element('p','Txn ' + r.txnId + ' · UPI ' + r.upiRef,'detail'),element('div',sms,'sms'));
  const heading = element('h2',tr('receiptTitle'));
  heading.prepend(lineIcon('check'));
  receipt.replaceChildren(heading,element('div',money(r.amount),'big-amount'),
    element('strong',ITEM_NAMES[ctx.lang][r.intent] + ' · ' + r.biller.name),
    element('p',new Date(r.time).toLocaleString(LOCALES[ctx.lang]),'detail'));
  if (r.family) $('receipt').append(element('p',tr('receiptSentTo',{num:r.family})));
  receipt.append(details);
}
function boxes() {
  $('boxes').replaceChildren(...Array.from({length:4},(_,i) => element('span', i < pin.length ? '●' : '–')));
}
function fallback() {
  renderHome();
  const holder = $('fallback');
  holder.replaceChildren();
  const state = ctx.state;
  if (['CONFIRM_PAY','SHOCK_CONFIRM'].includes(state)) {
    const cancel = button(tr('cancelBtn'), () => run(id => cancelPayment(id)), 'negative cancel');
    cancel.prepend(lineIcon('close')); holder.append(cancel);
    return;
  }
  if (ctx.failCount < 2) return;
  if (state === 'ASK_BILL') {
    for (const intent of ['electricity','water','gas','mobile']) {
      const choice = button(ITEM_NAMES[ctx.lang][intent],() => run(id => { ctx.intent = intent; return loadBill(id); }));
      choice.className = 'bill-choice';
      choice.prepend(lineIcon(intent)); holder.append(choice);
    }
  } else if (state === 'ASK_AMOUNT') {
    for (const amount of [99,199,299,499]) holder.append(button(money(amount), () => run(id => readBill(id,amount)), 'amount-choice'));
  } else if (['CONFIRM_INTENT','DONE_ASK_MORE','REMINDER','PAY_FAILED'].includes(state)) {
    for (const yes of [true,false]) {
      const choice = button(tr(yes ? 'yesBtn':'noBtn'),() => run(id => handle(id,yes ? 'yes':'no')),yes ? 'positive':'negative');
      choice.prepend(lineIcon(yes ? 'check' : 'close')); holder.append(choice);
    }
  }
}
function render() {
  const picking = ctx.state === 'LANG_SELECT';
  document.documentElement.lang = ctx.lang;
  show('picker',picking);
  for (const id of ['tools','modeLine','actions','judges']) show(id,!picking);
  $('demo').textContent = tr('demo');
  $('simulateReminder').replaceChildren(lineIcon('bell'),tr('reminderTitle'));
  $('familyLink').replaceChildren(tr('family'),lineIcon('arrow'));
  $('callTitle').textContent = 'BolPay · ' + tr('reminderTitle');
  $('answer').textContent = tr('answer');
  $('dismiss').textContent = tr('cancelBtn');
  $('language').value = ctx.lang;
  $('testInput').type = ctx.state === 'ASK_PIN' ? 'password' : 'text';
  $('testInput').disabled = ctx.state === 'PROCESSING';
  $('mic').disabled = ctx.state === 'PROCESSING';
  $('pinNote').textContent = tr('pin');
  const openingPad = ctx.state === 'ASK_PIN' && $('pad').hidden;
  show('goHome',ctx.state === 'DONE_ASK_MORE');
  $('goHome').replaceChildren(lineIcon('home'),tr('homeBtn'));
  show('pad',ctx.state === 'ASK_PIN');
  boxes(); renderBill(); renderReceipt(); fallback(); warnings(); setMode(mode);
  // Wait for the PIN prompt to be drawn, then bring the whole keypad into view.
  // On phones, always line up its bottom edge so the amount above it stays visible too.
  if (openingPad) setTimeout(() => $('pad').scrollIntoView({ block:isWide() ? 'nearest' : 'end' }));
}
function question() {
  const amt = ctx.amount, last = ctx.biller?.lastMonthAmount;
  switch (ctx.state) {
    case 'ASK_BILL': return varied(ctx.lang,'greet');
    case 'CONFIRM_INTENT': return varied(ctx.lang,'confirmIntent',{item:item()});
    case 'ASK_AMOUNT': return tr('askAmount');
    case 'CONFIRM_PAY': return ctx.intent === 'mobile' ? tr('rechargeRead',{amt}) : tr('billRead',{item:item(),amt,date:formatDate(ctx.lang,ctx.biller.due)});
    case 'SHOCK_CONFIRM': return last ? tr('billShock',{last}) : tr('high');
    case 'ASK_PIN': return tr('askPin');
    case 'PAY_FAILED': return tr('payFail');
    case 'DONE_ASK_MORE': return varied(ctx.lang,'more');
    case 'REMINDER': return tr('reminder');
    default: return tr('ready');
  }
}
async function listen(id) {
  check(id);
  if (typed || !stt.supported() || micBlocked || !window.isSecureContext) return;
  setMode('listening');
  const result = await stt.listen({lang:ctx.lang,state:ctx.state,onLevel:level => {
    if (id !== generation) return;
    $('level').firstElementChild.style.transform = 'scaleX(' + level + ')';
    $('level').setAttribute('aria-valuenow',String(Math.round(level*100)));
  },onThinking:() => { if (id === generation) setMode('thinking'); }});
  check(id); setMode('idle');
  if (result.reason === 'not_allowed') { micBlocked = true; warnings(); }
  if (result.ok) return onHeard(id,result);
  return onFail(id,result.reason);
}
// "lead" is a short natural reply spoken just before the app's own question.
async function reask(id,lead = '',ask = question()) {
  await utter(id,(lead + ' ' + ask).trim());
  if (awaitsAnswer()) await listen(id);
}
async function enter(id,state,lead) { setState(state); await reask(id,lead); }
async function onFail(id,reason,keys = ['notHeard']) {
  ctx.failCount++;
  log('System: ' + reason);
  fallback();
  for (const key of keys) await say(id,key);
  if (ctx.failCount >= 4) {
    if (ctx.state === 'LANG_SELECT') { ctx.failCount = 0; display(pickerShort); return; }
    clearBill(); return enter(id,'IDLE');
  }
  if (ctx.failCount >= 2) await say(id,'showButtons');
  if (awaitsAnswer() || ctx.state === 'LANG_SELECT') await listen(id);
}
async function chooseLanguage(id,lang) {
  ctx.lang = lang;
  if (ctx.state === 'LANG_SELECT') return enter(id,'IDLE');
  render(); await say(id,'langSet'); await reask(id);
}
async function onHeard(id,result) {
  check(id);
  let text = result.text.trim();
  const secret = ctx.state === 'ASK_PIN';
  const meta = [result.confidence ? 'conf ' + result.confidence.toFixed(2) : '', result.detectedLang ? 'lang: ' + result.detectedLang : ''].filter(Boolean);
  log('User: "' + (secret ? '••••' : text) + '"' + (meta.length ? ' (' + meta.join(', ') + ')' : ''));
  if (result.confidence > 0 && result.confidence < 0.6) return onFail(id,'low_confidence');
  if (ctx.state === 'LANG_SELECT') {
    const named = [text,...(result.alternatives || [])].map(detectLanguageName).find(Boolean);
    return named ? chooseLanguage(id,named) : onFail(id,'language_unknown');
  }
  if (['ASK_BILL','CONFIRM_INTENT'].includes(ctx.state) && !detectIntent(text) && !detectYesNo(text,ctx.lang) && !detectCommand(text) && !detectLanguageName(text)) {
    text = result.alternatives?.find(alt => detectIntent(alt)) || text;
  }
  const named = tokens(text).length <= 3 && detectLanguageName(text);
  // Words like "OK" and "recharge" are common in every language, so English is only used when chosen.
  // Hindi and Marathi share a script, so Devanagari words do not move anyone out of Marathi.
  const script = detectScript(text) === 'hi' && (ctx.lang === 'mr' || looksMarathi(text)) ? 'mr' : detectScript(text);
  const lang = named || script || (['hi','kn','ta','te','ml','mr','bn'].includes(result.detectedLang) && result.detectedLang) || romanHint(text);
  if (lang && lang !== ctx.lang) {
    ctx.lang = lang; render(); await say(id,'langSet');
  }
  if (named && !detectIntent(text) && !detectYesNo(text,ctx.lang) && !detectCommand(text)) { ctx.failCount = 0; return reask(id); }
  if (!secret && !holdsSecret(text)) turns = [...turns,{app:ctx.lastSpoken,user:text}].slice(-4);
  // "I need help with my gas bill" is a bill request, not the help command.
  const choosing = ['IDLE','ASK_BILL','DONE_ASK_MORE'].includes(ctx.state);
  const command = detectCommand(text);
  const cmd = choosing && command !== 'stop' && detectIntent(text) ? null : command;
  const retry = ctx.state === 'PAY_FAILED' && cmd === 'repeat' && !mentionsAmount(text) && detectRetry(text,ctx.lang);
  if (retry) return handle(id,retry);
  if (cmd && !(cmd === 'repeat' && ctx.state === 'PAY_FAILED' && mentionsAmount(text))) {
    ctx.failCount = 0; fallback();
    if (cmd === 'stop') { clearBill(); return enter(id,'IDLE'); }
    if (cmd === 'repeat') { await utter(id,ctx.lastSpoken || question()); if (awaitsAnswer()) await listen(id); return; }
    if (cmd === 'slower') { ctx.ttsRate = 0.75; $('speed').value = '0.75'; }
    await say(id,cmd); return reask(id);
  }
  if (choosing && detectCommandFor(text,ctx.lang)?.go === 'pension') { location.href = '/demo/pension?lang=' + ctx.lang; return; }
  if (ctx.state === 'IDLE') {
    clearBill();
    setState('ASK_BILL');
    if (!detectIntent(text) && !assistant.ready()) return reask(id);
  }
  return handle(id,text);
}
function holdsSecret(text) { return ctx.state !== 'ASK_AMOUNT' && mayHoldPin(text,ctx.amount); }
const inRange = amount => amount >= 10 && amount <= 5000;
function facts() {
  const describe = (intent,bill,amount) => ({ item:ENGLISH[intent], name:ITEM_NAMES[ctx.lang][intent], biller:bill.name,
    amount, lastMonthAmount:bill.lastMonthAmount, dueDate:formatDate(ctx.lang,bill.due) });
  const receipt = ctx.receipt;
  if (receipt) return { ...describe(receipt.intent,receipt.biller,receipt.amount), paid:true };
  if (ctx.biller) return { ...describe(ctx.intent,ctx.biller,ctx.amount), paid:false };
  return { item:ctx.intent && ENGLISH[ctx.intent], name:ctx.intent && item(), paid:false,
    bills:Object.keys(ITEM_NAMES.hi).map(intent => { const bill = getBill(intent); return describe(intent,bill,bill.amount); }) };
}
// "No, do something else": more words after the refusal could be a new request, so let the AI check.
function asksForOther(text) {
  const rest = afterCorrection(text);
  return rest !== text.trim() && tokens(rest).length >= 2;
}
// Short, clear answers are handled at once. Everything else also goes to the AI when it is available.
async function understand(id,text,yesNo) {
  if (!assistant.ready() || ['IDLE','ASK_PIN','PROCESSING'].includes(ctx.state) || holdsSecret(text)) return null;
  const refusingPayment = yesNo === 'no' && ['CONFIRM_PAY','SHOCK_CONFIRM'].includes(ctx.state) && !mentionsAmount(text) && !detectIntent(text) && !asksForOther(text);
  if (refusingPayment || (yesNo && tokens(text).length <= 4 && !detectIntent(text) && !mentionsAmount(text) && !asksForOther(text))) return null;
  setMode('thinking');
  const result = await assistant.ask({ text,lang:ctx.lang,state:ctx.state,facts:facts(),history:turns.slice(0,-1) });
  check(id); setMode('idle');
  return result;
}
// Answers the user naturally, then repeats the current question in the app's exact words.
function converse(id,lead) {
  ctx.failCount++; fallback();
  return reask(id,lead,ctx.state === 'ASK_BILL' ? tr('options') : question());
}
function chooseIntent(id,text,intent,ai) {
  const amount = intent === 'mobile' ? chosenAmount(text,ctx.lang) ?? ai?.amount : null;
  ctx.intent = intent;
  ctx.wantedAmount = inRange(amount) ? amount : null;
  return enter(id,'CONFIRM_INTENT',ai?.reply);
}
async function readBill(id,amount) {
  ctx.biller = getBill(ctx.intent);
  ctx.amount = amount ?? ctx.biller.amount;
  ctx.confirmedAmount = ctx.amount; // snapshot the amount actually presented
  ctx.amountConfirmed = false;
  return enter(id,'CONFIRM_PAY');
}
function loadBill(id) { return ctx.intent !== 'mobile' ? readBill(id) : ctx.wantedAmount ? readBill(id,ctx.wantedAmount) : enter(id,'ASK_AMOUNT'); }
async function cancelPayment(id) {
  clearBill(); setState('DONE_ASK_MORE'); await say(id,'cancelled'); await reask(id);
}
// The user asked for a different amount while approving one. It never counts as approval:
// the new amount is read out, and it needs its own yes.
async function changeAmount(id,amount) {
  if (ctx.intent !== 'mobile') { await say(id,'fullBill'); return reask(id); }
  if (amount === null) { await say(id,'amountUnclear'); return reask(id); }
  if (!inRange(amount)) { await say(id,'amountRange'); return reask(id); }
  await say(id,'amountChanged');
  return readBill(id,amount);
}
async function handle(id,text) {
  const finalWords = afterCorrection(text);
  let yesNo = detectYesNo(text,ctx.lang), intent = detectIntent(finalWords) ?? detectIntent(text);
  const paying = ['CONFIRM_PAY','SHOCK_CONFIRM'].includes(ctx.state);
  const ai = await understand(id,text,yesNo);
  // Off-topic questions always get the same short line, which also reuses its saved audio.
  if (ai?.offTopic) ai.reply = tr('unknown');
  // The AI may suggest a new amount if the user said a number, or said no and asked for something else.
  // It is never approval: the new amount is read out and needs its own yes.
  const said = mentionsAmount(text);
  const newAmount = chosenAmount(text,ctx.lang) ?? (said || asksForOther(text) ? ai?.amount ?? null : null);
  // After a failed payment, the same rules stop a new request from retrying the old amount.
  if (paying || ctx.state === 'PAY_FAILED') {
    const agreed = yesNo === 'yes' || (!paying && ai?.answer === 'yes');
    const otherBill = ai?.intent ?? detectIntent(finalWords);
    if (otherBill && otherBill !== ctx.intent && !agreed) { clearBill(); return chooseIntent(id,text,otherBill,ai); }
    if (newAmount !== null && newAmount !== ctx.amount && newAmount >= 10) return changeAmount(id,newAmount);
    // Any other number means this is not a clear yes to the amount that was read out.
    if (said && agreed && newAmount !== ctx.amount) return changeAmount(id,null);
    if (agreed && otherBill && otherBill !== ctx.intent) return reask(id);
  }
  if (paying) {
    // Safety rule: only the user's own clear yes can approve a payment. The AI can only stop one.
    if (yesNo === 'yes' && ((ai && ai.answer !== 'yes') || (intent && intent !== ctx.intent))) yesNo = null;
    if (!yesNo && ai?.answer === 'no') yesNo = 'no';
  } else if (ai) {
    if (ai.answer !== 'unclear' && yesNo !== 'no') yesNo = ai.answer;
    intent = ai.intent ?? intent;
  }
  switch(ctx.state) {
    case 'ASK_BILL':
      if (intent) return chooseIntent(id,text,intent,ai);
      if (ai?.reply) return converse(id,ai.reply);
      return onFail(id,'unknown',['unknown','options']);
    case 'CONFIRM_INTENT':
      if (intent && intent !== ctx.intent) return chooseIntent(id,text,intent,ai);
      // "Yes, but make it 500": use the new amount. It is still read out and needs a yes.
      if (ctx.intent === 'mobile' && inRange(newAmount)) { ctx.wantedAmount = newAmount; return loadBill(id); }
      if (yesNo === 'no') { clearBill(); return enter(id,'ASK_BILL'); }
      if (yesNo === 'yes') return loadBill(id);
      break;
    case 'ASK_AMOUNT': {
      const refused = yesNo === 'no';
      const amount = chosenAmount(text,ctx.lang) ?? (refused && !said ? null : ai?.amount ?? null);
      if (amount === null && refused && !pinDigits(text) && !hasAmountWord(text)) return cancelPayment(id);
      if (amount === null && ai?.reply) return converse(id,ai.reply);
      if (amount === null) return onFail(id,'amount_unclear',['amountUnclear']);
      if (amount < 10 || amount > 5000) return onFail(id,'amount_range',['amountRange']);
      return readBill(id,amount);
    }
    case 'CONFIRM_PAY':
    case 'SHOCK_CONFIRM':
      if (yesNo === 'no') return cancelPayment(id);
      if (yesNo === 'yes') {
        if (ctx.state === 'CONFIRM_PAY' && unusual(ctx.intent,ctx.amount,ctx.biller.lastMonthAmount)) {
          setState('SHOCK_CONFIRM');
          publish({type:'alert',item:ctx.intent,amount:ctx.amount,lastMonthAmount:ctx.biller.lastMonthAmount,time:new Date().toISOString()},ctx.familyNumber);
          await utter(id,question());
          if (ctx.familyNumber) await say(id,'familyAlerted');
          return listen(id);
        }
        ctx.amountConfirmed = true; return enter(id,'ASK_PIN');
      }
      break;
    case 'ASK_PIN':
      // A clear refusal cancels. A refusal mixed with digits is ambiguous, so never pay on it.
      if (yesNo === 'no' && !pinDigits(text)) return cancelPayment(id);
      if (yesNo !== 'no' && parsePin(text)) return payment(id);
      return onFail(id,'pin_unclear',['pinUnclear']);
    case 'PAY_FAILED':
      if (yesNo === 'yes') return enter(id,'ASK_PIN');
      if (yesNo === 'no') { clearBill(); return enter(id,'DONE_ASK_MORE'); }
      break;
    case 'DONE_ASK_MORE':
      if (intent && (yesNo !== 'no' || ai?.intent)) { clearBill(); return chooseIntent(id,text,intent,ai); }
      if (yesNo === 'no') { clearBill(); setState('IDLE'); await say(id,'bye'); return; }
      if (yesNo === 'yes') { clearBill(); return enter(id,'ASK_BILL'); }
      break;
    case 'REMINDER':
      if (yesNo === 'yes') { ctx.intent = 'water'; return readBill(id); }
      if (yesNo === 'no') { clearBill(); setState('IDLE'); await say(id,'cancelled'); return; }
      break;
    default: return;
  }
  if (ai?.reply) return converse(id,ai.reply);
  return onFail(id,'answer_unclear',['yesNo']);
}
async function payment(id) {
  pin = ''; $('testInput').value = '';
  setState('PROCESSING');
  await say(id,'processing'); setMode('thinking');
  await new Promise(resolve => setTimeout(resolve,1500)); check(id);
  const result = await mockPay(ctx); check(id);
  ctx.forceFail = $('force').checked = false;
  const event = { item:ctx.intent,amount:ctx.amount,biller:ctx.biller.name,lang:ctx.lang,time:new Date().toISOString() };
  if (!result.ok) {
    publish({...event,type:'payment_failed'},ctx.familyNumber);
    return enter(id,'PAY_FAILED');
  }
  ctx.receipt = { ...result,intent:ctx.intent,amount:ctx.amount,biller:ctx.biller,family:ctx.familyNumber ? mask(ctx.familyNumber) : '' };
  publish({...event,type:'receipt',txnId:result.txnId,time:result.time},ctx.familyNumber);
  setState('DONE_ASK_MORE');
  await say(id,ctx.intent === 'mobile' ? 'successRecharge':'success',{amt:ctx.amount,item:item()});
  if (ctx.receipt.family) await say(id,'familySent',{num:ctx.receipt.family});
  await say(id,'scamWarning'); await reask(id);
}
function addKey(value) {
  if (ctx.state !== 'ASK_PIN') return;
  if (value === '⌫') pin = pin.slice(0,-1);
  else if (value !== '✓') pin = (pin + value).slice(0,4);
  boxes();
  if (pin.length === 4) { pin = ''; log('User: "••••"'); run(payment); }
  else if (value === '✓') run(id => onFail(id,'pin_unclear',['pinUnclear']));
}
for (const key of '123456789⌫0✓') {
  const keyButton = button(key,() => addKey(key));
  const icon = { '⌫':'backspace', '✓':'check' }[key];
  if (icon) {
    keyButton.replaceChildren(lineIcon(icon));
    keyButton.setAttribute('aria-label', key === '⌫' ? 'Delete digit' : 'Submit PIN');
  }
  $('keys').append(keyButton);
}
document.addEventListener('keydown', event => {
  if (ctx.state !== 'ASK_PIN' || event.ctrlKey || event.metaKey || event.altKey ||
      event.target.closest('input,select,textarea') || event.repeat) return;
  if (/^\d$/.test(event.key) || event.key === 'Backspace') {
    event.preventDefault();
    addKey(event.key === 'Backspace' ? '⌫' : event.key);
  }
});
document.addEventListener('click',e => {
  const lang = e.target.closest('[data-lang]')?.dataset.lang;
  if (lang && ctx.state !== 'PROCESSING') run(id => chooseLanguage(id,lang));
});
$('language').onchange = () => { const lang = $('language').value; if (ctx.state !== 'PROCESSING') run(id => chooseLanguage(id,lang)); };
$('mic').onclick = () => {
  const previous = mode;
  typed = false; micBlocked = false;
  run(async id => {
    if (previous === 'listening') {
      if (ctx.state === 'LANG_SELECT') { display(pickerShort); return; }
      clearBill(); return enter(id,'IDLE');
    }
    if (ctx.state === 'LANG_SELECT') {
      if (previous !== 'speaking') {
        const parts = pickerLine.split(' · ');
        for (const [i,lang] of ['hi','kn','ta','te','ml','mr','bn','en'].entries()) await utter(id,parts[i],lang);
      }
      return listen(id);
    }
    if (ctx.state === 'IDLE') {
      clearBill();
      if (previous === 'speaking') { setState('ASK_BILL'); return listen(id); }
      return enter(id,'ASK_BILL');
    }
    return listen(id);
  });
};
$('testForm').onsubmit = e => {
  e.preventDefault();
  if (ctx.state === 'PROCESSING') return;
  const text = $('testInput').value.trim(); $('testInput').value = '';
  if (!text) return;
  typed = true; run(id => onHeard(id,{text,confidence:null,detectedLang:null}));
};
$('silence').onclick = () => {
  if (ctx.state === 'PROCESSING') return;
  typed = true;
  run(id => { if (ctx.state === 'IDLE') setState('ASK_BILL'); return onFail(id,'no_speech'); });
};
$('reset').onclick = () => run(id => { clearBill(); typed = true; ctx.forceFail = $('force').checked = false; $('log').replaceChildren(); $('testInput').value = ''; return enter(id,'IDLE'); });
// Shown once a payment is finished or cancelled. Also stops any reply that is still being spoken.
$('goHome').onclick = () => {
  $('mic').focus({ preventScroll:true });
  run(id => { clearBill(); return enter(id,'IDLE'); });
};
$('force').onchange = () => { ctx.forceFail = $('force').checked; };
$('speed').onchange = () => { ctx.ttsRate = Number($('speed').value); };
$('settingsToggle').onclick = () => { const open = $('settings').hidden; show('settings',open); $('settingsToggle').setAttribute('aria-expanded',String(open)); };
$('contactForm').onsubmit = e => {
  e.preventDefault(); const number = $('phone').value.trim();
  if (!/^[6-9]\d{9}$/.test(number)) return;
  ctx.familyNumber = number; $('phone').value = ''; $('saved').textContent = 'Saved · ' + mask(number);
};
$('simulateReminder').onclick = () => {
  if (ctx.state === 'PROCESSING') return;
  interrupt(); clearBill(); setState('IDLE'); display(tr('ready')); $('call').showModal();
};
$('dismiss').onclick = () => $('call').close();
$('answer').onclick = () => {
  $('call').close();
  publish({type:'reminder',item:'water',due:getBill('water').due.toISOString()},ctx.familyNumber);
  run(id => enter(id,'REMINDER'));
};
window.addEventListener('bolpayvoices',warnings);
window.addEventListener('bolpayengine',warnings);
render();
// Turns on whatever AI features this visitor can use. Runs on load and after the access code is entered.
async function connectCloud() {
  try {
    const { gemini, locked } = await (await fetch('/api/config')).json();
    assistant.setEnabled(Boolean(gemini)); setCloud(Boolean(gemini));
    show('accessForm',Boolean(locked));
  } catch { log('System: using built-in replies and browser voice'); }
  await stt.init();
  warnings();
}
const sendCode = code => fetch('/api/unlock', { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ code }) });
$('accessForm').onsubmit = async e => {
  e.preventDefault();
  const code = $('accessCode').value;
  $('accessCode').value = '';
  $('accessStatus').textContent = '';
  try {
    const response = await sendCode(code);
    if (response.ok) {
      // Stop the current turn first, so the voice service does not change in the middle of it.
      interrupt();
      await connectCloud();
      $('accessStatus').textContent = 'AI features are on.';
    } else $('accessStatus').textContent = response.status === 429 ? 'Too many attempts. Wait a minute, then try again.' : 'That code is not right. Check it and try again.';
  } catch { $('accessStatus').textContent = 'Could not check the code. Check your connection and try again.'; }
};
// A private link ends in #code=... Browsers never send that part to the server when they load the page.
// It is removed from the address bar first, so it does not show up in screenshots or recordings.
async function start() {
  const linkCode = new URLSearchParams(location.hash.slice(1)).get('code');
  if (linkCode) {
    history.replaceState(null,'',location.pathname + location.search);
    try {
      if (!(await sendCode(linkCode)).ok) log('System: the access code in this link did not work');
    } catch { log('System: could not check the access code in this link'); }
  }
  await connectCloud();
}
start().catch(() => log('System: voice configuration unavailable'));

initIntro({ onOpen: interrupt });
// Coming back from the pension page: straight to the bills, in the same language.
const returning = new URLSearchParams(location.search).get('lang');
if (Object.hasOwn(LOCALES,returning ?? '')) { ctx.lang = returning; closeIntro(); setState('IDLE'); display(tr('ready')); history.replaceState(null,'',location.pathname); }
