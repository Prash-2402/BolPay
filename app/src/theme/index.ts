// Light grey pages, near-black buttons and text, white cards, and a deep red into orange gradient for heroes.
// The old names stay so every screen picks up the new colours: `maroon` is now the near-black, `cream` is white,
// and `blush` is a soft peach for icon badges.
export const colors = {
  maroon: '#17120F', cream: '#FFFFFF', ivory: '#F3F1EF', ink: '#17120F', muted: '#6B6560',
  line: '#E6E1DD', creamLine: '#FFFFFF4D', creamSoft: '#FFFFFFD9',
  card: '#FFFFFF', blush: '#FDE6D6', sage: '#DFF1DC', sageInk: '#1E6B2F', accent: '#D9541A',
  ok: '#1E6B3A', danger: '#A11D1D', white: '#FFFFFF'
};
// Deep red into orange with a warm peach glow. The lightest stop is kept dark enough that white text stays
// at least 4.5:1 on it; the bright orange of the reference shots would not be readable for older eyes.
// hero: full screens (boot, intro). card: the top of home and sign-in screens. plumDeep: the floating tab bar.
export const gradients = {
  hero: { stops: [['0', '#3D0A04'], ['0.4', '#8A1C0A'], ['0.78', '#B8380F'], ['1', '#C94A16']] as [string, string][], glow: ['0.5', '0.36'], glowColor: '#FFB070', glowOpacity: 0.3 },
  card: { stops: [['0', '#2A0703'], ['0.55', '#8A1C0A'], ['1', '#C94A16']] as [string, string][], glow: ['0.9', '0.95'], glowColor: '#FFB070', glowOpacity: 0.28 }
};
export const plumDeep = '#141110';
// One sans family, like the reference shots: Manrope medium for headings and amounts (`serif` is the display
// face, the name is kept so screens need no change), regular for text. Loaded in app/_layout.tsx.
// Manrope covers Latin only; Hindi, Tamil and Bengali letters fall back to the phone's Noto fonts.
export const fonts = { serif: 'Manrope_500Medium', serifMedium: 'Manrope_600SemiBold', sans: 'Manrope_400Regular', medium: 'Manrope_600SemiBold' };
export const tight = (size: number) => -Math.round(size * .025 * 10) / 10; // headline letter spacing, a little tighter as in the references
const SCALE = { 1: 1, 2: 1.15, 3: 1.3 } as const;
// Three text sizes (profile text size 1–3), on top of the phone's own font size (fontScale). Together they stop at 1.6,
// and big titles at 1.15, so long Tamil words still fit on one line and buttons stay on the screen.
export const type = (step: 1 | 2 | 3 = 1, fontScale = 1) => {
  const total = (SCALE[step] ?? 1) * fontScale, k = Math.min(total, 1.6) / fontScale, big = Math.min(total, 1.15) / fontScale;
  return { small: 16 * k, body: 19 * k, lead: 24 * Math.min(k, 1.3 / fontScale), title: 34 * big, amount: 56 * big };
};
export const space = { xs: 4, s: 8, m: 16, l: 24, xl: 40 };
export const radius = { field: 16, card: 22, button: 20, pill: 999 };
export const COMPANION_NAME = 'Saathi'; // placeholder, chosen later
