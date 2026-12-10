// The small, always-loaded handle for the Observatory Room. The room itself is a lazy chunk.
import { bus } from '../lib/bus.js';
import { roomPanoUrl } from '../lib/images.js';

export const loadRoomChunk = () => import('./ObservatoryRoom.jsx');
export const panoWidth = () => (window.innerHeight * (window.devicePixelRatio || 1) < 900 ? 1376 : 2752);

let warmed = false;
/** On hover or focus of any way in: fetch the code and the painting before the click lands. */
export function prefetchRoom() {
  if (warmed) return;
  warmed = true;
  loadRoomChunk().catch(() => { warmed = false; });
  new Image().src = roomPanoUrl(panoWidth());
}

export const openRoom = (opener) => bus.emit('room:open', { opener: opener ?? document.activeElement });

/** Spread onto any button that leads into the room. */
export const roomEntryProps = {
  'data-room-entry': true,
  'aria-haspopup': 'dialog',
  onPointerEnter: prefetchRoom,
  onFocus: prefetchRoom,
  onClick: (e) => openRoom(e.currentTarget),
};
