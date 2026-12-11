// Arcade (Games B): functional flow at 1440 wide.
// Picker, each game started and played with keyboard and mouse, a Cosmic Racing level finished with a name,
// the ranking kept in localStorage across a reload, nothing sent to the network, close by button, Escape and backdrop,
// no arcade animation loop left running after close, and no console errors.
// Run: NODE_PATH=/opt/node-tools/node_modules node tests/redesign/arcade-flow.cjs
const { chromium } = require('playwright');

const URL = 'http://127.0.0.1:5173/redesign.html';
const SHOTS = '/tmp/claude-0/s/764831714621/scratchpad/gamesB';
const RANK_KEY = 'artstronomy-cosmic-racing-ranking';
const LOCAL = /^(127\.0\.0\.1|localhost)$/;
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
}
const arcOpen = (page) => page.evaluate(() => !!document.querySelector('#arcM')?.classList.contains('on'));
const modalFlag = (page) => page.evaluate(() => __redesign.S.modal);
const rafCount = (page) => page.evaluate(() => ({ ...window.__raf }));

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  // Stop the Vite dev-server hot-reload socket inside this browser: other helpers save files while the test runs,
  // and a full reload would wipe the arcade mid-test. The dev server itself is not touched.
  await ctx.routeWebSocket(/.*/, () => {});
  await ctx.addInitScript(() => {
    // Count animation frames requested from arcade modules (stack-attributed), so leaked loops show up.
    window.__raf = { arcade: 0, other: 0 };
    const orig = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => {
      const s = (new Error().stack) || '';
      if (/\/src\/redesign\/arcade\//.test(s)) window.__raf.arcade++; else window.__raf.other++;
      return orig(cb);
    };
  });
  const page = await ctx.newPage();
  const errors = [];
  const external = [];
  let watchExternal = false;
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('framenavigated', (f) => { if (f === page.mainFrame()) console.log('  (page navigated: reload from dev server)'); });
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('request', (r) => {
    const u = r.url();
    if (u.startsWith('data:') || u.startsWith('blob:')) return;
    let h = ''; try { h = new URL(u).hostname; } catch (e) { return; }
    if (!LOCAL.test(h) && watchExternal) external.push(u);
  });

  try {
    /* 1. picker */
    await boot(page);
    await page.evaluate(() => __redesign.API.openArcade());
    await sleep(400);
    check('openArcade shows #arcM and sets S.modal', (await arcOpen(page)) && (await modalFlag(page)) === true);
    check('picker shows "Pick a mission" with 3 games', (await page.locator('.arcade-mg .pk h1').innerText()).includes('Pick a') && (await page.locator('.arcade-mg .gcard').count()) === 3);
    await page.screenshot({ path: `${SHOTS}/flow-picker.png` });

    /* 2. Cosmic Racing: name, play with keyboard and mouse, finish a level, save ranking */
    watchExternal = true;
    await page.locator('[data-go="race"]').click();
    await page.locator('.arcade-mg .g-race .over.on .rname').waitFor({ timeout: 5000 });
    check('racing intro asks for a name', true);
    await page.locator('.arcade-mg .g-race .rname').fill('Tester');
    await page.locator('.arcade-mg .g-race .rgo').click();
    await sleep(3400); // countdown
    const box = await page.locator('.arcade-mg .race-cv').boundingBox();
    await page.keyboard.down('ArrowLeft'); await sleep(500); await page.keyboard.up('ArrowLeft');
    await page.keyboard.down('ArrowRight'); await sleep(500); await page.keyboard.up('ArrowRight');
    await page.mouse.move(box.x + box.width * .2, box.y + box.height * .8);
    await page.mouse.down(); await page.mouse.move(box.x + box.width * .8, box.y + box.height * .8, { steps: 12 }); await page.mouse.up();
    const score = await page.locator('.arcade-mg .hud-score').innerText();
    check('racing scores points while playing (keyboard and mouse)', Number(score.replace(/,/g, '')) > 0, score);
    await page.screenshot({ path: `${SHOTS}/flow-racing-play.png` });
    // wait for the first level to end (32 s): either it is cleared or the shields run out; both save the run
    await page.locator('.arcade-mg .g-race .over.on .dlg').waitFor({ timeout: 60000 });
    const endText = await page.locator('.arcade-mg .g-race .over.on .dlg').innerText();
    if (endText.includes('cleared')) await page.locator('.arcade-mg .g-race .rstop').click();
    await page.locator('.arcade-mg .g-race .over.on .rank').waitFor({ timeout: 5000 });
    const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '[]'), RANK_KEY);
    check('ranking saved in localStorage with the name', saved.some((r) => r.name === 'Tester'), saved);
    check('end card shows the ranking with the visitor on it', (await page.locator('.arcade-mg .g-race .rank li.me').count()) === 1);
    await page.screenshot({ path: `${SHOTS}/flow-racing-ranking.png` });
    await page.keyboard.press('Escape'); // back to the picker
    await page.locator('.arcade-mg .pk').waitFor({ timeout: 5000 });
    check('Escape in a game goes back to the picker', true);

    /* 3. reload: ranking survives, still only on this device */
    await boot(page);
    await page.evaluate(() => __redesign.API.openArcade());
    await page.locator('.arcade-mg .pk .rank li').first().waitFor({ timeout: 5000 });
    const after = await page.locator('.arcade-mg .pk .rank li').allInnerTexts();
    check('ranking survives a page reload (shown on the picker)', after.some((t) => t.includes('Tester')), after);
    check('ranking note says it is saved on this device only', (await page.locator('.arcade-mg .pk .rank small').innerText()).includes('Saved on this device only'));
    await page.locator('.arcade-mg .pk .x').click();
    await sleep(200);
    check('close button closes the arcade', !(await arcOpen(page)) && (await modalFlag(page)) === false);
    check('close button leaves nothing mounted', (await page.evaluate(() => document.querySelector('#arcHost').children.length)) === 0);

    /* 4. Spaceship Emergency: fix all four systems and restart the engine */
    await page.evaluate(() => __redesign.API.openArcade());
    await page.locator('[data-go="emerg"]').click();
    await page.locator('.arcade-mg .g-emerg .estart').click();
    await page.locator('.arcade-mg .g-emerg.run').waitFor({ timeout: 8000 });
    check('emergency countdown starts the timer', true);
    // 01 circuits: flip only the breakers that differ from the lights
    const lights = await page.$$eval('.arcade-mg .leds i', (els) => els.map((e) => e.classList.contains('on')));
    const sw = await page.$$eval('.arcade-mg .sws button', (els) => els.map((e) => e.classList.contains('on')));
    for (let i = 0; i < 5; i++) if (sw[i] !== lights[i]) await page.locator(`.arcade-mg .sws button[data-i="${i}"]`).click();
    check('circuits fixed with mouse clicks', (await page.locator('.arcade-mg .mcirc.done').count()) === 1);
    // 02 wires: plug then matching socket (keyboard-free tap path)
    const plugs = await page.$$eval('.arcade-mg .wl button', (els) => els.map((e) => e.dataset.c));
    for (const c of plugs) {
      await page.locator(`.arcade-mg .wl button[data-c="${c}"]`).click();
      await page.locator(`.arcade-mg .wr button[data-c="${c}"]`).click();
    }
    check('wires fixed by tapping plug then socket', (await page.locator('.arcade-mg .mwire.done').count()) === 1);
    // 03 code: read the symbols, find digits in the legend, type them on the keyboard
    const sym = (await page.locator('.arcade-mg .csym').innerText()).split(' ').filter(Boolean);
    const legend = await page.$$eval('.arcade-mg .legend span', (els) => els.map((e) => [e.querySelector('b').textContent, e.textContent.replace(e.querySelector('b').textContent, '')]));
    const digits = sym.map((s) => legend.find(([k]) => k === s)[1]);
    for (const d of digits) await page.keyboard.press(d);
    check('code fixed by typing digits on the keyboard', (await page.locator('.arcade-mg .mcode.done').count()) === 1, digits.join(''));
    // 04 engine: press and hold the big button (about 1.6 s)
    await page.waitForFunction(() => !document.querySelector('.arcade-mg .ebtn').disabled, null, { timeout: 5000 });
    const eb = await page.locator('.arcade-mg .ebtn').boundingBox();
    await page.mouse.move(eb.x + eb.width / 2, eb.y + eb.height / 2);
    // hold until the ring is full (the game steps time per frame, so headless frame rate sets the pace)
    await page.mouse.down();
    await page.locator('.arcade-mg .g-emerg .cine.win').waitFor({ timeout: 40000 });
    await page.mouse.up();
    await page.locator('.arcade-mg .g-emerg .cine.win').waitFor({ timeout: 5000 });
    check('engine restarted: win card shown', true);
    await page.screenshot({ path: `${SHOTS}/flow-emerg-win.png` });
    await page.locator('.arcade-mg .g-emerg .epick').click();
    await page.locator('.arcade-mg .pk').waitFor({ timeout: 5000 });
    check('"Other games" from the win card returns to the picker', true);

    /* 4b. Spaceship Emergency runs out of time: the failure card appears (no fixes made) */
    await page.locator('[data-go="emerg"]').click({ force: true });
    await page.locator('.arcade-mg .g-emerg .estart').click({ force: true });
    await page.locator('.arcade-mg .g-emerg.run').waitFor({ timeout: 8000 });
    await page.locator('.arcade-mg .g-emerg .cine.lose').waitFor({ timeout: 70000 });
    check('30 seconds run out: failure card shown', (await page.locator('.arcade-mg .g-emerg .cine h3').innerText()).includes('SYSTEM FAILURE'));
    await page.locator('.arcade-mg .g-emerg .epick').click();
    await page.locator('.arcade-mg .pk').waitFor({ timeout: 5000 });

    /* 5. Hoshi Adventure: start with space, jump, check the canvas moves */
    await page.locator('[data-go="run"]').click();
    await page.locator('.arcade-mg .g-run .over.on .rgo').waitFor({ timeout: 5000 });
    await page.locator('.arcade-mg .g-run .rgo').click();
    const c0 = await page.locator('.arcade-mg .g-run canvas.px').evaluate((c) => c.toDataURL().length);
    await page.keyboard.press('Space'); await sleep(250);
    await page.keyboard.down('Space'); await sleep(200); await page.keyboard.up('Space');
    await sleep(1800);
    const c1 = await page.locator('.arcade-mg .g-run canvas.px').evaluate((c) => c.toDataURL().length);
    check('Hoshi Adventure runs and reacts to space', c1 !== c0);
    await page.screenshot({ path: `${SHOTS}/flow-runner-play.png` });
    await page.keyboard.press('Escape');
    await page.locator('.arcade-mg .pk').waitFor({ timeout: 5000 });

    /* 6. close by Escape from the picker, and by the backdrop */
    await page.keyboard.press('Escape'); await sleep(200);
    check('Escape on the picker closes the arcade', !(await arcOpen(page)) && (await modalFlag(page)) === false);
    await page.evaluate(() => __redesign.API.openArcade());
    await sleep(200);
    const modalBox = await page.locator('#arcM').boundingBox();
    await page.mouse.click(modalBox.x + 5, modalBox.y + 5);
    await sleep(200);
    check('clicking the backdrop closes the arcade', !(await arcOpen(page)));
    await page.evaluate(() => __redesign.API.openArcade());
    await sleep(200);
    check('reopen after close works (S.modal true again)', (await modalFlag(page)) === true);
    await page.keyboard.press('Escape');
    await sleep(200);

    /* 7. no animation loops left after close */
    await page.evaluate(() => __redesign.API.openArcade());
    await page.locator('[data-go="race"]').click();
    await sleep(600);
    const openCount = (await rafCount(page)).arcade;
    check('arcade requests frames while open (sanity)', openCount > 0, openCount);
    await page.keyboard.press('Escape'); await sleep(100);
    await page.keyboard.press('Escape'); await sleep(300);
    const a0 = (await rafCount(page)).arcade;
    await sleep(1000);
    const a1 = (await rafCount(page)).arcade;
    check('no arcade frame loop left after closing (1 s window)', a1 === a0, { before: a0, after: a1 });
    check('no external network requests while using the arcade', external.length === 0, external.slice(0, 5));
    await page.screenshot({ path: `${SHOTS}/flow-closed.png` });
  } catch (e) {
    check('scenario completed without exception', false, String(e && e.message || e).slice(0, 300));
    await page.screenshot({ path: `${SHOTS}/flow-error.png` }).catch(() => {});
  }
  const realErrors = errors.filter((e) => !/GL Driver|WebGL|DevTools/.test(e));
  check('no console or page errors', realErrors.length === 0, realErrors.slice(0, 6));
  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
