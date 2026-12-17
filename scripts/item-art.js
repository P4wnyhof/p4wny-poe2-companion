// Builds data/item-art.json: item name -> picture path (for the Character tab's gear tiles).
// Source: the community-maintained RePoE data for PoE2 (repoe-fork.github.io/poe2). Run: node scripts/item-art.js
// The pictures themselves are fetched by the app when needed and cached (see main.js, ICON_HOSTS).
const fs = require('fs'), path = require('path');
const GEAR = new Set(['One Hand Sword', 'Two Hand Sword', 'Dagger', 'One Hand Axe', 'Two Hand Axe', 'One Hand Mace', 'Two Hand Mace', 'Spear', 'Claw', 'Warstaff', 'Flail', 'Wand', 'Staff', 'Bow', 'Crossbow', 'Sceptre', 'TrapTool', 'Talisman',
  'Ring', 'Belt', 'Amulet', 'Helmet', 'Body Armour', 'Boots', 'Gloves', 'TowerShield', 'Targe', 'CrestShield', 'Buckler', 'Focus', 'Quiver', 'LifeFlask', 'ManaFlask', 'UtilityFlask', 'Jewel']);
const GEMS = new Set(['Active Skill Gem', 'Meta Skill Gem', 'Support Skill Gem']);
async function get(u) { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }
(async () => {
  const [bases, uniques] = await Promise.all([get('https://repoe-fork.github.io/poe2/base_items.json'), get('https://repoe-fork.github.io/poe2/uniques.json')]);
  const cut = (p) => String(p || '').replace(/^Art\/2DItems\//, '').replace(/\.dds$/i, '');
  const out = { bases: {}, uniques: {}, req: {} };
  for (const b of Object.values(bases)) { // the released base items only; the first one of a name wins
    const k = String(b.name || '').toLowerCase(), p = cut(b.visual_identity?.dds_file);
    if (!k || !p || !GEAR.has(b.item_class) || b.release_state === 'unreleased' || out.bases[k]) continue;
    out.bases[k] = p;
    const lv = b.requirements?.level || b.drop_level; if (lv > 1) out.req[k] = lv; // the level it needs
  }
  for (const u of Object.values(uniques)) { const k = String(u.name || '').toLowerCase(), p = cut(u.visual_identity?.dds_file); if (k && p && !u.is_alternate_art && !out.uniques[k]) out.uniques[k] = p; }
  // skill and support gems, by the last part of the id the build planner uses ("SupportGemHeft"): [name, picture]
  out.gems = {};
  for (const [id, b] of Object.entries(bases)) {
    const p = cut(b.visual_identity?.dds_file), k = id.split('/').pop().toLowerCase();
    if (!GEMS.has(b.item_class) || !b.name || !p || b.release_state === 'unreleased' || out.gems[k]) continue;
    out.gems[k] = [b.name, p];
  }
  fs.writeFileSync(path.join(__dirname, '..', 'data', 'item-art.json'), JSON.stringify(out));
  console.log(Object.keys(out.bases).length + ' base items, ' + Object.keys(out.uniques).length + ' uniques, ' + Object.keys(out.gems).length + ' gems');
})();
