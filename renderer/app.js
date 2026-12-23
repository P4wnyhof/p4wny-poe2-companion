// PoE2 Trailguide — renderer
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
let S = {}; // settings

// ── item icons: build <img> with a fallback host, or a lettered badge when there is no picture ──
// pictures go through the app's disk cache (p4icon://): downloaded once, then always loaded from disk
function iconUrl(u) {
  if (!u) return ''; if (u.startsWith('p4icon:') || u.startsWith('data:')) return u;
  const full = /^https?:/.test(u) ? u : 'https://web.poecdn.com' + (u.startsWith('/') ? '' : '/') + u;
  return 'p4icon://i/?u=' + encodeURIComponent(full);
}
function initials(n) { return String(n || '?').replace(/^(Orb of|The) /i, '').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(); }
function iconHtml(u, name, cls = '') {
  const url = iconUrl(u);
  return url ? `<img class="${cls}" src="${esc(url)}" data-name="${esc(name || '')}" alt="" loading="lazy">` : `<span class="ph ${cls}">${esc(initials(name))}</span>`;
}
// one capturing listener for every image error (no per-image handlers → nothing to leak)
document.addEventListener('error', (e) => {
  const img = e.target; if (!(img instanceof HTMLImageElement)) return;
  if (img.closest('.cp-eq, .cp-gem')) { img.remove(); return; } // gear picture not found: the slot's own icon stays
  const si = img.closest('.cp-si'); if (si) { si.classList.remove('art'); img.remove(); return; } // gear picture not found: the slot's own icon stays
  const pic = img.closest('.pic'); if (pic) { pic.remove(); return; } // a step picture whose file is not there: no box at all
  const ph = document.createElement('span'); ph.className = 'ph ' + (img.className || ''); ph.textContent = initials(img.dataset.name); img.replaceWith(ph);
}, true);
function toast(msg, ms = 2200, act) { // act = { label, fn }: a button in the message, e.g. Undo
  const t = $('#toast'); t.textContent = msg;
  if (act) { const b = document.createElement('button'); b.className = 'tact'; b.textContent = act.label; b.onclick = () => { t.classList.add('hidden'); act.fn(); }; t.append(' ', b); }
  t.classList.remove('hidden'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), ms);
}

// ── tabs ──────────────────────────────────────────────────────────────────
$$('#tabs button').forEach((b) => b.addEventListener('click', () => {
  $$('#tabs button').forEach((x) => x.classList.toggle('on', x === b));
  $$('.tab').forEach((t) => t.classList.toggle('on', t.id === 'tab-' + b.dataset.tab));
  // Regex and Timer are pages of the Tools tab: its button stays lit on all three, and the little switch on each page shows where you are
  $('#toolsTab').classList.toggle('on', ['tools', 'regex', 'timer'].includes(b.dataset.tab));
  $$('.toolsnav button').forEach((x) => x.classList.toggle('on', x.dataset.tool === b.dataset.tab));
  if (b.dataset.tab === 'prices') { Prices.ensure(); Prices.freshen(); }
  if (b.dataset.tab === 'atlas') Atlas.show();
  if (b.dataset.tab === 'money') Money.show();
  if (b.dataset.tab === 'character') CharPage.draw();
  store.set('tab', b.dataset.tab);
}));
// the switch on the Tools pages, and the cards on its start page
document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-tool]'); if (g) { $('#tabs [data-tab="' + g.dataset.tool + '"]')?.click(); return; }
  const u = e.target.closest('.tcard[data-url]'); if (u) window.api.open(u.dataset.url);
});

// ═════════════════════════════════════════════════════════════════════════
// CAMPAIGN
// ═════════════════════════════════════════════════════════════════════════
// "you tick this one": a box with a check mark going into it
// timer button icons, drawn so they take the app's gold (text symbols such as ⏸ look different from font to font)
const ICONS = {
  play: 'M4 2.5v11l9-5.5z',
  pause: 'M3.5 3h3.2v10H3.5zM9.3 3h3.2v10H9.3z',
  split: 'M2 2.5h6.5a4 4 0 0 1 4 4V8H15l-3.700 5.500L7.600 8h2.700V6.500a1.800 1.800 0 0 0-1.800-1.800H2z',
  stop: 'M3.5 3.5h9v9h-9z',
  reset: 'M8.500 3.200a5.400 5.400 0 1 1-5.400 5.400h2.200a3.200 3.200 0 1 0 3.200-3.200v2.700L4.300 4.300l4.200-3.800z',
};
const icon = (name) => `<svg class="bi" viewBox="0 0 16 16" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
// the timer redraws twice a second: leave a button alone unless what it shows has changed
const showOn = (sel, name, label = '') => { const b = $(sel); if (b.dataset.shows !== name + label) { b.dataset.shows = name + label; b.innerHTML = icon(name) + label; } };
// The resistance badges (also used for damage types), drawn from scratch in the style of the game's character screen: a bronze-grey rim round a dark
// coloured disc, with a pale glyph (flame, snowflake, bolt, swirl, sword). Not the game's own artwork.
const RES_ICONS = (() => {
  const P = (n) => n.toFixed(2);
  const flake = [0, 1, 2, 3, 4, 5].map((i) => { // six arms, each with a small V branch
    const a = (-90 + i * 60) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), tip = [12 + 8.4 * c, 12 + 8.4 * s], bx = 12 + 5.2 * c, by = 12 + 5.2 * s;
    const br = [-1, 1].map((k) => { const t = a + k * 0.9; return `M${P(bx)} ${P(by)}L${P(bx + 2.6 * Math.cos(t))} ${P(by + 2.6 * Math.sin(t))}`; }).join('');
    return `M12 12L${P(tip[0])} ${P(tip[1])}${br}`;
  }).join('');
  let swirl = '';
  for (let i = 0; i <= 64; i++) { const t = i / 64, a = t * 5.4 * Math.PI, r = 0.8 + 6.6 * t; swirl += (i ? 'L' : 'M') + P(12 + r * Math.cos(a)) + ' ' + P(12 + r * Math.sin(a)); }
  const badge = (bg, rim, glyph, body) => `<svg class="resi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="${bg}" stroke="#6b5e4c" stroke-width="1.8"/><circle cx="12" cy="12" r="9.4" fill="none" stroke="${rim}" stroke-width=".7" opacity=".7"/><g fill="none" stroke="${glyph}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`;
  return {
    fire: badge('#3d1d14', '#b0583c', '#f6c9a8', '<path d="M12 3.6c.7 2.8 4.8 4.8 4.8 9.2a4.8 4.8 0 0 1-9.6 0c0-2 .9-3.4 1.8-4.4.2 1.3.8 2.1 1.6 2.4C10.4 8.6 10.6 5.8 12 3.6z"/><path d="M12 19.2c-1.5 0-2.5-1-2.5-2.5 0-1.7 1.5-2.3 2.5-3.8 1 1.5 2.5 2.1 2.5 3.8 0 1.5-1 2.5-2.5 2.5z"/>'),
    cold: badge('#222b36', '#7a90ac', '#e4edf8', `<path d="${flake}"/>`),
    lightning: badge('#3a3014', '#b09a3e', '#fbf0b8', '<path d="M13.8 3.4L6.8 13.2h4.6l-1.2 7.4 7-10h-4.6z" fill="#fbf0b8"/>'),
    chaos: badge('#33202f', '#9a6e98', '#ecd6ea', `<path d="${swirl}"/>`),
    physical: badge('#2c2c2f', '#9a9aa0', '#ecece8', '<path d="M12 3.2l2.2 2.9v8.4H9.8V6.1z"/><path d="M7.4 14.5h9.2M12 14.5v5"/>'),
  };
})();
// The picture on the step that ends the campaign ("finale" in route.json): a gold laurel wreath round a compass star. Drawn from scratch.
const FINALE_ARTS = (() => {
  const leaves = [];
  for (let i = 0; i < 9; i++) for (const side of [0, 1]) {
    let ang = (100 + i * 17.5) * Math.PI / 180; if (side) ang = Math.PI - ang; // the right branch mirrors the left
    const x = 32 + 23 * Math.cos(ang), y = 32 + 23 * Math.sin(ang), rot = ang * 180 / Math.PI + 90 + (side ? -38 : 38); // leaves lean towards the top, like a laurel
    leaves.push(`<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="2.2" ry="5.4" transform="rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${i % 2 ? '#f3cf7a' : '#d9a441'}"/>`);
  }
  return { laurel: `<svg class="finale-art" viewBox="0 0 64 64" aria-hidden="true">${leaves.join('')}<circle cx="32" cy="32" r="14.5" fill="#1e1912" stroke="#6b5530" stroke-width="1.6"/><path d="M32 18.5l3.3 10.2 10.2 3.3-10.2 3.3L32 45.5l-3.3-10.2L18.5 32l10.2-3.3z" fill="#f3cf7a" stroke="#a9812f" stroke-width=".8" stroke-linejoin="round"/><circle cx="32" cy="32" r="2.4" fill="#1e1912"/></svg>`,
    helper: (() => {
      // the helper's functions, each as a small gold badge like the clock: vendor reminders (a bell), Timer, Regex (a magnifier),
      // Market (a coin) and news about the endgame (a sparkle)
      const badge = (label, glyph) => `<span class="fi"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="#1e1912" stroke="#d9a441" stroke-width="3"/><circle cx="32" cy="32" r="23" fill="none" stroke="#6b5530" stroke-width="1"/>${glyph}</svg><small>${label}</small></span>`;
      const G = '#f3cf7a';
      return `<span class="finale-art finale-icons">${[
        badge('Vendors', `<path d="M32 15c-7.500 0-11.500 5.500-11.500 12.500V35l-3.500 4.500h30L43.500 35v-7.500C43.500 20.500 39.500 15 32 15z" fill="${G}" stroke="#a9812f" stroke-width="1" stroke-linejoin="round"/><circle cx="32" cy="46" r="3.200" fill="${G}"/><path d="M32 11.500V15" stroke="${G}" stroke-width="2.400" stroke-linecap="round"/>`),
        badge('Timer', `<circle cx="32" cy="34" r="15" fill="none" stroke="${G}" stroke-width="2.600"/><path d="M32 34V25M32 34l6 3.500" stroke="${G}" stroke-width="2.600" stroke-linecap="round" fill="none"/><path d="M27 15.500h10" stroke="${G}" stroke-width="2.600" stroke-linecap="round"/>`),
        badge('Regex', `<circle cx="28" cy="28" r="12" fill="none" stroke="${G}" stroke-width="3"/><path d="M37 37l11 11" stroke="${G}" stroke-width="4" stroke-linecap="round"/><path d="M28 22v12M22.800 25l10.400 6M33.200 25l-10.400 6" stroke="${G}" stroke-width="2" stroke-linecap="round"/>`),
        badge('Market', `<circle cx="32" cy="32" r="14" fill="${G}" stroke="#a9812f" stroke-width="1.200"/><circle cx="32" cy="32" r="10" fill="none" stroke="#a9812f" stroke-width="1.400"/><path d="M32 25.500l4.500 6.500-4.500 6.500-4.500-6.500z" fill="#1e1912"/>`),
        badge('News', `<path d="M32 12l4.500 14.500L51 32l-14.500 5.500L32 52l-4.500-14.500L13 32l14.500-5.500z" fill="${G}" stroke="#a9812f" stroke-width="1" stroke-linejoin="round"/>`),
      ].join('')}</span>`;
    })() };
})();
const finaleArt = (t) => FINALE_ARTS[t.finale] || FINALE_ARTS.laurel; // "finale": true = the laurel wreath
const TICK_ICON ='<svg class="tickme" viewBox="0 0 14 14" aria-hidden="true"><path d="M11 8v3.5a1 1 0 0 1-1 1H2.500a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1H9"/><path d="M4 7l2.500 2.500L12.500 2.500"/></svg>';

const Campaign = {
  acts: [], flat: [], cur: 0, alias: {}, view: 0, sel: null, done: {}, hint: {}, dismissed: {}, auto: {}, sayIdx: [], incIdx: [], incTimes: {}, recvIdx: [], inZone: '', areaIdx: [], pointIdx: [], points: {}, visited: {}, needs: {}, zoneIds: {}, lastInferred: 0, leaveGis: [], leaveShown: new Set(), reach: 0, counts: {}, lost: {}, stepMap: {}, showBuffs: false, buffFold: {},
  async init() {
    this.acts = (await window.api.data('route')) || [];
    // League steps ("league" in route.json, e.g. "conquerors") are extras for one league. With the switch off they are not part of the
    // route at all: not listed, not suggested, not counted, so they cannot touch the main questline's progress.
    if (!store.get('leagueSteps', true)) for (const act of this.acts) for (const z of act.zones || []) z.tasks = (z.tasks || []).filter((t) => !t.league);
    // (an area the route has since got its own steps for is not added again)
    for (const f of store.get('foundZones', [])) {
      const act = this.acts.find((a) => a.id === f.act);
      if (act && !act.zones.some((z) => this.rawNorm(z.name) === this.rawNorm(f.name))) act.zones.push(this.foundZone(f));
    }
    // "also" in route.json: other areas that are part of a zone (the tombs inside the Cemetery of the Eternals). The game logs them
    // as zones of their own; here they count as the zone they belong to, so being in one is being in the other.
    this.alias = {};
    for (const act of this.acts) for (const z of act.zones || []) for (const o of z.also || []) this.alias[this.rawNorm(o)] = this.rawNorm(z.name);
    this.flat = [];
    this.acts.forEach((a, ai) => a.zones.forEach((z, zi) => this.flat.push({ ...z, act: ai, zi })));
    const p = store.get('progress', {});
    this.cur = Math.min(p.cur || 0, Math.max(0, this.flat.length - 1));
    this.reach = Math.min(p.reach || 0, this.flat.length - 1); this.counts = p.counts || {}; this.lost = p.lost || {}; this.settle();
    this.done = p.done || {};
    this.hint = p.hint || {};
    this.dismissed = p.dismissed || {};
    this.snoozed = p.snoozed || {}; // optional steps you asked not to be shown for now (not done, not dismissed)
    this.auto = p.auto || {};
    // "log" entries in route.json: { who, say } = a spoken line, { recv, zone? } = a "You have received …" line (in that zone),
    // { area } = the game creating an area whose internal name starts like that (the inside of a trial); with `whole`, is exactly that
    // { reached: "zone id" } = you entering that zone after having been in this step's own zone (a side trip you did out of order)
    const logs = this.flat.flatMap((z) => z.tasks.flatMap((t) => (t.log || []).map((l) => ({ id: t.id, zid: z.id, act: z.act, zone: this.norm(z.name), name: this.plain(t.text), l }))));
    // { who, inc: true }: every time that character speaks in this zone counts one towards a counted step (11 s apart at least)
    this.incIdx = logs.filter((e) => e.l.inc).map((e) => ({ id: e.id, act: e.act, zone: e.zone, name: e.name, who: this.sayNorm(e.l.who) })); this.incTimes = {};
    this.sayIdx = logs.filter((e) => e.l.say).map((e) => ({ id: e.id, act: e.act, name: e.name, who: this.sayNorm(e.l.who), say: this.sayNorm(e.l.say), sure: !e.l.maybe })); // "maybe": a line that is not proof, only suggest the step
    this.recvIdx = logs.filter((e) => e.l.recv).map((e) => ({ id: e.id, act: e.act, name: e.name, key: this.recvKey(e.l.recv), zone: e.l.zone ? this.norm(e.l.zone) : '' }));
    // { passive } = you allocating a passive skill whose internal name starts like that ("Ascendancy…")
    this.areaIdx = logs.filter((e) => e.l.area || e.l.passive).map((e) => ({ id: e.id, name: e.name, area: e.l.area || e.l.passive, whole: !!e.l.whole }));
    this.reachIdx = logs.filter((e) => e.l.reached).map((e) => ({ id: e.id, name: e.name, from: e.zid, to: this.norm(this.flat.find((x) => x.id === e.l.reached)?.name || e.l.reached) }));
    // { points: 3 } = you holding that many Ascendancy points
    this.pointIdx = logs.filter((e) => e.l.points).map((e) => ({ id: e.id, name: e.name, points: e.l.points }));
    // steps that are plainly something the log records, found from their wording:
    //   "Enter {loc:X}"   = entering zone X (ticked when the log shows it; only suggested if more steps follow after a "→")
    //   "Talk to {npc:X}" = X speaking in this zone (suggested only: an NPC can also speak as you walk past)
    this.enterIdx = []; this.talkIdx = [];
    // the act you will be in on arrival: the step's own, unless the zone is only in another one (the end of each act)
    const actOf = (dest, own) => {
      const there = this.flat.filter((x) => this.norm(x.name) === dest);
      return there.length && !there.some((x) => x.act === own) ? there[0].act : own;
    };
    this.flat.forEach((z) => z.tasks.forEach((t) => {
      const en = [...t.text.matchAll(/\b(?:enter|ascend to|path towards the) \{loc:([^}]+)\}/gi)], last = en[en.length - 1];
      if (last) this.enterIdx.push({ id: t.id, act: actOf(this.norm(last[1]), z.act), zone: this.norm(last[1]), name: this.plain(t.text), exact: !t.text.slice(last.index + last[0].length).includes('→'), from: z.id });
      const tk = t.text.match(/^(?:teleport back to \{loc:[^}]+\} and )?talk to \{npc:([^}]+)\}/i); // "Talk to X", or "Teleport back to Y and talk to X"
      if (tk) {
        // a talk done back in town ("at") is listened for there, and only after the steps that lead up to it
        const town = t.at && this.flat.find((x) => x.id === t.at);
        const after = town ? z.tasks.slice(0, z.tasks.indexOf(t)).filter((x) => !x.at && !x.optional).map((x) => x.id) : [];
        // The route stops twice in some places. The later stop only counts once you have been to the stop before it: in the
        // log both are the same zone, and the character greets you on your first visit too.
        const where = town || z, stop = this.flat.findIndex((x) => x.id === where.id);
        const again = this.flat.slice(0, stop).some((x) => this.norm(x.name) === this.norm(where.name));
        this.talkIdx.push({ id: t.id, act: z.act, zone: this.norm(where.name), who: this.sayNorm(tk[1]), name: this.plain(t.text), after, stop, via: again ? this.flat[stop - 1].id : null, own: town ? z.id : null });
      }
      // "Exit to X", "Teleport to X", "Travel to X", "Sail to X", "Return to X", "Teleport back to town": done once the log shows you in X
      // (after you were in this step's zone). Ticked for a named zone; only suggested for "town", which you can reach from anywhere.
      if (!en.length) {
        const mv = this.plain(t.text).match(/\b(?:exit to|teleport(?: back)? to|travel to|sail to|return to)\s+([^—→,;]+)/i);
        if (mv) {
          const dest = this.norm(mv[1].split(/ via |\(| or /i)[0].trim());
          // You go to town from all over, so being there only suggests this once the rest of the zone is done ("after"):
          // stepping in for the waypoint and later visiting town is not it.
          const after = z.tasks.slice(0, z.tasks.indexOf(t)).filter((x) => !x.optional && !x.at).map((x) => x.id);
          if (dest === 'town') this.flat.filter((x) => x.act === z.act && (x.tags || []).includes('town')).forEach((tz) => this.enterIdx.push({ id: t.id, act: z.act, zone: this.norm(tz.name), name: this.plain(t.text), exact: false, from: z.id, after }));
          else if (this.flat.some((x) => this.norm(x.name) === dest)) this.enterIdx.push({ id: t.id, act: actOf(dest, z.act), zone: dest, name: this.plain(t.text), exact: true, from: z.id });
        }
      }
    }));
    // "needs" in route.json: what must have happened before a step or zone ("z:id" = having been in that zone).
    // Seeing a later point proves the earlier ones, so those get suggested too (see infer()).
    this.needs = {}; this.zoneIds = {}; this.visited = {}; this.stepAct = {}; this.stepMap = {};
    this.flat.forEach((z) => {
      (this.zoneIds[this.norm(z.name)] ||= []).push(z.id);
      if (z.needs) this.needs['z:' + z.id] = z.needs;
      z.tasks.forEach((t) => { this.stepAct[t.id] = z.act; this.stepMap[t.id] = t; if (t.needs) this.needs[t.id] = t.needs; });
    });
    this.dropDerivedHints();
    if (this.infer()) this.save();
    if (this.syncCountOf()) this.save();
    this.view = this.flat[this.cur]?.act || 0;
    // once the cross-off animation of an obtained buff has played, it is just the ✓ square
    $('#actSum').onanimationend = (e) => { if (e.animationName === 'permFold') e.target.closest('.perm').classList.remove('just'); };
    // the map legend starts closed; if you open it, it stays that way
    const legend = $('#mapLegend');
    legend.open = store.get('legendOpen', false);
    legend.ontoggle = () => store.set('legendOpen', legend.open);
    // redraw when the window gets narrow or wide enough for a different number of columns (or the tab becomes visible)
    if (typeof ResizeObserver === 'function') new ResizeObserver(() => requestAnimationFrame(() => {
      if (!$('#map').parentElement.offsetWidth) return;
      if (this.mapColsFor() !== this.mapCols || this.mapKey !== this.mapKeyNow()) this.drawMap();
    })).observe($('#map').parentElement);
    $('#prevZone').onclick = () => this.step(-1);
    $('#nextZone').onclick = () => this.step(+1);
    this.render();
  },
  save() { store.set('progress', { cur: this.cur, reach: this.maxReach(), counts: this.counts, lost: this.lost, done: this.done, hint: this.hint, dismissed: this.dismissed, snoozed: this.snoozed, auto: this.auto }); },
  // tick / untick a step; ticking it also ends the "potentially done" pulse
  // Unticking is a decision too: a step you untick is never ticked or suggested by the log again.
  toggleDone(id) {
    if (this.done[id]) { delete this.done[id]; delete this.auto[id]; this.dismissed[id] = Date.now(); this.dropOrphanTicks(); }
    else { this.done[id] = true; delete this.hint[id]; delete this.dismissed[id]; delete this.auto[id]; }
    this.lastInferred = this.done[id] ? this.infer() : 0; // ticking a late step can show earlier ones as probably done
    this.syncCountOf();
    this.save();
    this.followSideTrip(id);
  },
  // You are in the zone a side trip goes to and tick that trip's step: you are not just passing through for the Waypoint any more,
  // so the position moves there at once. (Otherwise it stays on the zone you left until the next zone change in the log.)
  followSideTrip(id) {
    if (!this.done[id] || !this.inZone) return;
    const t = this.stepMap[id], z = this.flat[this.cur];
    if (!t || !z || !z.tasks.includes(t) || this.norm(this.tripTo(t)) !== this.inZone || this.norm(z.name) === this.inZone) return;
    const zone = this.flat.find((x) => this.norm(x.name) === this.inZone);
    if (zone) this.onZone(zone.name, true);
  },
  // The log showed you in this zone (a zone that was only passed through still counts as visited).
  visit(zoneName) { for (const id of this.zoneIds[this.norm(zoneName)] || []) this.visited['z:' + id] = true; },
  // A kill or pickup the log cannot see is only ever ticked for you because a ticked step needs it. Untick that step and
  // this tick goes with it. (Walking and talking steps stay: having been further on proves those too.)
  dropOrphanTicks() {
    for (let again = true; again;) {
      again = false;
      for (const id of Object.keys(this.auto)) {
        if (this.detection(id) === 'tick' || this.plainStep(id) || this.stepMap[id]?.countOf) continue; // (a step that counts others stands on them)
        if (Object.keys(this.needs).some((k) => this.done[k] && this.needs[k].includes(id))) continue;
        delete this.done[id]; delete this.auto[id]; delete this.counts[id]; again = true;
      }
    }
  },
  // Logical derivation: if a step is done or suggested, or a zone was visited, everything it "needs" must have happened
  // before, and so on back along the chain. When the evidence is solid (a zone you were in, a step that is ticked) the plain
  // walking / talking steps before it are ticked automatically ("Talk to X", "Enter X", "Travel to X" ...: you cannot get on
  // without them); kills, pickups and the rest get the pulsing suggestion, and anything derived from a mere suggestion is
  // only suggested. Steps you ticked, unticked or dismissed are left alone. Returns how many steps it changed.
  plainStep(id) {
    const t = this.stepMap[id];
    return !!t && !t.boss && !t.count && !this.isPower(t) && /^(?:talk to|enter|ascend to (?!the next)|path towards the|use|travel to|teleport(?: back)? to|exit to|sail to|return to)\b/i.test(this.plain(t.text));
  },
  infer() {
    const seen = new Set(); let n = 0;
    const run = (origins, strong) => {
      const stack = [];
      const push = (k) => { if (!seen.has(k)) { seen.add(k); stack.push(k); } };
      origins.forEach(push);
      while (stack.length) {
        for (const k of this.needs[stack.pop()] || []) {
          if (!k.startsWith('z:') && !this.done[k] && !this.dismissed[k]) {
            if (strong && this.plainStep(k)) { this.autoTick(k); n++; }
            else if (!this.hint[k]) { this.hint[k] = true; n++; }
          }
          push(k);
        }
      }
    };
    const ids = Object.keys(this.needs);
    run(ids.filter((id) => (id.startsWith('z:') ? this.visited[id] : this.done[id] && !this.dismissed[id])), true);
    run(ids.filter((id) => !id.startsWith('z:') && this.hint[id] && !this.done[id] && !this.dismissed[id]), false);
    // A TICKED step is proof of every step it needs (the Rust King only appears once all three obelisks are activated),
    // kills and counted steps included: tick those too, and whatever they need in turn.
    const queue = ids.filter((id) => !id.startsWith('z:') && this.done[id]);
    while (queue.length) {
      for (const k of this.needs[queue.pop()] || []) {
        if (k.startsWith('z:') || this.done[k] || this.dismissed[k]) continue;
        if (this.stepMap[k]?.count) this.counts[k] = this.stepMap[k].count;
        this.autoTick(k); n++; queue.push(k);
      }
    }
    return n;
  },
  // Steps that are "N of something" (route.json: "count"): a click adds one, the step is ticked at N/N, and a click on a finished one
  // unticks it. Right-click takes one away. Everything else is a plain tick.
  tap(id) {
    const n = this.stepMap[id]?.count;
    if (!n) { this.toggleDone(id); return; }
    if (this.done[id]) { this.counts[id] = 0; this.toggleDone(id); return; }
    const c = (this.counts[id] || 0) + 1;
    if (c >= n) { this.counts[id] = n; this.toggleDone(id); } else { this.counts[id] = c; this.lastInferred = 0; this.save(); }
  },
  untap(id) { if (this.stepMap[id]?.count && !this.done[id] && this.counts[id] > 0) { this.counts[id]--; this.save(); } },
  pillHtml(t) {
    if (!t.count) return '';
    const done = !!this.done[t.id], c = done ? t.count : (this.counts[t.id] || 0);
    return `<span class="cntp ${done ? 'full' : c ? 'part' : ''}">${c}/${t.count}</span>`;
  },
  refreshPill(el, id) {
    const t = this.stepMap[id], pill = el.querySelector('.cntp'); if (!t || !pill) return;
    const done = !!this.done[id], c = done ? t.count : (this.counts[id] || 0);
    pill.textContent = c + '/' + t.count; pill.classList.toggle('full', done); pill.classList.toggle('part', !done && c > 0);
  },
  // a step the game log clearly says was received ("You have received …"): ticked for you, marked "from log"
  autoTick(id) { this.done[id] = true; this.auto[id] = true; delete this.hint[id]; delete this.dismissed[id]; this.pruneLeave(); this.syncCountOf(); },
  // the log can tick a step just after the "anything missed?" box was opened for it (Siro is proven dead by the next zone): drop what is done
  pruneLeave() {
    if (!this.leaveGis.length) return;
    const left = this.leaveGis.filter((g) => this.leaveItems(g).some((t) => !this.done[t.id]));
    if (left.length !== this.leaveGis.length) { this.leaveGis = left; this.drawLeave(); }
  },
  // English only: spoken log lines ("Speaker: text") that show a step was probably done, e.g. a boss's after-the-kill line.
  // We only suggest it (pulsing tick); the player confirms by ticking.
  sayNorm(s) { return String(s || '').toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim(); },
  plain(s) { return String(s).replace(/\{\w+:([^}]+)\}/g, '$1'); },
  // "+10% to [Resistances|Cold Resistance]" and "+10% Cold Resistance" both become "+10% cold resistance"
  recvKey(s) { return this.sayNorm(String(s).replace(/\[(?:[^\]|]*\|)?([^\]]*)\]/g, '$1').replace(/^(\+?\d+%?) to /, '$1 ')); },
  // the game logs permanent rewards ("You have received 2 Passive Skill Points."); route.json says which step each belongs to
  // where a log line happened: its zone and the act(s) that zone belongs to. No zone given = where you are now.
  logCtx(zoneName) {
    if (zoneName == null) { const z = this.flat[this.cur]; return { zone: this.norm(z?.name || ''), acts: new Set(z ? [z.act] : []) }; }
    const n = this.norm(zoneName);
    return { zone: n, acts: new Set(this.flat.filter((z) => this.norm(z.name) === n).map((z) => z.act)) };
  },
  // a step can be suggested only while the player has not decided about it (ticked it, or dismissed the suggestion)
  open(id) { return !this.done[id] && !this.hint[id] && !this.dismissed[id]; },
  // when a step was unticked / its suggestion dismissed (ms); saves from older versions held a plain true, i.e. "a while ago"
  dtime(id) { const v = this.dismissed[id]; return typeof v === 'number' ? v : v ? 1 : 0; },
  // a log time ("2026/12/09 23:43:48") as ms; 0 when unknown
  ts(time) { return Date.parse(String(time || '').replace(/\//g, '-').replace(' ', 'T')) || 0; },
  matchReward(text, zoneName, time) {
    const key = this.recvKey(text), c = this.logCtx(zoneName), t = this.ts(time) || Date.now();
    // a step that only has the older "suggestion" state can still be ticked; one you ticked, unticked or dismissed cannot
    return this.recvIdx.find((h) => c.acts.has(h.act) && h.key === key && (!h.zone || h.zone === c.zone) && !this.done[h.id] && (!this.dismissed[h.id] || t > this.dtime(h.id))); // a reward received AFTER you unticked the step ticks it again
  },
  matchSay(who, text, zoneName) {
    const w = this.sayNorm(who), t = this.sayNorm(text), c = this.logCtx(zoneName);
    // one line can belong to several steps (Lachlann's "It's open!" means both Key Pieces were handed in)
    const hits = this.sayIdx.filter((h) => c.acts.has(h.act) && h.who === w && t.startsWith(h.say) && !this.done[h.id] && !this.dismissed[h.id]);
    return hits.length ? hits : this.talkIdx.filter((h) => c.acts.has(h.act) && h.who === w && h.zone === c.zone && this.open(h.id) && h.after.every((id) => this.done[id]) && (!h.own || this.visited['z:' + h.own]) // an errand is only listened for once you have been to the zone it follows from
      && (!h.via || this.visited['z:' + h.via] || (!this.replaying && this.cur === h.stop)));
  },
  // the log says you entered a zone: tick the "Enter X" steps for it (or suggest them when more steps follow)
  // Have you been in the zone this step belongs to? A zone the route uses twice (Ziggurat Encampment, Infested Barrens,
  // Kingsmarch) shares one name in the log, so its later stop only counts once you have really got that far.
  ownZoneReached(id) {
    const gi = this.flat.findIndex((z) => z.id === id);
    if (gi < 0) return true;
    const twice = (this.zoneIds[this.norm(this.flat[gi].name)] || []).length > 1;
    // while replaying the log, where you are NOW says nothing about the older line being looked at
    return (this.visited['z:' + id] || (!this.replaying && this.cur === gi)) && (!twice || (this.maxReach() >= gi && this.earned(gi)));
  },
  matchEnter(zoneName) {
    const c = this.logCtx(zoneName);
    // a place the route has no stop of its own for (The Temple of Chaos) is in no act: its name is enough
    return this.enterIdx.filter((h) => h.zone === c.zone && (!c.acts.size || c.acts.has(h.act)) &&!this.done[h.id] && !this.dismissed[h.id] && (!h.from || this.ownZoneReached(h.from)) // only after you were in the step's own zone
      && this.didFirst(h));
  },
  // steps whose zone you visited before entering the one named in their "reached" log entry
  matchReached(zoneName) { return this.reachIdx.filter((h) => h.to === this.norm(zoneName) && this.visited['z:' + h.from] && !this.done[h.id] && !this.dismissed[h.id]); },
  didFirst(h) { return !h.after || h.after.every((id) => this.done[id] || this.hint[id]); },
  onEnter(zoneName) {
    const hits = this.matchEnter(zoneName);
    this.visit(zoneName);
    hits.forEach((h) => (h.exact ? this.autoTick(h.id) : (this.hint[h.id] = true)));
    const reached = this.matchReached(zoneName); reached.forEach((h) => this.autoTick(h.id));
    if (!this.infer() && !hits.length && !reached.length) return;
    this.save(); this.render();
  },
  matchArea(areaId) { return this.areaIdx.filter((h) => (h.whole ? String(areaId) === h.area : String(areaId).startsWith(h.area)) && !this.done[h.id] && !this.dismissed[h.id]); },
  onArea(areaId) { this.tickSeen(this.matchArea(areaId)); },
  // Ascendancy points come two per trial, so holding a third proves the second trial. The log names each point as it is
  // spent, and again when a respec takes it back.
  matchPassive(d) {
    if (d.off) { delete this.points[d.id]; return []; }
    this.points[d.id] = true;
    const held = Object.keys(this.points).length;
    return this.matchArea(d.id).concat(this.pointIdx.filter((h) => held >= h.points && !this.done[h.id] && !this.dismissed[h.id]));
  },
  onPassive(d) { this.tickSeen(this.matchPassive(d)); },
  tickSeen(hits) {
    if (!hits.length) return;
    hits.forEach((h) => this.autoTick(h.id)); this.infer();
    this.save(); this.render();
    toast(`✔ Ticked from the log: ${hits.map((h) => h.name).join(', ')}`, 5000);
  },
  onReward(text, time) {
    const hit = this.recvIdx.length && this.matchReward(text, undefined, time);
    if (!hit) return;
    this.autoTick(hit.id); this.infer();
    this.save(); this.render();
    toast(`✔ Ticked from the log: ${hit.name} (received ${String(text).replace(/\[(?:[^\]|]*\|)?([^\]]*)\]/g, '$1')})`, 6000);
  },
  // Counted steps that the log can count (e.g. each Freythorn altar makes The King in the Mists speak): raises the count, never lowers it.
  // Reaching N only suggests the step (pulsing); returns how many steps changed.
  // A counted step with "countOf" (route.json: the ids of other steps) counts how many of those are done, in any order: "Defeat and save
  // Doryani, Asala and Tavakai" is 2/3 once two of the three have been freed. At full count it is ticked (unless you unticked it).
  syncCountOf() {
    let n = 0;
    for (const t of Object.values(this.stepMap)) {
      if (!t.countOf) continue;
      const total = t.countOf.length, c = t.countOf.filter((k) => this.done[k]).length;
      if (!this.done[t.id]) {
        const now = Math.min(Math.max(this.counts[t.id] || 0, c), total - (c >= total ? 0 : 1)); // taps of your own count too, but never past the last one
        if (now !== (this.counts[t.id] || 0)) { this.counts[t.id] = now; n++; }
        if (c >= total && !this.dismissed[t.id]) { this.counts[t.id] = total; this.autoTick(t.id); n++; }
      } else if (this.auto[t.id] && c < total) { // a step it counted was unticked: so is this one
        delete this.done[t.id]; delete this.auto[t.id]; this.counts[t.id] = c; n++;
      }
    }
    return n;
  },
  incSay(who, time, zoneName) {
    if (!this.incIdx.length) return 0;
    const w = this.sayNorm(who), c = this.logCtx(zoneName), t = Date.parse(String(time || '').replace(/\//g, '-').replace(' ', 'T')) || 0; let n = 0;
    for (const h of this.incIdx) {
      if (h.who !== w || h.zone !== c.zone || !c.acts.has(h.act) || this.done[h.id] || this.dismissed[h.id]) continue;
      const list = (this.incTimes[h.id] ||= []);
      if (t && list.length && t - list[list.length - 1] < 11000) continue; // the same activation (or an event seen twice)
      if (t && list.includes(t)) continue;
      list.push(t || Date.now());
      const max = this.stepMap[h.id]?.count || 1, got = Math.min(list.length, max);
      if (got > (this.counts[h.id] || 0)) { this.counts[h.id] = got; n++; if (got >= max) this.hint[h.id] = true; }
    }
    return n;
  },
  // Some areas never show up as a zone in the log (route.json: "unlogged", e.g. The Heart of Keth). An outcome line that
  // belongs to one of their steps, or to the "Enter" step leading there, proves you are in it. Returns that route stop, or -1.
  cueZone(who, text, zoneName) {
    const w = this.sayNorm(who), t = this.sayNorm(text), c = this.logCtx(zoneName);
    for (const h of this.sayIdx) {
      if (!h.sure || !c.acts.has(h.act) || h.who !== w || !t.startsWith(h.say)) continue;
      const into = this.enterIdx.find((e) => e.id === h.id && e.exact);
      const gi = this.flat.findIndex((z) => z.unlogged && (into ? this.norm(z.name) === into.zone : z.tasks.some((x) => x.id === h.id)));
      if (gi >= 0) return gi;
    }
    return -1;
  },
  onSay(who, text, time) {
    const spot = this.cueZone(who, text);
    if (spot >= 0 && spot !== this.cur) { this.visit(this.flat[spot].name); this.go(spot, true); }
    if (this.incSay(who, time, null)) { this.save(); this.render(); toast('✔ Counted from the log: ' + this.incIdx.filter((h) => h.who === this.sayNorm(who)).map((h) => `${h.name} ${this.counts[h.id] || 0}/${this.stepMap[h.id]?.count || '?'}`).join(', '), 5000); }
    const hits = this.sayIdx.length ? this.matchSay(who, text) : [];
    if (!hits.length) return;
    const sure = hits.filter((h) => h.sure), maybe = hits.filter((h) => !h.sure && this.open(h.id));
    if (!sure.length && !maybe.length) return;
    sure.forEach((h) => this.autoTick(h.id)); maybe.forEach((h) => (this.hint[h.id] = true)); this.infer();
    this.save(); this.render();
    if (sure.length) toast(`✔ Ticked from the log: ${sure.map((h) => h.name).join(', ')}`, 5000);    if (maybe.length) toast(`✔ Detected as potentially done: ${maybe.map((h) => h.name).join(', ')}. Tick to confirm`, 5000);
  },
  // Background scan at startup: the log lines since the campaign was last started (read by main.js, each with its zone).
  // Steps you have already ticked or dismissed are left alone; everything else only gets the pulsing suggestion.
  replay(events) {
    for (const e of events || []) { if (e.t === 'area') this.arriving = e.d; else if (e.t === 'zone') this.arrive(e.d.zone); }
    this.arriving = null;
    let ticked = 0, hinted = 0;
    // Nobody can arrive at The Riverbank (the very first zone) from a later act: if the log shows later-act zones and then the
    // Riverbank, those earlier zones belonged to another character that never got a name line, so they are ignored.
    let from = 0, maxAct = 0;
    (events || []).forEach((e, i) => {
      if (e.t !== 'zone') return;
      const z = this.flat.find((x) => this.norm(x.name) === this.norm(e.d.zone));
      if (!z) return;
      if (z.id === 'riverbank' && maxAct > 0) { from = i; maxAct = 0; }
      maxAct = Math.max(maxAct, z.act);
    });
    // zones this character really visited raise the furthest-reached mark (the earliest route stop of that name, to stay on the safe side)
    for (const e of this.movedOn((events || []).slice(from))) {
      const gi = this.flat.findIndex((z) => this.norm(z.name) === this.norm(e.d.zone));
      if (gi > this.reach) this.reach = gi;
    }
    // ticks made from the log by an older version, in acts beyond where you have been (another character's log lines), are removed;
    // anything that really belongs to this character is ticked again by the replay below
    const reachAct = this.flat[this.maxReach()]?.act ?? 0;
    for (const id of Object.keys(this.auto)) if ((this.stepAct[id] ?? 0) > reachAct) { delete this.auto[id]; delete this.done[id]; }
    let spot = -1; // the unlogged area you were last seen in, unless the log shows a zone change after that
    this.replaying = true;
    this.points = {}; // counted again from the log
    for (const e of (events || []).slice(from)) {
      if (e.t === 'area' || e.t === 'passive') { for (const h of e.t === 'area' ? this.matchArea(e.d.id) : this.matchPassive(e.d)) { this.autoTick(h.id); ticked++; } continue; }
      if (e.t === 'key' || e.t === 'nokey') continue; // the trial card's business (Trial.fromLog)
      if (e.t === 'zone' && this.flat.some((z) => this.norm(z.name) === this.norm(e.d.zone))) spot = -1;
      if (e.t === 'say') { const gi = this.cueZone(e.d.who, e.d.text, e.zone || ''); if (gi >= 0) spot = gi; }
      if (e.t === 'zone') { this.visit(e.d.zone); for (const h of this.matchEnter(e.d.zone)) { if (h.exact) { this.autoTick(h.id); ticked++; } else if (!this.hint[h.id]) { this.hint[h.id] = true; hinted++; } } for (const h of this.matchReached(e.d.zone)) { this.autoTick(h.id); ticked++; } }
      else if (e.t === 'reward') { const hit = this.matchReward(e.d.text, e.zone || '', e.d.time); if (hit) { this.autoTick(hit.id); ticked++; } }
      else {
        hinted += this.incSay(e.d.who, e.d.time, e.zone || '');
        for (const hit of this.matchSay(e.d.who, e.d.text, e.zone || '')) { if (hit.sure) { this.autoTick(hit.id); ticked++; } else if (this.open(hit.id)) { this.hint[hit.id] = true; hinted++; } }
      }
    }
    this.replaying = false;
    if (spot >= 0) { this.visit(this.flat[spot].name); this.go(spot, true, true); }
    hinted += this.infer();
    this.dropOrphanTicks();
    this.trimReach((events || []).slice(from));
    this.rightVisit((events || []).slice(from));
    this.backFromSideTrip((events || []).slice(from));
    Trial.fromLog((events || []).slice(from));
    this.save(); this.render(); // (the furthest-reached mark or the clean-up above may have changed things)
    if (!ticked && !hinted) return;
    const parts = [];
    if (ticked) parts.push(`${ticked} step${ticked > 1 ? 's' : ''} ticked from the log`);
    if (hinted) parts.push(`${hinted} detected as potentially done (pulsing)`);
    toast(`✔ Log scan: ${parts.join(', ')}. Untick or right-click to undo.`, 8000);
  },
  // At start-up only the zone's name is known, and the saved position can be wrong. Once the log has been read, put you
  // on the right visit of a town: a later one if you have been to the stop before it, and not one you have not earned.
  rightVisit(events) {
    const last = events.filter((e) => e.t === 'zone' && this.flat.some((z) => this.norm(z.name) === this.norm(e.d.zone))).pop();
    const name = this.norm(this.flat[this.cur].name);
    if (!last || this.norm(last.d.zone) !== name) return;
    const visits = this.flat.map((z, i) => (this.norm(z.name) === name ? i : -1)).filter((i) => i >= 0);
    let i = visits.find((k) => k > this.cur && k <= this.cur + 8 && this.visited['z:' + this.flat[k - 1].id]);
    if (i == null && !this.earned(this.cur)) i = visits.filter((k) => k < this.cur && this.earned(k)).pop();
    if (i == null) return;
    this.go(i, true, true);
    this.dropDerivedHints(); // suggestions made while you were thought to be further on
    this.save(); this.render();
  },
  // Have you really got as far as this stop? A first visit always counts. A return visit needs the stop before it in the
  // log, or something ticked from there on. Having been further along is not enough: you may only have run ahead for a
  // waypoint.
  earned(i) {
    const name = this.norm(this.flat[i].name);
    return !this.flat.slice(0, i).some((z) => this.norm(z.name) === name) || !!this.visited['z:' + this.flat[i - 1].id]
      || this.flat.slice(i - 1).some((z) => z.tasks.some((t) => this.done[t.id]));
  },
  // A furthest-reached mark that neither the log nor any ticked step backs up is pulled back (older versions raised it
  // when the previous / next hotkeys were only used to look ahead, which then sent you "back" to a zone you had never seen).
  trimReach(events) {
    let seen = -1;
    const been = new Set();
    for (const e of this.movedOn(events)) {
      const n = this.norm(e.d.zone), all = this.flat.map((z, i) => (this.norm(z.name) === n ? i : -1)).filter((i) => i >= 0);
      const stops = all.filter((i, k) => !k || been.has(this.norm(this.flat[i - 1].name))); // a later visit needs the stop before it
      been.add(n);
      // a name the route uses twice: the later stop counts when it is the one just ahead
      const gi = stops.find((i) => i > seen && i <= seen + 8) ?? (stops[0] > seen ? stops[0] : null);
      if (gi != null) seen = gi;
    }
    if (seen < 0) return; // the log shows no zones: nothing to compare with
    this.flat.forEach((z, i) => { if (i > seen && z.tasks.some((t) => this.done[t.id])) seen = i; });
    this.reach = Math.min(this.reach, seen);
  },
  // "no, that wasn't it": remove the suggestion for good (the scan won't suggest it again)
  // Snooze: an optional step you do not want in your face (not now, maybe never). It is not ticked, it stays in the list of steps
  // (dimmed, with a way to wake it) and it only stops being offered as the next / optional step.
  snooze(id) { this.snoozed[id] = true; this.save(); this.render(); toast('Snoozed. It is still in the list of steps, with a Wake button.', 3500); },
  wake(id) { delete this.snoozed[id]; this.save(); this.render(); },
  dismissHint(id) { delete this.hint[id]; this.dismissed[id] = Date.now(); this.save(); this.render(); },
  rawNorm(n) { return String(n).toLowerCase().replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s*—.*$/, '').replace(/^the\s+/, '').replace(/[^a-z0-9' ]/g, '').trim(); },
  // a zone's name as the route knows it: an area listed under "also" in route.json is the zone it belongs to
  norm(n) { const r = this.rawNorm(n); return this.alias[r] || r; },
  // Acts the route has no steps for yet (route.json "learn": how their areas' internal names start) fill themselves in
  // from the game log. The log creates an area, then names it: that first name belongs to it.
  foundZone(f) {
    return { id: f.id, name: f.name, level: f.level, found: true, tags: f.town ? ['town'] : [], tasks: [], notes: [{ type: 'tip', text: 'New area, added from your game log. Steps and tips are not written yet.' }] };
  },
  arrive(name) {
    const area = this.arriving;
    if (!area || /^act \d+$|^\(/i.test(name)) return; // the map screen, a loading screen
    this.arriving = null;
    const ai = this.acts.findIndex((a) => a.learn && String(area.id).startsWith(a.learn));
    if (ai < 0 || this.acts[ai].zones.some((z) => this.norm(z.name) === this.norm(name))) return;
    const f = { act: this.acts[ai].id, id: 'found-' + area.id, name, level: String(area.level), town: /_town$/i.test(area.id) };
    store.set('foundZones', store.get('foundZones', []).concat(f));
    const z = this.foundZone(f), at = this.flat.filter((x) => x.act <= ai).length;
    this.acts[ai].zones.push(z);
    // positions after the new zone move up by one
    if (at < this.flat.length) {
      if (this.cur >= at) this.cur++;
      if (this.reach >= at) this.reach++;
      if (this.real >= at) this.real++;
      this.sel = null; this.peek = null;
    }
    this.flat.splice(at, 0, { ...z, act: ai, zi: this.acts[ai].zones.length - 1 });
    (this.zoneIds[this.norm(name)] ||= []).push(z.id);
  },
  // the last stop before the EndGame (the Refuge): -1 when the route has no EndGame
  campaignEnd() { const i = this.flat.findIndex((z) => this.acts[z.act].endless); return i > 0 ? i - 1 : -1; },
  campaignDone() {
    const e = this.campaignEnd();
    return e >= 0 && (this.reach > e || (this.reach === e && this.flat[e].tasks.every((x) => x.finale || this.done[x.id] || this.dismissed[x.id])));
  },
  // a position an older version left behind after you walked back into Kingsmarch at the end of the campaign: back to where you were
  // Past the campaign, the position is the EndGame: the furthest stop you have been to there, the first one at least.
  // (hideout, maps and the old towns are where you are while you play the endgame; they say nothing about the campaign)
  settle(atEnd) { const e = this.campaignEnd(); if (this.campaignDone() && (this.cur < e || (atEnd && this.cur === e))) this.cur = Math.min(Math.max(this.reach, e + 1), this.flat.length - 1); },
  home() { if (!this.campaignDone() || this.cur > this.campaignEnd()) return false; this.settle(true); this.real = this.cur; this.view = this.flat[this.cur].act; this.sel = null; this.peek = null; this.save(); this.render(); return true; },
  // Called for each "You have entered X." line. Picks the next matching route stop.
  onZone(name, catchup) {
    this.arrive(name);
    const n = this.norm(name), was = this.inZone;
    if (!/^act \d/.test(n)) this.inZone = n; // "Act 3" is only the map being open
    const idx = this.flat.map((z, i) => (this.norm(z.name) === n ? i : -1)).filter((i) => i >= 0);
    // the campaign is finished (you got to the end of Act VI): the old towns are only visits now (Kingsmarch to sell, the Refuge for the Map Device)
    // and must not pull you back into an earlier act
    if (this.campaignDone() && idx.every((i) => i <= this.campaignEnd())) { this.home(); return; }
    if (!idx.length) { this.home(); return; } // hideout, maps, unknown zone → keep position (an endgame character: in the EndGame)
    // back where you were, or gone on a side trip from here: the position stays, the next step may change
    if (idx.includes(this.cur) || this.sideTrip(this.cur)) {
      // back from a side trip: you very likely took the waypoint
      const t = !catchup && idx.includes(this.cur) && this.flat[this.cur].tasks.find((x) => x.trip && this.norm(x.trip) === was);
      if (t && !this.done[t.id] && !this.dismissed[t.id]) { this.hint[t.id] = true; this.save(); }
      this.real = this.cur; this.peek = null; this.render(); return;
    }
    const open = idx.filter((i) => this.earned(i)); // the route stops twice in some places
    let pick = open.find((i) => i > this.cur && i <= this.cur + 8); // normal forward progress
    if (pick == null && catchup) pick = open.find((i) => i > this.cur) ?? open[open.length - 1];
    if (pick == null) { // backtracking (e.g. going back to town): nearest earlier stop
      const back = open.filter((i) => i < this.cur);
      pick = back.length ? back[back.length - 1] : open.find((i) => i > this.cur);
    }
    if (pick == null) return;
    // a zone the route lists twice (Plaza of Patrons): when everything at the first stop is done and you have been past it, this visit is the second stop
    const again = open.find((i) => i > pick && i <= this.maxReach() + 1);
    if (again != null && this.zoneStatus(pick).complete) pick = again;
    this.go(pick, true, catchup); // no warnings while catching up from the log
  },
  // A side trip is stepping into another zone only for its waypoint and coming straight back (route.json "trip": that
  // zone, or a step worded "Enter X → take the Waypoint → go back to Y"). It is not moving on to that zone's own stop, which the route
  // reaches later with other things to do there: you stay, and the side trip's step is the one to do now.
  tripTo(t) { return t.trip || (t.text.match(/^enter \{loc:([^}]+)\} → take the waypoint → go back to /i) || [])[1] || ''; },
  sideTrip(gi) {
    return (this.inZone && this.flat[gi]?.tasks.find((t) => !this.done[t.id] && this.norm(this.tripTo(t)) === this.inZone)) || null;
  },
  // the zone changes in the log that mean you moved on: stepping out for a waypoint and straight back does not
  movedOn(events) {
    let from = '';
    return events.filter((e) => {
      if (e.t !== 'zone') return false;
      const n = this.norm(e.d.zone);
      if (/^act \d/.test(n)) return false; // the map being open
      const trip = this.flat.some((z) => this.norm(z.name) === from && z.tasks.some((t) => this.norm(this.tripTo(t)) === n));
      if (!trip) from = n;
      return !trip;
    });
  },
  // At start-up the saved position can be the far end of a side trip: if you walked in from the stop that sends you
  // there and back, that stop is where you are.
  backFromSideTrip(events) {
    const zones = events.filter((e) => e.t === 'zone').map((e) => this.norm(e.d.zone)).filter((n) => !/^act \d/.test(n));
    const here = zones[zones.length - 1];
    if (!here) return;
    this.inZone = here;
    if (this.norm(this.flat[this.cur].name) !== here) return;
    const before = zones.filter((n) => n !== here).pop();
    for (let i = this.cur - 1; i >= 0; i--) if (this.norm(this.flat[i].name) === before && this.sideTrip(i)) { this.go(i, true, true); return; }
  },
  go(i, auto, quiet) {
    const from = this.cur;
    this.cur = Math.max(0, Math.min(this.flat.length - 1, i));
    this.reach = Math.max(this.reach, this.cur);
    if (auto && !quiet && this.cur > from) this.openLeave(from, this.cur);
    this.view = this.flat[this.cur].act;
    this.sel = null; this.peek = null; this.optPeek = null;
    if (auto) this.real = this.cur; // where the game log says you are; you can move away from it by hand
    this.save(); this.render();
    if (!auto) return;
    // moved on automatically: warn about permanent buffs in the zones we just left that aren't ticked off
    const missed = quiet || !store.get('warnPerm', true) || store.get('leaveList', false) ? [] : this.permList().filter((p) => p.gi >= from && p.gi < this.cur && !this.done[p.t.id]);
    if (missed.length) {
      const names = missed.slice(0, 2).map((p) => `${p.main[0].text} (${p.z.name})`).join(', ') + (missed.length > 2 ? ` +${missed.length - 2} more` : '');
      toast(`▶ ${this.flat[this.cur].name}  ·  ⚠ Did you get ${names}?`, 7000);
    } else toast('▶ ' + this.flat[this.cur].name);
  },
  // ‹ › and their hotkeys look at the zone before or after. Where you are only changes with the game log, or when you
  // say so ("set as current", double-click on the map). Without a game log they are how you move along.
  step(d) {
    if (!Xp.logOk) { this.go(this.cur + d); return; }
    this.look(Math.max(0, Math.min(this.flat.length - 1, (this.sel ?? this.cur) + d)));
  },
  look(gi) { this.sel = gi === this.cur ? null : gi; this.peek = null; this.optPeek = null; this.view = this.flat[gi].act; this.showBuffs = false; this.render(); },
  // Compact mode: the mouse wheel goes through the route one step at a time, across zones. `peek` is the step being
  // looked at; it is empty while the card shows your real next step.
  scrollStep(d) {
    const list = this.stepList();
    if (!list.length) return;
    const shown = this.sel ?? this.cur, id = this.peek?.gi === shown ? this.peek.id : this.nextTask(shown)?.id;
    let i = list.findIndex((s) => s.id === id); // a town's errand is found with the zone it follows from
    if (i < 0) { // nothing left to do here: carry on from this stop, or from a town to where you are heading
      const to = (this.flat[shown].tags || []).includes('town') ? this.onwardFrom(shown) : shown + 1;
      const edge = list.findIndex((s) => s.gi >= to);
      i = (edge < 0 ? list.length : edge) - (d > 0 ? 1 : 0);
    }
    this.showStep(list, list[Math.max(0, Math.min(list.length - 1, i + d))]);
  },
  // Every step in the route's order, which is the order you play them. A town errand stays with the zone it follows
  // from (kill the boss, teleport to town, talk to Servi), so scrolling never shows an older errand in between.
  // The optional steps have their own card, with their own wheel (scrollOpt), so this wheel only goes through the main steps
  // (and a zone's next step even when only optional ones are left there).
  stepList() {
    const next = new Set(this.flat.map((_, gi) => this.nextTask(gi)?.id));
    return this.flat.flatMap((z, gi) => z.tasks.filter((t) => !t.optional || next.has(t.id)).map((t) => ({ gi, id: t.id })));
  },
  // The optional steps of the zone being shown, in the order of the route (the ones you snoozed are left out)
  optList(gi) { return this.steps(gi).filter((s) => s.optional && !this.snoozed[s.id]); },
  // The optional step the card shows: the one you scrolled to, else the first one still to do
  optShown(gi, list) {
    const mine = this.optPeek?.gi === gi && list.find((s) => s.id === this.optPeek.id);
    return mine || list.find((s) => !this.done[s.id] && !this.done[s.before]);
  },
  // The wheel over the optional card: through this zone's optional steps, one at a time. It stops at the ends (the main
  // card's wheel is the one that moves on to another zone).
  scrollOpt(d) {
    const gi = this.sel ?? this.cur, list = this.optList(gi);
    if (list.length < 2) return;
    const now = this.optShown(gi, list), i = now ? list.findIndex((s) => s.id === now.id) : -1;
    const to = list[Math.max(0, Math.min(list.length - 1, (i < 0 ? 0 : i) + d))];
    if (to.id === now?.id) return;
    this.optPeek = { gi, id: to.id };
    this.render();
  },
  showStep(list, s) {
    if (s.id === this.nextTask(this.cur)?.id) return this.look(this.cur); // back at your next step
    const zone = list.filter((x) => x.gi === s.gi);
    this.sel = s.gi === this.cur ? null : s.gi; this.view = this.flat[s.gi].act; this.showBuffs = false;
    this.peek = { ...s, n: zone.findIndex((x) => x.id === s.id) + 1, of: zone.length, open: !this.done[s.id] };
    this.render();
  },
  // You ticked a step you had scrolled to: on to the next one in that zone that is still open, or back to your own next
  // step when there is none after it. (The next-step card moves on by itself.)
  moveOn({ gi, id }) {
    const list = this.stepList(), i = list.findIndex((s) => s.gi === gi && s.id === id);
    const next = i >= 0 && list.slice(i + 1).find((s) => s.gi === gi && !this.done[s.id]);
    if (next) this.showStep(list, next);
    else this.look(this.cur);
  },
  // How to get to the zone "nx" from where you stand ("z"), in words: the route's own step for it ("Talk to Makoru on the ship and
  // sail to X", "Use the Desert Map → travel to X", "Teleport to X"), or a Waypoint for a zone you have been to. null: just walk on.
  howTo(nx, z) {
    if (!nx || !z) return null;
    const town = (z.tags || []).includes('town'), ni = this.flat.indexOf(nx);
    const dest = /(?:sail to|travel to|teleport to|waypoint to|exit to|return to|enter|ascend to|path towards the|go back to)\s+\{loc:([^}]+)\}/i;
    const starts = /^(Use|Talk|Take|Teleport|Sail|Travel|Go back to the ship)/i;
    const found = [];
    this.flat.forEach((x, xi) => { if (xi !== ni) x.tasks.forEach((t) => {
      const m = !t.optional && starts.test(t.text) && dest.exec(t.text);
      if (m && this.norm(m[1]) === this.norm(nx.name)) found.push({ xi, at: t.at && this.flat.find((y) => y.id === t.at), text: t.text.slice(0, m.index + m[0].length) });
    }); });
    // in town, the step for it; anywhere else, only a trip made from a town (the Desert Map, the ship): go back there first
    const hit = found.filter((f) => f.xi < ni && (town || f.at)).pop() || found.find((f) => town || f.at);
    if (hit) { const how = hit.text.charAt(0).toLowerCase() + hit.text.slice(1); return town || !hit.at ? how : `go back to {loc:${hit.at.name}}, then ${how}`; }
    if ((nx.tags || []).includes('waypoint') && this.visited['z:' + nx.id] && (town || this.flat[ni - 1] !== z)) return `take the Waypoint to {loc:${nx.name}}`;
    return null;
  },
  // Where to go once a zone is done: the next stop on the route. But in a zone you have already been beyond (a trip back to
  // town), it is where you had got to: the furthest stop if something is still to do there, otherwise the one after it.
  onwardFrom(gi) {
    let to = this.onwardRaw(gi);
    // a side area (tagged "optional", with nothing but optional steps, like Plunderer's Point) is never the way on
    while (this.flat[to + 1] && (this.flat[to].tags || []).includes('optional') && this.flat[to].tasks.every((t) => t.optional)) to++;
    return to;
  },
  onwardRaw(gi) {
    const far = this.maxReach();
    if (gi >= far) return gi + 1;
    // Running ahead for a waypoint can leave stops behind that still come first: a zone you have never been in, or a
    // return to town (the log cannot tell it from your first visit, so only its ticks count).
    const again = (z, i) => this.flat.slice(0, i).some((x) => this.norm(x.name) === this.norm(z.name));
    // "Teleport back to town" is only ever suggested from the log, never proven: being in town already means you left, so it
    // must not keep sending you back to the zone you finished
    const leave = new Set(this.enterIdx.filter((h) => h.after).map((h) => h.id));
    const left = (t) => !t.optional && !t.at && !this.done[t.id] && !leave.has(t.id);
    const skipped = this.flat.findIndex((z, i) => i > gi && i < far && !z.unlogged && (!this.visited['z:' + z.id] || again(z, i)) && z.tasks.some(left));
    if (skipped >= 0) return skipped;
    const unfinished = !this.zoneStatus(far).complete && this.flat[far].tasks.some(left);
    return unfinished ? far : far + 1;
  },
  // Errands: steps that follow from a zone but are done back in town (route.json "at": the town's id), like giving Zarka
  // the Flame Ruby after the Titan Grotto. The town lists one once the steps before it in its own zone are done.
  errands(gi) {
    // a town the route lists twice (Kingsmarch, then Kingsmarch — Hideout) is one place: an errand for either shows in both
    const here = this.norm(this.flat[gi]?.name), towns = new Set(this.flat.filter((z) => this.norm(z.name) === here).map((z) => z.id));
    return this.flat.slice(gi + 1, this.maxReach() + 1)
      .flatMap((z) => z.tasks.filter((t, i) => towns.has(t.at) && z.tasks.slice(0, i).every((x) => x.at || x.optional || this.done[x.id] || this.hint[x.id] // a suggested one is as good as done here
        || /^Teleport back to town$/i.test(x.text)))); // and in town, you are back in town
  },
  // ── "Before you leave" checklist (setting "leaveList"): when the log moves you on, list what you might have missed in the
  // zone(s) you just left (pickups and bosses that aren't ticked) so you can tick what you did do, or go back for the rest.
  // a note is a hint where to look (👀); one that starts with a bold label (Location: …) is a little fact sheet and needs no icon
  nearIcon(t) { return String(t.near).startsWith('{b:') ? '' : '👀 '; },
  leaveItems(gi) { return this.flat[gi].tasks.filter((t) => this.isPower(t) || t.boss); },
  openLeave(from, to) {
    if (!store.get('leaveList', false)) return;
    let added = false;
    for (let g = from; g < to; g++) {
      if (this.leaveShown.has(g)) continue; // each zone is only offered once (portals back and forth don't repeat it)
      this.leaveShown.add(g);
      if (this.leaveItems(g).some((t) => !this.done[t.id]) && !this.leaveGis.includes(g)) { this.leaveGis.push(g); added = true; }
    }
    if (added) this.drawLeave();
  },
  drawLeave() {
    const box = $('#leaveBox'), gis = this.leaveGis;
    if (!gis.length) { box.classList.add('hidden'); return; }
    const best = (t) => Math.min(9, ...(t.rewards || []).map((r) => this.KIND_ORDER[r.kind] ?? 9));
    const row = (t) => `<li data-id="${esc(t.id)}" class="${t.optional ? 'opt' : ''} ${this.done[t.id] ? 'done' : ''} ${this.hint[t.id] && !this.done[t.id] ? 'hint' : ''}">
        <span class="rw">${(t.rewards || []).map((r) => `<span class="${esc(r.kind || '')}">${this.markup(r.text)}</span>`).join('')}</span>
        <span class="t">${this.pillHtml(t)}${this.markup(t.text)}</span>
        ${this.worthHtml(t)}
        ${this.hint[t.id] && !this.done[t.id] ? '<span class="seen" style="grid-column:2">✔ Detected as potentially done: tick it to confirm</span>' : ''}
      </li>`;
    const sorted = (gi) => this.leaveItems(gi).slice().sort((a, b) => (a.optional ? 1 : 0) - (b.optional ? 1 : 0) || best(a) - best(b));
    const left = gis.reduce((n, g) => n + this.leaveItems(g).filter((t) => !this.done[t.id]).length, 0);
    const hinted = gis.flatMap((g) => this.leaveItems(g)).filter((t) => this.hint[t.id] && !this.done[t.id]);
    box.innerHTML = `<div class="between row" style="margin:0"><h4>Before you move on: anything missed?</h4><button id="lvX" title="Close" style="background:transparent;border:none;color:var(--muted)">✕</button></div>
      <div class="muted small">Tick what you did get. Whatever stays unticked can still be picked up: the previous area is a waypoint away.</div>
      ${gis.map((g) => `<div class="lz">${esc(this.flat[g].name)}</div><ul class="blist">${sorted(g).map(row).join('')}</ul>`).join('')}
      <div class="lbtns">${hinted.length ? `<button id="lvHints">Tick the ${hinted.length} detected</button>` : ''}<button id="lvDone">${left ? 'Close' : '✓ All done, close'}</button></div>`;
    box.classList.remove('hidden');
    const close = () => { this.leaveGis = []; box.classList.add('hidden'); };
    $('#lvX').onclick = close; $('#lvDone').onclick = close;
    const lh = $('#lvHints'); if (lh) lh.onclick = () => { hinted.forEach((t) => this.toggleDone(t.id)); this.refreshAfterLeave(); };
    $$('#leaveBox li[data-id]').forEach((el) => (el.onclick = () => { this.tap(el.dataset.id); this.refreshAfterLeave(); }));
    $$('#leaveBox li.hint').forEach((el) => (el.oncontextmenu = (e) => { e.preventDefault(); this.dismissHint(el.dataset.id); this.drawLeave(); }));
  },
  refreshAfterLeave() { this.render(); this.drawLeave(); },
  // What we actually know about a zone. Only YOUR ticks (or a suggestion you confirm) count as picked up:
  //   done   = every step here that is not optional is ticked
  //   missed = you have moved past it, but a permanent buff here is not ticked
  //   passed = you have moved past it; nothing is confirmed (the game log only tells us where you went)
  //   cur / ahead = you are here / not visited yet
  // The furthest zone you have been in: going back to town does not undo having passed the zones in between.
  // "Passed" and "missed" are measured from here, not from the current zone. Raised by moving on and by the log scan.
  maxReach() { return Math.max(this.reach || 0, this.cur); },
  zoneStatus(gi) {
    const z = this.flat[gi], power = z.tasks.filter((t) => this.isPower(t)), ticked = power.filter((t) => this.done[t.id]).length;
    const permLeft = power.filter((t) => !this.done[t.id] && this.mainPerms(t).length);
    // recommended = pickups not marked optional in the route data; optional = the rest
    const count = (list) => ({ d: list.filter((t) => this.done[t.id]).length, n: list.length });
    const rec = count(power.filter((t) => !t.optional)), opt = count(power.filter((t) => t.optional));
    // a zone is complete when every step that is not optional is ticked (one with only optional steps: when all of them are)
    const must = z.tasks.filter((t) => !t.optional), complete = must.length ? must.every((t) => this.done[t.id]) : z.tasks.length > 0 && z.tasks.every((t) => this.done[t.id]);
    const state = gi === this.cur ? 'cur' : complete ? 'done' : gi <= this.maxReach() ? (permLeft.length ? 'missed' : 'passed') : 'ahead';
    return { state, complete, n: power.length, ticked, permLeft, rec, opt };
  },
  // text inside a map circle: ✓ when everything is done, otherwise recommended done/total (and optional below it);
  // zones with nothing to pick up show their number
  nodeText(gi, i, x, y) {
    const s = this.zoneStatus(gi);
    if (s.complete) return `<text class="num" x="${x}" y="${y}">✓</text>`;
    if (!s.n) return `<text class="num" x="${x}" y="${y}">${i + 1}</text>`;
    const r = s.rec.n ? `${s.rec.d}/${s.rec.n}` : '', o = s.opt.n ? `${s.opt.d}/${s.opt.n}` : '';
    if (r && o) return `<text class="cnt rec" x="${x}" y="${y - 4}">${r}</text><text class="cnt opt" x="${x}" y="${y + 7}">${o}</text>`;
    return `<text class="cnt ${r ? 'rec' : 'opt'}" x="${x}" y="${y}">${r || o}</text>`;
  },
  // a line under the zone name, only when a permanent buff was left behind (the map and the step list show the rest)
  statusHtml(gi) {
    const st = this.zoneStatus(gi);
    const txt = st.state === 'missed' ? `⚠ Passed, not ticked: ${st.permLeft.map((t) => this.mainPerms(t)[0].text).join(', ')}` : '';
    return `<div class="zst ${st.state}" title="Passed = the game log shows you moved on. Only steps you tick count as picked up.">${esc(txt)}</div>`;
  },
  // optional steps say whether the detour pays off (route.json: "worth" and "why")
  worthHtml(t) {
    if (t.worth === undefined) return '';
    return `<span class="worth ${t.worth ? 'yes' : 'skip'}"><b>${t.worth ? 'Worth it' : 'Safe to skip'}</b>${esc(t.why || '')}</span>`;
  },
  // "town" in a step is shown by its name: the town of that act
  named(s, act) {
    const town = this.flat.find((z) => z.act === act && (z.tags || []).includes('town'))?.name;
    return town ? String(s).replace(/\b(in|to|or) town\b/gi, `$1 {loc:${town}}`).replace(/^Town(?= →)/, `{loc:${town}}`) : String(s);
  },
  markup(s, act = this.view) {
    s = this.named(s, act);
    // b: a term being explained; click: easy to miss, must be clicked; res: a resistance, "{res:fire 40–50%}", with its icon
    // dmg: a damage type, "{dmg:physical}", shown as its icon and the word; hl: a keyword in a text, in bold gold
    return esc(s).replace(/\{(npc|boss|loc|item|click|b|res|dmg|phase|hl):([^}]+)\}/g, (_m, k, v) => {
      if (k === 'dmg') { const n = v.trim().toLowerCase(); return `<span class="res dmg" title="${n.charAt(0).toUpperCase() + n.slice(1)} damage">${RES_ICONS[n] || ''}${n}</span>`; }
      if (k !== 'res') return `<span class="${k}">${v}</span>`;
      const [name, ...rest] = v.trim().split(' '), icon = RES_ICONS[name.toLowerCase()] || '';
      // the icon says which element, so only the number is written (the name shows when you hover)
      return `<span class="res" title="${name.charAt(0).toUpperCase() + name.slice(1)} resistance">${icon}${rest.join(' ')}</span>`;
    }).replace(/(Recommended|Boss) Resistances:/g, '<b>$1 Resistances:</b>'); // the labels of those lines are in bold
  },
  render() {
    // the step you scrolled to has been ticked since, by the log for instance: move on (moveOn renders again)
    const seen = this.peek;
    if (Compact.on && seen?.open && this.done[seen.id]) { this.peek = null; this.moveOn(seen); return; }
    const acts = this.acts;
    const here = this.flat[this.cur]?.act; // pulses, so you can find your way back after looking at another act
    $('#actPills').innerHTML = acts.map((a, i) => `<button data-a="${i}" class="${i === this.view && !this.showBuffs ? 'on' : ''}${i === here ? ' here' : ''}"${i === here ? ' title="Your character is in this act"' : ''}>${esc(a.label)}</button>`).join('')
      + `<button id="buffsBtn" class="${this.showBuffs ? 'on' : ''}" title="All permanent buffs of the campaign">${BUFF_ICON} Buffs</button>`;
    $$('#actPills button[data-a]').forEach((b) => (b.onclick = () => { this.showBuffs = false; this.view = +b.dataset.a; this.sel = null; this.render(); }));
    $('#buffsBtn').onclick = () => { this.showBuffs = !this.showBuffs; this.render(); };
    $('#tab-campaign').classList.toggle('buffs-on', this.showBuffs);
    if (this.showBuffs) this.drawBuffs();
    this.drawMap();
    const act = this.acts[this.view], empty = !this.showBuffs && !!act && !act.zones.length;
    $('#tab-campaign').classList.toggle('noact', empty);
    $('#actEmpty').innerHTML = empty ? `<h4>${esc(act.label)} · ${esc(act.title || '')}</h4>${(act.about || []).map((p) => `<p>${this.markup(p)}</p>`).join('')}` : '';
    const showIdx = empty ? this.cur : this.sel ?? (this.flat[this.cur].act === this.view ? this.cur : this.flat.findIndex((z) => z.act === this.view));
    this.showZone(showIdx);
  },
  // how many zones fit side by side without shrinking them (0 width = the tab is hidden: assume the normal layout)
  mapColsFor() {
    const w = $('#map').parentElement?.offsetWidth || 0;
    return !w || w >= 476 ? 4 : w >= 364 ? 3 : 2; // the drawing's width for 4 or 3 columns, plus the box around it
  },
  // in a scrolling map, bring the current zone into view when you move or resize the window
  // (not on every redraw, so your own scrolling stays)
  mapKeyNow() { return `${this.view}:${this.cur}:${this.mapCols}:${$('#map').parentElement?.clientHeight}`; },
  centerMap(i, pos, W, H) {
    const svg = $('#map'), box = svg.parentElement, key = this.mapKeyNow();
    if (!box || !svg.clientWidth || key === this.mapKey) return;
    this.mapKey = key;
    box.scrollTop = i < 0 ? 0 : pos[i].y * Math.min(svg.clientWidth / W, svg.clientHeight / H) - box.clientHeight / 2;
  },
  // a zone name under its circle, broken between words into lines that fit the space between two zones
  wrapName(name, max = 16) {
    const lines = [];
    for (const w of String(name).split(/\s+/)) {
      if (lines.length && `${lines[lines.length - 1]} ${w}`.length <= max) lines[lines.length - 1] += ' ' + w;
      else lines.push(w);
    }
    return lines;
  },
  drawMap() {
    const svg = $('#map');
    const zones = this.flat.map((z, gi) => ({ ...z, gi })).filter((z) => z.act === this.view);
    // Zones are never drawn smaller than their size here. A narrow window gets fewer columns, which makes the map taller,
    // and when it does not fit its box the box scrolls.
    const cols = this.mapColsFor(), padX = 62, padY = 34, rowH = 82, colW = 112;
    const W = padX * 2 + (cols - 1) * colW;
    const rows = Math.ceil(zones.length / cols);
    const H = padY * 2 + (rows - 1) * rowH + 18;
    this.mapCols = cols;
    svg.parentElement.classList.toggle('narrow', cols < 4);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.style.minWidth = W + 'px'; svg.style.minHeight = H + 'px'; // these win over the height cap in the stylesheet
    // serpentine layout: row 0 left→right, row 1 right→left, …
    const pos = zones.map((_, i) => {
      const r = Math.floor(i / cols), c = i % cols, cc = r % 2 ? cols - 1 - c : c;
      return { x: padX + cc * colW, y: padY + r * rowH };
    });
    // the stone of the Fantasy look's waypoint nodes (fantasy.css)
    let out = `<defs><linearGradient id="wpStone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#aaa493"/><stop offset=".55" stop-color="#6c675b"/><stop offset="1" stop-color="#3f3b34"/></linearGradient></defs>`;
    for (let i = 0; i < zones.length - 1; i++) {
      const a = pos[i], b = pos[i + 1];
      const d = a.y === b.y ? `M${a.x},${a.y} L${b.x},${b.y}` : `M${a.x},${a.y} C${a.x + (a.x > W / 2 ? 46 : -46)},${a.y} ${b.x + (b.x > W / 2 ? 46 : -46)},${b.y} ${b.x},${b.y}`;
      out += `<path class="edge ${zones[i + 1].gi <= this.maxReach() ? 'passed' : ''}" d="${d}"/>`;
    }
    zones.forEach((z, i) => {
      const { x, y } = pos[i], tags = z.tags || [];
      const town = tags.includes('town');
      const pw = this.zonePower(z);
      const zs = this.zoneStatus(z.gi), st = zs.state;
      const recDone = zs.rec.n > 0 && zs.rec.d === zs.rec.n && !zs.complete; // everything recommended is ticked, optional ones remain
      // "missed" only adds a badge; the circle itself looks like any other passed zone
      const cls = ['node', town ? 'town' : '', pw === 'perm' ? 'perm' : '', st === 'missed' ? 'passed missed' : st, z.gi === this.sel ? 'sel' : '', z.tasks.some((t) => this.hint[t.id] && !this.done[t.id]) ? 'hint' : '', recDone ? 'recdone' : '', zs.complete ? 'complete' : ''].join(' ');
      // towns are drawn as a little house: walls with a pointed roof
      const shape = town ? `<path class="body" d="M${x - 14},${y + 14} V${y - 3} L${x},${y - 17} L${x + 14},${y - 3} V${y + 14} Z"/>` : `<circle class="body" cx="${x}" cy="${y}" r="15"/>`;
      // the filigree is etched into the stone: a groove running round the slab, small rings (with a dot) in the lobes, a fine house outline for a town;
      // drawn twice, a dark groove and a light edge a hair below it, so it reads as carved
      const groove = town ? `<path d="M${x - 16.4},${y + 15} V${y - 3.2} L${x},${y - 19.2} L${x + 16.4},${y - 3.2} V${y + 15} Z"/>` : `<circle cx="${x}" cy="${y}" r="15.4"/>${[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => `<circle cx="${x + sx * 12.2}" cy="${y + sy * 12.2}" r="2.9"/><circle class="dot" cx="${x + sx * 12.2}" cy="${y + sy * 12.2}" r=".9"/>`).join('')}`;
      const orn = `<g class="orn"><g class="hi" transform="translate(.5 .7)">${groove}</g><g class="lo">${groove}</g></g>`;
      const label = z.name.replace(/\s*\((.*?)\)/, ' ·$1').replace(/\s*—.*$/, '').replace(/^The /, '');
      const lines = this.wrapName(label).map((l, n) => `<tspan x="${x}" dy="${n ? 11 : 0}">${esc(l)}</tspan>`).join('');
      out += `<g class="${cls}" data-gi="${z.gi}">
        ${z.gi === this.cur ? `<circle class="pulse" cx="${x}" cy="${y}" r="15"/>` : ''}
        <circle class="ring" cx="${x}" cy="${y}" r="20"/>
        ${town ? `<g class="rim"><path d="M${x - 19},${y + 17} V${y - 4} L${x},${y - 22} L${x + 19},${y - 4} V${y + 17} Z"/><rect x="${x - 2.4}" y="${y - 24.4}" width="4.8" height="4.8" transform="rotate(45 ${x} ${y - 22})"/></g>` : `<g class="rim"><circle cx="${x}" cy="${y}" r="17"/><circle cx="${x - 12}" cy="${y - 12}" r="5.4"/><circle cx="${x + 12}" cy="${y - 12}" r="5.4"/><circle cx="${x - 12}" cy="${y + 12}" r="5.4"/><circle cx="${x + 12}" cy="${y + 12}" r="5.4"/><rect x="${x - 2.4}" y="${y - 19.4}" width="4.8" height="4.8" transform="rotate(45 ${x} ${y - 17})"/><rect x="${x - 2.4}" y="${y + 14.6}" width="4.8" height="4.8" transform="rotate(45 ${x} ${y + 17})"/></g>`}
        ${orn}
        ${shape}
        ${town ? '' : `<circle class="inner" cx="${x}" cy="${y}" r="11.6"/>`}
        ${this.nodeText(z.gi, i, x, town ? y + 3 : y)}
        ${st === 'missed' ? `<g class="miss"><circle cx="${x - 13}" cy="${y + 13}" r="6.5"/><text x="${x - 13}" y="${y + 13.5}">!</text></g>` : ''}
        ${tags.includes('waypoint') ? `<text class="wp" x="${x + 15}" y="${y - 13}">WP</text>` : ''}
        ${Guide.get(z.name)?.great ? `<text class="bolt" x="${x + 16}" y="${y + 9}">⚡</text>` : ''}
        ${pw === 'perm' ? `<path class="star" transform="translate(${x - 22} ${y - 24})" d="M1.2 5.2 6 .4l4.8 4.8-1.5 1.5L6 3.4 2.7 6.7ZM1.2 10 6 5.2 10.8 10 9.3 11.5 6 8.2 2.7 11.5Z"/>` : pw === 'loot' ? `<text class="loot" x="${x - 15}" y="${y - 12}">◆</text>` : ''}
        <text class="label" x="${x}" y="${y + 29}">${lines}</text>
        <title>${esc(z.name)}${z.level ? ' — lvl ' + esc(z.level) : ''}</title>
      </g>`;
    });
    svg.innerHTML = out;
    this.centerMap(zones.findIndex((z) => z.gi === this.cur), pos, W, H);
    $$('#map .node').forEach((g) => (g.onclick = (e) => {
      const gi = +g.dataset.gi;
      if (e.detail === 2) { this.go(gi); return; } // double-click = set as current
      this.sel = gi === this.cur ? null : gi; this.drawMap(); this.showZone(gi);
    }));
  },
  // power-ups = steps that give something that makes the character stronger
  KIND_ORDER: { perm: 0, gem: 1, item: 2, currency: 3, unlock: 4 },
  isPower(t) { return (t.rewards || []).length > 0; },
  zonePower(z) {
    const kinds = new Set(); z.tasks.forEach((t) => (t.rewards || []).forEach((r) => kinds.add(r.kind)));
    return kinds.has('perm') ? 'perm' : kinds.size ? 'loot' : '';
  },
  // permanent-buff rewards of a step, without the "(alt)" alternatives
  mainPerms(t) { return (t.rewards || []).filter((r) => r.kind === 'perm' && !/\(alt\)/.test(r.text)); },
  // "+10% Cold Res" style rewards are added up ("+20% Cold Res"); anything else is listed as it is
  sumPerms(rewards) { return this.permChips(rewards).map((c) => c.text); },
  // the same, with progress: rewards may carry done:true; a chip is 'done' when all of it is obtained, 'part' when some is ("+10/20% Cold Res")
  permChips(rewards) {
    const sums = new Map(), other = new Map();
    for (const r of rewards) {
      const m = r.text.match(/^\+(\d+)(%?) (.+?)(?: \(.*\))?$/);
      if (m) { const k = m[2] + '|' + m[3], e = sums.get(k) || { v: 0, got: 0 }; e.v += +m[1]; if (r.done) e.got += +m[1]; sums.set(k, e); }
      else { const e = other.get(r.text) || { n: 0, got: 0 }; e.n++; if (r.done) e.got++; other.set(r.text, e); }
    }
    const rank = (k) => (/Skill Points/.test(k) ? 0 : /Spirit/.test(k) ? 1 : /Life/.test(k) ? 2 : 3);
    const state = (got, all) => (!got ? '' : got === all ? 'done' : 'part');
    return [...sums].sort((a, b) => rank(a[0]) - rank(b[0])).map(([k, e]) => {
      const [pct, label] = k.split('|'), s = state(e.got, e.v);
      return { text: s === 'part' ? `+${e.got}/${e.v}${pct} ${label}` : `+${e.v}${pct} ${label}`, state: s };
    }).concat([...other].map(([text, e]) => ({ text, state: state(e.got, e.n) })));
  },
  // compact mode's top line: how many of this act's permanent buffs you have, e.g. the up chevrons and "3/7" (the full window shows them under the map)
  buffPill(ai) {
    const all = this.permList(), ps = all.filter((p) => p.z.act === ai), got = (p) => !!this.done[p.t.id], n = ps.filter(got).length, el = $('#buffPill');
    // passed on the way (the guide has moved beyond that zone) and not ticked: the player may have missed it
    const gone = (p) => !got(p) && !this.hint[p.t.id] && p.gi !== this.cur && p.gi <= this.maxReach();
    const missed = ps.filter(gone), before = all.filter((p) => p.z.act < ai && gone(p)).length;
    el.classList.toggle('hidden', !ps.length);
    el.classList.toggle('full', !!ps.length && n === ps.length);
    el.classList.toggle('warn', missed.length > 0);
    el.innerHTML = `${BUFF_ICON}<span>${n}/${ps.length}</span>`;
    const label = esc(this.acts[ai]?.label || 'this act');
    $('#buffTip').innerHTML = `<b>${BUFF_ICON} Permanent buffs in ${label}</b>
      <p>Rewards you keep for good (passive points, Spirit, resistances). <b>${n} of ${ps.length}</b> collected in this act.</p>
      ${missed.length
        ? `<p class="warn">⚠ You may have missed:</p><ul>${missed.map((p) => `<li>${p.main.map((r) => this.markup(r.text)).join(', ')} <span class="zn">${esc(p.z.name)}</span></li>`).join('')}</ul>`
        : '<p class="good">✓ Nothing missed so far</p>'}
      ${before ? `<p class="warn">Plus ${before} missed in earlier acts (see the ${BUFF_ICON} Buffs tab).</p>` : ''}
      <p class="go">Click to open the ${BUFF_ICON} Buffs tab.</p>`;
  },
  // act header: total of all permanent buffs in the act
  actSummary(ai) {
    this.buffPill(ai);
    const chips = this.permChips(this.acts[ai].zones.flatMap((z) => z.tasks.flatMap((t) => this.mainPerms(t).map((r) => ({ ...r, done: !!this.done[t.id] })))));
    // when each buff was crossed off, to play that once (what was already obtained when first shown does not animate)
    const seen = (this.permGot ||= {}), first = !seen[ai], got = (seen[ai] ||= {});
    const chip = (c) => {
      if (c.state !== 'done') { delete got[c.text]; return `<span class="perm ${c.state}"${c.state ? ' title="Partly obtained"' : ''}>${esc(c.text)}</span>`; }
      got[c.text] ??= first ? 0 : Date.now();
      const age = Date.now() - got[c.text], just = age < 1500; // a redraw half-way carries on where the animation was
      return `<span class="perm done${just ? ' just' : ''}"${just ? ` style="--t:${-age / 1000}s"` : ''} aria-label="Obtained: ${esc(c.text)}"><i>✓</i><span class="full"><span class="strike">${esc(c.text)}</span></span></span>`;
    };
    if (!chips.length) return '';
    // obtained ones come first, kept together after the label: one can widen on hover without moving out from under the mouse
    const lbl = `<span class="lbl">Buffs in act:</span>`;
    const done = chips.filter((c) => c.state === 'done').map(chip).join(''), todo = chips.filter((c) => c.state !== 'done').map(chip).join('');
    return done ? `<span class="got">${lbl}${done}</span>${todo}` : lbl + todo;
  },
  // every step that gives a permanent buff, in route order
  permList() {
    const out = [];
    this.flat.forEach((z, gi) => z.tasks.forEach((t) => {
      const main = this.mainPerms(t);
      if (main.length) out.push({ gi, z, t, main, alt: (t.rewards || []).filter((r) => r.kind === 'perm' && /\(alt\)/.test(r.text)) });
    }));
    return out;
  },
  // "Buffs" view (chevron icon): every permanent buff of the whole campaign, one card per act; tick them off as you get them.
  // A collected buff shrinks to one green line. An act with everything collected folds away.
  drawBuffs() {
    const list = this.permList(), isGot = (p) => !!this.done[p.t.id];
    const got = list.filter(isGot), left = list.filter((p) => !isGot(p));
    const totals = (label, items, cls) => (items.length ? `<div class="bgroup ${cls}"><span class="lbl">${label}</span>${this.sumPerms(items.flatMap((p) => p.main)).map((c) => `<span class="perm">${esc(c)}</span>`).join('')}</div>` : '');
    const row = (p) => {
      const done = isGot(p), hint = !done && this.hint[p.t.id];
      const missed = !done && p.gi !== this.cur && p.gi <= this.maxReach();
      const cls = [done ? 'done' : '', missed ? 'missed' : '', hint ? 'hint' : '', done && this.auto[p.t.id] ? 'auto' : ''].join(' ');
      const zone = `<a href="#" class="zl" data-gi="${p.gi}" title="Show this zone">${esc(p.z.name)} ↗</a>`;
      const rewards = p.main.map((r) => `<span class="perm">${this.markup(r.text)}</span>`).join('');
      if (done) return `<li data-id="${esc(p.t.id)}" class="${cls}" title="Collected. Click to untick."><span class="rw">${rewards}${zone}</span></li>`;
      return `<li data-id="${esc(p.t.id)}" class="${cls}" title="Click once you have it">
        <span class="rw">${rewards}${p.alt.map((r) => `<span class="alt">or ${this.markup(r.text.replace(/\s*\(alt\)/, ''))}</span>`).join('')}</span>
        <span class="t">${this.markup(p.t.text, p.z.act)} ${zone}</span>
        ${hint ? '<span class="seen">✔ Detected as potentially done: click to tick, right-click to dismiss</span>' : missed ? '<span class="gone">You have passed this zone. Tick it if you got it.</span>' : ''}
      </li>`;
    };
    const card = (a, ai) => {
      const ps = list.filter((p) => p.z.act === ai); if (!ps.length) return '';
      const n = ps.filter(isGot).length, complete = n === ps.length;
      // your own opening or closing holds until the act becomes complete (or stops being so)
      const mine = this.buffFold[ai], open = mine && mine.complete === complete ? mine.open : !complete;
      return `<details class="checkcard foldcard bact${complete ? ' complete' : ''}" data-a="${ai}"${open ? ' open' : ''}>
        <summary><span class="hd"><b>${esc(a.label)}</b></span><span class="st">${complete ? `✓ All ${n} collected` : `${n} of ${ps.length} collected`}</span></summary>
        <ol class="blist">${ps.map(row).join('')}</ol>
      </details>`;
    };
    $('#buffs').innerHTML = `
      <div class="bsum"><b>${got.length} of ${list.length}</b> Permanent Buffs Collected${left.length ? '' : ' 🎉'}</div>
      <div class="bbar"><i style="width:${list.length ? (100 * got.length) / list.length : 0}%"></i></div>
      ${totals('Still to get', left, 'togo')}${totals('✓ Collected', got, 'have')}
      ${this.acts.map(card).join('')}`;
    $$('#buffs details.bact').forEach((d) => (d.ontoggle = () => { this.buffFold[d.dataset.a] = { open: d.open, complete: d.classList.contains('complete') }; }));
    $$('#buffs li[data-id]').forEach((el) => (el.onclick = (e) => {
      const zl = e.target.closest('.zl');
      if (zl) { e.preventDefault(); this.showBuffs = false; this.sel = +zl.dataset.gi; this.view = this.flat[this.sel].act; this.render(); return; }
      this.toggleDone(el.dataset.id); this.drawBuffs(); this.drawMap();
      if (this.lastInferred) this.render();
    }));
    $$('#buffs li.hint').forEach((el) => (el.oncontextmenu = (e) => { e.preventDefault(); this.dismissHint(el.dataset.id); }));
  },
  // reward / area pictures, in data/wiki: from poe2wiki.net (CC BY-NC 3.0) unless "credit" and "url" say otherwise.
  // "crop": for a tall picture, how far down (0-100 %) the part the small version shows is (the full one opens on click)
  picUrl(f) { return 'p4data://wiki/' + encodeURIComponent(f); },
  picHtml(img) { return `<span class="pic${img.icon ? ' ico' : ''}" data-f="${esc(img.file)}" data-cap="${esc(img.cap || '')}" data-src="${esc(img.page || '')}" data-credit="${esc(img.credit || '')}" data-url="${esc(img.url || '')}"><img src="${this.picUrl(img.file)}" alt="" loading="lazy"${img.crop ? ` style="object-fit:cover;object-position:50% ${+img.crop}%"` : ''}><em>${esc(img.label || img.cap || '')}</em></span>`; },
  // Inside a map (an endgame character): the route's steps are for somewhere else. The area is all there is to say.
  mapNow() {
    const a = Xp.area;
    if (!a || !/^Map|Endgame/i.test(String(a.id)) || !this.campaignDone()) return null; // the endgame's story zones (the Conquerors' villages) are not on the route either: played like a map, not as the last route stop
    if (this.flat.some((z) => this.acts[z.act].endless && this.norm(z.name) === this.inZone)) return null; // the quest's own zones keep their steps
    return a;
  },
  mapCard() {
    if (MapRun.isFolded()) return ''; // marked done a few seconds ago: the card has folded away (the numbers stay in the line below and in History)
    const a = this.mapNow(), L = Xp.manual.char || Xp.char?.level;
    const m = L && a.level ? Xp.mult(L, a.level) : 1, r = MapRun.run, d = r?.id === a.id ? r.deaths : 0;
    const xp = L && a.level && m < 0.999 ? `<span class="gs ${Xp.color(m)}" title="Area ${a.level} against your level ${L}">XP ${Math.round(m * 100)}%</span>` : '';
    const off = MapRun.plain(a.id) ? MapRun.off() : 0, tier = a.level >= 65 && a.level <= 80 ? `<span class="tierfix" data-tierfix title="The game log says area level ${a.level}. Your waystones have been one tier below that map level plus 64 (a Tier 6 waystone opened level 71), so this is Tier ${a.level - 64 - off}${off === 1 ? '' : ` (${off} level${off === 1 ? '' : 's'} taken off the log's level)`}. If a map is not that tier, click here to change it by one level (0 to 3). It applies to the next maps too.">Tier ${a.level - 64 - off}${off === 1 ? '' : ' · −' + off}</span>` : `<span>Area ${a.level}</span>`;
    const pv = MapRun.avgFor(a.id);
    const fav = MapRun.isFav(a.id), dis = MapRun.isDis(a.id);
    return `<div class="nx mapnow${fav ? ' fav' : ''}${dis ? ' dis' : ''}"><span class="lml mname${fav ? ' favl' : ''}${dis ? ' disl' : ''}" title="${fav ? 'A map you like' : dis ? 'A map you dislike' : 'The map you are in'}">${esc(a.name || 'Map')}${a.level ? `<small> lvl ${a.level}</small>` : ''}</span><span class="mclock ${MapRun.paceClass(a.id)}" id="mapClock" title="${pv ? 'Your average for this map: ' + MapRun.f(pv.avg) + ' (from ' + pv.n + ' runs). The clock turns amber when you are past it, red at one and a half times. ' : ''}Time on this map, including trips to the hideout and back">⏱ ${MapRun.fmt()}</span>${tier}${d ? `<span class="mdeath" title="Times you died in this map">💀 ${d} ${d > 1 ? 'deaths' : 'death'}</span>` : ''}${xp}<span class="mbtns">${MapRun.favBtn(a.id)}${MapRun.doneChip(r)}${MapRun.btns(r, false)}</span></div>`;
  },
  showZone(gi) {
    const z = this.flat[gi]; if (!z) return;
    const isCur = gi === this.cur;
    if (isCur && !(Compact.on && this.peek) && this.mapNow()) { // in a map: no steps, no route; just where you are
      $('#actSum').innerHTML = '';
      $('#nowTitle').classList.add('hidden'); $('#nowTitle').innerHTML = ''; // the map card below says the name and level
      $('#nextStep').innerHTML = this.mapCard();
      for (const id of ['route', 'zoneNotes', 'zoneGuide']) $('#' + id).innerHTML = '';
      $('#routeBox').classList.add('hidden');
      Fight.draw(); Tips.show(gi, null); Setup.draw(); Wayfinding.draw();
      return;
    }
    $('#actSum').innerHTML = this.actSummary(z.act);
    // moved by hand (hotkey, arrows) away from where the game last saw you: offer the way back instead of "you are here"
    const game = isCur && this.real != null && this.real !== this.cur ? this.flat[this.real] : null;
    $('#nowTitle').classList.toggle('hidden', isCur && !game && /hideout/i.test(String(Xp.area?.id || '') + ' ' + (Xp.area?.name || '')));
    $('#nowTitle').innerHTML = `${esc(z.name)}${z.level ? `<span class="lv">lvl ${esc(z.level)}</span>` : ''}${game ? `<a href="#" id="backHere" class="setcur" title="The game log says you are in ${esc(game.name)}">↩ back to ${esc(game.name)}</a>` : isCur ? '<span class="here">YOU ARE HERE</span>' : `<a href="#" id="backCur" class="setcur" title="Back to the zone you are in">↩ back to ${esc(this.flat[this.cur].name)}</a><a href="#" id="setCur" class="setcur" title="Mark this as the zone you are in">set as current</a>`}<div class="zlv">${Guide.line(z.name, Xp.manual.char || Xp.char?.level)}</div>${this.statusHtml(gi)}`;
    // one list, in the order to do things: the zone's steps and a town's errands (those first, if you have come back)
    const route = z.tasks.concat(this.errands(gi)); // everything done in this town, in the order it came up: its own steps, then each later trip back
    const li = (t) => `
      <li data-id="${esc(t.id)}" class="${t.optional ? 'opt' : ''} ${t.optional && this.snoozed[t.id] && !this.done[t.id] ? 'snoozed' : ''} ${this.done[t.id] ? 'done' : ''} ${this.hint[t.id] && !this.done[t.id] ? 'hint' : ''} ${this.auto[t.id] && this.done[t.id] ? 'auto' : ''} ${t.finale ? 'finale' : ''}" ${this.auto[t.id] && this.done[t.id] ? 'title="Ticked automatically from the game log. Click to untick."' : ''}>
        ${t.finale ? finaleArt(t) : ''}
        ${t.optional || t.rewards?.length ? `<span class="rw">${t.optional ? '<span class="opttag" title="You can skip this one">Optional</span>' : ''}${t.optional && !this.done[t.id] ? (this.snoozed[t.id] ? '<button class="snz wake" title="Offer this step again">Snoozed · Wake</button>' : '<button class="snz" title="Not now: stop offering this optional step. It stays here, and you can wake it.">💤 Snooze</button>') : ''}${(t.rewards || []).map((r) => `<span class="${esc(r.kind || '')}">${this.markup(r.text)}</span>`).join('')}</span>` : ''}
        <span class="t">${this.pillHtml(t)}${this.markup(t.text)}${this.detection(t.id) === 'manual' ? `<span class="hand" title="The app can't detect this step. Click it once you have done it.">${TICK_ICON}tick it yourself</span>` : ''}</span>
        ${this.worthHtml(t)}
        ${this.hint[t.id] && !this.done[t.id] ? '<span class="seen">✔ Detected as potentially done: click to tick, right-click to dismiss</span>' : ''}
        ${[].concat(t.img || []).map((i) => this.picHtml(i)).join('')}
        ${t.near ? `<span class="tn">${this.nearIcon(t)}${this.markup(t.near)}</span>` : ''}
        ${Wayfinding.ways(t, z).map((w) => `<span class="tn">${w}</span>`).join('')}
        ${this.afterTips(t, z).map((x) => `<span class="tn">${x}</span>`).join('')}
      </li>`;
    // the route always ends with where to go next: its own last step if that names the next zone, otherwise an extra row
    const to = this.onwardFrom(gi), nx = this.flat[to], plain = (s) => String(s).toLowerCase().replace(/\{\w+:|\}/g, '').replace(/\bthe /g, '');
    const later = this.acts[z.act + 1];
    const onward = z.found ? '' // nobody knows the way through these yet
      : !nx ? (later ? `Next: <b>${esc(later.label)}</b>` : this.acts[z.act].endless ? '' : 'Campaign complete — off to the Atlas! 📍') // the EndGame never ends: "endless" in route.json
      : route.length && (to === gi + 1 || route[route.length - 1].at) && plain(route[route.length - 1].text).includes(plain(nx.name)) ? ''
        : `Next: <b>${esc(nx.name)}</b>${nx.act !== z.act ? ' — ' + esc(this.acts[nx.act].label) : ''}`;
    $('#route').innerHTML = route.map(li).join('') + (onward ? `<li class="onward"${nx ? ' title="Click to look at that zone"' : ''}><span class="t">${onward}</span></li>` : '');
    $('#zoneNotes').innerHTML = (z.travel ? [{ type: 'tip', text: 'Pathing: ' + z.travel }] : []).concat(z.notes || []).map((n) => `<div class="note ${esc(n.type)}">${this.noteHtml(n.text, z.act)}</div>`).join('');
    const tip = Guide.get(z.name)?.note; // the guide's level is under the zone name; its advice goes here
    $('#zoneGuide').innerHTML = tip ? `<div class="guide"><div class="gn">${esc(tip)}</div></div>` : '';
    const box = $('#routeBox');
    box.classList.toggle('hidden', !route.length && !onward && !(z.notes || []).length);
    box.open = store.get('stepsOpen', true) || route.some((t) => this.hint[t.id] && !this.done[t.id]); // open it if a step in there looks done
    box.ontoggle = () => store.set('stepsOpen', box.open);
    this.drawNext(gi);
    $$('#zonePic .pic, #route .pic').forEach((p) => (p.onclick = (e) => { e.stopPropagation(); openLightbox(p); }));
    StepCard.hide(); // the step it belonged to has been redrawn
    $$('#route li[data-id]').forEach((el) => { el.onmouseenter = () => StepCard.wait(el); el.onmouseleave = el.onmousedown = () => StepCard.hide(); });
    $$('#route li[data-id]').forEach((el) => (el.onclick = (e) => {
      const zz = e.target.closest('.snz');
      if (zz) { e.stopPropagation(); const sid = el.dataset.id; if (this.snoozed[sid]) this.wake(sid); else this.snooze(sid); return; }
      if (e.target.closest('a, .pic')) return;
      const id = el.dataset.id; this.tap(id); this.refreshPill(el, id);
      el.classList.toggle('done', !!this.done[id]); el.classList.remove('hint'); el.querySelector('.seen')?.remove(); this.drawMap(); $('#actSum').innerHTML = this.actSummary(z.act);
      if (this.lastInferred) this.render(); // other steps now look done too
      const zs = $('#nowTitle .zst'); if (zs) zs.outerHTML = this.statusHtml(gi);
      this.drawNext(gi);
    }));
    $$('#route li[data-id]').forEach((el) => (el.oncontextmenu = (e) => {
      const id = el.dataset.id;
      if (el.classList.contains('hint')) { e.preventDefault(); this.dismissHint(id); } // a suggestion: dismiss it
      else if (this.stepMap[id]?.count) { e.preventDefault(); this.untap(id); this.refreshPill(el, id); this.drawNext(gi); } // a counted step: one less
    }));
    const on = $('#route li.onward');
    if (on && nx) on.onclick = () => { this.sel = to === this.cur ? null : to; this.view = nx.act; this.render(); };
    const sc = $('#setCur'); if (sc) sc.onclick = (e) => { e.preventDefault(); this.go(gi); };
    const back = $('#backHere'); if (back) back.onclick = (e) => { e.preventDefault(); this.go(this.real, true, true); };
    const home = $('#backCur'); if (home) home.onclick = (e) => { e.preventDefault(); this.look(this.cur); };
  },
  // How the game log can tell that a step happened: 'tick' (it ticks itself), 'suggest' (it pulses, you confirm) or
  // 'manual' (the log has nothing for it, so only you can tick it).
  detection(id) {
    const is = (list, ok = () => true) => (list || []).some((x) => x.id === id && ok(x));
    if (is(this.areaIdx) || is(this.pointIdx) || is(this.reachIdx) || is(this.recvIdx) || is(this.sayIdx, (x) => x.sure) || is(this.enterIdx, (x) => x.exact)) return 'tick';
    if (is(this.sayIdx) || is(this.enterIdx) || is(this.talkIdx) || is(this.incIdx) || this.stepMap[id]?.trip) return 'suggest';
    return 'manual';
  },
  // A suggestion on a step the log cannot see can only have been derived from the route's "needs". Those are worked out
  // again at every start (here and in the log scan), so a rule that has since been corrected leaves nothing behind.
  dropDerivedHints() {
    for (const id of Object.keys(this.hint)) if (this.detection(id) === 'manual') delete this.hint[id];
    for (const h of this.talkIdx) if (this.hint[h.id] && (!h.after.every((id) => this.done[id]) || (h.via && this.maxReach() < h.stop))) delete this.hint[h.id]; // too early to be it
    for (const h of this.enterIdx) if (this.hint[h.id] && !this.didFirst(h)) delete this.hint[h.id]; // a trip to town before the zone was done
  },
  // the first step of this zone you have not ticked; optional ones last, and of those the ones worth doing first.
  // An optional step with "before" (it helps with that step, like a buff for a boss) keeps its place in the order, and
  // is no longer offered once that step is done.
  // a boss step with `deathsIn` (an area id) counts your deaths there: the arena is re-entered after each one
  onDeath() { const id = String(Xp.area?.id || ''), t = id && Object.values(this.stepMap).find((s) => s.deathsIn && id.startsWith(s.deathsIn)); if (t && !this.done[t.id]) { this.lost[t.id] = (this.lost[t.id] || 0) + 1; this.save(); this.render(); } },
  nextTask(gi) {
    const trip = gi === this.cur && this.sideTrip(gi);
    if (trip) return trip;
    const all = this.steps(gi), z = this.flat[gi];
    const open = all.filter((t) => !this.done[t.id] && !this.done[t.before] && !this.snoozed[t.id]);
    // "waits" in route.json: steps of another zone that must be done first (the arena opens only once both Enigma Chambers are done).
    // A step that waits, or follows one that does, is not offered yet; if that leaves nothing, the first thing still missing is.
    const waiting = (t, seen = {}) => !seen[t.id] && ((t.waits || []).some((w) => !this.done[w]) || (this.needs[t.id] || []).some((n) => { const p = all.find((x) => x.id === n); return p && !this.done[p.id] && waiting(p, { ...seen, [t.id]: 1 }); }));
    const ready = open.filter((t) => !waiting(t));
    const pick = ready.find((t) => !t.optional || t.before) || ready.find((t) => t.worth) || ready[0] || null;
    if (pick || !open.length) return pick;
    const missing = (id) => { if (this.done[id] || !this.stepMap[id]) return null; for (const n of this.needs[id] || []) { const m = n.startsWith('z:') ? null : missing(n); if (m) return m; } return id; };
    for (const t of open) for (const w of t.waits || []) {
      const id = missing(w), m = id && this.stepMap[id];
      if (m) { const zn = this.flat.find((x) => x.tasks.some((y) => y.id === id))?.name; return { ...m, text: `Still to do first${zn && !/^(go back|speak|place)/i.test(m.text) ? `, in {loc:${zn}}` : ''}: ${m.text}` }; }
    }
    return open.find((t) => !t.optional || t.before) || open.find((t) => t.worth) || open[0] || null;
  },
  // A stop's steps in the order to do them, with a town's errands. Back in a town you have been beyond, how far you have
  // got decides: what you came back for goes first, and of the town's own steps only the unfinished ones remain, without
  // its old "go to X" ones.
  steps(gi) {
    const z = this.flat[gi], own = z?.tasks || [], errands = this.errands(gi);
    if (!((z?.tags || []).includes('town') && this.maxReach() > gi)) return own.concat(errands);
    const leaving = /^(enter|ascend to|path towards the|exit to|teleport to|travel to|sail to|talk to \{npc:Makoru\} on the ship and sail to) \{loc:[^}]+\}( \([^)]*\))?$/i;
    return errands.concat(own.filter((t) => !this.done[t.id] && !leaving.test(t.text)));
  },
  // Marks, in the list of steps, the one you are on and how far you have got
  markSteps(gi) {
    const z = this.flat[gi], items = $$('#route li[data-id]'), next = this.nextTask(gi);
    items.forEach((el) => {
      el.classList.toggle('done', !!this.done[el.dataset.id]);
      el.classList.toggle('now', el.dataset.id === next?.id && !this.done[el.dataset.id]);
    });
    const finished = z.tasks.length > 0 && !next;
    $('#routeN').textContent = !items.length ? '' : finished ? '✓ all done' : `${items.filter((el) => this.done[el.dataset.id]).length} of ${items.length} done`;
    $('#routeBox').classList.toggle('finished', finished);
  },
  // The tips that come after a step. A boss step gets them as one block, "Fighting X:" in bold with a bullet per tip, the same
  // as the fight tips in wayfinding.json; any other step keeps its light bulb.
  afterTips(t, z) {
    const list = t.notesAfter || [];
    const boss = t.boss && /\{boss:([^}]+)\}/.exec(t.text);
    if (!list.length || !boss) return list.map((n) => `💡 ${this.markup(n.text, z.act)}`);
    return [`<b>Fighting ${esc(boss[1].split(',')[0].trim())}:</b>\n${list.map((n) => '• ' + this.markup(n.text, z.act)).join('\n')}`];
  },
  // A zone's tip: a leading "Pathing:" or "Fighting X:" is in bold
  noteHtml(text, act) {
    return this.markup(text, act).replace(/^((?:Pathing|Fighting [^:]+):)/, '<b>$1</b>');
  },
  // Compact mode, on hovering the step: its picture, how to spot it, and tips (a boss also gets the zone's warnings)
  moreHtml(t, z) {
    const pics = [].concat(t.img || []).map((i) => this.picHtml(i)).join('');
    const tips = [
      ...(z.travel && z.tasks[0]?.id === t.id ? [`<b>Pathing:</b> ${this.markup(z.travel, z.act)}`] : []),
      ...(t.near ? [`${this.nearIcon(t)}${this.markup(t.near, z.act)}`] : []),
      ...Wayfinding.ways(t, z),
      ...this.afterTips(t, z),
      ...(t.boss ? (z.notes || []).filter((n) => n.type === 'warning').map((n) => `⚠ ${this.markup(n.text, z.act)}`) : []),
    ].map((x) => `<span class="tn">${x}</span>`).join('');
    return pics || tips ? { hint: pics ? '📷 hover to see it' : '💡 hover for tips', html: `<span class="more">${tips}${pics}</span>` } : null;
  },
  // "what do I do now", in large type right under the zone name; a click ticks it, like in the lists below
  drawNext(gi) {
    const el = $('#nextStep'), z = this.flat[gi]; if (!el || !z) return;
    MapRun.drawLast();
    if (gi === this.cur && !(Compact.on && this.peek) && this.mapNow()) { el.innerHTML = this.mapCard(); return; }
    Fight.draw(); // ticking the boss closes its card
    this.markSteps(gi);
    const peek =Compact.on && this.peek?.gi === gi ? this.peek : null;
    const t = peek ? this.stepMap[peek.id] : this.nextTask(gi), nx = this.flat[this.onwardFrom(gi)];
    Tips.show(gi, t);
    Setup.draw();
    Wayfinding.draw();
    if (!t) {
      const way = nx?.travel ? `<span class="nxi"> · hover for the way</span><span class="more"><span class="tn"><b>Pathing:</b> ${this.markup(nx.travel, nx.act)}</span></span>` : '';
      const sleeping = this.steps(gi).filter((s) => this.snoozed[s.id] && !this.done[s.id]);
      const zzz = sleeping.length ? `<span class="nxi" style="display:inline"> · ${sleeping.length} snoozed optional step${sleeping.length > 1 ? 's' : ''} (<a href="#" class="nxwake">wake</a>)</span>` : '';
      // say how to get there (sail, Desert Map, Waypoint), not just where
      const how = this.howTo(nx, z);
      // into the EndGame: say what the first thing to do there is, not just the zone ("Head to EndGame: Travel to the Precursor Tower")
      const first = nx && nx.act !== z.act && this.acts[nx.act].endless ? nx.tasks.find((x) => !this.done[x.id]) : null;
      const go = first ? `Head to <b>${esc(this.acts[nx.act].label)}</b>: ${this.markup(first.text, nx.act)}` : how ? this.markup(how, z.act) : nx ? `head to <b>${esc(nx.name)}</b>` : '';
      el.innerHTML = z.tasks.length ? `<div class="nx alldone">✓ Everything here is done${go ? ` · ${go}` : ''}${way}${zzz}</div>` : '';
      const wk = el.querySelector('.nxwake'); if (wk) wk.onclick = (e) => { e.preventDefault(); sleeping.forEach((x) => delete this.snoozed[x.id]); this.save(); this.render(); };
      return;
    }
    const label = peek ? `Step ${peek.n} of ${peek.of}` : gi === this.cur ? 'Next step' : 'Still to do here';
    // already inside the side trip's zone: say what to do there, not how to get there
    const onTrip = !t.trip && gi === this.cur && t === this.sideTrip(gi);
    const text = onTrip ? `Take the Waypoint, then go back to {loc:${z.name}}` : t.text;
    // beside the next required step, the next optional one in this area (not while stepping through in compact mode)
    // (not on a side trip: you are in another zone for a moment, and this zone's optional steps can wait until you are back)
    const optAll = onTrip || t.optional || t.trip ? [] : this.optList(gi), opt = this.optShown(gi, optAll);
    // with more than one, the card says which it is: the wheel over it goes through them
    const optLabel = optAll.length > 1 && opt ? `Optional here · ${optAll.findIndex((s) => s.id === opt.id) + 1} of ${optAll.length}` : 'Optional here';
    el.innerHTML = this.nxHtml(t, z, label, text, peek && gi === this.cur) + (opt ? this.nxHtml(opt, z, optLabel, opt.text, false, 'opt') : '');
    for (const card of el.querySelectorAll('.nx[data-id]')) {
      const id = card.dataset.id, st = this.stepMap[id];
      const zz = card.querySelector('.snz'); if (zz) zz.onclick = (e) => { e.stopPropagation(); this.snooze(id); };
      card.onclick = (e) => {
        if (e.target.closest('.snz')) return; // anywhere else on the card ticks it: text, tips, background and picture
        const scrolled = Compact.on && this.peek?.id === id ? this.peek : null, was = !!this.done[id]; // only the card of the step you scrolled to
        this.tap(id); this.drawBuffs();
        if (this.optPeek?.id === id && this.done[id]) this.optPeek = null; // ticked: the optional card goes on to the next one to do
        this.render();
        if (scrolled && !was && this.done[id]) this.moveOn(scrolled);
      };
      card.oncontextmenu = (e) => {
        if (this.hint[id]) { e.preventDefault(); this.dismissHint(id); }
        else if (st.count) { e.preventDefault(); this.untap(id); this.render(); }
      };
    }
    const back = el.querySelector('.nxback'); if (back) back.onclick = (e) => { e.preventDefault(); e.stopPropagation(); this.look(this.cur); };
  },
  // one step as a card: the label, the step, its rewards, whether it is worth it and how it gets ticked
  nxHtml(t, z, label, text, back, cls = '') {
    const done = !!this.done[t.id], hinted = !done && !!this.hint[t.id];
    // a Mark ✓ button ends the line (the same one as on the map line): the game log presses it by itself when it can see the step, otherwise you do (the tooltip says which)
    const how = { tick: 'Ticks itself from the game log', suggest: 'Click when done. The game log may suggest it', manual: "Can't be detected automatically: click once you have done it" }[this.detection(t.id)];
    const box = done ? `<span class="nxc mdone" title="Done: click to untick">✓ Done</span>` : `<button class="nxc mhbtn mdonebtn${hinted ? ' maybe' : ''}" title="${how}">Mark ✓</button>`;
    const more = this.moreHtml(t, z);
    return `<div class="nx${cls ? ' ' + cls : ''}${hinted ? ' hint' : ''}${done ? ' ticked' : ''}${t.finale ? ' finale' : ''}" data-id="${esc(t.id)}" title="${done ? 'Click to untick' : 'Click to tick'}">
      ${t.finale ? finaleArt(t) : ''}<span class="nxl">${label}${t.optional && !cls ? ' · optional' : ''}${back ? ' · <a href="#" class="nxback">↩ next step</a>' : ''}${t.optional && !done ? '<button class="snz" title="Not now: hide this optional step. It stays in the list of steps, and you can wake it there.">💤 Snooze</button>' : ''}</span>
      <span class="nxt">${this.pillHtml(t)}${this.markup(text, z.act)}</span>
      ${t.deathsIn && this.lost[t.id] ? `<span class="tries" title="Counted from your first death here, while the app is running">💀 ${this.lost[t.id]} death${this.lost[t.id] === 1 ? '' : 's'} here</span>` : ''}
      ${t.rewards?.length ? `<span class="rw">${t.rewards.map((r) => `<span class="${esc(r.kind || '')}">${this.markup(r.text, z.act)}</span>`).join('')}</span>` : ''}
      ${done ? '' : this.worthHtml(t)}
      ${more ? `<span class="nxi" title="${more.hint.slice(more.hint.indexOf(' ') + 1)}">${more.hint.slice(0, more.hint.indexOf(' '))}</span>` : ''}${box}${hinted ? '<span class="nxh">✔ Detected as potentially done: click to tick, right-click to dismiss</span>' : ''}
      ${more ? more.html : ''}
    </div>`;
  },
  // one character's progress, as stored (see Chars)
  snapshot() { return { cur: this.cur, reach: this.maxReach(), counts: this.counts, lost: this.lost, done: this.done, hint: this.hint, dismissed: this.dismissed, snoozed: this.snoozed, auto: this.auto }; },
  load(p) {
    p = p || {};
    this.cur = Math.min(p.cur || 0, Math.max(0, this.flat.length - 1)); this.reach = Math.min(p.reach || 0, Math.max(0, this.flat.length - 1)); this.counts = p.counts || {}; this.lost = p.lost || {}; this.settle();
    this.done = p.done || {}; this.hint = p.hint || {}; this.dismissed = p.dismissed || {}; this.snoozed = p.snoozed || {}; this.auto = p.auto || {};
    this.visited = {}; this.points = {}; this.real = null; this.leaveGis = []; this.leaveShown = new Set(); $('#leaveBox')?.classList.add('hidden');
    this.view = this.flat[this.cur]?.act || 0; this.sel = null;
    this.dropDerivedHints(); this.infer(); this.save(); this.render();
  },
  reset() { this.real = null; this.leaveGis = []; this.leaveShown = new Set(); $('#leaveBox')?.classList.add('hidden'); this.cur = 0; this.reach = 0; this.counts = {}; this.lost = {}; this.done = {}; this.hint = {}; this.dismissed = {}; this.snoozed = {}; this.auto = {}; this.view = 0; this.sel = null; this.save(); this.render(); }
};

// ═════════════════════════════════════════════════════════════════════════
// CHARACTERS: which character the campaign progress belongs to
// The game log names a character only when it levels up, dies or gets a reward, so: the last named character is assumed,
// a different name asks "switch?", and entering The Riverbank after the campaign was under way means a new character.
// ═════════════════════════════════════════════════════════════════════════
const Chars = {
  list: {}, active: null, latest: null, ignored: [], progress: {}, archive: {}, pending: null, open: false,
  init() {
    this.list = store.get('chars', {}); this.active = store.get('activeChar', null);
    this.ignored = store.get('charIgnored', []); this.progress = store.get('charProgress', {}); this.archive = store.get('charArchive', {});
    // click outside closes the list (composedPath, because the clicked element may already have been redrawn away)
    document.addEventListener('click', (e) => { if (this.open && !e.composedPath().some((el) => el.id === 'charBar')) { this.open = false; this.draw(); } });
    this.draw();
  },
  persist() { store.set('chars', this.list); store.set('activeChar', this.active); store.set('charIgnored', this.ignored); store.set('charProgress', this.progress); store.set('charArchive', this.archive); },
  // should log events change the tracked progress right now? Not while the log shows a different character, or while we ask about a new one.
  live() { return !(this.pending && this.pending.type === 'new') && (!this.latest || !this.active || this.latest === this.active); },
  // a level-up line names a character (the catch-up at startup sends the newest one)
  onLevel(d) {
    if (!d || !d.name) return;
    const n = d.name;
    if (!d.level && n === this.latest && this.list[n]) return; // already known
    if (this.ignored.includes(n) && n !== this.active) return; // someone else's level-up (a party member): not ours, never ask about it again
    this.latest = n;
    const known = !!this.list[n];
    const c = (this.list[n] ||= {}); c.cls = d.cls || c.cls; if (d.level) c.level = d.level; c.seen = Date.now(); delete c.temp; // a death or a reward names the character but has no level
    if (!this.active) { this.active = n; }
    else if (n !== this.active && !known && this.list[this.active]?.temp) { // the placeholder made at The Riverbank now has its real name
      const old = this.active; delete this.list[old]; this.active = n; // its progress is the live one, nothing stored under the old name
      Tips.rename(old, n);
      toast('Tracking ' + n);
    } else if (n !== this.active) this.pending = { type: 'name', name: n };
    this.persist(); this.draw();
  },
  // The Riverbank is where every character starts; nobody comes back to it
  onZone(name, catchup) {
    if (catchup || !this.active || (this.pending && this.pending.type === 'new')) return;
    if (Campaign.norm(name) !== 'riverbank' || Campaign.maxReach() === 0) return;
    this.pending = { type: 'new' }; this.draw();
  },
  // At startup the log may end with a campaign that has only just begun (no level-up yet), so the app was not running when
  // The Riverbank was entered. If a different character's campaign is under way here, ask the same question as for a live start.
  onFreshLog() {
    const c = this.list[this.active];
    if (this.active && !c?.temp && Campaign.maxReach() > 0) { this.pending = { type: 'new' }; this.draw(); }
    else Xp.forgetLevel(); // an unnamed new character: the stored level is from the one before
  },
  newName() { let i = 1; while (this.list['New character' + (i > 1 ? ' ' + i : '')]) i++; return 'New character' + (i > 1 ? ' ' + i : ''); },
  switchTo(name, fresh) {
    if (name === this.active) { this.pending = null; this.open = false; this.draw(); return; }
    if (this.active) this.progress[this.active] = Campaign.snapshot();
    this.active = name; this.pending = null; this.open = false;
    Campaign.load(fresh ? null : this.progress[name]); delete this.progress[name];
    const c = this.list[name]; if (c && c.level && !c.temp) Xp.onLevel({ name, level: c.level });
    if (fresh && c && c.temp) this.latest = name; // nothing is known about the log's character yet: this is the one being played
    this.persist(); this.draw();
    // the startup scan only covers the log's current character
    if (!fresh && name === this.latest) window.api.logScan().then((ev) => Campaign.replay(ev)).catch(() => {});
    toast('Now tracking ' + name);
  },
  newCharacter() { const n = this.newName(); this.list[n] = { temp: true, seen: Date.now() }; this.switchTo(n, true); Xp.forgetLevel(); },
  stay() { const p = this.pending; this.pending = null; if (p && p.type === 'name') { this.ignored.push(p.name); delete this.list[p.name]; this.latest = this.active; } this.persist(); this.draw(); },
  // Hiding a character keeps everything about it (its progress too) in the archive, so nothing is lost: Settings > Characters
  // brings it back. A hidden name is also ignored by the log, so a friend's level-ups don't ask to switch again.
  hide(name) {
    if (name === this.active || !this.list[name]) return;
    this.archive[name] = { info: this.list[name], progress: this.progress[name] || null };
    delete this.list[name]; delete this.progress[name]; if (!this.ignored.includes(name)) this.ignored.push(name);
    this.open = false; this.persist(); this.draw();
    toast('Hid ' + name + '. You can bring it back in Settings › Characters.', 9000, { label: 'Undo', fn: () => this.restore(name) });
  },
  restore(name) {
    const a = this.archive[name];
    this.list[name] = a?.info || { seen: Date.now() };
    if (a?.progress) this.progress[name] = a.progress;
    delete this.archive[name]; this.ignored = this.ignored.filter((x) => x !== name);
    this.persist(); this.draw();
  },
  // the saved progress goes for good; the name stays ignored by the log
  erase(name) { delete this.archive[name]; this.persist(); this.draw(); },
  // everything that is hidden: archived characters, and names that were told "stay" (no progress was ever saved for those)
  hidden() { return [...new Set([...Object.keys(this.archive), ...this.ignored])].filter((n) => !this.list[n] && n !== this.active); },
  manage() {
    const box = $('#charManage'); if (!box) return;
    const names = Object.keys(this.list).sort((a, b) => (this.list[b].seen || 0) - (this.list[a].seen || 0)), hid = this.hidden();
    const row = (inner) => `<div class="mrow">${inner}</div>`;
    box.innerHTML =
      '<div class="muted small">Characters the app has seen in your game log. Hiding one removes it from the list at the top, but keeps its saved progress: you can bring it back any time.</div>' +
      '<h4>Tracked</h4>' + (names.length ? names.map((n) => row(`<span class="mn">${n === this.active ? '✓ ' : ''}${this.label(n)}${n === this.active ? ' <span class="muted">· tracking now</span>' : ''}</span>${n === this.active ? '' : `<button data-hide="${esc(n)}">Hide</button>`}`)).join('') : '<div class="muted small">None yet. The game log names your character at its first level-up.</div>') +
      '<h4>Hidden</h4>' + (hid.length ? hid.map((n) => { const a = this.archive[n], c = a?.info || {}; return row(`<span class="mn"><b>${esc(n)}</b>${c.cls ? `<span class="ccls"> · ${esc(c.cls)}</span>` : ''}${c.level ? ' · Lv ' + c.level : ''}${a?.progress ? '' : ' <span class="muted">· no saved progress</span>'}</span><button data-restore="${esc(n)}" class="primary">Restore</button>${a ? `<button data-erase="${esc(n)}" title="Delete its saved progress for good">Delete</button>` : ''}`); }).join('') : '<div class="muted small">Nothing hidden.</div>');
    $$('#charManage [data-hide]').forEach((b) => (b.onclick = () => this.hide(b.dataset.hide)));
    $$('#charManage [data-restore]').forEach((b) => (b.onclick = () => { this.restore(b.dataset.restore); toast('Restored ' + b.dataset.restore); }));
    $$('#charManage [data-erase]').forEach((b) => (b.onclick = () => { if (confirm('Delete the saved progress of ' + b.dataset.erase + ' for good? This cannot be undone.')) this.erase(b.dataset.erase); }));
  },
  label(n) { const c = this.list[n] || {}; return `<b>${esc(n)}</b>${c.cls ? `<span class="ccls"> · ${esc(c.cls)}</span>` : ''}${c.level ? ' · Lv ' + c.level : ''}`; },
  // the character and the list to switch are in the title bar; the "is this a new one?" question is on the Campaign tab
  draw() {
    const bar = $('#charBar'), ask = $('#charAsk'); if (!bar || !ask) return;
    const names = Object.keys(this.list).sort((a, b) => (this.list[b].seen || 0) - (this.list[a].seen || 0));
    let h = this.active
      ? `<button class="charbtn" id="charBtn" title="Which character the campaign progress belongs to. Click to switch."><span class="lbl">Tracking</span><span class="who">${this.label(this.active)}</span><span>▾</span></button>`
      : '<span class="nochar" title="No character seen yet: the game log names it at your first level-up.">No character yet</span>';
    if (this.open) h += `<div class="charlist">${names.map((n) => `<div class="crow ${n === this.active ? 'on' : ''}" data-n="${esc(n)}"><span class="cm">${n === this.active ? '✓ ' : ''}${this.label(n)}</span>${n === this.active ? '' : '<button class="cx" title="Hide this character. Its progress is kept, and you can bring it back in Settings › Characters">✕</button>'}</div>`).join('')}<div class="crow" id="charNew"><span class="cm">＋ Start a new character</span></div><div class="crow" id="charMgr"><span class="cm muted">⚙ Manage characters…</span></div></div>`;
    bar.innerHTML = h;
    Builds.draw(); // it marks your character's class
    const p = this.pending;
    ask.innerHTML = p?.type === 'name' ? `<div class="charnew"><span>New character in the log: ${this.label(p.name)}. Track it instead of ${esc(this.active)}?</span><button id="charYes">Switch</button><button id="charNo">Stay</button></div>`
      : p?.type === 'new' ? `<div class="charnew"><span>You just entered The Riverbank, the start of the campaign. Is this a new character?</span><button id="charYes">New character</button><button id="charNo">Same one</button></div>` : '';
    const btn = $('#charBtn'); if (btn) btn.onclick = () => { this.open = !this.open; this.draw(); };
    $$('#charBar .crow[data-n]').forEach((r) => (r.onclick = (e) => { if (e.target.closest('.cx')) this.hide(r.dataset.n); else this.switchTo(r.dataset.n); }));
    const nw = $('#charNew'); if (nw) nw.onclick = () => this.newCharacter();
    const mg = $('#charMgr'); if (mg) mg.onclick = () => { this.open = false; this.draw(); $('#tabs [data-tab="settings"]').click(); $('#setChars').open = true; $('#setChars').scrollIntoView(); };
    const y = $('#charYes'); if (y) y.onclick = () => (p.type === 'name' ? this.switchTo(p.name) : this.newCharacter());
    const no = $('#charNo'); if (no) no.onclick = () => (p.type === 'name' ? this.stay() : (this.pending = null, this.draw()));
    this.manage();
    Vendors.draw(); // a reminder belongs to the character that levelled up
  }
};

// ── game setup checklist ──────────────────────────────────────────────────
// A few game settings worth changing. It shows on the Campaign tab during Act I, until skipped, and is always on the
// Guides tab, under Tips. They are settings of the game, so the ticks are shared by all characters.
const Setup = {
  ITEMS: [
    { id: 'lifebar', what: 'Show the small life bar above you and enemies', path: ['Options', 'UI', 'Gameplay'], then: 'Turn on the mini life bar for you and for enemies.' },
    { id: 'shake', what: 'Turn off screen shake', path: ['Options', 'Game', 'Feedback'], then: 'Untick Screen Shake.' },
    { id: 'cursor', what: 'Make your cursor bigger and brighter', path: ['Options', 'UI', 'Mouse'], then: 'Pick a bright colour and a bigger size.' },
    { id: 'filter', what: 'Add a loot filter so good drops stand out', first: 'Make one on <a href="#">filterblade.xyz ↗</a> and save it to Path of Exile 2. Then in the game:', path: ['Options', 'Game', 'Guidance'], then: 'Choose the filter you saved.' },
  ],
  PLACES: { campaign: '#setupCard', tips: '#setupTips' },
  state: store.get('setup', {}), // { ticked: { id: true }, closed, folded: { campaign, tips } }
  // on the Campaign tab you can fold it by its title; under Tips it has a tab of its own and is always open
  folded(place) { return place === 'campaign' && !!this.state.folded?.campaign; },
  init() {
    for (const [place, sel] of Object.entries(this.PLACES)) {
      const el = $(sel);
      el.onchange = (e) => this.save({ ticked: { ...this.state.ticked, [e.target.dataset.id]: e.target.checked } });
      el.onclick = (e) => {
        if (e.target.closest('a')) { e.preventDefault(); window.api.open('https://www.filterblade.xyz'); return; }
        const act = e.target.closest('button')?.dataset.act;
        if (act === 'fold') this.save({ folded: { ...this.state.folded, [place]: !this.folded(place) } });
        else if (act === 'close') { this.save({ closed: true }); toast('You can find this checklist in the Guides tab, under Tips', 4000); }
      };
    }
    this.draw();
  },
  save(change) { this.state = { ...this.state, ...change }; store.set('setup', this.state); this.draw(); },
  draw() {
    this.fill('campaign', !this.state.closed && Campaign.flat[Campaign.cur]?.act === 0); // act 0 is Act I
    this.fill('tips', true);
  },
  fill(place, show) {
    const el = $(this.PLACES[place]), { ticked = {} } = this.state;
    el.classList.toggle('hidden', !show);
    if (!show) { el.innerHTML = ''; return; }
    const done = this.ITEMS.filter((i) => ticked[i.id]).length, all = done === this.ITEMS.length, open = !this.folded(place);
    const title = `<span class="hd"><b>Game Settings Recommendations</b><small>Game settings worth changing for better experience.</small><small class="n">${done} of ${this.ITEMS.length} done</small></span>`;
    const path = (steps) => `<span class="path">${['Esc', ...steps].map((s) => `<kbd>${s}</kbd>`).join('<i>›</i>')}</span>`;
    const head = place === 'campaign'
      ? `<button class="fold" data-act="fold" aria-expanded="${open}"><span class="chev">${open ? '▾' : '▸'}</span>${title}</button><button class="${all ? 'primary' : 'skip'}" data-act="close">${all ? 'Done' : 'Skip setup'}</button>`
      : `<span class="hd"><small>Game settings worth changing for better experience.</small><small class="n">${done} of ${this.ITEMS.length} done</small></span>`; // its tab already says what it is
    el.innerHTML = `<div class="sh">${head}</div>` +
      (open ? this.ITEMS.map((i) => `<label class="row"><input type="checkbox" data-id="${i.id}"${ticked[i.id] ? ' checked' : ''}><span><span class="what">${i.what}</span>` +
        `${i.first ? `<span class="how">${i.first}</span>` : ''}${path(i.path)}<span class="how">${i.then}</span></span></label>`).join('') : '');
  }
};

// ── finding your way around ───────────────────────────────────────────────
// Landmarks for each area (data/wayfinding.json), under Tips. The area you are in comes first, then tricks that
// work anywhere, then every area by act.
const Wayfinding = {
  data: null,
  at: null,  // id of the area you were in when this was last drawn
  act: 0,    // the act whose areas are listed
  async init() {
    this.data = await window.api.data('wayfinding');
    $('#toWayfinding').onclick = (e) => { e.preventDefault(); Tips.section('wayfinding'); $('#tipTabs').scrollIntoView({ block: 'start' }); };
    $('#wayBody').onclick = (e) => { const b = e.target.closest('button[data-a]'); if (b) { this.act = +b.dataset.a; this.draw(true); } };
    this.draw();
    Campaign.render(); // the steps can now show their landmarks
  },
  // The landmarks that belong to a step, as lines of text: the ones that name what the step names ({boss:}, {loc:}, {npc:}, {item:}),
  // the ones the data lists for it by step id, and the zone-wide ones ("The way through") on the zone's first step. "The boss" goes on the boss step.
  ways(t, z) {
    const lines = this.data?.areas?.[z?.id];
    if (!lines || !z.tasks.includes(t)) return [];
    const names = (x) => [...String(x).matchAll(/\{(?:loc|boss|npc|item):([^}]+)\}/g)].map((m) => m[1].toLowerCase().replace(/^the /, '').split(',')[0].trim());
    const mine = names(t.text), bosses = z.tasks.filter((x) => x.boss && !x.optional), lead = z.tasks.find((x) => !x.optional) || z.tasks[0];
    return lines.filter(([what, , ids]) => {
      if (ids) return ids.includes(t.id);
      const keys = names(what);
      if (keys.length) return keys.some((k) => mine.includes(k));
      return /^the boss$/i.test(what) && bosses.length ? bosses.includes(t) : lead === t;
    }).map(([what, how]) => {
      // the label is in bold: "Pathing:" for the way to a place or boss, "Fighting X:" for a fight, other landmarks keep their name
      const label = /^(the way through|the way up|the way on|the boss|finding\b.*|which way|where to look|getting across)$/i.test(what) ? 'Pathing'
        : /^(to )?\{(loc|boss):[^}]+\}(,.*)?$/i.test(what) ? 'Pathing to ' + what.replace(/^to /i, '') : what;
      return `<b>${Campaign.markup(label)}:</b>${/^(•|\{phase:)/.test(how) ? '\n' : ' '}${Campaign.markup(how)}`; // a list starts on its own line
    });
  },
  // redrawn only when you change area, so the ones you opened stay open
  draw(force) {
    const here = Campaign.flat[Campaign.cur];
    if (!this.data || !here || (!force && this.at === here.id)) return;
    const { general, areas } = this.data;
    const acts = Campaign.acts.map((a, i) => ({ i, label: a.label, zones: a.zones.filter((z) => areas[z.id]) })).filter((a) => a.zones.length);
    if (this.at !== here.id) { this.at = here.id; this.act = acts.some((a) => a.i === here.act) ? here.act : acts[0]?.i; }
    const list = (id, act) => `<dl>${areas[id].map(([what, how]) => `<dt>${Campaign.markup(what, act)}</dt><dd>${Campaign.markup(how, act)}</dd>`).join('')}</dl>`;
    $('#wayBody').innerHTML =
      (areas[here.id] ? `<div class="wayhere"><b>📍 You're in ${esc(here.name)}</b>${list(here.id, here.act)}</div>` : '') +
      '<h4>Works in any area</h4>' +
      `<ul>${general.map(([icon, title, text]) => `<li><span class="ic" aria-hidden="true">${icon}</span><div class="tx"><b>${esc(title)}</b><span>${esc(text)}</span></div></li>`).join('')}</ul>` +
      '<h4>Area by area</h4>' +
      `<div class="acts">${acts.map((a) => `<button data-a="${a.i}" class="${a.i === this.act ? 'on' : ''}">${esc(a.label)}</button>`).join('')}</div>` +
      (acts.find((a) => a.i === this.act)?.zones || []).map((z) => `<details class="wayarea" name="wayarea"><summary>${esc(z.name)}${z.id === here.id ? '<em>You\'re here</em>' : ''}</summary>${list(z.id, this.act)}</details>`).join('') +
      '<p>Areas are shuffled for every character, so treat these as good bets rather than promises. Gathered from guides by Odealo, Maxroll and Definitive Guide.</p>';
  }
};

// ── tips ──────────────────────────────────────────────────────────────────
// One line of advice under the next step, from `tip` on that step or else on the zone. It stays folded until clicked.
// "Got it" hides that tip for good, and a tip one character has already come across is not shown to the next.
const Tips = {
  now: null,    // { id, title, text } of the tip on screen
  open: null,   // id of the unfolded one
  undo: false,  // just turned off on the tip itself: offer to undo for a few seconds
  seen: store.get('tipsSeen', {}), // tip id → the character that came across it, or true once dismissed
  init() {
    // the Settings sections start closed, then stay as you left them
    for (const card of $$('#tab-settings > details, #setAbout > details')) {
      card.open = store.get('open.' + card.id, false);
      card.ontoggle = () => store.set('open.' + card.id, card.open);
    }
    $$('#tipCards > details').forEach((d) => (d.open = true)); // on the Guides tab, their tabs show and hide them
    $$('#tipTabs button').forEach((b) => (b.onclick = () => this.section(b.dataset.tip)));
    $('#breachOpen').onclick = () => Atlas.openBreach('howto');
    this.section(store.get('tipTab', 'basics'));
    $('#stepTip').onclick = (e) => {
      const act = e.target.closest('button')?.dataset.act;
      if (act === 'fold') this.open = this.open === this.now.id ? null : this.now.id;
      else if (act === 'ok') this.mark(this.now.id, true);
      else if (act === 'off') { this.enable(false); this.undo = true; this.timer = setTimeout(() => { this.undo = false; this.draw(); }, 8000); }
      else if (act === 'undo') this.enable(true);
      else return;
      this.draw();
    };
    $('#showTips').checked = this.enabled();
    $('#showTips').onchange = (e) => { this.enable(e.target.checked); this.draw(); };
    Campaign.render();
  },
  // the three tips on the Guides tab: one at a time, and the one you were on is remembered
  section(id) {
    $$('#tipTabs button').forEach((b) => { const on = b.dataset.tip === id; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    $$('#tipCards > *').forEach((c) => c.classList.toggle('off', c.id !== id));
    store.set('tipTab', id);
  },
  enabled() { return store.get('tipsOn', true); },
  enable(on) { clearTimeout(this.timer); this.undo = false; store.set('tipsOn', on); $('#showTips').checked = on; },
  mark(id, who) { this.seen[id] = who; store.set('tipsSeen', this.seen); },
  // a new character is only known by a placeholder until its first level-up
  rename(from, to) { for (const id in this.seen) if (this.seen[id] === from) this.seen[id] = to; store.set('tipsSeen', this.seen); },
  // called with the zone and step on the next-step card
  show(gi, t) {
    const z = Campaign.flat[gi], from = t?.tip ? t : z;
    this.now = t && !Campaign.done[t.id] && from.tip ? { id: from.id, ...from.tip } : null;
    this.here = gi === Campaign.cur && !(Compact.on && Campaign.peek);
    this.draw();
  },
  draw() {
    const el = $('#stepTip'), who = Chars.active, seen = this.now && this.seen[this.now.id];
    const tip = this.now && this.enabled() && seen !== true && (!seen || seen === who) ? this.now : null;
    // only counts when you are really there, not when looking ahead on the map
    if (tip && this.here && who && !seen && !Chars.pending) this.mark(tip.id, who);
    const open = !!tip && this.open === tip.id;
    el.classList.toggle('hidden', !tip && !this.undo);
    el.classList.toggle('off', this.undo);
    el.classList.toggle('open', open);
    if (this.undo) el.innerHTML = '<span role="status">Tips are off. You can turn them back on in Settings.</span><button data-act="undo">Undo</button>';
    else if (!tip) el.innerHTML = '';
    else el.innerHTML = `<button class="th" data-act="fold" aria-expanded="${open}"><span>💡</span><span class="tt">${esc(tip.title)}</span><span>${open ? '▴' : '▾'}</span></button>` +
      (open ? `<div class="tbody"><p>${Campaign.markup(tip.text)}</p><div class="ta"><button class="quiet" data-act="off">Turn off all tips</button><button class="primary" data-act="ok">Got it</button></div></div>` : '');
  }
};

// ── vendor reminder ───────────────────────────────────────────────────────
// Vendors get new stock as you level, so every 5 levels a card says to have a look. It stays until you press
// "Got it", or until you have been to town and left again. It can be turned off on the card or in Settings.
const Vendors = {
  tip: null,   // { level, name, inTown }
  undo: null,  // set for a few seconds after turning reminders off on the card: { tip }
  init() {
    this.tip = store.get('vendorTip', null);
    $('#vendorTip').onclick = (e) => {
      const act = e.target.closest('button')?.dataset.act;
      if (act === 'ok') this.set(null);
      else if (act === 'off') this.turnOff();
      else if (act === 'undo') { const { tip } = this.undo; this.enable(true); this.set(tip); }
    };
    $('#vendorRemind').checked = this.enabled();
    $('#vendorRemind').onchange = (e) => { this.enable(e.target.checked); this.set(e.target.checked ? this.tip : null); };
    this.draw();
  },
  enabled() { return store.get('vendorRemind', true); },
  enable(on) { clearTimeout(this.timer); this.undo = null; store.set('vendorRemind', on); $('#vendorRemind').checked = on; },
  set(tip) { this.tip = tip; store.set('vendorTip', tip); this.draw(); },
  turnOff() {
    const tip = this.tip;
    this.enable(false);
    this.undo = { tip };
    this.timer = setTimeout(() => { this.undo = null; this.draw(); }, 8000);
    this.set(null);
  },
  // Each level is only ever announced once per character. The game log says "is now level 45" again every time the app
  // starts (it reads the last level line to catch up), and that used to bring the card back after "Got it".
  onLevel(d) {
    if (!this.enabled() || d.level % 5 || d.name !== Chars.active || !Chars.live()) return;
    const seen = store.get('vendorSeen', {});
    if (seen[d.name] >= d.level) return;
    seen[d.name] = d.level; store.set('vendorSeen', seen);
    this.set({ level: d.level, name: d.name, inTown: false });
  },
  // reaching town makes it "now"; leaving town again means it has done its job
  onZone(zone) {
    if (!this.tip || /^act \d/i.test(zone)) return;
    const inTown = Campaign.flat.some((z) => (z.tags || []).includes('town') && Campaign.norm(z.name) === Campaign.norm(zone));
    if (inTown !== this.tip.inTown) this.set(inTown ? { ...this.tip, inTown } : null);
  },
  draw() {
    const el = $('#vendorTip'), t = this.tip && this.tip.name === Chars.active ? this.tip : null;
    el.classList.toggle('hidden', !t && !this.undo);
    el.classList.toggle('now', !!t?.inTown);
    if (this.undo) el.innerHTML = '<div class="vt">Vendor reminders are off. You can turn them back on in Settings.</div><div class="vb"><button data-act="undo">Undo</button></div>';
    else if (!t) el.innerHTML = '';
    else {
      const act = Campaign.flat[Campaign.cur]?.act;
      const town = Campaign.flat.find((z) => z.act === act && (z.tags || []).includes('town'))?.name || 'town';
      el.innerHTML = `<div class="vt"><b>Level ${t.level}: Check vendors for better items</b><span>${t.inTown ? "You're in town now." : `Next time you're in ${esc(town)}.`} Weapons and flasks matter most.</span></div>
        <div class="vb"><button class="quiet" data-act="off">Don't remind me again</button><button class="primary" data-act="ok">Got it</button></div>`;
    }
  }
};

// lightbox for reward pictures
function openLightbox(p) {
  const lb = $('#lightbox'); $('img', lb).src = $('img', p).src;
  const own = p.dataset.credit; // not from the wiki
  const url = own ? p.dataset.url : 'https://www.poe2wiki.net/wiki/' + encodeURIComponent((p.dataset.src || '').replace(/ /g, '_'));
  $('.cap', lb).innerHTML = `${esc(p.dataset.cap)}<span>Image: <a href="#" data-u="${esc(url)}">${esc(own || 'poe2wiki.net')}</a>${own ? '' : ' · CC BY-NC 3.0'} · click to close</span>`;
  $('.cap a', lb).onclick = (e) => { e.preventDefault(); e.stopPropagation(); window.api.open(e.target.dataset.u); };
  lb.classList.remove('hidden');
}
$('#lightbox').onclick = () => $('#lightbox').classList.add('hidden');
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#lightbox').classList.add('hidden'); });

// A finished step is folded to one line. Resting the pointer on it brings up a card with all its details, over the list
// so that nothing moves.
const StepCard = {
  timer: 0,
  wait(li) {
    this.hide();
    if (li.classList.contains('done') && li.querySelector('.rw, .pic, .tn, .worth')) this.timer = setTimeout(() => this.show(li), 350);
  },
  show(li) {
    if (!li.isConnected || !li.classList.contains('done')) return;
    const card = $('#stepCard'), auto = li.classList.contains('auto');
    li.removeAttribute('title'); // the card says this, and the two would overlap
    card.innerHTML = li.innerHTML + `<span class="how">✓ ${auto ? 'Ticked from the game log' : 'Done'} · click the step to untick it</span>`;
    card.classList.remove('hidden');
    // under the step, or above it when there is no room below
    const r = li.getBoundingClientRect(), under = r.bottom + 2, fits = under + card.offsetHeight <= innerHeight - 8;
    card.style.left = `${r.left + 31}px`;
    card.style.width = `${r.width - 31}px`;
    card.style.top = `${fits ? under : Math.max(8, r.top - card.offsetHeight - 2)}px`;
  },
  hide() { clearTimeout(this.timer); $('#stepCard').classList.add('hidden'); },
};
document.addEventListener('scroll', () => StepCard.hide(), true);

// ═════════════════════════════════════════════════════════════════════════
// SPEEDRUN TIMER — splits per act, driven by the area IDs in the game log (G1_… = Act 1, G2_… = Act 2, …)
// ═════════════════════════════════════════════════════════════════════════
const Timer = {
  ACTS: 6,
  run: store.get('timer.run2', null),  // { start, act, splits: {act: elapsed ms}, end (elapsed ms), char, last, g11, paused, pausedAt }
  pb: store.get('timer.pb2', null),    // { total, splits: {act: elapsed ms} }
  best: store.get('timer.best2', {}),  // best single segment per act (ms)
  ms(stamp) { if (!stamp) return Date.now(); const m = String(stamp).match(/^(\d{4})\/(\d\d)\/(\d\d) (\d\d):(\d\d):(\d\d)/); return m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() : Date.now(); },
  actOf(id) { const m = /^G(\d+)_/.exec(id || ''); return m ? +m[1] : null; },
  // cs = show hundredths (1:23:45.67)
  fmt(ms, signed, cs) {
    const neg = ms < 0, a = Math.abs(ms), t = Math.floor(a / 1000), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
    const body = h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
    return (signed ? (neg ? '−' : '+') : '') + body + (cs ? '.' + String(Math.floor((a % 1000) / 10)).padStart(2, '0') : '');
  },
  // run time at wall-clock moment t, without paused time
  el(t) { const r = this.run; if (!r) return 0; if (r.end != null) return r.end; return Math.max(0, (r.pausedAt ?? t) - r.start - (r.paused || 0)); },
  save() { store.set('timer.run2', this.run); store.set('timer.pb2', this.pb); store.set('timer.best2', this.best); },
  async init() {
    showOn('#tStart', 'play', 'Start'); showOn('#tSplit', 'split', 'Split'); showOn('#tFinish', 'stop', 'Finish'); showOn('#tReset', 'reset', 'Reset');
    showOn('#mtStop', 'stop'); showOn('#ctStop', 'stop');
    $('#tStart').onclick = () => this.start(Date.now());
    $('#tPause').onclick = () => this.togglePause();
    $('#tSplit').onclick = () => this.split(Date.now());
    $('#tFinish').onclick = () => this.finish(Date.now());
    $('#tReset').onclick = () => this.reset();
    $('#tClearPb').onclick = (e) => { e.preventDefault(); this.pb = null; this.best = {}; this.save(); this.render(); toast('Personal best cleared'); };
    window.api.onTimer((cmd) => ({ pause: () => this.togglePause(), finish: () => this.finish(Date.now()), split: () => this.split(Date.now()), reset: () => this.reset() }[cmd]?.()));
    // runs that older versions started by themselves are dropped: the timer now only runs when you start it
    if (this.run && this.run.end == null && !this.run.manual) this.run = null;
    // catch up with the log: continue a running run (and learn which act you are in)
    try {
      const evs = await window.api.logAreas(this.run && this.run.end == null ? this.run.last : null);
      for (const e of evs) this.onEvent(e, true);
    } catch {}
    // a run that went quiet for over 12 hours (and isn't paused) was abandoned
    if (this.run && this.run.end == null && !this.run.pausedAt && this.run.last && Date.now() - this.ms(this.run.last) > 12 * 3600e3) this.run = null;
    this.save(); this.render();
    setInterval(() => this.tick(), 47);
    $('#mtPlay').onclick = (e) => { e.stopPropagation(); this.togglePause(); };
    $('#mtStop').onclick = (e) => { e.stopPropagation(); if (this.run && this.run.end == null) this.finish(Date.now()); };
    $('#ctPlay').onclick = () => this.togglePause();
    $('#ctStop').onclick = () => this.finish(Date.now());
    $('#ctHide').onclick = () => { this.showInCompact(false); toast('Timer hidden. Turn it back on in the Timer tab or in Settings', 4000); };
    $$('#tCompact').forEach((box) => (box.onchange = () => this.showInCompact(box.checked)));
    this.showInCompact(store.get('timer.compact', true));
  },
  // one setting with two checkboxes (Timer tab and Settings) and the ✕ on the compact timer
  showInCompact(on) { store.set('timer.compact', on); $$('#tCompact').forEach((box) => (box.checked = on)); this.render(); },
  start(t, quiet) {
    const act = this.seenAct || 1;
    this.run = { manual: true, start: t, act, splits: {}, end: null, char: null, last: null, g11: t, paused: 0, pausedAt: null };
    this.save(); this.render(); if (!quiet) toast('⏱ Timer started — Act ' + act);
  },
  reset() { this.run = null; this.save(); this.render(); toast('⏱ Timer reset'); },
  togglePause() {
    const r = this.run; if (!r || r.end != null) { this.start(Date.now()); return; }   // nothing running → start a run
    const now = Date.now();
    if (r.pausedAt) { r.paused = (r.paused || 0) + (now - r.pausedAt); r.pausedAt = null; toast('▶ Timer resumed'); }
    else { r.pausedAt = now; toast('⏸ Timer paused'); }
    this.save(); this.render();
  },
  // close every act up to (not including) `toAct` at wall-clock time t
  advance(toAct, t, quiet) {
    const r = this.run, e = this.el(t);
    while (r.act < toAct && r.act <= this.ACTS) {
      r.splits[r.act] = e;
      const seg = e - (r.act > 1 ? r.splits[r.act - 1] : 0);
      if (!this.best[r.act] || seg < this.best[r.act]) this.best[r.act] = seg;
      if (!quiet) toast(`⏱ Act ${r.act} done in ${this.fmt(seg)} — total ${this.fmt(e)}`, 4000);
      r.act++;
    }
    if (r.act > this.ACTS) this.finish(t, quiet);
    this.save(); this.render();
  },
  split(t) { if (!this.run || this.run.end != null) return; this.advance(this.run.act + 1, t); },
  finish(t, quiet) {
    const r = this.run; if (!r || r.end != null) return;
    const e = this.el(t);
    if (r.act <= this.ACTS && r.splits[r.act] == null) { r.splits[r.act] = e; const seg = e - (r.act > 1 ? r.splits[r.act - 1] : 0); if (!this.best[r.act] || seg < this.best[r.act]) this.best[r.act] = seg; }
    r.end = e; r.pausedAt = null;
    const newPb = e < 24 * 3600e3 && (!this.pb || e < this.pb.total);
    if (newPb) this.pb = { total: e, splits: { ...r.splits }, char: r.char };
    this.save(); this.render();
    if (!quiet) toast(newPb ? `🏆 New personal best: ${this.fmt(e)}` : `⏹ Finished in ${this.fmt(e)}`, 6000);
  },
  // one log event: { id, time } for an area load, or { lvlName, level } for a level-up
  onEvent(ev, quiet) {
    // live events use the moment they arrive (sub-second); catch-up uses the log's whole-second timestamps
    const logT = this.ms(ev.time), t = !quiet && Math.abs(Date.now() - logT) < 3000 ? Date.now() : logT;
    // the timer never starts by itself: you start it (button or hotkey); once running it splits acts automatically
    if (ev.lvlName) {
      const r = this.run;
      if (r && r.end == null && !r.char) { r.char = ev.lvlName; this.save(); }
      return;
    }
    if (!ev.id) return;
    const n = this.actOf(ev.id);
    if (n) this.seenAct = n; // remember where you are, so a manual start begins in the right act
    if (!this.run || this.run.end != null) return;
    this.run.last = ev.time || this.run.last;
    if (n && n > this.run.act) this.advance(n, t, quiet);
    else if (/^Map/i.test(ev.id) && this.run.act >= 4) this.finish(t, quiet);   // first endgame map
    else this.save();
  },
  // fast tick: only the clock text (hundredths); the full table every ~half second
  tick() {
    const r = this.run, body = document.body.classList;
    const vis = $('#tab-timer').classList.contains('on') || body.contains('mini-timer') || (body.contains('compact') && r && r.end == null);
    if (!vis) return;
    if (++this.n % 10 === 0) return this.render();
    if (!r || r.end != null || r.pausedAt) return;
    const txt = this.fmt(this.el(Date.now()), false, true);
    $('#tTotal').textContent = txt; $('#mtTime').textContent = txt; $('#ctTime').textContent = txt;
  },
  n: 0,
  render() {
    const r = this.run, now = Date.now(), total = this.el(now), paused = !!r?.pausedAt;
    $('#tTotal').textContent = this.fmt(total, false, true);
    $('#tTotal').className = paused ? 'paused' : r && r.end != null ? (this.pb && this.pb.total === r.end ? 'pb' : 'done') : r ? 'running' : '';
    $('#tState').textContent = !r ? 'Press ▶ Start when you begin your run'
      : r.end != null ? 'Finished' + (r.char ? ' · ' + r.char : '')
      : (paused ? '⏸ PAUSED · ' : '') + `Act ${Math.min(r.act, this.ACTS)}` + (r.char ? ' · ' + r.char : '');
    const idle = !r || r.end != null, play = idle || paused ? 'play' : 'pause';
    showOn('#tPause', play, idle ? 'Start' : paused ? 'Resume' : 'Pause');
    let rows = '';
    for (let a = 1; a <= this.ACTS; a++) {
      const done = r && r.splits[a] != null, cur = r && r.end == null && r.act === a;
      const prev = r ? (a > 1 ? r.splits[a - 1] ?? null : 0) : null;
      const cum = done ? r.splits[a] : cur ? total : null;
      const seg = cum != null && prev != null ? cum - prev : null;
      const pbc = this.pb?.splits?.[a];
      let delta = '';
      if (cum != null && pbc != null && (done || cum > pbc - 60000)) { const d = cum - pbc; delta = `<span class="${d <= 0 ? 'ahead' : 'behind'}">${this.fmt(d, true)}</span>`; }
      const gold = done && this.best[a] && Math.abs(seg - this.best[a]) < 1000 ? ' gold' : '';
      rows += `<tr class="${cur ? 'cur' : ''}${done ? ' done' : ''}"><td>Act ${a}</td><td class="${gold}">${seg != null ? this.fmt(seg, false, true) : '—'}</td><td>${cum != null ? this.fmt(cum, false, true) : pbc != null ? '<span class="muted">' + this.fmt(pbc, false, true) + '</span>' : '—'}</td><td>${delta}</td></tr>`;
    }
    $('#tSplits tbody').innerHTML = rows;
    const sob = Object.values(this.best).reduce((x, y) => x + y, 0), h = S.hotkeys || {};
    $('#tPbInfo').innerHTML = (this.pb ? `Personal best <b>${this.fmt(this.pb.total)}</b>${this.pb.char ? ' (' + esc(this.pb.char) + ')' : ''}${sob ? ' · sum of best acts ' + this.fmt(sob) : ''}` : 'No personal best yet.')
      + `<br>Hotkeys: ${[['start / pause', h.timerPause], ['stop', h.timerFinish], ['split', h.timerSplit], ['reset', h.timerReset]].filter((x) => x[1]).map((x) => '<b>' + esc(x[1]) + '</b> ' + x[0]).join(' · ') || 'none set'} (change under ⚙)`;
    // mini timer (collapsed form)
    $('#mtAct').textContent = !r ? 'READY' : r.end != null ? 'DONE' : paused ? 'PAUSED' : 'ACT ' + Math.min(r.act, this.ACTS);
    $('#mtTime').textContent = this.fmt(total, false, true);
    showOn('#mtPlay', play); showOn('#ctPlay', play);
    const a = r ? (r.end != null ? Math.max(1, ...Object.keys(r.splits).map(Number)) : r.act) : 0, pbc = this.pb?.splits?.[a];
    $('#mtDelta').innerHTML = r && pbc != null ? `<span class="${total - pbc <= 0 ? 'ahead' : 'behind'}">${this.fmt(total - pbc, true)}</span>` : '';
    $('#miniTimer').classList.toggle('running', !!r && r.end == null && !paused);
    $('#miniTimer').classList.toggle('paused', paused);
    // compact mode shows the same as one line, only while a run is going (or paused). A finished run is not kept up there: its time is in the toast and on the Timer tab
    const done = !!r && r.end != null;
    $('#compactTimer').classList.toggle('hidden', !r || done || !store.get('timer.compact', true));
    $('#compactTimer').classList.toggle('done', done);
    $('#ctStop').classList.toggle('hidden', done);
    $('#ctPlay').title = done ? 'Start a new run' : 'Pause / resume';
    $('#compactTimer').classList.toggle('paused', paused);
    for (const [to, from] of [['#ctAct', '#mtAct'], ['#ctTime', '#mtTime']]) $(to).textContent = $(from).textContent;
    $('#ctDelta').innerHTML = $('#mtDelta').innerHTML;
  }
};

// ═════════════════════════════════════════════════════════════════════════
// XP PENALTY
// ═════════════════════════════════════════════════════════════════════════
// recommended levels per zone (GuyThatDies' campaign-EXP guide)
const Guide = {
  z: {}, async init() { this.z = (await window.api.data('levels'))?.zones || {}; },
  norm(n) { return String(n || '').toLowerCase().replace(/\s*\(.*?\)|\s*—.*$/g, '').replace(/^the /, '').trim(); },
  get(name) { const n = this.norm(name); for (const k in this.z) if (this.norm(k) === n) return this.z[k]; return null; },
  // compare the character level with the guide's entry level
  status(g, L) { if (!g?.lvl || !L) return ''; const diff = L - g.lvl; return diff >= 0 ? 'good' : diff >= -1 ? 'warn' : 'bad'; },
  line(name, L) {
    const g = this.get(name); if (!g) return '';
    const st = this.status(g, L);
    const lvl = g.lvl ? `<b>Guide: be Lv ${g.lvl}</b>${L ? ` <span class="gs ${st}">${st === 'good' ? '✓ you are ' + L : st === 'warn' ? 'you are ' + L + ' — close' : 'you are ' + L + ' — level a bit first'}</span>` : ''}` : '';
    return (g.great ? '<span class="great">⚡ great EXP zone</span>' : '') + lvl;
  },
  html(name, L) {
    const g = this.get(name); if (!g) return '';
    return `<div class="guide">${this.line(name, L)}${g.note ? `<div class="gn">${esc(g.note)}</div>` : ''}</div>`;
  }
};

const Xp = {
  logOk: null,
  char: store.get('xp.char', null),   // { name, level }
  area: store.get('xp.area', null),   // { level, id, name }
  manual: { char: null, area: null },
  safe(L) { return 3 + Math.floor(L / 16); },
  // PoE2 experience multiplier (poe2wiki.net "Experience"; GuyThatDies' campaign-EXP guide, valid up to level 65):
  // ((L + 5) / (L + 5 + d^2.5))^1.3, d = levels outside the threshold 3 + floor(L / 16)
  mult(L, A) {
    const d = Math.max(Math.abs(L - A) - this.safe(L), 0);
    if (!d) return 1;
    return Math.max(0.01, Math.pow((L + 5) / (L + 5 + Math.pow(d, 2.5)), 1.3));
  },
  color(m) { return m >= 0.999 ? 'good' : m >= 0.7 ? 'warn' : 'bad'; },
  init() {
    $('#xpLvlIn').oninput = (e) => { this.manual.char = +e.target.value || null; this.render(); };
    $('#xpAreaIn').oninput = (e) => { this.manual.area = +e.target.value || null; this.render(); };
    $('#xpPill').onclick = () => openInFull(() => {
      $('#tabs [data-tab="settings"]').click();
      $('#setAbout').open = true;
      $('#xpHow').open = true;
      $('#xpHow').scrollIntoView();
    });
    this.render();
  },
  onLevel(d) { this.char = { name: d.name, level: d.level }; store.set('xp.char', this.char); this.manual.char = null; this.render(); if (Campaign.flat.length) Campaign.showZone(Campaign.sel ?? Campaign.cur); },
  // a new character has no level until its first level-up; the old one's would be wrong
  forgetLevel() { this.char = null; store.set('xp.char', null); this.manual.char = null; this.render(); },
  onArea(d) { this.area = { level: d.level, id: d.id, name: '', time: d.time || '' }; this.manual.area = null; this.pendingName = true; store.set('xp.area', this.area); this.render(); },
  // time: when the log said so. A scene line older than the area cannot be its name: the hideout's line is still the newest one when the game has only just logged the new map (a reload then replays the log), and the map's own line follows a moment later
  onZoneName(n, quiet, time) { if (this.area && this.pendingName && !(time && this.area.time && time < this.area.time)) { this.area.name = n; MapRun.setName(this.area.id, n); MapRun.draw(); this.pendingName = false; store.set('xp.area', this.area); this.render(); if (!quiet) this.warn(); if (Campaign.flat.length) Campaign.showZone(Campaign.sel ?? Campaign.cur); } },
  // short warning when you walk into an area that costs XP
  warn() {
    const L = this.char?.level, A = this.area?.level; if (!L || !A) return;
    const m = this.mult(L, A);
    if (m < 0.999) toast(`⚠ XP ${Math.round(m * 100)}% here — area ${A} vs your level ${L} (${A > L ? 'too high' : 'too low'})`, 4000);
  },
  source() {
    const el = $('#xpSource'); if (!el) return;
    if (this.logOk === false) { el.innerHTML = '<span class="bad">○ Game log not connected</span> <span class="muted">— set the Client.txt path under ⚙ so level and area level update by themselves.</span>'; return; }
    if (this.logOk === null) { el.textContent = ''; return; }
    el.innerHTML = '<span class="okc">● Reading from the game log</span> <span class="muted">— ' +
      (this.char?.level ? 'level ' + this.char.level + (this.char.name ? ' (' + esc(this.char.name) + ')' : '') : 'no level-up found yet; fills in at your next level-up') + ' · ' +
      (this.area?.level ? 'area ' + this.area.level : 'enter any area') + '</span>';
  },
  render() {
    this.source();
    const L = this.manual.char || this.char?.level, A = this.manual.area || this.area?.level;
    if (document.activeElement !== $('#xpLvlIn')) $('#xpLvlIn').value = L || '';
    if (document.activeElement !== $('#xpAreaIn')) $('#xpAreaIn').value = A || '';
    $('#xpChar').textContent = L ? `${this.char?.name && !this.manual.char ? this.char.name + ' · ' : ''}Lv ${L}` : 'unknown — level up once or type it below';
    $('#xpArea').textContent = A ? `${this.area?.name && !this.manual.area ? this.area.name + ' · ' : ''}Lv ${A}` : 'enter an area';
    // your level, next to the XP badge in compact mode (the full window has it by your character's name)
    $('#lvPill').innerHTML = `${LV_ICON}<span>${esc(this.char?.level)}</span>`;
    $('#lvTip').innerHTML = `<b>Your level: ${esc(this.char?.level)}</b><p class="go">Click to open your Character page.</p>`;
    $('#lvPill').classList.toggle('hidden', !this.char?.level);
    const pill = $('#xpPill');
    if (!L || !A) { $('#xpPct').textContent = '—'; $('#xpCard').className = 'xpcard'; $('#xpVerdict').textContent = ''; pill.classList.add('hidden'); this.renderTables(L); return; }
    const m = this.mult(L, A), c = this.color(m), s = this.safe(L), diff = A - L;
    $('#xpPct').textContent = Math.round(m * 100) + '%';
    $('#xpCard').className = 'xpcard ' + c;
    $('#xpVerdict').textContent = (L > 65 ? '(rough estimate above level 65) ' : '') + (m >= 0.999
      ? (diff > 0 ? `${diff} above you — full XP, good spot` : diff < 0 ? `${-diff} below you — still full XP (${s + diff >= 1 ? s + diff + ' more and it drops' : 'at the edge'})` : 'same level — full XP')
      : (diff > 0 ? `${diff - s} level${diff - s > 1 ? 's' : ''} too high — survive it or level a bit first` : `${-diff - s} level${-diff - s > 1 ? 's' : ''} too low — move on to a higher area`));
    pill.innerHTML = `${XP_ICON}<span>${Math.round(m * 100)}%</span>`; pill.className = 'pill xp ' + c;
    this.renderTip(L, A, m);
    this.renderTables(L, A);
  },
  // the sum behind the badge, shown while the mouse is over it
  renderTip(L, A, m) {
    const s = this.safe(L), out = Math.abs(A - L) - s;
    $('#xpTip').innerHTML = `<b class="${this.color(m)}">${Math.round(m * 100)}% XP in this area</b>
      <dl><dt>Your level</dt><dd>${L}</dd><dt>Area level</dt><dd>${A}</dd><dt>Full XP</dt><dd>areas ${Math.max(1, L - s)}–${Math.min(100, L + s)}</dd></dl>
      <p>That’s your level ±${s}: 3, plus 1 for every 16 levels.</p>
      ${out > 0 ? `<p class="${this.color(m)}">This area is ${out} level${out > 1 ? 's' : ''} too ${A > L ? 'high' : 'low'}.${L > 65 ? ' The % is a rough estimate above level 65.' : ''}</p>` : ''}
      <p class="go">Click to open the XP guide.</p>`;
  },
  renderRule(L) {
    const bands = [[1, 15], [16, 31], [32, 47], [48, 63], [64, 79], [80, 95], [96, 100]];
    $('#xpRule').innerHTML = bands.map(([a, b]) => `<span class="${L >= a && L <= b ? 'on' : ''}"><b>±${this.safe(a)}</b><small>Lv ${a}${b > a ? '–' + b : '+'}</small></span>`).join('');
  },
  renderTables(L, A) {
    this.renderRule(L);
    if (!L) { $('#xpRange').innerHTML = $('#xpBars').innerHTML = $('#xpMaps').innerHTML = '<div class="muted small">Needs your character level.</div>'; return; }
    const s = this.safe(L), lo = Math.max(1, L - s), hi = Math.min(100, L + s);
    $('#xpRange').innerHTML = `<div class="xprange"><b>Area level ${lo} – ${hi}</b> <span class="muted">(±${s} around Lv ${L})</span></div>`
      + (this.area?.name && !this.manual.area ? Guide.html(this.area.name, L) : '');
    let rows = '';
    for (let a = Math.max(1, L - s - 6); a <= Math.min(100, L + s + 6); a++) {
      const m = this.mult(L, a);
      rows += `<div class="xpbar ${a === A ? 'cur' : ''}"><span class="al">${a}</span><span class="track"><i class="${this.color(m)}" style="width:${Math.max(1, m * 100)}%"></i></span><span class="pc">${Math.round(m * 100)}%</span></div>`;
    }
    $('#xpBars').innerHTML = rows;
    // waystone tier → area level (tier 1 = 65 … tier 16 = 80)
    const tiers = []; for (let t = 1; t <= 16; t++) { const a = 64 + t, m = this.mult(L, a); tiers.push({ t, a, m }); }
    const ok = tiers.filter((x) => x.m >= 0.999);
    $('#xpMaps').innerHTML = L < 55 ? '<span class="muted">Comes into play once you reach the endgame (area level 65+).</span>'
      : ok.length ? `Full XP: <b>Tier ${ok[0].t}–${ok[ok.length - 1].t}</b> <span class="muted">(area ${ok[0].a}–${ok[ok.length - 1].a})</span>` + `<div class="tiers">${tiers.map((x) => `<span class="${this.color(x.m)}" title="area ${x.a}: ${Math.round(x.m * 100)}% XP">T${x.t}</span>`).join('')}</div>`
      : `<span class="bad">No waystone tier gives full XP at Lv ${L}.</span><div class="tiers">${tiers.map((x) => `<span class="${this.color(x.m)}" title="area ${x.a}: ${Math.round(x.m * 100)}% XP">T${x.t}</span>`).join('')}</div>`;
  }
};

// ═════════════════════════════════════════════════════════════════════════
// REGEX BUILDER
// ═════════════════════════════════════════════════════════════════════════
// the copy button: two overlapping sheets (the usual "copy" sign) with an R on the front one
// the buff badge: two chevrons pointing up, the "rank up" / stat-up sign from games
const BUFF_ICON = '<svg class="hb" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M1.2 5.2 6 .4l4.8 4.8-1.5 1.5L6 3.4 2.7 6.7ZM1.2 10 6 5.2 10.8 10 9.3 11.5 6 8.2 2.7 11.5Z" fill="currentColor"/></svg>';
// level: a medal; XP: the letters "XP" drawn as a small emblem
const LV_ICON = '<svg class="hb" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3.5 7 2.2 11.4 6 9.7l3.8 1.7L8.5 7Z" fill="currentColor"/><circle cx="6" cy="4.5" r="3.4" fill="currentColor"/></svg>';
const XP_ICON = '<svg class="hb" width="22" height="14" viewBox="0 0 18 12" aria-hidden="true"><text x="9" y="9.7" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11.5" font-weight="800" letter-spacing=".3" fill="currentColor">XP</text></svg>';
const RX_ICON = '<svg width="19" height="16.8" viewBox="0 0 17 15" aria-hidden="true"><rect x="1" y="1" width="9" height="10" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.4" opacity=".75"/><rect x="5.5" y="3.5" width="10.5" height="10.5" rx="1.6" fill="#2a2012" stroke="currentColor" stroke-width="1.4"/><text x="10.75" y="12" text-anchor="middle" font-size="8.5" font-weight="800" font-family="Consolas, monospace" fill="currentColor">R</text></svg>';
const Regex = {
  mode: 'vendor', vendor: null, relics: [], sel: store.get('rxSel', { vendor: {}, relic: {} }),
  async init() {
    this.vendor = (await window.api.data('vendor')) || { groups: [], presets: {} };
    this.relics = (await window.api.data('relics')) || [];
    Object.keys(this.sel.vendor).forEach((k) => { if (k.startsWith('preset:')) delete this.sel.vendor[k]; }); // old format
    $$('#rxMode button').forEach((b) => (b.onclick = () => {
      this.mode = b.dataset.m; $$('#rxMode button').forEach((x) => x.classList.toggle('on', x === b));
      $('#rxVendor').classList.toggle('hidden', this.mode !== 'vendor'); $('#rxRelic').classList.toggle('hidden', this.mode !== 'relic');
      this.update();
    }));
    const copy = async () => { const s = this.build(); if (!s) return; await window.api.copy(s); toast('Copied — paste into the in-game search (Ctrl+F)'); };
    $('#rxCopy').onclick = copy;
    $('#btnRx').innerHTML = RX_ICON;
    $('#rxTip').onclick = (e) => { // "Custom regex": the Regex tab, in the full window
      if (!e.target.closest('.rxgo')) return;
      openInFull(() => $('#tabs [data-tab="regex"]').click());
    };
    $('#btnRx').onclick = async () => { // the same thing, one click away in compact mode; the icon says it worked
      const b = $('#btnRx'); await copy(); b.textContent = '✔'; clearTimeout(this.rxTick); this.rxTick = setTimeout(() => (b.innerHTML = RX_ICON), 1200);
    };
    $('#rxClear').onclick = () => { this.sel[this.mode] = {}; this.renderLists(); this.update(); };
    this.renderLists(); this.update();
  },
  renderLists() {
    const V = this.vendor, sv = this.sel.vendor;
    const active = this.activePreset();
    let h = `<div class="grp"><h4>Act presets <span class="muted">(click again to clear)</span></h4><div class="chips">${Object.keys(V.presets || {}).map((k) => `<span class="chip preset ${active === k ? 'on' : ''}" data-p="${esc(k)}" title="${esc(this.presetKeys(k).length)} buttons">${esc(k)}</span>`).join('')}</div></div>`;
    const inPreset = new Set(active ? this.presetKeys(active) : []);
    V.groups.forEach((g, gi) => {
      h += `<div class="grp"><h4>${esc(g.name)}${g.type === 'single' ? ' <span class="muted">(pick one)</span>' : g.join === 'and' ? ' <span class="muted">(needs all you pick)</span>' : ''}</h4>${g.note ? `<div class="muted small" style="margin:-2px 0 5px">${esc(g.note)}</div>` : ''}<div class="chips">` +
        g.options.map((o, oi) => `<span class="chip ${sv[gi + ':' + oi] ? 'on' : ''} ${inPreset.has(gi + ':' + oi) ? 'inp' : ''}" data-k="${gi}:${oi}" data-single="${g.type === 'single' ? gi : ''}" title="${esc(o.re)}">${esc(o.label)}</span>`).join('') + '</div></div>';
    });
    h += `<div class="grp"><h4>Custom terms</h4><input id="rxCustom" placeholder="e.g. lacquered|ruby  (separate with |)" value="${esc(sv.custom || '')}"></div>`;
    h += `<div class="grp"><h4>Exclude</h4><input id="rxExcl" placeholder="e.g. quiver  → adds a !quiver filter" value="${esc(sv.excl || '')}"></div>`;
    $('#rxVendor').innerHTML = h;

    const sr = this.sel.relic;
    let r = `<div class="muted small">Pick the relic mods you want. "Any of" highlights relics with at least one; "All of" needs every pick on the same relic.</div>
      <div class="seg" style="margin-top:6px"><button data-j="any" class="${sr._join !== 'all' ? 'on' : ''}">Any of</button><button data-j="all" class="${sr._join === 'all' ? 'on' : ''}">All of</button></div>`;
    for (const kind of ['prefix', 'suffix']) {
      r += `<div class="grp"><h4>${kind === 'prefix' ? 'Prefixes' : 'Suffixes'}</h4><div class="chips">` +
        this.relics.map((m, i) => (m.kind === kind ? `<span class="chip ${sr[i] ? 'on' : ''}" data-r="${i}" title="${esc(m.re)}">${esc(m.mod.replace(/#/g, 'x'))}<span class="sz">${m.sizes.map((s) => s[0]).join('/')}</span></span>` : '')).join('') + '</div></div>';
    }
    r += `<div class="muted small">S/M/L = small, medium, large relic.</div>`;
    $('#rxRelic').innerHTML = r;

    // presets replace the whole button selection (custom terms and exclusions stay)
    $$('#rxVendor .chip.preset').forEach((c) => (c.onclick = () => {
      const name = c.dataset.p, was = this.activePreset();
      Object.keys(sv).forEach((x) => { if (/^\d+:\d+$/.test(x)) delete sv[x]; });
      if (was !== name) this.presetKeys(name).forEach((k) => (sv[k] = true));
      this.renderLists(); this.update();
    }));
    $$('#rxVendor .chip[data-k]').forEach((c) => (c.onclick = () => {
      const k = c.dataset.k, single = c.dataset.single;
      if (single !== '' && single != null) Object.keys(sv).forEach((x) => { if (x.startsWith(single + ':') && x !== k) delete sv[x]; });
      sv[k] = !sv[k]; if (!sv[k]) delete sv[k];
      this.renderLists(); this.update();
    }));
    $('#rxCustom').oninput = (e) => { sv.custom = e.target.value; this.update(); };
    $('#rxExcl').oninput = (e) => { sv.excl = e.target.value; this.update(); };
    $$('#rxRelic .chip').forEach((c) => (c.onclick = () => { const i = c.dataset.r; sr[i] = !sr[i]; if (!sr[i]) delete sr[i]; c.classList.toggle('on', !!sr[i]); this.update(); }));
    $$('#rxRelic [data-j]').forEach((b) => (b.onclick = () => { sr._join = b.dataset.j; this.renderLists(); this.update(); }));
  },
  // "Group|Label" entries of a preset → button keys "groupIndex:optionIndex"
  presetKeys(name) {
    const V = this.vendor, out = [];
    for (const ref of V.presets?.[name] || []) {
      const [gn, label] = ref.split('|'), gi = V.groups.findIndex((g) => g.name === gn), oi = gi >= 0 ? V.groups[gi].options.findIndex((o) => o.label === label) : -1;
      if (oi >= 0) out.push(gi + ':' + oi);
    }
    return out;
  },
  // the preset whose buttons exactly match the current selection (if any)
  activePreset() {
    const cur = Object.keys(this.sel.vendor).filter((k) => /^\d+:\d+$/.test(k) && this.sel.vendor[k]).sort().join(',');
    if (!cur) return null;
    return Object.keys(this.vendor.presets || {}).find((n) => this.presetKeys(n).sort().join(',') === cur) || null;
  },
  build() {
    if (this.mode === 'vendor') {
      // Mods are "any of". The item types group ("types": true) works on top of that: with mods picked, picking some weapon
      // types hides the weapons you did not pick (a "!" term), while armour and jewellery with the mods still show.
      // With no mods picked, the types are simply highlighted.
      // An option with "and": [...] needs all of its terms on the same item (the game ANDs separate quoted terms), so it narrows
      // whatever else is picked instead of adding to it. It is for the combinations that matter, like a flask with two good stats.
      const V = this.vendor, sv = this.sel.vendor, parts = [], types = [], ands = [];
      Object.keys(sv).forEach((k) => {
        if (!sv[k] || !/^\d+:\d+$/.test(k)) return;
        const [gi, oi] = k.split(':').map(Number), g = V.groups[gi], o = g?.options[oi];
        if (o) (Array.isArray(o.and) || g.join === 'and' ? ands : g.types ? types : parts).push(o); // a group with join "and": everything picked in it is needed together
      });
      const mods = parts.map((o) => o.re);
      // the game ANDs quoted terms, so "needs all" stats on top of other picks would ask for one item that has both (a flask with +skills: nothing
      // matches). So with other picks too, those stats are highlighted like the rest (any of), and the note under the text says so. Alone they need all.
      this.mixed = false;
      if (ands.length && (mods.length || types.length || sv.custom)) { this.mixed = true; mods.push(...ands.flatMap((o) => (Array.isArray(o.and) ? o.and : [o.re]))); ands.length = 0; }
      if (sv.custom) mods.push(...sv.custom.split('|').map((s) => s.trim()).filter(Boolean));
      const pickedWeapons = types.filter((o) => o.weapon);
      let hide = [];
      if (mods.length && pickedWeapons.length) {
        const tg = V.groups.find((g) => g.types);
        hide = tg.options.filter((o) => o.weapon && !types.includes(o)).map((o) => o.re);
        mods.push(...types.filter((o) => !o.weapon).map((o) => o.re)); // a picked focus, quiver ... is highlighted along with the mods
      } else mods.push(...types.map((o) => o.re));
      const uniq = [...new Set(mods)];
      const all = [...new Set(ands.flatMap((o) => (Array.isArray(o.and) ? o.and : [o.re])))].map((t) => `"${t}"`);
      let s = [hide.length ? `"!${hide.join('|')}"` : '', uniq.length ? `"${uniq.join('|')}"` : '', ...all].filter(Boolean).join(' ');
      const ex = (sv.excl || '').split('|').map((x) => x.trim()).filter(Boolean);
      if (ex.length) s = `"!${ex.join('|')}"` + (s ? ' ' + s : '');
      return s;
    }
    const sr = this.sel.relic, picks = this.relics.filter((_, i) => sr[i]).map((m) => m.re);
    if (!picks.length) return '';
    return sr._join === 'all' ? picks.map((p) => `"${p}"`).join(' ') : `"${picks.join('|')}"`;
  },
  update() {
    store.set('rxSel', this.sel);
    const s = this.build();
    $('#rxString').textContent = s || 'Pick options below…';
    const l = $('#rxLen'); l.textContent = s ? `${s.length} / 250 characters` : ''; l.classList.toggle('over', s.length > 250);
    const mn = $('#rxMixed'); if (mn) { mn.classList.toggle('hidden', !(this.mode === 'vendor' && this.mixed && s)); }
    this.syncButton();
  },
  // compact mode: a copy button in the header, only while something is picked
  syncButton() {
    if (!this.vendor) return;
    const s = this.build(), b = $('#btnRx');
    b.classList.toggle('hidden', !(Compact.on && s));
    sendHotRect();
    $('#rxTip').innerHTML = `<b>Copy Regex</b><code>${esc(s)}</code><p>Click the button to copy it, then paste it into the in-game search.</p><button class="rxgo" type="button">Custom regex</button>`;
  }
};

// ═════════════════════════════════════════════════════════════════════════
// PRICES (poe.ninja)
// ═════════════════════════════════════════════════════════════════════════
const EXCHANGE_TYPES = ['Currency', 'Fragments', 'Abyss', 'UncutGems', 'LineageSupportGems', 'Essences', 'SoulCores', 'Idols', 'Runes', 'Ritual', 'Expedition', 'Delirium', 'Breach', 'Verisium', 'Forgemarks'];
const STASH_TYPES = ['UniqueWeapons', 'UniqueArmours', 'UniqueAccessories', 'UniqueFlasks', 'UniqueCharms', 'UniqueJewels', 'UniqueSanctumRelics', 'UniqueTablets', 'PrecursorTablets'];
const PRETTY = { Abyss: 'Abyssal Bones', UncutGems: 'Uncut Gems', LineageSupportGems: 'Lineage Supports', SoulCores: 'Soul Cores', Ritual: 'Omens', Delirium: 'Liquid Emotions', Breach: 'Catalysts', UniqueSanctumRelics: 'Unique Relics', UniqueTablets: 'Unique Tablets', PrecursorTablets: 'Precursor Tablets' };
const pretty = (t) => PRETTY[t] || t.replace(/([a-z])([A-Z])/g, '$1 $2');
const Prices = {
  ready: false, rows: [], nm: {}, hc: new Map(), seasons: {}, unit: '', unit2: '', rate2: 0, unitId: store.get('punitId', ''), view: 'list', picks: [], cur: new Map(),
  async ensure() { if (this.ready) return; this.ready = true; await this.init(); },
  freshen() { if (this.ready && this.fetchedAt && Date.now() - this.fetchedAt > 864e5) this.load(); },
  async init() {
    const pk = () => { $('#pcSum').textContent = (S.hotkeys?.priceCheck || 'its hotkey (not set)').replace(/Control/g, 'Ctrl'); $('#pcKey').innerHTML = (S.hotkeys?.priceCheck || 'not set').replace(/Control/g, 'Ctrl').split('+').map((k) => `<kbd>${esc(k)}</kbd>`).join('+'); };
    pk(); this.pk = pk; ItemTip.init();
    $('#pcClip').onclick = async () => {
      const r = await window.api.priceClip();
      if (!r || !r.ok) toast(r && r.seen ? `Not an item on the clipboard: "${r.seen}…" — hover an item in the game, press Ctrl+C, then try again` : 'The clipboard is empty — hover an item in the game, press Ctrl+C, then try again', 6000);
    };
    $('#ptype').innerHTML = `<optgroup label="Currency exchange"><option value="ALL">All of these</option>${EXCHANGE_TYPES.map((t) => `<option value="ex:${t}">${pretty(t)}</option>`).join('')}</optgroup>
      <optgroup label="Items">${STASH_TYPES.map((t) => `<option value="st:${t}">${pretty(t)}</option>`).join('')}</optgroup>`;
    $('#ptype').value = store.get('ptype', 'ALL');
    $('#ptype').onchange = () => { store.set('ptype', $('#ptype').value); this.picks = []; this.load(); };
    $('#league').onchange = () => { this.all = { league: '', rows: [], done: 0, total: 0 }; S.league = $('#league').value; window.api.setSettings({ league: S.league }); this.load(); };
    // wait until typing pauses (300 ms) before filtering or asking for anything; the other lists are only fetched from three letters on
    $('#psearch').oninput = () => { clearTimeout(this.sT); this.sT = setTimeout(() => { if ($('#psearch').value.trim().length >= 3) this.loadAll($('#league').value); this.drawMovers(); this.draw(); }, 300); };
    $('#psort').value = store.get('psort', 'price'); $('#psort').onchange = () => { store.set('psort', $('#psort').value); this.draw(); };
    // the column titles sort too: press one for its first order, again for the other way
    $('#ptable thead').onclick = (e) => { const th = e.target.closest('th[data-s]'); if (!th) return; const cur = $('#psort').value, k = th.dataset.s, next = { name: cur === 'name' ? 'nameDesc' : 'name', price: cur === 'price' ? 'priceAsc' : 'price', change: cur === 'gain' ? 'loss' : 'gain' }[k]; $('#psort').value = next; store.set('psort', next); this.draw(); };
    $('#pmin').value = store.get('pmin', ''); $('#pmax').value = store.get('pmax', '');
    for (const id of ['pmin', 'pmax']) $('#' + id).oninput = () => { store.set(id, $('#' + id).value); clearTimeout(this.pT); this.pT = setTimeout(() => { this.drawMovers(); this.draw(); }, 300); this.drawTypes(); };
    $('#ptypeBtn').onclick = (e) => { e.stopPropagation(); $('#ptypeMenu').classList.toggle('hidden'); };
    document.addEventListener('click', (e) => { if (!e.target.closest('.pftype')) $('#ptypeMenu').classList.add('hidden'); });
    $('#ptypeMenu').onclick = (e) => { const b = e.target.closest('[data-t]'); if (!b) return; const t = b.dataset.t, s = this.typeSel(); store.set('ptypes', !t ? [] : s.includes(t) ? s.filter((x) => x !== t) : [...s, t]); this.drawTypes(); this.drawMovers(); this.draw(); };
    $('#pclear').onclick = () => { store.set('ptypes', []); for (const id of ['pmin', 'pmax']) { $('#' + id).value = ''; store.set(id, ''); } this.drawTypes(); this.drawMovers(); this.draw(); };
    $('#pfull').onclick = () => window.api.openEconomy();
    $('#prefresh').onclick = async () => { $('#prefresh').disabled = true; await this.load(true); $('#prefresh').disabled = false; toast('Prices refreshed. The app asks poe.ninja at most every 15 minutes, and otherwise once a day.', 4000); };
    $('#punit').onchange = () => { this.unitId = $('#punit').value; store.set('punitId', this.unitId); this.drawMovers(); this.draw(); }; // prices, changes and charts all follow this one currency
    $$('#pview button').forEach((b) => (b.onclick = () => { this.view = b.dataset.v; $$('#pview button').forEach((x) => x.classList.toggle('on', x === b)); this.draw(); }));
    $('#pstatus').textContent = 'Loading leagues…';
    const r = await window.api.ninja('/leagues');
    let leagues = [];
    if (r.ok) { const d = r.data; leagues = (Array.isArray(d) ? d : d.leagues || d.economyLeagues || []).map((l) => ({ id: l.id || l.name || l, name: l.name || l.displayName || l.id || l })); }
    if (!leagues.length) leagues = [{ id: 'Standard', name: 'Standard' }];
    $('#league').innerHTML = leagues.map((l) => `<option value="${esc(l.id)}">${esc(l.name)}</option>`).join('');
    $('#league').value = leagues.some((l) => l.id === S.league) ? S.league : leagues[0].id;
    if (!r.ok) $('#pstatus').textContent = 'Could not load leagues: ' + r.error;
    this.load();
  },
  icons: new Map(),
  img(u) { return iconUrl(u); },
  async fetchType(kind, t, league, force) {
    const base = kind === 'ex' ? '/exchange/current/overview' : '/stash/current/item/overview';
    const r = await window.api.ninja(`${base}?league=${encodeURIComponent(league)}&type=${encodeURIComponent(t)}`, force);
    if (!r.ok) throw new Error(r.error);
    // poe.ninja lists item names/icons in d.items (and the reference currencies in core.items)
    const d = r.data, core = d.core || {}, all = [...(core.items || []), ...(d.items || [])], names = new Map(all.map((i) => [i.id, i]));
    for (const it of all) this.nm[it.id] = it.name;
    for (const it of all) if (it.image) this.icons.set(it.id, it.image);
    if (core.primary) { this.unit = names.get(core.primary)?.name || core.primary; this.primaryId = core.primary; this.secondaryId = core.secondary; this.unit2 = core.secondary ? names.get(core.secondary)?.name || core.secondary : ''; this.rate2 = core.rates?.[core.secondary] || 0; this.rates = core.rates || {}; }
    const rows = (d.lines || []).map((l) => {
      const ci = names.get(l.id) || {}, sp = l.sparkline || l.sparkLine || {};
      return { cat: pretty(t), id: l.id, name: l.name || ci.name || l.id, sub: l.baseType || pretty(t), icon: this.img(l.icon || ci.image), v: l.primaryValue ?? l.divineValue ?? 0,
        chRaw: sp.totalChange, sparkRaw: Array.isArray(sp.data) ? sp.data : [], get ch() { return Prices.adj(this).ch; }, get spark() { return Prices.adj(this).data; }, n: l.listingCount, vol: l.volumePrimaryValue || 0, mvc: l.maxVolumeCurrency, mvr: l.maxVolumeRate, det: ci.detailsId, ty: kind === 'ex' ? t : '' };
    });
    if (t === 'Currency') for (const x of rows) this.refRows[x.id] = x; // the currencies themselves, which other items' weekly change is measured in (see adj)
    return { at: r.at, rows };
  },
  // poe.ninja gives the week's change in the currency an item trades most against (an Arcanist's Etcher in Exalted Orbs, say), not in Divine. When Exalted fell 80% in a week,
  // an item that held its price in Exalted shows a big gain, while its price in Divine, and its chart, went down. So the change is converted through that currency's own week:
  // (1 + the item's change in it) × (1 + its change in Divine), which makes the percentage agree with the price in the unit you see and with the chart.
  refRows: {},
  // the week's change in the chosen unit: an item's change in Divine, divided by that unit's own change in Divine (1 + a) / (1 + b)
  adj(r) {
    const p = this.adjP(r), u = this.uid, U = u !== this.primaryId ? this.refRows[u] : null;
    if (!U) return p;
    if (r.id === u) return { ch: 0, data: (p.data || []).map(() => 0) };
    const ud = this.adjP(U).data;
    if (!ud || !p.data || ud.length !== p.data.length || !ud.length) return p;
    const data = p.data.map((x, i) => (x == null || ud[i] == null || 1 + ud[i] / 100 <= 0 ? null : ((1 + x / 100) / (1 + ud[i] / 100) - 1) * 100));
    const last = data[data.length - 1];
    return { ch: last == null ? p.ch : last, data };
  },
  adjP(r, depth = 0) {
    const ref = r.mvc && r.mvc !== this.primaryId && depth < 3 ? this.refRows[r.mvc] : null;
    if (!ref || ref === r) return { ch: r.chRaw, data: r.sparkRaw };
    const rd = this.adjP(ref, depth + 1).data;
    if (!rd || !r.sparkRaw || rd.length !== r.sparkRaw.length || !rd.length) return { ch: r.chRaw, data: r.sparkRaw };
    const data = r.sparkRaw.map((p, i) => (p == null || rd[i] == null ? null : ((1 + p / 100) * (1 + rd[i] / 100) - 1) * 100));
    const last = data[data.length - 1];
    return { ch: last == null ? r.chRaw : last, data };
  },
  // the price history in a given currency. The list's price comes from the market the item trades most in; so when the chart is wanted in another unit (Divine), that market's
  // history is converted through the currency's own history, instead of showing a thin direct market that can disagree with the price in the list.
  async series(h, r, want) {
    const main = r.mvc && r.mvc !== want ? h.find((p) => p.id === r.mvc) : null;
    if (main) {
      const ref = (this.curRows || []).find((x) => x.id === main.id && x.det);
      const hr = ref ? await this.hist(ref).catch(() => null) : null, link = hr && hr.find((p) => p.id === want);
      if (link) {
        const k = new Map(link.pts.map((p) => [p.t, p.v])), pts = main.pts.filter((p) => k.has(p.t)).map((p) => ({ t: p.t, v: p.v * k.get(p.t), vol: p.vol }));
        if (pts.length >= 3) return { id: want, pts };
      }
    }
    return this.seriesFor(h, want);
  },
  // the lists come from poe.ninja at most once a day (the app keeps them); the refresh button asks sooner, but never more than every 15 minutes
  async load(force) {
    const league = $('#league').value, sel = $('#ptype').value;
    if (force || Date.now() - (this.fetchedAt || 0) > 864e5) { this.hc.clear(); this.seasons = {}; this.all = { league: '', rows: [], done: 0, total: 0 }; }
    $('#pstatus').textContent = 'Loading…'; this.rows = [];
    try {
      const jobs = sel === 'ALL' ? EXCHANGE_TYPES.map((t) => ['ex', t]) : [sel.split(':')];
      let at = 0;
      for (const [k, t] of jobs) { const r = await this.fetchType(k, t, league, force); this.rows.push(...r.rows); at = Math.max(at, r.at || 0); }
      this.fetchedAt = at || Date.now();
      // base currencies (for cross-rate checks) — cached, so cheap
      try { const c = sel === 'ex:Currency' || sel === 'ALL' ? { rows: this.rows } : await this.fetchType('ex', 'Currency', league, force); this.cur = new Map(c.rows.map((x) => [x.id, x.v])); if (this.primaryId) this.cur.set(this.primaryId, 1); this.curRows = c.rows; this.drawMovers(); } catch {}
      this.rows.sort((a, b) => b.v - a.v);
      this.stat = `${this.rows.length} entries · updated ${at ? new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'now'}`; this.paintStatus(); this.loadSeason(league);
    } catch (e) { this.stat = ''; $('#pstatus').textContent = 'poe.ninja error: ' + e.message; }
    if ($('#psearch').value.trim().length >= 3) this.loadAll(league);
    this.draw();
  },
  fmt(v) { if (v == null || !isFinite(v)) return '—'; if (v >= 100) return Math.round(v).toLocaleString(); if (v >= 1) return v.toFixed(2).replace(/\.?0+$/, ''); if (v >= 0.01) return v.toFixed(3).replace(/\.?0+$/, ''); return v.toPrecision(2); },
  // value in the unit currently shown (primary or secondary)
  // the currency everything is shown in: the one picked at the top (Divine, Exalted, Chaos), else poe.ninja's own (Divine). A price is kept in Divine; it is converted when shown.
  rateOf(id) { return id === this.primaryId ? 1 : (this.rates && this.rates[id]) || 0; },
  val(v) { return v * (this.rateOf(this.uid) || 1); },
  get uid() { return this.unitId && this.rateOf(this.unitId) ? this.unitId : this.primaryId; },
  get uname() { return this.nm[this.uid] || (this.uid === this.primaryId ? this.unit : this.uid); },
  units() { return [this.primaryId, ...Object.keys(this.rates || {})].filter((id, i, a) => id && this.rateOf(id) && a.indexOf(id) === i); },
  // price + small currency picture (falls back to the unit's name)
  money(v) { const ic = this.icons.get(this.uid); return `${this.fmt(this.val(v))}${ic ? iconHtml(ic, this.uname, 'ui') : ` <span class="muted">${esc(this.uname || '')}</span>`}`; },
  spark(data) {
    const d = data.filter((x) => x != null); if (d.length < 2) return '';
    const mn = Math.min(...d), mx = Math.max(...d), w = 54, h = 14, k = mx - mn || 1;
    const pts = d.map((y, i) => `${((i / (d.length - 1)) * w).toFixed(1)},${(h - ((y - mn) / k) * h).toFixed(1)}`).join(' ');
    const up = d[d.length - 1] >= d[0];
    return `<svg class="spark" width="${w}" height="${h}"><title>Last 7 days. Click the row for the full chart.</title><polyline points="${pts}" fill="none" stroke="${up ? '#6cbf6a' : '#d2553f'}" stroke-width="1.4"/></svg>`;
  },
  // a small real chart in the row: the last 7 days as prices (poe.ninja gives them as % change from the first day, so the prices are worked out from today's price), the start level dashed, the days in the tooltip
  rowChart(r) {
    const d = r.spark || [], pts = []; let lastPct = null;
    d.forEach((p, i) => { if (p != null && isFinite(p)) { pts.push({ i, p }); lastPct = p; } });
    if (pts.length < 2 || !(r.v > 0) || 1 + lastPct / 100 <= 0) return '';
    const base = this.val(r.v) / (1 + lastPct / 100), n = d.length, W = 112, H = 52, px = 4, py = 5, up = lastPct >= pts[0].p;
    const vals = pts.map((q) => base * (1 + q.p / 100)), mn = Math.min(...vals, base), mx = Math.max(...vals, base), k = mx - mn || 1;
    const X = (i) => px + (i / Math.max(1, n - 1)) * (W - px * 2), Y = (v) => py + (1 - (v - mn) / k) * (H - 12 - py * 2);
    const line = pts.map((q, j) => X(q.i).toFixed(1) + ',' + Y(vals[j]).toFixed(1)).join(' '), col = up ? '#6cbf6a' : '#d2553f', by = Y(base).toFixed(1);
    const bot = H - 12 - py, area = 'M' + X(pts[0].i).toFixed(1) + ',' + bot + ' L' + line.replace(/ /g, ' L') + ' L' + X(pts[pts.length - 1].i).toFixed(1) + ',' + bot + ' Z', d0 = new Date(Date.now() - (n - 1) * 864e5).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    const day = (q) => new Date(Date.now() - (n - 1 - q.i) * 864e5).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    const tip = 'Last 7 days (in ' + (this.uname || 'the unit') + '):\n' + pts.map((q, j) => day(q) + '   ' + this.fmt(vals[j])).join('\n') + '\nClick the row for the full chart.';
    const last = pts[pts.length - 1];
    return '<svg class="rowchart" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '"><title>' + esc(tip) + '</title><line x1="' + px + '" x2="' + (W - px) + '" y1="' + by + '" y2="' + by + '" class="rb"/><path d="' + area + '" fill="' + col + '" opacity=".16"/><polyline points="' + line + '" fill="none" stroke="' + col + '" stroke-width="1.6" stroke-linejoin="round"/>' + pts.map((q, j) => '<circle cx="' + X(q.i).toFixed(1) + '" cy="' + Y(vals[j]).toFixed(1) + '" r="1.6" fill="' + col + '"/>').join('') + '<circle cx="' + X(last.i).toFixed(1) + '" cy="' + Y(vals[vals.length - 1]).toFixed(1) + '" r="3" fill="' + col + '"/>' + '<text x="' + px + '" y="' + (H - 2) + '" class="rd">' + d0 + '</text><text x="' + (W - px) + '" y="' + (H - 2) + '" class="rd" text-anchor="end">Today</text></svg>';
  },
  // a search looks through every category, not only the one on show: the other lists are fetched once (poe.ninja is asked at most once a day per list) and kept
  all: { league: '', rows: [], done: 0, total: 0 },
  async loadAll(league) {
    const A = this.all;
    if (A.league === league) return; // already loaded, or on its way
    const jobs = [...EXCHANGE_TYPES.map((t) => ['ex', t]), ...STASH_TYPES.map((t) => ['st', t])];
    const mine = (this.all = { league, rows: [], done: 0, total: jobs.length });
    for (const [k, t] of jobs) {
      if (this.all !== mine) return;
      // lists already on screen are reused as they are; the others come from the app's own copy (kept up to a day, and asked of poe.ninja only when older)
      const have = this.rows.filter((r) => r.cat === pretty(t));
      try { mine.rows.push(...(have.length ? have : (await this.fetchType(k, t, league, false)).rows)); } catch {}
      mine.done++;
      if (this.all === mine && $('#psearch').value.trim() && this.view !== 'alerts' && this.view !== 'saved') { this.drawMovers(); this.draw(); }
    }
  },
  // search, then the order chosen: price, or by the 7-day change (items with no change come last)
  pool() {
    const A = this.all; if (A.league !== $('#league').value || !A.rows.length) return this.rows;
    const seen = new Set(this.rows.map((r) => r.id + '|' + r.name)), more = A.rows.filter((r) => !seen.has(r.id + '|' + r.name));
    return [...this.rows, ...more];
  },
  // what the filters leave: the category (or all of them) and the words typed in the search box. The price list and the gainers and losers at the top both start from this.
  searched() {
    const q = $('#psearch').value.trim().toLowerCase();
    // every word has to appear; an item whose name has the words comes before one that only matches its category
    const ws = q.split(/\s+/).filter(Boolean), hit = (s) => ws.every((w) => s.includes(w));
    let rows = this.rows;
    if (q) { rows = this.pool().filter((r) => hit((r.name + ' ' + r.sub + ' ' + (r.cat || '')).toLowerCase())); rows = rows.sort((a, b) => (hit(b.name.toLowerCase()) - hit(a.name.toLowerCase())) || b.v - a.v); }
    const ts = this.typeSel(); if (ts.length) rows = rows.filter((x) => ts.includes(x.cat)); // the type buttons (only when every list is shown)
    const lo = this.priceBound('pmin'), hi = this.priceBound('pmax'); // in the currency shown at the top
    if (lo != null || hi != null) rows = rows.filter((x) => { const p = this.val(x.v); return (lo == null || p >= lo) && (hi == null || p <= hi); });
    return rows;
  },
  priceBound(id) { if (this.view !== 'list') return null; const v = parseFloat($('#' + id)?.value); return Number.isFinite(v) && v >= 0 ? v : null; },
  // the kinds picked with the type buttons (none picked = every kind); they only count while "All of these" is the category
  typeSel() { return $('#ptype')?.value === 'ALL' ? store.get('ptypes', []).filter((t) => EXCHANGE_TYPES.some((x) => pretty(x) === t)) : []; },
  // the filter bar under the search: which kinds (a menu of tick boxes), the price range, and a button that clears them
  drawTypes() {
    const bar = $('#pfilters'); if (!bar) return;
    const list = this.view === 'list', all = $('#ptype').value === 'ALL', sel = this.typeSel(), lo = this.priceBound('pmin'), hi = this.priceBound('pmax');
    bar.classList.toggle('hidden', !list); $('.pftype', bar).classList.toggle('hidden', !all); $('#pplu').textContent = (this.uname || '').replace(/ Orb$/, '');
    $('#ptypeBtn').textContent = (!sel.length ? 'All types' : sel.length <= 2 ? sel.join(', ') : sel.length + ' types') + ' ▾'; $('#ptypeBtn').classList.toggle('on', sel.length > 0);
    $('#ptypeMenu').innerHTML = '<button type="button" data-t="" class="all">' + (sel.length ? 'Show every type' : '✓ Every type') + '</button>' + EXCHANGE_TYPES.map((t) => `<button type="button" data-t="${esc(pretty(t))}" class="${sel.includes(pretty(t)) ? 'on' : ''}"><i>${sel.includes(pretty(t)) ? '✓' : ''}</i>${esc(pretty(t))}</button>`).join('');
    $('#pclear').classList.toggle('hidden', !(sel.length || lo != null || hi != null));
  },
  filtered() {
    const by = $('#psort')?.value || 'price', rows = this.searched();
    if (by === 'price') return rows;
    if (by === 'priceAsc') return rows.slice().sort((a, b) => a.v - b.v);
    if (by === 'name' || by === 'nameDesc') return rows.slice().sort((a, b) => a.name.localeCompare(b.name) * (by === 'name' ? 1 : -1));
    const key = (r) => (r.ch == null || !isFinite(r.ch) ? null : by === 'gain' ? r.ch : by === 'loss' ? -r.ch : Math.abs(r.ch));
    return rows.slice().sort((a, b) => { const x = key(a), y = key(b); return x == null ? (y == null ? 0 : 1) : y == null ? -1 : y - x; });
  },
  draw() {
    const opts = this.units().map((id) => '<option value="' + esc(id) + '">' + esc((this.nm[id] || id).replace(/ Orb$/, '')) + '</option>').join('');
    if ($('#punit').dataset.o !== opts) { $('#punit').innerHTML = opts; $('#punit').dataset.o = opts; }
    $('#punit').value = this.uid; $('#punit').title = 'Show prices, changes and charts in this currency';
    $('#ptable').classList.toggle('hidden', this.view !== 'list');
    $('#pheat').classList.toggle('hidden', this.view !== 'heat');
    $('#pflip').classList.toggle('hidden', this.view !== 'flip');
    const al = this.view === 'alerts', sv = this.view === 'saved', away = al || sv; // these two pages have no price list, search or season box
    $('#palerts').classList.toggle('hidden', !al); $('#psaved').classList.toggle('hidden', !sv); $('#psearch').classList.toggle('hidden', away); $('.prow', $('#tab-prices')).classList.toggle('hidden', away); $('#pstatus').classList.toggle('hidden', away);
    $('#pseason').classList.toggle('hidden', away || !this.seasonHtml); if ($('#prates')) $('#prates').classList.toggle('hidden', away || !$('#prates').firstChild); if ($('#pmovers')) $('#pmovers').classList.toggle('hidden', away || !$('#pmovers').firstChild); $('.pchint', $('#tab-prices')).classList.toggle('hidden', sv);
    if (away) { $('#pfilters').classList.add('hidden'); $('#pcompare').classList.add('hidden'); $('#pdetail').classList.add('hidden'); if ($('#heatLegend')) $('#heatLegend').classList.add('hidden'); return al ? this.drawAlerts() : this.drawSaved(); }
    $('#pstatus').classList.remove('hidden');
    this.drawTypes();
    this.drawCompare();

    if ($('#heatLegend')) $('#heatLegend').classList.toggle('hidden', this.view !== 'heat');
    if (this.view === 'heat') return this.drawHeat();
    if (this.view === 'flip') return this.drawFlip();
    const by = $('#psort')?.value || 'price', sk = { name: 'name', nameDesc: 'name', price: 'price', priceAsc: 'price', gain: 'change', loss: 'change', move: 'change' }[by];
    $$('#ptable thead th[data-s]').forEach((th) => { const on = th.dataset.s === sk; th.classList.toggle('sorted', on); th.dataset.dir = on ? { name: '▲', nameDesc: '▼', price: '▼', priceAsc: '▲', gain: '▼', loss: '▲', move: '▼' }[by] : ''; });
    const rows = this.filtered().slice(0, 250), q = $('#psearch').value.trim(), A = this.all, left = q && A.league === $('#league').value && A.done < A.total;
    $('#ptable tbody').innerHTML = rows.map((r) => `<tr data-id="${esc(r.id + '|' + r.name)}" class="${this.picks.some((p) => p.id === r.id && p.name === r.name) ? 'pick' : ''}">
      <td class="ic">${iconHtml(r.icon, r.name)}</td>
      <td>${esc(r.name)}<div class="muted small">${esc(r.sub)}${q && r.cat && r.cat !== r.sub ? ' · ' + esc(r.cat) : ''}${r.n ? ' · ' + r.n + ' listed' : ''}</div></td>
      <td class="cht">${this.rowChart(r)}</td>
      <td class="v">${this.money(r.v)}</td>
      <td class="ch ${r.ch > 0 ? 'up' : r.ch < 0 ? 'down' : ''}" title="Change over the last 7 days. Click the row for the full chart.">${r.ch != null ? (r.ch > 0 ? '+' : '') + Math.round(r.ch) + '%<small>in 7 days</small>' : ''}</td>
    </tr>`).join('') + (left ? `<tr class="more"><td colspan="5" class="muted small">Searching the other categories… ${A.done}/${A.total}</td></tr>` : '') || `<tr><td class="muted">${this.rows.length ? 'No match in any category. Rare items, and items with random mods, are not tracked here: price check them in the game instead.' : ''}</td></tr>`;
    $$('#ptable tr[data-id]').forEach((tr) => (tr.onclick = () => this.pick(tr.dataset.id)));
  },
  pick(key) {
    const [id, ...n] = key.split('|'), name = n.join('|'), r = this.pool().find((x) => x.id === id && x.name === name); if (!r) return;
    const i = this.picks.findIndex((p) => p === r);
    if (i >= 0) this.picks.splice(i, 1); else { this.picks.push(r); if (this.picks.length > 2) this.picks.shift(); }
    this.draw();
  },
  // 🔔 item alerts: searches saved from the price check popup, checked in the background by the app
  async drawAlerts() {
    clearTimeout(this.alT);
    if (this.view !== 'alerts') return;
    const box = $('#palerts'), r = await window.api.alertList();
    const ago = (t) => { if (!t) return 'not checked yet'; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'checked just now' : m < 60 ? `checked ${m} min ago` : `checked ${Math.round(m / 60)} h ago`; };
    const cur = { divine: 'Divine Orb', chaos: 'Chaos Orb' };
    const head = `<div class="alhead">Get a notification when a <b>new</b> listing of an item appears on the trade site. Set one up from the price check window with <b>🔔 Alert me</b>.</div>
      <div class="row"><label class="small">Check every</label><select id="alMin">${[1, 2, 3, 5, 10, 15].map((n) => `<option value="${n}" ${n === r.minutes ? 'selected' : ''}>${n} min</option>`).join('')}</select>
      <label class="small alsnd"><input type="checkbox" id="alSnd" ${r.sound ? 'checked' : ''}> beep</label></div>`;
    box.innerHTML = head + (r.alerts.length ? r.alerts.map((x) => `<div class="alert${x.paused ? ' paused' : ''}" data-id="${esc(x.id)}">
        <div class="ic">${x.icon ? iconHtml(x.icon, x.name) : '🔔'}</div>
        <div class="alm"><div class="aln">${esc(x.name)}</div>
          <div class="muted small">${x.max ? `at or under ${x.max} ${esc(cur[x.option] || 'Exalted')} · ` : ''}${x.paused ? 'paused' : x.watching ? `watching · ${x.total ?? '?'} listed · ${ago(x.lastCheck)}` : 'looking…'}${x.hits ? ` · ${x.hits} new so far` : ''}</div>
          ${x.last ? `<div class="small alok">Last: ${esc(x.last.text)} (${ago(x.last.at).replace('checked ', '')})</div>` : ''}
          ${x.error ? `<div class="small err">${esc(x.error)}</div>` : ''}</div>
        <div class="alb"><button data-a="open" title="Open the search on the trade site">↗</button><button data-a="pause" title="${x.paused ? 'Resume' : 'Pause'}">${x.paused ? '▶' : '⏸'}</button><button data-a="del" title="Remove this alert">✕</button></div>
      </div>`).join('') : '<div class="muted alempty">No alerts yet. Price check an item, then press <b>🔔 Alert me</b>.</div>');
    $('#alMin').onchange = () => window.api.alertConfig({ minutes: +$('#alMin').value });
    $('#alSnd').onchange = () => window.api.alertConfig({ sound: $('#alSnd').checked });
    box.querySelectorAll('.alert').forEach((row) => row.querySelectorAll('button').forEach((b) => (b.onclick = async () => {
      const id = row.dataset.id, k = b.dataset.a;
      if (k === 'open') window.api.alertOpen(id);
      else if (k === 'pause') await window.api.alertPause(id, !row.classList.contains('paused'));
      else if (k === 'del') await window.api.alertRemove(id);
      this.drawAlerts();
    })));
    this.alT = setTimeout(() => { if ($('#tab-prices').classList.contains('on')) this.drawAlerts(); }, 15000);
  },
  // ★ Favorites (the view is called 'saved' inside): paste an item copied in the game (Ctrl+C over it) and it is kept and drawn the way the game shows it,
  // with a note you can edit (what it sold for, where it is listed…). The raw text is stored, so nothing is lost.
  saved: store.get('saved.items', []), svOpen: null,
  svSave() { store.set('saved.items', this.saved); },
  // the item text as a card: name in the rarity's colour, then each block of the copied text (properties, requirements, mods)
  itemHtml(text) {
    const clean = (s) => s.replace(/\[([^\]|]*\|)?([^\]]*)\]/g, '$2').replace(/(\d)\((?:-?[\d.]+)-(?:-?[\d.]+)\)/g, '$1').replace(/(\d)\(-?[\d.]+\)/g, '$1').trim();
    const secs = String(text).replace(/\r/g, '').split(/\n-{4,}\n?/).map((s) => s.split('\n').map((l) => l.trim()).filter(Boolean)).filter((s) => s.length);
    return secs.slice(1).map((sec) => '<div class="si-sec">' + sec.map((line) => {
      if (/^\{.*\}$/.test(line)) return ''; // the headers of the advanced copy (Ctrl+Alt+C): "Prefix Modifier …"
      let s = clean(line), tag = '', m;
      if ((m = s.match(/ \((implicit|enchant|rune|desecrated|fractured|crafted|augmented)\)$/))) { s = s.slice(0, -m[0].length); tag = m[1]; }
      if (/^(Corrupted|Unidentified|Mirrored|Split)$/.test(s)) return `<div class="si-bad">${esc(s)}</div>`;
      if (/^(Note|Place into|Right click|Can be|This item|Travel to|Shift click)/i.test(s)) return `<div class="si-flav">${esc(s)}</div>`;
      if ((m = s.match(/^([A-Za-z' ]+): (.+)$/))) return `<div class="si-p">${esc(m[1])}: <b>${esc(m[2])}</b></div>`;
      return `<div class="si-m ${tag === 'augmented' ? '' : tag}">${esc(s)}</div>`;
    }).join('') + '</div>').join('');
  },
  // the name lines and rarity of the copied text
  itemHead(text) {
    const head = String(text).replace(/\r/g, '').split(/\n-{4,}\n?/)[0].split('\n').map((l) => l.trim()).filter(Boolean);
    const rarity = (head.find((l) => /^Rarity:/.test(l)) || '').replace(/^Rarity:\s*/, '');
    const names = head.filter((l) => !/^(Item Class|Rarity):/.test(l)).map((l) => l.replace(/\[([^\]|]*\|)?([^\]]*)\]/g, '$2'));
    return { rarity, name: names[0] || 'Item', base: names[1] || '' };
  },
  // what a sale can be paid in
  SV_CUR: [['divine', 'Divine Orb'], ['exalted', 'Exalted Orb'], ['chaos', 'Chaos Orb'], ['mirror', 'Mirror of Kalandra']],
  // an item written by hand, in the same layout the game copies, so it is drawn like any other
  svText(f) {
    const L = ['Rarity: ' + f.rarity, f.name || f.base || 'Item']; if (f.name && f.base) L.push(f.base);
    const out = [L.join('\n')];
    const props = f.mods.filter((l) => /^[A-Za-z' ]+: /.test(l)), mods = f.mods.filter((l) => !props.includes(l)); // "Spirit: 123" is a property, the rest are mods
    if (props.length) out.push(props.join('\n'));
    if (f.ilvl) out.push('Item Level: ' + f.ilvl);
    if (mods.length) out.push(mods.join('\n'));
    return out.join('\n--------\n');
  },
  svAdd(text, extra) {
    text = String(text || '').replace(/\r/g, '').trim();
    if (!/^(Item Class|Rarity):/m.test(text)) return false;
    const old = extra ? -1 : this.saved.findIndex((x) => x.text === text); // an item built by hand is always new
    if (extra) { const x = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text, note: '', fav: false, at: Date.now(), ...extra }; this.saved.unshift(x); this.saved.length = Math.min(this.saved.length, 200); this.svOpen = x.id; toast('Added to favorites', 2000); }
    else if (old >= 0) { const [x] = this.saved.splice(old, 1); x.at = Date.now(); this.saved.unshift(x); this.svOpen = x.id; toast('That item is already in your favorites', 3000); }
    else { const x = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text, note: '', fav: false, at: Date.now() }; this.saved.unshift(x); this.saved.length = Math.min(this.saved.length, 200); this.svOpen = x.id; toast('Added to favorites', 2000); }
    this.svFx = { id: this.svOpen, kind: 'new' }; this.svSave(); return true;
  },
  drawSaved() {
    const box = $('#psaved');
    if (!box.firstChild) {
      box.innerHTML = `<div class="alhead">Keep the items you want to remember, like a rare you sold or one you want to price later. In the game, point at an item and press <b>Ctrl+C</b>, then paste it here.</div>
        <textarea id="svpaste" rows="2" placeholder="Paste an item here (Ctrl+V)" spellcheck="false"></textarea>
        <div class="row"><button id="svclip" title="Paste whatever you last copied">📋 Paste from clipboard</button><button id="svbuild" title="Write an item in yourself: which item, its mods and what it sold for">✍ Build one by hand</button></div>
        <div id="svform" class="hidden"></div>
        <input id="svq" type="search" placeholder="Find a favorite" class="hidden">
        <div id="svmsg" class="small err hidden"></div><div id="svtotal" class="small hidden"></div><div id="svlist"></div>`;
      $('#svbuild').onclick = () => this.svForm();
      const take = (t) => { const ok = this.svAdd(t); $('#svmsg').classList.toggle('hidden', ok || !String(t).trim()); $('#svmsg').textContent = ok || !String(t).trim() ? '' : 'That does not look like an item copied in the game. Point at an item in the game, press Ctrl+C, then paste.'; if (ok) { $('#svpaste').value = ''; this.drawSaved(); } };
      $('#svpaste').oninput = () => take($('#svpaste').value);
      $('#svclip').onclick = async () => { let t = ''; try { t = await navigator.clipboard.readText(); } catch {} if (!t) { toast('The clipboard is empty. Point at an item in the game, press Ctrl+C, then try again.', 5000); return; } take(t); };
      $('#svq').oninput = () => this.drawSaved();
    }
    const q = $('#svq'), list = $('#svlist'); q.classList.toggle('hidden', this.saved.length < 5);
    const w = q.value.trim().toLowerCase();
    const curName = (id) => (this.SV_CUR.find((c) => c[0] === id) || [id, id])[1], priceTxt = (p) => (p && p.n > 0 ? 'Sold for ' + p.n + ' ' + curName(p.cur) : '');
    const rows = this.saved.filter((x) => !w || (x.text + ' ' + x.note + ' ' + priceTxt(x.price)).toLowerCase().includes(w)).sort((a, b) => (b.fav - a.fav) || b.at - a.at);
    // what the sold ones came to, per currency
    const sums = {}; for (const x of this.saved) if (x.price && x.price.n > 0) sums[x.price.cur] = (sums[x.price.cur] || 0) + x.price.n;
    const tot = $('#svtotal'), keys = Object.keys(sums); tot.classList.toggle('hidden', !keys.length);
    tot.textContent = keys.length ? 'Sold so far: ' + keys.map((k) => Math.round(sums[k] * 100) / 100 + ' ' + curName(k)).join(' + ') + ' (' + this.saved.filter((x) => x.price && x.price.n > 0).length + ' items)' : '';
    if (!this.svNames && !this.svKick) { this.svKick = true; this.svNameList().then(() => this.view === 'saved' && this.drawSaved()); } // the pictures come from the same file as the names
    list.innerHTML = rows.length ? rows.map((x) => {
      const h = this.itemHead(x.text), pic = this.svPic(h), cls = 'r-' + (h.rarity || 'normal').toLowerCase().replace(/[^a-z]/g, '');
      const sold = priceTxt(x.price), note = [sold, x.note].filter(Boolean).join(' · ');
      return `<details class="sv ${cls}${x.fav ? ' pinned' : ''}" data-id="${x.id}"${x.id === this.svOpen ? ' open' : ''}>
        <summary>${pic ? `<img class="svpic" src="${esc(pic)}" alt="" loading="lazy">` : ''}<span class="svn"><b>${esc(h.name)}</b>${h.base && h.base !== h.name ? `<small>${esc(h.base)}</small>` : ''}${note ? `<small class="svnote">${esc(note)}</small>` : ''}</span>
          <button class="svfav${x.fav ? ' on' : ''}" data-a="fav" title="${x.fav ? 'Unpin' : 'Pin to the top of the list'}">${x.fav ? '★' : '☆'}</button><button data-a="edit" title="Change this item">✎</button><button data-a="del" title="Remove from the list">✕</button></summary>
        <div class="svb"><div class="sv-card">${pic ? `<img class="svbig" src="${esc(pic)}" alt="" loading="lazy">` : ''}${this.itemHtml(x.text)}</div>
          <div class="svprice"><label>Sold for</label><input class="svpn" type="number" min="0" step="any" value="${x.price && x.price.n > 0 ? x.price.n : ''}" placeholder="amount"><select class="svpc">${this.SV_CUR.map((c) => `<option value="${c[0]}"${(x.price ? x.price.cur : 'divine') === c[0] ? ' selected' : ''}>${c[1]}</option>`).join('')}</select></div>
          <input class="svnoteIn" value="${esc(x.note)}" maxlength="120" placeholder="Note: where it was listed, who bought it…"></div></details>`;
    }).join('') : `<div class="muted alempty">${this.saved.length ? 'No match.' : 'No favorites yet.'}</div>`;
    list.querySelectorAll('.sv').forEach((d) => {
      const x = this.saved.find((s) => s.id === d.dataset.id);
      d.querySelectorAll('summary button').forEach((b) => (b.onclick = (e) => {
        e.preventDefault(); e.stopPropagation();
        if (b.dataset.a === 'edit') { this.svForm(x.id); return; }
        if (b.dataset.a === 'fav') { x.fav = !x.fav; if (x.fav) this.svFx = { id: x.id, kind: 'pin' }; } else this.saved.splice(this.saved.indexOf(x), 1);
        this.svSave(); this.drawSaved();
      }));
      d.ontoggle = () => { if (d.open) this.svOpen = x.id; else if (this.svOpen === x.id) this.svOpen = null; };
      d.querySelector('.svnoteIn').onchange = (e) => { x.note = e.target.value.trim(); this.svSave(); this.drawSaved(); };
      const setPrice = () => { const n = parseFloat(d.querySelector('.svpn').value); x.price = n > 0 ? { n, cur: d.querySelector('.svpc').value } : null; this.svSave(); this.drawSaved(); };
      d.querySelector('.svpn').onchange = setPrice; d.querySelector('.svpc').onchange = () => { if (x.price) setPrice(); };
    });
    if (this.svFx) { const f = this.svFx; this.svFx = null; requestAnimationFrame(() => this.svPlay(f)); }
  },
  // the flourish for a favorite: a new one drops in with a gold glow, a pinned one glows and shines; the star spins and throws sparks
  svPlay(f) {
    if (document.hidden || Juice.reduced() || this.view !== 'saved') return;
    const d = [...document.querySelectorAll('#svlist .sv')].find((x) => x.dataset.id === f.id); if (!d) return;
    const cls = f.kind === 'new' ? 'fxnew' : 'fxpin', b = d.querySelector('.svfav');
    d.classList.remove('fxnew', 'fxpin'); void d.offsetWidth; d.classList.add(cls); setTimeout(() => d.classList.remove(cls), 1500);
    if (f.kind === 'new') d.scrollIntoView({ block: 'nearest' });
    if (b) {
      b.classList.add('fxon'); setTimeout(() => b.classList.remove('fxon'), 1000);
      const sp = document.createElement('span'); sp.className = 'favburst'; sp.setAttribute('aria-hidden', 'true');
      sp.innerHTML = [0, 45, 90, 135, 180, 225, 270, 315].map((a) => '<i style="--a:' + a + 'deg"></i>').join(''); b.appendChild(sp); setTimeout(() => sp.remove(), 900);
    }
  },
  // every base item and unique the app has art for, as names to pick from (the file keeps them in lower case)
  async svNameList() {
    if (this.svNames) return this.svNames;
    const a = (await window.api.data('item-art')) || {}, small = /^(of|the|and|for|to|in|on|a)$/;
    const tc = (k) => k.split(' ').map((w, i) => (i && small.test(w) ? w : w.replace(/(^|-)([a-z])/g, (m, p, c) => p + c.toUpperCase()))).join(' ');
    const bases = Object.keys(a.bases || {}).map(tc).sort(), uniques = Object.keys(a.uniques || {}).map(tc).sort();
    return (this.svNames = { bases: [...new Set(bases)], uniques: [...new Set(uniques)], art: { bases: a.bases || {}, uniques: a.uniques || {} } });
  },
  // the picture of an item: a unique by its name, anything else by its base type (a magic item's name has the base inside it)
  svPic(h) {
    const A = this.svNames && this.svNames.art; if (!A) return '';
    const n = h.name.toLowerCase(), b = h.base.toLowerCase();
    let p = (h.rarity === 'Unique' && A.uniques[n]) || A.bases[b] || A.bases[n] || A.uniques[n];
    if (!p) { let best = ''; for (const k in A.bases) if (k.length > best.length && k.length >= 8 && (n.includes(k) || b.includes(k))) best = k; if (best) p = A.bases[best]; }
    return p ? iconUrl('https://cdn.poe2db.tw/image/Art/2DItems/' + p.split('/').map(encodeURIComponent).join('/') + '.webp') : '';
  },
  // an item's text back as the form's fields (for editing): the lines of every block after the name, in order
  svFields(text) {
    const clean = (s) => s.replace(/\[([^\]|]*\|)?([^\]]*)\]/g, '$2').replace(/(\d)\((?:-?[\d.]+)-(?:-?[\d.]+)\)/g, '$1').replace(/(\d)\(-?[\d.]+\)/g, '$1').trim();
    const h = this.itemHead(text), f = { rarity: h.rarity || 'Rare', name: h.base ? h.name : '', base: h.base || h.name, ilvl: 0, mods: [] };
    if (!h.base && h.rarity === 'Unique') { f.name = h.name; f.base = ''; }
    for (const sec of String(text).replace(/\r/g, '').split(/\n-{4,}\n?/).slice(1)) for (const raw of sec.split('\n')) {
      const l = clean(raw.trim()).replace(/ \(augmented\)$/, ''), m = l.match(/^Item Level: (\d+)/);
      if (!l || /^\{.*\}$/.test(l)) continue;
      if (m) f.ilvl = +m[1]; else f.mods.push(l);
    }
    return f;
  },
  // properties that are not mods
  SV_PROPS: ['Spirit: #', 'Armour: #', 'Evasion: #', 'Energy Shield: #', 'Physical Damage: #-#', 'Critical Hit Chance: #%', 'Attacks per Second: #', 'Reload Time: # sec', 'Block chance: #%', 'Quality: +#%', 'Requires: Level #', 'Charm Slots: #'],
  // every mod text the game has (data/mods.json, from the trade site's list), written the way the item shows it: "+# to maximum Mana"
  async svMods() {
    if (this.svModList) return this.svModList;
    const m = (await window.api.data('mods')) || [];
    return (this.svModList = m.map((t) => (/^#%? to /.test(t) ? '+' + t : t)).concat(this.SV_PROPS).map((t) => ({ t, l: t.toLowerCase().replace(/[#+%:]/g, ' ') })));
  },
  // suggestions under the mods box for the line you are typing. Numbers you typed go in place of the #; what is left is selected,
  // and Tab jumps to the next one. Arrow keys + Enter (or a click) pick one.
  svSuggest(ta, box) {
    let list = [], sel = -1, shown = [];
    this.svMods().then((m) => (list = m));
    const line = () => { const v = ta.value, p = ta.selectionStart, a = v.lastIndexOf('\n', p - 1) + 1; let b = v.indexOf('\n', p); if (b < 0) b = v.length; return { a, b, text: v.slice(a, b) }; };
    const hide = () => { box.classList.add('hidden'); sel = -1; shown = []; };
    const mark = () => [...box.children].forEach((c, i) => { c.classList.toggle('on', i === sel); if (i === sel) c.scrollIntoView({ block: 'nearest' }); });
    const show = () => {
      const q = line().text.replace(/[+\-]?\d+(?:\.\d+)?%?/g, ' ').replace(/[#:]/g, ' ').toLowerCase().split(/\s+/).filter(Boolean);
      if (q.join('').length < 2) return hide();
      const rank = (a) => a.sort((x, y) => (y.l.trim().startsWith(q[0]) - x.l.trim().startsWith(q[0])) || x.t.length - y.t.length).slice(0, 8);
      shown = rank(list.filter((x) => q.every((w) => x.l.includes(w))));
      // a typo ("warror"): a word of five or more letters also matches a word that starts with its first four
      if (!shown.length) shown = rank(list.filter((x) => { const ws = x.l.split(/\s+/); return q.every((w) => x.l.includes(w) || (w.length >= 5 && ws.some((t) => t.startsWith(w.slice(0, 4))))); }));
      if (!shown.length) return hide();
      sel = -1; box.innerHTML = shown.map((x, i) => '<div data-i="' + i + '">' + esc(x.t) + '</div>').join(''); box.classList.remove('hidden');
    };
    const pick = (i) => {
      const x = shown[i]; if (!x) return; const { a, b, text } = line(), nums = text.match(/\d+(?:\.\d+)?/g) || []; let k = 0;
      const out = x.t.replace(/#/g, () => (k < nums.length ? nums[k++] : '#'));
      ta.value = ta.value.slice(0, a) + out + ta.value.slice(b); ta.focus();
      const first = out.indexOf('#'); if (first >= 0) ta.setSelectionRange(a + first, a + first + 1); else ta.setSelectionRange(a + out.length, a + out.length);
      hide();
    };
    ta.addEventListener('input', show);
    ta.addEventListener('keydown', (e) => {
      const open = !box.classList.contains('hidden');
      if (open && e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % shown.length; mark(); }
      else if (open && e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + shown.length) % shown.length; mark(); }
      else if (open && sel >= 0 && (e.key === 'Enter' || e.key === 'Tab')) { e.preventDefault(); pick(sel); }
      else if (open && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); hide(); }
      else if (e.key === 'Tab' && !e.shiftKey) { const { a, text } = line(), j = text.indexOf('#', ta.selectionEnd - a); if (j >= 0) { e.preventDefault(); ta.setSelectionRange(a + j, a + j + 1); } }
    });
    ta.addEventListener('blur', () => setTimeout(hide, 150));
    box.addEventListener('mousedown', (e) => { const d = e.target.closest('[data-i]'); if (d) { e.preventDefault(); pick(+d.dataset.i); } });
  },
  // the "build one by hand" form: which item it was, its mods, what it sold for
  svForm(editId) {
    const f = $('#svform'), ed = editId ? this.saved.find((x) => x.id === editId) : null;
    if (!ed && !f.classList.contains('hidden')) { f.classList.add('hidden'); return; }
    f.innerHTML = `<div class="svf">
      <div class="row"><select id="sfr" title="Rarity"><option>Rare</option><option>Unique</option><option>Magic</option><option>Normal</option></select><input id="sfn" list="svnames" placeholder="Item name, e.g. Mind Crusher" maxlength="80" autocomplete="off"><datalist id="svnames"></datalist></div>
      <div class="row"><input id="sfb" list="svbases" placeholder="What it is, e.g. Rattling Sceptre" maxlength="80" autocomplete="off"><datalist id="svbases"></datalist><input id="sfi" type="number" min="1" max="100" placeholder="Item level"></div>
      <div class="svta"><textarea id="sfm" rows="4" placeholder="Properties and mods, one per line. Start typing a mod, e.g. &quot;max mana&quot;, and pick it from the list&#10;e.g.&#10;Spirit: 123&#10;+122 to maximum Mana" spellcheck="false" autocomplete="off"></textarea><div id="sfsug" class="hidden"></div></div>
      <div class="row svprice"><label>Sold for</label><input id="sfp" type="number" min="0" step="any" placeholder="amount" title="Leave empty if it has not sold"><select id="sfc">${this.SV_CUR.map((c) => `<option value="${c[0]}">${c[1]}</option>`).join('')}</select></div>
      <div class="row"><button id="sfok" class="main">${ed ? 'Save changes' : 'Add to favorites'}</button><button id="sfno">Cancel</button><span id="sfmsg" class="small err"></span></div></div>`;
    f.classList.remove('hidden'); $('#sfn').focus();
    if (ed) { // editing: the fields start as the item is now
      const v = this.svFields(ed.text); if (![...$('#sfr').options].some((o) => o.value === v.rarity)) $('#sfr').add(new Option(v.rarity));
      $('#sfr').value = v.rarity; $('#sfn').value = v.name; $('#sfb').value = v.base; $('#sfi').value = v.ilvl || ''; $('#sfm').value = v.mods.join(String.fromCharCode(10));
      if (ed.price) { $('#sfp').value = ed.price.n; $('#sfc').value = ed.price.cur; }
      f.scrollIntoView({ block: 'nearest' });
    }
    // the names to pick from: every base item and unique the app knows (data/item-art.json), and what poe.ninja prices
    this.svNameList().then((L) => {
      const opt = (arr) => arr.map((n) => `<option value="${esc(n)}">`).join('');
      const priced = [...new Set(this.pool().map((r) => r.name))].filter((n) => !L.uniques.includes(n) && !L.bases.includes(n));
      if ($('#svbases')) { $('#svbases').innerHTML = opt(L.bases); $('#svnames').innerHTML = opt(L.uniques) + opt(L.bases) + opt(priced.slice(0, 1500)); }
    });
    $('#sfn').onchange = async () => { // a unique's name: the rarity follows; a base item's name typed in the name box: it moves to "what it is"
      const L = await this.svNameList(), v = $('#sfn').value.trim().toLowerCase();
      if (L.uniques.some((u) => u.toLowerCase() === v)) $('#sfr').value = 'Unique';
    };
    this.svSuggest($('#sfm'), $('#sfsug'));
    $('#sfno').onclick = () => f.classList.add('hidden');
    $('#sfok').onclick = async () => {
      let name = $('#sfn').value.trim(), base = $('#sfb').value.trim();
      const L = await this.svNameList(); // "Rattling Sceptre" typed as the name is the item it is, not a name a rare was given
      if (name && !base && L.bases.some((b) => b.toLowerCase() === name.toLowerCase()) && $('#sfr').value !== 'Unique') { base = L.bases.find((b) => b.toLowerCase() === name.toLowerCase()); name = ''; }
      if (!name && !base) { $('#sfmsg').textContent = 'Give the item a name or say what it is.'; return; }
      const mods = $('#sfm').value.split('\n').map((l) => l.trim()).filter(Boolean), n = parseFloat($('#sfp').value);
      const text = this.svText({ rarity: $('#sfr').value, name, base, ilvl: parseInt($('#sfi').value) || 0, mods });
      const price = n > 0 ? { n, cur: $('#sfc').value } : null;
      if (ed) { ed.text = text; ed.price = price; ed.manual = true; this.svOpen = ed.id; this.svSave(); toast('Changed', 2000); }
      else this.svAdd(text, { manual: true, price });
      f.classList.add('hidden'); this.drawSaved();
    };
  },
  drawCompare() {
    const el = $('#pcompare'), [a, b] = this.picks;
    if (!a) { el.classList.add('hidden'); $('#pdetail').classList.add('hidden'); return; }
    el.classList.remove('hidden');
    el.innerHTML = `<span class="x" title="clear">✕</span>` + (b
      ? `<div class="cmp">${iconHtml(a.icon, a.name)} 1 <b>${esc(a.name)}</b> = <b>${this.fmt(a.v / b.v)}</b> ${iconHtml(b.icon, b.name)} ${esc(b.name)}</div><span class="muted small">1 ${esc(b.name)} = ${this.fmt(b.v / a.v)} ${esc(a.name)}</span>`
      : `<div class="cmp">${iconHtml(a.icon, a.name)} <b>${esc(a.name)}</b> selected — click a second row to compare</div>`);
    $('.x', el).onclick = () => { this.picks = []; this.draw(); };
    this.drawDetail();
  },
  // the row (or currency) behind a "id|name" key, from the list on show or the currency list
  rowByKey(key) {
    const [id, ...n] = key.split('|'), name = n.join('|');
    return this.pool().find((x) => x.id === id && x.name === name) || (this.curRows || []).find((x) => x.id === id && x.name === name) || (this.extra || []).find((x) => x.id === id && x.name === name) || null;
  },
  // ── the three carousels on top: the eight currencies that rose most and fell most this week, for cheap, middle and expensive currency ──
  // "Early / Mid / Late season" is by price: what you use while levelling and starting to craft, what you save for mid-league, and the late-league big spenders.
  TIERS: [
    ['Early season', 0, 0.03, 'Cheap everyday currency, the kind you use while levelling and starting to craft (worth under 0.03 Divine each).', 'Cheap everyday currency, used while levelling and starting to craft.'],
    ['Mid season', 0.03, 1, 'Mid-priced currency (0.03 to 1 Divine each), what most crafting is spent on.', 'Mid-priced currency, what most crafting is spent on.'],
    ['Late season', 1, Infinity, 'The expensive end: currency worth 1 Divine or more each.', 'The expensive end, saved for and spent late in a league.']
  ],
  // the season group of a currency and the reasons for it, specific to this item (the same price rule the carousels use)
  tierIndex(v) { const d = this.divOf(v); return this.TIERS.findIndex(([, lo, hi]) => d >= lo && d < hi); },
  tierOf(r, info) {
    if (!r || r.ty !== 'Currency' || !(r.v > 0)) return '';
    const i = this.tierIndex(r.v), t = this.TIERS[i]; if (!t) return '';
    const d = this.divOf(r.v), short = (k) => this.TIERS[k][0].replace(' season', ''), div = (x) => this.fmt(x) + ' Divine';
    const all = (this.curRows || []).filter((x) => x.ty === 'Currency' && x.v > 0), dear = all.filter((x) => x.v > r.v).length + 1; // 1 = the most expensive
    const ord = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
    const range = t[1] === 0 ? 'under ' + div(t[2]) : t[2] === Infinity ? div(t[1]) + ' or more' : div(t[1]) + ' to ' + div(t[2]);
    const why = [`Worth <b>${div(d)}</b> each, inside ${t[0]}\u2019s range (${range}). ${dear === 1 ? 'The most expensive' : 'The ' + ord(dear) + ' most expensive'} of ${all.length} currencies.`];
    if (r.id === this.primaryId) why[0] = `Worth <b>1 Divine</b>: it is the unit every price here is measured in, and ${t[0]}\u2019s range starts at 1 Divine.`;
    // close to a line: it can change group when the price moves
    const near = [[t[1], i - 1], [t[2], i + 1]].find(([line, k]) => this.TIERS[k] && line > 0 && isFinite(line) && Math.max(d, line) / Math.min(d, line) <= 1.35);
    if (near && r.id !== this.primaryId) why.push(`It is close to the ${short(i)} / ${short(near[1])} line (${div(near[0])}), so it can move between the two as its price changes.`);
    // its family: Lesser / Greater / Perfect versions of one currency
    const base = (n) => n.replace(/^(Lesser|Greater|Perfect) /, ''), rank = (n) => ['Lesser', 'Greater', 'Perfect'].indexOf(n.split(' ')[0]) + 1 || 1.5;
    const fam = all.filter((x) => base(x.name) === base(r.name)).sort((a, b) => rank(a.name) - rank(b.name));
    if (fam.length > 1) why.push('Same currency, stronger versions: ' + fam.map((x) => { const w = x === r || (x.id === r.id && x.name === r.name) ? 'b' : 'span', kind = /^(Lesser|Greater|Perfect) /.test(x.name) ? x.name.split(' ')[0] : 'Plain'; return `<${w}>${kind} ${short(this.tierIndex(x.v))}</${w}>`; }).join(' \u2192 ') + '. Each step up costs more, so the stronger the version, the later it belongs.');
    if (info && info.l >= 2) why.push(`It starts dropping at area level <b>${info.l}</b>${info.l >= 70 ? ', so it mostly turns up in high-level endgame areas.' : '.'}`);
    if (this.divOf(r.vol) < 3 && r.id !== this.primaryId) why.push('Hardly traded, so its price is shaky and it is left out of the carousels.');
    return `<b>${t[0]}</b>${why.map((x) => '<span class="itwhy">' + x + '</span>').join('')}`;
  },
  divOf(v) { // a price in Divine, whatever unit poe.ninja uses
    if (this.primaryId === 'divine') return v;
    const k = this.rates && this.rates.divine; return k ? v * k : v;
  },
  pct(x) { const a = Math.abs(Math.round(x)); return (x > 0 ? '+' : x < 0 ? '−' : '') + (a >= 1000 ? (a / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : a) + '%'; },
  // the three rates everything else is measured in: Exalted and Chaos against Divine, and Exalted against Chaos
  drawRates() {
    const box = $('#prates'); if (!box) return;
    const d = this.primaryId, ex = this.rateOf('exalted'), ch = this.rateOf('chaos');
    if (!d || !ex || !ch) { box.innerHTML = ''; box.classList.add('hidden'); return; }
    const ico = (id) => { const u = this.icons.get(id); return u ? iconHtml(u, this.nm[id] || id, 'ui') : ''; }, name = (id) => (this.nm[id] || id).replace(/ Orb$/, '');
    const one = (from, n, to) => `<span class="prt" title="${esc('1 ' + name(from) + ' buys ' + this.fmt(n) + ' ' + name(to))}"><b>1</b>${ico(from)}<i>=</i><b>${this.fmt(n)}</b>${ico(to)}<small>${esc(name(to))}</small></span>`;
    box.innerHTML = '<span class="ptl">Rates</span>' + one(d, ex, 'exalted') + one('chaos', ex / ch, 'exalted') + one(d, ch, 'chaos');
    box.classList.toggle('hidden', this.view === 'alerts' || this.view === 'saved');
  },
  drawMovers() {
    this.drawRates();
    const box = $('#pmovers'); if (!box) return;
    clearInterval(this.mvT);
    const cur = this.searched().filter((r) => r.ty && r.id !== this.primaryId && r.ch != null && isFinite(r.ch) && r.v > 0 && this.divOf(r.vol) >= 3); // quiet items swing wildly on a few trades, so they are left out
    if (!cur.length) { box.innerHTML = ''; box.classList.add('hidden'); return; }
    const chip = (r) => `<span class="mvc" data-id="${esc(r.id + '|' + r.name)}">${iconHtml(r.icon, r.name)}<b class="${r.ch > 0 ? 'up' : 'down'}">${this.pct(r.ch)}</b></span>`;
    box.innerHTML = this.TIERS.map(([name, lo, hi, tip], i) => {
      const rows = cur.filter((r) => { const d = this.divOf(r.v); return d >= lo && d < hi; });
      const up = rows.filter((r) => r.ch > 0).sort((a, b) => b.ch - a.ch).slice(0, 8), dn = rows.filter((r) => r.ch < 0).sort((a, b) => a.ch - b.ch).slice(0, 8);
      const slide = (cls, mark, word, list, none) => `<div class="sl ${cls}"><span class="mvl" title="${esc(tip + ' Top 8 gainers and losers over the last 7 days. Click to switch.')}"><b>${name.replace(' season', '<span class="ss"> season</span>')}</b><small><i class="${cls === 'g' ? 'up' : 'down'}">${mark}</i> ${word}</small></span><span class="mvr">${list.length ? list.map(chip).join('') : `<span class="muted small">${none}</span>`}</span></div>`;
      return `<div class="mv" data-s="0" data-i="${i}">${slide('g', '▲', 'Gainers', up, 'Nothing rose this week')}${slide('l', '▼', 'Losers', dn, 'Nothing fell this week')}</div>`;
    }).join('');
    box.classList.toggle('hidden', this.view === 'alerts' || this.view === 'saved');
    this.mvTick = 0;
    $$('#pmovers .mv').forEach((m) => (m.onclick = () => { m.dataset.s = m.dataset.s === '0' ? '1' : '0'; }));
    // pressing an item opens its whole price history (the chart set to the whole season); pressing it again closes it
    $$('#pmovers .mvc').forEach((c) => (c.onclick = (e) => {
      e.stopPropagation();
      const r = this.rowByKey(c.dataset.id); if (!r) return;
      if (this.picks.length === 1 && this.picks[0].id === r.id && this.picks[0].name === r.name) this.picks = []; else { store.set('prange', 'all'); this.picks = [r]; }
      this.draw();
    }));
    this.mvT = setInterval(() => { // one carousel turns every 2.5 s, so each one turns every 7.5 s and never all together
      const on = $('#tab-prices').classList.contains('on'), ms = $$('#pmovers .mv'), m = ms[this.mvTick++ % ms.length];
      if (on && m && !m.matches(':hover')) m.dataset.s = m.dataset.s === '0' ? '1' : '0';
    }, 2500);
  },
  paintStatus() { $('#pstatus').textContent = this.stat || ''; $('#pstatus').title = 'Data: poe.ninja, ' + $('#league').value; },
  // how old the league is: poe.ninja keeps a daily price history from the first day of a league, so the oldest day in it is the start
  async loadSeason(league) {
    this.seasonTxt = ''; this.seasonHtml = ''; $('#pseason').innerHTML = '';
    if (/^(HC )?(Standard|Hardcore)$/i.test(league)) { this.paintStatus(); this.draw(); return; }
    let se = this.seasons[league];
    if (se === undefined) {
      se = null;
      try {
        const r = await window.api.ninja('/exchange/current/details?league=' + encodeURIComponent(league) + '&type=Currency&id=exalted-orb');
        const ts = r && r.ok ? (r.data.pairs || []).flatMap((p) => (p.history || []).map((h) => Date.parse(h.timestamp))).filter((x) => x > 0) : [];
        if (ts.length) { const t0 = Math.min(...ts); se = { start: t0, day: Math.max(1, Math.floor((Date.now() - t0) / 864e5) + 1) }; }
      } catch {}
      this.seasons[league] = se;
    }
    if ($('#league').value !== league || !se) { this.paintStatus(); return; }
    const when = new Date(se.start).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    this.seasonTxt = 'season day ' + se.day; this.season = se; this.seasonHtml = this.seasonBox(se, when);
    $('#pseason').innerHTML = this.seasonHtml; this.paintStatus(); $('#pseason').classList.toggle('hidden', this.view === 'alerts' || this.view === 'saved');
  },
  seasonBox(se, when) {
    const d = se.day, stage = d <= 7 ? ['First week', 'Prices swing a lot while few players trade. Exalted and Chaos fall fastest, because they drop in the biggest numbers. Do not hold a pile of them: spend them, or convert them into Divines. One day\u2019s price means little.']
      : d <= 28 ? ['Weeks 2 to 4', 'Exalted keeps sliding against Divine as more of them enter the game; most of the fall is over by about week 4. Divines and rare items settle. Selling extra Exalted early beats waiting.']
        : d <= 70 ? ['Mid season', 'Prices move slowly now. Divine is what to store value in. Items that few people have (Mirror level) tend to creep up as currency piles up.']
          : ['Late season', 'Prices are steady and trades are fewer. Expect gentle drifts, and a rush of selling near the end as players quit.'];
    return '<details><summary><b>Season day ' + d + '</b> <small>' + stage[0] + ' ▾</small></summary><div class="small">' + stage[1] + '<div class="muted">A rule of thumb from past leagues, not a promise. The chart and tips below use this league\u2019s own prices. Click an item in the list to see them.</div></div></details>';
  },
  // the history of one item (every day of the league), cached
  async hist(r) {
    if (!r || !r.det || !r.ty) return null;
    const league = $('#league').value, key = league + '|' + r.ty + '|' + r.det; if (this.hc.has(key)) return this.hc.get(key);
    const res = await window.api.ninja('/exchange/current/details?league=' + encodeURIComponent(league) + '&type=' + encodeURIComponent(r.ty) + '&id=' + encodeURIComponent(r.det));
    const out = res && res.ok ? (res.data.pairs || []).map((p) => ({ id: p.id, pts: (p.history || []).map((h) => ({ t: Date.parse(h.timestamp), v: h.rate, vol: h.volumePrimaryValue || 0 })).filter((x) => x.t > 0 && x.v > 0).sort((a, b) => a.t - b.t) })).filter((p) => p.pts.length) : [];
    if (res && res.ok) this.hc.set(key, out);
    return res && res.ok ? out : null;
  },
  // the price series in the unit you chose (falls back to the currency it trades most against)
  seriesFor(h, wantId) {
    return h.find((p) => p.id === wantId) || h.slice().sort((a, b) => b.pts.length - a.pts.length || b.pts.reduce((x, y) => x + y.vol, 0) - a.pts.reduce((x, y) => x + y.vol, 0))[0] || null;
  },
  async drawDetail(box = $('#pdetail'), r = this.picks.length === 1 ? this.picks[0] : null, own = false) { // own: a chart for an item picked elsewhere (the Atlas tab), not the Market list's pick
    if (!r || (!own && (this.view === 'alerts' || this.view === 'saved'))) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    if (!r.det || !r.ty) { box.innerHTML = '<div class="muted small">The full chart is for items on the currency exchange. For this one, the small line in the list is the last 7 days.</div>'; return; }
    const token = (box._tok = (box._tok || 0) + 1), live = () => token === box._tok && (own || this.picks[0] === r); box.innerHTML = '<div class="muted small">Loading ' + esc(r.name) + '\u2026</div>';
    let h = null; try { h = await this.hist(r); } catch {}
    if (!live()) return;
    if (!h || !h.length) { box.innerHTML = '<div class="muted small">No price history for ' + esc(r.name) + ' yet.</div>'; return; }
    const want = this.uid, S = await this.series(h, r, want), ref = want === this.primaryId ? S : await this.series(h, r, this.primaryId);
    if (!live()) return;
    this.paintDetail(r, S, ref, box); box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  },
  paintDetail(r, S, ref, box = $('#pdetail')) {
    const range = store.get('prange', '14'), N = range === 'all' ? S.pts.length : Math.min(+range, S.pts.length);
    const pts = S.pts.slice(-N), fmtD = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), nm = (id) => this.nm[id] || id, ic = this.icons.get(S.id);
    const first = pts[0], last = pts[pts.length - 1], chg = first && first.v ? ((last.v - first.v) / first.v) * 100 : 0;
    const hi = pts.reduce((a, p) => (p.v > a.v ? p : a), pts[0]), lo = pts.reduce((a, p) => (p.v < a.v ? p : a), pts[0]);
    const btn = [['7', '7 days'], ['14', '14 days'], ['30', '30 days'], ['all', 'Season']].map(([v, l]) => '<button data-pr="' + v + '"' + (v === range ? ' class="on"' : '') + '>' + l + '</button>').join('');
    const whole = range === 'all' || N < +range, days = pts.length;
    const T = this.tips(r, S, ref), unitTxt = (ic ? iconHtml(ic, nm(S.id), 'ui') : '') + ' ' + esc(nm(S.id));
    box.innerHTML = '<div class="pdh"><span class="x" title="Close">\u2715</span>' + iconHtml(r.icon, r.name) + '<b>' + esc(r.name) + '</b> <span class="muted small">in ' + unitTxt + '</span></div>'
      + '<div class="pdr"><div class="seg" id="prange">' + btn + '</div></div>'
      + '<div class="pdp muted small">' + fmtD(first.t) + ' \u2013 ' + fmtD(last.t) + ' \u00b7 ' + days + ' day' + (days === 1 ? '' : 's') + (whole && range !== 'all' ? ' (all the league has so far)' : whole ? ' (the whole season so far)' : '') + '</div>'
      + '<div class="pdc">' + this.chart(pts, S.id) + '<div class="pdtip"></div></div>'
      + '<div class="pds small"><span>Now <b>' + this.fmt(last.v) + '</b></span><span>High <b>' + this.fmt(hi.v) + '</b> <i>' + fmtD(hi.t) + '</i></span><span>Low <b>' + this.fmt(lo.v) + '</b> <i>' + fmtD(lo.t) + '</i></span><span class="' + (chg > 0 ? 'up' : chg < 0 ? 'down' : '') + '">' + (chg > 0 ? '+' : '') + Math.round(chg) + '% over this period</span></div>'
      + (T.items.length ? '<div class="pdt"><div class="pdv ' + T.cls + '">' + T.chip + '</div><ul>' + T.items.map((x) => '<li>' + x + '</li>').join('') + '</ul><div class="muted small">Rules of thumb from this league\u2019s chart and past leagues. Not a promise.</div></div>' : '');
    $('.x', box).onclick = () => { if (box.id === 'atdetail') { Atlas.open = ''; box.classList.add('hidden'); } else { this.picks = []; this.draw(); } };
    $$('#prange button', box).forEach((b) => (b.onclick = () => { store.set('prange', b.dataset.pr); this.paintDetail(r, S, ref, box); }));
    this.chartHover(box, pts, S.id);
  },
  chart(pts, uid) {
    const W = 560, H = 170, L = 46, R = 8, T = 8, B = 20, vh = 22, w = W - L - R, h = H - T - B;
    let mn = Math.min(...pts.map((p) => p.v)), mx = Math.max(...pts.map((p) => p.v)); const pad = (mx - mn) * 0.08 || mx * 0.05 || 1; mn = Math.max(0, mn - pad); mx += pad;
    const X = (i) => L + (pts.length === 1 ? w / 2 : (i / (pts.length - 1)) * w), Y = (v) => T + h - ((v - mn) / (mx - mn)) * (h - vh * 0.4), mv = Math.max(...pts.map((p) => p.vol)) || 1;
    const up = pts[pts.length - 1].v >= pts[0].v, col = up ? '#6cbf6a' : '#d2553f', line = pts.map((p, i) => X(i).toFixed(1) + ',' + Y(p.v).toFixed(1)).join(' ');
    const ticks = [0, 0.5, 1].map((k) => { const v = mn + (mx - mn) * k, y = Y(v); return '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" class="pg"/><text x="' + (L - 5) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end">' + this.fmt(v) + '</text>'; }).join('');
    const nx = Math.min(5, pts.length), xl = Array.from({ length: nx }, (_, k) => Math.round((k / Math.max(1, nx - 1)) * (pts.length - 1))).filter((v, i, a) => a.indexOf(v) === i).map((i) => '<text x="' + X(i).toFixed(1) + '" y="' + (H - 5) + '" text-anchor="' + (i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle') + '">' + new Date(pts[i].t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + '</text>').join('');
    const bw = Math.max(2, Math.min(18, w / pts.length - 2)), bars = pts.map((p, i) => { const bh = Math.max(1, (p.vol / mv) * vh); return '<rect x="' + (X(i) - bw / 2).toFixed(1) + '" y="' + (T + h - bh).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" class="pv"/>'; }).join('');
    const area = 'M' + X(0).toFixed(1) + ',' + (T + h) + ' L' + line.replace(/ /g, ' L') + ' L' + X(pts.length - 1).toFixed(1) + ',' + (T + h) + ' Z';
    return '<svg class="pchart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" data-l="' + L + '" data-w="' + w + '">' + ticks + bars + '<path d="' + area + '" fill="' + col + '" opacity=".14"/><polyline points="' + line + '" fill="none" stroke="' + col + '" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>' + pts.map((p, i) => '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="' + (pts.length > 40 ? 0 : 2.6) + '" fill="' + col + '"/>').join('') + '<line class="pcx" x1="0" x2="0" y1="' + T + '" y2="' + (T + h) + '" style="display:none"/>' + xl + '</svg>';
  },
  chartHover(box, pts, uid) {
    const svg = $('.pchart', box), tip = $('.pdtip', box); if (!svg) return;
    const show = (e) => {
      const rc = svg.getBoundingClientRect(), L = +svg.dataset.l, w = +svg.dataset.w, px = ((e.clientX - rc.left) / rc.width) * 560;
      const i = Math.max(0, Math.min(pts.length - 1, Math.round(((px - L) / w) * (pts.length - 1)))), p = pts[i], prev = pts[i - 1], x = L + (pts.length === 1 ? w / 2 : (i / (pts.length - 1)) * w);
      const cx = $('.pcx', svg); cx.setAttribute('x1', x); cx.setAttribute('x2', x); cx.style.display = '';
      const d = prev ? ((p.v - prev.v) / prev.v) * 100 : null;
      tip.innerHTML = '<b>' + new Date(p.t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) + '</b> \u00b7 ' + this.fmt(p.v) + (d != null ? ' <span class="' + (d > 0 ? 'up' : d < 0 ? 'down' : '') + '">' + (d > 0 ? '+' : '') + d.toFixed(1) + '% on the day before</span>' : '') + ' \u00b7 traded ' + this.fmt(p.vol);
      tip.classList.add('on');
    };
    svg.onmousemove = show; svg.onmouseleave = () => { $('.pcx', svg).style.display = 'none'; tip.classList.remove('on'); };
  },
  // tips: is it worth converting, keeping or selling? From the chart of this league and what community guides report about past leagues
  tips(r, S, ref) {
    const nm = (id) => this.nm[id] || id, pts = S.pts, n = pts.length, cur = pts[n - 1].v, ago = (k) => pts[Math.max(0, n - 1 - k)].v, pc = (k) => (n > 1 ? ((cur - ago(k)) / ago(k)) * 100 : 0);
    const hi = Math.max(...pts.map((p) => p.v)), lo = Math.min(...pts.map((p) => p.v)), pos = hi > lo ? (cur - lo) / (hi - lo) : 0.5;
    const d3 = pc(3), d7 = pc(7), early = this.season ? this.season.day <= 28 : false, day = this.season ? this.season.day : 0;
    const vols = pts.slice(-8).map((p) => p.vol), avgV = vols.slice(0, -1).reduce((a, b) => a + b, 0) / Math.max(1, vols.length - 1), thin = vols.length >= 4 && vols[vols.length - 1] < avgV * 0.3;
    const id = r.id, base = ['exalted', 'chaos', 'alch', 'regal', 'transmute', 'aug', 'chance'].includes(id), pct = (v) => (v > 0 ? '+' : '') + Math.round(v) + '%', unit = nm(S.id);
    const out = [], icon = (t) => t; let chip = 'Nothing to say yet', cls = '';
    if (base) {
      out.push('<b>' + esc(r.name) + '</b> is a working currency: more of it drops than of the higher ones, so it usually <b>loses value against Divine Orbs</b> over a league, most of all in the first weeks. Do not sit on a big stack; convert what you will not spend.');
      chip = 'Worth converting'; cls = 'warn';
      if (n >= 3 && d3 > 15) { out.push('It is <b class="up">up ' + Math.round(d3) + '%</b> in 3 days against ' + esc(unit) + ' (a bounce). A good moment to convert.'); }
      else if (n >= 3 && d3 < -15) { out.push('It has <b class="down">fallen ' + Math.abs(Math.round(d3)) + '%</b> in 3 days against ' + esc(unit) + ' and is still sliding. Waiting costs you; convert soon.'); }
      if (!early && day && n >= 7 && Math.abs(d7) < 8) { out.push('This late in the season it has settled (' + pct(d7) + ' this week), so holding what you need is fine.'); chip = 'Fine to hold'; cls = ''; }
    } else if (id === 'divine') {
      out.push('<b>Divine Orbs</b> are the store of value: they hold their worth against Exalted and Chaos far better. They usually lose value against Mirror of Kalandra over a league, so for a long hold the very top items do better, but they are hard to trade.');
      chip = 'Worth keeping'; cls = 'good';
      if (n >= 3 && d3 > 10) out.push('Up ' + Math.round(d3) + '% in 3 days against ' + esc(unit) + ': selling a few for Exalted now gets a good price.');
    } else if (id === 'mirror') {
      out.push('<b>Mirror of Kalandra</b> tends to <b>climb against Divine</b> as the league goes on and more currency enters the game. A long-term hold, but only a few trade, so selling can take time and the price you see is rough.');
      chip = 'Hold'; cls = 'good';
    } else if (n >= 4) {
      if (pos >= 0.85 && n >= 5) { chip = 'Near its high'; cls = 'warn'; out.push('Close to its highest price this league (' + this.fmt(hi) + '). If you do not need it, selling is good value.'); }
      else if (pos <= 0.15 && n >= 5) { chip = 'Near its low'; cls = 'good'; out.push('Close to its lowest price this league (' + this.fmt(lo) + '). Cheap to buy, and not a good time to sell.'); }
      else if (d3 <= -15) { chip = 'Falling'; cls = 'warn'; out.push('Down ' + Math.abs(Math.round(d3)) + '% in 3 days. To sell, sooner is better; to buy, wait a few days.'); }
      else if (d3 >= 15) { chip = 'Rising'; cls = ''; out.push('Up ' + Math.round(d3) + '% in 3 days. Selling into a rise often pays; buying now is chasing the price.'); }
      else { chip = 'Steady'; cls = ''; out.push('Moving gently (' + pct(d7) + ' this week). No rush either way.'); }
    }
    if (n >= 5 && !base && id !== 'divine' && id !== 'mirror' && day && day <= 7) out.push('It is only day ' + day + ' of the season: prices swing a lot and few trades back them.');
    if (thin) out.push('Far fewer trades than usual today, so today\u2019s price may not be real. Check again tomorrow before a big sale.');
    if (n < 3) out.push('Only ' + n + ' day' + (n === 1 ? '' : 's') + ' of history, too little for a trend.');
    return { chip, cls, items: out };
  },
  heatColor(ch) {
    if (ch == null) return 'rgba(80,72,60,.6)';
    const t = Math.min(1, Math.abs(ch) / 40);
    return ch >= 0 ? `rgba(${Math.round(40 + 20 * t)},${Math.round(70 + 110 * t)},${Math.round(45 + 20 * t)},.92)` : `rgba(${Math.round(70 + 140 * t)},${Math.round(50 + 10 * t)},${Math.round(45)},.92)`;
  },
  drawHeat() {
    const rows = this.filtered().filter((r) => r.v > 0).slice(0, 120);
    if (!rows.length) { $('#pheat').innerHTML = '<div class="muted">No data.</div>'; return; }
    // tile size by trade volume (exchange) or listing count (items)
    const w = (r) => r.vol || r.n || 0, sorted = [...rows].map(w).sort((a, b) => b - a);
    const big = sorted[Math.min(4, sorted.length - 1)], wide = sorted[Math.min(14, sorted.length - 1)];
    $('#pheat').innerHTML = rows.map((r) => {
      const s = w(r), cls = s > 0 && s >= big ? 'big' : s > 0 && s >= wide ? 'wide' : '';
      return `<div class="tile ${cls}" style="background:${this.heatColor(r.ch)}" data-id="${esc(r.id + '|' + r.name)}" title="${esc(r.name)} — ${this.fmt(this.val(r.v))} ${esc(this.uname)}${r.ch != null ? ' · 7d ' + Math.round(r.ch) + '%' : ''}">
        <div class="n">${iconHtml(r.icon, r.name, 'ti')}${esc(r.name)}</div>
        <div><span class="c">${r.ch != null ? (r.ch > 0 ? '+' : '') + Math.round(r.ch) + '%' : '—'}</span> <span style="opacity:.85">${this.money(r.v)}</span></div></div>`;
    }).join('') + '';
    $('#pheat').insertAdjacentHTML('afterend', '');
    $$('#pheat .tile').forEach((t) => (t.onclick = () => { this.pick(t.dataset.id); }));
    if (!$('#heatLegend')) $('#pheat').insertAdjacentHTML('afterend', `<div id="heatLegend" class="legendbar"><span>🟥 falling (7 days)</span><span>bigger tile = more traded</span><span>rising 🟩</span></div>`);
    $('#heatLegend').classList.toggle('hidden', this.view !== 'heat');
  },
  // Flip finder: compares poe.ninja's average value with the rate in the item's most-traded pair.
  flips() {
    const liquid = this.rows.filter((r) => r.vol > 0 && r.v > 0);
    const vols = liquid.map((r) => r.vol).sort((a, b) => a - b), med = vols[Math.floor(vols.length / 2)] || 0;
    const out = [];
    for (const r of liquid) {
      if (r.vol < med || !r.mvc || !r.mvr || r.mvc === r.id) continue;
      const pv = this.cur.get(r.mvc); if (!pv) continue;
      // the rate's direction isn't documented — take the reading that lands closest to the average
      const a = r.mvr * pv, b = pv / r.mvr;
      const implied = Math.abs(Math.log(a / r.v)) < Math.abs(Math.log(b / r.v)) ? a : b;
      const gap = implied / r.v - 1;
      if (Math.abs(gap) >= 0.03 && Math.abs(gap) < 1) out.push({ ...r, implied, gap, pair: this.rows.find((x) => x.id === r.mvc)?.name || r.mvc });
    }
    return out.sort((x, y) => Math.abs(y.gap) - Math.abs(x.gap)).slice(0, 15);
  },
  drawFlip() {
    const f = this.flips();
    const liquid = this.rows.filter((r) => (r.vol || r.n) && r.ch != null);
    const vols = liquid.map((r) => r.vol || r.n).sort((a, b) => a - b), med = vols[Math.floor(vols.length / 2)] || 0;
    const movers = liquid.filter((r) => (r.vol || r.n) >= med);
    const up = [...movers].sort((a, b) => b.ch - a.ch).slice(0, 5), down = [...movers].sort((a, b) => a.ch - b.ch).slice(0, 5);
    const row = (r, right) => `<div class="flip">${iconHtml(r.icon, r.name)}<div>${esc(r.name)}<div class="muted small">${right[1]}</div></div><span class="g ${right[2]}">${right[0]}</span></div>`;
    let h = `<div class="warnbox">Ideas, not guarantees: prices are averages and update about hourly. Check the in-game Currency Exchange before trading.</div>`;
    h += `<h3>Cross-rate gaps</h3>`;
    h += f.length ? f.map((r) => row(r, [
      (r.gap > 0 ? '+' : '') + Math.round(r.gap * 100) + '%',
      r.gap < 0 ? `Cheaper when bought with ${esc(r.pair)} (${this.fmt(this.val(r.implied))} vs avg ${this.fmt(this.val(r.v))} ${esc(this.uname)})`
                : `Sells higher into ${esc(r.pair)} (${this.fmt(this.val(r.implied))} vs avg ${this.fmt(this.val(r.v))} ${esc(this.uname)})`,
      r.gap < 0 ? 'up' : 'gold'])).join('') : `<div class="muted small">No gaps above 3% among liquid items in this category${this.view === 'flip' && $('#ptype').value.startsWith('st:') ? ' (only works for currency-exchange categories)' : ''}.</div>`;
    h += `<h3>Rising (7 days)</h3>` + (up.map((r) => row(r, ['+' + Math.round(r.ch) + '%', this.money(r.v), 'up'])).join('') || '<div class="muted small">—</div>');
    h += `<h3>Falling (7 days)</h3>` + (down.map((r) => row(r, [Math.round(r.ch) + '%', this.money(r.v), 'down'])).join('') || '<div class="muted small">—</div>');
    $('#pflip').innerHTML = h;
  }
};

// ═════════════════════════════════════════════════════════════════════════
// SETTINGS, HEADER
// ═════════════════════════════════════════════════════════════════════════
// the look: Fantasy (the Path of Exile menu style, fantasy.css) or Minimalist (the plain dark one; 'classic' was its first name)
const applyLook = () => document.body.classList.toggle('fantasy', !['minimalist', 'classic'].includes(store.get('look', 'fantasy')));
applyLook();
async function initSettings() {
  S = await window.api.getSettings();
  $('#ver').textContent = 'v' + S.version;
  $('#logPath').value = S.logPath || '';
  const seeThrough = (v) => document.documentElement.style.setProperty('--alpha', v);
  $('#look').value = ['minimalist', 'classic'].includes(store.get('look', 'fantasy')) ? 'minimalist' : 'fantasy'; $('#look').onchange = () => { store.set('look', $('#look').value); applyLook(); };
  $('#opacity').value = S.opacity || 0.94;
  seeThrough(S.opacity || 0.94);
  $('#ninjaBase').value = S.ninjaBase || '';
  Hotkeys.init();
  $('#logAuto').onclick = async () => { const p = await window.api.autodetectLog(); if (p) { $('#logPath').value = p; toast('Found: ' + p); } else toast('Not found — use Browse…'); };
  $('#logPick').onclick = async () => { const p = await window.api.pickLog(); if (p) $('#logPath').value = p; };
  $('#logApply').onclick = async () => showLog(await window.api.startLog($('#logPath').value.trim()));
  $('#opacity').oninput = (e) => { seeThrough(+e.target.value); window.api.setSettings({ opacity: +e.target.value }); };
  $('#leagueSteps').checked = store.get('leagueSteps', true);
  $('#leagueSteps').onchange = () => { store.set('leagueSteps', $('#leagueSteps').checked); toast('Reloading the route…', 1500); setTimeout(() => location.reload(), 400); };
  $('#warnPerm').checked = store.get('warnPerm', true);
  $('#warnPerm').onchange = () => store.set('warnPerm', $('#warnPerm').checked);
  $('#leaveList').checked = store.get('leaveList', false);
  $('#leaveList').onchange = () => { store.set('leaveList', $('#leaveList').checked); if (!$('#leaveList').checked) { Campaign.leaveGis = []; Campaign.drawLeave(); } };
  $('#resetProgress').onclick =() => { Campaign.reset(); toast('Campaign progress reset'); };
  $('#openData').onclick = () => window.api.openDataFolder();
  $('#saveSettings').onclick = async () => {
    S.ninjaBase = $('#ninjaBase').value.trim() || 'https://poe.ninja/poe2/api/economy';
    await window.api.setSettings({ ninjaBase: S.ninjaBase });
    toast('Saved');
  };
  $$('a[data-url]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); window.api.open(a.dataset.url); }));
}
// hotkey editor: click a box and press a combination; it's turned into an Electron accelerator
const Hotkeys = {
  LABELS: [['priceCheck', 'Price check (hover an item)'], ['timerPause', 'Timer: start / pause / resume'], ['timerFinish', 'Timer: stop (finish run)'], ['timerSplit', 'Timer: split (next act)'], ['timerReset', 'Timer: reset'], ['toggle', 'Show / hide overlay'], ['clickThrough', 'Click-through on/off'], ['compact', 'Compact mode on/off'], ['prev', 'Campaign: previous stop'], ['next', 'Campaign: next stop'], ['economy', 'Economy tracker']],
  KEYMAP: { ' ': 'Space', ArrowLeft: 'Left', ArrowRight: 'Right', ArrowUp: 'Up', ArrowDown: 'Down', '+': 'Plus', Escape: 'Esc' },
  init() {
    this.draw(S.hotkeys);
    $('#hkDefaults').onclick = () => { this.draw(S.defaultHotkeys || {}); this.save(); };
    this.status();
  },
  async save() {
    const hk = {}; $$('#hkList input').forEach((i) => (hk[i.dataset.k] = i.value));
    const dup = Object.values(hk).filter((v, i, a) => v && a.indexOf(v) !== i);
    if (dup.length) { toast('Used twice: ' + dup.join(', ')); return; }
    S.hotkeys = { ...S.hotkeys, ...hk };
    const r = await window.api.setSettings({ hotkeys: S.hotkeys });
    toast(r?.fails?.length ? '⚠ Taken by another program: ' + r.fails.join(', ') : '✓ Hotkey saved', 3000);
    this.status(); Timer.render(); Prices.pk && Prices.pk();
  },
  async status() {
    const st = await window.api.hotkeyStatus();
    $$('#hkList .hs').forEach((el) => { const k = el.dataset.k, v = $(`#hkList input[data-k="${k}"]`).value; el.textContent = !v ? '' : st[k] ? '✓' : '✗'; el.className = 'hs ' + (!v ? '' : st[k] ? 'ok' : 'bad'); el.title = !v ? '' : st[k] ? 'Active' : 'Not active: another program uses this key'; });
  },
  draw(h) {
    // the other way to price check starts with the game's own copy key: listed under it, but not one you can change
    const copy = '<span>Copy an item, then “Check copied item” in Market</span><span class="fixed" title="This is the game’s own copy key, so it can’t be changed">Control+C</span><b></b>';
    $('#hkList').innerHTML = this.LABELS.map(([k, label]) => `<span>${esc(label)}</span><input readonly data-k="${k}" value="${esc(h[k] || '')}" placeholder="— none —"><b class="hs" data-k="${k}"></b>${k === 'priceCheck' ? copy : ''}`).join('');
    $$('#hkList input').forEach((inp) => (inp.onkeydown = (e) => {
      e.preventDefault();
      if (e.key === 'Backspace' || e.key === 'Delete') { inp.value = ''; inp.blur(); this.save(); return; }
      if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return; // wait for the real key
      const key = this.KEYMAP[e.key] || (e.key.length === 1 ? e.key.toUpperCase() : e.key);
      const mods = [e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Super'].filter(Boolean);
      if (!mods.length && !/^F\d+$/.test(key)) { toast('Use Ctrl, Alt or Shift with that key (F-keys work alone), so typing in the game still works'); return; }
      inp.value = [...mods, key].join('+'); inp.blur(); this.save();
    }));
  }
};

// ── the hover card on the Market tab: what an item does ──
// The text comes from data/item-info.json (shipped with the app, so nothing is fetched when you hover). If an item turns up that the list does not know (a new league),
// the app downloads the game data once, keeps it, and asks again at most once a month (main.js, itemInfo:refresh).
const ItemTip = {
  info: null, asked: false, el: null, timer: 0, over: null, x: 0, y: 0,
  async lookup(r) {
    if (!this.info) this.info = (await window.api.data('item-info')) || {};
    const k = String(r.name).toLowerCase();
    if (!this.info[k] && r.ty && !this.asked) { this.asked = true; if (await window.api.itemInfoRefresh()) this.info = (await window.api.data('item-info')) || this.info; }
    return this.info[k] || null;
  },
  init() {
    if (this.el) return;
    this.el = document.createElement('div'); this.el.id = 'itip'; this.el.className = 'hidden'; document.body.appendChild(this.el);
    // The row under the pointer is known by its key (id|name), not by the element: a search or a category change draws the list again (many times while the other
    // categories load), and a card tied to the element would be shut and restarted by each redraw and never get to show.
    this.track = (e) => {
      const t = e.target.closest('#ptable tr[data-id], .mvc[data-id], .atd[data-id]'), key = t ? t.dataset.id + (t.localName === 'tr' ? '' : '#' + t.classList[0]) : null;
      this.x = e.clientX; this.y = e.clientY; this.cht = !!e.target.closest('.cht');
      if (key && key === this.over) { // same item: after a redraw, hold on to the new row; after a scroll closed the card, open it again
        if (t !== this.row) { this.row = t; if (!this.el.classList.contains('hidden')) this.strip(t); }
        if (this.el.classList.contains('hidden') && !this.timer && !this.busy) this.timer = setTimeout(() => this.open(t, key), 280);
        else if (!this.el.classList.contains('hidden')) { const c = !!e.target.closest('.cht'); if (c !== this.chOn) { this.chOn = c; this.chart(c); } else this.place(); }
        return;
      }
      this.hide(); this.over = key; this.row = t;
      if (t) this.timer = setTimeout(() => this.open(t, key), 280);
    };
    document.addEventListener('scroll', () => this.hide(), true);
    this.watch($('#tab-prices'));
  },
  watch(tab) {
    tab.addEventListener('mouseover', this.track);
    tab.addEventListener('mousemove', this.track);
    tab.addEventListener('mouseleave', () => { this.hide(); this.over = null; });
    tab.addEventListener('mousedown', () => this.hide());
  },
  hide() { clearTimeout(this.timer); this.timer = 0; this.el.classList.add('hidden'); this.unstrip(); },
  // the browser would show its own tooltip (the little chart's days, the change) on top of the card: take those texts out while the card is open, and restore them after
  strip(t) {
    this.unstrip(); this.held = [];
    for (const e of [t, ...t.querySelectorAll('[title], svg title')]) {
      if (e.localName === 'title') { this.held.push([e, e.textContent]); e.textContent = ''; }
      else if (e.hasAttribute('title')) { this.held.push([e, e.getAttribute('title')]); e.removeAttribute('title'); }
    }
  },
  unstrip() { for (const [e, v] of this.held || []) { if (e.localName === 'title') e.textContent = v; else e.setAttribute('title', v); } this.held = []; },
  async open(t, key) {
    this.timer = 0;
    const r = Prices.rowByKey(t.dataset.id); if (!r) return;
    this.busy = true; let info; try { info = await this.lookup(r); } finally { this.busy = false; }
    if (this.over !== key) return; // moved away meanwhile
    t = this.row || t; // the row as it is now, if the list was drawn again
    const ch = r.ch != null && isFinite(r.ch) ? `<span class="${r.ch > 0 ? 'up' : r.ch < 0 ? 'down' : ''}">${Prices.pct(r.ch)}</span> in 7 days` : '';
    this.el.innerHTML = `<div class="ith">${iconHtml(r.icon, r.name)}<span><b>${esc(r.name)}</b><small>${esc(r.sub)}</small></span></div>`
      + (info && info.x ? this.fx(info.x) + (info.d ? `<p class="itu">${esc(info.d)}</p>` : '') : info && info.d ? `<p class="itd">${esc(info.d)}</p>` : '') + (info && info.h ? `<p class="itu">${esc(info.h)}</p>` : '') + (info ? '' : '<p class="itu">No description for this item in the game data.</p>')
      + this.note(t) + (Prices.tierOf(r, info) ? `<div class="ittier">${Prices.tierOf(r, info)}</div>` : '') + `<div class="itm"><span>${Prices.money(r.v)}</span>${ch ? '<span>' + ch + '</span>' : ''}${info && info.s ? `<span>Stacks to ${info.s}</span>` : ''}</div>`;
    // the chart's day-by-day prices (its own tooltip until now) show in the card while the pointer is over the chart
    const days = t.querySelector('.rowchart title'), lines = days ? days.textContent.split(String.fromCharCode(10)).slice(1, -1) : [];
    if (lines.length) this.el.insertAdjacentHTML('beforeend', '<div class="itday hidden"><small>Last 7 days</small>' + lines.map((x) => '<span>' + esc(x) + '</span>').join('') + '</div>');
    if (t.localName !== 'tr') this.el.insertAdjacentHTML('beforeend', '<div class="ithint">Press it to open its whole price history.</div>');
    this.strip(t);
    this.el.classList.remove('hidden'); this.place(); this.chOn = this.cht; this.chart(this.cht);
  },
  // what a rune, soul core or idol does, for each kind of item it goes into
  fx(x) { return `<div class="itfx">${x.map(([slot, lines, bonded]) => `<div><b>${esc(slot)}</b>${lines.map((l) => `<span>${esc(l)}</span>`).join('')}${(bonded || []).length ? `<small>Bonded: ${bonded.map(esc).join('; ')}</small>` : ''}</div>`).join('')}</div>`; },
  note(t) { // what the Atlas page says about this drop (where it comes from, or a warning)
    const a = t.dataset && t.dataset.src, u = t.dataset && t.dataset.unv;
    return a || u ? `<div class="ittier">${a ? `<span class="itwhy">${esc(a)}</span>` : ''}${u ? `<span class="itwhy unv">\u26A0 ${esc(u)}</span>` : ''}</div>` : '';
  },
  chart(on) { const d = this.el.querySelector('.itday'); if (d) { d.classList.toggle('hidden', !on); this.place(); } },
  place() {
    const el = this.el, w = el.offsetWidth, h = el.offsetHeight;
    let x = this.x + 14, y = this.y + 18;
    if (x + w > innerWidth - 6) x = Math.max(6, this.x - w - 14);
    if (y + h > innerHeight - 6) y = Math.max(6, this.y - h - 12);
    el.style.left = x + 'px'; el.style.top = y + 'px';
  }
};

// ═════════════════════════════════════════════════════════════════════════
// ATLAS: the Atlas passives that change what drops, one page per kind of atlas map (data/atlas.json).
// Every drop is a market item: it shows its price (in the currency picked on the Market tab), the same hover card, and a press opens its price history.
// ═════════════════════════════════════════════════════════════════════════
const ATLAS_TYPES = ['Currency', 'Ritual', 'Abyss', 'LineageSupportGems']; // the market lists the drops are found in (the Abyss omens are in "Omens", the Gazes in "Abyssal Bones")
const Atlas = {
  data: null, map: store.get('atlasMap', 'abyss'), rows: new Map(), got: new Set(), exp: new Set(), open: '', ready: false, busy: null,
  async show() {
    if (!this.ready) { this.ready = true; this.init(); }
    if (!this.data) this.data = (await window.api.data('atlas')) || { maps: [] };
    this.draw(); // the page right away; the prices follow
    return this.load();
  },
  async load() {
    while (this.busy) await this.busy;
    this.busy = this.loadRows().finally(() => { this.busy = null; });
    await this.busy; this.draw();
  },
  init() {
    ItemTip.init(); ItemTip.watch($('#tab-atlas'));
    $('#atBody').addEventListener('click', (e) => {
      const go = e.target.closest('a[data-goto]');
      if (go) { e.preventDefault(); const t = go.dataset.goto && $('#atBody .atopt[data-take="' + CSS.escape(go.dataset.goto) + '"]'); if (t) { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash'); } return; }
      const tkb = e.target.closest('.attake[data-take]') || (this.mdrag ? null : e.target.closest('.tnode[data-take]')) || (e.target.closest('.atd, a') ? null : e.target.closest('.atopt[data-take]'));
      if (tkb) { const k = tkb.dataset.take; if (this.taken[k]) delete this.taken[k]; else this.taken[k] = true; store.set('atlasTaken', this.taken); this.draw(); return; }
      const c = e.target.closest('.atchg[data-chg]');
      if (c) { const k = c.dataset.chg; if (this.exp.has(k)) this.exp.delete(k); else this.exp.add(k); this.open = ''; $('#atdetail').classList.add('hidden'); this.draw(); return; }
      const it = e.target.closest('.atd'); // a drop inside an option opens its price history; it does not pick the option
      if (it) { if (it.dataset.id) this.toggle(it); return; }
      if (e.target.closest('a, button')) return;
      const h = e.target.closest('.atopt[data-k]'); // anywhere on the option picks it
      if (h) { this.exp.delete(h.dataset.k); if (this.sel[h.dataset.k] === +h.dataset.i) delete this.sel[h.dataset.k]; else this.sel[h.dataset.k] = +h.dataset.i; store.set('atlasSel', this.sel); this.open = ''; $('#atdetail').classList.add('hidden'); this.draw(); }
    });
    $('#atUnit').onchange = () => { Prices.unitId = $('#atUnit').value; store.set('punitId', Prices.unitId); if (Prices.ready) { Prices.drawMovers(); Prices.draw(); } this.draw(); if (this.open) { const r = this.row(this.open.split('|').slice(1).join('|')); if (r) Prices.drawDetail($('#atdetail'), r, true); } };
  },
  // the market rows of the drops: found in the lists the market tab uses (each is kept by the app for a day, so this is not a new request each time)
  async loadRows() {
    await Prices.ensure();
    const league = $('#league').value, m = (this.data.maps || []).find((x) => x.id === this.map) || (this.data.maps || [])[0] || {};
    // the market lists every page needs, plus the ones a page names itself ("st:UniqueAccessories"); each is fetched once
    for (const k of [...ATLAS_TYPES.map((t) => 'ex:' + t), ...(m.lists || [])]) {
      if (this.got.has(k)) continue;
      const [kind, t] = k.split(':');
      try {
        const r = await Prices.fetchType(kind, t, league, false); this.got.add(k);
        if (t === 'Currency' && !Prices.curRows) { Prices.curRows = r.rows; Prices.drawMovers(); }
        for (const row of r.rows) this.rows.set(row.name.toLowerCase(), row);
      } catch {}
    }
    Prices.extra = [...this.rows.values()];
  },
  row(name) { return this.rows.get(String(name).toLowerCase()) || null; },
  item(d, u) {
    const r = this.row(d.name);
    const ch = r && r.ch != null && isFinite(r.ch) ? `<small class="${r.ch > 0 ? 'up' : r.ch < 0 ? 'down' : ''}">${Prices.pct(r.ch)}</small>` : '';
    return `<div class="atd${r ? '' : ' off'}"${r ? ` data-id="${esc(r.id + '|' + r.name)}"` : ''}${u ? ` data-u="${esc(u)}"` : ''}${d.src ? ` data-src="${esc(d.src)}"` : ''}${d.unv ? ` data-unv="${esc(d.unv)}"` : ''}>${r ? iconHtml(r.icon, r.name) : '<span class="ph"></span>'}`
      + `<b>${esc(d.name)}</b>${d.unv ? '<i class="unvm">\u26A0</i>' : ''}`
      + `<span class="atp">${r ? Prices.money(r.v) + ch : this.busy ? '<span class="muted small">\u2026</span>' : '<span class="muted small">not listed</span>'}</span></div>`;
  },
  sel: store.get('atlasSel', {}),
  taken: store.get('atlasTaken', {}), // the passives you have taken on your Atlas tree (key: map|passive, or map|passive|option)
  needTag(m, name) { const k = this.needKey(m, name), met = !!(k && this.taken[k]); return `<div class="atneed${met ? ' met' : ''}"><span>${met ? '\u2713' : '\u2192'}</span> Needs <a href="#" data-goto="${esc(k)}" title="${met ? 'You have marked it as taken.' : 'Take it first. Press to jump to it.'} (From the game\u2019s Atlas tree.)">${esc(name)}</a>${met ? ' <em>taken</em>' : ' first'}</div>`; },
  takeBtn(k, small) { const on = !!this.taken[k]; return `<button type="button" class="attake${small ? ' sm' : ''}${on ? ' on' : ''}" data-take="${esc(k)}" title="${on ? 'You have taken this passive. Press to unmark it.' : 'Press if you have taken this passive on your Atlas tree. It is only a mark here: the game is not read.'}">${on ? '✓ Taken' : 'Mark as taken'}</button>`; },
  // what one of each drop of a list is worth now (in the chosen currency), its best single drop and its change this week
  stat(o) {
    const have = (o.drops || []).map((d) => ({ d, r: this.row(d.name) })).filter((x) => x.r && x.r.v > 0); if (!have.length) return null;
    let div = 0, cur = 0, prev = 0, top = have[0];
    for (const x of have) { const c = Prices.val(x.r.v), ch = x.r.ch; div += x.r.v; cur += c; prev += ch != null && isFinite(ch) && ch > -100 ? c / (1 + ch / 100) : c; if (x.r.v > top.r.v) top = x; }
    return { div, top, n: (o.drops || []).length, got: have.length, chg: prev > 0 ? (cur / prev - 1) * 100 : null };
  },
  // the options of a passive with their worth, and which one is chosen (the one you pressed, else the most valuable)
  choice(m, n) {
    const opts = n.options || [], st = opts.map((o) => this.stat(o)), top = Math.max(0, ...st.map((x) => (x ? x.div : 0)));
    const best = st.filter(Boolean).length > 1 ? st.findIndex((x) => x && x.div === top) : -1;
    const key = m.id + '|' + n.name, pk = /pick one/i.test(n.kind || ''), can = (o) => pk || (o.drops || []).length > 0; let on = this.sel[key];
    if (!(on >= 0 && on < opts.length && can(opts[on]))) { const g = opts.findIndex((o) => o.rec && o.rec.rank === 1 && can(o)); on = g >= 0 ? g : best >= 0 ? best : opts.findIndex((o) => (o.drops || []).length); } // until you pick, the guides' first choice is lit
    return { opts, st, top, best, key, on };
  },
  // the options in the order the guides rank them (the ones no guide ranks follow, in the order of the file)
  order(opts) { const r = (o) => (o.rec && o.rec.rank > 0 ? o.rec.rank : 1e9); return opts.map((_, i) => i).sort((a, b) => r(opts[a]) - r(opts[b]) || a - b); },
  recTag(o) { return o.rec ? `<em class="atrec${o.rec.rank === 1 ? ' first' : ''}" title="${esc(o.rec.why)}">${o.rec.rank === 1 ? '★ ' : ''}Guides: ${['', '1st', '2nd', '3rd', '4th'][o.rec.rank] || o.rec.rank + 'th'}${o.rec.guess ? ' (my guess)' : ''}</em>` : ''; },
  // one passive of the Atlas tree: a node at the top, its options branching below it as nodes; the chosen one is the lit one
  isRef(n) { return /^(always|boss rewards)/i.test(n.kind || ''); }, // not a passive: what always drops, or a boss's loot
  // the key of a passive named in another passive's "needs" (it is an option inside a list on the same page)
  needKey(m, name) { const h = (m.nodes || []).find((x) => (x.options || []).some((o) => o.name === name)); return h ? m.id + '|' + h.name + '|' + name : ''; },
  node(m, n) {
    const pick = /pick one/i.test(n.kind || '');
    const tk = m.id + '|' + n.name, atl = /atlas passive/i.test(n.kind || ''), plain = atl && !pick && !(n.list || (n.options || []).length), took = plain && !!this.taken[tk];
    const ref = this.isRef(n);
    const head = `<div class="atnh">${ref ? '<span class="atri" aria-hidden="true">◆</span>' : `<span class="nd big${took ? ' on' : ''}"></span>`}<h3>${esc(n.name)}</h3>${n.kind ? `<small>${esc(n.kind)}</small>` : ''}${plain ? this.takeBtn(tk) : ''}</div>${n.needs ? this.needTag(m, n.needs) : ''}${n.does ? `<p class="atdo">${esc(n.does)}</p>` : ''}<p class="atx">${esc(n.text || '')}</p>`;
    if (!(n.options || []).length && (n.drops || []).length) return `<section class="atnode${took ? ' taken' : ''}${ref ? ' atref' : ''}">${head}<div class="atl">${n.drops.map((d, j) => this.item(d, m.id + '|' + n.name + '|' + j)).join('')}</div></section>`;
    // a list of passives that stack; one that names items poe.ninja prices shows them under it
    // passives that stack: each is a node on the branch like the choices, lit when you have taken it (press anywhere on it)
    if (atl && !pick && (n.options || []).length && (n.list || !(n.options || []).some((o) => (o.drops || []).length))) {
      return `<section class="atnode">${head}<div class="atbranch">` + this.order(n.options).map((i) => n.options[i]).map((o) => {
        const k = tk + '|' + o.name, on = !!this.taken[k];
        return `<div class="atopt atli${on ? ' on' : ''}" data-take="${esc(k)}"><div class="aoh"><i class="nd${on ? ' on' : ''}"></i><b>${esc(o.name)}</b></div>`
          + `<div class="aos"><span>${esc(o.note || '')}</span><span class="attags">${this.recTag(o)}${this.takeBtn(k, true)}</span></div>`
          + ((o.drops || []).length ? `<div class="atl">${o.drops.map((d, j) => this.item(d, k + '|' + j)).join('')}</div>` : '') + '</div>';
      }).join('') + '</div></section>';
    }
    if (n.list || (!pick && !(n.options || []).some((o) => (o.drops || []).length))) return `<section class="atnode">${head}<ul class="atplain">${this.order(n.options || []).map((i) => n.options[i]).map((o) => `<li${this.taken[tk + '|' + o.name] ? ' class="taken"' : ''}><b>${esc(o.name)}</b> ${esc(o.note || '')}${atl ? this.takeBtn(tk + '|' + o.name, true) : ''}${this.recTag(o)}${(o.drops || []).length ? `<div class="atl">${o.drops.map((d, j) => this.item(d, m.id + '|' + n.name + '|' + o.name + '|' + j)).join('')}</div>` : ''}</li>`).join('')}</ul></section>`;
    const { opts, st, top, best, key, on } = this.choice(m, n);
    const HOW = 'One of each drop of this option, added up at today\u2019s prices. Drop chances are not known, so this is the potential, not an expected income.';
    // once you have picked, the other options fold away ("Change pick" opens them again)
    const order = this.order(opts), sv = this.sel[key], mine = sv >= 0 && sv < opts.length && (pick || (opts[sv].drops || []).length > 0), fold = mine && !this.exp.has(key);
    return `<section class="atnode">${head}<div class="atbranch">` + (fold ? order.filter((i) => i === on) : order).map((i) => {
      const o = opts[i], x = st[i], has = (o.drops || []).length, can = has || pick, isOn = i === on;
      const val = x ? `<span class="aov" title="${esc(HOW)}"><span class="aon">${Prices.money(x.div)}${x.chg != null && isFinite(x.chg) ? `<small class="${x.chg > 0 ? 'up' : x.chg < 0 ? 'down' : ''}">${Prices.pct(x.chg)}</small>` : ''}</span><span class="aol">all ${x.n} drop${x.n === 1 ? '' : 's'} together</span></span>` : '';
      const gap = x && best >= 0 ? (i === best ? `<em class="atbest" title="Adds up one of each drop’s price today. It ignores how often each drops, so it can disagree with the guides.">Highest prices</em>` : `<span class="atless">${Prices.money(top - x.div)} less than ${esc(opts[best].name)}</span>`) : '';
      const sub = x ? `Best drop: <b>${esc(x.top.d.name)}</b> ${Prices.money(x.top.r.v)}${x.got < x.n ? ` · ${x.got} of ${x.n} priced` : ''}` : has ? (this.busy ? 'Loading prices…' : 'No prices found') : esc(o.note || 'No tracked drops');
      return `<div class="atopt${isOn ? ' on' : ''}${can ? '' : ' none'}"${can ? ` data-k="${esc(key)}" data-i="${i}"` : ''}>`
        + `<div class="aoh"${o.note ? ` title="${esc(o.note)}"` : ''}>${pick ? `<i class="nd">${order.indexOf(i) + 1}</i>` : ''}<b>${esc(o.name)}</b>${val}</div>`
        + `<div class="aos"><span>${sub}</span><span class="attags">${isOn && mine ? '<em class="atmine">Your pick</em>' : ''}${this.recTag(o)}${gap}${mine && isOn ? `<button type="button" class="atchg" data-chg="${esc(key)}">${fold ? 'Change pick' : 'Collapse'}</button>` : ''}</span></div>`
        + (isOn && has ? `<div class="atl">${o.drops.map((d, j) => this.item(d, key + '|' + i + '|' + j)).join('')}</div>` : '') + '</div>';
    }).join('') + '</div></section>';
  },
  // open the Atlas on a page of the Breach passives (from the Guides tab)
  openBreach(sub) { this.map = 'breach'; this.sub = sub; store.set('atlasMap', 'breach'); store.set('atlasSub', sub); $('#tabs [data-tab=atlas]').click(); if (this.data) this.draw(); },
  // a little markup in the texts: **bold** and _italic_
  md(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])_(.+?)_(?=[\s).,]|$)/g, '$1<i>$2</i>'); },
  // Breach only: how to get going (steps, pictures), in parts
  howto(m) {
    const h = m.howto, md = (t) => this.md(t), part = h.parts[this.how] ? this.how : h.tabs[0][0];
    const call = (c) => `<div class="bgcall${c.warn ? ' warn' : ''}"><span aria-hidden="true">${c.ic}</span><div>${md(c.text)}</div></div>`;
    const fig = (i) => `<figure class="bgfig"><img src="p4data://wiki/${esc(i.f)}" alt="${esc(i.cap)}"><figcaption>${esc(i.cap)}</figcaption></figure>`;
    const steps = (arr, small) => `<div class="bgflow${small ? ' small' : ''}">` + arr.map((st, i) => `<div class="bgs"><span class="bgn1">${esc(st.n || i + 1)}</span><div class="bgb"><b>${esc(st.title)}</b>${st.text ? `<p>${md(st.text)}</p>` : ''}${st.img ? fig(st.img) : ''}${st.call ? call(st.call) : ''}</div></div>`).join('') + '</div>';
    const block = (b) => b.lead ? `<p class="bglead">${md(b.lead)}</p>` : b.steps ? steps(b.steps, b.small) : b.fold ? `<details class="bgmore"><summary>${esc(b.fold.title)}</summary>${steps(b.fold.steps, true)}</details>` : b.img ? fig(b.img) : b.h ? `<h4 class="bgh">${esc(b.h)}</h4>` : b.tiles ? `<div class="bgtiles">${b.tiles.map(([ic, n, g, p]) => `<div class="bgtile"><span class="bgti" aria-hidden="true">${ic}</span><b>${esc(n)}</b><small>${esc(g)}</small><span class="bgpt">${esc(p)}</span></div>`).join('')}</div>` : b.note ? `<p class="bgn">${md(b.note)}</p>` : b.key ? `<div class="bgkey">${b.key.map(([c, t]) => `<div><span class="${esc(c)}"></span> ${esc(t)}</div>`).join('')}</div>` : b.badges ? `<div class="bgpts">${b.badges.map(([n, t]) => `<div class="bgp"><span class="bgplus">${esc(n)}</span><span>${esc(t)}</span></div>`).join('')}</div>` : b.call ? call(b.call) : '';
    return `<div class="seg bgtabs">${h.tabs.map(([id, l]) => `<button type="button" data-how="${esc(id)}"${id === part ? ' class="on"' : ''}>${esc(l)}</button>`).join('')}</div>` + h.parts[part].map(block).join('') + `<p class="bgn bgsrc">${esc(h.footer)}</p>`;
  },
  how: store.get('atlasHow', 'start'),
  // Breach only: the order to take the Genesis Tree nodes of each womb, as the guides say
  genesis(m) {
    const g = m.genesis, tags = (s) => (s.from ? `<em class="atrec" title="${esc(s.src || '')}">${esc(s.from)}</em>` : '');
    return `<p class="atintro">${esc(g.intro)}</p>` + g.wombs.map((w) => `<section class="atnode"><div class="atnh"><span class="nd big"></span><h3>${esc(w.name)}</h3><small>${esc(w.gift)} \u00B7 up to ${w.points} points</small></div>${w.note ? `<p class="atdo">${esc(w.note)}</p>` : ''}<div class="atbranch">` + w.steps.map((st, i) => `<div class="atopt"><div class="aoh"><i class="nd">${i + 1}</i><b>${esc(st.name)}</b></div><div class="aos"><span>${esc(st.note || '')}</span><span class="attags">${tags(st)}</span></div></div>`).join('') + '</div></section>').join('');
  },
  sub: store.get('atlasSub', 'passives'),
  route: store.get('atlasRoute', {}), // which route of a Next steps page you follow
  // what to take next: the guide's order as steps; the first one you have not finished is open
  // The Core tree as it is in the game (node places and links from the game's own tree data, data/atlas-tree.json): the
  // route you chose is drawn on it, the step you are on is numbered, and a node can be pressed to mark it taken.
  treeMap(m, steps, cur) {
    if (m.id !== 'core') return '';
    if (this.tree === undefined) { this.tree = null; window.api.data('atlas-tree').then((t) => { this.tree = t || false; if (t && this.map === m.id) this.draw(); }); }
    const T = this.tree; if (!T) return '';
    const nz = (x) => String(x).replace(/’/g, "'"), keyOf = {};
    (m.nodes || []).forEach((n) => (n.options || []).forEach((o) => { keyOf[nz(o.name)] = m.id + '|' + n.name + '|' + o.name; }));
    const stepOf = {}, num = {}; let k = 0;
    steps.forEach((st, i) => st.take.forEach((t) => { stepOf[nz(t[1])] = i; num[nz(t[1])] = ++k; }));
    const xs = T.nodes.map((n) => n[2]), ys = T.nodes.map((n) => n[3]), x0 = Math.min(...xs) - 120, y0 = Math.min(...ys) - 120, w = Math.max(...xs) - x0 + 120, h = Math.max(...ys) - y0 + 120;
    this.mf = { x: x0, y: y0, w, h }; // the whole tree
    // what you see first: the start of the tree and the step you are on (the part of it you have moved or zoomed to is kept in this.mv)
    const near = T.nodes.filter((n) => n[4] === 3 || (steps[cur] && steps[cur].take.some((t) => nz(t[1]) === nz(n[1])))), fx = near.map((n) => n[2]), fy = near.map((n) => n[3]);
    const fw = Math.max(1100, Math.max(...fx) - Math.min(...fx) + 700), fh = Math.max(900, Math.max(...fy) - Math.min(...fy) + 700);
    this.mfocus = { x: (Math.min(...fx) + Math.max(...fx)) / 2 - fw / 2, y: (Math.min(...fy) + Math.max(...fy)) / 2 - fh / 2, w: fw, h: fh };
    const v = this.mv || this.mfocus;
    const by = {}; T.nodes.forEach((n) => (by[n[0]] = n));
    const state = (n) => { const nm = nz(n[1]), key = keyOf[nm]; return n[4] === 3 ? 'root' : key && this.taken[key] ? 'got' : stepOf[nm] === cur ? 'now' : stepOf[nm] !== undefined ? 'plan' : 'off'; };
    const lit = (n) => ['root', 'got', 'now', 'plan'].includes(state(n));
    const edges = T.edges.map(([a, b]) => { const A = by[a], B = by[b], on = lit(A) && lit(B); return `<line class="te${on ? ' on' : ''}" x1="${A[2]}" y1="${A[3]}" x2="${B[2]}" y2="${B[3]}"/>`; });
    const nodes = T.nodes.map((n) => {
      const st = state(n), nm = nz(n[1]), r = [26, 46, 62, 70][n[4]], key = keyOf[nm];
      const label = n[4] === 3 ? 'The start of the tree' : n[1] + (stepOf[nm] !== undefined ? ' (point ' + num[nm] + (st === 'got' ? ', taken' : '') + ')' : '');
      const sq = n[4] === 2 ? `<rect x="${n[2] - r * 0.85}" y="${n[3] - r * 0.85}" width="${r * 1.7}" height="${r * 1.7}" transform="rotate(45 ${n[2]} ${n[3]})"/>` : `<circle cx="${n[2]}" cy="${n[3]}" r="${r}"/>`;
      return `<g class="tn ${st}${key ? ' tnode' : ''}"${key ? ` data-take="${esc(key)}"` : ''}><title>${esc(label)}</title>${sq}${st === 'now' ? `<text x="${n[2]}" y="${n[3] + 34}" text-anchor="middle">${num[nm]}</text>` : ''}</g>`;
    });
    const got = T.nodes.filter((n) => state(n) === 'got').length;
    return `<div class="atmap"><svg viewBox="${v.x} ${v.y} ${v.w} ${v.h}" role="img" aria-label="The Core Atlas tree">${edges.join('')}${nodes.join('')}</svg>`
      + `<div class="atzoom"><button type="button" data-z="in" title="Zoom in" aria-label="Zoom in">+</button><button type="button" data-z="out" title="Zoom out" aria-label="Zoom out">−</button><button type="button" data-z="reset" title="Back to your step" aria-label="Back to your step">⤢</button><button type="button" data-z="all" title="Show the whole tree" aria-label="Show the whole tree">▥</button></div>`
      + `<div class="atmapk"><span><i class="k now"></i>this step</span><span><i class="k plan"></i>later steps</span><span><i class="k got"></i>taken</span><span><i class="k off"></i>not in this route</span></div>`
      + `<p class="muted small">Press a node to mark it. Scroll to move, Ctrl+scroll or + / − to zoom, drag to pan.</p></div>`;
  },
  // zoom (+ − buttons, the wheel over the map) and move (drag) the Core tree: this changes the part of the drawing in view
  bindMap() {
    const svg = $('#atBody .atmap svg'), F = this.mf; if (!svg || !F) return;
    const view = () => this.mv || this.mfocus || F, show = () => svg.setAttribute('viewBox', `${view().x} ${view().y} ${view().w} ${view().h}`);
    const at = (cx, cy) => { const m = svg.getScreenCTM(); if (!m) return null; const p = new DOMPoint(cx, cy).matrixTransform(m.inverse()); return { x: p.x, y: p.y }; };
    // zoom by a factor around a point of the drawing (the middle when none is given): that point stays where it is on screen
    const zoom = (f, p) => { const v = view(), c = p || { x: v.x + v.w / 2, y: v.y + v.h / 2 }, w = Math.min(F.w * 1.05, Math.max(F.w / 12, v.w / f)), k = w / v.w; this.mv = { x: c.x - (c.x - v.x) * k, y: c.y - (c.y - v.y) * k, w, h: v.h * k }; svg.setAttribute('viewBox', `${this.mv.x} ${this.mv.y} ${this.mv.w} ${this.mv.h}`); };
    $$('#atBody .atzoom button').forEach((b) => (b.onclick = () => { if (b.dataset.z === 'reset') { this.mv = null; show(); } else if (b.dataset.z === 'all') { this.mv = { ...F }; show(); } else zoom(b.dataset.z === 'in' ? 1.4 : 1 / 1.4); }));
    svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) { zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, at(e.clientX, e.clientY)); return; } // Ctrl+wheel (also a pinch on a trackpad) zooms; the plain wheel moves up and down (Shift: sideways)
      const v = view(), m = svg.getScreenCTM(); if (!m) return;
      const nv = { ...v }; if (e.shiftKey) nv.x += (e.deltaY || e.deltaX) / m.a; else nv.y += e.deltaY / m.d;
      nv.y = Math.max(F.y - v.h * 0.25, Math.min(F.y + F.h - v.h * 0.75, nv.y)); this.mv = nv; show();
    }, { passive: false });
    let drag = null;
    svg.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; drag = { x: e.clientX, y: e.clientY, v: { ...view() }, moved: false, id: e.pointerId }; });
    svg.addEventListener('pointermove', (e) => {
      if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      if (!drag.moved) { drag.moved = true; try { svg.setPointerCapture(drag.id); } catch {} svg.classList.add('drag'); }
      const m = svg.getScreenCTM(); if (!m) return;
      this.mv = { ...drag.v, x: drag.v.x - dx / m.a, y: drag.v.y - dy / m.d }; svg.setAttribute('viewBox', `${this.mv.x} ${this.mv.y} ${this.mv.w} ${this.mv.h}`);
    });
    const end = () => { if (drag && drag.moved) { this.mdrag = true; setTimeout(() => (this.mdrag = false), 0); } drag = null; svg.classList.remove('drag'); };
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  },
  path(m) {
    const p = m.path, rt = p.routes.find((r) => r.id === this.route[m.id]) || p.routes[0], key = (t) => m.id + '|' + t[0] + '|' + t[1], got = (t) => !!this.taken[key(t)];
    const steps = rt.steps; // the route you chose
    const done = steps.map((s) => (s.any ? s.take.some(got) : s.take.every(got))), cur = done.indexOf(false), n = steps.length, fin = done.filter(Boolean).length;
    const row = (t) => {
      const nd = (m.nodes || []).find((x) => x.name === t[0]), o = nd && (nd.options || []).find((x) => x.name === t[1]); if (!o) return '';
      const k = key(t), on = got(t), note = (o.note || '').replace(/\s*\(poe2db\)\.?$/, ''), sh = note.length > 130 ? note.slice(0, 127).replace(/\s+\S*$/, '') + '…' : note;
      return `<div class="atopt atli${on ? ' on' : ''}" data-take="${esc(k)}"><div class="aoh"><i class="nd${on ? ' on' : ''}"></i><b>${esc(o.name)}</b></div><div class="aos"><span>${t[2] ? '<b class="atpick">' + esc(t[2]) + '.</b> ' : ''}${esc(sh)}</span><span class="attags"><em class="atrec" title="Where it is on the Core page">${esc(t[0])}</em>${this.takeBtn(k, true)}</span></div></div>`;
    };
    const card = (s, i) => {
      const open = i === cur, cnt = s.take.filter(got).length;
      return `<details class="atstep${open ? ' cur' : ''}${done[i] ? ' done' : ''}"${open ? ' open' : ''}><summary><span class="atsn">${done[i] ? '✓' : i + 1}</span><b>${esc(s.title)}</b><small>${done[i] ? 'done' : s.any ? 'take either' : cnt + ' of ' + s.take.length + ' taken'}</small></summary>`
        + (s.why ? `<p class="atdo">${esc(s.why)}</p>` : '') + (s.gate ? `<p class="atdo atgate">⚠ ${esc(s.gate)}</p>` : '')
        + (s.alts ? `<p class="atdo">${esc(s.altTitle)} ${s.alts.map(([nm, w]) => `<b>${esc(nm)}</b>${w ? ` (${esc(w)})` : ''}`).join(', ')}.</p>` : '')
        + `<div class="atbranch">${s.take.map(row).join('')}</div><p class="atsrc muted small">Order from ${esc(s.src)}.</p></details>`;
    };
    return `<div class="seg atroutes">${p.routes.map((r) => `<button type="button" data-route="${esc(r.id)}"${r === rt ? ' class="on"' : ''}>${esc(r.title)}</button>`).join('')}</div><p class="atdo atblurb">${esc(rt.blurb)}</p>`
      + this.treeMap(m, steps, cur) + steps.map(card).join('') + (rt.tail ? `<p class="atdo attip">${esc(rt.tail)}</p>` : '')
      + (p.tips || []).map((t) => `<p class="atdo attip">\u{1F4A1} ${esc(t)}</p>`).join('');
  },
  draw() {
    const D = this.data; if (!D) return;
    const maps = D.maps || [], m = maps.find((x) => x.id === this.map) || maps[0]; if (!m) return;
    $('#atSeg').innerHTML = maps.map((x) => `<button type="button" data-m="${esc(x.id)}"${x.id === m.id ? ' class="on"' : ''}${x.theme?.ac ? ` style="--bc:${esc(x.theme.ac)};--bc2:${esc(x.theme.ac2 || x.theme.ac)}"` : ''}>${esc(x.name)}</button>`).join('');
    $$('#atSeg button').forEach((b) => (b.onclick = () => { this.map = b.dataset.m; store.set('atlasMap', this.map); this.open = ''; this.draw(); this.load(); }));
    // the currency picker, shared with the Market tab
    const opts = Prices.units().map((id) => '<option value="' + esc(id) + '">' + esc((Prices.nm[id] || id).replace(/ Orb$/, '')) + '</option>').join('');
    if ($('#atUnit').dataset.o !== opts) { $('#atUnit').innerHTML = opts; $('#atUnit').dataset.o = opts; }
    if (opts) $('#atUnit').value = Prices.uid;
    $('#atUnitBox').classList.toggle('hidden', !opts);
    const box = $('#atdetail'); $('#atHold').append(box); // keep the chart out of the way while the page is drawn again
    const th = m.theme || {}; $('#atBody').style.cssText = Object.entries({ ac: th.ac, ac2: th.ac2, deep: th.deep, mid: th.mid, bone: th.bone, hi: th.hi, line: th.line }).filter(([, v]) => v).map(([k, v]) => `--at-${k}:${v}`).join(';');
    $('#atBody').className = 'at-' + m.id;
    $('#atBody').innerHTML = ''
      + (m.genesis ? `<div class="seg atsub">${[['howto', 'How to'], ['passives', 'Atlas passives'], ['genesis', 'Genesis Tree order']].map(([k, l]) => `<button type="button" data-sub="${k}"${(this.sub || 'passives') === k ? ' class="on"' : ''}>${l}</button>`).join('')}</div>` : '')
      + (m.genesis && this.sub === 'howto' && m.howto ? this.howto(m) : m.genesis && this.sub === 'genesis' ? this.genesis(m) : m.path ? this.path(m) : `<p class="atintro">${esc(m.intro || '')}${(m.nodes || []).some((n) => /pick one/i.test(n.kind || '')) ? ' Pick one option in each passive.' : ''} <b>Guides</b>: the order the newest guides recommend (Dec 2026; they give no drop rates; hover for why). <b>Highest prices</b>: one of each drop added up at today’s price, ignoring how often it drops.</p>`
      + (m.nodes || []).filter((n) => !this.isRef(n)).map((n) => this.node(m, n)).join('')
      + ((m.nodes || []).some((n) => this.isRef(n)) ? '<h4 class="atrefh"><span>Loot</span> What this content drops, whatever you pick above</h4>' + (m.nodes || []).filter((n) => this.isRef(n)).map((n) => this.node(m, n)).join('') : '')) // the closing bracket ends the passives view
      + `<p class="atsrc muted small">Sources: ${(m.sources || []).map(([t, u]) => `<a href="#" data-url="${esc(u)}">${esc(t)}</a>`).join(' · ')}. Atlas passives change between patches, so check the game if something looks off.</p>`;
    this.bindMap();
    $$('#atBody .bgtabs button').forEach((b) => (b.onclick = () => { this.how = b.dataset.how; store.set('atlasHow', this.how); this.draw(); }));
    $$('#atBody .atroutes button').forEach((b) => (b.onclick = () => { this.route[m.id] = b.dataset.route; store.set('atlasRoute', this.route); this.draw(); }));
    $$('#atBody .atsub button[data-sub]').forEach((b) => (b.onclick = () => { this.sub = b.dataset.sub; store.set('atlasSub', this.sub); this.open = ''; this.draw(); }));
    $$('#atBody [data-url]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); window.api.open(a.dataset.url); }));
    if (this.open) { const it = (this.openU && $('#atBody .atd[data-u="' + CSS.escape(this.openU) + '"]')) || $('#atBody .atd[data-id="' + CSS.escape(this.open) + '"]'); if (it) this.place(it); else { this.open = ''; box.classList.add('hidden'); } }
  },
  place(it) { (it.closest('.atl') || it).insertAdjacentElement('afterend', $('#atdetail')); }, // the chart opens right under the group of drops the item is in
  toggle(it) {
    const box = $('#atdetail'), key = it.dataset.id;
    const u = it.dataset.u || '';
    if (this.open === key && this.openU === u) { this.open = ''; box.classList.add('hidden'); return; }
    const r = this.row(key.split('|').slice(1).join('|')); if (!r) return;
    this.open = key; this.openU = u; this.place(it); box.classList.remove('hidden');
    Prices.drawDetail(box, r, true);
  }
};

// ═════════════════════════════════════════════════════════════════════════
// MONEY: ways to earn currency, taken from one video (data/money.json). It works like a coach: the home page suggests the next way to try, and a way is walked through one step at a time
// (the idea, each step with a Done button, then the end: quiz, prices and your stash, and a log of what you earned). "My progress" adds it all up.
// Everything you tick or type is kept on this PC; prices come from the same poe.ninja lists as the Atlas tab.
// ═════════════════════════════════════════════════════════════════════════
const Money = {
  data: null, ready: false, busy: null, open: '', openU: '', view: 'home', sub: 'coach', range: 'all', word: '', idx: 0, qi: 0, wrong: {}, defOpen: '',
  status: store.get('moneyStatus', {}), steps: store.get('moneySteps', {}), log: store.get('moneyLog', []), stash: store.get('moneyStash', {}), quiz: store.get('moneyQuiz', {}),
  save() { store.set('moneyStatus', this.status); store.set('moneySteps', this.steps); store.set('moneyLog', this.log); store.set('moneyStash', this.stash); store.set('moneyQuiz', this.quiz); },
  async show() {
    if (!this.ready) { this.ready = true; this.init(); }
    if (!this.data) this.data = (await window.api.data('money')) || { plays: [] };
    this.draw();
    return this.load();
  },
  async load() {
    while (this.busy) await this.busy;
    this.busy = this.loadRows().finally(() => { this.busy = null; });
    await this.busy; this.draw();
  },
  init() {
    ItemTip.init(); ItemTip.watch($('#tab-money'));
    const old = store.get('moneyDone', null); // the first version had only an "I do this" box
    if (old) { store.set('moneyDone', null); }
    const body = $('#moBody');
    body.addEventListener('click', (e) => this.click(e));
    body.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      if (e.target.matches('#moAmt, #moNote')) { const b = $('#moBody [data-add]'); if (b) this.add(b.dataset.add); }
      else if (e.target.matches('[data-open]')) this.nav(e.target.dataset.open);
    });
    body.addEventListener('change', (e) => {
      const n = e.target.closest('.mostash'); if (!n) return;
      const v = Math.max(0, Math.floor(+n.value || 0)); if (v) this.stash[n.dataset.sk] = v; else delete this.stash[n.dataset.sk]; this.save(); this.draw();
    });
    $('#moUnit').onchange = () => { Prices.unitId = $('#moUnit').value; store.set('punitId', Prices.unitId); if (Prices.ready) { Prices.drawMovers(); Prices.draw(); } this.draw(); };
  },
  click(e) {
    const t = e.target, hit = (s) => t.closest(s);
    let el;
    if (t.closest('a[href="#"]')) e.preventDefault();
    if ((el = hit('.atd'))) { if (el.dataset.id) this.toggle(el); return; }
    if ((el = hit('a[data-url]'))) { e.preventDefault(); window.api.open(el.dataset.url); return; }
    if ((el = hit('[data-word]'))) { this.word = el.dataset.word === this.word ? '' : el.dataset.word; this.draw(); return; }
    if ((el = hit('[data-range]'))) { this.range = el.dataset.range; this.draw(); return; }
    if ((el = hit('[data-open]'))) { this.nav(el.dataset.open); return; }
    if ((el = hit('.moterm'))) { e.preventDefault(); this.term(el); return; }
    if ((el = hit('[data-vend]'))) { const s = this.vendorString(el.dataset.vend); if (s) window.api.copy(s).then(() => toast('Copied — paste into the in-game search (Ctrl+F)')); return; }
    if ((el = hit('[data-atlas]'))) { Atlas.map = el.dataset.atlas; store.set('atlasMap', Atlas.map); $('#tabs [data-tab="atlas"]').click(); return; }
    if ((el = hit('[data-view]'))) { this.nav(el.dataset.view); return; }
    if ((el = hit('[data-go]'))) { this.sub = 'coach'; this.idx = +el.dataset.go; this.defOpen = ''; this.closeChart(); this.draw(); return; }
    if ((el = hit('[data-sub]'))) { this.sub = el.dataset.sub; this.qi = this.firstOpenQ(this.play(this.view)); this.closeChart(); this.draw(); this.top(); return; }
    if ((el = hit('[data-done]'))) { // Done: tick the step and go to the next one
      const p = this.play(this.view), k = p.id + ':' + (this.idx - 1);
      this.steps[k] = true; this.idx = Math.min(this.idx + 1, p.steps.length + 1); this.defOpen = ''; this.save(); this.draw(); this.top(); return;
    }
    if ((el = hit('[data-undo]'))) { delete this.steps[this.play(this.view).id + ':' + (this.idx - 1)]; this.save(); this.draw(); return; }
    if ((el = hit('[data-status]'))) { const [id, s] = el.dataset.status.split(':'); this.status[id] = s; this.save(); this.draw(); return; }
    if ((el = hit('[data-stepreset]'))) { const p = this.play(el.dataset.stepreset); (p.steps || []).forEach((_, i) => delete this.steps[p.id + ':' + i]); this.idx = 0; this.save(); this.draw(); return; }
    if ((el = hit('[data-ans]'))) { const [id, q, j] = el.dataset.ans.split(':'); this.answer(id + ':' + q, +j); return; }
    if ((el = hit('[data-nextq]'))) { this.qi = this.firstOpenQ(this.play(this.view)); this.draw(); return; }
    if ((el = hit('[data-sk]')) && el.dataset.d) {
      const k = el.dataset.sk, n = Math.max(0, (+this.stash[k] || 0) + +el.dataset.d); if (n) this.stash[k] = n; else delete this.stash[k]; this.save(); this.draw(); return;
    }
    if ((el = hit('[data-add]'))) { this.add(el.dataset.add); return; }
    if ((el = hit('[data-del]'))) { this.log = this.log.filter((x) => String(x.t) !== el.dataset.del); this.save(); this.draw(); return; }
    if ((el = hit('[data-open]'))) { this.nav(el.dataset.open); return; }
  },
  top() { const b = $('#moBody'); if (b && b.scrollIntoView) b.scrollIntoView({ block: 'start' }); },
  nav(view) {
    this.view = view; this.sub = 'coach'; this.defOpen = ''; this.closeChart();
    const p = this.play(view); if (p) { this.idx = this.startIdx(p); this.qi = this.firstOpenQ(p); }
    this.draw(); this.top();
  },
  closeChart() { this.open = ''; this.openU = ''; $('#modetail').classList.add('hidden'); },
  // the same market rows the Atlas uses (each list is kept by the app for a day)
  async loadRows() {
    await Prices.ensure();
    const league = $('#league').value;
    for (const k of this.data.lists || []) {
      if (Atlas.got.has(k)) continue;
      const [kind, t] = k.split(':');
      try { const r = await Prices.fetchType(kind, t, league, false); Atlas.got.add(k); for (const row of r.rows) Atlas.rows.set(row.name.toLowerCase(), row); } catch {}
    }
    Prices.extra = [...Atlas.rows.values()];
  },
  row(name) { return Atlas.row(name); },
  play(id) { return (this.data?.plays || []).find((p) => p.id === id) || null; },
  // the search to paste in the game for a button of the Regex tab: "Group|Label" → the string that tab would build for it
  vendorString(ref) {
    const terms = [];
    for (const one of String(ref).split('&&')) { // "A|x&&A|y": several buttons that must all match
      const [gn, label] = one.split('|'), g = (Regex.vendor?.groups || []).find((x) => x.name === gn), o = g?.options.find((x) => x.label === label);
      if (!o) return '';
      terms.push(...(Array.isArray(o.and) ? o.and : [o.re]));
    }
    return [...new Set(terms)].map((t) => `"${t}"`).join(' ');
  },
  chip(d, u) { return Atlas.item.call(this, d, u); },
  mmss(s) { return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); },
  // **bold** and [[a term]] (click it for what it means)
  rich(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[\[(.+?)\]\]/g, (m, t) => `<a href="#" class="moterm" data-term="${t}">${t}</a>`); },
  term(a) {
    const old = $('#moBody .motermbox'); if (old) old.remove();
    const name = a.dataset.term;
    if (this.defOpen === name) { this.defOpen = ''; return; }
    const d = (this.data.terms || []).find((x) => x.name === name); if (!d) return;
    this.defOpen = name;
    const at = a.closest('.mocstep, .moidea p, li, .moterms') || a.parentElement;
    at.insertAdjacentHTML('afterend', `<div class="motermbox"><b>${esc(d.name)}</b> ${esc(d.def)}</div>`);
  },
  // ── what you have done ──
  skipped(p) { return this.status[p.id] === 'skip'; },
  prog(p) { const n = (p.steps || []).length; let d = 0; for (let i = 0; i < n; i++) if (this.steps[p.id + ':' + i]) d++; return { d, n }; },
  finished(p) { const { d, n } = this.prog(p); return n > 0 && d === n; },
  // where to open a way: the idea if nothing is done, the first step left, or the end
  startIdx(p) { const { d, n } = this.prog(p); if (!d) return 0; if (d === n) return n + 1; for (let i = 0; i < n; i++) if (!this.steps[p.id + ':' + i]) return i + 1; return 0; },
  learned(p) { const q = p.quiz || []; return q.length > 0 && q.every((_, i) => this.quiz[p.id + ':' + i]); },
  firstOpenQ(p) { const q = p?.quiz || []; const i = q.findIndex((_, k) => !this.quiz[p.id + ':' + k]); return i < 0 ? 0 : i; },
  earned(id, since) { return this.log.filter((x) => (!id || x.id === id) && (!since || x.t >= since)).reduce((s, x) => s + x.div, 0); },
  stashOf(p) { let s = 0; (p.items || []).forEach((it, j) => { const n = +this.stash[p.id + '|' + j] || 0, r = n && this.row(it.name); if (r) s += n * r.v; }); return s; },
  // the way to suggest: one you started, else the first not done and not hidden (quick ones first)
  next() {
    const open = (this.data.plays || []).filter((p) => !this.skipped(p) && !this.finished(p));
    return open.find((p) => this.prog(p).d) || open.find((p) => p.glance?.effort === 'Quick') || open[0] || null;
  },
  nameOf(id) { return (Prices.nm[id] || (id === Prices.primaryId ? Prices.unit : id) || '').replace(/ Orb$/, ''); },
  // what the video's "44 Exalted" is in Divine today (prices are kept in Divine)
  toDiv(amt, unit) {
    const re = new RegExp('^' + unit, 'i'), id = Prices.units().find((x) => re.test(this.nameOf(x))), r = id ? Prices.rateOf(id) : 0;
    return r ? amt / r : null;
  },
  money(div) { return `<span class="momoney">${Prices.money(div)}</span>`; },
  answer(key, j) {
    const [id, qi] = key.split(':'), q = this.play(id).quiz[+qi];
    if (j === q.a) { this.quiz[key] = true; delete this.wrong[key]; } else this.wrong[key] = j;
    this.save(); this.draw();
  },
  add(id) {
    const amt = parseFloat($('#moAmt').value), r = Prices.rateOf($('#moEu').value);
    if (!(amt > 0)) { toast('Type how much you got'); return; }
    if (!r) { toast('Prices are not loaded yet'); return; }
    this.log.push({ t: Date.now(), id, div: amt / r, note: $('#moNote').value.trim().slice(0, 80) });
    this.save(); this.draw(); toast('Logged');
  },
  // the pictures of what a way is about: its items' icons with today's price under each, else the way's own symbol
  icons(p, big) {
    // a way that chases the top of a list (the ten dearest essences) shows those, priced in the unit it names (Exalted), whatever is picked at the top
    if (big && p.chase) {
      const re = new RegExp(p.chase.cat, 'i'), rows = [...Atlas.rows.values()].filter((r) => re.test(r.cat || '')).sort((a, b) => b.v - a.v).slice(0, p.chase.n || 5), rt = Prices.rateOf(p.chase.unit), ic = Prices.icons.get(p.chase.unit);
      if (rows.length && rt) return `<span class="mochase">The ${rows.length} dearest right now, in Exalted</span>` + rows.map((r) => `<span class="moico" title="${esc(r.name)}">${iconHtml(r.icon, r.name)}<b class="moname">${esc(r.name)}</b><small>${Prices.fmt(r.v * rt)}${ic ? iconHtml(ic, Prices.nm[p.chase.unit], 'ui') : ''}</small></span>`).join('');
    }
    // the things the video put a price on come first; each one gets its name and its price today
    const its = (p.items || []).slice().sort((a, b) => (b.vid ? 1 : 0) - (a.vid ? 1 : 0));
    const priced = its.filter((it) => it.vid); // only the ones the video gave a price for, else the list
    const rows = (big && priced.length ? priced : its).map((it) => this.row(it.name)).filter(Boolean).slice(0, big ? 3 : 1);
    if (!rows.length) return `<span class="moemoji">${esc(p.icon || '💰')}</span>`;
    return rows.map((r) => `<span class="moico" title="${esc(r.name)}">${iconHtml(r.icon, r.name)}${big ? `<b class="moname">${esc(r.name)}</b><small>${this.money(r.v)} now</small>` : ''}</span>`).join('');
  },
  // ── drawing ──
  draw() {
    const D = this.data; if (!D || !$('#moBody')) return;
    const th = D.theme || {}, v = D.video || {};
    // the currency picker, shared with the Market tab
    const opts = Prices.units().map((id) => '<option value="' + esc(id) + '">' + esc(this.nameOf(id)) + '</option>').join('');
    if ($('#moUnit').dataset.o !== opts) { $('#moUnit').innerHTML = opts; $('#moUnit').dataset.o = opts; }
    if (opts) $('#moUnit').value = Prices.uid;
    $('#moUnitBox').classList.toggle('hidden', !opts);
    const box = $('#modetail'); $('#moHold').append(box);
    $('#moBody').style.cssText = Object.entries({ ac: th.ac, ac2: th.ac2, deep: th.deep, mid: th.mid, bone: th.bone, hi: th.hi, line: th.line }).filter(([, x]) => x).map(([k, x]) => `--at-${k}:${x}`).join(';');
    const typed = { amt: $('#moAmt')?.value, note: $('#moNote')?.value }; // do not lose what was being typed when the prices arrive
    const p = this.play(this.view);
    const trail = p ? p.title : this.view === 'tracker' ? 'My progress' : this.view === 'terms' ? 'Words' : 'Ways to earn';
    $('#moBody').innerHTML = `<div class="atban"><svg viewBox="0 0 400 70" preserveAspectRatio="none" aria-hidden="true"><path d="M0 70 L0 40 L30 46 L58 30 L92 44 L128 24 L160 40 L196 20 L232 38 L268 26 L304 42 L340 30 L372 44 L400 36 L400 70 Z"/></svg><div class="attrail"><span class="nd"></span>Money <b>›</b> ${esc(trail)}</div></div>`
      + (p ? this.way(p) : this.tabs() + (this.view === 'tracker' ? this.tracker() : this.view === 'terms' ? this.terms() : this.home()))
      + `<p class="atsrc muted small">Source: <a href="#" data-url="${esc(v.url)}">${esc(v.title || '')}</a> (${esc(v.channel || '')}, ${esc(v.date || '')}). Prices change every day, so check one before you spend a lot of time on it.</p>`;
    if (typed.amt != null && $('#moAmt')) { $('#moAmt').value = typed.amt; $('#moNote').value = typed.note || ''; }
    if (this.open) { const it = $('#moBody .atd[data-u="' + CSS.escape(this.openU) + '"]'); if (it) this.place(it); else this.closeChart(); }
  },
  tabs() {
    const t = (id, label) => `<button type="button" data-view="${id}" class="${this.view === id ? 'on' : ''}">${label}</button>`;
    return `<div class="motabs">${t('home', 'Start')}${t('tracker', 'My progress')}${t('terms', 'Words')}</div>`;
  },
  // home: the one to do next, big, then the others as small tiles
  home() {
    const all = this.data.plays || [], nx = this.next(), D = this.data;
    const hero = nx
      ? (() => {
        const { d, n } = this.prog(nx);
        return `<div class="mohero"><small>${d ? 'Carry on' : 'Try this first'}</small><div class="moicons">${this.icons(nx, true)}</div><h2>${esc(nx.title)}</h2><p class="mobig">${this.rich(nx.headline || '')}</p><p class="mowhy">${this.rich(nx.why || '')}</p>`
          + `<button type="button" class="moprimary" data-open="${esc(nx.id)}">${d ? `Carry on with step ${d + 1} of ${n}` : 'Start'} ›</button></div>`;
      })()
      : `<div class="mohero"><h2>You have done every way</h2><p class="mowhy">Open My progress to see what they earned, or open a way below to do it again.</p></div>`;
    const tile = (p) => {
      const { d, n } = this.prog(p), fin = this.finished(p);
      return `<div class="motile2${fin ? ' fin' : ''}${this.skipped(p) ? ' skip' : ''}" data-open="${esc(p.id)}" role="button" tabindex="0"><div class="moicons sm">${this.icons(p, false)}</div><b>${esc(p.title)}</b>`
        + `<span class="mostate">${this.skipped(p) ? 'Skipped' : fin ? '✓ Done' : d ? `${d} of ${n} steps` : 'Not started'}</span></div>`;
    };
    return `<p class="atintro">${esc(D.intro || '')}</p>${hero}<h4 class="moh">All ${all.length} ways</h4><div class="mogrid">${all.map(tile).join('')}</div>`;
  },
  // one way: the idea, each step, then the end
  way(p) {
    const v = this.data.video || {}, n = (p.steps || []).length, back = this.sub === 'coach' ? '' : `<button type="button" class="mobtn" data-sub="coach">‹ Back to the steps</button>`;
    const body = this.sub === 'quiz' ? this.quizView(p) : this.sub === 'prices' ? this.pricesTab(p) : this.sub === 'earn' ? this.earn(p) : this.coach(p);
    const dots = Array.from({ length: n + 2 }, (_, k) => {
      const done = k === 0 ? this.idx > 0 : k <= n ? !!this.steps[p.id + ':' + (k - 1)] : this.finished(p);
      return `<button type="button" class="modot${done ? ' done' : ''}${k === this.idx && this.sub === 'coach' ? ' cur' : ''}" data-go="${k}" aria-label="${k === 0 ? 'The idea' : k <= n ? 'Step ' + k : 'The end'}"></button>`;
    }).join('');
    return `<div class="modh">${back || `<button type="button" class="mobtn" data-view="home">‹ All ways</button>`}<a href="#" data-url="${esc(`${v.url}&t=${p.at}s`)}" title="Open the video at this part">▶ Watch this part (${this.mmss(p.at)})</a></div>`
      + `<section class="mocoach"><div class="moicons">${this.icons(p, true)}</div><h2>${esc(p.title)}</h2><p class="mobig">${this.rich(p.headline || '')}</p>`
      + (this.sub === 'coach' ? `<div class="modots">${dots}</div>` : '') + body
      + `<div class="mofoot"><a href="#" data-sub="prices">Prices &amp; my stash</a><a href="#" data-sub="quiz">Quiz${this.learned(p) ? ' ✓' : ''}</a><a href="#" data-sub="earn">What I earned</a>`
      + (this.skipped(p) ? `<a href="#" data-status="${esc(p.id)}:try">Put it back</a>` : `<a href="#" data-status="${esc(p.id)}:skip">Not for me</a>`) + '</div></section>';
  },
  coach(p) {
    const n = (p.steps || []).length, i = Math.min(this.idx, n + 1), L = p.learn || {};
    if (i === 0) {
      const spot = (L.spot || []).length ? `<p class="mocl">You will know it by</p><ul class="molist">${L.spot.map((x) => `<li>${this.rich(x)}</li>`).join('')}</ul>` : '';
      const avoid = (L.mistakes || []).length ? `<p class="mocl">Do not</p><ul class="molist">${L.mistakes.map((x) => `<li>${this.rich(x)}</li>`).join('')}</ul>` : '';
      return `<div class="mocard3 moidea"><p class="mocl">The idea</p><p class="mocbig">${this.rich(p.why || '')}</p>${(L.how || []).map((x) => `<p>${this.rich(x)}</p>`).join('')}${spot}${avoid}</div>`
        + `<div class="monav"><span></span><button type="button" class="moprimary" data-go="1">Start step 1 ›</button></div>`;
    }
    if (i > n) {
      const f = this.finished(p), left = n - this.prog(p).d, nx = this.next();
      return `<div class="mocard3 mofin"><p class="mocl">${f ? '✓ All steps done' : `${left} step${left === 1 ? '' : 's'} not ticked yet`}</p>`
        + `<p class="mocbig">${f ? 'Now check what stuck, and keep count of what you earn.' : 'Go back to the dots above to finish them.'}</p>`
        + `<div class="mobtns"><button type="button" class="moprimary" data-sub="quiz">Check what I learned${this.learned(p) ? ' ✓' : ''}</button><button type="button" class="mobtn big" data-sub="prices">See today’s prices and my stash</button><button type="button" class="mobtn big" data-sub="earn">Log what I earned</button>`
        + (nx && nx !== p ? `<button type="button" class="mobtn big" data-open="${esc(nx.id)}">Next way: ${esc(nx.title)} ›</button>` : '') + '</div>'
        + `<p class="moreset"><a href="#" data-stepreset="${esc(p.id)}">Start this one over</a></p></div>`
        + `<div class="monav"><button type="button" class="mobtn" data-go="${n}">‹ Back</button><span></span></div>`;
    }
    const s = p.steps[i - 1], on = !!this.steps[p.id + ':' + (i - 1)];
    const btns = i === 1 ? [
      ...(p.copy || []).map((c) => `<button type="button" class="mobtn big" data-vend="${esc(c.vendor)}" title="${esc(this.vendorString(c.vendor))}">📋 ${esc(c.label)}</button>`),
      ...(p.go || []).map((c) => `<button type="button" class="mobtn big" data-atlas="${esc(c.atlas)}">➜ ${esc(c.label)}</button>`),
    ].join('') : '';
    return `<div class="mocard3"><p class="mocl">Step ${i} of ${n}${on ? ' · done ✓' : ''}</p><p class="mocstep">${this.rich(s.t)}</p>${s.tip ? `<p class="motip">💡 ${this.rich(s.tip)}</p>` : ''}${s.decide ? `<div class="modecide">${s.decide.map((d) => `<div class="modrow ${esc(d.cls || '')}"><b class="modtag">${esc(d.tag)}</b><p class="modwhen"><i>When:</i> ${this.rich(d.when)}</p><p>${this.rich(d.what)}</p></div>`).join('')}</div>` : ''}${btns ? `<div class="mobtns">${btns}</div>` : ''}</div>`
      + `<div class="monav"><button type="button" class="mobtn" data-go="${i - 1}">‹ Back</button>`
      + (on ? `<span><a href="#" class="moundo" data-undo="1">untick</a> <button type="button" class="moprimary" data-go="${i + 1}">Next ›</button></span>` : `<button type="button" class="moprimary" data-done="1">Done ✓ Next ›</button>`) + '</div>';
  },
  // the quiz, one question at a time
  quizView(p) {
    const qs = p.quiz || []; if (!qs.length) return '<p class="muted small">No quiz for this one.</p>';
    const qi = Math.min(this.qi, qs.length - 1), q = qs[qi], key = p.id + ':' + qi, solved = !!this.quiz[key], bad = this.wrong[key], m = q.o.length;
    const rot = key.split('').reduce((a, c) => a + c.charCodeAt(0), 0) % m; // so the right answer is not always first
    const opts = q.o.map((_, pos) => { const j = (pos + rot) % m; return `<button type="button" class="moo${solved && j === q.a ? ' ok' : ''}${bad === j ? ' bad' : ''}" data-ans="${esc(p.id)}:${qi}:${j}"${solved ? ' disabled' : ''}>${esc(q.o[j])}</button>`; }).join('');
    const more = qs.some((_, k) => !this.quiz[p.id + ':' + k]);
    return `<div class="mocard3"><p class="mocl">Question ${qi + 1} of ${qs.length}${this.learned(p) ? ' · learned ✓' : ''}</p><p class="mocstep">${this.rich(q.q)}</p><div class="moqo">${opts}</div>`
      + (solved ? `<p class="moqw">✓ ${this.rich(q.why)}</p>` : bad != null ? '<p class="moqw no">Not quite. Look at the steps and try again.</p>' : '') + '</div>'
      + `<div class="monav"><span></span>${solved ? (more ? '<button type="button" class="moprimary" data-nextq="1">Next question ›</button>' : '<button type="button" class="moprimary" data-sub="coach">You have learned it ✓ Back</button>') : '<span></span>'}</div>`;
  },
  pricesTab(p) {
    const items = p.items || [], rows = items.map((it, j) => {
      const key = p.id + '|' + j, r = this.row(it.name), n = +this.stash[key] || 0;
      let cmp = '';
      if (it.vid && r) {
        const vd = this.toDiv(it.vid.amt, it.vid.unit), now = r.v * it.vid.n;
        if (vd) { const ch = (now / vd - 1) * 100; cmp = `<div class="mocmp">${it.vid.n > 1 ? it.vid.n + ' of them' : 'One'}: the video said ${it.vid.amt} ${esc(it.vid.unit)}, now ${this.money(now)} <i class="${ch >= 0 ? 'up' : 'down'}">${ch >= 0 ? '+' : ''}${Math.round(ch)}%</i></div>`; }
      }
      const stash = r ? `<div class="mostash-r"><span>I have</span><button type="button" data-sk="${esc(key)}" data-d="-1" aria-label="One less">−</button><input class="mostash" type="number" min="0" step="1" value="${n}" data-sk="${esc(key)}"><button type="button" data-sk="${esc(key)}" data-d="1" aria-label="One more">+</button>${n ? `<span class="momv">= ${this.money(n * r.v)}</span>` : ''}</div>` : '';
      return `<div class="moitem"><div class="moi">${this.chip({ name: it.name }, p.id + '|' + j)}${it.says ? `<span class="mosays">${esc(it.says)}</span>` : ''}</div>${cmp}${stash}</div>`;
    }).join('');
    const tot = this.stashOf(p), list = (p.video || []).map((x) => `<li>${this.rich(x)}</li>`).join('');
    return `<div class="mocard3"><p class="mocl">Prices and my stash</p>` + (rows ? `<p class="motip">Press an item for its price history. “I have” keeps count of what is in your stash.</p>${rows}` : '')
      + (tot ? `<p class="mototal">In your stash: ${this.money(tot)}</p>` : '')
      + (list ? `<p class="mocl">What the video said</p><ul class="molist">${list}</ul>` : '')
      + (!rows && !list ? '<p class="muted small">No items to price for this one.</p>' : '') + '</div>';
  },
  earn(p) {
    const units = Prices.units(), mine = this.log.filter((x) => x.id === p.id).sort((a, b) => b.t - a.t), tot = mine.reduce((s, x) => s + x.div, 0);
    const form = units.length
      ? `<div class="moform"><input id="moAmt" type="number" min="0" step="any" placeholder="How much did you get?" aria-label="Amount"><select id="moEu" aria-label="Currency">${units.map((id) => `<option value="${esc(id)}"${id === Prices.uid ? ' selected' : ''}>${esc(this.nameOf(id))}</option>`).join('')}</select>`
        + `<input id="moNote" type="text" maxlength="80" placeholder="What did you sell? (optional)" aria-label="Note"><button type="button" class="moprimary" data-add="${esc(p.id)}">Log it</button></div>`
      : '<p class="muted small">Prices are loading: you can log earnings once they are.</p>';
    return `<div class="mocard3"><p class="mocl">What I earned</p><p class="motip">Type what you got when you sold something from this one. It is kept in Divine, so it shows in whichever currency you pick at the top.</p>${form}`
      + (mine.length ? `<p class="mototal">${mine.length} sale${mine.length > 1 ? 's' : ''}, ${this.money(tot)} in all</p>${mine.map((x) => this.logRow(x)).join('')}` : '<p class="muted small moempty">Nothing logged yet.</p>') + '</div>';
  },
  logRow(x, withPlay) {
    const when = new Date(x.t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }), pl = withPlay && this.play(x.id);
    return `<div class="molog"><span class="mold">${esc(when)}</span><span class="moln">${pl ? `<b>${esc(pl.title)}</b> ` : ''}${esc(x.note || '')}</span>${this.money(x.div)}<button type="button" class="model" data-del="${x.t}" title="Delete this entry" aria-label="Delete this entry">✕</button></div>`;
  },
  tracker() {
    const plays = this.data.plays || [], N = plays.length, now = Date.now(), day = new Date(); day.setHours(0, 0, 0, 0);
    const rg = this.range, since = rg === 'today' ? day.getTime() : rg === 'week' ? now - 7 * 864e5 : 0, total = this.earned('', since), sales = this.log.filter((x) => !since || x.t >= since).length;
    const fin = plays.filter((p) => this.finished(p)).length, learned = plays.filter((p) => this.learned(p)).length, stash = plays.reduce((s, p) => s + this.stashOf(p), 0);
    const by = plays.map((p) => [p, this.earned(p.id, since)]).filter(([, e]) => e > 0).sort((a, b) => b[1] - a[1]).slice(0, 5), top = by.length ? by[0][1] : 1;
    const nx = this.next(), recent = [...this.log].sort((a, b) => b.t - a.t).slice(0, 5);
    const r = (id, label) => `<button type="button" data-range="${id}" class="${rg === id ? 'on' : ''}">${label}</button>`;
    const meter = (n, label, of) => `<div class="mometer"><div class="momtop"><b>${n}</b><span>${label}</span></div><div class="mobar"><span style="width:${of ? Math.round((n / of) * 100) : 0}%"></span></div></div>`;
    return `<div class="mohero"><small>Earned</small><div class="mobigno">${total > 0 ? this.money(total) : '<span class="mozero">Nothing yet</span>'}</div>`
      + `<div class="morange">${r('today', 'Today')}${r('week', '7 days')}${r('all', 'All time')}</div>`
      + (sales ? `<p class="mosub">${sales} sale${sales === 1 ? '' : 's'} · in ${esc(this.nameOf(Prices.uid))}</p>` : '<p class="mosub">Log a sale on any way to start.</p>') + '</div>'
      + `<div class="mometers">${meter(fin, `of ${N} ways done`, N)}${meter(learned, `of ${N} learned`, N)}</div>`
      + (stash > 0 ? `<p class="mostashline">In my stash <b>${this.money(stash)}</b></p>` : '')
      + (nx ? `<button type="button" class="moprimary wide" data-open="${esc(nx.id)}">${this.prog(nx).d ? 'Carry on' : 'Next'}: ${esc(nx.title)} ›</button>` : '')
      + (by.length ? `<h4 class="moh">Best earners</h4>` + by.map(([p, e]) => `<div class="mobarrow" data-open="${esc(p.id)}"><span>${esc(p.title)}</span><div class="mobar"><span style="width:${Math.max(4, Math.round((e / top) * 100))}%"></span></div>${this.money(e)}</div>`).join('') : '')
      + (recent.length ? `<h4 class="moh">Latest</h4>${recent.map((x) => this.logRow(x, true)).join('')}` : '');
  },
  // the words: press one to read it big, with the ways that use it
  terms() {
    const t = [...(this.data.terms || [])].sort((a, b) => a.name.localeCompare(b.name)), w = t.find((x) => x.name === this.word);
    const used = w ? (this.data.plays || []).filter((p) => (p.terms || []).includes(w.name)) : [];
    return (w ? `<div class="mocard3 moworddef"><p class="mocl">Word</p><p class="mocbig">${esc(w.name)}</p><p>${esc(w.def)}</p>${used.length ? `<p class="mocl">Used in</p><div class="moterms">${used.map((p) => `<a href="#" class="moterm pill" data-open="${esc(p.id)}">${esc(p.title)}</a>`).join('')}</div>` : ''}</div>` : '<p class="mohint">Press a word</p>')
      + `<div class="moterms moall">${t.map((x) => `<a href="#" class="moterm pill${x.name === this.word ? ' on' : ''}" data-word="${esc(x.name)}">${esc(x.name)}</a>`).join('')}</div>`;
  },
  place(it) { (it.closest('.moitem') || it).insertAdjacentElement('afterend', $('#modetail')); $('#modetail').classList.remove('hidden'); },
  toggle(it) {
    const box = $('#modetail'), key = it.dataset.id, u = it.dataset.u || '';
    if (this.open === key && this.openU === u) { this.closeChart(); return; }
    const r = this.row(key.split('|').slice(1).join('|')); if (!r) return;
    this.open = key; this.openU = u; this.place(it);
    Prices.drawDetail(box, r, true);
  }
};

// ── "update available" button (checks the latest GitHub release) ──
const Update = {
  info: null,
  init() {
    window.api.onUpdate((u) => this.set(u));
    window.api.updateGet().then((u) => this.set(u));
    $('#btnUpd').onclick = () => this.open();
    $('#updX').onclick = () => $('#updBox').classList.add('hidden');
    $('#updDl').onclick = () => this.get();
    window.api.onUpdateProgress((p) => { $('#updDl').textContent = `Updating… ${Math.round(p * 100)}%`; });
    // the first start after an update says so, once the other start-up messages have had their turn
    const was = store.get('version', null);
    if (was && was !== S.version) setTimeout(() => toast('✓ Updated to version ' + S.version, 5000), 4000);
    store.set('version', S.version);
    $('#updPage').onclick = () => window.api.updatePage();
    $('#updSkip').onclick = () => { if (this.info) window.api.updateSkip(this.info.version); $('#updBox').classList.add('hidden'); $('#btnUpd').classList.add('hidden'); };
    $('#updCheck').onclick = async () => {
      if (this.info && !this.info.skipped) { this.open(); return; } // an update is already known: show it
      const btn = $('#updCheck'); btn.disabled = true; btn.textContent = 'Checking…';
      const r = await window.api.updateCheck(); btn.disabled = false;
      if (!r.ok) { this.line('', 'Could not check: ' + r.error + '. Are you online?'); btn.textContent = 'Try again'; }
      else if (r.update) { this.set({ ...r.update, skipped: false }); this.open(); }
      else { this.checked = new Date(); this.paint(); toast('✓ You have the latest version (' + r.current + ')'); }
    };
    this.paint();
  },
  line(cls, text) { const c = $('#updCard'); c.classList.remove('ok', 'new'); if (cls) c.classList.add(cls); $('#updLine').textContent = text; },
  // the card at the top of Settings: up to date, or the new version with one clear button
  paint() {
    const u = this.info && !this.info.skipped ? this.info : null, btn = $('#updCheck');
    if (u) {
      $('#updState').textContent = `Version ${u.version} is available`;
      this.line('new', `You have ${u.current}. Click to update.`);
      btn.textContent = '⬆ Update'; return;
    }
    $('#updState').textContent = this.checked ? 'You are up to date' : 'Updates';
    $('#updCard .upic').textContent = this.checked ? '✓' : '⬆';
    const t = this.checked ? ' · checked at ' + this.checked.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
    this.line(this.checked ? 'ok' : '', 'You have version ' + S.version + t);
    btn.textContent = 'Check for updates';
  },
  set(u) {
    this.info = u || null;
    this.paint();
    const b = $('#btnUpd');
    if (!u || u.skipped) { b.classList.add('hidden'); return; }
    b.textContent = '⬆ ' + u.version; b.title = `Version ${u.version} is available (you have ${u.current}) — click for details`;
    b.classList.remove('hidden'); sendHotRect(); // keep it clickable in click-through mode
    if (!this.told) { this.told = true; toast(`Update ${u.version} available — click ⬆ at the top`, 5000); }
  },
  open() {
    const u = this.info; if (!u) return;
    $('#updTitle').textContent = `Version ${u.version} is available`;
    $('#updSub').textContent = `You have ${u.current}` + (u.size ? ` · download ${Math.max(1, Math.round(u.size / 1048576))} MB` : '');
    // the notes are written in Markdown: drop its symbols
    $('#updNotes').textContent = (u.notes || '').replace(/\*\*|`/g, '').replace(/^#+ /gm, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim() || u.name || '';
    $('#updDl').disabled = false;
    $('#updDl').textContent = u.patch ? '⬆ Update now' : '⬇ Download';
    $('#updHow').textContent = u.patch ? 'The app restarts by itself. Your settings and progress stay as they are.'
      : 'After downloading: extract the zip, then delete the old folder. Your settings, hotkeys and personal bests carry over.';
    $('#updBox').classList.remove('hidden');
  },
  // update in place if this release allows it, otherwise download it in the browser
  async get() {
    if (!this.info?.patch) { window.api.updateDownload(); toast('Download started in your browser'); $('#updBox').classList.add('hidden'); return; }
    $('#updDl').disabled = true; $('#updDl').textContent = 'Updating…';
    const r = await window.api.updateInstall();
    if (r.ok) { $('#updDl').textContent = 'Restarting…'; return; }
    this.info = { ...this.info, patch: null, size: 0 };
    this.open();
    toast(`The app couldn't update itself (${r.error}). Use Download instead.`, 7000);
  }
};

function showLog(st) {
  if (st?.switchedFrom && !showLog.told) { showLog.told = true; toast('Using the game log PoE2 writes to now: ' + st.path, 6000); }
  Xp.logOk = !!st?.ok; Xp.render();
  // only worth a line when something is wrong: without the log, zones do not update by themselves
  $('#logState').textContent = st?.ok ? '' : '○ ' + (st?.error || 'Client.txt not connected') + ' (Settings ⚙)';
  if (st?.ok && st.path) $('#logPath').value = st.path;
}
let ct = false;
// Hot zone: tell the main process where the header buttons are, so they stay clickable in click-through mode.
function sendHotRect() {
  const pad = 6, rs = [$('#bar .ctrl'), $('#btnRx')].filter((e) => !e.classList.contains('hidden')).map((e) => e.getBoundingClientRect()); // the copy-regex button too, while it shows
  const x0 = Math.min(...rs.map((r) => r.left)), y0 = Math.min(...rs.map((r) => r.top)), x1 = Math.max(...rs.map((r) => r.right)), y1 = Math.max(...rs.map((r) => r.bottom));
  window.api.setHotRect({ x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 });
}
window.addEventListener('resize', sendHotRect);
$('#btnCT').onclick = () => window.api.setClickThrough(!ct);
$('#btnHide').onclick = () => window.api.minimize(); // the hotkey (Ctrl+Shift+Space) and the tray icon still show/hide it without the taskbar
// timer view when a run is going (running or paused) from any tab, or when collapsing from the timer tab
$('#btnMin').onclick = () => { const timer = !!(Timer.run && Timer.run.end == null); /* the small timer only while a campaign run is going; the Timer tab being open (maps live there now) does not count */ window.api.collapse(true, timer ? 'timer' : 'orb'); };
// The orb: click = open the overlay; press and move = drag (unless pinned); right-click = menu (pin/unpin).
const bubble = $('#bubble');
let orbPress = null, orbPinned = false;
function orbRelease(open) {
  if (!orbPress) return;
  const { dragging, moved } = orbPress; orbPress = null;
  if (dragging) window.api.dragEnd(); else if (open && !moved) window.api.collapse(false);
}
for (const el of $$('.mini')) {
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('button')) return;
    orbPress = { x: e.screenX, y: e.screenY, dragging: false, id: e.pointerId };
    try { el.setPointerCapture(e.pointerId); } catch {}
  });
  el.addEventListener('pointermove', (e) => {
    if (!orbPress || orbPress.moved) return;
    if (Math.abs(e.screenX - orbPress.x) + Math.abs(e.screenY - orbPress.y) > 5) {
      orbPress.moved = true; // a press that moved is never a click
      if (!orbPinned) { orbPress.dragging = true; window.api.dragStart(); }
    }
  });
  el.addEventListener('pointerup', () => orbRelease(true));
  el.addEventListener('pointercancel', () => orbRelease(false));
  el.addEventListener('lostpointercapture', () => orbRelease(false));
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); orbRelease(false); window.api.orbMenu(); });
}
window.addEventListener('blur', () => orbRelease(false));
$('#btnQuit').onclick = () => window.api.quit();

// ── inside the Trial of the Sekhemas ──────────────────────────────────────
// The log names the inside of the trial as its own area ("Sanctum_1_Foyer_1") and reports each key you collect. While you
// are in there a card explains the basics to someone doing it for the first time.
const Trial = {
  on: false, keys: {}, spent: {}, run: '', bossDown: false, crystals: 0, crystalTimer: null, // keys picked up, and those you clicked off
  KEY_ICON: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M7.5 5.5a6.5 6.5 0 1 0 6.2 8.5H15v4h3v-4h1.500v4h3.500V10h-9.300a6.500 6.500 0 0 0-6.200-4.500ZM6.5 9.8a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4Z"/></svg>',
  area(id, time) {
    this.on = /^Sanctum_/.test(id); // logged once on the way in; moving between rooms or floors logs nothing
    if (/^Sanctum_1_Foyer/.test(id)) { this.keys = {}; this.spent = {}; this.bossDown = false; this.run = time || ''; } // the entrance: a new run
  },
  // The advisor's line after the boss. The chests are still to be opened, so the card stays; it closes when you spend an
  // Ascendancy point (nothing else marks the end of a run while you are still standing in there)
  say(who, text) {
    if (!this.on || !/the advisor$/i.test(who) || !/^i knew you would succeed/i.test(text)) return false;
    this.bossDown = true; return true;
  },
  ascended() { this.on = false; },
  onSay(d) { if (this.say(d.who, d.text)) this.draw(); },
  onPassive() { this.ascended(); this.draw(); },
  held(kind) { return Math.max(0, (this.keys[kind] || 0) - (this.spent[kind] || 0)); },
  // using a key logs nothing, so you click it off the card (right-click puts it back)
  spend(kind, n) {
    this.spent[kind] = Math.max(0, Math.min(this.keys[kind] || 0, (this.spent[kind] || 0) + n));
    this.save(); this.draw();
  },
  noKey(kind) { if (kind in this.keys) { this.keys[kind] = 0; delete this.spent[kind]; } }, // a chest asked for one: none left
  save() { store.set('trialSpent', { run: this.run, spent: this.spent }); },
  zone(name) { if (!/^act \d|trial of the sekhemas/i.test(name)) this.on = false; }, // "Act 2" is just the map being open
  key(kind) { this.keys[kind] = (this.keys[kind] || 0) + 1; },
  onArea(d) { this.area(d.id, d.time); this.draw(); },
  onZone(name) { this.zone(name); this.draw(); },
  onKey(d) { this.key(d.kind); this.draw(); },
  onNoKey(d) { this.noKey(d.kind); this.save(); this.draw(); },
  // an Escape room reports how many crystals are left. A failed room reports nothing, so the count also goes after a
  // minute without news
  onCrystals(d) {
    clearTimeout(this.crystalTimer);
    this.crystals = d.left;
    if (d.left) this.bossDown = false; // another room after a boss: a longer trial, on its next floor
    if (d.left) this.crystalTimer = setTimeout(() => { this.crystals = 0; this.draw(); }, 60000);
    this.draw();
  },
  // after a restart: work out from the log whether you are in a run, and with how many keys
  fromLog(events) {
    this.on = false; this.keys = {}; this.spent = {}; this.bossDown = false;
    for (const e of events) {
      if (e.t === 'area') this.area(e.d.id, e.d.time); else if (e.t === 'zone') this.zone(e.d.zone);
      else if (e.t === 'key') this.key(e.d.kind); else if (e.t === 'nokey') this.noKey(e.d.kind);
      else if (e.t === 'say') this.say(e.d.who, e.d.text); else if (e.t === 'passive' && !e.d.off) this.ascended();
    }
    const saved = store.get('trialSpent', null);
    if (saved && saved.run === this.run) this.spent = saved.spent || {};
    this.draw();
  },
  draw() {
    const el = $('#trialCard'); if (!el) return;
    const show = this.on && Chars.live();
    el.classList.toggle('hidden', !show);
    if (!show) { this.crystals = 0; return; }
    const n = this.crystals, left = n ? `<div class="cry">💎 <b>${n}</b> Death Crystal${n > 1 ? 's' : ''} left. Click ${n > 1 ? 'them all' : 'it'} before time runs out</div>` : '';
    const rank =(k) => ['gold', 'silver', 'bronze'].indexOf(k.toLowerCase()) >>> 0; // best first, unknown kinds last
    const keys = Object.keys(this.keys).sort((a, b) => rank(a) - rank(b)).map((k) => {
      const n = this.held(k);
      return `<span class="key ${esc(k.toLowerCase())}${n ? '' : ' none'}" data-k="${esc(k)}" title="${n} ${esc(k)} key${n === 1 ? '' : 's'}. Click when you use one (right-click to put it back)">${this.KEY_ICON}${n}</span>`;
    }).join('');
    const tips = this.bossDown
      ? `<li><b>Open the chests</b> with your keys. Click a key above when you use it.</li>
      <li><b>Claim your Ascendancy</b> before you leave.</li>`
      : `<li><b>Watch your Honour.</b> If it runs out, the trial ends, even if you still have health.</li>
      <li><b>Dodge roll through traps.</b> Timed well, the roll takes you through most of them unharmed. Getting hit costs Honour.</li>
      <li><b>Prefer rooms in this order:</b> Ritual &gt; Chalice &gt; Escape &gt; Hourglass &gt; Gauntlet.</li>
      <li><b>Pick up keys.</b> They open reward chests. Click a key above when you use it.</li>`;
    el.innerHTML = `<div class="th"><b>${this.bossDown ? 'Boss defeated' : 'Trial ongoing'}<span class="more-i" title="Hover for tips">ⓘ</span></b><span class="keys">${keys || '<i>No keys yet</i>'}</span></div>${left}
      <ul>${tips}</ul>`;
    $$('.key', el).forEach((k) => {
      k.onclick = () => this.spend(k.dataset.k, 1);
      k.oncontextmenu = (e) => { e.preventDefault(); this.spend(k.dataset.k, -1); };
    });
  }
};

// ── the map you are in: how long you have been in it, and how many times you died there ──
// Going to the hideout and back through a portal logs the same map again with the same seed: that is one run, and the clock
// only counts the time spent inside it.
const MapRun = {
  run: store.get('mapRun', null), // { id, seed, spent (ms), since (ms, 0 outside), deaths }
  logMs(t) { const ms = Date.parse(String(t || '').replace(/\//g, '-').replace(' ', 'T')); return Number.isFinite(ms) ? ms : Date.now(); },
  onArea(d, catchup) {
    const map = /^Map/i.test(String(d.id)), r = this.run; this.ask = false;
    // The time in the map so far counts. After a reload or restart (catch-up) it counts up to the last moment this app saw it running (the beat), so a reload in the middle of a map does not lose it; the time the app was closed does not count.
    if (r?.since) { r.spent += Math.max(0, (catchup ? Math.min(r.beat || r.since, Date.now()) : Date.now()) - r.since); r.since = 0; r.left = Date.now(); }
    if (!map) { this.save(); this.drawLast(); return; }
    if (r && r.id === d.id && String(r.seed) === String(d.seed)) { if (!r.since && !r.done) { if (r.left && !catchup) r.spent += Math.max(0, Date.now() - r.left); r.left = 0; r.since = Date.now(); } if (!r.done) r.deaths = Math.max(r.deaths, d.deaths || 0); } // back in the same map: the time out (a trip to the hideout) counts too
    else { this.archive(r); this.run = { id: d.id, seed: d.seed, name: '', level: d.level, xp: this.xpAt(d.raw ?? d.level), ups: 0, upTo: 0, spent: 0, since: catchup ? this.logMs(d.time) : Date.now(), at: catchup ? this.logMs(d.time) : Date.now(), deaths: d.deaths || 0 }; }
    this.save(); this.draw(); this.drawLast();
    if (!catchup && this.isFav(d.id) && !(r && r.id === d.id && String(r.seed) === String(d.seed))) setTimeout(() => this.favFx(d.id, false), 600); // a map you like: the card shines once as you walk in
  },
  // a finished map goes into the history (the last 1000), unless you were barely in it
  hist: store.get('mapHist', []),
  archive(r) {
    if (!r || r.arch || (r.spent < 10000 && !r.deaths)) return;
    this.hist.unshift({ id: r.id, name: r.name, level: r.level, xp: r.xp, ups: r.ups || 0, upTo: r.upTo || 0, spent: r.spent, deaths: r.deaths, done: !!r.done, result: r.result || '', at: r.at || Date.now(), ex: !!r.ex });
    this.hist.length = Math.min(this.hist.length, 1000); store.set('mapHist', this.hist);
  },
  // what the map was worth to you: the XP % for its area level against your level (the game log has no XP amounts)
  xpAt(a) { const L = Xp.char?.level; return L && a ? Math.round(Xp.mult(L, a) * 100) : 0; },
  onLevelUp(d) { const r = this.run; if (r?.since) { r.ups = (r.ups || 0) + 1; r.upTo = d.level; this.save(); this.draw(); } },
  setName(id, name) { if (this.run && this.run.id === id && !this.run.name) { this.run.name = name; this.save(); this.drawStats(); } },
  // how many of the runs you marked were a success (runs marked only as done, or not at all, do not count)
  rate(arr) { const w = arr.filter((h) => h.result === 'win').length, m = w + arr.filter((h) => h.result === 'fail').length; return { w, m, pct: m ? Math.round((w / m) * 100) : null }; },
  tierOf(l) { return l >= 65 && l <= 80 ? 'T' + (l - 64) : l ? 'Area ' + l : ''; },
  // m:ss (h:mm:ss past an hour)
  f(ms) { const s = Math.round(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); },
  // your average in this kind of map, once you have two earlier runs of it (barely-entered ones do not count)
  avgFor(id) { const t = this.hist.filter((h) => h.id === id && h.spent >= 30000 && !h.ex); return t.length >= 2 ? { avg: t.reduce((a, h) => a + h.spent, 0) / t.length, n: t.length } : null; },
  // the clock turns amber once this map takes longer than your average for it, red at one and a half times
  paceClass(id) { const p = this.avgFor(id), m = this.ms(); return !p ? '' : m > p.avg * 1.5 ? 'slow' : m > p.avg ? 'late' : ''; },
  // change like on a stock ticker. Less is better for time and deaths, so down is green and up is red
  trend(cur, base, fmt, tip, min) {
    const d = cur - base; if (!Number.isFinite(d) || Math.abs(d) < min) return '';
    return ' <i class="tr ' + (d < 0 ? 'good' : 'bad') + '" title="' + esc(tip) + '">' + (d < 0 ? '▼' : '▲') + fmt(Math.abs(d)) + '</i>';
  },
  // what a finished map is compared with: your earlier runs of the same map, or else of the same tier (the last 10)
  base(h) {
    const ok = this.hist.filter((x) => x !== h && x.at < h.at && x.spent >= 30000 && !x.ex), same = ok.filter((x) => x.id === h.id), set = (same.length ? same : ok.filter((x) => x.level === h.level)).slice(0, 10);
    return set.length ? { best: same.length ? Math.min(...same.map((x) => x.spent)) : 0, what: same.length ? 'this map' : 'tier ' + this.tierOf(h.level), n: set.length, time: set.reduce((a, x) => a + x.spent, 0) / set.length, dead: set.reduce((a, x) => a + (x.deaths || 0), 0) / set.length } : null;
  },
  rowTrend(h) {
    if (h.now || h.ex || h.spent < 30000) return { t: '', d: '' };
    const b = this.base(h); if (!b) return { t: '', d: '' };
    const tip = 'Against your ' + b.n + ' earlier run' + (b.n === 1 ? '' : 's') + ' of ' + b.what + (b.best ? ' (your best was ' + this.f(b.best) + ')' : '');
    return { pb: !!b.best && h.spent < b.best, t: this.trend(h.spent, b.time, (v) => this.f(v), tip + ': ' + this.f(b.time) + ' on average', Math.max(10000, b.time * 0.05)), d: this.trend(h.deaths || 0, b.dead, (v) => String(Math.round(v)), tip + ': ' + (Math.round(b.dead * 10) / 10) + ' deaths on average', 0.5) };
  },
  // the summary line against what came before: today against the maps before today, or the last 10 against the 10 before
  sumTrend(range, everyone, rows) {
    const none = { t: '', d: '' }, ok = (h) => !h.now && !h.ex && h.spent >= 30000, mean = (a, k) => a.reduce((s, h) => s + (h[k] || 0), 0) / a.length;
    let cur, prev, tip;
    if (range === 'all') { const a = everyone.filter(ok), k = Math.min(10, Math.floor(a.length / 2)); if (k < 2) return none; cur = a.slice(0, k); prev = a.slice(k, 2 * k); tip = 'The last ' + k + ' maps against the ' + k + ' before'; }
    else { const d0 = new Date(); d0.setHours(0, 0, 0, 0); cur = rows.filter(ok); prev = everyone.filter((h) => ok(h) && h.at < d0.getTime()).slice(0, 10); if (!cur.length || prev.length < 2) return none; tip = 'Today against your ' + prev.length + ' maps before today'; }
    return { t: this.trend(mean(cur, 'spent'), mean(prev, 'spent'), (v) => this.f(v), tip + '. Average time was ' + this.f(mean(prev, 'spent')) + '.', Math.max(10000, mean(prev, 'spent') * 0.05)), d: this.trend(mean(cur, 'deaths'), mean(prev, 'deaths'), (v) => (Math.round(v * 10) / 10) + '/map', tip + '. Deaths a map were ' + (Math.round(mean(prev, 'deaths') * 10) / 10) + '.', 0.1) };
  },
  // which waystone tier suits you: from how your last maps at each tier went (the app cannot see your gear's numbers, only how it does)
  tiers() {
    const L = Xp.char?.level, by = {};
    this.hist.filter((h) => h.spent >= 30000 && !h.ex && h.level >= 65 && h.level <= 80).forEach((h) => (by[h.level - 64] ||= []).push(h));
    const rows = Object.keys(by).map(Number).sort((a, b) => b - a).map((t) => {
      const s = by[t].slice(0, 10), n = s.length, dpm = s.reduce((a, h) => a + (h.deaths || 0), 0) / n, sr = MapRun.rate(s);
      // too many failed maps worsen the verdict (with at least 2 marked runs): under 50% is too hard, under 75% is risky
      const dv = n < 2 ? '' : dpm <= 0.5 ? 'good' : dpm <= 1.2 ? 'warn' : 'bad', v = !dv ? '' : sr.m >= 2 && sr.pct < 50 ? 'bad' : sr.m >= 2 && sr.pct < 75 && dv === 'good' ? 'warn' : dv;
      return { t, n, time: s.reduce((a, h) => a + h.spent, 0) / n, dpm, xp: L ? Math.round(Xp.mult(L, 64 + t + MapRun.off()) * 100) : 0, sr, v };
    });
    // XP counts too: of the comfortable tiers, those with full XP at your level come first (the highest of them wins); with none, the one with the most XP
    const pct = (t) => (L ? Math.round(Xp.mult(L, 64 + t + MapRun.off()) * 100) : 0), fullT = []; for (let t = 1; t <= 16; t++) if (L && pct(t) >= 100) fullT.push(t);
    const good = rows.filter((r) => r.v === 'good'), full = good.filter((r) => !r.xp || r.xp >= 100), sweet = (full.length ? full : good.slice().sort((a, b) => b.xp - a.xp || b.t - a.t))[0] || null; // rows are highest first
    const r1 = (v) => Math.round(v * 10) / 10, dm = (v) => r1(v) + (r1(v) === 1 ? ' death a map' : ' deaths a map'), byT = (t) => rows.find((r) => r.t === t);
    const fullTxt = L >= 55 && fullT.length ? ' At level ' + L + ', <b>T' + fullT[0] + '–T' + fullT[fullT.length - 1] + '</b> give full XP.' : '';
    let line = '';
    if (sweet) {
      const up = byT(sweet.t + 1), nx = sweet.t + 1, nxXp = pct(nx);
      line = 'Best tier for your gear: <b>T' + sweet.t + '</b> <span class="muted">(' + dm(sweet.dpm) + ', ' + this.f(sweet.time) + ' average' + (sweet.sr.m >= 2 ? ', ' + sweet.sr.pct + '% success' : '') + (sweet.xp ? ', ' + sweet.xp + '% XP' : '') + ')</span>.'
        + (sweet.t >= 16 ? '' : nxXp && nxXp < sweet.xp ? ' <b>T' + nx + '</b> would cut your XP to ' + nxXp + '%.' : !up ? ' Try <b>T' + nx + '</b> next' + (nxXp ? ' (' + nxXp + '% XP)' : '') + '.' : up.n < 2 ? ' T' + up.t + ': only one run so far.' : up.v === 'good' ? '' : ' T' + up.t + ' was harder (' + dm(up.dpm) + (up.sr.m >= 2 && up.sr.pct < 75 ? ', ' + up.sr.pct + '% success' : '') + ').')
        + (sweet.xp && sweet.xp < 100 ? ' At your level it only gives ' + sweet.xp + '% XP.' : '') + fullTxt;
    } else {
      const hard = rows.filter((r) => r.n >= 2).sort((a, b) => a.t - b.t)[0];
      if (hard) line = 'No tier is comfortable yet: <b>T' + hard.t + '</b> costs ' + dm(hard.dpm) + (hard.sr.m >= 2 && hard.sr.pct < 75 ? ' and only ' + hard.sr.pct + '% succeed' : '') + '.' + (hard.t > 1 ? ' Try <b>T' + (hard.t - 1) + '</b>.' : '') + fullTxt;
      else if (fullTxt) line = fullTxt.trim() + ' Play a few maps and this shows which one suits your gear.';
    }
    return { rows, sweet, line };
  },
  // the numbers for a range: the maps in it (the one you are in first), their totals, and how they changed against what came before
  stats(range) {
    const live = this.run ? [{ ...this.run, now: !!this.run.since }] : []; // the last map stays in the list while you are in the hideout
    const everyone = live.concat(this.hist.filter((h) => !(this.run && h.at === this.run.at && h.id === this.run.id)));
    const day = new Date().toDateString(), rows = range === 'all' ? everyone : everyone.filter((h) => new Date(h.at).toDateString() === day);
    const ms = (h) => (h.now ? this.ms() : h.spent), crows = rows.filter((h) => !h.ex), n = crows.length; // runs you left out stay in the list but not in the numbers
    const total = crows.reduce((a, h) => a + ms(h), 0), dead = crows.reduce((a, h) => a + (h.deaths || 0), 0), ups = crows.reduce((a, h) => a + (h.ups || 0), 0);
    // maps an hour: from when the first map started to when the last one ended (the time between maps counts)
    const span = n ? Math.max(...crows.map((h) => h.at + ms(h))) - Math.min(...crows.map((h) => h.at)) : 0, perHour = range === 'today' && n >= 2 && span >= 600000 ? n / (span / 3600000) : 0; // only for a day: across days it would mean nothing
    return { everyone, rows, crows, ms, n, total, dead, ups, perHour, st: this.sumTrend(range, everyone, crows) };
  },
  // three tiles: how many maps, the average time (the total small under it), the deaths a map (the total small under it)
  tilesHtml(S) {
    const { n, total, dead, ups, perHour, st } = S, f = (m) => this.f(m), r1 = (v) => Math.round(v * 10) / 10;
    const sr = this.rate(S.crows.filter((h) => !h.now)); // the Success tile only shows once you have marked a map
    // a tile: the number big, then up to two small lines under it
    const tile = (label, val, lines, tip) => '<div class="mht"' + (tip ? ' title="' + esc(tip) + '"' : '') + '><small>' + label + '</small><b>' + val + '</b>' + [0, 1].map((i) => '<span>' + (lines[i] || '&nbsp;') + '</span>').join('') + '</div>';
    return '<div class="mhtiles' + (sr.m ? ' four' : '') + '">'
      + tile('Maps', n, [ups ? ups + ' level-up' + (ups === 1 ? '' : 's') : '', perHour ? r1(perHour) + ' an hour' : ''], 'Maps an hour: from the first map you entered to the end of the last one, the time between maps counts')
      + tile('Average time', f(total / n), ['<b>' + f(total) + '</b>' + (sr.m ? '' : ' in total'), st.t.trim()], sr.m ? 'Average time. The small number under it is the total time of these maps.' : '')
      + tile('Deaths a map', r1(dead / n), ['<b>' + dead + '</b>' + (sr.m ? ' total' : ' in total'), st.d.trim()])
      + (sr.m ? tile('Success', sr.pct + '%', ['<b>' + sr.w + '</b> of ' + sr.m + ' marked'], 'Maps you marked as a success, out of the ones you marked Success or Failed') : '')
      + '</div>';
  },
  // your average in the kind of map you are in: earlier runs of the same map (the last 10), or else of the same tier
  here() {
    const r = this.run, ok = this.hist.filter((h) => h.spent >= 30000 && !h.ex && !(h.at === r.at && h.id === r.id)), same = ok.filter((h) => h.id === r.id);
    const set = (same.length ? same : ok.filter((h) => h.level === r.level)).slice(0, 10); if (!set.length) return null;
    const dead = set.reduce((a, h) => a + (h.deaths || 0), 0);
    return { what: same.length ? (r.name || 'this map') : this.tierOf(r.level) + ' maps', n: set.length, avg: set.reduce((a, h) => a + h.spent, 0) / set.length, dead, perMap: dead / set.length, best: Math.min(...set.map((h) => h.spent)), sr: this.rate(set) };
  },
  // under the next step, in the endgame, two compact lines. Current: today's maps. Map statistic (inside a map): the averages for this kind of map. A click anywhere on it opens the history.
  drawStats() {
    const el = $('#mapStats'); if (!el) return;
    const endgame = Campaign.flat.length && Campaign.campaignDone(), inMap = !!this.run && /^Map/i.test(String(this.run.id)) && (!!this.run.since || (!!this.run.done && /^Map/i.test(String(Xp.area?.id || ''))));
    const S = endgame ? this.stats('today') : null, A = endgame && inMap ? this.here() : null, fresh = inMap && this.run.since && Date.now() - this.run.since < 10000, show = endgame && (inMap ? !!A && !!fresh : S.n > 0); // nothing to say: no line. In a map the numbers are there for the first 10 seconds, then they fold away
    this.statsOpen = !!(show && inMap);
    el.classList.toggle('hidden', !show);
    document.body.classList.toggle('mapjoin', show && !this.isFolded()); // the card or the last-map line above and this one are drawn as one box (not once the card has folded away)
    if (!show) return;
    const f = (m) => this.f(m), r1 = (v) => Math.round(v * 10) / 10, b = (v) => '<b>' + v + '</b>', row = (label, tip, parts, long) => '<div class="msr" title="' + esc(tip) + '"><span class="msl' + (long ? ' long' : '') + '">' + label + '</span><span class="msv">' + parts.filter(Boolean).map((p) => '<span>' + p + '</span>').join('') + '</span></div>';
    const tot = (v) => '<span class="ot">(' + b(v) + ')</span>';
    const pin = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6l6-2.500 6 2.500 6-2.500v14.500l-6 2.500-6-2.500-6 2.500z"/><path d="M9 3.500v14.500M15 6v14.500"/></svg>'; // a folded map: the maps you have been to
    const small = Compact.on; // the small window: only the top numbers
    const cur = !inMap && S.n ? row('Today', 'Your maps today. Click to open the history.', small ? ['total ' + pin + ' ' + b(S.n), 'avg ⏱ ' + b(f(S.total / S.n)), 'avg 💀 ' + b(r1(S.dead / S.n))] : ['total ' + pin + ' ' + b(S.n), 'avg ⏱ ' + b(f(S.total / S.n)) + S.st.t + ' ' + tot(f(S.total)), '💀 ' + b(r1(S.dead / S.n)) + '/map' + S.st.d.replace('/map<', '<') + ' ' + tot(S.dead)]) : '';
    // in a map: the statistics for this kind of map (the same map, or else the same tier), under the card that shows the run you are in
    const name = A && /maps$/.test(A.what) ? '' : this.run?.name || '', label = 'Stats', // the map and its tier are on the card above: the label does not repeat them
      map = !inMap ? '' : A ? row(label, 'Your last ' + A.n + ' run' + (A.n === 1 ? '' : 's') + ' of ' + (name ? 'this map' : 'this tier') + '. Click to open the history.', ['total ' + pin + ' ' + b(A.n), 'avg ⏱ ' + b(f(A.avg)), 'avg 💀 ' + b(r1(A.perMap)), !small && A.sr.m ? '✓ ' + b(A.sr.pct + '%') : '']) : '';
    el.innerHTML = cur + map;
  },
  // the Mapping tab. Top: which view (Maps, By map, By tier) and which range (Today, All). Then four numbers, the tier advice, and one list at a time.
  draw() {
    this.drawLast();
    const el = $('#tmMaps'); if (!el || !$('#tab-mapping').classList.contains('on')) return;
    const range = store.get('mapRange', 'today'), view = store.get('mhView', 'maps'), f = (m) => this.f(m), r1 = (v) => Math.round(v * 10) / 10;
    const S = this.stats(range), { everyone, rows, crows, ms, n, total, dead, ups, perHour, st } = S;
    const done = crows.filter((h) => !h.now && h.spent >= 30000), fast = done.length >= 2 ? done.reduce((a, h) => (h.spent < a.spent ? h : a)) : null, slow = done.length >= 2 ? done.reduce((a, h) => (h.spent > a.spent ? h : a)) : null;
    const mk = (rows, ms) => { const by = {}; rows.forEach((h) => { const g = (by[h.id] ||= { id: h.id, name: h.name || 'Map', n: 0, total: 0, best: Infinity, dead: 0, w: 0, m: 0 }); g.name = g.name === 'Map' && h.name ? h.name : g.name; g.n++; g.total += ms(h); g.dead += h.deaths || 0; if (h.result === 'win') { g.w++; g.m++; } else if (h.result === 'fail') g.m++; if (!h.now && h.spent >= 30000) g.best = Math.min(g.best, h.spent); }); return by; };
    const by = mk(crows, ms);
    const tg = this.tiers();
    const groups = Object.values(by).sort((a, b) => (this.pos(a.id) - this.pos(b.id)) || b.n - a.n || a.name.localeCompare(b.name));
    const tab = (id, key, items, cur) => '<div class="seg" id="' + id + '">' + items.map(([v, label]) => '<button data-' + key + '="' + v + '"' + (v === cur ? ' class="on"' : '') + '>' + label + '</button>').join('') + '</div>';
    const bar = '<div class="mhbar">' + tab('mhView', 'v', [['maps', 'Maps'], ['map', 'By map'], ['tier', 'By tier'], ['rated', '👍 👎']], view) + (view === 'rated' ? '' : tab('mhRange', 'r', [['today', 'Today'], ['all', 'All']], range)) + '</div>';
    const tiles = this.tilesHtml(S);
    const day0 = (h) => { const d = new Date(h.at), t = new Date(); return d.toDateString() === t.toDateString() ? 'Today' : d.toDateString() === new Date(t.getTime() - 864e5).toDateString() ? 'Yesterday' : d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }); };
    const byHead = '<li class="hd"><span>Map</span><span>Runs</span><span title="Average time / fastest run">⏱ Avg / Best</span><span title="Average deaths a map / deaths in total">💀 Avg / Total</span><span>Success</span></li>';
    const byRow = (g) => '<li><span class="mn">' + this.starHtml(g.id) + esc(g.name) + '</span><span class="mt">' + (g.n ? '×' + g.n : '–') + '</span><span class="mc" title="Average time / fastest run (30 seconds or more)">' + (g.n ? f(g.total / g.n) : 'not played') + '<i class="sl"> / ' + (g.best < Infinity ? f(g.best) : '–') + '</i></span><span class="md' + (g.dead ? ' bad' : '') + '" title="Average deaths a map / ' + g.dead + ' death' + (g.dead === 1 ? '' : 's') + ' in ' + g.n + ' run' + (g.n === 1 ? '' : 's') + '">' + (g.n ? r1(g.dead / g.n) : '–') + '<i class="sl"> / ' + g.dead + '</i></span><span class="ms' + (g.m ? (g.w / g.m < 0.5 ? ' bad' : g.w / g.m < 0.75 ? ' warn' : ' good') : '') + '" title="' + (g.m ? g.w + ' of ' + g.m + ' marked as a success' : 'No run marked Success or Failed yet') + '">' + (g.m ? Math.round((g.w / g.m) * 100) + '%' : '–') + '</span></li>';
    let list = '';
    if (view === 'rated') {
      const SA = this.stats('all'), all = mk(SA.crows, SA.ms);
      const sec = (title, ic, mine, none) => { const g = Object.keys(mine).map((id) => all[id] || { id, name: mine[id] || 'Map', n: 0, total: 0, best: Infinity, dead: 0, w: 0, m: 0 }).sort((x, y) => y.n - x.n || x.name.localeCompare(y.name)); return '<div class="mhsub">' + ic + ' ' + title + ' <small>' + g.length + '</small></div>' + (g.length ? '<ul class="mhlist mhby">' + byHead + g.map(byRow).join('') + '</ul>' : '<div class="muted small">' + none + '</div>'); };
      list = sec('Liked maps', '👍', this.favs, 'Press 👍 on a map card, or in the lists here, to keep the maps you like in this list.') + sec('Disliked maps', '👎', this.dis, 'Press 👎 on a map you would rather skip.') + '<div class="muted small mhfoot">The numbers are from all the runs in your history.</div>';
      el.innerHTML = bar + list; return;
    }
    if (view === 'maps') {
      let last = '';
      list = '<ul class="mhlist"><li class="hd"><span>Map</span><span>Tier</span><span>Time</span><span>Deaths</span></li>' + rows.slice(0, 25).map((h) => {
        const tr = this.rowTrend(h), dl = range === 'all' ? day0(h) : '', head = dl && dl !== last ? '<li class="day">' + esc(dl) + '</li>' : ''; last = dl || last;
        const xk = h.at + ':' + esc(h.id);
        return head + '<li' + (h.now || h.ex ? ' class="' + [h.now ? 'now' : '', h.ex ? 'ex' : ''].filter(Boolean).join(' ') + '"' : '') + '><span class="mn">' + MapRun.starHtml(h.id) + esc(h.name || 'Map') + (h.now ? '<em>now</em>' : '') + (h.ex ? '<em class="exon" data-excl="' + xk + '" title="This run is left out of the averages, totals and tier advice. Click to count it again.">⊘ out</em>' : '<em class="exb" data-excl="' + xk + '" title="Leave this run out of the averages, totals and tier advice. It stays in the list.">⊘</em>') + (h.done ? (h.result === 'fail' ? '<em class="fail" data-flip="' + h.at + ':' + esc(h.id) + '" title="You marked this map as failed. Click to change it.">✗</em>' : '<em class="up" data-flip="' + h.at + ':' + esc(h.id) + '" title="' + (h.result === 'win' ? 'You marked this map as a success' : 'You marked this map as done') + '. Click to change it.">✓</em>') : '') + (h.ups ? '<em class="up" title="You levelled up in this map">▲ Lv ' + esc(h.upTo) + '</em>' : '') + (h.xp && h.xp < 100 ? '<em class="xpw ' + Xp.color(h.xp / 100) + '" title="XP for this map’s area level against your level. The game log has no XP amounts.">XP ' + h.xp + '%</em>' : '') + '</span><span class="mt">' + esc(this.tierOf(h.level)) + '</span><span class="mc">' + (h.now ? '<i class="mhlive">' + f(ms(h)) + '</i>' : f(ms(h))) + tr.t + (tr.pb ? ' <i class="pb" title="Your best time in this map">★</i>' : '') + '</span><span class="md' + (h.deaths ? ' bad' : '') + '">' + (h.deaths || 0) + tr.d + '</span></li>';
      }).join('') + '</ul>'
        + (fast ? '<div class="mhsum sub">Fastest <b>' + esc(fast.name || 'Map') + ' ' + f(fast.spent) + '</b>' + (slow && slow !== fast ? ' · slowest <b>' + esc(slow.name || 'Map') + ' ' + f(slow.spent) + '</b>' : '') + '</div>' : '');
    } else if (view === 'map') {
      list = '<ul class="mhlist mhby">' + byHead + groups.map(byRow).join('') + '</ul>';
    } else {
      list = tg.rows.length
        ? '<ul class="mhlist mhtierl"><li class="hd"><span>Tier</span><span>Runs</span><span>Average</span><span title="Deaths a map">Deaths</span><span>Success</span><span>XP</span></li>' + tg.rows.map((r) => '<li' + (r === tg.sweet ? ' class="sweet"' : '') + '><span class="mn">T' + r.t + (r === tg.sweet ? ' ★' : '') + '</span><span class="mt">' + (r.n < 2 ? '1 run' : '×' + r.n) + '</span><span class="mc">' + f(r.time) + '</span><span class="md ' + r.v + '" title="Up to 0.5 is comfortable, up to 1.2 risky, more is too hard for now. Under 75% success counts as risky, under 50% as too hard.">' + r1(r.dpm) + '</span><span class="ms' + (r.sr.m ? (r.sr.pct < 50 ? ' bad' : r.sr.pct < 75 ? ' warn' : ' good') : '') + '" title="' + (r.sr.m ? r.sr.w + ' of ' + r.sr.m + ' marked as a success' : 'No run marked Success or Failed yet') + '">' + (r.sr.m ? r.sr.pct + '%' : '–') + '</span><span class="mx ' + (r.xp ? Xp.color(r.xp / 100) : '') + '" title="XP for this tier at your level">' + (r.xp ? r.xp + '%' : '') + '</span></li>').join('') + '</ul><div class="muted small">All your maps count here, whatever Today or All says: up to 10 per tier, newest first. The app cannot see the numbers on your gear, so it goes by how your maps went. Swap your gear and it follows.</div>'
        : '<div class="muted small">Play a few maps (30 seconds or more) and each tier shows up here.</div>';
    }
    el.innerHTML = everyone.length
      ? bar + (n ? tiles : '') + (tg.line ? '<div class="mhtier">' + tg.line + '</div>' : '')
        + (view === 'tier' || rows.length ? list : '<div class="muted small">No maps today yet. Pick <b>All</b> to see the older ones.</div>')
        + '<div class="muted small mhfoot">Read from the game log while the app runs. A trip to the hideout and back through the portal counts; time in the hideout after you leave a map for good does not. <a href="#" id="mhClear">Clear history</a></div>'
      : '<div class="muted small">No maps yet. Each map you play shows up here with its time and your deaths, read from the game log.</div>';
    const c = $('#mhClear'); if (c) c.onclick = (e) => { e.preventDefault(); this.hist = []; store.set('mapHist', []); this.draw(); };
  },
  // outside a map (after the campaign), under the next step: the map you left that is not done yet (ongoing, with a Mark complete button), or the last one you finished
  drawLast() {
    this.drawStats();
    const el = $('#lastMap'); if (!el) return;
    // only in the hideout or a town: in another kind of area (a league tower, the Abyss, a Delirium or Breach instance) the last map's card was a stale card that looked like the area you just walked into
    const r = this.run, id = String(Xp.area?.id || ''), show = !!r && Campaign.flat.length && Campaign.campaignDone() && !/^Map|Endgame/i.test(id) && (!id || /hideout|town/i.test(id)) && !this.isFolded();
    el.classList.toggle('hidden', !show);
    if (!show) return;
    if (!this.folding) { el.classList.remove('folding'); el.style.maxHeight = ''; }
    const over = r.done || Date.now() - (r.left || r.beat || r.at || 0) > 3 * 3600000; // not finished, but left a long time ago: no longer ongoing
    el.classList.toggle('fav', this.isFav(r.id)); el.classList.toggle('dis', this.isDis(r.id));
    el.innerHTML = '<span class="lml' + (this.isFav(r.id) ? ' favl' : this.isDis(r.id) ? ' disl' : '') + '">' + (this.isFav(r.id) ? 'Liked' : this.isDis(r.id) ? 'Disliked' : over ? 'Last' : 'Current') + '</span><b>' + esc(r.name || 'Map') + '</b><span class="mc" title="' + (over ? 'Time in the map' : 'Time so far. It stands still while you are out, and going back in through the portal adds the time away') + '">⏱ ' + this.f(this.ms()) + '</span><span>' + esc(this.tierOf(r.level)) + '</span>'
      + (r.deaths ? '<span class="md bad">💀 ' + r.deaths + '</span>' : '')
      + '<span class="mbtns">' + this.favBtn(r.id) + this.doneChip(r) + this.btns(r, over) + '</span>';
  },
  // 👍 liked maps (the favorites of before, kept under the same name) and 👎 disliked ones: the kinds of map you rate (by the game's id for the map, the same one By map groups by). { id: name }
  favs: store.get('mapFavs', {}), dis: store.get('mapDis', {}),
  isFav(id) { return !!id && !!this.favs[id]; },
  isDis(id) { return !!id && !!this.dis[id]; },
  pos(id) { return this.isFav(id) ? 0 : this.isDis(id) ? 2 : 1; }, // liked first, disliked last
  favName(id) { const r = this.run, a = Xp.area; return (r && r.id === id && r.name) || (a && a.id === id && a.name) || (this.hist.find((h) => h.id === id && h.name) || {}).name || this.favs[id] || this.dis[id] || ''; },
  // the two thumbs: small in the lists, buttons on the map card
  starHtml(id) { if (!id) return ''; const mk = (d, on, ic, t) => '<i class="mfavx ' + d + (on ? ' on' : '') + '" data-maprate="' + d + '" data-mapid="' + esc(id) + '" title="' + t + '">' + ic + '</i>'; return mk('up', this.isFav(id), '👍', this.isFav(id) ? 'A map you like. Click to take the like off' : 'Like this map') + mk('down', this.isDis(id), '👎', this.isDis(id) ? 'A map you dislike. Click to take the dislike off' : 'Dislike this map'); },
  favBtn(id) { const mk = (d, on, ic, t) => '<button class="mhbtn mfav ' + d + (on ? ' on' : '') + '" data-maprate="' + d + '" data-mapid="' + esc(id) + '" title="' + t + '">' + ic + '</button>'; return '<span class="mrate">' + mk('up', this.isFav(id), '👍', this.isFav(id) ? 'A map you like. Click to take the like off' : 'Like this map') + mk('down', this.isDis(id), '👎', this.isDis(id) ? 'A map you dislike. Click to take the dislike off' : 'Dislike this map') + '</span>'; },
  setRate(id, dir) {
    if (!id) return;
    const mine = dir === 'up' ? this.favs : this.dis, other = dir === 'up' ? this.dis : this.favs, on = !mine[id];
    if (on) { mine[id] = this.favName(id) || 'Map'; delete other[id]; } else delete mine[id]; // a map is liked or disliked, not both
    store.set('mapFavs', this.favs); store.set('mapDis', this.dis);
    this.redrawCard(); this.drawStats();
    if (on && dir === 'up') requestAnimationFrame(() => this.favFx(id, true));
  },
  // the flourish for a like: the thumb pops in and sends out gold sparks, and a shine sweeps across the card (the shine alone when you walk into a favorite)
  favFx(id, sparks) {
    if (document.hidden || document.body.classList.contains('collapsed') || Juice.reduced()) return;
    document.querySelectorAll('[data-maprate="up"]').forEach((b) => {
      if (b.dataset.mapid !== id || !sparks) return;
      b.classList.add('fxon');
      { const s = document.createElement('span'); s.className = 'favburst'; s.setAttribute('aria-hidden', 'true'); s.innerHTML = [0, 45, 90, 135, 180, 225, 270, 315].map((a) => '<i style="--a:' + a + 'deg"></i>').join(''); b.appendChild(s); setTimeout(() => s.remove(), 900); }
      setTimeout(() => b.classList.remove('fxon'), 1000);
    });
    for (const c of [$('#lastMap:not(.hidden)'), document.querySelector('#nextStep .nx.mapnow')]) if (c) { c.classList.remove('fxshine'); void c.offsetWidth; c.classList.add('fxshine'); setTimeout(() => c.classList.remove('fxshine'), 1400); }
  },
  // the log's area level can be one higher than the waystone's tier suggests (the monsters are one level lower). A click on the tier on the map card shifts it by one, for this map and the next ones.
  off() { return store.get('mapLvOff', 1); }, // levels the log's area level is above the waystone's: your Tier 6 waystone logged level 71, so 1 until you say otherwise
  plain(id) { return /^Map/i.test(String(id)) && !/^Map(Uber|Unique)/i.test(String(id)); }, // the boss and unique maps have fixed levels
  adj(d) { return d && this.plain(d.id) && this.off() ? { ...d, level: d.level - this.off(), raw: d.level } : d; }, // level: for the tier; raw: what the game generated (XP uses that)
  shift() {
    const old = this.off(), now = (old + 1) % 4, by = old - now; store.set('mapLvOff', now); // 0, 1, 2, 3 levels of bonus (tablets, cleansed areas...)
    if (this.run && this.plain(this.run.id)) { this.run.level += by; this.save(); }
    this.draw(); this.drawLast(); if (Campaign.flat.length && Campaign.mapNow()) Campaign.showZone(Campaign.sel ?? Campaign.cur);
  },
  ask: false, // the Mark done button was clicked: Success / Failed is on offer
  // 7 seconds after a map is marked done, its card slowly folds away; the numbers stay in the line below it and in History
  folded: (() => { const r = store.get('mapRun', null); return r && r.done ? r.at + ':' + r.id : ''; })(), foldT: 0, folding: false, // a map that was already marked done when the app started has folded away long ago
  key(r) { return r ? r.at + ':' + r.id : ''; },
  isFolded() { const r = this.run; return !!r && !!r.done && !r.since && !this.ask && this.folded === this.key(r); },
  scheduleFold() { clearTimeout(this.foldT); this.folded = ''; this.folding = false; const k = this.key(this.run); this.foldT = setTimeout(() => this.fold(k), 7000); },
  fold(k) {
    const r = this.run; if (!r || this.key(r) !== k || !r.done || this.ask) return;
    const els = [$('#lastMap:not(.hidden)'), document.querySelector('#nextStep .nx.mapnow')].filter(Boolean);
    if (els.some((e) => e.matches(':hover'))) { this.foldT = setTimeout(() => this.fold(k), 3000); return; } // not while the mouse is on it
    if (!els.length) { this.folded = k; this.drawStats(); return; }
    this.folding = true; els.forEach((e) => { e.style.maxHeight = e.offsetHeight + 'px'; void e.offsetHeight; e.classList.add('folding'); });
    this.foldT = setTimeout(() => { this.folding = false; if (this.key(this.run) !== k) return; this.folded = k; this.redrawCard(); }, 1700);
  },
  doneChip(r) { return !r?.done || this.ask ? '' : r.result === 'fail' ? '<span class="mdone fail" data-mapchange title="You marked this map as failed. Click to change it.">✗ Failed ▾</span>' : r.result === 'win' ? '<span class="mdone" data-mapchange title="You marked this map as a success. Click to change it.">✓ Success ▾</span>' : '<span class="mdone" data-mapchange title="You marked this map as done. Click to say whether it was a success or a failure.">✓ Done ▾</span>'; },
  // the buttons of the map card and of the Current / Last line: Mark done (then Success / Failed / cancel)
  btns(r, over) {
    if (!r || (!r.done && over)) return '';
    if (this.ask) return '<button class="mhbtn mwin" data-mapres="win" title="You beat the map">✓ Success</button><button class="mhbtn mfail" data-mapres="fail" title="You died out, ran out of time or gave up">✗ Failed</button><button class="mhbtn" data-mapcancel title="' + (r.done ? 'Keep it as it is' : 'Not done yet') + '">×</button>';
    if (r.done) return '';
    return '<button class="mhbtn mdonebtn" data-mapdone title="Stops the clock and saves this map in your history as done">Mark ✓</button>';
  },
  // a click on the ✓ / ✗ of a map in the list: success becomes failed and the other way round
  flip(key) {
    const i = key.indexOf(':'), at = +key.slice(0, i), id = key.slice(i + 1), r = this.run, h = this.hist.find((x) => x.at === at && x.id === id), to = (h?.result || r?.result) === 'win' ? 'fail' : 'win';
    if (h) { h.result = to; store.set('mapHist', this.hist); }
    if (r && r.at === at && r.id === id) { r.result = to; this.save(); }
    this.redrawCard();
  },
  // leave a run out of the numbers (or count it again): it stays in the history
  exclude(key) {
    const i = key.indexOf(':'), at = +key.slice(0, i), id = key.slice(i + 1), r = this.run, h = this.hist.find((x) => x.at === at && x.id === id), to = !(h ? h.ex : r?.ex);
    if (h) { h.ex = to; store.set('mapHist', this.hist); }
    if (r && r.at === at && r.id === id) { r.ex = to; this.save(); }
    this.redrawCard();
  },
  redrawCard() { this.draw(); this.drawLast(); if (Campaign.flat.length && Campaign.mapNow()) Campaign.showZone(Campaign.sel ?? Campaign.cur); },
  // mark as complete: the clock stops, the run goes into the history now (so the averages use it) and stays as it is, even if you go back in
  complete(result) {
    const r = this.run; if (!r) return;
    r.result = result === 'fail' ? 'fail' : 'win'; this.ask = false;
    if (r.done) { const h = this.hist.find((x) => x.at === r.at && x.id === r.id); if (h) { h.result = r.result; store.set('mapHist', this.hist); } this.save(); this.redrawCard(); this.scheduleFold(); requestAnimationFrame(() => this.doneFx(r)); return; } // already done: only the choice changes
    if (r.since) { r.spent += Math.max(0, Date.now() - r.since); r.since = 0; }
    r.left = 0; r.done = true; this.archive(r); if (this.hist[0] && this.hist[0].at === r.at && this.hist[0].id === r.id) r.arch = true;
    this.save(); this.redrawCard(); this.scheduleFold(); requestAnimationFrame(() => this.doneFx(r));
  },
  // the reward for marking a map done: a banner across the card says how it went, with a burst of confetti for a success
  // (a new best time and a death-free run get their own words), or a quiet red shake for a failure
  doneFx(r) {
    if (!r || document.hidden || document.body.classList.contains('collapsed') || Juice.reduced()) return;
    const win = r.result !== 'fail', t = this.f(r.spent);
    const earlier = this.hist.filter((x) => x.id === r.id && x.at !== r.at && x.spent >= 30000 && !x.ex), best = earlier.length ? Math.min(...earlier.map((x) => x.spent)) : 0;
    const text = !win ? '✗ Map failed · ' + t : best && r.spent >= 30000 && r.spent < best ? '★ New best time · ' + t : r.spent >= 30000 && !r.deaths ? '✓ Flawless · ' + t : '✓ Map complete · ' + t;
    const gold = win && /^★/.test(text);
    for (const c of [$('#lastMap:not(.hidden)'), document.querySelector('#nextStep .nx.mapnow')]) {
      if (!c) continue;
      c.querySelectorAll('.mbanner, .mconf').forEach((x) => x.remove());
      c.classList.remove('fxwin', 'fxfail'); void c.offsetWidth; c.classList.add(win ? 'fxwin' : 'fxfail');
      const b = document.createElement('span'); b.className = 'mbanner' + (win ? '' : ' bad') + (gold ? ' gold' : ''); b.textContent = text; b.setAttribute('aria-hidden', 'true'); c.appendChild(b);
      let conf = null;
      if (win) {
        conf = document.createElement('span'); conf.className = 'mconf'; conf.setAttribute('aria-hidden', 'true');
        const cols = gold ? ['#ffd966', '#fff3c4', '#ffb347', '#ffe9a0'] : ['#9af09a', '#ffd966', '#fff3c4', '#7fe0f5', '#6cbf6a'];
        conf.innerHTML = Array.from({ length: gold ? 26 : 18 }, (_, i) => { const a = (Math.random() < 0.5 ? -38 : 142) + Math.random() * 76, d = 60 + Math.random() * 130; return '<i style="--a:' + a.toFixed(0) + 'deg;--d:' + d.toFixed(0) + 'px;--c:' + cols[i % cols.length] + ';--s:' + (4 + Math.random() * 5).toFixed(1) + 'px;--t:' + (Math.random() * 0.18).toFixed(2) + 's"></i>'; }).join('');
        c.appendChild(conf);
      }
      setTimeout(() => { c.classList.remove('fxwin', 'fxfail'); b.remove(); if (conf) conf.remove(); }, 2300);
    }
  },
  onDeath() { if (this.run?.since) { this.run.deaths++; this.save(); this.draw(); } },
  n: 0,
  save() { store.set('mapRun', this.run); },
  ms() { const r = this.run; return r ? r.spent + (r.since ? Date.now() - r.since : 0) : 0; },
  fmt() { const s = Math.floor(this.ms() / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); },
  tick() { const r = this.run; if (r?.since) { r.beat = Date.now(); if (++this.n % 5 === 0) { this.save(); this.drawStats(); } else if (this.statsOpen && Date.now() - r.since >= 10000) this.drawStats(); } const e = $('#mapClock'); if (e) { e.textContent = '⏱ ' + this.fmt(); e.className = 'mclock ' + this.paceClass(r?.id); } const l = $('.mhlive'); if (l) l.textContent = this.fmt(); }
};
// one time: the maps saved before this with level 71 or more were saved with the log's level; take the usual extra level off them (a level 71 map was a Tier 6 waystone)
if (!store.get('mapLvFix', false)) {
  const fix = (h) => { if (h && MapRun.plain(h.id) && h.level >= 71) h.level -= 1; };
  MapRun.hist.forEach(fix); fix(MapRun.run); store.set('mapHist', MapRun.hist); MapRun.save(); store.set('mapLvFix', true);
}
setInterval(() => MapRun.tick(), 1000);
// the Mapping tab draws when you open it (and then every second with the map clock)
$('#tabs [data-tab="mapping"]').addEventListener('click', () => MapRun.draw());
$('#tmMaps').addEventListener('click', (e) => { const b = e.target.closest?.('#mhRange [data-r]'), v = e.target.closest?.('#mhView [data-v]'); if (b) { store.set('mapRange', b.dataset.r); MapRun.draw(); } if (v) { store.set('mhView', v.dataset.v); MapRun.draw(); } });
document.addEventListener('click', (e) => { const fv = e.target.closest?.('[data-maprate]'); if (fv) { e.stopPropagation(); MapRun.setRate(fv.dataset.mapid, fv.dataset.maprate); return; } if (e.target.closest?.('[data-tierfix]')) MapRun.shift(); const fl = e.target.closest?.('[data-flip]'); if (fl) { MapRun.flip(fl.dataset.flip); return; } const xl = e.target.closest?.('[data-excl]'); if (xl) { MapRun.exclude(xl.dataset.excl); return; } const b = e.target.closest?.('[data-mapdone],[data-mapchange],[data-mapres],[data-mapcancel]'); if (!b) return; e.stopPropagation(); if ('mapdone' in b.dataset || 'mapchange' in b.dataset) { MapRun.ask = true; MapRun.redrawCard(); } else if ('mapcancel' in b.dataset) { MapRun.ask = false; MapRun.redrawCard(); } else MapRun.complete(b.dataset.mapres); });
// "History" in the map card: the full window, on the Mapping tab
document.addEventListener('click', (e) => {
  if (!e.target.closest?.('[data-maphist]')) return;
  openInFull(() => $('#tabs [data-tab="mapping"]').click());
});

// ── boss fights with stages (route.json "fight") ──────────────────────────
// A boss's own lines show which stage the fight is in: each stage lists the openings of the lines that start it. The card
// names the stage and has the tips for it, until the boss step is ticked or you leave the zone.
const Fight = {
  now: null, // { id, zone, name, stage, of, tips }
  onSay(d) {
    const who = Campaign.sayNorm(d.who), text = Campaign.sayNorm(d.text);
    for (const z of Campaign.flat) for (const t of z.tasks) {
      const f = t.fight; if (!f || Campaign.sayNorm(f.who) !== who) continue;
      const i = f.stages.findIndex((s) => s.on.some((o) => text.startsWith(Campaign.sayNorm(o))));
      if (i < 0) continue;
      this.now = { id: t.id, zone: Campaign.norm(z.name), name: f.name, stage: i + 1, of: f.stages.length, tips: f.stages[i].tips };
      this.draw();
      return;
    }
  },
  onZone(name) { if (this.now && !/^act \d/i.test(name) && Campaign.norm(name) !== this.now.zone) { this.now = null; this.draw(); } },
  draw() {
    const el = $('#fightCard'); if (!el) return;
    const f = this.now, show = !!f && Chars.live(), won = show && !!Campaign.done[f.id];
    el.classList.toggle('hidden', !show);
    el.classList.toggle('won', won); // stays, in green, until you leave the zone
    if (!show) return;
    el.innerHTML = won ? `<div class="th"><b>✓ ${esc(f.name)} defeated</b></div>`
      : `<div class="th"><b>${esc(f.name)} · Stage ${f.stage}/${f.of}<span class="more-i" title="Hover for tips">ⓘ</span></b></div>
      <ul>${f.tips.map((x) => `<li>${Campaign.markup(x)}</li>`).join('')}</ul>`;
  }
};

// Your zone on the map and your act's tab pulse together. Each is redrawn at its own moments, which would restart its
// animation out of step, so every new one is put on the same clock.
document.addEventListener('animationstart', (e) => {
  if (e.animationName === 'pulse' || e.animationName === 'herePulse') e.target.getAnimations().forEach((a) => (a.startTime = 0));
});

// ── guides: build pages by well-known creators, and by class ──────────────
// Everything here opens in the browser. A page without "https://" is on Mobalytics, relative to MOBA.
const MOBA = 'https://mobalytics.gg/poe-2/';
const Builds = {
  // [name, initials, what to find there, page]
  CREATORS: [
    ['P4wnyhof', 'P4', 'Minions & totems', 'profile/p4wnyhof/builds'], // stays first: made the app this one grew from
    ['Fubgun', 'Fu', 'Bow builds', 'profile/fubgun/builds'],
    ['GuyThatDies', 'GT', 'Leveling', 'profile/guythatdies/builds'],
    ['DEADRABB1T', 'DR', 'League starters', 'profile/deadrabb1t/builds'],
    ['SiahZ', 'SZ', 'Starters & endgame', 'profile/siahz/builds'],
    ['Allie', 'Al', 'Starter guides', 'profile/allie/builds'],
    ['Ronarray', 'Ro', 'Starter to endgame', 'profile/ronarray/builds'],
    ['Path of Evening', 'PE', 'Leveling & endgame', 'profile/pathofevening/builds'],
    ['Jungroan', 'Ju', 'Off-meta builds', 'profile/jungroan/builds'],
    ['Scorpius', 'Sc', 'Many classes', 'profile/scorpius/builds'],
    ['TheFarmerX', 'FX', 'Starters & farming', 'profile/xthefarmerx/builds'],
    ['Dreamcore', 'Dc', 'Titan & Monk', 'profile/dreamcore/builds'],
    ['LexD', 'Lx', 'Tanky Warriors', 'profile/lexd/builds'],
    ['Maxroll', 'Mx', 'Palsteron, Ziz & more', 'https://maxroll.gg/poe2/build-guides'],
    ['All creators', '＋', 'Everyone else', 'creator-builds'],
  ],
  // [class, its ascendancies (the game log may name either), page, icon]
  // In the order shown: the two new in 1.0, then most played first (top 1,000 of the last league, Nov 2026).
  CLASSES: [
    ['Shadow', ['Assassin', 'Infiltrator'], 'shadow-builds', 'M12 2l3 4v9H9V6zM6 15h12M12 15v7'],
    ['Duelist', ['Master at Arms', 'Master-at-Arms'], 'duelist-builds', 'M4 4h3l11 11M4 4v3l11 11M20 4h-3L6 15M20 4v3L9 18M5 19l-2 2M19 19l2 2'],
    ['Mercenary', ['Tactician', 'Witchhunter', 'Gemling Legionnaire'], 'mercenary-builds', 'M3 10c4-6 14-6 18 0M3 10h18M12 5.500V21M9 16h6'],
    ['Huntress', ['Amazon', 'Ritualist', 'Spirit Walker'], 'huntress-builds', 'M3 21L14 10M13 5l8-2-2 8-3 1-4-4z'],
    ['Witch', ['Infernalist', 'Blood Mage', 'Lich', 'Abyssal Lich'], 'witch-builds', 'M5 11a7 7 0 1 1 14 0c0 2-1 3.500-2.500 4.500V20h-9v-4.500C6 14.500 5 13 5 11zM9 11h1M14 11h1M10.500 20v-2.500M13.500 20v-2.500'],
    ['Monk', ['Invoker', 'Acolyte of Chayula', 'Martial Artist'], 'monk-builds', 'M7 12V7.500a1.500 1.500 0 0 1 3 0V11V6a1.500 1.500 0 0 1 3 0v5V7a1.500 1.500 0 0 1 3 0v4V9.500a1.500 1.500 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6v-2a1.500 1.500 0 0 1 3 0'],
    ['Ranger', ['Deadeye', 'Pathfinder'], 'ranger-builds', 'M6 3c9 0 15 6 15 15M6 3l15 15M3 21l11-11M14 15v-5H9'],
    ['Warrior', ['Titan', 'Warbringer', 'Smith of Kitava'], 'builds?ws-ngf1-be4f2cc6-36db-4465-8284-409d7c7fe9cf=tag-class%2Cwarrior', 'M4 8l5-5 6 6-5 5zM12.500 11.500L21 20'],
    ['Sorceress', ['Stormweaver', 'Chronomancer', 'Disciple of Varashta'], 'sorceress-builds', 'M12 3c1 5 6 6 6 11.500a6 6 0 0 1-12 0c0-2.500 1-4 2.500-5 0 2 1 3 2 3 0-3-.500-6 1.500-9.500z'],
    ['Druid', ['Shaman', 'Oracle'], 'druid-builds', 'M8 17c0-2.500 2-5 4-5s4 2.500 4 5c0 1.500-1 2.500-2 2.500s-1-.500-2-.500-1 .500-2 .500-2-1-2-2.500zM5.500 12.500v-1M9 7.500v-2M15 7.500v-2M18.500 12.500v-1'],
  ],
  // the class of the character you are playing, if the game log has named it
  mine() {
    const c = (Chars.list[Chars.active]?.cls || '').toLowerCase();
    return this.CLASSES.find(([name, asc]) => [name, ...asc].some((x) => x.toLowerCase() === c))?.[0];
  },
  draw() {
    const el = $('#builds'), mine = this.mine(), scrolled = [...el.querySelectorAll('.car')].map((c) => c.scrollLeft);
    const tile = (page, icon, name, sub, cls = '') => `<button class="gtile${cls}" data-go="${page}" title="Open in your browser"><span class="gi" aria-hidden="true">${icon}</span><b>${name}</b>${sub ? `<small>${sub}</small>` : ''}</button>`;
    const arrow = (way, cls, label, d) => `<button class="carbtn ${cls}" data-car="${way}" title="${label}" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></button>`;
    const row = (cls, what, tiles) => `<div class="carwrap">${arrow(-1, 'prev', 'Previous ' + what, 'M15 5l-7 7 7 7')}<div class="ggrid car ${cls}">${tiles.join('')}</div>${arrow(1, 'next', 'More ' + what, 'M9 5l7 7-7 7')}</div>`;
    const classes = [...this.CLASSES].sort((a, b) => (b[0] === mine) - (a[0] === mine)); // yours first
    el.innerHTML = `
      <h3>Top Build Creators</h3>
      ${row('creators', 'creators', this.CREATORS.map(([name, initials, sub, page]) => tile(page, initials, name, sub)))}
      <h3>Builds by Class</h3>
      ${row('classes', 'classes', classes.map(([name, , page, d]) => tile(page, `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`, name, name === mine ? 'Your class' : '', name === mine ? ' mine' : '')))}
      <div class="row"><button data-go="starter-builds">Starter builds ↗</button><button data-go="tier-list">Tier list ↗</button></div>`;
    el.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => window.api.open(b.dataset.go.startsWith('https://') ? b.dataset.go : MOBA + b.dataset.go)));
    el.querySelectorAll('.carwrap').forEach((wrap, i) => this.carousel(wrap, scrolled[i] || 0));
  },
  // one row that scrolls sideways, with an arrow at each side. An arrow only shows when there is more that way.
  carousel(wrap, scrolled) {
    const car = $('.car', wrap), [back, on] = wrap.querySelectorAll('[data-car]');
    const ends = () => {
      const more = car.scrollWidth - car.clientWidth;
      back.disabled = car.scrollLeft <= 1;
      on.disabled = car.scrollLeft >= more - 1;
    };
    for (const b of [back, on]) b.onclick = () => car.scrollBy({ left: +b.dataset.car * car.clientWidth * 0.8, behavior: 'smooth' });
    car.scrollLeft = scrolled;
    car.onscroll = ends;
    new ResizeObserver(ends).observe(car); // also when the tab is first shown
  },
};

// The badges in the title bar (level, XP, buffs, copy regex) take you to their place in the app. Compact mode has no tabs,
// so that means the full window first.
async function openInFull(go) {
  if (Compact.on) { await window.api.compact(false); for (let i = 0; i < 20 && Compact.on; i++) await new Promise((r) => setTimeout(r, 50)); }
  go();
}

// compact mode: only the zone, its level and the next step, in a window just tall enough for them
const Compact = {
  on: false,
  init() {
    $('#lvPill').onclick = () => openInFull(() => $('#tabs [data-tab="character"]').click());
    $('#buffPill').onclick = () => openInFull(() => { $('#tabs [data-tab="campaign"]').click(); Campaign.showBuffs = true; Campaign.render(); });
    $('#btnCompact').onclick = () => window.api.compact(!this.on);
    new ResizeObserver(() => requestAnimationFrame(() => this.fit())).observe($('#tab-campaign'));
    new ResizeObserver(() => requestAnimationFrame(() => this.fit())).observe($('#toast')); // a notice grows the window by its own height, and it shrinks back when the notice goes
    let turned = 0, last = 0;
    window.addEventListener('wheel', (e) => {
      if (!this.on || e.ctrlKey) return;
      e.preventDefault();
      turned += e.deltaY;
      if (Math.abs(turned) < 40 || Date.now() - last < 90) return; // one step per notch, also on a touchpad
      // over the optional card: its own steps. Anywhere else: the main steps, on to the next zone when they run out
      if (e.target.closest?.('#nextStep .nx.opt')) Campaign.scrollOpt(Math.sign(turned)); else Campaign.scrollStep(Math.sign(turned));
      turned = 0; last = Date.now();
    }, { passive: false });
  },
  set(on) {
    if (on === this.on) return;
    this.on = on;
    document.body.classList.toggle('compact', on);
    MapRun.drawStats();
    const b = $('#btnCompact'), key = (S.hotkeys?.compact || '').replace(/Control/g, 'Ctrl').replace('Down', '↓');
    b.textContent = on ? '⊞' : '⊟';
    b.title = (on ? 'Show the full window' : 'Compact mode: just the zone and your next step') + (key ? ` (${key})` : '');
    // it always shows the zone you are in, not one you were looking at
    Campaign.peek = null; this.floor = 0;
    if (on) { Campaign.sel = null; Campaign.showBuffs = false; Campaign.view = Campaign.flat[Campaign.cur]?.act || 0; $('main').scrollTop = 0; }
    Campaign.render();
    Regex.syncButton();
    this.fit(); sendHotRect();
  },
  // tell the window how tall it needs to be
  fit() {
    const section = $('#tab-campaign');
    if (!this.on || !section.offsetHeight) return; // not compact, or hidden because collapsed to the orb
    const main = $('main'), c = getComputedStyle(main);
    const around = ['marginTop', 'marginBottom', 'paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce((n, k) => n + parseFloat(c[k]), 0);
    const note = $('#toast'), noteH = note.offsetHeight ? note.offsetHeight + parseFloat(getComputedStyle(note).marginTop) + parseFloat(getComputedStyle(note).marginBottom) : 0; // a notice sits below the content, it does not cover it
    const needed = Math.ceil($('#bar').offsetHeight + section.offsetHeight + around + noteH) + 2; // 2 = the window border
    // while scrolling through steps it does not shrink, so the window stays under the mouse. The hover details don't
    // count towards that: it goes back to its size when the mouse leaves
    const details = $$('#nextStep .more, #trialCard ul, #fightCard ul').reduce((n, e) => n + e.offsetHeight, 0);
    this.floor = Campaign.peek ? Math.max(this.floor || 0, needed - details) : 0;
    window.api.fitCompact(Math.max(needed, this.floor));
  }
};

// ═════════════════════════════════════════════════════════════════════════
// CHARACTER — the page about the character you play: who, where you are in the route, the build from the game's build planner, preferences
// ═════════════════════════════════════════════════════════════════════════
const CharPage = {
  data: null, got: 0, busy: false, sig: '', tab: store.get('charTab', 'chars'), open: { cpGear: true, cpSkills: true },
  ICON: {
    pin: 'M12 21s-7-6.200-7-11a7 7 0 0 1 14 0c0 4.800-7 11-7 11zM12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
    go: 'M5 12h14M13 6l6 6-6 6',
    out: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
    dl: 'M12 4v10M7.500 10l4.500 4.500L16.500 10M5 19h14',
  },
  svg: (d) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>',
  init() {
    const el = $('#character');
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const a = b.dataset.act;
      if (a === 'campaign' || a === 'settings' || a === 'mapping') $('#tabs [data-tab="' + a + '"]').click();
      else if (a === 'switch') Chars.switchTo(b.dataset.name);
      else if (a === 'newchar') Chars.newCharacter();
      else if (a === 'ctab') { this.tab = b.dataset.t; store.set('charTab', this.tab); this.draw(); el.scrollTop = 0; }
      else if (a === 'wset') { this.set = +b.dataset.n; this.draw(); }
      else if (a === 'importbuild') this.importBuild({ download: b.dataset.dl });
      else if (a === 'addbuild') { this.impOpen = true; this.pollDl(true); this.draw(); }
      else if (a === 'closeimp') { this.impOpen = false; this.draw(); }
      else if (a === 'pickbuild') this.importBuild();
      else if (a === 'open') window.api.open(b.dataset.url);
      else if (a === 'usebuild' || a === 'gamebuild') {
        const mine = store.get('homeBuild', {}); if (a === 'usebuild') mine[Chars.active] = b.dataset.file; else delete mine[Chars.active];
        store.set('homeBuild', mine); this.draw();
      }
    });
    // a build file just downloaded (from Mobalytics, say): offer it at once
    window.api.onBuildFound && window.api.onBuildFound((b) => { this.load(); toast('Build file downloaded: “' + b.name + '”', 15000, { label: 'Add to my builds', fn: () => this.importBuild({ download: b.file }) }); });
    // a file dropped anywhere else must not make the window open it
    addEventListener('dragover', (e) => e.preventDefault()); addEventListener('drop', (e) => e.preventDefault());
    // drop a build file anywhere on the page to import it
    let depth = 0; const hasFile = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
    el.addEventListener('dragenter', (e) => { if (hasFile(e)) { depth++; el.classList.add('dropping'); } });
    el.addEventListener('dragleave', (e) => { if (hasFile(e) && --depth <= 0) { depth = 0; el.classList.remove('dropping'); } });
    el.addEventListener('dragover', (e) => { if (hasFile(e)) e.preventDefault(); });
    el.addEventListener('drop', async (e) => {
      if (!hasFile(e)) return; e.preventDefault(); depth = 0; el.classList.remove('dropping');
      for (const f of [...e.dataTransfer.files].slice(0, 5)) { if (f.size > 2e6) { toast('“' + f.name + '” is too big for a build file.', 4000); continue; } await this.importBuild({ name: f.name, text: await f.text() }); }
    });
    el.addEventListener('change', (e) => {
      if (e.target.dataset.act === 'buildsel') {
        const mine = store.get('homeBuild', {}), v = e.target.value; if (v === '__game') delete mine[Chars.active]; else mine[Chars.active] = v;
        store.set('homeBuild', mine); this.draw(); return;
      }
    });
    // point at an item: its name and the stats the build lists for it, in a small card by it
    const tip = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'cpFloat', className: 'hidden' }));
    el.addEventListener('mouseover', (e) => {
      const t = e.target.closest?.('[data-tip]'), x = t && this.tips[+t.dataset.tip]; if (!x) { tip.classList.add('hidden'); return; }
      tip.innerHTML = '<small>' + esc(x.label) + '</small><b>' + esc(x.name || 'Nothing listed for this slot') + '</b>' + (x.from > 1 || x.req ? '<div class="lvl">' + (x.from > 1 && x.from === x.req ? 'Wear it from level ' + x.from + ' (the level it needs)' : (x.from > 1 ? 'The build wears it from level ' + x.from : '') + (x.from > 1 && x.req ? ' · ' : '') + (x.req ? 'needs level ' + x.req : '')) + '</div>' : '') + (x.mods.length ? '<ul>' + x.mods.map((l) => '<li>' + esc(l) + '</li>').join('') + '</ul>' : '');
      tip.classList.remove('hidden');
      const r = t.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
      tip.style.left = Math.max(4, Math.min(innerWidth - w - 4, r.left + r.width / 2 - w / 2)) + 'px';
      tip.style.top = (r.bottom + h + 6 > innerHeight ? Math.max(4, r.top - h - 6) : r.bottom + 6) + 'px';
    });
    el.addEventListener('mouseleave', () => tip.classList.add('hidden'));
    el.addEventListener('scroll', () => tip.classList.add('hidden'), true);
    el.addEventListener('toggle', (e) => { if (e.target.id) this.open[e.target.id] = e.target.open; }, true);
    setInterval(() => { if ($('#tab-character').classList.contains('on')) { this.pollDl(); this.draw(); } }, 2000);
    this.draw();
  },
  // build files waiting in the Downloads folder that are not in the planner yet, each with an Add button
  dlList(d) { const have = (x) => d.builds.some((b) => b.name === x.name && b.asc === x.asc); return (this.dl || []).filter((x) => !have(x)); },
  dlRows(list) { return list.map((x) => '<div class="cp-frow"><span><b>' + esc(x.name) + '</b><small>' + esc(this.className(x.asc)) + ' · ' + new Date(x.time).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + '</small></span><button class="cp-btn main" data-act="importbuild" data-dl="' + esc(x.file) + '">Add</button></div>').join(''); },
  foundHtml(d) { const list = this.dlList(d); return list.length ? '<div class="cp-found"><div class="cp-fl">Found in your Downloads</div>' + this.dlRows(list) + '</div>' : ''; },
  // the way to add a build: get the file from a guide, it turns up here by itself (the file picker is the last resort)
  importPanel(d, title, closable) {
    this.panel = true;
    const list = this.dlList(d), cls = Builds.mine(), ent = cls && Builds.CLASSES.find((c) => c[0] === cls); // the guides for your class, when the game log has named it
    const url = MOBA + (ent ? ent[2] : ''), label = ent ? 'Mobalytics: ' + ent[0] + ' builds' : 'Open Mobalytics builds';
    return '<div class="cp-imp">' + (closable ? '<button class="cp-x" data-act="closeimp" aria-label="Close" title="Close">✕</button>' : '') + '<b class="cp-it">' + title + '</b>'
      + '<ol class="cp-steps"><li><span>Open a build guide and press <b>Download Build File</b> (on Mobalytics it is under “Build Planner Export”).</span><button class="cp-btn" data-act="open" data-url="' + esc(url) + '" title="Opens in your browser">' + label + ' ' + this.svg(this.ICON.out) + '</button></li>'
      + '<li><span>The file turns up here by itself. Press <b>Add</b>.</span></li></ol>'
      + (list.length ? '<div class="cp-found"><div class="cp-fl">Found in your Downloads</div>' + this.dlRows(list) + '</div>' : '<div class="cp-wait"><i></i>Waiting for a download…</div>')
      + '<div class="cp-alt">Have the file somewhere else? <button class="cp-link" data-act="pickbuild">Choose a file…</button> or drop it on this page.</div></div>';
  },
  // look in Downloads again (only while the add panel is on screen), and redraw when something new arrived
  async pollDl(force) {
    if (this.polling || !window.api.buildDownloads || !(force || this.panel)) return;
    this.polling = true;
    try { const l = (await window.api.buildDownloads()) || []; if (JSON.stringify(l) !== JSON.stringify(this.dl)) { this.dl = l; this.draw(); } } catch {}
    this.polling = false;
  },
  // bring a build file into the game's BuildPlanner folder (a file you pick, or one dropped on the page) and use it for this character
  async importBuild(given) {
    const r = await window.api.buildImport(given);
    if (!r || r.canceled) return;
    if (!r.ok) { toast(r.error || 'The build could not be imported.', 6000); return; }
    this.impOpen = false;
    if (Chars.active) { const mine = store.get('homeBuild', {}); mine[Chars.active] = r.file; store.set('homeBuild', mine); }
    await this.load();
    toast(r.existed ? '“' + r.name + '” was already in the build planner' + (Chars.active ? '; it is now picked for ' + Chars.active + '.' : '.') : 'Imported “' + r.name + '”' + (Chars.active ? ' and picked it for ' + Chars.active + '.' : '.') + ' The game shows it in its build planner too.', 5000);
  },
  // the build planner's files change rarely: look again at most every 20 seconds
  async load() {
    this.busy = true;
    try { this.data = window.api.builds ? await window.api.builds() : { builds: [], active: [] }; } catch { this.data = { builds: [], active: [] }; }
    try { this.dl = (window.api.buildDownloads && await window.api.buildDownloads()) || []; } catch { this.dl = []; }
    this.got = Date.now(); this.busy = false; this.draw();
  },
  // what the build says to wear at your level: the newest entry of each slot whose level range holds it
  gearFor(b, lv) {
    const by = new Map();
    for (const g of b.gear) if (g.item && (!lv || (g.from <= lv && lv <= g.to)) && (!by.has(g.slot) || g.from > by.get(g.slot).from)) by.set(g.slot, g);
    return [...by.values()];
  },
  // "Body Armour 1" -> "Body Armour" when there is no second one
  slotNames(gear) {
    const base = (s) => String(s).replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/_/g, ' ');
    const n = {}; gear.forEach((g) => { const k = base(g.slot).replace(/ \d+$/, ''); n[k] = (n[k] || 0) + 1; });
    return gear.map((g) => { const k = base(g.slot).replace(/ \d+$/, ''); return n[k] > 1 ? base(g.slot) : k; });
  },
  // the gear as the game's equipment screen shows it: weapons at the sides, helm / body armour / belt down the middle,
  // rings and amulet beside the body, gloves and boots below. Slots the build has nothing for stay as empty frames.
  AREA: { w1: '1 / 1 / 5 / 3', w2: '1 / 7 / 5 / 9', helm: '1 / 4 / 3 / 6', body: '3 / 4 / 6 / 6', belt: '6 / 4 / 7 / 6', ring1: '4 / 3 / 5 / 4', amulet: '3 / 6 / 4 / 7', ring2: '4 / 6 / 5 / 7', gloves: '5 / 2 / 7 / 4', boots: '5 / 6 / 7 / 8' },
  LAYOUT_NAME: { w1: 'Weapon', w2: 'Off hand', helm: 'Helm', body: 'Body armour', belt: 'Belt', ring1: 'Ring', ring2: 'Ring', amulet: 'Amulet', gloves: 'Gloves', boots: 'Boots' },
  gearHtml(gear, names, lv) {
    const slot = {}, rest = []; this.tips = [];
    const tipOf = (label, g) => { this.tips.push({ label, name: g ? g.item : '', mods: g ? g.mods || [] : [], from: g ? g.from : 0, req: g ? g.req : 0 }); return this.tips.length - 1; };
    // weapon sets: Weapon1 + Offhand1 are set I, Weapon2 + Offhand2 set II, Weapon3 + Offhand3 set III
    const sets = new Set(gear.map((g) => (String(g.slot).toLowerCase().match(/^(?:weapon|offhand)(\d)$/) || [])[1]).filter(Boolean).map(Number));
    const list = [...sets].sort(), now = sets.has(this.set) ? this.set : list[0];
    gear.forEach((g, i) => {
      const k = String(g.slot).toLowerCase(), e = { g, label: names[i] }, ws = k.match(/^(weapon|offhand)(\d)$/);
      if (ws) { if (+ws[2] === now) slot[ws[1] === 'weapon' ? 'w1' : 'w2'] = e; return; }
      const key = /^mainhand/.test(k) ? 'w1' : /^helm/.test(k) ? 'helm' : /^body/.test(k) ? 'body' : /^gloves/.test(k) ? 'gloves' : /^boots/.test(k) ? 'boots'
        : /^belt/.test(k) ? 'belt' : /^amulet/.test(k) ? 'amulet' : /^ring1$/.test(k) ? 'ring1' : /^ring2$/.test(k) ? 'ring2' : '';
      if (key && !slot[key]) slot[key] = e; else rest.push(e);
    });
    const ROMAN = ['', 'I', 'II', 'III', 'IV'];
    const tabs = list.length > 1 ? '<div class="cp-sets" role="tablist" aria-label="Weapon set"><span>Weapon set</span>' + list.map((n) => '<button role="tab" aria-selected="' + (n === now) + '" class="' + (n === now ? 'on' : '') + '" data-act="wset" data-n="' + n + '">' + (ROMAN[n] || n) + '</button>').join('') + '</div>' : '';
    const tile = (e, cls, area) => {
      const big = !/^(ring1|ring2|amulet)$/.test(area), name = e ? e.g.item : '';
      return '<div class="cp-eq ' + area + (e ? '' : ' empty') + '" style="grid-area:' + this.AREA[area] + '" ' + 'data-tip="' + (e ? tipOf(e.label, e.g) : tipOf(this.LAYOUT_NAME[area], null)) + '"' + '>'
        + '<span class="cp-ph">' + this.slotIcon(e ? e.label : this.LAYOUT_NAME[area], name) + '</span>'
        + (e && e.g.art ? '<img src="' + esc(iconUrl(e.g.art)) + '" alt="" loading="lazy">' : '')
        + (e && big ? '<em>' + esc(name) + '</em>' : '') + (e && e.g.from > 1 ? '<i class="cp-lv" title="The build wears this from level ' + e.g.from + '">' + e.g.from + '</i>' : '') + '</div>';
    };
    const main = Object.keys(this.AREA).map((a) => tile(slot[a], '', a)).join('');
    const more = rest.length ? '<div class="cp-eqx">' + rest.map((e) => '<div class="cp-eq small" data-tip="' + tipOf(e.label, e.g) + '"><span class="cp-ph">' + this.slotIcon(e.label, e.g.item) + '</span>' + (e.g.art ? '<img src="' + esc(iconUrl(e.g.art)) + '" alt="" loading="lazy">' : '') + '</div>').join('') + '</div>' : '';
    return '<details id="cpGear"' + (this.open.cpGear ? ' open' : '') + '><summary>Recommended gear <small>' + (lv ? 'for level ' + lv : '') + '</small></summary>' + tabs + '<div class="cp-equip">' + main + '</div>' + more + '</details>';
  },
  // the build's skills, each with the support gems it is set up with (the ones that hold at your level, like the gear)
  skillsHtml(b, lv) {
    const list = (b.skills || []).filter((s) => !lv || (s.from <= lv && lv <= s.to));
    if (!list.length) return '';
    const gem = (g, cls) => '<span class="cp-gem ' + cls + '">' + (g.art ? '<img src="' + esc(iconUrl(g.art)) + '" alt="" loading="lazy">' : '') + '</span>';
    const rows = list.map((s) => '<li class="cp-sk"><div class="cp-skm">' + gem(s, 'big') + '<b>' + esc(s.name) + '</b></div>'
      + (s.supports.length ? '<div class="cp-sups">' + s.supports.map((g) => '<span class="cp-sup">' + gem(g, '') + esc(g.name) + '</span>').join('') + '</div>' : '') + '</li>').join('');
    return '<details id="cpSkills"' + (this.open.cpSkills ? ' open' : '') + '><summary>Skills and support gems <small>' + (lv ? 'for level ' + lv : '') + '</small></summary><ul class="cp-sklist">' + rows + '</ul></details>';
  },
  // a small picture for each slot (the game's item art is not on this computer), chosen from the slot's name or the item
  SLOT_ICON: {
    weapon: 'M6 18L18 6M15 4h5v5M5 15l4 4M3 21l3-3',
    shield: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z',
    helm: 'M5 15a7 7 0 0114 0v4H5zM5 15h14M10 15v4M14 15v4',
    body: 'M8 4L3 7l2 4 2-1v10h10V10l2 1 2-4-5-3c-1 2-2 3-4 3S9 6 8 4z',
    gloves: 'M7 21v-5L5 10V6l2 3V4h2v5V3h2v6V4h2v6l3-2 1 3-3 8v3z',
    boots: 'M9 3h6v9l5 3v4H5v-4l4-2z',
    amulet: 'M6 4c0 6 3 9 6 9s6-3 6-9M12 13v2M12 15l-2.5 3L12 21l2.5-3z',
    belt: 'M3 9h18v6H3zM10 9v6h4V9',
    ring: 'M12 9a5 5 0 100 10 5 5 0 000-10zM9.5 8L12 4l2.5 4',
    other: 'M5 5h14v14H5z',
  },
  slotIcon(label, item) {
    const l = String(label).toLowerCase(), t = /shield|buckler|focus|quiver/i.test(item) ? 'shield'
      : /weapon|hand|sword|bow|staff|wand|sceptre|spear|mace|axe/.test(l) ? 'weapon' : /helm|head|hat/.test(l) ? 'helm' : /body|chest|armour|armor/.test(l) ? 'body'
      : /glove/.test(l) ? 'gloves' : /boot/.test(l) ? 'boots' : /amulet|neck/.test(l) ? 'amulet' : /belt/.test(l) ? 'belt' : /ring/.test(l) ? 'ring' : /shield|off/.test(l) ? 'shield' : 'other';
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + this.SLOT_ICON[t] + '"/></svg>';
  },
  className: (a) => String(a).replace(/\d+$/, ''),
  // the class symbol from the Guides tab; the first letter of the name when the class is not known
  badge(cls, name) {
    const c = String(cls || '').toLowerCase();
    const hit = Builds.CLASSES.find(([n, asc]) => [n, ...asc].some((x) => x.toLowerCase() === c));
    return hit ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + hit[3] + '"/></svg>' : '<b>' + esc(String(name || '?').charAt(0).toUpperCase()) + '</b>';
  },
  // ── statistics: what the map history knows about you, the things you have earned, and what is worth doing next
  // m:ss, or "2h 10m" for a long time
  long(ms) { const m = Math.round(ms / 60000), h = Math.floor(m / 60); return h ? h + 'h ' + String(m % 60).padStart(2, '0') + 'm' : Math.max(1, m) + 'm'; },
  numbers() {
    const MR = MapRun, H = MR.hist.filter((h) => !h.ex && (h.spent >= 30000 || h.done)); // newest first; barely-entered maps do not count
    const n = H.length, ok = H.filter((h) => h.done && h.result !== 'fail'), fin = H.filter((h) => h.done).length, sr = MR.rate(H);
    const time = H.reduce((a, h) => a + h.spent, 0), dead = H.reduce((a, h) => a + (h.deaths || 0), 0);
    const flawless = H.filter((h) => h.result === 'win' && !h.deaths).length;
    const res = H.filter((h) => h.result === 'win' || h.result === 'fail');
    let streak = 0; for (const h of res) { if (h.result === 'win') streak++; else break; }
    let best = 0, run = 0; for (const h of res.slice().reverse()) { run = h.result === 'win' ? run + 1 : 0; best = Math.max(best, run); }
    const timed = H.filter((h) => h.spent >= 30000 && h.result !== 'fail');
    const pick = (a, f) => a.reduce((x, h) => (x === null || f(h, x) ? h : x), null);
    const fastest = pick(timed, (h, x) => h.spent < x.spent), longest = pick(timed, (h, x) => h.spent > x.spent), hardest = pick(H.filter((h) => h.deaths > 0), (h, x) => h.deaths > x.deaths || (h.deaths === x.deaths && h.spent > x.spent));
    const by = {}; H.forEach((h) => { const g = (by[h.id] ||= { id: h.id, name: h.name || 'Map', n: 0, best: Infinity, w: 0, m: 0 }); if (h.name) g.name = h.name; g.n++; if (h.spent >= 30000 && h.result !== 'fail') g.best = Math.min(g.best, h.spent); if (h.result === 'win') { g.w++; g.m++; } else if (h.result === 'fail') g.m++; });
    const most = Object.values(by).sort((a, b) => b.n - a.n)[0] || null;
    const days = {}; H.forEach((h) => { const k = new Date(h.at).toDateString(); days[k] = (days[k] || 0) + 1; });
    const today = days[new Date().toDateString()] || 0, bestDay = Math.max(0, ...Object.values(days));
    const topTier = Math.max(0, ...ok.filter((h) => h.level >= 65 && h.level <= 80).map((h) => h.level - 64));
    const favs = Object.entries(MR.favs).map(([id, name]) => ({ id, name: (by[id] && by[id].name) || name, n: by[id] ? by[id].n : 0, best: by[id] ? by[id].best : Infinity, w: by[id] ? by[id].w : 0, m: by[id] ? by[id].m : 0 }));
    return { n, fin, sr, time, dead, flawless, streak, best, fastest, longest, hardest, most, today, bestDay, topTier, favs, ups: H.reduce((a, h) => a + (h.ups || 0), 0) };
  },
  // the things to earn: each kind has levels, in order. cur is where you are on that kind of thing.
  achievements(S) {
    const kinds = [
      { k: 'Maps', ic: 'map', cur: S.n, show: (v) => v, steps: [[1, 'First Steps', 'Play your first map'], [10, 'Waystone Walker', 'Play 10 maps'], [25, 'Cartographer', 'Play 25 maps'], [50, 'Pathfinder', 'Play 50 maps'], [100, 'Centurion', 'Play 100 maps'], [250, 'Atlas Master', 'Play 250 maps']], left: (d) => d + (d === 1 ? ' map' : ' maps') },
      { k: 'Flawless', ic: 'shield', cur: S.flawless, show: (v) => v, steps: [[1, 'Flawless', 'Win a map without dying'], [5, 'Untouchable', 'Win 5 maps without dying'], [15, 'Ghost', 'Win 15 maps without dying'], [40, 'Immortal', 'Win 40 maps without dying']], left: (d) => d + (d === 1 ? ' flawless win' : ' flawless wins') },
      { k: 'Streak', ic: 'flame', cur: S.best, show: (v) => v, steps: [[3, 'On a Roll', 'Win 3 maps in a row'], [5, 'Hot Streak', 'Win 5 maps in a row'], [10, 'Unstoppable', 'Win 10 maps in a row'], [20, 'Legend', 'Win 20 maps in a row']], left: (d) => d + (d === 1 ? ' more win' : ' more wins') + ' in a row' },
      { k: 'Tier', ic: 'mountain', cur: S.topTier, show: (v) => (v ? 'T' + v : '–'), steps: [[5, 'Rising', 'Clear a tier 5 map'], [10, 'High Tier', 'Clear a tier 10 map'], [15, 'Apex', 'Clear a tier 15 map'], [16, 'Summit', 'Clear a tier 16 map']], tag: (v) => 'T' + v, left: (d, need) => 'a clear at T' + need },
      { k: 'Favorites', ic: 'star', cur: S.favs.length, show: (v) => v, steps: [[1, 'Favorite Pick', 'Like a map'], [3, 'Connoisseur', 'Like 3 maps'], [6, 'Curator', 'Like 6 maps']], left: (d) => d + (d === 1 ? ' more like' : ' more likes') },
      { k: 'Time', ic: 'hourglass', cur: S.time / 3600000, show: (v) => this.long(v * 3600000), steps: [[1, 'Hour of Power', 'Spend 1 hour in maps'], [5, 'Marathon', 'Spend 5 hours in maps'], [20, 'Dedicated', 'Spend 20 hours in maps'], [50, 'No Life', 'Spend 50 hours in maps']], tag: (v) => v + 'h', left: (d) => this.long(d * 3600000) + ' more' },
    ];
    let got = 0, total = 0; const next = [], shelf = [];
    for (const [ci, kd] of kinds.entries()) {
      let first = true; const row = [];
      for (const [i, [need, name, desc]] of kd.steps.entries()) {
        total++; const g = kd.cur >= need, isNext = !g && first;
        if (g) got++; else if (first) { first = false; next.push({ name, desc, cur: kd.cur, need, p: kd.cur / need, kd }); }
        row.push({ ci, ic: kd.ic, lv: Math.round((i * 5) / Math.max(1, kd.steps.length - 1)), need, name, desc, got: g, next: isNext, p: Math.min(1, kd.cur / need), tag: kd.tag ? kd.tag(need) : String(need) });
      }
      shelf.push({ k: kd.k, row });
    }
    next.sort((a, b) => b.p - a.p);
    // your rank: the highest title for the number of maps you have played, and how far it is to the next one
    const mk = kinds[0].steps, earned = mk.filter(([need]) => S.n >= need), nx = mk.find(([need]) => S.n < need), last = earned[earned.length - 1], prev = last ? last[0] : 0;
    const rank = { name: last ? last[1] : 'Newcomer', next: nx ? nx[1] : '', left: nx ? nx[0] - S.n : 0, p: nx ? (S.n - prev) / (nx[0] - prev) : 1 };
    return { got, next: next.slice(0, 3), total, shelf, rank };
  },
  // each picture is a path in a 24 × 24 box, drawn as a line
  HOF: {
    trophy: 'M7 4h10v5a5 5 0 01-10 0zM7 6H4v2a3 3 0 003 3M17 6h3v2a3 3 0 01-3 3M12 14v4M8 20h8',
    map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
    check: 'M12 3a9 9 0 100 18 9 9 0 000-18zM8 12.5l3 3 5-6',
    clock: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2',
    skull: 'M12 3a8 8 0 00-5 14v3h10v-3a8 8 0 00-5-14zM9.5 12h.01M14.5 12h.01M10 17v3M14 17v3',
    shield: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2.200 2.200L15 10',
    bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
    hourglass: 'M7 3h10M7 21h10M8 3c0 5 4 5 4 9s-4 4-4 9M16 3c0 5-4 5-4 9s4 4 4 9',
    star: 'M12 3.500l2.700 5.600 6.100.8-4.500 4.300 1.100 6.100L12 17.300l-5.400 3 1.100-6.100L3.200 9.900l6.100-.8z',
    mountain: 'M3 20l6-11 4 6 3-4 5 9z',
    flame: 'M12 3c1 4 5 5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-9z',
    cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  },
  ico: (n) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + CharPage.HOF[n] + '"/></svg>',
  // six badge shapes (in a 48 × 52 box) from the simplest to the grandest, and the metal each is made of
  BADGE: [
    'M24 4a20 20 0 1 0 .01 0z',
    'M24 3l18 10.500v24L24 48 6 37.500v-24z',
    'M7 8h34v18c0 11-8 18-17 22-9-4-17-11-17-22z',
    'M7 13l6-8 5 6 6-9 6 9 5-6 6 8v14c0 11-8 17-17 21-9-4-17-10-17-21z',
    'M24 2l19 14-7 30H12L5 16z',
    'M24 1l4.500 14L41 7l-5.500 13.500L49 26l-13.500 5.500L41 45l-12.500-8L24 51l-4.500-14L7 45l5.500-13.500L-1 26l13.500-5.500L7 7l12.500 8z',
  ],
  // one colour for each kind of trophy (Maps gold, Flawless steel, Streak ember, Tier sapphire, Favorites ruby, Time amethyst): the shape says how far you got
  BADGE_METAL: [['#ffe9a0', '#b27a1c'], ['#f1f4f8', '#7c8594'], ['#ffc27a', '#c4491a'], ['#9fdcff', '#2a64ad'], ['#ffa3b3', '#a42846'], ['#e3c4ff', '#6a3aa8']],
  // the gradients are drawn once for all the badges
  badgeDefs() { return '<svg class="bd-defs" width="0" height="0" aria-hidden="true"><defs>' + this.BADGE_METAL.map((m, i) => '<linearGradient id="bdm' + i + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + m[0] + '"/><stop offset="1" stop-color="' + m[1] + '"/></linearGradient>').join('') + '</defs></svg>'; },
  trophy(m) {
    const shape = this.BADGE[m.lv], st = m.got ? 'got' : m.next ? 'next' : 'lock';
    return '<svg class="bd lv' + m.lv + ' cat' + m.ci + ' ' + st + '" viewBox="-2 0 52 52" aria-hidden="true"><path class="f" d="' + shape + '"' + (m.got ? ' fill="url(#bdm' + m.ci + ')"' : '') + '/>'
      + '<path class="in" d="' + shape + '" transform="translate(24 26) scale(.78) translate(-24 -26)"/>'
      + '<g class="ic" transform="translate(12 14)"><path d="' + this.HOF[m.ic] + '"/></g></svg>';
  },
  statsHtml() {
    const S = this.numbers(), A = this.achievements(S), f = (ms) => MapRun.f(ms), r1 = (v) => Math.round(v * 10) / 10, R = A.rank;
    // what to do next: the streak, then the day, then the goal that is nearest
    const nudge = [];
    if (!S.n) nudge.push('Enter your first map: your numbers, records and trophies start here.');
    else {
      if (S.streak >= 2) nudge.push('<b>' + S.streak + ' wins in a row.</b> Keep it going!');
      if (S.today && S.bestDay > S.today) nudge.push('<b>' + (S.bestDay - S.today) + ' more map' + (S.bestDay - S.today === 1 ? '' : 's') + '</b> to match your best day (' + S.bestDay + ').');
      else if (S.today > 1 && S.today === S.bestDay) nudge.push('<b>Your best day so far: ' + S.today + ' maps.</b> One more and it grows!');
      const n0 = A.next[0]; if (n0) nudge.push('<b>' + n0.kd.left(Math.ceil(n0.need - n0.cur), n0.need) + '</b> to ' + esc(n0.name) + '.');
    }
    const ring = '<div class="cp-ring" role="img" aria-label="' + Math.round(R.p * 100) + ' percent of the way to ' + esc(R.next) + '" title="' + (R.next ? R.left + ' more map' + (R.left === 1 ? '' : 's') + ' to ' + esc(R.next) : 'Top rank') + '"><svg viewBox="0 0 50 50"><circle class="t" cx="25" cy="25" r="20"/><circle class="v" cx="25" cy="25" r="20" stroke-dasharray="' + (R.p * 125.7).toFixed(1) + ' 125.7"/></svg><b>' + (R.next ? Math.round(R.p * 100) + '%' : '★') + '</b></div>';
    const banner = '<div class="cp-rank"><span class="cp-rk">' + this.ico('trophy') + '</span><div class="cp-rkt"><small>Your rank</small><b>' + esc(R.name) + '</b>' + nudge.slice(0, 2).map((x) => '<p>' + x + '</p>').join('') + '</div>' + ring + '</div>';
    const tile = (cls, icon, label, val, sub, tip) => '<div class="cp-t ' + cls + '"' + (tip ? ' title="' + esc(tip) + '"' : '') + '>' + this.ico(icon) + '<small>' + label + '</small><b>' + val + '</b><span>' + (sub || '&nbsp;') + '</span></div>';
    const tiles = '<div class="cp-tiles">'
      + tile('', 'map', 'Maps', S.n, S.today ? S.today + ' today' : '')
      + tile('', 'check', 'Finished', S.fin, S.sr.m ? S.sr.w + ' won · ' + (S.sr.m - S.sr.w) + ' lost' : 'marked done', 'Maps you marked as done (Success or Failed)')
      + tile(S.sr.m ? (S.sr.pct >= 75 ? 'good' : S.sr.pct >= 50 ? 'warn' : 'bad') : '', 'shield', 'Success', S.sr.m ? S.sr.pct + '%' : '–', S.sr.m ? 'of ' + S.sr.m + ' marked' : 'mark a map', 'Maps you marked Success, out of the ones you marked Success or Failed')
      + tile('', 'clock', 'Time', S.n ? this.long(S.time) : '–', S.n ? 'avg ' + f(S.time / S.n) : '')
      + tile('', 'skull', 'Deaths', S.dead, S.n ? r1(S.dead / S.n) + ' a map' : '')
      + tile('', 'star', 'Flawless', S.flawless, 'won, no deaths', 'Maps you won without dying')
      + '</div>';
    const goals = A.next.length ? '<div class="cp-sub2">Next goals</div><ul class="cp-goals">' + A.next.map((g) => '<li title="' + esc(g.desc) + '"><span><b>' + esc(g.name) + '</b><small>' + esc(g.desc) + '</small></span><em>' + g.kd.show(Math.floor(g.cur * 10) / 10) + ' / ' + g.kd.show(g.need) + '</em><div class="cp-bar"><i style="width:' + Math.round(g.p * 100) + '%"></i></div></li>').join('') + '</ul>' : '';
    const nm = (h) => esc(h.name || 'Map') + (h.level ? ' <small>' + esc(MapRun.tierOf(h.level)) + '</small>' : '');
    const best = (icon, label, val, sub) => val ? '<div class="cp-pb">' + this.ico(icon) + '<small>' + label + '</small><b>' + val + '</b><span>' + (sub || '&nbsp;') + '</span></div>' : '';
    const pbs = [
      best('bolt', 'Fastest map', S.fastest && f(S.fastest.spent), S.fastest && nm(S.fastest)),
      best('hourglass', 'Longest map', S.longest && S.longest !== S.fastest && f(S.longest.spent), S.longest && nm(S.longest)),
      best('skull', 'Toughest map', S.hardest && S.hardest.deaths + (S.hardest.deaths === 1 ? ' death' : ' deaths'), S.hardest && nm(S.hardest)),
      best('star', 'Most played', S.most && '×' + S.most.n, S.most && esc(S.most.name)),
      best('mountain', 'Highest tier', S.topTier && 'T' + S.topTier, S.topTier ? 'cleared' : ''),
      best('flame', 'Best streak', S.best && S.best + (S.best === 1 ? ' win' : ' wins'), S.best && S.streak ? 'now ' + S.streak : 'in a row'),
      best('cal', 'Best day', S.bestDay && S.bestDay + (S.bestDay === 1 ? ' map' : ' maps'), S.today ? 'today ' + S.today : ''),
      best('bolt', 'Speedrun best', Timer.pb && Timer.pb.total >= 60000 ? Timer.fmt(Timer.pb.total) : '', 'whole campaign'),
    ].join('');
    const favs = '<div class="cp-sub2">Liked maps</div>' + (S.favs.length
      ? '<div class="cp-favs">' + S.favs.map((x) => '<span class="cp-fav" title="' + esc(x.name) + '"><i>👍</i><b>' + esc(x.name) + '</b><small>' + (x.n ? '×' + x.n + (x.best < Infinity ? ' · best ' + f(x.best) : '') + (x.m ? ' · ' + Math.round((100 * x.w) / x.m) + '%' : '') : 'not played yet') + '</small></span>').join('') + '</div>'
      : '<div class="muted small">Press the 👍 on a map card to keep the maps you like here.</div>');
    const shelf = '<div class="cp-sub2">Trophies <small>' + A.got + ' of ' + A.total + '</small></div>' + this.badgeDefs() + '<div class="cp-shelf">' + A.shelf.map((r) => '<div class="cp-row' + (r.row.every((m) => m.got) ? ' all' : '') + '"><span class="cp-rl">' + r.k + '<em>' + r.row.filter((m) => m.got).length + ' / ' + r.row.length + '</em></span><div class="cp-meds">' + r.row.map((m) => '<span class="cp-md ' + (m.got ? 'got' : m.next ? 'next' : 'lock') + '" title="' + esc(m.name + ': ' + m.desc) + (m.got ? ' (earned)' : '') + '">' + this.trophy(m) + '<b>' + esc(m.tag) + '</b>' + (m.next ? '<i class="pg"><u style="width:' + Math.round(m.p * 100) + '%"></u></i>' : '') + '<small>' + esc(m.name) + '</small></span>').join('') + '</div></div>').join('') + '</div>';
    return '<section class="cp-card cp-stats">' + banner + tiles + goals + (pbs ? '<div class="cp-sub2">Personal bests</div><div class="cp-pbs">' + pbs + '</div>' : '') + favs + shelf + '</section>';
  },
  // one colour for each class (r, g, b): it tints the emblem frames and the glow
  TINT: { Warrior: '224 100 64', Mercenary: '196 168 92', Ranger: '112 186 92', Huntress: '66 190 172', Sorceress: '92 152 242', Witch: '176 106 232', Monk: '242 192 84', Druid: '128 194 112', Shadow: '146 126 206', Duelist: '226 116 96' },
  tint(cls) { const c = String(cls || '').toLowerCase(), hit = Builds.CLASSES.find(([n, asc]) => [n, ...asc].some((x) => x.toLowerCase() === c)); return (hit && this.TINT[hit[0]]) || '217 164 65'; },
  // where a character is in the campaign, and how far: the live one from the Campaign, the others from the progress saved when you switched away
  whereIs(n) {
    const snap = n === Chars.active ? Campaign.snapshot() : Chars.progress[n]; if (!snap) return null;
    const z = Campaign.flat[snap.cur]; if (!z) return null;
    const steps = Campaign.flat.flatMap((x) => x.tasks).filter((x) => !x.optional && !x.league && !x.finale);
    return { act: Campaign.acts[z.act].label, zone: z.name, pct: steps.length ? Math.round((100 * steps.filter((x) => (snap.done || {})[x.id]).length) / steps.length) : 0 };
  },
  roster() {
    const names = Object.keys(Chars.list).filter((n) => !Chars.list[n].temp || n === Chars.active).sort((a, b) => (b === Chars.active) - (a === Chars.active) || (Chars.list[b].seen || 0) - (Chars.list[a].seen || 0));
    const row = (n) => {
      const o = Chars.list[n], on = n === Chars.active, w = this.whereIs(n), cls = o.cls ? this.className(o.cls) : '';
      return '<button class="cp-rc' + (on ? ' on' : '') + '" style="--cc:' + this.tint(o.cls) + '" data-act="switch" data-name="' + esc(n) + '" aria-pressed="' + on + '" title="' + esc(n) + (on ? ' (selected)' : ' (click to switch)') + '">'
        + '<span class="pt">' + this.badge(o.cls, n) + '</span>'
        + '<span class="ri"><b>' + esc(n) + '</b>'
        + '<em>' + (o.level ? 'Level ' + o.level : 'New') + (cls ? ' <i>' + esc(cls) + '</i>' : '') + '</em>'
        + (w ? '<span class="wh">' + this.svg(this.ICON.pin) + esc(w.act) + ' · ' + esc(w.zone) + '</span><span class="pb" title="' + w.pct + '% of the campaign steps done"><u style="width:' + w.pct + '%"></u></span>' : '<span class="wh">No steps yet</span>') + '</span>'
        + (on ? '<span class="sel">Selected</span>' : '<span class="go" aria-hidden="true">›</span>')
        + '</button>';
    };
    return '<div class="cp-h"><span>Your characters <small>' + names.length + '</small></span><button class="cp-link" data-act="newchar">＋ New character</button></div><div class="cp-roster">' + names.map(row).join('') + '</div>';
  },
  draw() {
    const el = $('#character'); if (!el) return;
    if (!this.busy && (!this.data || Date.now() - this.got > 20000)) this.load();
    const name = Chars.active, c = Chars.list[name] || {}, lv = +(c.level || Xp.char?.level) || 0;
    const z = Campaign.flat[Campaign.cur], t = z ? Campaign.nextTask(Campaign.cur) : null;
    const steps = Campaign.flat.flatMap((x) => x.tasks).filter((x) => !x.optional && !x.league && !x.finale);
    const done = steps.filter((x) => Campaign.done[x.id]).length, pct = steps.length ? Math.round((100 * done) / steps.length) : 0;

    // ── who you are, where you are, what is next
    let hero;
    if (!name) {
      hero = '<section class="cp-card cp-empty"><span class="cp-badge"><b>?</b></span><div><b>No character yet</b></div><div class="small">It appears here after your first level-up shows in the game log.</div></section>';
    } else {
      hero = '<section class="cp-card cp-hero" style="--cc:' + this.tint(c.cls) + '"><div class="cp-main">'
        + '<div class="cp-top"><span class="cp-badge">' + this.badge(c.cls, name) + '</span>'
        + '<div class="cp-id"><div class="cp-name" title="' + esc(name) + '">' + esc(name) + '</div><div class="cp-sub">' + (lv ? '<span class="cp-pill">Level ' + lv + '</span>' : '') + (c.cls ? '<span>' + esc(c.cls) + '</span>' : '') + '</div></div>'
        + '<div class="cp-ring" role="img" aria-label="' + pct + ' percent of the steps done" title="' + done + ' of ' + steps.length + ' steps done"><svg viewBox="0 0 50 50"><circle class="t" cx="25" cy="25" r="20"/><circle class="v" cx="25" cy="25" r="20" stroke-dasharray="' + (pct * 1.2566).toFixed(1) + ' 125.7"/></svg><b>' + pct + '%</b></div></div>'
        + (z ? '<div class="cp-where"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + this.ICON.pin + '"/></svg><span><b>' + esc(Campaign.acts[z.act].label) + '</b> · ' + esc(z.name) + '</span></div>' : '')
        + (z ? '<button class="cp-next" data-act="campaign" title="Open the Campaign"><span><small>' + (t ? 'NEXT STEP' : 'ALL DONE HERE') + '</small>' + (t ? '<p>' + esc(Campaign.plain(t.text)) + '</p>' : '') + '</span>' + this.svg(this.ICON.go) + '</button>' : '') + '</div>'
        + '</section>';
    }

    // ── the build you picked in the game's build planner
    const d = this.data; this.panel = false;
    let build = '';
    if (!d) build = '<div class="muted small">Looking for the build planner…</div>';
    else if (!d.dir) build = '<div class="muted small">The game\u2019s build planner folder was not found (<code>Documents\\My Games\\Path of Exile 2\\BuildPlanner</code>).</div>';
    else {
      const own = name && store.get('homeBuild', {})[name], mine = own && d.builds.find((b) => b.file === own);
      const pick = name && d.active.find((a) => a.character.toLowerCase() === name.toLowerCase()), sel = mine || (pick && d.builds.find((b) => b.file === pick.file));
      // the build's name is the picker: one list of every build in the planner (and a way back to the game's own pick)
      const pickerOf = (cur) => d.builds.length > 1 || !cur
        ? '<select class="cp-bsel" data-act="buildsel" aria-label="Choose your build">' + (cur ? '' : '<option value="" selected disabled>Choose a build…</option>')
          + d.builds.map((b) => '<option value="' + esc(b.file) + '"' + (cur && cur.file === b.file ? ' selected' : '') + '>' + esc(b.name) + ' · ' + esc(this.className(b.asc)) + '</option>').join('')
          + (mine ? '<option value="__game">↩ Use the game’s pick' + (pick && d.builds.find((b) => b.file === pick.file) ? ': ' + esc(d.builds.find((b) => b.file === pick.file).name) : '') + '</option>' : '') + '</select>'
        : '<div class="cp-bname">' + esc(cur.name) + '</div>';
      if (sel) {
        const gear = this.gearFor(sel, lv), names = this.slotNames(gear);
        build = (this.impOpen ? this.importPanel(d, 'Add a build', true) : this.foundHtml(d)) + '<div class="cp-bhead"><div class="cp-bmain">' + pickerOf(sel)
          + '<div class="cp-meta"><span class="cp-pick' + (mine ? ' mine' : '') + '" title="' + (mine ? 'You chose this build here. Pick the game’s own again from the list.' : 'This is the build the game says you use. Its settings file is only saved now and then, so choose another from the list if it is out of date.') + '">' + (mine ? 'Picked here' : 'Picked in the game') + '</span><b>' + esc(this.className(sel.asc)) + '</b>' + (sel.author ? '<span>by ' + esc(sel.author) + '</span>' : '') + (sel.passives ? '<span>' + sel.passives + ' passive points</span>' : '') + '</div></div>'
          + '<button class="cp-btn" data-act="addbuild" title="Add another build">' + this.svg(this.ICON.dl) + 'Import</button>'
          + (sel.link ? '<button class="cp-icon" data-act="open" data-url="' + esc(sel.link) + '" title="Open the guide in your browser" aria-label="Open the guide in your browser">' + this.svg(this.ICON.out) + '</button>' : '') + '</div>'
          + (gear.length ? this.gearHtml(gear, names, lv) : '') + this.skillsHtml(sel, lv);
      } else build = this.importPanel(d, name ? 'No build picked for ' + esc(name) + ' yet' : 'No build yet', false)
        + (d.builds.length ? '<div class="cp-or"><span>or use one the game already has</span></div>' + pickerOf(null) : '');
    }

    // three pages under the Character tab: who you are, the build, the Hall of Fame
    const tabs = [['chars', 'Characters'], ['build', 'Build'], ['fame', 'Hall of Fame']], at = tabs.some((x) => x[0] === this.tab) ? this.tab : 'chars';
    const bar = '<div class="seg cp-tabs" role="tablist" aria-label="Character">' + tabs.map((x) => '<button role="tab" aria-selected="' + (x[0] === at) + '" class="' + (x[0] === at ? 'on' : '') + '" data-act="ctab" data-t="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>';
    const page = at === 'build' ? '<section class="cp-card">' + build + '</section>'
      : at === 'fame' ? '<div class="cp-h"><span>Your mapping</span><button class="cp-link" data-act="mapping">Mapping →</button></div>' + this.statsHtml()
      : hero + this.roster();
    const html = bar + page;
    if (html !== this.sig) { this.sig = html; el.innerHTML = html; }
  },
};

// ═════════════════════════════════════════════════════════════════════════
// JUICE — ticking a step off should feel good. Whatever ticks it (a click, or the game log by itself), a step that turns
// done gets a short flourish: its circle flips over to a tick with a ring and a few sparks, the row flashes green, a map
// node pops and sends out a ring, the count ("3 of 8 done") bumps, and finishing a zone's steps gives the whole list a glow.
// It watches the page instead of being called from every place that ticks, so nothing can be forgotten. A list that is
// drawn for the first time, or another zone's list, plays nothing: only a change in front of you does.
// ═════════════════════════════════════════════════════════════════════════
const Juice = {
  reduced: () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  // watch the done state of the items under root; opt.burst(el) adds the extras, opt.after(count, sameList) runs after each look
  watch(root, pick, opt = {}) {
    if (!root) return;
    let seen = new Set(), ids = null, queued = false;
    const key = (e) => (e.dataset.id !== undefined ? e.dataset.id : 'g' + e.dataset.gi);
    const isDone = opt.done || ((e) => e.classList.contains('done'));
    const sweep = () => {
      queued = false;
      const els = [...root.querySelectorAll(pick)], cur = new Set(els.map(key));
      const same = !!ids && cur.size > 0 && [...cur].filter((k) => ids.has(k)).length >= Math.max(1, cur.size / 2);
      ids = cur;
      let popped = 0;
      if (!same) seen = new Set(els.filter(isDone).map(key)); // another list: nothing to celebrate
      else for (const e of els) { const k = key(e); if (!isDone(e)) seen.delete(k); else if (!seen.has(k)) { seen.add(k); if (this.pop(e, popped, opt)) popped++; } }
      if (opt.after) opt.after(popped, same);
    };
    new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(sweep); } }).observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    sweep();
  },
  pop(e, n, opt) {
    if (document.hidden || document.body.classList.contains('collapsed') || this.reduced() || n > 7) return false; // a pile of ticks at once (the log catching up): the first few play, in turn
    const d = n * 0.09;
    e.style.setProperty('--d', d + 's'); e.classList.add('just');
    const extra = opt.burst && opt.burst(e, d);
    setTimeout(() => { e.classList.remove('just'); e.style.removeProperty('--d'); if (extra) extra.remove(); }, 1500 + d * 1000);
    return true;
  },
  // six sparks flying out from the step's circle
  sparks(li, d) {
    const b = document.createElement('span'); b.className = 'tkburst'; b.style.setProperty('--d', d + 's'); b.setAttribute('aria-hidden', 'true');
    b.innerHTML = [0, 60, 120, 180, 240, 300].map((a) => '<i style="--a:' + (a + 15) + 'deg"></i>').join('');
    li.appendChild(b); return b;
  },
  // a ring spreading out from a map node
  ring(g, d) {
    const r = g.querySelector('.ring'); if (!r) return null;
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('class', 'tkring'); c.setAttribute('cx', r.getAttribute('cx')); c.setAttribute('cy', r.getAttribute('cy')); c.style.setProperty('--d', d + 's');
    g.appendChild(c); return c;
  },
  // the step card at the top (the only place you see steps in compact mode, where the list is hidden): it slides up with a green
  // glow, and a tick badge pops on it with sparks. Whether you clicked the card or the log ticked a step, the card you see now is the answer
  card() {
    const c = document.querySelector('#nextStep .nx:not(.opt):not(.mapnow)');
    if (!c || document.hidden || document.body.classList.contains('collapsed') || this.reduced()) return;
    c.querySelectorAll('.tkchk, .tkburst').forEach((x) => x.remove());
    const chk = document.createElement('span'); chk.className = 'tkchk'; chk.textContent = '✓'; chk.setAttribute('aria-hidden', 'true');
    c.classList.remove('nxjust'); void c.offsetWidth; c.classList.add('nxjust'); c.appendChild(chk);
    const sp = this.sparks(c, 0);
    setTimeout(() => { c.classList.remove('nxjust'); chk.remove(); sp.remove(); }, 1300);
  },
  init() {
    let finished = null;
    this.watch($('#route'), 'li[data-id]', {
      burst: (li, d) => this.sparks(li, d),
      after: (popped, same) => {
        const box = $('#routeBox'), fin = !!box?.classList.contains('finished');
        if (same && popped && fin && finished === false && !this.reduced()) { box.classList.add('celebrate'); setTimeout(() => box.classList.remove('celebrate'), 1700); }
        if (same && popped) this.card();
        finished = fin;
      },
    });
    this.watch($('#buffs'), 'li[data-id]', {});
    this.watch($('#map'), '.node[data-gi]', { done: (g) => /\b(done|recdone|complete)\b/.test(g.getAttribute('class') || ''), burst: (g, d) => this.ring(g, d) });
    // the count bumps when it changes
    const n = $('#routeN'); let last = n ? n.textContent : '';
    if (n) new MutationObserver(() => { if (n.textContent !== last) { const had = last; last = n.textContent; if (had && n.textContent && !this.reduced()) { n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); setTimeout(() => n.classList.remove('bump'), 500); } } }).observe(n, { childList: true, characterData: true, subtree: true });
  },
};

// ── boot ──────────────────────────────────────────────────────────────────
(async function boot() {
  await initSettings();
  await Guide.init();
  await Campaign.init();
  await Regex.init();
  Xp.init();
  await Timer.init();
  Chars.init();
  Vendors.init();
  Tips.init();
  Setup.init();
  Wayfinding.init();
  CharPage.init();
  Juice.init();
  window.api.onZone((d) => Chars.onZone(d.zone, d.catchup)); // before the next line: a new character's Riverbank must not move the old one's progress
  window.api.onZone((d) => { if (!d.catchup && Chars.live()) Vendors.onZone(d.zone); });
  window.api.onZone((d) => { if (Chars.live()) Campaign.onZone(d.zone, d.catchup); Xp.onZoneName(d.zone, d.catchup, d.time); });
  window.api.onZone((d) => { if (Chars.live()) Campaign.onEnter(d.zone); });
  window.api.onZone((d) => Trial.onZone(d.zone));
  window.api.onKey((d) => Trial.onKey(d));
  window.api.onNoKey((d) => Trial.onNoKey(d));
  window.api.onPassive((d) => { if (!d.off) Trial.onPassive(); if (Chars.live()) Campaign.onPassive(d); });
  window.api.onSay((d) => Trial.onSay(d));
  window.api.onSay((d) => Fight.onSay(d));
  window.api.onZone((d) => Fight.onZone(d.zone));
  window.api.onCrystals((d) => Trial.onCrystals(d));
  window.api.onSay((d) => { if (Chars.live()) Campaign.onSay(d.who, d.text, d.time); });
  window.api.onReward((d) => { if (Chars.live()) Campaign.onReward(d.text, d.time); });
  window.api.onArea((d) => { Xp.onArea(d); MapRun.onArea(MapRun.adj(d), d.catchup); Timer.onEvent(d); Trial.onArea(d); if (!d.catchup) Campaign.arriving = d; if (Chars.live()) Campaign.onArea(d.id); });
  // replay the last level/area/zone from the log in case they arrived before the listeners above existed
  const cu = await window.api.logCatchup();
  if (cu?.status) showLog(cu.status);
  if (cu) {
    if (cu.level) { Xp.onLevel(cu.level); Chars.onLevel(cu.level); }
    else if (cu.name) { Chars.onLevel({ name: cu.name }); if (Xp.char?.name !== cu.name) Xp.forgetLevel(); }
    else if (cu.fresh) Chars.onFreshLog(); // the log ends at the start of a campaign, with nobody named yet
    if (cu.area) { Xp.onArea(cu.area); MapRun.onArea(MapRun.adj(cu.area), true); Trial.onArea(cu.area); }
    if (cu.zone) { if (Chars.live()) Campaign.onZone(cu.zone.zone, true); Xp.onZoneName(cu.zone.zone, true, cu.zone.time); Trial.onZone(cu.zone.zone); }
  }
  // in the background: look through the log of the current campaign run for steps that look done
  window.api.logScan().then((ev) => { if (Chars.live()) Campaign.replay(ev); }).catch(() => {});
  window.api.onNamed((d) => { Chars.onLevel({ name: d.name }); MapRun.onDeath(); Campaign.onDeath(); if (Campaign.mapNow()) Campaign.showZone(Campaign.sel ?? Campaign.cur); }); // a death names the character as well
  window.api.onReward((d) => { if (d.who) Chars.onLevel({ name: d.who }); });
  window.api.onLevel((d) => { MapRun.onLevelUp(d); Chars.onLevel(d); Vendors.onLevel(d); Xp.onLevel(d);Timer.onEvent({ lvlName: d.name, level: d.level, time: null }); });
  window.api.onLogStatus(showLog);
  window.api.onRouteStep((d) => Campaign.step(d));
  window.api.onClickThrough((on) => { ct = on; sendHotRect(); $('#btnCT').classList.toggle('on', on); document.body.classList.toggle('ct', on); toast(on ? 'Click-through ON — click ⇱ again or press Ctrl+Shift+X to turn off' : 'Click-through OFF'); });
  window.api.onToast((m) => toast(m, 4000));
  Update.init();
  const applyCollapsed = (c) => { document.body.classList.toggle('collapsed', !!c?.on); document.body.classList.toggle('mini-timer', !!c?.on && c.kind === 'timer'); Timer.tick(); Compact.set(!!c?.compact); };
  Compact.init();
  window.api.onCollapsed(applyCollapsed);
  window.api.onOrbPinned((on) => { orbPinned = on; $$('.mini').forEach((m) => m.classList.toggle('pinned', on)); bubble.title = on ? 'Click to open · right-click to unpin' : 'Click to open · drag to move · right-click to pin'; });
  applyCollapsed(await window.api.isCollapsed()); // in case we started collapsed
  const last = store.get('tab', 'character').replace(/^home$/, 'character');
  if (last !== 'character') $('#tabs [data-tab="' + last + '"]')?.click();
})();

// the Prices list is refreshed once a day while the app stays open (it only asks the server when the saved copy is a day old)
setInterval(() => { if (Prices.ready && $('#tab-prices').classList.contains('on')) Prices.freshen(); }, 30 * 60 * 1000);
