// Circle feed: voice notes, messages, two reactions and report. Nothing about money here (rule 13).
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { BigButton, Body, Field, Notice, Screen, useL, useType } from '../../components/ui';
import { Icon, IconName } from '../../components/brand';
import { VoiceNote, VoiceNoteRecorder } from '../../components/voice-note';
import { useAction } from '../../components/use-action';
import { api } from '../../api/client';
import { colors, space } from '../../theme';

// The server stores reactions under these keys; the app draws them as line icons.
const REACT: [string, IconName, string][] = [['❤️', 'heart', 'Love'], ['\u{1F44D}', 'thumb', 'Like']];
const KIND: Record<string, string> = { checkin: 'I am fine today', photo: 'Photo', event: 'Event' };

export default function Feed() {
  const { circleId, name, role } = useLocalSearchParams<{ circleId: string; name?: string; role?: string }>();
  const [posts, setPosts] = useState<any[] | null>(null); const [text, setText] = useState('');
  const { busy, message, setMessage, run } = useAction();
  const L = useL(), ty = useType();
  const load = useCallback(() => { api('/api/circles/' + circleId + '/posts').then(r => setPosts(r.posts)).catch(() => {}); }, [circleId]);
  useFocusEffect(load);
  return (
    <Screen back title={name ?? 'Circle'}>
      <VoiceNoteRecorder circleId={circleId} onSent={load} />
      <Body muted>Never send money or share a code because of a message here.</Body>
      {role === 'organiser' ? <BigButton icon="circle" label="Invite friends" kind="quiet" onPress={() => router.push({ pathname: '/circle/invite', params: { circleId, name: name ?? '', from: 'circle' } })} /> : null}
      <Field placeholder="Write a message" accessibilityLabel="Write a message" value={text} onChangeText={setText} maxLength={500} />
      {text.trim() ? <BigButton label="Send" busy={busy} onPress={() => run(async () => { await api('/api/circles/' + circleId + '/posts', { method: 'POST', body: JSON.stringify({ kind: 'text', text }) }); setText(''); load(); })} /> : null}
      <Notice>{message}</Notice>
      {posts && !posts.length ? <Body muted>No messages yet.</Body> : null}
      {posts?.map(p => (
        <View key={p.id} style={{ borderBottomWidth: 1, borderColor: colors.line, paddingVertical: space.s }}>
          <Body muted style={{ fontSize: ty.small }}>{p.author ?? 'Member'}</Body>
          {p.kind === 'voice' && p.media_key ? <VoiceNote mediaKey={p.media_key} from={p.author ?? L('Member')} /> : <Body>{p.text ?? KIND[p.kind]}</Body>}
          <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: -space.s + 2 }}>
            {REACT.map(([key, icon, label]) => (
              <Pressable key={icon} accessibilityRole="button" accessibilityLabel={L(label) + (p.reactions?.[key] ? ', ' + p.reactions[key] : '')} onPress={() => run(async () => { await api('/api/posts/' + p.id + '/react', { method: 'POST', body: JSON.stringify({ emoji: key }) }); load(); })} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 56, minWidth: 60, paddingHorizontal: space.s }}>
                <Icon name={icon} color={colors.maroon} /><Body muted>{p.reactions?.[key] ? String(p.reactions[key]) : ''}</Body>
              </Pressable>
            ))}
            <View style={{ flex: 1 }} />
            <Pressable accessibilityRole="button" accessibilityLabel={L('Report')} onPress={() => run(async () => { await api('/api/posts/' + p.id + '/report', { method: 'POST', body: JSON.stringify({ reason: 'user' }) }); setMessage('Reported. Thank you.'); })} style={{ minHeight: 56, minWidth: 56, alignItems: 'center', justifyContent: 'center' }}><Icon name="flag" size={22} color={colors.muted} /></Pressable>
          </View>
        </View>
      ))}
    </Screen>
  );
}
