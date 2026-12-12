import { useState } from 'react';
import { Pressable } from 'react-native';
import { router } from 'expo-router';
import { Screen, BigButton, Field, Notice, Row, Section } from '../../components/ui';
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
    <Screen dark title="What should I call you?" footer={<BigButton label="Start" busy={busy} disabled={!name.trim()} onPress={save} />}>
      <Field value={name} onChangeText={setName} accessibilityLabel="What should I call you?" maxLength={40} style={{ fontSize: 30 }} />
      <Section>Who is this app for?</Section>
      {([['elder', 'For myself'], ['helper', 'I am helping a parent or relative']] as const).map(([key, label]) => (
        <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked: mode === key }} onPress={() => setMode(key)} style={{ opacity: mode === key ? 1 : .6 }}>
          <Row icon={mode === key ? 'check' : undefined} title={label} />
        </Pressable>
      ))}
      <Notice>{error}</Notice>
    </Screen>
  );
}
