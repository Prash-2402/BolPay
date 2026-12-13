// Scans a UPI payment code, or a family or circle invite. It only reads the code: paying and joining both need a yes
// on the next screen.
import { useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { router } from 'expo-router';
import { BigButton, Body, Notice, Screen, useL } from '../components/ui';
import { scanner } from '../components/scanner';
import { ON_WEB } from '../components/wide';
import { api, ApiError } from '../api/client';
import { readInvite } from '../../../shared/invites.js';

export default function Scan() {
  const L = useL();
  const [allowed, setAllowed] = useState<boolean | null>(null); const [message, setMessage] = useState('');
  const found = useRef(false), refused = useRef('');
  const ask = () => { scanner?.Camera.requestCameraPermissionsAsync().then(p => setAllowed(p.granted), () => setAllowed(false)); };
  useEffect(ask, []);
  const read = ({ data }: { data: string }) => {
    if (found.current) return;
    const invite = readInvite(data);
    if (!invite && data === refused.current) return; // the camera reports the same code many times a second
    found.current = true;
    if (!invite) {
      api('/api/scan', { method: 'POST', body: JSON.stringify({ text: data }) }).then(
        s => router.replace({ pathname: '/scan-pay', params: { scanId: s.scanId, name: s.name, vpa: s.vpa, amount: String(s.amountPaise ?? ''), typeInApp: s.typeInApp ? '1' : '' } }),
        e => { found.current = false; if (e instanceof ApiError) refused.current = data; setMessage(e instanceof ApiError ? e.message : 'Could not reach BolPay. Please try again.'); });
      return;
    }
    router.replace({ pathname: invite.kind === 'family' ? '/family' : '/circle', params: { token: invite.token } });
  };
  return (
    <Screen back title="Scan a code" say={L('Scanning a code sends money. You never scan to receive money.')}>
      {allowed && scanner ? <>
        <Body>Hold the phone so the square code is inside the frame.</Body>
        <View importantForAccessibility="no-hide-descendants" style={{ height: 360, borderRadius: 8, overflow: 'hidden' }}>
          <scanner.CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={read} />
        </View>
      </> : allowed === false ? <>
        <Notice>BolPay needs the camera to scan.</Notice>
        {ON_WEB ? null : <BigButton label="Open phone settings" kind="secondary" onPress={() => Linking.openSettings()} />}
      </> : null}
      <Notice>{message}</Notice>
      <Body muted>Scanning a code sends money. You never scan to receive money.</Body>
    </Screen>
  );
}
