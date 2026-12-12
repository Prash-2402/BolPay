// The elder asked; the helper pays from their own UPI app.
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { BigButton, Body, Notice, Row, Screen, useL } from '../../components/ui';
import { useAction } from '../../components/use-action';
import { api } from '../../api/client';
import { space } from '../../theme';

export default function Requests() {
  const L = useL();
  const [reqs, setReqs] = useState<any[] | null>(null);
  const { busy, message, run } = useAction();
  useFocusEffect(useCallback(() => { api('/api/pay-requests').then(r => setReqs(r.requests)).catch(() => {}); }, []));
  return (
    <Screen back title="Requests to pay">
      {reqs && !reqs.length ? <Body muted>No requests.</Body> : null}
      {reqs?.map(r => (
        <View key={r.id} style={{ gap: space.s }}>
          <Row icon="receipt" title={r.biller} detail={L('Asked by {name}', { name: r.elder_name ?? L('Family member') })} rightDetail={undefined} />
          {r.state === 'open' ? <BigButton label="Pay this bill" busy={busy} onPress={() => run(async () => { const o = await api('/api/pay-requests/' + r.id + '/accept', { method: 'POST', body: JSON.stringify({ idempotency_key: String(Date.now()) }) }); router.push({ pathname: '/pay/upi', params: { orderId: o.orderId } }); })} /> : <Body muted>Already accepted</Body>}
        </View>
      ))}
      <Notice>{message}</Notice>
    </Screen>
  );
}
