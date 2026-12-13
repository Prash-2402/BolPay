// Fresh fetch, exact read-back (shown and spoken), then the person's own yes, spoken or tapped.
// An unusual bill needs a second yes (rule 6).
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Amount, Facts, BigButton, Body, Notice, PracticeBanner, Screen, billName, rupees, useL, useT } from '../../components/ui';
import { Icon, IconName } from '../../components/brand';
import { PaymentBlocked, usePayment } from '../../components/pay';
import { useConfirmTalk } from '../../components/confirm-talk';
import { TalkBar } from '../../components/talk-bar';
import { api, ApiError } from '../../api/client';
import { loadBills } from '../../api/bills';
import { loadHelpers } from '../family/ask';
import { useSession } from '../../state/session';
import { colors, space } from '../../theme';
import { formatDate } from '../../../../shared/strings.js';
import { initial, step } from '../../../../shared/dialogue.js';

const leave = () => (router.canGoBack() ? router.back() : router.replace('/home'));

export default function Confirm() {
  const { billId } = useLocalSearchParams<{ billId: string }>();
  const lang = useSession(s => s.lang), L = useL(), t = useT();
  const [bill, setBill] = useState<any>(null); const [failed, setFailed] = useState(''); const [canAsk, setCanAsk] = useState(false);
  const payment = usePayment({ kind: 'bill', saved_bill_id: billId }, bill?.amountPaise ?? 0);
  const talk = useConfirmTalk(lang, {
    onYes: (text, amount, firstYes) => { if (amount * 100 === bill?.amountPaise) payment.pay(text, firstYes); },
    onNo: leave,
    onOther: async category => {
      if (category === 'mobile') return router.replace('/pay/recharge');
      let other: any; await loadBills(list => { other = list.find(b => b.category === category); }).catch(() => {});
      if (other) router.replace({ pathname: '/pay/[billId]', params: { billId: other.id } });
    }
  });
  useEffect(() => {
    let live = true;
    setBill(null); setFailed('');
    (async () => {
      try {
        const [b, blocked] = await Promise.all([api('/api/bills/' + billId + '/fetch', { method: 'POST' }), payment.check()]);
        if (!live) return;
        setBill(b);
        if (!blocked) talk.start(step({ ...initial(lang), state: 'FETCHING', intent: b.category }, { type: 'bill', bill: { name: b.biller, amount: b.amountPaise / 100, lastMonthAmount: b.lastMonthPaise == null ? null : b.lastMonthPaise / 100, due: b.dueDate } }));
      } catch (e) { if (live) setFailed(e instanceof ApiError ? e.message : 'Could not reach BolPay. Please try again.'); }
    })();
    return () => { live = false; talk.stop(); };
  }, [billId]);

  useEffect(() => { loadHelpers().then(h => setCanAsk(h.length > 0)).catch(() => {}); }, []);

  if (payment.blocked) return <PaymentBlocked blocked={payment.blocked} />;
  if (payment.question) return payment.question;
  if (!bill) return <Screen mute back center><Body center>{failed || t('checkingBill')}</Body></Screen>;
  const last = bill.lastMonthPaise / 100, second = talk.state === 'SHOCK_CONFIRM';
  return (
    <Screen mute back center footer={payment.paused ? <BigButton label="Back to home" onPress={() => router.replace('/home')} /> : <>
      <TalkBar mic={talk.mic} partial={talk.partial} onPress={talk.tapBar} />
      <BigButton label="Yes, pay" busy={payment.busy} onPress={() => talk.tap('yes')} />
      <BigButton label="No" kind="secondary" disabled={payment.busy} onPress={() => { talk.stop(); leave(); }} />
    </>}>
      <View style={{ alignItems: 'center', gap: space.s }}>
        <Icon name={bill.category as IconName} size={52} color={colors.maroon} weight={1.3} />
        <Body center>{billName(lang, bill.category)}</Body>
        <Amount paise={bill.amountPaise} />
      </View>
      <Facts rows={[['To', bill.biller], ['Last date', formatDate(lang, new Date(bill.dueDate))], ['Fee', 'No BolPay fee'], ['Paid with', 'Your UPI app']]} />
      {payment.error ? <Notice>{payment.error}</Notice> : bill.unusual ? <Notice>{second ? t('billShock', { last }) : L('Much higher than last month ({amount}). Please check before paying.', { amount: rupees(bill.lastMonthPaise) })}</Notice> : null}
      {canAsk ? <BigButton label="Ask family to pay this" kind="quiet" icon="family" disabled={payment.busy} onPress={() => { talk.stop(); router.push({ pathname: '/family/ask', params: { billId } }); }} /> : null}
      <PracticeBanner />
    </Screen>
  );
}
