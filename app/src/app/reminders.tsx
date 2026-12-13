// Bill reminders the person sets ("the 5th of every month"). User-entered: BolPay does not check them with a biller.
// "Mark as done" only records what the person says; it never claims a payment went through. Paying opens the usual
// payment screens, where the amount is read back and a yes is needed. Nothing is paid from here.
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { BigButton, Body, Card, Choice, Field, Notice, Row, Screen, Section, Title, billName, useL } from '../components/ui';
import { IconName } from '../components/brand';
import { api, ApiError } from '../api/client';
import { useSession } from '../state/session';
import { speak, stopSpeaking } from '../voice/voice';
import { useSilent } from '../state/silent';
import { space } from '../theme';
import { formatDate } from '../../../shared/strings.js';
import { detectIntent } from '../../../shared/nlu.js';
import { reminderDay, indiaToday, isoDay } from '../../../shared/reminders.js';

const STATUS = { upcoming: 'Coming up', overdue: 'Date has passed', done: 'You marked it done', paused: 'Paused' } as const;
const LEAD = [[0, 'On the day'], [1, '1 day before'], [3, '3 days before']] as const;
const BILLS = ['electricity', 'water', 'gas', 'mobile'];
const REPEAT = [['monthly', 'Every month'], ['once', 'Only once']] as const;
type Draft = { id?: string; title: string; category: string | null; day: string; month: string; repeat: 'monthly' | 'once'; lead: number };
const EMPTY: Draft = { title: '', category: null, day: '', month: '', repeat: 'monthly', lead: 1 };
// A one-time date from day and month: this year, or next year if that day has already gone. Null if not a real date.
function onceDate(day: number, month: number, today = indiaToday()) {
  if (!(month >= 1 && month <= 12 && day >= 1 && day <= 31)) return null;
  for (const y of [Number(today.slice(0, 4)), Number(today.slice(0, 4)) + 1]) {
    const iso = isoDay(y, month, day);
    if (new Date(iso + 'T00:00:00Z').getUTCDate() !== day) return null; // 31 June and the like
    if (iso >= today) return iso;
  }
  return null;
}

