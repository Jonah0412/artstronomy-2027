const { chromium } = require('playwright');
(async () => { try {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type()==='error'||m.type()==='warning') errs.push(m.type()+': '+m.text()); });
  await p.goto('http://127.0.0.1:5173/redesign.html', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__redesign, null, { timeout: 20000 });
  await p.evaluate(() => { document.querySelector('#loader')?.remove(); const R=window.__redesign; R.S.started=true; document.querySelector('#hud').classList.add('on'); document.querySelector('#dock').classList.add('on'); });
  await p.evaluate(() => window.__redesign.API.jump(13.3));
  await new Promise(r => setTimeout(r, 1200));
  await p.evaluate(() => window.__redesign.API.openMenu());
  await new Promise(r => setTimeout(r, 1200));
  console.log(await p.evaluate(() => ({ on: document.querySelector('#menuM').className, items: document.querySelectorAll('#fmHost .flowing-menu__item').length, host: document.querySelector('#fmHost').innerHTML.slice(0,200), modal: window.__redesign.S.modal })));
  console.log('ERRS', errs.slice(0,12).join('\n'));
  await b.close();
 } catch (e) { console.log("ERR", e.message); } })();
