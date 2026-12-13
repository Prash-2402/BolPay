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
import { COMMAND_NAMES, detectCommandFor } from '../../../shared/commands.js';
import { detectCommand, detectIntent, detectPaidQuestion, detectYesNo, tokens } from '../../../shared/nlu.js';

// Set when a screen was opened by voice, so it speaks and listens as soon as it appears.
export const useByVoice = create<{ on: boolean }>(() => ({ on: false }));
export const tookVoice = () => { const { on } = useByVoice.getState(); if (on) useByVoice.setState({ on: false }); return on; };

export type Command = { go?: string; do?: string; operator?: string | null; amount?: number | null; lang?: string; words?: string[] };
const PATHS: Record<string, string> = {
  shops: '/shops', add_shop: '/shops/add', pension: '/pension', news: '/circle/news',
  home: '/home', bills: '/pay', family: '/family', circle: '/circle', history: '/money', safety: '/safety', settings: '/settings', scan: '/scan', receive: '/get-paid', quiz: '/circle/quiz',
  requests: '/family/requests', limits: '/safety/limits', complaints: '/safety/complaint', send: '/family/send', recharge: '/pay/recharge', new_circle: '/circle/create'
};

// The words themselves first; then, only for a longer sentence nothing else understood, the AI picks from a fixed list.
export async function findCommand(texts: string[], lang: string): Promise<Command | null> {
  for (const text of texts) { const c = detectCommandFor(text, lang) as Command | null; if (c) return c; }
  const text = texts[0];
  if (!text || tokens(text).length < 3 || detectYesNo(text, lang) || detectIntent(text) || detectPaidQuestion(text) || detectCommand(text)) return null;
  const pick = await Promise.race([
    api('/api/command', { method: 'POST', body: JSON.stringify({ text, lang }) }).then(r => String(r.command), () => 'none'),
    new Promise<string>(r => setTimeout(() => r('none'), 3500))
  ]);
  return pick !== 'none' && COMMAND_NAMES.includes(pick) ? { go: pick } : null;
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
  if (c.go === 'send') { handoff.setSend({ ...(c.words ? { words: c.words.join(' ') } : {}), ...(c.amount ? { amount: String(c.amount) } : {}) }); router.push('/family/send'); return true; }
  const params: Record<string, string> = {};
  if (c.operator) params.operator = c.operator;
  if (c.amount) params.amount = String(c.amount);
  router.push({ pathname: PATHS[c.go] as any, params });
  return true;
}
