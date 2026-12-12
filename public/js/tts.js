import { LOCALES, splitSpeech } from '../../shared/strings.js';
const synth = window.speechSynthesis;
let voices = [];
let finish;
export let hasVoice = {};
function refresh() {
  voices = synth?.getVoices() || [];
  hasVoice = Object.fromEntries(Object.keys(LOCALES).map(lang => [lang, voices.some(v => v.lang.toLowerCase().startsWith(lang))]));
  window.dispatchEvent(new Event('bolpayvoices'));
}
synth?.addEventListener('voiceschanged', refresh);
refresh();

// The natural cloud voice is used when the server has a Gemini key. Otherwise the browser speaks.
let cloud = false, cloudFailures = 0, cloudPausedUntil = 0, turn = 0, stopCloud;
const recordings = new Map();
export function setCloud(value) {
  cloud = value;
  cloudFailures = 0; cloudPausedUntil = 0;
  window.dispatchEvent(new Event('bolpayvoices'));
}
const cloudReady = () => cloud && Date.now() >= cloudPausedUntil;
export const canSpeak = lang => cloudReady() || Boolean(hasVoice[lang]);

export function stopSpeaking() {
  turn++;
  stopCloud?.();
  finish?.();
  synth?.cancel();
}

async function recordingFor(text, lang, signal) {
  const key = lang + '|' + text;
  if (recordings.has(key)) return recordings.get(key);
  const response = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, lang }),
    signal
  });
  if ([401, 429].includes(response.status)) cloudFailures = 1; // a limit: switch to the browser voice now
  if (!response.ok) throw new Error('voice unavailable');
  const url = URL.createObjectURL(await response.blob());
  recordings.set(key, url);
  if (recordings.size > 40) {
    const [oldest, oldUrl] = recordings.entries().next().value;
    recordings.delete(oldest);
    URL.revokeObjectURL(oldUrl);
  }
  return url;
}

// Resolves to false if the cloud voice could not be played, so the browser voice can take over.
async function speakFromCloud(text, lang, rate) {
  const controller = new AbortController();
  let stopped = false;
  stopCloud = () => { stopped = true; controller.abort(); };
  // Wait longer when this device has no voice of its own for the language.
  const timer = setTimeout(() => controller.abort(), hasVoice[lang] ? 6000 : 10000);
  try {
    const url = await recordingFor(text, lang, controller.signal);
    clearTimeout(timer);
    if (stopped) return true;
    const audio = new Audio(url);
    audio.playbackRate = rate < 0.9 ? 0.8 : 1;
    await new Promise((resolve, reject) => {
      const limit = setTimeout(() => { audio.pause(); resolve(); }, 45000);
      const end = () => { clearTimeout(limit); resolve(); };
      stopCloud = () => { stopped = true; audio.pause(); end(); };
      audio.onended = end;
      audio.onerror = () => { clearTimeout(limit); reject(new Error('playback failed')); };
      audio.play().catch(error => {
        clearTimeout(limit);
        if (stopped) resolve(); else reject(error);
      });
    });
    cloudFailures = 0;
    return true;
  } catch {
    if (stopped) return true;
    // Use the browser voice for a minute, then try again. Failures such as rate limits are often brief.
    if (++cloudFailures >= 2) {
      cloudFailures = 0;
      cloudPausedUntil = Date.now() + 60000;
      const update = () => window.dispatchEvent(new Event('bolpayvoices'));
      update(); setTimeout(update, 60100);
    }
    return false;
  } finally { clearTimeout(timer); }
}

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

// Speaks one short part and waits until the browser has really finished it. Resolves to false if it
// never started. Nothing is cut off by a guess at how long the text should take.
function speakPart(text, lang, rate) {
  return new Promise(resolve => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = LOCALES[lang];
    // Prefer the Indian accent where there is one, such as en-IN.
    const all = voices.filter(v => v.lang.toLowerCase().startsWith(lang));
    const local = all.filter(v => v.lang.replace('_','-').toLowerCase() === LOCALES[lang].toLowerCase());
    const matches = local.length ? local : all;
    // Prefer the most natural installed voice: Edge "Natural" voices, then Google's.
    utterance.voice = matches.find(v => /natural/i.test(v.name)) || matches.find(v => /google/i.test(v.name)) || matches[0] || null;
    utterance.rate = rate;
    utterance.pitch = 1;
    const began = Date.now();
    let started = false, quietChecks = 0;
    const done = () => {
      clearInterval(watch);
      utterance.onstart = utterance.onend = utterance.onerror = null;
      finish = null;
      resolve(started);
    };
    // Chrome sometimes never reports the end, so also check whether it is still speaking.
    const watch = setInterval(() => {
      const waited = Date.now() - began;
      if (synth.speaking && started) quietChecks = 0;
      else if (started) quietChecks++;
      // The 60-second limit is only a last resort against a stuck browser. Parts are far shorter.
      if (quietChecks >= 3 || (!started && waited > 8000) || waited > 60000) { synth.cancel(); done(); }
    }, 500);
    // "finish" also holds on to the utterance. Chrome can drop its end event otherwise.
    finish = done;
    utterance.onstart = () => { started = true; };
    utterance.onend = () => { started = true; done(); };
    utterance.onerror = done;
    try { synth.speak(utterance); } catch { done(); }
  });
}

async function speakInBrowser(text, lang, rate, mine) {
  if (!synth || !window.SpeechSynthesisUtterance) return;
  // Chrome can lose the first words if speech starts in the same moment as a cancel.
  await pause(80);
  for (const part of splitSpeech(text)) {
    if (mine !== turn) return;
    // If one part cannot start, the rest will not either, so do not keep the user waiting.
    if (!await speakPart(part, lang, rate)) return;
  }
}

export async function speak(text, lang, rate = 0.95) {
  stopSpeaking();
  const mine = turn;
  if (cloudReady() && await speakFromCloud(text, lang, rate)) return;
  if (mine === turn) await speakInBrowser(text, lang, rate, mine);
}
