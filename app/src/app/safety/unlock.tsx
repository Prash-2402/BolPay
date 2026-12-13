// Needs the person's fingerprint, a fresh code and a one-hour wait (the server enforces the last two).
import { useState } from 'react';
import { router } from 'expo-router';
import { BigButton, Body, Field, Notice, Screen, useL } from '../../components/ui';
import { useAction } from '../../components/use-action';
import { api } from '../../api/client';
import { useSession } from '../../state/session';
import { confirmIdentity } from '../../state/lock';

export default function Unlock() {
  const phone = useSession(s => s.me?.user.phone), L = useL();
  const [sent, setSent] = useState(false); const [code, setCode] = useState('');
  const { busy, message, run } = useAction();
  const send = () => run(async () => { if (!(await confirmIdentity(L('Confirm it is you')))) return; await api('/api/auth/otp/start', { method: 'POST', body: JSON.stringify({ phone }) }); setSent(true); });
  const unlock = () => run(async () => { await api('/api/safety/unlock', { method: 'POST', body: JSON.stringify({ code }) }); router.back(); });
  return (
    <Screen mute back title="Turn payments back on" footer={sent ? <BigButton label="Turn on" busy={busy} disabled={code.length !== 6} onPress={unlock} /> : <BigButton label="Send me a code" busy={busy} onPress={send} />}>
      <Body>Only do this yourself. If someone is asking you to, stop and call your family.</Body>
      {sent ? <Field label="Enter the 6-digit code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} maxFontSizeMultiplier={1.2} style={{ fontSize: 40, letterSpacing: 14 }} /> : null}
      <Notice>{message}</Notice>
    </Screen>
  );
}
