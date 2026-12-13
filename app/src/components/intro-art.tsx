// Drawn pictures for the three intro slides, in the boot picture's style: older Indian people using BolPay.
// 1 speak: a grandmother says what she needs into her phone. 2 confirm: a grandfather hears the bill read back
// and says yes. 3 family: a granddaughter sits close while the grandmother keeps her PIN to herself.
// Decorative only, so screen readers skip them; each slide's words say the same thing.
import { memo } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

const SKIN_A = '#B98260', SKIN_B = '#A16C4C', SKIN_C = '#C58B65', HAIR = '#D8D1CA', HAIR_SHADE = '#BDB4AC', DARK_HAIR = '#2B1F1A';
const INK = '#17120F', WINE = '#6A0035', WINE_2 = '#8A0A45', GOLD = '#E0AE4C', CREAM = '#E9DCC8', CREAM_2 = '#D7C7AE';
const OK = '#1E6B3A', BLUSH = '#F6DCE7', CHEEK = '#D98C78';

// The round white backdrop every scene sits in; figures are clipped to it.
const frame = (body: string, outside = '') => `<svg viewBox="0 0 360 360" fill="none" stroke-linecap="round" stroke-linejoin="round">
  <defs><clipPath id="c"><circle cx="180" cy="190" r="160"/></clipPath></defs>
  <circle cx="180" cy="190" r="160" fill="#FFFFFF"/>
  <circle cx="180" cy="190" r="160" fill="${BLUSH}" opacity=".35"/>
  <g clip-path="url(#c)">${body}</g>
  ${outside}
</svg>`;

