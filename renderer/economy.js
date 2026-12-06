// PoE2 economy tracker window — poe.ninja-style overview built on poe.ninja's public economy API.
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

const EXCHANGE = ['Currency', 'Fragments', 'Abyss', 'UncutGems', 'LineageSupportGems', 'Essences', 'SoulCores', 'Idols', 'Runes', 'Ritual', 'Expedition', 'Delirium', 'Breach', 'Verisium'];
const ITEMS = ['UniqueWeapons', 'UniqueArmours', 'UniqueAccessories', 'UniqueFlasks', 'UniqueCharms', 'UniqueJewels', 'UniqueSanctumRelics', 'UniqueTablets', 'PrecursorTablets'];
const PRETTY = { Abyss: 'Abyssal Bones', UncutGems: 'Uncut Gems', LineageSupportGems: 'Lineage Supports', SoulCores: 'Soul Cores', Ritual: 'Omens', Delirium: 'Liquid Emotions', Breach: 'Catalysts', UniqueSanctumRelics: 'Unique Relics', UniqueTablets: 'Unique Tablets', PrecursorTablets: 'Precursor Tablets' };
const pretty = (t) => PRETTY[t] || t.replace(/([a-z])([A-Z])/g, '$1 $2');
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

  const ph = document.createElement('span'); ph.className = 'ph ' + (img.className || ''); ph.textContent = initials(img.dataset.name); img.replaceWith(ph);
}, true);
const kebab = (t) => t.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();

