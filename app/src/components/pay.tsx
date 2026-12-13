// One payment step for bills, recharges and family payments: check nothing blocks paying, confirm identity, create
// the order, ask the scam question when the server wants it (rule 17), then go to the UPI screen.
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { api, ApiError } from '../api/client';
import { confirmIdentity } from '../state/lock';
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

  // Known before the person says yes or gives a fingerprint. Null means they can pay.
  const check = useCallback(async (): Promise<Blocked> => {
    let found: Blocked = null;
    try { await api('/api/pay/ready'); } catch (e) {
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
      if (!scam_answer && !(await confirmIdentity(L('Confirm it is you')))) { setError('Payment not started'); return; }
      const o = await api('/api/orders', { method: 'POST', body: JSON.stringify({ ...order, amount_paise: amountPaise, idempotency_key: key.current,
        consent: { utterance: consentText, lang, amount_paise: amountPaise, at: new Date().toISOString(), scam_answer, first_yes: firstYes ?? undefined } }) });
      if (o.state === 'AWAITING_SECOND_APPROVAL') { setScam(false); setError('Your family approver must also say yes. We have told them.'); return; }
      router.replace({ pathname: '/pay/upi', params: { orderId: o.id } });
    } catch (e) {
      const asks = e instanceof ApiError && e.code === 'scam_question';
      setScam(asks);
      if (!asks) setError(e instanceof ApiError ? e.message : OFFLINE);
    } finally { setBusy(false); }
  };
  const question = scam ? <ScamQuestion busy={busy} onSafe={() => pay(said.current.text, said.current.firstYes, 'no')} onUnsure={() => { setScam(false); setError(PAUSED); }} /> : null;
  return { pay: (consentText = 'yes', firstYes: FirstYes = null) => pay(consentText, firstYes), busy, error, question, blocked, check, paused: error === PAUSED };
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
