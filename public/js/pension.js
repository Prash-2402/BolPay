// Pension schemes on the website: the same questions and rules as the app. Answers stay in this page's memory only;
// they are never sent, saved or put in the address. Every spoken answer is read back and needs a yes.
import { LOCALES, t } from '../../shared/strings.js';
import { screenText } from '../../shared/screens.js';
import { detectYesNo } from '../../shared/nlu.js';
import { MYSCHEME, RESULTS, REVIEWED, SCHEMES, STATES, answerText, askLine, checkScheme, findSchemes, hearAnswer, officialHost, questionsFor, validAge } from '../../shared/pensions.js';
import { lineIcon } from './intro.js';
import { speak, stopSpeaking, setCloud } from './tts.js';
import * as stt from './stt.js';

const $ = id => document.getElementById(id);
const asked = new URLSearchParams(location.search).get('lang');
let lang = Object.hasOwn(LOCALES, asked ?? '') ? asked : 'en';
let answers = {}, at = 0, phase = 'start', scheme = null, leaving = '', heard, message = '', mode = 'idle', turn = 0, back = 'start';
const L = (text, vars) => screenText(lang, text, vars);
const NO_MIC = { en: 'Allow the microphone in your browser, or tap an answer.', hi: 'ब्राउज़र में माइक की अनुमति दें, या जवाब पर टैप करें।', kn: 'ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಮೈಕ್ ಅನುಮತಿಸಿ, ಅಥವಾ ಉತ್ತರವನ್ನು ಒತ್ತಿ.', ta: 'உலாவியில் மைக்கை அனுமதிக்கவும், அல்லது பதிலைத் தட்டவும்.', te: 'బ్రౌజర్‌లో మైక్‌ను అనుమతించండి, లేదా జవాబును నొక్కండి.', ml: 'ബ്രൗസറിൽ മൈക്ക് അനുവദിക്കുക, അല്ലെങ്കിൽ ഉത്തരത്തിൽ തൊടുക.', mr: 'ब्राउझरमध्ये माइकला परवानगी द्या, किंवा उत्तरावर टॅप करा.', bn: 'ব্রাউজারে মাইকের অনুমতি দিন, অথবা উত্তরে ট্যাপ করুন।' };

function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter(c => c != null && c !== ''));
  return node;
}
function action(label, onClick, kind = '', icon) {
  const node = el('button', kind, icon ? lineIcon(icon) : null, label);
  node.type = 'button'; node.addEventListener('click', onClick);
  return node;
}
function row(title, detail, onClick, icon) {
  const node = el(onClick ? 'button' : 'div', 'row', icon ? el('span', 'badge', lineIcon(icon)) : null,
    el('span', 'row-text', el('strong', '', title), detail ? el('small', '', detail) : null), onClick ? lineIcon('arrow') : null);
  if (onClick) { node.type = 'button'; node.addEventListener('click', onClick); }
  return node;
}
const note = (text, icon = 'alert') => el('p', 'note', lineIcon(icon), text);
const reviewed = () => new Date(REVIEWED).toLocaleDateString(LOCALES[lang], { day: 'numeric', month: 'long', year: 'numeric' });

function quiet() { ++turn; stopSpeaking(); stt.stop(); mode = 'idle'; }
function go(next) { quiet(); phase = next; message = ''; heard = undefined; render(); window.scrollTo(0, 0); $('title').focus({ preventScroll: true }); }
const question = () => questionsFor(answers)[at];
function put(value) {
  answers = { ...answers, [question().key]: value };
  const open = questionsFor(answers).findIndex(q => !(q.key in answers));
  at = Math.max(open, 0);
  go(open < 0 ? 'review' : 'ask');
}
function openScheme(id) { back = phase; scheme = SCHEMES.find(s => s.id === id) ?? null; leaving = scheme ? '' : MYSCHEME; go('scheme'); }

