import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRoomHash, roomHashFor } from '../src/room/roomHash.js';

test('room addresses name the station', () => {
  assert.deepEqual(parseRoomHash('#room'), { station: null });
  assert.deepEqual(parseRoomHash('#room/'), { station: null });
  assert.deepEqual(parseRoomHash('#room/telescope'), { station: 'ar' });
  assert.deepEqual(parseRoomHash('#room/gallery'), { station: 'gallery' });
  assert.deepEqual(parseRoomHash('#room/radio'), { station: 'scanner' });
});

test('unknown stations (and the door) open the seat', () => {
  assert.deepEqual(parseRoomHash('#room/door'), { station: null });
  assert.deepEqual(parseRoomHash('#room/attic'), { station: null });
});

test('other hashes are not the room', () => {
  for (const hash of ['', '#', '#visit', '#roommate', '#room/radio/more', undefined]) assert.equal(parseRoomHash(hash), null, String(hash));
});

test('hashes round-trip', () => {
  for (const id of ['ar', 'gallery', 'scanner']) assert.equal(parseRoomHash(roomHashFor(id)).station, id);
  assert.equal(roomHashFor(null), '#room');
  assert.equal(roomHashFor('website'), '#room');
});
