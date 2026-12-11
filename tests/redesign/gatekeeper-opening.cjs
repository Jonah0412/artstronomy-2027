// Gatekeeper test: loader and opening star trace. Run: node tests/redesign/gatekeeper-opening.cjs  (dev server must be running on :5173)
const { chromium } = require('playwright');
const URL = process.env.REDESIGN_URL || 'http://127.0.0.1:5173/redesign.html';
const OUT = '/tmp/claude-0/s/764831714621/scratchpad/gatekeeper/';
const ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);

// star corner positions in screen pixels, from the loader's 220-unit box
async function geom(p) {
  return p.evaluate(() => {
    const r = document.querySelector('#guide').getBoundingClientRect(), pts = [];
    for (let i = 0; i < 10; i++) { const rr = i % 2 ? 38 : 96, a = -Math.PI / 2 + i * Math.PI / 5; pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
    return { k: r.width / 220, cx: r.left + r.width / 2, cy: r.top + r.height / 2, pts };
  });
}
const toScreen = (g, v) => [g.cx + v[0] * g.k, g.cy + v[1] * g.k];
// a polyline through the star corners; bulge = sideways wobble in star units (0 at the corners), n corners to visit
function path(g, { edges = 10, bulge = 0, step = 6 } = {}) {
  const out = [];
  for (let e = 0; e < edges; e++) {
    const a = g.pts[e % 10], b = g.pts[(e + 1) % 10], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
    const n = Math.max(2, Math.round(L * g.k / step));
    for (let i = 0; i <= n; i++) { const t = i / n, w = Math.sin(Math.PI * t) * bulge; out.push(toScreen(g, [a[0] + dx * t + nx * w, a[1] + dy * t + ny * w])); }
  }
  return out;
}
const mouseTrace = async (p, pts) => { await p.mouse.move(...pts[0]); await p.mouse.down(); for (const q of pts) await p.mouse.move(q[0], q[1]); await p.mouse.up(); };
// real touch input through CDP (produces pointerType "touch" pointer events)
async function touchTrace(p, pts) {
  const c = p.__cdp || (p.__cdp = await p.context().newCDPSession(p));
  const tp = (q) => [{ x: q[0], y: q[1] }];
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(pts[0]) });
  for (const q of pts) await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(q) });
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
async function boot(browser, opts) {
  const ctx = await browser.newContext(opts), p = await ctx.newPage();
  p.on('pageerror', (e) => { console.log('PAGEERROR', e.message); fails++; });
  await p.goto(URL);
  await p.waitForSelector('#drawWrap.on', { timeout: 60000 });
  await p.evaluate(() => { window.__aw = []; const A = window.__redesign.API, o = A.award; A.award = (k) => { window.__aw.push(k); return o && o(k); }; });
  return p;
}
// the dev server hot-reloads when another helper saves a file: if the page was replaced under us, fail with a retryable error
const guard = async (p) => { if (!(await p.evaluate(() => !!window.__aw))) throw new Error('navigation: page reloaded under the test'); };
const msg = async (p) => { await guard(p); await p.waitForFunction(() => +document.querySelector('#tryAgain').style.opacity === 1, null, { timeout: 5000 }).catch(() => {}); return p.evaluate(() => { const t = document.querySelector('#tryAgain'); return [t.textContent, +t.style.opacity]; }); };

async function suite(browser, label, opts, trace) {
  console.log(`--- ${label}`);
  const p = await boot(browser, opts), g = await geom(p);
  // 1. half trace: touches 7 of 10 points
  await trace(p, path(g, { edges: 6 }));
  let [t, o] = await msg(p);
  ok(t === 'Nearly. Go all the way round: 7 of 10 points touched.' && o === 1, `half trace refused: "${t}"`);
  ok(!(await p.evaluate(() => window.__redesign.S.started)), 'half trace does not start the site');
  await p.screenshot({ path: OUT + `opening-${label}-half.png` });
  // 2. wobbly trace: goes all the way round but stays far from the dotted line between the corners
  await trace(p, path(g, { edges: 10, bulge: -40 }));
  [t, o] = await msg(p);
  ok(t === 'Nearly. Stay closer to the dotted line.' && o === 1, `wobbly trace refused: "${t}"`);
  ok(!(await p.evaluate(() => window.__redesign.S.started)), 'wobbly trace does not start the site');
  // 3. a good trace passes
  await trace(p, path(g, { edges: 10, bulge: 2 }));
  await wait(p, 3600); await guard(p);
  const r = await p.evaluate(() => ({ s: window.__redesign.S.started, li: window.__redesign.S.lastInput, loader: !!document.querySelector('#loader'), hud: document.querySelector('#hud').classList.contains('on'), dock: document.querySelector('#dock').classList.contains('on'), aw: window.__aw }));
  ok(r.s === true && r.li === 0, 'good trace sets S.started = true and S.lastInput = 0');
  ok(r.hud && r.dock, '#hud and #dock get class "on"');
  ok(!r.loader, '#loader is removed');
  ok(r.aw.includes('star'), `API.award('star') called (${r.aw})`);
  await p.screenshot({ path: OUT + `opening-${label}-done.png` });
  await p.context().close();
}

// the dev server hot-reloads when another helper saves a file: if the page navigates under a test, run it again
async function retry(fn, tries = 3) {
  for (let i = 1; ; i++) {
    try { return await fn(); } catch (e) { if (i >= tries || !/navigation|context was destroyed|Target closed/i.test(e.message)) throw e; console.log('(page reloaded under the test, retrying)'); }
  }
}
(async () => {
  const browser = await chromium.launch({ args: ARGS });
  await retry(() => suite(browser, 'mouse-1440', { viewport: { width: 1440, height: 900 } }, mouseTrace));
  await retry(() => suite(browser, 'touch-390', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, touchTrace));
  // keyboard: Enter passes the loader (keyboard access)
  console.log('--- keyboard');
  const p = await boot(browser, { viewport: { width: 1440, height: 900 } });
  await p.keyboard.press('Enter'); await wait(p, 2400);
  ok(await p.evaluate(() => window.__redesign.S.started), 'Enter skips the drawing (keyboard access)');
  await browser.close();
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
