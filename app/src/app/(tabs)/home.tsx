// The mic on the maroon wall, BolPay's reply above it, and the next few things to do below.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useAudioRecorder } from 'expo-audio';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../../api/client';
import { loadBills } from '../../api/bills';
import { Screen, BigButton, Body, Field, IconButton, PracticeBanner, Row, Section, billName, rupees, useL, useT, useType } from '../../components/ui';
import { Icon, IconName, Logo, ScriptWall } from '../../components/brand';
import { useSession } from '../../state/session';
import { colors, fonts, space } from '../../theme';
import { RECORDING, SpeechUnavailable, micAllowed, transcribe, speak, stopSpeaking } from '../../voice/voice';
import { listenOnPhone, phoneCanListen } from '../../voice/phone-ear';
import { initial, step, lineText } from '../../../../shared/dialogue.js';
import { detectIntent, detectYesNo } from '../../../../shared/nlu.js';
import { formatDate } from '../../../../shared/strings.js';

type Mic = 'idle' | 'listening' | 'thinking';

// Rings spread from the mic while BolPay listens.
function Rings({ on }: { on: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on) { v.setValue(0); return; }
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [on, v]);
  return <>
    <View style={[s.ring, { transform: [{ scale: 1.2 }], opacity: .12 }]} />
    <View style={[s.ring, { transform: [{ scale: 1.42 }], opacity: .07 }]} />
    {on ? <Animated.View style={[s.ring, { opacity: v.interpolate({ inputRange: [0, 1], outputRange: [.4, 0] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.8] }) }] }]} /> : null}
  </>;
}

