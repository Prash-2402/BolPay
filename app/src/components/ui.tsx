// Shared building blocks. Plain text passed to Title, Body, BigButton, Row and Field is translated automatically
// when shared/screens.js has it; use useL() for lines with values.
import { createContext, ReactNode, useContext, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, TextInputProps, TextStyle, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, space, tight, type } from '../theme';
import { t as tr, ITEM_NAMES, ENGLISH } from '../../../shared/strings.js';
import { screenText } from '../../../shared/screens.js';
import { useSession } from '../state/session';
import { Icon, IconName, Logo } from './brand';
import { Hear, useVoiceMic } from './voice-mic';
import { openConvert } from './convert';
import { amountInWords, localDigits, rupeesIn } from '../../../shared/regional.js';
import { Glow } from './glow';
import { Glass } from './glass';

// Press and hold works on plain words. Inside something that can be tapped, the tap must win, so it is off there.
const Hold = createContext(true);
export const NoHold = ({ children }: { children: ReactNode }) => <Hold.Provider value={false}>{children}</Hold.Provider>;
const wordsIn = (c: ReactNode): string => typeof c === 'string' || typeof c === 'number' ? String(c) : Array.isArray(c) ? c.map(wordsIn).join('') : '';
function useHold(text: string) { const on = useContext(Hold); return on && text ? { onLongPress: () => openConvert(text), suppressHighlighting: true } : {}; }
// Not chosen in Settings: the language's own digits, except Tamil and Malayalam, where most people read 0-9.
export const usesLocalDigits = (lang: string, chosen?: boolean | null) => chosen ?? !['ta', 'ml'].includes(lang);
const regional = () => { const st = useSession.getState(); return usesLocalDigits(st.lang, st.me?.profile.regionalNumbers); };

const Dark = createContext(false); // true on plum screens (warnings, receipts, the UPI hand-off)
export const useType = () => type((useSession(s => s.me?.profile.textSize) ?? 1) as 1 | 2 | 3, useWindowDimensions().fontScale);
export function useL() {
  const lang = useSession(s => s.lang);
  return (english: string, vars?: Record<string, unknown>) => screenText(lang, english, vars) as string;
}
// Spoken lines from shared/strings.js in the user's language.
export function useT() {
  const lang = useSession(s => s.lang);
  return (key: string, vars?: Record<string, unknown>) => tr(lang, key, vars);
}
// 'Electricity' rather than the mid-sentence 'electricity' used in spoken lines.
export const billName = (lang: string, category: string): string => category === 'other' ? screenText(lang, 'Bill') : (lang === 'en' ? (ENGLISH as any)[category] : (ITEM_NAMES as any)[lang]?.[category]) ?? category;
export const rupees = (paise: number) => rupeesIn(useSession.getState().lang, paise, regional());
export const digits = (value: string | number) => (regional() ? localDigits(useSession.getState().lang, value) : String(value));

