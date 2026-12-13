// Pay for family without being asked. A helper or approver the elder confirmed picks one of the elder's bills and
// pays it from their own UPI app, for the amount shown. The elder is told after the bill is paid.
import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Amount, BigButton, Body, Notice, Row, Screen, Section, billName, useL } from '../../components/ui';
import { IconName } from '../../components/brand';
import { useAction } from '../../components/use-action';
import { api } from '../../api/client';
import { useSession } from '../../state/session';
import { space } from '../../theme';
import { formatDate } from '../../../../shared/strings.js';

export default function PayFor() {
  const lang = useSession(s => s.lang), L = useL();
  const [elders, setElders] = useState<any[] | null>(null); const [elder, setElder] = useState<any>(null);
  const [bills, setBills] = useState<any[] | null>(null); const [bill, setBill] = useState<any>(null);
  const { busy, message, setMessage, run } = useAction();
  const key = useRef('k' + Date.now() + Math.random().toString(36).slice(2));
  useFocusEffect(useCallback(() => {
    api('/api/family').then(r => setElders(r.links.filter((l: any) => !l.iAmElder && l.confirmed && ['helper', 'approver'].includes(l.role)))).catch(() => setMessage('Could not reach BolPay. Please try again.'));
  }, []));
  const open = (e: any) => { setElder(e); setBills(null); setMessage(''); api('/api/family/elders/' + e.elderId + '/bills').then(r => setBills(r.bills)).catch(() => setMessage('Could not reach BolPay. Please try again.')); };
  const pay = () => run(async () => {
    const o = await api('/api/family/pay-for', { method: 'POST', body: JSON.stringify({ elder_id: elder.elderId, saved_bill_id: bill.id, idempotency_key: key.current, amount_paise: bill.amountPaise }) });
    router.replace({ pathname: '/pay/upi', params: { orderId: o.orderId } });
  });
  const name = elder?.elderName ?? L('Family member');

  if (bill) return (
    <Screen back center footer={<><BigButton label="Yes, pay from my UPI app" busy={busy} onPress={pay} /><BigButton label="No" kind="secondary" disabled={busy} onPress={() => setBill(null)} /></>}>
      <View style={{ alignItems: 'center', gap: space.s }}>
        <Body center>{L("{name}'s {bill} bill", { name, bill: billName(lang, bill.category) })}</Body>
        <Amount paise={bill.amountPaise} />
        <Body center muted>{bill.biller}</Body>
      </View>
      <Body center muted>{L('{name} will be told after the bill is paid.', { name })}</Body>
      <Notice>{message}</Notice>
    </Screen>
  );
  if (elder) return (
    <Screen back title={L("{name}'s bills", { name })}>
      <Notice>{message}</Notice>
      {bills && !bills.some(b => b.amountPaise) ? <Body muted>No bills to pay right now.</Body> : null}
      {bills?.filter(b => b.amountPaise).map(b => {
        const done = ['BILL_CONFIRMED', 'UPI_PENDING', 'UPI_PAID', 'BILL_PENDING'].includes(b.lastState);
        return <Row key={b.id} icon={b.category as IconName} title={billName(lang, b.category)} detail={done ? L(b.lastState === 'BILL_CONFIRMED' ? 'Paid' : 'Being paid now') : b.dueDate ? L('Due {date}', { date: formatDate(lang, new Date(b.dueDate)) }) : b.biller}
          right={'₹' + (b.amountPaise / 100).toLocaleString('en-IN')} onPress={done ? undefined : () => { key.current = 'k' + Date.now() + Math.random().toString(36).slice(2); setBill(b); }} />;
      })}
    </Screen>
  );
  return (
    <Screen back title="Pay for family" lead="Pay a bill for someone in your family. They will be told after it is paid.">
      <Notice>{message}</Notice>
      {elders && !elders.length ? <Body muted>Only someone who added you as a helper can be paid for here.</Body> : null}
      {elders?.length ? <Section>Whose bill?</Section> : null}
      {elders?.map(e => <Row key={e.id} icon="family" title={e.elderName ?? L('Family member')} detail={e.relation ?? undefined} onPress={() => open(e)} />)}
    </Screen>
  );
}
