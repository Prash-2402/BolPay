const channel = 'BroadcastChannel' in window ? new BroadcastChannel('bolpay') : null;
export function publish(event, familyNumber) {
  if (familyNumber || event.type === 'reminder') channel?.postMessage(event);
}
export function subscribe(handler) {
  channel?.addEventListener('message', event => handler(event.data));
}
