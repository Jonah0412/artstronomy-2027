// Which image format and which file to ask for. AVIF everywhere it decodes; WebP otherwise.
import { asset } from './asset.js';

const PROBE = 'data:image/avif;base64,AAAAHGZ0eXBhdmlmAAAAAG1pZjFhdmlmbWlhZgAAANZtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAAA5waXRtAAAAAAABAAAAImlsb2MAAAAAREAAAQABAAAAAAD6AAEAAAAAAAAAGAAAACNpaW5mAAAAAAABAAAAFWluZmUCAAAAAAEAAGF2MDEAAAAAVmlwcnAAAAA4aXBjbwAAAAxhdjFDgSACAAAAABRpc3BlAAAAAAAAAAIAAAACAAAAEHBpeGkAAAAAAwgICAAAABZpcG1hAAAAAAAAAAEAAQOBAgMAAAAgbWRhdBIACgc4ADYQENBpMgsbAAAAQACwE1N8dw==';

let avif = true;

/** Resolve before first render so every later URL choice is synchronous. */
export const detectFormats = () => new Promise((resolve) => {
  const img = new Image();
  img.onload = () => { avif = img.width > 0; resolve(avif); };
  img.onerror = () => { avif = false; resolve(avif); };
  img.src = PROBE;
});

export const frameExt = () => (avif ? 'avif' : 'webp');

/** Path (relative to public/) of a chapter still. */
export function stillPath(id, { portrait = false } = {}) {
  if (portrait) return `film/stills/${id}-p-1080x1920.${frameExt()}`;
  if (!avif) return `film/stills/${id}-1600.webp`;
  const big = typeof window === 'undefined' || window.innerWidth * Math.min(window.devicePixelRatio || 1, 2) > 1600;
  return `film/stills/${id}-${big ? 2560 : 1600}.avif`;
}

export const stillUrl = (id, opts) => asset(stillPath(id, opts));

export const roomPanoUrl = (width) => asset(`room/room-pano-${width}.${frameExt()}`);
