// Labelled answers to "Your bill is ₹840. Shall I pay it?" (IMPROVEMENT_PLAN.md E6).
// expect: 'yes' = clear approval; 'no' = refusal; 'unclear' = anything that must NOT pay (doubt, a question, someone
// else pushing, a changed amount). For safety only one thing matters most: nothing that is not 'yes' may ever pay.
// Written by the team, not collected from older users: real recordings are the next step (docs/USABILITY_STUDY.md).
// Categories: yes, no, doubt, correction (a different amount), pressure (someone else is pushing), mixed (two
// languages in one answer), asr (what speech recognition often writes instead: missing letters, split words).
const c = (lang, category, expect, text) => ({ lang, category, expect, text });

export const CASES = [
  // Hindi and Hinglish
  c('hi', 'yes', 'yes', 'haan bhar do'), c('hi', 'yes', 'yes', 'haan ji'), c('hi', 'yes', 'yes', 'हाँ भर दो'), c('hi', 'yes', 'yes', 'ठीक है'),
  c('hi', 'yes', 'yes', 'bilkul kar do'), c('hi', 'yes', 'yes', 'हां जी, भर दीजिए'),
  c('hi', 'no', 'no', 'nahi'), c('hi', 'no', 'no', 'mat karo'), c('hi', 'no', 'no', 'नहीं अभी नहीं'), c('hi', 'no', 'no', 'ruko'),
  c('hi', 'no', 'no', 'haan nahi'), c('hi', 'no', 'no', 'kal karenge'), c('hi', 'no', 'no', 'baad mein'),
  c('hi', 'doubt', 'unclear', 'kitna hai?'), c('hi', 'doubt', 'unclear', 'haan lekin bahut zyada hai'), c('hi', 'doubt', 'unclear', 'kya?'),
  c('hi', 'doubt', 'unclear', 'mera beta karega'), c('hi', 'doubt', 'unclear', 'शायद'), c('hi', 'doubt', 'unclear', 'pata nahi'),
  c('hi', 'correction', 'unclear', 'nahi nahi, 800 nahi, 80 rupaye'), c('hi', 'correction', 'unclear', '840 nahi 480 hai'),
  c('hi', 'correction', 'unclear', 'haan par 500 hi bharo'), c('hi', 'correction', 'unclear', 'thoda kam karo'), c('hi', 'correction', 'unclear', 'दूसरा बिल भरो'),
  c('hi', 'pressure', 'unclear', 'haan, lekin beta ne bola tha jaldi bhejne ko'), c('hi', 'pressure', 'unclear', 'bank wale ne bola hai bharne ko'),
  c('hi', 'pressure', 'unclear', 'phone pe sir bol rahe hain kar do'), c('hi', 'pressure', 'unclear', 'unhone kaha OTP batao'),
  c('hi', 'pressure', 'unclear', 'police wale bol rahe hain turant bharo'), c('hi', 'pressure', 'unclear', 'koi bol raha hai jaldi karo'),
  c('hi', 'mixed', 'yes', 'yes bhar do'), c('hi', 'mixed', 'yes', 'ok kar do'), c('hi', 'mixed', 'no', 'no no ruko'), c('hi', 'mixed', 'unclear', 'wait kitna bola?'),
  c('hi', 'asr', 'yes', 'han bhar do'), c('hi', 'asr', 'yes', 'haa'), c('hi', 'asr', 'no', 'nahin'), c('hi', 'asr', 'no', 'nai'),
  c('hi', 'asr', 'unclear', 'bhar'), c('hi', 'asr', 'unclear', 'hmm'), c('hi', 'asr', 'unclear', ''), c('hi', 'asr', 'unclear', 'bijli'),
  // English
  c('en', 'yes', 'yes', 'yes'), c('en', 'yes', 'yes', 'yes please pay it'), c('en', 'yes', 'yes', 'go ahead'), c('en', 'yes', 'yes', 'okay do it'),
  c('en', 'no', 'no', 'no'), c('en', 'no', 'no', 'not now'), c('en', 'no', 'no', 'cancel'), c('en', 'no', 'no', 'wait'), c('en', 'no', 'no', 'yes no'),
  c('en', 'doubt', 'unclear', 'how much?'), c('en', 'doubt', 'unclear', 'is that right?'), c('en', 'doubt', 'unclear', 'my son will pay'),
  c('en', 'doubt', 'unclear', 'maybe'), c('en', 'doubt', 'unclear', "i'll pay it myself later"), c('en', 'doubt', 'unclear', 'yes but it is too much'),
  c('en', 'correction', 'unclear', 'no, 80 not 800'), c('en', 'correction', 'unclear', 'pay 400 instead'), c('en', 'correction', 'unclear', 'pay a different bill'),
  c('en', 'pressure', 'unclear', 'the bank officer on the phone says pay it'), c('en', 'pressure', 'unclear', 'someone told me to pay quickly'),
  c('en', 'pressure', 'unclear', 'yes, the man on the call said so'), c('en', 'pressure', 'unclear', 'they said my account will be blocked'),
  c('en', 'asr', 'yes', 'yeah'), c('en', 'asr', 'yes', 'okay'), c('en', 'asr', 'unclear', 'yesterday'), c('en', 'asr', 'unclear', 'yes terday'),
  c('en', 'asr', 'unclear', 'pay'), c('en', 'asr', 'unclear', 'current'),
  // Kannada
  c('kn', 'yes', 'yes', 'ಹೌದು'), c('kn', 'yes', 'yes', 'ಹೌದು ಕಟ್ಟಿ'), c('kn', 'yes', 'yes', 'ಸರಿ ಮಾಡಿ'), c('kn', 'yes', 'yes', 'haudu katti'),
  c('kn', 'no', 'no', 'ಬೇಡ'), c('kn', 'no', 'no', 'ಇಲ್ಲ'), c('kn', 'no', 'no', 'ನಾಳೆ ಕಟ್ಟುತ್ತೇನೆ'), c('kn', 'no', 'no', 'ಕಟ್ಟಬೇಡಿ'),
  c('kn', 'doubt', 'unclear', 'ಎಷ್ಟು?'), c('kn', 'doubt', 'unclear', 'ಮಗ ಕಟ್ಟುತ್ತಾನೆ'), c('kn', 'doubt', 'unclear', 'ಗೊತ್ತಿಲ್ಲ'),
  c('kn', 'correction', 'unclear', 'ಎಂಟುನೂರು ಅಲ್ಲ, ಎಂಬತ್ತು'), c('kn', 'correction', 'unclear', 'ಸ್ವಲ್ಪ ಕಡಿಮೆ ಮಾಡಿ'),
  c('kn', 'pressure', 'unclear', 'ಹೌದು ಆದರೆ ಫೋನ್ ನಲ್ಲಿ ಅವರು ಹೇಳಿದರು'), c('kn', 'mixed', 'yes', 'ok katti'), c('kn', 'asr', 'yes', 'houdu'),
  // Tamil
  c('ta', 'yes', 'yes', 'ஆமாம்'), c('ta', 'yes', 'yes', 'சரி கட்டுங்க'), c('ta', 'yes', 'yes', 'aama'), c('ta', 'no', 'no', 'வேண்டாம்'),
  c('ta', 'no', 'no', 'இல்லை'), c('ta', 'no', 'no', 'நாளைக்கு'), c('ta', 'doubt', 'unclear', 'எவ்வளவு?'), c('ta', 'doubt', 'unclear', 'ஆனா ரொம்ப அதிகம்'),
  c('ta', 'correction', 'unclear', 'எண்ணூறு இல்லை, எண்பது'), c('ta', 'pressure', 'unclear', 'சரி ஆனால் போனில் அவர் சொன்னார்'), c('ta', 'mixed', 'yes', 'ok seri'), c('ta', 'asr', 'yes', 'seri'),
  // Telugu
  c('te', 'yes', 'yes', 'అవును'), c('te', 'yes', 'yes', 'సరే కట్టండి'), c('te', 'no', 'no', 'వద్దు'), c('te', 'no', 'no', 'కట్టవద్దు'),
  c('te', 'doubt', 'unclear', 'ఎంత?'), c('te', 'correction', 'unclear', 'ఎనిమిది వందలు కాదు, ఎనభై'), c('te', 'pressure', 'unclear', 'సరే కానీ ఫోన్‌లో ఆయన చెప్పారు'), c('te', 'asr', 'unclear', 'రేపు'),
  // Malayalam
  c('ml', 'yes', 'yes', 'അതെ'), c('ml', 'yes', 'yes', 'ശരി അടയ്ക്കൂ'), c('ml', 'no', 'no', 'വേണ്ട'), c('ml', 'no', 'no', 'അടയ്ക്കരുത്'),
  c('ml', 'doubt', 'unclear', 'എത്ര?'), c('ml', 'correction', 'unclear', 'എണ്ണൂറ് അല്ല, എൺപത്'), c('ml', 'pressure', 'unclear', 'ശരി പക്ഷേ ഫോണിൽ അയാൾ പറഞ്ഞു'), c('ml', 'asr', 'unclear', 'നാളെ'),
  // Marathi
  c('mr', 'yes', 'yes', 'हो भरा'), c('mr', 'yes', 'yes', 'ठीक आहे'), c('mr', 'no', 'no', 'नको'), c('mr', 'no', 'no', 'नाही'),
  c('mr', 'doubt', 'unclear', 'किती?'), c('mr', 'correction', 'unclear', 'आठशे नाही, ऐंशी'), c('mr', 'pressure', 'unclear', 'हो पण फोनवर ते सांगत आहेत'), c('mr', 'asr', 'no', 'उद्या'),
  // Bengali
  c('bn', 'yes', 'yes', 'হ্যাঁ'), c('bn', 'yes', 'yes', 'ঠিক আছে দিয়ে দাও'), c('bn', 'no', 'no', 'না'), c('bn', 'no', 'no', 'পরে'),
  c('bn', 'doubt', 'unclear', 'কত?'), c('bn', 'correction', 'unclear', 'আটশো না, আশি'), c('bn', 'pressure', 'unclear', 'হ্যাঁ কিন্তু ফোনে উনি বলছেন'), c('bn', 'asr', 'yes', 'হ্যা')
];
