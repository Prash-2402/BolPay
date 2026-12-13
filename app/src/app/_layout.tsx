import { useEffect } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import { Newsreader_400Regular } from '@expo-google-fonts/newsreader/400Regular';
import { Newsreader_500Medium } from '@expo-google-fonts/newsreader/500Medium';
import { Manrope_400Regular } from '@expo-google-fonts/manrope/400Regular';
import { Manrope_600SemiBold } from '@expo-google-fonts/manrope/600SemiBold';
import { useSession } from '../state/session';
import { colors } from '../theme';

export default function Layout() {
  const load = useSession(s => s.load);
  useEffect(() => { load(); }, [load]);
  // Only the four weights in use, so the app stays small. If a font fails to load, the phone's own font is used.
  const [loaded, failed] = useFonts({ Newsreader_400Regular, Newsreader_500Medium, Manrope_400Regular, Manrope_600SemiBold });
  if (!loaded && !failed) return <View style={{ flex: 1, backgroundColor: colors.maroon }} />;
  return <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: colors.ivory } }} />;
}
