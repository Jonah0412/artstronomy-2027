// Launch and Origin: story lines fade and blur in over Hoshi floating in deep space (Hoshi, the small planets and glowing
// stars are drawn by scene/planets.js). Test page lines 1097-1098 and 1836-1841.
// Lines: "Every artist / starts as stardust", "Four years of / late nights", "Sketches, drafts, deadlines" (range 1.95 to 2.38).
import { S, GL, COARSE, $, ss } from '../core.js';
import { show } from '../ui/layers.js';

let open, HL, hoshiR;

export function init() {
  open = $('#open'); hoshiR = $('#hoshiR');
  HL = [['#h1', 0.15, 0.75], ['#h2', 0.35, 0.9], ['#h3', 1.05, 1.75], ['#h4', 1.25, 1.9], ['#h5', 1.95, 2.38]].map(([s, a, b]) => [$(s), a, b]);
  addEventListener('pointermove', (e) => {
    S.mx = e.clientX / innerWidth - 0.5; S.my = e.clientY / innerHeight - 0.5;
    $('#cursor').style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
  }, { passive: true });
}

export function step(c) {
  show(open, S.started ? 1 - ss(2.75, 3.0, c) : 0);
  HL.forEach(([el, a, b]) => {
    const o = ss(a - 0.25, a, c) * (1 - ss(b, b + 0.25, c));
    el.style.opacity = o; el.style.filter = COARSE ? '' : `blur(${(1 - o) * 10}px)`; el.style.translate = `0 ${(1 - o) * 14}px`;
  });
  // Hoshi: a flat image until the 3D scene is up, then the 3D one takes over (hoshi3 in scene/planets.js)
  const hr = ss(0, 0.9, c), hO = ss(0, 0.3, c) * (1 - ss(1.9, 2.4, c)) * (S.started ? 1 : 0);
  S.hr = hr; S.hO = hO;
  hoshiR.style.transform = `translate(${S.mx * -20}px,${(1 - hr) * 45 + S.my * -14}vh) rotate(${(1 - hr) * -18 + S.mx * 6}deg) scale(${0.8 + hr * 0.2})`;
  hoshiR.style.opacity = GL.hoshi3 ? 0 : hO;
  // the planets keep off any headline that is showing: remember where the visible lines are
  S.clrBox.length = 0;
  HL.forEach(([el]) => {
    if (+el.style.opacity > 0.15) {
      const r = el.getBoundingClientRect();
      if (r.width) S.clrBox.push([r.left / innerWidth * 2 - 1 - 0.06, 1 - r.bottom / innerHeight * 2 - 0.08, r.right / innerWidth * 2 - 1 + 0.06, 1 - r.top / innerHeight * 2 + 0.08]);
    }
  });
}
