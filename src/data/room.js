// The Observatory Room: where things are in the painting, in radians from its centre.
// yaw + is right, pitch + is up, r is a station's radius.
// Measured against public/room/room-pano (3168×1344). To re-measure, run the dev server with
// ?room-calibrate, drag the rings, press C and paste the result here.
export const PANO = { theta: 2.618, aspect: 3168 / 1344 };

export const STATIONS = [
  { id: 'ar', slug: 'telescope', label: 'THE TELESCOPE · AR POSTER', title: 'AR Poster', yaw: -0.82, pitch: -0.045, r: 0.175 },
  { id: 'gallery', slug: 'gallery', label: 'THE FRAME WALL · VIRTUAL GALLERY (BETA)', title: 'Virtual Gallery', yaw: -0.23, pitch: -0.11, r: 0.2 },
  { id: 'scanner', slug: 'radio', label: 'THE WIRELESS · RADIO SCANNER', title: 'Radio Scanner', yaw: 0.511, pitch: -0.187, r: 0.07 },
  { id: 'website', slug: 'door', label: 'THE DOOR · BACK TO THE EXHIBITION', title: 'Back to the website', yaw: 1.055, pitch: -0.1, r: 0.17 },
];

export const stationById = (id) => STATIONS.find((s) => s.id === id) ?? null;

/** Where the camera rests, and returns to on Home. */
export const REST = { yaw: 0.1, pitch: -0.06 };

/** The brass plaque over the door. */
export const PLAQUE = { yaw: 1.058, pitch: 0.2 };

/** The point of the atelier painting (fractions of kf1, its dome opening) that the door transition pushes into. */
export const ENTRY_FOCAL = [0.525, 0.17];
