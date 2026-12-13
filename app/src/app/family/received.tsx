// The family member says whether the money came. BolPay cannot see this itself, so only they can confirm it (rule 20).
import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Amount, BigButton, Body, Notice, Screen, Title, useL } from '../../components/ui';
import { useAction } from '../../components/use-action';
import { api } from '../../api/client';
import { useSession } from '../../state/session';
import { amountInWords } from '../../../../shared/regional.js';
import { detectYesNo } from '../../../../shared/nlu.js';

export default function Received() {
  const { orderId, from, amount } = useLocalSearchParams<{ orderId: string; from?: string; amount: string }>();
  const L = useL(), lang = useSession(s => s.lang);
  const [done, setDone] = useState('');
  const { busy, message, run } = useAction();
  const answer = (received: boolean) => run(async () => {
    await api('/api/family/transfers/' + orderId + '/received', { method: 'POST', body: JSON.stringify({ received }) });
    setDone(L(received ? 'Thank you. We have told them it came.' : 'We have told them it has not come. Please talk to them.'));
  });
  if (done) return <Screen back center footer={<BigButton label="Back to home" onPress={() => router.replace('/home')} />}><Notice icon="check">{done}</Notice></Screen>;
  return (
    <Screen back center say={L('Did the money arrive?') + ' ' + (amountInWords(lang, Number(amount)) ?? '')} hear={(texts, now) => { const a = detectYesNo(texts[0], now); if (!a) return false; answer(a === 'yes'); return true; }} footer={<><BigButton label="Yes, it came" busy={busy} onPress={() => answer(true)} /><BigButton label="No, it has not come" kind="secondary" disabled={busy} onPress={() => answer(false)} /></>}>
      <Title center>Did the money arrive?</Title>
      <Amount paise={Number(amount)} />
      <Body center>{L('Sent by {name}', { name: from || L('Family member') })}</Body>
      <Body center muted>Check your bank account or UPI app first. A message alone is not proof.</Body>
      <Notice>{message}</Notice>
    </Screen>
  );
}
