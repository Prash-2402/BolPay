import { Redirect, Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconName } from '../../components/brand';
import { Boot } from '../../components/boot';
import { useL } from '../../components/ui';
import { useSession } from '../../state/session';
import { colors, fonts } from '../../theme';

const TABS: [string, string, IconName][] = [['home', 'Home', 'home'], ['pay', 'Pay', 'receipt'], ['family', 'Family', 'family'], ['circle', 'Circle', 'circle'], ['money', 'Money', 'money']];

// Five tabs, each with an icon and a word. The shield for Help & Safety sits at the top of each screen.
export default function TabsLayout() {
  const L = useL(), inset = useSafeAreaInsets(), { ready, me } = useSession();
  // An invite link can open the app here before the saved sign-in has been read.
  if (!ready) return <Boot />;
  if (!me) return <Redirect href="/" />;
  return (
    <Tabs screenOptions={{
      headerShown: false, tabBarActiveTintColor: colors.maroon, tabBarInactiveTintColor: colors.muted, tabBarHideOnKeyboard: true,
      tabBarAllowFontScaling: false, tabBarItemStyle: { paddingHorizontal: 0 }, tabBarLabelStyle: { fontSize: 13, lineHeight: 18, fontFamily: fonts.medium },
      tabBarStyle: { height: 74 + inset.bottom, paddingTop: 10, paddingBottom: inset.bottom + 8, backgroundColor: colors.card, borderTopColor: colors.line, elevation: 0 }
    }}>
      {TABS.map(([name, label, icon]) => <Tabs.Screen key={name} name={name} options={{ title: L(label), tabBarIcon: ({ color, focused }) => <Icon name={icon} color={String(color)} weight={focused ? 2.2 : 1.5} /> }} />)}
    </Tabs>
  );
}
