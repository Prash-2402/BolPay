// Read my bill: a photo or PDF of any bill becomes its company, number, amount and last date. The person checks each one, and it
// is saved with their other bills, with a reminder. Paying it is practice: a real bill needs a licensed partner.
import { useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router } from 'expo-router';
import { Amount, BigButton, Body, Field, Notice, Screen, Section, billName, useL } from '../../components/ui';
import { BillCamera } from '../../components/bill-camera';
import { useAction } from '../../components/use-action';
import { TooLarge, pickBill, takePhoto } from '../../components/pick-bill';
import { ON_WEB } from '../../components/wide';
import { api, ApiError } from '../../api/client';
import { useByVoice } from '../../voice/navigate';
import { useSession } from '../../state/session';
import { colors } from '../../theme';
import { amountInWords } from '../../../../shared/regional.js';
import { detectYesNo } from '../../../../shared/nlu.js';
import { paiseOf } from '../../../../shared/upi-qr.js';
import { formatDate } from '../../../../shared/strings.js';

type Bill = { kind: string; company: string; consumerNo: string; amountPaise: number | null; dueDate: string | null };
const today = () => new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);

export default function ReadBill() {
  const L = useL(), lang = useSession(s => s.lang);
  const [bill, setBill] = useState<Bill | null>(null); const [amount, setAmount] = useState(''); const [date, setDate] = useState(''); // as on Indian bills: day/month/year
  const [reading, setReading] = useState(false); const [problem, setProblem] = useState(''); const [saved, setSaved] = useState(''); // the new bill's id
  const { busy, message, run } = useAction(); const turn = useRef(0);

  const [camera, setCamera] = useState(false); // the phone app's own camera screen
  const read = async (photo: string) => {
    const my = ++turn.current; setReading(true); setProblem('');
    try {
      const r = await api('/api/read-bill', { method: 'POST', body: JSON.stringify({ photo }) });
      if (my !== turn.current) return;
      if (!r.bill) { setProblem('This does not look like a bill. Please take the photo again, close and in good light.'); return; }
      setBill(r.bill); setAmount(r.bill.amountPaise ? String(r.bill.amountPaise / 100) : ''); setDate(r.bill.dueDate ? r.bill.dueDate.split('-').reverse().join('/') : '');
    } catch (e) { if (my === turn.current) setProblem(e instanceof ApiError && e.status === 429 ? 'Too many tries just now. Please wait a minute.' : 'The bill could not be read. Please try again.'); }
    finally { if (my === turn.current) setReading(false); }
  };
  const choose = async (from: () => Promise<string | null>) => {
    setProblem('');
    try { const file = await from(); if (file) read(file); } catch (e) { setProblem(e instanceof TooLarge ? 'That file is too big. Please choose one under 8 MB.' : 'That file could not be opened. Please choose a photo or a PDF.'); }
  };
  const paise = paiseOf(amount.trim()) ?? 0, parts = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(date.trim());
  const iso = parts ? `${parts[3]}-${parts[2].padStart(2, '0')}-${parts[1].padStart(2, '0')}` : '';
  const good = Boolean(iso) && !Number.isNaN(Date.parse(iso)) && new Date(iso).toISOString().slice(0, 10) === iso, late = good && iso < today();
  const what = bill ? (bill.kind === 'other' ? L('Bill') : billName(lang, bill.kind)) : '';
  const spoken = bill ? [what + (bill.company ? ', ' + bill.company : ''), paise ? amountInWords(lang, paise) ?? amount : '', good ? L('Last date') + ' ' + formatDate(lang, new Date(iso)) : '', L('Is this right?')].filter(Boolean).join('. ') : '';
  const ready = good && paise >= 100 && (bill?.company.trim().length ?? 0) >= 2;
  const save = () => run(async () => {
    setSaved((await api('/api/bills/scanned', { method: 'POST', body: JSON.stringify({ kind: bill!.kind, company: bill!.company.trim(), consumer_no: bill!.consumerNo, amount_paise: paise, due_date: iso }) })).id);
  });

  if (camera) return <BillCamera onPhoto={photo => { setCamera(false); read(photo); }} onClose={() => setCamera(false)} />;
  if (saved) return (
    <Screen key="saved" back title="Bill saved" say={L('Your bill is saved. Shall I open it to pay?')} hear={(texts, now) => { const a = detectYesNo(texts[0], now); if (a === 'yes') { useByVoice.setState({ on: false }); router.replace({ pathname: '/pay/[billId]', params: { billId: saved } }); return true; } if (a === 'no') { router.replace('/pay'); return true; } return false; }}
      footer={<><BigButton label="Pay now" onPress={() => router.replace({ pathname: '/pay/[billId]', params: { billId: saved } })} /><BigButton label="Pay later" kind="secondary" onPress={() => router.replace('/pay')} /></>}>
      <Amount paise={paise} />
      <Notice icon="check">{late ? 'This bill is now in your bills.' : L('This bill is now in your bills. We will remind you before {date}.', { date: formatDate(lang, new Date(iso)) })}</Notice>
      <Body muted>This is a practice payment. It does not pay the real company.</Body>
    </Screen>
  );
  if (reading) return <Screen back mute center title="Read my bill"><View style={{ gap: 16 }}><ActivityIndicator size="large" color={colors.maroon} /><Body center>Reading your bill…</Body></View></Screen>;
  if (!bill) return (
    <Screen back title="Read my bill" say={L('Take a photo of your bill, and I will read it for you.')} footer={<><BigButton label="Take a photo of the bill" onPress={() => (ON_WEB ? choose(takePhoto) : setCamera(true))} /><BigButton label="Upload a bill" kind="secondary" onPress={() => choose(pickBill)} /></>}>
      <Body>Take a photo of any electricity, water, gas or phone bill, or upload a photo or PDF. BolPay reads the amount and the last date.</Body>
      <Notice icon="shield">Your bill goes to Google to be read. BolPay does not keep it.</Notice>
      <Notice>{problem}</Notice>
    </Screen>
  );
  return (
    <Screen key="check" back title="Is this right?" say={spoken} hear={(texts, now) => { const a = detectYesNo(texts[0], now); if (a === 'yes' && ready) { save(); return true; } if (a === 'no') return L('Please correct it on the screen.'); return false; }}
      footer={<><BigButton label="Yes, save this bill" busy={busy} disabled={!ready} onPress={save} /><BigButton label="Take the photo again" kind="secondary" disabled={busy} onPress={() => setBill(null)} /></>}>
      {paise ? <Amount paise={paise} /> : null}
      <Section>{what}</Section>
      <Field label="Company" value={bill.company} onChangeText={v => setBill({ ...bill, company: v })} maxLength={60} />
      <Field label="Customer number" value={bill.consumerNo} onChangeText={v => setBill({ ...bill, consumerNo: v })} maxLength={30} autoCapitalize="characters" />
      <Field label="Amount in rupees" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" maxLength={10} />
      <Field label="Last date, as day/month/year" value={date} onChangeText={setDate} maxLength={10} placeholder="20/12/2026" />
      {late ? <Notice>The last date has passed. Please pay this bill soon.</Notice> : !good ? <Notice>Please type the last date from your bill.</Notice> : null}
      <Notice>{message}</Notice>
      <Body muted>Please check these with your paper bill. BolPay can read it wrongly.</Body>
    </Screen>
  );
}
