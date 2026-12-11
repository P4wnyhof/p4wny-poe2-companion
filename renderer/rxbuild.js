// Regex builder: picked options → the search string pasted into the game (Ctrl+F).
// Works in the browser (window.RxBuild) and in Node (module.exports) for tests.
(function (root) {
  'use strict';
  // list = { groups: [{ options: [{ re }] }] }, sel = { "groupIndex:optionIndex": true, custom: "a|b", excl: "c|d" }
  function list(V, sv) {
    const parts = [];
    Object.keys(sv).forEach((k) => {
      if (!sv[k] || k === 'custom' || k === 'excl') return;
      const [gi, oi] = k.split(':').map(Number); const o = V.groups[gi]?.options[oi]; if (o) parts.push(o.re);
    });
    if (sv.custom) parts.push(...sv.custom.split('|').map((x) => x.trim()).filter(Boolean));
    const uniq = [...new Set(parts)];
    let out = uniq.length ? `"${uniq.join('|')}"` : '';
    const ex = (sv.excl || '').split('|').map((x) => x.trim()).filter(Boolean);
    if (ex.length) out = `"!${ex.join('|')}"` + (out ? ' ' + out : '');
    return out;
  }
  // relics = [{ re }], sel = { index: true, _join: 'any' | 'all' }
  function relic(relics, sr) {
    const picks = relics.filter((_, i) => sr[i]).map((x) => x.re);
    if (!picks.length) return '';
    return sr._join === 'all' ? picks.map((p) => `"${p}"`).join(' ') : `"${picks.join('|')}"`;
  }
  // "Group|Label" entries of a preset → keys "groupIndex:optionIndex"
  function presetKeys(V, name) {
    const out = [];
    for (const ref of V.presets?.[name] || []) {
      const [gn, label] = ref.split('|'), gi = V.groups.findIndex((g) => g.name === gn), oi = gi >= 0 ? V.groups[gi].options.findIndex((o) => o.label === label) : -1;
      if (oi >= 0) out.push(gi + ':' + oi);
    }
    return out;
  }
  const MAX = 250; // PoE2 search box limit
  const api = { list, relic, presetKeys, MAX };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RxBuild = api;
})(typeof window !== 'undefined' ? window : globalThis);
