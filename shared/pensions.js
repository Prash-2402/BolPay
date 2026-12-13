// Pension schemes and who they are for, from government pages only. No government eligibility service is open to apps like
// this, so this is a first check, never a decision: the government office decides. Everything runs on the phone; the
// answers are not sent or saved. Read every source again before raising REVIEWED, and never add a scheme without one.
import { detectYesNo, parseAmount, tokens } from './nlu.js';

export const REVIEWED = '2026-12-13';

export const STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'];

// A missing or "unsure" answer is always allowed. No Aadhaar, account numbers or exact income.
// The app's plain "No" means "I do not want it" in Indian languages, so these questions have their own.
const YES_NO = [['yes', 'Yes'], ['no', 'No, I don’t'], ['unsure', 'Not sure']];
export const QUESTIONS = [
  { key: 'state', ask: 'Which state do you live in?', kind: 'state' },
  { key: 'age', ask: 'How old are you?', kind: 'age' },
  { key: 'income', ask: 'What does your family earn in a year?', kind: 'income', options: [['low', 'Up to ₹32,000'], ['mid', '₹32,001 to ₹1,80,000'], ['high', 'More than ₹1,80,000'], ['unsure', 'Not sure']] },
  { key: 'bpl', ask: 'Do you have a BPL ration card?', kind: 'choice', options: YES_NO },
  { key: 'widow', ask: 'Are you a widow?', kind: 'choice', options: [['yes', 'Yes'], ['no', 'No, I am not'], ['unsure', 'Not sure']] },
  { key: 'disability', ask: 'Do you have a disability certificate?', kind: 'disability', options: [['none', 'No, I don’t'], ['some', 'Yes, less than 80 percent'], ['severe', 'Yes, 80 percent or more'], ['unsure', 'Not sure']] },
  { key: 'worker', ask: 'Do you do daily wage, farm, home or street work?', kind: 'choice', options: YES_NO, when: a => !a.age || (a.age >= 18 && a.age <= 40) || (a.age >= 65 && (!a.state || a.state === 'Karnataka')) }, // only where a scheme needs it
  { key: 'tax', ask: 'Do you pay income tax, or did you before?', kind: 'choice', options: YES_NO, when: a => !a.age || a.age <= 40 }
];
export const questionsFor = answers => QUESTIONS.filter(q => !q.when || q.when(answers));
export const validAge = n => Number.isInteger(n) && n >= 1 && n <= 120;
export const incomeBand = rupees => rupees <= 32000 ? 'low' : rupees <= 180000 ? 'mid' : 'high';

// A spoken yearly income: "two lakh", "1.5 lakh", "30,000", or a monthly figure times twelve. null when not clear.
const starts = list => { const roots = list.split(' '); return w => roots.some(r => w.startsWith(r)); };
const LAKH = starts('lakh lac लाख ಲಕ್ಷ லட்ச இலட்ச ലക്ഷ లక్ష লাখ লক্ষ');
const MONTH = starts('month महीन माह महिन ತಿಂಗಳ மாத മാസ నెల মাস');
export function spokenIncome(text) {
  const plain = text.replace(/(\d),(?=\d)/g, '$1'), words = tokens(plain), at = words.findIndex(LAKH), times = words.some(MONTH) ? 12 : 1;
  const digits = plain.match(/\d+(?:\.\d+)?/);
  let n = digits ? Number(digits[0]) : parseAmount(at < 0 ? plain : words.slice(0, at).join(' '));
  if (at >= 0) n = (n ?? 1) * 100000;
  else if (digits && n < 1000) n = parseAmount(plain); // "30 thousand"
  return n ? Math.round(n * times) : null;
}

// Each rule answers true, false, or null when the answer is missing or the official pages leave room for doubt.
const known = (v, test) => v == null || v === '' || v === 'unsure' ? null : test(v);
const age = (from, to, label) => [label, a => known(a.age, n => n >= from && n <= to)];
const BPL = ['Your family is below the poverty line', a => known(a.bpl, v => v === 'yes')];
const LOW = ['Family income is up to ₹32,000 a year', a => known(a.income, v => v === 'low')];
const WIDOW = ['You are a widow', a => known(a.widow, v => v === 'yes')];
const KARNATAKA = ['You live in Karnataka', a => known(a.state, v => v === 'Karnataka')];
const NO_TAX = ['You have never paid income tax', a => known(a.tax, v => v === 'no')];

const DORD = 'https://www.dord.gov.in/static/uploads/2024/07/1ff5b85d83a44d7b22cda3b40547ed4c.pdf';
const DSSP = page => 'https://dssp.karnataka.gov.in/dssp/' + page + '.aspx';
const NSAP = 'https://nsap.dord.gov.in/', SEVA = 'https://sevasindhu.karnataka.gov.in/';
const NO_OTHER = 'You must not already get another pension.';

