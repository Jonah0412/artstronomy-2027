// The single scroll value. The page has no native scroll: wheel, touch and keys move a target (S.tgt) in P units,
// and the frame loop eases S.cur towards it. This is the test page's virtual scroll, kept as is so the feel does not change.
// Other modules never write S.tgt past maxT(): they call setTarget().
import { S, P, NDRAW, NLK, dayS0, clamp, busy, API, $ } from './core.js';
import { DAYS } from './data/nights.js';

// How far the visitor may scroll right now: stopped at gate 1 until it is open, stopped at each night until it is drawn.
export const maxT = () => {
  if (!S.g1) return P.G1;
  if (S.g2) return P.END;
  for (let di = 0; di < 3; di++) {
    const n = DAYS[di].items.length;
    if (S.NDONE[di] < n - 1) return Math.min(P.G2, dayS0(di) + NDRAW * NLK * (S.NDONE[di] / (n - 1)) + 0.002);
  }
  return P.G2;
};

export function setTarget(v, { force = false } = {}) {
  S.tgt = clamp(v, 0, force ? P.END : maxT());
  S.lastInput = performance.now();
}

export function nudge(d) {
  if (!S.started || S.modal) return;
  S.tgt = clamp(S.tgt + d, 0, maxT());
  S.lastInput = performance.now();
}

// Jump to a chapter from the menu or the chapter ruler. Jumping past a night marks it drawn, past a gate opens it.
export function jump(p) {
  if (!S.started) return;
  DAYS.forEach((d, di) => { if (p >= dayS0(di) + NDRAW * NLK - 0.01) S.NDONE[di] = Math.max(S.NDONE[di], d.items.length - 1); });
  $('#whiteout').classList.add('on');
  setTimeout(() => {
    if (p > P.G1) S.g1 = true;
    if (p > P.G2) S.g2 = true;
    S.cur = S.tgt = p;
    S.gateH1 = 0; S.gateH2 = 0;
    if (p <= P.G2) { API.dock2?.(false); API.deckClose?.(); }
    setTimeout(() => $('#whiteout').classList.remove('on'), 350);
  }, 330);
}

export function initScroll() {
  API.jump = jump;
  addEventListener('wheel', (e) => {
    if (S.modal) return;
    e.preventDefault();
    let d = e.deltaY;
    if (e.deltaMode === 1) d *= 32;
    if (e.deltaMode === 2) d *= innerHeight;
    nudge(d / innerHeight * 0.9);
  }, { passive: false });

  let ty = null;
  addEventListener('touchstart', (e) => { ty = e.touches[0].clientY; }, { passive: true });
  addEventListener('touchmove', (e) => {
    if (busy.some((f) => f())) { if (e.cancelable) e.preventDefault(); return; } // a rock, planet, gate or constellation is being dragged
    if (ty == null || S.modal) return;
    const y = e.touches[0].clientY;
    nudge((ty - y) / innerHeight * 1.4);
    ty = y;
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  addEventListener('touchend', () => { ty = null; });

  addEventListener('keydown', (e) => {
    if (S.modal) { if (e.key === 'Escape') API.closeAll?.(); return; }
    const k = e.key;
    if (['ArrowDown', 'PageDown', ' '].includes(k) && document.activeElement?.closest?.('.ringW') == null) { e.preventDefault(); nudge(k === 'ArrowDown' ? 0.25 : 0.8); }
    if (['ArrowUp', 'PageUp'].includes(k)) { e.preventDefault(); nudge(k === 'ArrowUp' ? -0.25 : -0.8); }
  });
}
