// Language, voice speed and text size. Each choice is used at once, saved to the profile and heard.
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { BigButton, Choice, Notice, Row, Screen, Section, useL, usesLocalDigits } from '../components/ui';
import { VoiceCheck } from '../components/voice-check';
import { useSilent } from '../state/silent';
import { useAction } from '../components/use-action';
import { LANGS, useSession } from '../state/session';
import { chosenVoice, phoneVoices, speak, stopSpeaking } from '../voice/voice';
import { api } from '../api/client';
import { VOICES, writeChoice } from '../../../shared/voices.js';
import { screenText } from '../../../shared/screens.js';

const SILENT = [['aloud', 'Yes, speak aloud'], ['silent', 'No, only show on screen']] as const;
const SPEEDS = [['normal', 'Normal'], ['slow', 'Slow']] as const;
const SIZES = [[1, 'Normal'], [2, 'Large'], [3, 'Very large']] as const;

export default function Settings() {
  const { me, lang, saveProfile } = useSession();
  const silent = useSilent();
  const { message, run } = useAction();
  useEffect(() => () => stopSpeaking(), []);
  const L = useL(), [voices, setVoices] = useState<(readonly [string, string])[]>([]), [blocked, setBlocked] = useState<any[]>([]);
  const loadBlocked = useCallback(() => { api('/api/blocks').then(r => setBlocked(r.blocked)).catch(() => {}); }, []);
  useFocusEffect(loadBlocked);
  // Named voices when the server has them, then this phone's own.
  useEffect(() => {
    let live = true;
    Promise.all([api('/api/config').then(c => c.voice && c.namedVoices, () => false), phoneVoices(lang)]).then(([named, own]) => {
      if (live) setVoices([...(named ? VOICES[lang].map((v: any) => [v.id, v.name] as const) : []), ...own.map((v, i) => ['phone:' + v.identifier, L('Phone voice {n}', { n: i + 1 })] as const)]);
    });
    return () => { live = false; };
  }, [lang]);
  const useVoice = (id: string) => { run(async () => { await saveProfile({ voiceId: writeChoice(me?.profile.voiceId, lang, id) }); speak(L('I will speak like this.'), lang).catch(() => {}); }); };
  const choose = (patch: Parameters<typeof saveProfile>[0]) => {
    run(() => saveProfile(patch));
    if (!patch.textSize) { const now = patch.lang ?? lang; speak(screenText(now, 'I will speak like this.'), now).catch(() => {}); }
  };
  return (
    <Screen back title="Settings">
      <Notice>{message}</Notice>
      <Section>Language</Section>
      <Choice options={LANGS.map(([code, name]) => [code, name] as const)} value={lang} onChange={code => choose({ lang: code })} />
      <VoiceCheck />
      {voices.length ? <View style={{ gap: 8 }}><Section>Voice</Section>
        <Choice options={voices} value={chosenVoice(lang) || voices[0][0]} onChange={useVoice} />
        <BigButton icon="play" label="Play a sample" kind="quiet" onPress={() => { speak(L('I will speak like this.'), lang).catch(() => {}); }} /></View> : null}
      <Section>Speak replies aloud</Section>
      <Choice options={SILENT} value={silent.on ? 'silent' : 'aloud'} onChange={v => silent.set(v === 'silent')} />
      <Section>How fast BolPay speaks</Section>
      <Choice options={SPEEDS} value={me?.profile.voiceSpeed ?? 'normal'} onChange={voiceSpeed => choose({ voiceSpeed })} />
      <Section>Numbers</Section>
      <Choice options={[['local', 'In my language'], ['plain', '0 1 2 3']] as const} value={usesLocalDigits(lang, me?.profile.regionalNumbers) ? 'local' : 'plain'} onChange={v => choose({ regionalNumbers: v === 'local', textSize: me?.profile.textSize ?? 1 })} />
      <Section>Text size</Section>
      <Choice options={SIZES} value={me?.profile.textSize ?? 1} onChange={textSize => choose({ textSize })} />
      {blocked.length ? <Section>Blocked people</Section> : null}
      {blocked.map(b => <Row key={b.id} icon="circle" title={b.name ?? 'Member'} detail="Tap to unblock" onPress={() => run(async () => { await api('/api/users/' + b.id + '/block', { method: 'DELETE' }); loadBlocked(); })} />)}
    </Screen>
  );
}
