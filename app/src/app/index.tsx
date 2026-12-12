// Logo screen while the saved session is checked, then onboarding or home.
import { Redirect } from 'expo-router';
import { View } from 'react-native';
import { useSession } from '../state/session';
import { Logo, ScriptWall } from '../components/brand';
import { colors } from '../theme';

export default function Index() {
  const { ready, me } = useSession();
  if (!ready) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.maroon }}><ScriptWall /><Logo height={120} color={colors.cream} /></View>;
  if (!me) return <Redirect href="/language" />;
  if (!me.profile.name) return <Redirect href="/name" />;
  return <Redirect href="/home" />;
}
