// Voice notes in a circle: record (60 seconds at most), hear it, then send; and play one that someone sent.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useAudioRecorder } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { BigButton, Body, Card, NoHold, Notice, useL } from './ui';
import { Icon } from './brand';
import { useAction } from './use-action';
import { api, apiBytes } from '../api/client';
import { colors, space } from '../theme';
import { micAllowed, playFile, RECORDING, stopSpeaking } from '../voice/voice';

const MAX_SECONDS = 60;
const VOICE = { ...RECORDING, numberOfChannels: 1, bitRate: 48000 }; // clear speech, about 360 KB a minute

function usePlay() {
  const [on, setOn] = useState(false);
  const toggle = (uri: string) => { if (on) stopSpeaking(); else { playFile(uri, () => setOn(false)); setOn(true); } };
  return { on, toggle };
}

export function VoiceNoteRecorder({ circleId, onSent }: { circleId: string; onSent: () => void }) {
  const L = useL(), recorder = useAudioRecorder(VOICE), play = usePlay();
  const [left, setLeft] = useState<number | null>(null); const [uri, setUri] = useState(''); const [refused, setRefused] = useState(false);
  const { busy, message, run } = useAction();
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const halt = useCallback(async () => {
    if (!timer.current) return false;
    clearInterval(timer.current); timer.current = null; setLeft(null);
    try { await recorder.stop(); } catch {} // already over, or the screen is closing
    return true;
  }, [recorder]);
  useFocusEffect(useCallback(() => () => { halt(); stopSpeaking(); }, [halt])); // leaving the screen throws the recording away
  const finish = async () => { if (await halt() && recorder.uri) setUri(recorder.uri); };
  const record = () => run(async () => {
    stopSpeaking(); setUri('');
    const allowed = await micAllowed(); setRefused(!allowed);
    if (!allowed) return;
    await recorder.prepareToRecordAsync();
    recorder.record({ forDuration: MAX_SECONDS });
    const end = Date.now() + MAX_SECONDS * 1000;
    setLeft(MAX_SECONDS);
    timer.current = setInterval(() => { const s = Math.ceil((end - Date.now()) / 1000); if (s <= 0) finish(); else setLeft(s); }, 500);
  });
  const send = () => run(async () => {
    stopSpeaking();
    const { media_key } = await api('/api/media', { method: 'POST', body: JSON.stringify({ mime: 'audio/mp4', data: await new File(uri).base64() }) });
    await api('/api/circles/' + circleId + '/posts', { method: 'POST', body: JSON.stringify({ kind: 'voice', media_key }) });
    setUri(''); onSent();
  });
  return <>
    {left !== null ? <Card>
      <Body center>Recording. Speak now.</Body>
      <Body center muted>{L('{seconds} seconds left', { seconds: left })}</Body>
      <BigButton icon="stop" label="Stop" onPress={finish} />
    </Card> : uri ? <Card>
      <BigButton icon={play.on ? 'stop' : 'play'} label={play.on ? 'Stop' : 'Listen to it'} kind="secondary" disabled={busy} onPress={() => play.toggle(uri)} />
      <BigButton icon="send" label="Send" busy={busy} onPress={send} />
      <BigButton label="Delete it" kind="quiet" disabled={busy} onPress={() => { stopSpeaking(); setUri(''); }} />
    </Card> : <BigButton icon="mic" label="Record a voice note" busy={busy} onPress={record} />}
    {refused ? <><Notice>BolPay needs the microphone to record.</Notice><BigButton label="Open phone settings" kind="secondary" onPress={() => Linking.openSettings()} /></> : null}
    <Notice>{message}</Notice>
  </>;
}

// Kept on the phone after the first time, so it plays again at once.
export function VoiceNote({ mediaKey, from }: { mediaKey: string; from: string }) {
  const L = useL(), play = usePlay(), gone = useRef(false);
  const { busy, message, run } = useAction();
  useEffect(() => () => { gone.current = true; }, []);
  const press = () => run(async () => {
    if (play.on) return play.toggle('');
    const file = new File(Paths.cache, 'note-' + mediaKey + '.m4a');
    if (!file.exists) { const bytes = await apiBytes('/api/media/' + mediaKey); file.create({ overwrite: true }); await file.write(bytes); }
    if (!gone.current) play.toggle(file.uri);
  });
  const label = play.on ? 'Stop' : 'Play the voice note';
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={L(label) + ', ' + from} accessibilityState={{ busy }} disabled={busy} onPress={press}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 64, opacity: pressed || busy ? .6 : 1 })}>
      <View style={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.maroon }}><Icon name={play.on ? 'stop' : 'play'} size={24} color={colors.cream} /></View>
      <NoHold><View style={{ flex: 1 }}><Body>{label}</Body></View></NoHold>
    </Pressable>
    <Notice>{message}</Notice>
  </>;
}
