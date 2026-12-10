import { u } from '../lib/useMedia.js';

// 5x7 dot-matrix glyphs for 0-9 (and ':' as a 1x7 column).
const GLYPHS = {
  0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ':': ['0', '1', '0', '0', '0', '1', '0'],
};

function Glyph({ ch, height }) {
  const g = GLYPHS[ch];
  if (!g) return <span className="dd__gap" style={{ width: u(height * 0.2) }} />;
  const cols = g[0].length;
  return (
    <svg className="dd__glyph" viewBox={`0 0 ${cols} 7`} style={{ height: u(height), aspectRatio: `${cols} / 7` }} aria-hidden="true">
      {g.map((row, r) => [...row].map((bit, c) => bit !== '1' && <circle key={`${r}-${c}`} className="dd__dot" cx={c + 0.5} cy={r + 0.5} r={0.42} />))}
      <g className="dd__lit">
        {g.map((row, r) => [...row].map((bit, c) => bit === '1' && (
          // keyed by the glyph char so dots re-mount (and "pop") whenever the digit changes
          <circle key={`${ch}-${r}-${c}`} className="dd__dot dd__dot--lit" cx={c + 0.5} cy={r + 0.5} r={0.42} />
        )))}
      </g>
    </svg>
  );
}

// Dot-matrix numerals. `value` is a string like "22" or "07:23:12:09". Height is in u.
export default function DotDigits({ value, height = 96, label, className = '' }) {
  return (
    <span className={`dd ${className}`} role={label ? 'img' : undefined} aria-label={label ?? undefined} style={{ gap: u(height * 0.09) }}>
      {[...String(value)].map((ch, i) => <Glyph key={i} ch={ch} height={height} />)}
    </span>
  );
}
