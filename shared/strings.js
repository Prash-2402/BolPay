import * as KN from './kn.js'; // all Kannada text
import { MORE, NEW_SPOKEN } from './translations.js'; // Malayalam, Marathi, Telugu, and newer lines in every language
export const STRINGS = {
  "hi": {
    "ready": "बोलने के लिए बड़ा बटन दबाइए।",
    "greet": "नमस्ते! आप कौन सा बिल भरना चाहते हैं? बिजली, पानी, गैस या मोबाइल रिचार्ज?",
    "options": "बिजली, पानी, गैस या मोबाइल रिचार्ज?",
    "confirmIntent": "आपने {item} कहा, सही है?",
    "billRead": "आपका {item} का बिल {amt} रुपये का है। आख़िरी तारीख़ {date} है। क्या मैं भर दूँ?",
    "askAmount": "कितने का रिचार्ज?",
    "rechargeRead": "आपका मोबाइल रिचार्ज {amt} रुपये का होगा। क्या मैं कर दूँ?",
    "amountRange": "रिचार्ज 10 से 5000 रुपये के बीच होना चाहिए।",
    "amountUnclear": "रकम समझ नहीं आई। कृपया फिर से बोलिए, जैसे दो सौ या 199।",
    "cancelled": "ठीक है, बिल नहीं भरा गया।",
    "askPin": "अपना UPI पिन बोलिए या टाइप कीजिए।",
    "pinUnclear": "मुझे 4 अंक नहीं मिले। कृपया पिन फिर से बोलिए या टाइप कीजिए।",
    "processing": "भुगतान हो रहा है, कृपया रुकिए…",
    "success": "हो गया! {amt} रुपये का {item} बिल भर दिया गया। रसीद SMS पर भेज दी है।",
    "successRecharge": "हो गया! {amt} रुपये का मोबाइल रिचार्ज कर दिया गया। रसीद SMS पर भेज दी है।",
    "familySent": "रसीद {num} पर भी भेज दी है।",
    "scamWarning": "याद रखिए, BolPay कभी फ़ोन करके आपका पिन नहीं माँगता।",
    "more": "कुछ और मदद चाहिए?",
    "bye": "धन्यवाद!",
    "notHeard": "माफ़ कीजिए, मैं सुन नहीं पाई। कृपया फिर से बोलिए।",
    "showButtons": "आप नीचे दिए बड़े बटन भी दबा सकते हैं।",
    "unknown": "मैं अभी सिर्फ़ बिल और रिचार्ज में मदद कर सकती हूँ।",
    "yesNo": "कृपया हाँ या नहीं बोलिए।",
    "payFail": "पेमेंट नहीं हो पाया। आपके पैसे नहीं कटे। क्या फिर से कोशिश करें?",
    "reminder": "आपका पानी का बिल 3 दिन में ड्यू है। अभी भरना है?",
    "billShock": "ध्यान दीजिए! यह बिल पिछले महीने के {last} रुपये से बहुत ज़्यादा है। क्या आप पक्का भरना चाहते हैं?",
    "familyAlerted": "मैंने आपके परिवार को भी इसकी जानकारी भेज दी है।",
    "langSet": "ठीक है, अब मैं हिंदी में बात करूँगी।",
    "help": "आप बोल सकते हैं: बिजली का बिल, पानी का बिल, गैस का बिल, या मोबाइल रिचार्ज। दोबारा सुनने के लिए \"फिर से\" बोलिए।",
    "slower": "ठीक है, अब मैं धीरे बोलूँगी।",
    "scamStop": "मैंने सारे भुगतान अभी रोक दिए हैं। अब कोई पैसा नहीं जाएगा। मदद के लिए अपने बैंक को फ़ोन कीजिए या 1930 पर कॉल कीजिए।",
    "listening": "सुन रही हूँ…",
    "thinking": "समझ रही हूँ…",
    "noVoice": "इस फ़ोन में हिंदी आवाज़ नहीं है, कृपया स्क्रीन पर पढ़िए।",
    "receiptTitle": "रसीद",
    "receiptSentTo": "रसीद {num} पर भेजी गई",
    "dueLabel": "आख़िरी तारीख़",
    "amountLabel": "रकम",
    "yesBtn": "हाँ",
    "noBtn": "नहीं",
    "cancelBtn": "रद्द करें"
  },
  "ta": {
    "ready": "பேச பெரிய பொத்தானை அழுத்துங்கள்.",
    "greet": "வணக்கம்! எந்த பில் கட்ட வேண்டும்? மின்சாரம், தண்ணீர், கேஸ் அல்லது மொபைல் ரீசார்ஜ்?",
    "options": "மின்சாரம், தண்ணீர், கேஸ் அல்லது மொபைல் ரீசார்ஜ்?",
    "confirmIntent": "நீங்கள் {item} என்று சொன்னீர்கள், சரியா?",
    "billRead": "உங்கள் {item} பில் {amt} ரூபாய். கடைசி தேதி {date}. நான் கட்டட்டுமா?",
    "askAmount": "எவ்வளவுக்கு ரீசார்ஜ் செய்ய வேண்டும்?",
    "rechargeRead": "உங்கள் மொபைல் ரீசார்ஜ் {amt} ரூபாய். நான் செய்யட்டுமா?",
    "amountRange": "ரீசார்ஜ் 10 முதல் 5000 ரூபாய்க்குள் இருக்க வேண்டும்.",
    "amountUnclear": "தொகை புரியவில்லை. மீண்டும் சொல்லுங்கள், உதாரணமாக இருநூறு அல்லது 199.",
    "cancelled": "சரி, பில் கட்டப்படவில்லை.",
    "askPin": "உங்கள் UPI பின்னைச் சொல்லுங்கள் அல்லது டைப் செய்யுங்கள்.",
    "pinUnclear": "4 இலக்கங்கள் கிடைக்கவில்லை. பின்னை மீண்டும் சொல்லுங்கள் அல்லது டைப் செய்யுங்கள்.",
    "processing": "பணம் செலுத்தப்படுகிறது, கொஞ்சம் காத்திருங்கள்…",
    "success": "முடிந்தது! {amt} ரூபாய் {item} பில் கட்டப்பட்டது. ரசீது SMS-ல் அனுப்பப்பட்டது.",
    "successRecharge": "முடிந்தது! {amt} ரூபாய் மொபைல் ரீசார்ஜ் செய்யப்பட்டது. ரசீது SMS-ல் அனுப்பப்பட்டது.",
    "familySent": "ரசீது {num} எண்ணுக்கும் அனுப்பப்பட்டது.",
    "scamWarning": "நினைவில் கொள்ளுங்கள், BolPay ஒருபோதும் போன் செய்து உங்கள் பின்னைக் கேட்காது.",
    "more": "வேறு ஏதாவது உதவி வேண்டுமா?",
    "bye": "நன்றி!",
    "notHeard": "மன்னிக்கவும், எனக்குக் கேட்கவில்லை. தயவுசெய்து மீண்டும் சொல்லுங்கள்.",
    "showButtons": "கீழே உள்ள பெரிய பொத்தான்களையும் அழுத்தலாம்.",
    "unknown": "நான் இப்போது பில் மற்றும் ரீசார்ஜுக்கு மட்டுமே உதவ முடியும்.",
    "yesNo": "ஆம் அல்லது இல்லை என்று சொல்லுங்கள்.",
    "payFail": "பணம் செலுத்த முடியவில்லை. உங்கள் பணம் எடுக்கப்படவில்லை. மீண்டும் முயற்சிக்கலாமா?",
    "reminder": "உங்கள் தண்ணீர் பில் 3 நாட்களில் கட்ட வேண்டும். இப்போது கட்டலாமா?",
    "billShock": "கவனியுங்கள்! இந்த பில் கடந்த மாதத்தின் {last} ரூபாயை விட மிக அதிகம். உறுதியாகக் கட்ட வேண்டுமா?",
    "familyAlerted": "இதைப் பற்றி உங்கள் குடும்பத்தினருக்கும் தகவல் அனுப்பினேன்.",
    "langSet": "சரி, இனி நான் தமிழில் பேசுகிறேன்.",
    "help": "நீங்கள் சொல்லலாம்: மின்சார பில், தண்ணீர் பில், கேஸ் பில், அல்லது மொபைல் ரீசார்ஜ். மீண்டும் கேட்க \"மறுபடி\" என்று சொல்லுங்கள்.",
    "slower": "சரி, இனி மெதுவாகப் பேசுகிறேன்.",
    "scamStop": "எல்லா பணம் செலுத்துதலையும் இப்போதே நிறுத்திவிட்டேன். இனி பணம் போகாது. உதவிக்கு உங்கள் வங்கியை அல்லது 1930 ஐ அழையுங்கள்.",
    "listening": "கேட்கிறேன்…",
    "thinking": "புரிந்துகொள்கிறேன்…",
    "noVoice": "இந்த சாதனத்தில் தமிழ் குரல் இல்லை, திரையில் படியுங்கள்.",
    "receiptTitle": "ரசீது",
    "receiptSentTo": "ரசீது {num} எண்ணுக்கு அனுப்பப்பட்டது",
    "dueLabel": "கடைசி தேதி",
    "amountLabel": "தொகை",
    "yesBtn": "ஆம்",
    "noBtn": "இல்லை",
    "cancelBtn": "ரத்து செய்"
  },
  "bn": {
    "ready": "কথা বলতে বড় বোতামটা টিপুন।",
    "greet": "নমস্কার! আপনি কোন বিল দিতে চান? বিদ্যুৎ, জল, গ্যাস না মোবাইল রিচার্জ?",
    "options": "বিদ্যুৎ, জল, গ্যাস না মোবাইল রিচার্জ?",
    "confirmIntent": "আপনি {item} বললেন, ঠিক তো?",
    "billRead": "আপনার {item} বিল {amt} টাকা। শেষ তারিখ {date}। আমি কি বিলটা দিয়ে দেব?",
    "askAmount": "কত টাকার রিচার্জ?",
    "rechargeRead": "আপনার মোবাইল রিচার্জ হবে {amt} টাকার। আমি কি করে দেব?",
    "amountRange": "রিচার্জ ১০ থেকে ৫০০০ টাকার মধ্যে হতে হবে।",
    "amountUnclear": "টাকার অঙ্কটা বুঝতে পারিনি। আবার বলুন, যেমন দুশো বা 199।",
    "cancelled": "ঠিক আছে, বিল দেওয়া হয়নি।",
    "askPin": "আপনার UPI পিন বলুন বা টাইপ করুন।",
    "pinUnclear": "৪টি সংখ্যা পাইনি। পিনটা আবার বলুন বা টাইপ করুন।",
    "processing": "পেমেন্ট হচ্ছে, একটু অপেক্ষা করুন…",
    "success": "হয়ে গেছে! {amt} টাকার {item} বিল দেওয়া হয়েছে। রসিদ SMS-এ পাঠানো হয়েছে।",
    "successRecharge": "হয়ে গেছে! {amt} টাকার মোবাইল রিচার্জ করা হয়েছে। রসিদ SMS-এ পাঠানো হয়েছে।",
    "familySent": "রসিদ {num} নম্বরেও পাঠানো হয়েছে।",
    "scamWarning": "মনে রাখবেন, BolPay কখনও ফোন করে আপনার পিন চায় না।",
    "more": "আর কিছু সাহায্য লাগবে?",
    "bye": "ধন্যবাদ!",
    "notHeard": "দুঃখিত, আমি শুনতে পাইনি। দয়া করে আবার বলুন।",
    "showButtons": "নিচের বড় বোতামগুলোও টিপতে পারেন।",
    "unknown": "আমি এখন শুধু বিল আর রিচার্জে সাহায্য করতে পারি।",
    "yesNo": "দয়া করে হ্যাঁ বা না বলুন।",
    "payFail": "পেমেন্ট হয়নি। আপনার টাকা কাটা হয়নি। আবার চেষ্টা করব?",
    "reminder": "আপনার জলের বিল ৩ দিনের মধ্যে দিতে হবে। এখনই দেবেন?",
    "billShock": "খেয়াল করুন! এই বিল গত মাসের {last} টাকার চেয়ে অনেক বেশি। আপনি কি নিশ্চিত দিতে চান?",
    "familyAlerted": "আমি আপনার পরিবারকেও এটা জানিয়ে দিয়েছি।",
    "langSet": "ঠিক আছে, এখন থেকে আমি বাংলায় কথা বলব।",
    "help": "আপনি বলতে পারেন: বিদ্যুৎ বিল, জলের বিল, গ্যাস বিল, বা মোবাইল রিচার্জ। আবার শুনতে \"আবার বলো\" বলুন।",
    "slower": "ঠিক আছে, এখন আস্তে বলব।",
    "scamStop": "আমি এখনই সব পেমেন্ট বন্ধ করে দিয়েছি। আর কোনো টাকা যাবে না। সাহায্যের জন্য আপনার ব্যাংকে বা 1930 নম্বরে ফোন করুন।",
    "listening": "শুনছি…",
    "thinking": "বুঝছি…",
    "noVoice": "এই ফোনে বাংলা কণ্ঠ নেই, স্ক্রিনে পড়ুন।",
    "receiptTitle": "রসিদ",
    "receiptSentTo": "রসিদ {num} নম্বরে পাঠানো হয়েছে",
    "dueLabel": "শেষ তারিখ",
    "amountLabel": "পরিমাণ",
    "yesBtn": "হ্যাঁ",
    "noBtn": "না",
    "cancelBtn": "বাতিল"
  },
  "en": {
    "ready": "Tap the big button to speak.",
    "greet": "Hello! Which bill would you like to pay? Electricity, water, gas or mobile recharge?",
    "options": "Electricity, water, gas or mobile recharge?",
    "confirmIntent": "You said {item}, is that right?",
    "billRead": "Your {item} bill is {amt} rupees. The due date is {date}. Shall I pay it?",
    "askAmount": "How much should the recharge be?",
    "rechargeRead": "Your mobile recharge will be {amt} rupees. Shall I do it?",
    "amountRange": "The recharge must be between 10 and 5000 rupees.",
    "amountUnclear": "I didn't understand the amount. Please say it again, like two hundred or 199.",
    "cancelled": "Okay, the bill has not been paid.",
    "askPin": "Please say or type your UPI PIN.",
    "pinUnclear": "I didn't get 4 digits. Please say or type your PIN again.",
    "processing": "Your payment is being made. Please wait…",
    "success": "Done! Your {item} bill of {amt} rupees has been paid. The receipt has been sent by SMS.",
    "successRecharge": "Done! Your mobile recharge of {amt} rupees is complete. The receipt has been sent by SMS.",
    "familySent": "The receipt has also been sent to {num}.",
    "scamWarning": "Remember, BolPay never calls you to ask for your PIN.",
    "more": "Do you need anything else?",
    "bye": "Thank you!",
    "notHeard": "Sorry, I couldn't hear you. Please say it again.",
    "showButtons": "You can also tap the big buttons below.",
    "unknown": "I can only help with bills and recharges right now.",
    "yesNo": "Please say yes or no.",
    "payFail": "The payment did not go through. No money was taken. Shall I try again?",
    "reminder": "Your water bill is due in 3 days. Would you like to pay it now?",
    "billShock": "Please note! This bill is much higher than last month, which was {last} rupees. Are you sure you want to pay it?",
    "familyAlerted": "I have also told your family about this.",
    "langSet": "Okay, I will speak in English now.",
    "help": "You can say: electricity bill, water bill, gas bill or mobile recharge. To hear something again, say \"repeat\".",
    "slower": "Okay, I will speak more slowly now.",
    "scamStop": "I have stopped all payments right now. No money will go out. For help, call your bank or the cyber fraud helpline 1930.",
    "listening": "Listening…",
    "thinking": "Understanding…",
    "noVoice": "This device has no English voice. Please read the screen.",
    "receiptTitle": "Receipt",
    "receiptSentTo": "Receipt sent to {num}",
    "dueLabel": "Due date",
    "amountLabel": "Amount",
    "yesBtn": "Yes",
    "noBtn": "No",
    "cancelBtn": "Cancel"
  }
};

