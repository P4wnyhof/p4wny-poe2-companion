// What an item does, in plain words, for the hover card on the Market tab.
// compact() turns the community-maintained RePoE list of base items (repoe-fork.github.io/poe2/base_items.json) into a small map:
//   lowercase item name -> { d: description, h: how to use it, s: stack size, l: the area level it starts dropping at, x: what it does when socketed (from augments.json) }
// Used by scripts/item-info.js (builds data/item-info.json, which ships with the app) and by main.js (refreshes a copy in the user's data folder when a new item shows up).
const clean = (t) => String(t || '')
  .replace(/\[([^\]|]*)\|([^\]]*)\]/g, '$2') // "[ItemRarity|Rare]" -> "Rare"
  .replace(/\[([^\]]*)\]/g, '$1') // "[Mirrored]" -> "Mirrored"
  .replace(/\s*\n\s*/g, ' ').trim();

// What a socketable (rune, soul core, idol, abyssal eye) does, per kind of item it goes into: [["Martial Weapon, Wand or Staff", [lines], [bonded lines]], …].
// Slots whose effect is the same are put together.
function effects(aug) {
  const by = new Map();
  for (const [slot, c] of Object.entries((aug && aug.categories) || {})) {
    const t = (c.stat_text || []).map(clean).filter(Boolean), b = (c.bonded_stat_text || []).map(clean).filter(Boolean); if (!t.length && !b.length) continue;
    const k = JSON.stringify([t, b]); if (!by.has(k)) by.set(k, [[], t, b]); by.get(k)[0].push(clean(slot));
  }
  return [...by.values()].map(([slots, t, b]) => { const e = [slots.join(', '), t]; if (b.length) e.push(b); return e; });
}

function compact(bases, augments) {
  const out = {};
  for (const [key, b] of Object.entries(bases || {})) {
    const p = b.properties || {}, name = String(b.name || '').toLowerCase().trim();
    const d = clean(p.description), h = clean(p.directions);
    const x = augments && augments[key] ? effects(augments[key]) : [];
    if (!name || (!d && !h && !x.length) || b.release_state === 'unreleased') continue;
    const e = { d, h };
    if (x.length) e.x = x;
    if (p.stack_size > 1) e.s = p.stack_size;
    if (b.drop_level > 1) e.l = b.drop_level;
    if (!d) delete e.d; if (!h) delete e.h;
    if (out[name] && (out[name].d || !e.d)) continue; // the first one of a name wins, unless a later one has the description it lacks
    out[name] = e;
  }
  return out;
}

module.exports = { compact, clean, SOURCE: 'https://repoe-fork.github.io/poe2/base_items.json', AUGMENTS: 'https://repoe-fork.github.io/poe2/augments.min.json' };
