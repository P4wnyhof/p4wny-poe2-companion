// Price check popup: parse the copied item, let the user tune filters, ask the trade site.
'use strict';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function iconUrl(u) {
  if (!u) return ''; if (u.startsWith('p4icon:') || u.startsWith('data:')) return u;
  const full = /^https?:/.test(u) ? u : 'https://web.poecdn.com' + (u.startsWith('/') ? '' : '/') + u;
  return 'p4icon://i/?u=' + encodeURIComponent(full);
}
const EXCHANGE_TYPES = ['Currency', 'Fragments', 'Abyss', 'UncutGems', 'LineageSupportGems', 'Essences', 'SoulCores', 'Idols', 'Runes', 'Ritual', 'Expedition', 'Delirium', 'Breach', 'Verisium', 'Forgemarks'];
const UNIQUE_TYPES = { weapon: 'UniqueWeapons', armour: 'UniqueArmours', accessory: 'UniqueAccessories', flask: 'UniqueFlasks', jewel: 'UniqueJewels', sanctum: 'UniqueSanctumRelics', map: 'UniqueTablets' };

const PC = {
  S: {}, idx: null, stats: null, item: null, filters: [], unmatched: [], opts: {}, last: null, seq: 0, cache: new Map(), soonT: null,
  cur: null, // { byName: Map(name → value in primary unit), primary, secondary, rate2, icons: Map(tradeId → {text, img}) }

  async init() {
    this.S = await window.api.getSettings();
    $('#close').onclick = () => this.close();
    $('#pin').onclick = () => this.pin(!$('#pin').classList.contains('on'));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.close();
      if (e.key === 'Enter' && !e.target.closest('button')) this.search(true);
    });
    $('#go').onclick = () => this.search(true);
    $('#site').onclick = () => this.last?.url && window.api.priceSite(this.last.url);
    $('#bell').onclick = () => { $('#alertBox').classList.toggle('hidden'); $('#alMsg').textContent = ''; $('#alMsg').classList.remove('err'); };
    $('#alNo').onclick = () => $('#alertBox').classList.add('hidden');
    $('#alGo').onclick = () => this.addAlert();
    window.api.onPriceItem((p) => this.load(p));
    const p = await window.api.pricePending(); if (p) this.load(p);
    this.loadCurrency(); // in the background
  },

  // 📌: while pinned, clicking elsewhere (the game, say) does not close the window. Closing it, or Esc, unpins it
  pin(on) {
    $('#pin').classList.toggle('on', on);
    $('#pin').title = on ? 'Pinned: stays open when you click elsewhere. Click to unpin' : 'Keep this window open when you click elsewhere';
    window.api.pricePin(on);
  },
  close() { this.pin(false); window.api.priceHide(); },

  // A magic item is copied as "Lazuli Ring of the Goliath": the trade site only knows the base, "Lazuli Ring". Find the
  // longest known base inside the name (the trade site's own item list)
  async fixMagicBase(it) {
    if (it.rarity !== 'Magic' || !it.base) return;
    if (!this.baseNames) {
      const r = await window.api.priceData('items');
      if (!r.ok) return;
      this.baseNames = new Set();
      for (const g of r.data.result || []) if (['accessory', 'armour', 'weapon', 'flask', 'jewel'].includes(g.id)) for (const e of g.entries || []) if (e.type) this.baseNames.add(e.type);
    }
    if (this.baseNames.has(it.base)) return;
    const padded = ' ' + it.base + ' ';
    let best = '';
    for (const b of this.baseNames) if (b.length > best.length && padded.includes(' ' + b + ' ')) best = b;
    if (best) { it.magicName = it.base; it.base = best; }
  },

  async ensureStats() {
    if (this.idx) return true;
    const r = await window.api.priceData('stats');
    if (!r.ok) { this.status('Could not load the trade stat list: ' + r.error, true); return false; }
    this.stats = r.data; this.idx = ItemParse.buildIndex(r.data); return true;
  },

  // the trade site’s own category for the item: its list of categories says which ones exist, so a class the app only guesses
  // at ("Tower Shields") is matched to the site’s name for it, and a category the site does not have is never sent (that found nothing)
  async fixCategory(it) {
    if (!it.cls) return;
    if (!this.cats) {
      const r = await window.api.priceData('filters').catch(() => null), g = r && r.ok && (r.data.result || []).find((x) => x.id === 'type_filters');
      const f = g && (g.filters || []).find((x) => x.id === 'category');
      this.cats = ((f && f.option && f.option.options) || []).filter((o) => o.id && o.text);
    }
    if (!this.cats.length) return;
    const sing = (x) => String(x).toLowerCase().replace(/ies$/, 'y').replace(/s$/, '').trim();
    const o = this.cats.find((c) => sing(c.text) === sing(it.cls)) || this.cats.find((c) => it.category && c.id === it.category) || this.cats.find((c) => it.base && sing(it.base).endsWith(' ' + sing(c.text)));
    if (o) it.category = o.id; else if (it.category) it.catBad = true; // keep it for the mod matching, but do not send it
  },

  async load(p) {
    const seq = ++this.seq;
    const it = ItemParse.parse(p.text);
    this.item = it; this.last = null; this.ninjaMain = false; this.ninjaV = null; this.S = await window.api.getSettings();
    $('#list').innerHTML = ''; $('#total').textContent = ''; $('#worth').classList.add('hidden'); $('#site').disabled = true; $('#ninja').textContent = '';
    if (!it) { this.status('That was not an item.', true); return; }
    $('#iname').textContent = it.name || it.base; $('#iname').className = it.rarity;
    const D = ItemParse.dps(it);
    $('#ibase').textContent = [it.name ? it.base : '', it.rarity, D ? `${D.total} DPS` : '', it.ilvl ? 'ilvl ' + it.ilvl : '', it.gemLevel ? 'level ' + it.gemLevel : '', it.corrupted ? 'Corrupted' : ''].filter(Boolean).join(' · ');
    $('#icon').innerHTML = '';
    this.gemCard(it);
    this.status('Reading the item…');
    if (!(await this.ensureStats()) || seq !== this.seq) return;
    await this.fixCategory(it); if (seq !== this.seq) return;
    await this.fixMagicBase(it); if (seq !== this.seq) return;
    const f = ItemParse.filters(it, this.idx, this.stats);
    this.filters = f.filters; this.unmatched = f.unmatched;
    const gear = /^(armour|accessory|weapon|jewel|flask)/.test(it.category);
    this.opts = { useBase: !gear || it.rarity === 'Normal' || it.rarity === 'Magic', useIlvl: false, corrupted: it.rarity === 'Unique' ? it.corrupted : null };
    this.drawFilters();
    $('#league').textContent = await window.api.priceLeague();
    this.ninjaPrice(it);
    if (it.cls === 'Skill Gems' || it.cls === 'Meta Gems') { this.status('Skill gems are rarely traded — press Search to check prices anyway.'); return; }
    if (it.unidentified && it.rarity !== 'Unique') { this.status('Unidentified rare/magic items can only be priced by base. Searching the base…'); }
    this.searchSoon();
  },

  // skill / support gems: one click to what players link with them on poe.ninja
  gemCard(it) {
    const box = $('#gem'), skill = it.cls === 'Skill Gems' || it.cls === 'Support Gems' || it.cls === 'Meta Gems' || /^gem/.test(it.category) ? (it.name || it.base) : '';
    if (!skill || /^uncut /i.test(skill)) { box.classList.add('hidden'); return; }
    const support = it.cls === 'Support Gems' || /support/.test(it.category);
    $('#gemLbl').textContent = support ? 'Who uses this support' : 'What the community links with it';
    $('#gemTxt').innerHTML = support
      ? `See the builds on poe.ninja that use <b>${esc(skill)}</b> and which skills they put it on.`
      : `See the support gems players link with <b>${esc(skill)}</b> most often, from the builds on poe.ninja (${esc(this.S.league || 'current league')}).`;
    $('#gemBtn').textContent = support ? '🔗 Show builds using it on poe.ninja' : '🔗 Show popular supports on poe.ninja';
    $('#gemBtn').onclick = () => window.api.priceNinjaBuilds(skill);
    box.classList.remove('hidden');
  },

  drawFilters() {
    const it = this.item, o = this.opts, gear = /^(armour|accessory|weapon|jewel|flask)/.test(it.category);
    const opt = (k, label, on) => `<label><input type="checkbox" data-o="${k}" ${on ? 'checked' : ''}> ${esc(label)}</label>`;
    $('#opts').innerHTML = [
      gear && it.base && it.rarity !== 'Unique' ? opt('useBase', 'Base: ' + it.base, o.useBase) : '',
      gear && it.ilvl && it.rarity !== 'Unique' ? opt('useIlvl', 'Item level ≥ ' + it.ilvl, o.useIlvl) : '',
      it.rarity === 'Unique' ? opt('corrupted', it.corrupted ? 'Only corrupted' : 'Only not corrupted', o.corrupted != null) : '',
      // the rarity to search for; by default the item's own
      gear ? `<label>Rarity <select data-r="1">${[['', 'Same as item' + (it.rarity ? ' (' + it.rarity + ')' : '')], ['any', 'Any'], ['normal', 'Normal'], ['magic', 'Magic'], ['rare', 'Rare'], ['unique', 'Unique'], ['nonunique', 'Not unique']]
        .map(([v, t]) => `<option value="${v}" ${(o.rarity || '') === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>` : ''
    ].join('');
    $('#opts').querySelectorAll('input').forEach((c) => (c.onchange = () => {
      const k = c.dataset.o;
      if (k === 'corrupted') o.corrupted = c.checked ? it.corrupted : null; else o[k] = c.checked;
    }));
    $('#opts').querySelectorAll('select[data-r]').forEach((s) => (s.onchange = () => { o.rarity = s.value; }));
    $('#mods').innerHTML = this.filters.length ? this.filters.map((f, i) => `
      <div class="mod ${f.on ? '' : 'off'}" data-i="${i}">
        <input type="checkbox" ${f.on ? 'checked' : ''}>
        <span class="t">${esc(f.text)}${f.tag !== 'explicit' ? `<span class="tag">${esc(f.tag)}</span>` : ''}</span>
        ${f.value != null ? `<input type="number" step="any" value="${f.min ?? ''}" placeholder="min" title="Minimum value">` : '<span></span>'}
      </div>`).join('') : gear ? '<div class="muted small">No mods to filter by.</div>' : '';
    $('#mods').querySelectorAll('.mod').forEach((row) => {
      const f = this.filters[+row.dataset.i], cb = row.querySelector('input[type=checkbox]'), num = row.querySelector('input[type=number]');
      const set = (on) => { f.on = on; cb.checked = on; row.classList.toggle('off', !on); };
      cb.onchange = () => set(cb.checked);
      row.querySelector('.t').onclick = () => set(!f.on);
      if (num) num.oninput = () => { f.min = num.value === '' ? null : +num.value; if (!f.on) set(true); };
    });
    $('#unmatched').textContent = this.unmatched.length ? `Not searchable: ${this.unmatched.join(' · ')}` : '';
  },

  // 🔔: save this search (item + the ticked mods) as an alert; the main app checks it in the background
  async addAlert() {
    if (!this.item) return;
    const msg = $('#alMsg'), set = (t, err) => { msg.textContent = t; msg.classList.toggle('err', !!err); };
    $('#alGo').disabled = true; set('Saving…');
    const q = ItemParse.query(this.item, this.filters, this.opts), icon = this.last?.listings?.find((l) => l.icon)?.icon || '';
    const r = await window.api.alertAdd({ name: this.item.name || this.item.base || 'Item', icon, query: q, league: this.last?.league || '', max: parseFloat($('#alMax').value) || 0, option: $('#alCur').value });
    $('#alGo').disabled = false;
    if (!r.ok) return set(r.error, true);
    set('Alert started — you will get a notification when a new one is listed. Manage alerts in the app: Market → Alerts.');
  },

  // A search when an item arrives starts a moment later, so checking several items quickly sends one search, for the last.
  // The same search again within 3 minutes shows the earlier answer. Pressing Search always asks again.
  searchSoon() {
    clearTimeout(this.soonT); const seq = this.seq;
    this.status('Reading the item…');
    this.soonT = setTimeout(() => { if (seq === this.seq) this.search(false); }, 700);
  },
  async search(force) {
    if (!this.item) return;
    const seq = this.seq, q = ItemParse.query(this.item, this.filters, this.opts);
    this.looked = this.filters.filter((f) => f.on).map((f) => ({ text: f.text, tag: f.tag, equip: f.equip })); // what this search asked for, to mark in the hover cards
    $('#go').disabled = true; this.status('Asking the trade site…');
    const key = JSON.stringify(q), hit = this.cache.get(key);
    const r = !force && hit && Date.now() - hit.at < 180e3 ? hit.r : await window.api.priceSearch(q);
    if (r.ok && r !== hit?.r) { this.cache.set(key, { r, at: Date.now() }); if (this.cache.size > 20) this.cache.delete(this.cache.keys().next().value); }
    $('#go').disabled = false;
    if (seq !== this.seq) return;
    if (!r.ok) { this.status(r.error + (r.limited ? '' : ''), true); if (r.limited) this.retryIn(r.limited); return; }
    this.last = r; $('#site').disabled = false;
    $('#total').textContent = `${r.total} listed · ${r.league}`;
    if (r.listings[0]?.icon && !$('#icon').innerHTML) $('#icon').innerHTML = `<img src="${esc(iconUrl(r.listings[0].icon))}" alt="">`;
    if (!r.total) { this.status('Nothing listed with these filters — untick a few mods or lower the minimums and search again.'); if (!$('#ninja').textContent) $('#worth').classList.add('hidden'); return; }
    this.status('');
    await this.curReady;
    $('#list').innerHTML = r.listings.map((l, i) => `
      <div class="l" data-i="${i}">
        <span class="px">${this.priceHtml(l.price)}</span>
        <span class="nm">${l.online ? '<span class="dot" title="Seller online"></span>' : ''}${esc(l.name || l.base || '')}${l.dps ? ` <span class="muted small">${l.dps} dps</span>` : ''}${l.level ? ` <span class="muted small">lvl ${esc(String(l.level).replace(/\D.*$/, ''))}${l.quality ? ' · ' + esc(l.quality) : ''}</span>` : l.ilvl ? ` <span class="muted small">ilvl ${l.ilvl}</span>` : ''}</span>
        <span class="age">${esc(this.age(l.indexed))}</span>
      </div>`).join('');
    this.hoverCards(r.listings);
    this.estimate(r.listings);
    this.markFixers();
  },

  // Hovering a listing shows the item as the game would (icon, name, stats and mods, the seller and the price), with yours
  // next to it to compare
  hoverCards(listings) {
    const tip = $('#tip'), list = $('#list'), me = this.item;
    // the mods this search asked for: same wording with the numbers left out (also "reduced" for "increased"), or any
    // single resistance when the search was for total elemental resistance
    const looked = this.looked || [], tpl = (m) => m.toLowerCase().replace(/[+-]?\d+(?:\.\d+)?/g, '#').replace(/\s+/g, ' ').trim();
    const want = new Set(looked.filter((f) => !f.equip && f.tag !== 'pseudo').map((f) => tpl(f.text)));
    const wantRes = looked.some((f) => f.tag === 'pseudo' && /resistance/i.test(f.text)), wantDps = looked.some((f) => f.equip);
    const SW = [['increased', 'reduced'], ['more', 'less'], ['gain', 'lose']];
    const hit = (m) => {
      const t = tpl(m);
      if (want.has(t) || (wantRes && /^#% to (fire|cold|lightning|all elemental) resistances?$/.test(t))) return true;
      return SW.some(([a, b]) => want.has(t.replace(new RegExp('\\b' + a + '\\b'), b)) || want.has(t.replace(new RegExp('\\b' + b + '\\b'), a)));
    };
    // the numbers and percentages stand out from the words (a range like 15 to 23 and a sign like +16% count as one number)
    const nz = (t, k = '') => String(t).split(/([+-]?\d+(?:\.\d+)?(?:\s+to\s+[+-]?\d+(?:\.\d+)?)?%?)/).map((p, i) => i % 2 ? `<span class="n${k}">${esc(p)}</span>` : esc(p)).join('');
    // against the other card: the same mod (the wording with the numbers left out) with a higher number is green, a lower one red
    const val = (m) => { const n = String(m).match(/\d+(?:\.\d+)?/g); return n ? n.reduce((x, y) => x + +y, 0) / n.length : null; };
    const allOf = (c) => [].concat(c.enchant || [], c.implicit || [], c.rune || [], c.fractured || [], c.explicit || [], c.desecrated || []);
    const valMap = (c) => { const m = new Map(); for (const x of allOf(c)) { const v = val(x), t = tpl(x); if (v != null && !m.has(t)) m.set(t, v); } return m; };
    const lines = (a, cls, other) => (a || []).map((m) => { const o = other?.get(tpl(m)), v = val(m); return `<div class="${cls}${hit(m) ? ' hl' : ''}">${nz(m, o == null || v == null || o === v ? '' : v > o ? ' up' : ' dn')}</div>`; }).join('');
    // one item as a card; c = { name, base, rarity, icon, props, reqs, mods by kind, extra, desc, corrupted, unidentified, foot }
    const card = (c, other) => {
      const props = (c.props || []).filter((p) => p.name || p.value).map((p) => `<div class="pr">${p.name && p.value ? `${esc(p.name)}: <b>${nz(p.value)}</b>` : `<b>${esc(p.name || p.value)}</b>`}</div>`).join('');
      const reqs = (c.reqs || []).length ? `<div class="pr">Requires ${c.reqs.map((q) => esc(q.name) + (q.value ? ' <b>' + nz(q.value) + '</b>' : '')).join(', ')}</div>` : '';
      const mods = [lines(c.enchant, 'enc', other), lines(c.implicit, 'imp', other), lines(c.rune, 'rn', other), lines(c.fractured, 'frac', other), lines(c.explicit, 'ex', other), lines(c.desecrated, 'des', other)].filter(Boolean);
      return `<div class="tc"><div class="tl ${c.who}">${esc(c.label)}</div>`
        + `<div class="th">${c.icon ? `<img src="${esc(iconUrl(c.icon))}" alt="">` : ''}<div class="tn ${esc(c.rarity || '')}"><b>${esc(c.name || c.base || '')}</b>${c.name && c.base ? `<span>${esc(c.base)}</span>` : ''}</div></div>`
        + (props || reqs || c.extra ? `<div class="tb">${props}${reqs}${c.extra ? `<div class="pr muted${wantDps && /DPS/.test(c.extra) ? ' hl' : ''}">${nz(c.extra)}</div>` : ''}</div>` : '')
        + (mods.length ? `<div class="tb">${mods.join('')}</div>` : '')
        + (c.desc ? `<div class="tb muted small">${esc(c.desc)}</div>` : '')
        + (c.unidentified || c.corrupted ? `<div class="tb">${c.unidentified ? '<div class="unid">Unidentified</div>' : ''}${c.corrupted ? '<div class="corr">Corrupted</div>' : ''}</div>` : '')
        + (c.foot ? `<div class="tf">${c.foot}</div>` : '') + '</div>';
    };
    const listed = (l) => {
      const c = l.card || {};
      return { who: 'theirs', label: 'This listing', name: l.name, base: l.base, rarity: c.rarity, icon: l.icon, props: c.props, reqs: c.reqs, enchant: c.enchant, implicit: c.implicit, rune: c.rune, fractured: c.fractured, explicit: c.explicit, desecrated: c.desecrated,
        extra: [c.sockets ? `${c.sockets} socket${c.sockets > 1 ? 's' : ''}` : '', l.ilvl ? 'Item level ' + l.ilvl : '', l.dps ? l.dps + ' total DPS' : ''].filter(Boolean).join(' · '),
        desc: c.desc, corrupted: l.corrupted, unidentified: c.unidentified,
        foot: `${l.account ? `${l.online ? '<span class="dot"></span>' : ''}${esc(l.account)} · ` : ''}${this.priceHtml(l.price)}` };
    };
    // the item you checked, from the text the game copied
    const mine = () => {
      if (!me) return null;
      const by = (t) => me.mods.filter((m) => (t === 'explicit' ? m.tag === 'explicit' || m.tag === 'crafted' : m.tag === t)).map((m) => m.line), D = ItemParse.dps(me);
      return { who: 'mine', label: 'Your item', name: me.name || me.magicName, base: me.base, rarity: me.rarity, icon: this.last?.listings?.find((x) => x.icon)?.icon || '',
        props: [me.quality ? { name: 'Quality', value: '+' + me.quality + '%' } : null, me.gemLevel ? { name: 'Level', value: String(me.gemLevel) } : null].filter(Boolean),
        enchant: by('enchant'), implicit: by('implicit'), rune: by('rune'), fractured: by('fractured'), explicit: by('explicit'), desecrated: by('desecrated'),
        extra: [me.ilvl ? 'Item level ' + me.ilvl : '', D ? D.total + ' total DPS' : ''].filter(Boolean).join(' · '), corrupted: me.corrupted, unidentified: me.unidentified };
    };
    const hide = () => tip.classList.add('hidden');
    list.querySelectorAll('.l').forEach((row) => {
      row.onmouseenter = () => {
        const l = listings[+row.dataset.i]; if (!l) return;
        const mc = mine();
        const lc = listed(l), mm = mc ? valMap(mc) : null, lm = valMap(lc);
        // how the listing's mods compare with yours (only the mods both have)
        let up = 0, dn = 0; if (mm) for (const [t, v] of lm) { const o = mm.get(t); if (o == null || o === v) continue; v > o ? up++ : dn++; }
        if (up || dn) lc.foot = `<div class="cmpn">${up ? `<span class="n up">${up} better</span>` : ''}${up && dn ? ' · ' : ''}${dn ? `<span class="n dn">${dn} worse</span>` : ''} than yours</div>` + lc.foot;
        tip.innerHTML = (mc ? card(mc, lm) : '') + card(lc, mm) + (this.looked?.length ? '<div class="tk"><i></i> marked = what you searched for</div>' : '') + (up || dn ? '<div class="tk"><span class="n up">green</span> higher than the other item · <span class="n dn">red</span> lower</div>' : ''); tip.classList.remove('hidden');
        // below the row if there is room, else above it; always inside the window
        const r = row.getBoundingClientRect(), h = tip.offsetHeight, below = r.bottom + 4 + h <= innerHeight - 4;
        tip.style.top = Math.max(4, below ? r.bottom + 4 : r.top - 4 - h) + 'px';
      };
      row.onmouseleave = hide;
    });
    list.onscroll = hide;
  },
  retryIn(s) {
    clearInterval(this.rt); let n = s;
    this.rt = setInterval(() => { n--; if (n <= 0) { clearInterval(this.rt); this.status('Ready — press Search again.'); } else this.status(`Trade site limit reached — wait ${n} s`, true); }, 1000);
  },
  status(t, err) { const s = $('#status'); s.textContent = t; s.classList.toggle('err', !!err); s.classList.toggle('hidden', !t); },
  age(iso) {
    if (!iso) return ''; const m = (Date.now() - Date.parse(iso)) / 60000;
    return m < 60 ? Math.max(1, Math.round(m)) + ' min' : m < 1440 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' d';
  },

  // ── currency: icons from the trade site, values from poe.ninja ─────────────
  loadCurrency() {
    this.curReady = (async () => {
      const cur = { byName: new Map(), icons: new Map(), primary: '', secondary: '', rate2: 0, primaryImg: '', secondaryImg: '' };
      try {
        const st = await window.api.priceData('static');
        if (st.ok) for (const g of st.data.result || []) for (const e of g.entries || []) if (e.id && e.text) cur.icons.set(e.id, { text: e.text, img: e.image || '' });
      } catch {}
      try {
        const league = this.S.league || '';
        const r = await window.api.ninja(`/exchange/current/overview?league=${encodeURIComponent(league)}&type=Currency`);
        if (r.ok) {
          const d = r.data, core = d.core || {}, names = new Map([...(core.items || []), ...(d.items || [])].map((i) => [i.id, i]));
          cur.primary = names.get(core.primary)?.name || ''; cur.primaryImg = names.get(core.primary)?.image || '';
          cur.secondary = names.get(core.secondary)?.name || ''; cur.secondaryImg = names.get(core.secondary)?.image || '';
          cur.rate2 = core.rates?.[core.secondary] || 0;
          for (const l of d.lines || []) { const n = (l.name || names.get(l.id)?.name || '').toLowerCase(); if (n) cur.byName.set(n, l.primaryValue ?? 0); }
          if (cur.primary) cur.byName.set(cur.primary.toLowerCase(), 1);
        }
      } catch {}
      this.cur = cur;
    })();
  },
  curInfo(id) { return this.cur?.icons.get(id) || { text: id, img: '' }; },
  toPrimary(price) {
    if (!price || !this.cur) return null;
    const v = this.cur.byName.get(this.curInfo(price.currency).text.toLowerCase());
    return v == null ? null : price.amount * v;
  },
  // the Chaos, Exalted and Divine Orb icons look alike at this size, so the three get a short word after the icon
  unit(text) { const u = { 'chaos orb': 'chaos', 'exalted orb': 'ex', 'divine orb': 'div' }[String(text || '').toLowerCase()]; return u ? `<small class="un">${u}</small>` : ''; },
  priceHtml(p) {
    if (!p) return '<span class="muted">no price</span>';
    const c = this.curInfo(p.currency), amt = Math.round(p.amount * 100) / 100;
    return `${amt} ${c.img ? `<img src="${esc(iconUrl(c.img))}" alt="" title="${esc(c.text)}">` : esc(c.text)}${this.unit(c.text)}`;
  },
  // listings far below the poe.ninja price (a quarter of it or less) are dimmed: price-fixers and mistakes (a Cryptic Key at 1 Exalted
  // is not for sale at 1 Exalted; it is worth about 50)
  markFixers() {
    const rows = document.querySelectorAll('#list .l'), ls = this.last?.listings || [];
    rows.forEach((row, i) => {
      const l = ls[i], v = l && this.ninjaV > 0 ? this.toPrimary(l.price) : null, low = v != null && v > 0 && v < this.ninjaV * 0.25;
      row.classList.toggle('fix', !!low); if (low) row.title = 'Far below the poe.ninja price: probably a price-fixer or a mistake'; else row.removeAttribute('title');
    });
  },
  fmtValue(v) { // primary units → nice text, in the primary currency if ≥ 1, else the secondary
    const c = this.cur; if (v == null || !c?.primary) return '';
    const img = (u, t) => (u ? `<img src="${esc(iconUrl(u))}" alt="" title="${esc(t)}">` : esc(t)) + this.unit(t);
    const n = (x) => (x >= 10 ? Math.round(x) : Math.round(x * 10) / 10);
    if (v >= 1 || !c.rate2) return `${n(v)} ${img(c.primaryImg, c.primary)}`;
    const s = v * c.rate2, ex = c.byName.get('exalted orb'), exI = this.curInfo('exalted');
    if (s < 1 && ex) return `${n(v / ex)} ${img(exI.img, 'Exalted Orb')}`;
    return `${n(s)} ${img(c.secondaryImg, c.secondary)}`;
  },
  estimate(listings) {
    if (this.ninjaMain) return; // currency: keep poe.ninja's exchange price as the headline
    // the trade site already sorts by real value, so the middle of the cheapest few is a fair price;
    // the very cheapest is skipped when there are enough (often price-fixers or mistakes)
    const priced = listings.filter((l) => l.price);
    const box = $('#worth'), lbl = box.querySelector('.lbl'); lbl.textContent = 'Worth about';
    if (!priced.length) { box.classList.add('hidden'); return; }
    // a market with many listings: the middle of every tenth listing down the first hundred, in one unit (the cheapest few can be
    // price-fixers: the middle of the cheapest ten said Auric Gold was worth 3 Exalted while 1 listing in 6 asked a Divine or more)
    const sp = (this.last?.spread || []).map((p) => ({ p, v: this.toPrimary(p) })).filter((x) => x.v > 0).sort((x, y) => x.v - y.v);
    if (sp.length >= 4 && this.cur?.primary) {
      const m = sp[Math.floor(sp.length / 2)], lo = this.toPrimary(priced[0].price), far = lo > 0 && m.v / lo >= 5;
      $('#est').innerHTML = this.fmtValue(m.v); if (far) lbl.textContent = 'Asking prices vary a lot. Middle of the 20th to 100th cheapest';
      $('#estSub').innerHTML = `Cheapest ${this.priceHtml(priced[0].price)} · the middle of the 20th to 100th cheapest is ${this.fmtValue(m.v)} (${this.fmtValue(sp[0].v)} to ${this.fmtValue(sp[sp.length - 1].v)}) · ${this.last.total} listed${far ? '<br><span class="muted small">The cheapest ones are far below the rest: mistakes or price-fixers?</span>' : ''}`;
      box.classList.remove('hidden'); return;
    }
    const pool = priced.length >= 5 ? priced.slice(1, 6) : priced;
    const mid = pool[Math.floor(pool.length / 2)];
    $('#est').innerHTML = this.priceHtml(mid.price);
    const v = this.toPrimary(mid.price), conv = v != null && v >= 0.1 && this.cur?.primary && !/divine/i.test(this.curInfo(mid.price.currency).text) ? ` (≈ ${this.fmtValue(v)})` : '';
    $('#estSub').innerHTML = `Cheapest ${this.priceHtml(priced[0].price)}${conv ? ' · typical' + conv : ''} · from the ${listings.length} cheapest listings`;
    box.classList.remove('hidden');
  },

  // the last 7 days as a small chart. poe.ninja gives each day as the % change from the first day, so the prices are worked out from today's
  trend(hit, v) {
    const box = $('#trend'), sp = hit.sparkline || hit.sparkLine || {}, d = Array.isArray(sp.data) ? sp.data : [];
    box.classList.add('hidden'); box.innerHTML = '';
    const pts = []; d.forEach((p, i) => { if (p != null && isFinite(p)) pts.push({ i, p }); });
    const last = pts.length ? pts[pts.length - 1].p : null;
    if (pts.length < 2 || !(v > 0) || 1 + last / 100 <= 0) return;
    const base = v / (1 + last / 100), n = d.length, W = 400, H = 64, px = 6, py = 6, vals = pts.map((q) => base * (1 + q.p / 100));
    const mn = Math.min(...vals), mx = Math.max(...vals), k = mx - mn || 1, up = last >= pts[0].p, col = up ? '#6cbf6a' : '#d2553f';
    const X = (i) => px + (i / Math.max(1, n - 1)) * (W - px * 2), Y = (x) => py + (1 - (x - mn) / k) * (H - py * 2);
    const line = pts.map((q, j) => X(q.i).toFixed(1) + ',' + Y(vals[j]).toFixed(1)).join(' '), by = Y(vals[0]).toFixed(1);
    const area = 'M' + X(pts[0].i).toFixed(1) + ',' + (H - py) + ' L' + line.replace(/ /g, ' L') + ' L' + X(pts[pts.length - 1].i).toFixed(1) + ',' + (H - py) + ' Z';
    const day = (q) => new Date(Date.now() - (n - 1 - q.i) * 864e5).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    const tip = pts.map((q, j) => day(q) + '   ' + (Math.round(vals[j] * 100) / 100) + ' ' + (this.cur?.primary || '')).join('\n');
    const pct = Math.round(vals[vals.length - 1] / vals[0] * 100 - 100), dots = pts.map((q, j) => `<circle cx="${X(q.i).toFixed(1)}" cy="${Y(vals[j]).toFixed(1)}" r="${j === pts.length - 1 ? 3 : 1.8}" fill="${col}"><title>${esc(day(q) + '   ' + this.fmtValue(vals[j]).replace(/<[^>]*>/g, ''))}</title></circle>`).join('');
    box.innerHTML = `<div class="trh"><span>Last 7 days</span><b class="${pct > 0 ? 'up' : pct < 0 ? 'dn' : ''}">${pct > 0 ? '+' : ''}${pct}%</b></div>`
      + `<svg width="100%" viewBox="0 0 ${W} ${H}" class="trsvg"><title>${esc(tip)}</title><line x1="${px}" x2="${W - px}" y1="${by}" y2="${by}" class="rb"/><path d="${area}" fill="${col}" opacity=".16"/><polyline points="${line}" fill="none" stroke="${col}" stroke-width="1.8" stroke-linejoin="round"/>${dots}</svg>`
      + `<div class="trf"><span>${day(pts[0])}</span><span>Low <b>${this.fmtValue(mn)}</b> · High <b>${this.fmtValue(mx)}</b></span><span>Today</span></div>`;
    box.classList.remove('hidden');
  },

  // ── poe.ninja value for currency-like items and uniques ─────────────────────
  async ninjaPrice(it) {
    const league = this.S.league || ''; if (!league) return;
    const nameL = (it.name || it.base || '').toLowerCase(), baseL = (it.base || '').toLowerCase();
    let types = [], stash = false;
    if (it.rarity === 'Unique') { const t = UNIQUE_TYPES[(it.category || '').split('.')[0]]; types = t ? [t] : Object.values(UNIQUE_TYPES); stash = true; }
    else if (!/^(armour|accessory|weapon|jewel|flask)/.test(it.category)) types = EXCHANGE_TYPES;
    else return;
    const seq = this.seq;
    for (const t of types) {
      const base = stash ? '/stash/current/item/overview' : '/exchange/current/overview';
      const r = await window.api.ninja(`${base}?league=${encodeURIComponent(league)}&type=${t}`);
      if (!r.ok || seq !== this.seq) continue;
      const names = new Map([...(r.data.core?.items || []), ...(r.data.items || [])].map((i) => [i.id, i]));
      const hit = (r.data.lines || []).find((l) => (l.name || names.get(l.id)?.name || '').toLowerCase() === nameL && (!stash || !l.baseType || l.baseType.toLowerCase() === baseL));
      if (!hit) continue;
      await this.curReady;
      const v = hit.primaryValue ?? hit.divineValue;
      $('#ninja').innerHTML = `poe.ninja: <b>${this.fmtValue(v)}</b>${it.stack > 1 ? ` each · <b>${this.fmtValue(v * it.stack)}</b> for your ${it.stack}` : ''}`;
      // poe.ninja is the better number for currency-like items (real exchange trades); show it as the headline
      if (!stash || $('#worth').classList.contains('hidden')) { const lb = $('#worth .lbl'); if (lb) lb.textContent = 'Worth about'; $('#est').innerHTML = this.fmtValue(v); $('#estSub').textContent = 'poe.ninja average' + (stash ? '' : ' (currency exchange)'); $('#worth').classList.remove('hidden'); this.ninjaMain = !stash; }
      if (!stash) { this.ninjaV = v; this.markFixers(); }
      this.trend(hit, v);
      const img = hit.icon || names.get(hit.id)?.image; if (img && !$('#icon').innerHTML) $('#icon').innerHTML = `<img src="${esc(iconUrl(img))}" alt="">`;
      return;
    }
  }
};
PC.init();
