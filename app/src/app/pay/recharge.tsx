// The order amount must equal the plan price.
import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { View } from 'react-native';
import { Amount, BigButton, Body, Notice, PracticeBanner, Row, Screen, rupees, useL } from '../../components/ui';
import { Icon } from '../../components/brand';
import { PaymentBlocked, usePayment } from '../../components/pay';
import { useConfirmTalk } from '../../components/confirm-talk';
import { TalkBar } from '../../components/talk-bar';
import { initial, step } from '../../../../shared/dialogue.js';
import { api } from '../../api/client';
import { useSession } from '../../state/session';
import { colors, space } from '../../theme';

export default function Recharge() {
  const lang = useSession(s => s.lang), L = useL();
  const [plans, setPlans] = useState<any[]>([]); const [pick, setPick] = useState<any>(null); const [error, setError] = useState('');
  const payment = usePayment({ kind: 'recharge', plan_id: pick?.id }, pick?.pricePaise ?? 0);
  useEffect(() => { api('/api/recharge/plans').then(r => setPlans(r.plans)).catch(() => setError('Could not reach BolPay. Please try again.')); }, []);
  const planFor = (rupees: number) => plans.find(p => p.pricePaise === rupees * 100);
  const talk = useConfirmTalk(lang, {
    onYes: (text, amount) => { if (amount * 100 === pick?.pricePaise) payment.pay(text); },
    onNo: () => setPick(null),
    onOther: () => router.replace('/pay'),
    onAmount: amount => { const p = planFor(amount); if (p) setPick(p); return Boolean(p); }
  });
  const choose = (p: any) => { setPick(p); talk.start(step({ ...initial(lang), intent: 'mobile', state: 'ASK_AMOUNT' }, { type: 'tap', action: 'amount', value: p.pricePaise / 100 })); };
  if (payment.blocked) return <PaymentBlocked blocked={payment.blocked} />;
  if (payment.question) return payment.question;
  if (!pick) return (
    <Screen back title="Choose a recharge">
      <Notice>{error}</Notice>
      {plans.map(p => <Row key={p.id} title={L('{days} days', { days: p.days })} detail={p.data} right={rupees(p.pricePaise)} onPress={() => choose(p)} />)}
      <PracticeBanner />
    </Screen>
  );
  return (
    <Screen back center footer={<>{payment.paused ? null : <><TalkBar mic={talk.mic} partial={talk.partial} onPress={talk.tapBar} /><BigButton label="Yes, pay" busy={payment.busy} onPress={() => talk.tap('yes')} /></>}<BigButton label="No" kind="secondary" onPress={() => { talk.stop(); setPick(null); }} /></>}>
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
