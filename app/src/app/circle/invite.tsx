// The organiser's QR and 8-digit code. A new pair is made each time; each works for 14 days.
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import { BigButton, Body, Notice, Screen, Title, useL } from '../../components/ui';
import { useAction } from '../../components/use-action';
import { api } from '../../api/client';
import { colors, space } from '../../theme';
import { inviteLink } from '../../../../shared/invites.js';

export default function Invite() {
  const { circleId, name, from } = useLocalSearchParams<{ circleId: string; name: string; from?: string }>();
  const L = useL();
  const [invite, setInvite] = useState<{ qr_token: string; code: string } | null>(null);
  const { message, run } = useAction();
  useEffect(() => { run(async () => setInvite(await api('/api/circles/' + circleId + '/invites', { method: 'POST' }))); }, [circleId]);
  return (
    <Screen back title={L('Invite friends to {name}', { name })} footer={<BigButton label="Done" onPress={() => from ? router.back() : router.replace({ pathname: '/circle/[circleId]', params: { circleId, name, role: 'organiser' } })} />}>
      {invite ? <>
        <Body>Ask them to scan this, or tell them the code below.</Body>
        <View accessible accessibilityRole="image" accessibilityLabel={L('Square code to scan')} style={{ alignItems: 'center', padding: space.m }}><QRCode value={inviteLink('circle', invite.qr_token)} size={220} color={colors.maroon} backgroundColor={colors.ivory} /></View>
        <Title center label={invite.code.split('').join(' ')}>{invite.code.slice(0, 4) + ' ' + invite.code.slice(4)}</Title>
        <Body muted>Only invite people you know. The code works for 14 days.</Body>
      </> : message ? null : <ActivityIndicator size="large" color={colors.maroon} />}
      <Notice>{message}</Notice>
    </Screen>
  );
}
