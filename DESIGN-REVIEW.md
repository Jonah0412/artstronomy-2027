# ARTStronomy 2026 — "The Painted Sky": Final Design Review

Branch `redesign-painted-sky` · reviewed 10 Dec 2026 against the dev build and the
GitHub Pages build (`/artstronomy-2026/`). Screenshots are in
[docs/design-review/](docs/design-review/).

---

## 1. Design intent

One continuous painted film, scrubbed by scroll, with a real 3D mascot (Hoshi) living on
top of it. The page should feel like walking through a night-time atelier: observatory →
atelier → orrery → gallery → moonlit city → goodnight. Editorial type and gold-leaf details
keep it grown-up; stickers, dot-matrix digits and the lenticular frames keep it playful.

| Layer | What it is |
| --- | --- |
| Film | A single `<canvas>` drawing 5 clips × 76 frames + 6 stills, cover-fit with Ken Burns drift, pointer parallax and seam crossfades |
| Stage | One three.js renderer: Hoshi GLB (cursor-reactive), a 5-planet orrery, a pointer-reactive starfield |
| Content | DOM sections above the film, scrolled by Lenis and pinned/scrubbed with GSAP |
| Chrome | Loader constellation, header with REC timecode + MYT countdown, chapter rail, sticker cursor trail |

---

## 2. Design system

### Colour (`src/styles/tokens.css`)

| Token | Hex | Use |
| --- | --- | --- |
| `--night` / `--navy` / `--ink` | `#0d1424` / `#161f30` / `#0a0f1b` | Page and panel grounds |
| `--gold` | `#ffd400` | Primary accent, CTAs, "one" italic emphasis |
| `--gold-leaf` | `#e7b84a` | Gallery frames, rules on paper |
| `--moon` | `#fffef6` | Primary text on dark |
| `--paper` | `#f3ecdc` | FAQ sheet, gallery label cards |
| `--teal` / `--cobalt` / `--coral` / `--violet` | `#56c6b5` / `#3e7bef` / `#ff6b5b` / `#8b6cf0` | Discipline and highlight colours |

Discipline colours (orrery planets, filter pills, avatar constellations): Branding gold,
Web Design teal, Publishing `#a7c2f5`, Advertising coral, Animation violet.

### Type

| Role | Face | Notes |
| --- | --- | --- |
| Display | Fraunces (variable, roman + italic) | Headlines; the italic gold word is the signature move |
| Body / UI | Instrument Sans (variable) | |
| Labels / data | IBM Plex Mono | Uppercase, tracked; timecode, chapter labels, tags |

Scale (desktop / tablet / mobile): mega 168 / 120 / 64 · h1 112 / 84 / 48 · h2 72 / 56 / 36 ·
h3 36 / 30 / 24 · body 18 / 18 / 16.

### Responsive unit

Sizes are written as `24u` = `calc(24 * var(--u))`, with `--u = 100vw / 1440` (≥1200),
`/ 834` (768–1199), `/ 390` (<768). A small Vite plugin does the rewrite. The design
therefore scales proportionally within each breakpoint instead of snapping.

### Signature devices

- **Misregister titles:** headlines carry offset riso colour plates behind the main text.
- **Gilded lenticular frames:** gallery cards flip between two images via an animated
  `@property --stripe` mask.
- **DotDigits:** 5×7 dot-matrix numerals for stats and the countdown.
- **Stickers:** 16 Hoshi stickers used in the cursor trail, rows, and the blind-box finale.
- **Crosshair section frames:** corner marks and a `CH.n — NAME` pill on every chapter.

---

## 3. Chapter-by-chapter review

### Ch.0 Prologue — `01-prologue-desktop.jpg`, `09-prologue-mobile.jpg`
Strong first screen. Painted observatory fills the viewport, 3D Hoshi hovers over the
painted Hoshi, headline "Many visions, *one* creative universe." with the italic gold "one".
Header shows REC timecode and "Opens in 08d 07h" pill plus an RSVP button.
- ✅ Hierarchy and contrast are good on desktop; headline stays legible over the painting.
- ⚠️ Mobile: Hoshi sits partly behind the wordmark and headline. Text remains readable, but
  the two compete. Candidate follow-up: nudge Hoshi to the upper right on narrow screens.

### Ch.1 The Atelier — `02-atelier-desktop.jpg`
Text right, arena left: Hoshi stands in a gold ring beside the painted easel, with the
stat card (creators / disciplines / nights) in dot-matrix digits.
- ✅ Layout follows the painting; copy sits on the darkest part of the frame.
- ⚠️ The 3D Hoshi overlaps the painted one, so two Hoshis are visible at once. Intentional
  as a "paint comes alive" beat, but worth a design decision.

