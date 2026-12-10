import test from 'node:test';
import assert from 'node:assert/strict';
import { getExhibitionState, headerLabel, mytParts, currentItemIndex } from '../src/lib/countdown.js';
import { PROGRAMME } from '../src/data/programme.js';

const at = (iso) => Date.parse(iso);

test('before opening: 7d 23h 12m out', () => {
  const s = getExhibitionState(at('2026-12-10T11:48:00+08:00'));
  assert.equal(s.phase, 'before');
  assert.equal(headerLabel(s), 'OPENS IN 07D 23H 12M');
});

test('live: day 1, 2, 3 in MYT', () => {
  assert.deepEqual([getExhibitionState(at('2026-12-18T11:00:00+08:00')).phase, getExhibitionState(at('2026-12-18T11:00:00+08:00')).day], ['live', 1]);
  assert.equal(getExhibitionState(at('2026-12-19T15:00:00+08:00')).day, 2);
  assert.equal(getExhibitionState(at('2026-12-20T19:59:00+08:00')).day, 3);
  assert.equal(headerLabel(getExhibitionState(at('2026-12-19T12:00:00+08:00'))), '● LIVE NOW · DAY 2');
});

test('MYT day boundary is respected for a UTC instant', () => {
  // 2026-12-19T17:00Z is 01:00 on 20 Dec in Kuala Lumpur
  const s = getExhibitionState(at('2026-12-19T17:00:00Z'));
  assert.equal(s.phase, 'live');
  assert.equal(s.day, 3);
  assert.equal(mytParts(at('2026-12-19T17:00:00Z')).d, 20);
});

test('after closing', () => {
  const s = getExhibitionState(at('2026-12-20T20:00:00+08:00'));
  assert.equal(s.phase, 'after');
  assert.equal(headerLabel(s), 'THANK YOU FOR VISITING');
});

test('current programme row', () => {
  const items = PROGRAMME[0].items;
  assert.equal(currentItemIndex(items, 10 * 60), -1);
  assert.equal(currentItemIndex(items, 11 * 60 + 20), 2); // Opening Ceremony
  assert.equal(currentItemIndex(items, 20 * 60), 8);
});
