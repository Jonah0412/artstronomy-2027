# ARTStronomy 2026 · Painted Sky, fix pass v2

Design review · 10 December 2026 · branch `painted-sky-v2`

Every section of the fix brief (A to E) is built. Of the acceptance list in section F, **two targets are not fully met** (frame sharpness ratio and frame drops on a slowed processor) and **nothing has been tested on an iPhone**. Everything else passed in desktop Chrome, including its phone and tablet emulation.

## Scorecard

| Acceptance check | Result | Evidence |
|---|---|---|
| One Hoshi per screen | **Pass** | 60 scroll positions on desktop, 40 on phone, the study, and the 404 |
| `dw/sw` ≤ 1.3 at 1440×900 on a 2× screen | **Not met** | 1.67 on every clip (v1: about 2.5). Stills reach 1.25. See "Not met" below |
| < 5% dropped frames with 4× CPU slowdown, no fallbacks | **Not met reliably** | Normal speed passes (0.3% down, 3.5% up). Slowed: 3.7% to 23.7% |
| Headline ghosts sit on their own line | **Pass** | Every headline measured at 1920, 1440, 1024 and 375: none wraps or clips |
| No content under the header | **Pass** | Every chapter reached from the rail or chapter bar at 1920, 1440, 1024, 768; scrolled at 375 |
| Prologue buttons visible at 1440×900; phone Hoshi clear of text | **Pass** | Checked at 8 screen sizes |
| Orrery: painted planets only, hotspots, keyboard, throw | **Pass** | 5 hotspots; hover, Enter and filtering all verified |
| Gallery pills clear of frames, crisp labels | **Pass** | Screenshots at 5 widths |
| Gold foil, correct moons, drawn stars | **Pass** | Before/after below |
| Observatory Room (section E) | **Pass, except iOS motion look** | 43 automated checks: 42 passed in the final run, and the Home key one (a timing fault in the test) passed when re-run alone |
| Reduced motion, keyboard only, 375 / 768 / 1024 / 1440 / 1920 | **Pass** | Keyboard reaches every chapter, all 88 stops show a focus ring |
| A real iPhone (Safari) | **Not tested** | No iPhone available, and no simulator: this Mac lacks the full Xcode install |
| `npm test` and `npm run build:pages` | **Pass** | 66 of 66 tests; Pages build succeeds |
| `public/ar-poster` unchanged | **Pass** | Byte-identical to the starting commit |

## Not met, and why

### Frame sharpness: 1.67, target 1.3

A 1440×900 screen at 2× is 2880×1800 pixels, so a 16:9 picture covering it is 3200 pixels wide. The brief asks for 1920-wide clip frames, and 3200 ÷ 1920 = 1.67. The target cannot be reached with that frame size. The 2560 stills do reach it (1.25). Meeting it during motion would need 2560-wide frames: about 1.8 times as many pixels to download and decode, which would also work against the frame-drop target below.

Separately, **clips 2, 3 and 4 are still the 720p originals**, so those three transitions are visibly softer than the first two. The build already prefers `clip2_up.mp4`, `clip3_up.mp4` and `clip4_up.mp4` as soon as they are in `assets-src/higgsfield/`.

### Dropped frames on a 4× slowed processor

| Run | Scrolling down | Scrolling up | Frames not ready |
|---|---|---|---|
| Normal speed | 0.3% | 3.5% | 0 |
| 4× slowed, run 1 | 6.3% | 3.7% | 0 |
| 4× slowed, run 2 | 10.5% | 8.1% | 13 (scrolling up) |
| 4× slowed, run 3 | 23.7% | 7.8% | 0 |

These were measured on a Mac that was busy and almost out of swap space, which is likely why the runs differ so much. Treat them as "not proven", and repeat on an idle machine. The biggest cost found was painting the full-screen film, and capping its resolution while it moves cut dropped frames a great deal. The longest pauses seem to be around the Gallery.

## A and B · Assets and blur

| Before (v1) | After (v2) |
|---|---|
| ![Before](docs/design-review-v2/before-midclip.jpg) | ![After](docs/design-review-v2/after-midclip.jpg) |

*Mid-transition. v1 shows two Hoshis and a tripled headline; v2 shows the new 1080p clip.*

| Before (v1) | After (v2) |
|---|---|
| ![Before](docs/design-review-v2/before-zoom.jpg) | ![After](docs/design-review-v2/after-zoom.jpg) |

*Same area of the atelier at 100% zoom on a 2× screen. On still images the gain is modest; the larger gain is in the moving frames.*

