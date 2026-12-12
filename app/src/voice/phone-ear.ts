// The phone's own speech recognition (expo-speech-recognition). It ends by itself when the person stops talking.
// Loaded only when the installed APK contains it, so older APKs keep using the server.
import { requireOptionalNativeModule } from 'expo';

let ear: any = null;
try { if (requireOptionalNativeModule('ExpoSpeechRecognition')) ear = require('expo-speech-recognition').ExpoSpeechRecognitionModule; } catch { ear = null; }

const LOCALES: Record<string, string> = { hi: 'hi-IN', ta: 'ta-IN', bn: 'bn-IN', en: 'en-IN' };
const NOTHING_HEARD = ['no-speech', 'speech-timeout', 'aborted'];
const failed = new Set<string>(); // languages this phone could not do; the server listens to those instead

export const phoneCanListen = (lang: string) => {
  try { return Boolean(ear) && !failed.has(lang) && ear.isRecognitionAvailable(); } catch { return false; }
};

// done: the likely texts, best first; [] when nothing was heard; null when this phone cannot listen in this language.
export function listenOnPhone(lang: string, onPartial: (text: string) => void): { done: Promise<string[] | null>; stop: () => void } {
  let best: string[] = [];
  const done = new Promise<string[] | null>(resolve => {
    const subs: { remove: () => void }[] = [];
    let over = false;
    const finish = (value: string[] | null) => {
      if (over) return;
      over = true; clearTimeout(timer); subs.forEach(s => s.remove());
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
      ear.addListener('end', () => finish(best)),
      ear.addListener('error', (e: any) => finish(best.length ? best : NOTHING_HEARD.includes(e.error) ? [] : null))
    );
    try { ear.start({ lang: LOCALES[lang] ?? 'en-IN', interimResults: true, maxAlternatives: 5, continuous: false }); } catch { finish(null); }
  });
  return { done, stop: () => { try { ear.stop(); } catch {} } };
}