// One spoken turn after another until the person taps something, says nothing, or the questions are done.
async function talk(line = askLine(question(), L)) {
  quiet(); const mine = turn, alive = () => mine === turn;
  try {
    mode = 'speaking'; message = line; render();
    await speak(line, lang); if (!alive()) return;
    mode = 'listening'; render();
    const result = await stt.listen({ lang, state: 'PENSION', onThinking: () => { if (alive()) { mode = 'thinking'; render(); } } });
    if (!alive()) return;
    mode = 'idle';
    if (!result.ok) { message = result.reason === 'not_allowed' ? NO_MIC[lang] : t(lang, 'notHeard'); render(); return; }
    const texts = [result.text, ...(result.alternatives ?? [])];
    if (heard !== undefined) {
      const ok = detectYesNo(texts[0], lang);
      if (ok === 'yes') return accept(true);
      if (ok === 'no') { heard = undefined; return talk(L('Okay. Say it again.') + ' ' + askLine(question(), L)); }
    }
    const value = hearAnswer(question(), texts, lang, L);
    if (value === undefined) { heard = undefined; return talk(L('I did not understand that answer.') + ' ' + askLine(question(), L)); }
    heard = value;
    return talk(L('You said: {answer}. Is that right?', { answer: answerText(question().key, value, L) }));
  } catch { if (alive()) { mode = 'idle'; message = t(lang, 'notHeard'); render(); } }
}
function accept(byVoice) {
  put(heard);
  if (byVoice && phase === 'ask') talk();
  else if (byVoice) { quiet(); speak(L('Please check your answers on the screen. Shall I look for schemes?'), lang); }
}
function micPanel() {
  if (!stt.supported()) return null;
  const mic = action('', () => { if (mode !== 'idle') { quiet(); render(); } else talk(message && heard !== undefined ? message : undefined); }, 'small-mic');
  mic.append(lineIcon(mode === 'speaking' ? 'speaker' : 'mic')); mic.dataset.mode = mode;
  mic.setAttribute('aria-label', mode === 'idle' ? L('Speak my details') : t(lang, mode));
  return el('div', 'talk', mic, el('span', '', message || (mode === 'idle' ? L('Speak my details') : t(lang, mode))));
}

