// PoE2 experience multiplier (poe2wiki.net "Experience"; GuyThatDies' campaign-EXP guide, valid up to level 65).
// Works in the browser (window.XpMath) and in Node (module.exports) for tests.
(function (root) {
  'use strict';
  // levels around your own level that give full XP
  const safe = (L) => 3 + Math.floor(L / 16);
  // ((L + 5) / (L + 5 + d^2.5))^1.3, d = levels outside the safe range
  function mult(L, A) {
    const d = Math.max(Math.abs(L - A) - safe(L), 0);
    if (!d) return 1;
    return Math.max(0.01, Math.pow((L + 5) / (L + 5 + Math.pow(d, 2.5)), 1.3));
  }
  const api = { safe, mult };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.XpMath = api;
})(typeof window !== 'undefined' ? window : globalThis);
