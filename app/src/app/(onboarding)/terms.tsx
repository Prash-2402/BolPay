// Terms before sign-in: what BolPay promises, links to the full terms and privacy policy, and one clear agreement.
import { useState } from 'react';
import { router } from 'expo-router';
import { View } from 'react-native';
import { BigButton, Body, Card, Checkbox, Row, Screen, Section } from '../../components/ui';
import { Icon } from '../../components/brand';
import { agreeToTerms } from '../../state/onboarding';
import { colors, space } from '../../theme';

export default function Terms() {
  const [agreed, setAgreed] = useState(false);
  const next = async () => { await agreeToTerms(); router.replace('/language'); };
  return (
    <Screen title="Before you begin" footer={<>
      <Checkbox label="I have read and agree to the terms of use and privacy policy" checked={agreed} onChange={setAgreed} />
      <BigButton label="Agree and continue" disabled={!agreed} onPress={next} />
    </>}>
      <Body muted>Here is how BolPay keeps you and your money safe.</Body>
      <Card>
        <View style={{ flexDirection: 'row', gap: space.m, alignItems: 'center' }}>
          <Icon name="shield" size={32} color={colors.maroon} />
          <View style={{ flex: 1 }}><Body>Your UPI PIN never comes to BolPay</Body></View>
        </View>
        <Body muted>You type it only in your own UPI app. BolPay never calls you.</Body>
      </Card>
      <Section>Read in full</Section>
      <Row icon="receipt" title="Terms of use" onPress={() => router.push({ pathname: '/legal', params: { doc: 'terms' } })} />
      <Row icon="shield" title="Privacy policy" onPress={() => router.push({ pathname: '/legal', params: { doc: 'privacy' } })} />
    </Screen>
  );
}
