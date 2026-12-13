// Finds a saved person in what was said, in any of the eight languages: "Ram", "राम को", "ರಾಮ್‌ಗೆ" and "రాముకి" are all Ram.
// It only picks who to ask about; the name and amount are always read back and need a yes.
import { tokens } from './nlu.js';

// Indian scripts are laid out alike in Unicode, so one table of consonants, by position in the block, covers all of them.
const SOUNDS = { 0x15: 'k', 0x16: 'k', 0x17: 'g', 0x18: 'g', 0x1a: 'c', 0x1b: 'c', 0x1c: 'j', 0x1d: 'j', 0x1f: 't', 0x20: 't', 0x21: 'd', 0x22: 'd', 0x23: 'n', 0x24: 't', 0x25: 't', 0x26: 'd', 0x27: 'd', 0x28: 'n', 0x29: 'n',
  0x2a: 'p', 0x2b: 'p', 0x2c: 'b', 0x2d: 'b', 0x2e: 'm', 0x2f: 'y', 0x30: 'r', 0x31: 'r', 0x32: 'l', 0x33: 'l', 0x34: 'l', 0x35: 'v', 0x36: 's', 0x37: 's', 0x38: 's', 0x39: 'h', 0x02: 'n' };
const LATIN = { q: 'k', c: 'c', w: 'v', z: 'j', f: 'p', x: 'ks' };
// Vowels are left out, because they are written so differently: Ravi and रवि are both "rv".
function sound(word) {
  let out = '';
  for (const ch of word.normalize('NFD').replace(/ph/g, 'p').replace(/([kgcjtdbs])h/g, '$1')) {
    const code = ch.codePointAt(0);
    const s = code >= 0x900 && code <= 0xd7f ? SOUNDS[code & 0x7f] : /[a-z]/.test(ch) && !/[aeiou]/.test(ch) ? LATIN[ch] ?? ch : '';
    if (s && !out.endsWith(s)) out += s;
  }
  return out;
}
const isLatin = word => /^[a-z]/.test(word);
// Same letters first. Then by sound, but only between two scripts, where an ending such as "to" may be joined on.
function same(name, said) {
  if (name === said) return true;
  if (isLatin(name) === isLatin(said)) return !isLatin(name) && [...name].length > 2 && said.startsWith(name.replace(/[्্்్್്]$/u, ''));
  const a = sound(name), b = sound(said);
  return a.length > 1 && (a === b || (!isLatin(said) && b.startsWith(a) && b.length <= a.length + 2));
}
// people: anything with a name. The first spoken guess that fits wins.
export function findPerson(people, texts, nameOf = p => p.name) {
  for (const text of texts) {
    const words = tokens(text ?? '');
    const found = (people ?? []).find(p => tokens(nameOf(p) ?? '').some(n => [...n].length > 1 && words.some(w => same(n, w))));
    if (found) return found;
  }
  return undefined;
}
