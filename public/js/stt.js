import * as browser from './stt-browser.js';
import * as wispr from './stt-wispr.js';
// stt-wispr.js records audio for the server, which picks Gemini or its Wispr backup.
const labels = { gemini:'Voice: Gemini ✓', wispr:'Voice: Wispr Flow ✓', sarvam:'Voice: Sarvam ✓' };
const unavailable = 'Voice: Browser (cloud voice unavailable, fell back)';
let provider = browser, failures = 0;
export let badge = 'Voice: Browser (no voice API key set)';
export const supported = () => provider.available;
export const recording = () => provider === wispr;
export async function init() {
  try {
    const response = await fetch('/api/config');
    const { engine, locked } = await response.json();
    provider = browser; failures = 0;
    if (engine && wispr.available) { provider = wispr; badge = labels[engine] ?? 'Voice: cloud ✓'; }
    else if (engine) badge = unavailable;
    else badge = locked ? 'Voice: Browser (enter the access code in Settings for AI)' : 'Voice: Browser (no voice API key set)';
  } catch { badge = unavailable; }
}
export function stop() { browser.stop(); wispr.stop(); }
export async function listen(options) {
  const result = await provider.listen(options);
  if (provider === wispr && result.reason !== 'stopped') {
    // A missing session or a reached limit will not fix itself on a retry, so switch at once.
    if (result.limited) failures = 2;
    else failures = ['network','error'].includes(result.reason) ? failures + 1 : 0;
    if (labels[result.engine] && badge !== labels[result.engine]) {
      badge = labels[result.engine];
      window.dispatchEvent(new Event('bolpayengine'));
    }
    if (failures >= 2) {
      provider = browser;
      badge = unavailable;
      window.dispatchEvent(new Event('bolpayengine'));
    }
  }
  return result;
}
