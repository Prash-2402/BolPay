import { useState } from 'react';
import { router } from 'expo-router';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { Screen, Body, BigButton, Notice, useL } from '../../components/ui';
import { Icon } from '../../components/brand';
import { api, ApiError } from '../../api/client';
import { demoCode } from '../../state/onboarding';
import { handoff } from '../../state/handoff';
import { spaced, tenDigits } from '../../components/phone-format';
import { colors, fonts, radius, space } from '../../theme';

export default function Phone() {
  const L = useL();
  const [digits, setDigits] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [focus, setFocus] = useState(false);
  const complete = digits.length === 10, valid = complete && /^[6-9]/.test(digits);
  const send = async () => {
    setBusy(true); setError('');
    try { const r = await api('/api/auth/otp/start', { method: 'POST', body: JSON.stringify({ phone: digits }) }); demoCode.value = r.code ?? ''; handoff.setPhone(digits); router.push('/otp'); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Could not reach BolPay. Please try again.'); }
    finally { setBusy(false); }
  };
  return (
    <Screen mute back hero title="Your mobile number" lead="We will send a 6-digit code to this number by SMS." footer={<BigButton label="Send code" busy={busy} disabled={!valid} onPress={send} />}>
      <View style={[s.box, { borderColor: focus ? colors.maroon : colors.line }]}>
        <View style={s.code}><Text style={s.codeText}>+91</Text></View>
        <TextInput value={spaced(digits)} onChangeText={t => { setDigits(tenDigits(t)); setError(''); }} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
          keyboardType="phone-pad" textContentType="telephoneNumber" autoComplete="tel" maxLength={14} autoFocus maxFontSizeMultiplier={1.2}
          accessibilityLabel={L('Your mobile number')} placeholder="98765 43210" placeholderTextColor={colors.line} selectionColor={colors.maroon}
          onSubmitEditing={() => valid && send()} style={[s.input, NO_OUTLINE]} />
      </View>
      {complete && !valid ? <Notice>Indian mobile numbers start with 6, 7, 8 or 9.</Notice> : null}
      <View style={s.note}>
        <Icon name="shield" size={24} color={colors.sageInk} />
        <Body muted style={{ flex: 1 }}>Never share this code with anyone, even if they say they are from BolPay or your bank.</Body>
      </View>
      <Notice>{error}</Notice>
    </Screen>
  );
}
// In the browser preview the box already shows focus, so the browser's own outline is hidden.
const NO_OUTLINE = (Platform.OS === 'web' ? { outlineStyle: 'none' } : null) as any;
const s = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: space.s + 4, minHeight: 72, paddingHorizontal: space.s + 4, borderWidth: 1.5, borderRadius: radius.field, backgroundColor: colors.card },
  code: { paddingHorizontal: space.s + 4, paddingVertical: space.s, borderRadius: 12, backgroundColor: colors.blush },
  codeText: { fontFamily: fonts.medium, fontSize: 22, lineHeight: 30, color: colors.maroon },
  input: { flex: 1, minWidth: 0, width: '100%', fontFamily: fonts.medium, fontSize: 28, letterSpacing: 1.5, color: colors.ink, paddingVertical: space.s, minHeight: 56 },
  note: { flexDirection: 'row', gap: space.s + 4, alignItems: 'flex-start', padding: space.m, borderRadius: radius.field, backgroundColor: colors.sage }
});
