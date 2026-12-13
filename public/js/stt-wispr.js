import { synonyms } from '../../shared/nlu.js';
import { BILLERS } from '../../shared/billers.js';
const vocabulary = [...new Set([...Object.values(synonyms).flat().filter(w => /^[a-z ]+$/.test(w)), ...Object.values(BILLERS).map(b => b.name), 'BolPay','UPI','recharge'])];
const Audio = window.AudioContext || window.webkitAudioContext;
export const available = Boolean(Audio && navigator.mediaDevices?.getUserMedia);
let streamPromise, audio, workletReady, active;
const workletCode = `class BolPayCapture extends AudioWorkletProcessor {
  process(inputs) {
    const frame = inputs[0]?.[0];
    if (frame) this.port.postMessage(frame.slice());
    return true;
  }
}
registerProcessor('bolpay-capture', BolPayCapture);`;
async function prepare() {
  audio ||= new Audio();
  await audio.resume();
  streamPromise ||= navigator.mediaDevices.getUserMedia({ audio:{ echoCancellation:true, noiseSuppression:true, channelCount:1 } }).catch(err => { streamPromise = null; throw err; });
  const stream = await streamPromise;
  if (!workletReady) workletReady = (async () => {
    if (!audio.audioWorklet) return false;
    const url = URL.createObjectURL(new Blob([workletCode], { type:'text/javascript' }));
    try { await audio.audioWorklet.addModule(url); return true; }
    catch { return false; } finally { URL.revokeObjectURL(url); }
  })();
  return { stream, worklet:await workletReady };
}

function record(stream, worklet, signal, onLevel) {
  return new Promise((resolve, reject) => {
    const source = audio.createMediaStreamSource(stream);
    const processor = worklet ? new AudioWorkletNode(audio, 'bolpay-capture') : audio.createScriptProcessor(4096, 1, 1);
    const mute = audio.createGain();
    mute.gain.value = 0;
    const frames = [];
    let elapsed = 0, floorSum = 0, floorFrames = 0, voiced = 0, silence = 0, finished = false;
    const timer = setTimeout(() => finish(null), 6000);
    const hardStop = setTimeout(() => finish(voiced >= 0.3 ? frames : null), 16000);
    const abort = () => finish(null);
    function finish(result) {
      if (finished) return;
      finished = true;
      clearTimeout(timer); clearTimeout(hardStop);
      signal.removeEventListener('abort', abort);
      if (worklet) { processor.port.onmessage = null; processor.port.close(); }
      else processor.onaudioprocess = null;
      source.disconnect(); processor.disconnect(); mute.disconnect();
      onLevel(0);
      resolve(result);
    }
    let speechStart = null;
    function frame(samples) {
      if (finished) return;
      const duration = samples.length / audio.sampleRate;
      elapsed += duration;
      let energy = 0;
      for (const sample of samples) energy += sample * sample;
      const rms = Math.sqrt(energy / samples.length);
      onLevel(Math.min(1, rms * 6));
      frames.push(samples);
      if (elapsed <= 0.3) { floorSum += rms; floorFrames++; return; }
      if (rms > Math.max(0.015, 3 * floorSum / Math.max(floorFrames,1))) {
        if (speechStart === null) { speechStart = elapsed; clearTimeout(timer); }
        voiced += duration; silence = 0;
      } else silence += duration;
      if (speechStart !== null && (silence >= 1.2 || elapsed - speechStart >= 10)) finish(voiced >= 0.3 ? frames : null);
    }
    signal.addEventListener('abort', abort, { once:true });
    if (signal.aborted) return abort();
    try {
      if (worklet) processor.port.onmessage = e => frame(e.data);
      else processor.onaudioprocess = e => frame(e.inputBuffer.getChannelData(0).slice());
      source.connect(processor).connect(mute).connect(audio.destination);
    } catch (error) { reject(error); finish(null); }
  });
}

// Average each input interval before quantizing it into little-endian PCM.
export function encodeWav(frames, sampleRate) {
  const samples = new Float32Array(frames.reduce((n,f) => n + f.length, 0));
  let offset = 0;
  for (const frame of frames) { samples.set(frame,offset); offset += frame.length; }
  const ratio = sampleRate / 16000;
  const count = Math.floor(samples.length / ratio);
  const bytes = new Uint8Array(44 + count * 2);
  const view = new DataView(bytes.buffer);
  const ascii = (at,s) => bytes.set(Array.from(s, c => c.charCodeAt(0)), at);
  ascii(0,'RIFF'); view.setUint32(4, bytes.length-8, true); ascii(8,'WAVE'); ascii(12,'fmt ');
  view.setUint32(16,16,true); view.setUint16(20,1,true); view.setUint16(22,1,true);
  view.setUint32(24,16000,true); view.setUint32(28,32000,true); view.setUint16(32,2,true); view.setUint16(34,16,true);
  ascii(36,'data'); view.setUint32(40,count*2,true);
  for (let i=0; i<count; i++) {
    const start = Math.floor(i * ratio), end = Math.max(start+1,Math.floor((i+1)*ratio));
    let sum = 0;
    for (let j=start; j<end; j++) sum += samples[j];
    const value = Math.max(-1,Math.min(1,sum/(end-start)));
    view.setInt16(44+i*2, value * (value < 0 ? 32768 : 32767), true);
  }
  let binary = '';
  for (let i=0; i<bytes.length; i+=8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(binary);
}
export function stop() { active?.abort(); }
export async function listen({ lang, state, onLevel = () => {}, onThinking = () => {} }) {
  stop();
  const controller = new AbortController();
  active = controller;
  try {
    const { stream, worklet } = await prepare();
    if (controller.signal.aborted) return { ok:false, reason:'stopped' };
    const frames = await record(stream, worklet, controller.signal, onLevel);
    if (!frames) return { ok:false, reason:controller.signal.aborted ? 'stopped' : 'no_speech' };
    onThinking();
    const body = { audio:encodeWav(frames,audio.sampleRate), languages:state === 'LANG_SELECT' ? ['hi','kn','ta','te','ml','mr','bn','en'] : [...new Set([lang,'en'])] };
    if (state !== 'ASK_PIN') body.dictionary = vocabulary;
    const response = await fetch('/api/stt', { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(body), signal:controller.signal });
    if (!response.ok) return { ok:false, reason:'network', limited:[401,429].includes(response.status) };
    const data = await response.json();
    return data.text?.trim() ? { ok:true, text:data.text.trim(), confidence:null, detectedLang:data.detectedLanguage, engine:data.engine } : { ok:false, reason:'no_speech' };
  } catch (error) {
    return { ok:false, reason:controller.signal.aborted ? 'stopped' : error.name === 'NotAllowedError' ? 'not_allowed' : 'error' };
  } finally { if (active === controller) active = null; }
}
window.addEventListener('pagehide', () => {
  stop();
  streamPromise?.then(stream => stream.getTracks().forEach(track => track.stop())).catch(() => {});
  streamPromise = null;
});
