import test from 'node:test';
import assert from 'node:assert/strict';
import { PROGRAMME } from '../src/data/programme.js';
import { parseClock } from '../src/lib/countdown.js';
import { FAQ } from '../src/data/faq.js';

test('3 days with 9 / 8 / 7 items', () => {
  assert.deepEqual(PROGRAMME.map((d) => d.items.length), [9, 8, 7]);
});

test('rare counts are 1 / 2 / 1', () => {
  assert.deepEqual(PROGRAMME.map((d) => d.items.filter((i) => i[2]?.rare).length), [1, 2, 1]);
});

test('times parse and ascend within each day', () => {
  for (const day of PROGRAMME) {
    const mins = day.items.map((i) => parseClock(i[0]));
    mins.forEach((m) => assert.ok(Number.isFinite(m), `unparseable time in day ${day.day}`));
    for (let i = 1; i < mins.length; i++) assert.ok(mins[i] > mins[i - 1], `day ${day.day} row ${i} not ascending`);
  }
});

test('source spelling is preserved, FAQ talks text is generated', () => {
  assert.ok(PROGRAMME[1].items[3][2].talk.includes('Astrophotohraphy'));
  const talks = FAQ.find((f) => f.q === 'When are the talks?').a;
  assert.ok(talks.includes('Mr Elvis at 11:30 AM'));
  assert.ok(talks.includes('Mr Eugene Foo at 3:00 PM'));
});
