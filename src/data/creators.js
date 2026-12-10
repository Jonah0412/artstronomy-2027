// TODO(content): fill behance, caption, portfolio, avatar, projectImage, projectTitle when students submit.
const ANIM = ['Mix Media', '3D Animation', '2D Animation'];

export const CREATORS = [
  // Web Design
  { id: 'adam-chua-boon-poh', name: 'ADAM CHUA BOON POH', category: 'Web Design' },
  { id: 'andre-chan-wai-cheng', name: 'ANDRE CHAN WAI CHENG', category: 'Web Design' },
  { id: 'chong-jia-yee', name: 'CHONG JIA YEE', category: 'Web Design' },
  { id: 'chong-xin-ni', name: 'CHONG XIN NI', category: 'Web Design' },
  { id: 'choo-fei-ling', name: 'CHOO FEI LING', category: 'Web Design' },
  { id: 'chuah-min-huei', name: 'CHUAH MIN HUEI', category: 'Web Design' },
  { id: 'chung-poh-tim', name: 'CHUNG POH TIM', category: 'Web Design' },
  { id: 'mong-foo-yuen', name: 'MONG FOO YUEN', category: 'Web Design' },
  { id: 'ong-li-jin', name: 'ONG LI JIN', category: 'Web Design' },
  { id: 'ong-xiao-qian', name: 'ONG XIAO QIAN', category: 'Web Design' },
  { id: 'tew-ying-xuan', name: 'TEW YING XUAN', category: 'Web Design' },
  { id: 'wong-lih-yeuan', name: 'WONG LIH YEUAN', category: 'Web Design' },
  // Branding
  { id: 'leanne-qua-lea-yan', name: 'LEANNE QUA LEA YAN', category: 'Branding' },
  { id: 'ng-wei-ni', name: 'NG WEI NI', category: 'Branding' },
  { id: 'tey-kai-xin', name: 'TEY KAI XIN', category: 'Branding' },
  { id: 'yong-zhi-ling', name: 'YONG ZHI LING', category: 'Branding' },
  // Publishing / Advertising
  { id: 'lim-soon-teck', name: 'LIM SOON TECK', category: 'Publishing' },
  { id: 'wee-ding-wen', name: 'WEE DING WEN', category: 'Advertising' },
  // Animation family
  { id: 'chong-zhi-jing', name: 'CHONG ZHI JING', category: 'Mix Media' },
  { id: 'jeslyn-tan-yuan-wen', name: 'JESLYN TAN YUAN WEN', category: '3D Animation' },
  { id: 'nicole-sara-mohan', name: 'NICOLE SARA MOHAN', category: '3D Animation' },
  { id: 'yang-wenrui', name: 'YANG, WENRUI', category: '2D Animation' },
].map((c) => ({
  behance: null, caption: null, portfolio: null, avatar: null, projectImage: null, projectTitle: null,
  ...c,
  discipline: ANIM.includes(c.category) ? 'Animation' : c.category,
  medium: ANIM.includes(c.category) ? c.category : null,
}));

// "ADAM CHUA BOON POH" -> "Adam Chua Boon Poh", "YANG, WENRUI" -> "Yang Wenrui"
export function displayName(raw) {
  return raw
    .replace(/,/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

export const DISCIPLINES = [
  { key: 'Branding',    slug: 'branding',    color: 'var(--d-branding)',    hex: '#ffd400', blurb: 'Identities with a pulse: marks, systems and the stories behind them.' },
  { key: 'Web Design',  slug: 'web-design',  color: 'var(--d-web)',         hex: '#56c6b5', blurb: 'Interfaces you can wander through, built for screens and the people holding them.' },
  { key: 'Publishing',  slug: 'publishing',  color: 'var(--d-publishing)',  hex: '#a7c2f5', blurb: 'Pages that ask to be turned: editorial, books and print.' },
  { key: 'Advertising', slug: 'advertising', color: 'var(--d-advertising)', hex: '#ff6b5b', blurb: 'Ideas loud enough to stop a scroll.' },
  { key: 'Animation',   slug: 'animation',   color: 'var(--d-animation)',   hex: '#8b6cf0', blurb: 'Drawn, sculpted and mixed: worlds that move in 2D, 3D and everything between.' },
].map((d) => ({ ...d, count: CREATORS.filter((c) => c.discipline === d.key).length }));

export const disciplineByKey = Object.fromEntries(DISCIPLINES.map((d) => [d.key, d]));
export const disciplineBySlug = Object.fromEntries(DISCIPLINES.map((d) => [d.slug, d]));

// Default order: alphabetical by display name.
export const CREATORS_SORTED = [...CREATORS].sort((a, b) => displayName(a.name).localeCompare(displayName(b.name)));

const PLACEHOLDERS = {
  'Web Design': 'assets/project-web-publishing.webp',
  Publishing: 'assets/project-web-publishing.webp',
  Branding: 'assets/project-graphic-design.webp',
  Advertising: 'assets/project-graphic-design.webp',
  Animation: 'assets/project-animation.webp',
};
export const placeholderFor = (discipline) => PLACEHOLDERS[discipline] ?? PLACEHOLDERS.Branding;