export default function Reminders() {
  const lang = useSession(s => s.lang), slower = useSession(s => s.me?.profile.voiceSpeed === 'slow'), L = useL();
  const silent = useSilent(s => s.on);
  const [list, setList] = useState<any[] | null>(null); const [open, setOpen] = useState<any>(null);
  const [draft, setDraft] = useState<Draft | null>(null); const [said, setSaid] = useState(''); const [check, setCheck] = useState('');
  const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false);
  const load = useCallback(() => { api('/api/reminders').then(r => setList(r.reminders)).catch(() => setMessage('Could not reach BolPay. Please try again.')); }, []);
  useFocusEffect(useCallback(() => { load(); return () => stopSpeaking(); }, [load]));
  const name = (r: { title: string; category: string | null }) => r.category && BILLS.includes(r.category) && !r.title ? billName(lang, r.category) : r.title;
  const call = async (fn: () => Promise<unknown>, after?: () => void) => {
    setBusy(true); setMessage('');
    try { await fn(); after?.(); load(); } catch (e) { setMessage(e instanceof ApiError ? e.message : 'Could not reach BolPay. Please try again.'); } finally { setBusy(false); }
  };

  // "Remind me to pay my electricity bill on the fifth of every month": fill the form, then read it back.
  const fill = () => {
    const category = detectIntent(said) as string | null; const day = reminderDay(said);
    if (!day) { setMessage('Please say which day of the month, from 1 to 28.'); return; }
    const title = category && BILLS.includes(category) ? L('{bill} bill', { bill: billName(lang, category) }) : (draft?.title || '');
    const next = { ...(draft ?? EMPTY), repeat: 'monthly' as const, category: category && BILLS.includes(category) ? category : draft?.category ?? null, title, day: String(day) };
    setDraft(next); setMessage('');
    const line = L('Remind you about {title} on day {day} of every month. Is that right?', { title: next.title || L('this bill'), day });
    setCheck(line);
    if (!silent) speak(line, lang, slower).catch(() => {});
  };
  const save = () => draft && call(() => {
    const once = draft.repeat === 'once' ? onceDate(Number(draft.day), Number(draft.month)) : null;
    const body = { title: draft.title, category: draft.category, lead_days: draft.lead, ...(draft.repeat === 'once' ? { once_date: once, day_of_month: null } : { day_of_month: Number(draft.day), once_date: null }) };
    return draft.id ? api('/api/reminders/' + draft.id, { method: 'POST', body: JSON.stringify(body) }) : api('/api/reminders', { method: 'POST', body: JSON.stringify(body) });
  }, () => { setDraft(null); setOpen(null); setCheck(''); setSaid(''); });

  if (draft) {
    const day = Number(draft.day);
    const ok = draft.title.trim().length >= 2 && (draft.repeat === 'once' ? !!onceDate(day, Number(draft.month)) : Number.isInteger(day) && day >= 1 && day <= 28);
    return (
      <Screen back title={draft.id ? 'Change reminder' : 'New reminder'} footer={<>
        <BigButton label="Save reminder" busy={busy} disabled={!ok} onPress={save} />
        <BigButton label="Cancel" kind="secondary" disabled={busy} onPress={() => { stopSpeaking(); setDraft(null); setCheck(''); setMessage(''); }} />
      </>}>
        {draft.id ? null : <>
          <Field label="Say or type it" value={said} onChangeText={setSaid} placeholder={L('Remind me about electricity on day 5 of every month')} />
          <BigButton label="Fill in from this" kind="secondary" disabled={said.trim().length < 3} onPress={fill} />
        </>}
        {check ? <Notice icon="check">{check}</Notice> : null}
        <Field label="What is it for?" value={draft.title} onChangeText={v => { setDraft({ ...draft, title: v }); setCheck(''); }} maxLength={40} />
        <Choice options={REPEAT} value={draft.repeat} onChange={v => { setDraft({ ...draft, repeat: v }); setCheck(''); }} />
        <Field label={draft.repeat === 'once' ? 'Day (1 to 31)' : 'Day of every month (1 to 28)'} value={draft.day} onChangeText={v => { setDraft({ ...draft, day: v.replace(/\D/g, '').slice(0, 2) }); setCheck(''); }} keyboardType="number-pad" />
        {draft.repeat === 'once' ? <Field label="Month (1 to 12)" value={draft.month} onChangeText={v => setDraft({ ...draft, month: v.replace(/\D/g, '').slice(0, 2) })} keyboardType="number-pad" /> : null}
        <Section>When to remind you</Section>
        <Choice options={LEAD} value={draft.lead} onChange={v => setDraft({ ...draft, lead: v })} />
        <Notice>{message}</Notice>
        <Body muted>You set this reminder. BolPay does not check it with the company.</Body>
      </Screen>
    );
  }

  if (open) return (
    <Screen back title={name(open)} footer={<>
      {open.paid ? null : open.savedBillId ? <BigButton label="Pay this bill now" onPress={() => router.push({ pathname: '/pay/[billId]', params: { billId: open.savedBillId } })} />
        : open.category === 'mobile' ? <BigButton label="Pay this bill now" onPress={() => router.push('/pay/recharge')} />
        : open.category && BILLS.includes(open.category) ? <BigButton label="Pay this bill now" busy={busy} onPress={() => call(async () => { const list = (await api('/api/bills')).bills.filter((b: any) => b.category === open.category), b = list.find((x: any) => x.lastState !== 'BILL_CONFIRMED') ?? list[0]; if (b) router.push({ pathname: '/pay/[billId]', params: { billId: b.id } }); else router.push('/pay'); })} /> : null}
      {open.status !== 'done' ? <BigButton label="Mark as done" kind="secondary" busy={busy} onPress={() => call(() => api('/api/reminders/' + open.id + '/done', { method: 'POST' }), () => setOpen(null))} /> : null}
    </>}>
      <Card>
        <View style={{ gap: space.xs }}>
          <Title>{open.onceDate ? L('Once, on {date}', { date: formatDate(lang, new Date(open.onceDate + 'T00:00:00')) }) : L('Every month on day {day}', { day: open.dayOfMonth })}</Title>
          <Body>{L('Next: {date}', { date: formatDate(lang, new Date(open.dueDate + 'T00:00:00')) })}</Body>
          <Body muted>{open.paid ? L('Paid') : L(STATUS[open.status as keyof typeof STATUS])}</Body>
        </View>
      </Card>
      <Body muted>{open.onceDate ? L('Marking it done does not pay the bill. It only stops this reminder.') : L('Marking it done does not pay the bill. It only stops the reminder for this month.')}</Body>
      <BigButton label="Change" kind="quiet" onPress={() => setDraft({ id: open.id, title: open.title, category: open.category, lead: open.leadDays, ...(open.onceDate ? { repeat: 'once', day: String(Number(open.onceDate.slice(8))), month: String(Number(open.onceDate.slice(5, 7))) } : { repeat: 'monthly', day: String(open.dayOfMonth ?? ''), month: '' }) })} />
      <BigButton label={open.status === 'paused' ? 'Turn back on' : 'Pause'} kind="quiet" disabled={busy} onPress={() => call(() => api('/api/reminders/' + open.id + '/' + (open.status === 'paused' ? 'resume' : 'pause'), { method: 'POST' }), () => setOpen(null))} />
      <BigButton label="Delete reminder" kind="danger" disabled={busy} onPress={() => call(() => api('/api/reminders/' + open.id + '/delete', { method: 'POST' }), () => setOpen(null))} />
      <Notice>{message}</Notice>
    </Screen>
  );

  return (
    <Screen back title="Bill reminders" lead="BolPay also reminds you before the due date of bills it fetches. Add your own here."
      footer={<BigButton label="Add a reminder" onPress={() => { setDraft({ ...EMPTY }); setSaid(''); setCheck(''); setMessage(''); }} />}>
      <Notice>{message}</Notice>
      {list && !list.length ? <Body muted>No reminders yet.</Body> : null}
      {list?.map(r => (
        <Row key={r.id} icon={(r.category && BILLS.includes(r.category) ? r.category : 'bell') as IconName} title={name(r)}
          detail={r.onceDate ? L('Only once') : L('Day {day} of every month', { day: r.dayOfMonth })}
          right={formatDate(lang, new Date(r.dueDate + 'T00:00:00'))} rightDetail={r.paid ? 'Paid' : L(STATUS[r.status as keyof typeof STATUS])} onPress={() => setOpen(r)} />
      ))}
    </Screen>
  );
}
