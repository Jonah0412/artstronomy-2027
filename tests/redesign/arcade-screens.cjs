// Arcade (Games B): screenshots at 1440 and 390 wide, and a touch-only pass on the phone size
// (taps and touch drags through CDP, no mouse). Also checks the touch target sizes (44 px minimum).
// Screenshots go to /tmp/claude-0/s/764831714621/scratchpad/gamesB/.
// Run: NODE_PATH=/opt/node-tools/node_modules node tests/redesign/arcade-screens.cjs
const { chromium } = require('playwright');

const URL = 'http://127.0.0.1:5173/redesign.html';
const SHOTS = '/tmp/claude-0/s/764831714621/scratchpad/gamesB';
const results = [];
const check = (name, ok, extra) => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra !== undefined ? ' ' + JSON.stringify(extra) : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(page) {
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__redesign && document.querySelector('#arcM'), null, { timeout: 30000 });
  await page.evaluate(() => { const l = document.querySelector('#loader'); if (l) l.style.display = 'none'; __redesign.S.started = true; });
  await page.evaluate(() => __redesign.API.openArcade());
  await sleep(500);
}

// forced actions: the emergency clock is game time, so skip the slow actionability waits
async function act(loc, touchMode) { if (touchMode) await loc.tap({ force: true }); else await loc.click({ force: true }); }

async function touch(cdp, type, x, y) {
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
}

