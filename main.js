// PoE2 Trailguide — Electron main process.
// Overlay window, global hotkeys, tray, settings, Client.txt tailing, poe.ninja fetching.
const { app, BrowserWindow, globalShortcut, ipcMain, dialog, shell, clipboard, Tray, Menu, nativeImage, screen, protocol, net } = require('electron');
const crypto = require('crypto');

// ── icon cache: p4icon://i/?u=<image url> ──────────────────────────────────
// Each picture is downloaded once, saved under <userData>/icon-cache and served from disk forever after.
// Pictures placed in <app>/data/icons or <userData>/data/icons (same file name) are used first and never downloaded.
protocol.registerSchemesAsPrivileged([
  { scheme: 'p4icon', privileges: { standard: true, secure: true, supportFetchAPI: true } },
  { scheme: 'p4data', privileges: { standard: true, secure: true, supportFetchAPI: true } }
]);
// p4data://wiki/<file> → bundled reward pictures (data/wiki); a copy in <userData>/data/wiki overrides it
function serveData(request) {
  const u = new URL(request.url), name = decodeURIComponent(u.pathname.replace(/^\/+/, ''));
  if (u.host !== 'wiki' || !/^[\w\-.,'()!&% ]+\.(png|jpe?g|webp)$/i.test(name)) return new Response(null, { status: 400 });
  for (const dir of [path.join(app.getPath('userData'), 'data', 'wiki'), path.join(__dirname, 'data', 'wiki')]) {
    try { return new Response(fs.readFileSync(path.join(dir, name)), { headers: { 'Content-Type': MIME[path.extname(name).toLowerCase()] || 'image/jpeg' } }); } catch {}
  }
  return new Response(null, { status: 404 });
}
const ICON_HOSTS = ['web.poecdn.com', 'assets.poe.ninja', 'poe.ninja', 'www.pathofexile.com', 'cdn.poe2db.tw']; // (poe2db: the gear pictures on the Character tab)
const MIME = { '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif' };
const iconInflight = new Map();
function iconKey(u) { const ext = (path.extname(u.pathname).toLowerCase().match(/^\.(png|webp|jpe?g|gif)$/) || ['.png'])[0]; return crypto.createHash('sha1').update(u.pathname).digest('hex').slice(0, 20) + ext; }
async function serveIcon(request) {
  let u; try { u = new URL(new URL(request.url).searchParams.get('u')); } catch { return new Response(null, { status: 400 }); }
  if (u.protocol !== 'https:' || !ICON_HOSTS.includes(u.host)) return new Response(null, { status: 403 });
  const key = iconKey(u), type = MIME[path.extname(key)] || 'image/png';
  const headers = { 'Content-Type': type, 'Cache-Control': 'max-age=31536000' };
  const cacheDir = path.join(app.getPath('userData'), 'icon-cache');
  for (const dir of [path.join(app.getPath('userData'), 'data', 'icons'), path.join(__dirname, 'data', 'icons'), cacheDir]) {
    try { return new Response(fs.readFileSync(path.join(dir, key)), { headers }); } catch {}
  }
  // not on disk yet: download once (one request per picture even if it's shown many times at once)
  if (!iconInflight.has(key)) iconInflight.set(key, (async () => {
    for (const host of [u.host, ...ICON_HOSTS.filter((h) => h !== u.host)]) {
      try {
        const res = await net.fetch(`https://${host}${u.pathname}${u.search}`, { headers: { 'User-Agent': `PoE2Trailguide/${APP_VERSION}` } });
        if (!res.ok) continue;
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length < 50 || buf.length > 2 * 1024 * 1024) continue;
        fs.mkdirSync(cacheDir, { recursive: true }); fs.writeFileSync(path.join(cacheDir, key), buf);
        return buf;
      } catch {}
    }
    return null;
  })().finally(() => setTimeout(() => iconInflight.delete(key), 1000)));
  const buf = await iconInflight.get(key);
  return buf ? new Response(buf, { headers }) : new Response(null, { status: 404 });
}
function pruneIconCache(max = 4000) { // keep the folder bounded (icons are a few KB each)
  try {
    const dir = path.join(app.getPath('userData'), 'icon-cache');
    const files = fs.readdirSync(dir).map((f) => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs })).sort((a, b) => a.t - b.t);
    for (const { f } of files.slice(0, Math.max(0, files.length - max))) fs.unlinkSync(path.join(dir, f));
  } catch {}
}
const fs = require('fs');
const path = require('path');

// The app used to be called "P4wny PoE2 Companion", and Windows keeps each name's settings and progress in a folder of
// its own. On the first start under the new name they are copied over; the old folder is left as it was.
(function bringOverOldData() {
  const to = app.getPath('userData'), appData = app.getPath('appData'), from = path.join(appData, 'P4wny PoE2 Companion');
  const here = (f) => fs.existsSync(path.join(to, f));
  if (to !== path.join(appData, app.getName()) || here('settings.json') || here('Local Storage') || !fs.existsSync(from)) return;
  const skip = /^(LOCK|Cache|Code Cache|.*GPUCache|.*ShaderCache|Dawn.*Cache|Service Worker|mobalytics)$/;
  // settings.json last: "Local State" holds the key to the trade site's saved login
  for (const name of ['Local Storage', 'Local State', 'Partitions', 'data', 'icon-cache', 'trade', 'settings.json']) {
    try { if (fs.existsSync(path.join(from, name))) fs.cpSync(path.join(from, name), path.join(to, name), { recursive: true, filter: (f) => !skip.test(path.basename(f)) }); }
    catch (e) { console.error('Could not bring over ' + name + ':', e.message); }
  }
})();

const ICON = path.join(__dirname, 'renderer', 'icon.ico');
const APP_VERSION = require('./package.json').version;
const SETTINGS_FILE = () => path.join(app.getPath('userData'), 'settings.json');
const DEFAULTS = {
  logPath: '',
  league: '',
  ninjaBase: 'https://poe.ninja/poe2/api/economy', // swap for your own proxy later
  opacity: 0.94,
  bounds: { width: 480, height: 760 },
  hotkeys: { priceCheck: 'Control+D', timerPause: 'Control+Shift+P', timerFinish: '', timerSplit: '', timerReset: '', economy: 'Control+Shift+E', toggle: 'Control+Shift+Space', clickThrough: 'Control+Shift+X', compact: 'Control+Shift+Down', next: 'Control+Shift+Right', prev: 'Control+Shift+Left' }
};

// a stray error must never pop up a crash dialog over the game: log it and carry on
process.on('uncaughtException', (e) => { try { require('fs').appendFileSync(require('path').join(app.getPath('userData'), 'errors.log'), new Date().toISOString() + ' ' + (e && e.stack || e) + '\n'); } catch {} });
process.on('unhandledRejection', (e) => { try { require('fs').appendFileSync(require('path').join(app.getPath('userData'), 'errors.log'), new Date().toISOString() + ' (promise) ' + (e && e.stack || e) + '\n'); } catch {} });
let win, ecoWin, tray, settings, clickThrough = false, collapsed = false, priceCheck = null;

