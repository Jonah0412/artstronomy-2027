// One entry per painted chapter.
//   focal   cover-fit focal point on landscape screens (image fractions)
//   focalP  horizontal focal point for the 9:16 crops used on phones
export const CHAPTERS = [
  { id: 'prologue', label: 'Prologue',     still: 'kf0', clipIn: null,    focal: [0.62, 0.45], focalP: 0.62 },
  { id: 'atelier',  label: 'The Atelier',  still: 'kf1', clipIn: 'clip0', focal: [0.40, 0.50], focalP: 0.43 },
  { id: 'orrery',   label: 'The Orrery',   still: 'kf2', clipIn: 'clip1', focal: [0.50, 0.50], focalP: 0.50 },
  { id: 'gallery',  label: 'The Gallery',  still: 'kf3', clipIn: 'clip2', focal: [0.50, 0.50], focalP: 0.50 },
  { id: 'nights',   label: 'Three Nights', still: 'kf4', clipIn: 'clip3', focal: [0.50, 0.60], focalP: 0.50 },
  { id: 'finale',   label: 'Goodnight',    still: 'kf5', clipIn: 'clip4', focal: [0.50, 0.35], focalP: 0.44 },
];

// The chapter rail / menu also lists Visit (which holds the kf4 still, dimmed).
export const NAV = [
  { id: 'prologue', ch: 0, label: 'Prologue',     still: 'kf0' },
  { id: 'atelier',  ch: 1, label: 'The Atelier',  still: 'kf1' },
  { id: 'orrery',   ch: 2, label: 'The Orrery',   still: 'kf2' },
  { id: 'gallery',  ch: 3, label: 'The Gallery',  still: 'kf3' },
  { id: 'nights',   ch: 4, label: 'Three Nights', still: 'kf4' },
  { id: 'visit',    ch: 5, label: 'Visit',        still: 'kf4' },
  { id: 'finale',   ch: 6, label: 'Goodnight',    still: 'kf5' },
];

// Which nav id a DOM section belongs to.
export const SECTION_TO_NAV = { prologue: 'prologue', atelier: 'atelier', orrery: 'orrery', gallery: 'gallery', nights: 'nights', visit: 'visit', asked: 'visit', finale: 'finale' };
