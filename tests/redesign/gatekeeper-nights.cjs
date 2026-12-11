// Gatekeeper test: Three Nights draw-it-yourself. Run: node tests/redesign/gatekeeper-nights.cjs
const G = require('./gatekeeper-common.cjs');
const { P, NDRAW, NLK, dayS0, ok, wait, boot, at, S, center, mouseDrag, touchDrag, line, guard } = G;

// screen position of star i of night di, as the page measures it (centre x, top + min(h/2, 22))
const star = (p, di, i) => p.evaluate(([di, i]) => { const r = document.querySelectorAll(`#day${di} .ev`)[i].getBoundingClientRect(); return [r.left + r.width / 2, r.top + Math.min(r.height / 2, 22)]; }, [di, i]);
// wait until the night camera has stopped moving (the stars hold still for 3 samples)
async function settle(p, di, i) {
  let last = null, same = 0;
  for (let k = 0; k < 40 && same < 3; k++) { await wait(p, 250); const q = await star(p, di, i); same = last && Math.hypot(q[0] - last[0], q[1] - last[1]) < 0.5 ? same + 1 : 0; last = q; }
}
const say = (p) => p.evaluate(() => [document.querySelector('#nGuideT').textContent, document.querySelector('#nGuide').classList.contains('miss'), document.querySelector('#nGuide').classList.contains('on')]);
const NDONE = (p, di = 0) => S(p, `S.NDONE[${di}]`);
const perp = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L, L]; };

