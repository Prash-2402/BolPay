// Voice loop helpers: record (expo-audio, m4a) -> POST /api/stt; speak via /api/tts (WAV) with a phone-voice fallback.
import { AudioModule, setAudioModeAsync, createAudioPlayer, RecordingPresets } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import * as Speech from 'expo-speech';
import { API_URL, ApiError, api } from '../api/client';

export const RECORDING = RecordingPresets.HIGH_QUALITY; // .m4a (AAC)
const LOCALES: Record<string, string> = { hi: 'hi-IN', ta: 'ta-IN', bn: 'bn-IN', en: 'en-IN' };

export async function micAllowed() {
  const p = await AudioModule.requestRecordingPermissionsAsync();
  if (p.granted) await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
  return p.granted;
}

// Thrown when the server cannot turn speech into text (no key, or the speech service is down).
export class SpeechUnavailable extends Error {}

// Returns the transcript, or null when nothing clear was heard.
export async function transcribe(uri: string, lang: string): Promise<string | null> {
  const audio = await new File(uri).base64();
  try {
    const r = await api('/api/stt', { method: 'POST', body: JSON.stringify({ audio, mime: 'audio/mp4', languages: [lang, 'en'] }) });
    return typeof r.text === 'string' && r.text.trim() ? r.text.trim() : null;
  } catch (e) {
    if (e instanceof ApiError && e.status < 500) return null;
    throw new SpeechUnavailable();
  }
}

let player: ReturnType<typeof createAudioPlayer> | null = null;
export function stopSpeaking() { player?.pause(); player?.remove(); player = null; Speech.stop(); }

// Server voice first (only the app's own lines are allowed there), then the phone's voice.
export async function speak(text: string, lang: string, slow = false): Promise<void> {
  stopSpeaking();
  try {
    const res = await fetch(API_URL + '/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, lang }) });
    if (!res.ok) throw new Error('tts ' + res.status);
    const bytes = new Uint8Array(await res.arrayBuffer());
    const file = new File(Paths.cache, 'reply-' + Date.now() + '.wav');
    file.create(); await file.write(bytes);
    player = createAudioPlayer(file.uri);
    if (slow) player.setPlaybackRate(0.8);
    await new Promise<void>(resolve => {
      const sub = player!.addListener('playbackStatusUpdate', s => { if (s.didJustFinish) { sub.remove(); resolve(); } });
      player!.play();
    });
  } catch {
    await new Promise<void>(resolve => Speech.speak(text, { language: LOCALES[lang] || 'en-IN', rate: slow ? 0.75 : 0.95, onDone: resolve, onStopped: resolve, onError: () => resolve() }));
  }
}
