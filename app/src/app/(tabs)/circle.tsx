// My circles as a list of chats. Starting, joining and scanning sit behind the plus. No money features here (rule 13).
import { useCallback, useEffect, useState } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { BigButton, Body, Card, Field, IconButton, Notice, Row, Screen, digits, useL } from '../../components/ui';
import { useAction } from '../../components/use-action';
import { scanner } from '../../components/scanner';
import { api } from '../../api/client';
import { useSession } from '../../state/session';
import { colors } from '../../theme';
import { tokens } from '../../../../shared/nlu.js';

export const KIND: Record<string, string> = { checkin: 'I am fine today', photo: 'Photo', event: 'Event', voice: 'Voice note' };

export default function Circle() {
  const L = useL(), lang = useSession(s => s.lang);
  const [circles, setCircles] = useState<any[] | null>(null);
  const [menu, setMenu] = useState(false); const [joining, setJoining] = useState(false); const [code, setCode] = useState(''); const [token, setToken] = useState(''); const [preview, setPreview] = useState<any>(null);
  const { busy, message, run } = useAction();
  const load = useCallback(() => { api('/api/circles').then(r => setCircles(r.circles)).catch(() => {}); }, []);
  useFocusEffect(useCallback(() => { load(); const id = setInterval(load, 5000); return () => clearInterval(id); }, [load]));
  const join = (confirm: boolean, scanned = token) => run(async () => {
    setToken(scanned);
    const r = await api('/api/circles/join', { method: 'POST', body: JSON.stringify({ ...(scanned ? { token: scanned } : { code }), confirm }) });
    if (confirm) { setToken(''); setPreview(null); setCode(''); setJoining(false); load(); } else { setMenu(false); setPreview(r.preview); }
  });
  // A scanned invite shows the circle's name first; joining needs a yes.
  const { token: scanned } = useLocalSearchParams<{ token?: string }>();
  useEffect(() => { if (scanned) { join(false, scanned); router.setParams({ token: undefined }); } }, [scanned]);
  const open = (c: any) => router.push({ pathname: '/circle/[circleId]', params: { circleId: c.id, name: c.name, role: c.role, fine: c.fine_today ? '1' : '' } });

  // Today's messages show the time, older ones the date.
  const when = (at: string) => new Date(at).toDateString() === new Date().toDateString() ? new Date(at).toLocaleTimeString(lang + '-IN', { hour: 'numeric', minute: '2-digit' }) : new Date(at).toLocaleDateString(lang + '-IN', { day: 'numeric', month: 'short' });
  const unread = circles?.filter(c => c.unread) ?? [];
  const say = circles && !circles.length ? L('Join your senior centre or friends with a code from the organiser.') : unread.length ? unread.map(c => L('{name} has {n} new messages.', { name: c.name, n: c.unread })).join(' ') : L('My circles') + ': ' + (circles ?? []).map(c => c.name).join(', ') + '.';
  // Saying a circle's name opens it.
  const hear = (texts: string[]) => { const found = circles?.find(c => tokens(c.name).some((w: string) => w.length > 2 && texts.some(t => tokens(t).includes(w)))); if (found) open(found); return Boolean(found); };
  return (
    <Screen tab title="Circle" say={say} hear={hear} right={<>
      {scanner ? <IconButton name="scan" label="Scan an invite" color={colors.cream} onPress={() => router.push('/scan')} /> : null}
      <IconButton name={menu ? 'close' : 'plus'} label="Start or join a circle" color={colors.cream} onPress={() => { setMenu(!menu); setJoining(false); }} />
    </>}>
      {menu ? <Card>
        {joining ? <>
          <Field label="Circle code" value={code} onChangeText={x => setCode(x.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={9} style={{ letterSpacing: 6 }} />
          <BigButton label="Continue" busy={busy} disabled={code.length !== 8} onPress={() => join(false, '')} />
        </> : <>
          <Row icon="circle" title="Start a friends circle" onPress={() => { setMenu(false); router.push('/circle/create'); }} />
          <Row icon="family" title="Join with a code" onPress={() => setJoining(true)} />
          {scanner ? <Row icon="scan" title="Scan an invite" onPress={() => { setMenu(false); router.push('/scan'); }} /> : null}
        </>}
      </Card> : null}
      <Notice>{message}</Notice>
      {preview ? <Card>
        <Body>{L('Join {name}?', { name: preview.name })}</Body>
        {preview.organisation ? <Body muted>{preview.organisation}</Body> : null}
        <BigButton label="Yes, join" busy={busy} onPress={() => join(true)} />
        <BigButton label="No" kind="secondary" onPress={() => { setPreview(null); setToken(''); }} />
      </Card> : null}
      <Row icon="receipt" title="Today's news" detail="Headlines from official sources" onPress={() => router.push('/circle/news')} />
      <Row icon="question" title="Today's question" onPress={() => router.push('/circle/quiz')} />
      {circles && !circles.length ? <Body muted>Join your senior centre or friends with a code from the organiser.</Body> : null}
      {circles?.map(c => <Row key={c.id} icon="circle" title={c.name}
        detail={c.last_kind ? (c.last_author ?? L('Member')) + ': ' + (c.last_text ?? L(KIND[c.last_kind] ?? 'Message')) : c.organisation ?? L('No messages yet.')}
        right={c.unread ? digits(c.unread) : undefined} rightDetail={c.last_at ? when(c.last_at) : undefined} onPress={() => open(c)} />)}
    </Screen>
  );
}
