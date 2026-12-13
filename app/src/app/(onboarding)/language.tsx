import { router } from 'expo-router';
import { Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, Logo } from '../../components/brand';
import { LANGS, useSession } from '../../state/session';
import { colors, fonts, radius, space } from '../../theme';

// The heading is shown in all four languages, because nobody has chosen one yet.
export default function Language() {
  const setLang = useSession(s => s.setLang);
  const inset = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.ivory }}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: space.l, paddingTop: inset.top + space.l, paddingBottom: inset.bottom + space.l, gap: space.l }}>
        <View style={s.brand}><Logo height={40} color={colors.maroon} /><Text style={s.name}>BolPay</Text></View>
        <View style={{ gap: space.xs }}>
          <Text accessibilityRole="header" style={s.title}>Choose your language</Text>
          <Text style={s.sub}>भाषा चुनिए · மொழியைத் தேர்ந்தெடுக்கவும் · ভাষা বেছে নিন</Text>
        </View>
        <View style={s.list}>
          {LANGS.map(([code, label, choose]) => (
            <Pressable key={code} accessibilityRole="button" accessibilityLabel={label + '. ' + choose} onPress={() => { setLang(code); router.push('/phone'); }} style={({ pressed }) => [s.row, pressed && { backgroundColor: colors.blush }]}>
              <View style={{ flex: 1 }}><Text style={s.label}>{label}</Text><Text style={s.choose}>{choose}</Text></View>
              <View style={s.go}><Icon name="arrow" size={22} color={colors.cream} /></View>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
const s = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.s + 2 },
  name: { fontFamily: fonts.serif, fontSize: 32, lineHeight: 42, color: colors.maroon },
  title: { fontFamily: fonts.serif, fontSize: 34, lineHeight: 44, color: colors.maroon },
  sub: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 26, color: colors.muted },
  list: { gap: space.s + 4 },
  row: { minHeight: 92, flexDirection: 'row', alignItems: 'center', gap: space.m, paddingHorizontal: space.l - 4, paddingVertical: space.s + 4, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  label: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 40, color: colors.maroon },
  choose: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 24, color: colors.muted },
  go: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.maroon, alignItems: 'center', justifyContent: 'center' }
});
