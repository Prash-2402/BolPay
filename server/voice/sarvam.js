// Sarvam AI speech to text (saaras:v4) and text to speech (bulbul), from docs.sarvam.ai as read on 2026-12-12.
// Never logs audio, text or the key. send(url, options) makes the call; the server passes one that counts daily use.
const BASE = 'https://api.sarvam.ai';
const CODES = { hi: 'hi-IN', ta: 'ta-IN', bn: 'bn-IN', kn: 'kn-IN', ml: 'ml-IN', mr: 'mr-IN', te: 'te-IN', en: 'en-IN' };

export function createSarvam({ key, send, model = 'bulbul:v3', speaker = '' }) {
  const headers = { 'api-subscription-key': key };
  return {
    // "transcribe" mode writes numbers as digits, which is what shared/nlu.js reads most reliably.
    async ask({ audio, mime, languages, dictionary }, signal) {
      const form = new FormData();
      const mp4 = mime === 'audio/mp4';
      form.append('file', new Blob([Buffer.from(audio, 'base64')], { type: mp4 ? 'audio/mp4' : 'audio/wav' }), mp4 ? 'speech.m4a' : 'speech.wav');
      form.append('model', 'saaras:v4');
      form.append('mode', 'transcribe');
      // One chosen language (plus English) is a useful hint; a longer list means the app does not know yet.
      form.append('language_code', languages.length && languages.length <= 2 ? CODES[languages[0]] ?? 'unknown' : 'unknown');
      const terms = dictionary.filter(word => word.length <= 64).slice(0, 50);
      if (terms.length) form.append('keyterms', JSON.stringify(terms));
      const out = await send(BASE + '/speech-to-text', { method: 'POST', headers, body: form, signal });
      return { text: typeof out.transcript === 'string' ? out.transcript.trim() : '', detectedLanguage: String(out.language_code ?? '').split('-')[0] || null };
    },
    // Returns one WAV file.
    // chosen: a voice from shared/voices.js, already checked to belong to this language.
    async speak(text, lang, signal, chosen) {
      const body = { text, language_code: CODES[lang], model: chosen?.model ?? model, pace: 0.9, output_audio_codec: 'wav', ...(chosen ? { speaker: chosen.speaker } : speaker ? { speaker } : {}) };
      const out = await send(BASE + '/text-to-speech', { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });
      if (!Array.isArray(out.audios) || out.audios.length !== 1) throw new Error('unexpected audio');
      return Buffer.from(out.audios[0], 'base64');
    }
  };
}

// Puts the preferred engine first and keeps the rest as backups. An unknown name changes nothing.
export function preferred(engines, name) {
  return [...engines].sort((a, b) => Number(b.name === name) - Number(a.name === name));
}
