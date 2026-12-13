// Check balance. BolPay cannot see anyone's bank balance: Cashfree gives no access to it, and the balance needs
// the person's UPI PIN, which BolPay never asks for. So this screen never shows a number. It says where the
// balance can be seen safely: in their own UPI app, or by dialling NPCI's *99# service from the bank-linked SIM.
import { Linking } from 'react-native';
import { useState } from 'react';
import { BigButton, Body, Card, Notice, Screen, Section } from '../components/ui';

export default function Balance() {
  const [error, setError] = useState('');
  return (
    <Screen back hero title="Check balance" lead="BolPay cannot see your bank balance, and never asks for your UPI PIN."
      footer={<BigButton label="Dial *99# for balance" onPress={() => Linking.openURL('tel:*99%23').catch(() => setError('This phone cannot dial from here. Dial *99# yourself.'))} />}>
      {error ? <Notice>{error}</Notice> : null}
      <Section>In your UPI app</Section>
      <Card>
        <Body>Open your UPI app, such as Google Pay, PhonePe or BHIM. Tap Check balance and type your UPI PIN there.</Body>
      </Card>
      <Section>From any phone</Section>
      <Card>
        <Body>Dial *99# from the phone number linked to your bank. Choose Check balance and type your UPI PIN when asked.</Body>
      </Card>
      <Notice icon="shield">Nobody from BolPay or your bank will ever ask you for your UPI PIN.</Notice>
    </Screen>
  );
}
