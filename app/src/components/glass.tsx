// Frosted glass panels (expo-blur). A GlassScope wraps a gradient area: its Glow becomes the thing the
// glass blurs (Android only blurs a marked BlurTargetView), and every Glass inside it blurs that gradient.
// Outside a scope (the tab bar over a page) Android shows a tinted panel instead; iOS and web still blur.
import { ReactNode, RefObject, createContext, useContext, useRef } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { BlurView } from './blur';

const Target = createContext<RefObject<View | null> | null>(null);
export const useGlassTarget = () => useContext(Target);

export function GlassScope({ style, children }: { style?: ViewStyle | ViewStyle[]; children: ReactNode }) {
  const ref = useRef<View>(null);
  return <Target.Provider value={ref}><View style={style}>{children}</View></Target.Provider>;
}

// light: white frost on the gradient. dark: smoked glass over light pages (the tab bar).
export function Glass({ tone = 'light', radius = 24, intensity = 28, style, children }: { tone?: 'light' | 'dark'; radius?: number; intensity?: number; style?: ViewStyle | ViewStyle[]; children?: ReactNode }) {
  const target = useGlassTarget();
  const light = tone === 'light';
  return (
    <View style={[{ borderRadius: radius, overflow: 'hidden', borderWidth: 1, borderColor: light ? '#FFFFFF3D' : '#FFFFFF26' }, style]}>
      {BlurView ? <BlurView pointerEvents="none" intensity={intensity} tint={light ? 'light' : 'dark'} blurTarget={target ?? undefined}
        blurMethod={target ? 'dimezisBlurViewSdk31Plus' : 'none'} style={[StyleSheet.absoluteFill, { borderRadius: radius }]} /> : null}
      {/* The tint keeps text readable where the blur is weak or missing. */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, backgroundColor: light ? '#FFFFFF12' : '#111111B8' }]} />
      {/* A thin highlight along the top edge, as light catches glass. */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: radius / 2, right: radius / 2, height: 1, backgroundColor: light ? '#FFFFFF66' : '#FFFFFF33' }} />
      {children}
    </View>
  );
}
