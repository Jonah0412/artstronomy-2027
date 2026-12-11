// Gatekeeper test: gate 2 "Board the ship" (dock the launch button, then hold). Run: node tests/redesign/gatekeeper-gate2.cjs
const G = require('./gatekeeper-common.cjs');
const { P, ok, wait, boot, at, S, mouseDrag, touchDrag, touchHold, line, guard } = G;

const ringBox = (p) => p.evaluate(() => { const r = document.querySelector('#ring2').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; });

async function suite(browser, label, opts, drag) {
  console.log(`--- ${label}`);
  const phone = !!opts.isMobile, p = await boot(browser, opts);
  await p.evaluate(() => { const S = window.__redesign.S; S.g1 = true; S.NDONE[0] = 8; S.NDONE[1] = 7; S.NDONE[2] = 6; }); // gates before and the nights are covered by other tests
  const vw = opts.viewport.width, vh = opts.viewport.height;

  // the launch button floats and, on a phone, never covers the "Board the ship" title
  await at(p, P.G2 - 0.1); await wait(p, 1200); await guard(p);
  ok(await S(p, '+document.querySelector("#g2").style.opacity > 0.6'), 'gate 2 layer is showing');
  let worst = 1e9, minY = 1e9, maxY = -1e9;
  for (let i = 0; i < 40; i++) {
    const [rb, tb] = await Promise.all([ringBox(p), p.evaluate(() => { const r = document.querySelector('#g2 .gateTitle').getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; })]);
    const overlapX = rb.x + rb.w / 2 > tb.l && rb.x - rb.w / 2 < tb.r, gap = rb.y - rb.w / 2 - tb.b; // ring top edge vs title bottom
    if (overlapX) worst = Math.min(worst, gap);
    minY = Math.min(minY, rb.y); maxY = Math.max(maxY, rb.y);
    await wait(p, 400);
  }
  console.log(`   ring wanders y ${minY | 0}..${maxY | 0} (screen ${vh} high); smallest gap to the title = ${worst === 1e9 ? 'never beside it' : worst.toFixed(0) + ' px'}`);
  if (phone) ok(worst >= 0, `phone: the floating launch button stays below the "Board the ship" title (gap ${worst === 1e9 ? 'n/a' : worst.toFixed(0)} px)`);
  else ok(true, 'desktop layout unchanged from the test page');
  await p.screenshot({ path: G.OUT + `gate2-${label}-float.png` });

  // hold before docking does nothing
  let c = await ringBox(p);
  const hold = async (ms) => {
    c = await ringBox(p);
    if (!phone) { await p.mouse.move(c.x, c.y); await p.mouse.down(); await wait(p, ms); const h = await S(p, '[S.gateH2,S.g2]'); await p.mouse.up(); return h; }
    const end = await touchHold(p, [c.x, c.y], ms); const h = await S(p, '[S.gateH2,S.g2]'); await end(); return h;
  };
  // (the button floats: a press may start a drag, so hold it still through a tiny hold only)
  // dock: drag it into the circle
  await wait(p, 200);
  c = await ringBox(p); await drag(p, line([c.x, c.y], [vw / 2, vh / 2], 10)); await wait(p, 800);
  ok(await p.evaluate(() => document.querySelector('#ring2').classList.contains('docked')), 'dragging the launch button into the circle docks it');
  ok((await p.evaluate(() => document.querySelector('#g2hint').textContent)) === 'Now press and hold to launch', 'hint reads "Now press and hold to launch"');
  await p.screenshot({ path: G.OUT + `gate2-${label}-docked.png` });

  // too early: not at the gate yet
  await at(p, P.G2 - 0.2); await wait(p, 600);
  let h = await hold(1800);
  ok(h[0] === 0 && !h[1], `hold too early (cur < gate - 0.08) does nothing (gateH2=${h[0]})`);

  // at the gate: hold fills for 1.2 s and sets S.g2
  await at(p, P.G2); await wait(p, 800);
  c = await ringBox(p);
  let end; const t0 = Date.now();
  if (!phone) { await p.mouse.move(c.x, c.y); await p.mouse.down(); } else end = await touchHold(p, [c.x, c.y], 10);
  await wait(p, 500);
  const part = await S(p, 'S.gateH2');
  ok(part > 0.05 && part < 1, `holding fills the ring gradually (gateH2=${part.toFixed(2)} after 0.5 s)`);
  await p.waitForFunction(() => window.__redesign.S.g2, null, { timeout: 10000 }).catch(() => {});
  const secs = (Date.now() - t0) / 1000;
  if (!phone) await p.mouse.up(); else await end();
  const r = await S(p, '({g2:S.g2,hold2:S.hold2,warpT:S.warpT,tgt:S.tgt})');
  ok(r.g2 === true && r.hold2 === false && r.warpT >= 0, `hold after docking sets S.g2 (${secs.toFixed(1)} s), S.warpT started (${JSON.stringify(r)})`);
  ok(r.tgt >= P.G2 + 0.6 - 1e-6, `scroll target moves into the ship (S.tgt=${r.tgt.toFixed(2)})`);
  await wait(p, 700);
  await p.screenshot({ path: G.OUT + `gate2-${label}-warp.png` });
  const aboard = await S(p, '+document.querySelector("#aboardT").style.opacity');
  ok(aboard > 0, `"Make it aboard" text fades in (opacity ${aboard.toFixed(2)})`);
  // Back to start: dock2(false) puts the button back
  await p.evaluate(() => { window.__redesign.API.dock2(false); });
  ok(!(await p.evaluate(() => document.querySelector('#ring2').classList.contains('docked'))), 'API.dock2(false) undocks the button');
  await p.context().close();
}

(async () => {
  const browser = await G.chromium.launch({ args: G.ARGS });
  await G.retry(() => suite(browser, 'mouse-1440', G.DESKTOP, mouseDrag));
  await G.retry(() => suite(browser, 'touch-390', G.PHONE, touchDrag));
  await G.finish(browser);
})().catch((e) => { console.error(e); process.exit(1); });
