// ── Price check: hotkey → copy hovered item → official trade API → popup ────
// Like Exiled Exchange 2: PoE2 puts the hovered item's text on the clipboard on Ctrl+C.
// Trade requests run inside a hidden pathofexile.com page (own session), so they behave
// exactly like the trade website in a browser, and a login there gives account rate limits.
const { BrowserWindow, ipcMain, clipboard, screen, shell, Menu } = require('electron');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const ORIGIN = 'https://www.pathofexile.com';
const PARTITION = 'persist:poetrade';

module.exports = function setupPriceCheck({ app, getSettings, saveSettings, preload, rendererDir, toast }) {
  // ── 1. press Ctrl+C in the game (Windows): one long-lived PowerShell, so each press is instant ──
  // PowerShell also reads the clipboard for us ("CLIP <base64>"), as a second path next to Electron's.
  const logFile = path.join(app.getPath('userData'), 'pricecheck.log');
  function log(...a) {
    try {
      const line = new Date().toISOString() + ' ' + a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ') + '\n';
      const st = fs.existsSync(logFile) ? fs.statSync(logFile) : null;
      if (st && st.size > 256 * 1024) fs.writeFileSync(logFile, line); else fs.appendFileSync(logFile, line);
    } catch {}
  }
  let ps = null, psReady = false, psWait = [], psBuf = '', psQueue = [];
  function startKeys() {
    if (process.platform !== 'win32' || ps) return;
    const script = [
      "$ErrorActionPreference = 'Continue'",
      '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
      "$sig = '[DllImport(\"user32.dll\")] public static extern void keybd_event(byte b, byte s, uint f, UIntPtr e);'",
      'Add-Type -MemberDefinition $sig -Name K -Namespace P4',
      'function Clip { try { $t = Get-Clipboard -Raw -ErrorAction Stop } catch { $t = $null }; if ($t -eq $null) { $t = "" }; [Console]::Out.WriteLine("CLIP " + [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes([string]$t))) }',
      "[Console]::Out.WriteLine('ready')",
      'while ($true) {',
      '  $l = [Console]::In.ReadLine()',
      '  if ($l -eq $null) { break }',
      "  if ($l -eq 'copy') {",
      '    [P4.K]::keybd_event(0x11, 0, 0, [UIntPtr]::Zero)',
      '    [P4.K]::keybd_event(0x43, 0, 0, [UIntPtr]::Zero)',
      '    Start-Sleep -Milliseconds 15',
      '    [P4.K]::keybd_event(0x43, 0, 2, [UIntPtr]::Zero)',
      '    [P4.K]::keybd_event(0x11, 0, 2, [UIntPtr]::Zero)',
      "    [Console]::Out.WriteLine('ok')",
      '  }',
      "  elseif ($l -eq 'read') { Clip }",
      '}'
    ].join('\r\n');
    const file = path.join(app.getPath('userData'), 'presskeys.ps1');
    try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, script); } catch (e) { log('ps1 write failed', String(e)); return; }
    try {
      ps = spawn('powershell.exe', ['-NoProfile', '-NoLogo', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', file], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
      ps.stdout.setEncoding('utf8');
      ps.stdout.on('data', (d) => {
        psBuf += d; let i;
        while ((i = psBuf.indexOf('\n')) >= 0) {
          const line = psBuf.slice(0, i).replace(/\r$/, ''); psBuf = psBuf.slice(i + 1);
          if (line === 'ready') { psReady = true; log('keys ready'); psWait.splice(0).forEach((f) => f()); }
          else if (line.startsWith('CLIP ')) { const f = psQueue.shift(); if (f) { let t = ''; try { t = Buffer.from(line.slice(5), 'base64').toString('utf8'); } catch {} f(t); } }
        }
      });
      ps.stderr.on('data', (d) => log('ps stderr', String(d).slice(0, 300)));
      ps.on('exit', (c) => { log('ps exit', c); ps = null; psReady = false; psQueue.splice(0).forEach((f) => f('')); });
      ps.on('error', (e) => { log('ps error', String(e)); ps = null; psReady = false; });
      ps.stdin.on('error', () => {});
    } catch (e) { log('ps spawn failed', String(e)); ps = null; }
  }
  const keysReady = () => new Promise((res) => { if (psReady) return res(true); startKeys(); if (!ps) return res(false); psWait.push(() => res(true)); setTimeout(() => res(psReady), 5000); });
  const psClip = () => new Promise((res) => {
    if (!ps || !psReady) return res('');
    let done = false; const fin = (t) => { if (!done) { done = true; res(t || ''); } };
    psQueue.push(fin); setTimeout(() => { const i = psQueue.indexOf(fin); if (i >= 0) psQueue.splice(i, 1); fin(''); }, 1500);
    try { ps.stdin.write('read\n'); } catch { fin(''); }
  });
  // "Item Class: Skill Gems / Support Gems / Meta Gems" → the gem's name (uncut gems have no skill yet)
  function gemName(t) {
    const L = String(t || '').replace(/\r/g, '').split('\n').map((l) => l.trim());
    if (!/^Item Class: (Skill|Support|Meta) Gems$/.test(L[0] || '')) return '';
    const n = L.slice(1).find((l) => l && !/^Rarity:/.test(l)) || '';
    return /^uncut /i.test(n) || n.startsWith('---') ? '' : n;
  }
  const isItem = (t) => typeof t === 'string' && /^(Item Class|Rarity):/m.test(t);
  // Electron 45 returns the clipboard text as a promise in the main process — always await it
  async function elRead() { try { const t = await clipboard.readText(); return typeof t === 'string' ? t : ''; } catch (e) { log('readText failed', String(e)); return ''; } }
  function elWrite(t) { try { clipboard.writeText(typeof t === 'string' ? t : ''); return true; } catch (e) { log('writeText failed', String(e)); return false; } }
  // read the clipboard: Electron first, PowerShell as a fallback
  async function readClip() {
    const a = await elRead(); if (isItem(a)) return a;
    const b = await psClip(); if (isItem(b)) { log('item via powershell clipboard'); return b; }
    log('no item on clipboard', { electron: a.slice(0, 40), ps: (b || '').slice(0, 40) });
    return null;
  }

  async function copyHoveredItem() {
    const before = await elRead();
    elWrite('');
    if (!(await keysReady())) { log('keys not ready'); if (before) elWrite(before); return null; }
    try { ps.stdin.write('copy\n'); } catch (e) { log('copy write failed', String(e)); return null; }
    let text = null;
    for (let i = 0; i < 24 && !text; i++) { await new Promise((r) => setTimeout(r, 25)); const t = await elRead(); if (isItem(t)) text = t; }
    if (!text) text = await readClip(); // Electron saw nothing: ask Windows directly
    if (before) setTimeout(() => elWrite(before), 200); // give the clipboard back
    log(text ? 'copied item ok (' + ((String(text).match(/^Item Class: (.+)$/m) || [])[1] || '?').trim() + ')' : 'copy found no item'); // the Item Class is logged to find items the app does not know
    return text;
  }

  // ── 2. hidden trade page that sends the requests ─────────────────────────────
  let tradeWin = null, tradeReady = null, idleT = null;
  function tradePage() {
    clearTimeout(idleT); idleT = setTimeout(() => { if (tradeWin && !tradeWin.isDestroyed()) tradeWin.destroy(); tradeWin = null; tradeReady = null; }, 20 * 60 * 1000);
    if (tradeReady && tradeWin && !tradeWin.isDestroyed()) return tradeReady;
    tradeWin = new BrowserWindow({ show: false, width: 400, height: 300, webPreferences: { partition: PARTITION, sandbox: true, contextIsolation: true, nodeIntegration: false } });
    tradeWin.webContents.setUserAgent(app.userAgentFallback.replace(/ Electron\/\S+/, '').replace(/ (?:poe2-trailguide|PoE2 ?Trailguide)\/\S+/gi, ''));
    tradeWin.webContents.setAudioMuted(true);
    tradeReady = tradeWin.loadURL(ORIGIN + '/api/trade2/data/leagues').then(() => true, (e) => { tradeReady = null; throw e; });
    return tradeReady;
  }
  // rate limits (see ratelimit.js): requests are counted as they are sent, the site's own count is read, and a ban or the
  // last requests survive a restart
  const limiter = require('./ratelimit.js')();
  limiter.load(getSettings().tradeLimits);
  let limSaveT = null;
  const saveLimits = () => { clearTimeout(limSaveT); limSaveT = setTimeout(() => { getSettings().tradeLimits = limiter.save(); saveSettings(); }, 1500); };
  const STUB = process.env.P4_TRADE_STUB ? JSON.parse(fs.readFileSync(process.env.P4_TRADE_STUB, 'utf8')) : null;
  async function tradeCall(kind, url, body) {
    if (STUB) { const k = url.includes('/search/') ? 'search' : url.includes('/fetch/') ? 'fetch' : url.split('/').pop(); return STUB[k] ? { ok: true, data: STUB[k] } : { ok: false, error: 'stub: ' + k }; }
    { const w0 = limiter.wait(kind); if (w0 > 4000) return { ok: false, limited: Math.ceil(w0 / 1000), error: `Trade site limit reached, wait ${Math.ceil(w0 / 1000)} s` }; } // banned: do not even open the page
    try { await tradePage(); } catch (e) { return { ok: false, error: 'Could not reach pathofexile.com: ' + (e.message || e) }; }
    // wait for a free slot (a short wait here, a long one is told to the user); the slot is taken in the same step, so
    // requests that go out together cannot all pass the check
    for (let tries = 0; ; tries++) {
      const w = limiter.wait(kind);
      if (!w) break;
      if (w > 4000 || tries > 20) return { ok: false, limited: Math.ceil(w / 1000), error: `Trade site limit reached, wait ${Math.ceil(w / 1000)} s` };
      await new Promise((r) => setTimeout(r, w));
    }
    limiter.start(kind); saveLimits();
    const js = `(async () => { try {
      const r = await fetch(${JSON.stringify(url)}, ${body ? `{ method: 'POST', headers: { 'content-type': 'application/json' }, body: ${JSON.stringify(JSON.stringify(body))} }` : '{}'});
      const h = {}; r.headers.forEach((v, k) => { if (k.startsWith('x-rate') || k === 'retry-after') h[k] = v; });
      let j = null; try { j = await r.json(); } catch {}
      return { status: r.status, h, j };
    } catch (e) { return { status: 0, error: String(e) }; } })()`;
    const r = await tradeWin.webContents.executeJavaScript(js, true);
    if (r.status) { limiter.note(kind, r.h || {}, r.status); saveLimits(); }
    if (r.status === 429) return { ok: false, limited: Math.ceil(limiter.wait(kind) / 1000), error: 'Trade site limit reached, wait a moment' };
    if (!r.status) return { ok: false, error: r.error || 'Network error' };
    if (r.status >= 400 || r.j?.error) return { ok: false, error: r.j?.error?.message || `Trade site HTTP ${r.status}` };
    return { ok: true, data: r.j };
  }

  // static trade data (stats, items, leagues): cached on disk for a day
  const dataDir = path.join(app.getPath('userData'), 'trade');
  const dataMem = new Map();
  async function tradeData(name) {
    if (!/^(stats|items|leagues|filters|static)$/.test(name)) return { ok: false, error: 'bad name' };
    if (dataMem.has(name)) return { ok: true, data: dataMem.get(name) };
    const file = path.join(dataDir, name + '.json');
    let st = null; try { st = fs.statSync(file); } catch {}
    if (st && Date.now() - st.mtimeMs < 24 * 3600e3) { try { const d = JSON.parse(fs.readFileSync(file, 'utf8')); dataMem.set(name, d); return { ok: true, data: d }; } catch {} }
    const r = await tradeCall('fetch', ORIGIN + '/api/trade2/data/' + name);
    if (r.ok) { dataMem.set(name, r.data); try { fs.mkdirSync(dataDir, { recursive: true }); fs.writeFileSync(file, JSON.stringify(r.data)); } catch {} return r; }
    if (st) { try { const d = JSON.parse(fs.readFileSync(file, 'utf8')); dataMem.set(name, d); return { ok: true, data: d, stale: true }; } catch {} }
    return r;
  }
  // poe.ninja league name ("Forbidden Rites", "forbiddenrites"…) → trade league id
  async function tradeLeague() {
    const want = String(getSettings().tradeLeague || getSettings().league || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const r = await tradeData('leagues'); const ls = r.ok ? r.data.result.map((l) => l.id) : [];
    return ls.find((l) => l.toLowerCase().replace(/[^a-z0-9]/g, '') === want) || ls.find((l) => !/^(hc |hardcore|standard)/i.test(l)) || 'Standard';
  }
  // one search (ids only), then the details of the first few ids: split so alerts can ask "anything new?" with one call
  async function searchIds(query, league) {
    league = league || await tradeLeague();
    const s = await tradeCall('search', `${ORIGIN}/api/trade2/search/poe2/${encodeURIComponent(league)}`, query);
    if (!s.ok) return { ...s, league };
    return { ok: true, league, id: s.data.id, total: s.data.total, ids: (s.data.result || []).slice(0, 10), more: (s.data.result || []).filter((_, i) => i >= 19 && i % 10 === 9), url: `${ORIGIN}/trade2/search/poe2/${encodeURIComponent(league)}/${s.data.id}` };
  }
  // the trade site marks text up like [Resistances|Cold Resistance]: keep the shown part only
  const clean = (m) => (typeof m === 'string' ? m : m?.description || m?.name || '').replace(/\[([^\]|]*\|)?([^\]]*)\]/g, '$2');
  const list = (a) => (a || []).map(clean).filter(Boolean);
  const pairs = (a) => (a || []).map((q) => ({ name: clean(q.name), value: (q.values || []).map((v) => clean(v[0])).join(', ') })).filter((q) => q.name || q.value);
  async function fetchListings(ids, queryId) {
    if (!ids.length) return { ok: true, listings: [] };
    const f = await tradeCall('fetch', `${ORIGIN}/api/trade2/fetch/${ids.join(',')}?query=${queryId}`);
    if (!f.ok) return f;
    return { ok: true, listings: (f.data.result || []).filter(Boolean).map((x) => ({
      id: x.id, price: x.listing?.price || null, indexed: x.listing?.indexed, account: x.listing?.account?.name, online: !!x.listing?.account?.online,
      name: x.item?.name, base: x.item?.typeLine, ilvl: x.item?.ilvl, dps: x.item?.extended?.dps ? Math.round(x.item.extended.dps) : 0, level: (x.item?.properties || []).find((p) => p.name === 'Level')?.values?.[0]?.[0] || '', quality: (x.item?.properties || []).find((p) => /Quality/.test(p.name))?.values?.[0]?.[0] || '', icon: x.item?.icon, corrupted: !!x.item?.corrupted,
      mods: [...(x.item?.implicitMods || []), ...(x.item?.runeMods || []), ...(x.item?.explicitMods || [])].map(clean).filter(Boolean),
      // for the hover card: the item as the game shows it
      card: {
        rarity: x.item?.rarity || ['Normal', 'Magic', 'Rare', 'Unique'][x.item?.frameType] || '',
        props: pairs(x.item?.properties), reqs: pairs(x.item?.requirements),
        enchant: list(x.item?.enchantMods), implicit: list(x.item?.implicitMods), rune: list(x.item?.runeMods), explicit: list(x.item?.explicitMods),
        desecrated: list(x.item?.desecratedMods), fractured: list(x.item?.fracturedMods),
        sockets: (x.item?.sockets || []).length, desc: clean(String(x.item?.descrText || '').split('\n')[0]), unidentified: x.item?.identified === false
      }
    })) };
  }
  async function search(query, league) {
    const s = await searchIds(query, league);
    if (!s.ok) return s;
    const f = await fetchListings(s.ids, s.id);
    // a market with many listings: also the price of every tenth one down the list (the site sorts by price), so the estimate is not
    // only the cheapest few, which can be mistakes or price-fixers
    let spread = [];
    if (f.ok && s.total > 25 && s.more.length) { const m = await fetchListings(s.more, s.id); if (m.ok) spread = m.listings.map((l) => l.price).filter(Boolean); }
    return { ok: true, league: s.league, id: s.id, total: s.total, listings: f.ok ? f.listings : [], spread, url: s.url };
  }

  // ── 3. popup window ──────────────────────────────────────────────────────────
  let pcWin = null, pending = null;
  let pcPinned = false; // 📌 in the popup: stays open when you click elsewhere, until you unpin it or close it
  function showPopup(text) {
    const S = getSettings();
    const cur = screen.getCursorScreenPoint(), wa = screen.getDisplayNearestPoint(cur).workArea;
    const w = 440, h = Math.min(640, wa.height - 40);
    const x = Math.min(Math.max(wa.x + 8, cur.x + 24), wa.x + wa.width - w - 8), y = Math.min(Math.max(wa.y + 8, cur.y - 120), wa.y + wa.height - h - 8);
    pending = { text, league: S.league || '' };
    if (pcWin && !pcWin.isDestroyed()) {
      if (!S.pcBounds) pcWin.setBounds({ x, y, width: w, height: h });
      pcWin.webContents.send('price:item', pending); pcWin.showInactive(); pcWin.focus(); return;
    }
    const b = S.pcBounds || { x, y, width: w, height: h };
    pcWin = new BrowserWindow({
      ...b, minWidth: 340, minHeight: 300, frame: false, transparent: false, backgroundColor: '#15120e', alwaysOnTop: true, skipTaskbar: true,
      resizable: true, show: false, title: 'Price check — PoE2 Trailguide', icon: path.join(rendererDir, 'icon.ico'),
      webPreferences: { preload, contextIsolation: true, nodeIntegration: false, sandbox: true }
    });
    pcWin.setAlwaysOnTop(true, 'screen-saver');
    pcWin.loadFile(path.join(rendererDir, 'pricecheck.html'));
    pcWin.once('ready-to-show', () => { pcWin.show(); pcWin.focus(); });
    pcWin.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
    let saveT = null;
    const remember = () => { if (!getSettings().pcRemember) return; clearTimeout(saveT); saveT = setTimeout(() => { if (pcWin && !pcWin.isDestroyed()) { getSettings().pcBounds = pcWin.getBounds(); saveSettings(); } }, 400); };
    pcWin.on('moved', remember); pcWin.on('resized', remember);
    pcWin.on('blur', () => { if (!pcPinned && getSettings().pcCloseOnBlur !== false && pcWin && !pcWin.isDestroyed() && !pcWin.webContents.isDevToolsOpened()) pcWin.hide(); });
    pcWin.on('closed', () => { pcWin = null; });
  }

  // in-app trade site window (same session as the requests → log in once, whisper from there)
  let siteWin = null;
  function openSite(url) {
    if (!/^https:\/\/(www\.)?pathofexile\.com\//.test(url)) return;
    // Cloudflare's "are you human" check loops inside embedded browsers, so the trade site opens in your normal browser
    if (getSettings().tradeInApp !== true) { if (pcWin && !pcWin.isDestroyed()) pcWin.hide(); shell.openExternal(url); return; }
    if (siteWin && !siteWin.isDestroyed()) { siteWin.loadURL(url); siteWin.show(); siteWin.focus(); return; }
    const b = getSettings().tradeBounds || { width: 1200, height: 860 };
    siteWin = new BrowserWindow({ ...b, minWidth: 500, minHeight: 400, title: 'PoE2 Trade — PoE2 Trailguide', icon: path.join(rendererDir, 'icon.ico'), backgroundColor: '#101014', webPreferences: { partition: PARTITION, sandbox: true, contextIsolation: true, nodeIntegration: false } });
    siteWin.webContents.setUserAgent(app.userAgentFallback.replace(/ Electron\/\S+/, '').replace(/ (?:poe2-trailguide|PoE2 ?Trailguide)\/\S+/gi, ''));
    siteWin.webContents.session.setPermissionRequestHandler((_wc, _p, cb) => cb(false));
    const pinItem = { label: '📌 Keep on top', type: 'checkbox', checked: false, click: (m) => siteWin.setAlwaysOnTop(m.checked, m.checked ? 'screen-saver' : undefined) };
    siteWin.setMenu(Menu.buildFromTemplate([
      { label: '← Back', click: () => siteWin.webContents.navigationHistory.canGoBack() && siteWin.webContents.navigationHistory.goBack() },
      { label: '⟳ Reload', click: () => siteWin.webContents.reload() }, pinItem,
      { label: '↗ Open in browser', click: () => shell.openExternal(siteWin.webContents.getURL()) }
    ]));
    siteWin.webContents.setWindowOpenHandler(({ url: u }) => { shell.openExternal(u); return { action: 'deny' }; });
    let saveT = null;
    const remember = () => { clearTimeout(saveT); saveT = setTimeout(() => { if (siteWin && !siteWin.isDestroyed()) { getSettings().tradeBounds = siteWin.getBounds(); saveSettings(); } }, 400); };
    siteWin.on('moved', remember); siteWin.on('resized', remember);
    siteWin.on('closed', () => { siteWin = null; });
    siteWin.loadURL(url);
  }

  // ── poe.ninja builds for a skill gem, scrolled to "<skill> linked gems" ─────────
  // Opens poe.ninja's own page (no scraping of their protected API): always current, and visits count for them.
  let ninjaWin = null;
  const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  function openNinjaBuilds(skill) {
    skill = String(skill || '').trim(); if (!skill || skill.length > 80) return;
    const league = slug(getSettings().league) || 'standard';
    const url = `https://poe.ninja/poe2/builds/${league}?skills=${encodeURIComponent(skill).replace(/%20/g, '+')}`;
    const find = `(() => new Promise((done) => {
      let n = 0; const want = ${JSON.stringify(skill.toLowerCase() + ' linked gems')};
      const t = setInterval(() => {
        const el = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,div,span,header,p')].find((e) => e.children.length === 0 && e.textContent.trim().toLowerCase() === want);
        if (el || ++n > 60) {
          clearInterval(t);
          if (el) { const box = el.closest('section,article,div') || el; box.scrollIntoView({ block: 'center' }); box.style.outline = '2px solid #e8c27a'; box.style.outlineOffset = '4px'; box.style.borderRadius = '6px'; setTimeout(() => (box.style.outline = ''), 4000); }
          done(!!el);
        }
      }, 250);
    }))()`;
    const go = () => ninjaWin.webContents.executeJavaScript(find, true).catch(() => {});
    const watchCf = () => {
      let n = 0; const w = ninjaWin;
      const t = setInterval(() => {
        if (!w || w.isDestroyed()) return clearInterval(t);
        const title = w.webContents.getTitle() || '';
        if (!/just a moment|attention required|verify you are human/i.test(title)) { if (++n > 3) clearInterval(t); return; }
        if (++n >= 12) { clearInterval(t); log('poe.ninja blocked by Cloudflare → normal browser'); const u = w.webContents.getURL(); w.destroy(); shell.openExternal(u || url); toast('poe.ninja wanted a human check — opened it in your browser instead'); }
      }, 1000);
    };
    if (getSettings().ninjaInApp === false) { shell.openExternal(url); return; }
    if (ninjaWin && !ninjaWin.isDestroyed()) { ninjaWin.loadURL(url); ninjaWin.webContents.once('did-finish-load', go); ninjaWin.show(); ninjaWin.focus(); watchCf(); return; }
    const b = getSettings().ninjaBounds || { width: 1150, height: 860 };
    ninjaWin = new BrowserWindow({ ...b, minWidth: 500, minHeight: 400, alwaysOnTop: true, title: 'poe.ninja builds — PoE2 Trailguide', icon: path.join(rendererDir, 'icon.ico'), backgroundColor: '#101014', webPreferences: { partition: 'persist:poeninja', sandbox: true, contextIsolation: true, nodeIntegration: false } });
    ninjaWin.setAlwaysOnTop(true, 'screen-saver');
    ninjaWin.webContents.setUserAgent(app.userAgentFallback.replace(/ Electron\/\S+/, '').replace(/ (?:poe2-trailguide|PoE2 ?Trailguide)\/\S+/gi, ''));
    ninjaWin.webContents.session.setPermissionRequestHandler((_wc, _p, cb) => cb(false));
    const pinItem = { label: '📌 Keep on top', type: 'checkbox', checked: true, click: (m) => ninjaWin.setAlwaysOnTop(m.checked, m.checked ? 'screen-saver' : undefined) };
    ninjaWin.setMenu(Menu.buildFromTemplate([
      { label: '← Back', click: () => ninjaWin.webContents.navigationHistory.canGoBack() && ninjaWin.webContents.navigationHistory.goBack() },
      { label: '⟳ Reload', click: () => ninjaWin.webContents.reload() },
      { label: '🔗 Linked gems', click: go }, pinItem,
      { label: '↗ Open in browser', click: () => shell.openExternal(ninjaWin.webContents.getURL()) }
    ]));
    ninjaWin.webContents.setWindowOpenHandler(({ url: u }) => { shell.openExternal(u); return { action: 'deny' }; });
    let saveT = null;
    const remember = () => { clearTimeout(saveT); saveT = setTimeout(() => { if (ninjaWin && !ninjaWin.isDestroyed()) { getSettings().ninjaBounds = ninjaWin.getBounds(); saveSettings(); } }, 400); };
    ninjaWin.on('moved', remember); ninjaWin.on('resized', remember);
    ninjaWin.on('closed', () => { ninjaWin = null; });
    ninjaWin.webContents.once('did-finish-load', go);
    ninjaWin.loadURL(url); watchCf();
  }

  // ── 4. the hotkey ──────────────────────────────────────────────────────────
  let busy = false;
  async function trigger() {
    if (busy) return; busy = true;
    try {
      // if our popup still has focus, give it back to the game first so Ctrl+C reaches PoE
      if (pcWin && !pcWin.isDestroyed() && pcWin.isFocused()) { pcWin.hide(); await new Promise((r) => setTimeout(r, 90)); }
      let text = null;
      try { text = await copyHoveredItem(); } catch (e) { log('copy crashed', String(e && e.stack || e)); }
      if (!text) { toast(process.platform === 'win32' ? 'No item under the mouse — hover an item in the game and press the price-check key' : 'Price check needs Windows'); return; }
      const gem = gemName(text);
      if (gem && getSettings().gemDirect === true) { log('gem → poe.ninja', gem); openNinjaBuilds(gem); return; } // off unless you turn it on: Ctrl+D shows the price popup, which has a button for poe.ninja
      showPopup(text);
    } catch (e) { log('trigger failed', String(e && e.stack || e)); toast('Price check hit an error — details in %APPDATA%\\PoE2 Trailguide\\pricecheck.log'); }
    finally { busy = false; }
  }

  const alerts = require('./alerts.js')({ app, ipcMain, getSettings, saveSettings, toast, openSite, searchIds, fetchListings, tradeLeague, log });

  ipcMain.handle('price:pending', () => pending);
  ipcMain.handle('price:search', (_e, q, league) => search(q, league));
  ipcMain.handle('price:data', (_e, name) => tradeData(name));
  ipcMain.handle('price:league', () => tradeLeague());
  ipcMain.handle('price:site', (_e, url) => openSite(String(url)));
  ipcMain.handle('price:ninjaBuilds', (_e, skill) => { if (pcWin && !pcWin.isDestroyed()) pcWin.hide(); openNinjaBuilds(skill); });
  ipcMain.handle('price:hide', () => { pcPinned = false; if (pcWin && !pcWin.isDestroyed()) pcWin.hide(); });
  ipcMain.handle('price:pin', (_e, on) => { pcPinned = !!on; });
  ipcMain.handle('price:text', (_e, text) => { if (isItem(String(text || ''))) { showPopup(String(text)); return true; } return false; });
  ipcMain.handle('price:clip', async () => {
    await keysReady(); const t = await readClip();
    if (t) { const g = gemName(t); if (g && getSettings().gemDirect === true) openNinjaBuilds(g); else showPopup(t); return { ok: true }; }
    const a = await elRead(), b = a ? '' : await psClip(), seen = (a || b || '').replace(/\s+/g, ' ').trim();
    return { ok: false, seen: seen.slice(0, 60) };
  });

  app.on('will-quit', () => { try { ps && ps.kill(); } catch {} });
  setTimeout(startKeys, 3000); // warm up so the first check is instant
  return { trigger, showPopup };
};
