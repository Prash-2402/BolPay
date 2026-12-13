// Boot screen: the drawn couple speaking to BolPay on the plum gradient, then the name and the four languages.
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useScreenSize } from './wide';
import { Logo } from './brand';
import { Elders } from './elders';
import { Glow } from './glow';
import { colors, fonts, space } from '../theme';

export function Boot() {
  const { width } = useScreenSize(), inset = useSafeAreaInsets();
  return (
    <View style={[s.page, { paddingTop: inset.top + space.xl, paddingBottom: inset.bottom + space.xl }]}>
      <StatusBar barStyle="light-content" />
      <Glow tone="hero" />
      <View style={s.art}><Elders size={Math.min(width - space.l * 2, 360)} /></View>
      <View style={s.words}>
        <View style={s.brand}><Logo height={52} color={colors.cream} /><Text style={s.name}>BolPay</Text></View>
        <Text style={s.line}>Pay your bills by speaking.</Text>
        <Text style={s.langs}>हिन्दी · தமிழ் · বাংলা · English</Text>
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.maroon, paddingHorizontal: space.l, justifyContent: 'space-between' },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  words: { alignItems: 'center', gap: space.s },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.s + 4 },
  name: { fontFamily: fonts.serif, fontSize: 52, lineHeight: 64, letterSpacing: -1.5, color: colors.cream },
  line: { fontFamily: fonts.sans, fontSize: 19, lineHeight: 28, color: colors.cream, textAlign: 'center' },
  langs: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 26, color: colors.creamSoft, textAlign: 'center' }
});
