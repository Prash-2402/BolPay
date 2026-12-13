import { useState } from 'react';
import { router } from 'expo-router';
import { Screen, BigButton, Choice, Field, Notice, Section } from '../../components/ui';
import { api } from '../../api/client';
import { useSession } from '../../state/session';
import { registerPush } from '../../state/push';

export default function Name() {
  const [name, setName] = useState(''); const [mode, setMode] = useState<'elder' | 'helper'>('elder');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const refreshMe = useSession(s => s.refreshMe);
  const save = async () => {
    setBusy(true); setError('');
    try { await api('/api/me/profile', { method: 'PATCH', body: JSON.stringify({ name, mode }) }); await refreshMe(); registerPush(); router.replace('/home'); }
    catch { setError('Could not reach BolPay. Please try again.'); }
    finally { setBusy(false); }
  };
  return (
    <Screen mute hero title="What should I call you?" footer={<BigButton label="Start" busy={busy} disabled={!name.trim()} onPress={save} />}>
      <Field value={name} onChangeText={setName} accessibilityLabel="What should I call you?" maxLength={40} maxFontSizeMultiplier={1.2} style={{ fontSize: 30 }} />
      <Section>Who is this app for?</Section>
      <Choice options={[['elder', 'For myself'], ['helper', 'I am helping a parent or relative']] as const} value={mode} onChange={setMode} />
      <Notice>{error}</Notice>
    </Screen>
  );
}
