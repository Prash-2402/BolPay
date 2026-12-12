import { View } from 'react-native';
import { Body, Screen, useL, useType } from '../../components/ui';
import { colors, fonts, space } from '../../theme';

const LESSONS = [
  ['BolPay never calls you', 'If a caller says they are from BolPay, a bank or the electricity office and asks you to pay, put the phone down.'],
  ['Never share your PIN or code', 'You type your UPI PIN only in your own UPI app. Nobody else ever needs it.'],
  ['Nobody needs to see your screen', 'Never install an app because a caller asked you to.'],
  ['You never need a PIN to receive money', 'If someone asks for your PIN, they are taking money from you.'],
  ['When in doubt, stop', 'Stop all payments, then talk to your family.']
];

export default function Lessons() {
  const L = useL(), ty = useType();
  return (
    <Screen dark back title="Stay safe from scams">
      {LESSONS.map(([head, text]) => (
        <View key={head} style={{ borderTopWidth: 1, borderColor: colors.creamLine, paddingTop: space.m, gap: space.xs }}>
          <Body style={{ fontFamily: fonts.serif, fontSize: ty.lead, lineHeight: ty.lead * 1.4 }}>{L(head)}</Body><Body muted>{text}</Body>
        </View>
      ))}
    </Screen>
  );
}
