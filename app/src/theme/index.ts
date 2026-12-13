// Light grey pages, near-black buttons and text, white cards, and a near-black into wine gradient for heroes.
// The old names stay so every screen picks up the new colours: `maroon` is now the near-black, `cream` is white,
// and `blush` is a soft pink for icon badges.
export const colors = {
  maroon: '#17120F', cream: '#FFFFFF', ivory: '#F3F1EF', ink: '#17120F', muted: '#6B6560',
  line: '#E6E1DD', creamLine: '#FFFFFF4D', creamSoft: '#FFFFFFD9',
  card: '#FFFFFF', blush: '#F6DCE7', sage: '#DFF1DC', sageInk: '#1E6B2F', accent: '#8A0A45',
  ok: '#1E6B3A', danger: '#A11D1D', white: '#FFFFFF'
};
// Near-black at the top left into deep wine-magenta at the bottom right, with only a faint glow.
// Every stop is dark, so white text is well above 4.5:1 everywhere on it.
// hero: full screens (boot, intro). card: the top of home and sign-in screens. plumDeep: the floating tab bar.
export const gradients = {
  hero: { stops: [['0', '#111111'], ['0.35', '#2A0B1C'], ['0.7', '#4A0628'], ['1', '#6A0035']] as [string, string][], glow: ['0.85', '0.95'], glowColor: '#9A1050', glowOpacity: 0.18 },
  card: { stops: [['0', '#111111'], ['0.5', '#3A0A24'], ['1', '#6A0035']] as [string, string][], glow: ['0.9', '0.95'], glowColor: '#9A1050', glowOpacity: 0.15 }
};
export const plumDeep = '#111111';
// Unbounded, a wide futuristic face, for headings and amounts (`serif` is the display face; the name is kept so
// screens need no change). Manrope for sentences and buttons, so long lines stay easy to read. Loaded in app/_layout.tsx.
// Both cover Latin only; Hindi, Tamil and Bengali letters fall back to the phone's Noto fonts.
export const fonts = { serif: 'Unbounded_500Medium', serifMedium: 'Unbounded_600SemiBold', sans: 'Manrope_400Regular', medium: 'Manrope_600SemiBold' };
export const tight = (size: number) => -Math.round(size * .025 * 10) / 10; // headline letter spacing, a little tighter as in the references
const SCALE = { 1: 1, 2: 1.15, 3: 1.3 } as const;
// Three text sizes (profile text size 1–3), on top of the phone's own font size (fontScale). Together they stop at 1.6,
// and big titles at 1.15, so long Tamil words still fit on one line and buttons stay on the screen.
export const type = (step: 1 | 2 | 3 = 1, fontScale = 1) => {
  const total = (SCALE[step] ?? 1) * fontScale, k = Math.min(total, 1.6) / fontScale, big = Math.min(total, 1.15) / fontScale;
  return { small: 16 * k, body: 19 * k, lead: 24 * Math.min(k, 1.3 / fontScale), title: 30 * big, amount: 50 * big };
};
export const space = { xs: 4, s: 8, m: 16, l: 24, xl: 40 };
export const radius = { field: 16, card: 22, button: 20, pill: 999 };
export const COMPANION_NAME = 'Saathi'; // placeholder, chosen later
