// One payment step for bills, recharges and family payments: check nothing blocks paying, confirm identity, create
// the order, ask the scam question when the server wants it (rule 17), then go to the UPI screen.
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { api, ApiError } from '../api/client';
import { checkIdentity, type Identity } from '../state/lock';
import { useSession } from '../state/session';
import { useTalk } from '../voice/use-talk';
import { micAllowed, stopSpeaking } from '../voice/voice';
import { BigButton, Body, PAUSED, Screen, Title, useL } from './ui';
import { Icon } from './brand';
import { TalkBar } from './talk-bar';
import type { FirstYes } from './confirm-talk';
import { colors } from '../theme';
import { detectYesNo } from '../../../shared/nlu.js';

const OFFLINE = 'Could not reach BolPay. Please try again.';
type Blocked = { code: string; message: string } | null;

export function usePayment(order: Record<string, unknown>, amountPaise: number) {
  const lang = useSession(s => s.lang), L = useL();
  const key = useRef('k' + Date.now() + Math.random().toString(36).slice(2));
  const said = useRef<{ text: string; firstYes: FirstYes }>({ text: 'yes', firstYes: null });
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [scam, setScam] = useState(false);
  const [blocked, setBlocked] = useState<Blocked>(null);
  const [risk, setRisk] = useState<Risk[] | null>(null); const riskSeen = useRef(false);
  // Asked once per payment: the phone's own lock (E3), and the server's single-use challenge for this exact amount (E1).
  const identity = useRef<Identity | null>(null);
  const challenge = useRef<{ value: string; paise: number; until: number } | null>(null);
  const [realUpi, setRealUpi] = useState(true);
  const freshChallenge = async () => {
    const c = challenge.current;
    if (c && c.paise === amountPaise && c.until - Date.now() > 20000) return c.value;
    const r = await api('/api/pay/challenge', { method: 'POST', body: JSON.stringify({ ...order, amount_paise: amountPaise }) });
    challenge.current = { value: r.challenge, paise: amountPaise, until: Date.parse(r.expiresAt) };
    return r.challenge as string;
  };

  // Known before the person says yes or gives a fingerprint. Null means they can pay.
  const check = useCallback(async (): Promise<Blocked> => {
    let found: Blocked = null;
    try { const r = await api('/api/pay/ready'); setRealUpi(r.realUpi !== false); } catch (e) {
      if (e instanceof ApiError && e.status === 403) found = { code: e.code, message: e.code === 'payments_stopped' ? 'Payments are stopped because someone pressed Stop all payments.' : e.message };
    }
    setBlocked(found);
    return found;
  }, []);
  useFocusEffect(useCallback(() => { check(); }, [check]));

  const pay = async (consentText: string, firstYes: FirstYes, scam_answer?: 'no') => {
    stopSpeaking(); setBusy(true); setError(''); said.current = { text: consentText, firstYes };
    try {
      if (await check()) return;
      // Risk warnings come first, once: the person sees why, then chooses. Continuing still needs everything below.
      if (!riskSeen.current) {
        riskSeen.current = true;
        const found: Risk[] = await api('/api/risk/check', { method: 'POST', body: JSON.stringify({ ...order, amount_paise: amountPaise }) }).then(r => r.warnings, () => []);
        if (found.length) { setRisk(found); return; }
      }
      if (!identity.current) identity.current = await checkIdentity(L('Confirm it is you'));
      if (!identity.current) { setError('Payment not started'); return; }
      const send = async () => api('/api/orders', { method: 'POST', body: JSON.stringify({ ...order, amount_paise: amountPaise, idempotency_key: key.current,
        consent: { utterance: consentText, lang, amount_paise: amountPaise, at: new Date().toISOString(), scam_answer, first_yes: firstYes ?? undefined, challenge: await freshChallenge(), identity: identity.current } }) });
      // An old or used challenge is replaced once; anything else is a real refusal.
      const o = await send().catch(async e => { if (e instanceof ApiError && /^challenge_/.test(e.code)) { challenge.current = null; return send(); } throw e; });
      if (o.state === 'AWAITING_SECOND_APPROVAL') { setScam(false); setError('Your family approver must also say yes. We have told them.'); return; }
      router.replace({ pathname: '/pay/upi', params: { orderId: o.id } });
    } catch (e) {
      const asks = e instanceof ApiError && e.code === 'scam_question';
      setScam(asks);
      if (!asks) setError(e instanceof ApiError ? e.message : OFFLINE);
    } finally { setBusy(false); }
  };
  const choose = (choice: 'cancel' | 'continue' | 'ask_family') => {
    if (risk) api('/api/risk/choice', { method: 'POST', body: JSON.stringify({ rules: risk.map(r => r.rule), choice }) }).catch(() => {});
    setRisk(null);
    // The warning also asked the scam question (HANDOVER 7.20): "nobody is telling me" is that answer, so it is not asked twice.
    if (choice === 'continue') pay(said.current.text, said.current.firstYes, 'no');
    else if (choice === 'ask_family') router.push('/family');
    else { setError('Payment not started'); router.replace('/home'); }
  };
  const warning = risk ? <RiskWarning warnings={risk} onChoose={choose} /> : null;
  const question = warning ?? (scam ? <ScamQuestion busy={busy} onSafe={() => pay(said.current.text, said.current.firstYes, 'no')} onUnsure={() => { setScam(false); setError(PAUSED); }} /> : null);
  return { pay: (consentText = 'yes', firstYes: FirstYes = null) => pay(consentText, firstYes), busy, error, question, blocked, check, paused: error === PAUSED, realUpi };
}

