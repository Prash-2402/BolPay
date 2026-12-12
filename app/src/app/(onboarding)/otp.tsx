// The code is typed only. BolPay never reads codes aloud (rule 19).
import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen, Body, BigButton, Field, Notice, useL } from '../../components/ui';
import { api, ApiError } from '../../api/client';
import { getDeviceKey, useSession } from '../../state/session';

export default function Otp() {
  const { phone } = useLocalSearchParams<{ phone: string }>();
  const [code, setCode] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const { signedIn, lang } = useSession();
  const L = useL();
  const verify = async () => {
    setError(''); setBusy(true);
    try {
      const r = await api('/api/auth/otp/verify', { method: 'POST', body: JSON.stringify({ phone, code, device: 'Android', device_key: await getDeviceKey(phone) }) });
      await signedIn(r.access, r.refresh, r, r.deviceKey);
      if (r.profile.lang !== lang) await api('/api/me/profile', { method: 'PATCH', body: JSON.stringify({ lang }) });
      router.replace(r.profile.name ? '/home' : '/name');
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not reach BolPay. Please try again.'); }
    finally { setBusy(false); }
  };
  return (
    <Screen dark back title="Enter the 6-digit code" footer={<BigButton label="Continue" busy={busy} disabled={code.length !== 6} onPress={verify} />}>
      <Body muted>{L('Sent to {phone}. Never share this code, even if someone calls you.', { phone })}</Body>
      <Field keyboardType="number-pad" maxLength={6} value={code} onChangeText={setCode} accessibilityLabel="Enter the 6-digit code" autoFocus maxFontSizeMultiplier={1.2} style={{ fontSize: 40, letterSpacing: 14 }} />
      <Notice>{error}</Notice>
    </Screen>
  );
}
