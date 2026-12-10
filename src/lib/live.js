import { gsap, ScrollTrigger } from './gsap.js';

/** Writes `read()` into `el` at most `hz` times a second, and only when the string changed. No React renders. */
export function live(read, write, hz = 12) {
  let last = null;
  let at = 0;
  const tick = (time) => {
    if (time - at < 1 / hz) return;
    at = time;
    const next = read();
    if (next !== last) { last = next; write(next); }
  };
  gsap.ticker.add(tick);
  return () => gsap.ticker.remove(tick);
}

export const liveText = (el, read, hz) => live(read, (v) => { el.textContent = v; }, hz);

let timer = 0;
/** ScrollTrigger.refresh(), debounced so fonts, filters and Flip finishing together measure once. */
export function scheduleRefresh() {
  clearTimeout(timer);
  timer = setTimeout(() => ScrollTrigger.refresh(), 150);
}
