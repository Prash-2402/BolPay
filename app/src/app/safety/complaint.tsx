import { useCallback, useState } from 'react';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { BigButton, Body, Field, Notice, Row, Screen, useL } from '../../components/ui';
import { useAction } from '../../components/use-action';
import { api } from '../../api/client';

export default function Complaint() {
  const { orderId } = useLocalSearchParams<{ orderId?: string }>();
  const [list, setList] = useState<any[] | null>(null); const [reason, setReason] = useState(''); const [sent, setSent] = useState('');
  const { busy, message, run } = useAction(), L = useL();
  const load = useCallback(() => { api('/api/complaints').then(r => setList(r.complaints)).catch(() => {}); }, []);
  useFocusEffect(load);
  const raise = () => run(async () => { const r = await api('/api/complaints', { method: 'POST', body: JSON.stringify({ order_id: orderId, reason }) }); setSent(r.reference); load(); });
  return (
    <Screen back title="My complaints" footer={orderId && !sent ? <BigButton label="Raise a complaint" busy={busy} onPress={raise} /> : null}>
      {orderId && !sent ? <Field label="What went wrong?" value={reason} onChangeText={setReason} maxLength={300} /> : null}
      {sent ? <Notice icon="check">{L('We have your complaint. Reference {ref}', { ref: sent })}</Notice> : null}
      <Notice>{message}</Notice>
      {list && !list.length ? <Body muted>No complaints.</Body> : null}
      {list?.map(c => <Row key={c.id} icon="flag" title={L('Reference {ref}', { ref: c.reference })} detail={c.state === 'open' ? 'We are looking into it' : 'Closed'} />)}
    </Screen>
  );
}
