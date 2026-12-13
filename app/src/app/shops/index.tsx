// Saved shops: scan a shop's UPI QR once, then pay it again by tap or by saying its name.
import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { BigButton, Body, Notice, Row, Screen } from '../../components/ui';
import { api } from '../../api/client';

export default function Shops() {
  const [shops, setShops] = useState<any[] | null>(null); const [error, setError] = useState('');
  useFocusEffect(useCallback(() => { api('/api/merchants').then(r => setShops(r.merchants)).catch(() => setError('Could not reach BolPay. Please try again.')); }, []));
  return (
    <Screen back title="Shops" lead="Scan a shop's QR code once. Next time, tap its name or say it."
      footer={<BigButton label="Scan and save a shop" icon="qr" onPress={() => router.push('/shops/add')} />}>
      <Notice>{error}</Notice>
      {shops && !shops.length ? <Body muted>No shops saved yet.</Body> : null}
      {shops?.map(s => <Row key={s.id} icon="shop" title={s.nickname} detail={(s.payeeName ? s.payeeName + ' · ' : '') + s.vpa} onPress={() => router.push({ pathname: '/shops/[id]', params: { id: s.id } })} />)}
      <Notice icon="shield">Only scan the QR code at the shop counter, never one sent on a phone message.</Notice>
    </Screen>
  );
}
