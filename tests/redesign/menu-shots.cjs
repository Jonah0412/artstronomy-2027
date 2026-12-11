// Menu owner screenshots: the menu, Plan your visit and the sticker sheet at 1440 and 390 wide.
// Output: /tmp/claude-0/s/764831714621/scratchpad/menu/ (one PNG per view and width)
const { chromium } = require('playwright');
const path = require('path');
const OUT = process.env.SHOT_DIR || '/tmp/claude-0/s/764831714621/scratchpad/menu';
const URL = process.env.REDESIGN_URL || 'http://127.0.0.1:5173/redesign.html';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(page) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      await page.goto(URL, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.__redesign, null, { timeout: 30000 });
      await page.evaluate(() => {
        document.querySelector('#loader')?.remove();
        window.__redesign.S.started = true;
        document.querySelector('#hud')?.classList.add('on');
        document.querySelector('#dock')?.classList.add('on');
        window.__redesign.S.lastInput = performance.now();
      });
      await sleep(600);
      return;
    } catch (e) { await sleep(1000); }
  }
  throw new Error('could not boot');
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const sizes = [[1440, 900, 'd1440'], [390, 844, 'm390']];
  for (const [w, h, tag] of sizes) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await boot(page);
    await page.screenshot({ path: path.join(OUT, `${tag}-01-launch.png`) });
    await page.click('#menuB');
    await sleep(3400); // the intro sweep finishes at about 2.5 s
    await page.screenshot({ path: path.join(OUT, `${tag}-02-menu.png`) });
    await page.hover('#fmHost .flowing-menu__item:nth-child(4) .flowing-menu__link');
    await sleep(900);
    await page.screenshot({ path: path.join(OUT, `${tag}-02b-menu-hover.png`) });
    await page.keyboard.press('Escape');
    await sleep(300);
    await page.click('#visitB');
    await sleep(1800);
    await page.screenshot({ path: path.join(OUT, `${tag}-03-visit.png`) });
    await page.keyboard.press('Escape');
    await sleep(300);
    await page.click('#cnt');
    await sleep(600);
    await page.screenshot({ path: path.join(OUT, `${tag}-04-stickers.png`) });
    await page.close();
    console.log('shots done', tag);
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(2); });
