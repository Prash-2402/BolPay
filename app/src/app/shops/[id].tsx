// Pay a saved shop: type the amount, see the shop's own name and masked UPI ID, say or tap yes. The usual checks
// run (stop-all, new phone, limits, scam question) and the PIN is typed only in the person's own UPI app.
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Amount, BigButton, Body, Field, Notice, Screen, Section, useL } from '../../components/ui';
import { PaymentBlocked, usePayment } from '../../components/pay';
import { api, ApiError } from '../../api/client';
import { useSession } from '../../state/session';
import { space } from '../../theme';
import { amountInWords } from '../../../../shared/regional.js';
import { chosenAmount, detectYesNo } from '../../../../shared/nlu.js';

export default function Shop() {
  const { id, amount: spoken } = useLocalSearchParams<{ id: string; amount?: string }>();
  const L = useL(), lang = useSession(s => s.lang);
  const [shop, setShop] = useState<any>(null); const [amount, setAmount] = useState(spoken ?? ''); const [confirm, setConfirm] = useState(Number(spoken) > 0); // an amount that was said is read back at once
  const [manage, setManage] = useState(false); const [nickname, setNickname] = useState(''); const [message, setMessage] = useState('');
  const paise = Math.round(Number(amount) * 100) || 0;
  const payment = usePayment({ kind: 'merchant', merchant_id: id }, paise);
  useFocusEffect(useCallback(() => {
    api('/api/merchants').then(r => { const s = r.merchants.find((m: any) => m.id === id); setShop(s ?? false); if (s) setNickname(s.nickname); }).catch(() => setMessage('Could not reach BolPay. Please try again.'));
  }, [id]));
  const act = async (path: string, body?: object) => {
    setMessage('');
    try { await api('/api/merchants/' + id + path, { method: 'POST', body: JSON.stringify(body ?? {}) }); router.back(); }
    catch (e) { setMessage(e instanceof ApiError ? e.message : 'Could not reach BolPay. Please try again.'); }
  };
  if (payment.blocked) return <PaymentBlocked blocked={payment.blocked} />;
  if (payment.question) return payment.question;
  if (shop === false) return <Screen back title="Shops"><Body muted>This shop is no longer saved.</Body></Screen>;
  if (!shop) return <Screen back mute title="Shops"><Notice>{message}</Notice></Screen>;
  if (manage) return (
    <Screen back title={shop.nickname} footer={<>
      <BigButton label="Save name" disabled={nickname.trim().length < 2} onPress={() => act('/rename', { nickname })} />
      <BigButton label="Remove this shop" kind="danger" onPress={() => act('/remove')} />
    </>}>
      <Field label="What do you call this shop?" value={nickname} onChangeText={setNickname} maxLength={40} />
      <Notice>{message}</Notice>
    </Screen>
  );
  const payLine = (amountPaise: number) => L('Pay {name}', { name: shop.payeeName || shop.nickname }) + ', ' + (amountInWords(lang, amountPaise) ?? amountPaise / 100) + '. ' + L('Say yes to pay, or no.');
  if (!confirm) return (
    <Screen back say={L('How much for {name}?', { name: shop.nickname })} hear={texts => { const a = texts.map(x => chosenAmount(x, lang)).find(Boolean); if (!a) return false; setAmount(String(a)); setConfirm(true); return payLine(a * 100); }} title={L('How much for {name}?', { name: shop.nickname })} footer={<>
      <BigButton label="Continue" disabled={paise <= 0} onPress={() => setConfirm(true)} />
      <BigButton label="Rename or remove" kind="quiet" onPress={() => setManage(true)} />
    </>}>
      <Field value={amount} onChangeText={v => setAmount(v.replace(/[^\d.]/g, ''))} keyboardType="decimal-pad" accessibilityLabel="Amount in rupees" placeholder="₹" autoFocus maxFontSizeMultiplier={1.2} style={{ fontSize: 44 }} />
      <Notice>{message}</Notice>
    </Screen>
  );
  return (
    <Screen back center say={payLine(paise)} hear={(texts, now) => { const a = detectYesNo(texts[0], now); if (a === 'yes' && paise > 0) { payment.pay(texts[0]); return true; } if (a === 'no') { setConfirm(false); return true; } return false; }} footer={<>{payment.paused ? null : <BigButton label="Yes, pay" busy={payment.busy} onPress={() => payment.pay()} />}<BigButton label="No" kind="secondary" onPress={() => setConfirm(false)} /></>}>
      <View style={{ alignItems: 'center', gap: space.s }}>
        <Body center>{L('Pay {name}', { name: shop.payeeName || shop.nickname })}</Body>
        <Amount paise={paise} />
        <Body center muted>{shop.vpa}</Body>
      </View>
      <Section>Your UPI app will show the shop's name from the bank. Check it before you type your PIN.</Section>
      <Notice>{payment.error}</Notice>
      {payment.realUpi ? <Body center muted>This is real money, from your own UPI app.</Body> : <Body center muted>Practice mode. No real money moves.</Body>}
    </Screen>
  );
}
