// Voices a person can choose, from Sarvam's published list (docs.sarvam.ai, read 2026-12-13). Never add a name that is
// not in that list. "v4" voices belong to one language; Malayalam has only the older model's general voices.
const v4 = (name, speaker) => ({ id: speaker, name, speaker, model: 'bulbul:v4-flash' });
const v3 = (name, speaker) => ({ id: speaker, name, speaker, model: 'bulbul:v3' });
export const VOICES = {
  en: [v3('Ishita', 'ishita'), v3('Shubh', 'shubh'), v3('Rahul', 'rahul')],
  hi: [v4('Ritu', 'ritu_hi_customer_warm'), v4('Rahul', 'rahul_hi_conversational'), v4('Kavya', 'kavya_hi_conversational')],
  kn: [v4('Chaitra', 'chaitra_kn_conversation'), v4('Chetan', 'chetan_kn_conversation'), v4('Suchitra', 'suchitra_kn_narration')],
  ta: [v4('Gokul', 'gokul_ta_narration'), v4('Vijay', 'vijay_ta_narration'), v3('Ishita', 'ishita')],
  bn: [v4('Roopa', 'roopa_bn_conversational'), v4('Arnab', 'arnab_bn_conversation'), v3('Ishita', 'ishita')],
  te: [v4('Kavitha', 'kavitha_te_conversation'), v4('Pooja', 'pooja_te_conversation'), v4('Tarun', 'tarun_te_narration')],
  mr: [v4('Ishita', 'ishita_mr_conversational'), v4('Nilesh', 'nilesh_mr_conversation'), v4('Rupali', 'rupali_mr_stories')],
  ml: [v3('Ishita', 'ishita'), v3('Shubh', 'shubh')]
};
// The voice for a language. An unknown one, or one that belongs to another language, becomes that language's first voice.
export const voiceFor = (lang, id) => VOICES[lang]?.find(v => v.id === id) ?? VOICES[lang]?.[0] ?? null;
// Saved as "kn=phone:xyz;hi=ritu_hi_customer_warm", so each language keeps its own choice.
export const readChoices = saved => Object.fromEntries(String(saved ?? '').split(';').map(p => { const i = p.indexOf('='); return [p.slice(0, i), p.slice(i + 1)]; }).filter(([lang, id]) => VOICES[lang] && id));
export const writeChoice = (saved, lang, id) => Object.entries({ ...readChoices(saved), [lang]: id }).map(([l, v]) => l + '=' + v).join(';');
