// Opens the provider's UPI link (never built here). Returning proves nothing: poll the server.
// A saved shop is paid straight from the person's UPI app (direct): BolPay cannot see the result, so it asks them.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BigButton, Body, Notice, Screen, Title, useT } from '../../components/ui';
import { api, ApiError } from '../../api/client';
import { colors } from '../../theme';

const DONE = ['BILL_CONFIRMED', 'SENT_UNVERIFIED', 'RECEIVED_CONFIRMED', 'UPI_FAILED', 'BILL_FAILED', 'REFUND_PENDING', 'REFUNDED', 'EXPIRED', 'CANCELLED'];

export default function Upi() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const t = useT();
  const [upi, setUpi] = useState<{ intentLink: string | null; practice: boolean; direct?: boolean } | null>(null);
  const [opened, setOpened] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const receipt = () => router.replace({ pathname: '/pay/receipt/[id]', params: { id: orderId } });
  useEffect(() => { api('/api/orders/' + orderId + '/upi', { method: 'POST' }).then(setUpi).catch(e => { if (e?.code !== 'not_approved') setError(e instanceof ApiError ? e.message : 'Could not reach BolPay. Please try again.'); }); }, [orderId]);
  useEffect(() => {
    const id = setInterval(() => api('/api/orders/' + orderId).then(o => { if (DONE.includes(o.state)) { clearInterval(id); receipt(); } }).catch(() => {}), 3000);
    return () => clearInterval(id);
  }, [orderId]);
  const practice = async (result: 'success' | 'fail') => {
    setBusy(true); setError('');
    try { await api('/api/demo/orders/' + orderId + '/complete', { method: 'POST', body: JSON.stringify({ result }) }); receipt(); }
    catch { setError('Could not reach BolPay. Please try again.'); setBusy(false); }
  };
  const shopResult = async (paid: boolean) => {
    setBusy(true); setError('');
    try { await api('/api/orders/' + orderId + '/shop-result', { method: 'POST', body: JSON.stringify({ paid }) }); receipt(); }
    catch { setError('Could not reach BolPay. Please try again.'); setBusy(false); }
  };
  if (upi?.direct && opened) return (
    <Screen dark center footer={<>
      <BigButton label="Yes, it says paid" busy={busy} onPress={() => shopResult(true)} />
      <BigButton label="No, it did not go" kind="secondary" disabled={busy} onPress={() => shopResult(false)} />
      <BigButton label="Open your UPI app" kind="quiet" disabled={busy} onPress={() => Linking.openURL(upi.intentLink!).catch(() => setError('No UPI app was found on this phone.'))} />
    </>}>
      <Title center>Did your UPI app say the payment was successful?</Title>
      <Body center muted>BolPay cannot see payments to shops. Check the screen in your UPI app.</Body>
      <Notice>{error}</Notice>
    </Screen>
  );
  if (upi?.practice) return (
    <Screen dark center footer={<><BigButton label="Payment goes through" busy={busy} onPress={() => practice('success')} /><BigButton label="Payment fails" kind="secondary" disabled={busy} onPress={() => practice('fail')} /></>}>
      <Title center>Practice payment</Title>
      <Body center muted>In real use, your own UPI app opens here and you type your PIN only there.</Body>
      <Notice>{error}</Notice>
    </Screen>
  );
  return (
    <Screen dark center footer={<>
      {upi?.intentLink ? <BigButton label="Open your UPI app" kind={opened ? 'secondary' : 'primary'} onPress={() => { setOpened(true); Linking.openURL(upi.intentLink!).catch(() => setError('No UPI app was found on this phone.')); }} /> : null}
      {error ? <BigButton label="Back to home" kind="secondary" onPress={() => router.replace('/home')} /> : null}
    </>}>
      {error ? null : <ActivityIndicator size="large" color={colors.cream} />}
      <Title center>{error ? 'Payment not started' : upi?.intentLink && !opened ? 'Finish in your UPI app' : t('state.upiPending')}</Title>
      <Notice>{error}</Notice>
    </Screen>
  );
}
