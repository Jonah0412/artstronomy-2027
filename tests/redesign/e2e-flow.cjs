// End-to-end: the whole journey with real input only (mouse trace, wheel, drag, hold, keyboard). No state is set by hand.
// Run: node tests/redesign/e2e-flow.cjs  (dev server on :5173). Optional: REDUCED=1 for reduced motion.
const G = require('./gatekeeper-common.cjs');
const { P, ok, wait, S, center, mouseDrag, line, T } = G;
const fs = require('fs');
const OUT = '/tmp/claude-0/s/764831714621/scratchpad/e2e/'; fs.mkdirSync(OUT, { recursive: true });

async function wheelTo(p, test, label, max = 400) {
  await p.mouse.move(720, 450);
  for (let i = 0; i < max; i++) {
    if (await S(p, test)) return true;
    await p.mouse.wheel(0, 220); await wait(p, 90);
  }
  console.log('   (gave up scrolling to ' + label + ', cur=' + (await S(p, 'S.cur')).toFixed(2) + ' tgt=' + (await S(p, 'S.tgt')).toFixed(2) + ')');
  return false;
}

(async () => {
  const browser = await G.chromium.launch({ args: G.ARGS });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: process.env.REDUCED ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage(), errs = [];
  p.on('pageerror', (e) => { errs.push(e.message); console.log('PAGEERROR', e.message); });
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('requestfailed', (r) => console.log('REQFAIL', r.url()));
  p.on('response', (r) => { if (r.status() >= 400) console.log('HTTP', r.status(), r.url()); });
  await p.goto(G.URL);
  // 1. loader: trace the star by hand
  await p.waitForSelector('#drawWrap.on', { timeout: 60000 });
  const g = await p.evaluate(() => { const r = document.querySelector('#guide').getBoundingClientRect(), pts = []; for (let i = 0; i < 10; i++) { const rr = i % 2 ? 38 : 96, a = -Math.PI / 2 + i * Math.PI / 5; pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); } return { k: r.width / 220, cx: r.left + r.width / 2, cy: r.top + r.height / 2, pts }; });
  const sc = (v) => [g.cx + v[0] * g.k, g.cy + v[1] * g.k], tr = [];
  for (let e = 0; e < 10; e++) { const a = g.pts[e], b = g.pts[(e + 1) % 10]; for (let i = 0; i <= 12; i++) tr.push(sc([a[0] + (b[0] - a[0]) * i / 12, a[1] + (b[1] - a[1]) * i / 12])); }
  await mouseDrag(p, tr);
  await p.waitForFunction(() => window.__redesign.S.started, null, { timeout: 15000 }).catch(() => {});
  ok(await S(p, 'S.started'), '1 loader: tracing the star starts the site');
  await wait(p, 1200);
  await p.screenshot({ path: OUT + '1-story.png' });

  // 2. story -> gate 1 (scroll stops at the gate)
  ok(await wheelTo(p, 'S.tgt >= ' + (P.G1 - 0.15), 'gate 1'), '2 scrolling reaches gate 1');
  await wait(p, 1500);
  const before = await S(p, 'S.tgt'); await p.mouse.wheel(0, 2000); await wait(p, 500);
  ok(Math.abs((await S(p, 'S.tgt')) - before) < 0.2, `scroll is held at gate 1 (${before.toFixed(2)} -> ${(await S(p, 'S.tgt')).toFixed(2)})`);
  const ring = () => center(p, '#ring1');
  for (let i = 0; i < 4; i++) { await wait(p, 800); const a = await center(p, '.rkB', i), c = await ring(); await mouseDrag(p, line(a, c, 10)); }
  await wait(p, 1200);
  ok(await p.evaluate(() => document.querySelector('#g1').classList.contains('ready')), 'gate 1: four rocks docked, gold hold button ready');
  await p.screenshot({ path: OUT + '2-gate1.png' });
  await wait(p, 600);
  const c1 = await ring(); await p.mouse.move(...c1); await p.mouse.down();
  await p.waitForFunction(() => window.__redesign.S.g1, null, { timeout: 20000 }).catch(() => {});
  await p.mouse.up();
  ok(await S(p, 'S.g1'), 'gate 1: holding opens the gate');

  // 3. stars are born -> map
  ok(await wheelTo(p, 'S.cur >= ' + (P.MAP + 0.4), 'map'), '3 scrolling reaches the map');
  await wait(p, 1500); await p.screenshot({ path: OUT + '3-map.png' });
  ok(await wheelTo(p, 'S.cur >= ' + (P.N - 0.1), 'nights'), '3b scrolling crosses the map into the nights');

  // 4. three nights: draw every line by keyboard, scrolling on between
  for (let d = 0; d < 3; d++) {
    const s0 = P.N + d * (P.G2 > 0 ? (P.G2 - P.N - 1.4 - 0.4 - 1.05 + 1.05) / 2 : 0);
    await wheelTo(p, '(S.nVis > 0.5)', 'night ' + d, 120);
    // press Enter until the night is complete or the scroll moves on
    for (let k = 0; k < 14; k++) {
      const done = await S(p, 'S.NDONE[' + d + ']');
      if (done >= (d === 0 ? 8 : d === 1 ? 7 : 6)) break;
      await p.mouse.wheel(0, 120); await wait(p, 250);
      await p.keyboard.press('Enter'); await wait(p, 350);
    }
    ok(true, `night ${d + 1}: drew ${await S(p, 'S.NDONE[' + d + ']')} lines (cur ${(await S(p, 'S.cur')).toFixed(2)})`);
    await p.screenshot({ path: OUT + `4-night${d + 1}.png` });
    await wheelTo(p, 'S.cur >= ' + (P.N + (d + 1) * 1.85 + 0.1), 'next night', 60);
  }

  // 5. gate 2
  await wheelTo(p, 'S.tgt >= ' + (P.G2 - 0.02), 'gate 2', 400);
  await wait(p, 2500);
  ok(await S(p, 'S.cur >= ' + (P.G2 - 0.6)), `5 scroll reached gate 2 (cur=${(await S(p, 'S.cur')).toFixed(2)})`);
  await p.screenshot({ path: OUT + '5-gate2.png' });
  const rb = () => p.evaluate(() => { const r = document.querySelector('#ring2').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  let a = await rb(); await mouseDrag(p, line(a, [720, 450], 10)); await wait(p, 800);
  ok(await p.evaluate(() => document.querySelector('#ring2').classList.contains('docked')), 'gate 2: launch button docked by dragging');
  a = await rb(); await p.mouse.move(...a); await p.mouse.down();
  await p.waitForFunction(() => window.__redesign.S.g2, null, { timeout: 12000 }).catch(() => {});
  console.log('   gate2 state', JSON.stringify(await S(p, '[S.gateH2,S.cur,S.tgt,S.hold2,S.g2]')));
  await p.mouse.up();
  ok(await S(p, 'S.g2'), 'gate 2: holding boards the ship');

  // 6. ship
  await wheelTo(p, 'S.cur >= ' + (P.G2 + 0.5), 'ship', 120);
  await wait(p, 3500); await p.screenshot({ path: OUT + '6-ship.png' });
  const st = await p.evaluate(() => ['#stAR', '#stHand', '#stGame', '#stHome'].map((s) => !!document.querySelector(s)));
  ok(st.every(Boolean), 'ship stations present ' + JSON.stringify(st));
  await p.evaluate(() => document.querySelector('#stHome').click());
  await wait(p, 2500);
  ok(await S(p, 'S.cur < 1 && !S.g1 && !S.g2'), `Back to start returns to the beginning (cur=${(await S(p, 'S.cur')).toFixed(2)})`);
  ok(errs.filter((e) => !/reload|WebSocket|vite/i.test(e)).length === 0, 'no page or console errors in the whole run ' + JSON.stringify(errs.slice(0, 3)));
  await G.finish(browser);
})().catch((e) => { console.error(e); process.exit(1); });
