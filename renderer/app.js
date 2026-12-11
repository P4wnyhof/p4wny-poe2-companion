// P4wny PoE2 Companion — renderer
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
  if (img.closest('#bubble')) { setBubbleIcon(''); return; } // keep the stored URL: it may work next time we're online
  const ph = document.createElement('span'); ph.className = 'ph ' + (img.className || ''); ph.textContent = initials(img.dataset.name); img.replaceWith(ph);
}, true);
function toast(msg, ms = 2200) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), ms); }

// ── tabs ──────────────────────────────────────────────────────────────────
$$('#tabs button').forEach((b) => b.addEventListener('click', () => {
  $$('#tabs button').forEach((x) => x.classList.toggle('on', x === b));
  $$('.tab').forEach((t) => t.classList.toggle('on', t.id === 'tab-' + b.dataset.tab));
  if (b.dataset.tab === 'prices') Prices.ensure();
}));

// ═════════════════════════════════════════════════════════════════════════
// CAMPAIGN
// ═════════════════════════════════════════════════════════════════════════
const Campaign = {
  acts: [], flat: [], cur: 0, view: 0, sel: null, done: {},
  async init() {
    this.acts = (await window.api.data('route')) || [];
    this.flat = [];
    this.acts.forEach((a, ai) => a.zones.forEach((z, zi) => this.flat.push({ ...z, act: ai, zi })));
    const p = store.get('progress', {});
    this.cur = Math.min(p.cur || 0, Math.max(0, this.flat.length - 1));
    this.done = p.done || {};
    this.view = this.flat[this.cur]?.act || 0;
    $('#prevZone').onclick = () => this.step(-1);
    $('#nextZone').onclick = () => this.step(+1);
    this.render();
  },
  save() { store.set('progress', { cur: this.cur, done: this.done }); },
  norm(n) { return String(n).toLowerCase().replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s*—.*$/, '').replace(/^the\s+/, '').replace(/[^a-z0-9' ]/g, '').trim(); },
  // Called for each "You have entered X." line. Picks the next matching route stop.
  onZone(name, catchup) {
    const n = this.norm(name);
    const idx = this.flat.map((z, i) => (this.norm(z.name) === n ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) return; // hideout, maps, unknown zone → keep position
    if (idx.includes(this.cur)) return;
    let pick = idx.find((i) => i > this.cur && i <= this.cur + 8); // normal forward progress
    if (pick == null && catchup) pick = idx.find((i) => i > this.cur) ?? idx[idx.length - 1];
    if (pick == null) { // backtracking (e.g. going back to town): nearest earlier stop
      const back = idx.filter((i) => i < this.cur);
      pick = back.length ? back[back.length - 1] : idx.find((i) => i > this.cur);
    }
    if (pick == null) return;
    this.go(pick, true);
  },
  go(i, auto) {
    this.cur = Math.max(0, Math.min(this.flat.length - 1, i));
    this.view = this.flat[this.cur].act;
    this.sel = null;
    this.save(); this.render();
    if (auto) toast('▶ ' + this.flat[this.cur].name);
  },
  step(d) { this.go(this.cur + d); },
  zoneIsDone(gi) { const z = this.flat[gi]; return gi < this.cur || (z.tasks.length && z.tasks.every((t) => this.done[t.id])); },
  markup(s) {
    return esc(s).replace(/\{(npc|boss|loc|item):([^}]+)\}/g, (_m, k, v) => `<span class="${k}">${v}</span>`);
  },
  render() {
    const acts = this.acts;
    $('#actPills').innerHTML = acts.map((a, i) => `<button data-a="${i}" class="${i === this.view ? 'on' : ''}">${esc(a.label)}</button>`).join('');
    $$('#actPills button').forEach((b) => (b.onclick = () => { this.view = +b.dataset.a; this.sel = null; this.render(); }));
    this.drawMap();
    const showIdx = this.sel ?? (this.flat[this.cur].act === this.view ? this.cur : this.flat.findIndex((z) => z.act === this.view));
    this.showZone(showIdx);
  },
  drawMap() {
    const svg = $('#map');
    const zones = this.flat.map((z, gi) => ({ ...z, gi })).filter((z) => z.act === this.view);
    const W = 460, cols = 4, padX = 62, padY = 34, rowH = 74;
    const colW = (W - padX * 2) / (cols - 1);
    const rows = Math.ceil(zones.length / cols);
    const H = padY * 2 + (rows - 1) * rowH + 22;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    // serpentine layout: row 0 left→right, row 1 right→left, …
    const pos = zones.map((_, i) => {
      const r = Math.floor(i / cols), c = i % cols, cc = r % 2 ? cols - 1 - c : c;
      return { x: padX + cc * colW, y: padY + r * rowH };
    });
    let out = '';
    for (let i = 0; i < zones.length - 1; i++) {
      const a = pos[i], b = pos[i + 1];
      const d = a.y === b.y ? `M${a.x},${a.y} L${b.x},${b.y}` : `M${a.x},${a.y} C${a.x + (a.x > W / 2 ? 46 : -46)},${a.y} ${b.x + (b.x > W / 2 ? 46 : -46)},${b.y} ${b.x},${b.y}`;
      out += `<path class="edge ${zones[i + 1].gi <= this.cur ? 'done' : ''}" d="${d}"/>`;
    }
    zones.forEach((z, i) => {
      const { x, y } = pos[i], tags = z.tags || [];
      const town = tags.includes('town');
      const pw = this.zonePower(z);
      const cls = ['node', town ? 'town' : '', pw === 'perm' ? 'perm' : '', z.gi === this.cur ? 'cur' : '', this.zoneIsDone(z.gi) && z.gi !== this.cur ? 'done' : '', z.gi === this.sel ? 'sel' : ''].join(' ');
      const shape = town ? `<rect class="body" x="${x - 14}" y="${y - 14}" width="28" height="28" rx="6"/>` : `<circle class="body" cx="${x}" cy="${y}" r="15"/>`;
      const label = z.name.replace(/\s*\((.*?)\)/, ' ·$1').replace(/\s*—.*$/, '').replace(/^The /, '');
      const short = label.length > 17 ? label.slice(0, 16) + '…' : label;
      out += `<g class="${cls}" data-gi="${z.gi}">
        ${z.gi === this.cur ? `<circle class="pulse" cx="${x}" cy="${y}" r="15"/>` : ''}
        <circle class="ring" cx="${x}" cy="${y}" r="20"/>
        ${shape}
        <text class="num" x="${x}" y="${y}">${this.zoneIsDone(z.gi) && z.gi !== this.cur ? '✓' : i + 1}</text>
        ${tags.includes('waypoint') ? `<text class="wp" x="${x + 15}" y="${y - 13}">WP</text>` : ''}
        ${Guide.get(z.name)?.great ? `<text class="bolt" x="${x + 16}" y="${y + 9}">⚡</text>` : ''}
        ${pw === 'perm' ? `<text class="star" x="${x - 16}" y="${y - 12}">★</text>` : pw === 'loot' ? `<text class="loot" x="${x - 15}" y="${y - 12}">◆</text>` : ''}
        <text class="label" x="${x}" y="${y + 27}">${esc(short)}</text>
        <title>${esc(z.name)}${z.level ? ' — lvl ' + esc(z.level) : ''}</title>
      </g>`;
    });
    out += `<text class="legend" x="8" y="${H - 6}">★ permanent buff   ◆ free gem/item   ⚡ great EXP   WP waypoint   · click to preview</text>`;
    svg.innerHTML = out;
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
  // act header: total of all permanent buffs in the act
  actSummary(ai) {
    const sums = new Map(), other = [];
    for (const z of this.acts[ai].zones) for (const t of z.tasks) for (const r of t.rewards || []) {
      if (r.kind !== 'perm' || /\(alt\)/.test(r.text)) continue;
      const m = r.text.match(/^\+(\d+)(%?) (.+?)(?: \(.*\))?$/);
      if (m) { const k = m[2] + '|' + m[3]; sums.set(k, (sums.get(k) || 0) + +m[1]); } else if (!other.includes(r.text)) other.push(r.text);
    }
    const rank = (k) => (/Skill Points/.test(k) ? 0 : /Spirit/.test(k) ? 1 : /Life/.test(k) ? 2 : 3);
    const chips = [...sums].sort((a, b) => rank(a[0]) - rank(b[0])).map(([k, v]) => { const [pct, label] = k.split('|'); return `+${v}${pct} ${label}`; }).concat(other);
    return chips.length ? `<span class="lbl">Permanent in this act:</span>` + chips.map((c) => `<span class="perm">${esc(c)}</span>`).join('') : '';
  },
  // reward / area pictures (from poe2wiki.net, CC BY-NC 3.0), bundled in data/wiki
  picUrl(f) { return 'p4data://wiki/' + encodeURIComponent(f); },
  picHtml(img) { return `<span class="pic" data-f="${esc(img.file)}" data-cap="${esc(img.cap || '')}" data-src="${esc(img.page || '')}"><img src="${this.picUrl(img.file)}" alt="" loading="lazy"><em>${esc(img.cap || '')}</em></span>`; },
  showZone(gi) {
    const z = this.flat[gi]; if (!z) return;
    const isCur = gi === this.cur;
    $('#actSum').innerHTML = this.actSummary(z.act);
    $('#nowTitle').innerHTML = `${esc(z.name)}${z.level ? `<span class="lv">lvl ${esc(z.level)}</span>` : ''}${isCur ? '<span class="here">YOU ARE HERE</span>' : ''}`;
    const best = (t) => Math.min(...t.rewards.map((r) => this.KIND_ORDER[r.kind] ?? 9));
    const power = z.tasks.filter((t) => this.isPower(t)).sort((a, b) => best(a) - best(b));
    const route = z.tasks.filter((t) => !this.isPower(t));
    const li = (t) => `
      <li data-id="${esc(t.id)}" class="${t.optional ? 'opt' : ''} ${this.done[t.id] ? 'done' : ''}">
        ${t.rewards?.length ? `<span class="rw">${t.rewards.map((r) => `<span class="${esc(r.kind || '')}">${this.markup(r.text)}</span>`).join('')}</span>` : ''}
        <span class="t">${this.markup(t.text)}</span>
        ${t.img ? this.picHtml(t.img) : ''}
        ${(t.notesAfter || []).map((n) => `<span class="tn">💡 ${this.markup(n.text)}</span>`).join('')}
      </li>`;
    $('#tasks').innerHTML = power.map(li).join('') || '<li class="none">Nothing to pick up here — just pass through.</li>';
    $('#route').innerHTML = route.map(li).join('');
    $('#zoneNotes').innerHTML = (z.notes || []).map((n) => `<div class="note ${esc(n.type)}">${this.markup(n.text)}</div>`).join('');
    $('#routeN').textContent = `(${route.length})`;
    $('#zoneGuide').innerHTML = Guide.html(z.name, Xp.manual.char || Xp.char?.level);
    const box = $('#routeBox');
    box.classList.toggle('hidden', !route.length && !(z.notes || []).length);
    box.open = store.get('routeOpen', false);
    box.ontoggle = () => store.set('routeOpen', box.open);
    $$('#zonePic .pic, #tasks .pic').forEach((p) => (p.onclick = (e) => { e.stopPropagation(); openLightbox(p); }));
    $$('#tasks li[data-id], #route li[data-id]').forEach((el) => (el.onclick = (e) => {
      if (e.target.closest('a, .pic')) return;
      const id = el.dataset.id; this.done[id] = !this.done[id]; if (!this.done[id]) delete this.done[id];
      this.save(); el.classList.toggle('done', !!this.done[id]); this.drawMap();
    }));
    const nx = this.flat[gi + 1];
    $('#upNext').innerHTML = nx ? `Next: <b>${esc(nx.name)}</b>${nx.act !== z.act ? ' — ' + esc(this.acts[nx.act].label) : ''}${!isCur ? ' · <a href="#" id="setCur">set this as current</a>' : ''}` : 'Campaign complete — off to the Atlas! 🗺';
    const sc = $('#setCur'); if (sc) sc.onclick = (e) => { e.preventDefault(); this.go(gi); };
  },
  reset() { this.cur = 0; this.done = {}; this.view = 0; this.sel = null; this.save(); this.render(); }
};

// lightbox for reward pictures
function openLightbox(p) {
  const lb = $('#lightbox'); $('img', lb).src = $('img', p).src;
  $('.cap', lb).innerHTML = `${esc(p.dataset.cap)}<span>Image: <a href="#" data-u="https://www.poe2wiki.net/wiki/${esc(encodeURIComponent((p.dataset.src || '').replace(/ /g, '_')))}">poe2wiki.net</a> · CC BY-NC 3.0 · click to close</span>`;
  $('.cap a', lb).onclick = (e) => { e.preventDefault(); e.stopPropagation(); window.api.open(e.target.dataset.u); };
  lb.classList.remove('hidden');
}
$('#lightbox').onclick = () => $('#lightbox').classList.add('hidden');
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#lightbox').classList.add('hidden'); });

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
  },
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
    const vis = $('#tab-timer').classList.contains('on') || document.body.classList.contains('mini-timer');
    if (!vis) return;
    if (++this.n % 10 === 0) return this.render();
    const r = this.run; if (!r || r.end != null || r.pausedAt) return;
    const txt = this.fmt(this.el(Date.now()), false, true);
    $('#tTotal').textContent = txt; $('#mtTime').textContent = txt;
  },
  n: 0,
  render() {
    const r = this.run, now = Date.now(), total = this.el(now), paused = !!r?.pausedAt;
    $('#tTotal').textContent = this.fmt(total, false, true);
    $('#tTotal').className = paused ? 'paused' : r && r.end != null ? (this.pb && this.pb.total === r.end ? 'pb' : 'done') : r ? 'running' : '';
    $('#tState').textContent = !r ? 'Press ▶ Start when you begin your run'
      : r.end != null ? 'Finished' + (r.char ? ' · ' + r.char : '')
      : (paused ? '⏸ PAUSED · ' : '') + `Act ${Math.min(r.act, this.ACTS)}` + (r.char ? ' · ' + r.char : '');
    $('#tPause').textContent = !r || r.end != null ? '▶ Start' : paused ? '▶ Resume' : '⏸ Pause';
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
    $('#mtPlay').textContent = r && r.end == null && !paused ? '⏸' : '▶';
    const a = r ? (r.end != null ? Math.max(1, ...Object.keys(r.splits).map(Number)) : r.act) : 0, pbc = this.pb?.splits?.[a];
    $('#mtDelta').innerHTML = r && pbc != null ? `<span class="${total - pbc <= 0 ? 'ahead' : 'behind'}">${this.fmt(total - pbc, true)}</span>` : '';
    $('#miniTimer').classList.toggle('running', !!r && r.end == null && !paused);
    $('#miniTimer').classList.toggle('paused', paused);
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
  html(name, L) {
    const g = this.get(name); if (!g) return '';
    const st = this.status(g, L);
    const lvl = g.lvl ? `<b>Guide: be Lv ${g.lvl}</b>${L ? ` <span class="gs ${st}">${st === 'good' ? '✓ you are ' + L : st === 'warn' ? 'you are ' + L + ' — close' : 'you are ' + L + ' — level a bit first'}</span>` : ''}` : '';
    return `<div class="guide">${g.great ? '<span class="great">⚡ great EXP zone</span>' : ''}${lvl}${g.note ? `<div class="gn">${esc(g.note)}</div>` : ''}</div>`;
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
    this.render();
  },
  onLevel(d) { this.char = { name: d.name, level: d.level }; store.set('xp.char', this.char); this.manual.char = null; this.render(); if (Campaign.flat.length) Campaign.showZone(Campaign.sel ?? Campaign.cur); },
  onArea(d) { this.area = { level: d.level, id: d.id, name: '' }; this.manual.area = null; this.pendingName = true; store.set('xp.area', this.area); this.render(); },
  onZoneName(n, quiet) { if (this.area && this.pendingName) { this.area.name = n; this.pendingName = false; store.set('xp.area', this.area); this.render(); if (!quiet) this.warn(); } },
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
    const pill = $('#xpPill');
    if (!L || !A) { $('#xpPct').textContent = '—'; $('#xpCard').className = 'xpcard'; $('#xpVerdict').textContent = ''; pill.classList.add('hidden'); this.renderTables(L); return; }
    const m = this.mult(L, A), c = this.color(m), s = this.safe(L), diff = A - L;
    $('#xpPct').textContent = Math.round(m * 100) + '%';
    $('#xpCard').className = 'xpcard ' + c;
    $('#xpVerdict').textContent = (L > 65 ? '(rough estimate above level 65) ' : '') + (m >= 0.999
      ? (diff > 0 ? `${diff} above you — full XP, good spot` : diff < 0 ? `${-diff} below you — still full XP (${s + diff >= 1 ? s + diff + ' more and it drops' : 'at the edge'})` : 'same level — full XP')
      : (diff > 0 ? `${diff - s} level${diff - s > 1 ? 's' : ''} too high — survive it or level a bit first` : `${-diff - s} level${-diff - s > 1 ? 's' : ''} too low — move on to a higher area`));
    pill.textContent = 'XP ' + Math.round(m * 100) + '%'; pill.className = 'pill xp ' + c;
    $('#xpTab').classList.toggle('alert', m < 0.999);
    this.renderTables(L, A);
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
// list modes share one engine: groups of chips + presets ("Group|Label") + custom/exclude
const RX_LISTS = { vendor: { file: 'vendor', el: '#rxVendor', presets: 'Act presets' } };
const Regex = {
  mode: 'vendor', lists: {}, relics: [], sel: store.get('rxSel', { vendor: {}, relic: {} }),
  async init() {
    for (const [m, c] of Object.entries(RX_LISTS)) this.lists[m] = (await window.api.data(c.file)) || { groups: [], presets: {} };
    this.relics = (await window.api.data('relics')) || [];
    for (const m of Object.keys(RX_LISTS)) this.sel[m] = this.sel[m] || {};
    delete this.sel.sword;
    this.sel.relic = this.sel.relic || {};
    Object.keys(this.sel.vendor).forEach((k) => { if (k.startsWith('preset:')) delete this.sel.vendor[k]; }); // old format
    $$('#rxMode button').forEach((b) => (b.onclick = () => {
      this.mode = b.dataset.m; $$('#rxMode button').forEach((x) => x.classList.toggle('on', x === b));
      for (const [m, c] of Object.entries(RX_LISTS)) $(c.el).classList.toggle('hidden', this.mode !== m);
      $('#rxRelic').classList.toggle('hidden', this.mode !== 'relic');
      this.update();
    }));
    $('#rxCopy').onclick = async () => { const s = this.build(); if (!s) return; await window.api.copy(s); toast('Copied — paste into the in-game search (Ctrl+F)'); };
    $('#rxClear').onclick = () => { this.sel[this.mode] = {}; this.renderLists(); this.update(); };
    this.renderLists(); this.update();
  },
  renderList(m) {
    const V = this.lists[m], sv = this.sel[m], c = RX_LISTS[m];
    const active = this.activePreset(m);
    let h = `<div class="grp"><h4>${esc(c.presets)} <span class="muted">(click again to clear)</span></h4><div class="chips">${Object.keys(V.presets || {}).map((k) => `<span class="chip preset ${active === k ? 'on' : ''}" data-p="${esc(k)}" title="${esc(this.presetKeys(m, k).length)} buttons">${esc(k)}</span>`).join('')}</div></div>`;
    const bs = Build.current();
    if (bs && this.fromBuild(m).length) h = h.replace('</div></div>', `<span class="chip preset rxFromBuild ${this.isFromBuild(m) ? 'on' : ''}" title="Options that match the gear of ${esc(bs.label)} in the Build tab">★ My build: ${esc(bs.label)}</span></div></div>`);
    const inPreset = new Set(active ? this.presetKeys(m, active) : []);
    V.groups.forEach((g, gi) => {
      h += `<div class="grp"><h4>${esc(g.name)}${g.type === 'single' ? ' <span class="muted">(pick one)</span>' : ''}</h4><div class="chips">` +
        g.options.map((o, oi) => `<span class="chip ${sv[gi + ':' + oi] ? 'on' : ''} ${inPreset.has(gi + ':' + oi) ? 'inp' : ''}" data-k="${gi}:${oi}" data-single="${g.type === 'single' ? gi : ''}" title="${esc(o.re)}">${esc(o.label)}</span>`).join('') + '</div></div>';
    });
    h += `<div class="grp"><h4>Custom terms</h4><input class="rxCustom" placeholder="e.g. lacquered|ruby  (separate with |)" value="${esc(sv.custom || '')}"></div>`;
    h += `<div class="grp"><h4>Exclude</h4><input class="rxExcl" placeholder="e.g. quiver  → adds a !quiver filter" value="${esc(sv.excl || '')}"></div>`;
    const root = $(c.el); root.innerHTML = h;
    // presets replace the whole button selection (custom terms and exclusions stay)
    root.querySelectorAll('.chip.preset').forEach((ch) => (ch.onclick = () => {
      const name = ch.dataset.p, was = this.activePreset(m);
      Object.keys(sv).forEach((x) => { if (/^\d+:\d+$/.test(x)) delete sv[x]; });
      if (was !== name) this.presetKeys(m, name).forEach((k) => (sv[k] = true));
      this.renderList(m); this.update();
    }));
    const fb = root.querySelector('.rxFromBuild'); if (fb) fb.onclick = () => this.applyBuild(m, !this.isFromBuild(m));
    root.querySelectorAll('.chip[data-k]').forEach((ch) => (ch.onclick = () => {
      const k = ch.dataset.k, single = ch.dataset.single;
      if (single !== '' && single != null) Object.keys(sv).forEach((x) => { if (x.startsWith(single + ':') && x !== k) delete sv[x]; });
      sv[k] = !sv[k]; if (!sv[k]) delete sv[k];
      this.renderList(m); this.update();
    }));
    root.querySelector('.rxCustom').oninput = (e) => { sv.custom = e.target.value; this.update(); };
    root.querySelector('.rxExcl').oninput = (e) => { sv.excl = e.target.value; this.update(); };
  },
  renderLists() {
    for (const m of Object.keys(RX_LISTS)) this.renderList(m);
    const sr = this.sel.relic;
    let r = `<div class="muted small">Pick the relic mods you want. "Any of" highlights relics with at least one; "All of" needs every pick on the same relic.</div>
      <div class="seg" style="margin-top:6px"><button data-j="any" class="${sr._join !== 'all' ? 'on' : ''}">Any of</button><button data-j="all" class="${sr._join === 'all' ? 'on' : ''}">All of</button></div>`;
    for (const kind of ['prefix', 'suffix']) {
      r += `<div class="grp"><h4>${kind === 'prefix' ? 'Prefixes' : 'Suffixes'}</h4><div class="chips">` +
        this.relics.map((x, i) => (x.kind === kind ? `<span class="chip ${sr[i] ? 'on' : ''}" data-r="${i}" title="${esc(x.re)}">${esc(x.mod.replace(/#/g, 'x'))}<span class="sz">${x.sizes.map((z) => z[0]).join('/')}</span></span>` : '')).join('') + '</div></div>';
    }
    r += `<div class="muted small">S/M/L = small, medium, large relic.</div>`;
    $('#rxRelic').innerHTML = r;
    $$('#rxRelic .chip').forEach((c) => (c.onclick = () => { const i = c.dataset.r; sr[i] = !sr[i]; if (!sr[i]) delete sr[i]; c.classList.toggle('on', !!sr[i]); this.update(); }));
    $$('#rxRelic [data-j]').forEach((b) => (b.onclick = () => { sr._join = b.dataset.j; this.renderLists(); this.update(); }));
  },
  // options of list m whose regex matches the gear (mods and base names) of the build stage shown in the Build tab
  fromBuild(m) {
    const bs = Build.current(); if (!bs) return [];
    const lines = (bs.stage.inventory_slots || []).flatMap((it) => String(it.additional_text || '').split('\n').map((l) => l.replace(/^\d+\.\s*/, '').trim()).filter(Boolean));
    const out = [];
    this.lists[m].groups.forEach((g, gi) => {
      if (/^Named/.test(g.name)) return; // act-preset affix names, not item mods
      const hit = g.options.map((o, oi) => { let re; try { re = new RegExp(o.re, 'i'); } catch { return -1; } return lines.some((l) => re.test(l)) ? oi : -1; }).filter((i) => i >= 0);
      if (!hit.length) return;
      if (g.type === 'single') { out.push(gi + ':' + hit[0]); return; } // first option = most lenient
      const specific = hit.filter((oi) => !/^Any/.test(g.options[oi].label));
      (specific.length ? specific : hit).forEach((oi) => out.push(gi + ':' + oi));
    });
    return out;
  },
  isFromBuild(m) {
    const want = this.fromBuild(m).sort().join(','), cur = Object.keys(this.sel[m]).filter((k) => /^\d+:\d+$/.test(k) && this.sel[m][k]).sort().join(',');
    return !!want && want === cur;
  },
  applyBuild(m, on = true) {
    const sv = this.sel[m];
    Object.keys(sv).forEach((x) => { if (/^\d+:\d+$/.test(x)) delete sv[x]; });
    if (on) this.fromBuild(m).forEach((k) => (sv[k] = true));
    this.renderList(m); this.update();
  },
  // "Group|Label" entries of a preset → button keys "groupIndex:optionIndex"
  presetKeys(m, name) {
    const V = this.lists[m], out = [];
    for (const ref of V.presets?.[name] || []) {
      const [gn, label] = ref.split('|'), gi = V.groups.findIndex((g) => g.name === gn), oi = gi >= 0 ? V.groups[gi].options.findIndex((o) => o.label === label) : -1;
      if (oi >= 0) out.push(gi + ':' + oi);
    }
    return out;
  },
  // the preset whose buttons exactly match the current selection (if any)
  activePreset(m) {
    const cur = Object.keys(this.sel[m]).filter((k) => /^\d+:\d+$/.test(k) && this.sel[m][k]).sort().join(',');
    if (!cur) return null;
    return Object.keys(this.lists[m].presets || {}).find((n) => this.presetKeys(m, n).sort().join(',') === cur) || null;
  },
  build() {
    if (RX_LISTS[this.mode]) {
      const V = this.lists[this.mode], sv = this.sel[this.mode], parts = [];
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
    const sr = this.sel.relic, picks = this.relics.filter((_, i) => sr[i]).map((x) => x.re);
    if (!picks.length) return '';
    return sr._join === 'all' ? picks.map((p) => `"${p}"`).join(' ') : `"${picks.join('|')}"`;
  },
  update() {
    store.set('rxSel', this.sel);
    const out = this.build();
    $('#rxString').textContent = out || 'Pick options below…';
    const l = $('#rxLen'); l.textContent = out ? `${out.length} / 250 characters` : ''; l.classList.toggle('over', out.length > 250);
  }
};

// ═════════════════════════════════════════════════════════════════════════
// PRICES (poe.ninja)
// ═════════════════════════════════════════════════════════════════════════
const EXCHANGE_TYPES = ['Currency', 'Fragments', 'Abyss', 'UncutGems', 'LineageSupportGems', 'Essences', 'SoulCores', 'Idols', 'Runes', 'Ritual', 'Expedition', 'Delirium', 'Breach', 'Verisium'];
const STASH_TYPES = ['UniqueWeapons', 'UniqueArmours', 'UniqueAccessories', 'UniqueFlasks', 'UniqueCharms', 'UniqueJewels', 'UniqueSanctumRelics', 'UniqueTablets', 'PrecursorTablets'];
const PRETTY = { Abyss: 'Abyssal Bones', UncutGems: 'Uncut Gems', LineageSupportGems: 'Lineage Supports', SoulCores: 'Soul Cores', Ritual: 'Omens', Delirium: 'Liquid Emotions', Breach: 'Catalysts', UniqueSanctumRelics: 'Unique Relics', UniqueTablets: 'Unique Tablets', PrecursorTablets: 'Precursor Tablets' };
const pretty = (t) => PRETTY[t] || t.replace(/([a-z])([A-Z])/g, '$1 $2');
const Prices = {
  ready: false, rows: [], unit: '', unit2: '', rate2: 0, alt: store.get('palt', false), view: 'list', picks: [], cur: new Map(),
  async ensure() { if (this.ready) return; this.ready = true; await this.init(); },
  async init() {
    const pk = () => { $('#pcKey').textContent = (S.hotkeys?.priceCheck || 'not set').replace(/Control/g, 'Ctrl'); };
    pk(); this.pk = pk;
    $('#pcClip').onclick = async () => {
      const r = await window.api.priceClip();
      if (!r || !r.ok) toast(r && r.seen ? `Not an item on the clipboard: "${r.seen}…" — hover an item in the game, press Ctrl+C, then try again` : 'The clipboard is empty — hover an item in the game, press Ctrl+C, then try again', 6000);
    };
    $('#ptype').innerHTML = `<option value="ALL">All currency exchange</option><optgroup label="Currency exchange">${EXCHANGE_TYPES.map((t) => `<option value="ex:${t}">${pretty(t)}</option>`).join('')}</optgroup>
      <optgroup label="Items">${STASH_TYPES.map((t) => `<option value="st:${t}">${pretty(t)}</option>`).join('')}</optgroup>`;
    $('#ptype').value = store.get('ptype', 'ex:Currency');
    $('#ptype').onchange = () => { store.set('ptype', $('#ptype').value); this.picks = []; this.load(); };
    $('#league').onchange = () => { S.league = $('#league').value; window.api.setSettings({ league: S.league }); this.load(); };
    $('#psearch').oninput = () => this.draw();
    $('#pfull').onclick = () => window.api.openEconomy();
    $('#punit').onclick = () => { this.alt = !this.alt; store.set('palt', this.alt); this.draw(); };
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
  async fetchType(kind, t, league) {
    const base = kind === 'ex' ? '/exchange/current/overview' : '/stash/current/item/overview';
    const r = await window.api.ninja(`${base}?league=${encodeURIComponent(league)}&type=${encodeURIComponent(t)}`);
    if (!r.ok) throw new Error(r.error);
    // poe.ninja lists item names/icons in d.items (and the reference currencies in core.items)
    const d = r.data, core = d.core || {}, all = [...(core.items || []), ...(d.items || [])], names = new Map(all.map((i) => [i.id, i]));
    for (const it of all) if (it.image) this.icons.set(it.id, it.image);
    const dv = all.find((i) => i.id === 'divine' || /^divine orb$/i.test(i.name || ''));
    if (dv?.image && store.get('divineIcon', '') !== iconUrl(dv.image)) { store.set('divineIcon', iconUrl(dv.image)); setBubbleIcon(iconUrl(dv.image)); }
    if (core.primary) { this.unit = names.get(core.primary)?.name || core.primary; this.primaryId = core.primary; this.secondaryId = core.secondary; this.unit2 = core.secondary ? names.get(core.secondary)?.name || core.secondary : ''; this.rate2 = core.rates?.[core.secondary] || 0; }
    return { at: r.at, rows: (d.lines || []).map((l) => {
      const ci = names.get(l.id) || {}, sp = l.sparkline || l.sparkLine || {};
      return { id: l.id, name: l.name || ci.name || l.id, sub: l.baseType || pretty(t), icon: this.img(l.icon || ci.image), v: l.primaryValue ?? l.divineValue ?? 0,
        ch: sp.totalChange, spark: Array.isArray(sp.data) ? sp.data : [], n: l.listingCount, vol: l.volumePrimaryValue || 0, mvc: l.maxVolumeCurrency, mvr: l.maxVolumeRate };
    }) };
  },
  async load() {
    const league = $('#league').value, sel = $('#ptype').value;
    $('#pstatus').textContent = 'Loading…'; this.rows = [];
    try {
      const jobs = sel === 'ALL' ? EXCHANGE_TYPES.map((t) => ['ex', t]) : [sel.split(':')];
      let at = 0;
      for (const [k, t] of jobs) { const r = await this.fetchType(k, t, league); this.rows.push(...r.rows); at = Math.max(at, r.at || 0); }
      // base currencies (for cross-rate checks) — cached, so cheap
      try { const c = sel === 'ex:Currency' || sel === 'ALL' ? { rows: this.rows } : await this.fetchType('ex', 'Currency', league); this.cur = new Map(c.rows.map((x) => [x.id, x.v])); if (this.primaryId) this.cur.set(this.primaryId, 1); } catch {}
      this.rows.sort((a, b) => b.v - a.v);
      $('#pstatus').textContent = `${this.rows.length} entries · ${league} · updated ${at ? new Date(at).toLocaleTimeString() : 'now'} · data: poe.ninja`;
    } catch (e) { $('#pstatus').textContent = 'poe.ninja error: ' + e.message; }
    this.draw();
  },
  fmt(v) { if (v == null || !isFinite(v)) return '—'; if (v >= 100) return Math.round(v).toLocaleString(); if (v >= 1) return v.toFixed(2).replace(/\.?0+$/, ''); if (v >= 0.01) return v.toFixed(3).replace(/\.?0+$/, ''); return v.toPrecision(2); },
  // value in the unit currently shown (primary or secondary)
  val(v) { return this.alt && this.rate2 ? v * this.rate2 : v; },
  get uname() { return this.alt && this.rate2 ? this.unit2 : this.unit; },
  get uid() { return this.alt && this.rate2 ? this.secondaryId : this.primaryId; },
  // price + small currency picture (falls back to the unit's name)
  money(v) { const ic = this.icons.get(this.uid); return `${this.fmt(this.val(v))}${ic ? iconHtml(ic, this.uname, 'ui') : ` <span class="muted">${esc(this.uname || '')}</span>`}`; },
  spark(data) {
    const d = data.filter((x) => x != null); if (d.length < 2) return '';
    const mn = Math.min(...d), mx = Math.max(...d), w = 54, h = 14, k = mx - mn || 1;
    const pts = d.map((y, i) => `${((i / (d.length - 1)) * w).toFixed(1)},${(h - ((y - mn) / k) * h).toFixed(1)}`).join(' ');
    const up = d[d.length - 1] >= d[0];
    return `<svg class="spark" width="${w}" height="${h}"><polyline points="${pts}" fill="none" stroke="${up ? '#6cbf6a' : '#d2553f'}" stroke-width="1.4"/></svg>`;
  },
  filtered() { const q = $('#psearch').value.trim().toLowerCase(); return q ? this.rows.filter((r) => (r.name + ' ' + r.sub).toLowerCase().includes(q)) : this.rows; },
  draw() {
    const uic = this.icons.get(this.uid);
    $('#punit').innerHTML = '⇄ ' + (uic ? iconHtml(uic, this.uname, 'ui') : esc(this.uname || 'unit'));
    $('#punit').title = 'Prices in ' + (this.uname || '') + ' — click to switch';
    $('#ptable').classList.toggle('hidden', this.view !== 'list');
    $('#pheat').classList.toggle('hidden', this.view !== 'heat');
    $('#pflip').classList.toggle('hidden', this.view !== 'flip');
    this.drawCompare();
    if ($('#heatLegend')) $('#heatLegend').classList.toggle('hidden', this.view !== 'heat');
    if (this.view === 'heat') return this.drawHeat();
    if (this.view === 'flip') return this.drawFlip();
    const rows = this.filtered().slice(0, 250);
    $('#ptable tbody').innerHTML = rows.map((r) => `<tr data-id="${esc(r.id + '|' + r.name)}" class="${this.picks.some((p) => p.id === r.id && p.name === r.name) ? 'pick' : ''}">
      <td class="ic">${iconHtml(r.icon, r.name)}</td>
      <td>${esc(r.name)}<div class="muted small">${esc(r.sub)}${r.n ? ' · ' + r.n + ' listed' : ''}</div></td>
      <td class="v">${this.money(r.v)}${this.spark(r.spark)}</td>
      <td class="ch ${r.ch > 0 ? 'up' : r.ch < 0 ? 'down' : ''}">${r.ch != null ? (r.ch > 0 ? '+' : '') + Math.round(r.ch) + '%' : ''}</td>
    </tr>`).join('') || `<tr><td class="muted">${this.rows.length ? 'No match.' : ''}</td></tr>`;
    $$('#ptable tr[data-id]').forEach((tr) => (tr.onclick = () => this.pick(tr.dataset.id)));
  },
  pick(key) {
    const [id, ...n] = key.split('|'), name = n.join('|'), r = this.rows.find((x) => x.id === id && x.name === name); if (!r) return;
    const i = this.picks.findIndex((p) => p === r);
    if (i >= 0) this.picks.splice(i, 1); else { this.picks.push(r); if (this.picks.length > 2) this.picks.shift(); }
    this.draw();
  },
  drawCompare() {
    const el = $('#pcompare'), [a, b] = this.picks;
    if (!a) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    el.innerHTML = `<span class="x" title="clear">✕</span>` + (b
      ? `<div class="cmp">${iconHtml(a.icon, a.name)} 1 <b>${esc(a.name)}</b> = <b>${this.fmt(a.v / b.v)}</b> ${iconHtml(b.icon, b.name)} ${esc(b.name)}</div><span class="muted small">1 ${esc(b.name)} = ${this.fmt(b.v / a.v)} ${esc(a.name)}</span>`
      : `<div class="cmp">${iconHtml(a.icon, a.name)} <b>${esc(a.name)}</b> selected — click a second row to compare</div>`);
    $('.x', el).onclick = () => { this.picks = []; this.draw(); };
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
// CREATOR HUB (P4wnyhof)
// ═════════════════════════════════════════════════════════════════════════
// ═════════════════════════════════════════════════════════════════════════
// BUILD: local .build files, one per act, nothing online
// ═════════════════════════════════════════════════════════════════════════
// ═════════════════════════════════════════════════════════════════════════
// PASSIVE TREE (data/tree.json, made from Path of Building's tree data by tools/tree-from-pob.js)
// ═════════════════════════════════════════════════════════════════════════
const Tree = {
  data: null, byId: null, key: '', view: null, alloc: new Set(), fresh: new Set(), asc: '',
  R: { K: 80, N: 55, J: 55, C: 70, n: 32, A: 32 }, // node radius in tree units
  async load() {
    if (this.data) return true;
    const d = await window.api.data('tree'); if (!d) return false;
    this.data = d; this.byId = new Map(d.nodes.map((n) => [n.id, n])); this.byNum = new Map(d.nodes.map((n) => [n.i, n]));
    return true;
  },
  // "master-at-arms" → "Master at Arms"
  ascName(slug) { const k = String(slug || '').toLowerCase().replace(/[^a-z]/g, ''); return [...new Set(this.data.nodes.map((n) => n.a).filter(Boolean))].find((a) => a.toLowerCase().replace(/[^a-z]/g, '') === k) || ''; },
  visible(n) { return !n.a || n.a === this.asc; },
  async show(key, ascSlug, alloc, fresh) {
    const cv = $('#treeCv'); if (!cv) return;
    if (!(await this.load())) { cv.parentElement.innerHTML = '<div class="muted small">Tree data missing (data/tree.json).</div>'; return; }
    this.cv = cv; this.alloc = new Set(alloc); this.fresh = new Set(fresh); this.asc = this.ascName(ascSlug);
    if (key !== this.key) { this.key = key; this.view = null; }
    const ascNodes = alloc.map((id) => this.byId.get(id)).filter((n) => n && n.a);
    $('#treeAsc').innerHTML = ascNodes.length ? `<span class="muted small">${esc(this.asc || 'Ascendancy')}:</span> ` + ascNodes.map((n) => `<span class="${this.fresh.has(n.id) ? 'nw' : ''}" title="${esc(n.s.join('\n'))}">${esc(n.n)}</span>`).join('') : '';
    $('#treeFit').onclick = () => { this.view = null; this.draw(); };
    $('#treeBig').onclick = () => { cv.parentElement.classList.toggle('big'); this.view = null; this.draw(); };
    this.bind(); this.draw();
  },
  fit(w, h) {
    const pts = [...this.alloc].map((id) => this.byId.get(id)).filter((n) => n && !n.a);
    const use = pts.length ? pts : this.data.nodes.filter((n) => !n.a);
    const xs = use.map((n) => n.x), ys = use.map((n) => n.y), pad = 600;
    const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad;
    const s = Math.min(w / (x1 - x0), h / (y1 - y0));
    return { s, x: w / 2 - ((x0 + x1) / 2) * s, y: h / 2 - ((y0 + y1) / 2) * s };
  },
  draw() {
    const cv = this.cv; if (!cv || !cv.isConnected) return;
    const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return; // tab hidden: the ResizeObserver draws once it is shown
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    if (!this.view) this.view = this.fit(w, h);
    const { s, x: ox, y: oy } = this.view, c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    const X = (n) => ox + n.x * s, Y = (n) => oy + n.y * s;
    const col = (id) => (this.fresh.has(id) ? '#7fd18b' : this.alloc.has(id) ? '#d9a441' : null);
    c.lineWidth = Math.max(1, 18 * s);
    for (const pass of [0, 1]) { // dim links first, allocated on top
      for (const [a, b] of this.data.edges) {
        const A = this.byNum.get(a), B = this.byNum.get(b); if (!A || !B || !this.visible(A) || !this.visible(B)) continue;
        const on = this.alloc.has(A.id) && this.alloc.has(B.id); if (on !== !!pass) continue;
        c.strokeStyle = on ? (this.fresh.has(A.id) || this.fresh.has(B.id) ? '#7fd18b' : '#d9a441') : '#3a342a';
        c.beginPath(); c.moveTo(X(A), Y(A)); c.lineTo(X(B), Y(B)); c.stroke();
      }
    }
    for (const n of this.data.nodes) {
      if (!this.visible(n)) continue;
      const x = X(n), y = Y(n); if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue;
      const r = Math.max(n.k === 'K' || n.k === 'N' ? 2.5 : 1.5, this.R[n.k] * s), on = col(n.id);
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
      c.fillStyle = on || (n.k === 'K' || n.k === 'N' ? '#6b6150' : '#4a4436'); c.fill();
      if (on && (n.k === 'K' || n.k === 'N')) { c.lineWidth = Math.max(1, r / 3); c.strokeStyle = '#f3cf7a'; c.stroke(); c.lineWidth = Math.max(1, 18 * s); }
    }
  },
  nodeAt(px, py) {
    const { s, x: ox, y: oy } = this.view; let best = null, bd = 12 * 12;
    for (const n of this.data.nodes) {
      if (!this.visible(n)) continue;
      const dx = ox + n.x * s - px, dy = oy + n.y * s - py, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  },
  bind() {
    const cv = this.cv, tip = $('#treeTip'); let drag = null;
    this.ro = this.ro || new ResizeObserver(() => { if (this.fitNext) this.view = null; this.draw(); });
    this.ro.disconnect(); this.ro.observe(cv); this.fitNext = true;
    cv.onwheel = (e) => {
      e.preventDefault(); this.fitNext = false; const r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, v = this.view;
      const k = Math.exp(-e.deltaY * 0.0015), s = Math.min(0.6, Math.max(0.004, v.s * k)), f = s / v.s;
      this.view = { s, x: px - (px - v.x) * f, y: py - (py - v.y) * f }; this.draw();
    };
    cv.onpointerdown = (e) => { this.fitNext = false; drag = { x: e.clientX, y: e.clientY, v: { ...this.view } }; cv.setPointerCapture(e.pointerId); };
    cv.onpointerup = () => { drag = null; };
    cv.onpointerleave = () => tip.classList.add('hidden');
    cv.onpointermove = (e) => {
      if (drag) { this.view = { ...drag.v, x: drag.v.x + e.clientX - drag.x, y: drag.v.y + e.clientY - drag.y }; this.draw(); tip.classList.add('hidden'); return; }
      const r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, n = this.nodeAt(px, py);
      if (!n) { tip.classList.add('hidden'); return; }
      tip.innerHTML = `<b>${esc(n.n)}</b>${this.fresh.has(n.id) ? ' <span class="nw">new</span>' : this.alloc.has(n.id) ? ' <span class="al">allocated</span>' : ''}${n.s.map((x) => `<div>${esc(x)}</div>`).join('')}`;
      tip.classList.remove('hidden');
      tip.style.left = Math.min(px + 12, cv.clientWidth - tip.offsetWidth - 4) + 'px'; tip.style.top = Math.min(py + 12, cv.clientHeight - tip.offsetHeight - 4) + 'px';
    };
  }
};

const Build = {
  builds: [], dir: '', sel: store.get('build.sel', ''), stage: null,
  SLOTS: { Weapon1: 'Weapon', Weapon2: 'Weapon swap', Offhand1: 'Off-hand', Offhand2: 'Off-hand swap', Helm1: 'Helmet', BodyArmour1: 'Body', Gloves1: 'Gloves', Boots1: 'Boots', Amulet1: 'Amulet', Belt1: 'Belt', Ring1: 'Ring', Ring2: 'Ring 2' },
  async init() {
    $('#buildSel').onchange = () => { this.sel = $('#buildSel').value; store.set('build.sel', this.sel); this.stage = null; this.render(); };
    $('#buildPick').onclick = async () => { if (await window.api.buildsPick()) this.load(); };
    $('#buildOpen').onclick = () => window.api.buildsFolder();
    $('#buildTab').addEventListener('click', () => this.load()); // re-read the files each time the tab opens
    await this.load();
  },
  async load() {
    const r = await window.api.buildsList();
    this.builds = r.builds; this.dir = r.dir;
    if (!this.builds.some((b) => b.name === this.sel)) this.sel = this.builds[0]?.name || '';
    $('#buildSel').innerHTML = this.builds.map((b) => `<option ${b.name === this.sel ? 'selected' : ''}>${esc(b.name)}</option>`).join('');
    this.render();
  },
  // "Metadata/Items/Gems/SupportGemPersistenceTwo" → "Persistence II"
  gem(id) {
    const n = String(id).split('/').pop().replace(/^(Skill|Support)Gem/, ''), m = n.match(/^(.+?)(Two|Three)$/);
    return (m ? m[1] : n).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/ (Of|The|And|In|At|To) /g, (w) => w.toLowerCase()) + (m ? (m[2] === 'Two' ? ' II' : ' III') : '');
  },
  // the build and stage shown right now (used by the Regex tab)
  current() {
    const b = this.builds.find((x) => x.name === this.sel); if (!b) return null;
    const si = Math.min(this.stage ?? this.autoStage(b), b.stages.length - 1);
    return { build: b, stage: b.stages[si], label: this.label(b.stages[si]) };
  },
  label(s) { return String(s.name || s.file.replace(/\.build$/, '')).split(' - ')[0]; },
  // highest level any gear or gem of a stage starts at
  stageTop(s) { return Math.max(0, ...[...(s.inventory_slots || []), ...(s.skills || [])].map((x) => x.level_interval?.[0] || 0)); },
  // the later of: the stage named after your campaign act, the first stage that still has gear/gems for your level
  autoStage(b) {
    const n = (Campaign.acts[Campaign.flat[Campaign.cur]?.act]?.id || '').match(/^act(\d+)$/)?.[1];
    const byAct = n ? b.stages.findIndex((s) => new RegExp('^Act ' + n + '\\b', 'i').test(this.label(s))) : -1;
    const lvl = Xp.char?.level || 0;
    let byLvl = lvl ? b.stages.findIndex((s) => this.stageTop(s) >= lvl) : -1;
    if (lvl && byLvl < 0) byLvl = b.stages.length - 1;
    const i = Math.max(byAct, byLvl);
    return i >= 0 ? i : b.stages.length - 1;
  },
  // sums of the common gear mods of a stage: what your gear should add up to
  totals(s) {
    const T = { Life: 0, Mana: 0, 'Energy Shield': 0, Fire: 0, Cold: 0, Lightning: 0, Chaos: 0, Str: 0, Dex: 0, Int: 0, 'Move speed': 0 };
    const rules = [
      [/^\+(\d+) to maximum Life$/i, ['Life']], [/^\+(\d+) to maximum Mana$/i, ['Mana']], [/^\+(\d+) to maximum Energy Shield$/i, ['Energy Shield']],
      [/^\+(\d+)% to Fire Resistance$/i, ['Fire']], [/^\+(\d+)% to Cold Resistance$/i, ['Cold']], [/^\+(\d+)% to Lightning Resistance$/i, ['Lightning']],
      [/^\+(\d+)% to Chaos Resistance$/i, ['Chaos']], [/^\+(\d+)% to all Elemental Resistances$/i, ['Fire', 'Cold', 'Lightning']],
      [/^\+(\d+) to Strength$/i, ['Str']], [/^\+(\d+) to Dexterity$/i, ['Dex']], [/^\+(\d+) to Intelligence$/i, ['Int']],
      [/^\+(\d+) to all Attributes$/i, ['Str', 'Dex', 'Int']], [/^\+(\d+) to Strength and Dexterity$/i, ['Str', 'Dex']],
      [/^\+(\d+) to Strength and Intelligence$/i, ['Str', 'Int']], [/^\+(\d+) to Dexterity and Intelligence$/i, ['Dex', 'Int']],
      [/^(\d+)% increased Movement Speed$/i, ['Move speed']]
    ];
    for (const it of s.inventory_slots || []) for (const raw of String(it.additional_text || '').split('\n').slice(1)) {
      const l = raw.replace(/^\d+\.\s*/, '').trim();
      for (const [re, keys] of rules) { const m = l.match(re); if (m) { keys.forEach((k) => (T[k] += +m[1])); break; } }
    }
    return Object.entries(T).filter(([, v]) => v);
  },
  // level-up toast: gems and gear of the current stage that start at a level you just reached
  onLevel(prev, lvl) {
    const cur = this.current(); if (!cur || !prev || lvl <= prev) return;
    const hit = (li) => li && li[0] > prev && li[0] <= lvl;
    const gems = (cur.stage.skills || []).filter((k) => hit(k.level_interval)).map((k) => this.gem(k.id) + ((k.support_skills || []).length ? ' (' + k.support_skills.map((g) => this.gem(g.id)).join(', ') + ')' : ''));
    const gear = (cur.stage.inventory_slots || []).filter((it) => hit(it.level_interval)).map((it) => (this.SLOTS[it.inventory_id] || it.inventory_id) + ': ' + String(it.additional_text || '').split('\n')[0]);
    if (gems.length || gear.length) toast(`Level ${lvl} (${cur.label}): ` + [...gems, ...gear].join(' · '), 12000);
  },
  render() {
    if (!this.dir) return;
    const b = this.builds.find((x) => x.name === this.sel);
    if (!b) { $('#buildStages').innerHTML = ''; $('#buildBody').innerHTML = `<div class="muted small">No .build files in <code>${esc(this.dir)}</code>. Put each build in its own folder there (one .build file per act), or pick another folder with 📁.</div>`; return; }
    const auto = this.autoStage(b), si = Math.min(this.stage ?? auto, b.stages.length - 1), s = b.stages[si], prev = b.stages[si - 1];
    $('#buildStages').innerHTML = b.stages.map((x, i) => `<button data-i="${i}" class="${i === si ? 'on' : ''}" title="${i === auto ? 'Your current act' : ''}">${esc(this.label(x))}${i === auto ? ' ●' : ''}</button>`).join('');
    $$('#buildStages button').forEach((x) => { x.onclick = () => { this.stage = +x.dataset.i; this.render(); }; });
    const lvl = Xp.char?.level || 0;
    const later = (li) => !!(lvl && li && lvl < li[0]);
    const when = (li) => (li && li[0] > 1 ? `<span class="btg ${later(li) ? 'soon' : ''}">lvl ${li[0]}${li[1] && li[1] < 100 ? '–' + li[1] : '+'}</span>` : '');
    const ids = (st) => [...new Set((st?.passives || []).map((p) => p.id))]; // attribute passives are listed twice
    const passives = ids(s), prevIds = new Set(ids(prev)), fresh = prev ? passives.filter((p) => !prevIds.has(p)).length : passives.length;
    const tot = this.totals(s);
    const upcoming = [...(s.skills || []).map((k) => [k.level_interval?.[0], this.gem(k.id)]), ...(s.inventory_slots || []).map((it) => [it.level_interval?.[0], String(it.additional_text || '').split('\n')[0]])].filter(([l]) => lvl && l > lvl);
    const nl = upcoming.length ? Math.min(...upcoming.map(([l]) => l)) : 0, next = nl ? { lvl: nl, what: upcoming.filter(([l]) => l === nl).map(([, w]) => w) } : null;
    const asc = String(s.ascendancy || '').replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    const skills = (s.skills || []).map((k) => `<div class="bskill ${later(k.level_interval) ? 'later' : ''}"><b>${esc(this.gem(k.id))}</b> ${when(k.level_interval)}
      <div class="sup">${(k.support_skills || []).map((g) => `<span>${esc(this.gem(g.id))}</span>`).join('')}</div></div>`).join('');
    const gear = (s.inventory_slots || []).map((it) => {
      const [base, ...mods] = String(it.additional_text || '').split('\n');
      return `<details class="bitem ${later(it.level_interval) ? 'later' : ''}"><summary><span class="muted">${esc(this.SLOTS[it.inventory_id] || it.inventory_id)}</span> <b>${esc(base)}</b> ${when(it.level_interval)}</summary>
        <ul>${mods.filter(Boolean).map((m) => `<li>${esc(m.replace(/^\d+\.\s*/, ''))}</li>`).join('')}</ul></details>`;
    }).join('');
    $('#buildBody').innerHTML = `<div class="row"><button id="buildRx" class="primary" title="Pick the vendor regex options that match this stage's gear">Vendor regex for ${esc(this.label(s))}</button></div><div class="muted small">${esc(asc)}${lvl ? ` · you are level ${lvl}` : ''} · ${passives.length} passive points${prev ? ` (+${fresh} since ${esc(this.label(prev))})` : ''}</div>
      ${tot.length ? `<h3>Gear totals</h3><div class="btot">${tot.map(([k, v]) => `<span><b>${/^(Fire|Cold|Lightning|Chaos|Move speed)$/.test(k) ? v + '%' : '+' + v}</b> ${esc(k)}</span>`).join('')}</div>` : ''}
      ${next ? `<div class="bnext">Next at <b>level ${next.lvl}</b>: ${esc(next.what.join(' · '))}</div>` : ''}
      <h3>Passive tree</h3><div class="btree"><canvas id="treeCv"></canvas><div id="treeTip" class="btip hidden"></div></div>
      <div class="row small btreebar"><span><i class="dot al"></i>allocated <i class="dot nw"></i>new${prev ? ' since ' + esc(this.label(prev)) : ''}</span><span><button id="treeFit">Fit</button><button id="treeBig" title="Bigger view">⤢</button></span></div>
      <div id="treeAsc" class="sup"></div>
      <h3>Skills</h3>${skills || '<div class="muted small">None</div>'}<h3>Gear</h3>${gear || '<div class="muted small">None</div>'}`;
    $('#buildRx').onclick = () => {
      Regex.applyBuild('vendor');
      $('#tabs [data-tab="regex"]').click(); if (Regex.mode !== 'vendor') $('#rxMode [data-m="vendor"]')?.click();
      toast('Vendor regex set from ' + this.label(s));
    };
    if (Object.keys(Regex.lists).length) Regex.renderLists(); // keep the Regex tab's "My build" chips on this stage
    Tree.show(b.name + '|' + si, s.ascendancy, passives, prev ? passives.filter((p) => !prevIds.has(p)) : []);
  }
};

const Hub = {
  videos: [], seen: store.get('seenVideos', []),
  async init() {
    $('#poeOnly').checked = store.get('poeOnly', true);
    $('#poeOnly').onchange = () => { store.set('poeOnly', $('#poeOnly').checked); this.drawVideos(); };
    $('#supportBtn').onclick = () => S.links?.support && window.api.open(S.links.support);
    $('#hubTab').addEventListener('click', () => { this.markSeen(); });
    await Promise.all([this.loadVideos(), this.loadBuilds()]);
    setInterval(() => this.loadVideos(), 30 * 60 * 1000);
    this.applySupport();
  },
  applySupport() { $('#supportCard').classList.toggle('hidden', !S.links?.support); },
  async loadVideos() {
    const id = S.creator?.youtubeChannelId; if (!id) return;
    const r = await window.api.web('https://www.youtube.com/feeds/videos.xml?channel_id=' + encodeURIComponent(id));
    if (!r.ok) { $('#videos').innerHTML = `<div class="muted small">Couldn't load videos (${esc(r.error)}). <a href="#" id="ytFallback">Open the channel</a></div>`; $('#ytFallback').onclick = (e) => { e.preventDefault(); window.api.open(S.links.youtube); }; return; }
    this.videos = this.parseFeed(r.text);
    this.drawVideos();
  },
  parseFeed(xml) {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    return [...doc.getElementsByTagName('entry')].map((e) => {
      const g = (tag) => e.getElementsByTagName(tag)[0];
      return { id: g('yt:videoId')?.textContent, title: g('title')?.textContent || '', date: g('published')?.textContent, url: g('link')?.getAttribute('href'), thumb: g('media:thumbnail')?.getAttribute('url') };
    }).filter((v) => v.id);
  },
  drawVideos() {
    const poe = $('#poeOnly').checked;
    const list = this.videos.filter((v) => !poe || /po?e ?2|path of exile/i.test(v.title)).slice(0, 8);
    $('#videos').innerHTML = list.map((v) => `<div class="vid ${this.seen.includes(v.id) ? '' : 'new'}" data-u="${esc(v.url || 'https://www.youtube.com/watch?v=' + v.id)}">
      <img src="${esc(v.thumb || `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`)}" alt="" loading="lazy">
      <div><div class="t">${esc(v.title)}</div><div class="muted small">${v.date ? new Date(v.date).toLocaleDateString() : ''}</div></div></div>`).join('')
      || '<div class="muted small">No matching videos yet.</div>';
    $$('#videos .vid').forEach((d) => (d.onclick = () => window.api.open(d.dataset.u)));
    // surface the newest PoE video on the campaign tab, once, unobtrusively
    const latest = this.videos.find((v) => /po?e ?2|path of exile/i.test(v.title));
    const fl = $('#featLine');
    if (latest && fl) { fl.innerHTML = `▶ New from P4wnyhof: <a href="#">${esc(latest.title)}</a>`; fl.classList.remove('hidden'); $('a', fl).onclick = (e) => { e.preventDefault(); window.api.open(latest.url); }; }
  },
  markSeen() { this.seen = [...new Set([...this.seen, ...this.videos.map((v) => v.id)])].slice(-60); store.set('seenVideos', this.seen); },
  async loadBuilds() {
    let data = null;
    if (S.creator?.buildsFeed) { const r = await window.api.web(S.creator.buildsFeed, 30 * 60 * 1000); if (r.ok) { try { data = JSON.parse(r.text); } catch {} } }
    if (!data) data = await window.api.data('builds');
    const b = data?.builds || [];
    $('#builds').innerHTML = b.map((x) => `<div class="build" data-u="${esc(x.url || data.profile)}">
      <div><b>${esc(x.title)}</b><div class="muted small">${esc([x.class, x.patch && 'Patch ' + x.patch].filter(Boolean).join(' · '))}</div></div>
      <div>${(x.tags || []).map((t) => `<span class="tg">${esc(t)}</span>`).join('')}</div></div>`).join('')
      + `<div class="build" data-u="${esc(S.links?.builds || data?.profile || '')}"><span>All my builds on Mobalytics</span><span>→</span></div>`;
    // builds open in the in-app Mobalytics window; Ctrl+click opens the normal browser instead
    $$('#builds .build').forEach((d) => (d.onclick = (e) => d.dataset.u && (e.ctrlKey ? window.api.open(d.dataset.u) : window.api.openBuild(d.dataset.u))));
  }

};

// ═════════════════════════════════════════════════════════════════════════
// SETTINGS, HEADER, FOOTER
// ═════════════════════════════════════════════════════════════════════════
function applyLinks() {
  const L = S.links || {};
  const set = (id, u) => { const a = $(id); a.classList.toggle('hidden', !u); a.onclick = (e) => { e.preventDefault(); window.api.open(u); }; };
  set('#fTwitch', L.twitch); set('#fYoutube', L.youtube); set('#fSupport', L.support);
}
async function initSettings() {
  S = await window.api.getSettings();
  $('#ver').textContent = 'v' + S.version;
  $('#logPath').value = S.logPath || '';
  $('#opacity').value = S.opacity || 0.94;
  $('#ninjaBase').value = S.ninjaBase || '';
  $('#lnTwitch').value = S.links?.twitch || ''; $('#lnYoutube').value = S.links?.youtube || ''; $('#lnSupport').value = S.links?.support || ''; $('#lnBuilds').value = S.links?.builds || ''; $('#buildsFeed').value = S.creator?.buildsFeed || '';
  Hotkeys.init();
  applyLinks();
  $('#logAuto').onclick = async () => { const p = await window.api.autodetectLog(); if (p) { $('#logPath').value = p; toast('Found: ' + p); } else toast('Not found — use Browse…'); };
  $('#logPick').onclick = async () => { const p = await window.api.pickLog(); if (p) $('#logPath').value = p; };
  $('#logApply').onclick = async () => showLog(await window.api.startLog($('#logPath').value.trim()));
  $('#opacity').oninput = (e) => window.api.setSettings({ opacity: +e.target.value });
  $('#resetProgress').onclick = () => { Campaign.reset(); toast('Campaign progress reset'); };
  $('#openData').onclick = () => window.api.openDataFolder();
  $('#saveSettings').onclick = async () => {
    S.links = { twitch: $('#lnTwitch').value.trim(), youtube: $('#lnYoutube').value.trim(), support: $('#lnSupport').value.trim(), builds: $('#lnBuilds').value.trim() };
    S.creator = { ...S.creator, buildsFeed: $('#buildsFeed').value.trim() };
    S.ninjaBase = $('#ninjaBase').value.trim() || 'https://poe.ninja/poe2/api/economy';
    await window.api.setSettings({ links: S.links, ninjaBase: S.ninjaBase, creator: S.creator });
    applyLinks(); Hub.applySupport(); Hub.loadBuilds(); toast('Saved');
  };
  $$('a[data-url]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); window.api.open(a.dataset.url); }));
}
// hotkey editor: click a box and press a combination; it's turned into an Electron accelerator
const Hotkeys = {
  LABELS: [['priceCheck', 'Price check (hover an item)'], ['timerPause', 'Timer: start / pause / resume'], ['timerFinish', 'Timer: stop (finish run)'], ['timerSplit', 'Timer: split (next act)'], ['timerReset', 'Timer: reset'], ['toggle', 'Show / hide overlay'], ['clickThrough', 'Click-through on/off'], ['prev', 'Campaign: previous stop'], ['next', 'Campaign: next stop'], ['economy', 'Economy tracker']],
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
    $('#hkList').innerHTML = this.LABELS.map(([k, label]) => `<span>${esc(label)}</span><input readonly data-k="${k}" value="${esc(h[k] || '')}" placeholder="— none —"><b class="hs" data-k="${k}"></b>`).join('');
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

// ── "update available" button (checks the latest GitHub release) ──
const Update = {
  info: null,
  init() {
    window.api.onUpdate((u) => this.set(u));
    window.api.updateGet().then((u) => this.set(u));
    $('#btnUpd').onclick = () => this.open();
    $('#updX').onclick = () => $('#updBox').classList.add('hidden');
    $('#updDl').onclick = () => { window.api.updateDownload(); toast('Download started in your browser'); $('#updBox').classList.add('hidden'); };
    $('#updPage').onclick = () => window.api.updatePage();
    $('#updSkip').onclick = () => { if (this.info) window.api.updateSkip(this.info.version); $('#updBox').classList.add('hidden'); $('#btnUpd').classList.add('hidden'); };
    $('#verInfo').textContent = 'Version ' + (S.version || '');
    $('#updCheck').onclick = async () => {
      $('#updCheck').disabled = true; const r = await window.api.updateCheck(); $('#updCheck').disabled = false;
      if (!r.ok) toast('Could not check for updates: ' + r.error, 4000);
      else if (r.update) { this.set({ ...r.update, skipped: false }); this.open(); }
      else toast('✓ You have the latest version (' + r.current + ')');
    };
  },
  set(u) {
    this.info = u || null;
    const b = $('#btnUpd');
    if (!u || u.skipped) { b.classList.add('hidden'); return; }
    b.textContent = '⬆ ' + u.version; b.title = `Version ${u.version} is available (you have ${u.current}) — click for details`;
    b.classList.remove('hidden'); sendHotRect(); // keep it clickable in click-through mode
    if (!this.told) { this.told = true; toast(`Update ${u.version} available — click ⬆ at the top`, 5000); }
  },
  open() {
    const u = this.info; if (!u) return;
    $('#updTitle').textContent = `Version ${u.version} is available`;
    $('#updSub').textContent = `You have ${u.current}` + (u.size ? ` · download ${Math.round(u.size / 1048576)} MB` : '');
    $('#updNotes').textContent = (u.notes || '').replace(/\*\*/g, '').replace(/`/g, '').trim() || u.name || '';
    $('#updBox').classList.remove('hidden');
  }
};

function showLog(st) {
  if (st?.switchedFrom && !showLog.told) { showLog.told = true; toast('Using the game log PoE2 writes to now: ' + st.path, 6000); }
  Xp.logOk = !!st?.ok; Xp.render();
  $('#logState').textContent = st?.ok ? '● Watching Client.txt — zones update automatically' : '○ ' + (st?.error || 'Client.txt not connected') + ' (Settings ⚙)';
  if (st?.ok && st.path) $('#logPath').value = st.path;
}
let ct = false;
// Hot zone: tell the main process where the header buttons are, so they stay clickable in click-through mode.
function sendHotRect() {
  const r = $('#bar .ctrl').getBoundingClientRect(), pad = 6;
  window.api.setHotRect({ x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 });
}
window.addEventListener('resize', sendHotRect);
$('#btnCT').onclick = () => window.api.setClickThrough(!ct);
$('#btnHide').onclick = () => window.api.hide();
// timer view when a run is going (running or paused) from any tab, or when collapsing from the timer tab
$('#btnMin').onclick = () => { const timer = !!(Timer.run && Timer.run.end == null) || $('#tab-timer').classList.contains('on'); if (!timer) ensureDivineIcon(); window.api.collapse(true, timer ? 'timer' : 'orb'); };
// collapsed icon = the game's Divine Orb picture (loaded from the image server, remembered); gold diamond as fallback
function setBubbleIcon(url) {
  const b = $('#bubble span'); if (!b) return;
  b.innerHTML = url ? `<img src="${esc(iconUrl(url))}" alt="Divine Orb" draggable="false">` : '◆';
  $('#bubble').classList.toggle('orb', !!url);
}
let divineFetching = false;
async function ensureDivineIcon() {
  if (store.get('divineIcon', '') || divineFetching) return;
  divineFetching = true;
  try {
    let league = S.league;
    if (!league) { const r = await window.api.ninja('/leagues'); const d = r.ok ? r.data : []; const l = (Array.isArray(d) ? d : d.leagues || [])[0]; league = l?.id || l?.name || 'Standard'; }
    await Prices.fetchType('ex', 'Currency', league); // also fills the price cache
  } catch {} finally { divineFetching = false; }
}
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

// ── boot ──────────────────────────────────────────────────────────────────
(async function boot() {
  await initSettings();
  await Guide.init();
  await Campaign.init();
  await Regex.init();
  Xp.init();
  await Timer.init();
  Hub.init();
  await Build.init();
  window.api.onZone((d) => { Campaign.onZone(d.zone, d.catchup); Xp.onZoneName(d.zone, d.catchup); Build.render(); });
  window.api.onArea((d) => { Xp.onArea(d); Timer.onEvent(d); });
  // replay the last level/area/zone from the log in case they arrived before the listeners above existed
  const cu = await window.api.logCatchup();
  if (cu?.status) showLog(cu.status);
  if (cu) {
    if (cu.level) Xp.onLevel(cu.level);
    if (cu.area) Xp.onArea(cu.area);
    if (cu.zone) { Campaign.onZone(cu.zone.zone, true); Xp.onZoneName(cu.zone.zone, true); }
  }
  window.api.onLevel((d) => { const prev = Xp.char?.level; Xp.onLevel(d); Build.onLevel(prev, d.level); Build.render(); Timer.onEvent({ lvlName: d.name, level: d.level, time: null }); });
  window.api.onLogStatus(showLog);
  window.api.onRouteStep((d) => Campaign.step(d));
  window.api.onClickThrough((on) => { ct = on; sendHotRect(); $('#btnCT').classList.toggle('on', on); document.body.classList.toggle('ct', on); toast(on ? 'Click-through ON — click ⇱ again or press Ctrl+Shift+X to turn off' : 'Click-through OFF'); });
  window.api.onToast((m) => toast(m, 4000));
  Update.init();
  const applyCollapsed = (c) => { document.body.classList.toggle('collapsed', !!c?.on); document.body.classList.toggle('mini-timer', !!c?.on && c.kind === 'timer'); Timer.tick(); };
  window.api.onCollapsed(applyCollapsed);
  window.api.onOrbPinned((on) => { orbPinned = on; $$('.mini').forEach((m) => m.classList.toggle('pinned', on)); bubble.title = on ? 'Click to open · right-click to unpin' : 'Click to open · drag to move · right-click to pin'; });
  setBubbleIcon(store.get('divineIcon', ''));
  applyCollapsed(await window.api.isCollapsed()); // in case we started collapsed
  setTimeout(ensureDivineIcon, 4000); // fetch once in the background, after startup
})();
