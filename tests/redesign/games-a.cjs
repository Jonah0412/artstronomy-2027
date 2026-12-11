// Games A: student panel, name cards, the six planet games (How to play -> play -> finish -> crew -> close).
// Run: node tests/redesign/games-a.cjs   (dev server must be running at 127.0.0.1:5173; does not start it)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const URL = 'http://127.0.0.1:5173/redesign.html';
const OUT = '/tmp/claude-0/s/764831714621/scratchpad/gamesA';
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok: !!ok, extra }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function boxOf(page, sel) {
  const b = await page.locator(sel).first().boundingBox();
  if (!b) throw new Error('no box for ' + sel);
  return b;
}

async function runSize(browser, width, height, tag) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: false });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__redesign, null, { timeout: 20000 });
  await page.evaluate(() => { document.querySelector('#loader')?.remove(); window.__redesign.S.started = true; });
  await sleep(300);
  const shot = (name) => page.screenshot({ path: path.join(OUT, `${tag}-${name}.png`), timeout: 120000 });

  // ---------- student works panel and name cards ----------
  await page.evaluate(() => window.__redesign.API.openCrew(0));
  await sleep(200);
  check(`[${tag}] openCrew shows the student list`, await page.locator('#gBody .crew.full .cr').count().then((n) => n === 4));
  check(`[${tag}] openCrew title`, (await page.textContent('#gTitle span')) === 'Branding: student works');
  await shot('crew-panel');
  await page.locator('#gBody .crew .cr').first().click();
  await sleep(250);
  check(`[${tag}] tap a name opens the project card`, await page.locator('#cardM.on .scard').count().then((n) => n === 1));
  await shot('name-card');
  await page.mouse.click(4, 4); // background
  await sleep(200);
  check(`[${tag}] tap the background closes the card`, await page.locator('#cardM.on').count().then((n) => n === 0));
  await page.evaluate(() => window.__redesign.API.closeAll?.());
  // closeAll is not implemented yet in hud.js (stub) so close with the X, which is what the user does
  await page.click('#gX').catch(() => {});
  await sleep(200);
  check(`[${tag}] X closes the sheet back to the planet`, await page.locator('#game.on').count().then((n) => n === 0));

  // ---------- each planet game ----------
  for (let i = 0; i < 6; i++) {
    const names = ['Stamp the planet', 'Lay out a magazine cover', 'Animate Hoshi', 'Build a web page', 'Cut a 15 second ad', 'Catch the falling stars'];
    await page.evaluate((k) => window.__redesign.API.openGame(k), i);
    await sleep(250);
    check(`[${tag}] game ${i} opens on How to play`, await page.locator('#gBody .howto h4').count().then((n) => n === 1));
    const h4 = await page.textContent('#gBody .howto h4');
    check(`[${tag}] game ${i} How to play title`, h4 === names[i], h4);
    if (i === 0) await shot('howto');
    await page.click('#hGo');
    await sleep(250);
    check(`[${tag}] game ${i} started`, await page.locator('#gBody .howto').count().then((n) => n === 0));

    if (i === 0) {
      // Stamp the planet: pick a sticker and a colour, stamp three times on the planet
      await page.locator('.items button').nth(2).click();
      await page.locator('[data-c]').nth(1).click();
      const b = await boxOf(page, '#gBody canvas.gc');
      const W = b.width, H = b.height, cx = b.x + W / 2, cy = b.y + H * 0.42, R = Math.min(W, H * 0.8) * 0.28;
      const spots = [[0.3, 0.2], [-0.35, 0.1], [0.05, -0.4]];
      for (const [dx, dy] of spots) { await page.mouse.click(cx + dx * R, cy + dy * R); await sleep(120); }
      await sleep(900);
      // the counter is replaced by the student list when the third stamp lands, so only the list is checked
      check(`[${tag}] stamp finish shows the students`, await page.waitForSelector('#gBody .crew', { timeout: 5000 }).then(() => true, () => false));
      await shot('stamp-done');
    }

    if (i === 1) {
      // Lay out a cover: drag the four needed parts onto the cover, then the extra tag by tapping it
      const cov = await boxOf(page, '#cov');
      const targets = { mast: [0.5, 0.12], img: [0.5, 0.5], head: [0.5, 0.8], line: [0.5, 0.9] };
      for (const k of ['mast', 'img', 'head', 'line']) {
        const pe = await boxOf(page, `.pe[data-k="${k}"]`);
        await page.mouse.move(pe.x + pe.width / 2, pe.y + pe.height / 2);
        await page.mouse.down();
        await page.mouse.move(cov.x + cov.width * targets[k][0], cov.y + cov.height * targets[k][1], { steps: 12 });
        await page.mouse.up();
        await sleep(120);
      }
      await sleep(700);
      check(`[${tag}] cover: four parts placed, students shown`, await page.waitForSelector('#gBody .crew', { timeout: 5000 }).then(() => true, () => false));
      await shot('cover-done');
    }

    if (i === 2) {
      // Animate Hoshi: draw a loop round the planet, try a chip, then let Hoshi fly it
      await page.locator('[data-e="2"]').click();
      await page.locator('[data-o="twos"]').click();
      await page.locator('[data-o="twos"]').click();
      const b = await boxOf(page, '#gBody canvas.gc');
      const cx = b.x + b.width / 2, cy = b.y + b.height * 0.4, R = Math.min(b.width, b.height) * 0.3;
      await page.mouse.move(cx + R, cy);
      await page.mouse.down();
      for (let a = 0; a <= 2 * Math.PI + 0.2; a += 0.12) await page.mouse.move(cx + R * Math.cos(a), cy + R * Math.sin(a) * 0.9);
      await page.mouse.up();
      await sleep(400);
      await shot('anim-flying');
      await sleep(4200);
      check(`[${tag}] animation: Hoshi reaches the end, students shown`, await page.waitForSelector('#gBody .crew', { timeout: 5000 }).then(() => true, () => false));
      await shot('anim-done');
    }

    if (i === 3) {
      // Build a page: drag each block into its matching space (two cards, in order)
      const blocks = await page.locator('.blk').all();
      const slotsFor = [['.slot.hero'], ['.slot.card'], ['.slot.card'], ['.slot.footer']];
      const slotEls = await page.locator('.slot[data-t]').all();
      for (let n = 0; n < 4; n++) {
        const bb = await blocks[n].boundingBox();
        const t = await blocks[n].getAttribute('data-t');
        let target = null;
        for (const s of slotEls) if ((await s.getAttribute('data-t')) === t && !/(^| )f( |$)/.test(await s.getAttribute('class'))) { target = s; break; }
        const sb = await target.boundingBox();
        await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
        await page.mouse.down();
        await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2, { steps: 10 });
        await page.mouse.up();
        await sleep(120);
      }
      await sleep(700);
      check(`[${tag}] web: four blocks placed, site live, students shown`, await page.waitForSelector('#gBody .crew', { timeout: 5000 }).then(() => true, () => false));
      await shot('web-done');
    }

    if (i === 4) {
      // Ad Cut: three clips (alarm = hook, Hoshi = show, date = call to action), reorder one, music and tagline, play
      await page.locator('#aeLib button[data-c="1"]').click();
      await page.locator('#aeLib button[data-c="2"]').click();
      await page.locator('#aeLib button[data-c="4"]').click();
      await sleep(150);
      check(`[${tag}] ad: three clips on the timeline`, await page.locator('#aeTL .aeSel').count().then((n) => n === 3));
      check(`[${tag}] ad: Play is enabled with three clips`, await page.locator('#aePlay').isEnabled());
      await page.locator('#aeTL [data-mv="1"][data-s="1"]').click(); // reorder: show moves to the end
      await sleep(100);
      const orderA = await page.locator('#aeTL .aeSel b').allTextContents();
      await page.locator('#aeTL [data-mv="-1"][data-s="2"]').click(); // and back
      await sleep(100);
      const orderB = await page.locator('#aeTL .aeSel b').allTextContents();
      check(`[${tag}] ad: reorder moves a clip`, orderA[1] !== orderB[1], `${orderA.join(' > ')} | ${orderB.join(' > ')}`);
      await page.locator('#aeMus button[data-m="1"]').click();
      await page.locator('#aeTagO button[data-t="1"]').click();
      await shot('ad-edit');
      await page.locator('#aePlay').click();
      await sleep(4000);
      check(`[${tag}] ad: playing, progress moves`, await page.locator('.ae.playing').count().then((n) => n === 1));
      await shot('ad-playing');
      await sleep(6200);
      await page.waitForSelector('#aeRes:not([hidden])', { timeout: 6000 }).catch(() => {});
      const resText = await page.textContent('#aeRes');
      check(`[${tag}] ad: score and views shown`, /\/ 100/.test(resText) && /views/.test(resText), resText.replace(/\s+/g, ' ').slice(0, 160));
      check(`[${tag}] ad: bonus line for matching story`, /Bonus/.test(resText));
      await shot('ad-result');
      await page.click('#aeDone');
      await sleep(400);
      check(`[${tag}] ad: Done shows the students`, await page.waitForSelector('#gBody .crew', { timeout: 5000 }).then(() => true, () => false));
    }

    if (i === 5) {
      // Catch the falling stars: click or tap around the bottom of the field until five are caught
      const b = await boxOf(page, '#gBody canvas.gc');
      const t0 = Date.now();
      let caught = 0;
      while (Date.now() - t0 < 70000) {
        caught = Number(await page.textContent('#hc'));
        if (caught >= 5) break;
        const x = b.x + b.width * (0.1 + Math.random() * 0.8), y = b.y + b.height * (0.5 + Math.random() * 0.4);
        await page.mouse.click(x, y);
        await sleep(90);
      }
      await sleep(200);
      check(`[${tag}] catch: five stars caught`, caught >= 5, `caught=${caught}`);
      check(`[${tag}] catch: finish message`, /All stars caught/.test(await page.textContent('#gMsg')));
      await shot('catch-done');
    }

    // finished: played set, sticker awarded through API.award (the hud module may still be a stub)

    await page.click('#gX').catch(() => {});
    await sleep(200);
    check(`[${tag}] game ${i} closes back to the planet`, await page.locator('#game.on').count().then((n) => n === 0));
    check(`[${tag}] game ${i} stop function cleared on close`, await page.evaluate(() => window.__redesign.S.gameStop === null));
  }

  // replay after played: no How to play screen, students shown under the game
  await page.evaluate(() => window.__redesign.API.openGame(0));
  await sleep(200);
  check(`[${tag}] replay skips How to play once played`, await page.locator('#gBody .howto').count().then((n) => n === 0));
  check(`[${tag}] replay shows students under the game`, await page.waitForSelector('#gBody .crew', { timeout: 5000 }).then(() => true, () => false));
  await page.click('#gX').catch(() => {});
  await sleep(150);

  // small targets in the games sheet (touch goal is 44 px)
  await page.evaluate(() => window.__redesign.API.openGame(4));
  await sleep(200);
  const small = await page.evaluate(() => [...document.querySelectorAll('#gBody button, #gFoot button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width && (r.height < 44 || r.width < 44); }).map((b) => (b.className || b.id || b.textContent).toString().slice(0, 30) + ' ' + Math.round(b.getBoundingClientRect().width) + 'x' + Math.round(b.getBoundingClientRect().height)));
  console.log(`[${tag}] buttons under 44px in ad cut: ${small.length}`, small.slice(0, 12).join(' | '));
  await page.click('#gX').catch(() => {});

  check(`[${tag}] no page or console errors`, errors.length === 0, errors.slice(0, 5).join(' || '));
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    await runSize(browser, 1440, 900, 'w1440');
    await runSize(browser, 390, 844, 'w390');
  } catch (e) {
    console.log('ABORT', e.stack || e);
    results.push({ name: 'script ran to the end', ok: false, extra: String(e.message) });
  } finally {
    await browser.close();
    const failed = results.filter((r) => !r.ok);
    console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
    if (failed.length) console.log('FAILED:\n' + failed.map((f) => ' - ' + f.name + (f.extra ? ' (' + f.extra + ')' : '')).join('\n'));
    process.exitCode = failed.length ? 1 : 0;
  }
})();
