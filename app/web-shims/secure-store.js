// Website only: expo-secure-store has no web version, so values are kept in the browser's localStorage.
// Weaker than a phone's secure storage, and fine for a demo; never used by the Android app (see metro.config.js).
const PREFIX = 'bolpay-preview:';
export async function getItemAsync(key) { return localStorage.getItem(PREFIX + key); }
export async function setItemAsync(key, value) { localStorage.setItem(PREFIX + key, value); }
export async function deleteItemAsync(key) { localStorage.removeItem(PREFIX + key); }
export async function isAvailableAsync() { return true; }
