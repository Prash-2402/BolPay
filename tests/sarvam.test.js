import test from 'node:test';
import assert from 'node:assert/strict';
import { createSarvam, preferred } from '../server/voice/sarvam.js';

const wav = Buffer.from('RIFFxxxxWAVE').toString('base64');
function fake(reply) { const calls = []; return { calls, sarvam: createSarvam({ key: 'k', send: async (url, o) => { calls.push([url, o]); return reply; } }) }; }

test('listening sends the phone recording with its language and reads the transcript', async () => {
  const { calls, sarvam } = fake({ transcript: ' बिजली का बिल ', language_code: 'hi-IN' });
  assert.deepEqual(await sarvam.ask({ audio: wav, mime: 'audio/mp4', languages: ['hi', 'en'], dictionary: ['BolPay', 'x'.repeat(65)] }), { text: 'बिजली का बिल', detectedLanguage: 'hi' });
  const [url, { headers, body }] = calls[0];
  assert.equal(url, 'https://api.sarvam.ai/speech-to-text');
  assert.equal(headers['api-subscription-key'], 'k');
  assert.equal(body.get('file').name, 'speech.m4a');
  assert.equal(body.get('language_code'), 'hi-IN');
  assert.equal(body.get('keyterms'), '["BolPay"]');
});

test('an unknown language is detected, and a missing transcript is empty', async () => {
  const { calls, sarvam } = fake({});
  assert.deepEqual(await sarvam.ask({ audio: wav, mime: 'audio/wav', languages: ['hi', 'ta', 'bn'], dictionary: [] }), { text: '', detectedLanguage: null });
  assert.equal(calls[0][1].body.get('language_code'), 'unknown');
});

test('speaking returns one WAV and refuses anything else', async () => {
  const { calls, sarvam } = fake({ audios: [wav] });
  assert.equal((await sarvam.speak('வணக்கம்', 'ta')).toString('latin1', 0, 4), 'RIFF');
  assert.equal(JSON.parse(calls[0][1].body).language_code, 'ta-IN');
  await assert.rejects(fake({ audios: [] }).sarvam.speak('x', 'hi'));
});

test('the preferred engine goes first and the others stay as backups', () => {
  const names = (n) => preferred([{ name: 'sarvam' }, { name: 'gemini' }, { name: 'wispr' }], n).map(e => e.name).join();
  assert.equal(names('gemini'), 'gemini,sarvam,wispr');
  assert.equal(names('device'), 'sarvam,gemini,wispr');
  assert.equal(names(undefined), 'sarvam,gemini,wispr');
});
