// Scan a shop's UPI QR and name it. Only plain upi://pay codes are accepted (shared/shop-qr.js). Nothing is paid here.
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { BigButton, Body, Card, Field, Notice, Screen, Title, useL } from '../../components/ui';
import { CodeCamera } from '../../components/code-camera';
import { api, ApiError } from '../../api/client';
import { parseUpiQr, maskVpa } from '../../../../shared/shop-qr.js';
import { detectYesNo } from '../../../../shared/nlu.js';
import { space } from '../../theme';

export default function AddShop() {
  const L = useL();
  const [qr, setQr] = useState(''); const [found, setFound] = useState<{ vpa: string; name: string } | null>(null);
  const [nickname, setNickname] = useState(''); const [message, setMessage] = useState(''); const [changed, setChanged] = useState(false); const [busy, setBusy] = useState(false);
  const done = useRef(false);
  const read = ({ data }: { data: string }) => {
    if (done.current) return;
    const p = parseUpiQr(data) as any;
    if (!p.ok) { setMessage('This QR code cannot be used for paying a shop.'); return; }
    done.current = true; setQr(data); setFound({ vpa: p.vpa, name: p.name }); setNickname(p.name); setMessage('');
  };
  // Without a camera, or when the code will not scan: the UPI ID printed under the shop's code.
  const [typed, setTyped] = useState(''), [typing, setTyping] = useState(false), [offer, setOffer] = useState(false);
  const useTyped = () => read({ data: 'upi://pay?pa=' + encodeURIComponent(typed.trim().toLowerCase()) });
  const save = async (confirm_change = false) => {
    setBusy(true); setMessage('');
    try { await api('/api/merchants', { method: 'POST', body: JSON.stringify({ qr, nickname, confirm_change }) }); router.back(); }
    catch (e) {
      if (e instanceof ApiError && e.code === 'upi_changed') setChanged(true);
      setMessage(e instanceof ApiError ? e.message : 'Could not reach BolPay. Please try again.');
    } finally { setBusy(false); }
  };
  if (found) return (
    <Screen back title="Save this shop" say={L('Save {name}? Say yes to save, or no.', { name: nickname || found.name || maskVpa(found.vpa) })}
      hear={(texts, lang) => { const a = detectYesNo(texts[0], lang); if (a === 'yes' && !changed && nickname.trim().length >= 2) { save(); return true; } if (a === 'no') { router.back(); return true; } return false; }} footer={<>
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
    <Screen back mute title="Scan the shop's QR code">
      <CodeCamera onRead={read} onStuck={() => setOffer(true)} />
      <Notice>{message}</Notice>
      {typing ? <>
        <Field label="The shop's UPI ID, such as name@bank" value={typed} onChangeText={setTyped} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" maxLength={130} />
        <BigButton label="Continue" disabled={!typed.includes('@')} onPress={useTyped} />
      </> : offer ? <BigButton label="Type the UPI ID instead" kind="quiet" onPress={() => setTyping(true)} /> : null}
    </Screen>
  );
}
