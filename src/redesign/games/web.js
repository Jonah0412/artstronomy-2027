// Web Design: "Build a page". Port of test page v12 lines 1747-1759. Drag (or tap and press Enter) each block into its matching space.
import { dragify, inRect } from '../lib/game-utils.js';

export default function start(body, done) {
  body.innerHTML = `<p class="ghint">Drag each block into the page</p><div class="web"><div class="brw"><div class="bar"><i></i><i></i><i></i></div><div class="pg"><div class="slot nav">NAV</div><div class="slot hero" data-t="hero">HERO</div><div class="slot card" data-t="card">CARD</div><div class="slot card" data-t="card">CARD</div><div class="slot footer" data-t="footer">FOOTER</div></div></div><div class="blocks"><span class="lab">DRAG THESE</span>${['hero', 'card', 'card', 'footer'].map((t) => `<div class="blk" role="button" tabindex="0" data-t="${t}">${t[0].toUpperCase() + t.slice(1)}</div>`).join('')}</div></div>`;
  const slots = [...body.querySelectorAll('.slot[data-t]')], brw = body.querySelector('.brw');
  let n = 0, fin = false;
  const timers = [];
  const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
  const fill = (slot, t) => {
    slot.classList.add('f'); slot.textContent = t === 'hero' ? 'A student site, live' : t === 'card' ? 'Project' : 'ARTStronomy 2026'; n++;
    if (n === 4 && !fin) { fin = true; later(() => { brw.classList.add('live'); done(); }, 300); }
  };
  const blocks = [...body.querySelectorAll('.blk')];
  const keyHandlers = [];
  blocks.forEach((b) => {
    const t = b.dataset.t;
    dragify(b, {
      onMove: (ev) => slots.forEach((s) => s.classList.toggle('over', inRect(ev, s) && !s.classList.contains('f'))),
      onDrop: (ev) => {
        slots.forEach((s) => s.classList.remove('over'));
        const s = slots.find((s) => inRect(ev, s));
        if (!s) return false;
        if (s.dataset.t !== t || s.classList.contains('f')) { s.classList.add('bad'); later(() => s.classList.remove('bad'), 400); return false; }
        fill(s, t); b.style.opacity = 0; b.style.pointerEvents = 'none'; return true;
      },
      onTap: () => { b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge'); body.querySelector('.ghint').textContent = 'Hold and drag the block into a matching space'; },
    });
    const onKey = (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      const s = slots.find((s) => s.dataset.t === t && !s.classList.contains('f'));
      if (s) { fill(s, t); b.style.opacity = 0; b.style.pointerEvents = 'none'; }
    };
    b.addEventListener('keydown', onKey);
    keyHandlers.push([b, onKey]);
  });
  return () => {
    timers.forEach(clearTimeout);
    keyHandlers.forEach(([b, fn]) => b.removeEventListener('keydown', fn));
  };
}
