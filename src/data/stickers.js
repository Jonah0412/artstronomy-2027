export const STICKERS = [
  { n: 1,  key: 'idea',      label: 'Idea!' },
  { n: 2,  key: 'kerning',   label: 'a / a spacing' },
  { n: 3,  key: 'workload',  label: 'Workload' },
  { n: 4,  key: 'hammer',    label: '100kg hammer' },
  { n: 5,  key: 'undo',      label: 'Ctrl + Z' },
  { n: 6,  key: 'layers',    label: 'Layer 1–4' },
  { n: 7,  key: 'tablet',    label: 'Tablet & coffee' },
  { n: 8,  key: 'alert',     label: 'Sunglasses alert' },
  { n: 9,  key: 'sparkle',   label: 'Sparkle mode' },
  { n: 10, key: 'palette',   label: 'Palette nap' },
  { n: 11, key: 'coffee',    label: 'COFFEE' },
  { n: 12, key: 'due',       label: "DUE o'clock" },
  { n: 13, key: 'deadline',  label: 'DEADLINE SOON!' },
  { n: 14, key: 'click',     label: 'click… click…' },
  { n: 15, key: 'error404',  label: 'ERROR 404' },
  { n: 16, key: 'croc',      label: 'Croc plane' },
].map((s) => ({
  ...s,
  gif: `ar-poster/Hoshi-Sticker-${String(s.n).padStart(2, '0')}.gif`,
  still: `stickers/still-${String(s.n).padStart(2, '0')}.webp`,
}));

export const stickerByKey = Object.fromEntries(STICKERS.map((s) => [s.key, s]));
export const stickerByN = Object.fromEntries(STICKERS.map((s) => [s.n, s]));
