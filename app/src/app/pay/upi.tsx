// Opens the provider's payment page or UPI link (never built here). Returning proves nothing: poll the server.
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Linking } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { BigButton, Body, Notice, Screen, Title, useT } from '../../components/ui';
import { api, API_URL, ApiError } from '../../api/client';
import { colors } from '../../theme';

const DONE = ['BILL_CONFIRMED', 'SENT_UNVERIFIED', 'RECEIVED_CONFIRMED', 'DISPUTED', 'UPI_FAILED', 'BILL_FAILED', 'REFUND_PENDING', 'REFUNDED', 'EXPIRED', 'CANCELLED'];

export default function Upi() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const t = useT();
  const [upi, setUpi] = useState<{ intentLink: string | null; checkoutPath?: string | null; practice: boolean; askResult?: boolean } | null>(null);
  const [opened, setOpened] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const receipt = () => router.replace({ pathname: '/pay/receipt/[id]', params: { id: orderId } });
  const link = upi?.checkoutPath ? API_URL + upi.checkoutPath : upi?.intentLink;
  const open = (url: string) => { setOpened(true); Linking.openURL(url).catch(() => setError(upi?.checkoutPath ? 'Could not open the payment page.' : 'No UPI app was found on this phone.')); };
  // The yes was already given, so the payment page or UPI app opens by itself.
  useEffect(() => { if (link) open(link); }, [upi]);
  // A scanned code is paid from bank to bank, so only the person can say what their UPI app showed.
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!upi?.askResult) return;
    let away = false;
    const sub = AppState.addEventListener('change', s => { if (s === 'background') away = true; else if (away && s === 'active') setAsking(true); });
    return () => sub.remove();
  }, [upi]);
  const tell = async (answer: 'sent' | 'failed' | 'unsure') => {
    setBusy(true); setError('');
    try { const r = await api('/api/orders/' + orderId + '/returned', { method: 'POST', body: JSON.stringify({ answer }) }); if (r.state === 'UPI_PENDING') setAsking(false); else receipt(); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Could not reach BolPay. Please try again.'); }
    finally { setBusy(false); }
  };
  useEffect(() => { api('/api/orders/' + orderId + '/upi', { method: 'POST' }).then(setUpi).catch(e => { if (e?.code !== 'not_approved') setError(e instanceof ApiError ? e.message : 'Could not reach BolPay. Please try again.'); }); }, [orderId]);
  // Only the screen in front asks: coming back from the payment page can open a second one.
  useFocusEffect(useCallback(() => {
    const id = setInterval(() => api('/api/orders/' + orderId).then(o => { if (DONE.includes(o.state)) { clearInterval(id); receipt(); } }).catch(() => {}), 3000);
    return () => clearInterval(id);
  }, [orderId]));
  const practice = async (result: 'success' | 'fail') => {
    setBusy(true); setError('');
    try { await api('/api/demo/orders/' + orderId + '/complete', { method: 'POST', body: JSON.stringify({ result }) }); receipt(); }
    catch { setError('Could not reach BolPay. Please try again.'); setBusy(false); }
  };
  if (upi?.practice) return (
    <Screen dark center footer={<><BigButton label="Payment goes through" busy={busy} onPress={() => practice('success')} /><BigButton label="Payment fails" kind="secondary" disabled={busy} onPress={() => practice('fail')} /></>}>
      <Title center>Practice payment</Title>
      <Body center muted>In real use, your own UPI app opens here and you type your PIN only there.</Body>
      <Notice>{error}</Notice>
    </Screen>
  );
  if (asking) return (
    <Screen dark center footer={<>
      <BigButton label="Yes, it was successful" busy={busy} onPress={() => tell('sent')} />
      <BigButton label="No, it failed" kind="secondary" disabled={busy} onPress={() => tell('failed')} />
      <BigButton label="Not sure" kind="quiet" disabled={busy} onPress={() => tell('unsure')} />
    </>}>
      <Title center>{t('scanAsk')}</Title>
      <Notice>{error}</Notice>
    </Screen>
  );
  return (
    <Screen dark center footer={<>
      {upi?.askResult && opened ? <BigButton label="Yes, it was successful" busy={busy} onPress={() => tell('sent')} /> : null}
      {link ? <BigButton label={upi?.checkoutPath ? 'Open the payment page' : 'Open your UPI app'} kind={opened ? 'secondary' : 'primary'} onPress={() => open(link)} /> : null}
      {error || opened ? <BigButton label="Back to home" kind="secondary" onPress={() => router.replace('/home')} /> : null}
    </>}>
      {error ? null : <ActivityIndicator size="large" color={colors.cream} />}
      <Title center>{error ? 'Payment not started' : link && !opened && !upi?.checkoutPath ? 'Finish in your UPI app' : t('state.upiPending')}</Title>
      <Notice>{error}</Notice>
    </Screen>
  );
}
