// Pension and scheme finder. A few questions, then the central government schemes the person may be eligible for,
// each with why and a button to the official website where they apply. The answers stay on this phone: nothing is
// sent to the BolPay server or shown to family. The office that runs a scheme decides; BolPay never promises money.
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { BigButton, Body, Card, Choice, Field, Notice, Screen, Section, Title, useL } from '../components/ui';
import { space } from '../theme';
import { LAST_CHECKED, findSchemes } from '../../../shared/schemes.js';

const YES_NO = [['yes', 'Yes'], ['no', 'No']] as const;
type YesNo = 'yes' | 'no';

export default function Pension() {
  const L = useL();
  const [age, setAge] = useState('');
  const [bpl, setBpl] = useState<YesNo>();
  const [widow, setWidow] = useState<YesNo>();
  const [disability, setDisability] = useState<YesNo>();
  const [shown, setShown] = useState(false);
  const [error, setError] = useState('');
  const answered = !!age.trim() && bpl && widow && disability;
  const found = shown ? findSchemes({ age: Number(age), bpl: bpl === 'yes', widow: widow === 'yes', disability: disability === 'yes' }) : [];
  const ask = (set: (v: YesNo) => void) => (v: YesNo) => { set(v); setShown(false); };

  return (
    <Screen back hero title="Pension and schemes" lead="Answer a few questions to see government schemes you may be able to get."
      footer={<BigButton label="Show schemes" disabled={!answered} onPress={() => setShown(true)} />}>
      <Notice icon="shield">Your answers stay on this phone. BolPay does not send them anywhere.</Notice>
      <Field label="Your age" value={age} onChangeText={v => { setAge(v.replace(/\D/g, '').slice(0, 3)); setShown(false); }} keyboardType="number-pad" />
      <Section>Do you have a BPL or Antyodaya ration card?</Section>
      <Choice options={YES_NO} value={bpl} onChange={ask(setBpl)} />
      <Section>Are you a widow?</Section>
      <Choice options={YES_NO} value={widow} onChange={ask(setWidow)} />
      <Section>Do you have a disability?</Section>
      <Choice options={YES_NO} value={disability} onChange={ask(setDisability)} />
      {error ? <Notice>{error}</Notice> : null}
      {shown ? <View style={{ gap: space.m }}>
        <Title>{found.length ? 'You may be able to get these' : 'No scheme matched your answers'}</Title>
        {found.length ? null : <Body muted>Your state may have its own schemes. Ask at your gram panchayat or municipal office.</Body>}
        {found.map(s => (
          <Card key={s.id}>
            <Body style={{ fontWeight: '600' }}>{s.title}</Body>
            <Body>{s.what}</Body>
            <Body muted>{s.why}</Body>
            <Body muted>{s.apply}</Body>
            <BigButton label="Open the official website" kind="secondary" onPress={() => Linking.openURL(s.url).catch(() => setError(L('Could not open the website. Ask a family member to help.')))} />
          </Card>
        ))}
        <Body muted>{L('The office that runs each scheme decides who gets it. This list was last checked on {date}.', { date: LAST_CHECKED })}</Body>
      </View> : null}
    </Screen>
  );
}
