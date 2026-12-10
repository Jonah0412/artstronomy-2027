import test from 'node:test';
import assert from 'node:assert/strict';
import { CREATORS, DISCIPLINES, displayName } from '../src/data/creators.js';

const ORIGINAL = ['ADAM CHUA BOON POH','ANDRE CHAN WAI CHENG','CHONG JIA YEE','CHONG XIN NI','CHOO FEI LING','CHUAH MIN HUEI','CHUNG POH TIM','LEANNE QUA LEA YAN','LIM SOON TECK','MONG FOO YUEN','NG WEI NI','ONG LI JIN','ONG XIAO QIAN','TEW YING XUAN','TEY KAI XIN','WEE DING WEN','WONG LIH YEUAN','YONG ZHI LING','CHONG ZHI JING','JESLYN TAN YUAN WEN','NICOLE SARA MOHAN','YANG, WENRUI'];

test('22 creators with unique ids', () => {
  assert.equal(CREATORS.length, 22);
  assert.equal(new Set(CREATORS.map((c) => c.id)).size, 22);
});

test('discipline counts', () => {
  const count = (d) => CREATORS.filter((c) => c.discipline === d).length;
  assert.deepEqual(
    { Branding: count('Branding'), 'Web Design': count('Web Design'), Publishing: count('Publishing'), Advertising: count('Advertising'), Animation: count('Animation') },
    { Branding: 4, 'Web Design': 12, Publishing: 1, Advertising: 1, Animation: 4 },
  );
  assert.deepEqual(DISCIPLINES.map((d) => d.count), [4, 12, 1, 1, 4]);
});

test('every original roster name is present', () => {
  const names = new Set(CREATORS.map((c) => c.name));
  for (const n of ORIGINAL) assert.ok(names.has(n), `missing ${n}`);
});

test('display names are Title Case', () => {
  assert.equal(displayName('ADAM CHUA BOON POH'), 'Adam Chua Boon Poh');
  assert.equal(displayName('YANG, WENRUI'), 'Yang Wenrui');
});
