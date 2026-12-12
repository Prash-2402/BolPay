// The elder chooses what the relative may do, then shows a QR or code. The link still needs the elder's own confirmation.
import { useState } from 'react';
import { View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { BigButton, Body, Choice, Notice, Screen, Section, useL } from '../../components/ui';
import { useAction } from '../../components/use-action';
import { api } from '../../api/client';
import { colors, space } from '../../theme';
import { inviteLink } from '../../../../shared/invites.js';

export const ROLES = [
  ['viewer', 'Sees receipts', 'Is told when a bill is paid. Cannot pay or change anything.'],
  ['helper', 'Helps with bills', 'Is told when a bill is paid, and can pay a bill when you ask.'],
  ['approver', 'Gives a second yes', 'Also says yes or no to payments above the limit you set. Can never say yes in your place.']
] as const;

export default function Invite() {
  const [role, setRole] = useState<string>('viewer'); const [token, setToken] = useState('');
  const { busy, message, run } = useAction(), L = useL();
  if (token) return (
    <Screen back title="Invite a family member">
      <Body>Ask them to scan this, or share the code below.</Body>
      <View accessible accessibilityRole="image" accessibilityLabel={L('Square code to scan')} style={{ alignItems: 'center', padding: space.m }}><QRCode value={inviteLink('family', token)} size={220} color={colors.maroon} backgroundColor={colors.ivory} /></View>
      <Body center>{token}</Body>
      <Body muted>After they join, open Family and say yes to them. It works for 7 days, once.</Body>
    </Screen>
  );
  return (
    <Screen back title="Invite a family member" footer={<BigButton label="Make the invite" busy={busy} onPress={() => run(async () => setToken((await api('/api/family/invites', { method: 'POST', body: JSON.stringify({ role }) })).qr_token))} />}>
      <Section>What may they do?</Section>
      <Choice options={ROLES} value={role} onChange={setRole} />
      <Body muted>Nobody in your family can approve a payment for you.</Body>
      <Notice>{message}</Notice>
    </Screen>
  );
}
