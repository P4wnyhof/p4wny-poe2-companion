// What an item does, in plain words, for the hover card on the Market tab.
// compact() turns the community-maintained RePoE list of base items (repoe-fork.github.io/poe2/base_items.json) into a small map:
//   lowercase item name -> { d: description, h: how to use it, s: stack size, l: the area level it starts dropping at }
// Used by scripts/item-info.js (builds data/item-info.json, which ships with the app) and by main.js (refreshes a copy in the user's data folder when a new item shows up).
const clean = (t) => String(t || '')
  .replace(/\[([^\]|]*)\|([^\]]*)\]/g, '$2') // "[ItemRarity|Rare]" -> "Rare"
  .replace(/\[([^\]]*)\]/g, '$1') // "[Mirrored]" -> "Mirrored"
  .replace(/\s*\n\s*/g, ' ').trim();

function compact(bases) {
  const out = {};
  for (const b of Object.values(bases || {})) {
    const p = b.properties || {}, name = String(b.name || '').toLowerCase().trim();
    const d = clean(p.description), h = clean(p.directions);
    if (!name || (!d && !h) || b.release_state === 'unreleased') continue;
    const e = { d, h };
    if (p.stack_size > 1) e.s = p.stack_size;
    if (b.drop_level > 1) e.l = b.drop_level;
    if (!d) delete e.d; if (!h) delete e.h;
    if (out[name] && (out[name].d || !e.d)) continue; // the first one of a name wins, unless a later one has the description it lacks
    out[name] = e;
  }
  return out;
}

module.exports = { compact, clean, SOURCE: 'https://repoe-fork.github.io/poe2/base_items.json' };