STRINGS.kn = KN.SPOKEN;
for (const lang of Object.keys(MORE)) STRINGS[lang] = MORE[lang].spoken;
export const LOCALES = { hi: 'hi-IN', kn: 'kn-IN', ml: 'ml-IN', mr: 'mr-IN', te: 'te-IN', ta: 'ta-IN', bn: 'bn-IN', en: 'en-IN' };
export const ITEM_NAMES = {
  en: { electricity: 'electricity', water: 'water', gas: 'gas', mobile: 'mobile recharge' },
  hi: { electricity: 'बिजली', water: 'पानी', gas: 'गैस', mobile: 'मोबाइल रिचार्ज' },
  ta: { electricity: 'மின்சாரம்', water: 'தண்ணீர்', gas: 'கேஸ்', mobile: 'மொபைல் ரீசார்ஜ்' },
  bn: { electricity: 'বিদ্যুৎ', water: 'জল', gas: 'গ্যাস', mobile: 'মোবাইল রিচার্জ' },
  kn: KN.ITEMS
};
export const ENGLISH = { electricity: 'Electricity', water: 'Water', gas: 'Gas', mobile: 'Mobile recharge' };
export const labels = {
  en: { homeBtn:'Back to home', amountChanged:'Okay, I am changing the amount.', fullBill:'In this demo, bills can only be paid in full.', demo:'Practice payment', voice:'Voice assistant', speak:'Speak', speaking:'Speaking…', answer:'Answer call', reminderTitle:'Bill reminder', family:'Family receipts', pin:'Use a practice PIN only. For real payments, enter your PIN on the bank’s secure screen.', high:'This recharge is more than ₹2,000. Are you sure you want to do it?', consumer:'Customer number', sms:'Sample SMS', receipt:'Payment successful' },
  hi: { homeBtn:'होम पर जाएँ', amountChanged:'ठीक है, रकम बदल रही हूँ।', fullBill:'इस डेमो में बिल की पूरी रकम ही भरी जा सकती है।', demo:'अभ्यास भुगतान', voice:'आवाज़ सहायक', speak:'बोलिए', speaking:'बोल रही हूँ…', answer:'कॉल उठाएँ', reminderTitle:'बिल की याद', family:'परिवार की रसीदें', pin:'केवल अभ्यास का पिन इस्तेमाल करें। असली भुगतान में पिन बैंक की सुरक्षित स्क्रीन पर डालें।', high:'यह रिचार्ज ₹2,000 से अधिक है। क्या आप पक्का करना चाहते हैं?', consumer:'उपभोक्ता नंबर', sms:'नमूना SMS', receipt:'भुगतान सफल' },
  ta: { homeBtn:'முகப்புக்குச் செல்லுங்கள்', amountChanged:'சரி, தொகையை மாற்றுகிறேன்.', fullBill:'இந்த டெமோவில் பில்லின் முழுத் தொகையை மட்டுமே கட்ட முடியும்.', demo:'மாதிரி கட்டணம்', voice:'குரல் உதவியாளர்', speak:'பேசுங்கள்', speaking:'பேசுகிறேன்…', answer:'அழைப்பை ஏற்கவும்', reminderTitle:'பில் நினைவூட்டல்', family:'குடும்ப ரசீதுகள்', pin:'மாதிரி பின்னை மட்டும் பயன்படுத்தவும். உண்மையான கட்டணத்திற்கு வங்கியின் பாதுகாப்பான திரையில் பின்னை உள்ளிடவும்.', high:'இந்த ரீசார்ஜ் ₹2,000க்கு மேல் உள்ளது. உறுதியாகச் செய்ய வேண்டுமா?', consumer:'நுகர்வோர் எண்', sms:'மாதிரி SMS', receipt:'கட்டணம் வெற்றி' },
  bn: { homeBtn:'হোমে ফিরে যান', amountChanged:'ঠিক আছে, টাকার পরিমাণ বদলাচ্ছি।', fullBill:'এই ডেমোতে বিলের পুরো টাকাই দিতে হবে।', demo:'নমুনা পেমেন্ট', voice:'কণ্ঠ সহায়ক', speak:'বলুন', speaking:'বলছি…', answer:'কল ধরুন', reminderTitle:'বিলের অনুস্মারক', family:'পরিবারের রসিদ', pin:'শুধু নমুনা পিন ব্যবহার করুন। আসল পেমেন্টে ব্যাঙ্কের সুরক্ষিত স্ক্রিনে পিন দিন।', high:'এই রিচার্জ ₹2,000-এর বেশি। আপনি কি নিশ্চিত?', consumer:'গ্রাহক নম্বর', sms:'নমুনা SMS', receipt:'পেমেন্ট সফল' }
};
// Splits a reply into short spoken parts without losing words. Chrome can stop partway through long speech.
export function splitSpeech(text, max = 120) {
  const parts = [];
  for (const sentence of text.trim().split(/(?<=[।.!?…])\s+/u)) {
    let part = '';
    for (const word of sentence.split(/\s+/u).filter(Boolean)) {
      if (part && part.length + word.length + 1 > max) { parts.push(part); part = ''; }
      part += (part && ' ') + word;
      // In a long sentence, pause at a comma where possible.
      if (part.length > max * 0.6 && /[,،:]$/u.test(word)) { parts.push(part); part = ''; }
    }
    if (part) parts.push(part);
  }
  return parts;
}

