// Three pages that say what BolPay is, swiped or stepped through. Seen once, before the terms.
// Full gradient: a drawn scene of older users with BolPay at the top, a big cream headline, and one cream button at the bottom.
import { useRef, useState } from 'react';
import { router } from 'expo-router';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GoButton, Pill, useL, useType } from '../../components/ui';
import { IntroArt, IntroArtName } from '../../components/intro-art';
import { Glow } from '../../components/glow';
import { GlassScope } from '../../components/glass';
import { useScreenSize } from '../../components/wide';
import { markIntroSeen } from '../../state/onboarding';
import { colors, fonts, space, tight } from '../../theme';

const SLIDES: { art: IntroArtName; title: string; body: string }[] = [
  { art: 'speak', title: 'Just say what you need', body: 'Pay your electricity, water or gas bill, or recharge a phone, by speaking in your own language.' },
  { art: 'confirm', title: 'BolPay reads it back and waits for your yes', body: 'You hear the name and the amount first. Nothing is paid until you clearly say yes.' },
  { art: 'family', title: 'Your family stays close, your PIN stays yours', body: 'Family can help with bills and see receipts. You type your UPI PIN only in your own UPI app.' }
];

// The picture fills the room left above the words, up to `max`, so a three-line title never runs into it.
function FitArt({ name, max }: { name: IntroArtName; max: number }) {
  const [room, setRoom] = useState(0);
  const size = Math.min(max, room - space.m);
  return (
    <View style={s.artArea} onLayout={e => setRoom(e.nativeEvent.layout.height)}>
      {size > 80 ? <><View style={[s.halo, { width: size * 1.12, height: size * 1.12, borderRadius: size }]} /><IntroArt name={name} size={size} /></> : null}
    </View>
  );
}

export default function Intro() {
  const { width, height } = useScreenSize(), inset = useSafeAreaInsets(), L = useL(), ty = useType();
  const pages = useRef<ScrollView>(null);
  const [at, setAt] = useState(0);
  const [pagerHeight, setPagerHeight] = useState(0); // each page fills the pager, so the headline sits low like the picture's caption
  const last = at === SLIDES.length - 1;
  const art = Math.min(width * .8, height * .36); // the picture is the slide's main message, so it is large
  const go = (i: number) => { pages.current?.scrollTo({ x: i * width, animated: true }); setAt(i); };
  const done = async () => { await markIntroSeen(); router.replace('/terms'); };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => { const i = Math.round(e.nativeEvent.contentOffset.x / width); if (i !== at && i >= 0 && i < SLIDES.length) setAt(i); };

  return (
    <GlassScope style={[s.page, { paddingTop: inset.top + space.s, paddingBottom: inset.bottom + space.l }]}>
      <StatusBar barStyle="light-content" />
      <Glow tone="hero" />
      <View style={s.top}>
        <View><Pill tone="glass">{L('{n} of {total}', { n: at + 1, total: SLIDES.length })}</Pill></View>
        {last ? null : <Pressable accessibilityRole="button" onPress={done} style={({ pressed }) => [s.skip, pressed && { opacity: .5 }]}><Text style={s.skipText}>{L('Skip')}</Text></Pressable>}
      </View>
      <View style={{ flex: 1 }} onLayout={e => setPagerHeight(e.nativeEvent.layout.height)}>
      <ScrollView ref={pages} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={32} style={{ flex: 1 }}>
        {SLIDES.map((slide, i) => (
          <View key={slide.title} style={{ width, height: pagerHeight || undefined, paddingHorizontal: space.l, justifyContent: 'space-between', paddingVertical: space.l }} accessibilityElementsHidden={i !== at} importantForAccessibility={i === at ? 'auto' : 'no-hide-descendants'}>
            <FitArt name={slide.art} max={art} />
            <View style={{ gap: space.m }}>
              <Text accessibilityRole="header" style={[s.title, { fontSize: ty.title * 1.15, lineHeight: ty.title * 1.4, letterSpacing: tight(ty.title * 1.15) }]}>{L(slide.title)}</Text>
              <Text style={[s.body, { fontSize: ty.body, lineHeight: ty.body * 1.5 }]}>{L(slide.body)}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
      </View>
      <View style={s.bottom}>
        <View style={s.dots} accessible accessibilityLabel={L('{n} of {total}', { n: at + 1, total: SLIDES.length })}>
          {SLIDES.map((_, i) => <View key={i} style={[s.dot, i === at && s.dotOn]} />)}
        </View>
        <GoButton label={last ? 'Get started' : 'Next'} onPress={() => (last ? done() : go(at + 1))} />
      </View>
    </GlassScope>
  );
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.maroon },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.l, minHeight: 56 },
  skip: { minHeight: 56, minWidth: 64, alignItems: 'flex-end', justifyContent: 'center' },
  skipText: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 24, color: colors.creamSoft },
  artArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', backgroundColor: '#FFFFFF14' },
  title: { fontFamily: fonts.serif, color: colors.cream },
  body: { fontFamily: fonts.sans, color: colors.creamSoft },
  bottom: { paddingHorizontal: space.l, gap: space.l },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: space.s },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#FFFFFF40' },
  dotOn: { width: 28, backgroundColor: colors.cream }
});
