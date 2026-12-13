// Spoken commands in eight languages, and what must never be taken for one. Amounts as each language writes them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { findPerson } from '../shared/names.js';
import { COMMAND_NAMES, TASKS, detectCommandFor, detectOperator } from '../shared/commands.js';
import { detectIntent, detectLanguageName, detectScript, detectYesNo, looksMarathi, parseAmount } from '../shared/nlu.js';
import { amountInWords, localDigits, plainDigits, rupeesIn } from '../shared/regional.js';
import { VOICES, readChoices, voiceFor, writeChoice } from '../shared/voices.js';
import { initial, step, lineText } from '../shared/dialogue.js';

const go = (lang, text) => detectCommandFor(text, lang)?.go ?? null;

test('places open by voice in every language', () => {
  for (const [lang, text, want] of [
    ['en', 'open my family', 'family'], ['en', 'show my payments', 'history'], ['en', 'settings', 'settings'], ['en', 'read my messages', 'circle'], ['en', 'show my bills', 'bills'], ['en', "today's question", 'quiz'],
    ['hi', 'मेरा परिवार दिखाओ', 'family'], ['hi', 'सेटिंग खोलो', 'settings'], ['hi', 'मैसेज पढ़ो', 'circle'], ['kn', 'ಕುಟುಂಬ ತೋರಿಸಿ', 'family'], ['kn', 'ಸೆಟ್ಟಿಂಗ್ಸ್ ತೆರೆಯಿರಿ', 'settings'], ['kn', 'ರಸೀದಿ ತೋರಿಸಿ', 'history'],
    ['ta', 'குடும்பம் காட்டு', 'family'], ['ta', 'ரசீது காட்டு', 'history'], ['bn', 'পরিবার দেখাও', 'family'], ['ml', 'കുടുംബം കാണിക്കൂ', 'family'], ['mr', 'कुटुंब दाखवा', 'family'], ['te', 'కుటుంబం చూపించు', 'family'],
    ['en', 'scan', 'scan'], ['te', 'స్కాన్ చేయి', 'scan'], ['ml', 'സ്കാൻ ചെയ്യൂ', 'scan'], ['kn', 'ಹಣ ಪಡೆಯಬೇಕು', 'receive']
  ]) assert.equal(go(lang, text), want, lang + ': ' + text);
  for (const name of ['family', 'circle', 'history', 'scan', 'receive', 'send', 'recharge', 'none']) assert.ok(COMMAND_NAMES.includes(name));
});

test('commands carry their details', () => {
  assert.deepEqual(detectCommandFor('recharge Jio 199', 'en'), { go: 'recharge', operator: 'jio', amount: 199 });
  assert.equal(detectCommandFor('जियो का 299 का रिचार्ज', 'hi').amount, 299);
  const send = detectCommandFor('send 500 rupees to Ravi', 'en');
  assert.equal(send.go, 'send'); assert.equal(send.amount, 500); assert.ok(send.words.includes('ravi'));
  assert.equal(detectOperator('एयरटेल'), 'airtel'); assert.equal(detectOperator('ಜಿಯೋ'), 'jio'); assert.equal(detectOperator('visit'), null);
  assert.equal(detectCommandFor('stop all payments', 'en').do, 'stopPayments'); assert.equal(detectCommandFor('सभी भुगतान रोको', 'hi').do, 'stopPayments');
  assert.equal(detectCommandFor('make the text bigger', 'en').do, 'bigger'); assert.equal(detectCommandFor('go back', 'en').do, 'back');
  assert.deepEqual(detectCommandFor('Telugu', 'en'), { do: 'language', lang: 'te' });
});

test('answers, bills and ordinary sentences are not commands', () => {
  for (const [lang, text] of [['en', 'yes'], ['en', 'yes pay it'], ['en', 'no'], ['en', 'not now'], ['en', 'my family will pay it tomorrow'], ['en', 'electricity bill'], ['en', 'pay the gas bill'], ['en', ''],
    ['hi', 'हाँ भर दो'], ['hi', 'बिजली का बिल'], ['hi', 'मेरा बेटा भर देगा'], ['kn', 'ಹೌದು ಕಟ್ಟಿ'], ['kn', 'ಬೇಡ'], ['ta', 'சரி கட்டுங்க'], ['te', 'అవును'], ['ml', 'അതെ'], ['mr', 'हो भरा']]) assert.equal(detectCommandFor(text, lang), null, lang + ': ' + text);
});

