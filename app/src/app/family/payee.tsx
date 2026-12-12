// The elder saves a family member's UPI ID. The 24-hour wait (rule 14) is explained before and after saving.
import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { BigButton, Body, Field, Notice, Screen, shortTime, useL } from '../../components/ui';
import { useAction } from '../../components/use-action';
import { api } from '../../api/client';
import { confirmIdentity } from '../../state/lock';
import { useSession } from '../../state/session';

export default function Payee() {
  const { linkId, name: known } = useLocalSearchParams<{ linkId: string; name?: string }>();
  const lang = useSession(s => s.lang), L = useL();
  const [name, setName] = useState(known ?? ''); const [vpa, setVpa] = useState(''); const [ready, setReady] = useState('');
  const { busy, message, run } = useAction();
  const save = () => run(async () => {
    if (!(await confirmIdentity(L('Confirm it is you')))) return;
    setReady((await api('/api/family/payees', { method: 'POST', body: JSON.stringify({ family_link_id: linkId, name, vpa }) })).usable_after);
  });
  if (ready) return (
    <Screen back title={name} footer={<BigButton label="Back" onPress={() => router.back()} />}>
      <Notice icon="check">{L('Saved. You can send money to {name} after {time}.', { name, time: shortTime(lang, ready) })}</Notice>
    </Screen>
  );
  return (
    <Screen back title="Add their UPI ID" footer={<BigButton label="Save" busy={busy} disabled={!name.trim() || !vpa.includes('@')} onPress={save} />}>
      <Field label="Name" value={name} onChangeText={setName} maxLength={40} />
      <Field label="UPI ID, such as name@bank" value={vpa} onChangeText={setVpa} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" maxLength={130} />
      <Notice>{message}</Notice>
      <Body muted>You can send money to them 24 hours after saving. The wait protects you if someone is hurrying you.</Body>
      <Body muted>Ask them for it in person or on a number you know.</Body>
    </Screen>
  );
}
