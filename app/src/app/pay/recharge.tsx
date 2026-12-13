// Recharge: the number, the mobile company, then a plan. The order amount must equal the plan price on the server.
import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Amount, Facts, BigButton, Body, Choice, Field, Notice, PracticeBanner, Row, Screen, digits, rupees, useL } from '../../components/ui';
import { Icon } from '../../components/brand';
import { PaymentBlocked, usePayment } from '../../components/pay';
import { useConfirmTalk } from '../../components/confirm-talk';
import { TalkBar } from '../../components/talk-bar';
import { initial, step } from '../../../../shared/dialogue.js';
import { chosenAmount } from '../../../../shared/nlu.js';
import { detectOperator } from '../../../../shared/commands.js';
import { api } from '../../api/client';
import { useSession } from '../../state/session';
import { colors, space } from '../../theme';

export default function Recharge() {
  const { operator: givenOperator, amount: givenAmount } = useLocalSearchParams<{ operator?: string; amount?: string }>();
  const lang = useSession(s => s.lang), myPhone = useSession(s => s.me?.user.phone) ?? '', L = useL();
  const [number, setNumber] = useState(myPhone); const [operator, setOperator] = useState(givenOperator ?? ''); const [operators, setOperators] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[] | null>(null); const [sample, setSample] = useState(false); const [pick, setPick] = useState<any>(null); const [error, setError] = useState('');
  const [wanted, setWanted] = useState(Number(givenAmount) || 0); const [asked, setAsked] = useState(false);
  const payment = usePayment({ kind: 'recharge', plan_id: pick?.id, recharge_number: number, recharge_operator: operator }, pick?.pricePaise ?? 0);
  const fail = () => setError('Could not reach BolPay. Please try again.');
  // The company used last time for this number is filled in.
  useEffect(() => { api('/api/recharge/operators').then(r => { setOperators(r.operators); const known = r.numbers.find((n: any) => n.number === number); if (!givenOperator && known) setOperator(known.operator); }).catch(fail); }, []);
  const valid = /^[6-9]\d{9}$/.test(number);
  const loadPlans = (op = operator) => {
    if (!valid || !op) return;
    setError(''); setAsked(true);
    api('/api/recharge/plans?' + new URLSearchParams({ operator: op, number })).then(r => {
      setPlans(r.plans); setSample(r.sample);
      const p = wanted && r.plans.find((x: any) => x.pricePaise === wanted * 100);
      if (p) choose(p);
    }).catch(e => setError(e.message));
  };
  useEffect(() => { if (givenOperator && valid) loadPlans(givenOperator); }, []);
  const talk = useConfirmTalk(lang, {
    onYes: (text, amount) => { if (amount * 100 === pick?.pricePaise) payment.pay(text); },
    onNo: () => setPick(null),
    onOther: () => router.replace('/pay'),
    onAmount: amount => { const p = plans?.find(x => x.pricePaise === amount * 100); if (p) setPick(p); return Boolean(p); }
  });
  const choose = (p: any) => { setPick(p); talk.start(step({ ...initial(lang), intent: 'mobile', state: 'ASK_AMOUNT' }, { type: 'tap', action: 'amount', value: p.pricePaise / 100 })); };
  const company = operators.find(o => o.id === operator)?.name ?? '';
  if (payment.blocked) return <PaymentBlocked blocked={payment.blocked} />;
  if (payment.question) return payment.question;

  if (!asked || !plans) return (
    <Screen back title="Mobile recharge" say={operator ? L('Is the number {number} right?', { number: number.split('').join(' ') }) : L('Which mobile company? Jio, Airtel, Vi or BSNL?')}
      hear={texts => {
        const op = texts.map(detectOperator).find(Boolean), spoken = texts[0].replace(/\D/g, ''), amount = chosenAmount(texts[0], lang);
        if (spoken.length === 10) { setNumber(spoken); return L('Which mobile company? Jio, Airtel, Vi or BSNL?'); }
        if (amount) setWanted(amount);
        if (op) { setOperator(op); if (valid) { loadPlans(op); return true; } return L('Please say the 10-digit number.'); }
        return false;
      }}
      footer={<BigButton label="Show plans" disabled={!valid || !operator} onPress={() => loadPlans()} />}>
      <Field label="Mobile number to recharge" value={number} onChangeText={v => setNumber(v.replace(/\D/g, '').slice(0, 10))} keyboardType="number-pad" maxLength={10} />
      <Choice options={operators.map(o => [o.id, o.name] as const)} value={operator} onChange={setOperator} />
      <Notice>{error}</Notice>
    </Screen>
  );
  if (!pick) return (
    <Screen back title="Choose a recharge" lead={company + ' · ' + number} say={L('Say the amount you want.') + ' ' + plans.slice(0, 4).map(p => p.pricePaise / 100).join(', ') + '.'}
      hear={texts => { const amount = texts.map(t => chosenAmount(t, lang)).find(Boolean), p = plans.find(x => x.pricePaise === (amount ?? 0) * 100); if (p) { choose(p); return true; } return amount ? L('There is no plan for that amount.') : false; }}>
      <Notice>{error}</Notice>
      {sample ? <Body muted>These are sample plans, not the company’s real prices.</Body> : null}
      {plans.map(p => <Row key={p.id} title={p.days ? L('{days} days', { days: digits(p.days) }) : p.data} detail={p.days ? p.data : undefined} right={rupees(p.pricePaise)} onPress={() => choose(p)} />)}
      <BigButton label="Change number or company" kind="quiet" onPress={() => { setAsked(false); setPlans(null); setWanted(0); }} />
      <PracticeBanner />
    </Screen>
  );
  return (
    <Screen back center mute footer={<>{payment.paused ? null : <><TalkBar mic={talk.mic} partial={talk.partial} onPress={talk.tapBar} /><BigButton label="Yes, pay" busy={payment.busy} onPress={() => talk.tap('yes')} /></>}<BigButton label="No" kind="secondary" onPress={() => { talk.stop(); setPick(null); }} /></>}>
      <View style={{ alignItems: 'center', gap: space.s }}>
        <Icon name="mobile" size={52} color={colors.maroon} weight={1.3} />
        <Amount paise={pick.pricePaise} />
      </View>
      <Facts rows={[['Mobile company', company], ['Number', number], ['Plan', [pick.days && L('{days} days', { days: digits(pick.days) }), pick.data].filter(Boolean).join(' · ')], ['Fee', 'No BolPay fee'], ['Paid with', 'Your UPI app']]} />
      <Notice>{payment.error}</Notice>
      <PracticeBanner />
    </Screen>
  );
}
