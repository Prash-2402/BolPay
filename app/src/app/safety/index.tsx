import { useCallback, useEffect, useState } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { BigButton, Body, Notice, Row, Screen } from '../../components/ui';
import { useAction } from '../../components/use-action';
import { api } from '../../api/client';
import { useSession } from '../../state/session';

export default function Safety() {
  const [s, setS] = useState<any>(null); const [leaving, setLeaving] = useState(false);
  const { busy, message, run } = useAction();
  const signOut = useSession(x => x.signOut);
  // "Stop all payments", said anywhere. Stopping is always safe, so it happens at once.
  const { stop } = useLocalSearchParams<{ stop?: string }>();
  useEffect(() => { if (stop) run(async () => setS(await api('/api/safety/stop', { method: 'POST' }))); }, [stop]);
  useFocusEffect(useCallback(() => { api('/api/safety').then(setS).catch(() => {}); }, []));
  return (
    <Screen back title="Help and safety">
      {s?.paymentsStoppedAt
        ? <><Notice>All payments are stopped.</Notice><BigButton label="Turn payments back on" kind="secondary" onPress={() => router.push('/safety/unlock')} /></>
        : <BigButton label="Stop all payments" kind="danger" busy={busy} onPress={() => run(async () => setS(await api('/api/safety/stop', { method: 'POST' })))} />}
      <Notice>{message}</Notice>
      <Row icon="money" title="My limits" onPress={() => router.push('/safety/limits')} />
      <Row icon="shield" title="Stay safe from scams" onPress={() => router.push('/safety/lessons')} />
      <Row icon="settings" title="Language, voice and text size" onPress={() => router.push('/settings')} />
      <Row icon="flag" title="My complaints" onPress={() => router.push('/safety/complaint')} />
      <Body muted>BolPay never calls you. Never share your PIN or code with anyone.</Body>
      {leaving ? <>
        <Body>Sign out of this phone?</Body>
        <BigButton label="Yes, sign out" kind="secondary" onPress={async () => { await signOut(); router.dismissAll(); router.replace('/'); }} />
      </> : <BigButton label="Sign out" kind="quiet" onPress={() => setLeaving(true)} />}
    </Screen>
  );
}