export const shortTime = (lang: string, at: string | Date) => new Date(at).toLocaleString(lang + '-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export const shortDate = (lang: string, at: string | Date) => new Date(at).toLocaleDateString(lang + '-IN', { day: 'numeric', month: 'long', year: 'numeric' });

type ScreenProps = { children?: ReactNode; title?: string; lead?: string; back?: boolean; dark?: boolean; hero?: boolean; center?: boolean; footer?: ReactNode; right?: ReactNode; tab?: boolean; say?: string; hear?: Hear; mute?: boolean };
export const TAB_BAR_SPACE = 112; // room under content for the floating tab bar
// One layout for every screen: optional back arrow and title, scrolling content, buttons fixed at the bottom.
// hero: the back arrow, title and lead sit on a rounded plum gradient; tab screens always have one.
// dark: the whole screen is the plum gradient (warnings, receipts, the UPI hand-off).
// say and hear: what the screen tells and takes by voice (voice-mic.tsx). mute: no mic, for codes and screens with their own.
export function Screen({ children, title, lead, back, dark = false, hero, center, footer, right, tab, say, hear, mute }: ScreenProps) {
  const inset = useSafeAreaInsets(), L = useL();
  const top = hero || tab, light = dark || top, fg = light ? colors.cream : colors.maroon;
  const mic = useVoiceMic({ say: say ?? (title ? L(title) + '.' : undefined), hear, ask: Boolean(tab) || !hear, color: fg, off: mute });
  const bar = (
    <View style={[s.top, { paddingTop: inset.top + space.s }]}>
      {back ? <IconButton name="back" label="Back" color={fg} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /> : null}
      {tab ? <View style={s.brand}><Logo height={34} color={fg} /></View> : null}
      <View style={{ flex: 1 }} />
      {right}
      {mic.button}
      {tab ? <IconButton name="shield" label="Help and safety" color={fg} onPress={() => router.push('/safety')} /> : null}
    </View>
  );
  return (
    <Dark.Provider value={dark}>
      <StatusBar barStyle={light ? 'light-content' : 'dark-content'} />
      <View style={{ flex: 1, backgroundColor: dark ? colors.maroon : colors.ivory }}>
        {dark ? <Glow tone="hero" /> : null}
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          {top ? (
            <Dark.Provider value>
              <View style={s.hero}>
                <Glow tone="card" />
                {bar}
                {mic.panel}
                {title || lead ? <View style={s.heroText}>{title ? <Title>{title}</Title> : null}{lead ? <Body muted>{lead}</Body> : null}</View> : null}
              </View>
            </Dark.Provider>
          ) : <>{bar}{mic.panel}</>}
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.content, top && { paddingTop: space.l }, tab && { paddingBottom: TAB_BAR_SPACE + inset.bottom }, center && s.center]}>
            {title && !top ? <Title>{title}</Title> : null}
            {lead && !top ? <Body muted>{lead}</Body> : null}
            {children}
          </ScrollView>
          {footer ? <View style={[s.footer, { backgroundColor: dark ? 'transparent' : colors.ivory, paddingBottom: (tab ? TAB_BAR_SPACE : inset.bottom) + space.m }]}>{footer}</View> : null}
        </KeyboardAvoidingView>
      </View>
    </Dark.Provider>
  );
}

const translated = (c: ReactNode, L: (k: string) => string) => (typeof c === 'string' ? L(c) : c);
// label: what a screen reader says instead, for codes that must be read digit by digit.
export function Title({ children, center, label }: { children: ReactNode; center?: boolean; label?: string }) {
  const L = useL(), ty = useType(), dark = useContext(Dark), hold = useHold(label ? '' : wordsIn(translated(children, L)));
  return <Text {...hold} accessibilityRole="header" accessibilityLabel={label} style={{ fontFamily: fonts.serif, fontSize: ty.title, lineHeight: ty.title * 1.35, letterSpacing: tight(ty.title), color: dark ? colors.cream : colors.maroon, textAlign: center ? 'center' : 'auto' }}>{translated(children, L)}</Text>;
}
export function Body({ children, muted, center, style }: { children: ReactNode; muted?: boolean; center?: boolean; style?: TextStyle }) {
  const L = useL(), ty = useType(), dark = useContext(Dark), hold = useHold(wordsIn(translated(children, L)));
  return <Text {...hold} style={[{ fontFamily: fonts.sans, fontSize: ty.body, lineHeight: ty.body * 1.5, color: dark ? (muted ? colors.creamSoft : colors.cream) : muted ? colors.muted : colors.ink, textAlign: center ? 'center' : 'auto' }, style]}>{translated(children, L)}</Text>;
}
export function Section({ children }: { children: string }) {
  const L = useL(), ty = useType(), dark = useContext(Dark);
  return <Text accessibilityRole="header" style={{ fontFamily: fonts.medium, fontSize: ty.small, lineHeight: ty.small * 1.5, marginTop: space.m, color: dark ? colors.creamSoft : colors.muted }}>{L(children)}</Text>;
}
export function Amount({ paise, color }: { paise: number; color?: string }) {
  const ty = useType(), dark = useContext(Dark), lang = useSession(s => s.lang), fg = color ?? (dark ? colors.cream : colors.ink);
  const text = rupees(paise), words = regional() ? amountInWords(lang, paise) : null, hold = useHold(text);
  return <View accessible accessibilityLabel={words ?? text}>
    <Text {...hold} adjustsFontSizeToFit numberOfLines={1} style={{ fontFamily: fonts.serif, fontSize: ty.amount, lineHeight: ty.amount * 1.3, color: fg, textAlign: 'center' }}>{text}</Text>
    {words ? <Text {...hold} style={{ fontFamily: fonts.sans, fontSize: ty.small, lineHeight: ty.small * 1.5, color: fg, textAlign: 'center' }}>{words}</Text> : null}
  </View>;
}

