// Planet game copy: the "How to play" screen for each game and the Hand tracking entry (index 5). Copied word for word from test page v12 (lines 1610-1618, 1620-1621).
// Index matches PLANETS in data/planets.js; index 5 is the catch-the-stars game that the map does not show.

export const HOWTO = [
  ['Stamp the planet', ['Pick a colour at the bottom.', 'Pick a shape, a Hoshi or a sticker.', 'Press on the planet to stamp it. Stamp it three times to finish.']],
  ['Lay out a magazine cover', ['Drag each cover part from the list onto the cover.', 'Gold guide lines appear when a part lines up.', 'Place the four needed parts to finish. The issue tag is extra.']],
  ['Animate Hoshi', ['Draw one loop around the planet with your mouse or finger.', 'Hoshi flies along the path you drew.', 'Try the easing and onion skin buttons, or drag the timeline to scrub.']],
  ['Build a web page', ['Drag each block on the right into the page.', 'Hero, cards and footer each have their own space.', 'Fill all four spaces and the site goes live.']],
  ['Cut a 15 second ad', ['Tap three clips to put them on the timeline: a hook first, then the work, then the date.', 'Use the arrows on a clip to move it, or × to take it out.', 'Pick music and a tagline, then press Play and see how people react.'], 'Tap only, so a mouse or your finger both work. Turn your sound on for the music.'],
  ['Catch the falling stars', ['Move your mouse or finger to aim.', 'Press when a star is under your hand to catch it.', 'Catch five stars to finish.'], 'On the real site you pinch in front of the camera instead.'],
];

// Entry for index 5 (Hand tracking). The map never shows it; the crew panel and the menu may open it.
export const HAND = {
  k: 'Hand tracking',
  c: '#fffef6',
  game: 'Catch the falling stars',
  sub: 'Move to aim, press (or pinch, on the real site) to catch five stars.',
};
