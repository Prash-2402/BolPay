// Terms of use and privacy policy, in plain words. DRAFT: to be checked by a lawyer against India's DPDP Act
// before real users. When this text changes, raise TERMS_VERSION in state/onboarding.ts.
import { useLocalSearchParams } from 'expo-router';
import { Body, Card, Screen, Section } from '../components/ui';

export const LEGAL = {
  terms: { title: 'Terms of use', parts: [
    ['What BolPay does', 'BolPay helps you pay bills, recharge phones and send money to family by speaking. Licensed payment partners move the money. BolPay does not hold it.'],
    ['Your yes', 'BolPay reads every payment back to you and waits for a clear yes. Listen carefully before you say yes.'],
    ['Your PIN', 'You type your UPI PIN only in your own UPI app. BolPay never asks for it, and BolPay never calls you.'],
    ['Family helpers', 'A family member you invite can help with bills and see receipts. You can remove them at any time.'],
    ['When something goes wrong', 'If a payment fails or looks wrong, tell us from Help and safety. We will look into it with the payment partner.']
  ] },
  privacy: { title: 'Privacy policy', parts: [
    ['What we keep', 'Your mobile number, name, language, saved bills and payment receipts.'],
    ['What we never keep', 'Your UPI PIN, and recordings of what you say to BolPay.'],
    ['How we protect it', 'Consumer numbers and UPI IDs are stored encrypted. Voice notes you send to friends are deleted after 90 days.'],
    ['Who can see it', 'Only you, and the family members you choose. We do not sell your details or use them for advertising.'],
    ['Your choices', 'You can ask us from Help and safety to delete your account. It is removed within 30 days.']
  ] }
} as const;

export default function Legal() {
  const { doc } = useLocalSearchParams<{ doc: 'terms' | 'privacy' }>();
  const page = LEGAL[doc === 'privacy' ? 'privacy' : 'terms'];
  return (
    <Screen back hero title={page.title}>
      {page.parts.map(([head, text]) => <Card key={head}><Section>{head}</Section><Body>{text}</Body></Card>)}
    </Screen>
  );
}
