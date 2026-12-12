// Android 11+ hides other apps unless we declare <queries> for the upi scheme.
// In development builds it also allows plain http to the laptop server.
const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function withUpiQueries(config, { cleartext = false } = {}) {
  return withAndroidManifest(config, cfg => {
    const manifest = cfg.modResults.manifest;
    const intent = { action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }], data: [{ $: { 'android:scheme': 'upi' } }] };
    manifest.queries = manifest.queries || [];
    const has = manifest.queries.some(q => (q.intent || []).some(i => (i.data || []).some(d => d.$['android:scheme'] === 'upi')));
    if (!has) manifest.queries.push({ intent: [intent] });
    const app = manifest.application?.[0];
    if (app) app.$['android:usesCleartextTraffic'] = cleartext ? 'true' : 'false';
    return cfg;
  });
};
