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
  load: () => Promise<void>;
  signedIn: (access: string, refresh: string, me: Me) => Promise<void>;
  refreshMe: () => Promise<void>;
  signOut: () => Promise<void>;
};

const KEY = 'bolpay.refresh';
onRotate(r => SecureStore.setItemAsync(KEY, r));

export const useSession = create<S>((set, get) => ({
  ready: false, me: null, lang: 'hi',
  setLang: lang => set({ lang }),
  load: async () => {
    const refresh = await SecureStore.getItemAsync(KEY);
    if (refresh) {
      try {
        const t = await api<{ access: string; refresh: string }>('/api/auth/refresh', { method: 'POST', body: JSON.stringify({ refresh }) });
        setTokens(t.access, t.refresh);
        await SecureStore.setItemAsync(KEY, t.refresh);
        const me = await api<Me>('/api/me');
        set({ me, lang: me.profile.lang });
        registerPush();
      } catch (e) { if (e instanceof ApiError && e.status === 401) await SecureStore.deleteItemAsync(KEY); } // keep the sign-in when only the network failed
    }
    set({ ready: true });
  },
  signedIn: async (access, refresh, me) => {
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
