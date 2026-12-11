// Publishing: "Lay out a cover". Port of test page v12 lines 1789-1805.
// Drag the cover parts onto the magazine cover. Gold guide lines snap to the centre and thirds. Place the four needed parts to finish (the issue tag is extra).
import { clamp, asset } from '../core.js';
import { dragify, inRect } from '../lib/game-utils.js';

export default function start(body, done) {
  const EL = [['mast', 'Masthead', 'ARTStronomy'], ['img', 'Cover image', ''], ['head', 'Headline', 'Four years of late nights'], ['line', 'Cover line', '18 TO 20 DEC 2026 · GMBB'], ['tag', 'Issue tag', 'ISSUE 01']];
  body.innerHTML = `<p class="ghint">Drag the parts onto the cover. Move them until it looks right.</p><div class="mag"><div class="cover" id="cov"><div class="gd"></div><i class="gl v" id="gv"></i><i class="gl h" id="gh"></i></div><div class="ptray"><span class="lab">COVER PARTS</span>${EL.map(([k, l], i) => `<div class="pe" data-k="${k}" data-i="${i}">${l}<small>${i < 4 ? 'NEEDED' : 'EXTRA'}</small></div>`).join('')}</div></div>`;
  const cov = body.querySelector('#cov'), gv = cov.querySelector('#gv'), gh = cov.querySelector('#gh');
  const placed = new Set();
  let fin = false;
  const timers = [];
  const size = () => { cov.style.fontSize = (cov.clientWidth / 18) + 'px'; };
  size();
  const ro = new ResizeObserver(size); ro.observe(cov);
  const snap = (px, py) => {
    let sx = null, sy = null;
    for (const v of [50, 10, 90]) if (Math.abs(px - v) < 3.2) { px = v; sx = v; }
    for (const v of [12, 50, 88, 33, 67]) if (Math.abs(py - v) < 2.6) { py = v; sy = v; }
    gv.classList.toggle('on', sx !== null); gh.classList.toggle('on', sy !== null);
    if (sx !== null) gv.style.left = sx + '%';
    if (sy !== null) gh.style.top = sy + '%';
    return [px, py];
  };
  const pct = (ev) => { const r = cov.getBoundingClientRect(); return [clamp((ev.clientX - r.left) / r.width * 100, 4, 96), clamp((ev.clientY - r.top) / r.height * 100, 4, 96)]; };
  const checkDone = () => {
    if (['mast', 'img', 'head', 'line'].every((q) => placed.has(q)) && !fin) {
      fin = true;
      timers.push(setTimeout(() => { cov.classList.add('done'); done(); }, 400));
    }
  };
  const make = (k, txt, at) => {
    const e = document.createElement('div');
    e.className = 'el k-' + k;
    e.innerHTML = k === 'img' ? `<img src="${asset('hoshi-delighted.webp')}" alt="Hoshi">` : txt;
    const [px, py] = snap(...at);
    e.style.left = px + '%'; e.style.top = py + '%';
    cov.appendChild(e);
    e.addEventListener('pointerdown', (ev) => {
      ev.preventDefault(); e.classList.add('dragging');
      const mv = (m) => { const [a, b] = snap(...pct(m)); e.style.left = a + '%'; e.style.top = b + '%'; };
      const up = () => { e.classList.remove('dragging'); gv.classList.remove('on'); gh.classList.remove('on'); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
      addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
  };
  body.querySelectorAll('.pe').forEach((pe) => {
    const [k, , txt] = EL[+pe.dataset.i];
    dragify(pe, {
      onMove: (ev) => { if (inRect(ev, cov)) snap(...pct(ev)); else { gv.classList.remove('on'); gh.classList.remove('on'); } },
      onDrop: (ev) => {
        gv.classList.remove('on'); gh.classList.remove('on');
        if (!inRect(ev, cov)) return false;
        make(k, txt, pct(ev)); pe.classList.add('used'); pe.style.transform = ''; placed.add(k);
        checkDone();
        return true;
      },
      onTap: () => {
        const def = { mast: [50, 12], img: [50, 50], head: [50, 80], line: [50, 90], tag: [82, 30] }[k];
        make(k, txt, def); pe.classList.add('used'); placed.add(k);
        checkDone();
      },
    });
  });
  return () => { ro.disconnect(); timers.forEach(clearTimeout); };
}
