import { useCallback, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { View } from 'react-native';
import { Amount, BigButton, Body, Notice, Row, Screen, Section, billName, rupees, useL } from '../../components/ui';
import { speak, stopSpeaking } from '../../voice/voice';
import { useSilent } from '../../state/silent';
import { IconName } from '../../components/brand';
import { api } from '../../api/client';
import { useSession } from '../../state/session';
import { space } from '../../theme';
import { formatDate } from '../../../../shared/strings.js';
import { amountInWords } from '../../../../shared/regional.js';
import { indiaMonth } from '../../../../shared/money.js';

const WORD: Record<string, string> = { BILL_CONFIRMED: 'Paid', RECEIVED_CONFIRMED: 'Received', UPI_FAILED: 'Failed', BILL_FAILED: 'Failed', REFUND_PENDING: 'Refund started', REFUNDED: 'Refunded', EXPIRED: 'Expired', SENT_UNVERIFIED: 'Sent', DISPUTED: 'Not received' };

// What a payment is called on screen and when read aloud: the bill type, the shop's name, or family.
const whatOf = (lang: string, i: any) => i.category ? billName(lang, i.category) : i.kind === 'recharge' ? billName(lang, 'mobile') : i.kind === 'merchant' ? (i.biller ?? 'Shop') : 'Family';
// A shop payment is never seen by BolPay: "paid" there is what the person said their UPI app showed.
const statusOf = (i: any) => i.kind === 'merchant' && i.state === 'RECEIVED_CONFIRMED' ? 'Paid, you checked' : i.paidByFamily && i.state === 'BILL_CONFIRMED' ? 'Paid by family' : WORD[i.state] ?? 'Pending';

export default function Money() {
  const lang = useSession(s => s.lang), slower = useSession(s => s.me?.profile.voiceSpeed === 'slow'), L = useL();
  const silent = useSilent(s => s.on);
  const [data, setData] = useState<any>(null); const [error, setError] = useState(''); const [reading, setReading] = useState(false);
  const run = useRef(0);
  useFocusEffect(useCallback(() => {
    api('/api/history?month=' + indiaMonth()).then(d => { setData(d); setError(''); }).catch(() => setError('Could not reach BolPay. Please try again.'));
    return () => { run.current++; stopSpeaking(); setReading(false); };
  }, []));
  // Reads only what the server records say, with each payment's real status. Silent mode: nothing is spoken.
  const readAloud = async () => {
    const my = ++run.current; setReading(true);
    const items = (data?.items ?? []).slice(0, 3);
    const lines = items.length ? items.map((i: any) => L('{amount} for {what} on {date}. {status}.', { amount: rupees(i.amountPaise), what: L(whatOf(lang, i)), date: formatDate(lang, new Date(i.createdAt)), status: L(statusOf(i)) }))
      : [L('No payments yet.')];
    for (const line of lines) { if (run.current !== my || !(await speak(line, lang, slower).catch(() => false))) break; }
    if (run.current === my) setReading(false);
  };
  const stop = () => { run.current++; stopSpeaking(); setReading(false); };
  return (
    <Screen tab title="Money" say={L('Paid this month') + ': ' + (amountInWords(lang, data?.paidPaise ?? 0) ?? rupees(data?.paidPaise ?? 0)) + '.'}>
      <View style={{ alignItems: 'center', paddingVertical: space.l }}><Body muted>Paid this month</Body><Amount paise={data?.paidPaise ?? 0} /></View>
      <Row icon="money" title="Check balance" detail="In your own UPI app or by *99#" onPress={() => router.push('/balance')} />
      <Row icon="shield" title="Pension schemes" detail="Find pensions that may fit you" onPress={() => router.push('/pension')} />
      <Section>Payments</Section>
      <Notice>{error}</Notice>
      {data?.items.length ? silent ? <Body muted>Silent mode is on, so payments are not read aloud. They are listed below.</Body>
        : <BigButton label={reading ? 'Stop reading' : 'Read my last 3 payments'} icon={reading ? 'stop' : 'play'} kind="secondary" onPress={reading ? stop : readAloud} /> : null}
      {data && !data.items.length ? <Body muted>No payments yet.</Body> : null}
      {data?.items.map((i: any) => (
        <Row key={i.id} icon={(i.category ?? (i.kind === 'recharge' ? 'mobile' : i.kind === 'merchant' ? 'shop' : 'family')) as IconName} title={whatOf(lang, i)}
          detail={formatDate(lang, new Date(i.createdAt))} right={rupees(i.amountPaise)} rightDetail={statusOf(i)}
          onPress={() => router.push({ pathname: '/pay/receipt/[id]', params: { id: i.id, from: 'money' } })} />
      ))}
    </Screen>
  );
}