export const SCHEMES = [
  { id: 'ignoaps', name: 'Old Age Pension (Indira Gandhi National)', gives: 'Central share ₹200 a month, or ₹500 from age 80. States often add more.', rules: [age(60, 120, 'You are 60 or older'), BPL], also: [], source: DORD, apply: NSAP, where: 'Apply at your panchayat, municipality or social welfare office.' },
  { id: 'ignwps', name: 'Widow Pension (Indira Gandhi National)', gives: 'A monthly pension. The amount depends on your state.', source: DORD, apply: NSAP, where: 'Apply at your panchayat, municipality or social welfare office.', also: ['Official pages give different upper ages, 59 or 79. Please ask the office.'],
    rules: [['You are between 40 and 79', a => known(a.age, n => n < 40 || n > 79 ? false : n <= 59 ? true : null)], WIDOW, BPL] },
  { id: 'igndps', name: 'Disability Pension (Indira Gandhi National)', gives: 'A monthly pension. The amount depends on your state.', source: DORD, apply: NSAP, where: 'Apply at your panchayat, municipality or social welfare office.', also: ['Official pages give different upper ages, 59 or 79. Please ask the office.'],
    rules: [['You are between 18 and 79', a => known(a.age, n => n < 18 || n > 79 ? false : n <= 59 ? true : null)], ['Your disability is 80 percent or more', a => known(a.disability, v => v === 'severe')], BPL] },
  { id: 'ka-old', name: 'Karnataka Old Age Pension', gives: '₹600 a month from age 60, ₹1,200 from age 65.', state: 'Karnataka', rules: [KARNATAKA, age(60, 120, 'You are 60 or older'), BPL, LOW], also: [NO_OTHER], source: DSSP('IndiraGandhiPension'), apply: SEVA, where: 'Apply at your nearest Atalji Janasnehi Kendra.' },
  { id: 'ka-sandhya', name: 'Karnataka Sandhya Suraksha', gives: '₹1,200 a month.', state: 'Karnataka', rules: [KARNATAKA, age(65, 120, 'You are 65 or older'), ['Income of husband and wife is up to ₹32,000 a year', LOW[1]], ['You worked as a small farmer, farm worker, weaver, fisher or other daily worker', a => known(a.worker, v => v === 'yes' ? true : null)]],
    also: [NO_OTHER, 'Savings of husband and wife must be ₹10,000 or less.', 'Building workers covered by their own Act cannot get this.'], source: DSSP('Sandhya_Suraksha'), apply: SEVA, where: 'Apply at your nearest Atalji Janasnehi Kendra.' },
  { id: 'ka-widow', name: 'Karnataka Widow Pension', gives: '₹800 a month.', state: 'Karnataka', rules: [KARNATAKA, WIDOW, LOW], also: ['It stops if you marry again.'], source: DSSP('Widow_Scheme'), apply: SEVA, where: 'Apply at your nearest Atalji Janasnehi Kendra.' },
  { id: 'pmsym', name: 'PM Shram Yogi Maandhan', gives: 'You save each month and get a pension from age 60.', rules: [age(18, 40, 'You are between 18 and 40'), ['You do daily wage, farm, home or street work', a => known(a.worker, v => v === 'yes')], ['You earn ₹15,000 a month or less', a => known(a.income, v => v === 'high' ? null : true)], NO_TAX],
    also: [NO_OTHER, 'You must not be covered by EPF, ESIC or NPS.'], source: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2108082', apply: 'https://maandhan.in/', where: 'Join at a Common Service Centre.' },
  { id: 'apy', name: 'Atal Pension Yojana', gives: 'You save regularly and get a pension from age 60.', rules: [age(18, 40, 'You are between 18 and 40'), NO_TAX], also: ['You need a bank or post office savings account.'], source: 'https://www.pfrda.org.in/web/pfrda/w/faqs/atal-pension-yojana', apply: 'https://www.pfrda.org.in/web/pfrda/w/faqs/atal-pension-yojana', where: 'Join at your own bank or post office.' }
];
export const MYSCHEME = 'https://www.myscheme.gov.in/';

// likely: everything fits. maybe: nothing rules it out, but something is missing. no: an answer does not fit.
export function checkScheme(scheme, answers) {
  const rules = scheme.rules.map(([label, test]) => ({ label, ok: test(answers) }));
  return { scheme, rules, result: rules.some(r => r.ok === false) ? 'no' : rules.every(r => r.ok) ? 'likely' : 'maybe' };
}
const ORDER = { likely: 0, maybe: 1, no: 2 };
// Another state's pension is left out altogether rather than shown as "no".
export const findSchemes = answers => SCHEMES.filter(s => !s.state || !answers.state || s.state === answers.state).map(s => checkScheme(s, answers)).sort((a, b) => ORDER[a.result] - ORDER[b.result]);

// Links open only on government sites. pfrda.org.in is the pension regulator; maandhan.in is run for the Labour Ministry.
export function officialHost(url) {
  try { const u = new URL(url), h = u.hostname; return u.protocol === 'https:' && !u.username && (/(^|\.)(gov|nic)\.in$/.test(h) || ['www.pfrda.org.in', 'maandhan.in'].includes(h)) ? h : null; } catch { return null; }
}

// Used by the app and the website. L puts a line in the person's language.
export const RESULTS = { likely: ['Likely eligible', 'check'], maybe: ['May be eligible. More details needed.', 'question'], no: ['Does not match your answers', 'close'] };
export const askLine = (q, L) => L(q.ask) + (q.kind === 'income' ? ' ' + L('Say about how many rupees.') : q.kind === 'disability' ? ' ' + L('Say no, or the percent on the certificate.') : '');
export const answerText = (key, value, L) => value == null ? L('Not answered') : key === 'age' ? String(value) : key === 'state' ? L(value) : L(QUESTIONS.find(q => q.key === key)?.options?.find(o => o[0] === value)?.[1] ?? '');
// What was said, as an answer to this question; undefined when it is not clear.
export function hearAnswer(q, texts, lang, L) {
  const yes = detectYesNo(texts[0], lang), n = parseAmount(texts[0]);
  if (q.kind === 'age') return n && validAge(n) ? n : undefined;
  if (q.kind === 'state') return STATES.find(s => texts.some(text => { const words = tokens(text); return [s, L(s)].some(name => tokens(name).every(w => words.some(x => x.startsWith(w)))); }));
  if (q.kind === 'income') { const income = spokenIncome(texts[0]); return income ? incomeBand(income) : undefined; }
  if (q.kind === 'disability') return yes === 'no' ? 'none' : n && n <= 100 ? (n >= 80 ? 'severe' : 'some') : undefined;
  return yes ?? undefined;
}