export default function Home() {
  const { me, lang } = useSession();
  const t = useT(), L = useL(), ty = useType(), inset = useSafeAreaInsets();
  const recorder = useAudioRecorder(RECORDING);
  const [ctx, setCtx] = useState<any>(() => initial(lang));
  const [reply, setReply] = useState('');
  const [mic, setMic] = useState<Mic>('idle');
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');
  const [partial, setPartial] = useState('');
  const ear = useRef<{ stop: () => void } | null>(null);
  const [notes, setNotes] = useState<any[]>([]);
  const [bills, setBills] = useState<any[]>([]);
  useFocusEffect(useCallback(() => {
    api('/api/notifications').then(r => setNotes(r.notifications.filter((n: any) => ['pay_request', 'approval'].includes(n.kind)).slice(0, 3))).catch(() => {});
    loadBills(setBills).catch(() => {});
    return stopSpeaking;
  }, []));
  const helper = me?.profile.mode === 'helper';
  const hour = new Date().getHours();
  const greet = L(hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening');

  const handle = (heard: string | null) => {
    const r: any = step({ ...ctx, lang }, heard ? { type: 'heard', text: heard } : { type: 'silence' });
    // Bills and recharges continue on their own screens, which read the amount out and ask for the yes.
    const recharge = r.ctx.intent === 'mobile' && ['ASK_AMOUNT', 'CONFIRM_PAY'].includes(r.ctx.state);
    const bill = r.effects.some((e: any) => e.type === 'fetchBill') && bills.find(b => b.category === r.ctx.intent);
    if (recharge || bill) {
      setCtx(initial(lang)); setReply('');
      if (recharge) router.push('/pay/recharge'); else router.push({ pathname: '/pay/[billId]', params: { billId: bill.id } });
      return;
    }
    setCtx(r.ctx);
    if (!r.say.length) return;
    const line = r.say.map((x: any) => lineText(r.ctx.lang, x)).join(' ');
    setReply(line);
    speak(line, r.ctx.lang, r.ctx.slower).catch(() => {});
  };
  // Among the phone's guesses, prefer one that names a bill when the first means nothing here.
  const pick = (texts: string[]) => {
    const first = texts[0] ?? null;
    if (!first || !['IDLE', 'ASK_BILL'].includes(ctx.state) || detectIntent(first) || detectYesNo(first, lang)) return first;
    return texts.find(x => detectIntent(x)) ?? first;
  };
  const tapMic = async () => {
    try {
      if (mic === 'listening' && ear.current) { ear.current.stop(); return; }
      if (mic === 'listening') {
        setMic('thinking');
        await recorder.stop();
        const heard = recorder.uri ? await transcribe(recorder.uri, lang) : null;
        setMic('idle'); handle(heard);
        return;
      }
      stopSpeaking();
      if (!(await micAllowed())) { setReply(L('Please allow the microphone in Settings, or type instead.')); setTyping(true); return; }
      if (phoneCanListen(lang)) {
        setPartial('');
        const session = listenOnPhone(lang, setPartial);
        ear.current = session; setMic('listening');
        const texts = await session.done;
        ear.current = null; setPartial('');
        if (texts) { setMic('idle'); handle(pick(texts)); return; }
      }
      await recorder.prepareToRecordAsync();
      recorder.record();
      setMic('listening');
    } catch (e) {
      ear.current = null; setMic('idle');
      if (e instanceof SpeechUnavailable) { setReply(L('Listening is not working right now. Please type instead.')); setTyping(true); } else setReply(t('notHeard'));
    }
  };
  const send = () => { if (text.trim()) { handle(text); setText(''); } };

  const requests = notes.map(n => <Row key={n.id} icon="bell" title={n.title} detail={n.body}
    onPress={n.kind === 'pay_request' ? () => router.push('/family/requests') : () => router.push({ pathname: '/family/approve', params: { orderId: n.data?.orderId } })} />);

  if (helper) return (
    <Screen tab title={greet + (me?.profile.name ? ', ' + me.profile.name : '')}>
      {requests}
      <Row icon="receipt" title="Requests to pay" onPress={() => router.push('/family/requests')} />
      <Row icon="family" title="Family" onPress={() => router.push('/family')} />
      <PracticeBanner />
    </Screen>
  );

  const due = bills.filter(b => b.category !== 'mobile' && b.lastState !== 'BILL_CONFIRMED').slice(0, 2);
  return (
    <View style={{ flex: 1, backgroundColor: colors.ivory }}>
      <StatusBar barStyle="light-content" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        <View style={[s.panel, { paddingTop: inset.top + space.s }]}>
          <ScriptWall count={60} dim />
          <View style={s.top}><Logo height={34} color={colors.cream} /><IconButton name="shield" label="Help and safety" color={colors.cream} onPress={() => router.push('/safety')} /></View>
          <Text accessibilityLiveRegion="polite" style={[s.reply, reply.length > 90 ? { fontSize: ty.lead, lineHeight: ty.lead * 1.45 } : { fontSize: ty.title, lineHeight: ty.title * 1.35 }]}>
            {mic === 'listening' ? partial || t('listening') : mic === 'thinking' ? t('thinking') : reply || greet + (me?.profile.name ? ',\n' + me.profile.name : '')}
          </Text>
          <View style={s.micArea}>
            <Rings on={mic === 'listening'} />
            <Pressable accessibilityRole="button" accessibilityLabel={L(mic === 'listening' ? 'Tap when you finish' : 'Tap and speak')} disabled={mic === 'thinking'} onPress={tapMic} style={({ pressed }) => [s.mic, (pressed || mic === 'thinking') && { opacity: .75 }]}>
              <Icon name={mic === 'listening' ? 'stop' : 'mic'} size={72} color={colors.maroon} weight={1.3} />
            </Pressable>
          </View>
          <Body center style={{ color: colors.cream }}>{mic === 'listening' ? 'Tap when you finish' : 'Tap and speak'}</Body>
        </View>
        <View style={s.below}>
          {typing ? <><Field label="Type what you would say" value={text} onChangeText={setText} onSubmitEditing={send} returnKeyType="send" /><BigButton label="Send" disabled={!text.trim()} onPress={send} /></> : null}
          {requests}
          {due.length ? <Section>Bills to pay</Section> : null}
          {due.map(b => <Row key={b.id} icon={b.category as IconName} title={billName(lang, b.category)} detail={b.dueDate ? L('Due {date}', { date: formatDate(lang, new Date(b.dueDate)) }) : b.biller}
            right={b.amountPaise != null ? rupees(b.amountPaise) : undefined} onPress={() => router.push({ pathname: '/pay/[billId]', params: { billId: b.id } })} />)}
          {!typing ? <BigButton label="Type instead" kind="quiet" onPress={() => setTyping(true)} /> : null}
          <PracticeBanner />
        </View>
      </ScrollView>
    </View>
  );
}
const s = StyleSheet.create({
  panel: { backgroundColor: colors.maroon, paddingHorizontal: space.l, paddingBottom: space.l, overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginRight: -space.m },
  reply: { minHeight: 130, textAlign: 'center', textAlignVertical: 'center', color: colors.cream, fontFamily: fonts.serif, marginTop: space.s },
  micArea: { alignSelf: 'center', width: 168, height: 168, marginTop: space.xl, marginBottom: space.xl + space.s, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 168, height: 168, borderRadius: 84, backgroundColor: colors.cream },
  mic: { width: 168, height: 168, borderRadius: 84, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  below: { paddingHorizontal: space.l, paddingVertical: space.m, gap: space.s }
});
