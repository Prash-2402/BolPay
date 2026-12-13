// Requests the elder sent to family: what happened to each, and a way to take back one nobody has answered.
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { BigButton, Body, Notice, Row, Screen, rupees, useL } from '../../components/ui';
import { useAction } from '../../components/use-action';
import { api } from '../../api/client';
import { space } from '../../theme';
import { STATUS } from './requests';

export default function Asked() {
  const L = useL();
  const [reqs, setReqs] = useState<any[] | null>(null);
  const { busy, message, run } = useAction();
  const load = useCallback(() => { api('/api/pay-requests/asked').then(r => setReqs(r.requests)).catch(() => {}); }, []);
  useFocusEffect(load);
  const cancel = (r: any) => run(async () => { await api('/api/pay-requests/' + r.id + '/cancel', { method: 'POST' }); load(); });
  return (
    <Screen back title="Requests I sent">
      {reqs && !reqs.length ? <Body muted>No requests.</Body> : null}
      {reqs?.map(r => (
        <View key={r.id} style={{ gap: space.s }}>
          <Row icon="receipt" title={r.biller} detail={L('Asked {name}', { name: r.helper_name ?? L('Family member') })}
            right={r.amount_paise == null ? undefined : rupees(r.amount_paise)} rightDetail={L(STATUS[r.status as keyof typeof STATUS] ?? 'Waiting for an answer')} />
          {r.status === 'open' ? <BigButton label="Take back this request" kind="secondary" disabled={busy} onPress={() => cancel(r)} /> : null}
        </View>
      ))}
      <Notice>{message}</Notice>
    </Screen>
  );
}
