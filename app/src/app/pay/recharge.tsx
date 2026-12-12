// The order amount must equal the plan price.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Amount, BigButton, Body, Notice, PracticeBanner, Row, Screen, rupees, useL, useT } from '../../components/ui';
import { Icon } from '../../components/brand';
import { usePayment } from '../../components/pay';
import { api } from '../../api/client';
import { useSession } from '../../state/session';
import { speak, stopSpeaking } from '../../voice/voice';
import { colors, space } from '../../theme';

export default function Recharge() {
  const lang = useSession(s => s.lang), L = useL(), t = useT();
  const [plans, setPlans] = useState<any[]>([]); const [pick, setPick] = useState<any>(null); const [error, setError] = useState('');
  const payment = usePayment({ kind: 'recharge', plan_id: pick?.id }, pick?.pricePaise ?? 0);
  useEffect(() => { api('/api/recharge/plans').then(r => setPlans(r.plans)).catch(() => setError('Could not reach BolPay. Please try again.')); return stopSpeaking; }, []);
  const choose = (p: any) => { setPick(p); speak(t('rechargeRead', { amt: p.pricePaise / 100 }), lang).catch(() => {}); };
  if (payment.question) return payment.question;
  if (!pick) return (
    <Screen back title="Choose a recharge">
      <Notice>{error}</Notice>
      {plans.map(p => <Row key={p.id} title={L('{days} days', { days: p.days })} detail={p.data} right={rupees(p.pricePaise)} onPress={() => choose(p)} />)}
      <PracticeBanner />
    </Screen>
  );
  return (
    <Screen back center footer={<>{payment.paused ? null : <BigButton label="Yes, pay" busy={payment.busy} onPress={payment.pay} />}<BigButton label="No" kind="secondary" onPress={() => { stopSpeaking(); setPick(null); }} /></>}>
      <View style={{ alignItems: 'center', gap: space.s }}>
        <Icon name="mobile" size={52} color={colors.maroon} weight={1.3} />
        <Amount paise={pick.pricePaise} />
        <Body center muted>{L('{days} days', { days: pick.days }) + ' · ' + pick.data}</Body>
      </View>
      <Notice>{payment.error}</Notice>
      <PracticeBanner />
    </Screen>
  );
}
