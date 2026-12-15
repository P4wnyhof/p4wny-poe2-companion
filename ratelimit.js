// Keeps the app inside the trade site's rate limits, which punish going over with a ban that grows (60 s, then minutes,
// then up to half an hour). The site sends its rules in the response headers, e.g. "5:10:60,15:60:300" (hits : seconds :
// ban seconds) and the current count, "3:10:0,…". This limiter:
//  - counts a request the moment it is SENT, so requests that are still in flight count too
//  - keeps one hit below each limit as a margin, because other things on the same connection (a browser tab on the trade
//    site, other tools) use the same allowance
//  - reads the site's own count too, so that other use is noticed
//  - can be saved and loaded, so restarting the app does not make it forget a ban or the last requests
'use strict';

// until the site has told us its rules: cautious ones in the usual shape
const DEFAULT_RULES = [[5, 10], [15, 60], [30, 300]];

module.exports = function createLimiter(now = Date.now) {
  const L = {};
  const get = (k) => L[k] || (L[k] = { until: 0, rules: DEFAULT_RULES.map((r) => r.slice()), hist: [], state: [], stateAt: 0 });
  const parse = (s) => String(s || '').split(',').filter(Boolean).map((r) => r.split(':').map(Number)).filter((r) => r.length >= 2 && r.every((n) => Number.isFinite(n)));

  return {
    // ms to wait before the next request of this kind stays inside every rule (0 = go now)
    wait(kind) {
      const l = get(kind), t = now();
      l.hist = l.hist.filter((x) => t - x < 3600e3);
      let w = Math.max(0, l.until - t);
      for (const [hits, period] of l.rules) {
        const allowed = Math.max(1, hits - 1); // one below the limit
        const since = (ms) => l.hist.filter((x) => t - x < ms);
        const recent = since(period * 1000);
        if (recent.length >= allowed) w = Math.max(w, recent[recent.length - allowed] + period * 1000 - t + 50);
        // the site's own count at the last answer, plus what we sent after it (other users of the connection show up here)
        const st = l.state.find((s) => s[1] === period);
        if (st && t - l.stateAt < period * 1000) {
          const mine = l.hist.filter((x) => x > l.stateAt).length;
          if (st[0] + mine >= allowed) w = Math.max(w, l.stateAt + period * 1000 - t + 50);
        }
      }
      return Math.ceil(w);
    },
    // a request is about to be sent
    start(kind) { get(kind).hist.push(now()); },
    // the answer: learn the rules, the count and any ban
    note(kind, headers, status) {
      const l = get(kind), h = headers || {}, t = now();
      const rules = parse(h['x-rate-limit-ip'] || h['x-rate-limit-account']);
      if (rules.length) l.rules = rules;
      const state = parse(h['x-rate-limit-ip-state'] || h['x-rate-limit-account-state']);
      if (state.length) { l.state = state; l.stateAt = t; }
      for (const s of state) if (s[2] > 0) l.until = Math.max(l.until, t + s[2] * 1000);
      if (status === 429) l.until = Math.max(l.until, t + (+h['retry-after'] || 60) * 1000);
    },
    // for saving between runs
    save() {
      const t = now(), out = {};
      for (const k of Object.keys(L)) out[k] = { until: L[k].until > t ? L[k].until : 0, rules: L[k].rules, hist: L[k].hist.filter((x) => t - x < 300e3) };
      return out;
    },
    load(o) {
      if (!o || typeof o !== 'object') return;
      for (const k of Object.keys(o)) {
        const s = o[k]; if (!s || typeof s !== 'object') continue;
        const l = get(k);
        if (Number.isFinite(s.until)) l.until = s.until;
        if (Array.isArray(s.rules) && s.rules.length && s.rules.every((r) => Array.isArray(r) && r.length >= 2)) l.rules = s.rules;
        if (Array.isArray(s.hist)) l.hist = s.hist.filter(Number.isFinite);
      }
    }
  };
};
