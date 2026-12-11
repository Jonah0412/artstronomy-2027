// Gatekeeper test: Three Nights layout sweep. Scrolls through every night at several screen sizes and checks that the speaker planets
// stay clear of the time card and the night title, and that every planet is the same size (70 px desktop, 52 px phone).
// Run: node tests/redesign/gatekeeper-nights-layout.cjs   (SIZES=1440x900,390x844 to pick sizes)
const G = require('./gatekeeper-common.cjs');
const { ok, wait, boot, at, S, dayS0, guard } = G;
const sizes = (process.env.SIZES || '1440x900,1280x720,1024x768,390x844').split(',').map((s) => s.split('x').map(Number));

const measure = (p) => p.evaluate(() => {
  const R = (el) => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
  const out = [];
  document.querySelectorAll('.day').forEach((d, di) => {
    if (+d.style.opacity < 0.6) return;
    const evc = R(d.querySelector('.evc')), ttl = R(d.querySelector('.ttl'));
    d.querySelectorAll('.spk').forEach((s) => {
      const orb = s.querySelector('.orb').getBoundingClientRect(), sr = R(s);
      const ring = { l: orb.left - orb.width * 0.25, r: orb.right + orb.width * 0.25, t: orb.top, b: s.getBoundingClientRect().bottom }; // orb ring overhangs the button box
      const hit = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
      out.push({ di, name: s.querySelector('b').textContent, orb: orb.width, card: hit(ring, evc), title: hit(ring, ttl), vis: sr.r > 0 && sr.l < innerWidth && sr.b > 0 && sr.t < innerHeight });
    });
  });
  return out;
});

async function sweep(browser, w, h) {
  const phone = w <= 640, opts = phone ? { viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 } : { viewport: { width: w, height: h } };
  console.log(`--- ${w}x${h}`);
  const p = await boot(browser, opts);
  await p.evaluate(() => { const S = window.__redesign.S; S.g1 = true; S.NDONE[0] = 8; S.NDONE[1] = 7; S.NDONE[2] = 6; });
  const bad = [], sizesSeen = new Set(); let seen = 0;
  for (let di = 0; di < 3; di++) {
    for (let k = 0; k <= 1.0001; k += 0.04) {
      const cur = dayS0(di) + 0.02 + k * 1.2; // the part of the night that draws the line and pulls back
      await at(p, cur); await wait(p, 650);
      for (const m of await measure(p)) {
        if (!m.vis) continue; seen++; sizesSeen.add(Math.round(m.orb));
        if (m.card || m.title) bad.push(`night ${di + 1} cur=${cur.toFixed(2)} ${m.name}${m.card ? ' touches the time card' : ''}${m.title ? ' touches the title' : ''}`);
      }
    }
    await guard(p);
    await p.screenshot({ path: G.OUT + `nights-layout-${w}-night${di + 1}.png` });
  }
  ok(seen > 5, `${seen} planet samples measured`);
  ok(bad.length === 0, `speaker planets clear of the time card and the title at ${w}x${h}${bad.length ? ': ' + bad.slice(0, 6).join('; ') + (bad.length > 6 ? ` (+${bad.length - 6} more)` : '') : ''}`);
  const want = phone ? 52 : 70;
  ok([...sizesSeen].every((s) => Math.abs(s - want) <= 2), `planets are ${want}px on every night (seen ${[...sizesSeen].join(', ')})`);
  await p.context().close();
}

(async () => {
  const browser = await G.chromium.launch({ args: G.ARGS });
  for (const [w, h] of sizes) await G.retry(() => sweep(browser, w, h));
  await G.finish(browser);
})().catch((e) => { console.error(e); process.exit(1); });
