// Boot screen: the drawn couple speaking to BolPay, the name and the four languages.
import { StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Logo } from './brand';
import { Elders } from './elders';
import { colors, fonts, space } from '../theme';

export function Boot() {
  const { width } = useWindowDimensions(), inset = useSafeAreaInsets();
  return (
    <View style={[s.page, { paddingTop: inset.top + space.xl, paddingBottom: inset.bottom + space.xl }]}>
      <StatusBar barStyle="dark-content" />
      <View style={s.art}><Elders size={Math.min(width - space.l * 2, 360)} /></View>
      <View style={s.words}>
        <View style={s.brand}><Logo height={52} color={colors.maroon} /><Text style={s.name}>BolPay</Text></View>
        <Text style={s.line}>Pay your bills by speaking.</Text>
        <Text style={s.langs}>हिन्दी · தமிழ் · বাংলা · English</Text>
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.blush, paddingHorizontal: space.l, justifyContent: 'space-between' },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  words: { alignItems: 'center', gap: space.s },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.s + 4 },
  name: { fontFamily: fonts.serif, fontSize: 48, lineHeight: 60, color: colors.maroon },
  line: { fontFamily: fonts.sans, fontSize: 19, lineHeight: 28, color: colors.ink, textAlign: 'center' },
  langs: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 26, color: colors.muted, textAlign: 'center' }
});
