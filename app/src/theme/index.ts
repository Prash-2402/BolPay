// Warm cream pages, plum ink and buttons, soft blush and sage accents. Rounded cards instead of hairline boxes.
// `maroon` and `cream` keep their old names so every screen picks up the new colours: maroon is now plum.
export const colors = {
  maroon: '#4B303A', cream: '#FBF7F2', ivory: '#FBF7F2', ink: '#3B2730', muted: '#6A555B',
  line: '#E9DDD6', creamLine: '#FBF7F24D', creamSoft: '#FBF7F2CC',
  card: '#FFFDFA', blush: '#F2E0D6', sage: '#DDE4D6', sageInk: '#3D5133',
  ok: '#1E6B3A', danger: '#A11D1D', white: '#FFFFFF'
};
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
