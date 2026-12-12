import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { useSession } from '../state/session';
import { colors } from '../theme';

export default function Layout() {
  const load = useSession(s => s.load);
  useEffect(() => { load(); }, [load]);
  return <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: colors.maroon } }} />;
}
