// What a person wants to open or change, said in any of the eight languages. Commands only move around the app or carry
// details to a screen. Nothing here can approve a payment: every screen still asks for its own clear yes.
import { tokens, normalize, detectIntent, detectLanguageName, detectQrRequest, detectYesNo, chosenAmount, detectScam } from './nlu.js';

const starts = list => { const words = tokens(list); return new RegExp('^(?:' + words.join('|') + ')', 'u'); };
const SHOW = starts(`show open go see view read take dikha dikhao khol kholo le chalo दिखा खोल जाओ जाना चलो देख पढ़ सुना ತೋರಿಸ ತೆರೆ ಹೋಗ ನೋಡ ಓದ காட்ட திற போக செல் பார் படி দেখা দেখাও খোল যাও যাব পড়
  കാണി തുറ പോക വായി दाखव उघड वाच बघ చూపి చూపించ తెరు వెళ్ చదువ`);
const PLACES = {
  shops: starts('shop shops store stores dukan dukaan दुकान ಅಂಗಡಿ கடை দোকান കട దుకాణ షాప్'),
  news: starts('news headline samachar khabar समाचार खबर ख़बर बातम्या बातमी ಸುದ್ದಿ ವಾರ್ತೆ செய்திகள் খবর সংবাদ വാർത്ത వార్త'),
  pension: starts('pension penshan पेंशन पेन्शन वृद्धावस्था ಪಿಂಚಣಿ ಪೆನ್ಷನ್ ಮಾಸಾಶನ பென்ஷன் ஓய்வூதிய পেনশন পেনশান ভাতা പെൻഷൻ పెన్షన్ పింఛ'),
  complaints: starts('complain complaint shikayat शिकायत ದೂರು புகார் অভিযোগ പരാതി तक्रार ఫిర్యాదు'),
  limits: starts('limit limits सीमा लिमिट ಮಿತಿ ಲಿಮಿಟ್ வரம்பு সীমা পরিসীমা പരിധി मर्यादा పరిమితి'),
  requests: starts('request requests अनुरोध ಕೋರಿಕೆ கோரிக்கை অনুরোধ അഭ്യർത്ഥന विनंती అభ్యర్థన'),
  quiz: starts('question quiz riddle puzzle sawal paheli सवाल पहेली प्रश्न ಪ್ರಶ್ನೆ ಒಗಟು கேள்வி புதிர் প্রশ্ন ধাঁধা ചോദ്യ कोडे ప్రశ్న పొడుపు'),
  settings: starts('setting settings सेटिंग ಸೆಟ್ಟಿಂಗ್ அமைப்பு செட்டிங் সেটিং ക്രമീകരണ സെറ്റിം సెట్టింగ'),
  safety: starts('safety scam fraud suraksha सुरक्षा धोखा ಸುರಕ್ಷ ಮೋಸ பாதுகாப்பு மோசடி নিরাপত্তা প্রতারণা സുരക്ഷ തട്ടിപ്പ് फसवणूक భద్రత మోసం'),
  circle: starts(`circle circles group message messages chat friend friends dost sandesh मैसेज संदेश दोस्त सर्कल ग्रुप मित्र निरोप ಬಳಗ ಗೆಳೆಯ ಸ್ನೇಹಿತ ಸಂದೇಶ ಮೆಸೇಜ್ ಗ್ರೂಪ್ நண்ப செய்தி வட்ட குழு மெசேஜ்
    বন্ধু বার্তা মেসেজ গ্রুপ সার্কেল സുഹൃത്ത് കൂട്ടുകാ സന്ദേശ മെസേജ് ഗ്രൂപ്പ് స్నేహిత సందేశ మెసేజ్ గ్రూప్`),
  family: starts('family parivar kutumb kudumb परिवार कुटुंब कुटुम्ब ಕುಟುಂಬ ಫ್ಯಾಮಿಲಿ குடும்ப পরিবার കുടുംബ కుటుంబ'),
  history: starts('history payments transactions statement receipt receipts hisab rasid रसीद हिसाब भुगतान इतिहास लेनदेन ರಸೀದಿ ಲೆಕ್ಕ ಪಾವತಿಗಳ ಇತಿಹಾಸ ரசீது கணக்கு வரலாறு রসিদ হিসাব লেনদেন രസീത് കണക്ക് ഇടപാട് पावती हिशोब రసీదు లెక్క లావాదేవీ'),
  home: starts('home homepage होम मुखपृष्ठ ಮುಖಪುಟ ಹೋಮ್ முகப்பு হোম ഹോം హోమ్')
};
const BILLS = starts('bill bills बिल ಬಿಲ್ பில் বিল ബിൽ ബില്ല് బిల్');
const SEND = starts('send bhej bhejo भेज पाठव ಕಳುಹಿಸ ಕಳಿಸ அனுப்ப পাঠা অয അയയ് അയക്ക పంపి పంపు పంపాల');
const MONEY = starts('money fund paise paisa rupee rupees paisay पैसे पैसा रुपये रुपए ಹಣ ದುಡ್ಡು ರೂಪಾಯಿ பணம் ரூபாய் টাকা പണം രൂപ డబ్బు రూపాయ');
const REMIND = starts('remind reminder याद रिमाइंड रिमाइंडर आठवण ನೆನಪ ರಿಮೈಂಡ நினைவூட்ட ஞாபக মনে রিমাইন্ড ഓർമ്മ റിമൈൻഡ గుర్తు రిమైండ');
const OTHER_THINGS = starts('message photo picture voice note invite code complaint receipt link मैसेज संदेश फोटो ಸಂದೇಶ ಫೋಟೋ செய்தி மெசேஜ் মেসেজ ছবি സന്ദേശ സందేశ'); // sent, but not money
const SAVE = starts('save add new register jodo सेव जोड़ जोड नई नया नवीन जतन ಉಳಿಸ ಸೇರಿಸ ಹೊಸ சேமி சேர் புதிய সেভ যোগ নতুন സേവ് ചേർ പുതിയ సేవ్ చేర్చ కొత్త భద్ర');
const STOP = starts('stop band block रोक रोको बंद थांबव ನಿಲ್ಲಿಸ ಬಂದ್ நிறுத்த বন্ধ നിർത്ത ఆపు ఆపండి ఆపివే');
const ALL = starts('all every sab sabhi sare सब सभी सारे सर्व ಎಲ್ಲ எல்லா সব সমস্ত എല്ലാ అన్ని');
const PAYMENTS = starts('payment payments भुगतान पेमेंट पेमेंट्स ಪಾವತಿ ಪೇಮೆಂಟ್ கட்டண பேமெண்ட் পেমেন্ট പേയ്മെന്റ് ഇടപാട് चुकवणे చెల్లింపు పేమెంట్');
const TEXT = starts('text font letters writing akshar अक्षर लिखावट ಅಕ್ಷರ எழுத்து অক্ষর লেখা അക്ഷര అక్షర');
const BIG = starts('big bigger large increase bada बड़ा बड़े बड़ी मोठ ದೊಡ್ಡ பெரிய பெரிதா বড় বড়ো വലു വലിയ పెద్ద');
const SMALL = starts('small smaller chhota छोटा छोटे छोटी लहान ಚಿಕ್ಕ ಸಣ್ಣ சிறிய சின்ன ছোট ചെറ చిన్న');
const BACK = starts('back wapas peeche वापस पीछे मागे ಹಿಂದೆ ಹಿಂದಕ್ಕೆ பின்னால் பின்செல் ফিরে পিছনে പിന്നോട്ട് തിരികെ వెనక్కి వెనుకకు');
const OPERATORS = {
  jio: starts('jio geo जियो जिओ ಜಿಯೋ ಜಿಯೊ ஜியோ জিও ജിയോ జియో'), airtel: starts('airtel एयरटेल ಏರ್ಟೆಲ್ ಏರ್ಟೆಲ ஏர்டெல் এয়ারটেল എയർടെൽ ఎయిర్టెల్'),
  vi: starts('vodafone idea वोडाफोन आइडिया ವೊಡಾಫೋನ್ ಐಡಿಯಾ வோடபோன் ஐடியா ভোডাফোন আইডিয়া വോഡഫോൺ ఐడియా వోడాఫోన్'), bsnl: starts('bsnl बीएसएनएल ಬಿಎಸ್ಎನ್ಎಲ್ ಬಿಎಸ್ಸೆನ್ನೆಲ್ பிஎஸ்என்எல் বিএসএনএল ബിഎസ്എൻഎൽ బిఎస్ఎన్ఎల్')
};
const VI = new Set(tokens('vi वी वीआई ವಿ வி ভি വി వి')); // too short to match the start of a word
export const detectOperator = text => Object.keys(OPERATORS).find(name => tokens(text).some(w => OPERATORS[name].test(w) || (name === 'vi' && VI.has(w)))) ?? null;

