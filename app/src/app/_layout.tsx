import { useEffect } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import { Manrope_400Regular } from '@expo-google-fonts/manrope/400Regular';
import { Manrope_600SemiBold } from '@expo-google-fonts/manrope/600SemiBold';
import { Unbounded_500Medium } from '@expo-google-fonts/unbounded/500Medium';
import { Unbounded_600SemiBold } from '@expo-google-fonts/unbounded/600SemiBold';
import { ConvertSheet } from '../components/convert';
import { useSession } from '../state/session';
import { ON_WEB, PHONE_WIDTH } from '../components/wide';
import { colors } from '../theme';

// Website only: a page left open while a new version goes live asks for screens that no longer exist, and would turn blank.
// It loads the new version instead, at most once a minute.
if (ON_WEB && typeof window !== 'undefined') {
  const renew = (what: unknown) => {
    if (!/_expo\/static|loading module|loading chunk/i.test(String((what as any)?.message ?? what))) return;
    try { if (Date.now() - Number(sessionStorage.getItem('bolpay.renewed')) < 60000) return; sessionStorage.setItem('bolpay.renewed', String(Date.now())); } catch { return; }
    window.location.reload();
  };
  window.addEventListener('unhandledrejection', e => renew(e.reason));
  window.addEventListener('error', e => renew((e.target as any)?.src || e.message), true);
}

export default function Layout() {
  const load = useSession(s => s.load);
  useEffect(() => { load(); }, [load]);
  // Only the four weights in use, so the app stays small. If a font fails to load, the phone's own font is used.
  const [loaded, failed] = useFonts({ Manrope_400Regular, Manrope_600SemiBold, Unbounded_500Medium, Unbounded_600SemiBold });
  if (!loaded && !failed) return <View style={{ flex: 1, backgroundColor: colors.maroon }} />;
  const app = <><Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: colors.ivory } }} /><ConvertSheet /></>;
  if (!ON_WEB) return app;
  return <View style={{ flex: 1, alignItems: 'center', backgroundColor: '#E6E1DD' }}><View style={{ flex: 1, width: '100%', maxWidth: PHONE_WIDTH, overflow: 'hidden', backgroundColor: colors.ivory }}>{app}</View></View>;
}