async function suite(browser, label, opts, drag) {
  console.log(`--- ${label}`);
  const phone = !!opts.isMobile, p = await boot(browser, opts);
  await p.evaluate(() => { window.__redesign.S.g1 = true; }); // gate 1 is covered by its own test
  await at(p, P.N + 0.01); await wait(p, 600);
  await settle(p, 0, 0); await guard(p);
  ok(await S(p, 'S.nVis > 0.9') && (await say(p))[2], 'Three Nights layer and the guide pill are showing');
  ok((await say(p))[0] === 'Drag from the glowing star to the next one', 'guide says "Drag from the glowing star to the next one"');
  await p.screenshot({ path: G.OUT + `nights-${label}-1start.png` });

  // scroll is capped until the night is drawn
  await p.mouse.move(200, 200); await p.mouse.wheel(0, 4000); await wait(p, 500);
  let t = await S(p, 'S.tgt');
  ok(t <= dayS0(0) + 0.01, `scroll capped at the first star before any line is drawn (S.tgt=${t.toFixed(3)})`);

  const a = await star(p, 0, 0), b = await star(p, 0, 1), [nx, ny, L] = perp(a, b);
  const tol = Math.max(22, L * 0.14);
  // tap on the star without dragging
  await mouseDrag(p, [a]); await wait(p, 100);
  let m = await say(p);
  ok(m[0] === 'Press on the glowing star and drag to the next one' && m[1], `press without a drag: "${m[0]}"`);
  // a drag that starts away from the star is ignored (needs to start within max(44 px, 5vw))
  const far = Math.max(44, 1440 * 0.05) + 70, off0 = [a[0] - nx * far, a[1] - ny * far];
  await drag(p, line(off0, b, 8)); await wait(p, 150);
  ok((await NDONE(p)) === 0, `a drag starting ${far | 0} px from the star does not count`);
  // off target: drag the wrong way
  await drag(p, line(a, [a[0] - (b[0] - a[0]), a[1] - (b[1] - a[1])], 8)); await wait(p, 150);
  m = await say(p);
  ok(m[0] === 'Nearly. Stay on the faint guide line' && m[1] && (await NDONE(p)) === 0, `off-target drag misses: "${m[0]}"`);
  // a straight line snaps; a drag that only strays a little still counts
  const jitter = line(a, b, 8).map((q, i, arr) => (i && i < arr.length - 1 ? [q[0] + nx * Math.sin(i) * tol * 0.5, q[1] + ny * Math.sin(i) * tol * 0.5] : q));
  await drag(p, jitter); await wait(p, 200);
  ok((await NDONE(p)) === 1, `a straight drag from star 1 to star 2 snaps (S.NDONE[0]=${await NDONE(p)})`);
  t = await S(p, 'S.tgt');
  ok(t > dayS0(0) + 0.05, `scroll target moved on with the line (S.tgt=${t.toFixed(3)})`);
  await p.mouse.move(200, 200); await p.mouse.wheel(0, 4000); await wait(p, 400);
  const cap1 = dayS0(0) + NDRAW * NLK / 8 + 0.002;
  t = await S(p, 'S.tgt');
  ok(t <= cap1 + 0.005 && t > dayS0(0) + 0.05, `cap moved forward by one line, not more (S.tgt=${t.toFixed(3)}, cap ${cap1.toFixed(3)})`);
  await settle(p, 0, 1);
  // second segment (longer on a phone): a drag that stops short, a wobbly drag, then a good one
  {
    const a2 = await star(p, 0, 1), b2 = await star(p, 0, 2), [nx2, ny2, L2] = perp(a2, b2), tol2 = Math.max(22, L2 * 0.14);
    await drag(p, line(a2, [a2[0] + (b2[0] - a2[0]) * 0.45, a2[1] + (b2[1] - a2[1]) * 0.45], 8)); await wait(p, 150);
    m = await say(p);
    ok(m[0] === 'Nearly. Let go on the next glowing star' && m[1] && (await NDONE(p)) === 1, `drag that stops short misses: "${m[0]}"`);
    const wob = Array.from({ length: 60 }, (_, i) => { const t = i / 59, w = Math.sin(t * Math.PI * 4) * tol2 * 2.6; return [a2[0] + (b2[0] - a2[0]) * t + nx2 * w, a2[1] + (b2[1] - a2[1]) * t + ny2 * w]; });
    await drag(p, wob); await wait(p, 150);
    m = await say(p);
    ok(m[0] === 'Nearly. Stay on the faint guide line' && m[1] && (await NDONE(p)) === 1, `wobbly drag misses: "${m[0]}"`);
    await p.screenshot({ path: G.OUT + `nights-${label}-2miss.png` });
    await drag(p, line(a2, b2, 8)); await wait(p, 200);
    ok((await NDONE(p)) === 2, `a straight drag from star 2 to star 3 snaps (S.NDONE[0]=${await NDONE(p)})`);
    await settle(p, 0, 2);
  }
  await p.keyboard.press('Enter'); await wait(p, 200);
  ok((await NDONE(p)) === 3, 'Enter draws the next line (keyboard)');
  await p.keyboard.press('Space'); await wait(p, 200);
  ok((await NDONE(p)) === 4, 'Space draws the next line (keyboard)');
  // tapping a time slot that is not reached yet
  await p.evaluate(() => document.querySelectorAll('#day0 .ev')[7].click()); await wait(p, 100);
  m = await say(p);
  ok(m[0] === 'Draw the line to this star first' && m[1], `tapping a later time slot: "${m[0]}"`);
  // tapping needs real hit-testing: the star under the pointer is the star (nothing hidden on top)
  await settle(p, 0, 4);
  const c3 = await star(p, 0, 4), top = await p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e && (e.closest('.ev,.spk') ? 'ev' : e.className || e.tagName); }, [c3[0], c3[1] - (phone ? 0 : 0)]);
  ok(top === 'ev', `the star under the pointer is the star itself (element: ${top})`);
  await p.screenshot({ path: G.OUT + `nights-${label}-3drawn.png` });

  // finish the night with the keyboard, scroll moves on afterwards
  for (let i = 0; i < 6; i++) await p.keyboard.press('Enter');
  await wait(p, 300);
  ok((await NDONE(p)) === 8, `night one drawn (S.NDONE[0]=${await NDONE(p)})`);
  m = await say(p);
  ok(m[0] === 'Capricornus is complete. Keep scrolling', `completion message: "${m[0]}"`);
  await wait(p, 1500);
  t = await S(p, 'S.tgt');
  ok(t >= dayS0(0) + NDRAW + 0.019, `scroll continues after the night is drawn (S.tgt=${t.toFixed(3)})`);
  await p.mouse.move(200, 200); await p.mouse.wheel(0, 6000); await wait(p, 500);
  t = await S(p, 'S.tgt');
  ok(t > dayS0(0) + NDRAW && t <= dayS0(1) + 0.01, `then the next night caps it at its first star (S.tgt=${t.toFixed(3)} <= ${(dayS0(1) + 0.002).toFixed(3)})`);
  await wait(p, 5000); await guard(p);
  await p.screenshot({ path: G.OUT + `nights-${label}-4night2.png` });

  // hidden days never catch taps; the speaker planets exist on night two
  await at(p, dayS0(1) + 0.01); await wait(p, 1500);
  const pe = await p.evaluate(() => [0, 1, 2].map((di) => { const d = document.querySelector('#day' + di); const live = +d.style.opacity > 0.6; const kids = [...d.querySelectorAll('.ev,.spk,.evc')]; return { di, live, vis: d.style.visibility, pe: [...new Set(kids.map((k) => getComputedStyle(k).pointerEvents))].join() }; }));
  console.log('   ', JSON.stringify(pe));
  ok(pe.every((d) => (d.live ? d.pe === 'auto' : d.pe === 'none')), 'only the visible night takes taps (hidden .ev/.spk/.evc cards are pointer-events:none)');
  // blur: heavy on phones, so skipped on coarse pointers
  await at(p, dayS0(1) + 0.1); await wait(p, 300);
  const blur = await p.evaluate(() => [...document.querySelectorAll('.day')].map((d) => d.style.filter).join('|'));
  ok(phone ? !/blur/.test(blur) : true, phone ? `no blur on the night cards on a phone (filter: "${blur}")` : `desktop filter values: "${blur}"`);
  await p.context().close();
}

(async () => {
  const browser = await G.chromium.launch({ args: G.ARGS });
  await G.retry(() => suite(browser, 'mouse-1440', G.DESKTOP, mouseDrag));
  await G.retry(() => suite(browser, 'touch-390', G.PHONE, touchDrag));
  await G.finish(browser);
})().catch((e) => { console.error(e); process.exit(1); });
