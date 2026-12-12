// One payment step for bills, recharges and family payments: confirm identity, create the order, ask the scam
// question when the server wants it (rule 17), then go to the UPI screen.
import { useRef, useState } from 'react';
import { router } from 'expo-router';
import { api, ApiError } from '../api/client';
import { confirmIdentity } from '../state/lock';
import { useSession } from '../state/session';
import { stopSpeaking } from '../voice/voice';
import { PAUSED, ScamQuestion, useL } from './ui';

export function usePayment(order: Record<string, unknown>, amountPaise: number) {
  const lang = useSession(s => s.lang), L = useL();
  const key = useRef('k' + Date.now() + Math.random().toString(36).slice(2));
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [scam, setScam] = useState(false);
  const pay = async (scam_answer?: 'no') => {
    stopSpeaking(); setBusy(true); setError('');
    try {
      if (!scam_answer && !(await confirmIdentity(L('Confirm it is you')))) return;
      const o = await api('/api/orders', { method: 'POST', body: JSON.stringify({ ...order, amount_paise: amountPaise, idempotency_key: key.current,
        consent: { utterance: 'yes', lang, amount_paise: amountPaise, at: new Date().toISOString(), scam_answer } }) });
      if (o.state === 'AWAITING_SECOND_APPROVAL') { setScam(false); setError('Your family approver must also say yes. We have told them.'); return; }
      router.replace({ pathname: '/pay/upi', params: { orderId: o.id } });
    } catch (e) {
      const asks = e instanceof ApiError && e.code === 'scam_question';
      setScam(asks);
      if (!asks) setError(e instanceof ApiError ? e.message : 'Could not reach BolPay. Please try again.');
    } finally { setBusy(false); }
  };
  const question = scam ? <ScamQuestion onSafe={() => pay('no')} onUnsure={() => { setScam(false); setError(PAUSED); }} /> : null;
  return { pay: () => pay(), busy, error, question, paused: error === PAUSED };
}
