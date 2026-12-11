// Layers: full-screen sections that fade in and out. A layer that is not clearly visible is inert, children included
// (the test page had a hidden Three Nights card sitting over the planet buttons and catching taps).
export function show(el, op) {
  el.style.opacity = op;
  el.classList.toggle('on', op > 0.01);
  const live = op > 0.6;
  el.style.pointerEvents = live ? '' : 'none';
  if (live) el.removeAttribute('data-inert'); else el.setAttribute('data-inert', '');
}
