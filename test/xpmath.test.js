const test = require('node:test');
const assert = require('node:assert/strict');
const { safe, mult } = require('../renderer/xpmath.js');

test('safe range grows by 1 every 16 levels', () => {
  assert.equal(safe(1), 3);
  assert.equal(safe(16), 4);
  assert.equal(safe(64), 7);
});

test('full XP inside the safe range, both directions', () => {
  assert.equal(mult(20, 20), 1);
  assert.equal(mult(20, 24), 1);
  assert.equal(mult(20, 16), 1);
});

test('penalty outside the safe range follows ((L+5)/(L+5+d^2.5))^1.3', () => {
  // level 20, area 30: d = 10 - 4 = 6
  const want = Math.pow(25 / (25 + Math.pow(6, 2.5)), 1.3);
  assert.ok(Math.abs(mult(20, 30) - want) < 1e-12);
  assert.equal(mult(20, 30), mult(20, 10)); // same distance above or below
});

test('never below 1%', () => {
  assert.equal(mult(1, 80), 0.01);
});
