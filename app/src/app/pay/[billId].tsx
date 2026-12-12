// Fresh fetch, exact read-back (shown and spoken), then the person's own Yes. An unusual bill needs a second Yes (rule 6).
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Amount, BigButton, Body, Notice, PracticeBanner, Screen, billName, rupees, useL, useT } from '../../components/ui';
import { Icon, IconName } from '../../components/brand';
import { usePayment } from '../../components/pay';
import { api, ApiError } from '../../api/client';
import { useSession } from '../../state/session';
import { colors, space } from '../../theme';
import { speak, stopSpeaking } from '../../voice/voice';
import { ITEM_NAMES, formatDate } from '../../../../shared/strings.js';

export default function Confirm() {
  const { billId } = useLocalSearchParams<{ billId: string }>();
  const lang = useSession(s => s.lang), L = useL(), t = useT();
  const [bill, setBill] = useState<any>(null); const [failed, setFailed] = useState(''); const [second, setSecond] = useState(false);
  const payment = usePayment({ kind: 'bill', saved_bill_id: billId }, bill?.amountPaise ?? 0);
  useEffect(() => {
    let live = true;
    api('/api/bills/' + billId + '/fetch', { method: 'POST' }).then(b => {
      if (!live) return;
      setBill(b);
      const line = t('billRead', { item: (ITEM_NAMES as any)[lang][b.category], amt: b.amountPaise / 100, date: formatDate(lang, new Date(b.dueDate)) });
      speak(line, lang).catch(() => {});
    }).catch(e => { if (live) setFailed(e instanceof ApiError ? e.message : 'Could not reach BolPay. Please try again.'); });
    return () => { live = false; stopSpeaking(); };
  }, [billId]);

  const shock = bill?.unusual ? t('billShock', { last: bill.lastMonthPaise / 100 }) : '';
  const yes = () => { if (shock && !second) { setSecond(true); speak(shock, lang).catch(() => {}); } else payment.pay(); };
  if (payment.question) return payment.question;
  if (!bill) return <Screen back center><Body center>{failed || t('checkingBill')}</Body></Screen>;
  return (
    <Screen back center footer={<>
      {payment.paused ? null : <BigButton label="Yes, pay" busy={payment.busy} onPress={yes} />}
      <BigButton label={payment.paused ? 'Back to home' : 'No'} kind="secondary" onPress={() => (payment.paused ? router.replace('/home') : router.back())} />
    </>}>
      <View style={{ alignItems: 'center', gap: space.s }}>
        <Icon name={bill.category as IconName} size={52} color={colors.maroon} weight={1.3} />
        <Body center>{billName(lang, bill.category)}</Body>
        <Amount paise={bill.amountPaise} />
        <Body center muted>{bill.biller}</Body>
        <Body center muted>{L('Due {date}', { date: formatDate(lang, new Date(bill.dueDate)) })}</Body>
      </View>
      {shock && second ? <Notice>{shock}</Notice> : shock ? <Notice>{L('Much higher than last month ({amount}). Please check before paying.', { amount: rupees(bill.lastMonthPaise) })}</Notice> : null}
      <Notice>{payment.error}</Notice>
      <PracticeBanner />
    </Screen>
  );
}
