// Drawn picture for the boot screen: an older couple, he speaks into the phone and BolPay listens.
// Decorative only, so screen readers skip it; the words on the screen say what BolPay does.
import { memo } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

const SKIN_A = '#B98260', SKIN_B = '#A16C4C', HAIR = '#D8D1CA', HAIR_SHADE = '#BDB4AC', LINE = '#3B2730';
const XML = `<svg viewBox="0 0 360 400" fill="none" stroke-linecap="round" stroke-linejoin="round">
  <defs><clipPath id="round"><circle cx="180" cy="215" r="165"/></clipPath></defs>
  <circle cx="180" cy="215" r="165" fill="#FBF7F2"/>
  <circle cx="180" cy="215" r="165" fill="#F2E0D6" opacity=".35"/>
  <g transform="translate(212 34)">
    <rect width="118" height="70" rx="24" fill="#4B303A"/>
    <path d="M28 70 18 92 46 70" fill="#4B303A"/>
    <g stroke="#FBF7F2" stroke-width="6">
      <path d="M33 30v10M47 22v26M61 16v38M75 24v22M89 30v10"/>
    </g>
  </g>
  <g stroke="#4B303A" stroke-width="5" opacity=".75">
    <path d="M209 186q14-14 4-34"/>
    <path d="M222 192q24-24 8-56"/>
    <path d="M236 197q34-34 12-78" opacity=".55"/>
  </g>
  <g clip-path="url(#round)">
  <path d="M40 400c0-78 28-116 88-120 60 4 88 42 88 120z" fill="#8E4A5C"/>
  <path d="M84 292c26 30 62 52 104 64l10 44h-38c-14-40-48-74-82-94z" fill="#A5596C"/>
  <path d="M84 292c26 30 62 52 104 64" stroke="#E0AE4C" stroke-width="7"/>
  <path d="M112 280h32v-26h-32z" fill="${SKIN_A}"/>
  <path d="M112 282q16 12 32 0" stroke="#7C4B3A" stroke-width="2" opacity=".5"/>
  <circle cx="128" cy="214" r="40" fill="${SKIN_A}"/>
  <circle cx="84" cy="192" r="19" fill="${HAIR_SHADE}"/>
  <path d="M88 214c-4-40 22-60 44-58 26 2 42 22 37 54-10-22-24-32-40-34-14 4-28 16-41 38z" fill="${HAIR}"/>
  <path d="M129 157c-2 10-2 18 0 26" stroke="${HAIR_SHADE}" stroke-width="2.5"/>
  <circle cx="129" cy="196" r="4" fill="#A11D1D"/>
  <path d="M110 214q6 5 12 0M136 214q6 5 12 0" stroke="${LINE}" stroke-width="3"/>
  <path d="M117 233q12 9 24 0" stroke="${LINE}" stroke-width="3"/>
  <circle cx="110" cy="226" r="6" fill="#D98C78" opacity=".45"/><circle cx="148" cy="226" r="6" fill="#D98C78" opacity=".45"/>
  <circle cx="89" cy="226" r="4.5" fill="#E0AE4C"/>
  <path d="M176 400c0-80 26-118 84-122 58 4 84 42 84 122z" fill="#E9DCC8"/>
  <path d="M206 292c18-8 36-12 54-12s36 4 54 12l18 108H190z" fill="#5E6F52"/>
  <path d="M260 282v118" stroke="#E9DCC8" stroke-width="16"/>
  <path d="M245 278h30v-24h-30z" fill="${SKIN_B}"/>
  <circle cx="260" cy="216" r="38" fill="${SKIN_B}"/>
  <path d="M222 214c0-10 3-18 8-24M298 214c0-10-3-18-8-24" stroke="${HAIR}" stroke-width="12"/>
  <path d="M232 192c8-10 18-14 28-14s20 4 28 14" stroke="${HAIR_SHADE}" stroke-width="3" opacity=".7"/>
  <circle cx="246" cy="214" r="11" stroke="${LINE}" stroke-width="3"/><circle cx="274" cy="214" r="11" stroke="${LINE}" stroke-width="3"/>
  <path d="M257 214h6M235 212l-12-3M285 212l12-3" stroke="${LINE}" stroke-width="3"/>
  <path d="M245 234q15-9 30 0q-15 5-30 0z" fill="${HAIR}"/>
  <path d="M252 244q8 5 16 0" stroke="${LINE}" stroke-width="3"/>
  <path d="M202 300c-16 2-22-18-18-40l10-28" stroke="#E9DCC8" stroke-width="22"/>
  <path d="M202 300c-16 2-22-18-18-40l10-28" stroke="#D7C7AE" stroke-width="2" opacity=".6"/>
  <g transform="rotate(-18 214 214)">
    <rect x="199" y="186" width="30" height="54" rx="7" fill="#2E2328"/>
    <rect x="203" y="192" width="22" height="40" rx="3" fill="#F2E0D6"/>
    <path d="M211 208v10m6-14v18" stroke="#4B303A" stroke-width="2.5"/>
  </g>
  <circle cx="196" cy="234" r="12" fill="${SKIN_B}"/>
  </g>
</svg>`;

export const Elders = memo(function Elders({ size = 320 }: { size?: number }) {
  return (
    <View importantForAccessibility="no-hide-descendants" aria-hidden accessibilityElementsHidden>
      <SvgXml width={size} height={size * 400 / 360} xml={XML} />
    </View>
  );
});
