// The elder asked; the helper pays from their own UPI app.
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { BigButton, Body, Notice, Row, Screen, rupees, useL } from '../../components/ui';
import { useAction } from '../../components/use-action';
import { api } from '../../api/client';
import { space } from '../../theme';

export const STATUS = { open: 'Waiting for an answer', expired: 'No answer in 7 days, so it was closed', declined: 'Said they cannot pay', cancelled: 'Taken back', accepted: 'Being paid now', paid: 'Paid', failed: 'Payment did not go through' } as const;

export default function Requests() {
  const L = useL();
  const [reqs, setReqs] = useState<any[] | null>(null);
  const { busy, message, setMessage, run } = useAction();
  const load = useCallback(() => { api('/api/pay-requests').then(r => setReqs(r.requests)).catch(() => {}); }, []);
  useFocusEffect(load);
  const accept = (r: any) => run(async () => {
    try {
      const o = await api('/api/pay-requests/' + r.id + '/accept', { method: 'POST', body: JSON.stringify({ idempotency_key: String(Date.now()), amount_paise: r.amount_paise }) });
      router.push({ pathname: '/pay/upi', params: { orderId: o.orderId } });
    } catch (e) { load(); throw e; } // the amount may have changed
  });
  const decline = (r: any) => run(async () => { await api('/api/pay-requests/' + r.id + '/decline', { method: 'POST' }); load(); setMessage(L('You said no. Your family member has been told.')); });
  return (
    <Screen back title="Requests to pay">
      {reqs && !reqs.length ? <Body muted>No requests.</Body> : null}
      {reqs?.map(r => (
        <View key={r.id} style={{ gap: space.s }}>
          <Row icon="receipt" title={r.biller} detail={L('Asked by {name}', { name: r.elder_name ?? L('Family member') })} right={r.amount_paise == null ? undefined : rupees(r.amount_paise)} />
          {r.status === 'open' ? <>
            <BigButton label="Pay this bill" busy={busy} onPress={() => accept(r)} />
            <BigButton label="I cannot pay this" kind="secondary" disabled={busy} onPress={() => decline(r)} />
          </> : <Body muted>{STATUS[r.status as keyof typeof STATUS] ?? 'Already accepted'}</Body>}
        </View>
      ))}
      <Notice>{message}</Notice>
    </Screen>
  );
}