// Shown in place of the amount when nothing can be paid from this account right now.
export function PaymentBlocked({ blocked }: { blocked: NonNullable<Blocked> }) {
  return (
    <Screen back center footer={<>
      {blocked.code === 'payments_stopped' ? <BigButton label="Turn payments back on" onPress={() => router.push('/safety/unlock')} /> : null}
      <BigButton label="Back to home" kind="secondary" onPress={() => router.replace('/home')} />
    </>}>
      <View style={{ alignItems: 'center' }}><Icon name="shield" size={60} color={colors.maroon} weight={1.3} /></View>
      <Title center>Payment not started</Title>
      <Body center>{blocked.message}</Body>
    </Screen>
  );
}

type Risk = { rule: string; severity: 'high' | 'medium' };
// Why BolPay is warning, in plain words. These describe the payment, never the person being paid.
const REASON: Record<string, string> = {
  repeat_payment: 'You paid the same amount to the same place in the last 24 hours. This may be paying twice.',
  new_recipient: 'You have not paid this shop or person through BolPay before.',
  unusual_amount: 'This is much more than you usually pay.',
  large_amount: 'This is a large amount.'
};
// Shown before the payment starts. Cancel stops it; Continue still needs the yes, the scam question and the UPI PIN.
function RiskWarning({ warnings, onChoose }: { warnings: Risk[]; onChoose: (c: 'cancel' | 'continue' | 'ask_family') => void }) {
  const lang = useSession(s => s.lang), L = useL(), talk = useTalk(lang);
  const lines = warnings.map(w => L(REASON[w.rule] ?? 'Please check this payment.'));
  const read = async () => { const my = talk.begin(); for (const line of [L('Please check before you pay.'), ...lines, L(ASK)]) { if (!(await talk.say(my, line, lang))) return; } if (talk.alive(my)) talk.stop(); };
  useEffect(() => { read(); return () => talk.stop(); }, []);
  const tap = (c: 'cancel' | 'continue' | 'ask_family') => () => { talk.stop(); onChoose(c); };
  return (
    <Screen back center footer={<>
      <BigButton label="Cancel payment" onPress={tap('cancel')} />
      <BigButton label="Ask a family member first" kind="secondary" onPress={tap('ask_family')} />
      <BigButton label="No, nobody" kind="quiet" onPress={tap('continue')} />
    </>}>
      <View style={{ alignItems: 'center' }}><Icon name="alert" size={56} color={warnings.some(w => w.severity === 'high') ? colors.accent : colors.maroon} /></View>
      <Title center>Please check before you pay</Title>
      {lines.map((line, i) => <Body key={i} center>{line}</Body>)}
      <Body center>{L(ASK)}</Body>
      <Body center muted>Nothing has been paid. If anyone is telling you to pay, stop and call your family.</Body>
    </Screen>
  );
}

const ASK = 'Is anyone on a call telling you to make this payment?';
// "No" means nobody is on a call, so it is safe. Anything that is not a clear no never counts as safe.
function ScamQuestion({ onSafe, onUnsure, busy }: { onSafe: () => void; onUnsure: () => void; busy: boolean }) {
  const lang = useSession(s => s.lang), L = useL(), talk = useTalk(lang);
  const ask = async () => {
    const my = talk.begin();
    try {
      const canHear = await micAllowed().catch(() => false);
      for (let i = 0; i < 2; i++) {
        if (!(await talk.say(my, L(ASK), lang)) || !canHear) break;
        const texts = await talk.listen(my);
        if (!texts) return;
        const answer = texts.length ? detectYesNo(texts[0], lang) : null;
        if (answer) { talk.stop(); if (answer === 'no') onSafe(); else onUnsure(); return; }
      }
    } catch {}
    if (talk.alive(my)) talk.stop();
  };
  useEffect(() => { ask(); return () => talk.stop(); }, []);
  const tap = (then: () => void) => () => { talk.stop(); then(); };
  return (
    <Screen mute dark center footer={<>
      <TalkBar dark mic={talk.mic} partial={talk.partial} onPress={() => (talk.mic === 'listening' ? talk.finish() : ask())} />
      <BigButton label="No, nobody" busy={busy} onPress={tap(onSafe)} />
      <BigButton label="Yes, or not sure" kind="secondary" disabled={busy} onPress={tap(onUnsure)} />
    </>}>
      <View style={{ alignItems: 'center' }}><Icon name="phone" size={56} color={colors.cream} /></View>
      <Title center>{ASK}</Title>
    </Screen>
  );
}
