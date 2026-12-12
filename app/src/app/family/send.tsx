// Saved family payee, name from the server, amount read back; the server enforces the cooling-off wait.
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Amount, BigButton, Body, Field, Notice, PracticeBanner, Row, Screen, Section, shortTime, useL } from '../../components/ui';
import { PaymentBlocked, usePayment } from '../../components/pay';
import { api } from '../../api/client';
import { useSession } from '../../state/session';
import { space } from '../../theme';

export default function Send() {
  const lang = useSession(s => s.lang), L = useL();
  const [payees, setPayees] = useState<any[] | null>(null); const [links, setLinks] = useState<any[] | null>(null); const [payee, setPayee] = useState<any>(null); const [amount, setAmount] = useState(''); const [confirm, setConfirm] = useState(false); const [error, setError] = useState('');
  const toAdd = links?.filter(l => !payees?.some(p => p.linkId === l.id)) ?? []; // an ID can be changed from Family
  const paise = Math.round(Number(amount) * 100) || 0;
  const payment = usePayment({ kind: 'family', payee_id: payee?.id }, paise);
  useFocusEffect(useCallback(() => {
    api('/api/family/payees').then(r => setPayees(r.payees)).catch(() => setError('Could not reach BolPay. Please try again.'));
    api('/api/family').then(r => setLinks(r.links.filter((l: any) => l.iAmElder && l.confirmed))).catch(() => {});
  }, []));
  if (payment.blocked) return <PaymentBlocked blocked={payment.blocked} />;
  if (payment.question) return payment.question;
  if (!payee) return (
    <Screen back title="Send money to family">
      <Notice>{error}</Notice>
      {payees && !payees.length ? <Body muted>No saved family members to pay yet.</Body> : null}
      {payees?.map(p => {
        const wait = new Date(p.usableAfter) > new Date();
        return <Row key={p.id} icon="family" title={p.name} detail={wait ? L('Can be paid after {time}', { time: shortTime(lang, p.usableAfter) }) : p.vpa} onPress={wait ? undefined : () => setPayee(p)} />;
      })}
      {toAdd.length ? <Section>Add someone to pay</Section> : links && !links.length ? <Body muted>First invite them in Family and confirm them.</Body> : null}
      {toAdd.map(l => <Row key={'l' + l.id} icon="family" title={l.memberName ?? 'Family member'} detail="Add their UPI ID" onPress={() => router.push({ pathname: '/family/payee', params: { linkId: l.id, name: l.memberName ?? '' } })} />)}
    </Screen>
  );
  if (!confirm) return (
    <Screen back title={L('How much for {name}?', { name: payee.name })} footer={<BigButton label="Continue" disabled={paise <= 0} onPress={() => setConfirm(true)} />}>
      <Field value={amount} onChangeText={setAmount} keyboardType="number-pad" accessibilityLabel="Amount in rupees" placeholder="₹" autoFocus maxFontSizeMultiplier={1.2} style={{ fontSize: 44 }} />
    </Screen>
  );
  return (
    <Screen back center footer={<>{payment.paused ? null : <BigButton label="Yes, send" busy={payment.busy} onPress={() => payment.pay()} />}<BigButton label="No" kind="secondary" onPress={() => { setConfirm(false); setPayee(null); }} /></>}>
      <View style={{ alignItems: 'center', gap: space.s }}><Body center>{L('Send to {name}', { name: payee.name })}</Body><Amount paise={paise} /><Body center muted>{payee.vpa}</Body></View>
      <Notice>{payment.error}</Notice>
      <PracticeBanner />
    </Screen>
  );
}