const screens = {
  start: () => ['Pension schemes', [
    el('p', 'lead', L('Answer a few questions to see pensions that may fit you.')),
    note(L('Your answers stay on this phone and are not saved. When you speak, your voice may go to a speech service to turn it into words.'), 'check'),
    el('p', 'muted', L('We never ask for Aadhaar, bank details or your PIN. The government decides who gets a pension.')),
    el('div', 'actions', stt.supported() ? action(L('Speak my details'), () => { go('ask'); talk(); }, 'positive', 'mic') : null, action(L('Type my details'), () => go('ask'), stt.supported() ? '' : 'positive')),
    el('h2', '', L('All schemes')), ...SCHEMES.map(s => row(L(s.name), L(s.gives), () => openScheme(s.id), 'receipt')),
    el('p', 'muted', L('Checked against government pages on {date}.', { date: reviewed() }))
  ]],
  ask: () => {
    const q = question(), list = questionsFor(answers), body = [el('p', 'muted', L('{n} of {total}', { n: at + 1, total: list.length })), micPanel()];
    if (heard !== undefined) body.push(el('div', 'actions', action(L('Yes'), () => accept(false), 'positive', 'check'), action(L('Try again'), () => { heard = undefined; talk(); })));
    const choose = ([value, label]) => { const b = action(L(label), () => put(value), 'choice'); b.setAttribute('aria-pressed', String(answers[q.key] === value)); return b; };
    if (q.kind === 'age') {
      const input = el('input'); Object.assign(input, { inputMode: 'numeric', maxLength: 3, required: true, placeholder: '65', autocomplete: 'off' }); input.setAttribute('aria-label', L('Age in years'));
      const form = el('form', 'age', input, el('button', 'positive', L('Continue')));
      form.addEventListener('submit', e => { e.preventDefault(); if (validAge(Number(input.value))) put(Number(input.value)); else { input.value = ''; input.focus(); } });
      body.push(form);
    } else if (q.kind === 'state') {
      const select = el('select', '', new Option(L('Find your state'), ''), ...STATES.map(s => new Option(L(s), s, false, answers.state === s)));
      select.setAttribute('aria-label', L('Find your state')); select.addEventListener('change', () => { if (select.value) put(select.value); });
      body.push(select);
    }
    if (q.options) body.push(el('div', 'choices', ...q.options.map(choose)));
    body.push(action(L('Skip this question'), () => put(null), 'plain'));
    return [q.ask, body];
  },
  review: () => ['Check your answers', [
    el('p', 'muted', L('Tap an answer to change it.')),
    ...questionsFor(answers).map((q, i) => row(L(q.ask), answerText(q.key, answers[q.key], L), () => { at = i; go('ask'); })),
    el('div', 'actions', action(L('Check now'), () => go('results'), 'positive'))
  ]],
  results: () => {
    const found = findSchemes(answers), fit = found.filter(f => f.result !== 'no'), rest = found.filter(f => f.result === 'no');
    return ['Schemes for you', [
      note(L('This is only a first check. The government office decides who gets a pension.')),
      ...fit.map(f => row(L(f.scheme.name), L(RESULTS[f.result][0]), () => openScheme(f.scheme.id), f.result === 'likely' ? 'check' : 'alert')),
      fit.length ? null : el('p', 'lead', L('No scheme here matches your answers.')),
      SCHEMES.some(s => s.state === answers.state) ? null : el('p', 'muted', L('We do not have your state’s own pensions yet. Your state may have more.')),
      row(L('See all government schemes'), L('Opens the myScheme website'), () => openScheme('myscheme'), 'arrow'),
      rest.length ? el('h2', '', L('Does not match your answers')) : null,
      ...rest.map(f => row(L(f.scheme.name), f.rules.filter(r => r.ok === false).map(r => L('Needs: {rule}', { rule: L(r.label) })).join('. '), () => openScheme(f.scheme.id))),
      el('div', 'actions', action(L('Change my answers'), () => go('review')), action(L('Clear my details'), () => { answers = {}; at = 0; go('start'); }, 'plain'))
    ]];
  },
  scheme: () => {
    const host = officialHost(leaving), check = scheme && back === 'results' ? checkScheme(scheme, answers) : null, body = [];
    if (leaving && host) {
      const link = el('a', 'button positive', L('Yes, open it')); Object.assign(link, { href: leaving, target: '_blank', rel: 'noopener noreferrer' });
      body.push(el('div', 'card', el('p', '', L('This opens {site}, a government website, outside BolPay.', { site: host })), el('p', 'muted', L('Never share an OTP or PIN with anyone who offers to fill the form for you.')), link, action(L('Back'), () => { if (!scheme) return go(back); leaving = ''; render(); })));
    }
    if (!scheme) return ['All government schemes', body];
    body.push(el('p', 'lead', L(scheme.gives)), el('h2', '', L('Who it is for')));
    scheme.rules.forEach(([label], i) => { const ok = check?.rules[i].ok; body.push(row(L(label), !check || ok ? '' : L(ok === false ? 'Does not match your answers' : 'Not known yet'), null, !check || ok ? 'check' : ok === false ? 'close' : 'alert')); });
    if (scheme.also.length) body.push(el('h2', '', L('The office will also check')), ...scheme.also.map(a => el('p', '', L(a))));
    const open = url => { leaving = url; render(); window.scrollTo(0, 0); };
    body.push(el('h2', '', L('How to apply')), el('p', '', L(scheme.where)), note(L('This is only a first check. The government office decides who gets a pension.')),
      row(L('Where these rules come from'), officialHost(scheme.source) + ' · ' + reviewed(), () => open(scheme.source), 'receipt'),
      leaving ? null : el('div', 'actions', action(L('Open the government website'), () => open(scheme.apply), 'positive')));
    return [scheme.name, body];
  }
};
function render() {
  document.documentElement.lang = lang;
  const [title, body] = screens[phase]();
  $('title').textContent = L(title); document.title = L('Pension schemes') + ' · BolPay';
  $('body').replaceChildren(...body.filter(Boolean));
  $('back').setAttribute('aria-label', L('Back')); $('lang').value = lang; $('lang').setAttribute('aria-label', L('Language'));
  $('brand').href = '/demo?lang=' + lang;
}
$('back').addEventListener('click', () => {
  if (phase === 'start') { location.href = '/demo?lang=' + lang; return; }
  if (phase === 'ask' && at > 0) { at--; go('ask'); return; }
  go({ ask: 'start', review: 'start', results: 'review', scheme: back }[phase]);
});
$('lang').append(...[['hi', 'हिन्दी'], ['kn', 'ಕನ್ನಡ'], ['ta', 'தமிழ்'], ['te', 'తెలుగు'], ['ml', 'മലയാളം'], ['mr', 'मराठी'], ['bn', 'বাংলা'], ['en', 'English']].map(([code, name]) => new Option(name, code)));
$('lang').addEventListener('change', () => { quiet(); lang = $('lang').value; heard = undefined; message = ''; history.replaceState(null, '', '?lang=' + lang); render(); });
render();
fetch('/api/config').then(r => r.json()).then(c => setCloud(Boolean(c.gemini))).catch(() => {}).then(() => stt.init()).then(() => { if (mode === 'idle' && phase === 'start') render(); });
