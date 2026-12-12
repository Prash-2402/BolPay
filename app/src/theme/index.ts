// Same palette and type as the web version (public/css/styles.css).
export const colors = {
  maroon: '#461222', cream: '#F5EFDB', ivory: '#EFEEE8', ink: '#33241F', muted: '#6B5C55', line: '#33241F26', creamLine: '#F5EFDB4D',
  creamSoft: '#F5EFDBCC', ok: '#1E6B3A', danger: '#A11D1D', white: '#FFFFFF'
};
export const fonts = { serif: 'serif', sans: 'sans-serif', medium: 'sans-serif-medium' }; // Android's Noto fonts cover all four scripts
const SCALE = { 1: 1, 2: 1.15, 3: 1.3 } as const;
// Three text sizes (profile text size 1–3).
export const type = (step: 1 | 2 | 3 = 1) => { const k = SCALE[step] ?? 1; return { small: 16 * k, body: 19 * k, lead: 24 * k, title: 32 * k, amount: 56 * k }; };
export const space = { xs: 4, s: 8, m: 16, l: 24, xl: 40 };
export const COMPANION_NAME = 'Saathi'; // placeholder, chosen later