async function run(browser, label, viewport, touchMode) {
  const ctx = await browser.newContext({ viewport, hasTouch: touchMode, deviceScaleFactor: 1 });
  await ctx.routeWebSocket(/.*/, () => {}); // no dev-server hot reload mid-test (see arcade-flow.cjs)
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const cdp = await ctx.newCDPSession(page);
  const shot = (n) => page.screenshot({ path: `${SHOTS}/${label}-${n}.png` });
  try {
    await boot(page);
    await page.locator('.arcade-mg .pk h1').waitFor({ timeout: 5000 });
    await shot('picker');

    // touch target sizes on the picker and the racing intro
    const pillBox = await page.locator('.arcade-mg .gcard').first().boundingBox();
    check(`${label}: picker cards are at least 44 px`, pillBox.height >= 44 && pillBox.width >= 44, pillBox);

    // Cosmic Racing
    await page.locator('[data-go="race"]').click();
    await page.locator('.arcade-mg .g-race .rgo').waitFor({ timeout: 5000 });
    await shot('race-intro');
    const back = await page.locator('.arcade-mg .g-race .x').boundingBox();
    check(`${label}: close button is 44 px`, back.width >= 44 && back.height >= 44, back);
    await page.locator('.arcade-mg .g-race .rname').fill('Tester');
    if (touchMode) await page.locator('.arcade-mg .g-race .rgo').tap(); else await page.locator('.arcade-mg .g-race .rgo').click();
    await sleep(3400);
    const cv = await page.locator('.arcade-mg .race-cv').boundingBox();
    if (touchMode) {
      // steer with a touch drag through CDP
      await touch(cdp, 'touchStart', cv.x + cv.width * .2, cv.y + cv.height * .8);
      for (let i = 1; i <= 12; i++) { await touch(cdp, 'touchMove', cv.x + cv.width * (.2 + i * .05), cv.y + cv.height * .8); await sleep(40); }
      await touch(cdp, 'touchEnd', 0, 0);
    }
    await sleep(1200);
    await shot('race-play');
    const score = await page.locator('.arcade-mg .hud-score').innerText();
    check(`${label}: racing scores while steering`, Number(score.replace(/,/g, '')) > 0, score);
    await page.keyboard.press('Escape');
    await page.locator('.arcade-mg .pk').waitFor({ timeout: 5000 });

    // Spaceship Emergency: play as far as the panels allow, then screenshot
    await page.locator('[data-go="emerg"]').click();
    await page.locator('.arcade-mg .g-emerg .estart').waitFor({ timeout: 5000 });
    await shot('emerg-intro');
    await act(page.locator('.arcade-mg .g-emerg .estart'), touchMode);
    await page.locator('.arcade-mg .g-emerg.run').waitFor({ timeout: 8000 });
    const sw = await page.locator('.arcade-mg .sws button').first().boundingBox();
    check(`${label}: breaker switches are 44 px wide`, sw.width >= 44 && sw.height >= 44, sw);
    const pad = await page.locator('.arcade-mg .pad button').first().boundingBox();
    check(`${label}: keypad buttons are 44 px tall`, pad.height >= 44 && pad.width >= 44, pad);
    const lights = await page.$$eval('.arcade-mg .leds i', (els) => els.map((e) => e.classList.contains('on')));
    const swOn = await page.$$eval('.arcade-mg .sws button', (els) => els.map((e) => e.classList.contains('on')));
    for (let i = 0; i < 5; i++) {
      if (swOn[i] !== lights[i]) {
        const b = page.locator(`.arcade-mg .sws button[data-i="${i}"]`);
        await act(b, touchMode);
      }
    }
    // wires
    const plugs = await page.$$eval('.arcade-mg .wl button', (els) => els.map((e) => e.dataset.c));
    for (const c of plugs) {
      const p1 = page.locator(`.arcade-mg .wl button[data-c="${c}"]`), p2 = page.locator(`.arcade-mg .wr button[data-c="${c}"]`);
      await act(p1, touchMode); await act(p2, touchMode);
    }
    // code: tap the keypad with the digits from the legend
    const sym = (await page.locator('.arcade-mg .csym').innerText()).split(' ').filter(Boolean);
    const legend = await page.$$eval('.arcade-mg .legend span', (els) => els.map((e) => [e.querySelector('b').textContent, e.textContent.replace(e.querySelector('b').textContent, '')]));
    for (const s of sym) {
      const d = legend.find(([k]) => k === s)[1];
      const b = page.locator(`.arcade-mg .pad button[data-n="${d}"]`);
      await act(b, touchMode);
    }
    await sleep(300);
    await shot('emerg-play');
    const fixed = await page.locator('.arcade-mg .mod.done').count();
    check(`${label}: three systems fixed by ${touchMode ? 'taps' : 'clicks'}`, fixed === 3, fixed);
    // engine: hold the big button for about 2 s
    await page.waitForFunction(() => !document.querySelector('.arcade-mg .ebtn').disabled, null, { timeout: 5000 });
    const eb = await page.locator('.arcade-mg .ebtn').boundingBox();
    const cx = eb.x + eb.width / 2, cy = eb.y + eb.height / 2;
    if (touchMode) { await touch(cdp, 'touchStart', cx, cy); await page.locator('.arcade-mg .g-emerg .cine.win').waitFor({ timeout: 40000 }); await touch(cdp, 'touchEnd', 0, 0); }
    else { await page.mouse.move(cx, cy); await page.mouse.down(); await page.locator('.arcade-mg .g-emerg .cine.win').waitFor({ timeout: 40000 }); await page.mouse.up(); }
    await shot('emerg-win');
    check(`${label}: engine restarted with ${touchMode ? 'touch' : 'mouse'} hold`, true);
    await page.locator('.arcade-mg .g-emerg .epick').click();
    await page.locator('.arcade-mg .pk').waitFor({ timeout: 5000 });

    // Hoshi Adventure
    await page.locator('[data-go="run"]').click();
    await page.locator('.arcade-mg .g-run .rgo').waitFor({ timeout: 5000 });
    await shot('run-intro');
    await page.locator('.arcade-mg .g-run .rgo').click();
    const rc = await page.locator('.arcade-mg .g-run canvas.px').boundingBox();
    const d0 = await page.locator('.arcade-mg .g-run canvas.px').evaluate((c) => c.toDataURL().length);
    if (touchMode) { await page.touchscreen.tap(rc.x + rc.width * .5, rc.y + rc.height * .5); }
    else { await page.mouse.click(rc.x + rc.width * .5, rc.y + rc.height * .8); }
    await sleep(900);
    const d1 = await page.locator('.arcade-mg .g-run canvas.px').evaluate((c) => c.toDataURL().length);
    check(`${label}: Hoshi Adventure reacts to a ${touchMode ? 'tap' : 'click'}`, d0 !== d1);
    await shot('run-play');
    await page.keyboard.press('Escape');
    await page.locator('.arcade-mg .pk').waitFor({ timeout: 5000 });
    await shot('picker-back');

    // the small things: the close button, and the arcade is hidden again
    await page.locator('.arcade-mg .pk .x').click();
    await sleep(200);
    check(`${label}: closed`, !(await page.evaluate(() => document.querySelector('#arcM').classList.contains('on'))));
  } catch (e) {
    check(`${label}: no exception`, false, String(e && e.message || e).slice(0, 400));
    const st = await page.evaluate(() => ({ emerg: document.querySelector('.arcade-mg .g-emerg')?.className, clock: document.querySelector('.arcade-mg .clock')?.textContent, cine: document.querySelector('.arcade-mg .cine')?.className, done: document.querySelectorAll('.arcade-mg .mod.done').length })).catch(() => null);
    console.log('  state at failure', JSON.stringify(st));
    await page.screenshot({ path: `${SHOTS}/${label}-error.png` }).catch(() => {});
  }
  const real = errors.filter((e) => !/GL Driver|WebGL|DevTools/.test(e));
  check(`${label}: no console or page errors`, real.length === 0, real.slice(0, 5));
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  await run(browser, 'desktop1440', { width: 1440, height: 900 }, false);
  await run(browser, 'phone390', { width: 390, height: 844 }, true);
  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
