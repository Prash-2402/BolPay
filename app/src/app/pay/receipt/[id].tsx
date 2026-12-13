// A paper slip on the maroon wall. "Payment successful" only when the payment system says so (rule 20). A payment made
// straight from the person's UPI app cannot be seen by BolPay, so it says what they told us, and nobody is asked to wait.
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BigButton, Body, Screen, rupees, useL, useT, useType } from '../../../components/ui';
import { Icon } from '../../../components/brand';
import { api, ApiError } from '../../../api/client';
import { useSession } from '../../../state/session';
import { colors, fonts, space } from '../../../theme';
import { amountInWords } from '../../../../../shared/regional.js';
import { speak, stopSpeaking } from '../../../voice/voice';

const CHECKING = ['UPI_PENDING', 'UPI_PAID', 'BILL_PENDING'], CHECK_FOR_MS = 2 * 60000; // then only when asked
const WAITING = ['UPI_PENDING', 'UPI_PAID', 'BILL_PENDING', 'AWAITING_SECOND_APPROVAL', 'APPROVED', 'CREATED'];
const COMPLAIN = ['UPI_FAILED', 'UPI_PENDING', 'BILL_FAILED', 'REFUND_PENDING', 'UPI_PAID', 'BILL_PENDING', 'DISPUTED'];

export default function Receipt() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const lang = useSession(s => s.lang), t = useT(), L = useL(), ty = useType();
  const [o, setO] = useState<any>(null); const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  // The server asks the payment partner. Checking never starts another payment.
  const check = async () => {
    setBusy(true); setMessage('');
    try { const x = await api('/api/orders/' + id); setO(x); if (CHECKING.includes(x.state)) setMessage('Still checking. Please try again in a little while.'); }
    catch { setMessage('Could not reach BolPay. Please try again.'); } finally { setBusy(false); }
  };
  useEffect(() => {
    let live = true, last = ''; const until = Date.now() + CHECK_FOR_MS;
    const load = () => { if (Date.now() > until) { clearInterval(timer); return; } api('/api/orders/' + id).then(x => {
      if (!live || x.state === last) return;
      last = x.state; setO(x); setMessage('');
      if (!from && x.message) speak(t(x.message), lang).catch(() => {});
      if (!CHECKING.includes(x.state)) clearInterval(timer);
    }).catch(e => {
      if (!live || last) return;
      setMessage(e instanceof ApiError && e.status === 404 ? 'This payment could not be found.' : 'Could not reach BolPay. Please try again.');
      if (e instanceof ApiError && e.status < 500) clearInterval(timer);
    }); };
    const timer = setInterval(load, 3000);
    load();
    return () => { live = false; clearInterval(timer); stopSpeaking(); };
  }, [id]);
  const paid = o && (o.state === 'BILL_CONFIRMED' || (o.state === 'RECEIVED_CONFIRMED' && o.kind !== 'merchant') || (o.state === 'SENT_UNVERIFIED' && o.timeline?.some((e: any) => e.to_state === 'UPI_PAID'))); // a shop payment is only what the person told us
  const checking = o && CHECKING.includes(o.state), told = o && !paid && (o.state === 'SENT_UNVERIFIED' || (o.kind === 'merchant' && o.state === 'RECEIVED_CONFIRMED'));
  const small = { fontSize: ty.small, lineHeight: ty.small * 1.5 };
  const headline = !o ? '' : o.message ? t(o.message) : L(o.state === 'EXPIRED' ? 'Expired' : o.state === 'REFUNDED' ? 'Refunded' : o.state === 'DISPUTED' ? 'Your family member says the money has not come.' : 'Pending');
  return (
    <Screen say={[headline, o?.biller, o && (amountInWords(lang, o.amountPaise) ?? rupees(o.amountPaise))].filter(Boolean).join('. ')} dark back={Boolean(from)} center footer={!o ? (message ? <>
      <BigButton label="Try again" busy={busy} onPress={check} />
      <BigButton label={from ? 'Back' : 'Back to home'} kind="secondary" onPress={() => (from ? router.back() : router.replace('/home'))} />
    </> : null) : <>
      {checking ? <BigButton label="Check status" busy={busy} onPress={check} /> : null}
      {!from && ['UPI_FAILED', 'EXPIRED'].includes(o.state) && o.kind !== 'family' ? <BigButton label="Try again" onPress={() => router.replace(o.kind === 'recharge' ? '/pay/recharge' : o.billId ? { pathname: '/pay/[billId]', params: { billId: o.billId } } : '/scan')} /> : null}
      <BigButton label={from ? 'Back' : 'Back to home'} onPress={() => (from ? router.back() : router.replace('/home'))} />
      {COMPLAIN.includes(o.state) ? <BigButton label="Raise a complaint" kind="quiet" onPress={() => router.push({ pathname: '/safety/complaint', params: { orderId: id } })} /> : null}
    </>}>
      {!o && !message ? <ActivityIndicator size="large" color={colors.cream} /> : null}
      {o ? (
        <View style={s.slip}>
          <View style={[s.mark, { backgroundColor: paid ? colors.ok : colors.maroon }]}><Icon name={paid ? 'check' : told ? 'send' : WAITING.includes(o.state) ? 'bell' : 'close'} size={40} color={colors.cream} weight={2.2} /></View>
          {paid ? <Body center style={{ ...small, color: colors.ok }}>Payment successful</Body> : checking ? <Body center style={{ ...small, color: colors.muted }}>Payment is being checked</Body> : null}
          <Text accessibilityRole="header" style={{ fontFamily: fonts.serif, fontSize: ty.lead, lineHeight: ty.lead * 1.4, color: colors.ink, textAlign: 'center' }}>{headline}</Text>
          <Text adjustsFontSizeToFit numberOfLines={1} style={{ fontFamily: fonts.serif, fontSize: ty.amount, lineHeight: ty.amount * 1.3, color: colors.maroon }}>{rupees(o.amountPaise)}</Text>
          <View style={s.tear} />
          <Body center style={{ color: colors.ink }}>{o.biller ?? L(o.kind === 'recharge' ? 'Mobile recharge' : 'Family')}</Body>
          <Body center style={{ ...small, color: colors.muted }}>{new Date(o.createdAt).toLocaleString(lang + '-IN', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}</Body>
          {o.receipt ? <Body center style={{ ...small, color: colors.muted }}>{L('Reference {ref}', { ref: o.receipt.reference })}</Body> : null}
          {o.test ? <Body center style={{ ...small, color: colors.accent }}>{o.test === 'practice' ? 'Practice payment. No real money moved.' : 'Test payment on Cashfree. No real money moved.'}</Body> : null}
        </View>
      ) : null}
      {checking ? <Body center muted>The payment system confirms this, not the shop. Please do not pay again.</Body> : null}
      {told && !o.test ? <Body center muted>This was paid straight from your UPI app. Its payment history is your proof.</Body> : null}
      {message ? <Body center muted>{message}</Body> : null}
      {paid && !from ? <Body center muted>{t('scamWarning')}</Body> : null}
    </Screen>
  );
}
const s = StyleSheet.create({
  slip: { backgroundColor: colors.cream, borderRadius: 8, paddingHorizontal: space.l, paddingVertical: space.xl, alignItems: 'center', gap: space.s + 4 },
  mark: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginBottom: space.s },
  tear: { alignSelf: 'stretch', borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: colors.muted, marginVertical: space.s }
});
