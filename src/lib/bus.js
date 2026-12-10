// Tiny shared event bus + mutable state so the film, the three.js stage, the DOM sections
// and the header can talk without re-rendering React on every scroll tick.
const listeners = new Map();

export const bus = {
  on(evt, fn) {
    if (!listeners.has(evt)) listeners.set(evt, new Set());
    listeners.get(evt).add(fn);
    return () => listeners.get(evt)?.delete(fn);
  },
  emit(evt, data) { listeners.get(evt)?.forEach((fn) => fn(data)); },
};

// Shared mutable state (read from rAF loops, never rendered directly).
export const shared = {
  chapter: 'prologue',
  overlay: { visit: 0, sheet: 0 }, // canvas black overlays used by the film
  galleryDim: 0,
  introDone: false,
  scrollProgress: 0,
  scrollVelocity: 0,
};

// Lenis lives here so any component can smooth-scroll (falls back to native scrolling).
export const scroller = {
  lenis: null,
  // Element targets land below the header: Lenis honours each section's CSS scroll-margin-top (120u).
  scrollTo(target, opts = {}) {
    const found = typeof target === 'string' ? document.querySelector(target) : target;
    // A pinned section is positioned by its spacer.
    const el = found instanceof Element ? found.closest('.pin-spacer') ?? found : found;
    if (this.lenis) {
      this.lenis.scrollTo(el ?? target, { duration: 2.2, easing: (t) => 1 - Math.pow(1 - t, 4), ...opts });
    } else if (typeof target === 'number') {
      window.scrollTo({ top: target, behavior: 'auto' });
    } else if (el) {
      el.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
  },
};

// Orrery pick (planet click or legend button): throw the planet, set the gallery filter, scroll to the gallery.
export function pickDiscipline(slug) {
  bus.emit('orrery:throw', slug);
  bus.emit('filter', slug);
  setTimeout(() => scroller.scrollTo('#gallery'), 450);
}