// ── collapse to a small draggable icon ────────────────────────────────────
// collapsed form: the app icon, or a small speedrun timer when collapsed from the Timer tab
const MINI = { orb: { w: 68, h: 68 }, timer: { w: 318, h: 76 } };
let collapseKind = 'orb';
const mini = () => MINI[collapseKind] || MINI.orb;
const ORB_BOUNDS = (x, y) => ({ x: Math.round(x), y: Math.round(y), width: mini().w, height: mini().h });
// keep a point on a visible screen
function clampToScreen(x, y, w, h) {
  const wa = screen.getDisplayNearestPoint({ x: Math.round(x), y: Math.round(y) }).workArea;
  return { x: Math.min(Math.max(wa.x, x), wa.x + wa.width - w), y: Math.min(Math.max(wa.y, y), wa.y + wa.height - h) };
}
// ── compact mode: a small window with just the zone and the next step ──────
// It remembers its own position and width; its height follows what it shows (reported by the renderer).
let compact = false, compactH = 180, compactW = 360, applying = false;
function compactBounds() {
  const c = settings.compactBounds || settings.bounds, width = compactW = settings.compactBounds?.width || 360;
  return { ...clampToScreen(c.x, c.y, width, compactH), width, height: compactH };
}
function fullBounds() {
  const n = settings.bounds || DEFAULTS.bounds;
  return { ...clampToScreen(n.x, n.y, n.width, n.height), width: n.width, height: n.height };
}
// resize, then set the limits for the form the overlay is in (compact can be made wider, but not taller than its content)
function setOverlayBounds(b) {
  applying = true; // the window's own resize events below are not the user dragging an edge
  try {
    win.setMinimumSize(100, 50); win.setMaximumSize(10000, 10000);
    win.setBounds(b);
    win.setMinimumSize(compact ? 280 : 320, compact ? compactH : 220);
    if (compact) win.setMaximumSize(10000, compactH);
  } finally { applying = false; }
}
function setCompact(on) {
  if (!win || win.isDestroyed()) return;
  if (collapsed) setCollapsed(false);
  if (on === compact) return;
  if (on) settings.bounds = win.getBounds(); else settings.compactBounds = win.getBounds();
  compact = on;
  setOverlayBounds(on ? compactBounds() : fullBounds());
  settings.compact = compact; saveSettings();
  sendOrbState();
  if (tray) buildTray();
}
function fitCompact(h) {
  if (!compact || collapsed || !win || win.isDestroyed() || win.isMinimized()) return;
  const room = screen.getDisplayMatching(win.getBounds()).workAreaSize.height; // tall enough for the setup checklist
  compactH = Math.round(Math.min(Math.max(h, 50), 900, room));
  const b = win.getBounds();
  // Only the height follows the content. The width is the one you chose (compactW), never read back from the window: on
  // screens with fractional scaling (125%, 150%) the window can come back a pixel off, and feeding that in again made it
  // grow a little with every fit. A pixel of difference is not worth another resize.
  if (Math.abs(b.height - compactH) > 1) setOverlayBounds({ x: b.x, y: b.y, width: compactW, height: compactH });
}
function setCollapsed(on, kind) {
  if (!win || win.isDestroyed() || on === collapsed) return;
  if (on) collapseKind = MINI[kind] ? kind : 'orb';
  dragEnd();
  if (on) {
    if (clickThrough) setClickThrough(false);
    const from = win.getBounds();
    if (compact) settings.compactBounds = from; else settings.bounds = from;
    collapsed = true;
    // pinned orb → its fixed spot; otherwise → the overlay's top-left corner
    const target = settings.orbPin || { x: from.x, y: from.y };
    const p = clampToScreen(target.x, target.y, mini().w, mini().h);
    win.setResizable(false);
    win.setMinimumSize(mini().w, mini().h); win.setMaximumSize(mini().w, mini().h); // the collapsed form can never grow
    win.setBounds(ORB_BOUNDS(p.x, p.y));
  } else {
    collapsed = false;
    const n = compact ? compactBounds() : settings.bounds || DEFAULTS.bounds;
    // the overlay opens with its top-left corner where the orb is
    const [bx, by] = win.getPosition(), p = clampToScreen(bx, by, n.width, n.height);
    win.setResizable(true);
    setOverlayBounds({ x: p.x, y: p.y, width: n.width, height: n.height });
  }
  settings.collapsed = collapsed; settings.collapseKind = collapseKind; saveSettings();
  sendOrbState();
  if (tray) buildTray();
}
function sendOrbState() { if (win && !win.isDestroyed()) { win.webContents.send('collapsed', { on: collapsed, kind: collapseKind, compact }); win.webContents.send('orb-pinned', !!settings.orbPin); } }
function setOrbPinned(on) {
  if (on) { const [x, y] = win.getPosition(); settings.orbPin = { x, y }; } else delete settings.orbPin;
  saveSettings(); sendOrbState(); if (tray) buildTray();
}
function orbMenu() {
  Menu.buildFromTemplate([
    { label: 'Open overlay', click: () => setCollapsed(false) },
    { label: settings.orbPin ? 'Unpin icon (allow moving)' : '📌 Pin icon here', click: () => setOrbPinned(!settings.orbPin) },
    { type: 'separator' },
    { label: 'Hide  (' + settings.hotkeys.toggle + ')', click: () => win.hide() },
    { label: 'Quit', click: () => app.quit() }
  ]).popup({ window: win });
}
// Dragging the orb. The renderer only calls dragStart once the pointer has really moved,
// so a plain click never touches the window. Each step sets the full bounds (fixed 56×56),
// which stops Windows display scaling from growing the window, and skips unchanged positions.
let drag = null;
function dragStart() {
  if (!collapsed || settings.orbPin) return;
  dragEnd();
  const c = screen.getCursorScreenPoint(), [wx, wy] = win.getPosition();
  drag = { c, wx, wy, last: '', started: Date.now() };
  drag.timer = setInterval(() => {
    if (!win || win.isDestroyed() || !collapsed || Date.now() - drag.started > 20000) return dragEnd(); // safety stop
    const p = screen.getCursorScreenPoint(), x = drag.wx + p.x - drag.c.x, y = drag.wy + p.y - drag.c.y, key = x + ',' + y;
    if (key === drag.last) return;
    drag.last = key;
    win.setBounds(ORB_BOUNDS(x, y));
  }, 16);
}
function dragEnd() {
  if (!drag) return;
  clearInterval(drag.timer); drag = null;
  if (win && !win.isDestroyed() && collapsed) { const [x, y] = win.getPosition(); const p = clampToScreen(x, y, mini().w, mini().h); win.setBounds(ORB_BOUNDS(p.x, p.y)); }
}