test('Telugu, Malayalam and Marathi: bills, yes, no and doubt', () => {
  for (const [lang, rows] of Object.entries({
    te: [['కరెంట్ బిల్లు కట్టాలి', 'electricity'], ['గ్యాస్ బిల్లు', 'gas'], ['మొబైల్ రీఛార్జ్', 'mobile']], ml: [['കറന്റ് ബിൽ അടയ്ക്കണം', 'electricity'], ['വെള്ളത്തിന്റെ ബിൽ', 'water'], ['ഗ്യാസ് ബിൽ', 'gas']], mr: [['वीज बिल भरायचं आहे', 'electricity'], ['पाणी बिल', 'water'], ['गॅस बिल', 'gas']]
  })) for (const [text, want] of rows) assert.equal(detectIntent(text), want, lang + ': ' + text);
  for (const [lang, text, want] of [
    ['te', 'అవును', 'yes'], ['te', 'సరే కట్టండి', 'yes'], ['te', 'వద్దు', 'no'], ['te', 'కట్టకండి', 'no'], ['te', 'తర్వాత', 'no'], ['te', 'ఎంత', null], ['te', 'మా అబ్బాయి కడతాడు', null],
    ['ml', 'അതെ', 'yes'], ['ml', 'ശരി അടയ്ക്കൂ', 'yes'], ['ml', 'വേണ്ട', 'no'], ['ml', 'അടയ്ക്കരുത്', 'no'], ['ml', 'പിന്നെ', 'no'], ['ml', 'എത്ര', null], ['ml', 'ശരി മകൻ അടയ്ക്കും', null],
    ['mr', 'हो', 'yes'], ['mr', 'होय भरा', 'yes'], ['mr', 'नको', 'no'], ['mr', 'नंतर', 'no'], ['mr', 'किती', null], ['mr', 'हो पण जास्त आहे', null], ['hi', 'मैंने भरा', null]
  ]) assert.equal(detectYesNo(text, lang), want, lang + ': ' + text);
  assert.equal(detectScript('కరెంట్'), 'te'); assert.equal(detectScript('കറന്റ്'), 'ml'); assert.equal(detectLanguageName('मराठी'), 'mr'); assert.ok(looksMarathi('मला वीज बिल भरायचं आहे')); assert.ok(!looksMarathi('मुझे बिजली का बिल भरना है'));
  for (const [text, want] of [['ఐదు వందలు', 500], ['అరవై', 60], ['അഞ്ഞൂറ്', 500], ['पाचशे रुपये', 500], ['एकशे नव्व्याण्णव', 199], ['౫౦౦', 500], ['൫൦൦', 500]]) assert.equal(parseAmount(text), want, text);
});

test('each new language can pay a bill by talking, and refuse', () => {
  const words = { te: ['కరెంట్ బిల్లు', 'అవును', 'అవును కట్టండి', 'వద్దు'], ml: ['കറന്റ് ബിൽ', 'അതെ', 'അതെ അടയ്ക്കൂ', 'വേണ്ട'], mr: ['वीज बिल', 'हो', 'हो भरा', 'नको'] };
  const bill = { type: 'bill', bill: { name: 'Demo', amount: 840, lastMonthAmount: 790, due: '2026-12-20' } };
  for (const [lang, [ask, right, pay, no]] of Object.entries(words)) {
    let r = step(initial(lang), { type: 'heard', text: ask }); r = step(r.ctx, { type: 'heard', text: right });
    assert.equal(r.ctx.state, 'FETCHING', lang); assert.equal(r.ctx.lang, lang);
    const asked = step(r.ctx, bill);
    assert.ok(lineText(lang, asked.say[0]).includes('840'), lang);
    const orders = x => x.effects.filter(e => e.type === 'createOrder').length;
    assert.equal(orders(step(asked.ctx, { type: 'heard', text: pay })), 1, lang + ' yes'); assert.equal(orders(step(asked.ctx, { type: 'heard', text: no })), 0, lang + ' no');
  }
});

test('amounts in each language, and back to plain digits', () => {
  assert.equal(rupeesIn('kn', 84000), '₹೮೪೦'); assert.equal(rupeesIn('en', 84000), '₹840'); assert.equal(rupeesIn('kn', 84000, false), '₹840');
  for (const lang of ['hi', 'mr', 'bn', 'ta', 'te', 'kn', 'ml']) assert.equal(plainDigits(localDigits(lang, '1,234.50')), '1,234.50', lang);
  assert.equal(amountInWords('en', 84000), 'eight hundred forty rupees'); assert.equal(amountInWords('kn', 84000), 'ಎಂಟುನೂರ ನಲವತ್ತು ರೂಪಾಯಿ'); assert.equal(amountInWords('hi', 19900), 'एक सौ निन्यानवे रुपये'); assert.equal(amountInWords('mr', 19900), 'एकशे नव्व्याण्णव रुपये');
  assert.equal(amountInWords('kn', 84050), null); assert.equal(amountInWords('en', 0), null);
  for (const lang of ['en', 'hi', 'mr', 'bn', 'ta', 'te', 'kn', 'ml']) for (let n = 1; n < 100; n++) assert.ok(amountInWords(lang, n * 100) && !/undefined|null/.test(amountInWords(lang, n * 100)), lang + ' ' + n);
});