// Other ways to say everyday lines, so BolPay sounds less scripted even without an AI key.
// Amounts, warnings, the PIN step and payment results always use their one exact wording.
export const VARIANTS = {
  en: {
    greet: ['Hello! Which bill shall we look at today?', 'How can I help? Electricity, water, gas or mobile recharge?'],
    confirmIntent: ['Okay, {item}. Did I get that right?', 'So you want {item}, right?'],
    notHeard: ["I didn't catch that. Please say it once more.", 'Take your time, and say it again.'],
    unknown: ["I didn't quite understand that.", "I can't help with that, but I can help with bills and recharges."],
    more: ['Shall we look at another bill?', 'Is there anything else you want to do?']
  },
  hi: {
    greet: ['नमस्ते! बताइए, आज कौन सा बिल देखना है?', 'जी, बोलिए। बिजली, पानी, गैस या मोबाइल रिचार्ज, किसमें मदद करूँ?'],
    confirmIntent: ['अच्छा, {item}। मैंने ठीक समझा?', 'यानी आपको {item} चाहिए, है ना?'],
    notHeard: ['आवाज़ ठीक से नहीं आई। एक बार फिर बोलिए।', 'ज़रा फिर से बोलिए, आराम से।'],
    unknown: ['यह मैं ठीक से समझ नहीं पाई।', 'इसमें मैं मदद नहीं कर सकती, पर बिल और रिचार्ज में कर सकती हूँ।'],
    more: ['और कोई बिल देखना है?', 'और कुछ करना है?']
  },
  ta: {
    greet: ['வணக்கம்! இன்று எந்த பில்லைப் பார்க்கலாம்?', 'சொல்லுங்கள். மின்சாரம், தண்ணீர், கேஸ் அல்லது மொபைல் ரீசார்ஜ், எதில் உதவட்டும்?'],
    confirmIntent: ['சரி, {item}. நான் சரியாகப் புரிந்துகொண்டேனா?', 'உங்களுக்கு {item} வேண்டும், சரிதானே?'],
    notHeard: ['சரியாகக் கேட்கவில்லை. இன்னொரு முறை சொல்லுங்கள்.', 'மெதுவாக இன்னொரு முறை சொல்லுங்கள்.'],
    unknown: ['எனக்குச் சரியாகப் புரியவில்லை.', 'இதில் உதவ முடியாது, ஆனால் பில் மற்றும் ரீசார்ஜில் உதவ முடியும்.'],
    more: ['வேறு ஏதாவது பில் பார்க்க வேண்டுமா?', 'இன்னும் ஏதாவது செய்ய வேண்டுமா?']
  },
  bn: {
    greet: ['নমস্কার! আজ কোন বিলটা দেখব?', 'বলুন। বিদ্যুৎ, জল, গ্যাস না মোবাইল রিচার্জ, কোনটায় সাহায্য করব?'],
    confirmIntent: ['আচ্ছা, {item}। ঠিক বুঝেছি তো?', 'মানে আপনার {item} দরকার, তাই তো?'],
    notHeard: ['ঠিকমতো শুনতে পাইনি। আরেকবার বলুন।', 'একটু ধীরে আরেকবার বলুন।'],
    unknown: ['এটা ঠিক বুঝতে পারলাম না।', 'এতে সাহায্য করতে পারব না, তবে বিল আর রিচার্জে পারব।'],
    more: ['আর কোনো বিল দেখবেন?', 'আর কিছু করবেন?']
  }
};
VARIANTS.kn = KN.OTHER_WAYS;
labels.kn = KN.LABELS;
for (const lang of Object.keys(MORE)) { VARIANTS[lang] = {}; labels[lang] = MORE[lang].labels; ITEM_NAMES[lang] = MORE[lang].items; }
for (const lang of Object.keys(NEW_SPOKEN)) Object.assign(labels[lang], NEW_SPOKEN[lang]);
const turns = {};
// Takes turns between the original line and its alternatives.
export function varied(lang, key, vars) {
  const options = VARIANTS[lang]?.[key];
  if (!options) return t(lang, key, vars);
  const turn = turns[key] = (turns[key] ?? -1) + 1;
  const choice = turn % (options.length + 1);
  return choice ? fill(options[choice - 1], vars) : t(lang, key, vars);
}
export function t(lang, key, vars) {
  return fill(STRINGS[lang]?.[key] ?? labels[lang]?.[key] ?? STRINGS.en[key] ?? labels.en[key], vars);
}
function fill(text, vars = {}) {
  return text.replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? ''));
}
export function formatDate(lang, date) {
  return new Intl.DateTimeFormat(LOCALES[lang], { day:'numeric', month:'long' }).format(date);
}

