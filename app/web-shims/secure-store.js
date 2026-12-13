// Web preview only (npm run web): expo-secure-store has no web version, so keep values in the
// browser's localStorage. Not secure; never used by the Android app (see metro.config.js).
const PREFIX = 'bolpay-preview:';
export async function getItemAsync(key) { return localStorage.getItem(PREFIX + key); }
export async function setItemAsync(key, value) { localStorage.setItem(PREFIX + key, value); }
export async function deleteItemAsync(key) { localStorage.removeItem(PREFIX + key); }
export async function isAvailableAsync() { return true; }
