// My circles, the daily check-in, joining by code (preview first) and starting a friends circle. No money features here (rule 13).
import { useCallback, useEffect, useState } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { BigButton, Body, Card, Field, Notice, Row, Screen, Section, useL } from '../../components/ui';
import { useAction } from '../../components/use-action';
import { scanner } from '../../components/scanner';
import { api } from '../../api/client';

export default function Circle() {
  const L = useL();
  const [circles, setCircles] = useState<any[] | null>(null); const [code, setCode] = useState(''); const [preview, setPreview] = useState<any>(null); const [joining, setJoining] = useState(false); const [done, setDone] = useState(false);
  const { busy, message, run } = useAction();
  const [blocked, setBlocked] = useState<any[]>([]);
  const load = useCallback(() => {
    api('/api/circles').then(r => setCircles(r.circles)).catch(() => {});
    api('/api/blocks').then(r => setBlocked(r.blocked)).catch(() => {});
  }, []);
  useFocusEffect(load);
  const [token, setToken] = useState('');
  const join = (confirm: boolean, scanned = token) => run(async () => {
    setToken(scanned);
    const r = await api('/api/circles/join', { method: 'POST', body: JSON.stringify({ ...(scanned ? { token: scanned } : { code }), confirm }) });
    if (confirm) { setToken(''); setPreview(null); setCode(''); setJoining(false); load(); } else setPreview(r.preview);
  });
  // A scanned invite shows the circle's name first; joining needs a yes.
  const { token: scanned } = useLocalSearchParams<{ token?: string }>();
  useEffect(() => { if (scanned) { join(false, scanned); router.setParams({ token: undefined }); } }, [scanned]);
  return (
    <Screen tab title="Circle">
      {circles?.length ? (done ? <Notice icon="check">Your circles can see you are fine today.</Notice> : <BigButton icon="check" label="I am fine today" busy={busy} onPress={() => run(async () => { await api('/api/checkins', { method: 'POST' }); setDone(true); })} />) : null}
      <Row icon="question" title="Today's question" onPress={() => router.push('/circle/quiz')} />
      <Section>My circles</Section>
      {circles && !circles.length ? <Body muted>Join your senior centre or friends with a code from the organiser.</Body> : null}
      {circles?.map(c => <Row key={c.id} icon="circle" title={c.name} detail={c.organisation ?? undefined} onPress={() => router.push({ pathname: '/circle/[circleId]', params: { circleId: c.id, name: c.name, role: c.role } })} />)}
      <Notice>{message}</Notice>
      {preview ? (
        <Card>
          <Body>{L('Join {name}?', { name: preview.name })}</Body>
          {preview.organisation ? <Body muted>{preview.organisation}</Body> : null}
          <BigButton label="Yes, join" busy={busy} onPress={() => join(true)} />
          <BigButton label="No" kind="secondary" onPress={() => { setPreview(null); setToken(''); }} />
        </Card>
      ) : joining ? <>
        <Field label="Circle code" value={code} onChangeText={x => setCode(x.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={9} style={{ letterSpacing: 6 }} />
        <BigButton label="Continue" busy={busy} disabled={code.length !== 8} onPress={() => join(false, '')} />
      </> : <>
        {scanner ? <BigButton label="Scan an invite" kind="secondary" onPress={() => router.push('/scan')} /> : null}
        <BigButton label="Join with a code" kind="secondary" onPress={() => setJoining(true)} />
      </>}
      <BigButton label="Start a friends circle" kind="secondary" onPress={() => router.push('/circle/create')} />
      {blocked.length ? <Section>Blocked people</Section> : null}
      {blocked.map(b => <Row key={b.id} icon="circle" title={b.name ?? 'Member'} detail="Tap to unblock" onPress={() => run(async () => { await api('/api/users/' + b.id + '/block', { method: 'DELETE' }); load(); })} />)}
    </Screen>
  );
}
