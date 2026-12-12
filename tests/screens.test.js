import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { inviteLink, readInvite } from '../shared/invites.js';
import { SCREEN_LINES, screenText } from '../shared/screens.js';

const slots = s => (s.match(/\{\w+\}/g) ?? []).sort().join();
const scripts = ['Devanagari', 'Tamil', 'Bengali'];
const files = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(dir + '/' + e.name) : /\.tsx?$/.test(e.name) ? [dir + '/' + e.name] : []);
const sources = files('app/src').map(f => [f, readFileSync(f, 'utf8')]);

test('every screen line has Hindi, Tamil and Bengali, each only in its own script, with the same values', () => {
  for (const [en, lines] of Object.entries(SCREEN_LINES)) {
    assert.equal(lines.length, 3, en);
    lines.forEach((line, i) => {
      assert.match(line, new RegExp('\\p{Script=' + scripts[i] + '}', 'u'), en);
      for (const other of scripts.filter(s => s !== scripts[i])) assert.doesNotMatch(line, new RegExp('\\p{Script=' + other + '}', 'u'), en + ' -> ' + line);
      assert.equal(slots(line), slots(en), en);
    });
  }
});

test('text used on app screens is translated', () => {
  const missing = new Set();
  const patterns = [
    /\b(?:label|title|accessibilityLabel|placeholder|detail)="([^"]+)"/g,
    /<(?:Title|Body|Section|Notice)[^<>]*>([A-Z][^<>{}]+)</g,
    /\bL\('((?:[^'\\]|\\.)+)'/g,
    /set(?:Error|Message|Failed)\('([^']+)'\)/g
  ];
  for (const [file, text] of sources) for (const p of patterns) for (const m of text.matchAll(p)) {
    if (!Object.hasOwn(SCREEN_LINES, m[1]) && /[a-z]{2}/.test(m[1])) missing.add(file + ': ' + m[1]);
  }
  assert.deepEqual([...missing], []);
});

test('messages the server can show a person are translated', () => {
  const setup = /^(Bill provider |OTP provider |Payment provider |.*(not set up|not set|need a database|is too large|not valid JSON|No UPI link).*)$/; // for whoever runs the server
  const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(dir + '/' + e.name) : [dir + '/' + e.name]);
  const missing = walk('server').filter(f => f.endsWith('.js')).flatMap(f => [...readFileSync(f, 'utf8').matchAll(/HttpError\(\d+, '\w+', '([^']+)'/g)].map(m => m[1])).filter(x => !setup.test(x) && !Object.hasOwn(SCREEN_LINES, x));
  assert.deepEqual(missing, []);
});

test('no emoji on screens', () => {
  // The circle feed keeps two as server keys and draws icons instead.
  for (const [file, text] of sources) if (!file.includes('[circleId]')) assert.doesNotMatch(text, /[\u{1F300}-\u{1FAFF}☀-➿⬀-⯿]/u, file);
});

test('screenText fills values and leaves names alone', () => {
  assert.equal(screenText('en', 'Due {date}', { date: '5 Dec' }), 'Due 5 Dec');
  assert.ok(screenText('hi', 'Due {date}', { date: '5' }).includes('5'));
  assert.equal(screenText('ta', 'Kamala'), 'Kamala');
});

test('scanning reads only BolPay invites, never payment codes or websites', () => {
  const token = 'AbC_-123AbC_-123AbC_-123';
  for (const kind of ['family', 'circle']) assert.deepEqual(readInvite(inviteLink(kind, token)), { kind, token });
  for (const other of ['upi://pay?pa=someone@okbank&am=500', 'https://example.com/family/' + token, 'bolpay://pay/' + token, 'bolpay://family/short', 'bolpay://circle/' + token + '?x=1', '', null]) assert.equal(readInvite(other), null);
});

test('native parts added after the first APK are loaded only when the phone has them', () => {
  for (const [file, text] of sources) for (const name of ['expo-camera', 'expo-speech-recognition']) assert.doesNotMatch(text, new RegExp("(^|\\n)import (?!type)[^\\n]*from '" + name + "'"), file);
});
