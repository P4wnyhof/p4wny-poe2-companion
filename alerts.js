// ── Item alerts: re-run a saved trade search in the background, ping when something new is listed ──
// An alert is the price check's own query (item + the mods you left ticked) plus an optional top price.
// Every few minutes the app asks the trade site for the cheapest matches (one request); when ids appear
// that it has not seen before, it fetches them and tells you: Windows notification, overlay toast, beep.
const { Notification, shell } = require('electron');

const MAX_ALERTS = 10;
const CURRENCY = { exalted: 'Exalted Orb', divine: 'Divine Orb', chaos: 'Chaos Orb', aug: 'Orb of Augmentation', transmute: 'Orb of Transmutation', regal: 'Regal Orb', vaal: 'Vaal Orb', alch: 'Orb of Alchemy', annul: 'Orb of Annulment', mirror: 'Mirror of Kalandra' };
const curName = (id) => CURRENCY[id] || String(id || '').replace(/[-_]/g, ' ');

module.exports = function setupAlerts({ ipcMain, getSettings, saveSettings, toast, openSite, searchIds, fetchListings, tradeLeague, log }) {
  const list = () => { const S = getSettings(); if (!Array.isArray(S.alerts)) S.alerts = []; return S.alerts; };
  const minutes = () => Math.min(60, Math.max(1, Number(getSettings().alertMinutes) || 3));

  // the saved search plus the price ceiling; "option: null" means any currency, converted to Exalted
  function buildQuery(a) {
    const q = JSON.parse(JSON.stringify(a.query || {}));
    q.query = q.query || {}; q.query.filters = q.query.filters || {};
    if (a.max > 0) {
      const price = { max: a.max }; if (a.option) price.option = a.option;
      q.query.filters.trade_filters = { filters: { ...(q.query.filters.trade_filters?.filters || {}), price } };
    }
    q.sort = { price: 'asc' };
    return q;
  }
  const priceText = (p) => (p ? `${Math.round(p.amount * 100) / 100} ${curName(p.currency)}` : 'no price');

  function ping(a, fresh) {
    const best = fresh.filter((l) => l.price).sort((x, y) => x.price.amount - y.price.amount)[0] || fresh[0];
    const more = fresh.length > 1 ? ` (+${fresh.length - 1} more)` : '';
    const body = `${priceText(best.price)}${best.online ? ' · seller online' : ''}${more}`;
    a.last = { text: priceText(best.price) + more, at: Date.now() };
    toast(`🔔 ${a.name} listed — ${body}`);
    try {
      if (Notification.isSupported()) {
        const n = new Notification({ title: `🔔 ${a.name} listed`, body, silent: true });
        n.on('click', () => a.url && openSite(a.url));
        n.show();
      }
    } catch (e) { log('alert notification failed', String(e)); }
    if (getSettings().alertSound !== false) { try { shell.beep(); setTimeout(() => shell.beep(), 250); } catch {} }
  }

  let checking = false;
  async function check(a) {
    if (checking) return; checking = true;
    try {
      a.league = a.league || await tradeLeague();
      const s = await searchIds(buildQuery(a), a.league);
      if (!s.ok) {
        a.error = s.error || 'Could not check';
        // rate limited: try again soon instead of waiting the whole interval
        a.lastCheck = s.limited ? Date.now() - Math.max(0, minutes() * 60e3 - (s.limited + 5) * 1000) : Date.now();
        return;
      }
      a.error = ''; a.lastCheck = Date.now(); a.total = s.total; a.url = s.url;
      const seen = new Set(a.seen || []);
      if (!a.seen) { a.seen = s.ids; return; } // first look: what is already listed is not news
      const fresh = s.ids.filter((id) => !seen.has(id));
      if (!fresh.length) return;
      const f = await fetchListings(fresh, s.id);
      if (!f.ok) { a.error = f.error || 'Could not read the new listings'; return; } // not marked seen: try again next round
      a.seen = [...new Set([...s.ids, ...a.seen])].slice(0, 60);
      a.hits = (a.hits || 0) + fresh.length;
      ping(a, f.listings.length ? f.listings : [{ price: null }]);
    } catch (e) { a.error = String(e && e.message || e); log('alert check failed', String(e && e.stack || e)); }
    finally { checking = false; saveSettings(); }
  }

  // every 20 s: check the alert that has waited longest (one at a time keeps the trade site's rate limit happy)
  function tick() {
    if (checking) return;
    const due = list().filter((a) => !a.paused && Date.now() - (a.lastCheck || 0) >= minutes() * 60e3).sort((x, y) => (x.lastCheck || 0) - (y.lastCheck || 0))[0];
    if (due) check(due);
  }
  setInterval(tick, 20e3);
  setTimeout(tick, 15e3);

  const view = (a) => ({ id: a.id, name: a.name, icon: a.icon || '', max: a.max || 0, option: a.option || '', paused: !!a.paused, total: a.total ?? null, lastCheck: a.lastCheck || 0, hits: a.hits || 0, error: a.error || '', last: a.last || null, league: a.league || '', watching: !!a.seen });
  const find = (id) => list().find((a) => a.id === id);

  ipcMain.handle('alerts:list', () => ({ alerts: list().map(view), minutes: minutes(), sound: getSettings().alertSound !== false }));
  ipcMain.handle('alerts:add', async (_e, d) => {
    if (list().length >= MAX_ALERTS) return { ok: false, error: `You can keep ${MAX_ALERTS} alerts at a time — remove one first.` };
    if (!d || !d.query || !d.query.query) return { ok: false, error: 'Nothing to watch yet — price check an item first.' };
    const max = Number(d.max) > 0 ? Number(d.max) : 0, option = ['divine', 'chaos', 'exalted'].includes(d.option) ? d.option : '';
    const a = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: String(d.name || 'Item').slice(0, 80), icon: String(d.icon || '').slice(0, 300), query: d.query, max, option, league: d.league || '', paused: false, seen: null, hits: 0, lastCheck: 0, created: Date.now() };
    list().push(a); saveSettings();
    check(a); // first look right away: it records what is already listed, so only newcomers ping you
    return { ok: true, id: a.id };
  });
  ipcMain.handle('alerts:remove', (_e, id) => { const S = getSettings(); S.alerts = list().filter((a) => a.id !== id); saveSettings(); });
  ipcMain.handle('alerts:pause', (_e, id, on) => { const a = find(id); if (a) { a.paused = !!on; if (!on) a.lastCheck = 0; saveSettings(); } });
  ipcMain.handle('alerts:open', (_e, id) => { const a = find(id); if (a && a.url) openSite(a.url); });
  ipcMain.handle('alerts:now', (_e, id) => { const a = find(id); if (a) check(a); });
  ipcMain.handle('alerts:config', (_e, c) => {
    const S = getSettings();
    if (c && c.minutes != null) S.alertMinutes = Math.min(60, Math.max(1, Math.round(Number(c.minutes)) || 3));
    if (c && c.sound != null) S.alertSound = !!c.sound;
    saveSettings();
  });
  return { check, list };
};
