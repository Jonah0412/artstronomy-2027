// Canvas text uses the same sans as the rest of the site.
export const INSTRUMENT_FONT = '"Instrument Sans Variable", system-ui, sans-serif';
let readiness;
export function ensureInstrumentFonts() {
  if (!globalThis.document?.fonts) return Promise.resolve();
  return readiness ||= Promise.allSettled([400, 500, 600, 700].map((weight) =>
    document.fonts.load(`${weight} 34px "Instrument Sans Variable"`)));
}
// Fit without horizontal distortion or ellipsis: every verified name survives.
export function fitCanvasText(ctx, text, width, preferredSize, family = INSTRUMENT_FONT, weight = 500) {
  let size = preferredSize;
  ctx.font = `${weight} ${size}px ${family}`;
  while (ctx.measureText(text).width > width && size > 10) {
    size -= 1; ctx.font = `${weight} ${size}px ${family}`;
  }
  return size;
}
