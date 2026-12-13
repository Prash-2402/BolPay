function normalizeDigits(text) {
  return text.replace(/[०-९০-৯௦-௯౦-౯೦-೯൦-൯]/gu, ch => String(ch.charCodeAt(0) - (ch >= '൦' ? 0xD66 : ch >= '೦' ? 0xCE6 : ch >= '౦' ? 0xC66 : ch >= '௦' ? 0xBE6 : ch >= '০' ? 0x9E6 : 0x966)));
}
export function normalize(value) {
  return normalizeDigits(String(value ?? '')).toLowerCase().normalize('NFC')
    .replace(/[\u200b-\u200d\ufeff]/gu, '') // invisible joiners: some speech engines write them and some do not
    .replace(/\p{Script=Latin}/gu, ch => ch.normalize('NFD').replace(/\p{M}/gu, ''))
    .replace(/[.,!?।॥'"“”’\-–—:;()]/gu, ' ').trim().replace(/\s+/gu, ' ');
}
export function tokens(text) { return normalize(text).split(' ').filter(Boolean); }

export function levenshtein(a, b) {
  let previous = Array.from({ length:b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(row[j-1]+1, previous[j]+1, previous[j-1]+Number(a[i-1] !== b[j-1]));
    }
    previous = row;
  }
  return previous[b.length];
}
export function fuzzyEq(word, keyword) {
  const limit = keyword.length <= 3 ? 0 : keyword.length <= 6 ? 1 : 2;
  return word === keyword || (limit > 0 && Math.abs(word.length - keyword.length) <= limit && levenshtein(word, keyword) <= limit);
}
export const synonyms = {
  electricity: 'bijli bijlee bijili biji bijly bijalee light lite electricity electric current karent power vidyut bidyut biddut eb tneb minsaram minsaaram மீன்சாரம் बिजली बिजलि लाइट करंट विद्युत மின்சாரம் மின் கரண்ட் கரெண்ட் லைட் ইলেকট্রিক বিদ্যুৎ বিদ্যুত কারেন্ট লাইট'.split(' ').concat(tokens('కరెంట్ కరెంటు విద్యుత్ లైట్ కరెంటు కറన്റ് കറന്റ് കറണ്ട് വൈദ്യുതി ലൈറ്റ് കെഎസ്ഇബി वीज विजेच लाईट karentu bescom vidyuth ವಿದ್ಯುತ್ ಕರೆಂಟ್ ಕರೆಂಟು ಲೈಟ್ ಲೈಟು ಎಲೆಕ್ಟ್ರಿಕ್ ಬೆಸ್ಕಾಂ'), 'बिजली का'),
  water: 'నీళ్ళ నీళ్ల నీటి నీరు వాటర్ വെള്ള വാട്ടർ पाणी पाण्या neeru neerina ನೀರು ನೀರಿನ ವಾಟರ್ paani pani panee water jal jol thanni tanni thanneer kudineer पानी जल வாட்டர் தண்ணீர் தண்ணி குடிநீர் জল জলের জলটা পানি ওয়াটার'.split(' '),
  gas: 'गॅस గ్యాస్ సిలిండర్ ഗ്യാസ് സിലിണ്ടർ ಗ್ಯಾಸ್ ಸಿಲಿಂಡರ್ ಸಿಲೆಂಡರ್ ಸಿಲಿಂಡರು gas gais cylinder silinder lpg गैस सिलेंडर सिलिंडर கேஸ் காஸ் சிலிண்டர் গ্যাস সিলিন্ডার'.split(' '),
  mobile: 'మొబైల్ రీఛార్జ్ రీచార్జ్ రీఛార్జి ఫోన్ సిమ్ മൊബൈൽ റീചാർജ് റീച്ചാർജ് ഫോൺ സിം ಮೊಬೈಲ್ ರೀಚಾರ್ಜ್ ರಿಚಾರ್ಜ್ ಫೋನ್ ಸಿಮ್ mobile mobail recharge richarge richaarj recharj phone fone sim talktime topup prepaid मोबाइल रिचार्ज रीचार्ज फ़ोन फोन सिम மொபைல் ரீசார்ஜ் ரிசார்ஜ் போன் சிம் মোবাইল রিচার্জ ফোন সিম সিমের'.split(' ')
};
// These look like everyday words ("liye", "later", "जल्दी"), so only an exact match counts.
const exactOnly = new Set(['light','water','power','phone','जल','জল','सिम','সিম']);
function matchesKeyword(word, key) {
  if (word === key) return true;
  // "charge" is an everyday word, not a misspelling of "recharge".
  if (exactOnly.has(key) || /^charge[sd]?$/.test(word)) return false;
  return /^[a-z]+$/.test(key) ? key.length > 4 && fuzzyEq(word, key) : word.includes(key);
}
export function detectIntent(value) {
  const text = normalize(value);
  const words = tokens(text);
  let best = null, bestScore = 0, earliest = Infinity;
  for (const [intent, keys] of Object.entries(synonyms)) {
    // Count distinct mentions, so a list of variant spellings cannot inflate a score.
    const positions = new Set();
    for (const raw of keys) {
      const key = normalize(raw);
      if (key.includes(' ')) {
        if (text.includes(key)) positions.add(words.indexOf(key.split(' ')[0]));
      } else {
        words.forEach((word, index) => {
          if (matchesKeyword(word, key)) positions.add(index);
        });
      }
    }
    const first = Math.min(...positions);
    if (positions.size > bestScore || (positions.size && positions.size === bestScore && first < earliest)) {
      best = intent; bestScore = positions.size; earliest = first;
    }
  }
  return best;
}
const wordsOf = s => tokens(s);
const negative = wordsOf(`t cannot cant wont hold hang tomorrow nahi nahin nahee nai no nope not dont don never wrong wait later mat ruko ruk rukiye cancel stop band rehne rehnedo baad galat kal
  illa illai vendam vendaam venam venaam kattadinga pannadinga appuram naalai naalaikku thappu niruthu thak pore bhul bondho
  नहीं नही मत रुको रुकिए रहने कैंसल बंद बाद गलत ग़लत कल
  இல்லை இல்ல வேண்டாம் வேணாம் நிறுத்து கேன்சல் கட்டாதீங்க பண்ணாதீங்க செய்யாதீங்க அப்புறம் அப்பறம் பிறகு நாளை நாளைக்கு தப்பு
  থাক থামো থামুন ক্যানসেল নাহ পরে ভুল বন্ধ
  beda bedi byada bedaa nillisi nillisu aamele thappu tappu alla
  ಇಲ್ಲ ಇಲ್ಲಾ ಬ್ಯಾಡ ಅಲ್ಲ ನೋ ನಿಲ್ಲಿಸಿ ನಿಲ್ಲಿಸು ನಿಲ್ಸಿ ನಿಲ್ಲು ನಿಲ್ಲಿ ರದ್ದು ಕ್ಯಾನ್ಸಲ್ ಬಂದ್ ತಪ್ಪು ನಂತರ ಆಮೇಲೆ ತಡ ತಡಿ ತಡೆಯಿರಿ ಇರಿ ನಾಳೆ ನಾಳೆಗೆ ನಾಡಿದ್ದು
  వద్దు వద్దండి లేదు కాదు ఆపు ఆపండి తర్వాత తరువాత రేపు తప్పు రద్దు క్యాన్సిల్ వేണ്ട വേണ്ട വേണ്ടാ ഇല്ല അല്ല നിർത്തൂ നിർത്തുക നിർത്ത് പിന്നെ പിന്നീട് നാളെ തെറ്റ് റദ്ദാക്കൂ ക്യാൻസൽ
  नको नाही नका थांबा थांब नंतर उद्या चुकीचं चुकीचे रद्द`);
// Telugu and Malayalam also join "do not" to the verb: కట్టవద్దు, కట్టకండి, അടയ്ക്കരുത്, അറിയില്ല.
const joinedNo = word => /వద్దు|^(?:కట్ట|చెయ్య|చేయ|పంప|చెల్లించ)(?:కండి|కు)$|വേണ്ട|രുത്$|ില്ല$/u.test(word);
const joinedDoubt = word => /^(?:కొడుకు|అబ్బాయి|కూతురు|అమ్మాయి|అడుగు|అడగ|చూడ|మക|మక|മക|ചോദി|നോക്ക|ഞാൻ|मुलग|मुला|विचार|सांग|बघ)|(?:తాను|తాడు|తుంది|తారు)$/u.test(word);
// Kannada joins "no" to the verb: ಕಟ್ಟಬೇಡಿ (do not pay), ಗೊತ್ತಿಲ್ಲ (I do not know). ಎಲ್ಲ means "all".
const kannadaNo = word => /ಬೇಡ/u.test(word) || (/ಲ್ಲಾ?$/u.test(word) && !/^ಎಲ್ಲಾ?$/u.test(word));
// "I will pay", "my son will pay", and anything about asking, telling or looking is not consent.
const kannadaDoubt = word => /(?:ತೀನಿ|ತೇನೆ|ತಾನೆ|ತಾಳೆ|ತಾರೆ|ತೀರಾ|ದರೆ|ದ್ರೆ)$|^(?:ಮಗ|ಹೆಂಡತಿ|ಗಂಡ|ಅಳಿಯ|ಸೊಸೆ|ಕೇಳ|ಹೇಳ|ನೋಡ)/u.test(word);
// "Do", "give", "put" and "send" follow many nouns ("call my son"), so they are a yes only beside words about paying.
const kannadaDo = wordsOf('చేయండి చెయ్యండి ఇవ్వండి పంపండి వేయండి ചെയ്യൂ ചെയ്തോളൂ കൊടുക്കൂ അയക്കൂ അയയ്ക്കൂ ഇടൂ करा द्या पाठवा टाका ಮಾಡಿ ಮಾಡು ಮಾಡ್ರಿ ಮಾಡಿಬಿಡಿ ಮಾಡಿಬಿಡು ಕೊಡಿ ಕೊಡು ಹಾಕಿ ಹಾಕು ಕಳಿಸಿ ಕಳಿಸು ಕಳುಹಿಸಿ ಕಳುಹಿಸು maadi madi maadu madu katti kattu kattiri');
const besidePaying = wordsOf('బిల్లు బిల్ పేమెంట్ చెల్లింపు డబ్బు ఇది ఇప్పుడు దయచేసి ബിൽ ബില്ല് പേയ്മെന്റ് പണം ഇത് ഇപ്പോൾ ദയവായി बिल पेमेंट पैसे हे आता कृपया ಬಿಲ್ ಬಿಲ್ಲು ಬಿಲ್ಲನ್ನು ಪಾವತಿ ಪೇ ಪೇಮೆಂಟ್ ಹಣ ದುಡ್ಡು ರೂಪಾಯಿ ಈ ಇದನ್ನು ಇದು ಈಗ ಈಗಲೇ ಬೇಗ ದಯವಿಟ್ಟು ಬಿಡಿ ಬಿಡು ನನ್ನ ನೀವು ನೀವೇ ಅದನ್ನು ಅದೇ bill pay payment ee iga dayavittu nanna');
// Bare verbs such as "kar" and "bhar" are not consent: "baad mein kar lunga" means "I will do it later".
const affirmative = wordsOf(`haan han haa ha haanji hanji ji yes yeah yep ok okay okey theek thik sahi bilkul bhardo kardo karo done sure chalo हाँ हां हा जी ठीक सही भरो बिल्कुल ओके यस करो aam aamaa aama ama sari seri saringa kattunga pannunga ஆம் ஆமா ஆமாம் சரி சரிங்க கட்டுங்க செய்யுங்க பண்ணுங்க ஓகே எஸ் hyan hya accha achha acha dao হ্যাঁ হ্যা হাঁ ঠিক আচ্ছা দাও দিয়ে ওকে করুন
  అవును అవునండి సరే సరేనండి అలాగే కట్టండి కట్టు చెల్లించండి ఓకే ఎస్ అതെ അതെ അതേ ശരി ആയിക്കോട്ടെ അടയ്ക്കൂ അടയ്ക്കുക അടക്കൂ അടച്ചോളൂ ഓക്കെ ഓകെ യെസ് ഉവ്വ് തീർച്ചയായും होय चालेल बरं
  haudu howdu houdu houdhu haudappa aytu ayitu aithu pavatisi khandita
  ಹೌದು ಹೌದ್ರಿ ಹೌದಪ್ಪ ಹೌದಮ್ಮ ಹೌದೌದು ಹೂ ಹೂಂ ಹೂಂರಿ ಹ್ಞೂಂ ಹಾಂ ಹಾ ಸರಿ ಸರಿರಿ ಸರೀ ಆಯ್ತು ಆಯಿತು ಓಕೆ ಎಸ್ ಯೆಸ್ ಖಂಡಿತ ಖಂಡಿತಾ ಕಟ್ಟಿ ಕಟ್ಟು ಕಟ್ಟಿರಿ ಕಟ್ರಿ ಕಟ್ಟಿಬಿಡಿ ಕಟ್ಟಿಬಿಡು ಪಾವತಿಸಿ ಪಾವತಿಸು`);
const payPhrase = /(?:^| )(?:(?:kar|bhar) (?:do|de|dijiye|dena)|(?:कर|भर) (?:दो|दे|दीजिए|देना))(?= |$)(?! (?:din|दिन|hafte|हफ्ते))/u;
const doubt = wordsOf(`kitna kitne kitni kya kyun kyon kaun kab kaise what why how when which who if agar maybe shayad lekin but
  कितना कितने कितनी क्या क्यों कौन कब कैसे अगर शायद लेकिन enna evlo evvalavu eppo என்ன எவ்வளவு ஏன் எப்போ எப்படி
  kam kum zyada jyada change badal badlo dusra doosra alag less more lower higher different another कम ज़्यादा ज्यादा बदल बदलो बदलकर दूसरा अलग
  kammi kuraiva maathu par magar पर मगर aana aanal romba ஆனா ஆனால் ரொம்ப அதிகம் அதிகமா கம்மி கம்மியா குறைவு குறைங்க তবে অনেক குறைவாக குறைந்த குறைத்து குறைச்சு அதிகமாக மாற்று மாத்து மாற்றி வேறு kom beshi onno কম কমিয়ে বেশি বদলে বদলান অন্য
  ఎంత ఎందుకు ఎవరు ఎప్పుడు ఏమిటి ఏంటి ఎలా కానీ ఎక్కువ తక్కువ వేరే మార్చు మార్చండి എത്ര എന്ത് എന്താ എന്തിന് ആര് എപ്പോൾ എങ്ങനെ പക്ഷേ പക്ഷെ കൂടുതൽ കുറവ് വേറെ മാറ്റൂ किती काय कोण कधी कसं जास्त दुसरं बदला
  eshtu yaake yaaru yaavaga hege aadre aadare kadime kammi jaasti jasti bere badalu
  ಎಷ್ಟು ಏನು ಏನ್ ಯಾಕೆ ಏಕೆ ಯಾರು ಯಾರಿಗೆ ಯಾವಾಗ ಯಾವ ಯಾವುದು ಹೇಗೆ ಆದರೆ ಆದ್ರೆ ಬಹುಶಃ ಒಂದುವೇಳೆ ಕಡಿಮೆ ಕಮ್ಮಿ ಹೆಚ್ಚು ಜಾಸ್ತಿ ಬೇರೆ ಬದಲು ಬದಲಿಸಿ ಬದಲಾಯಿಸಿ ತುಂಬಾ ತುಂಬ ಸ್ವಲ್ಪ ಗೊಂದಲ
  koto keno kokhon কি কী কত কেন কখন কিন্তু যদি`);
// English approval uses whole phrases. Single words such as "correct" sound too much like "current".
const englishYes = /(?:^| )(?:go ahead|do it|pay it|pay now|pay the bill|please pay|make the payment|thats right|that s right|proceed|confirm|confirmed|correct|yup|absolutely|definitely)(?= |$)/;
// Questions, and plans for the user or someone else to pay, are not approval: "I'll pay it myself".
const englishDoubt = /^(?:(?:ok|okay|yes|so|well) )*(?:is|are|am|was|were|does|did|has|have|can|could|should|would|will|shall|do (?:i|you|we|they)) |(?:^| )i (?:ll|will|can|could|might|may|have|ve|am|m|already|paid)(?= |$)|(?:^| )(?:myself|himself|herself|son|daughter|wife|husband|father|mother|family|someone|somebody|else|he|she|they|him|her|them|let|ask|tell|show|explain|already|paid|too|much|many|expensive|unless|whether|should|think|after|before|until|next|week|month|days)(?= |$)/;
// Someone else is telling them to pay: a caller, "the bank", the police. A yes beside these is not the person's own
// decision, so BolPay asks again (found by eval/consent-benchmark.js: "koi bol raha hai jaldi karo" used to pay).
const pressure = wordsOf(`bol bola boli bole bolte kaha kahaa keh kehte kehna police officer turant fauran caller said says saying told telling
  बोल बोला बोली बोले बोलते कहा कह कहते पुलिस अफसर ऑफिसर तुरंत फ़ौरन
  சொன்னார் சொன்னாங்க சொல்றாங்க சொல்கிறார் சொல்றார் போலீஸ் உடனே
  చెప్పారు చెప్పాడు చెబుతున్నారు చెప్తున్నారు పోలీస్ వెంటనే
  പറഞ്ഞു പറയുന്നു പറഞ്ഞത് പോലീസ് ഉടനെ
  सांगितलं सांगितले सांगत पोलीस लगेच
  বলছেন বলেছে বলল বলেছেন পুলিশ এখনই`);
// Speech recognition sometimes splits a word: "yes terday" is "yesterday", not a yes.
const timeWords = /(?:^| )(?:yesterday|terday|today|tonight)(?= |$)/;
const isDoubtful = text => tokens(text).some(word => pressure.includes(word)) || timeWords.test(tokens(text).join(' ')) || /[?？]\s*["'”’]*\s*$/u.test(text) || tokens(text).some(word => doubt.includes(word) || kannadaDoubt(word) || joinedDoubt(word));
const someWords = wordsOf('kichu কিছু কয়েক');
// Refusal always wins. Questions, conditions and requests for something different are never consent, so the app asks again.
export function detectYesNo(text, lang) {
  const words = tokens(text);
  const matches = list => words.some(word => list.some(key => word === key || (/^[a-z]{5,}$/.test(word) && /^[a-z]{5,}$/.test(key) && fuzzyEq(word, key))));
  const bengali = lang === 'bn' || /[ঀ-৿]/u.test(text);
  if (matches(negative) || words.some(w => kannadaNo(w) || joinedNo(w)) || (bengali && matches(['na','naa','না'])) || (words.length && words.every(word => word === 'ना'))) return 'no';
  if (isDoubtful(text)) return null;
  const joined = words.join(' '), saysYesInEnglish = englishYes.test(joined);
  if ((lang === 'en' || saysYesInEnglish) && englishDoubt.test(joined)) return null;
  // Bengali "din" is "please give", but after a number or "some" it means "days".
  const givesDin = words.some((word, i) => (word === 'দিন' || (word === 'din' && lang === 'bn')) &&
    !(i && (isNumeric(words[i - 1]) || someWords.includes(words[i - 1]))));
  const saysDo = words.some(word => kannadaDo.includes(word)) && words.every(word => kannadaDo.includes(word) || affirmative.includes(word) ||
    besidePaying.includes(word) || isNumeric(word) || /^(?:ರೂ|ರುಪಾಯಿ)/u.test(word) || Boolean(detectIntent(word)));
  // Marathi words that mean something else in Hindi ("bhara" is "paid" there), so they count only in Marathi.
  if (lang === 'mr' && words.some(word => word === 'पण')) return null;
  const marathi = lang === 'mr' && words.some(word => ['हो', 'भरा', 'बरोबर'].includes(word));
  return matches(affirmative) || marathi || saysDo || saysYesInEnglish || payPhrase.test(joined) || givesDin ? 'yes' : null;
}
const tryWords = wordsOf('ప్రయత్నించండి ശ്രമിക്കൂ प्रयत्न try koshish कोशिश muyarchi முயற்சி cheshta চেষ্টা prayatna prayatnisi ಪ್ರಯತ್ನ ಪ್ರಯತ್ನಿಸಿ ಪ್ರಯತ್ನಿಸು ಟ್ರೈ');
const speakAgain = /(?:^| )(?:bol|suna|say|heli|helu|बोल|सुना|சொல்|বল|শোনা|ಹೇಳ)/u;
// After a failed payment, "phir se karo" means retry, while "phir se bolo" still means repeat.
export function detectRetry(text, lang) {
  const answer = detectYesNo(text, lang);
  if (answer === 'no') return 'no';
  if (speakAgain.test(normalize(text)) || isDoubtful(text)) return null;
  return answer || (tokens(text).some(word => tryWords.includes(word)) ? 'yes' : null);
}
export function detectScript(text) {
  const counts = { hi:(text.match(/[\u0900-\u097f]/gu) || []).length, ta:(text.match(/[\u0b80-\u0bff]/gu) || []).length, bn:(text.match(/[\u0980-\u09ff]/gu) || []).length,
    kn:(text.match(/[\u0c80-\u0cff]/gu) || []).length, te:(text.match(/[\u0c00-\u0c7f]/gu) || []).length, ml:(text.match(/[\u0d00-\u0d7f]/gu) || []).length };
  const [lang, count] = Object.entries(counts).sort((a,b) => b[1]-a[1])[0];
  return count ? lang : null;
}
const names = {en:wordsOf('english angrezi अंग्रेज़ी अंग्रेजी इंग्लिश ஆங்கிலம் இங்கிலீஷ் ইংরেজি ইংলিশ ಇಂಗ್ಲಿಷ್ ಇಂಗ್ಲೀಷ್ ಇಂಗ್ಲಿಷ್ನಲ್ಲಿ ಆಂಗ್ಲ'), hi:wordsOf('ಹಿಂದಿ ಹಿಂದಿಯಲ್ಲಿ hindi हिंदी हिन्दी ஹிந்தி இந்தி হিন্দি'), ta:wordsOf('ತಮಿಳು ತಮಿಳಿನಲ್ಲಿ tamil tamizh तमिल தமிழ் তামিল'), te:wordsOf('telugu తెలుగు తెలుగులో तेलुगु ತೆಲುಗು தெலுங்கு'), ml:wordsOf('malayalam മലയാളം മലയാളത്തിൽ मलयालम ಮಲಯಾಳಂ மலையாளம்'), mr:wordsOf('marathi मराठी मराठीत ಮರಾಠಿ மராத்தி'), kn:wordsOf('kannada kannad ಕನ್ನಡ ಕನ್ನಡದಲ್ಲಿ कन्नड़ कन्नड கன்னடம் কন্নড়'), bn:wordsOf('ಬಂಗಾಳಿ ಬೆಂಗಾಲಿ bangla bengali bangali बांग्ला बंगाली பெங்காலி বাংলা')};
export function detectLanguageName(text) {
  return Object.keys(names).find(lang => tokens(text).some(word => names[lang].includes(word))) || null;
}
// Hindi and Marathi share a script, so typical words tell them apart.
export const looksMarathi = text => tokens(text).some(word => /^(?:आहे|नको|नाही|मला|पाहिजे|हवं|भरायच|करायच|माझं|माझे|किती|काय|पैसे घ्याय)/u.test(word));
const hints = {ta:wordsOf('kattanum venum vendum kattu pannu pannunga enna illa aamaa seri minsaram thanni romba'), bn:wordsOf('chai debo dite korbo korte hobe amar ami ache achhe bidyut jol taka'), kn:wordsOf('beku kattabeku kattbeku madbeku maadbeku neeru haudu nanna nanage eshtu ide idhe maadi aytu'), hi:wordsOf('hai karna bharna chahiye mera mujhe bhar kitna')};
export function romanHint(text) {
  const ranked = Object.entries(hints).map(([lang, list]) => [lang, tokens(text).filter(word => list.includes(word)).length]).sort((a,b) => b[1]-a[1]);
  return ranked[0][1] > ranked[1][1] ? ranked[0][0] : null;
}
const numbers = new Map();
const addNumber = (value, words) => { for (const word of tokens(words)) numbers.set(word, value); };
const groups = {
  0:'zero oh shunya शून्य poojiyam poojjiyam poojyam saibar பூஜ்யம் shunyo শূন্য',
  1:'one ek एक onnu ondru ஒன்று এক', 2:'two do दो rendu irandu இரண்டு dui দুই',
  3:'three teen तीन moonu moondru மூன்று tin তিন', 4:'four char chaar चार naalu நான்கு চার',
  5:'five paanch panch पांच पाँच anju aindhu ஐந்து পাঁচ', 6:'six chhah che छह छः छ aaru ஆறு chhoy ছয়',
  7:'seven saat सात ezhu ஏழு সাত', 8:'eight aath आठ ettu எட்டு aat আট', 9:'nine nau नौ onbadhu ஒன்பது noy নয়',
  10:'ten das दस pathu பத்து dosh দশ', 11:'eleven பதினொன்று', 12:'twelve பன்னிரண்டு', 13:'thirteen பதிமூன்று', 14:'fourteen பதினான்கு',
  15:'fifteen பதினைந்து', 16:'sixteen பதினாறு', 17:'seventeen பதினேழு', 18:'eighteen பதினெட்டு', 19:'nineteen பத்தொன்பது',
  20:'twenty kuri irubadhu இருபது இருபத்து', 25:'இருபத்தைந்து', 30:'thirty muppadhu முப்பது முப்பத்து',
  40:'forty chaalis naapadhu நாற்பது நாற்பத்து', 50:'fifty panchash aimbadhu ஐம்பது ஐம்பத்து', 60:'sixty arubadhu அறுபது அறுபத்து',
  70:'seventy ezhubadhu எழுபது எழுபத்து', 80:'eighty enbadhu எண்பது எண்பத்து', 90:'ninety thonnooru தொண்ணூறு தொண்ணூற்று', 99:'தொண்ணூற்றொன்பது',
  100:'eksho একশো একশ', 200:'irunooru இருநூறு இருநூற்று dusho দুশো দুশ দুইশো দুইশ', 300:'munnooru முன்னூறு முன்னூற்று tinsho তিনশো তিনশ',
  400:'naanooru நானூறு நானூற்று charsho চারশো চারশ', 500:'ainooru ஐநூறு ஐநூற்று panchsho পাঁচশো পাঁচশ',
  600:'அறுநூறு அறுநூற்று ছয়শো', 700:'எழுநூறு எழுநூற்று সাতশো', 800:'எண்ணூறு எண்ணூற்று আটশো', 900:'தொள்ளாயிரம் নয়শো'
};
for (const [number, list] of Object.entries(groups)) addNumber(Number(number), list);
export const MR = `एक दोन तीन चार पाच सहा सात आठ नऊ दहा अकरा बारा तेरा चौदा पंधरा सोळा सतरा अठरा एकोणीस वीस एकवीस बावीस तेवीस चोवीस पंचवीस सव्वीस सत्तावीस अठ्ठावीस एकोणतीस तीस
  एकतीस बत्तीस तेहेतीस चौतीस पस्तीस छत्तीस सदतीस अडतीस एकोणचाळीस चाळीस एक्केचाळीस बेचाळीस त्रेचाळीस चव्वेचाळीस पंचेचाळीस सेहेचाळीस सत्तेचाळीस अठ्ठेचाळीस एकोणपन्नास पन्नास
  एक्कावन्न बावन्न त्रेपन्न चोपन्न पंचावन्न छप्पन्न सत्तावन्न अठ्ठावन्न एकोणसाठ साठ एकसष्ट बासष्ट त्रेसष्ट चौसष्ट पासष्ट सहासष्ट सदुसष्ट अडुसष्ट एकोणसत्तर सत्तर
  एक्काहत्तर बहात्तर त्र्याहत्तर चौऱ्याहत्तर पंच्याहत्तर शहात्तर सत्याहत्तर अठ्ठ्याहत्तर एकोणऐंशी ऐंशी एक्क्याऐंशी ब्याऐंशी त्र्याऐंशी चौऱ्याऐंशी पंच्याऐंशी शहाऐंशी सत्त्याऐंशी अठ्ठ्याऐंशी एकोणनव्वद नव्वद
  एक्क्याण्णव ब्याण्णव त्र्याण्णव चौऱ्याण्णव पंच्याण्णव शहाण्णव सत्त्याण्णव अठ्ठ्याण्णव नव्व्याण्णव`.trim().split(/\s+/);
MR.forEach((word, i) => addNumber(i + 1, word)); addNumber(100, 'शंभर एकशे');
for (let h = 2; h <= 9; h++) addNumber(h * 100, MR[h - 1] + 'शे');
'ఒకటి రెండు మూడు నాలుగు ఐదు ఆరు ఏడు ఎనిమిది తొమ్మిది పది పదకొండు పన్నెండు పదమూడు పద్నాలుగు పదిహేను పదహారు పదిహేడు పద్దెనిమిది పందొమ్మిది'.split(' ').forEach((word, i) => addNumber(i + 1, word));
'ఇరవై ముప్పై నలభై యాభై అరవై డెబ్బై ఎనభై తొంభై'.split(' ').forEach((word, i) => addNumber((i + 2) * 10, word)); addNumber(100, 'నూట');
'ഒന്ന് രണ്ട് മൂന്ന് നാല് അഞ്ച് ആറ് ഏഴ് എട്ട് ഒമ്പത് പത്ത് പതിനൊന്ന് പന്ത്രണ്ട് പതിമൂന്ന് പതിനാല് പതിനഞ്ച് പതിനാറ് പതിനേഴ് പതിനെട്ട് പത്തൊമ്പത്'.split(' ').forEach((word, i) => addNumber(i + 1, word));
'ഇരുപത് മുപ്പത് നാല്പത് അമ്പത് അറുപത് എഴുപത് എൺപത് തൊണ്ണൂറ്'.split(' ').forEach((word, i) => addNumber((i + 2) * 10, word));
'ഇരുപത്തി മുപ്പത്തി നാല്പത്തി അമ്പത്തി അറുപത്തി എഴുപത്തി എൺപത്തി തൊണ്ണൂറ്റി'.split(' ').forEach((ten, i) => 'യൊന്ന് രണ്ട് മൂന്ന് നാല് യഞ്ച് യാറ് യേഴ് യെട്ട് യൊമ്പത്'.split(' ').forEach((unit, j) => addNumber((i + 2) * 10 + j + 1, ten + unit)));
[['ഇരുനൂറ് ഇരുനൂറ്റി', 200], ['മുന്നൂറ് മുന്നൂറ്റി', 300], ['നാനൂറ് നാനൂറ്റി', 400], ['അഞ്ഞൂറ് അഞ്ഞൂറ്റി', 500], ['അറുനൂറ് അറുനൂറ്റി', 600], ['എഴുനൂറ് എഴുനൂറ്റി', 700], ['എണ്ണൂറ് എണ്ണൂറ്റി', 800], ['തൊള്ളായിരം തൊള്ളായിരത്തി', 900]].forEach(([words, value]) => addNumber(value, words));
// Kannada numbers are regular: ಇಪ್ಪತ್ತು (20) and ಐದು (5) join as ಇಪ್ಪತ್ತೈದು (25). Amounts also end in ಕ್ಕೆ (for) or ರ (of).
{
  const units = 'ಒಂದು ಎರಡು ಮೂರು ನಾಲ್ಕು ಐದು ಆರು ಏಳು ಎಂಟು ಒಂಬತ್ತು'.split(' ');
  const signs = { ಒ: 'ೊ', ಎ: 'ೆ', ಐ: 'ೈ', ಆ: 'ಾ', ಏ: 'ೇ' };
  const forms = word => { const stem = word.slice(0, -1); return [word, stem, stem + 'ಾ', stem + 'ಕ್ಕೆ', stem + 'ರ'].join(' '); }; // word ends in ು
  addNumber(0, 'ಸೊನ್ನೆ'); units.forEach((word, i) => addNumber(i + 1, word));
  addNumber(2, 'eradu'); addNumber(3, 'mooru muru'); addNumber(4, 'naalku nalku'); addNumber(5, 'aidu'); addNumber(9, 'ombattu');
  'ಹತ್ತು ಹನ್ನೊಂದು ಹನ್ನೆರಡು ಹದಿಮೂರು ಹದಿನಾಲ್ಕು ಹದಿನೈದು ಹದಿನಾರು ಹದಿನೇಳು ಹದಿನೆಂಟು ಹತ್ತೊಂಬತ್ತು'.split(' ').forEach((word, i) => addNumber(i + 10, forms(word)));
  'ಇಪ್ಪತ್ತು ಮೂವತ್ತು ನಲವತ್ತು ಐವತ್ತು ಅರವತ್ತು ಎಪ್ಪತ್ತು ಎಂಬತ್ತು ತೊಂಬತ್ತು'.split(' ').forEach((ten, i) => {
    addNumber((i + 2) * 10, forms(ten));
    units.forEach((unit, j) => addNumber((i + 2) * 10 + j + 1, forms(ten.slice(0, -1) + (signs[unit[0]] ? signs[unit[0]] + unit.slice(1) : unit))));
  });
  [['ಇನ್ನೂರು ಎರಡುನೂರು', 200], ['ಮುನ್ನೂರು ಮೂರುನೂರು', 300], ['ನಾನೂರು ನಾಲ್ಕುನೂರು ನಾಲ್ನೂರು', 400], ['ಐನೂರು ಐದುನೂರು ಐನೂರ್ಯು', 500], ['ಆರುನೂರು ಆರ್ನೂರು', 600], ['ಏಳುನೂರು ಏಳ್ನೂರು', 700], ['ಎಂಟುನೂರು ಎಂಟ್ನೂರು', 800], ['ಒಂಬೈನೂರು ಒಂಬತ್ತುನೂರು ಒಂಬತ್ನೂರು', 900]]
    .forEach(([words, value]) => words.split(' ').forEach(word => addNumber(value, forms(word))));
  addNumber(200, 'innooru innuru'); addNumber(500, 'ainuru aidnooru'); addNumber(10, 'hattu'); addNumber(20, 'ippattu'); addNumber(50, 'aivattu');
}
// Hindi and Bengali have a separate word for every number. Each list runs from 11 to 99;
// "/" separates alternative spellings of the same number.
const ELEVEN_TO_99 = [
  `ग्यारह बारह तेरह चौदह पंद्रह/पन्द्रह सोलह सत्रह अठारह उन्नीस बीस
   इक्कीस बाईस/बाइस तेईस/तेइस चौबीस पच्चीस छब्बीस सत्ताईस/सत्ताइस अट्ठाईस/अट्ठाइस/अठाईस उनतीस/उन्तीस तीस
   इकतीस/इकत्तीस बत्तीस तैंतीस/तेंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस/उन्तालीस चालीस
   इकतालीस बयालीस तैंतालीस चवालीस/चौवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास
   इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन/अठावन उनसठ साठ
   इकसठ बासठ तिरसठ चौंसठ/चौसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर
   इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी/उन्यासी अस्सी
   इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी/अठासी नवासी नब्बे
   इक्यानवे/इक्यानबे बानवे/बानबे तिरानवे/तिरानबे चौरानवे/चौरानबे पचानवे/पंचानवे/पंचानबे छियानवे/छियानबे सत्तानवे/सत्तानबे अट्ठानवे/अठानवे/अट्ठानबे निन्यानवे/निन्यानबे`,
  `gyarah barah terah chaudah pandrah solah satrah atharah unnees bees
   ikkees baees teis chaubees pachchees/pacchis chhabbees sattaees atthaees untees tees
   ikattees battees taintees chauntees paintees chhattees saintees adtees untalees/untalis chalis
   iktalees bayalees taintalees chavalees paintalees chhiyalees saintalees adtalees unchaas pachaas/pachas
   ikyavan bavan tirpan chauvan pachpan chhappan sattavan atthavan unsath saath
   iksath basath tirsath chaunsath painsath chhiyasath sadsath adsath unhattar sattar
   ikhattar bahattar tihattar chauhattar pachhattar chhihattar satahattar athhattar unasi assi
   ikyasi bayasi tirasi chaurasi pachasi chhiyasi sattasi atthasi navasi nabbe
   ikyanve banve tiranve chauranve pachanve chhiyanve sattanve atthanve ninyanve`,
  `এগারো বারো তেরো চোদ্দো/চৌদ্দ পনেরো ষোলো সতেরো আঠারো উনিশ কুড়ি/বিশ
   একুশ বাইশ তেইশ চব্বিশ পঁচিশ ছাব্বিশ সাতাশ আটাশ/আঠাশ উনত্রিশ ত্রিশ/তিরিশ
   একত্রিশ বত্রিশ তেত্রিশ চৌত্রিশ পঁয়ত্রিশ ছত্রিশ সাঁইত্রিশ আটত্রিশ উনচল্লিশ চল্লিশ
   একচল্লিশ বিয়াল্লিশ তেতাল্লিশ চুয়াল্লিশ পঁয়তাল্লিশ ছেচল্লিশ সাতচল্লিশ আটচল্লিশ উনপঞ্চাশ পঞ্চাশ
   একান্ন বাহান্ন/বায়ান্ন তিপ্পান্ন চুয়ান্ন পঞ্চান্ন ছাপ্পান্ন সাতান্ন আটান্ন উনষাট ষাট
   একষট্টি বাষট্টি তেষট্টি চৌষট্টি পঁয়ষট্টি ছেষট্টি সাতষট্টি আটষট্টি উনসত্তর সত্তর
   একাত্তর বাহাত্তর তিয়াত্তর চুয়াত্তর পঁচাত্তর ছিয়াত্তর সাতাত্তর আটাত্তর উনআশি আশি
   একাশি বিরাশি তিরাশি চুরাশি পঁচাশি ছিয়াশি সাতাশি অষ্টাশি উননব্বই নব্বই
   একানব্বই বিরানব্বই তিরানব্বই চুরানব্বই পঁচানব্বই ছিয়ানব্বই সাতানব্বই আটানব্বই নিরানব্বই`
];
for (const list of ELEVEN_TO_99) list.split(/\s+/).forEach((words, i) => addNumber(i + 11, words.replaceAll('/', ' ')));
// The usual word for 1 to 99 in a script, used to write amounts out (shared/regional.js).
export const numberWord = (script, value) => { const p = new RegExp('^\\p{Script=' + script + '}', 'u'), all = [...numbers].filter(([word, n]) => n === value && p.test(word)).map(([word]) => word); return all.find(word => !MR.includes(word)) ?? all[0] ?? null; }; // Hindi, not the Marathi spelling
const hundreds = tokens('వంద వందలు వందల నూరు നൂറ് നൂറ്റി nuru ನೂರು ನೂರ ನೂರಾ ನೂರಕ್ಕೆ ನೂರರ sau सौ hundred sho শো শ nooru நூறு நூற்று நூறுக்கு நூற்றுக்கு');
const thousands = tokens('వెయ్యి వేలు వేల ആയിരം ആയിരത്തി saavira savira ಸಾವಿರ ಸಾವಿರದ ಸಾವಿರಕ್ಕೆ hazaar hazar हज़ार हजार thousand aayiram ஆயிரம் ஆயிரத்துக்கு ஆயிரத்திற்கு hajar হাজার হাজারের');
// Tamil and Bengali add "for" or "of" to the end of the number: ஐநூறுக்கு (for 500), পাঁচশোর (of 500).
for (const [word, value] of [...numbers]) {
  const endings = /[\u0b80-\u0bff]/u.test(word) ? ['க்கு'] : /[\u0980-\u09ff]/u.test(word) && value >= 10 ? ['র', 'ের'] : [];
  for (const ending of endings) if (!numbers.has(normalize(word + ending))) numbers.set(normalize(word + ending), value);
}
// [whole, fraction]: dhai sau = 250, dedh sau = 150, saadhe teen sau = 350, paune do sau = 175.
const fractions = new Map();
for (const [whole, part, words] of [
  [1, 0.5, 'ಒಂದೂವರೆ'], [2, 0.5, 'ಎರಡೂವರೆ'], [3, 0.5, 'ಮೂರೂವರೆ'], [4, 0.5, 'ನಾಲ್ಕೂವರೆ'],
  [2, 0.5, 'dhai dhaai adhai ढाई अढ़ाई আড়াই'], [1, 0.5, 'dedh डेढ़ দেড়'],
  [0, 0.5, 'saadhe sadhe साढ़े সাড়ে'], [0, 0.25, 'sava सवा সওয়া'], [0, -0.25, 'paune पौने পৌনে']
]) for (const word of tokens(words)) fractions.set(word, [whole, part]);
const isMultiplier = word => hundreds.includes(word) || thousands.includes(word);
const isNumeric = word => /^\d+$/.test(word) || numbers.has(word) || fractions.has(word) || isMultiplier(word);
// Words that may sit beside an amount. Anything else there could be a number word we do not know.
const amountFiller = new Set([...kannadaDo, ...tokens(`
  రూపాయలు రూపాయల రూపాయిలు కావాలి కట్టండి രൂപ രൂപയ്ക്ക് രൂപയുടെ വേണം മതി रुपयांचं रुपयांचा रुपयांचे रुपयाचा हवं पाहिजे
  rupayi rupaayi beku saaku ರೂಪಾಯಿ ರೂಪಾಯಿಗೆ ರೂಪಾಯಿಯ ರೂಪಾಯಿದು ರೂಪಾಯ್ ರುಪಾಯಿ ರೂ ಬೇಕು ಸಾಕು ಮಾತ್ರ ಹೌದು ಸರಿ ಗೆ ಕ್ಕೆ ನನಗೆ ದಯವಿಟ್ಟು ಕಟ್ಟಿ ಕಟ್ಟು ಅಂದ್ರೆ
  to it now today instead i want need worth my with
  rupaye rupaiye rupaiya rupay rupaya rupee rupees rs taka takar ka ke ki mein me se tak wala waala wali plan pack of a for only please
  kar karo kardo karna karke karein bhar bharo bhardo do de dena dijiye ji hai chahiye bas sirf hi na mujhe mera mere apna haan yes ok koro korun dao din chai debo
  venum vendum pannunga kattunga podunga podhum
  रुपये रुपए रुपया रुपयों रूपये रु का के की में से तक वाला वाली कर करो करना करके करें भर भरो दो दे देना दीजिए जी है चाहिए बस सिर्फ ही ना मुझे मेरा मेरे अपना हाँ हां प्लीज
  ரூபாய் ரூபாய்க்கு ரூபா ரூபாக்கு க்கு செய்யுங்கள் செய்யுங்க பண்ணுங்க பண்ணுங்கள் பண்ணிடுங்க பண்ணணும் போடுங்க போடுங்கள் போட்டுடுங்க போதும் வேண்டும் வேணும் மட்டும்
  টাকা টাকার টাকায় এর করুন করো করে দিন দাও চাই আমার`), ...synonyms.mobile.map(normalize)]);
export const hasAmountWord = text => tokens(text).some(word => isMultiplier(word) || fractions.has(word) || numbers.get(word) >= 10);
const giveStems = tokens('kar bhar de kara karwa karva dila daal dal rehne rahne jaane jane chhod chod कर भर दे करा करवा दिला डाल रहने जाने छोड़');
const isDo = word => word === 'do' || word === 'दो';
// "do" means both "two" and "give". After a verb ("kar do", "rehne do") it is never a number.
// The English verb in "do it for 500" is not a number either.
const afterEnglishDo = tokens('it this that the a my not for i we you');
const isGiveDo = (words, i) => isDo(words[i]) && (giveStems.includes(words[i - 1]) || (words[i] === 'do' && afterEnglishDo.includes(words[i + 1])));

// Reads one unbroken run of number words. Returns null when they do not form a single number.
function readRun(run) {
  if (run.some(word => /^\d{3,}$/.test(word))) return run.length === 1 ? Number(run[0]) : null;
  let total = 0, current = 0, part = 0;
  for (const word of run) {
    if (isMultiplier(word)) {
      const size = hundreds.includes(word) ? 100 : 1000;
      if (size === 100 ? total % 1000 : total) return null;
      if (part && !current && part !== 0.25) return null;
      total += ((current || 1) + part) * size;
      current = 0; part = 0;
    } else if (fractions.has(word)) {
      if (current || part || total) return null;
      [current, part] = fractions.get(word);
    } else {
      const value = numbers.get(word) ?? Number(word);
      if (value >= 100) {
        if (current || part || total % 1000) return null;
        total += value;
      } else {
        if (current && !(current >= 20 && current % 10 === 0 && value < 10)) return null;
        current += value;
      }
    }
  }
  return part ? null : total + current;
}
// Returns null, so the app asks again, whenever the amount is not certain.
export function parseAmount(value) {
  const raw = normalizeDigits(String(value ?? '')).replace(/,/g, '').replace(/(\d)\.0+(?!\d)/g, '$1');
  if (/\d\.\d/.test(raw)) return null;
  // Keep a real minus sign so the range check rejects it; "recharge-199" is only a hyphen.
  const negativeAmount = /(^|[\s₹])[-−]\s*\d/u.test(raw);
  const spaced = raw.replace(/[₹/−]/gu, ' ').replace(/(\d)(?=[^\d\s])/gu, '$1 ').replace(/([^\d\s])(?=\d)/gu, '$1 ');
  const words = tokens(spaced).filter((word, i, all) =>
    !(word === 'and' && isNumeric(all[i - 1] ?? '') && isNumeric(all[i + 1] ?? '')));
  let runs = [];
  for (let i = 0; i < words.length; i++) {
    if (words[i] === 'do' && /^\d+$/.test(words[i + 1] ?? '')) continue; // "do 500"
    if (isGiveDo(words, i)) {
      if (isMultiplier(words[i + 1] ?? '')) return null; // "kar do sau": 100 or 200?
      continue;
    }
    if (!isNumeric(words[i])) continue;
    const start = i;
    while (i + 1 < words.length && isNumeric(words[i + 1]) && !isGiveDo(words, i + 1)) i++;
    runs.push({ start, end:i, words:words.slice(start, i + 1) });
  }
  if (runs.length > 1) {
    // Drop "ek recharge" (a recharge) and a closing "recharge do" (give a recharge).
    runs = runs.filter(run => !(run.words.length === 1 &&
      (['ek','एक','এক','ಒಂದು','ondu','one'].includes(run.words[0]) || (isDo(run.words[0]) && run.end === words.length - 1))));
  }
  if (runs.length !== 1) return null;
  const [run] = runs;
  const before = words[run.start - 1], after = words[run.end + 1];
  if (/^(lakh|lac|crore|k|लाख|करोड़|லட்சம்|লাখ|ಲಕ್ಷ|ಕೋಟಿ)$/u.test(after ?? '') || negative.includes(after) || kannadaNo(after ?? '')) return null;
  const digitsOnly = run.words.every(word => /^\d+$/.test(word));
  if (!digitsOnly && after && !amountFiller.has(after)) return null;
  if (isMultiplier(run.words[0]) && before && !amountFiller.has(before)) return null;
  const amount = readRun(run.words);
  return amount ? (negativeAmount ? -amount : amount) : null;
}
// The part after the last "no" or "instead of": "1000 nahi, 500 ka karo" leaves "500 ka karo".
// The user's final choice comes last. If nothing follows ("500 nahi"), there is no new choice.
const replaces = new Set([...negative, ...tokens('jagah bajay badle जगह बजाय बदले பதிலாக বদলে না ಬೇಡ ಬೇಡಿ ಬೇಡಾ ಬದಲು ಬದಲಿಗೆ')]);
// English can put the choice first, as in "500 instead of 1000" or "gas, not water".
export function afterCorrection(value) {
  const text = String(value ?? '').trim().replace(/[\s,]+instead[.!]*$/i, '');
  const swap = text.match(/^(.*?\S)[,\s]+(?:instead of|rather than|not)\s+(.+)$/i);
  if (swap) {
    const [, before, after] = swap;
    const rejected = after.split(/\s+/).slice(0, 2).join(' ');
    if ((mentionsAmount(before) && mentionsAmount(rejected)) || (detectIntent(before) && detectIntent(rejected))) return afterCorrection(before);
  }
  const change = text.match(/^.*\b(?:make|change)\b(.+)$/i);
  if (change && mentionsAmount(change[1])) return afterCorrection(change[1]);
  // English "not X" rejects what follows it, so only words after a comma or "but" can be the new choice.
  const refused = text.match(/^(?:.*?\b)?(?:not|don['’]?t)\s+([^,]+?)(?:(?:,|\s+but)\s+(.+))?$/i);
  if (refused && (mentionsAmount(refused[1]) || detectIntent(refused[1]))) return refused[2] ? afterCorrection(refused[2]) : '';
  const parts = text.split(/\s+/u);
  const last = parts.findLastIndex(part => tokens(part).some(word => replaces.has(word)));
  return parts.slice(last + 1).join(' ');
}
const timeAfterNumber = /\d+ (?:days?|hafte|mahine|minutes?|baje|दिन|हफ्ते|महीने|मिनट|बजे|நாள்|நாட்கள்|মিনিট|মাস|ದಿನ|ದಿನಗಳು|ದಿನಕ್ಕೆ|ವಾರ|ತಿಂಗಳು|ನಿಮಿಷ|ಗಂಟೆ)(?= |$)/u;
// The recharge amount the user settled on, or null if it is unclear.
export function chosenAmount(value, lang) {
  const choice = afterCorrection(value), text = normalize(choice);
  // "10 din" is a length of time. In Bengali, "din" can also mean "please give".
  if (timeAfterNumber.test(text) || (lang !== 'bn' && /\d+ din(?= |$)/.test(text))) return null;
  return parseAmount(choice);
}
// True if the text has any number that could be an amount. Small number words are too common to count.
export const mentionsAmount = value => /\d/.test(normalize(value)) || hasAmountWord(value);

// Four or more digits could be a PIN said too early, so that text must not reach the AI. An amount is fine:
// either the one just read out, or one said with a money word. Anything that mentions a PIN is always private.
const pinWords = /(?:^| )(?:u?pin|otp|cvv|password|पिन|ओटीपी|पासवर्ड|பின்|ஓடிபி|பின்னை|পিন|ওটিপি|ಪಿನ್|ಪಿನ್ನು|ಒಟಿಪಿ|ಓಟಿಪಿ|పిన్|ఓటీపీ|പിൻ|ഒടിപി|ಪಾಸ್ವರ್ಡ್)(?= |$)/u;
const moneyAfterNumber = /\d+ (?:rs|rupees?|rupaye|rupay|taka|ka recharge|wala recharge|recharge|रुपये|रुपए|रुपया|रु|का रिचार्ज|वाला रिचार्ज|रिचार्ज|ரூபாய்|ரூபாய்க்கு|ரீசார்ஜ்|টাকা|টাকার|রিচার্জ|ರೂಪಾಯಿ|ರೂಪಾಯಿಗೆ|ರೂಪಾಯಿಯ|ರೂ|ರೀಚಾರ್ಜ್|రూపాయలు|రూపాయల|രൂപ|रुपयांचं|रुपयांचा)(?= |$)/gu;
const moneyBeforeNumber = /(?:₹|(?:^| )(?:rs|rupees?|rupaye|रु|रुपये)) ?\d+/gu;
export function mayHoldPin(value, knownAmount = null) {
  const text = normalize(String(value ?? '').replace(/(\d),(?=\d)/g, '$1'));
  if (!parsePin(text)) return false;
  if (pinWords.test(text)) return true;
  const rest = text.replace(moneyAfterNumber, ' ').replace(moneyBeforeNumber, ' ').split(' ')
    .filter(word => !knownAmount || word !== String(knownAmount)).join(' ');
  return Boolean(parsePin(rest));
}
export function pinDigits(value) {
  return tokens(value).map((word, i, words) => {
    if (/^\d+$/.test(word)) return word;
    return !isGiveDo(words, i) && numbers.get(word) < 10 ? String(numbers.get(word)) : '';
  }).join('');
}
export function parsePin(value) {
  const digits = pinDigits(value);
  return digits.length >= 4 ? digits.slice(0,4) : null;
}
const commands = {
  repeat:'phir se|fir se|dobara|dubara|repeat|again|फिर से|दोबारा|marupadi|thirumba|மறுபடி|திரும்ப|abar|aabar|আবার|మళ్ళీ చెప్పండి|మళ్లీ చెప్పండి|వീണ്ടും പറയൂ|വീണ്ടും പറയൂ|ഒന്നുകൂടി പറയൂ|परत सांगा|पुन्हा सांगा|matte heli|matte helu|innomme|mattomme|ಮತ್ತೆ ಹೇಳಿ|ಮತ್ತೆ ಹೇಳು|ಇನ್ನೊಮ್ಮೆ|ಮತ್ತೊಮ್ಮೆ|ಇನ್ನೊಂದು ಸಲ|ಇನ್ನೊಂದ್ಸಲ',
  help:'madad|help|sahayata|मदद|உதவி|udhavi|সাহায্য|shahajjo|సహాయం|സഹായം|मदत|sahaya|ಸಹಾಯ',
  slower:'slower|dheere|dhire|slow|slowly|धीरे|மெதுவா|மெதுவாக|methuva|aste|আস্তে|నెమ్మదిగా|പതുക്കെ|हळू|nidhana|nidhanavagi|ನಿಧಾನ|ನಿಧಾನವಾಗಿ|ನಿಧಾನಕ್ಕೆ|ಮೆಲ್ಲಗೆ',
  stop:'band karo|बंद करो|niruthu|நிறுத்து|bondho|বন্ধ|ఆపండి|ఆపు|നിർത്തൂ|थांबा|nillisi|ನಿಲ್ಲಿಸಿ|ನಿಲ್ಲಿಸು|ಬಂದ್ ಮಾಡಿ'
};
// "I've been scammed / someone cheated me": anywhere in what was said, in any of the four languages.
// Heard at any point, BolPay stops all payments first and asks questions later (rule 16).
const scamWords = new RegExp("^(?:" + wordsOf(`scam scammed fraud cheat cheated thaga thagi thag dhokha dhoka loot looty mosadi emaatra emaathi
  protarona thokiye thokano mosapoya mosahoda vanchana phasavnuk फसव फसवणूक ಮೋಸ ವಂಚನೆ ವಂಚಿಸ ತಟ್ಟಿಸಿ മോസടി തട്ടിപ്പ് പറ്റിച്ച ചതി మోసం మోసపో మోసగ ठग ठगी धोखा फ्रॉड फ्राड लूट மோசடி ஏமாற்ற ஏமாந்த ஏமாத்த প্রতারণা প্রতারক ঠকি ঠকা ফ্রড জালিয়াত`).join("|") + ")", "u");
export function detectScam(value) {
  return tokens(value).some(w => scamWords.test(w));
}
export function detectCommand(value) {
  const text = ' ' + normalize(value) + ' ';
  return Object.keys(commands).find(command => (command !== 'stop' || tokens(value).length <= 3) &&
    commands[command].split('|').some(phrase => text.includes(' ' + normalize(phrase) + ' '))) || null;
}

// "How much did I pay this month?" Needs a how-much word, a month word and a word for money already paid, so
// "how much is this month's bill?" and "kitna bharna hai" (how much must I pay) are not taken for it.
const starts = list => new RegExp('^(?:' + wordsOf(list).join('|') + ')', 'u');
const howMuch = starts('much total kitna kitne kitni kul evlo evvalavu mottam koto mot कितन कुल எவ்வளவு எவ்ளோ மொத்த কত মোট ఎంత మొత్తం എത്ര ആകെ किती एकूण eshtu ottu ಎಷ್ಟು ಒಟ್ಟು');
const monthWord = starts('month mahin mahein maheen madham matham maasam masam mase महीन माह மாத மாச মাস నెల മാസ महिन tingal thingal ತಿಂಗಳ');
const alreadyPaid = starts(`paid spent spend bhara bhare bhari diya diye kharch kharach chukaya kattinen kattiyiru selavu diyechi dilam khoroch
  भरा भरे भरी दिया दिए दिये खर्च ख़र्च चुकाया चुकाए கட்டின கட்டியிரு கட்டிரு கட்டியுள் செலுத்தின செலுத்தியிரு செலவ செலவு দিয়েছি দিয়েছ দিলাম খরচ মিটিয়েছি కట్టాను కట్టా చెల్లించా ఖర్చ അടച്ചു അടച്ച ചെലവ भरले भरल दिले kattide kattidd kattidini ಕಟ್ಟಿದ ಕಟ್ಟಿದ್ದ ಕಟ್ಟಿದೀ ಕಟ್ಟಿದೆ ಪಾವತಿಸಿದ ಪಾವತಿಸಿದೆ ಕೊಟ್ಟಿದ ಕೊಟ್ಟೆ ಖರ್ಚ`);
const lastWord = wordsOf('last previous pichle pichhle pichla pichhla kadantha pona goto gato ager पिछले पिछला போன கடந்த গত আগের గత పోయిన കഴിഞ്ഞ मागच्या मागील गेल्या kaleda hindina ಕಳೆದ ಹಿಂದಿನ ಹೋದ');
const otherTime = starts('ago before year years week today yesterday saal hafte aaj साल हफ्त हफ़्त आज வருட வார இன்று நேற்று বছর সপ্তাহ আজ ವರ್ಷ ವಾರ ಇವತ್ತು ಇಂದು ನಿನ್ನೆ');
// Returns { last, intent } or null. last: the month before. intent: only one kind of bill.
export function detectPaidQuestion(value) {
  const words = tokens(value), has = pattern => words.some(word => pattern.test(word));
  if (!has(howMuch) || !has(monthWord) || has(otherTime) || words.some(word => /^\d+$/.test(word))) return null;
  if (!has(alreadyPaid) && !/(?:^| )did (?:i|we) pay(?= |$)/.test(words.join(' '))) return null;
  return { last: words.some(word => lastWord.includes(word)), intent: detectIntent(value) };
}

// Asking by voice for the two QR screens. A scan only opens the camera; paying still needs its own yes.
const scanWord = starts('స్కాన్ സ്കാൻ scan skan scanner स्कैन स्केन ஸ்கேன் স্ক্যান ಸ್ಕ್ಯಾನ್ ಸ್ಕ್ಯಾನ qr क्यूआर கியூஆர் কিউআর ಕ್ಯೂಆರ್');
const receivePhrase = /(?:^| )(?:get paid|receive money|collect money|show my (?:code|qr)|my qr|paise (?:lene|lena)|पैसे (?:लेने|लेना)|मेरा (?:कोड|क्यूआर)|பணம் (?:வாங்க|பெற)|টাকা (?:নেব|নিতে|নেবো)|ಹಣ (?:ಪಡೆ|ತಗೊ|ತೆಗೆದುಕೊ)|ದುಡ್ಡು (?:ತಗೊ|ಪಡೆ)|డబ్బు (?:తీసుకో|పొంద)|പണം (?:വാങ്ങ|സ്വീകരി)|पैसे (?:घ्याय|घ्या)|ನನ್ನ (?:ಕೋಡ್|ಕ್ಯೂಆರ್))/u;
export function detectQrRequest(value) {
  const text = normalize(value);
  if (detectYesNo(text) === 'no') return null;
  if (receivePhrase.test(text)) return 'receive';
  return tokens(text).some(word => scanWord.test(word)) ? 'scan' : null;
}
