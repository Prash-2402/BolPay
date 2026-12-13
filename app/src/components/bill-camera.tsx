// Takes one photo of a paper bill in the phone app (the website uses the browser's own camera instead). The photo goes
// straight to the reader as text and is not added to the phone's gallery.
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import { BigButton, Body, Notice, Screen } from './ui';
import { scanner } from './scanner';
import { colors } from '../theme';

export function BillCamera({ onPhoto, onClose }: { onPhoto: (base64: string) => void; onClose: () => void }) {
  const [allowed, setAllowed] = useState<boolean | null>(null), [ready, setReady] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [size, setSize] = useState<string | undefined>(undefined);
  const camera = useRef<any>(null);
  const ask = () => { scanner?.Camera.requestCameraPermissionsAsync().then(p => { setAllowed(p.granted); if (!p.granted && !p.canAskAgain) Linking.openSettings().catch(() => {}); }, () => setAllowed(false)); };
  useEffect(() => { scanner?.Camera.requestCameraPermissionsAsync().then(p => setAllowed(p.granted), () => setAllowed(false)); }, []);
  // The smallest size that still shows small print clearly, so it uploads quickly.
  const opened = async () => {
    try {
      const sizes: string[] = await camera.current.getAvailablePictureSizesAsync();
      const long = (s: string) => Math.max(...s.split('x').map(Number));
      setSize(sizes.filter(s => /^\d+x\d+$/.test(s) && long(s) >= 1600).sort((a, b) => long(a) - long(b))[0]);
    } catch {} // the phone's usual size then
    setReady(true);
  };
  const take = async () => {
    setBusy(true); setError('');
    try { const photo = await camera.current.takePictureAsync({ base64: true, quality: 0.5, exif: false, shutterSound: false }); if (photo?.base64) onPhoto(photo.base64); else setError('The photo could not be taken. Please try again.'); }
    catch { setError('The photo could not be taken. Please try again.'); }
    finally { setBusy(false); }
  };
  if (!scanner || allowed === false) return <Screen back mute title="Read my bill" footer={<>{scanner ? <BigButton label="Open the camera" onPress={ask} /> : null}<BigButton label="Back" kind="secondary" onPress={onClose} /></>}><Notice>BolPay needs the camera to read your bill.</Notice></Screen>;
  return (
    <Screen mute title="Take a photo of the bill" footer={<><BigButton label="Take the photo" busy={busy} disabled={!ready} onPress={take} /><BigButton label="Back" kind="secondary" disabled={busy} onPress={onClose} /></>}>
      <Body>Put the bill on a table in good light, and fit the whole page in the picture.</Body>
      {allowed ? <View importantForAccessibility="no-hide-descendants" style={{ height: 440, borderRadius: 18, overflow: 'hidden', backgroundColor: colors.maroon }}>
        <scanner.CameraView ref={camera} style={{ flex: 1 }} facing="back" autofocus="on" pictureSize={size} onCameraReady={opened} onMountError={() => setAllowed(false)} />
      </View> : <ActivityIndicator size="large" color={colors.maroon} />}
      <Notice>{error}</Notice>
    </Screen>
  );
}
