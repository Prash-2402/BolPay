// Members, accepting an invite, and the way to send, ask and invite. The elder confirms every link.
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { BigButton, Body, Card, Field, Notice, Row, Screen, Section } from '../../components/ui';
import { useAction } from '../../components/use-action';
import { scanner } from '../../components/scanner';
import { api } from '../../api/client';
import { ROLES } from '../family/invite';
import { space } from '../../theme';
import { readInvite } from '../../../../shared/invites.js';

export default function Family() {
  const [links, setLinks] = useState<any[] | null>(null);
  const [open, setOpen] = useState<string | null>(null); const [joining, setJoining] = useState(false); const [token, setToken] = useState('');
  const { busy, message, run } = useAction();
  const load = useCallback(() => { api('/api/family').then(r => setLinks(r.links)).catch(() => {}); }, []);
  useFocusEffect(load);
  const accept = (code: string) => run(async () => { await api('/api/family/invites/accept', { method: 'POST', body: JSON.stringify({ token: code }) }); setToken(''); setInvited(''); setJoining(false); load(); });
  // A scanned invite asks first; joining needs a yes.
  const [invited, setInvited] = useState('');
  const { token: scanned } = useLocalSearchParams<{ token?: string }>();
  useEffect(() => { if (scanned) { setInvited(scanned); router.setParams({ token: undefined }); } }, [scanned]);
  const act = (path: string, method: string, body?: object) => run(async () => { await api(path, { method, body: body && JSON.stringify(body) }); load(); });
  return (
    <Screen tab title="Family">
      {invited ? <Card>
        <Body>Join the family that made this invite?</Body>
        <BigButton label="Yes, join" busy={busy} onPress={() => accept(invited)} />
        <BigButton label="No" kind="secondary" onPress={() => setInvited('')} />
        <Notice>{message}</Notice>
      </Card> : null}
      <Row icon="send" title="Send money to family" onPress={() => router.push('/family/send')} />
      <Row icon="receipt" title="Requests to pay" onPress={() => router.push('/family/requests')} />
      <Row icon="receipt" title="Requests I sent" onPress={() => router.push('/family/asked')} />
      <Row icon="send" title="Pay for family" detail="Pay a bill for someone, they are told after" onPress={() => router.push('/family/pay-for')} />
      <Section>My family</Section>
      {links && !links.length ? <Body muted>No one here yet. Invite someone you trust.</Body> : null}
      {links?.map(l => (
        <View key={l.id} style={{ gap: space.s }}>
          <Row icon="family" title={(l.iAmElder ? l.memberName : l.elderName) ?? 'Family member'} detail={l.confirmed ? ROLES.find(r => r[0] === l.role)?.[1] : l.iAmElder ? 'Wants to join your family' : 'Waiting for them to confirm'} onPress={() => setOpen(open === l.id ? null : l.id)} />
          {!l.confirmed && l.iAmElder ? <BigButton label="Yes, this is my family" busy={busy} onPress={() => act('/api/family/links/' + l.id + '/confirm', 'POST')} /> : null}
          {open === l.id && l.confirmed && l.iAmElder ? <BigButton label="Add their UPI ID" kind="secondary" onPress={() => router.push({ pathname: '/family/payee', params: { linkId: l.id, name: l.memberName ?? '' } })} /> : null}
          {open === l.id || (!l.confirmed && l.iAmElder) ? <BigButton label="Remove" kind="secondary" disabled={busy} onPress={() => act('/api/family/links/' + l.id, 'DELETE')} /> : null}
        </View>
      ))}
      <Notice>{invited ? '' : message}</Notice>
      <BigButton label="Invite a family member" onPress={() => router.push('/family/invite')} />
      {joining ? <>
        <Field label="Invite code" value={token} onChangeText={setToken} autoCapitalize="none" autoCorrect={false} />
        <BigButton label="Join family" busy={busy} disabled={!token.trim()} onPress={() => accept(readInvite(token)?.token ?? token.trim())} />
      </> : <>
        {scanner ? <BigButton label="Scan an invite" kind="secondary" onPress={() => router.push('/scan')} /> : null}
        <BigButton label="I have an invite code" kind="quiet" onPress={() => setJoining(true)} />
      </>}
    </Screen>
  );
}