| Finding | Change |
|---|---|
| A. New atelier, new clips, room painting | Added; frame rate read from each clip (all 24 fps) |
| B1. Clip frames too small | Rebuilt at 1920, 1280 and phone-portrait sets (20.8, 14.5 and 3.9 MB), with 2560 / 1600 / portrait stills |
| B2. Last clip frame shown while resting | The 2K still is drawn, crossfaded over the last 8 frames |
| B3. Canvas settings | Sized from the element, pixel ratio capped, high-quality smoothing |
| B4. Slow zoom softened frames | Off while scrubbing; applied as a CSS transform while resting |
| B5. Headline copies misaligned | One coral and one teal copy inside each line |
| B6. 3D resolution only ever dropped | Has a floor now and steps back up |
| B7. Blurry gallery text | No 3D depth on text; track moves in whole pixels |
| B8. Soft text halos | Tight shadow plus a gradient behind text blocks |
| B9. Small images drawn large | Loader and stickers capped |

## C · Smoothness

These do not show in screenshots. They are confirmed in the code; the combined effect is the frame measurement above.

| Finding | Change |
|---|---|
| C1. Frame loading | Decoding moved to a background worker with a priority queue around the playhead |
| C2. Stepping while scrubbing | Neighbouring frames are blended |
| C3. Double smoothing | One layer of smoothing (Lenis), direct scrubbing |
| C4. Full-screen repaints | Static grain; blur only on the header |
| C5. 3D running nonstop | Draws only when something is visible or moving |
| C6. Page re-rendering on scroll | Live numbers are written directly, a few times a second |
| C7. Hoshi button forcing layout | Sized on chapter change, moved with transforms |
| C8. Off-screen work | Paused when out of view |

## D · Design, chapter by chapter

### D0 and D1 · Global rules and Prologue

| Before (v1) | After (v2) |
|---|---|
| ![Before](docs/design-review-v2/before-prologue.jpg) | ![After](docs/design-review-v2/after-prologue.jpg) |

*Buttons were below the fold; headline doubled. Now both buttons are visible and there is one Hoshi.*

| Before (v1) | After (v2) |
|---|---|
| ![Before](docs/design-review-v2/before-phone-prologue.jpg) | ![After](docs/design-review-v2/after-phone-prologue.jpg) |

*Phone: Hoshi sat behind the headline and the menu button was cut off.*

### D2 · The Atelier

| Before (v1) | After (v2) |
|---|---|
| ![Before](docs/design-review-v2/before-atelier.jpg) | ![After](docs/design-review-v2/after-atelier.jpg) |

*Three Hoshis and a face strip became one Hoshi seated by the stool, four text buttons, a clear stat card and a way into the study.*

| Before (v1) | After (v2) |
|---|---|
| ![Before](docs/design-review-v2/before-phone-atelier.jpg) | ![After](docs/design-review-v2/after-phone-atelier.jpg) |

*Phone: the numbers and stickers no longer collide with Hoshi.*

### D3 · The Orrery

| Before (v1) | After (v2) |
|---|---|
| ![Before](docs/design-review-v2/before-orrery.jpg) | ![After](docs/design-review-v2/after-orrery.jpg) |

*The computer-generated spheres are gone; the painted planets are the buttons.*

| Before (v1) | After (v2) |
|---|---|
| ![Before](docs/design-review-v2/before-phone-orrery.jpg) | ![After](docs/design-review-v2/after-phone-orrery.jpg) |

*Phone: the list no longer fights the 3D planets.*

![Pointing at a planet rings it, dims the rest, and updates the list and caption.](docs/design-review-v2/orrery-hover.jpg)

*Pointing at a planet rings it, dims the rest, and updates the list and caption.*

### D4 · The Gallery

| Before (v1) | After (v2) |
|---|---|
| ![Before](docs/design-review-v2/before-gallery.jpg) | ![After](docs/design-review-v2/after-gallery.jpg) |

*The painting dims and blurs behind the frames, and the filter pills have their own space.*

### D5 · Three Nights

| Before (v1) | After (v2) |
|---|---|
| ![Before](docs/design-review-v2/before-nights.jpg) | ![After](docs/design-review-v2/after-nights.jpg) |

*Gold foil instead of rainbow, a full moon that reads as full, drawn stars, and a clear "open" night.*

### D6 · Visit

| Before (v1) | After (v2) |
|---|---|
| ![Before](docs/design-review-v2/before-visit.jpg) | ![After](docs/design-review-v2/after-visit.jpg) |

*Darker column behind the details; the countdown sticker lost its white disc.*

| Before (v1) | After (v2) |
|---|---|
| ![Before](docs/design-review-v2/before-ticket.jpg) | ![After](docs/design-review-v2/after-ticket.jpg) |

*The success ticket fills its panel, with the chosen night and a stub.*

### D7 · Goodnight

