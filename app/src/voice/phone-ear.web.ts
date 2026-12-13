// The browser's own speech recognition (Chrome and Edge), in place of the phone's. Same results as phone-ear.ts.
const Recognition: any = typeof window === 'undefined' ? null : (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
const CANNOT = ['language-not-supported', 'service-not-allowed', 'not-allowed', 'network'];
const failed = new Set<string>();

export const phoneCanListen = (lang: string) => Boolean(Recognition) && !failed.has(lang);

export function listenOnPhone(lang: string, onPartial: (text: string) => void): { done: Promise<string[] | null>; stop: () => void; cancel: () => void } {
  let ear: any, finish: (value: string[] | null) => void = () => {};
  const done = new Promise<string[] | null>(resolve => {
    let best: string[] = [], over = false;
    const timer = setTimeout(() => finish(best), 25000);
    finish = value => {
      if (over) return;
      over = true; clearTimeout(timer);
      if (ear) { ear.onresult = ear.onerror = ear.onend = null; try { ear.abort(); } catch {} }
      if (value === null) failed.add(lang);
      resolve(value);
    };
    ear = new Recognition();
    ear.lang = lang + '-IN'; ear.interimResults = true; ear.maxAlternatives = 5; ear.continuous = false;
    ear.onresult = (e: any) => {
      const last = e.results[e.results.length - 1], texts = Array.from(last as ArrayLike<any>, (r: any) => String(r.transcript ?? '').trim()).filter(Boolean);
      if (texts.length) { best = texts; onPartial(texts[0]); }
      if (last.isFinal) finish(best);
    };
    ear.onerror = (e: any) => finish(best.length ? best : CANNOT.includes(e.error) ? null : []);
    ear.onend = () => finish(best);
    try { ear.start(); } catch { finish(null); }
  });
  return { done, stop: () => { try { ear.stop(); } catch {} }, cancel: () => finish([]) };
}
