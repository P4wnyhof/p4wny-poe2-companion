// Client.txt lines → zone / area / level events. Plain functions so tests can run them in Node.
const ZONE_RE = /You have entered ([^\r\n]+?)\.\s*$/;
// newer PoE2 builds log the zone as "[SCENE] Set Source [Heart of the Tribe]" instead
// "(null)" and "(unknown)" are placeholders (loading, login screen), not zones
const SCENE_RE = /\[SCENE\] Set Source \[([^\]\r\n]+)\]/;
const LEVEL_RE = /: (.+?) \(([^)]+)\) is now level (\d+)/;
const GEN_RE = /Generating level (\d+) area "([^"]+)"/;

function parseLines(text, send) {
  for (const line of text.split(/\r?\n/)) {
    let m = line.match(GEN_RE);
    if (m) { send('area', { level: +m[1], id: m[2], time: line.slice(0, 19) }); continue; }
    m = line.match(ZONE_RE) || line.match(SCENE_RE);
    if (m && !/^\((null|unknown)\)$/.test(m[1].trim())) { send('zone', { zone: m[1].trim(), time: line.slice(0, 19) }); continue; }
    m = line.match(LEVEL_RE);
    if (m) send('level', { name: m[1], cls: m[2], level: +m[3] });
  }
}

module.exports = { ZONE_RE, SCENE_RE, LEVEL_RE, GEN_RE, parseLines };
