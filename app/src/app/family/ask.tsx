// "Ask Beta to pay this bill": only confirmed helpers and approvers, who pay from their own phone.
import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { BigButton, Body, Notice, Row, Screen, useL } from '../../components/ui';
import { useAction } from '../../components/use-action';
import { api } from '../../api/client';

// The people this person may ask.
export const loadHelpers = async (): Promise<any[]> => (await api('/api/family')).links.filter((l: any) => l.iAmElder && l.confirmed && l.role !== 'viewer');

export default function Ask() {
  const { billId } = useLocalSearchParams<{ billId: string }>();
  const L = useL();
  const [helpers, setHelpers] = useState<any[]>([]); const [asked, setAsked] = useState('');
  const { busy, message, run } = useAction();
  useEffect(() => { run(async () => setHelpers(await loadHelpers())); }, []);
  const ask = (h: any) => run(async () => {
    await api('/api/pay-requests', { method: 'POST', body: JSON.stringify({ saved_bill_id: billId, helper_id: h.memberId }) });
    setAsked(h.memberName ?? L('Family member'));
  });
  if (asked) return (
    <Screen back center footer={<BigButton label="Back to home" onPress={() => router.replace('/home')} />}>
      <Notice icon="check">{L('We have asked {name} to pay this bill.', { name: asked })}</Notice>
      <Body muted>You do not need to pay it now. It shows as paid when it is done.</Body>
    </Screen>
  );
  return (
    <Screen back title="Who should pay this bill?">
      {helpers.map(h => <Row key={h.id} icon="family" title={h.memberName ?? 'Family member'} onPress={busy ? undefined : () => ask(h)} />)}
      <Notice>{message}</Notice>
    </Screen>
  );
}
