// A scanned UPI code: the name and amount are shown and spoken, and only the person's own yes goes on to their UPI app.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { handoff } from '../state/handoff';
import { Amount, Facts, BigButton, Body, Field, Notice, Screen, Title, useL } from '../components/ui';
import { PaymentBlocked, usePayment } from '../components/pay';
import { useConfirmTalk } from '../components/confirm-talk';
import { TalkBar } from '../components/talk-bar';
import { useSession } from '../state/session';
import { space } from '../theme';
import { initial, step } from '../../../shared/dialogue.js';
import { paiseOf } from '../../../shared/upi-qr.js';

const leave = () => (router.canGoBack() ? router.back() : router.replace('/home'));

export default function ScanPay() {
  const [scan] = useState(handoff.takeScan);
  const { scanId, name, vpa, amount, typeInApp } = scan ?? { scanId: '', name: '', vpa: '', amount: '', typeInApp: '' };
  const lang = useSession(s => s.lang), L = useL();
  const [paise, setPaise] = useState(Number(amount) || 0); const [typed, setTyped] = useState('');
  const payment = usePayment({ kind: 'scan', scan_id: scanId }, paise);
  const talk = useConfirmTalk(lang, {
    onYes: (text, rupees) => { if (Math.round(rupees * 100) === paise) payment.pay(text); },
    onNo: leave,
    onOther: () => router.replace('/pay')
  });
  useEffect(() => {
    if (!paise) return;
    let live = true;
    payment.check().then(blocked => {
      if (live && !blocked) talk.start(step({ ...initial(lang), state: 'FETCHING', intent: 'scan' }, { type: 'bill', bill: { name, amount: paise / 100, lastMonthAmount: null, due: null } }));
    });
    return () => { live = false; talk.stop(); };
  }, [paise]);

  if (!scan) return <Redirect href="/scan" />; // opened again from history: the code must be scanned again
  if (payment.blocked) return <PaymentBlocked blocked={payment.blocked} />;
  if (payment.question) return payment.question;
  if (!paise) {
    const wanted = paiseOf(typed) ?? 0;
    return (
      <Screen mute back title={L('How much for {name}?', { name })} footer={<BigButton label="Continue" disabled={wanted < 100} onPress={() => setPaise(wanted)} />}>
        <Field value={typed} onChangeText={setTyped} keyboardType="decimal-pad" accessibilityLabel="Amount in rupees" placeholder="₹" autoFocus maxFontSizeMultiplier={1.2} style={{ fontSize: 44 }} />
        <Body muted>{vpa}</Body>
      </Screen>
    );
  }
  return (
    <Screen mute back center footer={payment.paused ? <BigButton label="Back to home" onPress={() => router.replace('/home')} /> : <>
      <TalkBar mic={talk.mic} partial={talk.partial} onPress={talk.tapBar} />
      <BigButton label="Yes, pay" busy={payment.busy} onPress={() => talk.tap('yes')} />
      <BigButton label="No" kind="secondary" disabled={payment.busy} onPress={() => { talk.stop(); leave(); }} />
    </>}>
      <View style={{ alignItems: 'center', gap: space.s }}>
        <Title center>{L('Pay {name}', { name })}</Title>
        <Amount paise={paise} />
      </View>
      <Facts rows={[['To', name], ['UPI ID', vpa], ['Fee', 'No BolPay fee'], ['Paid with', 'Your UPI app']]} />
      {payment.error ? <Notice>{payment.error}</Notice> : typeInApp ? <Notice>Type this same amount in your UPI app.</Notice> : null}
      <Body center muted>This name is written in the code. Check it again in your UPI app.</Body>
      {payment.realUpi ? <Body center muted>This is real money, from your own UPI app.</Body> : <Body center muted>Practice mode. No real money moves.</Body>}
    </Screen>
  );
}
