// Logo, line icons and the wall of "speak" words, all taken from the web version.
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { colors, fonts } from '../theme';

const ICONS = {
  mic: '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V22m-4 0h8"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11"/>',
  muted: '<path d="M4 9h4l5-4v14l-5-4H4zM16 9l5 6M21 9l-5 6"/>',
  question: '<circle cx="12" cy="12" r="9"/><path d="M9.300 9.500a2.700 2.700 0 1 1 3.900 2.400c-.8.400-1.200.9-1.200 1.800m0 3h.01"/>',
  play: '<path d="M7 4v16l13-8z"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  more: '<circle cx="12" cy="5" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="12" cy="19" r="1.2"/>',
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3m8 0h3a1 1 0 0 1 1 1v3m0 8v3a1 1 0 0 1-1 1h-3m-8 0H5a1 1 0 0 1-1-1v-3M4 12h16"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  home: '<path d="m3 11 9-8 9 8M6 9v11h12V9m-8 11v-6h4v6"/>',
  back: '<path d="M20 12H5m6-6-6 6 6 6"/>',
  receipt: '<path d="M5 3h14v18l-3-2-4 2-4-2-3 2zM8 8h8m-8 4h8"/>',
  other: '<path d="M5 3h14v18l-3-2-4 2-4-2-3 2zM8 8h8m-8 4h8"/>', // a scanned bill that is not electricity, water or gas
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  phone: '<path d="M7 3H4a1 1 0 0 0-1 1c0 9 8 17 17 17a1 1 0 0 0 1-1v-3l-5-2-2 2a15 15 0 0 1-7-7l2-2z"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 6-3 7-3 9h18c0-2-3-3-3-9m-8 12a2 2 0 0 0 4 0"/>',
  alert: '<path d="m12 3 10 17H2zM12 9v5m0 3h.01"/>',
  electricity: '<path d="M13 2 5 13h6l-1 9 9-12h-7z"/>',
  water: '<path d="M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13z"/>',
  gas: '<path d="M12 2c1 5 7 8 7 13a7 7 0 0 1-14 0c0-3 2-6 4-8 0 3 1 4 2 4 2-3 2-6 1-9z"/>',
  mobile: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10 5h4m-2 14h.01"/>',
  shield: '<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6zM9 12l2 2 4-4"/>',
  family: '<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2 20c0-4 2.5-6 6-6s6 2 6 6m1-6c4-1 7 1 7 5"/>',
  circle: '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="17" r="2.5"/><circle cx="19" cy="17" r="2.5"/><path d="M9.5 7 6.5 14.500M14.500 7l3 7.500M8 18h8"/>',
  money: '<path d="M7 4h10M7 8.500h10M8 4c7 0 7 9 0 9h-1l8 8"/>',
  send: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
  heart: '<path d="M12 20C5 15 3 12 3 8.500a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1c0 3.500-2 6.500-9 11.500z"/>',
  thumb: '<path d="M7 11v9H3v-9zm0 0 4-8c2 0 3 1 3 3l-.5 4H19c1.500 0 2 1 2 2l-1.500 6c-.3 1.200-1 2-2.500 2H7"/>',
  settings: '<path d="M4 7h9m5 0h2M4 17h2m5 0h9"/><circle cx="15.5" cy="7" r="2.5"/><circle cx="8.5" cy="17" r="2.5"/>',
  flag: '<path d="M5 21V4h13l-3 4 3 4H5"/>',
  shop: '<path d="M3 9 5 4h14l2 5M3 9h18M3 9c0 2 1.500 3 3 3s3-1 3-3c0 2 1.500 3 3 3s3-1 3-3c0 2 1.500 3 3 3s3-1 3-3M5 12v8h14v-8M10 20v-5h4v5"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M17 20h4M20 17v3"/>'
};
export type IconName = keyof typeof ICONS;

export const Icon = memo(function Icon({ name, size = 26, color = colors.ink, weight = 1.6 }: { name: IconName; size?: number; color?: string; weight?: number }) {
  return <SvgXml style={{ flexShrink: 0 }} width={size} height={size} xml={`<svg viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${weight}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`} />;
});

export const Logo = memo(function Logo({ height = 40, color = colors.maroon }: { height?: number; color?: string }) {
  return <SvgXml height={height} width={height * 350 / 480} xml={`<svg viewBox="70 0 350 480" fill="none" stroke="${color}" stroke-linecap="round" stroke-linejoin="round"><path stroke-width="29" d="M222 59H166Q105 59 105 122V454C150 424 205 437 262 428C335 417 385 382 385 331C385 280 335 238 266 239C190 259 105 286 105 340"/><path stroke-width="29" d="M266 239C315 222 338 192 338 157Q338 138 327 120"/><path stroke-width="13" d="M255 46Q272 60 255 75"/><path stroke-width="15" d="M284 34Q308 60 284 87"/><path stroke-width="16" d="M310 18Q347 60 310 104"/></svg>`} />;
});

const WORDS = ['बोलिए', 'பேசுங்கள்', 'বলুন', 'మాట్లాడండి', 'બોલો', 'ಮಾತನಾಡಿ', 'ਬੋਲੋ', 'സംസാരിക്കൂ', 'କୁହନ୍ତୁ', 'बोला', 'بولیے', 'কওক', 'बोल्नुहोस्', 'Speak'];
// Background only, so screen readers skip it. dim: behind content that must stay easy to read.
export const ScriptWall = memo(function ScriptWall({ count = 70, dim = false }: { count?: number; dim?: boolean }) {
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" aria-hidden style={[StyleSheet.absoluteFill, s.wall]}>
      {Array.from({ length: count }, (_, i) => {
        const [size, opacity] = (i + 1) % 7 === 0 ? [52, .1] : (i + 1) % 5 === 0 ? [20, .24] : (i + 1) % 3 === 0 ? [40, .17] : [27, .12];
        return <Text key={i} allowFontScaling={false} style={{ fontFamily: fonts.serif, fontSize: size, lineHeight: size * 1.5, opacity: dim ? opacity * .38 : opacity, color: colors.cream }}>{WORDS[(i * 5) % WORDS.length]}</Text>;
      })}
    </View>
  );
});
const s = StyleSheet.create({ wall: { overflow: 'hidden', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 28, marginHorizontal: -36 } });
