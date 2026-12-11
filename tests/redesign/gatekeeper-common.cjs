// Shared helpers for the gatekeeper-*.cjs tests (no tests in here). Dev server must be running on :5173.
const { chromium } = require('playwright');
const URL = process.env.REDESIGN_URL || 'http://127.0.0.1:5173/redesign.html';
const OUT = '/tmp/claude-0/s/764831714621/scratchpad/gatekeeper/';
const ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
// chapter positions, as in core.js
const NDRAW = 1.05, NHOLD = 0.36, NOUT = 0.32, NSPAN = NDRAW + NHOLD + NOUT + 0.12, NLK = 0.78;
const P = { G1: 3, BORN: 3.1, MAP: 4.2, MAPE: 7.2, N: 7.4 };
P.G2 = P.N + 2 * NSPAN + NDRAW + 0.4 + 1.0; P.END = P.G2 + 0.9;
const dayS0 = (di) => P.N + di * NSPAN;
const DESKTOP = { viewport: { width: 1440, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };

const T = { fails: 0, passes: 0 };
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (c) T.passes++; else T.fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);

// the dev server hot-reloads when another helper saves a file: if the page was replaced under us, fail with a retryable error
const guard = async (p) => { if (!(await p.evaluate(() => !!window.__gk))) { T.reloaded = true; throw new Error('navigation: page reloaded under the test'); } };
async function retry(fn, tries = 4) {
  const f0 = T.fails, p0 = T.passes; // a run that was cut short by a reload does not count
  for (let i = 1; ; i++) {
    T.fails = f0; T.passes = p0;
    try { const r = await fn(); if (T.fails > f0 && i < tries && T.reloaded) { T.reloaded = false; console.log('(a reload hit the run, repeating it)'); continue; } return r; } catch (e) { if (i >= tries || !/navigation|context was destroyed|Target closed/i.test(e.message)) throw e; console.log('(page reloaded under the test, retrying)'); }
  }
}

// open the page, skip the loader with Enter (the opening star has its own test) and wait until the site has started
async function boot(browser, opts) {
  const ctx = await browser.newContext(opts), p = await ctx.newPage();
  p.on('pageerror', (e) => { console.log('PAGEERROR', e.message); T.fails++; });
  await p.goto(URL);
  await p.waitForSelector('#drawWrap.on', { timeout: 60000 });
  await p.evaluate(() => { window.__gk = { aw: [] }; const A = window.__redesign.API, o = A.award; A.award = (k) => { window.__gk.aw.push(k); return o && o(k); }; });
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => window.__redesign.S.started && !document.querySelector('#loader'), null, { timeout: 15000 });
  return p;
}
// jump the scroll position (both cur and tgt), like the dev hook in the brief
const at = (p, v) => p.evaluate((v) => { const S = window.__redesign.S; S.cur = S.tgt = v; }, v);
const S = (p, f) => p.evaluate((f) => { const S = window.__redesign.S; return new Function('S', 'return ' + f)(S); }, f);
const center = (p, sel, i = 0) => p.evaluate(([sel, i]) => { const r = document.querySelectorAll(sel)[i].getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [sel, i]);

// pointer helpers: mouse through page.mouse, touch through CDP (real pointerType "touch" events)
async function mouseDrag(p, pts) { await p.mouse.move(...pts[0]); await p.mouse.down(); for (const q of pts) await p.mouse.move(q[0], q[1]); await p.mouse.up(); }
async function touchDrag(p, pts) {
  const c = p.__cdp || (p.__cdp = await p.context().newCDPSession(p)), tp = (q) => [{ x: q[0], y: q[1] }];
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(pts[0]) });
  for (const q of pts) await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(q) });
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
async function touchHold(p, pt, ms) { // press and hold without moving
  const c = p.__cdp || (p.__cdp = await p.context().newCDPSession(p));
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pt[0], y: pt[1] }] });
  await wait(p, ms);
  return async () => c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
const line = (a, b, step = 8) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(L / step)); return Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); };

const finish = (browser) => browser.close().then(() => { console.log(T.fails ? `\n${T.fails} FAILED, ${T.passes} passed` : `\nALL PASSED (${T.passes})`); process.exit(T.fails ? 1 : 0); });
module.exports = { chromium, URL, OUT, ARGS, P, NDRAW, NLK, NSPAN, dayS0, DESKTOP, PHONE, T, ok, wait, guard, retry, boot, at, S, center, mouseDrag, touchDrag, touchHold, line, finish };
