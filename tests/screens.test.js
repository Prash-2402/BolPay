import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { inviteLink, readInvite } from '../shared/invites.js';
import { QUIZ, quizOfDay } from '../shared/quiz.js';
import { createScope } from '../server/scope.js';
import { SCREEN_LINES, screenText } from '../shared/screens.js';

const slots = s => (s.match(/\{\w+\}/g) ?? []).sort().join();
const scripts = ['Devanagari', 'Tamil', 'Bengali', 'Kannada', 'Malayalam', 'Devanagari', 'Telugu']; // Marathi shares Hindi's script
const files = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(dir + '/' + e.name) : /\.tsx?$/.test(e.name) ? [dir + '/' + e.name] : []);
const sources = files('app/src').map(f => [f, readFileSync(f, 'utf8')]);

test('every screen line has all seven other languages, each only in its own script, with the same values', () => {
  for (const [en, lines] of Object.entries(SCREEN_LINES)) {
    assert.equal(lines.length, 7, en);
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
    /\b(?:label|title|lead|accessibilityLabel|placeholder|detail)="([^"]+)"/g,
    /<(?:Title|Body|Section|Notice)[^<>]*>([A-Z][^<>{}]+)</g,
    /\bL\('((?:[^'\\]|\\.)+)'/g,
    /set(?:Error|Message|Failed)\('([^']+)'\)/g,
    /\b(?:title|body): '((?:[^'\\]|\\.)+)'/g, // intro slides and legal page titles
    /^\s+\['([A-Z][^']+)', '[A-Z][^']+'\]/gm, /^\s+\['[A-Z][^']+', '([A-Z][^']+)'\]/gm // terms and privacy: heading, text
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
  for (const [file, text] of sources) for (const name of ['expo-camera', 'expo-speech-recognition', 'expo-blur']) assert.doesNotMatch(text, new RegExp("(^|\\n)import (?!type)[^\\n]*from '" + name + "'"), file);
});

test('daily question: eight languages in their own scripts, three different answers, changes at midnight in India', () => {
  const scope = createScope(), own = { hi: 'Devanagari', ta: 'Tamil', bn: 'Bengali', kn: 'Kannada', ml: 'Malayalam', mr: 'Devanagari', te: 'Telugu' };
  for (const entry of QUIZ) {
    assert.equal(entry.length, 4);
    for (const line of entry) {
      assert.equal(line.length, 8, line[0]);
      ['hi', 'ta', 'bn', 'kn', 'ml', 'mr', 'te'].forEach((lang, i) => {
        assert.match(line[i + 1], new RegExp('\\p{Script=' + own[lang] + '}', 'u'));
        for (const other of Object.values(own).filter(s => s !== own[lang])) assert.doesNotMatch(line[i + 1], new RegExp('\\p{Script=' + other + '}', 'u'));
        assert.ok(scope.maySpeak(lang, line[i + 1]), line[i + 1]);
      });
    }
    for (let i = 0; i < 8; i++) assert.equal(new Set(entry.slice(1).map(a => a[i])).size, 3, entry[0][i]);
  }
  const midnight = Date.UTC(2026, 11, 13, 18, 30);
  assert.notEqual(quizOfDay('en', midnight - 1000).question, quizOfDay('en', midnight).question);
  for (const lang of ['en', 'hi', 'ta', 'bn', 'kn', 'ml', 'mr', 'te']) { const q = quizOfDay(lang, midnight); assert.equal(q.options.length, 3); assert.ok(q.options.includes(q.answer)); }
});

test('text colours stand out enough from their backgrounds (WCAG 4.5:1)', () => {
  const theme = readFileSync('app/src/theme/index.ts', 'utf8');
  const colour = name => { const hex = new RegExp('\\b' + name + ": '#([0-9A-F]{6,8})'").exec(theme)[1]; return [0, 2, 4, 6].map(i => hex.length > i ? parseInt(hex.slice(i, i + 2), 16) : 255); };
  const light = rgb => rgb.slice(0, 3).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  const contrast = (front, back) => {
    const f = colour(front), b = colour(back), mixed = f.slice(0, 3).map((v, i) => v * f[3] / 255 + b[i] * (1 - f[3] / 255));
    const [hi, lo] = [light(mixed), light(b)].sort((x, y) => y - x);
    return (hi + .05) / (lo + .05);
  };
  for (const [front, back] of [['ink', 'ivory'], ['muted', 'ivory'], ['maroon', 'ivory'], ['cream', 'maroon'], ['creamSoft', 'maroon'], ['ink', 'cream'], ['muted', 'cream'], ['maroon', 'cream'], ['white', 'danger'], ['cream', 'ok']])
    assert.ok(contrast(front, back) >= 4.5, front + ' on ' + back + ' is ' + contrast(front, back).toFixed(2));
});

test('touch targets are at least 56 dp, and icon-only buttons have a name', () => {
  for (const [file, text] of sources) {
    for (const m of text.matchAll(/minHeight: (\d+)/g)) assert.ok(Number(m[1]) >= 56, file + ': ' + m[0]);
    for (const tag of text.match(/<Pressable\b[\s\S]*?(?:[^=]>)/g) ?? []) assert.match(tag, /accessibilityRole/, file + ': ' + tag.slice(0, 80));
  }
});

test('no translated word has English letters mixed into it', () => {
  const indian = '\\p{Script=Devanagari}\\p{Script=Tamil}\\p{Script=Bengali}\\p{Script=Kannada}\\p{Script=Malayalam}\\p{Script=Telugu}', mixed = new RegExp(`[${indian}][a-zA-Z]|[a-zA-Z][${indian}]`, 'u');
  for (const [en, lines] of Object.entries(SCREEN_LINES)) for (const line of lines) assert.doesNotMatch((line ?? '').replace(/\{\w+\}/g, ' ').replace(/BolPay|UPI|SMS|OTP|PIN|QR|BPL|ID|myScheme|Circle/g, ' '), mixed, en);
});