test('a voice never belongs to another language', () => {
  assert.equal(voiceFor('kn', 'ritu_hi_customer_warm').id, VOICES.kn[0].id); assert.equal(voiceFor('kn', 'chetan_kn_conversation').name, 'Chetan');
  for (const [lang, list] of Object.entries(VOICES)) { assert.ok(list.length >= 2, lang); assert.equal(new Set(list.map(v => v.speaker)).size, list.length, lang); }
  const saved = writeChoice(writeChoice('', 'kn', 'phone:kn-in-x-knf'), 'hi', 'rahul_hi_conversational');
  assert.deepEqual(readChoices(saved), { kn: 'phone:kn-in-x-knf', hi: 'rahul_hi_conversational' });
});

test('a saved person is found in any language, and nobody is guessed', () => {
  const family = [{ name: 'Ram' }, { name: 'Sunita Devi' }, { name: 'Ravi' }];
  for (const [text, want] of [['send 500 to Ram', 'Ram'], ['राम को 500 भेजो', 'Ram'], ['रामको पैसे भेजो', 'Ram'], ['ರಾಮ್ ಗೆ 500 ಕಳುಹಿಸಿ', 'Ram'], ['ರಾಮನಿಗೆ ಹಣ ಕಳುಹಿಸಿ', 'Ram'], ['ராமுக்கு பணம் அனுப்பு', 'Ram'], ['রামকে টাকা পাঠাও', 'Ram'], ['రాముకి డబ్బు పంపు', 'Ram'], ['റാമിന് പണം അയക്കൂ', 'Ram'],
    ['रवि को भेजो', 'Ravi'], ['सुनीता को 200 भेजो', 'Sunita Devi'], ['send money', undefined], ['send 500 rupees from my account', undefined], ['Raju', undefined], ['', undefined], ['मुझे पैसे भेजो', undefined]]) assert.equal(findPerson(family, [text])?.name, want, text);
  assert.equal(findPerson([{ name: 'राम' }], ['send 500 to ram'])?.name, 'राम');
  assert.equal(findPerson([{ name: null }], ['ram']), undefined);
});

test('"send to Ram" opens sending without the word money, and other things sent do not', () => {
  for (const text of ['send to Ram', 'I want to send funds to Ram', 'I want to send finder to Ram', 'send 500 to Ram']) assert.equal(detectCommandFor(text, 'en')?.go, 'send', text);
  assert.equal(detectCommandFor('राम को भेजो', 'hi')?.go, 'send');
  for (const text of ['send a message to my circle', 'send voice note', 'send the invite code']) assert.notEqual(detectCommandFor(text, 'en')?.go, 'send', text);
});

test('"I was scammed" stops payments from any screen, in every language', () => {
  for (const [lang, text] of [['en', 'I was scammed'], ['en', 'someone cheated me, open my family'], ['hi', 'मेरे साथ धोखा हुआ'], ['ta', 'என்னை ஏமாற்றிவிட்டார்கள்'], ['bn', 'আমি ঠকে গেছি প্রতারণা'], ['kn', 'ನನಗೆ ಮೋಸ ಆಗಿದೆ'], ['ml', 'എന്നെ പറ്റിച്ചു തട്ടിപ്പ്'], ['mr', 'माझी फसवणूक झाली'], ['te', 'నన్ను మోసం చేశారు']])
    assert.deepEqual(detectCommandFor(text, lang), { do: 'scam' }, text);
  assert.notEqual(detectCommandFor('pay the mosambi juice shop', 'en')?.do, 'scam');
});

test('saving a shop by voice opens the shop scanner, not the one for paying', () => {
  for (const [lang, text] of [['en', 'scan and save the shop'], ['en', 'save a shop'], ['en', 'add a new shop'], ['hi', 'दुकान सेव करो'], ['kn', 'ಅಂಗಡಿ ಉಳಿಸಿ']]) assert.equal(detectCommandFor(text, lang)?.go, 'add_shop', text);
  assert.equal(detectCommandFor('open shops', 'en')?.go, 'shops'); assert.equal(detectCommandFor('scan the shop code', 'en')?.go, 'scan');
});

test('the AI can only choose tasks the app knows, and none of them is paying', () => {
  for (const name of COMMAND_NAMES) assert.ok(TASKS[name], name);
  for (const name of Object.keys(TASKS)) assert.doesNotMatch(name, /^(pay|approve|confirm|yes)$/);
  assert.equal(detectCommandFor('remind me to pay the electricity bill on the fifth', 'en')?.go, 'reminders');
  assert.equal(detectCommandFor('बिजली का बिल याद दिलाना', 'hi')?.go, 'reminders');
});
