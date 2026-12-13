// The camera box for reading a QR code in the phone app, on every screen that scans (the website has code-camera.web.tsx).
// It opens by itself; if it cannot, it says why and what to do. onStuck: the camera failed, or has seen no code for a while.
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Linking, View } from 'react-native';
import { BigButton, Body, Notice } from './ui';
import { scanner } from './scanner';
import { colors } from '../theme';

const STUCK_MS = 15000;
const NEW_APP = 'https://expo.dev/accounts/prash2428/projects/bolpay/builds/c4609302-8fc4-47f5-85f3-06d260ed572a';
const WHY = {
  old: 'This version of the BolPay app cannot scan. Please install the newest one.', // an APK built before the camera was added
  blocked: 'BolPay needs the camera to scan.',
  never: 'BolPay needs the camera to scan.', // Android will not ask again: only the phone's settings can allow it
  busy: 'Another app is using the camera. Close it, then try again.'
};
type Why = keyof typeof WHY;

async function openCamera(): Promise<'ok' | Why> {
  if (!scanner) return 'old';
  const p = await scanner.Camera.requestCameraPermissionsAsync();
  return p.granted ? 'ok' : p.canAskAgain ? 'blocked' : 'never';
}

export function CodeCamera({ onRead, onStuck }: { onRead: (code: { data: string }) => void; onStuck?: () => void }) {
  const [state, setState] = useState<'asking' | 'ok' | Why>('asking');
  const stuck = useRef(onStuck); stuck.current = onStuck;
  const live = useRef(true), now = useRef(state); now.current = state;
  const failed = (why: Why) => { setState(why); stuck.current?.(); };
  const start = () => { setState('asking'); openCamera().catch(() => 'busy' as const).then(r => { if (__DEV__) console.log('[camera]', r); if (live.current) { if (r === 'ok') setState('ok'); else failed(r); } }); };
  useEffect(() => {
    live.current = true; start();
    // Back from the phone's settings: try again by itself.
    const sub = AppState.addEventListener('change', s => { if (s === 'active' && now.current === 'never') start(); });
    return () => { live.current = false; sub.remove(); };
  }, []);
  useEffect(() => { if (state !== 'ok') return; const t = setTimeout(() => stuck.current?.(), STUCK_MS); return () => clearTimeout(t); }, [state]);
  if (state === 'asking') return <View style={{ gap: 12, paddingVertical: 32 }}><ActivityIndicator size="large" color={colors.maroon} /><Body center>Opening the camera. If you are asked, choose Allow.</Body></View>;
  if (state !== 'ok' || !scanner) return <>
    <Notice>{WHY[state === 'ok' ? 'old' : state]}</Notice>
    {state === 'old' ? <BigButton label="Install the new app" onPress={() => Linking.openURL(NEW_APP).catch(() => {})} />
      : state === 'never' ? <BigButton label="Open phone settings" onPress={() => Linking.openSettings()} />
      : <BigButton label="Open the camera" onPress={start} />}
  </>;
  return <>
    <Body>Hold the code in front of the camera, inside the frame.</Body>
    <View importantForAccessibility="no-hide-descendants" style={{ height: 360, borderRadius: 18, overflow: 'hidden', backgroundColor: colors.maroon }}>
      <scanner.CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={onRead} onMountError={() => failed('busy')} />
    </View>
  </>;
}
