// Small "I am listening" strip for screens other than Home. Tap it to talk, or to say you have finished.
import { Pressable, View } from 'react-native';
import { Body, NoHold, useL, useT } from './ui';
import { Icon } from './brand';
import { colors, space } from '../theme';
import { Mic } from '../voice/use-talk';

export function TalkBar({ mic, partial, onPress, dark }: { mic: Mic; partial: string; onPress: () => void; dark?: boolean }) {
  const t = useT(), L = useL();
  const on = mic === 'listening', fg = dark ? colors.cream : colors.maroon, bg = dark ? colors.maroon : colors.cream;
  const text = on ? partial || t('listening') : mic === 'thinking' ? t('thinking') : L(mic === 'speaking' ? 'BolPay is speaking' : 'Tap to talk');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={on ? L('Tap when you finish') : text} onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.m, minHeight: 68, opacity: pressed ? .6 : 1 })}>
      <View style={{ width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: fg, backgroundColor: on ? fg : 'transparent' }}>
        <Icon name="mic" size={28} color={on ? bg : fg} />
      </View>
      {/* Not a live region: a screen reader reading along would talk into the open microphone. */}
      <NoHold><View style={{ flexShrink: 1 }}><Body>{text}</Body></View></NoHold>
    </Pressable>
  );
}
