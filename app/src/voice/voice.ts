// Recording for the server to understand, and BolPay's voice.
import { AudioModule, setAudioModeAsync, createAudioPlayer, RecordingPresets } from 'expo-audio';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import { readRecording, savedSound, saveSound } from './files';
import { API_URL, ApiError, api } from '../api/client';
import { useSession } from '../state/session';
import { readChoices } from '../../../shared/voices.js';

export const RECORDING = RecordingPresets.HIGH_QUALITY; // .m4a (AAC)
// Development only: what the talking is doing, never what was said.
export const trace = (...parts: unknown[]) => { if (__DEV__) console.log('[talk]', ...parts); };

export async function micAllowed() {
  const p = await AudioModule.requestRecordingPermissionsAsync();
  if (p.granted) await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
  return p.granted;
}
// Thrown when the server cannot turn speech into text (no key, or the speech service is down).
export class SpeechUnavailable extends Error {}

// Returns the transcript, or null when nothing clear was heard.
export async function transcribe(uri: string, lang: string): Promise<string | null> {
  const { data: audio, mime } = await readRecording(uri);
  try {
    const r = await api('/api/stt', { method: 'POST', body: JSON.stringify({ audio, mime, languages: [lang, 'en'] }) });
    return typeof r.text === 'string' && r.text.trim() ? r.text.trim() : null;
  } catch (e) {
    if (e instanceof ApiError && e.status < 500) return null;
    throw new SpeechUnavailable();
  }
}

// Spoken lines are kept on the phone, so a line it has said before starts at once.
const loading = new Map<string, Promise<string>>();
// "phone:<id>" is one of the phone's own voices; anything else is a named voice from the server.
export const chosenVoice = (lang: string): string => (readChoices(useSession.getState().me?.profile.voiceId) as Record<string, string>)[lang] ?? '';
export const phoneVoices = async (lang: string) => (await Speech.getAvailableVoicesAsync().catch(() => [])).filter(v => (THREE_LETTER[v.language.toLowerCase().split(/[-_]/)[0]] ?? v.language.toLowerCase().split(/[-_]/)[0]) === lang)
  .sort((a, b) => Number(/network/.test(a.identifier)) - Number(/network/.test(b.identifier)) || a.identifier.localeCompare(b.identifier)).slice(0, 3);
