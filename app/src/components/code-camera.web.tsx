// The camera box on the website. It opens the camera once and keeps that picture: opening it to ask and then again to show
// fails on some laptops. If the camera cannot open, a photo of the code works too, and on a phone that opens its camera.
import { createElement, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { detect } from 'expo-camera/build/web/WebBarcodeScanner';
import { BigButton, Body, Notice } from './ui';
import { colors } from '../theme';

const STUCK_MS = 15000;
const WHY = {
  blocked: 'The camera is blocked. Tap the lock or camera icon beside the website address, allow the camera, then try again.',
  none: 'No camera was found on this device.',
  busy: 'Another app is using the camera. Close it, then try again.',
  unsafe: 'The camera only works on the secure website. Open the https address.'
};
type Why = keyof typeof WHY;
const find = async (picture: any) => (await detect(picture, ['qr'] as any))[0]?.data;

async function openCamera(): Promise<MediaStream | Why> {
  const media = navigator.mediaDevices;
  if (!media?.getUserMedia) return window.isSecureContext === false ? 'unsafe' : 'none';
  let why: Why = 'none';
  // The back camera of a phone if there is one, then any camera at all.
  for (const video of [{ facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, true] as const) {
    try { return await media.getUserMedia({ video }); }
    catch (e: any) { why = e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? 'blocked' : e?.name === 'NotReadableError' || e?.name === 'AbortError' ? 'busy' : 'none'; if (why === 'blocked') break; }
  }
  return why;
}

export function CodeCamera({ onRead, onStuck }: { onRead: (code: { data: string }) => void; onStuck?: () => void }) {
  const [state, setState] = useState<'asking' | 'ok' | Why>('asking'); const [missed, setMissed] = useState(false);
  const video = useRef<any>(null), stream = useRef<MediaStream | null>(null), live = useRef(true);
  const read = useRef(onRead), stuck = useRef(onStuck); read.current = onRead; stuck.current = onStuck;
  const close = () => { stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; };
  const start = async () => {
    close(); setState('asking');
    const got = await openCamera();
    if (typeof got === 'string') { if (live.current) { setState(got); stuck.current?.(); } return; }
    if (!live.current) { got.getTracks().forEach(t => t.stop()); return; } // the person has already left this screen
    stream.current = got; setState('ok');
  };
  useEffect(() => { live.current = true; start(); return () => { live.current = false; close(); }; }, []);
  useEffect(() => {
    if (state !== 'ok' || !video.current) return;
    const v = video.current; let on = true, looking = false;
    v.srcObject = stream.current; v.play?.().catch(() => {});
    const look = setInterval(async () => {
      if (looking || v.readyState < 2) return;
      looking = true;
      try { const data = await find(v); if (data && on) read.current({ data }); } catch {} finally { looking = false; }
    }, 250);
    const late = setTimeout(() => stuck.current?.(), STUCK_MS);
    return () => { on = false; clearInterval(look); clearTimeout(late); v.srcObject = null; };
  }, [state]);
  const photo = () => {
    const pick = document.createElement('input');
    pick.type = 'file'; pick.accept = 'image/*'; pick.setAttribute('capture', 'environment');
    pick.onchange = async () => {
      const file = pick.files?.[0];
      if (!file) return;
      setMissed(false);
      try { const picture = await createImageBitmap(file), data = await find(picture); if (data) read.current({ data }); else setMissed(true); } catch { setMissed(true); }
    };
    pick.click();
  };
  return <>
    {state === 'asking' ? <View style={{ gap: 12, paddingVertical: 32 }}><ActivityIndicator size="large" color={colors.maroon} /><Body center>Opening the camera. If you are asked, choose Allow.</Body></View>
      : state === 'ok' ? <>
        <Body>Hold the code in front of the camera, inside the frame.</Body>
        <View style={{ height: 360, borderRadius: 18, overflow: 'hidden', backgroundColor: colors.maroon }}>
          {createElement('video', { ref: video, autoPlay: true, muted: true, playsInline: true, style: { width: '100%', height: '100%', objectFit: 'cover' } })}
        </View>
      </> : <><Notice>{WHY[state]}</Notice><BigButton label="Open the camera" onPress={start} /></>}
    <BigButton label="Use a photo of the code" kind={state === 'ok' ? 'quiet' : 'secondary'} onPress={photo} />
    {missed ? <Notice>No code was found in that photo. Please try another.</Notice> : null}
  </>;
}
