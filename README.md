# ARTStronomy 2026 — The Painted Sky

The exhibition site for ARTStronomy 2026, the UTAR Faculty of Creative Industries
final-year project exhibition (GMBB, Level 5, Kuala Lumpur, 18–20 December 2026).

Live: https://artstronomy2026.github.io/artstronomy-2026/

## Concept

The whole page is one painted film. Scrolling scrubs a sequence of illustrated frames
(observatory → atelier → orrery → gallery → moonlit city → goodnight) drawn on a single
canvas. **Hoshi**, the exhibition mascot, is part of the paintings: never more than one
Hoshi on a screen. The chapters:

| Ch. | Section | What it does |
| --- | --- | --- |
| 0 | Prologue | Hero, loader constellation, MYT countdown |
| 1 | The Atelier | Arena stat card, creators / disciplines / nights |
| 2 | The Orrery | The painted planets are buttons; pick one to filter the gallery |
| 3 | The Gallery | Pinned horizontal hall of 22 gilded frames, Flip filter, detail sheet |
| 4 | Three Nights | Day packs and the full schedule, `.ics` download |
| 5 | Visit | Venue info and the constellation RSVP form |
| 6 | Goodnight | FAQ, blind-box stickers, footer, link to the AR poster |

Unknown URLs show a 404 "sky roulette" page.

**The Observatory Room** (`#room`, opened from the header, the Atelier or the footer) is a
painted study you can look around: the telescope opens the AR poster, the frame wall the
virtual gallery, the wireless the radio scanner (`#room/radio`, optional camera hand control
with a preview of what the camera sees).
With reduced motion or no WebGL it becomes a flat, fully usable painting.

## Stack

Vite 6 · React 19 · GSAP (ScrollTrigger, SplitText, Flip) · Lenis · three.js.
Fonts: Fraunces, Instrument Sans, IBM Plex Mono (self-hosted via Fontsource).

## Development

Requires Node.js 22+.

```sh
npm ci
npm run dev        # http://localhost:5173
npm test           # data, countdown, assets, room
npm run build      # dist/client
npm run build:pages  # GitHub Pages build under /artstronomy-2026/ (+ 404.html)
npm run preview -- --base /artstronomy-2026/   # inspect a Pages build locally
```

### Layout

- `src/film/` — frame loader (decodes in a worker, priority queue around the playhead),
  the canvas, and the scroll timeline.
- `src/three/` — the starfield (`Stage.jsx`, mouse screens only) and the room panorama (`room.js`).
- `src/room/` — the Observatory Room. Its hotspot positions are in `src/data/room.js`;
  open the site with `?room-calibrate` to re-tune them.
- `src/radio/`, `src/gallery/`, `src/immersive/` — the scanner and virtual gallery the room opens.
- `src/sections/` — one file per chapter, plus `NotFound.jsx`.
- `src/ui/` — loader, header/timecode, chapter rail, stickers, shared pieces.
- `src/data/` — roster, programme, FAQ, chapters, stickers.
- `src/lib/` — `asset()`, countdown, `.ics`, event bus, media-query hooks.
- `src/styles/` — tokens and per-section CSS. In these files `24u` means
  `calc(24 * var(--u))`, where `--u` is `100vw / 1440` (desktop), `/ 834` (tablet) or
  `/ 390` (mobile). The rewrite is done by a small Vite plugin in `vite.config.mjs`.

### Asset URLs

Every runtime URL goes through `asset()` (`src/lib/asset.js`), which prefixes
`import.meta.env.BASE_URL`. Never hard-code a leading `/` for files in `public/`,
or the site breaks under `/artstronomy-2026/`.

## Content to fill in

Search the repo for `TODO(content)`.

**Creators** (`src/data/creators.js`): each creator has `behance`, `caption`,
`portfolio`, `avatar`, `projectImage` and `projectTitle`, all `null` until students
submit. Until then the gallery shows an initials constellation and "Behance soon".

- Avatars: drop a 600×800 WebP at `public/creators/{id}.webp` and set
  `avatar: 'creators/{id}.webp'`. If the file is missing the card falls back to the
  initials constellation automatically.
- `behance`: full URL; the "Behance soon" pill becomes a link.
- `caption`: one line shown on the card and in the detail sheet.

**Programme** (`src/data/programme.js`): exact times and titles. The source spelling
"Astrophotohraphy" is kept as supplied (marked `TODO(content)`); the FAQ displays the
corrected spelling.

## RSVP form

The form validates in the browser and always shows the ticket on success. To collect
submissions, set an endpoint at build time:

```sh
cp .env.example .env     # then set VITE_RSVP_ENDPOINT
```

It POSTs JSON (`name`, `email`, `nights`, `role`, `note`, `at`). The payload is also kept in
`localStorage` under `artstronomy-rsvp`. With a Google Apps Script web app, deploy it as
"Anyone", read `e.postData.contents`, and return JSON; if the browser blocks the
`application/json` preflight, change the request header to `text/plain` in
`src/sections/Visit.jsx`. Without an endpoint nothing leaves the browser.

## Regenerating the painted frames

The film is built from five Higgsfield clips and their keyframe stills. Generated files are
committed under `public/film/`: AVIF with a WebP fallback, in 1920, 1280 and phone-portrait
sets, plus 2560 / 1600 / portrait stills. Phones use the WebP frames, which decode faster.

```sh
npm run assets:fetch    # download source clips/stills into assets-src/
npm run assets:frames   # build frames, stills, room panorama and manifest.json
npm run assets:stickers # sticker stills for the blind box
npm run assets          # all three
```

Clips 2–4 are currently 720p. Put 2K versions in `assets-src/higgsfield/` as
`clip2_up.mp4`, `clip3_up.mp4`, `clip4_up.mp4` and rebuild; they are preferred automatically.

## Accessibility and motion

- `prefers-reduced-motion`: no Lenis, no pin, no scrub. Stills become CSS backgrounds,
  sections cross-fade in.
- The gallery detail sheet and the room trap focus and close on Esc. The orrery's planet
  hotspots are desktop-only and mirrored by a keyboard-accessible discipline list.
- Phones and tablets skip the starfield, header blur and film grain to keep scrolling smooth;
  phones also get portrait frames and a 2-column gallery.

## Not touched by the redesign

`public/ar-poster/**` and the `targets*.mind` tracking files are untouched. The AR
poster is linked from the footer as "Living poster (AR)" and opens inside the room. `scripts/prepare-pages.mjs`
prefixes the AR page's absolute URLs for the Pages base path.

The legacy `site/` snapshot, `worker/` and `preview.mjs` are retained for reference only.

Third-party licenses remain alongside their files. Exhibition artwork and creator
content remain the property of their respective owners.
