// Who is in a circle, inviting, and leaving.
import { useCallback, useState } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { BigButton, Body, Card, Notice, Row, Screen, Section, useL } from '../../components/ui';
import { useAction } from '../../components/use-action';
import { api } from '../../api/client';

export default function Details() {
  const { circleId, name, role } = useLocalSearchParams<{ circleId: string; name: string; role?: string }>();
  const L = useL();
  const [members, setMembers] = useState<any[]>([]); const [leaving, setLeaving] = useState(false);
  const { busy, message, run } = useAction();
  useFocusEffect(useCallback(() => { api('/api/circles/' + circleId + '/members').then(r => setMembers(r.members)).catch(() => {}); }, [circleId]));
  return (
    <Screen back title={name} say={L('Members') + ': ' + members.map(m => m.name ?? L('Member')).join(', ') + '.'}>
      {role === 'organiser' ? <Row icon="plus" title="Invite friends" onPress={() => router.push({ pathname: '/circle/invite', params: { circleId, name, from: 'circle' } })} /> : null}
      <Row icon="question" title="Add my own question" onPress={() => router.push({ pathname: '/circle/ask', params: { circleId } })} />
      <Section>Members</Section>
      {members.map(m => <Row key={m.id} icon="family" title={(m.name ?? L('Member')) + (m.me ? ' (' + L('You') + ')' : '')} detail={m.role === 'organiser' ? 'Organiser' : undefined} />)}
      <Body muted>Never send money or share a code because of a message here.</Body>
      <Notice>{message}</Notice>
      {leaving ? <Card>
        <Body>{L('Leave {name}?', { name })}</Body>
        <BigButton label="Yes, leave" busy={busy} onPress={() => run(async () => { await api('/api/circles/' + circleId + '/leave', { method: 'POST' }); router.dismissAll(); router.replace('/circle'); })} />
        <BigButton label="No" kind="secondary" onPress={() => setLeaving(false)} />
      </Card> : <BigButton label="Leave this circle" kind="quiet" onPress={() => setLeaving(true)} />}
    </Screen>
  );
}