type Kind = 'primary' | 'secondary' | 'danger' | 'quiet';
export function BigButton({ label, onPress, kind = 'primary', disabled, icon, busy }: { label: string; onPress: () => void; kind?: Kind; disabled?: boolean; icon?: IconName; busy?: boolean }) {
  const L = useL(), ty = useType(), dark = useContext(Dark);
  const strong = dark ? colors.cream : colors.maroon, onStrong = dark ? colors.maroon : colors.cream;
  const fill = kind === 'primary' ? strong : kind === 'danger' ? colors.danger : 'transparent';
  const fg = kind === 'primary' ? onStrong : kind === 'danger' ? colors.white : strong;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled, busy }} disabled={disabled || busy} onPress={onPress}
      style={({ pressed }) => [s.button, { backgroundColor: fill, borderColor: kind === 'secondary' ? strong : 'transparent', opacity: disabled ? .45 : pressed ? .8 : 1 }]}>
      {busy ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} color={fg} /> : null}
      <Text style={{ fontFamily: fonts.medium, fontSize: kind === 'quiet' ? ty.small : ty.body, lineHeight: ty.body * 1.5, color: fg, textAlign: 'center', flexShrink: 1 }}>{L(label)}</Text>
    </Pressable>
  );
}
export function IconButton({ name, label, onPress, color = colors.maroon }: { name: IconName; label: string; onPress: () => void; color?: string }) {
  const L = useL();
  return <Pressable accessibilityRole="button" accessibilityLabel={L(label)} onPress={onPress} style={({ pressed }) => [s.iconButton, pressed && { opacity: .5 }]}><Icon name={name} size={28} color={color} /></Pressable>;
}
export function Field({ label, style, ...props }: TextInputProps & { label?: string }) {
  const L = useL(), ty = useType(), dark = useContext(Dark);
  const fg = dark ? colors.cream : colors.ink, [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: space.xs }}>
      {label ? <View importantForAccessibility="no-hide-descendants"><Body muted>{label}</Body></View> : null}
      <TextInput {...props} accessibilityLabel={L(label ?? props.accessibilityLabel ?? '')} placeholder={props.placeholder ? L(props.placeholder) : undefined}
        placeholderTextColor={dark ? colors.creamSoft : colors.muted} selectionColor={dark ? colors.creamSoft : colors.maroon}
        onFocus={e => { setFocus(true); props.onFocus?.(e); }} onBlur={e => { setFocus(false); props.onBlur?.(e); }}
        style={[s.field, { fontSize: ty.lead, color: fg, backgroundColor: dark ? 'transparent' : colors.card, borderColor: focus ? fg : dark ? colors.creamLine : colors.line }, Platform.OS === 'web' ? { outlineStyle: 'none' } as any : null, style]} />
    </View>
  );
}
// A line in a list: icon, name, small detail, and an amount or word on the right, on a rounded card.
export function Row({ icon, title, detail, right, rightDetail, onPress }: { icon?: IconName; title: string; detail?: string; right?: string; rightDetail?: string; onPress?: () => void }) {
  const L = useL(), ty = useType(), dark = useContext(Dark);
  const line = dark ? colors.creamLine : colors.line;
  return (
    <NoHold><Pressable accessible accessibilityRole={onPress ? 'button' : undefined} onPress={onPress} onLongPress={() => openConvert([title, detail, right].filter(Boolean).map(x => L(x!)).join(' · '))} style={({ pressed }) => [s.row, { borderColor: line, backgroundColor: dark ? 'transparent' : colors.card, opacity: pressed ? .6 : 1 }]}>
      {icon ? <View style={[s.badge, { backgroundColor: dark ? colors.creamLine : colors.blush }]}><Icon name={icon} size={22} color={dark ? colors.cream : colors.maroon} /></View> : null}
      <View style={{ flex: 1 }}>
        <Body>{title}</Body>
        {detail ? <Body muted style={{ fontSize: ty.small, lineHeight: ty.small * 1.45 }}>{detail}</Body> : null}
      </View>
      {right ? (
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ fontFamily: fonts.serif, fontSize: ty.lead, lineHeight: ty.lead * 1.35, color: dark ? colors.cream : colors.ink }}>{L(right)}</Text>
          {rightDetail ? <Body muted style={{ fontSize: ty.small, lineHeight: ty.small * 1.45 }}>{rightDetail}</Body> : null}
        </View>
      ) : onPress ? <Icon name="next" size={22} color={dark ? colors.creamSoft : colors.muted} /> : null}
    </Pressable></NoHold>
  );
}
// One choice from a short list. The chosen line has a filled ring, so it does not depend on colour alone.
export function Choice<T extends string | number>({ options, value, onChange, disabled }: { options: readonly (readonly [T, string, string?])[]; value?: T; onChange: (value: T) => void; disabled?: boolean }) {
  const ty = useType(), dark = useContext(Dark), fg = dark ? colors.cream : colors.maroon;
  return (
    <NoHold><View accessibilityRole="radiogroup" style={{ gap: space.s }}>
      {options.map(([key, label, detail]) => (
        <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked: key === value, disabled }} disabled={disabled} onPress={() => onChange(key)}
          style={({ pressed }) => [s.row, { minHeight: 56, borderColor: key === value ? fg : dark ? colors.creamLine : colors.line, backgroundColor: dark ? 'transparent' : colors.card, opacity: pressed ? .6 : 1 }]}>
          <View style={[s.ring, { borderColor: fg }]}>{key === value ? <View style={[s.dot, { backgroundColor: fg }]} /> : null}</View>
          <View style={{ flex: 1 }}>
            <Body>{label}</Body>
            {detail ? <Body muted style={{ fontSize: ty.small, lineHeight: ty.small * 1.45 }}>{detail}</Body> : null}
          </View>
        </Pressable>
      ))}
    </View></NoHold>
  );
}
// What a payment is, before the yes: one line each for who, how much, the fee and how it is paid.
export function Facts({ rows }: { rows: [string, string | null | undefined][] }) {
  const L = useL(), ty = useType();
  return (
    <View style={s.card}>
      {rows.filter(([, value]) => value).map(([label, value]) => (
        <View key={label} accessible style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space.s }}>
          <Body muted style={{ fontSize: ty.small }}>{label}</Body><Body style={{ fontSize: ty.small, flexShrink: 1, textAlign: 'right' }}>{L(value!)}</Body>
        </View>
      ))}
    </View>
  );
}
export function Card({ children }: { children: ReactNode }) {
  return <View style={s.card}>{children}</View>;
}
export function Notice({ children, icon = 'alert' }: { children: string; icon?: IconName }) {
  const dark = useContext(Dark);
  if (!children) return null;
  return <View accessibilityLiveRegion="polite" style={[s.notice, { backgroundColor: dark ? colors.creamLine : colors.blush }]}><Icon name={icon} color={dark ? colors.cream : colors.maroon} /><View style={{ flex: 1 }}><Body>{children}</Body></View></View>;
}
export function PracticeBanner() {
  const demo = useSession(s => s.me && !s.me.serverMode.realMoney), ty = useType();
  return demo ? <Body muted center style={{ fontSize: ty.small }}>Practice mode. No real money moves.</Body> : null;
}
// A small rounded label, such as "Safe" or "1 of 3".
// ₹3,455.00 with the paise dimmed, as one piece of text for screen readers.
export function Rupees({ paise, size, color = colors.ink }: { paise: number; size: number; color?: string }) {
  const [whole, part] = (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).split('.');
  return <Text adjustsFontSizeToFit numberOfLines={1} style={{ fontFamily: fonts.serif, fontSize: size, lineHeight: size * 1.2, letterSpacing: tight(size) * 1.4, color }}>{digits('₹' + whole)}<Text style={{ opacity: .55 }}>{digits('.' + part)}</Text></Text>;
}
// glass: frosted, on the gradient (inside a GlassScope).
export function Pill({ children, tone = 'sage' }: { children: string; tone?: 'sage' | 'blush' | 'glass' }) {
  const L = useL(), ty = useType();
  const words = (fg: string) => <Text style={{ fontFamily: fonts.medium, fontSize: ty.small * .9, lineHeight: ty.small * 1.35, color: fg }}>{L(children)}</Text>;
  if (tone === 'glass') return <Glass radius={999} style={s.glassPill}>{words(colors.cream)}</Glass>;
  const [bg, fg] = tone === 'sage' ? [colors.sage, colors.sageInk] : [colors.blush, colors.maroon];
  return <View style={[s.pill, { backgroundColor: bg }]}>{words(fg)}</View>;
}
// The main button on the gradient: a cream pill with a plum arrow at its end, as one control.
export function GoButton({ label, onPress, busy, disabled }: { label: string; onPress: () => void; busy?: boolean; disabled?: boolean }) {
  const L = useL(), ty = useType();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled, busy }} disabled={disabled || busy} onPress={onPress} style={({ pressed }) => [s.go, { opacity: disabled ? .5 : pressed ? .85 : 1 }]}>
      <Text style={{ flex: 1, textAlign: 'center', fontFamily: fonts.medium, fontSize: ty.body, lineHeight: ty.body * 1.4, color: colors.maroon, marginLeft: 56 }}>{L(label)}</Text>
      <View style={s.goArrow}>{busy ? <ActivityIndicator color={colors.cream} /> : <Icon name="arrow" size={26} color={colors.cream} weight={2} />}</View>
    </Pressable>
  );
}
// A tick box with its words; the whole line is the touch target.
export function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  const L = useL(), ty = useType();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={L(label)} onPress={() => onChange(!checked)} style={({ pressed }) => [s.check, pressed && { opacity: .7 }]}>
      <View style={[s.box, checked && { backgroundColor: colors.maroon }]}>{checked ? <Icon name="check" size={20} color={colors.cream} weight={2.4} /> : null}</View>
      <Text style={{ flex: 1, fontFamily: fonts.sans, fontSize: ty.body * .92, lineHeight: ty.body * 1.4, color: colors.ink }}>{L(label)}</Text>
    </Pressable>
  );
}
export const PAUSED = 'Payment paused. Please talk to your family first. BolPay never calls you.';

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.m, minHeight: 56 },
  hero: { borderBottomLeftRadius: 36, borderBottomRightRadius: 36, overflow: 'hidden', backgroundColor: colors.maroon },
  heroText: { paddingHorizontal: space.l, paddingTop: space.xs, paddingBottom: space.l + 4, gap: space.s },
  brand: { paddingHorizontal: space.s },
  content: { paddingHorizontal: space.l, paddingTop: space.s, paddingBottom: space.xl, gap: space.m, flexGrow: 1 },
  center: { justifyContent: 'center' },
  footer: { paddingHorizontal: space.l, paddingTop: space.m, gap: space.s + 4 },
  button: { minHeight: 56, borderRadius: radius.button, borderWidth: 1.5, paddingHorizontal: space.l, paddingVertical: space.s, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s + 4 },
  iconButton: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space.m, paddingVertical: space.s + 4, paddingHorizontal: space.m, borderWidth: 1, borderRadius: radius.card },
  badge: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  field: { fontFamily: fonts.sans, minHeight: 56, paddingVertical: space.s, paddingHorizontal: space.m, borderWidth: 1.5, borderRadius: radius.field },
  go: { minHeight: 64, borderRadius: radius.pill, backgroundColor: colors.cream, flexDirection: 'row', alignItems: 'center', padding: 6 },
  goArrow: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.maroon, alignItems: 'center', justifyContent: 'center' },
  pill: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: space.m - 4, paddingVertical: space.xs },
  glassPill: { alignSelf: 'flex-start', paddingHorizontal: space.m - 4, paddingVertical: space.xs },
  check: { flexDirection: 'row', alignItems: 'flex-start', gap: space.m, minHeight: 56, paddingVertical: space.xs },
  box: { width: 30, height: 30, borderRadius: 8, borderWidth: 1.5, borderColor: colors.maroon, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  ring: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 14, height: 14, borderRadius: 7 },
  card: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: radius.card, padding: space.m + 4, gap: space.s + 4 },
  notice: { flexDirection: 'row', gap: space.m, alignItems: 'center', borderRadius: radius.field, padding: space.m }
});
