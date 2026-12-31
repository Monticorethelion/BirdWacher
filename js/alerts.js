// Phone alerts (1.32.0, Monti 2026-12-31: "Rare bird sightings would have notifications, maybe your seed running out too").
//
// The game knows ahead what will happen while it is closed: its rules are deterministic from the save (js/engine.js) and
// nothing the player does can change while the app is shut. So a copy of the game is played forward a week, and each
// rare bird report, rare bird dropping in and empty feeder in it is booked as an Android notification
// (android/.../AlertsPlugin.java). The plan is redrawn whenever the player changes something, and booked again when the
// game goes to the background. While the game is on screen nothing pops up: it says its news itself.
//
// planAlerts() is pure (no DOM, no storage) so the tests can run it in Node; the rest talks to the phone.
import * as E from './engine.js';
import { BIRD_BY_ID, REGIONS } from './data/birds.js';

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const KEY = 'porchlight.alerts';
/** The kinds of alert, each with its own switch in Settings (and its own channel in the phone's settings for the app). */
export const ALERT_KINDS = [
  { id: 'rare', name: 'Rare bird news', blurb: 'When a rare bird is reported a long way from its usual range, and when one turns up at your porch.' },
  { id: 'seed', name: 'Empty feeder', blurb: 'When the feeder on your porch runs out of seed.' },
  { id: 'stream', name: 'Stream over', blurb: 'When your livestream wraps up and its recap is ready in the studio.' },
];
/**
 * Default quiet hours by the phone's clock: an alert due from 10 PM to 8 AM waits till 8. The player can move them
 * (whole hours; a night shifter's may sit inside one day, 9 AM to 5 PM) or turn them off in Settings (Monti 2026-12-31:
 * "Night shifters might want different hours").
 */
export const QUIET = { from: 22, to: 8 };
export const AHEAD_MS = 7 * DAY;   // how far ahead the plan looks
const STEP_MS = 9 * MIN;           // under TUNING.awayMs, so advance() hands back each event
export const MAX_ALERTS = 12;

const DEFAULTS = { rare: true, seed: true, stream: true, asked: false, quiet: true, quietFrom: QUIET.from, quietTo: QUIET.to };
const HOUR_PREFS = ['quietFrom', 'quietTo'];
/**
 * {rare, seed, stream, asked, quiet, quietFrom, quietTo}: the switches (on unless turned off), whether the game has asked
 * to allow notifications, and the quiet hours (on/off, start and end hour 0-23). Kept on this phone, not in the save.
 */
export function alertPrefs(storage = defaultStorage()) {
  try { const v = JSON.parse(storage.getItem(KEY)); if (v && typeof v === 'object') return { ...DEFAULTS, ...pick(v) }; } catch {}
  return { ...DEFAULTS };
}
export function setAlertPref(id, on, storage = defaultStorage()) {
  if (!(id in DEFAULTS)) return alertPrefs(storage);
  const v = HOUR_PREFS.includes(id) ? hourOf(on) : !!on;
  if (v === null) return alertPrefs(storage);
  const next = { ...alertPrefs(storage), [id]: v };
  try { storage.setItem(KEY, JSON.stringify(next)); } catch {}
  return next;
}
function pick(v) {
  const o = {};
  for (const k of Object.keys(DEFAULTS)) {
    if (HOUR_PREFS.includes(k)) { const h = hourOf(v[k]); if (h !== null) o[k] = h; }
    else if (typeof v[k] === 'boolean') o[k] = v[k];
  }
  return o;
}
function hourOf(x) { const n = typeof x === 'string' && x.trim() !== '' ? Number(x) : x; return Number.isInteger(n) && n >= 0 && n < 24 ? n : null; }
/** The quiet hours a set of prefs asks for: {from, to}, or null when they are off (or start and end are the same hour). */
export function quietOf(prefs = DEFAULTS) {
  const p = { ...DEFAULTS, ...prefs };
  if (!p.quiet || p.quietFrom === p.quietTo) return null;
  return { from: p.quietFrom, to: p.quietTo };
}
function defaultStorage() { try { if (typeof localStorage !== 'undefined') return localStorage; } catch {} return { getItem: () => null, setItem() {} }; }