const E = {
  S: {}, league: '', leagueName: '', cat: store.get('eco.cat', 'ex:Currency'), unit: store.get('eco.unit', ''), q: '',
  sort: store.get('eco.sort', { key: 'value', dir: -1 }), rows: [], meta: {}, cur: new Map(), primaryId: '', counts: {},
  watch: store.get('eco.watch', []), sel: null, pinned: false, lastAt: 0,

  async init() {
    this.S = await window.api.getSettings();
    const L = this.S.links || {};
    const link = (id, u) => { const a = $(id); a.classList.toggle('hidden', !u); a.onclick = (e) => { e.preventDefault(); window.api.open(u); }; };
    link('#ftw', L.twitch); link('#fyt', L.youtube); link('#fsup', L.support);
    $$('a[data-url]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); window.api.open(a.dataset.url); }));
    $('#q').oninput = () => { this.q = $('#q').value.trim().toLowerCase(); this.draw(); };
    $('#unit').onchange = () => { this.unit = $('#unit').value; store.set('eco.unit', this.unit); this.draw(); this.drawDetail(); };
    $('#league').onchange = () => { this.setLeague($('#league').value); this.loadAll(); };
    $('#refresh').onclick = () => this.loadAll();
    $('#pin').onclick = async () => { this.pinned = await window.api.pin(!this.pinned); $('#pin').classList.toggle('on', this.pinned); };
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); $('#q').focus(); $('#q').select(); }
      if (e.key === 'Escape') { this.sel = null; this.drawDetail(); this.draw(); }
    });
    this.drawSide();
    await this.loadLeagues();
    await this.loadAll();
    setInterval(() => this.loadAll(true), 15 * 60 * 1000);
  },

  setLeague(id) {
    this.league = id; this.leagueName = $('#league').selectedOptions[0]?.textContent || id;
    window.api.setSettings({ league: id }); this.counts = {};
  },
  async loadLeagues() {
    const r = await window.api.ninja('/leagues');
    let ls = [];
    if (r.ok) { const d = r.data; ls = (Array.isArray(d) ? d : d.leagues || d.economyLeagues || []).map((l) => ({ id: l.id || l.name || l, name: l.name || l.displayName || l.id || l })); }
    if (!ls.length) ls = [{ id: 'Standard', name: 'Standard' }];
    $('#league').innerHTML = ls.map((l) => `<option value="${esc(l.id)}">${esc(l.name)}</option>`).join('');
    $('#league').value = ls.some((l) => l.id === this.S.league) ? this.S.league : ls[0].id;
    this.setLeague($('#league').value);
  },

  img(u) { return iconUrl(u); },
  // Fetch one category and normalise it. Exchange categories have trade volume; item categories have listing counts.
  async fetchType(kind, t) {
    const base = kind === 'ex' ? '/exchange/current/overview' : '/stash/current/item/overview';
    const r = await window.api.ninja(`${base}?league=${encodeURIComponent(this.league)}&type=${encodeURIComponent(t)}`);
    if (!r.ok) throw new Error(r.error);
    const d = r.data, core = d.core || {}, items = new Map([...(core.items || []), ...(d.items || [])].map((i) => [i.id, i]));
    const meta = core.primary ? { primary: core.primary, secondary: core.secondary, rates: core.rates || {}, items } : null;
    const rows = (d.lines || []).map((l) => {
      const ci = items.get(l.id) || {}, sp = l.sparkline || l.sparkLine || {};
      return { key: kind + ':' + t + ':' + (l.detailsId || l.id || l.name), kind, type: t, id: l.id, detailsId: l.detailsId || ci.detailsId, name: l.name || ci.name || l.id,
        sub: [l.baseType, l.variant, l.corrupted ? 'Corrupted' : ''].filter(Boolean).join(' · '), icon: this.img(l.icon || ci.image),
        v: l.primaryValue ?? 0, ch: sp.totalChange, spark: Array.isArray(sp.data) ? sp.data : [], vol: l.volumePrimaryValue, listed: l.listingCount, lvl: l.levelRequired,
        mvc: l.maxVolumeCurrency, mvr: l.maxVolumeRate };
    });
    return { rows, meta, at: r.at };
  },
  async loadAll(quiet) {
    if (!quiet) $('#catMeta').textContent = 'Loading…';
    try {
      // currency first: it gives us the unit choices, their icons and values
      const c = await this.fetchType('ex', 'Currency');
      this.curRows = c.rows; this.cur = new Map(c.rows.map((x) => [x.id, x]));
      if (c.meta) { this.meta = c.meta; this.primaryId = c.meta.primary; }
      this.counts['ex:Currency'] = c.rows.length;
      this.buildUnits();
      await this.loadCat();
    } catch (e) { $('#catMeta').textContent = 'poe.ninja error: ' + e.message; }
  },
  async loadCat() {
    if (this.cat === 'watch') {
      const need = [...new Set(this.watch.map((w) => w.split(':').slice(0, 2).join(':')))];
      const all = [];
      for (const k of need) { try { const [kind, t] = k.split(':'); all.push(...(k === 'ex:Currency' ? this.curRows : (await this.fetchType(kind, t)).rows)); } catch {} }
      this.rows = all.filter((r) => this.watch.includes(r.key));
    } else {
      const [kind, t] = this.cat.split(':');
      const r = kind === 'ex' && t === 'Currency' ? { rows: this.curRows } : await this.fetchType(kind, t);
      this.rows = r.rows; this.counts[this.cat] = r.rows.length;
    }
    this.lastAt = Date.now();
    $('#updated').textContent = 'Updated ' + new Date(this.lastAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    this.drawSide(); this.draw(); this.drawDetail();
  },

  // ── units ("Show in") ────────────────────────────────────────────────────
  buildUnits() {
    const pref = [this.primaryId, this.meta.secondary, 'divine', 'exalted', 'chaos'];
    const ids = [...new Set(pref.filter((id) => id && (this.cur.has(id) || id === this.primaryId)))];
    const name = (id) => this.cur.get(id)?.name || this.meta.items?.get(id)?.name || id;
    $('#unit').innerHTML = ids.map((id) => `<option value="${esc(id)}">${esc(name(id))}</option>`).join('');
    if (!ids.includes(this.unit)) this.unit = this.primaryId || ids[0] || '';
    $('#unit').value = this.unit;
  },
  unitVal(id = this.unit) { if (!id || id === this.primaryId) return 1; const r = this.cur.get(id); return r && r.v > 0 ? r.v : (this.meta.rates?.[id] ? 1 / this.meta.rates[id] : 1); },
  unitIcon(id = this.unit) { return this.cur.get(id)?.icon || this.img(this.meta.items?.get(id)?.image) || ''; },
  unitName(id = this.unit) { return this.cur.get(id)?.name || this.meta.items?.get(id)?.name || id || ''; },
  inUnit(v, id) { return v / this.unitVal(id); },
  fmt(v) {
    if (v == null || !isFinite(v)) return '—';
    const a = Math.abs(v);
    if (a >= 10000) return (v / 1000).toFixed(a >= 100000 ? 0 : 1) + 'k';
    if (a >= 100) return Math.round(v).toLocaleString();
    if (a >= 10) return v.toFixed(1).replace(/\.0$/, '');
    if (a >= 1) return v.toFixed(2).replace(/\.?0+$/, '');
    if (a >= 0.01) return v.toFixed(3).replace(/\.?0+$/, '');
    return v ? v.toPrecision(2) : '0';
  },
  valCell(v, id) {
    const ic = this.unitIcon(id);
    return `<span class="val">${this.fmt(this.inUnit(v, id))}${ic ? iconHtml(ic, this.unitName(id), 'ui') : `<span class="u">${esc(this.unitName(id))}</span>`}</span>`;
  },
  spark(data, w = 110, h = 26, full) {
    const d = data.filter((x) => x != null && isFinite(x)); if (d.length < 2) return '<span class="muted">—</span>';
    const mn = Math.min(...d), mx = Math.max(...d), k = mx - mn || 1, pad = full ? 18 : 2;
    const X = (i) => pad + (i / (d.length - 1)) * (w - pad * 2), Y = (y) => (full ? 8 : 2) + (1 - (y - mn) / k) * (h - (full ? 26 : 4));
    const pts = d.map((y, i) => `${X(i).toFixed(1)},${Y(y).toFixed(1)}`).join(' ');
    const col = d[d.length - 1] >= d[0] ? '#5fc46b' : '#e0604b';
    let extra = '';
    if (full) {
      extra = `<polygon points="${X(0)},${h - 18} ${pts} ${X(d.length - 1)},${h - 18}" fill="${col}" opacity=".12"/>` +
        d.map((y, i) => `<circle cx="${X(i)}" cy="${Y(y)}" r="2.5" fill="${col}"/>`).join('') +
        `<text x="${pad}" y="${h - 4}" fill="#8f8573" font-size="10">7 days ago</text><text x="${w - pad}" y="${h - 4}" fill="#8f8573" font-size="10" text-anchor="end">now</text>`;
    }
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${extra}<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="${full ? 2 : 1.6}"/></svg>`;
  },
  chg(ch) { return ch == null ? '<b class="muted">—</b>' : `<b class="${ch > 0 ? 'up' : ch < 0 ? 'down' : ''}">${ch > 0 ? '+' : ''}${Math.round(ch)}%</b>`; },

  // ── sidebar ──────────────────────────────────────────────────────────────
  drawSide() {
    const item = (k, label) => `<div class="cat ${this.cat === k ? 'on' : ''}" data-k="${k}"><span>${esc(label)}</span><span class="ct">${this.counts[k] ?? ''}</span></div>`;
    this.counts.watch = this.watch.length || '';
    $('#side').innerHTML = `<h4>My lists</h4>${item('watch', '★ Watchlist')}
      <h4>Currency Exchange</h4>${EXCHANGE.map((t) => item('ex:' + t, pretty(t))).join('')}
      <h4>Items</h4>${ITEMS.map((t) => item('st:' + t, pretty(t))).join('')}`;
    $$('#side .cat').forEach((c) => (c.onclick = () => { this.cat = c.dataset.k; store.set('eco.cat', this.cat); this.sel = null; $('#catMeta').textContent = 'Loading…'; this.drawSide(); this.loadCat().catch((e) => ($('#catMeta').textContent = 'poe.ninja error: ' + e.message)); }));
  },

  // ── table ────────────────────────────────────────────────────────────────
  cols() {
    const isItems = this.cat.startsWith('st:');
    return [
      { key: 'star', label: '', cls: '' },
      { key: 'name', label: 'Name', cls: '' },
      { key: 'value', label: 'Value', cls: 'r' },
      { key: 'ch', label: 'Last 7 days', cls: 'r' },
      isItems ? { key: 'listed', label: 'Listed', cls: 'r' } : { key: 'vol', label: 'Volume', cls: 'r' },
      isItems ? { key: 'lvl', label: 'Level', cls: 'r' } : { key: 'pair', label: 'Mostly traded vs', cls: 'r c-pair' }
    ];
  },
  sorted() {
    const { key, dir } = this.sort;
    const get = { name: (r) => r.name.toLowerCase(), value: (r) => r.v, ch: (r) => r.ch ?? -1e9, vol: (r) => r.vol ?? -1, listed: (r) => r.listed ?? -1, lvl: (r) => r.lvl ?? -1, pair: (r) => r.mvc || '' }[key] || ((r) => r.v);
    const rows = this.q ? this.rows.filter((r) => (r.name + ' ' + r.sub).toLowerCase().includes(this.q)) : [...this.rows];
    return rows.sort((a, b) => { const x = get(a), y = get(b); return (x < y ? -1 : x > y ? 1 : 0) * dir; });
  },
  draw() {
    const title = this.cat === 'watch' ? 'Watchlist' : pretty(this.cat.split(':')[1]);
    $('#catTitle').textContent = title;
    const cols = this.cols();
    $('#thead').innerHTML = cols.map((c) => `<th class="${c.cls} ${this.sort.key === c.key ? 'sorted' + (this.sort.dir > 0 ? ' asc' : '') : ''}" data-k="${c.key}">${esc(c.label)}</th>`).join('');
    $$('#thead th').forEach((th) => (th.onclick = () => {
      const k = th.dataset.k; if (k === 'star') return;
      this.sort = this.sort.key === k ? { key: k, dir: -this.sort.dir } : { key: k, dir: k === 'name' ? 1 : -1 };
      store.set('eco.sort', this.sort); this.draw();
    }));
    const rows = this.sorted();
    $('#catMeta').textContent = `${rows.length} items · ${this.leagueName} · values in ${this.unitName()}`;
    $('#tbl tbody').innerHTML = rows.slice(0, 600).map((r) => {
      const watched = this.watch.includes(r.key);
      const pair = r.mvc ? (() => { const p = this.cur.get(r.mvc); return `<span class="pair">${iconHtml(p?.icon, p?.name || r.mvc, 'ui')}${esc(p?.name || r.mvc)}</span>`; })() : '<span class="muted">—</span>';
      return `<tr data-key="${esc(r.key)}" class="${this.sel === r.key ? 'sel' : ''}">
        <td class="star ${watched ? 'on' : ''}" title="${watched ? 'Remove from' : 'Add to'} watchlist">${watched ? '★' : '☆'}</td>
        <td><div class="nm">${iconHtml(r.icon, r.name)}<div>${esc(r.name)}${r.sub ? `<small>${esc(r.sub)}</small>` : this.cat === 'watch' ? `<small>${esc(pretty(r.type))}</small>` : ''}</div></div></td>
        <td class="r">${this.valCell(r.v)}</td>
        <td class="r"><span class="chg">${this.spark(r.spark)}${this.chg(r.ch)}</span></td>
        ${r.kind === 'st' ? `<td class="r">${r.listed ?? '—'}</td><td class="r">${r.lvl ?? '—'}</td>`
          : `<td class="r">${r.vol != null ? this.valCell(r.vol) : '—'}</td><td class="r c-pair">${pair}</td>`}
      </tr>`;
    }).join('');
    const empty = $('#empty');
    empty.classList.toggle('hidden', rows.length > 0);
    empty.textContent = this.cat === 'watch' && !this.watch.length ? 'Click ☆ next to any item to add it to your watchlist.' : this.rows.length ? 'No match.' : '';
    $$('#tbl tbody tr').forEach((tr) => (tr.onclick = (e) => {
      const key = tr.dataset.key;
      if (e.target.closest('.star')) { this.toggleWatch(key); return; }
      this.sel = this.sel === key ? null : key; this.draw(); this.drawDetail();
    }));
  },
  toggleWatch(key) {
    const i = this.watch.indexOf(key); if (i >= 0) this.watch.splice(i, 1); else this.watch.push(key);
    store.set('eco.watch', this.watch);
    if (this.cat === 'watch') this.rows = this.rows.filter((r) => this.watch.includes(r.key));
    this.drawSide(); this.draw(); this.drawDetail();
  },

  // ── detail panel ─────────────────────────────────────────────────────────
  ninjaUrl(r) {
    const slug = String(this.leagueName || this.league).toLowerCase().replace(/[^a-z0-9]/g, '');
    return `https://poe.ninja/poe2/economy/${slug}/${kebab(r.type)}${r.detailsId ? '/' + encodeURIComponent(r.detailsId) : ''}`;
  },
  drawDetail() {
    const el = $('#detail'), r = this.rows.find((x) => x.key === this.sel);
    $('#body').classList.toggle('dopen', !!r);
    if (!r) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    const units = [...new Set([this.primaryId, this.meta.secondary, 'chaos'].filter((id) => id && (this.cur.has(id) || id === this.primaryId)))];
    const p = r.mvc ? this.cur.get(r.mvc) : null;
    const inv = this.inUnit(r.v) > 0 ? 1 / this.inUnit(r.v) : null;
    const watched = this.watch.includes(r.key);
    el.innerHTML = `<span class="x" title="Close (Esc)">✕</span>
      <div class="hd">${iconHtml(r.icon, r.name, 'dh')}<div><h2>${esc(r.name)}</h2><div class="muted">${esc(r.sub || pretty(r.type))}</div></div></div>
      <div class="big">${this.fmt(this.inUnit(r.v))}${this.unitIcon() ? iconHtml(this.unitIcon(), this.unitName(), 'bu') : ''} <span class="muted" style="font-size:13px;font-weight:400">${esc(this.unitName())}</span></div>
      <div class="chart">${this.spark(r.spark, 304, 120, true)}</div>
      <dl>
        <dt>7-day change</dt><dd>${this.chg(r.ch)}</dd>
        ${r.vol != null ? `<dt>Volume</dt><dd>${this.fmt(this.inUnit(r.vol))} ${esc(this.unitName())}</dd>` : ''}
        ${r.listed != null ? `<dt>Listed</dt><dd>${r.listed}</dd>` : ''}
        ${r.lvl != null ? `<dt>Required level</dt><dd>${r.lvl}</dd>` : ''}
        ${p ? `<dt>Mostly traded vs</dt><dd>${esc(p.name)}</dd><dt>≈ in ${esc(p.name)}</dt><dd>${this.fmt(r.v / (p.v || 1))}</dd>` : ''}
      </dl>
      <div class="conv">${units.map((u) => `<div><span>in ${esc(this.unitName(u))}</span><b>${this.fmt(this.inUnit(r.v, u))} ${this.unitIcon(u) ? iconHtml(this.unitIcon(u), this.unitName(u), 'ui') : ''}</b></div>`).join('')}
        ${inv && inv >= 1 ? `<div><span>per 1 ${esc(this.unitName())}</span><b>${this.fmt(inv)}×</b></div>` : ''}</div>
      <div class="actions"><button id="dWatch">${watched ? '★ Watching' : '☆ Watch'}</button><button id="dNinja">poe.ninja ↗</button></div>
      <div class="muted" style="font-size:11px;margin-top:10px">Values are poe.ninja averages and refresh about hourly. Check the in-game exchange before big trades.</div>`;
    $('.x', el).onclick = () => { this.sel = null; this.drawDetail(); this.draw(); };
    $('#dWatch').onclick = () => this.toggleWatch(r.key);
    $('#dNinja').onclick = () => window.api.open(this.ninjaUrl(r));
  }
};
E.init();
