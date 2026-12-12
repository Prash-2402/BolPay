import { useState } from 'react';
import { router } from 'expo-router';
import { Screen, Body, BigButton, Field, Notice } from '../../components/ui';
import { api, ApiError } from '../../api/client';

export default function Phone() {
  const [phone, setPhone] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true); setError('');
    try { await api('/api/auth/otp/start', { method: 'POST', body: JSON.stringify({ phone }) }); router.push({ pathname: '/otp', params: { phone } }); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Could not reach BolPay. Please try again.'); }
    finally { setBusy(false); }
  };
  return (
    <Screen dark back title="Your mobile number" footer={<BigButton label="Continue" busy={busy} disabled={phone.replace(/\D/g, '').length < 10} onPress={send} />}>
      <Body muted>We will send a code to this number.</Body>
      <Field keyboardType="phone-pad" maxLength={13} value={phone} onChangeText={setPhone} accessibilityLabel="Your mobile number" autoFocus maxFontSizeMultiplier={1.2} style={{ fontSize: 32, letterSpacing: 2 }} />
      <Notice>{error}</Notice>
    </Screen>
  );
}
