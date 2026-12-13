// The phone's own speech recognition (expo-speech-recognition). It ends by itself when the person stops talking.
// Loaded only when the installed APK contains it, so older APKs keep using the server.
import { requireOptionalNativeModule } from 'expo';
import { trace } from './voice';

let ear: any = null;
try { if (requireOptionalNativeModule('ExpoSpeechRecognition')) ear = require('expo-speech-recognition').ExpoSpeechRecognitionModule; } catch { ear = null; }

const LOCALES: Record<string, string> = { hi: 'hi-IN', ta: 'ta-IN', bn: 'bn-IN', kn: 'kn-IN', ml: 'ml-IN', mr: 'mr-IN', te: 'te-IN', en: 'en-IN' };
const NOTHING_HEARD = ['no-speech', 'speech-timeout', 'aborted'];
// Only these mean this phone really cannot do it. Others, like 'busy' or 'client', can pass by the next try.
const CANNOT = ['language-not-supported', 'service-not-allowed', 'not-allowed', 'network'];
const failed = new Set<string>(); // languages this phone could not do; the server listens to those instead

export const phoneCanListen = (lang: string) => {
  try { return Boolean(ear) && !failed.has(lang) && ear.isRecognitionAvailable(); } catch { return false; }
};

// done: the likely texts, best first; [] when nothing was heard; null when this phone cannot listen in this language.
export function listenOnPhone(lang: string, onPartial: (text: string) => void): { done: Promise<string[] | null>; stop: () => void; cancel: () => void } {
  let best: string[] = [];
  const done = new Promise<string[] | null>(resolve => {
    const subs: { remove: () => void }[] = [];
    let over = false, opened = false; // until it opens, 'end' and 'aborted' belong to the previous turn
    const finish = (value: string[] | null) => {
      if (over) return;
      over = true; clearTimeout(timer); subs.forEach(s => s.remove());
      trace('listen: ended,', value === null ? 'phone cannot listen' : value.length ? 'heard something' : 'heard nothing');
      if (value === null) failed.add(lang);
      resolve(value);
    };
    const timer = setTimeout(() => { try { ear.abort(); } catch {} finish(best); }, 25000);
    subs.push(
      ear.addListener('result', (e: any) => {
        const texts = (e.results ?? []).map((r: any) => String(r.transcript ?? '').trim()).filter(Boolean);
        if (texts.length) { best = texts; onPartial(texts[0]); }
        if (e.isFinal) finish(best);
      }),
      ear.addListener('nomatch', () => finish(best)),
      ear.addListener('end', () => { if (opened) finish(best); }),
      ear.addListener('error', (e: any) => { trace('listen: error', e.error, e.code ?? ''); if (!opened && e.error === 'aborted') return; finish(best.length ? best : NOTHING_HEARD.includes(e.error) ? [] : CANNOT.includes(e.error) ? null : []); })
    );
    subs.push(ear.addListener('start', () => { opened = true; trace('listen: microphone open', lang); }));
    try { ear.start({ lang: LOCALES[lang] ?? 'en-IN', interimResults: true, maxAlternatives: 5, continuous: false }); } catch { finish(null); }
  });
  return { done, stop: () => { try { ear.stop(); } catch {} }, cancel: () => { try { ear.abort(); } catch {} } };
}
