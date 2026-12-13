// Language, voice speed and text size. Each choice is used at once, saved to the profile and heard.
import { useEffect } from 'react';
import { Choice, Notice, Screen, Section } from '../components/ui';
import { useSilent } from '../state/silent';
import { useAction } from '../components/use-action';
import { LANGS, useSession } from '../state/session';
import { speak, stopSpeaking } from '../voice/voice';
import { screenText } from '../../../shared/screens.js';

const SILENT = [['aloud', 'Yes, speak aloud'], ['silent', 'No, only show on screen']] as const;
const SPEEDS = [['normal', 'Normal'], ['slow', 'Slow']] as const;
const SIZES = [[1, 'Normal'], [2, 'Large'], [3, 'Very large']] as const;

export default function Settings() {
  const { me, lang, saveProfile } = useSession();
  const silent = useSilent();
  const { message, run } = useAction();
  useEffect(() => stopSpeaking, []);
  const choose = (patch: Parameters<typeof saveProfile>[0]) => {
    run(() => saveProfile(patch));
    if (!patch.textSize) { const now = patch.lang ?? lang; speak(screenText(now, 'I will speak like this.'), now).catch(() => {}); }
  };
  return (
    <Screen back title="Settings">
      <Notice>{message}</Notice>
      <Section>Language</Section>
      <Choice options={LANGS.map(([code, name]) => [code, name] as const)} value={lang} onChange={code => choose({ lang: code })} />
      <Section>Speak replies aloud</Section>
      <Choice options={SILENT} value={silent.on ? 'silent' : 'aloud'} onChange={v => silent.set(v === 'silent')} />
      <Section>How fast BolPay speaks</Section>
      <Choice options={SPEEDS} value={me?.profile.voiceSpeed ?? 'normal'} onChange={voiceSpeed => choose({ voiceSpeed })} />
      <Section>Text size</Section>
      <Choice options={SIZES} value={me?.profile.textSize ?? 1} onChange={textSize => choose({ textSize })} />
    </Screen>
  );
}
