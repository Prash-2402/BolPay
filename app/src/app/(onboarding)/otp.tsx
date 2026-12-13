// The code is typed only. BolPay never reads codes aloud (rule 19).
// Six boxes show the digits; one hidden field underneath takes the typing, pasting and the phone's SMS autofill.
import { useEffect, useRef, useState } from 'react';
import { Redirect, router } from 'expo-router';
import { handoff } from '../../state/handoff';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Screen, Body, BigButton, Notice, useL } from '../../components/ui';
import { api, ApiError } from '../../api/client';
import { getDeviceKey, useSession } from '../../state/session';
import { demoCode } from '../../state/onboarding';
import { ON_WEB } from '../../components/wide';
import { spaced } from '../../components/phone-format';
import { colors, fonts, radius, space } from '../../theme';

const WAIT = 30; // the server allows a new code after 30 seconds

export default function Otp() {
  const [phone] = useState(handoff.phone);
  const [code, setCode] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(WAIT); const [focus, setFocus] = useState(true);
  const input = useRef<TextInput>(null);
  const { signedIn, lang } = useSession();
  const L = useL();
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(w => w - 1), 1000); return () => clearTimeout(t); }, [wait]);

  const verify = async (entered = code) => {
    if (busy || entered.length !== 6) return;
    setError(''); setBusy(true);
    try {
      const r = await api('/api/auth/otp/verify', { method: 'POST', body: JSON.stringify({ phone, code: entered, device: ON_WEB ? 'Website' : 'Android', device_key: await getDeviceKey(phone) }) });
      await signedIn(r.access, r.refresh, r, r.deviceKey);
      handoff.clearPhone();
      if (r.profile.lang !== lang) await api('/api/me/profile', { method: 'PATCH', body: JSON.stringify({ lang }) });
      router.replace(r.profile.name ? '/home' : '/name');
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not reach BolPay. Please try again.'); setCode(''); input.current?.focus(); }
    finally { setBusy(false); }
  };
  const resend = async () => {
    setError('');
    try { const r = await api('/api/auth/otp/start', { method: 'POST', body: JSON.stringify({ phone }) }); demoCode.value = r.code ?? ''; setWait(WAIT); setCode(''); input.current?.focus(); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Could not reach BolPay. Please try again.'); }
  };
  const type = (text: string) => { const d = text.replace(/\D/g, '').slice(0, 6); setCode(d); setError(''); if (d.length === 6) verify(d); };

  if (!phone) return <Redirect href="/phone" />; // page reloaded: the number was only in memory
  return (
    <Screen mute back hero title="Enter the 6-digit code" lead={L('Sent to {phone}. Never share this code, even if someone calls you.', { phone: '+91 ' + spaced(String(phone ?? '')) })} footer={<BigButton label="Continue" busy={busy} disabled={code.length !== 6} onPress={() => verify()} />}>
      {demoCode.value ? <Notice icon="alert">{L('This is a demo, so no SMS is sent. Your code is {code}.', { code: demoCode.value })}</Notice> : null}
      <Pressable accessibilityRole="none" accessible={false} onPress={() => input.current?.focus()} style={s.boxes}>
        {Array.from({ length: 6 }, (_, i) => {
          const on = focus && (i === code.length || (i === 5 && code.length === 6));
          return <View key={i} style={[s.box, code[i] ? s.filled : null, on && s.on]}><Text style={s.digit}>{code[i] ?? ''}</Text></View>;
        })}
        <TextInput ref={input} value={code} onChangeText={type} keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="sms-otp" maxLength={6} autoFocus
          onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} accessibilityLabel={L('Enter the 6-digit code')} caretHidden style={s.hidden} />
      </Pressable>
      <View style={s.links}>
        {wait > 0
          ? <Body muted>{L('New code in {seconds} seconds', { seconds: wait })}</Body>
          : <Pressable accessibilityRole="button" onPress={resend} style={s.link}><Text style={s.linkText}>{L('Send a new code')}</Text></Pressable>}
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={s.link}><Text style={s.linkText}>{L('Change number')}</Text></Pressable>
      </View>
      <Notice>{error}</Notice>
    </Screen>
  );
}
const s = StyleSheet.create({
  boxes: { flexDirection: 'row', gap: space.s, justifyContent: 'space-between' },
  box: { flex: 1, maxWidth: 58, aspectRatio: .82, borderRadius: radius.field - 2, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  filled: { borderColor: colors.muted },
  on: { borderColor: colors.maroon, borderWidth: 2.5 },
  digit: { fontFamily: fonts.medium, fontSize: 30, lineHeight: 38, color: colors.ink },
  hidden: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.02, color: 'transparent' },
  links: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: space.s },
  link: { minHeight: 56, justifyContent: 'center' },
  linkText: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 24, color: colors.maroon, textDecorationLine: 'underline' }
});
