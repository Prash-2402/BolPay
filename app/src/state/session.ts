// Session: tokens in secure storage, profile in memory.
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import { api, ApiError, onRotate, setTokens } from '../api/client';
import { registerPush } from './push';

export type Lang = 'en' | 'hi' | 'ta' | 'bn';
type Me = { user: { id: string; phone: string }; profile: { name: string | null; lang: Lang; mode: 'elder' | 'helper'; textSize: number }; serverMode: { payments: string; bills: string } };

type S = {
  ready: boolean; me: Me | null; lang: Lang;
  setLang: (l: Lang) => void;
  speakIn: (l: Lang) => void;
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
    const me = get().me;
    set({ lang, me: me && { ...me, profile: { ...me.profile, lang } } });
    if (me) api('/api/me/profile', { method: 'PATCH', body: JSON.stringify({ lang }) }).catch(() => {});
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
