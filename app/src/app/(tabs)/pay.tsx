import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Screen, Notice, PracticeBanner, Row, billName, rupees, useL } from '../../components/ui';
import { IconName } from '../../components/brand';
import { scanner } from '../../components/scanner';
import { loadBills } from '../../api/bills';
import { useSession } from '../../state/session';
import { formatDate } from '../../../../shared/strings.js';
import { amountInWords } from '../../../../shared/regional.js';
import { detectIntent } from '../../../../shared/nlu.js';

export default function Pay() {
  const lang = useSession(s => s.lang), L = useL();
  const [bills, setBills] = useState<any[]>([]); const [error, setError] = useState('');
  useFocusEffect(useCallback(() => {
    let live = true;
    loadBills(list => { if (live) { setBills(list.filter(b => b.category !== 'mobile')); setError(''); } }).catch(() => { if (live) setError('Could not reach BolPay. Please try again.'); });
    return () => { live = false; };
  }, []));
  return (
    <Screen tab title="Pay" say={bills.filter(b => b.amountPaise != null && b.lastState !== 'BILL_CONFIRMED').map(b => billName(lang, b.category) + ', ' + (amountInWords(lang, b.amountPaise) ?? rupees(b.amountPaise))).join('. ') + '.'}
      hear={texts => { const kind = texts.map(t => detectIntent(t)).find(Boolean), bill = bills.find(b => b.category === kind && b.lastState !== 'BILL_CONFIRMED') ?? bills.find(b => b.category === kind); if (!bill) return false; router.push({ pathname: '/pay/[billId]', params: { billId: bill.id } }); return true; }}>
      {scanner ? <Row icon="send" title="Scan and pay" onPress={() => router.push('/scan')} /> : null}
      <Row icon="money" title="Get paid" detail="Show a code that anyone can scan" onPress={() => router.push('/get-paid')} />
      <Notice>{error}</Notice>
      {bills.map(b => {
        const paid = b.lastState === 'BILL_CONFIRMED';
        return <Row key={b.id} icon={b.category as IconName} title={b.scanned ? b.biller : billName(lang, b.category)} detail={!paid && b.dueDate ? L('Due {date}', { date: formatDate(lang, new Date(b.dueDate)) }) : b.biller}
          right={b.amountPaise != null ? rupees(b.amountPaise) : undefined} rightDetail={paid ? 'Paid' : undefined}
          onPress={() => router.push({ pathname: '/pay/[billId]', params: { billId: b.id } })} />;
      })}
      <Row icon="mobile" title={billName(lang, 'mobile')} onPress={() => router.push('/pay/recharge')} />
      <Row icon="shop" title="Shops" detail="Pay a shop you saved" onPress={() => router.push('/shops')} />
      <Row icon="receipt" title="Read my bill" detail="Take a photo or upload it" onPress={() => router.push('/pay/read-bill')} />
      <Row icon="bell" title="Bill reminders" detail="Set your own reminders" onPress={() => router.push('/reminders')} />
      <PracticeBanner />
    </Screen>
  );
}
