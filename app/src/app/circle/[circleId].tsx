// One circle as a chat: new messages arrive by themselves, the newest at the bottom. Nothing about money here (rule 13).
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BigButton, Body, Card, IconButton, NoHold, Notice, useL, useType } from '../../components/ui';
import { Icon, IconName } from '../../components/brand';
import { VoiceNote, VoiceNoteRecorder } from '../../components/voice-note';
import { openConvert } from '../../components/convert';
import { useVoiceMic } from '../../components/voice-mic';
import { useAction } from '../../components/use-action';
import { api } from '../../api/client';
import { useSession } from '../../state/session';
import { speak, stopSpeaking } from '../../voice/voice';
import { colors, fonts, radius, space } from '../../theme';
import { detectYesNo } from '../../../../shared/nlu.js';
import { KIND } from '../(tabs)/circle';

// The server stores reactions under these keys; the app draws them as line icons.
const REACT: [string, IconName, string][] = [['❤️', 'heart', 'Love'], ['\u{1F44D}', 'thumb', 'Like']];
type Waiting = { key: string; text: string; failed?: boolean };

export default function Feed() {
  const { circleId, name, role, fine } = useLocalSearchParams<{ circleId: string; name?: string; role?: string; fine?: string }>();
  const L = useL(), ty = useType(), inset = useSafeAreaInsets(), lang = useSession(s => s.lang), myId = useSession(s => s.me?.user.id);
  const [posts, setPosts] = useState<any[] | null>(null); const [waiting, setWaiting] = useState<Waiting[]>([]);
  const [text, setText] = useState(''); const [voice, setVoice] = useState(false); const [chosen, setChosen] = useState<string | null>(null); const [okToday, setOkToday] = useState(Boolean(fine));
  const [answered, setAnswered] = useState<Record<string, { right: boolean; answer: string }>>({});
  const { busy, message, setMessage, run } = useAction();
  const last = useRef('0'), list = useRef<ScrollView>(null), draft = useRef<string | null>(null), base = '/api/circles/' + circleId;

  // All of it now and then (likes, hidden messages); only what is new in between.
  const load = useCallback(async (all = false) => {
    const { posts: got } = await api(base + '/posts' + (all ? '' : '?after=' + last.current));
    if (!all && !got.length) return;
    setPosts(old => { const map = new Map((all ? [] : old ?? []).map((p: any) => [p.id, p])); for (const p of got) map.set(p.id, p); const next = [...map.values()].sort((a: any, b: any) => Number(a.id) - Number(b.id)); last.current = (next.at(-1) as any)?.id ?? '0'; return next; });
  }, [base]);
  useFocusEffect(useCallback(() => {
    let n = 0;
    load(true).catch(() => {});
    const id = setInterval(() => load(++n % 8 === 0).catch(() => {}), 2000);
    return () => { clearInterval(id); stopSpeaking(); };
  }, [load]));

  const send = async (words: string, key = String(Date.now())) => {
    setWaiting(w => [...w.filter(x => x.key !== key), { key, text: words }]); setText('');
    try { await api(base + '/posts', { method: 'POST', body: JSON.stringify({ kind: 'text', text: words }) }); setWaiting(w => w.filter(x => x.key !== key)); await load(); }
    catch (e: any) { setWaiting(w => w.map(x => x.key === key ? { ...x, failed: true } : x)); setMessage(e.message); }
  };
  const readOut = async () => {
    const recent = (posts ?? []).filter(p => p.author_id !== myId).slice(-5);
    for (const p of recent) if (!(await speak((p.author ?? L('Member')) + '. ' + (p.text ?? L(KIND[p.kind] ?? 'Message')), lang).catch(() => false))) return;
  };
  // By voice: "read" reads the latest messages; anything else is written down and sent only after a yes.
  const mic = useVoiceMic({ color: colors.maroon, ask: false, say: L('Say your message, or say read to hear the latest.'), hear: async (texts, now) => {
    if (draft.current) {
      const answer = detectYesNo(texts[0], now);
      if (answer === 'yes') { const words = draft.current; draft.current = null; await send(words); return L('Sent.'); }
      if (answer === 'no') { draft.current = null; return L('Not sent. Say it again.'); }
    }
    if (/^(read|पढ़|सुना|ಓದ|படி|পড়|വായി|वाच|చదువ)/u.test(texts[0].toLowerCase())) { readOut(); return true; }
    draft.current = texts[0];
    return L('You said: {text}. Shall I send it?', { text: texts[0] });
  } });

  const day = (at: string) => new Date(at).toLocaleDateString(lang + '-IN', { day: 'numeric', month: 'long' });
  let shownDay = '';
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.ivory }}>
      <View style={[s.top, { paddingTop: inset.top + space.s }]}>
        <IconButton name="back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/circle'))} />
        <Pressable accessibilityRole="button" accessibilityLabel={(name ?? L('Circle')) + '. ' + L('Members and details')} style={s.name} onPress={() => router.push({ pathname: '/circle/details', params: { circleId, name: name ?? '', role: role ?? '' } })}>
          <Text numberOfLines={1} style={{ fontFamily: fonts.medium, fontSize: ty.lead, color: colors.ink }}>{name ?? L('Circle')}</Text>
        </Pressable>
        {mic.button}
        <IconButton name="more" label="Members and details" onPress={() => router.push({ pathname: '/circle/details', params: { circleId, name: name ?? '', role: role ?? '' } })} />
      </View>
      {mic.panel}
      {okToday ? null : <Pressable accessibilityRole="button" disabled={busy} style={s.fine} onPress={() => run(async () => { await api('/api/checkins', { method: 'POST', body: JSON.stringify({ circle_id: circleId }) }); setOkToday(true); await load(); })}>
        <Icon name="check" size={20} color={colors.sageInk} /><Text style={{ fontFamily: fonts.medium, fontSize: ty.small, color: colors.sageInk }}>{L('I am fine today')}</Text>
      </Pressable>}
      <ScrollView ref={list} keyboardShouldPersistTaps="handled" contentContainerStyle={s.list} onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}>
        {posts && !posts.length && !waiting.length ? <Body muted center>No messages yet.</Body> : null}
        {posts?.map(p => {
          const mine = p.author_id === myId, d = day(p.created_at), heading = d !== shownDay; shownDay = d;
          const done = answered[p.id];
          return (
            <View key={p.id} style={{ gap: space.s }}>
              {heading ? <Text style={[s.day, { fontSize: ty.small }]}>{d}</Text> : null}
              <NoHold>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: chosen === p.id }} onPress={() => setChosen(chosen === p.id ? null : p.id)} onLongPress={() => openConvert(p.text ?? L(KIND[p.kind] ?? ''))} style={[s.bubble, mine ? s.mine : s.theirs]}>
                  {mine ? null : <Text style={[s.small, { fontSize: ty.small }]}>{p.author ?? L('Member')}</Text>}
                  {p.kind === 'voice' && p.media_key ? <VoiceNote mediaKey={p.media_key} from={p.author ?? L('Member')} /> : <Body>{p.text ?? L(KIND[p.kind] ?? '')}</Body>}
                  <Text style={[s.small, { fontSize: ty.small * .85, textAlign: 'right' }]}>{new Date(p.created_at).toLocaleTimeString(lang + '-IN', { hour: 'numeric', minute: '2-digit' }) + (p.reactions ? '  ' + Object.values(p.reactions).reduce((a: any, b: any) => a + b, 0) + ' ♥' : '')}</Text>
                </Pressable>
              </NoHold>
              {p.kind === 'question' ? <View style={[mine ? s.mine : s.theirs, { gap: space.s, width: '85%' }]}>
                {done ? <Notice icon={done.right ? 'check' : 'bell'}>{L(done.right ? 'Yes, that is right.' : 'The right answer is this one.') + ' ' + done.answer}</Notice>
                  : p.options?.map((o: string) => <BigButton key={o} label={o} kind="secondary" busy={busy} onPress={() => run(async () => { const r = await api('/api/posts/' + p.id + '/answer', { method: 'POST', body: JSON.stringify({ answer: o }) }); setAnswered(a => ({ ...a, [p.id]: r })); })} />)}
              </View> : null}
              {chosen === p.id ? <Card>
                <View style={{ flexDirection: 'row' }}>{REACT.map(([key, icon, label]) => <IconButton key={icon} name={icon} label={label} onPress={() => run(async () => { await api('/api/posts/' + p.id + '/react', { method: 'POST', body: JSON.stringify({ emoji: key }) }); setChosen(null); await load(true); })} />)}</View>
                {mine ? null : <>
                  <BigButton label="Report this message" kind="secondary" busy={busy} onPress={() => run(async () => { await api('/api/posts/' + p.id + '/report', { method: 'POST', body: JSON.stringify({ reason: 'user' }) }); setChosen(null); setMessage('Reported. Thank you.'); })} />
                  <BigButton label={L('Block {name}', { name: p.author ?? L('Member') })} kind="secondary" disabled={busy} onPress={() => run(async () => { await api('/api/users/' + p.author_id + '/block', { method: 'POST' }); setChosen(null); await load(true); setMessage('Blocked. You will not see their messages.'); })} />
                </>}
              </Card> : null}
            </View>
          );
        })}
        {waiting.map(w => <Pressable key={w.key} accessibilityRole="button" disabled={!w.failed} onPress={() => send(w.text, w.key)} style={[s.bubble, s.mine, { opacity: .65 }]}><NoHold><Body>{w.text}</Body></NoHold><Text style={[s.small, { fontSize: ty.small * .85 }]}>{L(w.failed ? 'Not sent. Tap to try again.' : 'Sending…')}</Text></Pressable>)}
        <Notice>{message}</Notice>
      </ScrollView>
      <View style={[s.bar, { paddingBottom: inset.bottom + space.s }]}>
        {voice ? <View style={{ flex: 1, gap: space.s }}><VoiceNoteRecorder circleId={circleId} onSent={() => { setVoice(false); load().catch(() => {}); }} /><BigButton label="Back" kind="quiet" onPress={() => setVoice(false)} /></View> : <>
          <TextInput value={text} onChangeText={setText} maxLength={500} multiline placeholder={L('Write a message')} accessibilityLabel={L('Write a message')} placeholderTextColor={colors.muted} style={[s.input, { fontSize: ty.body }]} />
          {text.trim() ? <IconButton name="send" label="Send" onPress={() => send(text.trim())} /> : <IconButton name="mic" label="Record a voice note" onPress={() => { stopSpeaking(); setVoice(true); }} />}
        </>}
      </View>
    </KeyboardAvoidingView>
  );
}
const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.s, paddingBottom: space.xs, backgroundColor: colors.card, borderBottomWidth: 1, borderColor: colors.line },
  name: { flex: 1, minHeight: 56, justifyContent: 'center' },
  fine: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 56, marginTop: space.s, paddingHorizontal: space.m, borderRadius: radius.pill, backgroundColor: colors.sage },
  list: { padding: space.m, gap: space.s + 4, flexGrow: 1, justifyContent: 'flex-end' },
  day: { alignSelf: 'center', fontFamily: fonts.medium, color: colors.muted, paddingVertical: space.xs },
  bubble: { maxWidth: '85%', minHeight: 56, borderRadius: radius.card, paddingHorizontal: space.m, paddingVertical: space.s + 2, gap: 2 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.blush },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.card },
  small: { fontFamily: fonts.medium, color: colors.muted },
  bar: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s, paddingHorizontal: space.m, paddingTop: space.s, backgroundColor: colors.card, borderTopWidth: 1, borderColor: colors.line },
  input: { flex: 1, minHeight: 56, maxHeight: 140, paddingHorizontal: space.m, paddingVertical: space.m, borderRadius: radius.field, backgroundColor: colors.ivory, fontFamily: fonts.sans, color: colors.ink }
});
