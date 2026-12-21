// Builds data/item-info.json: item name -> what it does (the hover card on the Market tab).
// Source: the community-maintained RePoE data for PoE2. Run: node scripts/item-info.js
const fs = require('fs'), path = require('path');
const { compact, SOURCE, AUGMENTS } = require('../iteminfo');
(async () => {
  const r = await fetch(SOURCE);
  if (!r.ok) throw new Error(SOURCE + ' ' + r.status);
  const a = await fetch(AUGMENTS); if (!a.ok) throw new Error(AUGMENTS + ' ' + a.status);
  const out = compact(await r.json(), await a.json());
  fs.writeFileSync(path.join(__dirname, '..', 'data', 'item-info.json'), JSON.stringify(out));
  console.log(Object.keys(out).length + ' items');
})();