### Ch.2 The Orrery — `03-orrery-desktop.jpg`
Five tilted orbits around the painted armillary, one planet per discipline. Hover a planet
for its discipline panel; click to filter the gallery. A legend (buttons) mirrors this for
keyboard and touch.
- ✅ After review, the sun was shrunk to a small translucent core so the painted Hoshi inside
  the armillary stays readable.
- ✅ Planets fade in a few seconds after arrival, so the first moment shows only the painting.

### Ch.3 The Gallery — `04-gallery-filtered.jpg`
Pinned horizontal hall of 22 gilded frames; discipline filter with a Flip reorder; detail
sheet with focus trap and Esc to close. Creators without submitted work show an initials
constellation avatar and "Behance soon".
- ✅ Frames and label cards read clearly against the star-field background.
- ✅ Filtering returns the reader to the first frame (fixed during review: the shortened pin
  used to drop them into the Visit section).
- ⚠️ The misregister shadow of the headline slightly touches the filter pills row at 1440×900.
- ℹ️ Gallery is visually repetitive until real avatars and captions arrive; this is a content
  dependency, not a layout one.

### Ch.4 Three Nights — `05-nights-desktop.jpg`
Three foil day packs (Fri 18 / Sat 19 / Sun 20) with moon phases, over a full schedule
ticket strip; "Add this night to your calendar" downloads an `.ics`.
- ✅ Strong, clear structure; highlights carry a gold tag and a sticker.
- ✅ "ONGOING" tags come from the programme data (all-day items), not the live clock.

### Ch.5 Visit — `06-rsvp-ticket.jpg`
Venue details left, constellation RSVP form right (name, email, nights, role, note).
Empty submit shows inline errors and moves focus to the first one. Success flips the card
into an "Admit one" ticket with an add-to-calendar button and a "Screenshot this ticket"
PNG.
- ✅ Validation copy is friendly and specific.
- ✅ Countdown uses Kuala Lumpur time (UTC+8) regardless of the visitor's locale.
- ⚠️ Submissions stay in the browser unless `VITE_RSVP_ENDPOINT` is set.

### FAQ — "Asked before."
Seven questions on a torn-paper sheet. Clear and quiet. The misregister ghost behind the
title has lower contrast on cream than on dark, which is acceptable for a decorative plate.

### Ch.6 Goodnight — `07-finale-desktop.jpg`
Sleeping Hoshi on a crescent moon, "See you *under* the stars.", a blind-box sticker pack
(progress saved in `localStorage`, "found n / 16"), then a footer with chapter links, venue,
social links, "Living poster (AR)" and a large wordmark whose gold fill scrubs in.
- ✅ After review, Hoshi was moved up and the footer given more top padding so the
  "Chapters" column is no longer covered.

### 404 — `08-404.jpg`
"This star hasn't been painted yet." with a still-frame roulette ("Spin the sky").
- ✅ Fixed during review: the buttons used to sit just below the fold at 900px tall.

---

## 4. Findings summary

| # | Finding | Severity | Status |
| --- | --- | --- | --- |
| 1 | Orrery sun hid the painted Hoshi | Medium | Fixed |
| 2 | Chapter/title stopped updating during the pinned gallery | Medium | Fixed |
| 3 | Gallery filter jumped the page into another section | High | Fixed |
| 4 | 404 actions below the fold at 1440×900 | Low | Fixed |
| 5 | Finale Hoshi covered the footer "Chapters" heading | Low | Fixed |
| 6 | Mobile prologue: Hoshi competes with headline | Low | Open |
| 7 | Two Hoshis (3D + painted) visible together in several chapters | Design call | Open |
| 8 | Gallery headline shadow touches the filter pills at 1440×900 | Low | Open |
| 9 | Placeholder content (avatars, captions, Behance links) | Content | Open |

---

## 5. Not verified

These were **not** checked, so treat them as open:

- Reduced-motion behaviour (stills, static Hoshi, no pin/Lenis) — implemented, not exercised
- Tablet widths (768–1199) beyond the default 800px pane
- Lighthouse performance / accessibility scores and the stated performance budgets
- Keyboard-only navigation across the whole page (only the gallery sheet focus trap was seen)
- Film scrub quality while scrolling (seams, black frames) — only still states were reviewed
- Real mobile devices, touch behaviour and the AR poster itself (files verified to load, not run)
- 1920px and larger widths

## 6. Technical checks that did pass

- `npm test`: 17 / 17 pass
- `npm run build:pages` succeeds; initial JS ≈ 158 kB gzip (three.js is lazy-loaded, ≈ 190 kB gzip)
- Pages build served from `/artstronomy-2026/`: all requests 200, no console errors,
  `404.html` identical to `index.html`
- No horizontal overflow at 375px
- `public/ar-poster/**` and `targets*.mind` untouched; poster assets still resolve
