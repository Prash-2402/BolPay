// Saved shops: scan a shop's UPI QR once, then pay it again by tap or by saying its name.
import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { BigButton, Body, Notice, Row, Screen, useL } from '../../components/ui';
import { api } from '../../api/client';
import { useSession } from '../../state/session';
import { useByVoice } from '../../voice/navigate';
import { detectCommandFor } from '../../../../shared/commands.js';
import { findPerson } from '../../../../shared/names.js';
import { detectQrRequest } from '../../../../shared/nlu.js';
import { shopAmountPaise } from '../../../../shared/shop-voice.js';

export default function Shops() {
  const L = useL(), lang = useSession(s => s.lang);
  const [shops, setShops] = useState<any[] | null>(null); const [error, setError] = useState('');
  useFocusEffect(useCallback(() => { api('/api/merchants').then(r => setShops(r.merchants)).catch(() => setError('Could not reach BolPay. Please try again.')); }, []));
  // "Scan and save a shop" opens the camera; a shop's name opens that shop, with the amount if one was said.
  const hear = (texts: string[]) => {
    const shop = findPerson(shops ?? [], texts, (s: any) => s.nickname.replace(/\b(shop|store|stores)\b/gi, ' ') + ' ' + s.payeeName) as any;
    const paise = texts.map(shopAmountPaise).find(Boolean);
    if (shop) { useByVoice.setState({ on: true }); router.push({ pathname: '/shops/[id]', params: { id: shop.id, ...(paise ? { amount: String(paise / 100) } : {}) } }); return true; }
    if (texts.some(t => detectQrRequest(t) === 'scan' || detectCommandFor(t, lang)?.go === 'add_shop')) { router.push('/shops/add'); return true; }
    return false;
  };
  return (
    <Screen back hear={hear} say={shops?.length ? L('Which shop do you want to pay?') + ' ' + shops.map(s => s.nickname).join(', ') : L('No shops saved yet.') + ' ' + L('Say scan to save one.')} title="Shops" lead="Scan a shop's QR code once. Next time, tap its name or say it."
      footer={<BigButton label="Scan and save a shop" icon="qr" onPress={() => router.push('/shops/add')} />}>
      <Notice>{error}</Notice>
      {shops && !shops.length ? <Body muted>No shops saved yet.</Body> : null}
      {shops?.map(s => <Row key={s.id} icon="shop" title={s.nickname} detail={(s.payeeName ? s.payeeName + ' · ' : '') + s.vpa} onPress={() => router.push({ pathname: '/shops/[id]', params: { id: s.id } })} />)}
      <Notice icon="shield">Only scan the QR code at the shop counter, never one sent on a phone message.</Notice>
    </Screen>
  );
}
