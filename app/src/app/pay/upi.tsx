// Opens the provider's payment page or UPI link (never built here). Returning proves nothing: poll the server.
// A saved shop is paid straight from the person's UPI app (direct): BolPay cannot see the result, so it asks them.
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Linking } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { BigButton, Body, Notice, Screen, Title, useT } from '../../components/ui';
import { api, API_URL, ApiError } from '../../api/client';
import { ON_WEB } from '../../components/wide';
import { colors } from '../../theme';
import { TalkBar } from '../../components/talk-bar';
import { useSession } from '../../state/session';
import { micAllowed } from '../../voice/voice';
import { useTalk } from '../../voice/use-talk';
import { detectYesNo } from '../../../../shared/nlu.js';

const DONE = ['BILL_CONFIRMED', 'SENT_UNVERIFIED', 'RECEIVED_CONFIRMED', 'DISPUTED', 'UPI_FAILED', 'BILL_FAILED', 'REFUND_PENDING', 'REFUNDED', 'EXPIRED', 'CANCELLED'];

export default function Upi() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const t = useT();
  const [upi, setUpi] = useState<{ intentLink: string | null; checkoutPath?: string | null; practice: boolean; askResult?: boolean; direct?: boolean } | null>(null);
  const [opened, setOpened] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const receipt = () => router.replace({ pathname: '/pay/receipt/[id]', params: { id: orderId } });
  const link = upi?.checkoutPath ? API_URL + upi.checkoutPath + (ON_WEB ? '&web=1' : '') : upi?.intentLink;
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
  // The server closes the payment page first, so a cancelled payment can never be paid afterwards.
  const cancel = async () => {
    setBusy(true); setError('');
    try { const r = await api('/api/orders/' + orderId + '/cancel', { method: 'POST' }); if (r.state === 'CANCELLED') router.replace('/home'); else receipt(); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Could not reach BolPay. Please try again.'); } finally { setBusy(false); }
  };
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
    <Screen mute dark center footer={<>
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
    <Screen mute dark center footer={<><BigButton label="Payment goes through" busy={busy} onPress={() => practice('success')} /><BigButton label="Payment fails" kind="secondary" disabled={busy} onPress={() => practice('fail')} /></>}>
      <Title center>Practice payment</Title>
      <Body center muted>In real use, your own UPI app opens here and you type your PIN only there.</Body>
      <Notice>{error}</Notice>
    </Screen>
  );
  if (asking) return <AskResult busy={busy} error={error} onTell={tell} />;
  return (
    <Screen mute dark center footer={<>
      {upi?.askResult && opened ? <BigButton label="Yes, it was successful" busy={busy} onPress={() => tell('sent')} /> : null}
      {link ? <BigButton label={upi?.checkoutPath ? 'Open the payment page' : 'Open your UPI app'} kind={opened ? 'secondary' : 'primary'} onPress={() => open(link)} /> : null}
      {upi?.checkoutPath && opened ? <BigButton label="Cancel this payment" kind="secondary" busy={busy} onPress={cancel} /> : null}
      {error || opened ? <BigButton label="Back to home" kind="quiet" onPress={() => router.replace('/home')} /> : null}
    </>}>
      {error ? null : <ActivityIndicator size="large" color={colors.cream} />}
      <Title center>{error ? 'Payment not started' : link && !opened && !upi?.checkoutPath ? 'Finish in your UPI app' : t('state.upiPending')}</Title>
      <Notice>{error}</Notice>
    </Screen>
  );
}

// Spoken as well as shown. Anything that is not a clear yes or no waits for a tap.
function AskResult({ busy, error, onTell }: { busy: boolean; error: string; onTell: (answer: 'sent' | 'failed' | 'unsure') => void }) {
  const lang = useSession(s => s.lang), t = useT(), talk = useTalk(lang);
  const ask = async () => {
    const my = talk.begin();
    try {
      const canHear = await micAllowed().catch(() => false);
      for (let i = 0; i < 2; i++) {
        if (!(await talk.say(my, t('scanAsk'), lang)) || !canHear) break;
        const texts = await talk.listen(my);
        if (!texts) return;
        const answer = texts.length ? detectYesNo(texts[0], lang) : null;
        if (answer) { talk.stop(); onTell(answer === 'yes' ? 'sent' : 'failed'); return; }
      }
    } catch {}
    if (talk.alive(my)) talk.stop();
  };
  useEffect(() => { ask(); return () => talk.stop(); }, []);
  const tap = (answer: 'sent' | 'failed' | 'unsure') => () => { talk.stop(); onTell(answer); };
  return (
    <Screen mute dark center footer={<>
      <TalkBar dark mic={talk.mic} partial={talk.partial} onPress={() => (talk.mic === 'listening' ? talk.finish() : ask())} />
      <BigButton label="Yes, it was successful" busy={busy} onPress={tap('sent')} />
      <BigButton label="No, it failed" kind="secondary" disabled={busy} onPress={tap('failed')} />
      <BigButton label="Not sure" kind="quiet" disabled={busy} onPress={tap('unsure')} />
    </>}>
      <Title center>{t('scanAsk')}</Title>
      <Notice>{error}</Notice>
    </Screen>
  );
}
