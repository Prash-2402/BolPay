// The mic on the maroon wall, BolPay's reply above it, and the next few things to do below.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../../api/client';
import { loadBills } from '../../api/bills';
import { Screen, BigButton, Body, Field, IconButton, PracticeBanner, Pill, Row, Rupees, Section, TAB_BAR_SPACE, billName, rupees, useL, useT, useType } from '../../components/ui';
import { Glow } from '../../components/glow';
import { Glass, GlassScope } from '../../components/glass';
import { Icon, IconName, Logo } from '../../components/brand';
import { VoiceCheck } from '../../components/voice-check';
import { scanner } from '../../components/scanner';
import { useSession } from '../../state/session';
import { colors, fonts, space, tight } from '../../theme';
import { SpeechUnavailable, micAllowed, prepare } from '../../voice/voice';
import { useTalk } from '../../voice/use-talk';
import { findCommand, runCommand, tookVoice } from '../../voice/navigate';
import { initial, step, lineText } from '../../../../shared/dialogue.js';
import { detectIntent, detectPaidQuestion, detectYesNo, detectScam } from '../../../../shared/nlu.js';
import { indiaMonth, paidPaise } from '../../../../shared/money.js';
import { formatDate } from '../../../../shared/strings.js';
import { matchShops, shopAmountPaise } from '../../../../shared/shop-voice.js';
import { useSilent } from '../../state/silent';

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

// Two equal shortcuts under the bills.
function Quick({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const L = useL(), ty = useType();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.tile, { minHeight: 84, flexDirection: 'row', alignItems: 'center' }, pressed && { backgroundColor: colors.blush }]}>
      <Icon name={icon} size={26} color={colors.maroon} /><Text style={[s.allText, { flex: 1, fontSize: ty.small, color: colors.ink }]}>{L(label)}</Text>
    </Pressable>
  );
}

