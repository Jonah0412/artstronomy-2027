// Menu owner tests: menu, chapter jumps, Plan your visit, sticker sheet, award, sound button.
// Run with the dev server up:  node tests/redesign/menu-flow.cjs
const { chromium } = require('playwright');

const URL = process.env.REDESIGN_URL || 'http://127.0.0.1:5173/redesign.html';
const CHAP_COUNT = 6; // chapter items in the menu before "Plan your visit"
const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(page) {
  // a reload can land in the middle of boot (the dev server hot-reloads), so retry the whole sequence
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      await page.goto(URL, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.__redesign, null, { timeout: 30000 });
      const ready = await page.waitForFunction(() => document.querySelector('#drawWrap')?.classList.contains('on'), null, { timeout: 12000 }).then(() => true).catch(() => false);
      if (ready) {
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => window.__redesign.S.started === true, null, { timeout: 8000 }).catch(() => {});
      }
      // fallback when the opening module is not ready: skip the loader by hand
      await page.evaluate(() => {
        if (!window.__redesign.S.started) {
          document.querySelector('#loader')?.remove();
          window.__redesign.S.started = true;
          document.querySelector('#hud')?.classList.add('on');
          document.querySelector('#dock')?.classList.add('on');
        }
      });
      await sleep(400);
      return;
    } catch (e) {
      console.log('  (boot retry: ' + e.message.split('\n')[0] + ')');
      await sleep(1000);
    }
  }
  throw new Error('could not boot the page');
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  let loads = 0;
  page.on('load', () => { loads++; });
  await boot(page);
  await page.evaluate(() => { window.__redesign.S.lastInput = performance.now(); });
  // the dev server reloads the page when other helpers save files; re-boot before each step so a reload cannot fail a check
  const ensure = async () => {
    const ok = await page.evaluate(() => !!window.__redesign?.S?.started).catch(() => false);
    if (!ok) { console.log('  (page reloaded by the dev server: booting again)'); await boot(page); }
  };

  const modalOn = (sel) => page.evaluate((s) => document.querySelector(s)?.classList.contains('on') === true, sel);
  const waitOff = (sel, t = 3000) => page.waitForFunction((s) => !document.querySelector(s)?.classList.contains('on'), sel, { timeout: t }).then(() => true).catch(() => false);
  const waitOn = (sel, t = 3000) => page.waitForFunction((s) => document.querySelector(s)?.classList.contains('on'), sel, { timeout: t }).then(() => true).catch(() => false);
  const closeAllNow = () => page.evaluate(() => window.__redesign.API.closeAll());

  await ensure();
  /* ---- menu opens from the dock ---- */
  await page.click('#menuB');
  check('menu opens from #menuB', await waitOn('#menuM'));
  check('menu sets S.modal', await page.evaluate(() => window.__redesign.S.modal === true));
  const items = await page.$$eval('#fmHost .flowing-menu__item', (els) => els.map((e) => e.querySelector('.flowing-menu__label-text')?.textContent));
  check('menu lists 7 items', items.length === 7, JSON.stringify(items));
  check('menu chapter labels match', JSON.stringify(items.slice(0, 6)) === JSON.stringify(['Launch', 'Origin', 'Stars are born', 'Meet the Stars', 'Three Nights', 'Board the ship']));
  check('menu item is a React island (root rendered)', await page.evaluate(() => !!document.querySelector('#fmHost .flowing-menu__list')));

  // Escape closes the menu
  await page.keyboard.press('Escape');
  check('Escape closes the menu', await waitOff('#menuM'));
  check('S.modal false after Escape', await page.evaluate(() => window.__redesign.S.modal === false));
  check('menu root unmounted after close', await page.evaluate(() => !document.querySelector('#fmHost .flowing-menu')));

  // X button closes the menu
  await page.click('#menuB');
  await waitOn('#menuM');
  await sleep(900); // let the open animation finish so the X is clickable
  await page.click('#menuX');
  check('X button closes the menu', await waitOff('#menuM', 4000));

  /* ---- each chapter item jumps ---- */
  // chapter positions from core.js CHAPS: 0, 0.15, P.BORN+0.2, P.MAP+0.4, P.N+0.3, P.G2-0.25 (P.G2 = 13.55)
  const CHAP_POS = [0, 0.15, 3.3, 4.6, 7.7, 13.3];
  for (let k = 0; k < CHAP_COUNT; k++) {
    await ensure();
    await page.evaluate(() => { window.__redesign.S.tgt = 0; });
    await page.click('#menuB');
    await waitOn('#menuM');
    await sleep(900);
    await page.click(`#fmHost .flowing-menu__item:nth-child(${k + 1}) .flowing-menu__link`);
    // the menu closes, then the jump runs (about 0.8 s), then the scroll is at the chapter
    const target = CHAP_POS[k];
    let ok = false, cur = null;
    for (let i = 0; i < 40 && !ok; i++) {
      await sleep(150);
      cur = await page.evaluate(() => ({ cur: window.__redesign.S.cur, tgt: window.__redesign.S.tgt, modal: window.__redesign.S.modal }));
      ok = !cur.modal && Math.abs(cur.tgt - target) < 0.02 && Math.abs(cur.cur - target) < 0.05;
    }
    check(`chapter ${k + 1} jump ("${items[k]}") moves S.tgt`, ok, `cur=${cur && cur.cur?.toFixed(3)} tgt=${cur && cur.tgt?.toFixed(3)} want~${target}`);
    await closeAllNow();
  }

  // item 7 opens Plan your visit. The dock hides at the gate (by design), so go back to Launch first.
  await ensure();
  await page.evaluate(() => window.__redesign.API.jump(0));
  await sleep(1500);
  await page.click('#menuB');
  await waitOn('#menuM');
  await sleep(900);
  await page.click('#fmHost .flowing-menu__item:nth-child(7) .flowing-menu__link', { timeout: 8000 });
  check('menu item "Plan your visit" opens the visit sheet', await waitOn('#visitM', 4000));
  await closeAllNow();

  await ensure();
  /* ---- Plan your visit ---- */
  await page.click('#visitB');
  check('Plan your visit opens from #visitB', await waitOn('#visitM'));
  check('visit sheet has its copy', await page.evaluate(() => document.querySelector('#visitBody')?.textContent.includes('PLAN YOUR VISIT') && document.querySelector('#visitBody').textContent.includes('THE THREE NIGHTS')));
  await sleep(300);
  await page.keyboard.press('Escape');
  check('visit sheet closes with Escape', await waitOff('#visitM'));
  await page.click('#visitB');
  await waitOn('#visitM');
  await sleep(300);
  await page.click('#visitX');
  check('visit sheet closes with its X', await waitOff('#visitM'));
  await page.click('#visitB');
  await waitOn('#visitM');
  await sleep(300);
  await page.click('#visitBack');
  check('visit sheet closes with "Back to the journey"', await waitOff('#visitM'));

  await ensure();
  /* ---- sticker sheet and award ---- */
  const countText = () => page.textContent('#cntN');
  await page.click('#cnt');
  check('sticker sheet opens from #cnt', await waitOn('#panelM'));
  check('sticker sheet has a grid of 16', await page.evaluate(() => document.querySelectorAll('#panelM .grid16 > div').length === 16));
  const hadStar = await page.evaluate(() => document.querySelector('#panelM .grid16 > div')?.classList.contains('got') === true);
  await page.keyboard.press('Escape');
  check('sticker sheet closes with Escape', await waitOff('#panelM'));

  const before = await countText();
  await page.evaluate(() => window.__redesign.API.award('star'));
  await sleep(200);
  const after = await countText();
  const n = (t) => parseInt(t, 10);
  check('award("star") increments the counter', hadStar ? n(after) === n(before) : n(after) === n(before) + 1, `${before} -> ${after} (already had star: ${hadStar})`);
  // a sticker that is not collected yet must add exactly one (ship 4, day0 12, day1 11, day2 13, gate 9)
  for (const [key, num] of [['ship', 4], ['day0', 12], ['day1', 11], ['day2', 13], ['gate', 9]]) {
    await page.click('#cnt');
    await waitOn('#panelM');
    const had = await page.evaluate((k) => document.querySelectorAll('#panelM .grid16 > div')[k - 1]?.classList.contains('got') === true, num);
    await page.evaluate(() => window.__redesign.API.closeAll());
    await waitOff('#panelM');
    if (had) continue;
    const b4 = await countText();
    await page.evaluate((kk) => window.__redesign.API.award(kk), key);
    await sleep(200);
    const a4 = await countText();
    check(`award("${key}") adds one sticker to the counter`, n(a4) === n(b4) + 1, `${b4} -> ${a4}`);
    break;
  }
  await page.click('#cnt');
  await waitOn('#panelM');
  check('sticker 1 shows as collected after award("star")', await page.evaluate(() => document.querySelector('#panelM .grid16 > div')?.classList.contains('got') === true));
  await page.evaluate(() => window.__redesign.API.closeAll());
  check('closeAll closes the sticker sheet', await waitOff('#panelM'));

  await ensure();
  /* ---- sound button ---- */
  const pressed = () => page.getAttribute('#snd', 'aria-pressed');
  const p0 = await pressed();
  await page.click('#snd');
  await sleep(150);
  const p1 = await pressed();
  const l1 = await page.getAttribute('#snd', 'aria-label');
  check('sound button turns on (aria-pressed true)', p1 === 'true' && l1 === 'Sound on', `was ${p0}, now ${p1}, label ${l1}`);
  await page.click('#snd');
  await sleep(150);
  const p2 = await pressed();
  const l2 = await page.getAttribute('#snd', 'aria-label');
  check('sound button turns off (aria-pressed false)', p2 === 'false' && l2 === 'Sound off', `now ${p2}, label ${l2}`);

  /* ---- Escape with nothing open does nothing harmful ---- */
  await page.keyboard.press('Escape');
  check('S.modal stays false with nothing open', await page.evaluate(() => window.__redesign.S.modal === false));

  const real = errors.filter((e) => !/favicon|ERR_|Failed to load resource/.test(e));
  check('no page errors while using the menu', real.length === 0, real.slice(0, 3).join(' | '));

  console.log(`page loads during the run: ${loads}`);
  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
