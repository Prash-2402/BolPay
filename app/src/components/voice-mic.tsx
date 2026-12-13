// The small mic at the top of every screen, and the strip that opens under it while BolPay talks and listens.
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { IconButton, Notice, useL, useT } from './ui';
import { TalkBar } from './talk-bar';
import { micAllowed, SpeechUnavailable } from '../voice/voice';
import { useTalk } from '../voice/use-talk';
import { findCommand, runCommand, tookVoice } from '../voice/navigate';
import { useSession } from '../state/session';
import { detectCommand, detectYesNo } from '../../../shared/nlu.js';

// say: what this screen tells someone who cannot read it. hear: lets the screen take words itself, such as an amount
// or a yes. It returns a line to speak, true when it has dealt with them, or false to treat them as a command.
export type Hear = (texts: string[], lang: string) => Promise<string | boolean> | string | boolean;
// ask: end with "What do you want to do?". Left out on a screen that asks its own question.
type Props = { say?: string; hear?: Hear; ask: boolean; color: string };

// Button and strip sit in different places, so the screen asks for both.
export function useVoiceMic(props: Props & { off?: boolean }) {
  const me = useSession(s => s.me);
  const [open, setOpen] = useState(false);
  useFocusEffect(useCallback(() => { if (!props.off && tookVoice()) setOpen(true); return () => setOpen(false); }, [props.off]));
  if (!me || props.off) return { button: null, panel: null };
  return {
    button: <IconButton name={open ? 'stop' : 'mic'} label={open ? 'Stop' : 'Tap and speak'} color={props.color} onPress={() => setOpen(!open)} />,
    panel: open ? <Panel say={props.say} hear={props.hear} ask={props.ask} onClose={() => setOpen(false)} /> : null
  };
}

function Panel({ say, hear, ask, onClose }: { say?: string; hear?: Hear; ask: boolean; onClose: () => void }) {
  const lang = useSession(s => s.lang), t = useT(), L = useL(), talk = useTalk(lang);
  const [line, setLine] = useState('');
  const latest = useRef({ say, hear, ask }); latest.current = { say, hear, ask };
  const start = async () => {
    const my = talk.begin(), now = () => useSession.getState().lang as string;
    const speak = async (text: string) => { setLine(text); return talk.say(my, text, now()); };
    try {
      if (!(await micAllowed().catch(() => false))) { setLine(L('Please allow the microphone in Settings, or type instead.')); return; }
      if (!(await speak([latest.current.say?.replace(/([^.?!।…])$/u, '$1.'), latest.current.ask ? t('whatNow') : ''].filter(Boolean).join(' ')))) return;
      for (let quiet = 0; quiet < 2;) {
        const texts = await talk.listen(my);
        if (!texts) return;
        if (!texts.length) { quiet++; if (quiet < 2 && !(await speak(t('notHeard')))) return; continue; }
        quiet = 0;
        setLine(texts[0]);
        const own = latest.current.hear ? await latest.current.hear(texts, now()) : false;
        if (!talk.alive(my)) return;
        if (own === true) { talk.stop(); onClose(); return; }
        if (typeof own === 'string') { if (!(await speak(own))) return; continue; }
        const command = await findCommand(texts, now());
        if (!talk.alive(my)) return;
        if (command?.say) { if (!(await speak(command.say))) return; continue; }
        if (command) {
          if (await runCommand(command)) { talk.stop(); onClose(); return; }
          if (!(await speak(t(command.do === 'language' ? 'langSet' : 'okDone')))) return;
          continue;
        }
        const known = detectCommand(texts[0]);
        if (known === 'stop' || (!hear && detectYesNo(texts[0], now()) === 'no')) { talk.stop(); onClose(); return; }
        if (!(await speak(known === 'repeat' && latest.current.say ? latest.current.say : t(known === 'help' ? 'helpGo' : 'notUnderstood')))) return;
      }
      talk.stop(); onClose();
    } catch (e) { if (talk.alive(my)) { talk.stop(); setLine(L(e instanceof SpeechUnavailable ? 'Listening is not working right now. Please type instead.' : 'That did not work. Please try again.')); } }
  };
  useEffect(() => { start(); return () => talk.stop(); }, []);
  return (
    <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
      {line ? <Notice icon="mic">{line}</Notice> : null}
      <TalkBar mic={talk.mic} partial={talk.partial} onPress={() => (talk.mic === 'listening' ? talk.finish() : start())} />
    </View>
  );
}
