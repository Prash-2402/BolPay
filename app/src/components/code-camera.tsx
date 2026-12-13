// The camera box for reading a QR code, on every screen that scans. It opens by itself; if it cannot, it says why and can be
// tried again. onStuck: the camera failed, or has seen no code for a while, so the screen can offer another way.
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import { BigButton, Body, Notice } from './ui';
import { scanner } from './scanner';
import { ON_WEB } from './wide';
import { colors } from '../theme';

const STUCK_MS = 15000;
const WHY = {
  blocked: ON_WEB ? 'The camera is blocked. Tap the lock or camera icon beside the website address, allow the camera, then try again.' : 'BolPay needs the camera to scan.',
  old: 'This version of the BolPay app cannot scan. Please install the newest one.', // an APK built before the camera was added
  none: 'No camera was found on this device.',
  busy: 'Another app is using the camera. Close it, then try again.',
  unsafe: 'The camera only works on the secure website. Open the https address.'
};
type Why = keyof typeof WHY;

// Browsers give a reason; a phone only says allowed or not.
async function openCamera(): Promise<'ok' | Why> {
  if (!scanner) return 'old';
  if (!ON_WEB) return (await scanner.Camera.requestCameraPermissionsAsync()).granted ? 'ok' : 'blocked';
  const media = (globalThis as any).navigator?.mediaDevices;
  if (!media?.getUserMedia) return (globalThis as any).isSecureContext === false ? 'unsafe' : 'none';
  try { const stream = await media.getUserMedia({ video: true }); stream.getTracks().forEach((t: any) => t.stop()); return 'ok'; }
  catch (e: any) { return e?.name === 'NotFoundError' ? 'none' : e?.name === 'NotReadableError' || e?.name === 'AbortError' ? 'busy' : 'blocked'; }
}

export function CodeCamera({ onRead, onStuck }: { onRead: (code: { data: string }) => void; onStuck?: () => void }) {
  const [state, setState] = useState<'asking' | 'ok' | Why>('asking');
  const stuck = useRef(onStuck); stuck.current = onStuck;
  const live = useRef(true);
  const failed = (why: Why) => { setState(why); stuck.current?.(); };
  const start = () => { setState('asking'); openCamera().catch(() => 'blocked' as const).then(r => { if (live.current) { if (r === 'ok') setState('ok'); else failed(r); } }); };
  useEffect(() => { live.current = true; start(); return () => { live.current = false; }; }, []);
  useEffect(() => { if (state !== 'ok') return; const t = setTimeout(() => stuck.current?.(), STUCK_MS); return () => clearTimeout(t); }, [state]);
  if (state === 'asking') return <View style={{ gap: 12, paddingVertical: 32 }}><ActivityIndicator size="large" color={colors.maroon} /><Body center>Opening the camera. If you are asked, choose Allow.</Body></View>;
  if (state !== 'ok' || !scanner) return <>
    <Notice>{WHY[state === 'ok' ? 'none' : state]}</Notice>
    <BigButton label="Open the camera" onPress={start} />
    {ON_WEB || state !== 'blocked' ? null : <BigButton label="Open phone settings" kind="secondary" onPress={() => Linking.openSettings()} />}
  </>;
  return <>
    <Body>Hold the code in front of the camera, inside the frame.</Body>
    <View importantForAccessibility="no-hide-descendants" style={{ height: 360, borderRadius: 18, overflow: 'hidden', backgroundColor: colors.maroon }}>
      <scanner.CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={onRead} onMountError={() => failed('busy')} />
    </View>
  </>;
}
