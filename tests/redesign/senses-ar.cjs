// Senses: AR camera. Run with the dev server up:  node tests/redesign/senses-ar.cjs
// Covers: live camera (fake device, then a fake camera that shows sticker 3), camera refused, no camera API, photo upload,
// closing stops the stream and the scan timer.
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const URL = process.env.URL || 'http://127.0.0.1:5173/redesign.html';
const SHOTS = process.env.SHOTS || '/tmp/claude-0/s/764831714621/scratchpad/senses';
const ROOT = path.resolve(__dirname, '../..');
const GL = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const FAKE = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'];
fs.mkdirSync(SHOTS, { recursive: true });

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fails++; };

// fixtures: sticker 3 on a cream table (photo + a looping fake camera), and a photo with no sticker in it
async function fixtures() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'senses-ar-'));
  const sharp = require(path.join(ROOT, 'node_modules/sharp'));
  const still = (n) => path.join(ROOT, `public/redesign/assets/st/still-${String(n).padStart(2, '0')}.webp`);
  const mk = async (n, file, w = 640, h = 480) => {
    const st = await sharp(still(n)).resize(Math.round(h * 0.7), Math.round(h * 0.7), { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
    await sharp({ create: { width: w, height: h, channels: 3, background: { r: 233, g: 225, b: 208 } } })
      .composite([{ input: st, gravity: 'centre' }]).png().toFile(file);
  };
  await mk(3, path.join(dir, 'photo-3.png'));
  await mk(11, path.join(dir, 'photo-11.png'));
  await sharp({ create: { width: 640, height: 480, channels: 3, background: { r: 120, g: 150, b: 190 } } }).png().toFile(path.join(dir, 'blank.png'));
  const ff = require(path.join(ROOT, 'node_modules/ffmpeg-static'));
  cp.execFileSync(ff, ['-y', '-loglevel', 'error', '-loop', '1', '-framerate', '10', '-i', path.join(dir, 'photo-3.png'), '-t', '2', '-pix_fmt', 'yuv420p', path.join(dir, 'cam3.y4m')]);
  return dir;
}

// wraps getUserMedia (records streams) and setInterval (records live timers) before the page starts
const SPY = () => {
  // other helpers edit src/redesign while this runs: keep Vite's hot reload from reloading the page under the test
  const WS = window.WebSocket;
  window.WebSocket = function (url, proto) { return [].concat(proto || []).includes('vite-hmr') ? { addEventListener() {}, removeEventListener() {}, send() {}, close() {}, readyState: 0 } : new WS(url, proto); };
  window.__streams = []; window.__timers = new Map();
  const gum = navigator.mediaDevices && navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  if (gum) navigator.mediaDevices.getUserMedia = async (c) => { const s = await gum(c); window.__streams.push(s); return s; };
  const si = window.setInterval.bind(window), ci = window.clearInterval.bind(window);
  window.setInterval = (fn, ms, ...a) => { const id = si(fn, ms, ...a); window.__timers.set(id, ms); return id; };
  window.clearInterval = (id) => { window.__timers.delete(id); return ci(id); };
};

async function boot(page) {
  await page.addInitScript(SPY);
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__redesign && window.__redesign.API.openAR, null, { timeout: 30000 });
  await page.evaluate(() => {
    document.querySelector('#loader')?.remove(); window.__redesign.S.started = true;
    window.__gave = []; window.__redesign.API.giveSticker = (n) => window.__gave.push(n); // the HUD is somebody else's file: record the award
  });
}
const txt = (page, sel) => page.$eval(sel, (e) => e.textContent.trim());
const liveTimers = (page) => page.evaluate(() => [...window.__timers.values()].filter((ms) => ms === 350).length);
const streamsLive = (page) => page.evaluate(() => window.__streams.flatMap((s) => s.getTracks()).filter((t) => t.readyState === 'live').length);

