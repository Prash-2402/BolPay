// "Pay my grocery shop 200": finds which saved shop a sentence names. It only picks the shop and reads an amount;
// the shop's own screen then shows the real name, masked UPI ID and amount and waits for a yes. Nothing is paid here.
import { tokens, parseAmount, detectIntent } from './nlu.js';

// Words that are in almost every shop's nickname, so they cannot tell shops apart on their own.
const COMMON = new Set(`shop store stores dukan dukaan wala wale wali my mera meri mere the kadai kadaiyil kada dokan dokane
  दुकान वाला वाले वाली मेरा मेरी मेरे கடை கடைக்கு দোকান দোকানে আমার`.split(/\s+/));
const PAY = /^(?:pay|paise|paisa|bhej|de|do|dena|dedo|send|kattu|kodu|anuppu|dao|dite|pathao|पैस|भेज|दे|दो|चुका|கட்டு|கொடு|அனுப்பு|பணம்|দাও|দিন|পাঠা|টাকা)/u;

const words = text => tokens(text).filter(w => !COMMON.has(w));

// Returns the shops the sentence names (best first), or [] when it is not about paying a saved shop.
export function matchShops(text, shops) {
  const said = tokens(text);
  if (!said.some(w => PAY.test(w)) || detectIntent(text)) return [];
  const heard = new Set(words(text));
  const scored = (shops || []).map(s => {
    const name = words(s.nickname);
    const hits = name.filter(w => w.length >= 3 && heard.has(w)).length;
    return { s, score: name.length && hits === name.length ? 2 : hits ? 1 : 0 };
  }).filter(x => x.score);
  const best = Math.max(0, ...scored.map(x => x.score));
  return scored.filter(x => x.score === best).map(x => x.s);
}

// The amount said with it, in paise, or null.
export function shopAmountPaise(text) {
  const rupees = parseAmount(text);
  return rupees && rupees > 0 ? Math.round(rupees * 100) : null;
}
