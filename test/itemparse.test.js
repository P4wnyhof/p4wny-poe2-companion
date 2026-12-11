const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../renderer/itemparse.js');

const item = (...lines) => lines.join('\n');

test('not an item → null', () => {
  assert.equal(P.parse('hello world'), null);
});

test('rare jewellery: name, base, ilvl, implicit vs explicit mods', () => {
  const it = P.parse(item('Item Class: Amulets', 'Rarity: Rare', 'Gale Choker', 'Amber Amulet', '--------', 'Requires: Level 30', '--------',
    'Item Level: 35', '--------', '+9 to Strength (implicit)', '--------', '+30 to maximum Life', '+16% to Fire Resistance'));
  assert.equal(it.name, 'Gale Choker');
  assert.equal(it.base, 'Amber Amulet');
  assert.equal(it.ilvl, 35);
  assert.equal(it.category, 'accessory.amulet');
  assert.deepEqual(it.mods, [
    { line: '+9 to Strength', tag: 'implicit' },
    { line: '+30 to maximum Life', tag: 'explicit' },
    { line: '+16% to Fire Resistance', tag: 'explicit' }
  ]);
});

test('weapon: DPS from damage range and attacks per second', () => {
  const it = P.parse(item('Item Class: Two Hand Swords', 'Rarity: Rare', 'Doom Edge', 'Keen Greatsword', '--------',
    'Physical Damage: 50-90 (augmented)', 'Critical Hit Chance: 5.00%', 'Attacks per Second: 1.20', '--------', 'Item Level: 40'));
  assert.equal(it.category, 'weapon.twosword');
  assert.deepEqual(P.dps(it), { total: 84, phys: 84, ele: 0 }); // (50 + 90) / 2 * 1.2
});

test('gem: name, level and quality', () => {
  const it = P.parse(item('Item Class: Skill Gems', 'Rarity: Gem', 'Perforate', '--------', 'Level: 14', 'Quality: +10%'));
  assert.equal(it.base, 'Perforate');
  assert.equal(it.gemLevel, 14);
  assert.equal(it.quality, 10);
  assert.equal(it.category, 'gem.activegem');
});

test('query: unique items search by name and base', () => {
  const it = P.parse(item('Item Class: Belts', 'Rarity: Unique', 'Goregirdle', 'Plate Belt', '--------', 'Item Level: 50'));
  const q = P.query(it, [], {});
  assert.equal(q.query.name, 'Goregirdle');
  assert.equal(q.query.type, 'Plate Belt');
});

test('magic items: the base is found inside "Prefix Base of Suffix"', () => {
  const bases = P.baseTypes({ result: [{ entries: [
    { type: 'Plate Belt' }, { type: 'Belt' }, { type: 'Plate Belt', name: 'Goregirdle', text: 'Goregirdle Plate Belt' }, { type: 'Amber Amulet' }
  ] }] });
  assert.deepEqual(bases, ['Plate Belt', 'Belt', 'Amber Amulet']);
  assert.equal(P.magicBase('Plate Belt of the Bear', bases), 'Plate Belt'); // longest match wins over "Belt"
  assert.equal(P.magicBase("Sturdy Amber Amulet of Haste", bases), 'Amber Amulet');
  assert.equal(P.magicBase('Beltway Ring', bases), ''); // whole words only
});