function nameFor(text: string, lang: string) {
  let a = 5381, b = 52711;
  for (const ch of lang + '|' + chosenVoice(lang) + '|' + text) { const c = ch.codePointAt(0)!; a = (a * 33 + c) >>> 0; b = (b * 31 + c) >>> 0; }
  return 'say1-' + a.toString(36) + b.toString(36) + '.wav';
}
class NotAllowed extends Error {} // a line the server will not say, such as a name from a scanned code
function clip(text: string, lang: string, needed = false): Promise<string> {
  const name = nameFor(text, lang);
  const busy = loading.get(name);
  if (busy) return busy;
  const saved = savedSound(name);
  if (saved) return Promise.resolve(saved);
  const work = (async () => {
    const res = await fetch(API_URL + '/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, lang, voice: chosenVoice(lang), ...(needed ? { needed } : {}) }) });
    if (res.status === 400) throw new NotAllowed();
    if (!res.ok) throw new Error('tts ' + res.status);
    return saveSound(name, new Uint8Array(await res.arrayBuffer()), 'audio/wav');
  })().finally(() => loading.delete(name));
  loading.set(name, work);
  return work;
}
// Whether the server should speak. If it is off or fails, the phone's own voice speaks at once for a while,
// so one conversation does not keep changing voices or waiting.
let off = { until: 0 }, asked: Promise<boolean> | null = null;
const serverSpeaks = () => {
  if (Date.now() < off.until) return Promise.resolve(false);
  asked ??= api('/api/config').then(c => c.voice === true, () => false).then(yes => { if (!yes) useOwnVoice(); asked = null; return yes; });
  return asked;
};
const useOwnVoice = () => { off.until = Date.now() + 10 * 60000; };

// Some phones have no Kannada or Tamil voice, and Android then says nothing at all, or reads it in an English voice.
const THREE_LETTER: Record<string, string> = { hin: 'hi', kan: 'kn', tam: 'ta', ben: 'bn', mal: 'ml', mar: 'mr', tel: 'te', eng: 'en' };
let voices: Promise<Set<string> | null> | null = null;
export const forgetVoices = () => { voices = null; };
export function phoneHasVoice(lang: string): Promise<boolean> {
  voices ??= Speech.getAvailableVoicesAsync().then(list => {
    const found = new Set(list.map(v => v.language.toLowerCase().split(/[-_]/)[0]).map(code => THREE_LETTER[code] ?? code));
    if (!found.size) voices = null; // the speech engine is still starting: ask again next time
    return found.size ? found : null;
  }).catch(() => { voices = null; return null; });
  return voices.then(found => !found || found.has(lang));
}

// Fetches likely next lines in the background, one at a time.
export async function prepare(lines: string[], lang: string) {
  if (!(await serverSpeaks())) return;
  for (const line of lines) { try { await clip(line, lang); } catch (e) { if (e instanceof NotAllowed) continue; useOwnVoice(); return; } }
}

const NEEDED_MS = 12000; // the phone cannot say it at all, so waiting for the server is better than silence
const WAIT_MS = 1500; // after this the phone's own voice speaks instead, so nobody waits in silence
let current: { stop: () => void } | null = null;
export function stopSpeaking() { current?.stop(); current = null; }

// Plays a recording. Only one sound at a time: it stops BolPay's voice, and anything that speaks later stops it.
export function playFile(uri: string, onEnd: () => void) {
  stopSpeaking();
  const player = createAudioPlayer(uri);
  let over = false;
  const me = { stop() { if (over) return; over = true; if (current === me) current = null; player.pause(); player.remove(); onEnd(); } };
  current = me;
  player.addListener('playbackStatusUpdate', s => { if (s.didJustFinish) me.stop(); });
  player.play();
}

// True when the whole line was spoken, false when it was interrupted. slower: asked for in this conversation.
export async function speak(text: string, lang: string, slower = false): Promise<boolean> {
  stopSpeaking();
  const slow = slower || useSession.getState().me?.profile.voiceSpeed === 'slow';
  let stopped = false, end = () => {}, cleanup = () => {};
  const me = { stop() { stopped = true; cleanup(); end(); } };
  current = me;
  const mine = chosenVoice(lang), own = mine.startsWith('phone:') ? mine.slice(6) : undefined;
  const ready = own || Date.now() < off.until ? null : serverSpeaks().then(yes => (yes ? clip(text, lang) : null)).catch(e => { if (!(e instanceof NotAllowed)) useOwnVoice(); return null; });
  let uri = ready && await Promise.race([ready, new Promise<null>(r => setTimeout(() => r(null), WAIT_MS))]);
  if (!uri && !stopped && !(await phoneHasVoice(lang))) {
    trace('say: this phone has no voice for', lang);
    uri = await Promise.race([clip(text, lang, true).catch(() => null), new Promise<null>(r => setTimeout(() => r(null), NEEDED_MS))]);
  }
  if (stopped) return false;
  trace('say:', uri ? 'server voice' : 'phone voice', lang);
  await new Promise<void>(resolve => {
    end = resolve;
    const guard = setTimeout(() => { trace('say: gave up waiting'); resolve(); }, 5000 + text.length * 160); // never hang
    const byPhone = () => {
      // Android does not always report the end of a line, so also ask whether it is still speaking.
      const started = Date.now();
      let spoke = false, quiet = 0;
      const poll = setInterval(async () => {
        const speaking = await Speech.isSpeakingAsync().catch(() => false);
        if (speaking) { spoke = true; quiet = 0; } else if ((spoke || Date.now() - started > 2500) && ++quiet >= 2) { clearInterval(poll); trace('say: finished (asked)'); resolve(); }
      }, 150);
      cleanup = () => { clearTimeout(guard); clearInterval(poll); Speech.stop(); };
      // expo-speech on Android takes only the language part; 'hi-IN' would silently use the default voice.
      Speech.speak(text, { language: Platform.OS === 'web' ? lang + '-IN' : lang, voice: own, rate: slow ? 0.75 : 0.95, onDone: () => { trace('say: finished (told)'); resolve(); }, onError: () => { trace('say: voice error'); resolve(); } });
    };
    if (!uri) return byPhone();
    try {
      const player = createAudioPlayer(uri);
      cleanup = () => { clearTimeout(guard); player.pause(); player.remove(); };
      if (slow) player.setPlaybackRate(0.8);
      player.addListener('playbackStatusUpdate', s => { if (s.didJustFinish) resolve(); });
      player.play();
    } catch { byPhone(); }
  });
  if (stopped) trace('say: interrupted');
  if (!stopped) { cleanup(); if (current === me) current = null; }
  return !stopped;
}
