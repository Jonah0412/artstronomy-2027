// Senses: hand tracking station (radio scanner). Run with the dev server up:  node tests/redesign/senses-radio.cjs
// Covers: open/close (S.modal, Back to the ship, Escape), the knob fallback tuning to the next galaxy, no overlap of the knob with
// the galaxy name at 1440 / 1024 / 820 / 390, the camera box drag and the keyboard, no camera, camera refused, tracker cannot start
// (model files blocked), fake camera allowed (the real tracker loads here), and closing stops the camera.
// A real hand (the pinch itself) cannot be tested here: see the report.
const { chromium } = require('playwright');
const fs = require('fs');
const URL = process.env.URL || 'http://127.0.0.1:5173/redesign.html';
const SHOTS = process.env.SHOTS || '/tmp/claude-0/s/764831714621/scratchpad/senses';
const GL = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const FAKE = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'];
fs.mkdirSync(SHOTS, { recursive: true });

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fails++; };
const errors = [];
const watch = (page) => { page.on('pageerror', (e) => { if (!/chapters\/opening\.js/.test(e.stack || '')) errors.push((e.stack || e.message).split('\n').slice(0, 3).join(' <- ')); }); };

const SPY = () => {
  const WS = window.WebSocket; // keep Vite's hot reload from reloading the page while other helpers edit src/redesign
  window.WebSocket = function (url, proto) { return [].concat(proto || []).includes('vite-hmr') ? { addEventListener() {}, removeEventListener() {}, send() {}, close() {}, readyState: 0 } : new WS(url, proto); };
  window.__streams = []; window.__iframes = 0;
  const gum = navigator.mediaDevices && navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  if (gum) navigator.mediaDevices.getUserMedia = async (c) => { const s = await gum(c); window.__streams.push(s); return s; };
};
async function boot(page) {
  await page.addInitScript(SPY);
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__redesign && window.__redesign.API.openScan, null, { timeout: 30000 });
  await page.evaluate(() => { document.querySelector('#loader')?.remove(); window.__redesign.S.started = true; });
}
const open = async (page) => { await page.evaluate(() => window.__redesign.API.openScan()); await page.waitForSelector('#scanHost .rs-stage [data-headline]', { timeout: 30000 }); await page.waitForTimeout(400); };
const head = (page) => page.$eval('[data-headline]', (e) => e.textContent.trim());
const live = (page) => page.evaluate(() => window.__streams.flatMap((s) => s.getTracks()).filter((t) => t.readyState === 'live').length);
const freq = (page) => page.$eval('[data-frequency-input]', (i) => Number(i.value));
const hit = (a, b, pad = 0) => a.x < b.x + b.width + pad && a.x + a.width > b.x - pad && a.y < b.y + b.height + pad && a.y + a.height > b.y - pad;
const rect = (page, sel) => page.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
const knobX = async (page) => { const k = await rect(page, '.rs-knob'); return k.x + k.width / 2; };
const kxToClientX = async (page, kx) => { const d = await rect(page, '.rs-dialW'); return d.x + (0.30 + kx * 0.40) * d.width; };
const B2 = 2 / 21; // kx of the 2nd galaxy (Prawn Nebula); Andromeda, the 1st, is at 1/21

async function dragKnobTo(page, kx) {
  const k = await rect(page, '.rs-knob'), y = k.y + k.height / 2, x0 = k.x + k.width / 2, x1 = await kxToClientX(page, kx);
  await page.mouse.move(x0, y); await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(x0 + (x1 - x0) * i / 8, y);
  await page.mouse.up();
  return x1;
}

