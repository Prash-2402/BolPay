// Session: tokens in secure storage, profile in memory.
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import { api, ApiError, onRotate, setTokens } from '../api/client';
import { registerPush } from './push';

export type Lang = 'en' | 'hi' | 'ta' | 'bn' | 'kn' | 'ml' | 'mr' | 'te';
export const LANGS: [Lang, string, string][] = [['hi', 'हिन्दी', 'भाषा चुनिए'], ['kn', 'ಕನ್ನಡ', 'ಭಾಷೆ ಆಯ್ಕೆ ಮಾಡಿ'], ['ta', 'தமிழ்', 'மொழியைத் தேர்ந்தெடுக்கவும்'], ['te', 'తెలుగు', 'భాషను ఎంచుకోండి'], ['ml', 'മലയാളം', 'ഭാഷ തിരഞ്ഞെടുക്കുക'], ['mr', 'मराठी', 'भाषा निवडा'], ['bn', 'বাংলা', 'ভাষা বেছে নিন'], ['en', 'English', 'Choose a language']];
type Me = { user: { id: string; phone: string }; profile: { name: string | null; lang: Lang; mode: 'elder' | 'helper'; textSize: number; voiceSpeed: 'slow' | 'normal'; voiceId?: string | null; regionalNumbers?: boolean | null }; serverMode: { payments: string; bills: string; realMoney?: boolean } };

type S = {
  ready: boolean; me: Me | null; lang: Lang;
  setLang: (l: Lang) => void;
  speakIn: (l: Lang) => void;
  saveProfile: (patch: Partial<Me['profile']>) => Promise<void>;
  load: () => Promise<void>;
  signedIn: (access: string, refresh: string, me: Me, deviceKey?: string) => Promise<void>;
  refreshMe: () => Promise<void>;
  signOut: () => Promise<void>;
};

const KEY = 'bolpay.refresh';
// The phone's own secret for each number. It survives signing out, so signing in again is not a "new phone".
const deviceSlot = (phone: string) => 'bolpay.device.' + phone.replace(/\D/g, '').slice(-10);
export const getDeviceKey = (phone: string) => SecureStore.getItemAsync(deviceSlot(phone)).catch(() => null);
const saveDeviceKey = async (phone?: string, key?: string) => { if (phone && key) await SecureStore.setItemAsync(deviceSlot(phone), key); };
onRotate(async t => { await SecureStore.setItemAsync(KEY, t.refresh); await saveDeviceKey(useSession.getState().me?.user.phone, t.deviceKey); });

export const useSession = create<S>((set, get) => ({
  ready: false, me: null, lang: 'hi',
  setLang: lang => set({ lang }),
  // The person started talking in another language: change the app too, and remember it.
  speakIn: lang => {
    if (lang === get().lang) return;
    if (get().me) get().saveProfile({ lang }).catch(() => {}); else set({ lang });
  },
  // Used at once, then saved. A choice that could not be saved still holds until the app is closed.
  saveProfile: async patch => {
    const me = get().me;
    if (!me) return;
    set({ me: { ...me, profile: { ...me.profile, ...patch } }, lang: patch.lang ?? get().lang });
    await api('/api/me/profile', { method: 'PATCH', body: JSON.stringify(patch) });
  },
  load: async () => {
    const refresh = await SecureStore.getItemAsync(KEY);
    if (refresh) {
      try {
        const t = await api<{ access: string; refresh: string; deviceKey?: string }>('/api/auth/refresh', { method: 'POST', body: JSON.stringify({ refresh }) });
        setTokens(t.access, t.refresh);
        await SecureStore.setItemAsync(KEY, t.refresh);
        const me = await api<Me>('/api/me');
        await saveDeviceKey(me.user.phone, t.deviceKey);
        set({ me, lang: me.profile.lang });
        registerPush();
      } catch (e) { if (e instanceof ApiError && e.status === 401) await SecureStore.deleteItemAsync(KEY); } // keep the sign-in when only the network failed
    }
    set({ ready: true });
  },
  signedIn: async (access, refresh, me, deviceKey) => {
    await saveDeviceKey(me.user.phone, deviceKey);
    setTokens(access, refresh);
    await SecureStore.setItemAsync(KEY, refresh);
    set({ me });
  },
  refreshMe: async () => { const me = await api<Me>('/api/me'); set({ me, lang: me.profile.lang }); },
  signOut: async () => {
    try { await api('/api/auth/logout', { method: 'POST' }); } catch {}
    setTokens(null, null); await SecureStore.deleteItemAsync(KEY); set({ me: null });
  }
}));
