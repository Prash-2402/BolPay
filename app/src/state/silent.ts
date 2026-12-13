// Silent mode: BolPay shows its replies on the screen and does not say them aloud, for when other people
// are around. Kept on this phone only (no server change); off unless the person turns it on.
import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';

const KEY = 'bolpay.silent';
export const useSilent = create<{ on: boolean; set: (on: boolean) => void }>(set => ({
  on: false,
  set: on => { set({ on }); SecureStore.setItemAsync(KEY, on ? '1' : '0').catch(() => {}); }
}));
SecureStore.getItemAsync(KEY).then(v => { if (v === '1') useSilent.setState({ on: true }); }).catch(() => {});