// The only things the AI helper may choose from when the words above are not enough.
export const COMMAND_NAMES = [...Object.keys(PLACES), 'bills', 'send', 'recharge', 'scan', 'receive', 'new_circle', 'add_shop', 'electricity', 'water', 'gas', 'none'];

// Everything the AI helper can take someone to, with what each one is for. None of them pays: paying always needs the
// person's own yes on the payment screen.
export const TASKS = {
  electricity: 'pay or see the electricity bill', water: 'pay or see the water bill', gas: 'pay or see the gas bill', bills: 'see all bills that are due',
  recharge: 'recharge a mobile phone', send: 'send or give money to a family member or a person', shops: 'pay a shop that was saved before', add_shop: 'save a new shop',
  scan: 'scan a QR code to pay', receive: 'show my own QR code so others can pay me', history: 'see past payments or what was spent', balance: 'see how much money is in the bank account',
  family: 'see family members', invite_family: 'add or invite a family member', pay_for_family: "pay a bill that belongs to someone else, such as a mother's electricity bill", requests: 'see bills that family asked me to pay', asked: 'see requests I sent to family',
  reminders: 'set or see reminders for bills', read_bill: 'read a paper bill, or get its details from a photo', circle: 'messages and friends', new_circle: 'start a group of friends', quiz: "today's question or a quiz", news: "today's news headlines", pension: 'government pension schemes',
  safety: 'someone asked for an OTP, PIN or money, a strange caller or message, a scam, or fear of losing money', lessons: 'learn how to stay safe from scams', limits: 'change the payment limit', complaints: 'a complaint about a payment',
  settings: 'language, voice, speed or text size', home: 'the first screen',
  bigger: 'make the writing bigger', smaller: 'make the writing smaller', stop_payments: 'stop or block all payments', language: 'speak in another language', none: 'nothing above fits, it is unclear, or they are lost and need to be told what they can do'
};

