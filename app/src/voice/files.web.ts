// In a browser: recordings become 16 kHz WAV, which the server takes, and sounds are kept until the page is closed.
const sounds = new Map<string, string>();
export const savedSound = (name: string): string | null => sounds.get(name) ?? null;
export async function saveSound(name: string, bytes: Uint8Array, mime: string): Promise<string> {
  const url = URL.createObjectURL(new Blob([bytes as any], { type: mime }));
  sounds.set(name, url);
  return url;
}

const RATE = 16000;
export async function readRecording(uri: string): Promise<{ data: string; mime: string }> {
  const raw = await (await fetch(uri)).arrayBuffer(), context = new AudioContext();
  let sound: AudioBuffer;
  try { sound = await context.decodeAudioData(raw); } finally { context.close(); }
  // The browser mixes to one channel and changes the rate properly.
  const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(sound.duration * RATE)), RATE), source = offline.createBufferSource();
  source.buffer = sound; source.connect(offline.destination); source.start();
  const samples = (await offline.startRendering()).getChannelData(0);
  const bytes = new Uint8Array(44 + samples.length * 2), view = new DataView(bytes.buffer);
  const text = (at: number, s: string) => { for (let i = 0; i < s.length; i++) bytes[at + i] = s.charCodeAt(i); };
  text(0, 'RIFF'); view.setUint32(4, bytes.length - 8, true); text(8, 'WAVE'); text(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) { const v = Math.max(-1, Math.min(1, samples[i])); view.setInt16(44 + i * 2, v * (v < 0 ? 32768 : 32767), true); }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return { data: btoa(binary), mime: 'audio/wav' };
}
