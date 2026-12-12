// My circles, the daily check-in, and joining by code (preview first). No money features here (rule 13).
import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { BigButton, Body, Card, Field, Notice, Row, Screen, Section, useL } from '../../components/ui';
import { useAction } from '../../components/use-action';
import { api } from '../../api/client';

export default function Circle() {
  const L = useL();
  const [circles, setCircles] = useState<any[] | null>(null); const [code, setCode] = useState(''); const [preview, setPreview] = useState<any>(null); const [joining, setJoining] = useState(false); const [done, setDone] = useState(false);
  const { busy, message, run } = useAction();
  const load = useCallback(() => { api('/api/circles').then(r => setCircles(r.circles)).catch(() => {}); }, []);
  useFocusEffect(load);
  const join = (confirm: boolean) => run(async () => {
    const r = await api('/api/circles/join', { method: 'POST', body: JSON.stringify({ code, confirm }) });
    if (confirm) { setPreview(null); setCode(''); setJoining(false); load(); } else setPreview(r.preview);
  });
  return (
    <Screen tab title="Circle">
      {circles?.length ? (done ? <Notice icon="check">Your circles can see you are fine today.</Notice> : <BigButton icon="check" label="I am fine today" busy={busy} onPress={() => run(async () => { await api('/api/checkins', { method: 'POST' }); setDone(true); })} />) : null}
      <Section>My circles</Section>
      {circles && !circles.length ? <Body muted>Join your senior centre or friends with a code from the organiser.</Body> : null}
      {circles?.map(c => <Row key={c.id} icon="circle" title={c.name} detail={c.organisation ?? undefined} onPress={() => router.push({ pathname: '/circle/[circleId]', params: { circleId: c.id, name: c.name } })} />)}
      <Notice>{message}</Notice>
      {preview ? (
        <Card>
          <Body>{L('Join {name}?', { name: preview.name })}</Body>
          {preview.organisation ? <Body muted>{preview.organisation}</Body> : null}
          <BigButton label="Yes, join" busy={busy} onPress={() => join(true)} />
          <BigButton label="No" kind="secondary" onPress={() => setPreview(null)} />
        </Card>
      ) : joining ? <>
        <Field label="Circle code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={8} style={{ letterSpacing: 6 }} />
        <BigButton label="Continue" busy={busy} disabled={code.length !== 8} onPress={() => join(false)} />
      </> : <BigButton label="Join with a code" kind="secondary" onPress={() => setJoining(true)} />}
    </Screen>
  );
}