// ── full-size economy tracker (normal window, like poe.ninja) ─────────────
function openEconomy() {
  if (ecoWin && !ecoWin.isDestroyed()) { if (ecoWin.isMinimized()) ecoWin.restore(); ecoWin.show(); ecoWin.focus(); return; }
  const b = settings.ecoBounds || { width: 1180, height: 780 };
  ecoWin = new BrowserWindow({
    width: b.width, height: b.height, x: b.x, y: b.y, minWidth: 760, minHeight: 480,
    title: 'PoE2 Economy — PoE2 Trailguide', icon: ICON, backgroundColor: '#14110d', autoHideMenuBar: true, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  ecoWin.loadFile(path.join(__dirname, 'renderer', 'economy.html'));
  ecoWin.once('ready-to-show', () => ecoWin.show());
  let saveT = null;
  const remember = () => { clearTimeout(saveT); saveT = setTimeout(() => { if (ecoWin && !ecoWin.isDestroyed()) { settings.ecoBounds = ecoWin.getBounds(); saveSettings(); } }, 400); };
  ecoWin.on('moved', remember); ecoWin.on('resized', remember);
  ecoWin.on('closed', () => { clearTimeout(saveT); ecoWin = null; });
  ecoWin.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
}

// ── settings ───────────────────────────────────────────────────────────────
function loadSettings() {
  try {
    const s = JSON.parse(fs.readFileSync(SETTINGS_FILE(), 'utf8'));
    return { ...DEFAULTS, ...s, hotkeys: { ...DEFAULTS.hotkeys, ...(s.hotkeys || {}) } };
  } catch { return JSON.parse(JSON.stringify(DEFAULTS)); }
}
function saveSettings() {
  try { fs.mkdirSync(path.dirname(SETTINGS_FILE()), { recursive: true }); fs.writeFileSync(SETTINGS_FILE(), JSON.stringify(settings, null, 2)); } catch (e) { console.error(e); }
}

// ── window ─────────────────────────────────────────────────────────────────
function createWindow() {
  const b = settings.bounds || DEFAULTS.bounds;
  win = new BrowserWindow({
    width: b.width, height: b.height, x: b.x, y: b.y,
    minWidth: 320, minHeight: 220,
    frame: false, transparent: true, resizable: true,
    alwaysOnTop: true, skipTaskbar: false, show: false,
    backgroundColor: '#00000000',
    title: 'PoE2 Trailguide', icon: ICON,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.setAlwaysOnTop(true, 'screen-saver'); // stay above borderless-fullscreen games
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
  let saveT = null; // debounce: moving fires many events
  const remember = () => {
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      if (win.isDestroyed() || win.isMinimized()) return; // a minimised window reports a position off screen
      if (collapsed) { const [x, y] = win.getPosition(); settings.bubble = { x, y }; } else if (compact) settings.compactBounds = win.getBounds(); else settings.bounds = win.getBounds();
      saveSettings();
    }, 400);
  };
  win.on('moved', remember); win.on('resized', remember);
  win.on('resize', () => { if (compact && !collapsed && !applying && !win.isMinimized()) compactW = win.getBounds().width; }); // you dragged an edge
  win.on('restore', () => win.setAlwaysOnTop(true, 'screen-saver')); // back on top of the game after a minimise
  win.on('resize', () => { if (collapsed && !win.isMinimized()) { const b = win.getBounds(); if (b.width !== mini().w || b.height !== mini().h) win.setBounds(ORB_BOUNDS(b.x, b.y)); } });
  win.webContents.once('did-finish-load', () => { if (settings.compact) setCompact(true); if (settings.collapsed) setCollapsed(true, settings.collapseKind); sendOrbState(); });
  // If the page's process crashes, the see-through window stays on screen but empty, so it looks gone: load it again.
  let crashedAt = 0; // at most twice a minute, so a page that always crashes does not loop
  win.webContents.on('render-process-gone', (_e, d) => {
    if (d.reason === 'clean-exit' || Date.now() - crashedAt < 30000) return;
    crashedAt = Date.now();
    console.error(`The overlay page stopped (${d.reason}), loading it again`);
    if (clickThrough) setClickThrough(false); // the new page would not know it is on
    if (tail) logStatus = startTail(tail.path); // so it is told the zone you are in now
    setTimeout(() => { if (!win.isDestroyed()) win.reload(); }, 500);
  });
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
}

function toggleWindow() {
  if (!win) return;
  if (win.isMinimized()) { win.restore(); return; }
  if (win.isVisible()) win.hide(); else { win.showInactive(); win.setAlwaysOnTop(true, 'screen-saver'); }
}
function setClickThrough(on) {
  if (on && collapsed) return; // the icon must always stay grabbable
  clickThrough = on;
  win.setIgnoreMouseEvents(on, { forward: true });
  if (on) startHotZone(); else stopHotZone();
  win.webContents.send('clickthrough', on);
  buildTray();
}

// ── hotkeys & tray ────────────────────────────────────────────────────────
function registerHotkeys() {
  globalShortcut.unregisterAll();
  const h = settings.hotkeys, fails = [];
  const reg = (acc, fn) => { try { if (acc && !globalShortcut.register(acc, fn)) fails.push(acc); } catch { fails.push(acc); } };
  reg(h.priceCheck, () => priceCheck && priceCheck.trigger());
  reg(h.toggle, toggleWindow);
  reg(h.economy, openEconomy);
  reg(h.timerPause, () => win.webContents.send('timer', 'pause'));
  reg(h.timerFinish, () => win.webContents.send('timer', 'finish'));
  reg(h.timerSplit, () => win.webContents.send('timer', 'split'));
  reg(h.timerReset, () => win.webContents.send('timer', 'reset'));
  reg(h.clickThrough, () => setClickThrough(!clickThrough));
  reg(h.compact, () => setCompact(!compact));
  reg(h.next, () => win.webContents.send('route-step', +1));
  reg(h.prev, () => win.webContents.send('route-step', -1));
  return fails;
}
function buildTray() {
  if (!tray) { tray = new Tray(ICON); tray.setToolTip('PoE2 Trailguide'); tray.on('click', toggleWindow); }
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Show / Hide  (' + settings.hotkeys.toggle + ')', click: toggleWindow },
    { label: collapsed ? 'Expand overlay' : 'Collapse to icon', click: () => setCollapsed(!collapsed) },
    { label: 'Compact mode  (' + settings.hotkeys.compact + ')', type: 'checkbox', checked: compact, click: () => setCompact(!compact) },
    { label: 'Pin icon in place', type: 'checkbox', checked: !!settings.orbPin, enabled: collapsed || !!settings.orbPin, click: () => setOrbPinned(!settings.orbPin) },
    { label: 'Economy tracker  (' + settings.hotkeys.economy + ')', click: openEconomy },
    { label: 'Click-through', type: 'checkbox', checked: clickThrough, click: () => setClickThrough(!clickThrough) },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() }
  ]));
}

