// Saved family payee, name from the server, amount read back. The server enforces a wait for new people when one is set.
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Amount, Facts, BigButton, Body, Field, Notice, PracticeBanner, Row, Screen, Section, rupees, shortTime, useL } from '../../components/ui';
import { useByVoice } from '../../voice/navigate';
import { PaymentBlocked, usePayment } from '../../components/pay';
import { api } from '../../api/client';
import { useSession } from '../../state/session';
import { handoff } from '../../state/handoff';
import { space } from '../../theme';
import { amountInWords } from '../../../../shared/regional.js';
import { findPerson } from '../../../../shared/names.js';
import { chosenAmount, detectYesNo } from '../../../../shared/nlu.js';

export default function Send() {
  const lang = useSession(s => s.lang), L = useL();
  const [payees, setPayees] = useState<any[] | null>(null); const [links, setLinks] = useState<any[] | null>(null); const [payee, setPayee] = useState<any>(null); const [amount, setAmount] = useState(''); const [confirm, setConfirm] = useState(false); const [error, setError] = useState('');
  const toAdd = links?.filter(l => !payees?.some(p => p.linkId === l.id)) ?? []; // an ID can be changed from Family
  const paise = Math.round(Number(amount) * 100) || 0;
  // "Send 500 to Ravi" brings the words here: the amount and the saved person are filled in, then read back.
  const [{ amount: saidAmount, words }] = useState(handoff.takeSend);
  const named = (texts: string[], list: any[] | null) => findPerson(list?.filter(p => new Date(p.usableAfter) <= new Date()) ?? [], texts) as any;
  const [ready, setReady] = useState(false); // the mic waits until the words are used, so it asks the right question
  useEffect(() => { if (!payees) return; if (!payee) { const p = words && named([words], payees); if (p) setPayee(p); if (Number(saidAmount)) { setAmount(saidAmount!); if (p) setConfirm(true); } } setReady(true); }, [payees]);
  const readBack = (p: any, rupeesSaid: number) => L('Send to {name}', { name: p.name }) + ', ' + (amountInWords(lang, rupeesSaid * 100) ?? rupeesSaid) + '. ' + L('Say yes to send, or no.');
  const payment = usePayment({ kind: 'family', payee_id: payee?.id }, paise);
  useFocusEffect(useCallback(() => {
    api('/api/family/payees').then(r => setPayees(r.payees)).catch(() => { setError('Could not reach BolPay. Please try again.'); setPayees(p => p ?? []); });
    api('/api/family').then(r => setLinks(r.links.filter((l: any) => l.iAmElder && l.confirmed))).catch(() => {});
  }, []));
  if (payment.blocked) return <PaymentBlocked blocked={payment.blocked} />;
  if (payment.question) return payment.question;
  if (!ready) return <Screen back mute title="Send money to family" />;
  if (!payee) return (
    <Screen back title="Send money to family" say={payees?.length ? L('Who should get the money?') + ' ' + payees.map(p => p.name).join(', ') : L('No saved family members to pay yet.')} hear={texts => { const p = named(texts, payees); if (!p) return false; setPayee(p); const a = chosenAmount(texts[0], lang) ?? (Number(amount) || null); if (a) { setAmount(String(a)); setConfirm(true); } useByVoice.setState({ on: false }); return a ? readBack(p, a) : L('How much for {name}?', { name: p.name }); }}>
      <Notice>{error}</Notice>
      {payees && !payees.length ? <Body muted>No saved family members to pay yet.</Body> : null}
      {payees?.map(p => {
        const wait = new Date(p.usableAfter) > new Date();
        return <Row key={p.id} icon="family" title={p.name} detail={wait ? L('Can be paid after {time}', { time: shortTime(lang, p.usableAfter) }) : p.vpa} onPress={wait ? undefined : () => setPayee(p)} />;
      })}
      {toAdd.length ? <Section>Add someone to pay</Section> : links && !links.length ? <Body muted>First invite them in Family and confirm them.</Body> : null}
      {toAdd.map(l => <Row key={'l' + l.id} icon="family" title={l.memberName ?? 'Family member'} detail="Add their UPI ID" onPress={() => router.push({ pathname: '/family/payee', params: { linkId: l.id, name: l.memberName ?? '' } })} />)}
    </Screen>
  );
  if (!confirm) return (
    <Screen back title={L('How much for {name}?', { name: payee.name })} say={L('How much for {name}?', { name: payee.name })} hear={texts => { const a = texts.map(t => chosenAmount(t, lang)).find(Boolean); if (!a) return false; setAmount(String(a)); setConfirm(true); return readBack(payee, a); }} footer={<BigButton label="Continue" disabled={paise <= 0} onPress={() => setConfirm(true)} />}>
      <Field value={amount} onChangeText={setAmount} keyboardType="number-pad" accessibilityLabel="Amount in rupees" placeholder="₹" autoFocus maxFontSizeMultiplier={1.2} style={{ fontSize: 44 }} />
    </Screen>
  );
  return (
    <Screen back center say={L('Send to {name}', { name: payee.name }) + ', ' + (amountInWords(lang, paise) ?? rupees(paise)) + '. ' + L('Say yes to send, or no.')}
      hear={(texts, now) => { const answer = detectYesNo(texts[0], now); if (answer === 'yes' && paise > 0) { payment.pay(texts[0]); return true; } if (answer === 'no') { setConfirm(false); setPayee(null); return true; } return false; }} footer={<>{payment.paused ? null : <BigButton label="Yes, send" busy={payment.busy} onPress={() => payment.pay()} />}<BigButton label="No" kind="secondary" onPress={() => { setConfirm(false); setPayee(null); }} /></>}>
      <View style={{ alignItems: 'center', gap: space.s }}><Body center>{L('Send to {name}', { name: payee.name })}</Body><Amount paise={paise} /></View>
      <Facts rows={[['To', payee.name], ['UPI ID', payee.vpa], ['Fee', 'No BolPay fee'], ['Paid with', 'Your UPI app']]} />
      <Notice>{payment.error}</Notice>
      <PracticeBanner />
    </Screen>
  );
}
