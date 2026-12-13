import { Redirect, Tabs, router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconName } from '../../components/brand';
import { Boot } from '../../components/boot';
import { useL } from '../../components/ui';
import { useSession } from '../../state/session';
import { colors, fonts, plumDeep, space } from '../../theme';

const TABS: [string, string, IconName][] = [['home', 'Home', 'home'], ['pay', 'Pay', 'receipt'], ['family', 'Family', 'family'], ['circle', 'Circle', 'circle'], ['money', 'Money', 'money']];

// A floating dark bar: five tabs, each with an icon and a word; the open one sits in a cream pill.
// Screens leave TAB_BAR_SPACE (components/ui.tsx) free at the bottom so nothing hides under it.
function FloatingBar({ state }: any) {
  const L = useL(), inset = useSafeAreaInsets();
  return (
    <View accessibilityRole="tablist" style={[s.bar, { bottom: inset.bottom + space.s + 4 }]}>
      {state.routes.map((route: any, i: number) => {
        const tab = TABS.find(([name]) => name === route.name);
        if (!tab) return null;
        const focused = state.index === i, fg = focused ? colors.maroon : colors.creamSoft;
        const press = () => { if (!focused) router.navigate(('/' + route.name) as any); };
        return (
          <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={L(tab[1])} onPress={press}
            style={({ pressed }) => [s.item, focused && s.on, pressed && !focused && { opacity: .6 }]}>
            <Icon name={tab[2]} size={24} color={fg} weight={focused ? 2.1 : 1.6} />
            <Text allowFontScaling={false} numberOfLines={1} style={[s.label, { color: fg }]}>{L(tab[1])}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const { ready, me } = useSession();
  // An invite link can open the app here before the saved sign-in has been read.
  if (!ready) return <Boot />;
  if (!me) return <Redirect href="/" />;
  return (
    <Tabs tabBar={props => <FloatingBar {...props} />} screenOptions={{ headerShown: false, tabBarHideOnKeyboard: true }}>
      {TABS.map(([name]) => <Tabs.Screen key={name} name={name} />)}
    </Tabs>
  );
}
const s = StyleSheet.create({
  bar: { position: 'absolute', left: space.s + 4, right: space.s + 4, flexDirection: 'row', padding: 6, gap: 2, borderRadius: 40, backgroundColor: plumDeep },
  item: { flex: 1, minHeight: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', gap: 2 },
  on: { backgroundColor: colors.cream },
  label: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16 }
});