// ── Client.txt tailing ────────────────────────────────────────────────────
const ZONE_RE = /You have entered ([^\r\n]+?)\.\s*$/;
// newer PoE2 builds log the zone as "[SCENE] Set Source [Heart of the Tribe]" instead
const SCENE_RE = /\[SCENE\] Set Source \[([^\]\r\n]+)\]/;
const LEVEL_RE = /: (.+?) \(([^)]+)\) is now level (\d+)/;
const GEN_RE = /Generating level (\d+) area "([^"]+)"(?: with seed (\d+))?/;
// spoken lines: "Count Geonor: Easy prey!" (NPCs, bosses, monsters). Chat channels start with # $ % & @ and are skipped.
const SAY_RE = /\[INFO Client \d+\] ([^\s#$%&@:[][^:\r\n]{0,60}): (.+?)\s*$/;
// rewards: ": Faladune has received +10% to [Resistances|Cold Resistance]." / ": You have received 2 Passive Skill Points."
const REWARD_RE = /\[INFO Client \d+\] : (?:(.+?) has|You have) received (.+?)\.\s*$/;
// lines that name a character: level-ups, deaths, personal rewards
const NAME_RE = /\[INFO Client \d+\] : (.+?) (?:\([^)\r\n]+\) is now level \d+|has been slain|has received )[^\r\n]*/;
// ": Collected a Gold Key" (Trial of the Sekhemas)
const SLAIN_RE = /\[INFO Client \d+\] : (.+?) has been slain/;
// ": JimFrost has joined the area." / "...has left the area.": somebody else is in your instance. You never see this for your
// own character, so every name seen here is a friend you are playing with, not you. Their level-ups, deaths and rewards
// show up in your log too, and must not be taken for yours.
const OTHER_RE = /\[INFO Client \d+\] : (.+?) has (?:joined|left) the area\./g;
const others = new Set();
function noteOthers(text) { for (const m of text.matchAll(OTHER_RE)) others.add(m[1]); }
const KEY_RE = /\[INFO Client \d+\] : Collected an? (\w+) Key\b/;
// ": Requires a Silver Key to open": using a key logs nothing, but trying a chest without one does
const NO_KEY_RE = /\[INFO Client \d+\] : Requires an? (\w+) Key to open/;
// "Successfully allocated passive skill id: AscendancyHuntress2Small1, …": you have ascended and are spending the points
// ("unallocated": a respec takes one back)
const ASCEND_RE = /\[INFO Client \d+\] Successfully (allocated|unallocated) passive skill id: (Ascendancy\w+)/;
// ": 3 Death Crystals remaining" (the trial's Escape rooms)
const CRYSTAL_RE = /\[INFO Client \d+\] : (\d+) Death Crystals? remaining/;
// ": The entrance to the Temple of Chaos has been revealed." (a logbook or a character marked it on your map) or
// ": The Eternal Blood Basin has been revealed." (Varric). Passed on as a line spoken by "Map", so route.json can
// listen for it like any other.
const REVEAL_RE = /\[INFO Client \d+\] : (The .+ has been revealed)\./;
// engine / system lines that look the same ("Enumerated adapter: …", "Tile hash: …")
const SAY_NOISE_RE = /^(Enumerated|Tile hash|Doodad hash|Successfully|Connecting|Tried|Unable|Got|Wiping|Found|Attempting|Online)\b/;
let tail = null, catchup = null, logStatus = null;

function candidateLogPaths() {
  const out = [];
  for (const d of 'CDEFGH') {
    for (const p of [
      'Program Files (x86)/Steam/steamapps/common/Path of Exile 2/logs/Client.txt',
      'Program Files/Steam/steamapps/common/Path of Exile 2/logs/Client.txt',
      'SteamLibrary/steamapps/common/Path of Exile 2/logs/Client.txt',
      'Steam/steamapps/common/Path of Exile 2/logs/Client.txt',
      'Games/Steam/steamapps/common/Path of Exile 2/logs/Client.txt',
      'Games/SteamLibrary/steamapps/common/Path of Exile 2/logs/Client.txt',
      'Steam Library/steamapps/common/Path of Exile 2/logs/Client.txt',
      'Program Files (x86)/Grinding Gear Games/Path of Exile 2/logs/Client.txt',
      'Program Files/Grinding Gear Games/Path of Exile 2/logs/Client.txt',
      'Grinding Gear Games/Path of Exile 2/logs/Client.txt',
      'Games/Path of Exile 2/logs/Client.txt'
    ]) out.push(d + ':/' + p);
  }
  return out;
}
// several PoE2 installs can exist (Steam libraries on different drives, standalone):
// use the Client.txt the game wrote most recently
function findLogs() {
  return candidateLogPaths().map((p) => { try { const st = fs.statSync(p); return st.isFile() ? { p, t: st.mtimeMs } : null; } catch { return null; } })
    .filter(Boolean).sort((a, b) => b.t - a.t);
}
function autodetectLog() { return findLogs()[0]?.p || ''; }

function parseLines(text, send) {
  noteOthers(text);
  for (const line of text.split(/\r?\n/)) {
    let m = line.match(GEN_RE);
    if (m) { send('area', { level: +m[1], id: m[2], seed: m[3] || null, time: line.slice(0, 19) }); continue; }
    m = line.match(ZONE_RE) || line.match(SCENE_RE);
    if (m && m[1].trim() !== '(null)') { send('zone', { zone: m[1].trim(), time: line.slice(0, 19) }); continue; }
    m = line.match(KEY_RE);
    if (m) { send('key', { kind: m[1], time: line.slice(0, 19) }); continue; }
    m = line.match(NO_KEY_RE);
    if (m) { send('nokey', { kind: m[1], time: line.slice(0, 19) }); continue; }
    m = line.match(ASCEND_RE);
    if (m) { send('passive', { id: m[2], off: m[1] === 'unallocated', time: line.slice(0, 19) }); continue; }
    m = line.match(CRYSTAL_RE);
    if (m) { send('crystals', { left: +m[1] }); continue; }
    m = line.match(LEVEL_RE);
    if (m && others.has(m[1])) continue;
    if (m) { send('level', { name: m[1], cls: m[2], level: +m[3] }); continue; }
    m = line.match(SLAIN_RE);
    if (m && others.has(m[1])) continue;
    if (m) { send('named', { name: m[1], time: line.slice(0, 19) }); continue; }
    m = line.match(REWARD_RE);
    if (m && m[1] && others.has(m[1])) continue;
    if (m) { send('reward', { who: m[1] || null, text: m[2], time: line.slice(0, 19) }); continue; }
    m = line.match(REVEAL_RE);
    if (m) { send('say', { who: 'Map', text: m[1], time: line.slice(0, 19) }); continue; }
    m = line.match(SAY_RE);
    if (m && !SAY_NOISE_RE.test(m[1])) send('say', { who: m[1], text: m[2], time: line.slice(0, 19) });
  }
}
// Background scan for the "potentially done" hints: spoken lines and rewards from the current character's run
// (since the log last named a different character), each tagged with the zone it happened in. Reads in 4 MB steps and yields
// between them, so the window never stalls; a 60 MB log takes well under a second of work.
async function scanRun(p) {
  if (!p) return [];
  const st = fs.statSync(p), CH = 4 * 1024 * 1024, MAX = 256 * 1024 * 1024, yieldUi = () => new Promise((r) => setImmediate(r));
  const events = [], fd = fs.openSync(p, 'r');
  try {
    // 1. whose log is this? The current character is the last one named in the log; the window starts right
    // after the last line that names somebody else. No other name = same character, however many sessions.
    learnOthers(p);
    let start = Math.max(0, st.size - MAX), cur = null;
    search: for (let end = st.size; end > 0 && st.size - end < MAX;) {
      const from = Math.max(0, end - CH), buf = Buffer.alloc(end - from);
      fs.readSync(fd, buf, 0, buf.length, from);
      const text = buf.toString('latin1'), found = [], re = new RegExp(NAME_RE.source, 'g'); // latin1 keeps string index = byte offset
      let m; while ((m = re.exec(text))) if (!others.has(m[1])) found.push({ name: m[1], at: m.index + m[0].length });
      for (let k = found.length - 1; k >= 0; k--) {
        if (cur === null) cur = found[k].name;
        else if (found[k].name !== cur) {
          const nl = text.indexOf('\n', found[k].at);
          start = from + (nl < 0 ? text.length : nl + 1);
          break search;
        }
      }
      if (from === 0) break;
      end = from + 512; // overlap, so a line cut by the step edge is still seen whole
      await yieldUi();
    }
    // 2. read forward from there, line by line, remembering the zone
    let zone = '', carry = Buffer.alloc(0);
    for (let pos = start; pos < st.size && events.length < 50000;) {
      const buf = Buffer.alloc(Math.min(CH, st.size - pos));
      fs.readSync(fd, buf, 0, buf.length, pos); pos += buf.length;
      const all = Buffer.concat([carry, buf]), nl = pos >= st.size ? all.length - 1 : all.lastIndexOf(10);
      if (nl < 0) { carry = all; continue; }
      carry = all.subarray(nl + 1);
      parseLines(all.subarray(0, nl + 1).toString('utf8'), (t, d) => {
        if (t === 'zone') { zone = d.zone; events.push({ t, d, zone }); }
        else if (t === 'say' || t === 'reward' || t === 'area' || t === 'key' || t === 'nokey' || t === 'passive') events.push({ t, d, zone });
      });
      await yieldUi();
    }
  } finally { fs.closeSync(fd); }
  return events;
}
// the friends seen in the newest part of the log (read before anything decides who is playing)
let learnedFor = '';
function learnOthers(p, force) {
  if (!force && learnedFor === p) return;
  learnedFor = p; others.clear();
  try {
    const st = fs.statSync(p), CH = 4 * 1024 * 1024, MAX = 128 * 1024 * 1024, fd = fs.openSync(p, 'r');
    try {
      for (let end = st.size; end > 0 && st.size - end < MAX; end -= CH) {
        const from = Math.max(0, end - CH), buf = Buffer.alloc(end - from);
        fs.readSync(fd, buf, 0, buf.length, from);
        noteOthers(buf.toString('latin1'));
        if (from === 0) break;
        end += 512; // overlap, so a line cut by the step edge is still seen whole
      }
    } finally { fs.closeSync(fd); }
  } catch (e) { console.error(e); }
}
function stopTail() { if (tail) { fs.unwatchFile(tail.path); tail = null; } }
function startTail(p) {
  stopTail();
  if (!p) return { ok: false, error: 'No Client.txt path set' };
  let st; try { st = fs.statSync(p); } catch { return { ok: false, error: 'File not found: ' + p }; }
  tail = { path: p, pos: st.size };
  learnOthers(p, true); // who is a friend in this log, before anything decides who is playing
  // catch-up: newest zone, area level and character level. Read the log backwards in 4 MB steps
  // (up to 256 MB) until a level-up line is found, so the level is known even after long sessions.
  try {
    let lastZone = null, lastLevel = null, lastArea = null, name = null, fresh = false, done = false, deaths = 0;
    const CH = 4 * 1024 * 1024, MAX = 256 * 1024 * 1024, fd = fs.openSync(p, 'r');
    const ms = (t) => Date.parse(String(t).replace(/\//g, '-').replace(' ', 'T'));
    try {
      for (let end = st.size; end > 0 && st.size - end < MAX && !done; end -= CH) {
        const start = Math.max(0, end - CH), buf = Buffer.alloc(end - start);
        fs.readSync(fd, buf, 0, buf.length, start);
        let text = buf.toString('utf8');
        if (start > 0) text = text.slice(text.indexOf('\n') + 1); // first line may be cut off; the previous step overlaps it
        let z = null, a = null, slain = 0; const ev = [];
        parseLines(text, (t, d) => {
          if (t === 'zone') z = d;
          else if (t === 'area') { a = d; slain = 0; if (d.id === 'G1_1') ev.push({ k: 'start', time: d.time }); }
          else if (t === 'level') ev.push({ k: 'level', name: d.name, d });
          else if (t === 'named') { slain++; ev.push({ k: 'named', name: d.name, slain: true, time: d.time }); }
          else if (t === 'reward' && d.who) ev.push({ k: 'named', name: d.who });
        });
        if (!lastZone) lastZone = z;
        if (!lastArea) { if (a) lastArea = { ...a, deaths: deaths + slain }; else deaths += slain; } // your deaths since you entered the area
        // Who is playing? The newest line that names somebody (a level-up, a death, a reward). The level comes from the newest
        // level-up of that same name. The campaign's first area (G1_1) newer than all of these, with nobody named after it, is a
        // character that has not been named yet (the level-ups further back are somebody else's) - unless it is just the
        // respawn after a death in The Riverbank.
        for (let i = ev.length - 1; i >= 0 && !done; i--) {
          const e = ev[i];
          if (e.k === 'start') {
            const prev = ev[i - 1];
            if (prev && prev.slain && ms(e.time) - ms(prev.time) <= 30000) continue;
            if (!name) fresh = true;
            done = true;
          } else if (!name) { name = e.name; if (e.k === 'level') { lastLevel = e.d; done = true; } }
          else if (e.name !== name) done = true;
          else if (e.k === 'level') { lastLevel = e.d; done = true; }
        }
        if (start === 0) break;
        end += 4096; // small overlap so a line split across steps is still seen whole
      }
    } finally { fs.closeSync(fd); }
    // remembered so the window can ask for it once it's ready (it may still be loading right now)
    catchup = { level: lastLevel, name, fresh, area: lastArea && { ...lastArea, catchup: true }, zone: lastZone && { ...lastZone, catchup: true } };
    if (lastLevel) win.webContents.send('level', lastLevel); else if (name) win.webContents.send('named', { name });
    if (lastArea) win.webContents.send('area', catchup.area);
    if (lastZone) win.webContents.send('zone', catchup.zone);
  } catch (e) { console.error(e); }
  fs.watchFile(p, { interval: 300 }, (cur) => {
    if (!tail) return;
    if (cur.size < tail.pos) tail.pos = 0; // log rotated / truncated
    if (cur.size === tail.pos) return;
    try {
      const from = Math.max(tail.pos, cur.size - 1024 * 1024); // never read more than 1 MB at once
      const fd = fs.openSync(p, 'r'), len = cur.size - from, buf = Buffer.alloc(len);
      try { fs.readSync(fd, buf, 0, len, from); } finally { fs.closeSync(fd); }
      tail.pos = cur.size;
      parseLines(buf.toString('utf8'), (t, d) => win.webContents.send(t, d));
    } catch (e) { console.error(e); }
  });
  return { ok: true, path: p };
}

// ── poe.ninja (cached, polite) ────────────────────────────────────────────
// poe.ninja: asked politely. Every answer is kept for 24 hours (and on disk, so it survives a restart): the app refreshes a price list at most once a day,
// asks the server "has it changed?" first (ETag), sends one request at a time per address, and the manual refresh buttons may go to the server at most every 15 minutes.
const ninjaCache = new Map(); // url -> { at, etag, data }
const ninjaPending = new Map(); // url -> the request in flight
const NINJA_TTL = 24 * 60 * 60 * 1000, NINJA_FORCE_MIN = 15 * 60 * 1000, NINJA_KEEP = 7 * 24 * 60 * 60 * 1000;
const ninjaFile = () => path.join(app.getPath('userData'), 'ninja-cache.json');
let ninjaLoaded = false, ninjaSaveT = null;
function ninjaLoad() {
  if (ninjaLoaded) return; ninjaLoaded = true;
  try { for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(ninjaFile(), 'utf8')))) if (v && v.data && Date.now() - v.at < NINJA_KEEP) ninjaCache.set(k, v); } catch {}
}
function ninjaSave() {
  clearTimeout(ninjaSaveT);
  ninjaSaveT = setTimeout(() => { try { fs.mkdirSync(path.dirname(ninjaFile()), { recursive: true }); fs.writeFileSync(ninjaFile(), JSON.stringify(Object.fromEntries(ninjaCache))); } catch {} }, 3000);
}
// keep caches small: drop entries older than maxAge and cap the count (oldest first)
function prune(map, max = 40, maxAge = 2 * 60 * 60 * 1000) {
  const now = Date.now();
  for (const [k, v] of map) if (now - v.at > maxAge) map.delete(k);
  while (map.size > max) map.delete(map.keys().next().value);
}
async function ninjaGet(rel, force) {
  ninjaLoad();
  const url = settings.ninjaBase.replace(/\/$/, '') + rel;
  const hit = ninjaCache.get(url), age = hit ? Date.now() - hit.at : Infinity;
  if (hit && age < (force ? NINJA_FORCE_MIN : NINJA_TTL)) return { ok: true, data: hit.data, cached: true, at: hit.at };
  if (ninjaPending.has(url)) return ninjaPending.get(url);
  const p = (async () => {
    const headers = { 'User-Agent': `PoE2Trailguide/${APP_VERSION}`, Accept: 'application/json' };
    if (hit && hit.etag) headers['If-None-Match'] = hit.etag;
    try {
      const res = await fetch(url, { headers });
      if (res.status === 304 && hit) { hit.at = Date.now(); ninjaSave(); return { ok: true, data: hit.data, cached: true, at: hit.at }; }
      if (!res.ok) return hit ? { ok: true, data: hit.data, cached: true, stale: true, at: hit.at } : { ok: false, error: `poe.ninja HTTP ${res.status}` };
      const data = await res.json();
      ninjaCache.delete(url); ninjaCache.set(url, { at: Date.now(), etag: res.headers.get('etag'), data }); prune(ninjaCache, 80, NINJA_KEEP); ninjaSave();
      return { ok: true, data, at: Date.now() };
    } catch (e) {
      if (hit) return { ok: true, data: hit.data, cached: true, stale: true, at: hit.at };
      return { ok: false, error: String(e.message || e) };
    }
  })().finally(() => ninjaPending.delete(url));
  ninjaPending.set(url, p);
  return p;
}

