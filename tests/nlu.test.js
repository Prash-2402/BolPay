import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize,tokens,levenshtein,fuzzyEq,detectIntent,detectYesNo,detectScript,detectLanguageName,romanHint,parseAmount,parsePin,detectCommand,detectRetry,pinDigits,afterCorrection,chosenAmount,mentionsAmount,mayHoldPin } from '../shared/nlu.js';
import { mockPay,getBill,unusual } from '../shared/billers.js';
import { t,STRINGS,VARIANTS,varied,splitSpeech } from '../shared/strings.js';
import { cleanReply,cleanResult } from '../public/js/assistant.js';

function cases(name,fn,rows) {
  for (const [args,expected] of rows) test(name + ' · ' + JSON.stringify(args),() => {
    assert.deepEqual(fn(...(Array.isArray(args) ? args : [args])),expected);
  });
}
cases('normalize',normalize,[['Café—OK!','cafe ok'],['₹१२৩௪','₹1234'],['হ্যাঁ।','হ্যাঁ'],[' रिचार्ज   करो!','रिचार्ज करो']]);
cases('tokens',tokens,[['  do   sau!',['do','sau']],['',[]]]);
cases('distance',levenshtein,[[['kitten','sitting'],3],[['','abc'],3]]);
cases('fuzzy',fuzzyEq,[[['gax','gas'],false],[['bijla','bijli'],true],[['recxargx','recharge'],true],[['abxxxx','abbbbb'],false]]);
cases('intent',detectIntent,[['bijlee','electricity'],['biji','electricity'],['बिजली का बिल','electricity'],['மின் பில்','electricity'],['বিদ্যুৎ bill','electricity'],['thanni venum','water'],['পানি','water'],['குடிநீர்','water'],['cylindar','gas'],['গ্যাস','gas'],['রিচার্জ','mobile'],['மொபைல்','mobile'],['फोन','mobile'],['water gas','water'],['gas water','gas'],['gas water jal','water'],['mausam kaisa hai',null],['gasoline',null]]);
cases('yes/no',detectYesNo,[[['haan nahi','hi'],'no'],[['bhar do na','hi'],'yes'],[['na','hi'],null],[['na','bn'],'no'],[['aamaa','ta'],'yes'],[['வேண்டாம்','ta'],'no'],[['হ্যাঁ না','hi'],'no'],[['cancel karo','hi'],'no'],[['না','bn'],'no'],[['সময়','bn'],null],[['okay','ta'],'yes']]);
cases('script',detectScript,[['123',null],['দাও','bn'],['தமிழ்','ta'],['बिजली','hi'],['अ বাংলা','bn']]);
cases('language name',detectLanguageName,[['तमिल','ta'],['এই বাংলা','bn'],['ஹிந்தி','hi'],['bengali','bn'],['bill',null]]);
cases('roman hints',romanHint,[['thanni venum','ta'],['ami chai','bn'],['mera bill hai','hi'],['hai chai',null],['recharge',null]]);
cases('amount',parseAmount,[['do sau',200],['199',199],['₹ 299',299],['दो सौ',200],['irunooru',200],['dusho',200],['two hundred ninety nine',299],['एक सौ निन्यानवे',199],['দুশো',200],['இருநூறு',200],['₹২,৯৫০',2950],['५१००',5100],['-50',-50],['12.50',null],['ten thousand two hundred',10200],['bill please',null]]);
cases('demo PIN',parsePin,[['१२३४','1234'],['০১ তিন চার','0134'],['one two 34','1234'],['onnu rendu moonu naalu','1234'],['poojjiyam 3456','0345'],['১ দুই तीन ௪','1234'],['one two',null]]);
cases('command',detectCommand,[['fir se bolo','repeat'],['மறுபடி','repeat'],['আবার বলো','repeat'],['धीरे बोलो','slower'],['সাহায্য','help'],['band karo','stop'],['ab isko band karo',null]]);
cases('amount: "do" meaning give',parseAmount,[['do sau ka recharge kar do',200],['दो सौ का रिचार्ज कर दो',200],['199 ka kar do',199],['kar do do sau ka',200],['kar do paanch sau ka',500],['do sau ka recharge do',200],['recharge do sau ka',200],['kar do sau ka',null],['do sau do',202]]);
cases('amount: wider vocabulary',parseAmount,[['dhai sau',250],['डेढ़ सौ',150],['saadhe teen sau',350],['सवा सौ',125],['paune do sau',175],['दो सौ उनतालीस',239],['दो सौ निन्यानबे',299],['একশো নিরানব্বই',199],['முன்னூற்று ஐம்பது',350],['rendu nooru',200],['5 सौ',500],['2 hazaar',2000],['२ हज़ार',2000],['recharge-199',199],['199.00',199],['₹199/-',199],['199 wala plan',199],['199 ka ek recharge',199],['one hundred and fifty',150],['mujhe sau rupaye ka recharge',100],['২৯৯ টাকার',299],['दो हज़ार पाँच सौ',2500]]);
cases('amount: ask again when unsure',parseAmount,[['do sau blorp',null],['blorp sau',null],['do teen sau',null],['199 ya 299',null],['do sau nahi',null],['200 nahi',null],['20 lakh',null],['saadhe sau',null],['dhai',null],['one nine nine',null],['-50',-50]]);
cases('number lists stay aligned',parseAmount,[['ग्यारह',11],['पचास',50],['अस्सी',80],['निन्यानवे',99],['gyarah',11],['pachaas',50],['assi',80],['ninyanve',99],['এগারো',11],['পঞ্চাশ',50],['আশি',80],['নিরানব্বই',99],['saat',7],['saath',60]]);
cases('delay, refusal and doubt are not consent',detectYesNo,[[['do din baad','hi'],'no'],[['baad mein kar lunga','hi'],'no'],[['not okay','hi'],'no'],[["don't do it, not sure",'hi'],'no'],[['galat hai','hi'],'no'],[['isko abhi band karo please','hi'],'no'],[['thak','bn'],'no'],[['দেবেন না','bn'],'no'],[['দুই দিন পরে','bn'],'no'],[['ना','hi'],'no'],[['बाद में करो','hi'],'no'],[['कितना भर रहे हो','hi'],null],[['ठीक है?','hi'],null],[['main khud kar lunga','hi'],null],[['kar do din mein','hi'],null],[['do din','hi'],null],[['দুই দিন','bn'],null],[['haan lekin','hi'],null]]);
cases('real consent still works',detectYesNo,[[['haan bhar do','hi'],'yes'],[['भर दो ना','hi'],'yes'],[['हाँ भर दो','hi'],'yes'],[['kar dijiye','hi'],'yes'],[['দিন','bn'],'yes'],[['din','bn'],'yes'],[['ஆமாம் கட்டுங்க','ta'],'yes'],[['kattunga','ta'],'yes']]);
cases('look-alike words do not pick a bill',detectIntent,[['mere liye paani ka bill','water'],['mere liye recharge karo','mobile'],['जल्दी बिजली का बिल भरो','electricity'],['জলদি গ্যাস বিল','gas'],['জলের বিল','water'],['जल का बिल','water'],['यानी',null],['done',null],['fine',null],['later',null]]);
cases('retry after failure',detectRetry,[[['हाँ फिर से करो','hi'],'yes'],[['haan phir se karo','hi'],'yes'],[['மறுபடி முயற்சி','ta'],'yes'],[['আবার চেষ্টা করো','bn'],'yes'],[['phir se mat karo','hi'],'no'],[['phir se bolo','hi'],null],[['haan phir se bolo','hi'],null],[['আবার বলো','bn'],null]]);
cases('refusal words at the PIN step are not digits',pinDigits,[['nahi rehne do',''],['cancel kar do',''],['ek do teen char','1234']]);
cases('the final choice comes after a correction',afterCorrection,[['1000 nahi, 500 ka karo','500 ka karo'],['500 nahi',''],['500 ka karo','500 ka karo'],['1000 की जगह 500','500'],['1000 வேண்டாம் 500 போடுங்க','500 போடுங்க'],['1000 না, 500 টাকা দিন','500 টাকা দিন']]);
cases('changed recharge amounts',chosenAmount,[[['500 का कर दो','hi'],500],[['haan 500 ka kar do','hi'],500],[['नहीं, 500 का करो','hi'],500],[['1000 नहीं 500 का करो','hi'],500],[['एक हज़ार नहीं पाँच सौ का करो','hi'],500],[['1000 ki jagah 500','hi'],500],[['வேண்டாம், 500 ரூபாய்','ta'],500],[['না, 500 টাকা দিন','bn'],500],[['500 din','bn'],500],[['500 nahi','hi'],null],[['mujhe 500 ka nahi chahiye','hi'],null],[['10 din baad','hi'],null],[['10 दिन में','hi'],null],[['10 din','hi'],null],[['500 ya 600','hi'],null],[['haan','hi'],null]]);
cases('asking for less, more or something else is not consent',detectYesNo,[[['thoda kam wala kar dijiye na mujhe','hi'],null],[['थोड़ा कम कर दो','hi'],null],[['ज़्यादा का कर दो','hi'],null],[['रकम बदल दो, ठीक है','hi'],null],[['ok make it less','hi'],null],[['சரி, குறைவாக பண்ணுங்க','ta'],null],[['আচ্ছা, কমিয়ে দিন','bn'],null],[['हाँ कर दीजिए','hi'],'yes']]);
cases('Tamil and Bengali: a doubt or delay is not consent',detectYesNo,[[['சரி, ஆனா ரொம்ப அதிகம்','ta'],null],[['சரி ஆனால் கம்மியா','ta'],null],[['seri aana romba','ta'],null],[['நாளைக்கு கட்டலாம்','ta'],'no'],[['ঠিক আছে, তবে অনেক','bn'],null],[['ठीक है पर बहुत है','hi'],null],[['ஆமா, பண்ணுங்க','ta'],'yes'],[['சரி பண்ணுங்க','ta'],'yes'],[['ঠিক আছে, দিন','bn'],'yes'],[['ठीक है, भर दो','hi'],'yes']]);
cases('Tamil and Bengali amounts with endings',chosenAmount,[[['வேண்டாம், ஐநூறுக்கு போடுங்க','ta'],500],[['ஆயிரம் வேண்டாம், ஐநூறு போடுங்க','ta'],500],[['ஆயிரத்துக்கு பண்ணுங்க','ta'],1000],[['நூறுக்கு போடுங்க','ta'],100],[['இருநூற்று ஐம்பதுக்கு','ta'],250],[['ஐநூறு போதும்','ta'],500],[['না, পাঁচশোর রিচার্জ','bn'],500],[['হাজারের রিচার্জ','bn'],1000]]);
cases('Tamil speech-to-text spelling',detectIntent,[['மீன்சாரம்','electricity']]);
cases('English approval',detectYesNo,[[['yes','en'],'yes'],[['yes please pay it','en'],'yes'],[['go ahead','en'],'yes'],[['ok do it','en'],'yes'],[["that's right",'en'],'yes'],[['correct','en'],'yes'],[['sure','en'],'yes']]);
cases('English refusal or delay',detectYesNo,[[['no','en'],'no'],[["don't pay it",'en'],'no'],[['do not pay it','en'],'no'],[["I can't pay it",'en'],'no'],[['pay it tomorrow','en'],'no'],[['not right now','en'],'no'],[['hold on','en'],'no'],[['cancel it','en'],'no'],[["I won't do it",'en'],'no']]);
cases('English doubts, questions and other payers are not approval',detectYesNo,[[["I'll pay it myself",'en'],null],[['I will pay it myself','hi'],null],[['my son will do it','en'],null],[['let my son do it','hi'],null],[['okay but it is too much','en'],null],[['ok that is too expensive','en'],null],[['is it correct','en'],null],[['can you pay it','en'],null],[['how do I pay it','en'],null],[['I already paid it','en'],null],[['pay it next week','en'],null],[['ask my daughter and do it','en'],null],[['current','en'],null],[['light','en'],null]]);
cases('English amounts',chosenAmount,[[['do it for 500','en'],500],[['no, make it 500','en'],500],[['make it 500 instead','en'],500],[['500 instead of 1000','en'],500],[['yes 500 instead of 1000','en'],500],[['500 not 1000','en'],500],[['not 1000, make it 500','en'],500],[['make it 500 not 1000','en'],500],[['make it five hundred','en'],500],[['change it to five hundred rupees','en'],500],[['one thousand rupees recharge','en'],1000],[['do 500','en'],500],[['500 do it','en'],500],[['fifteen hundred','en'],1500],[['500 or 600','en'],null],[['not 500','en'],null],[["I don't want 500",'en'],null],[["I don't want 1000, I want 500",'en'],500],[['not 1000 but 500','en'],500],[["don't do it for 500",'en'],null],[['do it','en'],null],[['in 10 days','en'],null]]);
cases('English corrections keep the final bill',value => detectIntent(afterCorrection(value)),[['gas, not water','gas'],['no, the water bill','water'],['not electricity, gas','gas']]);
cases('English bill requests',detectIntent,[['I want to pay my electricity bill','electricity'],['pay the light bill','electricity'],['top up my phone','mobile'],['what is this charge',null],['tell me a joke',null]]);
cases('choosing English by name',detectLanguageName,[['English please','en'],['अंग्रेज़ी','en'],['ஆங்கிலம்','en'],['ইংরেজি','en']]);
cases('"do it" is not a PIN digit',pinDigits,[['do it',''],['one two three four','1234']]);
cases('numbers that could be an amount',mentionsAmount,[['500 karo',true],['पाँच सौ',true],['haan bhar do',false],['haan ek baar kar do',false]]);
cases('possible PINs are kept from the AI, but amounts are not',mayHoldPin,[['1000 रुपये का रिचार्ज',false],['₹1,000 recharge',false],['1000 ka recharge karo',false],[['1000 nahi 500 karo',1000],false],['500 karo',false],['1234',true],['1234 daal do',true],['mera pin 1234 hai',true],['मेरा पिन 1234 रुपये',true],['ek do teen char',true],['1000 rupaye aur 4321',true],[['1000 4321',1000],true]]);
const facts = {item:'Gas',amount:2950,lastMonthAmount:980,dueDate:'9 दिसंबर',paid:false};
cases('AI replies are checked before they are spoken',cleanReply,[
  [['जी, पिछले महीने 980 रुपये था।','hi',facts],'जी, पिछले महीने 980 रुपये था।'],
  [['बिल ₹2,950 का है।','hi',facts],'बिल ₹2,950 का है।'],
  [['চিন্তা করবেন না, আমি সাহায্য করছি।','bn',facts],'চিন্তা করবেন না, আমি সাহায্য করছি।'],
  [['बिल 500 रुपये का है।','hi',facts],''],
  [['எந்த நம்பருக்குன்னு சொல்லுங்க.','ta',facts],''],
  [['अपना मोबाइल नंबर बताइए।','hi',facts],''],
  [['क्या मैं भर दूँ?','hi',facts],''],
  [['बिल पाँच सौ रुपये का है।','hi',facts],''],
  [['मैंने बिल भर दिया।','hi',facts],''],
  [['জল বিল দেওয়া হয়েছে।','bn',facts],''],
  [['अपना पिन बताइए।','hi',facts],''],
  [['OTP बताइए जी','hi',facts],''],
  [['यहाँ जाइए www.example.com','hi',facts],''],
  [['Sure, I can help.','hi',facts],''],
  [['சரி, உதவுகிறேன்.','hi',facts],''],
  [['अ'.repeat(241),'hi',facts],''],
  [[null,'hi',facts],'']
]);
cases('English AI replies are checked too',cleanReply,[
  [['Last month it was ₹980, so this bill is higher.','en',facts],'Last month it was ₹980, so this bill is higher.'],
  [['The bill is 500 rupees.','en',facts],''],[['It is five hundred rupees.','en',facts],''],[['Your bill has been paid.','en',facts],''],[["I've paid it for you.",'en',facts],''],
  [['Please tell me your PIN.','en',facts],''],[['Which number is it?','en',facts],''],[['बिल ज़्यादा है।','en',facts],''],[['12','en',facts],'']
]);
test('a paid receipt may be described as paid',() => assert.notEqual(cleanReply('जी, बिल भर दिया गया है।','hi',{...facts,paid:true}),''));
test('unexpected AI fields are ignored',() => {
  assert.deepEqual(cleanResult({intent:'loan',answer:'pay',amount:-5,reply:7},'hi',facts),{intent:null,answer:'unclear',amount:null,reply:'',offTopic:false});
  assert.equal(cleanResult({amount:12.5},'hi',facts).amount,null);
  assert.equal(cleanResult(null,'hi',facts),null);
});
test('only everyday lines vary, and each alternative keeps its placeholders',() => {
  for (const lang of ['hi','ta','bn','kn','en']) for (const [key,options] of Object.entries(VARIANTS[lang])) {
    assert.ok(['greet','confirmIntent','notHeard','unknown','more'].includes(key));
    for (const option of options) assert.deepEqual(option.match(/\{\w+\}/g),STRINGS[lang][key].match(/\{\w+\}/g));
  }
  assert.equal(new Set([1,2,3].map(() => varied('hi','more'))).size,3);
  assert.equal(varied('hi','askPin'),t('hi','askPin'));
});
test('spoken replies are split into short parts without losing any words',() => {
  for (const lang of ['hi','ta','bn','kn','en']) for (const line of [...Object.values(STRINGS[lang]),Object.values(STRINGS[lang]).join(' ')]) {
    const parts = splitSpeech(line);
    assert.equal(parts.join(' '),line.trim().replace(/\s+/g,' '));
    assert.ok(parts.every(part => part.length <= 120));
  }
  assert.deepEqual(splitSpeech('बिल 12.50 रुपये का है। क्या मैं भर दूँ?'),['बिल 12.50 रुपये का है।','क्या मैं भर दूँ?']);
  assert.deepEqual(splitSpeech(''),[]);
});
test('every language contains the same message keys and interpolates variables',() => {
  for (const lang of ['hi','ta','bn','kn','en']) {
    assert.deepEqual(Object.keys(STRINGS[lang]),Object.keys(STRINGS.hi));
    assert.match(t(lang,'billRead',{item:'XYZ',amt:840,date:'Dec'}),/840/);
    assert.doesNotMatch(t(lang,'billRead',{item:'XYZ',amt:840,date:'Dec'}),/\{/);
  }
});
test('water reminder crosses month boundary by three calendar days',() => {
  const due = getBill('water',new Date(2026,10,30)).due;
  assert.deepEqual([due.getMonth(),due.getDate()],[11,3]);
});
cases('unusual bill',unusual,[[['gas',2950,980],true],[['water',320,300],false],[['mobile',2000,null],false],[['mobile',2001,null],true]]);
test('payment rejects absent approval, amount substitution and nonpositive amounts',async () => {
  const base = {intent:'electricity',amount:840,amountConfirmed:true,confirmedAmount:840};
  for (const change of [{amountConfirmed:false},{amountConfirmed:1},{amount:850},{confirmedAmount:undefined},{amount:-1,confirmedAmount:-1}]) await assert.rejects(mockPay({...base,...change}),/confirmed/);
  assert.deepEqual(await mockPay({...base,forceFail:true}),{ok:false,reason:'bank_declined'});
});
test('successful mock receipt carries both references and an ISO timestamp',async context => {
  context.mock.method(Math,'random',() => 0.5);
  const receipt = await mockPay({intent:'mobile',amount:200,confirmedAmount:200,amountConfirmed:true});
  assert.match(receipt.txnId,/^BP\d{10}$/);
  assert.match(receipt.upiRef,/^\d{12}$/);
  assert.equal(new Date(receipt.time).toISOString(),receipt.time);
});