| Before (v1) | After (v2) |
|---|---|
| ![Before](docs/design-review-v2/before-finale.jpg) | ![After](docs/design-review-v2/after-finale.jpg) |

*The double-exposed Hoshi is fixed and the sticker pouch is redrawn in gold.*

### D8 · 404

| Before (v1) | After (v2) |
|---|---|
| ![Before](docs/design-review-v2/before-404.jpg) | ![After](docs/design-review-v2/after-404.jpg) |

*One headline instead of two offset ones, both buttons on screen, and only one Hoshi.*

## E · The Observatory Room

New in v2, so there is no "before". It opens from the header, the Atelier button and the footer. Look around by dragging or with the arrow keys; the telescope opens the AR poster, the frame wall opens the virtual gallery, the wireless opens the radio scanner, and the door leads back.

![The door transition out and back.](docs/design-review-v2/room-door.jpg)

*The door transition out and back.*

|   |   |
|---|---|
| ![](docs/design-review-v2/room-desk.jpg) | ![](docs/design-review-v2/room-hover.jpg) |

*At rest, and pointing at the frame wall.*

|   |   |
|---|---|
| ![](docs/design-review-v2/room-radio.jpg) | ![](docs/design-review-v2/room-flat.jpg) |

*The radio inside the dial; the flat version used with reduced motion or no 3D support.*

|   |   |
|---|---|
| ![](docs/design-review-v2/room-tablet.jpg) | ![](docs/design-review-v2/room-phone-radio.jpg) |

*Tablet, and the radio as a full-screen sheet on a phone.*

| Room check | Result |
|---|---|
| Three entry points; Esc, Back, the door and Leave all return to the same place with focus restored | Pass |
| `#room/radio` link works under `/artstronomy-2026/`, no missing files | Pass |
| Drag, arrows, Home, Enter; painting edge never shows | Pass |
| Phone motion-sensor look after "Enable motion look" | Not tested (needs a real iPhone) |
| Glows on hover and focus; exactly one Hoshi | Pass |
| Camera only after "Enable hand control", released on close (tested with a simulated camera) | Pass |
| AR poster opens and closes; a close message from another window is ignored | Pass |
| Only one 3D scene draws while the gallery is open | Pass |
| Without 3D support the flat room works | Pass |

Hotspot positions are stored in `src/data/room.js` and can be re-tuned with `?room-calibrate`.

## Found during testing and fixed

- Headlines rendered as three stacked copies.
- The italic "d" in "painted" was clipped, so the 404 read "paintea".
- With reduced motion, the page scrolled sideways and a second still Hoshi floated over later chapters.
- Radio scanner headings were nearly invisible.
- Clicking Hoshi did nothing on first load.
- 1024×768 tablets: the scroll hint ran into the event details, the Orrery headline crossed Hoshi's face, and the gallery counter sat on a frame.
- The 404 showed two Hoshis.
- A focused button in the study had gold text on a cream background.

## Judgement calls

- **404 background.** The brief asks for the Hoshi sticker and also a painting with its own Hoshi. Rule zero says one, so the sticker stays and the painting behind it is now the plain night sky.
- **Prologue Hoshi.** The painted one is removed when the images are built, rather than masked in the browser.
- **Room layout.** The painting is 2.36:1 and its objects are spread wider than the starting values in the brief, so not all four are in view at once. Each can be reached by looking, and phones can turn further than the brief's limit.
- **Virtual gallery.** Its VR mode stays inside the gallery.

## Still to do

- **Try it on your iPhone:** scroll the whole page once; check Hoshi never covers text; open the study, tap "Enable motion look" and turn around; open the radio and try hand control; rotate the phone.
- Supply the 2K versions of clips 2–4 and run `npm run assets`.
- Repeat the slowed-processor measurement on an idle machine.
- Nothing is committed to git yet.

## Appendix · Screenshots

![One Hoshi per screen: desktop scroll positions 1–30.](docs/design-review-v2/scrub-desktop-1.jpg)

*One Hoshi per screen: desktop scroll positions 1–30.*

![Desktop scroll positions 31–60.](docs/design-review-v2/scrub-desktop-2.jpg)

*Desktop scroll positions 31–60.*

![Phone: 40 scroll positions.](docs/design-review-v2/scrub-phone.jpg)

*Phone: 40 scroll positions.*

![Reduced motion.](docs/design-review-v2/reduced-motion.jpg)

*Reduced motion.*

![1920 wide.](docs/design-review-v2/width-1920.jpg)

*1920 wide.*

![768 wide.](docs/design-review-v2/width-768.jpg)

*768 wide.*

![375 wide.](docs/design-review-v2/width-375.jpg)

*375 wide.*

Some appendix images were taken before the last small style fixes listed above.