(async () => {
  const dir = await fixtures();
  const errors = [];

  /* 1. camera allowed, fake device (no sticker in view) */
  {
    const b = await chromium.launch({ args: [...GL, ...FAKE] });
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera'] });
    const page = await ctx.newPage(); page.on('pageerror', (e) => !/chapters\/opening\.js/.test(e.stack) && errors.push(e.stack.split('\n').slice(0,3).join(' <- ')));
    await boot(page);
    await page.evaluate(() => window.__redesign.API.openAR());
    await page.waitForFunction(() => document.querySelector('#arSt').textContent === 'Scanning for stickers', null, { timeout: 15000 });
    ok(await page.evaluate(() => window.__redesign.S.modal === true), 'live: S.modal is true while the camera is open');
    ok(await page.$eval('#arVf', (e) => e.classList.contains('live')), 'live: the viewfinder is live');
    ok(await page.$eval('#arV', (v) => v.videoWidth > 0), 'live: the video has frames');
    ok((await liveTimers(page)) === 1, 'live: one 350 ms scan timer is running');
    ok((await streamsLive(page)) > 0, 'live: camera tracks are live');
    ok((await txt(page, '#arN')) === '0 / 15 found', 'live: counter starts at 0 / 15 found');
    ok((await page.$$('#arStrip span')).length === 15, 'live: the strip shows 15 stickers (the mystery one is hidden)');
    await page.waitForTimeout(1500);
    ok((await page.evaluate(() => window.__gave.length)) === 0, 'live: no sticker is awarded for a plain test pattern');
    await page.screenshot({ path: `${SHOTS}/ar-live-1440.png` });
    await page.setViewportSize({ width: 390, height: 800 }); await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/ar-live-390.png` });
    await page.click('#arX');
    ok(await page.evaluate(() => window.__redesign.S.modal === false), 'close: S.modal is false');
    ok(!(await page.$eval('#arM', (e) => e.classList.contains('on'))), 'close: the AR screen is hidden');
    ok((await streamsLive(page)) === 0, 'close: every camera track is stopped');
    ok((await liveTimers(page)) === 0, 'close: the scan timer is cleared');
    // reopen, then close with Escape and with API.arStop (closeAll path)
    await page.evaluate(() => window.__redesign.API.openAR());
    await page.waitForFunction(() => document.querySelector('#arSt').textContent === 'Scanning for stickers');
    await page.keyboard.press('Escape');
    ok((await streamsLive(page)) === 0 && (await liveTimers(page)) === 0, 'Escape: camera and timer stopped');
    await page.evaluate(() => window.__redesign.API.openAR());
    await page.waitForFunction(() => document.querySelector('#arSt').textContent === 'Scanning for stickers');
    await page.evaluate(() => window.__redesign.API.arStop());
    ok((await streamsLive(page)) === 0 && (await liveTimers(page)) === 0, 'API.arStop: camera and timer stopped');
    // closed while the permission prompt is still open: the late stream must be dropped
    await page.evaluate(() => { const g = navigator.mediaDevices.getUserMedia; navigator.mediaDevices.getUserMedia = (c) => new Promise((r) => setTimeout(() => r(g.call(navigator.mediaDevices, c)), 800)); });
    await page.evaluate(() => { window.__redesign.API.openAR(); setTimeout(() => document.querySelector('#arX').click(), 200); });
    await page.waitForTimeout(2500);
    ok((await streamsLive(page)) === 0 && (await liveTimers(page)) === 0, 'closed during the permission prompt: the late camera is stopped');
    ok((await txt(page, '#arSt')) !== 'Scanning for stickers' || !(await page.$eval('#arM', (e) => e.classList.contains('on'))), 'closed during the permission prompt: screen stays closed');
    await b.close();
  }

  /* 2. camera allowed, the fake camera looks at sticker 3 on a table */
  {
    const b = await chromium.launch({ args: [...GL, ...FAKE, `--use-file-for-fake-video-capture=${path.join(dir, 'cam3.y4m')}`] });
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera'] });
    const page = await ctx.newPage(); page.on('pageerror', (e) => !/chapters\/opening\.js/.test(e.stack) && errors.push(e.stack.split('\n').slice(0,3).join(' <- ')));
    await boot(page);
    await page.evaluate(() => window.__redesign.API.openAR());
    let found = true;
    try { await page.waitForFunction(() => window.__gave.length > 0, null, { timeout: 12000 }); } catch { found = false; }
    const gave = await page.evaluate(() => window.__gave);
    ok(found && gave[0] === 3, `live detection: the camera sees sticker 3 and awards it (gave ${JSON.stringify(gave)})`);
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${SHOTS}/ar-live-found.png` });
    ok((await txt(page, '#arN')) === '1 / 15 found', 'live detection: counter reads 1 / 15 found');
    await page.waitForTimeout(3500);
    ok((await page.evaluate(() => window.__gave.length)) === 1, 'live detection: the same sticker is not awarded twice');
    await page.click('#arX');
    ok((await streamsLive(page)) === 0 && (await liveTimers(page)) === 0, 'live detection: close stops camera and timer');
    await b.close();
  }

  /* 3. camera refused: clear message and the photo fallback */
  for (const vp of [[1440, 900], [390, 800], [1024, 768, 'denied']]) {
    // no fake device: the camera is missing (NotFoundError). The third size simulates the visitor pressing Block (NotAllowedError)
    const b = await chromium.launch({ args: GL });
    const ctx = await b.newContext({ viewport: { width: vp[0], height: vp[1] }, permissions: [] });
    if (vp[2]) await ctx.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError')); });
    const page = await ctx.newPage(); page.on('pageerror', (e) => !/chapters\/opening\.js/.test(e.stack) && errors.push(e.stack.split('\n').slice(0,3).join(' <- ')));
    await boot(page);
    await page.evaluate(() => window.__redesign.API.openAR());
    await page.waitForFunction(() => !/Starting/.test(document.querySelector('#arSt').textContent), null, { timeout: 15000 });
    const chip = await txt(page, '#arSt'), msg = await txt(page, '#arMsg');
    ok(/off|blocked|No camera|not available/i.test(chip), `refused ${vp[0]}: chip says the camera is off ("${chip}")`);
    if (vp[2]) ok(/blocked/i.test(msg) && chip === 'Camera is off', `refused ${vp[0]}: a real permission denial says the camera is blocked ("${msg}")`);
    ok(/photo/i.test(msg) && msg.length > 30, `refused ${vp[0]}: message points to the photo ("${msg}")`);
    ok(await page.$eval('#arShot', (e) => e.classList.contains('hi')), `refused ${vp[0]}: the photo button is highlighted`);
    ok(await page.$eval('#arShot', (e) => { const r = e.getBoundingClientRect(); return r.height >= 44 && r.top >= 0 && r.bottom <= innerHeight; }), `refused ${vp[0]}: the photo button is visible and at least 44 px tall`);
    ok(!(await page.$eval('#arVf', (e) => e.classList.contains('live'))), `refused ${vp[0]}: not marked live`);
    await page.screenshot({ path: `${SHOTS}/ar-refused-${vp[0]}.png` });
    if (vp[0] === 1440) {
      // photo of sticker 3 on a table
      await page.setInputFiles('#arFile', path.join(dir, 'photo-3.png'));
      await page.waitForFunction(() => window.__gave.length > 0, null, { timeout: 8000 }).catch(() => {});
      ok((await page.evaluate(() => window.__gave)).join() === '3', `photo: sticker 3 found, API.giveSticker(3) called (${await page.evaluate(() => JSON.stringify(window.__gave))})`);
      ok((await txt(page, '#arN')) === '1 / 15 found', 'photo: counter reads 1 / 15 found');
      ok(/Sticker found/.test(await txt(page, '#arSt')), 'photo: status chip says Sticker found');
      await page.screenshot({ path: `${SHOTS}/ar-photo-found.png` });
      // the same photo again: found again, not awarded twice
      await page.waitForTimeout(2800);
      ok(!(await page.$eval('#arPop', (e) => e.classList.contains('on'))), 'photo: the pop-up clears itself after its animation, so the next live find is not blocked');
      await page.setInputFiles('#arFile', path.join(dir, 'photo-3.png'));
      await page.waitForFunction(() => /Found again/.test(document.querySelector('#arPop').textContent), null, { timeout: 8000 }).catch(() => {});
      ok((await page.evaluate(() => window.__gave.length)) === 1, 'photo: the same sticker twice is awarded once');
      ok(/already have/i.test(await txt(page, '#arMsg')), 'photo: "You already have this one"');
      // a different sticker
      await page.waitForTimeout(2800);
      await page.setInputFiles('#arFile', path.join(dir, 'photo-11.png'));
      await page.waitForFunction(() => window.__gave.length > 1, null, { timeout: 8000 }).catch(() => {});
      ok((await page.evaluate(() => window.__gave)).join() === '3,11', `photo: sticker 11 found next (${await page.evaluate(() => JSON.stringify(window.__gave))})`);
      ok((await txt(page, '#arN')) === '2 / 15 found', 'photo: counter reads 2 / 15 found');
      // no sticker in the photo
      await page.waitForTimeout(2800);
      await page.setInputFiles('#arFile', path.join(dir, 'blank.png'));
      await page.waitForFunction(() => /No Hoshi sticker/.test(document.querySelector('#arMsg').textContent), null, { timeout: 8000 }).catch(() => {});
      ok(/No Hoshi sticker/.test(await txt(page, '#arMsg')) && (await page.evaluate(() => window.__gave.length)) === 2, 'photo: a photo with no sticker says so and awards nothing');
      // the raw sticker file (transparent webp), as the brief suggests
      await page.waitForTimeout(500);
      await page.setInputFiles('#arFile', path.join(ROOT, 'public/redesign/assets/st/still-03.webp'));
      await page.waitForTimeout(2600);
      console.log(`INFO  raw transparent still-03.webp upload: "${await txt(page, '#arMsg')}" / chip "${await txt(page, '#arSt')}"`);
    }
    await b.close();
  }

  /* 4. no camera API at all */
  {
    const b = await chromium.launch({ args: GL });
    const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
    await ctx.addInitScript(SPY);
    await ctx.addInitScript(() => { Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true }); });
    const page = await ctx.newPage(); page.on('pageerror', (e) => !/chapters\/opening\.js/.test(e.stack) && errors.push(e.stack.split('\n').slice(0,3).join(' <- ')));
    await page.goto(URL, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__redesign && window.__redesign.API.openAR, null, { timeout: 30000 });
    await page.evaluate(() => { document.querySelector('#loader')?.remove(); window.__redesign.S.started = true; window.__redesign.API.openAR(); });
    await page.waitForFunction(() => !/Starting/.test(document.querySelector('#arSt').textContent), null, { timeout: 10000 });
    ok(/photo/i.test(await txt(page, '#arMsg')), `no camera API: message points to the photo ("${await txt(page, '#arMsg')}")`);
    await page.screenshot({ path: `${SHOTS}/ar-nocamera-390.png` });
    await b.close();
  }

  ok(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
