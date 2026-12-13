// The elder saves a family member's UPI ID. If the server sets a wait (PAYEE_WAIT_MINUTES), the time is shown.
import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { BigButton, Body, Field, Notice, Screen, shortTime, useL } from '../../components/ui';
import { useAction } from '../../components/use-action';
import { api } from '../../api/client';
import { confirmIdentity } from '../../state/lock';
import { useSession } from '../../state/session';
import { handoff } from '../../state/handoff';

export default function Payee() {
  const { linkId, name: known } = useLocalSearchParams<{ linkId: string; name?: string }>();
  const lang = useSession(s => s.lang), L = useL();
  const [name, setName] = useState(known ?? ''); const [vpa, setVpa] = useState(''); const [saved, setSaved] = useState<{ usable_after: string; now?: boolean } | null>(null);
  const { busy, message, run } = useAction();
  const save = () => run(async () => {
    if (!(await confirmIdentity(L('Confirm it is you')))) return;
    setSaved(await api('/api/family/payees', { method: 'POST', body: JSON.stringify({ family_link_id: linkId, name, vpa }) }));
  });
  if (saved) return (
    <Screen back title={name} footer={<>{saved.now ? <BigButton label={L('Send to {name}', { name })} onPress={() => { handoff.setSend({ words: name }); router.replace('/family/send'); }} /> : null}<BigButton label="Back" kind={saved.now ? 'secondary' : 'primary'} onPress={() => router.back()} /></>}>
      <Notice icon="check">{saved.now ? L('Saved. You can send money to {name} now.', { name }) : L('Saved. You can send money to {name} after {time}.', { name, time: shortTime(lang, saved.usable_after) })}</Notice>
    </Screen>
  );
  return (
    <Screen back title="Add their UPI ID" footer={<BigButton label="Save" busy={busy} disabled={!name.trim() || !vpa.includes('@')} onPress={save} />}>
      <Field label="Name" value={name} onChangeText={setName} maxLength={40} />
      <Field label="UPI ID, such as name@bank" value={vpa} onChangeText={setVpa} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" maxLength={130} />
      <Notice>{message}</Notice>
      <Body muted>Ask them for it in person or on a number you know.</Body>
    </Screen>
  );
}
