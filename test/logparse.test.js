const test = require('node:test');
const assert = require('node:assert/strict');
const { parseLines } = require('../lib/logparse.js');

const events = (text) => { const out = []; parseLines(text, (type, data) => out.push({ type, ...data })); return out; };

test('area generation gives the area level and id', () => {
  assert.deepEqual(events('2026/06/16 18:04:13 10425306 2caa233f [DEBUG Client 308] Generating level 1 area "G1_1" with seed 4137784458'),
    [{ type: 'area', level: 1, id: 'G1_1', time: '2026/06/16 18:04:13' }]);
});

test('zone from the [SCENE] line (newer builds)', () => {
  assert.deepEqual(events('2026/06/19 07:40:14 3445123 7fbd1225 [INFO Client 304] [SCENE] Set Source [The Galai Gates]'),
    [{ type: 'zone', zone: 'The Galai Gates', time: '2026/06/19 07:40:14' }]);
});

test('zone from the "You have entered" line (older builds)', () => {
  assert.deepEqual(events('2025/01/02 10:00:00 1 abc [INFO Client 1] : You have entered Clearfell.'),
    [{ type: 'zone', zone: 'Clearfell', time: '2025/01/02 10:00:00' }]);
});

test('placeholder scenes are not zones', () => {
  assert.deepEqual(events([
    '2026/06/19 07:40:14 3445093 7fbd1225 [INFO Client 304] [SCENE] Set Source [(null)]',
    '2026/12/11 18:08:32 2444179 775ae813 [INFO Client 488] [SCENE] Set Source [(unknown)]'
  ].join('\r\n')), []);
});

test('level up gives name, class and level', () => {
  assert.deepEqual(events('2026/06/16 18:09:24 10736579 3ef23347 [INFO Client 308] : Hero (Sorceress) is now level 2'),
    [{ type: 'level', name: 'Hero', cls: 'Sorceress', level: 2 }]);
});

test('a real sequence: area, placeholder, zone, level', () => {
  const text = [
    '2026/06/19 07:40:13 3444613 2caa233f [DEBUG Client 304] Generating level 59 area "P2_5" with seed 1503822813',
    '2026/06/19 07:40:14 3445093 7fbd1225 [INFO Client 304] [SCENE] Set Source [(null)]',
    '2026/06/19 07:40:14 3445123 7fbd1225 [INFO Client 304] [SCENE] Set Source [The Galai Gates]',
    '2026/06/19 07:41:00 3445999 3ef23347 [INFO Client 304] : Hero (Duelist) is now level 60',
    'unrelated line'
  ].join('\n');
  assert.deepEqual(events(text).map((e) => e.type), ['area', 'zone', 'level']);
});