// Returns null when it is not a command, so the caller can treat the words as an answer instead.
//   { go: 'family' } · { go: 'recharge', operator, amount } · { go: 'send', amount, words }
//   { do: 'scam' | 'back' | 'stopPayments' | 'bigger' | 'smaller' } · { do: 'language', lang }
export function detectCommandFor(value, lang) {
  const text = normalize(value), words = tokens(text), has = p => words.some(w => p.test(w));
  if (!words.length) return null;
  if (detectScam(text)) return { do: 'scam' }; // before everything else: payments stop at once, without asking
  if (has(STOP) && has(PAYMENTS) && has(ALL)) return { do: 'stopPayments' };
  if (has(TEXT) && has(BIG)) return { do: 'bigger' };
  if (has(TEXT) && has(SMALL)) return { do: 'smaller' };
  const language = words.length <= 5 && detectLanguageName(text);
  if (language && language !== lang) return { do: 'language', lang: language };
  if (words.length <= 3 && has(BACK)) return { do: 'back' };
  if (detectYesNo(text, lang) === 'no') return null; // "not now, family will do it" is an answer
  if (has(PLACES.shops) && has(SAVE)) return { go: 'add_shop' }; // before "scan", which is for paying
  const qr = detectQrRequest(text);
  if (qr) return { go: qr };
  if (has(REMIND) && words.length > 1) return { go: 'reminders' }; // before the bill it names, which would be opened to pay
  const intent = detectIntent(text), operator = detectOperator(text);
  if (intent === 'mobile' || operator) return { go: 'recharge', operator, amount: chosenAmount(value, lang) };
  if (has(SEND) && (has(MONEY) || chosenAmount(value, lang) || (words.length > 1 && words.length <= 8 && !has(OTHER_THINGS)))) return { go: 'send', amount: chosenAmount(value, lang), words };
  if (intent) return null; // a bill: the conversation on Home handles it
  if (has(BILLS) && has(SHOW)) return { go: 'bills' };
  // A place needs "show" or "open", or to be said almost on its own, so ordinary sentences do not move the screen.
  if (has(PLACES.pension)) return { go: 'pension' }; // the word means nothing else here
  if (!has(SHOW) && words.length > 3) return null;
  const place = Object.keys(PLACES).find(name => has(PLACES[name]));
  return place ? { go: place } : null;
}
