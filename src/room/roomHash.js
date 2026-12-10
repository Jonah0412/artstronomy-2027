// URL hashes for the room: #room, #room/telescope, #room/gallery, #room/radio.
// (No element on the page may have id="room", or the browser would scroll to it.)
import { STATIONS, stationById } from '../data/room.js';

// The door is a way out, not a place, so it has no address.
const ADDRESSED = STATIONS.filter((s) => s.id !== 'website');

/** null when the hash is not about the room, else { station: id | null }. */
export function parseRoomHash(hash) {
  const match = /^#room(?:\/([^/]*))?\/?$/.exec(hash || '');
  if (!match) return null;
  return { station: ADDRESSED.find((s) => s.slug === match[1])?.id ?? null };
}

export function roomHashFor(id) {
  const station = id && id !== 'website' ? stationById(id) : null;
  return station ? `#room/${station.slug}` : '#room';
}
