// Opens with a demo code in the person's name, so it can be shown at once. Its UPI ID does not exist, so no real money can
// reach anyone by it. "Use my own UPI ID" goes on to real codes:
// Shows a UPI code for an exact amount. Any UPI app can scan it; the person being paid says whether the money came.
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import { Amount, BigButton, Body, Field, Notice, Screen, Title, useL } from '../components/ui';
import { useAction } from '../components/use-action';
import { api } from '../api/client';
import { confirmIdentity } from '../state/lock';
import { colors, space } from '../theme';
import { useSession } from '../state/session';
import { chosenAmount, detectYesNo } from '../../../shared/nlu.js';
import { paiseOf } from '../../../shared/upi-qr.js';

// Any app can read it; a real UPI app will say the ID is not valid.
const demoCode = (name: string) => 'upi://pay?pa=bolpay.demo@bolpaydemo&pn=' + encodeURIComponent(name) + '&cu=INR';
type Shown = { id: string; name: string; amountPaise: number; qrText: string };

export default function GetPaid() {
  const L = useL(), myName = useSession(s => s.me?.profile.name) || 'BolPay';
  const [demo, setDemo] = useState(true);
  const [me, setMe] = useState<{ name: string | null; vpa: string | null } | null>(null); const [editing, setEditing] = useState(false);
  const [name, setName] = useState(''); const [vpa, setVpa] = useState(''); const [typed, setTyped] = useState('');
  const [shown, setShown] = useState<Shown | null>(null); const [state, setState] = useState('waiting'); const [from, setFrom] = useState<string | null>(null);
  const { busy, message, run } = useAction();
  useEffect(() => { run(async () => { const r = await api('/api/receive/me'); setMe(r); setName(r.name ?? ''); }); }, []);
  useFocusEffect(useCallback(() => {
    if (!shown || !['waiting', 'sent'].includes(state)) return;
    const id = setInterval(() => api('/api/receive/' + shown.id).then(r => { setState(r.state); setFrom(r.from); }).catch(() => {}), 3000);
    return () => clearInterval(id);
  }, [shown, state]));

  const save = () => run(async () => {
    if (!(await confirmIdentity(L('Confirm it is you')))) return;
    setMe(await api('/api/receive/me', { method: 'POST', body: JSON.stringify({ name, vpa }) })); setEditing(false); setVpa('');
  });
  const paise = paiseOf(typed) ?? 0;
  const show = () => run(async () => { setShown(await api('/api/receive', { method: 'POST', body: JSON.stringify({ amount_paise: paise }) })); setState('waiting'); setFrom(null); });
  const answer = (received: boolean) => run(async () => setState((await api('/api/receive/' + shown!.id + '/answer', { method: 'POST', body: JSON.stringify({ received }) })).state));
  const again = () => { setShown(null); setTyped(''); };

  if (demo) return (
    <Screen back center title="Get paid" say={L('Ask them to scan this code to pay you.')} footer={<BigButton label="Use my own UPI ID" kind="quiet" onPress={() => setDemo(false)} />}>
      <Title center>{myName}</Title>
      <View accessible accessibilityRole="image" accessibilityLabel={L('Square code to scan')} style={{ alignSelf: 'center', backgroundColor: '#FFFFFF', padding: space.m, borderRadius: 18 }}>
        <QRCode value={demoCode(myName)} size={250} color="#000000" backgroundColor="#FFFFFF" />
      </View>
      <Body center>Ask them to scan this code to pay you.</Body>
      <Body center muted>Demo code. No real money moves.</Body>
    </Screen>
  );
  if (!me) return <Screen back title="Get paid">{message ? <Notice>{message}</Notice> : <ActivityIndicator size="large" color={colors.maroon} />}</Screen>;
  if (!me.vpa || editing) return (
    <Screen back title="Get paid" footer={<BigButton label="Save" busy={busy} disabled={!name.trim() || !vpa.includes('@')} onPress={save} />}>
      <Field label="Your name or shop name" value={name} onChangeText={setName} maxLength={40} />
      <Field label="Your UPI ID, such as name@bank" value={vpa} onChangeText={setVpa} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" maxLength={130} />
      <Notice>{message}</Notice>
      <Body muted>Copy it from your UPI app. Money goes straight to this ID.</Body>
    </Screen>
  );
  if (!shown) return (
    <Screen back title="How much should they pay?" hear={texts => { const a = texts.map(t => chosenAmount(t, useSession.getState().lang)).find(Boolean); if (!a) return false; run(async () => { setShown(await api('/api/receive', { method: 'POST', body: JSON.stringify({ amount_paise: a * 100 }) })); setState('waiting'); setFrom(null); }); return true; }} footer={<BigButton label="Show the code" busy={busy} disabled={paise < 100} onPress={show} />}>
      <Field value={typed} onChangeText={setTyped} keyboardType="decimal-pad" accessibilityLabel="Amount in rupees" placeholder="₹" autoFocus maxFontSizeMultiplier={1.2} style={{ fontSize: 44 }} />
      <Notice>{message}</Notice>
      <Body muted>{me.name + ' · ' + me.vpa}</Body>
      <BigButton label="Change my UPI ID" kind="quiet" onPress={() => setEditing(true)} />
    </Screen>
  );
  if (!['waiting', 'sent'].includes(state)) return (
    <Screen back center footer={<><BigButton label="New code" onPress={again} /><BigButton label="Back to home" kind="secondary" onPress={() => router.replace('/home')} /></>}>
      <Amount paise={shown.amountPaise} />
      <Notice icon={state === 'received' ? 'check' : 'alert'}>{state === 'received' ? 'Received. Thank you.' : state === 'expired' ? 'This code is too old now. Please make a new one.' : 'Marked as not received. Please talk to them.'}</Notice>
    </Screen>
  );
  return (
    <Screen back center say={L('Did the money arrive?')} hear={(texts, now) => { const a = detectYesNo(texts[0], now); if (a !== 'yes' && !(a === 'no' && state === 'sent')) return false; answer(a === 'yes'); return true; }} footer={<>
      <BigButton label="Yes, it came" busy={busy} onPress={() => answer(true)} />
      {state === 'sent' ? <BigButton label="No, it has not come" kind="secondary" disabled={busy} onPress={() => answer(false)} /> : null}
    </>}>
      <Title center>{shown.name}</Title>
      <Amount paise={shown.amountPaise} />
      {state === 'waiting' ? <>
        {/* Black on white with a margin, so every camera reads it. */}
        <View accessible accessibilityRole="image" accessibilityLabel={L('Square code to scan')} style={{ alignSelf: 'center', backgroundColor: '#FFFFFF', padding: space.m, borderRadius: 8 }}>
          <QRCode value={shown.qrText} size={230} color="#000000" backgroundColor="#FFFFFF" />
        </View>
        <Body center>Ask them to scan this with any UPI app.</Body>
      </> : <Notice icon="bell">{L('{name} says the money is sent.', { name: from ?? L('Member') })}</Notice>}
      <Title center>Did the money arrive?</Title>
      <Body center muted>Check your bank account or UPI app first. A message alone is not proof.</Body>
      <Notice>{message}</Notice>
    </Screen>
  );
}