// ── IPC ───────────────────────────────────────────────────────────────────
// ── update check: latest GitHub release vs. this version (startup + every 6 h) ──
const REPO = 'raxelz/poe2-trailguide';
let update = null;
const updater = require('./updater.js');
// only the downloaded app updates itself in place; run from source, updating is up to git
const OWN_FILES = () => (app.isPackaged && path.resolve(__dirname) === path.join(process.resourcesPath, 'app') ? __dirname : null);
const verNum = (v) => String(v || '').replace(/^v/i, '').split(/[.-]/).slice(0, 3).map((n) => parseInt(n, 10) || 0);
const newer = (a, b) => { const x = verNum(a), y = verNum(b); for (let i = 0; i < 3; i++) { if (x[i] !== y[i]) return x[i] > y[i]; } return false; };
async function checkUpdate(manual) {
  try {
    const r = await net.fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'PoE2-Trailguide/' + APP_VERSION } });
    if (!r.ok) throw new Error('GitHub HTTP ' + r.status);
    const d = await r.json();
    const asset = (d.assets || []).find((a) => /win64\.zip$/i.test(a.name)) || (d.assets || [])[0];
    const small = OWN_FILES() && (d.assets || []).find((a) => a.name === updater.patchName(process.versions.electron));
    const patch = small ? { url: small.browser_download_url, digest: small.digest || '' } : null;
    const info = { version: String(d.tag_name || '').replace(/^v/i, ''), name: d.name || d.tag_name, notes: String(d.body || '').slice(0, 4000), page: d.html_url, download: asset ? asset.browser_download_url : d.html_url, size: (small || asset)?.size || 0, patch, current: APP_VERSION };
    update = newer(info.version, APP_VERSION) ? info : null;
    if (win && !win.isDestroyed()) win.webContents.send('update', update ? { ...update, skipped: settings.skipVersion === update.version && !manual } : null);
    if (tray && update) tray.setToolTip(`PoE2 Trailguide — update ${update.version} available`);
    return { ok: true, update, current: APP_VERSION };
  } catch (e) { return { ok: false, error: String(e.message || e), current: APP_VERSION }; }
}
ipcMain.handle('update:check', () => checkUpdate(true));
ipcMain.handle('update:get', () => (update ? { ...update, skipped: settings.skipVersion === update.version } : null));
ipcMain.handle('update:download', () => { if (update) shell.openExternal(update.download); });
let installing = false;
ipcMain.handle('update:install', async () => {
  if (!update?.patch || installing) return { ok: false, error: 'nothing to install' };
  installing = true;
  try {
    await updater.install({ appDir: OWN_FILES(), url: update.patch.url, digest: update.patch.digest, version: update.version, fetch: (u) => net.fetch(u),
      progress: (p) => win && !win.isDestroyed() && win.webContents.send('update-progress', p) });
    setTimeout(() => { app.relaunch(); app.quit(); }, 300); // after the page has had its answer
    return { ok: true };
  } catch (e) {
    console.error('Update failed:', e);
    return { ok: false, error: String(e.message || e) };
  } finally { installing = false; }
});
ipcMain.handle('update:page', () => shell.openExternal(update ? update.page : `https://github.com/${REPO}/releases/latest`));
ipcMain.handle('update:skip', (_e, v) => { settings.skipVersion = String(v || ''); saveSettings(); });
app.whenReady().then(() => { setTimeout(() => checkUpdate(false), 8000); setInterval(() => checkUpdate(false), 6 * 3600e3); });

