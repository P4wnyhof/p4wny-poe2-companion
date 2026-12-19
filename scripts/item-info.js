// Builds data/item-info.json: item name -> what it does (the hover card on the Market tab).
// Source: the community-maintained RePoE data for PoE2. Run: node scripts/item-info.js
const fs = require('fs'), path = require('path');
const { compact, SOURCE } = require('../iteminfo');
(async () => {
  const r = await fetch(SOURCE);
  if (!r.ok) throw new Error(SOURCE + ' ' + r.status);
  const out = compact(await r.json());
  fs.writeFileSync(path.join(__dirname, '..', 'data', 'item-info.json'), JSON.stringify(out));
  console.log(Object.keys(out).length + ' items');
})();