export default function Home() {
  const { me, lang } = useSession();
  const t = useT(), L = useL(), ty = useType(), inset = useSafeAreaInsets();
  const talk = useTalk(lang), mic = talk.mic;
  const ctx = useRef<any>(initial(lang));
  const [reply, setReply] = useState('');
  // The language was changed in Settings, not by speaking: start again in the new one.
  useEffect(() => { if (ctx.current.lang !== lang) { ctx.current = initial(lang); setReply(''); } }, [lang]);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');
  const [notes, setNotes] = useState<any[]>([]);
  const [bills, setBills] = useState<any[]>([]);
  const [arrivals, setArrivals] = useState<any[]>([]);
  const [waiting, setWaiting] = useState<any[]>([]);
  const shops = useRef<any[]>([]);
  const silent = useSilent();
  useFocusEffect(useCallback(() => {
    api('/api/notifications').then(r => setNotes(r.notifications.filter((n: any) => n.waiting).slice(0, 3))).catch(() => {});
    api('/api/family/transfers').then(r => setArrivals(r.transfers)).catch(() => {});
    // A payment left half-way (the app was closed, the phone died): always shown until it is settled (E11).
    api('/api/orders/open').then(r => setWaiting(r.orders)).catch(() => {});
    loadBills(setBills).catch(() => {});
    api('/api/merchants').then(r => { shops.current = r.merchants; }).catch(() => {});
    if (tookVoice()) tapMic(); // came back here by voice: keep listening
  }, []));
  const helper = me?.profile.mode === 'helper';
  const hour = new Date().getHours();
  const greet = L(hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening');

  // Likely next lines are fetched ahead, so BolPay answers at once.
  useEffect(() => {
    const known = bills.filter(b => b.amountPaise != null);
    if (!known.length) return;
    const line = (key: string, vars?: object) => lineText(lang, { key, vars });
    prepare([...known.flatMap(b => [line('confirmIntent', { intent: b.category }), line('billRead', { intent: b.category, amt: b.amountPaise / 100, due: b.dueDate })]),
      line('confirmIntent', { intent: 'mobile' }), L('Is anyone on a call telling you to make this payment?'), line('greet'), line('notHeard'), line('state.billConfirmed')], lang);
  }, [bills, lang]);

  // Among the phone's guesses, prefer one that names a bill (or asks about payments) when the first means nothing here.
  const pick = (texts: string[]) => {
    const first = texts[0], asks = ['IDLE', 'ASK_BILL', 'DONE_ASK_MORE'].includes(ctx.current.state) && texts.find(x => detectPaidQuestion(x));
    if (asks) return asks;
    if (!['IDLE', 'ASK_BILL'].includes(ctx.current.state) || detectIntent(first) || detectYesNo(first, lang)) return first;
    return texts.find(x => detectIntent(x)) ?? first;
  };
  // Bills and recharges continue on their own screens, which read the amount out and ask for the yes.
  const openBill = async (next: any) => {
    const { intent, state } = next.ctx;
    if (intent === 'mobile' && ['ASK_AMOUNT', 'CONFIRM_PAY'].includes(state)) { router.push('/pay/recharge'); return true; }
    if (state !== 'FETCHING') return false;
    // The one still to be paid, when there are two of a kind.
    const of = (list: any[]) => list.find(b => b.category === intent && b.lastState !== 'BILL_CONFIRMED') ?? list.find(b => b.category === intent);
    let bill = of(bills);
    if (!bill) await loadBills(list => { bill = of(list); }).catch(() => {});
    if (!bill) { setReply(t('billUnavailable')); return true; }
    router.push({ pathname: '/pay/[billId]', params: { billId: bill.id } });
    return true;
  };
  // One tap starts a conversation: BolPay keeps listening after each question until it is answered.
  const converse = async (typed?: string) => {
    const my = talk.begin();
    let heard: string[] | null = typed ? [typed] : null, quiet = 0;
    try {
      while (talk.alive(my)) {
        if (!heard) { heard = await talk.listen(my); if (!heard) return; }
        quiet = heard.length ? 0 : quiet + 1;
        // "Pay my grocery shop 200": open that saved shop. Its own screen shows the real name and amount and waits for a yes.
        if (['IDLE', 'ASK_BILL', 'DONE_ASK_MORE'].includes(ctx.current.state) && heard.length) {
          const found = matchShops(pick(heard), shops.current);
          if (found.length) {
            const paise = shopAmountPaise(pick(heard));
            const said = found.length > 1 ? L('Which shop? Tap its name.') : L('Opening {name}. Check the amount and say yes there.', { name: found[0].nickname });
            setReply(said); await talk.say(my, said, lang, me?.profile.voiceSpeed === 'slow'); talk.stop();
            if (found.length > 1) router.push('/shops');
            else router.push({ pathname: '/shops/[id]', params: { id: found[0].id, ...(paise ? { amount: String(paise / 100) } : {}) } });
            return;
          }
        }
        // Any command works here: "open my family", "recharge Jio 199", "scan". Nothing is paid without a yes on its screen.
        // "I was scammed" is never a command to open a screen: it goes on to stop all payments.
        if (heard.length && !heard.some(x => detectScam(x)) && ['IDLE', 'ASK_BILL', 'DONE_ASK_MORE'].includes(ctx.current.state)) {
          const now = useSession.getState().lang, command = await findCommand(heard, now);
          if (!talk.alive(my)) return;
          // Not a task yet: BolPay guides them and keeps listening.
          if (command?.say) {
            ctx.current = initial(now); heard = null; setReply(command.say);
            if (!(await talk.say(my, command.say, now)) || typed) { if (talk.alive(my)) talk.stop(); return; }
            continue;
          }
          if (command) {
            ctx.current = initial(now);
            if (await runCommand(command)) { talk.stop(); return; }
            const line = lineText(useSession.getState().lang, { key: command.do === 'language' ? 'langSet' : 'okDone' });
            heard = null; setReply(line);
            if (!(await talk.say(my, line, useSession.getState().lang)) || typed) { if (talk.alive(my)) talk.stop(); return; }
            continue;
          }
        }
        let r: any = step({ ...ctx.current, lang: ctx.current.state === 'IDLE' ? lang : ctx.current.lang }, heard.length ? { type: 'heard', text: pick(heard) } : { type: 'silence' });
        heard = null; ctx.current = r.ctx;
        useSession.getState().speakIn(r.ctx.lang);
        // "I was scammed": lock payments on the server at once, say so, then open Help & Safety.
        if (r.effects.some((e: any) => e.type === 'stopAll')) {
          const locked = await api('/api/safety/stop', { method: 'POST' }).then(() => true, () => false);
          ctx.current = initial(lang);
          const said = locked ? lineText(r.ctx.lang, { key: 'scamStop' }) : L('Could not stop payments. Open Help and safety and tap Stop all payments.');
          setReply(said); await talk.say(my, said, r.ctx.lang, r.ctx.slower); talk.stop(); router.push('/safety'); return;
        }
        const asked = r.effects.find((e: any) => e.type === 'paidTotal');
        if (asked) {
          const total = await api('/api/history?month=' + indiaMonth(asked.last ? 1 : 0)).then(h => paidPaise(h.items, asked.intent) / 100, () => null);
          if (!talk.alive(my)) return;
          const answer: any = step(r.ctx, { type: 'paidTotal', rupees: total });
          r = { ...answer, say: [...r.say, ...answer.say] }; ctx.current = r.ctx;
        }
        if (['FETCHING', 'ASK_AMOUNT', 'CONFIRM_PAY'].includes(r.ctx.state) && await openBill(r)) { ctx.current = initial(lang); talk.stop(); return; }
        const line = r.say.filter((x: any) => x.key !== 'showButtons').map((x: any) => lineText(r.ctx.lang, { ...x, varied: false })).join(' ');
        if (line) { setReply(line); if (!(await talk.say(my, line, r.ctx.lang, r.ctx.slower))) return; }
        if (typed || !r.listen && !(quiet === 1 && r.ctx.state === 'IDLE') || quiet >= 2) break;
      }
      if (talk.alive(my)) talk.stop();
    } catch (e) {
      if (!talk.alive(my)) return;
      talk.stop();
      if (e instanceof SpeechUnavailable) { setReply(L('Listening is not working right now. Please type instead.')); setTyping(true); } else setReply(t('notHeard'));
    }
  };
  const tapMic = async () => {
    if (mic === 'listening') return talk.finish();
    if (!(await micAllowed().catch(() => false))) { setReply(L('Please allow the microphone in Settings, or type instead.')); setTyping(true); return; }
    setReply(''); converse();
  };
  const send = () => { if (text.trim()) { converse(text.trim()); setText(''); } };

  const requests = [...waiting.map(o => <Row key={'w' + o.id} icon="receipt" title="A payment is still being checked" detail="Tap to see what happened." right={rupees(o.amountPaise)}
    onPress={() => router.push({ pathname: '/pay/receipt/[id]', params: { id: o.id } })} />), ...arrivals.map(a => <Row key={'a' + a.id} icon="money" title="Did the money arrive?" detail={L('Sent by {name}', { name: a.from ?? L('Family member') })} right={rupees(a.amountPaise)}
    onPress={() => router.push({ pathname: '/family/received', params: { orderId: a.id, from: a.from ?? '', amount: String(a.amountPaise) } })} />), ...notes.map(n => <Row key={n.id} icon="bell" title={n.title} detail={n.body}
    onPress={n.kind === 'pay_request' ? () => router.push('/family/requests') : n.kind === 'paid_for_you' ? () => { api('/api/notifications/' + n.id + '/read', { method: 'POST' }).catch(() => {}); router.push({ pathname: '/pay/receipt/[id]', params: { id: n.data?.orderId } }); } : () => router.push({ pathname: '/family/approve', params: { orderId: n.data?.orderId } })} />)];

  if (helper) return (
    <Screen tab title={greet + (me?.profile.name ? ', ' + me.profile.name : '')}>
      {requests}
      <Row icon="receipt" title="Requests to pay" onPress={() => router.push('/family/requests')} />
      <Row icon="family" title="Family" onPress={() => router.push('/family')} />
      <PracticeBanner />
    </Screen>
  );

  const due = bills.filter(b => b.category !== 'mobile' && b.lastState !== 'BILL_CONFIRMED');
  const total = due.reduce((sum, b) => sum + (b.amountPaise ?? 0), 0);
  const today = new Date().toLocaleDateString(lang + '-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <View style={{ flex: 1, backgroundColor: colors.ivory }}>
      <StatusBar barStyle="light-content" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingBottom: TAB_BAR_SPACE + inset.bottom }}>
        <GlassScope style={[s.hero, { paddingTop: inset.top + space.s }]}>
          <Glow tone="card" />
          <View style={s.top}>
            <View style={s.brand}><Logo height={30} color={colors.cream} /><Text style={s.name}>BolPay</Text></View>
            <IconButton name={silent.on ? 'muted' : 'sound'} label={silent.on ? 'Replies are only shown. Tap to hear them.' : 'Replies are spoken. Tap to only show them.'} color={colors.cream}
              onPress={() => { const on = !silent.on; silent.set(on); setReply(L(on ? 'Silent mode on. Replies are shown, not spoken.' : 'Silent mode off. Replies are spoken again.')); }} />
            <IconButton name="shield" label="Help and safety" color={colors.cream} onPress={() => router.push('/safety')} />
          </View>
          <View style={s.head}>
            <Pill tone="glass">{today}</Pill>
            <Text accessibilityRole="header" style={[s.greet, { fontSize: ty.title, lineHeight: ty.title * 1.25, letterSpacing: tight(ty.title) }]}>{greet + (me?.profile.name ? ', ' + me.profile.name : '')}</Text>
            {due.length ? <Glass radius={26} style={s.total}>
              <View accessible accessibilityLabel={L('Bills due this month') + ': ' + rupees(total)}>
                <Text style={s.caption}>{L('Bills due this month')}</Text>
                <Rupees paise={total} size={ty.amount * .78} color={colors.cream} />
              </View>
            </Glass> : null}
          </View>
          {/* Announced only when quiet: while talking, a screen reader would speak over BolPay or into the microphone. */}
          <Text accessibilityLiveRegion={mic === 'idle' ? 'polite' : 'none'} style={[s.reply, { fontSize: ty.lead, lineHeight: ty.lead * 1.4 }]}>
            {mic === 'listening' ? talk.partial || reply || t('listening') : mic === 'thinking' ? t('thinking') : reply || L('What would you like to do today?')}
          </Text>
          <View style={s.micArea}>
            <Rings on={mic === 'listening'} />
            <Pressable accessibilityRole="button" accessibilityLabel={L(mic === 'listening' ? 'Tap when you finish' : 'Tap and speak')} disabled={mic === 'thinking'} onPress={tapMic} style={({ pressed }) => [s.mic, (pressed || mic === 'thinking') && { opacity: .85 }]}>
              <Icon name={mic === 'listening' ? 'stop' : 'mic'} size={60} color={colors.maroon} weight={1.5} />
            </Pressable>
          </View>
          <Body center style={{ color: colors.cream, fontFamily: fonts.medium }}>{mic === 'listening' ? t('listening') : mic === 'speaking' ? 'BolPay is speaking' : 'Tap and speak'}</Body>
        </GlassScope>
        <View style={s.below}>
          {typing ? <><Field label="Type what you would say" value={text} onChangeText={setText} onSubmitEditing={send} returnKeyType="send" /><BigButton label="Send" disabled={!text.trim()} onPress={send} /></> : null}
          <VoiceCheck />
          {requests}
          {due.length ? <View style={s.listHead}><Section>Bills to pay</Section>
            <Pressable accessibilityRole="button" onPress={() => router.push('/pay')} style={s.all}><Text style={s.allText}>{L('View all')}</Text></Pressable></View> : null}
          <View style={s.tiles}>
            {due.slice(0, 4).map(b => (
              <Pressable key={b.id} accessibilityRole="button" accessibilityLabel={[billName(lang, b.category), b.scanned ? b.biller : '', b.amountPaise != null ? rupees(b.amountPaise) : '', b.dueDate ? L('Due {date}', { date: formatDate(lang, new Date(b.dueDate)) }) : ''].filter(Boolean).join(', ')}
                onPress={() => router.push({ pathname: '/pay/[billId]', params: { billId: b.id } })} style={({ pressed }) => [s.tile, pressed && { backgroundColor: colors.blush }]}>
                <View style={s.tileTop}><Text numberOfLines={1} style={[s.tileName, { fontSize: ty.small }]}>{b.scanned ? b.biller : billName(lang, b.category)}</Text><Icon name={b.category as IconName} size={22} color={colors.muted} /></View>
                {b.amountPaise != null ? <Rupees paise={b.amountPaise} size={ty.lead * .8} /> : <Text style={[s.tileName, { fontSize: ty.small }]}>{b.biller}</Text>}
                {b.dueDate ? <Text style={[s.tileDue, { fontSize: ty.small * .85 }]}>{L('Due {date}', { date: formatDate(lang, new Date(b.dueDate)) })}</Text> : null}
              </Pressable>
            ))}
          </View>
          <View style={s.tiles}>
            {scanner ? <Quick icon="send" label="Scan and pay" onPress={() => router.push('/scan')} /> : null}
            <Quick icon="money" label="Get paid" onPress={() => router.push('/get-paid')} />
          </View>
          {!typing ? <BigButton label="Type instead" kind="quiet" onPress={() => setTyping(true)} /> : null}
          <PracticeBanner />
        </View>
      </ScrollView>
    </View>
  );
}
const s = StyleSheet.create({
  hero: { paddingHorizontal: space.l, paddingBottom: space.l + 4, borderBottomLeftRadius: 40, borderBottomRightRadius: 40, overflow: 'hidden', backgroundColor: colors.maroon },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginRight: -space.m },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  name: { fontFamily: fonts.serif, fontSize: 26, lineHeight: 34, color: colors.cream },
  head: { paddingTop: space.s, gap: space.s + 4 },
  greet: { fontFamily: fonts.serif, color: colors.cream },
  total: { marginTop: space.xs, paddingHorizontal: space.m + 2, paddingVertical: space.m },
  caption: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: colors.creamSoft },
  reply: { minHeight: 64, marginTop: space.l, textAlign: 'center', textAlignVertical: 'center', color: colors.cream, fontFamily: fonts.medium },
  micArea: { alignSelf: 'center', width: 136, height: 136, marginTop: space.l, marginBottom: space.l + space.s, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 136, height: 136, borderRadius: 68, backgroundColor: colors.cream },
  mic: { width: 136, height: 136, borderRadius: 68, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  below: { paddingHorizontal: space.m, paddingVertical: space.m, gap: space.s + 4 },
  listHead: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: space.xs },
  all: { minHeight: 56, justifyContent: 'flex-end', paddingBottom: 2 },
  allText: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 24, color: colors.muted },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s + 4 },
  tile: { flexGrow: 1, flexBasis: '45%', maxWidth: '48.5%', minHeight: 124, borderRadius: 22, padding: space.m, gap: space.s, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  tileTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s },
  tileName: { flex: 1, fontFamily: fonts.sans, lineHeight: 22, color: colors.muted },
  tileDue: { fontFamily: fonts.sans, lineHeight: 20, color: colors.muted }
});