// A rounded speech bubble at x, y with its tail at the bottom left or right.
const bubble = (x: number, y: number, w: number, h: number, tail: 'left' | 'right', fill = INK) => {
  const tx = tail === 'left' ? x + 26 : x + w - 26, dir = tail === 'left' ? -1 : 1;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="${fill}"/>
  <path d="M${tx - 10} ${y + h - 1} L${tx + dir * 12} ${y + h + 20} L${tx + 12} ${y + h - 1}z" fill="${fill}"/>`;
};

// An older woman: saree with gold border, grey bun, bindi. cx, cy is the middle of her face.
const grandmother = (cx: number, cy: number, talking = false) => `
  <path d="M${cx - 110} 380c0-84 34-124 110-128 76 4 110 44 110 128z" fill="${WINE}"/>
  <path d="M${cx - 64} ${cy + 86}c30 36 74 60 124 74l10 40h-40c-16-40-58-76-94-98z" fill="${WINE_2}"/>
  <path d="M${cx - 64} ${cy + 86}c30 36 74 60 124 74" stroke="${GOLD}" stroke-width="7"/>
  <path d="M${cx - 16} ${cy + 72}h32v-30h-32z" fill="${SKIN_A}"/>
  <circle cx="${cx}" cy="${cy}" r="44" fill="${SKIN_A}"/>
  <circle cx="${cx - 50}" cy="${cy - 24}" r="21" fill="${HAIR_SHADE}"/>
  <path d="M${cx - 44} ${cy}c-4-44 24-66 48-64 28 2 46 24 40 60-11-24-26-35-44-37-15 4-30 18-44 41z" fill="${HAIR}"/>
  <circle cx="${cx}" cy="${cy - 18}" r="4.5" fill="#A11D1D"/>
  <path d="M${cx - 20} ${cy}q6 5 12 0M${cx + 8} ${cy}q6 5 12 0" stroke="${INK}" stroke-width="3"/>
  ${talking ? `<ellipse cx="${cx}" cy="${cy + 22}" rx="8" ry="6" fill="${INK}"/>` : `<path d="M${cx - 12} ${cy + 20}q12 9 24 0" stroke="${INK}" stroke-width="3"/>`}
  <circle cx="${cx - 20}" cy="${cy + 13}" r="6" fill="${CHEEK}" opacity=".45"/><circle cx="${cx + 20}" cy="${cy + 13}" r="6" fill="${CHEEK}" opacity=".45"/>
  <circle cx="${cx - 43}" cy="${cy + 14}" r="4.5" fill="${GOLD}"/>`;

// An older man: cream kurta with a green vest, white hair at the sides, glasses and a moustache.
const grandfather = (cx: number, cy: number) => `
  <path d="M${cx - 104} 380c0-84 28-124 104-128 76 4 104 44 104 128z" fill="${CREAM}"/>
  <path d="M${cx - 68} ${cy + 96}c22-10 44-14 68-14s46 4 68 14l20 110H${cx - 88}z" fill="#5E6F52"/>
  <path d="M${cx} ${cy + 86}v120" stroke="${CREAM}" stroke-width="18"/>
  <path d="M${cx - 16} ${cy + 70}h32v-28h-32z" fill="${SKIN_B}"/>
  <circle cx="${cx}" cy="${cy}" r="42" fill="${SKIN_B}"/>
  <path d="M${cx - 42} ${cy - 2}c0-11 3-20 9-27M${cx + 42} ${cy - 2}c0-11-3-20-9-27" stroke="${HAIR}" stroke-width="13"/>
  <path d="M${cx - 30} ${cy - 26}c9-11 20-16 30-16s21 5 30 16" stroke="${HAIR_SHADE}" stroke-width="3" opacity=".7"/>
  <circle cx="${cx - 15}" cy="${cy - 2}" r="12" stroke="${INK}" stroke-width="3"/><circle cx="${cx + 15}" cy="${cy - 2}" r="12" stroke="${INK}" stroke-width="3"/>
  <path d="M${cx - 3} ${cy - 2}h6M${cx - 27} ${cy - 4}l-13-3M${cx + 27} ${cy - 4}l13-3" stroke="${INK}" stroke-width="3"/>
  <path d="M${cx - 16} ${cy + 20}q16-10 32 0q-16 6-32 0z" fill="${HAIR}"/>
  <path d="M${cx - 9} ${cy + 30}q9 6 18 0" stroke="${INK}" stroke-width="3"/>`;

// A phone held upright, its screen drawn by `screen` in a 0..56 by 0..96 box.
const phone = (x: number, y: number, screen: string, rotate = 0) => `
  <g transform="translate(${x} ${y}) rotate(${rotate})">
    <rect x="-6" y="-8" width="68" height="114" rx="12" fill="${INK}"/>
    <rect x="0" y="0" width="56" height="96" rx="6" fill="#FFFFFF"/>
    ${screen}
  </g>`;

// The rupee sign, drawn so it looks the same on every phone whatever fonts it has.
const rupee = (x: number, y: number, s: number, color: string) => `
  <path d="M${x} ${y}h${s}M${x} ${y + s * .3}h${s}M${x + s * .1} ${y}q${s * .75} 0 ${s * .75} ${s * .3}q0 ${s * .32}-${s * .75} ${s * .32}l${s * .7} ${s * .7}"
    stroke="${color}" stroke-width="${Math.max(2.5, s * .14)}"/>`;
const tick = (cx: number, cy: number, r: number) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${OK}"/>
  <path d="M${cx - r * .45} ${cy}l${r * .3} ${r * .32}l${r * .6}-${r * .62}" stroke="#FFFFFF" stroke-width="${r * .28}"/>`;
const bars = (x: number, y: number, color: string) => `<g stroke="${color}" stroke-width="5">
  <path d="M${x} ${y - 5}v10M${x + 12} ${y - 12}v24M${x + 24} ${y - 17}v34M${x + 36} ${y - 11}v22M${x + 48} ${y - 5}v10"/></g>`;

// 1 Just say what you need: she holds the phone to her mouth and asks for her electricity bill.
const SPEAK = frame(`
  ${grandmother(156, 196, true)}
  <path d="M276 360c-2-60-18-92-40-112" stroke="${WINE_2}" stroke-width="30"/>
  ${phone(206, 150, `${bars(8, 48, WINE_2)}`, 12)}
  <circle cx="232" cy="250" r="15" fill="${SKIN_A}"/>`,
  `${bubble(214, 26, 124, 72, 'left', WINE)}
  <path d="M252 46l-12 20h12l-8 18 22-26h-12l8-12z" fill="${GOLD}"/>
  ${bars(276, 62, '#FFFFFF')}
  <g stroke="${INK}" stroke-width="4" opacity=".55"><path d="M268 150q14-12 10-30"/><path d="M284 158q24-22 16-52" opacity=".6"/></g>`);

// 2 BolPay reads it back and waits for your yes: the phone says the amount, he answers with a clear yes.
const CONFIRM = frame(`
  ${grandfather(140, 200)}
  <path d="M228 360c4-50 10-80 18-104" stroke="${CREAM}" stroke-width="30"/>
  ${phone(222, 148, `
    <circle cx="28" cy="20" r="11" fill="${BLUSH}"/>
    <path d="M30 11l-7 11h6l-4 9 10-12h-6l4-8z" fill="${WINE_2}"/>
    ${rupee(15, 40, 26, INK)}
    <rect x="10" y="78" width="36" height="10" rx="5" fill="${OK}"/>`)}
  <circle cx="250" cy="262" r="15" fill="${SKIN_B}"/>`,
  `${bubble(26, 34, 86, 62, 'right', OK)}
  <path d="M50 64l12 12 24-24" stroke="#FFFFFF" stroke-width="8"/>
  ${bubble(236, 28, 98, 62, 'left', INK)}
  ${rupee(252, 46, 22, '#FFFFFF')}
  <path d="M290 50q10 9 0 18M302 44q16 15 0 30" stroke="#FFFFFF" stroke-width="4"/>`);

// 3 Your family stays close, your PIN stays yours: the granddaughter leans in, the lock stays on Nani's phone.
const FAMILY = frame(`
  <path d="M168 380c0-74 26-110 92-114 66 4 92 40 92 114z" fill="#3D5A6C"/>
  <path d="M248 272h24v-48h-24z" fill="${SKIN_C}"/>
  <circle cx="260" cy="190" r="38" fill="${SKIN_C}"/>
  <path d="M222 196c-6-40 16-60 40-60 26 0 44 20 38 54-6-18-18-30-36-32-14 10-26 22-42 38z" fill="${DARK_HAIR}"/>
  <path d="M296 186c10 30 6 60-6 80" stroke="${DARK_HAIR}" stroke-width="14"/>
  <path d="M246 192q6 5 12 0M268 192q6 5 12 0" stroke="${INK}" stroke-width="3"/>
  <path d="M252 210q10 8 20 0" stroke="${INK}" stroke-width="3"/>
  <circle cx="246" cy="204" r="5" fill="${CHEEK}" opacity=".45"/><circle cx="282" cy="204" r="5" fill="${CHEEK}" opacity=".45"/>
  ${grandmother(124, 206)}
  <path d="M220 300c-30-6-54-14-70-30" stroke="#3D5A6C" stroke-width="24"/>
  <circle cx="146" cy="266" r="13" fill="${SKIN_C}"/>
  ${phone(148, 270, `
    <rect x="16" y="30" width="24" height="20" rx="4" fill="${WINE_2}"/>
    <path d="M20 30v-6a8 8 0 0 1 16 0v6" stroke="${WINE_2}" stroke-width="4"/>
    <circle cx="28" cy="40" r="3" fill="#FFFFFF"/>`, -8)}
  <circle cx="170" cy="330" r="15" fill="${SKIN_A}"/>`,
  `${bubble(150, 22, 80, 62, 'left', WINE)}
  <path d="M190 72c-16-12-24-20-24-29 0-6 5-11 11-11 5 0 9 3 13 8 4-5 8-8 13-8 6 0 11 5 11 11 0 9-8 17-24 29z" fill="#FFFFFF"/>`);

const ART = { speak: SPEAK, confirm: CONFIRM, family: FAMILY };
export type IntroArtName = keyof typeof ART;

export const IntroArt = memo(function IntroArt({ name, size }: { name: IntroArtName; size: number }) {
  return (
    <View importantForAccessibility="no-hide-descendants" aria-hidden accessibilityElementsHidden>
      <SvgXml width={size} height={size} xml={ART[name]} />
    </View>
  );
});