ipcMain.handle('settings:get', () => ({ ...settings, version: APP_VERSION, defaultHotkeys: DEFAULTS.hotkeys }));
ipcMain.handle('settings:set', (_e, patch) => {
  settings = { ...settings, ...patch };
  saveSettings();
  if (patch.hotkeys) { const fails = registerHotkeys(); buildTray(); return { fails }; }
  return {};
});
ipcMain.handle('log:autodetect', () => autodetectLog());
ipcMain.handle('log:pick', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Select Path of Exile 2 Client.txt', filters: [{ name: 'Client.txt', extensions: ['txt'] }], properties: ['openFile'] });
  return r.canceled ? '' : r.filePaths[0];
});
// speedrun timer: every area load since a moment (or since the newest Riverbank start), read backwards from the log
ipcMain.handle('log:areas', (_e, sinceStamp) => {
  const p = settings.logPath; if (!p) return [];
  const out = [], seen = new Set(), CH = 4 * 1024 * 1024, MAX = 256 * 1024 * 1024;
  let st, fd; try { st = fs.statSync(p); fd = fs.openSync(p, 'r'); } catch { return []; }
  try {
    let done = false;
    for (let end = st.size; end > 0 && st.size - end < MAX && !done; end -= CH) {
      const start = Math.max(0, end - CH), buf = Buffer.alloc(end - start);
      fs.readSync(fd, buf, 0, buf.length, start);
      let text = buf.toString('utf8'); if (start > 0) text = text.slice(text.indexOf('\n') + 1);
      const chunk = [];
      for (const line of text.split(/\r?\n/)) {
        const m = line.match(GEN_RE); if (!m) { const l = line.match(LEVEL_RE); if (l) chunk.push({ time: line.slice(0, 19), lvlName: l[1], level: +l[3] }); continue; }
        chunk.push({ time: line.slice(0, 19), id: m[2], level: +m[1] });
      }
      // newest first while walking back
      for (let i = chunk.length - 1; i >= 0; i--) {
        const e = chunk[i];
        if (sinceStamp ? e.time < sinceStamp : false) { done = true; break; }
        const key = e.time + '|' + (e.id || 'L' + e.level + e.lvlName); if (!seen.has(key)) { seen.add(key); out.push(e); }
        if (!sinceStamp && e.id === 'G1_1') { done = true; break; }
      }
      if (start === 0) break;
      end += 4096;
    }
  } finally { fs.closeSync(fd); }
  if (!sinceStamp && !out.some((e) => e.id === 'G1_1')) return []; // no campaign start found
  return out.reverse();
});
ipcMain.handle('log:scan', () => scanRun(tail?.path || settings.logPath).catch((e) => { console.error(e); return []; }));
ipcMain.handle('log:catchup', () => ({ ...(catchup || {}), status: logStatus }));
ipcMain.handle('log:start', (_e, p) => { settings.logPath = p; saveSettings(); return (logStatus = startTail(p)); });
ipcMain.handle('ninja:get', (_e, rel, force) => ninjaGet(rel, !!force));
// data files: a copy in <userData>/data/ overrides the bundled one (lets you update the route for new patches)
ipcMain.handle('data:get', (_e, name) => {
  if (!/^[a-z-]+$/.test(name)) return null; // letters and dashes only (item-art), so a name cannot point outside the folder
  for (const dir of [path.join(app.getPath('userData'), 'data'), path.join(__dirname, 'data')]) {
    try { return JSON.parse(fs.readFileSync(path.join(dir, name + '.json'), 'utf8')); } catch {}
  }
  return null;
});
// The hover card on the Market tab (data/item-info.json, shipped with the app). When an item turns up that the shipped list does not know (a new league),
// the app downloads the game data once and keeps the result in <userData>/data/item-info.json, which data:get prefers. It asks at most once a month, so nothing is fetched while you hover.
try { // a newer list shipped with an update replaces an older downloaded copy
  const mine = path.join(app.getPath('userData'), 'data', 'item-info.json');
  if (fs.statSync(mine).mtimeMs < fs.statSync(path.join(__dirname, 'data', 'item-info.json')).mtimeMs) fs.unlinkSync(mine);
} catch {}
ipcMain.handle('itemInfo:refresh', async () => {
  const dir = path.join(app.getPath('userData'), 'data'), stamp = path.join(dir, 'item-info.at');
  try { if (Date.now() - Number(fs.readFileSync(stamp, 'utf8')) < 30 * 24 * 60 * 60 * 1000) return false; } catch {}
  try {
    fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(stamp, String(Date.now())); // marked first, so a failed try is not repeated until next month
    const { compact, SOURCE, AUGMENTS } = require('./iteminfo');
    const res = await fetch(SOURCE, { headers: { 'User-Agent': `PoE2Trailguide/${APP_VERSION}` } });
    if (!res.ok) return false;
    let aug = null; try { const ar = await fetch(AUGMENTS, { headers: { 'User-Agent': `PoE2Trailguide/${APP_VERSION}` } }); if (ar.ok) aug = await ar.json(); } catch {} // without it the cards just lack the socket effects
    const out = compact(await res.json(), aug);
    if (Object.keys(out).length < 200) return false; // not the list we expected
    fs.writeFileSync(path.join(dir, 'item-info.json'), JSON.stringify(out));
    return true;
  } catch { return false; }
});
// The game's build planner: <Documents>\\My Games\\Path of Exile 2\\BuildPlanner\\*.build (JSON, made by the game or imported from a guide site),
// and which build each character has picked: poe2_production_Config.ini, "active_builds=[{"character":…,"path":"file:…x.build"}]".
// Everything in a .build file is somebody else's text: the renderer escapes it.
// the picture of an item named in a build (data/item-art.json: name -> picture path), or '' when the name is not known
const GENERIC_GEAR = new Set(['ring', 'belt', 'amulet', 'helm', 'helmet', 'gloves', 'boots', 'body armour', 'weapon', 'shield', 'bow', 'staff', 'wand', 'quiver', 'focus', 'flask', 'charm', 'jewel']);
let itemArt = null;
function artFor(name, unique) {
  if (!itemArt) { try { itemArt = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'item-art.json'), 'utf8')); } catch { itemArt = { bases: {}, uniques: {} }; } }
  const n = String(name || '').toLowerCase().trim(); if (!n || GENERIC_GEAR.has(n)) return ''; // a bare "Ring" or "Boots" says nothing about which one
  let p = (unique && itemArt.uniques[n]) || itemArt.bases[n] || itemArt.uniques[n];
  if (!p) { let best = ''; for (const k in itemArt.bases) if (k.length > best.length && k.length >= 8 && n.includes(k)) best = k; if (best) p = itemArt.bases[best]; } // "Keen Greatsword of the Whale": its base type
  return p ? 'https://cdn.poe2db.tw/image/Art/2DItems/' + p.split('/').map(encodeURIComponent).join('/') + '.webp' : '';
}
// the lines under an item's name in a build ("1. +140 to maximum Life"): what the build's author wants on it
// the level a base item needs (data/item-art.json "req"), found like its picture: by its name, or the base type inside a longer name
function reqFor(name) {
  artFor('', false);
  const n = String(name || '').toLowerCase().trim(), r = itemArt.req || {};
  if (!n || GENERIC_GEAR.has(n)) return 0;
  if (r[n]) return r[n];
  let best = ''; for (const k in r) if (k.length > best.length && k.length >= 8 && n.includes(k)) best = k;
  return best ? r[best] : 0;
}
// a skill or support gem named in a build ("Metadata/Items/Gems/SupportGemBrutalityTwo"): its name and picture
function gemOf(id) {
  artFor('', false); // loads the data
  const k = String(id || '').split('/').pop().toLowerCase(), g = (itemArt.gems || {})[k];
  const name = g ? g[0] : String(id || '').split('/').pop().replace(/^(?:Unique)?(?:SkillGem|SupportGem)/, '').replace(/([a-z])([A-Z])/g, '$1 $2').slice(0, 60);
  return { name, art: g ? 'https://cdn.poe2db.tw/image/Art/2DItems/' + g[1].split('/').map(encodeURIComponent).join('/') + '.webp' : '' };
}
function modsOf(t) { return String(t || '').split(/\r?\n/).slice(1).map((l) => l.replace(/^\s*\d+\.?\s*/, '').trim().slice(0, 120)).filter(Boolean).slice(0, 12); }
function readBuilds() {
  const os = require('os');
  const roots = [path.join(app.getPath('documents'), 'My Games', 'Path of Exile 2'), path.join(os.homedir(), 'OneDrive', 'Documents', 'My Games', 'Path of Exile 2'), path.join(os.homedir(), 'Documents', 'My Games', 'Path of Exile 2')];
  const dir = roots.find((d) => fs.existsSync(path.join(d, 'BuildPlanner')) || fs.existsSync(path.join(d, 'poe2_production_Config.ini')));
  if (!dir) return { dir: '', builds: [], active: [] };
  const builds = [];
  try {
    for (const f of fs.readdirSync(path.join(dir, 'BuildPlanner'))) {
      if (!/\.build$/i.test(f)) continue;
      try {
        const p = path.join(dir, 'BuildPlanner', f), st = fs.statSync(p);
        if (st.size > 2e6) continue;
        const j = JSON.parse(fs.readFileSync(p, 'utf8'));
        const gear = (Array.isArray(j.inventory_slots) ? j.inventory_slots : []).map((x) => { const item = (String(x.additional_text || '').split('\n')[0] || String(x.unique_name || '')).slice(0, 80); return ({ slot: String(x.inventory_id || ''), item, art: artFor(item, !!x.unique_name), req: reqFor(item), mods: modsOf(x.additional_text), from: +(x.level_interval || [])[0] || 0, to: +(x.level_interval || [])[1] || 100 }); });
        const skills = (Array.isArray(j.skills) ? j.skills : []).slice(0, 40).map((x) => ({ ...gemOf(x.id), from: +(x.level_interval || [])[0] || 0, to: +(x.level_interval || [])[1] || 100, supports: (Array.isArray(x.support_skills) ? x.support_skills : []).slice(0, 12).map((y) => gemOf(y.id)) }));
        builds.push({ file: f.replace(/\.build$/i, ''), name: String(j.name || f.replace(/\.build$/i, '')).trim().slice(0, 120), author: String(j.author || '').slice(0, 60), link: /^https:\/\//.test(j.link || '') ? j.link : '', asc: String(j.ascendancy || '').slice(0, 40), passives: Array.isArray(j.passives) ? j.passives.length : 0, gear, skills, time: st.mtimeMs });
      } catch {}
    }
  } catch {}
  let active = [];
  try {
    const m = /^active_builds=(.*)$/m.exec(fs.readFileSync(path.join(dir, 'poe2_production_Config.ini'), 'utf8'));
    if (m) active = JSON.parse(m[1].trim()).map((a) => ({ character: String(a.character || ''), file: decodeURIComponent(path.posix.basename(String(a.path || '').replace(/\\/g, '/'))).replace(/\.build$/i, '') })).filter((a) => a.character);
  } catch {}
  builds.sort((a, b) => b.time - a.time);
  return { dir, builds, active };
}
// import a build file (.build, as Maxroll and Mobalytics export it) into the game's BuildPlanner folder, where the game and this app both read it.
// Pure on purpose (the folders and the file system come in as arguments), so it can be tried without the app.
const looksLikeBuild = (j) => !!(j && typeof j === 'object' && !Array.isArray(j) && (Array.isArray(j.skills) || Array.isArray(j.inventory_slots) || Array.isArray(j.passives)) && (j.ascendancy || j.name));
function importBuildFile(roots, fileName, text, fs, path) {
  text = String(text || '').replace(/^\uFEFF/, '');
  if (text.length > 2e6) return { ok: false, error: 'That file is too big for a build (over 2 MB).' };
  let j; try { j = JSON.parse(text); } catch { return { ok: false, error: 'That is not a build file: it could not be read.' }; }
  if (!looksLikeBuild(j)) return { ok: false, error: 'That does not look like a Path of Exile 2 build file (no skills, gear or passives in it).' };
  const dir = roots.find((d) => fs.existsSync(path.join(d, 'BuildPlanner')) || fs.existsSync(d));
  if (!dir) return { ok: false, error: 'The game\u2019s folder was not found (Documents\\My Games\\Path of Exile 2). Start the game once, then try again.' };
  const planner = path.join(dir, 'BuildPlanner');
  const stem = (String(fileName || '').replace(/^.*[\\/]/, '').replace(/\.(build|json)$/i, '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim() || String(j.name || 'Imported build').replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').trim() || 'Imported build').slice(0, 80);
  const safe = (s) => (/^(con|prn|aux|nul|comd|lptd)$/i.test(s) ? 'Build ' + s : s).replace(/[. ]+$/, '') || 'Imported build'; // Windows does not allow these names
  fs.mkdirSync(planner, { recursive: true });
  for (let n = 1; n < 100; n++) {
    const file = n === 1 ? safe(stem) : safe(stem) + ' (' + n + ')', p = path.join(planner, file + '.build');
    if (fs.existsSync(p)) { let same = false; try { same = fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '') === text; } catch {} if (same) return { ok: true, file, name: String(j.name || file).slice(0, 120), existed: true }; continue; }
    fs.writeFileSync(p, text, 'utf8');
    return { ok: true, file, name: String(j.name || file).slice(0, 120) };
  }
  return { ok: false, error: 'Too many builds with this name already.' };
}
ipcMain.handle('builds:import', async (_e, given) => {
  try {
    let name, text;
    if (given && typeof given.text === 'string') { name = String(given.name || ''); text = given.text; }
    else if (given && typeof given.download === 'string') { // a file in the Downloads folder, by its name only
      const f = path.basename(given.download); if (!/\.build$/i.test(f)) return { ok: false, error: 'That is not a build file.' };
      const p = path.join(app.getPath('downloads'), f); if (fs.statSync(p).size > 2e6) return { ok: false, error: 'That file is too big for a build (over 2 MB).' };
      name = f; text = fs.readFileSync(p, 'utf8');
    } else {
      const r = await dialog.showOpenDialog(win, { title: 'Choose a build file', filters: [{ name: 'Path of Exile 2 build', extensions: ['build', 'json'] }], properties: ['openFile'] });
      if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
      const p = r.filePaths[0]; if (fs.statSync(p).size > 2e6) return { ok: false, error: 'That file is too big for a build (over 2 MB).' };
      name = path.basename(p); text = fs.readFileSync(p, 'utf8');
    }
    const os = require('os');
    return importBuildFile([path.join(app.getPath('documents'), 'My Games', 'Path of Exile 2'), path.join(os.homedir(), 'OneDrive', 'Documents', 'My Games', 'Path of Exile 2'), path.join(os.homedir(), 'Documents', 'My Games', 'Path of Exile 2')], name, text, fs, path);
  } catch (e) { return { ok: false, error: String(e.message || e) }; }
});
// build files that land in the Downloads folder (Mobalytics' "Download Build File", for example): listed in the Build card, and announced when one arrives
function peekBuild(p) {
  try {
    const st = fs.statSync(p); if (!st.isFile() || st.size > 2e6) return null;
    const j = JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '')); if (!looksLikeBuild(j)) return null;
    return { file: path.basename(p), name: String(j.name || path.basename(p, '.build')).slice(0, 120), asc: String(j.ascendancy || '').slice(0, 40), time: st.mtimeMs };
  } catch { return null; }
}
ipcMain.handle('builds:downloads', () => {
  try {
    const dir = app.getPath('downloads'), out = [];
    for (const f of fs.readdirSync(dir)) { if (!/\.build$/i.test(f)) continue; const b = peekBuild(path.join(dir, f)); if (b && Date.now() - b.time < 14 * 864e5) out.push(b); }
    return out.sort((a, b) => b.time - a.time).slice(0, 5);
  } catch { return []; }
});
function watchDownloads() {
  const dir = app.getPath('downloads'), timers = {}, told = new Set();
  try {
    const w = fs.watch(dir, (_e, name) => {
      if (!name || !/\.build$/i.test(name)) return; // a browser writes a temporary name first and renames it when the download is done
      clearTimeout(timers[name]);
      timers[name] = setTimeout(() => {
        const b = peekBuild(path.join(dir, name)), key = b && b.file + b.time;
        if (b && Date.now() - b.time < 60000 && !told.has(key)) { told.add(key); if (win && !win.isDestroyed()) win.webContents.send('build-found', b); }
      }, 1200);
    });
    w.on('error', () => {});
  } catch {}
}
ipcMain.handle('builds:get', () => { try { return readBuilds(); } catch { return { dir: '', builds: [], active: [] }; } });
ipcMain.handle('data:folder', () => { const d = path.join(app.getPath('userData'), 'data'); fs.mkdirSync(d, { recursive: true }); shell.openPath(d); return d; });
ipcMain.handle('clip:write', (_e, text) => { clipboard.writeText(String(text)); return true; });
ipcMain.handle('open', (_e, url) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); });
ipcMain.handle('win:hide', () => win.hide());
ipcMain.handle('win:minimize', () => win.minimize()); // a real minimise: it stays on the taskbar
ipcMain.handle('win:economy', () => openEconomy());
// which hotkeys are really active (false = another program has that key)
ipcMain.handle('hotkeys:status', () => Object.fromEntries(Object.entries(settings.hotkeys).filter(([, a]) => a).map(([k, a]) => { try { return [k, globalShortcut.isRegistered(a)]; } catch { return [k, false]; } })));
ipcMain.handle('win:collapse', (_e, on, kind) => setCollapsed(!!on, kind));
ipcMain.handle('win:collapsed', () => ({ on: collapsed, kind: collapseKind, compact }));
ipcMain.handle('win:compact', (_e, on) => setCompact(!!on));
ipcMain.on('win:compact-height', (_e, h) => fitCompact(+h || 0));
ipcMain.on('drag:start', () => dragStart());
ipcMain.on('drag:end', () => dragEnd());
ipcMain.on('orb:menu', () => orbMenu());
ipcMain.handle('orb:pin', (_e, on) => setOrbPinned(!!on));
ipcMain.handle('win:pin', (e, on) => { const w = BrowserWindow.fromWebContents(e.sender); if (w) w.setAlwaysOnTop(!!on, on ? 'screen-saver' : undefined); return !!on; });
ipcMain.handle('win:quit', () => app.quit());
ipcMain.handle('win:clickthrough', (_e, on) => setClickThrough(!!on));
// While click-through is on, the header buttons stay clickable: we poll the cursor and
// switch mouse input back on only while it's over that area (reported by the renderer).
let hotRect = null, hotTimer = null, hotOn = false;
ipcMain.on('win:hot-rect', (_e, r) => { hotRect = r; });
function startHotZone() {
  stopHotZone();
  hotTimer = setInterval(() => {
    if (!clickThrough || !win || win.isDestroyed() || !win.isVisible() || !hotRect) return;
    const p = screen.getCursorScreenPoint(), b = win.getContentBounds();
    const x = p.x - b.x, y = p.y - b.y;
    const over = x >= hotRect.x && x <= hotRect.x + hotRect.w && y >= hotRect.y && y <= hotRect.y + hotRect.h;
    if (over !== hotOn) { hotOn = over; win.setIgnoreMouseEvents(!over, { forward: true }); }
  }, 120);
}
function stopHotZone() { if (hotTimer) clearInterval(hotTimer); hotTimer = null; hotOn = false; }

