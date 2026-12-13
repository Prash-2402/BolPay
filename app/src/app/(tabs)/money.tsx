import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { View } from 'react-native';
import { Amount, Body, Row, Screen, Section, billName, rupees } from '../../components/ui';
import { IconName } from '../../components/brand';
import { api } from '../../api/client';
import { useSession } from '../../state/session';
import { space } from '../../theme';
import { formatDate } from '../../../../shared/strings.js';
import { indiaMonth } from '../../../../shared/money.js';

const WORD: Record<string, string> = { BILL_CONFIRMED: 'Paid', RECEIVED_CONFIRMED: 'Received', UPI_FAILED: 'Failed', BILL_FAILED: 'Failed', REFUND_PENDING: 'Refund started', REFUNDED: 'Refunded', EXPIRED: 'Expired', SENT_UNVERIFIED: 'Sent', DISPUTED: 'Not received' };

export default function Money() {
  const lang = useSession(s => s.lang);
  const [data, setData] = useState<any>(null);
  useFocusEffect(useCallback(() => { api('/api/history?month=' + indiaMonth()).then(setData).catch(() => {}); }, []));
  return (
    <Screen tab title="Money">
      <View style={{ alignItems: 'center', paddingVertical: space.l }}><Body muted>Paid this month</Body><Amount paise={data?.paidPaise ?? 0} /></View>
      <Row icon="money" title="Check balance" detail="In your own UPI app or by *99#" onPress={() => router.push('/balance')} />
      <Row icon="family" title="Pension and schemes" detail="Government schemes you may get" onPress={() => router.push('/pension')} />
      <Section>Payments</Section>
      {data && !data.items.length ? <Body muted>No payments yet.</Body> : null}
      {data?.items.map((i: any) => (
        <Row key={i.id} icon={(i.category ?? (i.kind === 'recharge' ? 'mobile' : 'family')) as IconName} title={i.category ? billName(lang, i.category) : i.kind === 'recharge' ? billName(lang, 'mobile') : 'Family'}
          detail={formatDate(lang, new Date(i.createdAt))} right={rupees(i.amountPaise)} rightDetail={i.paidByFamily && i.state === 'BILL_CONFIRMED' ? 'Paid by family' : WORD[i.state] ?? 'Pending'}
          onPress={() => router.push({ pathname: '/pay/receipt/[id]', params: { id: i.id, from: 'money' } })} />
      ))}
    </Screen>
  );
}
