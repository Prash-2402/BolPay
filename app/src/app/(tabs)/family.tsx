// Members, invite by QR or code, accept an invite. The elder confirms every link.
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import { BigButton, Body, Card, Field, Notice, Row, Screen, Section } from '../../components/ui';
import { useAction } from '../../components/use-action';
import { api } from '../../api/client';
import { colors, space } from '../../theme';

const ROLE: Record<string, string> = { viewer: 'Sees receipts', helper: 'Helps with bills', approver: 'Gives a second yes' };

export default function Family() {
  const [links, setLinks] = useState<any[] | null>(null); const [invite, setInvite] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null); const [joining, setJoining] = useState(false); const [token, setToken] = useState('');
  const { busy, message, run } = useAction();
  const load = useCallback(() => { api('/api/family').then(r => setLinks(r.links)).catch(() => {}); }, []);
  useFocusEffect(load);
  const act = (path: string, method: string, body?: object) => run(async () => { await api(path, { method, body: body && JSON.stringify(body) }); load(); });
  return (
    <Screen tab title="Family">
      <Row icon="send" title="Send money to family" onPress={() => router.push('/family/send')} />
      <Row icon="receipt" title="Requests to pay" onPress={() => router.push('/family/requests')} />
      <Section>My family</Section>
      {links && !links.length ? <Body muted>No one here yet. Invite someone you trust.</Body> : null}
      {links?.map(l => (
        <View key={l.id} style={{ gap: space.s }}>
          <Row icon="family" title={(l.iAmElder ? l.memberName : l.elderName) ?? 'Family member'} detail={l.confirmed ? ROLE[l.role] : l.iAmElder ? 'Wants to join your family' : 'Waiting for them to confirm'} onPress={() => setOpen(open === l.id ? null : l.id)} />
          {!l.confirmed && l.iAmElder ? <BigButton label="Yes, this is my family" busy={busy} onPress={() => act('/api/family/links/' + l.id + '/confirm', 'POST')} /> : null}
          {open === l.id || (!l.confirmed && l.iAmElder) ? <BigButton label="Remove" kind="secondary" disabled={busy} onPress={() => act('/api/family/links/' + l.id, 'DELETE')} /> : null}
        </View>
      ))}
      <Notice>{message}</Notice>
      {invite ? (
        <Card>
          <Body center>Ask them to scan this, or share the code below.</Body>
          <View style={{ alignItems: 'center', padding: space.m }}><QRCode value={'bolpay://family/' + invite} size={200} color={colors.maroon} backgroundColor={colors.ivory} /></View>
          <Body center>{invite}</Body>
        </Card>
      ) : <BigButton label="Invite a family member" busy={busy} onPress={() => run(async () => setInvite((await api('/api/family/invites', { method: 'POST', body: JSON.stringify({ role: 'viewer' }) })).qr_token))} />}
      {joining ? <>
        <Field label="Invite code" value={token} onChangeText={setToken} autoCapitalize="none" autoCorrect={false} />
        <BigButton label="Join family" busy={busy} disabled={!token.trim()} onPress={() => run(async () => { await api('/api/family/invites/accept', { method: 'POST', body: JSON.stringify({ token: token.trim().replace(/^bolpay:\/\/family\//, '') }) }); setToken(''); setJoining(false); load(); })} />
      </> : <BigButton label="I have an invite code" kind="quiet" onPress={() => setJoining(true)} />}
    </Screen>
  );
}
