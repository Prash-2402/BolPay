// Pension and scheme finder: a short, checked list of central government schemes for older people, and the rules
// that say who may be eligible. Kept in code on purpose: BolPay does not scrape government websites at run time.
// Each entry links to its official site, where the person applies. Amounts are left out because states add their
// own share and change it; the official office decides eligibility, so results say "you may be eligible".
// Before release, check every rule and link against the official page and update LAST_CHECKED.
export const LAST_CHECKED = '2026-12-13';

// answers: { age: number, bpl: boolean, widow: boolean, disability: boolean }
export const SCHEMES = [
  {
    id: 'ignoaps',
    title: 'Old age pension (NSAP)',
    what: 'A monthly pension for people aged 60 or more from a BPL household.',
    why: 'You are 60 or older and have a BPL card.',
    apply: 'Apply at your gram panchayat, municipal office or your state pension portal.',
    url: 'https://nsap.nic.in/',
    eligible: a => a.age >= 60 && a.bpl
  },
  {
    id: 'ignwps',
    title: 'Widow pension (NSAP)',
    what: 'A monthly pension for widows aged 40 to 79 from a BPL household.',
    why: 'You are a widow aged 40 to 79 with a BPL card.',
    apply: 'Apply at your gram panchayat, municipal office or your state pension portal.',
    url: 'https://nsap.nic.in/',
    eligible: a => a.widow && a.age >= 40 && a.age <= 79 && a.bpl
  },
  {
    id: 'igndps',
    title: 'Disability pension (NSAP)',
    what: 'A monthly pension for people aged 18 to 79 with severe disability from a BPL household.',
    why: 'You have a disability, are aged 18 to 79 and have a BPL card.',
    apply: 'Apply at your gram panchayat, municipal office or your state pension portal.',
    url: 'https://nsap.nic.in/',
    eligible: a => a.disability && a.age >= 18 && a.age <= 79 && a.bpl
  },
  {
    id: 'ayushman70',
    title: 'Ayushman health cover for 70+',
    what: 'Free hospital treatment cover for every person aged 70 or more, whatever their income.',
    why: 'You are 70 or older.',
    apply: 'Get your Ayushman card on the official website or at a hospital that takes Ayushman.',
    url: 'https://beneficiary.nha.gov.in/',
    eligible: a => a.age >= 70
  },
  {
    id: 'scss',
    title: "Senior Citizens' Savings Scheme",
    what: 'A safe savings account for people aged 60 or more that pays interest every three months.',
    why: 'You are 60 or older.',
    apply: 'Open it at your post office or bank.',
    url: 'https://www.indiapost.gov.in/',
    eligible: a => a.age >= 60
  }
];

// The schemes these answers may qualify for, in list order. An age that is not a sensible number gives none.
export function findSchemes(answers) {
  const age = Number(answers?.age);
  if (!Number.isFinite(age) || age < 18 || age > 120) return [];
  const a = { age, bpl: !!answers.bpl, widow: !!answers.widow, disability: !!answers.disability };
  return SCHEMES.filter(s => s.eligible(a));
}