// ── run from source: pick up edits while running ──────────────────────────
// Only for `npm start`, never the packaged app. A changed page or data file reloads the windows; a changed main-process
// file restarts the app. A file that doesn't parse (saved half-way) is left alone until its next save.
function watchSource() {
  if (app.isPackaged) return;
  const seen = new Map(); // file -> last change. Windows also reports files that were merely read.
  const mtime = (f) => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } };
  const parses = (f) => {
    try {
      const text = fs.readFileSync(f, 'utf8');
      if (f.endsWith('.json')) JSON.parse(text); else if (f.endsWith('.js')) new (require('vm').Script)(text);
      return true;
    } catch (e) { console.error(`Not reloading, ${path.basename(f)}: ${e.message}`); return false; }
  };
  let timer = null, restart = false;
  const apply = () => {
    if (restart) { app.relaunch(); app.quit(); return; }
    if (clickThrough) setClickThrough(false); // the new page would not know it is on
    if (tail) logStatus = startTail(tail.path); // so the new page is told the zone you are in now, not the one at startup
    win.webContents.once('did-finish-load', () => setTimeout(() => win.webContents.send('toast', 'Reloaded with the latest changes'), 1500));
    for (const w of BrowserWindow.getAllWindows()) if (w.webContents.getURL().startsWith('file:')) w.webContents.reloadIgnoringCache();
  };
  const watch = (dir, wanted, needsRestart) => {
    for (const name of fs.readdirSync(dir)) if (wanted.test(name)) seen.set(path.join(dir, name), mtime(path.join(dir, name)));
    fs.watch(dir, (_e, name) => {
      if (!name || !wanted.test(name)) return;
      const f = path.join(dir, name), t = mtime(f);
      if (!t || t === seen.get(f) || !parses(f)) return;
      seen.set(f, t); restart = restart || needsRestart;
      clearTimeout(timer); timer = setTimeout(apply, 500); // several files saved together = one reload
    });
  };
  watch(__dirname, /^(main|preload|pricecheck|ratelimit|alerts|updater)\.js$/, true);
  watch(path.join(__dirname, 'renderer'), /\.(js|css|html)$/, false);
  watch(path.join(__dirname, 'data'), /\.json$/, false);
}

