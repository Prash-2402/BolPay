// Get paid: a QR code for the person's own UPI ID, so family or a shop can pay them by scanning it.
// The UPI ID is typed by the person and kept on this phone only. BolPay cannot check that the ID is theirs, so the
// screen says so; the payer's UPI app shows the bank's name for the ID before they pay. A QR on screen proves
// nothing about money received: the person checks their bank or UPI app. Only payers start a payment, so this
// is not a "collect request".
import { useEffect, useState } from 'react';
import { Share, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import * as SecureStore from 'expo-secure-store';
import { BigButton, Body, Field, Notice, Screen, Section, rupees, useL } from '../components/ui';
import { useSession } from '../state/session';
import { colors, space } from '../theme';
import { VPA, maskVpa, normalVpa, upiPayLink } from '../../../shared/upi-qr.js';

const KEY = 'bolpay.myUpiId';

export default function GetPaid() {
  const L = useL();
  const name = useSession(s => s.me?.profile.name) || '';
  const [vpa, setVpa] = useState<string | null>(null); const [typed, setTyped] = useState(''); const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState(''); const [error, setError] = useState('');
  useEffect(() => { SecureStore.getItemAsync(KEY).then(v => { setVpa(v); setEditing(!v); }).catch(() => setEditing(true)); }, []);
  const paise = Math.round(Number(amount) * 100) || 0;

  const save = () => {
    const v = normalVpa(typed);
    if (!VPA.test(v)) { setError('That UPI ID does not look right.'); return; }
    SecureStore.setItemAsync(KEY, v).catch(() => {});
    setVpa(v); setEditing(false); setError('');
  };
  if (editing || !vpa) return (
    <Screen back title="Get paid" lead="Type your own UPI ID. You can find it in your UPI app, under your profile."
      footer={<BigButton label="Make my QR code" disabled={typed.trim().length < 4} onPress={save} />}>
      <Field label="Your UPI ID" value={typed} onChangeText={setTyped} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" />
      <Notice>{error}</Notice>
      <Notice icon="shield">Never give anyone your UPI PIN. You do not need a PIN to receive money.</Notice>
    </Screen>
  );
  // Amount-specific when an amount is typed; otherwise the payer types the amount.
  const link = paise > 0 ? upiPayLink({ vpa, name, amountPaise: paise, note: 'Paid via BolPay' }) : 'upi://pay?' + new URLSearchParams({ pa: vpa, pn: name || vpa, cu: 'INR' }).toString();
  return (
    <Screen back title="Get paid" footer={<>
      <BigButton label="Share my payment link" icon="send" onPress={() => Share.share({ message: link }).catch(() => {})} />
      <BigButton label="Change UPI ID" kind="quiet" onPress={() => { setTyped(vpa); setEditing(true); }} />
    </>}>
      <View accessible accessibilityRole="image" accessibilityLabel={L('Square code to scan')} style={{ alignItems: 'center', padding: space.m, gap: space.s }}>
        <QRCode value={link} size={240} color={colors.maroon} backgroundColor={colors.ivory} quietZone={12} />
        <Body center style={{ fontWeight: '600' }}>{name || L('Your UPI ID')}</Body>
        <Body center muted>{maskVpa(vpa)}</Body>
        {paise > 0 ? <Body center>{L('For {amount}', { amount: rupees(paise) })}</Body> : null}
      </View>
      <Section>Amount (optional)</Section>
      <Field value={amount} onChangeText={v => setAmount(v.replace(/[^\d.]/g, '').slice(0, 9))} keyboardType="decimal-pad" accessibilityLabel="Amount in rupees" placeholder="₹" />
      <Notice>Not checked by BolPay. The person paying will see your bank name in their UPI app.</Notice>
      <Body muted>Seeing this code does not mean money has come. Check your bank or UPI app.</Body>
    </Screen>
  );
}