/** An hour as words: "10 PM", "midnight", "noon". */
export const hourWord = h => (h === 0 ? 'midnight' : h === 12 ? 'noon' : h < 12 ? `${h} AM` : `${h - 12} PM`);
/** The quiet hours in a sentence ("Quiet from 10 PM to 8 AM"), or that there are none. */
export function quietWords(prefs = DEFAULTS) {
  const q = quietOf(prefs);
  return q ? `Quiet from ${hourWord(q.from)} to ${hourWord(q.to)}` : 'No quiet hours';
}
/** Whether hour `h` (0-23) falls in the quiet hours `q` ({from, to}; they may cross midnight or sit inside one day). */
export function isQuietHour(h, q = QUIET) {
  if (!q || q.from === q.to) return false;
  return q.from < q.to ? h >= q.from && h < q.to : h >= q.from || h < q.to;
}
/**
 * When an alert due at `t` is shown: right then, or when the quiet hours `q` end (the phone's own clock). `q` null: no
 * quiet hours. Defaults to 10 PM to 8 AM.
 */
export function deliverAt(t, q = QUIET) {
  if (!isQuietHour(new Date(t).getHours(), q)) return t;
  const m = new Date(t);
  m.setHours(q.to, 0, 0, 0);
  if (m.getTime() <= t) m.setDate(m.getDate() + 1);
  return m.getTime();
}

const birdName = id => (BIRD_BY_ID[id] && BIRD_BY_ID[id].name) || 'rare bird';
const aName = id => `${/^[AEIOU]/.test(birdName(id)) ? 'an' : 'a'} ${birdName(id)}`;
const placeName = id => { const r = REGIONS.find(x => x.id === id); return r ? `the ${r.name}` : 'somewhere far away'; };

/**
 * One engine event as an alert ({kind, at, title, body, short, until?}), or null when it is not one. Titles stay short
 * (a lock screen cuts them); the bird's name goes in the body. `short` is the alert as part of a sentence, for when two
 * fall due at once.
 */
function alertOf(ev, s) {
  const name = birdName(ev.speciesId);
  switch (ev.type) {
    case 'seedEmpty': {
      const away = E.porchRegionOf(s) !== s.homeRegion;
      return { kind: 'seed', at: ev.at, title: 'The feeder is empty', short: 'the feeder ran empty',
        body: `${away ? `The birds at ${placeName(E.porchRegionOf(s))}` : 'The birds'} have eaten every seed. Fill it up and they'll be back within minutes.` };
    }
    case 'chaseReported':
      return ev.regionId === s.homeRegion
        ? { kind: 'rare', at: ev.at, title: 'Rare bird near you', short: `${aName(ev.speciesId)} was seen near your porch`, until: ev.expiresAt,
          body: `${cap(aName(ev.speciesId))} has been seen near your porch, a long way from its usual range. Keep some seed out and it may drop in.` }
        : { kind: 'rare', at: ev.at, title: 'Rare bird news', short: `${aName(ev.speciesId)} was reported at ${placeName(ev.regionId)}`, until: ev.expiresAt,
          body: `${cap(aName(ev.speciesId))} has turned up at ${placeName(ev.regionId)}, a long way from its usual range. Want to go and see it?` };
    case 'wandererArrived':
      if (ev.again) return null;   // the first time it shows is the news
      return ev.home
        ? { kind: 'rare', at: ev.at, title: 'Rare bird at your porch', short: `the ${name} dropped in`, until: ev.leaveAt,
          body: `The ${name} seen near you has dropped in. It's on your porch now.` }
        : { kind: 'rare', at: ev.at, title: 'Your chase paid off', short: `the ${name} you're chasing showed up`, until: ev.leaveAt,
          body: `The ${name} you went looking for is on the porch at ${placeName(ev.regionId)}.` };
    case 'streamEnded': {
      const r = ev.recap || {}, guests = r.guestCount || 0;
      if (r.reason === 'stopped') return null;   // the player ended it: they were there
      return { kind: 'stream', at: ev.at, title: 'Stream over', short: 'your livestream wrapped up',
        body: `${r.reason === 'tripOver' ? 'Your trip is over, so your livestream wrapped up' : 'Your livestream wrapped up'}: ${guests} guest${guests === 1 ? '' : 's'}${r.peak ? `, ${r.peak} watching at its peak` : ''}. The recap is in the studio.` };
    }
    default: return null;
  }
}
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
const listWords = w => (w.length < 2 ? w.join('') : `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}`);

/**
 * The alerts a closed game would give from `now` on: a copy of the game is played forward AHEAD_MS. Returns
 * [{at, kind, channel, title, body}] by time, at most MAX_ALERTS, `at` already moved out of the quiet hours. Only kinds
 * switched on in `prefs`; one empty-feeder alert at most (after that the porch stays empty till you are back). Alerts
 * that fall due at the same moment (the 8 AM pile-up) become one. An alert whose news is over by the time it would show
 * (the bird gone, the report lapsed) is left out. Never changes `state`.
 */
