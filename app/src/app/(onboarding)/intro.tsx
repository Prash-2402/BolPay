// Three pages that say what BolPay is, swiped or stepped through with Next. Seen once, before the terms.
import { useRef, useState } from 'react';
import { router } from 'expo-router';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BigButton, Body, Pill, Title, useL } from '../../components/ui';
import { Icon, IconName } from '../../components/brand';
import { markIntroSeen } from '../../state/onboarding';
import { colors, fonts, radius, space } from '../../theme';

const SLIDES: { icon: IconName; title: string; body: string }[] = [
  { icon: 'mic', title: 'Just say what you need', body: 'Pay your electricity, water or gas bill, or recharge a phone, by speaking in your own language.' },
  { icon: 'check', title: 'BolPay reads it back and waits for your yes', body: 'You hear the name and the amount first. Nothing is paid until you clearly say yes.' },
  { icon: 'family', title: 'Your family stays close, your PIN stays yours', body: 'Family can help with bills and see receipts. You type your UPI PIN only in your own UPI app.' }
];

export default function Intro() {
  const { width } = useWindowDimensions(), inset = useSafeAreaInsets(), L = useL();
  const pages = useRef<ScrollView>(null);
  const [at, setAt] = useState(0);
  const last = at === SLIDES.length - 1;
  const go = (i: number) => { pages.current?.scrollTo({ x: i * width, animated: true }); setAt(i); };
  const done = async () => { await markIntroSeen(); router.replace('/terms'); };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => { const i = Math.round(e.nativeEvent.contentOffset.x / width); if (i !== at && i >= 0 && i < SLIDES.length) setAt(i); };

  return (
    <View style={[s.page, { paddingTop: inset.top + space.s, paddingBottom: inset.bottom + space.m }]}>
      <StatusBar barStyle="dark-content" />
      <View style={s.top}>
        <View><Pill>{L('{n} of {total}', { n: at + 1, total: SLIDES.length })}</Pill></View>
        {last ? null : <Pressable accessibilityRole="button" onPress={done} style={({ pressed }) => [s.skip, pressed && { opacity: .5 }]}><Text style={s.skipText}>{L('Skip')}</Text></Pressable>}
      </View>
      <ScrollView ref={pages} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={32} style={{ flex: 1 }}>
        {SLIDES.map((slide, i) => (
          <View key={slide.title} style={{ width, paddingHorizontal: space.l, gap: space.l, justifyContent: 'center' }} accessibilityElementsHidden={i !== at} importantForAccessibility={i === at ? 'auto' : 'no-hide-descendants'}>
            <View style={s.art}>
              <View style={s.ring}><View style={s.disc}><Icon name={slide.icon} size={64} color={colors.cream} weight={1.5} /></View></View>
            </View>
            <Title>{slide.title}</Title>
            <Body muted>{slide.body}</Body>
          </View>
        ))}
      </ScrollView>
      <View style={s.bottom}>
        <View style={s.dots} accessible accessibilityLabel={L('{n} of {total}', { n: at + 1, total: SLIDES.length })}>
          {SLIDES.map((_, i) => <View key={i} style={[s.dot, i === at && s.dotOn]} />)}
        </View>
        <BigButton label={last ? 'Get started' : 'Next'} onPress={() => (last ? done() : go(at + 1))} />
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.ivory },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.l, minHeight: 56 },
  skip: { minHeight: 56, minWidth: 64, alignItems: 'flex-end', justifyContent: 'center' },
  skipText: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 24, color: colors.muted },
  art: { height: 260, borderRadius: radius.card + 8, backgroundColor: colors.blush, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 168, height: 168, borderRadius: 84, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  disc: { width: 124, height: 124, borderRadius: 62, backgroundColor: colors.maroon, alignItems: 'center', justifyContent: 'center' },
  bottom: { paddingHorizontal: space.l, gap: space.l },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: space.s },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.line },
  dotOn: { width: 28, backgroundColor: colors.maroon }
});
