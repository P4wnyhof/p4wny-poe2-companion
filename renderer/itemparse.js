// Turns the text PoE2 copies on Ctrl+C (or Ctrl+Alt+C) into a trade-site search.
// Works in the browser (window.ItemParse) and in Node (module.exports) for tests.
(function (root) {
  'use strict';

  // Item Class line → trade category id
  const CATEGORY = {
    'Body Armours': 'armour.chest', Helmets: 'armour.helmet', Gloves: 'armour.gloves', Boots: 'armour.boots',
    Shields: 'armour.shield', 'Tower Shields': 'armour.towershield', Targes: 'armour.targe', 'Crest Shields': 'armour.crestshield', Foci: 'armour.focus', Bucklers: 'armour.buckler', Quivers: 'armour.quiver',
    Amulets: 'accessory.amulet', Rings: 'accessory.ring', Belts: 'accessory.belt',
    Claws: 'weapon.claw', Daggers: 'weapon.dagger', 'One Hand Swords': 'weapon.onesword', 'One Hand Axes': 'weapon.oneaxe',
    'One Hand Maces': 'weapon.onemace', Spears: 'weapon.spear', Flails: 'weapon.flail',
    'Two Hand Swords': 'weapon.twosword', 'Two Hand Axes': 'weapon.twoaxe', 'Two Hand Maces': 'weapon.twomace',
    Quarterstaves: 'weapon.warstaff', Talismans: 'weapon.talisman', Bows: 'weapon.bow', Crossbows: 'weapon.crossbow',
    Wands: 'weapon.wand', Sceptres: 'weapon.sceptre', Staves: 'weapon.staff',
    Jewels: 'jewel', 'Life Flasks': 'flask.life', 'Mana Flasks': 'flask.mana', Charms: 'flask.charm',
    Waystones: 'map.waystone', Tablets: 'map.tablet', Relics: 'sanctum.relic',
    'Skill Gems': 'gem.activegem', 'Support Gems': 'gem.supportgem', 'Meta Gems': 'gem.metagem'
  };
  // the trade category of an item: the exact Item Class first, then the same class in the other plural or singular ("Tower Shield"
  // for "Shields"), then the class and base names. A class the list does not know used to leave the category empty, and the
  // search then ran on the base alone: every rarity, no mods, so it found other items.
  function categoryOf(cls, base) {
    if (CATEGORY[cls]) return CATEGORY[cls];
    const sing = (x) => x.toLowerCase().replace(/ies$/, 'y').replace(/ves$/, 'f').replace(/s$/, '');
    for (const k of Object.keys(CATEGORY)) if (sing(k) === sing(cls || '')) return CATEGORY[k];
    const t = (cls || '') + ' | ' + (base || '');
    if (/buckler/i.test(t)) return 'armour.buckler';
    if (/tower shield/i.test(t)) return 'armour.towershield';
    if (/crest shield/i.test(t)) return 'armour.crestshield';
    if (/targe/i.test(t)) return 'armour.targe';
    if (/shield/i.test(t)) return 'armour.shield';
    if (/foc(us|i)/i.test(t)) return 'armour.focus';
    return '';
  }
  const GEAR = /^(armour|accessory|weapon|jewel|flask)/;
  // martial weapons are priced by DPS (like the trade site); caster weapons (wands, staves, sceptres) are not
  const MARTIAL = /^weapon\.(claw|dagger|onesword|oneaxe|onemace|spear|flail|twosword|twoaxe|twomace|warstaff|talisman|bow|crossbow|unarmed)$/;
  function dps(item) {
    if (!MARTIAL.test(item.category || '') || !item.aps) return null;
    const d = item.dmg, r = (x) => Math.round(x * item.aps * 10) / 10;
    const total = r(d.phys + d.ele + d.chaos);
    return total > 0 ? { total, phys: r(d.phys), ele: r(d.ele) } : null;
  }
  const LOCAL = /^(armour|weapon)/; // these use "(Local)" stats for defences / damage
  const TAGS = ['implicit', 'enchant', 'rune', 'desecrated', 'fractured', 'crafted'];

  const clean = (s) => s
    .replace(/\[([^\]|]*\|)?([^\]]*)\]/g, '$2')        // [Armour|Armour] → Armour
    .replace(/(\d)\((?:-?[\d.]+)-(?:-?[\d.]+)\)/g, '$1') // advanced copy: 44(28-56) → 44
    .replace(/(\d)\(-?[\d.]+\)/g, '$1')
    .trim();

  function parse(text) {
    const raw = String(text || '').replace(/\r/g, '');
    if (!/^(Item Class|Rarity):/m.test(raw)) return null;
    const sections = raw.split(/\n-{4,}\n?/).map((s) => s.split('\n').map((l) => l.trim()).filter(Boolean));
    const head = sections[0] || [];
    const it = { dmg: { phys: 0, ele: 0, chaos: 0 }, aps: 0, cls: '', rarity: '', name: '', base: '', ilvl: 0, quality: 0, gemLevel: 0, stack: 0, corrupted: false, unidentified: false, mods: [] };
    const hl = [];
    for (const l of head) {
      let m;
      if ((m = l.match(/^Item Class: (.+)$/))) it.cls = m[1];
      else if ((m = l.match(/^Rarity: (.+)$/))) it.rarity = m[1];
      else hl.push(l);
    }
    if (hl.length >= 2) { it.name = hl[0]; it.base = hl[1]; } else it.base = hl[0] || '';
    if (it.rarity === 'Magic' || it.rarity === 'Normal') it.name = '';
    for (const sec of sections.slice(1)) {
      for (const line of sec) {
        let m;
        if (/^\{.*\}$/.test(line)) continue; // advanced-copy mod headers
        if ((m = line.match(/^Item Level: (\d+)/))) { it.ilvl = +m[1]; continue; }
        // weapon damage, e.g. "Physical Damage: 45-82 (augmented)" or "Elemental Damage: 10-15 (augmented), 3-40 (augmented)"
        if ((m = line.match(/^(Physical|Elemental|Fire|Cold|Lightning|Chaos) Damage: (.+)$/))) {
          let avg = 0; for (const r of m[2].matchAll(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/g)) avg += (+r[1] + +r[2]) / 2;
          const k = m[1] === 'Physical' ? 'phys' : m[1] === 'Chaos' ? 'chaos' : 'ele'; it.dmg[k] += avg; continue;
        }
        if ((m = line.match(/^Attacks per Second: (\d+(?:\.\d+)?)/))) { it.aps = +m[1]; continue; }
        if ((m = line.match(/^Quality(?: \([^)]*\))?: \+?(\d+)%/))) { it.quality = +m[1]; continue; }
        if ((m = line.match(/^Level: (\d+)/))) { it.gemLevel = +m[1]; continue; }
        if ((m = line.match(/^Stack Size: ([\d,.\s]+)\//))) { it.stack = +m[1].replace(/\D/g, ''); continue; }
        if (line === 'Corrupted') { it.corrupted = true; continue; }
        if (line === 'Unidentified') { it.unidentified = true; continue; }
        if (/^[A-Za-z' ]+: /.test(line) || /^(Requires|Sockets)/.test(line)) continue; // properties, requirements…
        if (/^(Note|Place into|Right click|Can be|This item|Travel to|Shift click)/i.test(line)) continue; // flavour / help text
        let s = clean(line), tag = 'explicit';
        const t = s.match(/ \((implicit|enchant|rune|desecrated|fractured|crafted|augmented)\)$/);
        if (t) { s = s.slice(0, -t[0].length); if (TAGS.includes(t[1])) tag = t[1]; }
        if (!/\d|[A-Za-z]/.test(s)) continue;
        it.mods.push({ line: s, tag });
      }
    }
    it.category = categoryOf(it.cls, it.base);
    // magic items: the base is hidden in "Prefix Base of Suffix" — the trade base list resolves it later
    return it;
  }

  // ── stat matching against /api/trade2/data/stats ──────────────────────────
  const norm = (s) => s.toLowerCase().replace(/\+#/g, '#').replace(/\s+/g, ' ').trim();
  function buildIndex(statsData) {
    const idx = new Map(); // "type|text" → [{id, local}]
    for (const g of statsData.result || []) {
      for (const e of g.entries || []) {
        if (!e.text || e.text.includes('\n') || e.option) continue;
        let txt = e.text, local = false;
        if (/ \(Local\)$/.test(txt)) { txt = txt.replace(/ \(Local\)$/, ''); local = true; }
        const key = g.id + '|' + norm(txt);
        if (!idx.has(key)) idx.set(key, []);
        idx.get(key).push({ id: e.id, local, text: e.text });
      }
    }
    return idx;
  }
  const SWAP = [['increased', 'reduced'], ['more', 'less'], ['gain', 'lose']];
  function matchMod(idx, mod, category) {
    const nums = []; const tpl = mod.line.replace(/[+-]?\d+(?:\.\d+)?/g, (n) => { nums.push(parseFloat(n)); return '#'; });
    const wantLocal = LOCAL.test(category || '');
    const groups = mod.tag === 'explicit' || mod.tag === 'crafted' ? ['explicit'] : [mod.tag, 'explicit'];
    const tries = [[norm(tpl), 1]];
    for (const [a, b] of SWAP) {
      const re = new RegExp(`\\b${a}\\b`), re2 = new RegExp(`\\b${b}\\b`);
      if (re.test(tpl)) tries.push([norm(tpl.replace(re, b)), -1]);
      else if (re2.test(tpl)) tries.push([norm(tpl.replace(re2, a)), -1]);
    }
    for (const g of groups) for (const [key, sign] of tries) {
      const hits = idx.get(g + '|' + key);
      if (!hits) continue;
      const pick = hits.find((h) => h.local === wantLocal) || hits[0];
      const vals = nums.map((n) => n * sign);
      const value = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null; // "Adds # to #" → average, like the site
      // Some stats share one text and the list does not say which is the local one (e.g. "#% increased Critical Hit Chance"
      // on a weapon). Guessing the wrong one finds nothing at all, so every candidate is searched ("any of these").
      const ambiguous = hits.length > 1 && !hits.some((h) => h.local) ? [...new Set(hits.map((h) => h.id))] : null;
      return { id: pick.id, text: mod.line, tag: mod.tag, value, local: pick.local, alts: ambiguous && ambiguous.length > 1 ? ambiguous : null };
    }
    return null;
  }

  // mods that rarely decide the price: listed but not ticked by default
  const FILLER = /(life regeneration|mana regeneration|stun threshold|attribute requirements|light radius|accuracy rating|thorns|duration on you|ailment threshold|item rarity|of items found|recoup|leech|on kill|per enemy killed|reduced .*(freeze|chill|shock|ignite|poison|bleed|stun)|knockback|flask charges|charm)/i;
  const floorMin = (v) => (Number.isInteger(v) ? Math.floor(v * 0.85) : Math.floor(v * 0.85 * 10) / 10);
  const RES = { fire: /^#% to fire resistance$/, cold: /^#% to cold resistance$/, lightning: /^#% to lightning resistance$/ };
  // Build the editable filter list the popup shows
  function filters(item, idx, statsData) {
    const out = [], unmatched = [];
    for (const m of item.mods) { const r = matchMod(idx, m, item.category); if (r) out.push(r); else unmatched.push(m.line); }
    const gear = GEAR.test(item.category);
    if (!gear) return { filters: item.rarity === 'Unique' ? out : [], unmatched: [] }; // currency, gems… are searched by name
    for (const f of out) {
      f.on = gear && item.rarity !== 'Unique' && (f.tag === 'explicit' || f.tag === 'fractured' || f.tag === 'desecrated' || f.tag === 'crafted') && !FILLER.test(f.text);
      f.min = f.value == null ? null : f.value >= 0 ? floorMin(f.value) : null;
    }
    // smart pseudo: total elemental resistance instead of single resistances
    const pseudo = (statsData.result || []).find((g) => g.id === 'pseudo');
    const findP = (re) => pseudo && pseudo.entries.find((e) => re.test(e.text));
    let resSum = 0; const resF = [];
    for (const f of out) {
      const t = norm(f.text.replace(/[+-]?\d+(?:\.\d+)?/g, '#'));
      if (Object.values(RES).some((re) => re.test(t))) { resSum += f.value || 0; resF.push(f); }
      else if (/^#% to all elemental resistances$/.test(t)) { resSum += 3 * (f.value || 0); resF.push(f); }
    }
    // weapon DPS: searched like the trade site does; local damage / attack speed mods are covered by it
    const D = dps(item);
    if (D) {
      const dpsF = [{ equip: 'dps', text: `Total DPS ${D.total}`, value: D.total, on: true }];
      if (D.phys >= 1) dpsF.push({ equip: 'pdps', text: `Physical DPS ${D.phys}`, value: D.phys, on: false });
      if (D.ele >= 1) dpsF.push({ equip: 'edps', text: `Elemental DPS ${D.ele}`, value: D.ele, on: false });
      for (const f of dpsF) { f.tag = 'weapon'; f.min = Math.floor(f.value * 0.9); }
      // the DPS covers added damage and attack speed (the list does not always mark added damage as local)
      for (const f of out) if ((f.local || /^Adds [\d.]+ to [\d.]+ \w+ Damage$/i.test(f.text)) && /damage|attack speed/i.test(f.text)) f.on = false;
      out.unshift(...dpsF);
    }
    const pTotal = findP(/^\+?#% total Elemental Resistance$/i);
    if (gear && pTotal && resF.length >= 2) {
      resF.forEach((f) => (f.on = false));
      out.unshift({ id: pTotal.id, text: `+${resSum}% total Elemental Resistance`, tag: 'pseudo', value: resSum, min: Math.floor(resSum * 0.85), on: item.rarity !== 'Unique' });
    }
    return { filters: out, unmatched };
  }

  function query(item, f, opts) {
    opts = opts || {};
    // the site’s default: Instant Buyout and In Person ("online" is In Person only and hid every instant-buyout listing)
    const q = { query: { status: { option: opts.status || 'available' }, stats: [{ type: 'and', filters: [] }], filters: {} }, sort: { price: 'asc' } };
    const type = {}, misc = {};
    if (item.rarity === 'Unique' && item.name && !item.unidentified) { q.query.name = item.name; q.query.type = item.base; type.rarity = { option: 'unique' }; }
    else if (opts.useBase || !item.category || !GEAR.test(item.category)) { if (item.base) q.query.type = opts.baseType || item.base; }
    if (item.category && !item.catBad) type.category = { option: item.category }; // catBad: a category the trade site does not list
    if (GEAR.test(item.category || '') && item.rarity !== 'Unique') type.rarity = { option: 'nonunique' };
    // a rarity picked by hand replaces the item's own: "any" searches every rarity, and a unique item searched as another
    // rarity is searched by its base, not its name
    if (opts.rarity) {
      delete type.rarity;
      if (opts.rarity !== 'any') type.rarity = { option: opts.rarity };
      if (item.rarity === 'Unique' && opts.rarity !== 'unique') { delete q.query.name; if (item.base) q.query.type = opts.baseType || item.base; }
    }
    if (opts.useIlvl && item.ilvl) type.ilvl = { min: item.ilvl };
    if (item.gemLevel && /^gem/.test(item.category)) misc.gem_level = { min: item.gemLevel };
    if (opts.corrupted != null) misc.corrupted = { option: opts.corrupted ? 'true' : 'false' };
    if (Object.keys(type).length) q.query.filters.type_filters = { filters: type };
    if (Object.keys(misc).length) q.query.filters.misc_filters = { filters: misc };
    const equip = {};
    for (const x of f) if (x.on && x.equip) equip[x.equip] = x.min != null && x.min !== '' ? { min: +x.min } : {};
    if (Object.keys(equip).length) q.query.filters.equipment_filters = { filters: equip };
    for (const x of f) {
      if (!x.on || x.equip) continue;
      const value = x.min != null && x.min !== '' ? { min: +x.min } : {};
      if (x.alts && x.alts.length > 1) q.query.stats.push({ type: 'count', value: { min: 1 }, filters: x.alts.map((id) => ({ id, value })) }); // any one of the candidate stats
      else q.query.stats[0].filters.push({ id: x.id, value });
    }
    return q;
  }

  const api = { parse, buildIndex, matchMod, filters, query, dps, CATEGORY };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ItemParse = api;
})(typeof window !== 'undefined' ? window : globalThis);
