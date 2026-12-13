// Near-black to wine gradient with a faint glow, drawn with react-native-svg (no extra package).
// Sits behind content as a background; screen readers skip it.
import { memo, useId } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { BlurTargetView } from 'expo-blur';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { gradients } from '../theme';
import { useGlassTarget } from './glass';

export const Glow = memo(function Glow({ tone = 'hero', style }: { tone?: keyof typeof gradients; style?: ViewStyle }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, ''); // ids are shared across the page on web, so each glow needs its own
  const g = gradients[tone], target = useGlassTarget();
  return (
    // Inside a GlassScope the gradient is the blur target, so the glass on top of it frosts it.
    <BlurTargetView ref={target ?? undefined} pointerEvents="none" importantForAccessibility="no-hide-descendants" aria-hidden style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={'l' + id} x1="0" y1="0" x2="1" y2="1">
            {g.stops.map(([at, color]) => <Stop key={at} offset={at} stopColor={color} />)}
          </LinearGradient>
          <RadialGradient id={'r' + id} cx={g.glow[0]} cy={g.glow[1]} r="0.62">
            <Stop offset="0" stopColor={g.glowColor} stopOpacity={g.glowOpacity} />
            <Stop offset="1" stopColor={g.glowColor} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill={`url(#l${id})`} />
        <Rect x="0" y="0" width="100" height="100" fill={`url(#r${id})`} />
      </Svg>
    </BlurTargetView>
  );
});
