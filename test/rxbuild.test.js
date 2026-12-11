const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { list, relic, presetKeys, MAX } = require('../renderer/rxbuild.js');

const data = (n) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', n + '.json'), 'utf8'));
const vendor = data('vendor');
const relics = data('relics');

test('list: picked options, custom terms and exclusions', () => {
  const V = { groups: [{ options: [{ re: 'a' }, { re: 'b' }] }] };
  assert.equal(list(V, {}), '');
  assert.equal(list(V, { '0:0': true, '0:1': true }), '"a|b"');
  assert.equal(list(V, { '0:0': true, custom: ' c | a ' }), '"a|c"');
  assert.equal(list(V, { '0:1': true, excl: 'x|y' }), '"!x|y" "b"');
});

test('relic: any of vs all of', () => {
  const R = [{ re: 'a' }, { re: 'b' }];
  assert.equal(relic(R, {}), '');
  assert.equal(relic(R, { 0: true, 1: true }), '"a|b"');
  assert.equal(relic(R, { 0: true, 1: true, _join: 'all' }), '"a" "b"');
});

test('vendor.json: every option regex compiles', () => {
  for (const g of vendor.groups) for (const o of g.options) assert.doesNotThrow(() => new RegExp(o.re, 'i'), `${g.name} | ${o.label}: ${o.re}`);
});

test('vendor.json: every preset entry points at an existing option', () => {
  for (const [name, refs] of Object.entries(vendor.presets)) {
    assert.equal(presetKeys(vendor, name).length, refs.length, `preset "${name}" has an entry with no matching group|label`);
  }
});

test(`vendor.json: every preset fits the ${MAX}-character search box`, () => {
  for (const name of Object.keys(vendor.presets)) {
    const sel = Object.fromEntries(presetKeys(vendor, name).map((k) => [k, true]));
    const s = list(vendor, sel);
    assert.ok(s.length <= MAX, `preset "${name}" is ${s.length} characters`);
  }
});

test('relics.json: every regex compiles', () => {
  for (const r of relics) assert.doesNotThrow(() => new RegExp(r.re, 'i'), r.mod);
});