// ── lifecycle ─────────────────────────────────────────────────────────────
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { win.show(); win.focus(); } });
  app.whenReady().then(() => {
    protocol.handle('p4icon', serveIcon);
    protocol.handle('p4data', serveData);
    pruneIconCache();
    if (OWN_FILES()) updater.tidy(OWN_FILES());
    settings = loadSettings();
    priceCheck = require('./pricecheck.js')({ app, getSettings: () => settings, saveSettings, preload: path.join(__dirname, 'preload.js'), rendererDir: path.join(__dirname, 'renderer'),
      toast: (m) => win && !win.isDestroyed() && win.webContents.send('toast', m) });
    createWindow();
    buildTray();
    const fails = registerHotkeys();
    watchSource(); watchDownloads();
    win.webContents.once('did-finish-load', () => {
      if (fails.length) win.webContents.send('toast', 'Hotkey taken by another app: ' + fails.join(', '));
      const logs = findLogs(), saved = logs.find((l) => l.p.toLowerCase() === (settings.logPath || '').replace(/\\/g, '/').toLowerCase());
      let savedT = saved?.t; if (settings.logPath && !saved) { try { savedT = fs.statSync(settings.logPath).mtimeMs; } catch { savedT = 0; } }
      if (logs[0] && (!settings.logPath || (logs[0].t - (savedT || 0) > 60 * 60 * 1000 && Date.now() - (savedT || 0) > 24 * 60 * 60 * 1000))) {
        var switchedFrom = settings.logPath && settings.logPath !== logs[0].p ? settings.logPath : null;
        settings.logPath = logs[0].p; saveSettings();
      }
      logStatus = settings.logPath ? startTail(settings.logPath) : { ok: false, error: 'Client.txt not found — set it in Settings' };
      if (switchedFrom) logStatus.switchedFrom = switchedFrom;
      win.webContents.send('log-status', logStatus);
    });
  });
  app.on('will-quit', () => { globalShortcut.unregisterAll(); stopTail(); stopHotZone(); dragEnd(); });
  app.on('window-all-closed', () => app.quit());
}
