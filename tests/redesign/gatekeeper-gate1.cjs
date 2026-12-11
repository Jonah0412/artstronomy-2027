// Gatekeeper test: gate 1 (4 rocks + hold). Run: node tests/redesign/gatekeeper-gate1.cjs
const G = require('./gatekeeper-common.cjs');
const { P, ok, wait, boot, at, S, center, mouseDrag, touchDrag, touchHold, line, guard } = G;

async function suite(browser, label, opts, drag, holdFn) {
  console.log(`--- ${label}`);
  const p = await boot(browser, opts), ring = () => center(p, '#ring1');
  const phone = !!opts.isMobile;
  const holdRing = async (ms) => { // press and hold the ring for ms, return what the gate did
    const c = await ring();
    if (!phone) { await p.mouse.move(...c); await p.mouse.down(); await wait(p, ms); const r = await S(p, '[S.gateH1,S.g1]'); await p.mouse.up(); return r; }
    const end = await touchHold(p, c, ms); const r = await S(p, '[S.gateH1,S.g1]'); await end(); return r;
  };
  const dockRock = async (i) => { // loose rocks glide to new spots after each dock (0.55 s transition): wait, then drag the rock into the circle
    await wait(p, 750); const a = await center(p, '.rkB', i), c = await ring(); await drag(p, line(a, c, 10)); await wait(p, 100); };
  const count = () => p.evaluate(() => document.querySelector('#g1cnt').textContent);

  // 1. at the gate with no rocks: the hold does nothing
  await at(p, P.G1); await wait(p, 900); await guard(p);
  ok(await S(p, '!S.g1 && +document.querySelector("#g1").style.opacity > 0.9'), 'gate layer is showing at the gate');
  let r = await holdRing(1500);
  ok(r[0] === 0 && !r[1], `hold with 0 rocks does nothing (gateH1=${r[0]})`);
  await p.screenshot({ path: G.OUT + `gate1-${label}-start.png` });

  // 2. drag three rocks in: counter follows, hold still does nothing
  for (let i = 0; i < 3; i++) await dockRock(i);
  await wait(p, 300);
  ok(await count() === '3 / 4', `counter reads 3 / 4 after three rocks (${await count()})`);
  r = await holdRing(1500);
  ok(r[0] === 0 && !r[1], `hold with 3 rocks does nothing (gateH1=${r[0]})`);

  // 3. the fourth rock goes in by a drag, but the visitor has not scrolled to the gate yet: hold still does nothing
  await at(p, P.G1 - 0.12); await wait(p, 600);
  await dockRock(3); await wait(p, 300);
  ok(await p.evaluate(() => document.querySelector('#g1').classList.contains('ready')), 'four rocks in: gold HOLD button appears (#g1.ready)');
  ok((await p.evaluate(() => document.querySelector('#g1step b').textContent)) === 'Step 2 of 2' && (await p.evaluate(() => document.querySelector('#g1stepT').textContent)) === 'Press and hold the gold button for a long time', 'step text switches to "Press and hold the gold button for a long time"');
  r = await holdRing(1500);
  ok(r[0] === 0 && !r[1], `hold too early (cur < gate - 0.08) does nothing (gateH1=${r[0]})`);

  // 4. at the gate with 4 rocks: the hold fills, then opens the next chapter
  await at(p, P.G1); await wait(p, 500);
  const c = await ring(); let end;
  const t0 = Date.now();
  if (!phone) { await p.mouse.move(...c); await p.mouse.down(); } else end = await touchHold(p, c, 10);
  await wait(p, 350);
  const part = await S(p, 'S.gateH1');
  ok(part > 0.02 && part < 1, `holding fills the ring gradually (gateH1=${part.toFixed(2)} after 0.35 s)`);
  ok((await p.evaluate(() => document.querySelector('#g1stepT').textContent)) === 'Keep holding, the rocks are sticking together', 'step text switches to "Keep holding, the rocks are sticking together"');
  await p.waitForFunction(() => window.__redesign.S.g1, null, { timeout: 15000 }).catch(() => {});
  const secs = (Date.now() - t0) / 1000;
  if (!phone) await p.mouse.up(); else await end();
  const o = await S(p, '({g1:S.g1,hold1:S.hold1,burstT:S.burstT,gExp:S.gExp,tgt:S.tgt,h1End:S.h1End})');
  ok(o.g1 === true, `holding with 4 rocks opens the gate: S.g1 = true after ${secs.toFixed(1)} s (about 0.8 s without GL, about 3.2 s with GL)`);
  ok(o.hold1 === false && o.burstT >= 0 && o.gExp >= 0 && o.h1End > 0, `S.hold1 false, S.burstT/gExp started, S.h1End set (${JSON.stringify(o)})`);
  ok(o.tgt >= P.BORN + 0.15 - 1e-6, `scroll target moves on to the next chapter (S.tgt=${o.tgt.toFixed(2)})`);
  ok((await S(p, 'window.__gk')) !== undefined && (await p.evaluate(() => window.__gk.aw)).includes('gate'), "API.award('gate') was called");
  await wait(p, 2500); await guard(p);
  ok(await S(p, 'S.bornVis > 0.5'), `"Stars are born" layer is visible (S.bornVis=${(await S(p, 'S.bornVis')).toFixed(2)})`);
  await p.screenshot({ path: G.OUT + `gate1-${label}-born.png` });
  // scroll is free again past the gate
  await p.mouse.move(300, 300); await p.mouse.wheel(0, 900); await wait(p, 400);
  ok(await S(p, 'S.tgt > 3.3'), `scroll moves on past the gate (S.tgt=${(await S(p, 'S.tgt')).toFixed(2)})`);

  // 5. Back to start clears it
  await p.evaluate(() => { const A = window.__redesign.A || window.__redesign.API; A.rkReset(); });
  ok((await count()) === '0 / 4', 'API.rkReset() puts the rocks back (0 / 4)');
  await p.context().close();
}

(async () => {
  const browser = await G.chromium.launch({ args: G.ARGS });
  await G.retry(() => suite(browser, 'mouse-1440', G.DESKTOP, mouseDrag));
  await G.retry(() => suite(browser, 'touch-390', G.PHONE, touchDrag));
  await G.finish(browser);
})().catch((e) => { console.error(e); process.exit(1); });
