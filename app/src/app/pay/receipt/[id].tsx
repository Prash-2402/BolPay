// A paper slip on the maroon wall. "Paid" only after the partner confirms (rule 20).
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BigButton, Body, Screen, rupees, useL, useT, useType } from '../../../components/ui';
import { Icon } from '../../../components/brand';
import { api } from '../../../api/client';
import { useSession } from '../../../state/session';
import { colors, fonts, space } from '../../../theme';
import { amountInWords } from '../../../../../shared/regional.js';
import { speak, stopSpeaking } from '../../../voice/voice';

const WAITING = ['UPI_PENDING', 'UPI_PAID', 'BILL_PENDING', 'SENT_UNVERIFIED', 'AWAITING_SECOND_APPROVAL', 'APPROVED', 'CREATED'];
const COMPLAIN = ['UPI_FAILED', 'UPI_PENDING', 'BILL_FAILED', 'REFUND_PENDING', 'UPI_PAID', 'BILL_PENDING', 'DISPUTED'];

export default function Receipt() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const lang = useSession(s => s.lang), t = useT(), L = useL(), ty = useType();
  const [o, setO] = useState<any>(null);
  useEffect(() => {
    let live = true, last = '';
    const load = () => api('/api/orders/' + id).then(x => {
      if (!live || x.state === last) return;
      last = x.state; setO(x);
      if (!from && x.message) speak(t(x.message), lang).catch(() => {});
      if (!['SENT_UNVERIFIED', 'UPI_PENDING'].includes(x.state)) clearInterval(timer);
    }).catch(() => {});
    const timer = setInterval(load, 3000); // the other person may confirm while this is open
    load();
    return () => { live = false; clearInterval(timer); stopSpeaking(); };
  }, [id]);
  const paid = o && ['BILL_CONFIRMED', 'RECEIVED_CONFIRMED'].includes(o.state);
  const small = { fontSize: ty.small, lineHeight: ty.small * 1.5 };
  const headline = !o ? '' : o.message ? t(o.message) : L(o.state === 'EXPIRED' ? 'Expired' : o.state === 'REFUNDED' ? 'Refunded' : o.state === 'DISPUTED' ? 'Your family member says the money has not come.' : 'Pending');
  return (
    <Screen say={[headline, o?.biller, o && (amountInWords(lang, o.amountPaise) ?? rupees(o.amountPaise))].filter(Boolean).join('. ')} dark back={Boolean(from)} center footer={o ? <>
      {!from && ['UPI_FAILED', 'EXPIRED'].includes(o.state) && o.kind !== 'family' ? <BigButton label="Try again" onPress={() => router.replace(o.kind === 'recharge' ? '/pay/recharge' : o.billId ? { pathname: '/pay/[billId]', params: { billId: o.billId } } : '/scan')} /> : null}
      <BigButton label={from ? 'Back' : 'Back to home'} onPress={() => (from ? router.back() : router.replace('/home'))} />
      {COMPLAIN.includes(o.state) ? <BigButton label="Raise a complaint" kind="quiet" onPress={() => router.push({ pathname: '/safety/complaint', params: { orderId: id } })} /> : null}
    </> : null}>
      {o ? (
        <View style={s.slip}>
          <View style={[s.mark, { backgroundColor: paid ? colors.ok : colors.maroon }]}><Icon name={paid ? 'check' : WAITING.includes(o.state) ? 'bell' : 'close'} size={40} color={colors.cream} weight={2.2} /></View>
          <Text accessibilityRole="header" style={{ fontFamily: fonts.serif, fontSize: ty.lead, lineHeight: ty.lead * 1.4, color: colors.ink, textAlign: 'center' }}>{headline}</Text>
          <Text adjustsFontSizeToFit numberOfLines={1} style={{ fontFamily: fonts.serif, fontSize: ty.amount, lineHeight: ty.amount * 1.3, color: colors.maroon }}>{rupees(o.amountPaise)}</Text>
          <View style={s.tear} />
          <Body center style={{ color: colors.ink }}>{o.biller ?? L(o.kind === 'recharge' ? 'Mobile recharge' : 'Family')}</Body>
          <Body center style={{ ...small, color: colors.muted }}>{new Date(o.createdAt).toLocaleString(lang + '-IN', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}</Body>
          {paid && o.receipt ? <Body center style={{ ...small, color: colors.muted }}>{L('Reference {ref}', { ref: o.receipt.reference })}</Body> : null}
        </View>
      ) : null}
      {paid && !from ? <Body center muted>{t('scamWarning')}</Body> : null}
    </Screen>
  );
}
const s = StyleSheet.create({
  slip: { backgroundColor: colors.cream, borderRadius: 8, paddingHorizontal: space.l, paddingVertical: space.xl, alignItems: 'center', gap: space.s + 4 },
  mark: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginBottom: space.s },
  tear: { alignSelf: 'stretch', borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: colors.muted, marginVertical: space.s }
});
