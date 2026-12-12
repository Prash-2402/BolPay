// Scans a family or circle invite. It only reads the code: joining still needs a yes on the next screen.
import { useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { router } from 'expo-router';
import { BigButton, Body, Notice, Screen } from '../components/ui';
import { scanner } from '../components/scanner';
import { readInvite } from '../../../shared/invites.js';

export default function Scan() {
  const [allowed, setAllowed] = useState<boolean | null>(null); const [message, setMessage] = useState('');
  const found = useRef(false);
  const ask = () => { scanner?.Camera.requestCameraPermissionsAsync().then(p => setAllowed(p.granted), () => setAllowed(false)); };
  useEffect(ask, []);
  const read = ({ data }: { data: string }) => {
    if (found.current) return;
    const invite = readInvite(data);
    if (!invite) { setMessage('This is not a BolPay invite. BolPay never pays by scanning.'); return; }
    found.current = true;
    router.replace({ pathname: invite.kind === 'family' ? '/family' : '/circle', params: { token: invite.token } });
  };
  return (
    <Screen back title="Scan an invite">
      {allowed && scanner ? <>
        <Body>Hold the phone so the square code is inside the frame.</Body>
        <View importantForAccessibility="no-hide-descendants" style={{ height: 360, borderRadius: 8, overflow: 'hidden' }}>
          <scanner.CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={read} />
        </View>
      </> : allowed === false ? <>
        <Notice>BolPay needs the camera to scan.</Notice>
        <BigButton label="Open phone settings" kind="secondary" onPress={() => Linking.openSettings()} />
      </> : null}
      <Notice>{message}</Notice>
      <Body muted>You can also type the code instead.</Body>
    </Screen>
  );
}
