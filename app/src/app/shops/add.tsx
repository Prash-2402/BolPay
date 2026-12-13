// Scan a shop's UPI QR and name it. Only plain upi://pay codes are accepted (shared/shop-qr.js). Nothing is paid here.
import { useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { router } from 'expo-router';
import { BigButton, Body, Card, Field, Notice, Screen, Title } from '../../components/ui';
import { ON_WEB } from '../../components/wide';
import { scanner } from '../../components/scanner';
import { api, ApiError } from '../../api/client';
import { parseUpiQr, maskVpa } from '../../../../shared/shop-qr.js';
import { space } from '../../theme';

export default function AddShop() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [qr, setQr] = useState(''); const [found, setFound] = useState<{ vpa: string; name: string } | null>(null);
  const [nickname, setNickname] = useState(''); const [message, setMessage] = useState(''); const [changed, setChanged] = useState(false); const [busy, setBusy] = useState(false);
  const done = useRef(false);
  useEffect(() => { scanner?.Camera.requestCameraPermissionsAsync().then(p => setAllowed(p.granted), () => setAllowed(false)); }, []);
  const read = ({ data }: { data: string }) => {
    if (done.current) return;
    const p = parseUpiQr(data) as any;
    if (!p.ok) { setMessage('This QR code cannot be used for paying a shop.'); return; }
    done.current = true; setQr(data); setFound({ vpa: p.vpa, name: p.name }); setNickname(p.name); setMessage('');
  };
  const save = async (confirm_change = false) => {
    setBusy(true); setMessage('');
    try { await api('/api/merchants', { method: 'POST', body: JSON.stringify({ qr, nickname, confirm_change }) }); router.back(); }
    catch (e) {
      if (e instanceof ApiError && e.code === 'upi_changed') setChanged(true);
      setMessage(e instanceof ApiError ? e.message : 'Could not reach BolPay. Please try again.');
    } finally { setBusy(false); }
  };
  if (found) return (
    <Screen back title="Save this shop" footer={<>
      {changed ? <BigButton label="Save the new UPI ID anyway" kind="danger" busy={busy} onPress={() => save(true)} />
        : <BigButton label="Save shop" busy={busy} disabled={nickname.trim().length < 2} onPress={() => save()} />}
      <BigButton label="Scan again" kind="secondary" disabled={busy} onPress={() => { done.current = false; setFound(null); setChanged(false); setMessage(''); }} />
    </>}>
      <Card>
        <View style={{ gap: space.xs }}>
          <Title>{found.name || maskVpa(found.vpa)}</Title>
          <Body muted>{maskVpa(found.vpa)}</Body>
        </View>
      </Card>
      <Field label="What do you call this shop?" value={nickname} onChangeText={setNickname} placeholder="Grocery shop" maxLength={40} />
      <Notice>{message}</Notice>
      <Body muted>Check that this is the name of the shop in front of you.</Body>
    </Screen>
  );
  return (
    <Screen back title="Scan the shop's QR code">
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
    </Screen>
  );
}
