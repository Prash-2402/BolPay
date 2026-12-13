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
