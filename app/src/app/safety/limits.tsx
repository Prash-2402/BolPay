import { useEffect, useState } from 'react';
import { BigButton, Body, Field, Notice, Screen } from '../../components/ui';
import { useAction } from '../../components/use-action';
import { api } from '../../api/client';

const toRs = (p: number | null) => (p ? String(p / 100) : '');
const toPaise = (v: string) => (v.trim() ? Math.round(Number(v) * 100) : null);
const FIELDS = [['dailyLimitPaise', 'Most I can pay in one day'], ['perPaymentLimitPaise', 'Most for one payment'], ['approverLimitPaise', 'Above this, my family must also say yes']] as const;

export default function Limits() {
  const [v, setV] = useState<Record<string, string>>({});
  const { busy, message, setMessage, run } = useAction();
  useEffect(() => { api('/api/safety').then(s => setV(Object.fromEntries(FIELDS.map(([k]) => [k, toRs(s[k])])))).catch(() => {}); }, []);
  return (
    <Screen back title="My limits" footer={<BigButton label="Save" busy={busy} onPress={() => run(async () => { await api('/api/safety', { method: 'PATCH', body: JSON.stringify(Object.fromEntries(FIELDS.map(([k]) => [k, toPaise(v[k] ?? '')]))) }); setMessage('Saved.'); })} />}>
      <Body muted>Amounts in rupees. Leave empty for no limit.</Body>
      {FIELDS.map(([k, label]) => <Field key={k} label={label} value={v[k] ?? ''} onChangeText={x => setV({ ...v, [k]: x })} keyboardType="number-pad" />)}
      <Notice icon={message === 'Saved.' ? 'check' : 'alert'}>{message}</Notice>
    </Screen>
  );
}