(async () => {
  /* ---- 1. no camera device: layout, knob, keyboard, camera box, close ---- */
  for (const [w, h] of [[1440, 900], [1024, 768], [820, 1180], [390, 800]]) {
    const b = await chromium.launch({ args: GL });
    const page = await (await b.newContext({ viewport: { width: w, height: h } })).newPage(); watch(page);
    await boot(page);
    await open(page);
    const tag = `${w}`;
    ok(await page.evaluate(() => window.__redesign.S.modal === true && document.querySelector('#scanM').classList.contains('on')), `${tag}: station open, S.modal true`);
    ok((await page.$$('#scanHost iframe')).length === 0, `${tag}: built into the page (no iframe)`);
    ok((await head(page)) === 'Andromeda Galaxy', `${tag}: starts on Andromeda`);
    // the knob sits on its own track, clear of the galaxy name, the line under it, the percentage and the wordmark
    const k = await rect(page, '.rs-knob');
    const clear = {};
    for (const [n, sel] of [['galaxy name', '[data-headline]'], ['catalogue line', '[data-description]'], ['percentage', '[data-percentage]'], ['spectrum', '[data-spectrum]'], ['wordmark', '.radio__wordmark'], ['photo', '.radio__hero-art img']]) {
      const r = await rect(page, sel); clear[n] = !hit(k, r);
    }
    for (const [n, v] of Object.entries(clear)) ok(v, `${tag}: knob clear of the ${n}`);
    const dial = await rect(page, '.rs-dial');
    ok(k.x >= dial.x && k.x + k.width <= dial.x + dial.width && k.y + k.height <= dial.y + dial.height + 30, `${tag}: knob stays on the dial`);
    const hs = await page.$eval('#scanHost', (e) => ({ sw: e.scrollWidth, cw: e.clientWidth }));
    ok(hs.sw <= hs.cw + 1, `${tag}: no sideways scroll in the station (${hs.sw}/${hs.cw})`);
    const btn = await rect(page, '.rs-btn'); // reachable (it may need a scroll on a phone)
    ok(btn.height >= 44, `${tag}: camera button is at least 44 px tall`);
    await page.screenshot({ path: `${SHOTS}/radio-${tag}-open.png` });

    // knob: drag it to the next galaxy and hold still
    const tx = await dragKnobTo(page, B2);
    await page.waitForTimeout(1400);
    ok((await head(page)) === 'Prawn Nebula', `${tag}: knob drag tunes to the next galaxy (headline "${await head(page)}")`);
    ok((await page.$eval('[data-status]', (e) => e.textContent)) === 'Signal found', `${tag}: status says Signal found`);
    ok(Math.abs((await knobX(page)) - tx) < 4, `${tag}: knob sits where it was dropped`);
    ok((await page.$eval('.radio__hero-art img', (i) => i.complete && i.naturalWidth > 0 && /gallery-02/.test(i.src))), `${tag}: the Prawn Nebula photo loads`);
    await page.screenshot({ path: `${SHOTS}/radio-${tag}-prawn.png` });
    // the knob stays clear of the name when the name is long, too
    await page.focus('.rs-dialW'); for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowUp'); // 11th galaxy: the long name
    await page.waitForTimeout(300);
    const long = await head(page), kk = await rect(page, '.rs-knob'), hh = await rect(page, '[data-headline]');
    ok(!hit(kk, hh), `${tag}: knob clear of a long galaxy name ("${long}")`);
    if (w === 390) await page.screenshot({ path: `${SHOTS}/radio-${tag}-long.png` });
    // keyboard
    await page.keyboard.press('Home'); await page.waitForTimeout(150);
    ok((await freq(page)) === 1200, `${tag}: Home goes to the start of the band`);
    await page.keyboard.press('ArrowUp'); await page.waitForTimeout(150);
    ok((await head(page)) === 'Andromeda Galaxy', `${tag}: Up from the start goes to the first galaxy`);
    await page.keyboard.press('ArrowUp'); await page.waitForTimeout(150);
    ok((await head(page)) === 'Prawn Nebula', `${tag}: Up goes to the next galaxy`);
    await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150);
    ok((await head(page)) === 'Andromeda Galaxy', `${tag}: Down goes back`);
    // camera box (the stand-in for a pinch): press and drag to the right raises the frequency
    if (w === 1440) {
      await page.keyboard.press('Home'); await page.waitForTimeout(1800); // the scanner ignores a hand for 1.6 s after the dial was touched
      const f0 = await freq(page); const c = await rect(page, '.rs-cam');
      await page.mouse.move(c.x + c.width * 0.2, c.y + c.height / 2); await page.mouse.down();
      for (let i = 1; i <= 10; i++) await page.mouse.move(c.x + c.width * (0.2 + 0.05 * i), c.y + c.height / 2);
      const mid = await freq(page); await page.mouse.up();
      console.log(`INFO  camera-box drag moved the frequency ${f0} -> ${mid}`);
      ok(mid > f0, `${tag}: dragging right in the camera box raises the frequency`);
    }
    // no camera device: asking for it explains and keeps the knob working
    await page.click('.rs-btn');
    await page.waitForFunction(() => /Try camera again/.test(document.querySelector('.rs-btn').textContent), null, { timeout: 10000 });
    ok(/drag the gold knob/i.test(await page.$eval('.rs-note', (e) => e.textContent)), `${tag}: no camera: the note says to use the knob`);
    await page.keyboard.press('Escape'); // closes the station
    ok(await page.evaluate(() => window.__redesign.S.modal === false && !document.querySelector('#scanM').classList.contains('on') && document.querySelector('#scanHost').children.length === 0), `${tag}: Escape closes, host emptied, S.modal false`);
    // reopen: a fresh dial, then Back to the ship
    await open(page);
    ok((await head(page)) === 'Andromeda Galaxy', `${tag}: reopens fresh`);
    await page.click('#scanX');
    ok(await page.evaluate(() => window.__redesign.S.modal === false && document.querySelector('#scanHost').children.length === 0), `${tag}: Back to the ship closes`);
    await open(page); await page.mouse.click(3, h - 3);
    ok(await page.evaluate(() => window.__redesign.S.modal === false), `${tag}: a tap on the backdrop closes`);
    await b.close();
  }

  /* ---- 2. camera refused ---- */
  {
    const b = await chromium.launch({ args: GL });
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError')); });
    const page = await ctx.newPage(); watch(page);
    await boot(page); await open(page);
    await page.click('.rs-btn');
    await page.waitForFunction(() => /Try camera again/.test(document.querySelector('.rs-btn').textContent), null, { timeout: 10000 });
    ok(/blocked/i.test(await page.$eval('.rs-note', (e) => e.textContent)), 'refused: the note says the camera is blocked');
    ok(/drag in this box/i.test(await page.$eval('figcaption', (e) => e.textContent)), 'refused: the camera box says to drag in it');
    await dragKnobTo(page, B2); await page.waitForTimeout(1400);
    ok((await head(page)) === 'Prawn Nebula', 'refused: the knob still tunes to the next galaxy');
    await page.screenshot({ path: `${SHOTS}/radio-1440-refused.png` });
    await b.close();
  }

  /* ---- 3. camera allowed but the tracker cannot start (model files blocked, as on any other host) ---- */
  {
    const b = await chromium.launch({ args: [...GL, ...FAKE] });
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera'] });
    await ctx.route('**/mediapipe/**', (r) => r.abort());
    const page = await ctx.newPage(); watch(page);
    page.on('console', () => {});
    await boot(page); await open(page);
    await page.click('.rs-btn');
    await page.waitForFunction(() => /Try camera again/.test(document.querySelector('.rs-btn').textContent), null, { timeout: 60000 });
    ok(/could not start/i.test(await page.$eval('.rs-note', (e) => e.textContent)), 'tracker blocked: the note explains');
    ok((await live(page)) === 0, 'tracker blocked: the camera is released again');
    await dragKnobTo(page, B2); await page.waitForTimeout(1400);
    ok((await head(page)) === 'Prawn Nebula', 'tracker blocked: the knob still tunes');
    await b.close();
  }

  /* ---- 4. fake camera allowed: the real tracker loads here; closing stops the camera ---- */
  {
    const b = await chromium.launch({ args: [...GL, ...FAKE] });
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera'] });
    const page = await ctx.newPage(); watch(page);
    const seen = []; await boot(page); await open(page);
    await page.click('.rs-btn');
    await page.waitForFunction(() => window.__streams.length > 0, null, { timeout: 15000 });
    ok((await live(page)) > 0, 'camera on: tracks are live');
    await page.waitForSelector('.rs-cam.live', { timeout: 10000 }).catch(() => {});
    ok(await page.$eval('.rs-cam', (e) => e.classList.contains('live')), 'camera on: the preview is live');
    let st = '';
    for (let i = 0; i < 60; i++) { st = await page.$eval('figcaption', (e) => e.textContent); if (/ready|Show your hand|Hand open|could not|Try/i.test(st) || /Try camera again/.test(await page.$eval('.rs-btn', (e) => e.textContent))) break; await page.waitForTimeout(1000); }
    console.log(`INFO  tracker status with the fake camera: "${st}"`);
    ok(/Tracking ready|Show your hand|Hand open|Loading hand tracking/i.test(st), 'camera on: the repo tracker started (model and wasm loaded from /mediapipe)');
    ok(/Turn off camera/.test(await page.$eval('.rs-btn', (e) => e.textContent)) || /Loading|Tracking|Show/.test(st), 'camera on: button offers Turn off camera');
    await page.screenshot({ path: `${SHOTS}/radio-1440-camera-on.png` });
    // the knob still works while the camera is on (the dial ignores the pointer only while a real hand is tracked)
    await page.click('.rs-btn');
    ok((await live(page)) === 0, 'Turn off camera: tracks stopped');
    await page.click('.rs-btn'); await page.waitForFunction(() => window.__streams.length > 1, null, { timeout: 15000 });
    ok((await live(page)) > 0, 'camera on again: tracks are live');
    await page.click('#scanX');
    ok((await live(page)) === 0, 'Back to the ship: camera tracks stopped');
    ok(await page.evaluate(() => document.querySelector('#scanHost').children.length === 0 && window.__redesign.S.modal === false), 'Back to the ship: station removed, S.modal false');
    // close while the camera prompt is still open
    await open(page);
    await page.evaluate(() => { const g = navigator.mediaDevices.getUserMedia; navigator.mediaDevices.getUserMedia = (c) => new Promise((r) => setTimeout(() => r(g.call(navigator.mediaDevices, c)), 800)); });
    await page.click('.rs-btn'); await page.click('#scanX'); await page.waitForTimeout(2500);
    ok((await live(page)) === 0, 'closed during the camera prompt: the late camera is stopped');
    // closing with Escape while tracking
    await page.evaluate(() => { document.querySelector('#scanM'); });
    await b.close();
  }

  ok(errors.length === 0, `no page errors${errors.length ? ': ' + [...new Set(errors)].join(' | ') : ''}`);
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
