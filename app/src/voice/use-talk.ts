// One person-and-BolPay conversation on a screen. begin() starts a new one and ends whatever was going on;
// every step takes its number, so a late result from an ended conversation does nothing.
import { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useAudioRecorder } from 'expo-audio';
import { RECORDING, speak, stopSpeaking, transcribe } from './voice';
import { listenOnPhone, phoneCanListen } from './phone-ear';
import { useSilent } from '../state/silent';

export type Mic = 'idle' | 'listening' | 'thinking' | 'speaking';
const RECORD_MS = 8000; // the recorder cannot tell when someone stops talking

export function useTalk(lang: string) {
  const recorder = useAudioRecorder(RECORDING);
  const [mic, setMic] = useState<Mic>('idle');
  const [partial, setPartial] = useState('');
  const langNow = useRef(lang); langNow.current = lang; // the language may change during a conversation
  const turn = useRef(0);
  const open = useRef<{ done: () => void; cancel: () => void } | null>(null);

  const actions = useMemo(() => {
    const stop = () => { turn.current++; open.current?.cancel(); open.current = null; stopSpeaking(); setPartial(''); setMic('idle'); };
    const alive = (my: number) => turn.current === my;
    return {
      stop, alive,
      begin: () => { stop(); return turn.current; },
      finish: () => open.current?.done(), // "I have finished talking"
      say: async (my: number, line: string, inLang: string, slow = false) => {
        if (!alive(my)) return false;
        // Silent mode: the reply is already on screen; give a moment to read it instead of speaking.
        if (useSilent.getState().on) { await new Promise(done => setTimeout(done, 1200 + line.length * 25)); return alive(my); }
        setMic('speaking');
        return (await speak(line, inLang, slow)) && alive(my);
      },
      // What was heard, best guess first; [] for silence; null when the conversation ended meanwhile.
      listen: async (my: number): Promise<string[] | null> => {
        if (!alive(my)) return null;
        setPartial(''); setMic('listening');
        const inLang = langNow.current;
        if (phoneCanListen(inLang)) {
          const ear = listenOnPhone(inLang, text => { if (alive(my)) setPartial(text); });
          open.current = { done: ear.stop, cancel: ear.cancel };
          const texts = await ear.done;
          if (!alive(my)) return null;
          open.current = null;
          if (texts) { setPartial(''); setMic('thinking'); return texts; }
        }
        await recorder.prepareToRecordAsync();
        if (!alive(my)) return null;
        recorder.record();
        await new Promise<void>(resolve => { const timer = setTimeout(resolve, RECORD_MS); const end = () => { clearTimeout(timer); resolve(); }; open.current = { done: end, cancel: end }; });
        await recorder.stop();
        if (!alive(my)) return null;
        open.current = null; setMic('thinking');
        const heard = recorder.uri ? await transcribe(recorder.uri, inLang) : null;
        return alive(my) ? (heard ? [heard] : []) : null;
      }
    };
  }, [recorder]);

  useFocusEffect(useCallback(() => () => actions.stop(), [actions])); // leaving the screen ends the conversation
  return { mic, partial, ...actions };
}