export function planAlerts(state, now, prefs = DEFAULTS) {
  if (!state || !state.homeRegion || !ALERT_KINDS.some(k => prefs[k.id])) return [];
  const s = clone(state), quiet = quietOf(prefs);
  E.advance(s, now);   // up to now: whatever happened before this is not news any more
  const end = now + AHEAD_MS, found = [];
  let seed = false;
  for (let t = s.lastTick; t < end && found.length < MAX_ALERTS * 2;) {
    t = Math.min(end, t + STEP_MS);
    for (const ev of E.advance(s, t)) {
      const a = alertOf(ev, s);
      if (!a || !prefs[a.kind] || a.at <= now) continue;
      if (a.kind === 'seed') { if (seed) continue; seed = true; }
      a.at = deliverAt(a.at, quiet);
      if (a.until != null && a.at >= a.until) continue;
      found.push(a);
    }
  }
  found.sort((a, b) => a.at - b.at);
  const out = [];
  for (const a of found) {
    const last = out[out.length - 1];
    if (last && a.at - last.at < MIN) {   // same moment: one alert says both
      last.parts.push(a);
      last.title = 'News from the porch';
      last.body = cap(listWords(last.parts.map(p => p.short))) + '.';
      last.channel = ['rare', 'seed', 'stream'].find(k => last.parts.some(p => p.kind === k));
      continue;
    }
    if (out.length >= MAX_ALERTS) break;
    out.push({ at: a.at, kind: a.kind, channel: a.kind, title: a.title, body: a.body, parts: [a] });
  }
  return out.map(({ parts, ...a }) => ({ ...a, kinds: [...new Set(parts.map(p => p.kind))] }));
}
const clone = v => (typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v)));

// ───────────────────────────── the phone ─────────────────────────────
const plugin = () => { try { return (window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins?.Alerts) || null; } catch { return null; } };
/** True in the Android app (the browser version has no alerts). */
export const alertsSupported = () => !!plugin();
/** 'granted' | 'denied' | 'prompt' | 'unsupported' */
export async function alertPermission() {
  const p = plugin(); if (!p) return 'unsupported';
  try { return (await p.status()).state || 'prompt'; } catch { return 'unsupported'; }
}
/** Ask Android (13 and up show their own yes-or-no prompt). Resolves the state after. */
export async function askAlertPermission() {
  const p = plugin(); if (!p) return 'unsupported';
  setAlertPref('asked', true);
  try { return (await p.ask()).state || 'prompt'; } catch { return alertPermission(); }
}
/** The phone's own notification settings for the game (to turn a "no" into a "yes"). */
export async function openPhoneSettings() { const p = plugin(); if (p) { try { await p.openSettings(); return true; } catch {} } return false; }

let ctxRef = null, cached = null, cachedAt = 0, dirty = true, bookTimer = null;
/** Book the plan with the phone now (replacing what was booked). Uses the plan made since the last change, if any. */
export function bookAlerts() {
  const p = plugin(); if (!p || !ctxRef) return;
  const t = ctxRef.now();
  if (dirty || !cached || t - cachedAt > 30 * MIN) { cached = planAlerts(ctxRef.store.get(), t, alertPrefs()); cachedAt = t; dirty = false; }
  const shift = Date.now() - t;   // the game clock can run ahead of the phone's (a debug skip): alarms go by the phone's
  const items = cached.filter(a => a.at > t).map(a => ({ at: Math.round(a.at + shift), title: a.title, body: a.body, channel: a.channel }));
  p.plan({ items }).catch(() => {});
}
/** Something changed (an action, a switch): plan again shortly. */
export function alertsChanged() {
  dirty = true;
  clearTimeout(bookTimer);
  bookTimer = setTimeout(bookAlerts, 4000);
}

/** Called once by main.js. */
export function installAlerts(ctx) {
  if (ctxRef || !plugin()) return;
  ctxRef = ctx;
  const p = plugin();
  const opened = () => { p.clear().catch(() => {}).then(() => alertsChanged()); };   // on screen: the shade's alerts are old news
  opened();
  ctx.store.onAction(() => alertsChanged());
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(bookTimer); bookAlerts(); } else opened(); });
  window.addEventListener('pagehide', () => { clearTimeout(bookTimer); bookAlerts(); });
  setInterval(() => { if (!document.hidden) bookAlerts(); }, 10 * MIN);   // in case the app is closed without a word
}
