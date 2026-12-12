// A second yes (or no) for a payment above the elder's limit. Never a first yes (rule 15).
import { router, useLocalSearchParams } from 'expo-router';
import { BigButton, Body, Notice, Screen, Title } from '../../components/ui';
import { useAction } from '../../components/use-action';
import { api } from '../../api/client';

export default function Approve() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const { busy, message, run } = useAction();
  const decide = (decision: 'yes' | 'no') => run(async () => { await api('/api/approvals/' + orderId, { method: 'POST', body: JSON.stringify({ decision }) }); router.back(); });
  return (
    <Screen back center footer={<><BigButton label="Yes, I agree" busy={busy} onPress={() => decide('yes')} /><BigButton label="No, stop it" kind="danger" disabled={busy} onPress={() => decide('no')} /></>}>
      <Title center>Second approval needed</Title>
      <Body center>Your family member said yes to a payment above their limit. Do you agree too?</Body>
      <Notice>{message}</Notice>
    </Screen>
  );
}
