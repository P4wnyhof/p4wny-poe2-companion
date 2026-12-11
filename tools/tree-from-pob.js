// Builds data/tree.json from Path of Building (PoE2)'s src/TreeData/<version>/tree.lua.
// The Lua file is only read as text: a small table-literal parser, nothing is executed.
// Usage: node tools/tree-from-pob.js <tree.lua> [version]
const fs = require('fs');
const path = require('path');

function parseLua(src) {
  let i = src.indexOf('return') + 6;
  const ws = () => { while (i < src.length) { if (/\s/.test(src[i])) i++; else if (src.startsWith('--', i)) { while (i < src.length && src[i] !== '\n') i++; } else break; } };
  function str() {
    let out = ''; i++;
    while (src[i] !== '"') {
      if (src[i] === '\\') { const c = src[++i]; out += c === 'n' ? '\n' : c === 't' ? '\t' : c; } else out += src[i];
      i++;
    }
    i++; return out;
  }
  function value() {
    ws();
    const c = src[i];
    if (c === '{') return table();
    if (c === '"') return str();
    const m = /^-?\d+(\.\d+)?([eE][-+]?\d+)?/.exec(src.slice(i, i + 40));
    if (m) { i += m[0].length; return +m[0]; }
    const w = /^[A-Za-z_]\w*/.exec(src.slice(i, i + 64))[0]; i += w.length;
    return w === 'true' ? true : w === 'false' ? false : null;
  }
  function table() {
    i++; const obj = {}; let n = 1, arr = true;
    for (;;) {
      ws(); if (src[i] === '}') { i++; break; }
      let key;
      if (src[i] === '[') { i++; key = value(); ws(); i++; ws(); i++; }
      else { const m = /^([A-Za-z_]\w*)\s*=(?!=)/.exec(src.slice(i, i + 80)); if (m) { key = m[1]; i += m[0].length; } else key = n; }
      const v = value();
      if (key !== n) arr = false; n++;
      obj[key] = v;
      ws(); if (src[i] === ',' || src[i] === ';') i++;
    }
    return arr ? Object.values(obj) : obj;
  }
  return value();
}

const [file, version = path.basename(path.dirname(path.resolve(process.argv[2] || '.')))] = process.argv.slice(2);
if (!file) { console.error('usage: node tools/tree-from-pob.js <tree.lua> [version]'); process.exit(1); }
const T = parseLua(fs.readFileSync(file, 'utf8'));
const C = T.constants, arr = (t) => (Array.isArray(t) ? t : Object.keys(t).sort((a, b) => a - b).map((k) => t[k]));
const radii = arr(C.orbitRadii), per = arr(C.skillsPerOrbit), angles = C.orbitAnglesByOrbit ? arr(C.orbitAnglesByOrbit).map(arr) : null;

const nodes = [], keep = new Set();
for (const [k, nd] of Object.entries(T.nodes)) {
  if (nd.isOnlyImage || nd.group == null) continue;
  const g = Array.isArray(T.groups) ? T.groups[nd.group - 1] : T.groups[nd.group]; if (!g) continue; // Lua tables count from 1
  const o = nd.orbit || 0, oi = nd.orbitIndex || 0, r = radii[o] || 0;
  const a = angles?.[o]?.[oi] ?? (2 * Math.PI * oi) / (per[o] || 1);
  const kind = nd.isKeystone ? 'K' : nd.isNotable ? 'N' : nd.isJewelSocket ? 'J' : nd.classesStart ? 'C' : nd.isAttribute ? 'A' : 'n';
  nodes.push({ i: +k, id: nd.stringId, n: nd.name, x: Math.round(g.x + Math.sin(a) * r), y: Math.round(g.y - Math.cos(a) * r), k: kind,
    s: arr(nd.stats || []), ...(nd.ascendancyName ? { a: nd.ascendancyName } : {}) });
  keep.add(+k);
}
const asc = new Map(nodes.map((n) => [n.i, n.a || '']));
const edges = new Set();
for (const [k, nd] of Object.entries(T.nodes)) {
  if (!keep.has(+k)) continue;
  for (const c of arr(nd.connections || [])) {
    const j = c.id; if (!keep.has(j) || asc.get(+k) !== asc.get(j)) continue; // no lines between the main tree and ascendancies
    edges.add(Math.min(+k, j) + ',' + Math.max(+k, j));
  }
}
const out = { version, source: 'Path of Building Community (PoE2), src/TreeData/' + version + '/tree.lua', nodes, edges: [...edges].map((e) => e.split(',').map(Number)) };
fs.writeFileSync(path.join(__dirname, '..', 'data', 'tree.json'), JSON.stringify(out));
console.log(`data/tree.json: ${nodes.length} nodes, ${out.edges.length} links (${version})`);
