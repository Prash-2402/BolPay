import { router } from 'expo-router';
import { Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, Logo } from '../../components/brand';
import { Glow } from '../../components/glow';
import { LANGS, useSession } from '../../state/session';
import { colors, fonts, radius, space } from '../../theme';

// The heading is shown in all four languages, because nobody has chosen one yet.
export default function Language() {
  const setLang = useSession(s => s.setLang);
  const inset = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.ivory }}>
      <StatusBar barStyle="light-content" />
      <View style={[s.hero, { paddingTop: inset.top + space.l }]}>
        <Glow tone="card" />
        <View style={s.brand}><Logo height={36} color={colors.cream} /><Text style={s.name}>BolPay</Text></View>
        <View style={{ gap: space.xs }}>
          <Text accessibilityRole="header" style={s.title}>Choose your language</Text>
          <Text style={s.sub}>भाषा चुनिए · மொழியைத் தேர்ந்தெடுக்கவும் · ভাষা বেছে নিন</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: space.l, paddingTop: space.l, paddingBottom: inset.bottom + space.l, gap: space.l }}>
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
  hero: { paddingHorizontal: space.l, paddingBottom: space.l + 4, gap: space.l, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, overflow: 'hidden', backgroundColor: colors.maroon },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.s + 2 },
  name: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 40, color: colors.cream },
  title: { fontFamily: fonts.serif, fontSize: 36, lineHeight: 46, letterSpacing: -0.9, color: colors.cream },
  sub: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 26, color: colors.creamSoft },
  list: { gap: space.s + 4 },
  row: { minHeight: 92, flexDirection: 'row', alignItems: 'center', gap: space.m, paddingHorizontal: space.l - 4, paddingVertical: space.s + 4, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  label: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 40, color: colors.maroon },
  choose: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 24, color: colors.muted },
  go: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.maroon, alignItems: 'center', justifyContent: 'center' }
});