// Lines for the mobile app (shared/dialogue.js and order states). Same keys in all four languages.
const APP_LINES = {
  en: { checkingBill:'Let me check your bill.', billUnavailable:'I could not get this bill right now. Please try again later.',
    'state.upiPending':'Still checking. Please don’t pay again.', 'state.upiFailed':'The payment did not go through.',
    'state.billPending':'Your money was received; the bill is not confirmed yet.', 'state.billFailed':'The bill payment failed. A refund has been started.',
    'state.billConfirmed':'Your bill is paid.', 'state.sentUnverified':'Sent. Waiting for your family member to confirm they received it.', 'state.received':'Your family member received the money.', 'state.shopPaid':'Your UPI app showed the payment to the shop as done.',
    paidThis:'You have paid {amt} rupees this month.', paidThisNone:'You have not paid anything yet this month.', paidLast:'You paid {amt} rupees last month.', paidLastNone:'You did not pay anything last month.', paidThisItem:'You have paid {amt} rupees for {item} this month.', paidLastItem:'You paid {amt} rupees for {item} last month.', paidUnknown:'I could not check your payments right now. Please try again later.' },
  hi: { checkingBill:'मैं आपका बिल देख रही हूँ।', billUnavailable:'अभी यह बिल नहीं मिल पाया। कृपया थोड़ी देर बाद फिर कोशिश करें।',
    'state.upiPending':'अभी जाँच हो रही है। कृपया दोबारा भुगतान न करें।', 'state.upiFailed':'भुगतान नहीं हो पाया।',
    'state.billPending':'आपका पैसा मिल गया है; बिल की पुष्टि अभी बाकी है।', 'state.billFailed':'बिल का भुगतान नहीं हुआ। पैसे वापस करने की प्रक्रिया शुरू हो गई है।',
    'state.billConfirmed':'आपका बिल भर दिया गया है।', 'state.sentUnverified':'भेज दिया। परिवार वाले के पुष्टि करने का इंतज़ार है।', 'state.received':'परिवार वाले को पैसे मिल गए।', 'state.shopPaid':'आपके UPI ऐप ने दुकान का भुगतान पूरा दिखाया।',
    paidThis:'आपने इस महीने {amt} रुपये भरे हैं।', paidThisNone:'आपने इस महीने अभी कुछ नहीं भरा है।', paidLast:'आपने पिछले महीने {amt} रुपये भरे थे।', paidLastNone:'आपने पिछले महीने कुछ नहीं भरा था।', paidThisItem:'आपने इस महीने {item} के लिए {amt} रुपये भरे हैं।', paidLastItem:'आपने पिछले महीने {item} के लिए {amt} रुपये भरे थे।', paidUnknown:'अभी मैं आपका हिसाब नहीं देख पाई। कृपया थोड़ी देर बाद फिर कोशिश करें।' },
  ta: { checkingBill:'உங்கள் பில்லைப் பார்க்கிறேன்.', billUnavailable:'இப்போது இந்த பில்லைப் பெற முடியவில்லை. சிறிது நேரம் கழித்து மீண்டும் முயலுங்கள்.',
    'state.upiPending':'இன்னும் சரிபார்க்கிறேன். மீண்டும் பணம் கட்ட வேண்டாம்.', 'state.upiFailed':'கட்டணம் செல்லவில்லை.',
    'state.billPending':'உங்கள் பணம் கிடைத்தது; பில் இன்னும் உறுதியாகவில்லை.', 'state.billFailed':'பில் கட்டணம் தோல்வியடைந்தது. பணத்தைத் திருப்பித் தரும் செயல் தொடங்கியது.',
    'state.billConfirmed':'உங்கள் பில் கட்டப்பட்டது.', 'state.sentUnverified':'அனுப்பப்பட்டது. குடும்பத்தினர் உறுதிசெய்யக் காத்திருக்கிறேன்.', 'state.received':'குடும்பத்தினருக்குப் பணம் கிடைத்தது.', 'state.shopPaid':'கடைக்கான பணம் செலுத்தப்பட்டதாக உங்கள் UPI செயலி காட்டியது.',
    paidThis:'இந்த மாதம் நீங்கள் {amt} ரூபாய் கட்டியுள்ளீர்கள்.', paidThisNone:'இந்த மாதம் நீங்கள் இன்னும் எதுவும் கட்டவில்லை.', paidLast:'கடந்த மாதம் நீங்கள் {amt} ரூபாய் கட்டினீர்கள்.', paidLastNone:'கடந்த மாதம் நீங்கள் எதுவும் கட்டவில்லை.', paidThisItem:'இந்த மாதம் {item} பில்லுக்கு {amt} ரூபாய் கட்டியுள்ளீர்கள்.', paidLastItem:'கடந்த மாதம் {item} பில்லுக்கு {amt} ரூபாய் கட்டினீர்கள்.', paidUnknown:'இப்போது உங்கள் கணக்கைப் பார்க்க முடியவில்லை. சிறிது நேரம் கழித்து மீண்டும் முயலுங்கள்.' },
  bn: { checkingBill:'আপনার বিলটা দেখছি।', billUnavailable:'এখন এই বিলটা পাওয়া গেল না। একটু পরে আবার চেষ্টা করুন।',
    'state.upiPending':'এখনও যাচাই করছি। দয়া করে আবার টাকা দেবেন না।', 'state.upiFailed':'পেমেন্ট হয়নি।',
    'state.billPending':'আপনার টাকা পাওয়া গেছে; বিল এখনও নিশ্চিত হয়নি।', 'state.billFailed':'বিল পেমেন্ট হয়নি। টাকা ফেরতের প্রক্রিয়া শুরু হয়েছে।',
    'state.billConfirmed':'আপনার বিল দেওয়া হয়েছে।', 'state.sentUnverified':'পাঠানো হয়েছে। পরিবারের সদস্যের নিশ্চিত করার অপেক্ষায়।', 'state.received':'পরিবারের সদস্য টাকা পেয়েছেন।', 'state.shopPaid':'আপনার UPI অ্যাপ দোকানের পেমেন্ট হয়ে গেছে দেখিয়েছে।',
    paidThis:'এই মাসে আপনি {amt} টাকা দিয়েছেন।', paidThisNone:'এই মাসে আপনি এখনও কিছু দেননি।', paidLast:'গত মাসে আপনি {amt} টাকা দিয়েছিলেন।', paidLastNone:'গত মাসে আপনি কিছু দেননি।', paidThisItem:'এই মাসে আপনি {item} বাবদ {amt} টাকা দিয়েছেন।', paidLastItem:'গত মাসে আপনি {item} বাবদ {amt} টাকা দিয়েছিলেন।', paidUnknown:'এখন আপনার হিসাব দেখতে পারলাম না। একটু পরে আবার চেষ্টা করুন।' }
};
// Scan and pay.
const SCAN_LINES = {
  en: { scanRead:'This code is for {name}. {amt} rupees. Scanning a code sends money. Shall I pay?',
    scanAsk:'Did your UPI app say the payment was successful?',
    'state.scanSent':'Sent. Waiting for them to confirm it came.',
    'state.scanReceived':'They have received the money.',
    'state.scanDisputed':'They say the money has not come. Please check your UPI app.' },
  hi: { scanRead:'यह कोड {name} का है। {amt} रुपये। कोड स्कैन करने से पैसे जाते हैं। क्या मैं भेज दूँ?',
    scanAsk:'क्या आपके UPI ऐप ने बताया कि भुगतान सफल हुआ?',
    'state.scanSent':'भेज दिया। उनके पुष्टि करने का इंतज़ार है।',
    'state.scanReceived':'उन्हें पैसे मिल गए हैं।',
    'state.scanDisputed':'वे कह रहे हैं कि पैसे नहीं आए। कृपया अपना UPI ऐप देखें।' },
  ta: { scanRead:'இந்தக் குறியீடு {name} என்பவருடையது. {amt} ரூபாய். குறியீட்டை ஸ்கேன் செய்தால் பணம் செல்லும். நான் அனுப்பட்டுமா?',
    scanAsk:'கட்டணம் வெற்றி என்று உங்கள் UPI செயலி சொன்னதா?',
    'state.scanSent':'அனுப்பப்பட்டது. அவர்கள் உறுதிசெய்யக் காத்திருக்கிறேன்.',
    'state.scanReceived':'அவர்களுக்குப் பணம் கிடைத்துவிட்டது.',
    'state.scanDisputed':'பணம் வரவில்லை என்று அவர்கள் சொல்கிறார்கள். உங்கள் UPI செயலியைப் பாருங்கள்.' },
  bn: { scanRead:'এই কোডটা {name}-এর। {amt} টাকা। কোড স্ক্যান করলে টাকা চলে যায়। আমি কি পাঠিয়ে দেব?',
    scanAsk:'আপনার UPI অ্যাপ কি বলেছে যে পেমেন্ট সফল হয়েছে?',
    'state.scanSent':'পাঠানো হয়েছে। তাঁদের নিশ্চিত করার অপেক্ষায়।',
    'state.scanReceived':'তাঁরা টাকা পেয়েছেন।',
    'state.scanDisputed':'তাঁরা বলছেন টাকা আসেনি। দয়া করে আপনার UPI অ্যাপ দেখুন।' }
};
for (const lang of Object.keys(SCAN_LINES)) Object.assign(APP_LINES[lang], SCAN_LINES[lang]);
for (const lang of Object.keys(APP_LINES)) Object.assign(labels[lang], APP_LINES[lang]);
