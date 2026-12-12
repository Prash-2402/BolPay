import { router } from 'expo-router';
import { Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, Logo, ScriptWall } from '../../components/brand';
import { LANGS, useSession } from '../../state/session';
import { colors, fonts, space } from '../../theme';

export default function Language() {
  const setLang = useSession(s => s.setLang);
  const inset = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.maroon }}>
      <StatusBar barStyle="light-content" />
      <ScriptWall />
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', paddingHorizontal: space.l, paddingTop: inset.top + space.xl, paddingBottom: inset.bottom + space.l, gap: space.xl }}>
        <View style={s.brand}><Logo height={88} color={colors.cream} /><Text style={s.name}>BolPay</Text></View>
        <View style={s.list}>
          {LANGS.map(([code, label, choose]) => (
            <Pressable key={code} accessibilityRole="button" accessibilityLabel={label + '. ' + choose} onPress={() => { setLang(code); router.push('/phone'); }} style={({ pressed }) => [s.row, pressed && { opacity: .5 }]}>
              <View style={{ flex: 1 }}><Text style={s.label}>{label}</Text><Text style={s.choose}>{choose}</Text></View>
              <Icon name="arrow" color={colors.cream} />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
const s = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.m + 2 },
  name: { fontFamily: fonts.serif, fontSize: 46, lineHeight: 62, color: colors.cream },
  list: { backgroundColor: colors.maroon, borderTopWidth: 1, borderColor: colors.creamLine },
  row: { minHeight: 88, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderColor: colors.creamLine, paddingVertical: space.s },
  label: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 42, color: colors.cream },
  choose: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 24, color: colors.creamSoft }
});
