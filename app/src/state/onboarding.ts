// First-run steps before sign-in: the intro slides are seen once, and the terms are agreed per version.
// Raise TERMS_VERSION when the terms or privacy text in app/legal.tsx change, so everyone is asked again.
import * as SecureStore from 'expo-secure-store';

export const TERMS_VERSION = '2026-12-13';
const INTRO = 'bolpay.intro', TERMS = 'bolpay.terms';

export const introSeen = async () => (await SecureStore.getItemAsync(INTRO).catch(() => null)) === '1';
export const markIntroSeen = () => SecureStore.setItemAsync(INTRO, '1').catch(() => {});
export const termsAgreed = async () => (await SecureStore.getItemAsync(TERMS).catch(() => null)) === TERMS_VERSION;
export const agreeToTerms = () => SecureStore.setItemAsync(TERMS, TERMS_VERSION).catch(() => {});

// Demo website only: the server sends the sign-in code back instead of an SMS. In memory, never in an address.
export const demoCode = { value: '' };

// Where someone who is not signed in starts.
export async function firstStep(): Promise<'/intro' | '/terms' | '/language'> {
  if (!(await introSeen())) return '/intro';
  if (!(await termsAgreed())) return '/terms';
  return '/language';
}
