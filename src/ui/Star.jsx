// The ✦ mark as inline SVG: the text glyph falls back to "+" in the mono and display fonts.
export const STAR_PATH = 'M0-12C1.2-4.8 4.8-1.2 12 0 4.8 1.2 1.2 4.8 0 12-1.2 4.8-4.8 1.2-12 0-4.8-1.2-1.2-4.8 0-12Z';

export default function Star({ className = '' }) {
  return (
    <svg className={`star ${className}`.trim()} viewBox="-12 -12 24 24" aria-hidden="true" focusable="false">
      <path d={STAR_PATH} />
    </svg>
  );
}
