// Check balance: a practice balance, opened only with the phone's own fingerprint (or its PIN or pattern).
// BolPay cannot see anyone's real bank balance: that needs the UPI PIN, which BolPay never asks for. So the number
// here is a practice wallet: ₹15,000, less the payments made in BolPay. It is always labelled practice, and the real
// balance is still explained below (the person's own UPI app, or *99#).
import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { Amount, BigButton, Body, Card, Notice, Screen, Section, Title, useL } from '../components/ui';
import { Icon } from '../components/brand';
import { api } from '../api/client';
import { unlockWithDevice } from '../state/lock';
import { useSession } from '../state/session';
import { speak, stopSpeaking } from '../voice/voice';
import { colors, space } from '../theme';
import { amountInWords } from '../../../shared/regional.js';

const START_PAISE = 15000 * 100;

export default function Balance() {
  const L = useL(), lang = useSession(s => s.lang);
  const [paise, setPaise] = useState<number | null>(null); // null: still locked
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [noLock, setNoLock] = useState(false);
  useEffect(() => () => stopSpeaking(), []);

  const unlock = async () => {
    setBusy(true); setError('');
    try {
      const how = await unlockWithDevice(L('Unlock with fingerprint'));
      if (!how) { setError('Not unlocked. Please try again.'); return; }
      setNoLock(how === 'none');
      // Everything already paid through BolPay comes off the practice balance.
      const spent = await api('/api/history').then(h => Number(h.paidPaise) || 0, () => 0);
      const left = Math.max(0, START_PAISE - spent);
      setPaise(left);
      speak(L('Your practice balance is {amount}.', { amount: amountInWords(lang, left) ?? '₹' + (left / 100).toLocaleString('en-IN') }), lang).catch(() => {});
    } finally { setBusy(false); }
  };

  return (
    <Screen back mute title="Check balance" footer={<>
      {paise === null
        ? <BigButton label="Unlock with fingerprint" busy={busy} onPress={unlock} />
        : <BigButton label="Hide balance" kind="secondary" onPress={() => { stopSpeaking(); setPaise(null); setNoLock(false); }} />}
      <BigButton label="Dial *99# for balance" kind="quiet" onPress={() => Linking.openURL('tel:*99%23').catch(() => setError('This phone cannot dial from here. Dial *99# yourself.'))} />
    </>}>
      <Card>
        <View style={{ alignItems: 'center', gap: space.s }}>
          <Icon name="shield" size={44} color={colors.maroon} />
          <Section>Practice balance</Section>
          {paise === null
            ? <Body center>Your balance is hidden. Unlock it with your fingerprint or phone lock.</Body>
            : <><Amount paise={paise} /><Body center muted>This is a practice balance, not your bank balance. Payments you make in BolPay come off it.</Body></>}
        </View>
      </Card>
      {noLock ? <Notice>This phone has no fingerprint or screen lock, so the balance opened without one.</Notice> : null}
      {error ? <Notice>{error}</Notice> : null}
      <Title>Your real bank balance</Title>
      <Section>In your UPI app</Section>
      <Card>
        <Body>Open your UPI app, such as Google Pay, PhonePe or BHIM. Tap Check balance and type your UPI PIN there.</Body>
      </Card>
      <Section>From any phone</Section>
      <Card>
        <Body>Dial *99# from the phone number linked to your bank. Choose Check balance and type your UPI PIN when asked.</Body>
      </Card>
      <Notice icon="shield">Nobody from BolPay or your bank will ever ask you for your UPI PIN.</Notice>
    </Screen>
  );
}
