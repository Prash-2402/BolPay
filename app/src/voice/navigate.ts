// Carries out a spoken command. It opens screens and changes settings; it can never pay.
import { router } from 'expo-router';
import { create } from 'zustand';
import { api } from '../api/client';
import { useSession } from '../state/session';
import { speak } from './voice';
import { handoff } from '../state/handoff';
import { useSilent } from '../state/silent';
import { t as tr } from '../../../shared/strings.js';
import { screenText } from '../../../shared/screens.js';
import { detectCommandFor, detectOperator } from '../../../shared/commands.js';
import { findPerson } from '../../../shared/names.js';
import { chosenAmount, detectCommand, detectIntent, mentionsAmount, detectPaidQuestion, detectYesNo, tokens } from '../../../shared/nlu.js';

// Set when a screen was opened by voice, so it speaks and listens as soon as it appears.
export const useByVoice = create<{ on: boolean }>(() => ({ on: false }));
export const tookVoice = () => { const { on } = useByVoice.getState(); if (on) useByVoice.setState({ on: false }); return on; };

export type Command = { go?: string; do?: string; operator?: string | null; amount?: number | null; lang?: string; words?: string[]; say?: string };
const PATHS: Record<string, string> = {
  read_bill: '/pay/read-bill', reminders: '/reminders', balance: '/balance', invite_family: '/family/invite', pay_for_family: '/family/pay-for', asked: '/family/asked', lessons: '/safety/lessons',
  shops: '/shops', add_shop: '/shops/add', pension: '/pension', news: '/circle/news',
  home: '/home', bills: '/pay', family: '/family', circle: '/circle', history: '/money', safety: '/safety', settings: '/settings', scan: '/scan', receive: '/get-paid', quiz: '/circle/quiz',
  requests: '/family/requests', limits: '/safety/limits', complaints: '/safety/complaint', send: '/family/send', recharge: '/pay/recharge', new_circle: '/circle/create'
};

// The words themselves first, which is instant. Anything else goes to the AI, which picks a task from a fixed list, with who and
// how much, or gives a short line that guides the person (say). It cannot pay: every payment still needs its own yes.
const SOMEONE = /\b(mother|father|mom|mum|dad|son|daughter|wife|husband|brother|sister|parents)\b|माँ|मां|पिता|पापा|बेट|पत्नी|आई|वडील|मुल|ತಾಯಿ|ಅಮ್ಮ|ತಂದೆ|ಅಪ್ಪ|ಮಗ|அம்மா|அப்பா|மகன்|மகள்|అమ్మ|నాన్న|కొడుకు|కూతు|അമ്മ|അച്ഛ|മകൻ|മകൾ|বাবা|মায়ের|ছেলে|মেয়ে/iu;
let lastSaid = ''; // what BolPay said last, so "Ram, 500" after "tell me the name and amount" makes sense
export async function findCommand(texts: string[], lang: string): Promise<Command | null> {
  for (const text of texts) { const c = detectCommandFor(text, lang) as Command | null; if (c) return c; }
  const text = texts[0];
  // Plain words for a bill, or "help" and "repeat", are handled at once by the conversation itself. Longer sentences with
  // "help" in them, and someone else's bill, need understanding.
  const count = text ? tokens(text).length : 0, plain = detectCommand(text ?? '');
  if (!text || count < (lastSaid ? 1 : 2) || (count <= 4 && detectYesNo(text, lang)) || detectPaidQuestion(text) || (plain && (plain !== 'help' || count <= 3)) || (detectIntent(text) && !SOMEONE.test(text))) return null;
  const asked = { text, lang, last: lastSaid };
  lastSaid = '';
  const r: any = await Promise.race([
    api('/api/command', { method: 'POST', body: JSON.stringify(asked) }).catch(() => null),
    new Promise(done => setTimeout(() => done(null), 5500))
  ]);
  if (!r) return null;
  if (r.command === 'bigger' || r.command === 'smaller') return { do: r.command };
  if (r.command === 'stop_payments') return { do: 'stopPayments' }; // asks first: only the person's own words stop payments at once
  if (r.command === 'language') return r.language && r.language !== lang ? { do: 'language', lang: r.language } : null;
  if (r.command === 'none') { lastSaid = r.reply || ''; return r.reply ? { say: r.reply } : null; }
  if (!PATHS[r.command] && !['electricity', 'water', 'gas'].includes(r.command)) return null;
  // An amount counts only when the person really said a number; it is read back on the next screen.
  const amount = chosenAmount(text, lang) ?? (mentionsAmount(text) ? r.amount : null);
  return { go: r.command, amount, operator: r.command === 'recharge' ? detectOperator(text) : null, words: [...tokens(text), ...(r.person ? tokens(r.person) : [])] };
}

// True when the screen changed, so the conversation here is over.
export async function runCommand(c: Command): Promise<boolean> {
  const { me, saveProfile, speakIn } = useSession.getState();
  if (c.do === 'language') { speakIn(c.lang as any); return false; }
  if (c.do === 'bigger' || c.do === 'smaller') {
    const now = me?.profile.textSize ?? 1;
    await saveProfile({ textSize: Math.min(3, Math.max(1, now + (c.do === 'bigger' ? 1 : -1))) }).catch(() => {});
    return false;
  }
  if (c.do === 'back') { if (router.canGoBack()) router.back(); else router.replace('/home'); return true; }
  if (c.do === 'scam') {
    // Stopped on the server first, then Help and safety, which shows that payments are stopped.
    const stopped = await api('/api/safety/stop', { method: 'POST' }).then(() => true, () => false);
    useByVoice.setState({ on: false });
    router.push({ pathname: '/safety', params: stopped ? {} : { stop: '1' } });
    const lang = useSession.getState().lang;
    const line = stopped ? tr(lang, 'scamStop') : screenText(lang, 'Could not stop payments. Open Help and safety and tap Stop all payments.');
    setTimeout(() => { if (!useSilent.getState().on) speak(line, lang).catch(() => {}); }, 700); // after the old screen has gone quiet
    return true;
  }
  if (c.do === 'stopPayments') { useByVoice.setState({ on: false }); router.push({ pathname: '/safety', params: { stop: '1' } }); return true; }
  if (!c.go) return false;
  useByVoice.setState({ on: true });
  if (['electricity', 'water', 'gas'].includes(c.go)) {
    const bill = await api('/api/bills').then(r => r.bills.find((b: any) => b.category === c.go), () => null);
    if (!bill) return false;
    router.push({ pathname: '/pay/[billId]', params: { billId: bill.id } });
    return true;
  }
  // Who and how much go to the send screen in memory, never in the page address (state/handoff.ts).
  if (c.go === 'shops' && c.words) {
    const shop = await api('/api/merchants').then(r => findPerson(r.merchants, [c.words!.join(' ')], (s: any) => s.nickname.replace(/\b(shop|store|stores)\b/gi, ' ') + ' ' + s.payeeName) as any, () => null);
    if (shop) { router.push({ pathname: '/shops/[id]', params: { id: shop.id, ...(c.amount ? { amount: String(c.amount) } : {}) } }); return true; }
  }
  if (c.go === 'send') { handoff.setSend({ ...(c.words ? { words: c.words.join(' ') } : {}), ...(c.amount ? { amount: String(c.amount) } : {}) }); router.push('/family/send'); return true; }
  const params: Record<string, string> = {};
  if (c.operator) params.operator = c.operator;
  if (c.amount) params.amount = String(c.amount);
  router.push({ pathname: PATHS[c.go] as any, params });
  return true;
}
