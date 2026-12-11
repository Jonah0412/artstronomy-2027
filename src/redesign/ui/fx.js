// Text effects in the React Bits look (BlurText, SplitText, ShinyText-style rise, DecryptedText scramble), rebuilt with GSAP,
// and the Back to start loader animation. Ported from the test page v12, lines 1387-1407.
// Reduced motion: nothing animates (the elements just show their text).
import { gsap } from 'gsap';
import { S, $, $$, RM, API } from '../core.js';

// Split an element's text into word and character spans (once per element)
function rbSplit(el) {
  if (el._rbC) return el._rbC;
  const chars = [];
  const walk = (n) => {
    [...n.childNodes].forEach((c) => {
      if (c.nodeType === 3) {
        const f = document.createDocumentFragment();
        c.textContent.split(/(\s+)/).forEach((w) => {
          if (!w) return;
          if (/^\s+$/.test(w)) { f.appendChild(document.createTextNode(w)); return; }
          const ws = document.createElement('span');
          ws.className = 'rbw';
          [...w].forEach((ch) => {
            const sp = document.createElement('span');
            sp.className = 'rbc';
            sp.textContent = ch;
            ws.appendChild(sp);
            chars.push(sp);
          });
          f.appendChild(ws);
        });
        c.replaceWith(f);
      } else if (c.nodeType === 1 && c.tagName !== 'BR') walk(c);
    });
  };
  walk(el);
  return (el._rbC = chars);
}

// Scramble: random characters settle into the real text, left to right
function rbScramble(el, dur) {
  const tgt = el._rbT || (el._rbT = el.textContent);
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+*·';
  const t0 = performance.now();
  cancelAnimationFrame(el._rbR);
  const frame = (now) => {
    const k = Math.min(1, (now - t0) / (dur || 900));
    const n = Math.floor(k * tgt.length);
    let o = tgt.slice(0, n);
    for (let i = n; i < tgt.length; i++) o += tgt[i] === ' ' ? ' ' : A[(Math.random() * A.length) | 0];
    el.textContent = o;
    if (k < 1) el._rbR = requestAnimationFrame(frame);
  };
  el._rbR = requestAnimationFrame(frame);
}

const RBFX = {
  blur: (c) => gsap.fromTo(c, { opacity: 0, filter: 'blur(12px)', yPercent: 35 }, { opacity: 1, filter: 'blur(0px)', yPercent: 0, duration: 0.9, stagger: 0.028, ease: 'power3.out', overwrite: true }),
  split: (c) => gsap.fromTo(c, { opacity: 0, yPercent: 110, rotate: 7 }, { opacity: 1, yPercent: 0, rotate: 0, duration: 0.85, stagger: 0.024, ease: 'power4.out', overwrite: true }),
};

export function rbPlay(el) {
  const fx = el.dataset.rb;
  if (fx === 'scramble') return rbScramble(el);
  if (fx === 'rise') return gsap.fromTo(el, { yPercent: 30, filter: 'blur(10px)' }, { yPercent: 0, filter: 'blur(0px)', duration: 1, ease: 'power3.out', overwrite: true });
  const c = rbSplit(el);
  (RBFX[fx] || RBFX.blur)(c);
}

export function rbReset(el) {
  const fx = el.dataset.rb;
  if (fx === 'scramble' || fx === 'rise') return;
  const c = rbSplit(el);
  gsap.killTweensOf(c);
  gsap.set(c, { opacity: 0 });
}

// Is the element on screen? Multiplies the inline opacity of its ancestors (the layers fade with inline opacity).
function rbVis(el) {
  let o = 1;
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    const v = n.style.opacity;
    if (v !== '') { o *= +v; if (o < 0.02) return 0; }
  }
  return el.getClientRects().length ? o : 0;
}

// Per frame (throttled to about 9 checks a second): play the effect on each [data-rb] element as it comes on screen, reset it when it leaves.
let lastCheck = -1;
export function step() {
  if (RM) return;
  if (S.T - lastCheck < 0.11) return;
  lastCheck = S.T;
  $$('[data-rb]').forEach((el) => {
    const o = rbVis(el);
    if (!el._rbI) {
      el._rbI = 1;
      if (el.dataset.rb !== 'scramble' && el.dataset.rb !== 'rise' && o < 0.12) rbReset(el);
    }
    if (o > 0.12 && !el._rbOn) { el._rbOn = 1; rbPlay(el); }
    else if (o < 0.02 && el._rbOn) { el._rbOn = 0; rbReset(el); }
  });
}

/* ---------- loader for Back to start ---------- */
export function ldrPlay() {
  const t = $('#ldrT');
  if (!t || RM) return;
  gsap.fromTo('#whiteout .lcon path', { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.15, ease: 'power2.inOut' });
  gsap.fromTo('#whiteout .lcon circle', { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.5, stagger: 0.11, ease: 'back.out(3)' });
  gsap.fromTo('#whiteout .lhoshi', { y: 30, opacity: 0, rotate: -12 }, { y: 0, opacity: 1, rotate: 0, duration: 0.8, ease: 'back.out(1.6)' });
  gsap.fromTo('#whiteout .lbar i', { scaleX: 0 }, { scaleX: 1, duration: 1.6, ease: 'power1.inOut' });
  rbScramble(t, 800);
}

export function init() {
  API.ldrPlay = ldrPlay;
}
