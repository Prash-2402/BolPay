// Pension schemes: what this is, two ways to answer, and the whole list for anyone who would rather read.
import { router } from 'expo-router';
import { BigButton, Body, Notice, Row, Screen, Section, shortDate, useL } from '../../components/ui';
import { useSession } from '../../state/session';
import { detectYesNo } from '../../../../shared/nlu.js';
import { REVIEWED, SCHEMES } from '../../../../shared/pensions.js';

export default function Pension() {
  const L = useL(), lang = useSession(s => s.lang);
  const find = (voice: boolean) => router.push({ pathname: '/pension/find', params: voice ? { voice: '1' } : {} });
  return (
    <Screen back title="Pension schemes" say={L('I can ask you a few questions and show pensions that may fit you. Shall I start?')}
      hear={(texts, now) => { if (detectYesNo(texts[0], now) !== 'yes') return false; find(true); return true; }}
      footer={<><BigButton icon="mic" label="Speak my details" onPress={() => find(true)} /><BigButton label="Type my details" kind="secondary" onPress={() => find(false)} /></>}>
      <Body>Answer a few questions to see pensions that may fit you.</Body>
      <Notice icon="shield">Your answers stay on this phone and are not saved. When you speak, your voice may go to a speech service to turn it into words.</Notice>
      <Body muted>We never ask for Aadhaar, bank details or your PIN. The government decides who gets a pension.</Body>
      <Section>All schemes</Section>
      {SCHEMES.map(s => <Row key={s.id} icon="money" title={s.name} detail={s.gives} onPress={() => router.push({ pathname: '/pension/[id]', params: { id: s.id } })} />)}
      <Body muted>{L('Checked against government pages on {date}.', { date: shortDate(lang, REVIEWED) })}</Body>
    </Screen>
  );
}
