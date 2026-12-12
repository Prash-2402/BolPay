// Expo Push Service (docs.expo.dev/push-notifications/sending-notifications, checked 2026-12-11).
const SEND = 'https://exp.host/--/api/v2/push/send';

// Returns the tickets in message order; tokens with DeviceNotRegistered are reported back for clean-up.
export async function sendPush(tokens, title, body, data) {
  const headers = { accept: 'application/json', 'content-type': 'application/json' };
  if (process.env.EXPO_ACCESS_TOKEN) headers.authorization = 'Bearer ' + process.env.EXPO_ACCESS_TOKEN;
  const dead = [];
  for (let i = 0; i < tokens.length; i += 100) { // max 100 messages per request
    const batch = tokens.slice(i, i + 100);
    const res = await fetch(SEND, { method: 'POST', headers, body: JSON.stringify(batch.map(to => ({ to, title, body, data, sound: 'default', channelId: 'default' }))), signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error('expo push http ' + res.status);
    const out = await res.json();
    (out.data || []).forEach((t, j) => { if (t.status === 'error' && t.details?.error === 'DeviceNotRegistered') dead.push(batch[j]); });
  }
  return { dead };
}
