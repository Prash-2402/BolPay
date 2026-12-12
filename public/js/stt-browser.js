import { LOCALES } from '../../shared/strings.js';
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
export const available = Boolean(Recognition);
let end;
export function stop() { end?.({ ok:false, reason:'stopped' }); }
export function listen({ lang }) {
  stop();
  if (!available) return Promise.resolve({ ok:false, reason:'unsupported' });
  return new Promise(resolve => {
    const sr = new Recognition();
    sr.lang = LOCALES[lang] || 'hi-IN';
    sr.interimResults = sr.continuous = false;
    sr.maxAlternatives = 3;
    const timer = setTimeout(() => done({ ok:false, reason:'no_speech' }), 6000);
    function done(result) {
      clearTimeout(timer);
      end = sr.onend = sr.onerror = sr.onresult = null;
      try { sr.abort(); } catch { /* already ended */ }
      resolve(result);
    }
    end = done;
    sr.onresult = event => {
      const alternatives = Array.from(event.results[0], item => item.transcript.trim());
      done(alternatives[0] ? { ok:true, text:alternatives[0], confidence:event.results[0][0].confidence ?? null, detectedLang:null, alternatives } : { ok:false, reason:'no_speech' });
    };
    sr.onerror = event => done({ ok:false, reason:({'no-speech':'no_speech','not-allowed':'not_allowed','service-not-allowed':'not_allowed',network:'network'})[event.error] || 'error' });
    sr.onend = () => done({ ok:false, reason:'no_speech' });
    try { sr.start(); } catch { done({ ok:false, reason:'error' }); }
  });
}
