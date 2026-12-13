// Steps before sign-in: the three intro slides for anyone signed out, then the terms, agreed once per version.
// Raise TERMS_VERSION when the terms or privacy text in app/legal.tsx change, so everyone is asked again.
import * as SecureStore from 'expo-secure-store';

export const TERMS_VERSION = '2026-12-13';
const TERMS = 'bolpay.terms';

export const termsAgreed = async () => (await SecureStore.getItemAsync(TERMS).catch(() => null)) === TERMS_VERSION;
export const agreeToTerms = () => SecureStore.setItemAsync(TERMS, TERMS_VERSION).catch(() => {});

// Demo website only: the server sends the sign-in code back instead of an SMS. In memory, never in an address.
export const demoCode = { value: '' };

// Where the intro slides lead.
export const afterIntro = async (): Promise<'/terms' | '/language'> => ((await termsAgreed()) ? '/language' : '/terms');
