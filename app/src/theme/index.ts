// Warm cream pages, plum ink and buttons, soft blush and sage accents. Rounded cards instead of hairline boxes.
// `maroon` and `cream` keep their old names so every screen picks up the new colours: maroon is now plum.
export const colors = {
  maroon: '#4B303A', cream: '#FBF7F2', ivory: '#FBF7F2', ink: '#3B2730', muted: '#6A555B',
  line: '#E9DDD6', creamLine: '#FBF7F24D', creamSoft: '#FBF7F2CC',
  card: '#FFFDFA', blush: '#F2E0D6', sage: '#DDE4D6', sageInk: '#3D5133',
  ok: '#1E6B3A', danger: '#A11D1D', white: '#FFFFFF'
};
// Deep plum into dusty rose, with a blush glow. Cream text stays readable on every stop (at least 4.5:1 on the lightest).
// hero: full screens (boot, intro). card: the top of home and sign-in screens. plumDeep: the floating tab bar.
export const gradients = {
  hero: { stops: [['0', '#1F1218'], ['0.45', '#4B303A'], ['0.82', '#73444F'], ['1', '#8E5664']] as [string, string][], glow: ['0.5', '0.42'], glowColor: '#F2E0D6', glowOpacity: 0.28 },
  card: { stops: [['0', '#26161D'], ['0.55', '#4B303A'], ['1', '#7A4A58']] as [string, string][], glow: ['0.85', '0.9'], glowColor: '#F2E0D6', glowOpacity: 0.22 }
};
export const plumDeep = '#1F1218';
// Newsreader for headings and amounts, Manrope for everything else (loaded in app/_layout.tsx).
// They cover Latin only; Hindi, Tamil and Bengali letters fall back to the phone's Noto fonts.
export const fonts = { serif: 'Newsreader_400Regular', serifMedium: 'Newsreader_500Medium', sans: 'Manrope_400Regular', medium: 'Manrope_600SemiBold' };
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
