# Module contract (read this first)

Everything is ES modules in `src/redesign/`. The entry is `redesign.html` -> `main.js`.
The source of truth is the v12 test page: `/home/user/scratch-v12/index.html` (1916 lines, one inline script). Port behaviour,
numbers, timings and copy from it exactly; only the structure changes.

## Shared things (`core.js`)
- Helpers: `$ $$ clamp lerp ss RM COARSE PHONE asset`. `asset('hoshi-happy.webp')` gives the URL of a file in `public/redesign/assets/`.
  Never write `assets/...` or a leading `/` in code or HTML: use `asset()`.
- Constants: `P` (chapter positions), `NDRAW NHOLD NOUT NIN NSPAN NLK`, `dayS0(di)`, `CHAPS`.
- `S` is the shared state. Replace the test page's loose variables with these fields:
  `cur tgt T started modal lastInput g1 g2 gateH1 gateH2 hold1 hold2 burstT warpT gExp h1End nVis bornVis mx my NDONE clrBox deckOn gameStop FM mapCur`.
  Write them as `S.g1 = true` etc. Read them as `S.cur`.
- `setTarget(v)` / `nudge(d)` / `maxT()` / `jump(p)` live in `scroll.js`. Use `setTarget(v)` instead of `tgt = v` (it respects the cap).
  For a deliberate move past the cap (for example after a gate opens) set `S.tgt` directly like the test page does.
- `busy` (array of functions): push a predicate that returns true while your drag is active, so touch scroll is paused.
- `GL = {R, scene, cam, cv}`: the shared three.js objects (owned by `scene/gl.js`).
- `API`: registry for cross-module calls. In your `init()` assign what you offer (`API.openGame = openGame`) and call other modules
  lazily (`API.award('star')`). Do NOT import another chapter module (no import cycles). You may import `core.js`, `scroll.js`, `data/*`.
  Names: award giveSticker toast panel closeAll openGame openCrew openCard openVisit openMenu closeMenu openAR arStop openScan closeScan
  openArcade closeArcade goHome jump flyTo burstAt rkReset dock2 lineTo deckClose setHoshi shipFocus loadShip fitCanvas loop dragify inRect

## Each chapter module exports
- `init()` once, after the DOM is ready: build DOM that the test page builds in JS, add listeners, register `API.*`.
- `step(c, dt)` every frame (c = S.cur) if the chapter animates: show/hide its layer with `show()` from `ui/layers.js`.
- `reset()` where Back to start must clear its state.

## Rules
- Hidden layers must not catch taps: hidden = `visibility:hidden` + `pointer-events:none` together; children never override while the parent is hidden.
- Respect `RM` (reduced motion): instant changes instead of fly-throughs.
- One owner per file. Do not edit files you do not own: tell Pilot (the lead).
- Keep the test page's copy and numbers. Brand only: Fraunces / Instrument Sans / IBM Plex Mono, ink #0d1424, moon #fffef6, gold #ffd400
  (coral #ff6b5b only for "off the line" strokes and misses). No new colours.
- No third-party embeds, no copyrighted music, no analytics, nothing leaves the device.
- Do not run git commands that change history. Do not commit. Do not push.
