// Scans a UPI payment code, or a family or circle invite. It only reads the code: paying and joining both need a yes
// on the next screen.
import { useRef, useState } from 'react';
import { router } from 'expo-router';
import { handoff } from '../state/handoff';
import { Body, Notice, Screen, useL } from '../components/ui';
import { CodeCamera } from '../components/code-camera';
import { api, ApiError } from '../api/client';
import { readInvite } from '../../../shared/invites.js';

export default function Scan() {
  const L = useL();
  const [message, setMessage] = useState('');
  const found = useRef(false), refused = useRef('');
  const read = ({ data }: { data: string }) => {
    if (found.current) return;
    const invite = readInvite(data);
    if (!invite && data === refused.current) return; // the camera reports the same code many times a second
    found.current = true;
    if (!invite) {
      api('/api/scan', { method: 'POST', body: JSON.stringify({ text: data }) }).then(
        s => { handoff.setScan({ scanId: s.scanId, name: s.name, vpa: s.vpa, amount: String(s.amountPaise ?? ''), typeInApp: s.typeInApp ? '1' : '' }); router.replace('/scan-pay'); },
        e => { found.current = false; if (e instanceof ApiError) refused.current = data; setMessage(e instanceof ApiError ? e.message : 'Could not reach BolPay. Please try again.'); });
      return;
    }
    router.replace({ pathname: invite.kind === 'family' ? '/family' : '/circle', params: { token: invite.token } });
  };
  return (
    <Screen back title="Scan a code" say={L('Scanning a code sends money. You never scan to receive money.')}>
      <CodeCamera onRead={read} />
      <Notice>{message}</Notice>
      <Body muted>Scanning a code sends money. You never scan to receive money.</Body>
    </Screen>
  );
}
