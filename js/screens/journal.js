// Journal screen: the birding scrapbook. Catalog by region, entry detail sheets, the show/hide
// visiting list and the keepsake shadow boxes. Owned by the journal part.
import * as E from '../engine.js';
import { count, withA } from '../ui.js';
import { REGIONS, BIRDS, BIRD_BY_ID, BIRDS_BY_REGION } from '../data/birds.js';
import { EXPEDITIONS, EXPEDITION_BY_ID, EXPEDITION_BIRD_BY_ID } from '../data/expeditions.js';
import { ITEM_BY_ID } from '../data/items.js';
import { RARE_LOOK_NAMES, RARE_LOOK_NOTES, SEASON_LOOKS, SEASON_NOTES } from '../data/seasons.js';
import { birdSVG, keepsakeSVG, signaturePose } from '../art/bird.js';
import { expeditionBirdSVG, expeditionSceneSVG, expeditionKeepsakeSVG, souvenirSVG } from '../art/expedition.js';
import { itemSVG } from '../art/items.js';
import { ICONS } from '../art/icons.js';
import { h, esc, openSheet, closeSheet, hash01, glide } from '../ui.js';
import { store as STORE } from '../store.js';
import { chanceWord, hintLine, beforeNotes, legendWords } from './xwords.js';
import { NICK_AT, nicknames, nickLine, nameable, ownName, porchName } from './nicknames.js';
import { farSectionHTML } from './chases.js';

// ---------------------------------------------------------------------------
// "Seen in journal" bookkeeping (per viewer, so localStorage is fine).
// Each species gets a bitmask of what the player has looked at: 1 sighted, 2 photographed, 4 keepsake.
// ---------------------------------------------------------------------------
const SEEN_KEY = 'porchlight.journal.viewed';
const BIT_SEEN = 1, BIT_PHOTO = 2, BIT_KEEP = 4;
let viewed = null;
function loadViewed() {
  if (viewed) return viewed;
  viewed = {};
  try { const raw = localStorage.getItem(SEEN_KEY); if (raw) { const o = JSON.parse(raw); if (o && typeof o === 'object') viewed = o; } } catch {}
  return viewed;
}
if (typeof window !== 'undefined') window.addEventListener?.('storage', e => { if (e.key === SEEN_KEY) viewed = null; });   // another tab looked at some: read them again
function saveViewed() { try { localStorage.setItem(SEEN_KEY, JSON.stringify(viewed || {})); } catch {} }
function maskOf(state, id) {
  const e = state.journal && state.journal[id];
  if (!e) return 0;
  return ((e.seenHome || e.seenAway) ? BIT_SEEN : 0) | (e.photoCount ? BIT_PHOTO : 0) | (e.keepsakeAt ? BIT_KEEP : 0);
}
function newBits(state, id) { return maskOf(state, id) & ~(loadViewed()[id] || 0); }
function markViewed(state, ids) {
  loadViewed();
  let changed = false;
  for (const id of ids) {
    const m = maskOf(state, id) | (viewed[id] || 0);
    if (m !== (viewed[id] || 0)) { viewed[id] = m; changed = true; }
  }
  if (changed) saveViewed();
  return changed;
}

// Expedition birds (js/data/expeditions.js) are not porch birds: they have no state.journal entry. A found one counts
// as "new" in the journal until its page (or the Expeditions tab) has been looked at; the viewed map shares SEEN_KEY
// (expedition bird ids never collide with porch bird ids: tested).
const xFoundAt = (state, id) => { const b = EXPEDITION_BIRD_BY_ID[id]; const r = b && state.expeditions && state.expeditions[b.expedition]; return (r && r.found && r.found[id]) || null; };
function xIsNew(state, id) { return !!xFoundAt(state, id) && !((loadViewed()[id] || 0) & BIT_SEEN); }
function xNewCount(state) { let n = 0; for (const ex of EXPEDITIONS) for (const id of ex.birds) if (xIsNew(state, id)) n++; return n; }
function xMarkViewed(state, ids) {
  loadViewed();
  let changed = false;
  for (const id of ids) if (xFoundAt(state, id) && !((viewed[id] || 0) & BIT_SEEN)) { viewed[id] = (viewed[id] || 0) | BIT_SEEN; changed = true; }
  if (changed) saveViewed();
}
function porchNewCount(state) { let n = 0; for (const b of BIRDS) if (newBits(state, b.id)) n++; return n; }

/** Tab badge: species with a new sighting, photo or keepsake the player has not looked at yet (expedition finds too). */
let journalOpen = false;
export function badge(state) {
  if (!state || !state.journal || journalOpen) return '';
  return (porchNewCount(state) + xNewCount(beforeNotes(state))) || '';
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
const REGION_BY_ID = Object.fromEntries(REGIONS.map(r => [r.id, r]));
const TAPES = ['', 'pink', 'mint', 'blue'];
const RARITY_WORD = ['', 'common', 'uncommon', 'scarce', 'rare', 'very rare'];
const MOOD_WORD = {
  stranger: 'still a stranger',
  wary: 'a little wary of you',
  curious: 'curious about you',
  fond: 'getting fond of you',
  devoted: 'utterly devoted to you',
  given: 'already gave you something',
};
const MOOD_SHORT = { stranger: 'a stranger', wary: 'wary', curious: 'curious', fond: 'fond of you', devoted: 'devoted!' };
const TOD_WORD = { dawn: 'dawn', day: 'midday', dusk: 'dusk', night: 'night' };
const itemName = id => (ITEM_BY_ID[id] && ITEM_BY_ID[id].name) || id;
const lc = s => String(s).toLowerCase();
const tilt = (key, amt = 2.6) => ((hash01(key) - 0.5) * 2 * amt).toFixed(2);
const tapeFor = key => TAPES[Math.floor(hash01('t' + key) * TAPES.length)];
function fmtDate(ms) {
  if (!ms) return '';
  try { return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); } catch { return ''; }
}
function regionOrder(state) {
  const home = state.homeRegion;
  const ids = REGIONS.map(r => r.id);
  return home && ids.includes(home) ? [home, ...ids.filter(id => id !== home)] : ids;
}
function entryOf(state, id) { return (state.journal && state.journal[id]) || null; }
function kindOf(state, id) {
  const e = entryOf(state, id);
  if (e && e.photos && e.photos.length) return 'photo';
  if (e && (e.seenHome || e.seenAway)) return 'sketch';
  if (state.homeList.includes(id)) return 'listed';
  return 'unknown';
}
function isEnabled(state, id) { return state.homeList.includes(id) && !(state.hidden && state.hidden[id]); }
function stars(q, cls = '') {
  let out = '';
  for (let i = 1; i <= 5; i++) out += `<i class="jr-star ${i <= q ? 'on' : ''}">${ICONS.star}</i>`;
  return `<span class="jr-stars ${cls}" aria-label="${q} of 5 stars">${out}</span>`;
}
/** One photographed moment: the bird in the pose it was shot in, against that hour's light.
 *  A photo of a female (p.look 'f') shows her plumage, as she looked on the porch. */
function shotHTML(id, p, size) {
  return `<span class="jr-shot" style="background:${shotBg(id, p)}">${E.femaleLook(p.look) ? '<b class="jr-fem" title="female">♀</b>' : ''}<i class="jr-ground" style="background:${groundCol(id)}"></i>${birdSVG(id, { pose: p.pose || 'perch', size, flip: hash01('f' + p.id) < 0.35, props: false, variant: p.look || undefined, morph: p.morph, hat: p.hat })}${p.morph ? '<b class="jr-rare-mark" title="rare look">✦</b>' : ''}${p.timeOfDay === 'night' ? '<i class="jr-night"></i>' : ''}</span>`;
}
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** A migrant's line for its journal page (v12): "Here May to September · away now, back around May". */
function migrantWords(m) {
  const full = i => m.months[(i + 12) % 12] >= 1, spans = [];
  for (let from = 0; from < 12; from++) {              // some pass through twice: May, then August and September
    if (!full(from) || full(from - 1)) continue;
    let to = from; while (full(to + 1) && to < from + 11) to++;
    spans.push(MONTH_NAMES[from] + (to > from ? ` to ${MONTH_NAMES[to % 12]}` : ''));
  }
  const span = spans.length ? `here ${spans.join(' and ')}` : 'comes and goes with the seasons';
  if (m.here >= 1) return `${span} · here now`;
  if (m.back) return `${span} · ${m.here > 0 ? 'only a few around now' : 'away now'}, back around ${MONTH_NAMES[new Date(m.back).getUTCMonth()]}`;
  return span;
}
/** "Worn from October to March." for a seasonal look's months (the months most birds wear it). */
function seasonMonths(months) {
  const on = months.map(x => x >= 0.5);
  const from = on.findIndex((x, i) => x && !on[(i + 11) % 12]), to = on.findIndex((x, i) => x && !on[(i + 1) % 12]);
  return from >= 0 ? `Mostly from ${MONTH_NAMES[from]} to ${MONTH_NAMES[to]}.` : '';
}
function silhouette(id, size, flip, props) {
  // The species' own shape, drawn as a dotted outline (filter + dot mask in CSS) with a "?" on top.
  return `<span class="jr-sil" style="width:${size}px;height:${size}px">${birdSVG(id, { pose: 'perch', size, flip, edge: false, ...(props === false ? { props } : {}) })}<b>?</b></span>`;
}
function hintFor(state, id) {
  const b = BIRD_BY_ID[id];
  const needs = E.birdNeeds(state, id);
  const fav = needs && needs.foods[0];
  const food = fav ? lc(itemName(fav.seedId)) : '';
  if (state.homeList.includes(id)) {
    if (!isEnabled(state, id)) return 'switched off on your list';
    if (b.night) return needs && needs.comesNow ? (needs.why === 'roost' ? 'dozing in the owl box' : 'out hunting nearby') : 'comes after dark';
    if (needs && needs.comesNow) return 'could drop by any time';
    return food ? `put out ${food}` : 'on your list';
  }
  // The region page already names where it lives: tease with its food, or what it sits on.
  if (b.night) return 'only about after dark';
  if (food) return `fond of ${food}`;
  const like = b.likes && b.likes[0];
  return like ? `likes ${withA(lc(itemName(like)))}` : 'still a mystery';
}
/** A paper crescent moon for the "after dark" chip of night birds. */
const MOON_ICON = '<svg viewBox="0 0 30 30" width="30" height="30" aria-hidden="true"><path d="M19 4.5a11 11 0 1 0 6.5 17.6A9 9 0 0 1 19 4.5z" fill="#f3e2a6" stroke="#6b5a2e" stroke-width="1.4" stroke-linejoin="round"/><circle cx="12" cy="17" r="1.6" fill="#d9c27e"/><circle cx="16" cy="23" r="1.1" fill="#d9c27e"/></svg>';
const PHOTO_BG = {
  dawn: 'linear-gradient(#f4c4b4, #fbe5c6 70%)',
  day: null, // region sky
  dusk: 'linear-gradient(#e9a37a, #d58ea0 75%)',
  night: 'linear-gradient(#27304f, #46507a 80%)',
};
function shotBg(speciesId, photo) {
  const r = REGION_BY_ID[BIRD_BY_ID[speciesId].region];
  const tod = photo && photo.timeOfDay;
  return (tod && PHOTO_BG[tod]) || `linear-gradient(${r.palette.sky}, #fbf5e6 85%)`;
}
function groundCol(speciesId) { return REGION_BY_ID[BIRD_BY_ID[speciesId].region].palette.ground; }

// ---------------------------------------------------------------------------
// Field clues for birds the player has not met: colour dabs read off the species' own art,
// a scrap of its call, its size. Every species gets its own, so a page of unknowns reads as
// a page of mysteries instead of a page of identical blanks.
// ---------------------------------------------------------------------------
function hexToHsl(hex) {
  let x = hex.replace('#', '');
  if (x.length === 3) x = x.split('').map(c => c + c).join('');
  const r = parseInt(x.slice(0, 2), 16) / 255, g = parseInt(x.slice(2, 4), 16) / 255, b = parseInt(x.slice(4, 6), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  hh = (hh * 60 + 360) % 360;
  return { h: hh, s, l };
}
function colourWord({ h: hh, s, l }) {
  if (s < 0.2) return l > 0.62 ? 'pale grey' : l > 0.36 ? 'grey' : 'charcoal';
  if (l > 0.72 && s < 0.85 && (hh < 20 || hh >= 330)) return 'pink';
  if (l > 0.72 && hh < 55) return 'buff';
  if ((hh < 45 && l < 0.4) || (hh < 40 && s < 0.45)) return hh < 22 ? 'chestnut' : 'brown';
  if (hh < 14 || hh >= 352) return 'red';
  if (hh < 42) return 'orange';
  if (hh < 66) return 'yellow';
  if (hh < 165) return 'green';
  if (hh < 200) return 'teal';
  if (hh < 255) return 'blue';
  if (hh < 290) return 'violet';
  return 'pink';
}
// Rough painted area per fill colour (bounding boxes of the shapes), so a big red breast outweighs a red eye.
const INK_FILLS = new Set(['#2a1f1a', '#231c19', '#fff', '#ffffff']);
function svgAttr(a, n) { const m = a.match(new RegExp('\\s' + n + '="([^"]*)"')); return m ? m[1] : null; }
function pathArea(d) {
  const nums = (d.match(/-?\d*\.?\d+/g) || []).map(Number);
  if (nums.length < 4) return 0;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i + 1 < nums.length; i += 2) { const x = nums[i], y = nums[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return Math.max(0, (x1 - x0) * (y1 - y0)) * 0.55;
}
function fillAreas(svg) {
  const defs = {};
  for (const m of svg.matchAll(/<path id="([^"]+)" d="([^"]+)"/g)) defs[m[1]] = pathArea(m[2]);
  const out = {};
  for (const m of svg.matchAll(/<(path|ellipse|circle|use|rect)\b([^>]*)>/g)) {
    const a = m[2], fill = svgAttr(a, 'fill');
    if (!fill || fill[0] !== '#') continue;
    const fo = svgAttr(a, 'fill-opacity'); if (fo && +fo < 0.5) continue;
    let ar = 0;
    if (m[1] === 'path') ar = pathArea(svgAttr(a, 'd') || '');
    else if (m[1] === 'ellipse') ar = 3.14 * (+svgAttr(a, 'rx') || 0) * (+svgAttr(a, 'ry') || 0);
    else if (m[1] === 'circle') ar = 3.14 * (+svgAttr(a, 'r') || 0) ** 2;
    else if (m[1] === 'rect') ar = (+svgAttr(a, 'width') || 0) * (+svgAttr(a, 'height') || 0);
    else ar = defs[(svgAttr(a, 'href') || '').slice(1)] || 0;
    const k = fill.toLowerCase();
    out[k] = (out[k] || 0) + ar;
  }
  return out;
}
const NEUTRAL = new Set(['pale grey', 'grey', 'charcoal', 'brown', 'chestnut', 'buff']);
const clueCache = {};
function cluesFor(id) {
  if (clueCache[id]) return clueCache[id];
  const b = BIRD_BY_ID[id];
  const svg = birdSVG(id, { pose: 'perch', size: 96, edge: false });
  const area = fillAreas(svg);
  const cands = Object.entries(area).filter(([hex]) => !INK_FILLS.has(hex)).map(([hex, n]) => ({ hex, n, ...hexToHsl(hex) }))
    .filter(c => c.l > 0.12 && c.l < 0.9 && c.n > 60)
    .map(c => ({ ...c, score: c.n * (0.4 + c.s * 1.2) }))
    .sort((a, c) => c.score - a.score);
  const dabs = [];
  for (const c of cands) {
    if (dabs.some(d => Math.abs(d.h - c.h) < 28 && Math.abs(d.s - c.s) < 0.35 && Math.abs(d.l - c.l) < 0.25)) continue;
    dabs.push(c);
    if (dabs.length === 3) break;
  }
  const bright = dabs.find(d => !NEUTRAL.has(colourWord(d)));
  const word = colourWord(bright || dabs[0] || { h: 0, s: 0, l: 0.5 });
  const r = hash01('clue' + id);
  const sizeWord = { s: ['pocket-sized', 'small and quick', 'tiny'], m: ['about a hand long', 'mid-sized', 'robin-ish in size'], l: ['big and bold', 'large', 'hard to miss, size-wise'] }[b.size] || ['a bird'];
  const colourLine = NEUTRAL.has(word)
    ? [`dressed in ${word}`, `mostly ${word}`, `quiet ${word} tones`][Math.floor(r * 3)]
    : [`a flash of ${word}`, `a splash of ${word}`, `${word} somewhere on it`][Math.floor(r * 3)];
  const segs = String(b.call || '').split(/[,.!?…()]/).map(s => s.trim()).filter(Boolean);
  let call = segs[0] || '';
  if (call.length < 7 && segs[1] && !/^an? /.test(segs[1])) call += ', ' + segs[1];
  if (call.length > 18) { const cut = call.slice(0, 17); const k = Math.max(cut.lastIndexOf('-'), cut.lastIndexOf(' ')); call = (k > 6 ? cut.slice(0, k) : cut) + '…'; }
  clueCache[id] = { dabs: dabs.map(d => d.hex), colourLine, size: sizeWord[Math.floor(hash01('sz' + id) * sizeWord.length)], call };
  return clueCache[id];
}
function dabsHTML(id) {
  return `<span class="jr-dabs" aria-hidden="true">${cluesFor(id).dabs.map((c, i) => `<i style="--c:${c};--r:${tilt('d' + id + i, 18)}deg"></i>`).join('')}</span>`;
}
/** Darken a #rrggbb accent toward ink so it reads as a line on cream paper. */
function inkier(hex, k = 0.38) {
  const x = hex.replace('#', '');
  const ch = i => Math.round(parseInt(x.slice(i, i + 2), 16) * (1 - k) + 0x3b * k).toString(16).padStart(2, '0');
  return '#' + ch(0) + ch(2) + ch(4);
}

// ---------------------------------------------------------------------------
// The field log: what the player actually watched each species do on the porch.
// The engine keeps totals (visits, best photos, dates); the journal keeps its own per-species
// tally of real engine events (which seat, what food, what hour, who else was there, how long it
// stayed, the shutter, gifts) so porch notes are written from this save's history, never invented.
// Stored per viewer in localStorage (try/catch), keyed to the save's createdAt so a new game starts clean.
// ---------------------------------------------------------------------------
const LEDGER_KEY = 'porchlight.journal.ledger';
let ledger = null;
let ledgerTimer = 0;
const arrivals = new Map(); // visitorId -> { at, itemId }
function loadLedger(state) {
  const game = (state && state.createdAt) || 0;
  if (ledger && ledger.game === game) return ledger;
  let o = null;
  try { const raw = localStorage.getItem(LEDGER_KEY); if (raw) o = JSON.parse(raw); } catch {}
  ledger = o && o.v === 1 && o.game === game && o.b && typeof o.b === 'object' ? o : { v: 1, game, b: {}, recap: null };
  return ledger;
}
function flushLedger() {
  clearTimeout(ledgerTimer); ledgerTimer = 0;
  // never while the store is read-only: an import (or a protected damaged save) is being swapped in, and the
  // imported notes must not be overwritten by this page's old ones on its way out
  try { if (ledger && !STORE.readOnly) localStorage.setItem(LEDGER_KEY, JSON.stringify(ledger)); } catch {}
}
function recOf(state, id) {
  const L = loadLedger(state);
  return L.b[id] || (L.b[id] = { n: 0, seat: {}, saw: {}, why: {}, food: {}, tod: {}, with: {}, spook: 0, shots: 0, gifts: 0, coins: 0, trinkets: 0, feathers: 0, longest: 0, longestOn: '', away: 0 });
}
const bump = (o, k, n = 1) => { if (k != null && k !== '') o[k] = (o[k] || 0) + n; };
/**
 * Count a visit as watched once (by visitor id): a live arrival, a bird already on the porch when I open the
 * game, or one I photograph. So a bird I photographed 24 times is never "barely watched".
 */
function watchVisit(state, v, at) {
  const L = loadLedger(state);
  const seen = Array.isArray(L.seen) ? L.seen : (L.seen = []);
  if (!v || !v.id || seen.includes(v.id)) return false;
  seen.push(v.id); if (seen.length > 60) seen.splice(0, seen.length - 60);
  const r = recOf(state, v.speciesId);
  r.n++;
  bump(r.seat, v.itemId);
  bump(r.why, v.why);
  if (v.why === 'food') bump(r.food, v.seedId);
  bump(r.tod, E.timeOfDay(at));
  // a visit counted here after it happened while I was away is no longer an "away" visit
  if (r.away > 0 && at - (v.arrivedAt || at) > 1000) r.away--;
  return true;
}
function onLedgerEvent(ev, state) {
  if (!ev || !state || !ev.speciesId && ev.type !== 'awayRecap') return;
  let touched = true;
  switch (ev.type) {
    case 'birdArrived': {
      const r = recOf(state, ev.speciesId);
      const vis = state.visitors.find(v => v.id === ev.visitorId);
      watchVisit(state, { id: ev.visitorId, speciesId: ev.speciesId, itemId: ev.itemId, why: ev.why, seedId: (vis && vis.seedId) || state.porch.feeder.seedId, arrivedAt: ev.at }, ev.at);
      // Every placed decor item it could have chosen this time (to tell "ignores the fern" honestly).
      for (const it of state.porch.spots) if (it && it !== ev.itemId) bump(r.saw, it);
      const others = new Set(state.visitors.filter(v => v.id !== ev.visitorId && v.speciesId !== ev.speciesId).map(v => v.speciesId));
      for (const o of others) bump(r.with, o);
      arrivals.set(ev.visitorId, { at: ev.at, itemId: ev.itemId });
      break;
    }
    case 'birdLeft': {
      const a = arrivals.get(ev.visitorId);
      arrivals.delete(ev.visitorId);
      if (a) {
        const r = recOf(state, ev.speciesId);
        const stay = ev.at - a.at;
        if (stay > r.longest) { r.longest = stay; r.longestOn = a.itemId || ''; }
      } else touched = false;
      break;
    }
    case 'birdSpooked': recOf(state, ev.speciesId).spook++; break;
    case 'photoTaken': {
      recOf(state, ev.speciesId).shots++;
      watchVisit(state, state.visitors.find(v => v.id === ev.visitorId), ev.at);
      break;
    }
    case 'giftLeft': {
      const r = recOf(state, ev.speciesId);
      r.gifts++; r.coins += ev.coins || 0; r.trinkets += ev.trinkets || 0; r.feathers += ev.feathers || 0;
      break;
    }
    case 'awayRecap': {
      // Visits that happened while the game was closed: counted, but nothing else is known about them.
      const rc = ev.recap; if (!rc || !rc.visits) { touched = false; break; }
      const L = loadLedger(state);
      const prev = L.recap && L.recap.from === rc.from ? L.recap.visits : {};
      for (const [sid, n] of Object.entries(rc.visits)) if (BIRD_BY_ID[sid]) recOf(state, sid).away += Math.max(0, n - (prev[sid] || 0));
      L.recap = { from: rc.from, visits: { ...rc.visits } };
      break;
    }
    default: touched = false;
  }
  if (touched && !ledgerTimer) ledgerTimer = setTimeout(flushLedger, 1500);
}
let ledgerInstalled = false;
function installLedger() {
  if (ledgerInstalled || typeof window === 'undefined') return;
  ledgerInstalled = true;
  try {
    STORE.onEvent(onLedgerEvent);
    const s = STORE.get();
    if (s) {
      loadLedger(s);
      for (const v of s.visitors || []) arrivals.set(v.id, { at: v.arrivedAt, itemId: v.itemId });
      // the birds on the porch when I open the game are visits I am watching (after the away recap has been folded in)
      const watchPresent = () => { const st = STORE.get(); let any = false; if (st && st.homeRegion) for (const v of st.visitors || []) any = watchVisit(st, v, st.lastTick) || any; if (any && !ledgerTimer) ledgerTimer = setTimeout(flushLedger, 1500); };
      setTimeout(watchPresent, 2500);
    }
    window.addEventListener('pagehide', flushLedger);
    window.addEventListener('storage', e => { if (e.key === LEDGER_KEY) ledger = null; });   // another tab wrote notes: read them again before adding to them
    window.addEventListener('porchlight:flush', flushLedger);   // Settings asks before an export, so the notes travel with it
    document.addEventListener('visibilitychange', () => { if (document.hidden) flushLedger(); });
  } catch {}
}
installLedger();

// ---------------------------------------------------------------------------
// Porch notes, written from the field log and the save. Every line states something that
// happened in this game; habits are only claimed when the log shows them, and items the
// player does not have only appear as "to try" wishes, never as habits.
// ---------------------------------------------------------------------------
const POSE_WORD = { perch: 'perched', peck: 'pecking', sing: 'singing', fluff: 'all fluffed up', fly: 'taking off', sleep: 'dozing' };
const TOD_LONG = { dawn: 'at dawn', day: 'in the middle of the day', dusk: 'at dusk', night: 'after dark' };
const times = n => n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`;
const the = id => `the ${lc(itemName(id))}`;
function callBit(id) { return cluesFor(id).call; }
function porchNotes(state, id) {
  const b = BIRD_BY_ID[id];
  const e = entryOf(state, id) || {};
  const r = loadLedger(state).b[id] || null;
  const n = r ? r.n : 0;
  const alt = (k, a, c) => (hash01(k + id) < 0.5 ? a : c); // two honest phrasings, so pages don't read alike
  const notes = [];
  const add = (text, kind = '') => notes.push({ text, kind });
  const photos = e.photos || [];

  // 1. The first visit (from the save).
  if (e.firstSeenAt) {
    const tod = E.timeOfDay(e.firstSeenAt);
    add(alt('f1', `First came by on ${fmtDate(e.firstSeenAt)}, ${TOD_LONG[tod]}.`, `${fmtDate(e.firstSeenAt)}, ${TOD_LONG[tod]}: the first time it landed here.`), 'first');
  }
  // 2. Where it sits (logged seats), and what it passes over.
  const seats = r ? Object.entries(r.seat).sort((a, c) => c[1] - a[1]) : [];
  if (n >= 2 && seats.length) {
    const [top, k] = seats[0];
    if (seats.length === 1 && n >= 5) add(alt('s1', `All ${n} visits I watched, it went straight to ${the(top)}.`, `${n} visits watched, ${n} times on ${the(top)}. Creature of habit.`), 'seat');
    else add(`Sat on ${the(top)} ${times(k)}${seats[1] ? `, ${the(seats[1][0])} ${times(seats[1][1])}` : ''}${seats[2] ? `, ${the(seats[2][0])} ${times(seats[2][1])}` : ''}.`, 'seat');
    const ignored = Object.entries(r.saw).filter(([it, c]) => c >= 4 && !r.seat[it] && state.porch.spots.includes(it)).sort((a, c) => c[1] - a[1])[0];
    if (ignored) add(`${b.likes.includes(ignored[0]) ? 'Supposedly likes' : 'Had'} ${the(ignored[0])} right there on ${ignored[1]} visits and never once sat on it.`, 'seat');
  } else if (photos.length) {
    const spots = [...new Set(photos.map(p => p.itemId).filter(Boolean))];
    if (spots.length) add(`My photos have it on ${spots.slice(0, 2).map(the).join(' and ')}.`, 'seat');
  }
  // 3. When it comes.
  if (r && n >= 5) {
    const tods = Object.entries(r.tod).sort((a, c) => c[1] - a[1]);
    const [tTop, tk] = tods[0];
    if (tk / n >= 0.6 && tods.length) add(alt('t1', `Mostly comes ${TOD_LONG[tTop]}: ${tk} of the ${n} visits I saw.`, `A ${tTop === 'day' ? 'midday' : tTop === 'night' ? 'night-time' : tTop} regular: ${tk} of ${n} logged visits.`), 'time');
    else add(`Comes at any hour: logged ${tods.map(([t, c]) => `${c} ${TOD_WORD[t]}`).join(', ')}.`, 'time');
  }
  // 4. What brought it.
  if (r && n >= 2) {
    const bits = [];
    const foods = Object.entries(r.food).sort((a, c) => c[1] - a[1]);
    if (foods.length) bits.push(`came for ${lc(itemName(foods[0][0]))} ${times(foods[0][1])}`);
    if (r.why.scatter) bits.push(`pecked at spilled mixed seed ${times(r.why.scatter)}`);
    if (r.why.decor) bits.push(`came for the furniture, not the food, ${times(r.why.decor)}`);
    if (bits.length) { const s = bits.join('; '); add(s[0].toUpperCase() + s.slice(1) + '.', 'food'); }
  }
  // 5. Company.
  if (r && n >= 3) {
    const w = Object.entries(r.with).filter(([sid]) => BIRD_BY_ID[sid]).sort((a, c) => c[1] - a[1])[0];
    if (w && w[1] >= 2) add(alt('c1', `Often has company: the ${BIRD_BY_ID[w[0]].name} was here too on ${w[1]} of those visits.`, `Keeps running into the ${BIRD_BY_ID[w[0]].name} (${w[1]} visits together).`), 'with');
    else if (n >= 5 && !w) add('Always alone when I saw it. Prefers the porch to itself.', 'with');
  }
  // 6. How long it stays.
  if (r && r.longest >= 3 * 60000) add(`Longest stay I timed: ${Math.round(r.longest / 60000)} minutes${r.longestOn ? `, on ${the(r.longestOn)}` : ''}.`, 'stay');
  // 7. The camera.
  const best = photos[0];
  if (best) {
    const where = best.itemId ? ` on ${the(best.itemId)}` : '';
    const sang = photos.find(p => p.pose === 'sing');
    if (sang && callBit(id)) add(`Caught it mid-song${sang.itemId ? ` on ${the(sang.itemId)}` : ''} (${fmtDate(sang.at)}). "${callBit(id)}", I'd guess.`, 'photo');
    else add(`Best shot: ${best.quality} star${best.quality === 1 ? '' : 's'}, ${POSE_WORD[best.pose] || 'perched'}${where}, ${fmtDate(best.at)}${best.auto ? ' (the trail cam got it)' : ''}.`, 'photo');
  }
  if (r && r.spook) add(alt('k1', `Bolted at the shutter ${times(r.spook)}.`, `${r.spook === 1 ? 'Once' : `${r.spook} times`} the camera click sent it off in a hurry.`), 'photo');
  else if (r && r.shots >= 3) add(`Sat through ${r.shots} shutter clicks without flinching.`, 'photo');
  // 8. Gifts it left (the ones I saw it leave).
  if (r && r.gifts) {
    const g = [`${r.coins} coin${r.coins === 1 ? '' : 's'}`];
    if (r.trinkets) g.push(`${r.trinkets} trinket${r.trinkets === 1 ? '' : 's'}`);
    if (r.feathers) g.push(`${r.feathers === 1 ? 'a golden feather' : r.feathers + ' golden feathers'}`);
    add(`Has left me ${g.length > 1 ? g.slice(0, -1).join(', ') + ' and ' + g[g.length - 1] : g[0]} so far.`, 'gift');
  }
  // 9. Trips (from the trip log).
  const trip = (state.tripLog || []).find(t => (t.sightings || []).includes(id) || t.speciesId === id || (t.invited || []).includes(id));
  if (trip) {
    const rn = REGION_BY_ID[trip.regionId] ? REGION_BY_ID[trip.regionId].name : 'far';
    add(`Spotted it on my ${rn} trip (${fmtDate(trip.finishedAt || trip.startedAt)})${trip.speciesId === id || (trip.invited || []).includes(id) ? ', and it came home with me' : ''}.`, 'trip');
  }
  // 10. Visits nobody watched.
  const unseen = Math.max(0, (e.visits || 0) - n);
  if (e.seenHome && unseen > 0 && unseen >= n) add(n ? `It came by ${unseen} more time${unseen === 1 ? '' : 's'} while I was out.` : `${unseen === 1 ? 'Its only visit' : `All ${unseen} of its visits`} so far came while I was out. Next time I'll take notes.`, 'away');
  // 11. The name I gave it, and the keepsake.
  const nn = nicknames(state, id);
  if (nn.length) {
    const list = nn.map(x => `${x.sex === 'f' ? 'her' : x.sex === 'm' ? 'him' : 'it'} ${x.name}`).join(' and ');
    add(nn.some(x => x.own) ? `I call ${list}.` : `After ${NICK_AT} visits I started calling ${list}.`, 'nick');
  }
  if (e.keepsakeAt) add(`Left me its ${lc(b.keepsake.name)} on ${fmtDate(e.keepsakeAt)}. It's on the shelf.`, 'keep');

  // "To try": things the guidebook says, kept apart from what I have seen.
  const todo = [];
  const needs = E.birdNeeds(state, id);
  if (needs) {
    for (const l of needs.likes) {
      if (l.placed) continue;
      if (l.owned) todo.push(`I own ${withA(lc(itemName(l.itemId)))} it's meant to like. Put it out?`);
      else todo.push(`The guidebook says it likes ${withA(lc(itemName(l.itemId)))}. I don't have one yet.`);
      if (todo.length >= 2) break;
    }
    if (needs.night && todo.length < 3) todo.push('It hunts moths and mice after dark and wants no seed. The porch light draws the moths in.');
    const fav = needs.foods.find(f => f.favourite);
    if (fav && !fav.loaded && todo.length < 3) todo.push(`Its favourite food is ${lc(itemName(fav.seedId))}${fav.feederOwned ? '' : ` (needs a ${lc(itemName(fav.feeders[0] || ''))})`}.`);
  }
  return { notes, todo, watched: n };
}

// ---------------------------------------------------------------------------
// Signatures: decide what actually changed, so the store's 1 s tick re-renders nothing.
// ---------------------------------------------------------------------------
function entrySig(state, id) {
  const e = entryOf(state, id);
  const p = e && e.photos && e.photos[0];
  return [kindOf(state, id), p ? p.id : '', e ? e.keepsakeAt || 0 : 0, isEnabled(state, id) ? 1 : 0,
    state.homeList.includes(id) ? 1 : 0, newBits(state, id),
    state.visitors.some(v => v.speciesId === id) ? 1 : 0, nickLine(state, id)].join('|');
}
function sheetSig(state, id) {
  const e = entryOf(state, id);
  return entrySig(state, id) + '|' + (e ? [e.visits, e.photoCount, (e.photos || []).map(p => p.id).join(','), e.firstSeenAwayAt || 0, e.lastSeenAt || 0, JSON.stringify(e.looks || {}), e.rare ? [e.rare.seen, e.rare.photo ? e.rare.photo.quality : 0].join(',') : ''].join('|') : '');
}
function porchSig(state) {
  const f = state.porch.feeder;
  return [f.itemId, f.seedId, f.amount > 0 ? 1 : 0, state.porch.spots.join(','), state.homeList.length].join('|');
}

// ---------------------------------------------------------------------------
// Module-level UI memory (survives tab switches)
// ---------------------------------------------------------------------------
let view = 'birds';
let filter = 'all';
const expanded = new Set(); // folded region pages the player opened
const scrollMemo = {};

export function mount(el, ctx) {
  const { store: real } = ctx;
  // until the expedition's field notes are opened, the journal shows the game as it was before them (no spoilers)
  const store = { get: () => beforeNotes(real.get()), dispatch: (...a) => real.dispatch(...a), subscribe: f => real.subscribe(f) };
  const params = ctx.params || {};
  if (params.view && ['birds', 'list', 'shelf', 'exp'].includes(params.view)) view = params.view;
  const openFor = params.speciesId || params.species || null;
  if (openFor) view = 'birds';
  const openX = params.expBird && EXPEDITION_BIRD_BY_ID[params.expBird] ? params.expBird : null;
  if (openX) view = 'exp';
  let xRendered = false;   // the Expeditions tab was shown on this visit (its finds count as looked at when I leave)

  el.innerHTML = '';
  const root = h(`<div class="jr" data-view="${view}">
    <svg class="jr-defs" width="0" height="0" aria-hidden="true" focusable="false">
      <filter id="jr-outline" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB">
        <feMorphology in="SourceAlpha" operator="dilate" radius="1.6" result="d"/>
        <feComposite in="d" in2="SourceAlpha" operator="out" result="ring"/>
        <feFlood flood-color="#6b5a50"/>
        <feComposite in2="ring" operator="in"/>
      </filter>
      ${REGIONS.map(r => `<filter id="jr-sil-${r.id}" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB">
        <feMorphology in="SourceAlpha" operator="dilate" radius="1.7" result="d"/>
        <feComposite in="d" in2="SourceAlpha" operator="out" result="ring"/>
        <feFlood flood-color="${inkier(r.palette.accent, 0.3)}"/>
        <feComposite in2="ring" operator="in" result="line"/>
        <feFlood flood-color="${r.palette.accent}" flood-opacity=".34"/>
        <feComposite in2="SourceAlpha" operator="in" result="wash"/>
        <feMerge><feMergeNode in="wash"/><feMergeNode in="line"/></feMerge>
      </filter>`).join('')}
      <filter id="jr-ghost" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
        <feMorphology in="SourceAlpha" operator="dilate" radius="1.4" result="d"/>
        <feComposite in="d" in2="SourceAlpha" operator="out" result="ring"/>
        <feFlood flood-color="#7c5d3a" flood-opacity=".7"/>
        <feComposite in2="ring" operator="in" result="line"/>
        <feFlood flood-color="#7c5d3a" flood-opacity=".1"/>
        <feComposite in2="SourceAlpha" operator="in" result="wash"/>
        <feMerge><feMergeNode in="wash"/><feMergeNode in="line"/></feMerge>
      </filter>
      <filter id="jr-pencil" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB">
        <feColorMatrix in="SourceGraphic" type="matrix" values="0.3 0.59 0.11 0 0  0.3 0.59 0.11 0 0  0.3 0.59 0.11 0 0  0 0 0 1 0" result="grey"/>
        <feComponentTransfer in="grey" result="pale"><feFuncR type="linear" slope=".36" intercept=".62"/><feFuncG type="linear" slope=".36" intercept=".61"/><feFuncB type="linear" slope=".36" intercept=".59"/></feComponentTransfer>
        <feTurbulence type="fractalNoise" baseFrequency="0.9 0.06" numOctaves="1" seed="7" result="streak"/>
        <feColorMatrix in="streak" type="matrix" values="0 0 0 0 .3  0 0 0 0 .27  0 0 0 0 .25  0 0 0 -2.6 1.1" result="hatch"/>
        <feComposite in="hatch" in2="SourceAlpha" operator="in" result="hatchIn"/>
        <feMorphology in="SourceAlpha" operator="dilate" radius="1.1" result="d"/>
        <feComposite in="d" in2="SourceAlpha" operator="out" result="ring"/>
        <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="3" result="wob"/>
        <feDisplacementMap in="ring" in2="wob" scale="3.2" xChannelSelector="R" yChannelSelector="G" result="wobble"/>
        <feFlood flood-color="#3f3833" flood-opacity=".85"/>
        <feComposite in2="wobble" operator="in" result="line"/>
        <feMerge><feMergeNode in="pale"/><feMergeNode in="hatchIn"/><feMergeNode in="line"/></feMerge>
      </filter>
    </svg>
    <header class="jr-head">
      <div class="jr-head-text">
        <h1>Field Journal</h1>
        <p class="jr-sub note"></p>
      </div>
      <div class="jr-ribbon" aria-live="polite"></div>
    </header>
    <nav class="jr-tabs" role="tablist" aria-label="Journal sections">
      <button class="jr-tab" role="tab" data-view="birds"><span>Birds</span><i class="jr-tab-dot"></i></button>
      <button class="jr-tab" role="tab" data-view="list"><span>Visiting list</span></button>
      <button class="jr-tab" role="tab" data-view="shelf"><span>Keepsakes</span></button>
      <button class="jr-tab" role="tab" data-view="exp"><span>Expeditions</span><i class="jr-tab-dot jr-xdot"></i></button>
    </nav>
    <div class="jr-body"></div>
  </div>`);
  el.appendChild(root);
  const body = root.querySelector('.jr-body');
  const headSub = root.querySelector('.jr-sub');
  const ribbon = root.querySelector('.jr-ribbon');
  const tabs = [...root.querySelectorAll('.jr-tab')];

  let sigs = {};          // speciesId -> entrySig shown in the current view
  let lastPorch = '';
  let lastHead = '';
  let lastHome = '';
  let sheet = null;       // { id, close, el, sig }
  const inView = new Set();
  let io = null;

  // ---------------- header + ribbon ----------------
  function renderHead(state) {
    const c = E.journalCompletion(state);
    const found = BIRDS.filter(b => { const e = entryOf(state, b.id); return e && (e.seenHome || e.seenAway); }).length;
    const far = state.chases ? E.farFromHome(state).length : 0;   // v15: bird+place pairs on the "Far from home" list
    const key = [found, c.photographed, c.keepsakes, c.fiveStar, c.rare, c.listed, porchNewCount(state), xNewCount(state), far].join('|');
    if (key === lastHead) return;
    lastHead = key;
    const pct = Math.round((found / c.total) * 100);
    ribbon.innerHTML = `<span class="jr-ribbon-num">${found}</span><span class="jr-ribbon-of">of ${c.total}</span><span class="jr-ribbon-word">found</span>
      <span class="jr-ribbon-bar" aria-hidden="true"><i style="height:${pct}%"></i></span>`;
    ribbon.setAttribute('aria-label', `${found} of ${c.total} species found`);
    headSub.innerHTML = `<span>${c.photographed} photographed</span> · <span>${c.keepsakes} keepsake${c.keepsakes === 1 ? '' : 's'}</span>${c.fiveStar ? ` · <span>${c.fiveStar} five-star</span>` : ''}${c.rare ? ` · <span class="jr-rare-count">✦ ${c.rare} rare look${c.rare === 1 ? '' : 's'}</span>` : ''}${far ? ` · <span class="jr-far-count">${far} far from home</span>` : ''}`;
    const nb = porchNewCount(state), nx = xNewCount(state);
    const dot = root.querySelector('.jr-tab-dot');
    dot.textContent = nb ? String(nb) : '';
    root.querySelector('.jr-xdot').textContent = nx ? String(nx) : '';
  }
  function setTabs() {
    root.dataset.view = view;
    for (const t of tabs) t.setAttribute('aria-selected', String(t.dataset.view === view));
  }

  // ---------------- view: catalog ----------------
  function entryHTML(state, id) {
    const b = BIRD_BY_ID[id];
    const kind = kindOf(state, id);
    const e = entryOf(state, id);
    const nb = newBits(state, id);
    const here = state.visitors.some(v => v.speciesId === id);
    const off = state.homeList.includes(id) && !isEnabled(state, id);
    const t = tilt(id);
    // One thing per corner, never stacked: new (top right), here now (top left),
    // keepsake rosette (bottom right), switched off (bottom left).
    const newTag = nb ? `<span class="jr-new">${nb & BIT_KEEP ? 'keepsake!' : nb & BIT_PHOTO ? 'new photo!' : 'new!'}</span>` : '';
    const keepPin = e && e.keepsakeAt ? `<span class="jr-ks-pin" title="keepsake: ${esc(b.keepsake.name)}"><span class="jr-ks-ros">${keepsakeSVG(b.keepsake.id, { size: 26 })}</span></span>` : '';
    const flags = `${here ? '<span class="jr-here" title="on the porch now">here now</span>' : ''}${keepPin}${off ? `<span class="jr-off" title="not today">${ICONS.eyeOff}</span>` : ''}`;
    const data = `data-id="${id}" data-k="${kind}"${e && e.keepsakeAt ? ' data-ks="1"' : ''}`;
    const nick = nickLine(state, id);
    // species with a different-looking female: ♂♀ after the name, the unseen one faded, so missing pairs can be spotted
    const mSeen = !!(e && (e.looks?.m || (SEASON_LOOKS[id] && SEASON_LOOKS[id].who === 'm' && e.looks?.[SEASON_LOOKS[id].variant])));   // a winter or eclipse male counts
    const pm = b.female && e && e.seenHome ? `<span class="jr-pairmark" title="${mSeen && e.looks?.f ? 'pair seen' : 'one of the pair still to see'}"><i class="${mSeen ? 'on' : ''}">♂</i><i class="${e.looks?.f ? 'on' : ''}">♀</i></span>` : '';
    if (kind === 'photo') {
      const p = e.photos[0];
      return `<button class="jr-entry jr-photo" ${data} style="--t:${t}deg" aria-label="${esc(b.name)}, photographed, ${count(p.quality, 'star')}">
        <i class="tape ${tapeFor(id)}"></i>
        <span class="jr-pol polaroid">
          ${shotHTML(id, p, 132)}
          ${stars(p.quality)}
          <span class="jr-cap">${esc(b.name)}${pm}</span>${nick ? `<span class="jr-nick">"${esc(nick)}"</span>` : ''}
        </span>${flags}${newTag}
      </button>`;
    }
    if (kind === 'sketch') {
      return `<button class="jr-entry jr-sketch" ${data} style="--t:${t}deg" aria-label="${esc(b.name)}, seen, no photo yet">
        <span class="jr-sk-paper">
          <span class="jr-sk-art">${birdSVG(id, { pose: signaturePose(id), size: 112, edge: false })}${dabsHTML(id)}</span>
          <span class="jr-cap">${esc(b.name)}${pm}</span>${nick ? `<span class="jr-nick">"${esc(nick)}"</span>` : ''}
          <span class="jr-sk-note">${ICONS.camera}<span>no photo yet</span></span>
        </span>${flags}${newTag}
      </button>`;
    }
    const listed = kind === 'listed';
    const c = cluesFor(id);
    const no = String(BIRDS.indexOf(b) + 1).padStart(2, '0');
    return `<button class="jr-entry jr-unknown ${listed ? 'is-listed' : ''}" ${data} style="--t:${t}deg" aria-label="${listed ? esc(b.name) + ', expected, not seen yet' : `Unknown bird number ${no}: ${esc(c.size)}, ${esc(c.colourLine)}`}">
      <span class="jr-un-paper">
        <span class="jr-no">no. ${no}</span>
        ${silhouette(id, 96, hash01('s' + id) < 0.4)}
        <span class="jr-cap">${listed ? esc(b.name) : '? ? ?'}</span>
        ${c.call ? `<span class="jr-heard"><span>heard:</span> <q>${esc(c.call)}</q></span>` : ''}
        ${listed ? `<span class="jr-hint">${esc(hintFor(state, id))}</span>`
          : `<span class="jr-clue">${dabsHTML(id)}<span>${esc(c.size)}, ${esc(c.colourLine)}</span></span>`}
      </span>${flags}
    </button>`;
  }
  function regionHeadHTML(state, rid) {
    const r = REGION_BY_ID[rid];
    const c = E.journalCompletion(state).byRegion[rid];
    const found = BIRDS_BY_REGION[rid].filter(b => { const e = entryOf(state, b.id); return e && (e.seenHome || e.seenAway); }).length;
    const home = rid === state.homeRegion;
    return `<i class="tape ${tapeFor(rid)} jr-rtape"></i>
      ${home ? '<span class="stamp jr-home-stamp">home</span>' : ''}
      <h2 class="jr-rtitle" style="--accent:${r.palette.accent}">${esc(r.name)}</h2>
      <p class="jr-rtag note">${esc(r.tagline)}</p>
      <div class="jr-rcount"><b>${found}/${c.total}</b> found <span class="jr-rmini">· ${c.photographed} photographed · ${c.keepsakes} keepsake${c.keepsakes === 1 ? '' : 's'}</span></div>
      <span class="jr-rbar" aria-hidden="true"><i style="width:${(found / c.total) * 100}%;background:${r.palette.accent}"></i></span>`;
  }
  function foundIn(state, rid) {
    return BIRDS_BY_REGION[rid].filter(b => { const e = entryOf(state, b.id); return e && (e.seenHome || e.seenAway); }).length;
  }
  // A region nobody has met a bird from yet folds into a short teaser strip (unless opened), so the
  // catalog is not five screens of blanks in the first weeks.
  function isFolded(state, rid) {
    if (rid === state.homeRegion || expanded.has(rid)) return false;
    return foundIn(state, rid) === 0 && !BIRDS_BY_REGION[rid].some(b => state.homeList.includes(b.id));
  }
  function foldedHTML(state, rid) {
    const r = REGION_BY_ID[rid];
    const birds = BIRDS_BY_REGION[rid];
    const calls = birds.map(b => cluesFor(b.id).call).filter(Boolean);
    const pickCalls = [0, 1].map(i => calls[Math.floor(hash01('fc' + rid + i) * calls.length)]).filter((v, i, a) => v && a.indexOf(v) === i);
    return `<i class="tape ${tapeFor(rid)} jr-rtape"></i>
      <h2 class="jr-rtitle" style="--accent:${r.palette.accent}">${esc(r.name)}</h2>
      <p class="jr-rtag note">${esc(r.tagline)}</p>
      <div class="jr-wire" aria-hidden="true">${birds.map((b, i) => `<span class="jr-wire-bird" style="--t:${tilt('w' + b.id, 6)}deg;--y:${(hash01('wy' + b.id) * 8).toFixed(1)}px">${birdSVG(b.id, { pose: 'perch', size: 44, edge: false, flip: i % 3 === 1 })}</span>`).join('')}</div>
      <p class="jr-fold-text"><b>${birds.length} birds</b> wait here, unmet.${pickCalls.length ? ` Somebody out there goes <q>${esc(pickCalls[0])}</q>${pickCalls[1] ? `, somebody else <q>${esc(pickCalls[1])}</q>` : ''}.` : ''}</p>
      <div class="jr-fold-actions">
        <button class="btn small secondary" data-expand="${rid}">Peek at the clues</button>
        <button class="btn small" data-go="travel">Plan a trip</button>
      </div>`;
  }
  function sectionHTML(state, rid) {
    const r = REGION_BY_ID[rid];
    const folded = isFolded(state, rid);
    const style = `--sky:${r.palette.sky};--accent:${r.palette.accent};--accent-ink:${inkier(r.palette.accent, 0.6)};--sil:url(#jr-sil-${rid})`;
    if (folded) return `<section class="jr-page jr-fold paper" data-region="${rid}" data-folded="1" style="${style}">${foldedHTML(state, rid)}</section>`;
    return `<section class="jr-page paper" data-region="${rid}" style="${style}">
        <header class="jr-rhead">${regionHeadHTML(state, rid)}</header>
        <div class="jr-grid">${BIRDS_BY_REGION[rid].map(b => entryHTML(state, b.id)).join('')}</div>
        ${expanded.has(rid) && foundIn(state, rid) === 0 && rid !== state.homeRegion ? `<button class="jr-refold btn small secondary" data-fold="${rid}">Fold this page away</button>` : ''}
      </section>`;
  }
  // Filter chips + a region index, so all the birds are not one endless scroll.
  function filterCounts(state) {
    let photo = 0, todo = 0, keep = 0;
    for (const b of BIRDS) {
      const k = kindOf(state, b.id);
      if (k === 'photo') photo++; else todo++;
      const e = entryOf(state, b.id); if (e && e.keepsakeAt) keep++;
    }
    return { all: BIRDS.length, photo, todo, keep };
  }
  const FILTERS = [['all', 'All'], ['photo', 'Photos'], ['todo', 'No photo'], ['keep', 'Keepsakes']];
  function toolsHTML(state) {
    const c = filterCounts(state);
    return `<div class="jr-tools">
      <div class="jr-filters" role="radiogroup" aria-label="Show">${FILTERS.map(([k, w]) =>
        `<button class="jr-fchip" role="radio" data-filter="${k}" aria-checked="${filter === k}" aria-label="${w}, ${c[k]}"><span>${w}</span><b>${c[k]}</b></button>`).join('')}</div>
      <div class="jr-jump" role="group" aria-label="Jump to a region"><span class="jr-jump-lbl">jump to</span>${regionOrder(state).map(rid => {
        const r = REGION_BY_ID[rid];
        return `<button class="jr-jchip" data-jump="${rid}" style="--accent:${r.palette.accent}"><i></i><span>${esc(r.name.split(' ')[0])}</span><b>${foundIn(state, rid)}/${BIRDS_BY_REGION[rid].length}</b></button>`;
      }).join('')}</div>
    </div>`;
  }
  let lastTools = '';
  function updateTools(state) {
    const c = filterCounts(state);
    const key = [c.photo, c.todo, c.keep, ...REGIONS.map(r => foundIn(state, r.id))].join('|');
    if (key === lastTools) return;
    lastTools = key;
    for (const btn of body.querySelectorAll('.jr-fchip')) btn.querySelector('b').textContent = c[btn.dataset.filter];
    for (const btn of body.querySelectorAll('.jr-jchip')) btn.querySelector('b').textContent = `${foundIn(state, btn.dataset.jump)}/${BIRDS_BY_REGION[btn.dataset.jump].length}`;
  }
  function applyFilter() {
    const cat = body.querySelector('.jr-catalog');
    if (!cat) return;
    cat.dataset.filter = filter;
    for (const b of body.querySelectorAll('.jr-fchip')) b.setAttribute('aria-checked', String(b.dataset.filter === filter));
    let shown = 0;
    for (const sec of cat.querySelectorAll('.jr-page')) {
      let n = 0;
      if (sec.dataset.folded) n = filter === 'all' || filter === 'todo' ? 1 : 0;
      else for (const en of sec.querySelectorAll('.jr-entry')) {
        const ok = filter === 'all' || (filter === 'photo' && en.dataset.k === 'photo') || (filter === 'todo' && en.dataset.k !== 'photo') || (filter === 'keep' && en.dataset.ks);
        en.hidden = !ok; if (ok) n++;
      }
      sec.hidden = !n; shown += n;
    }
    for (const j of body.querySelectorAll('.jr-jchip')) {
      const sec = cat.querySelector(`.jr-page[data-region="${j.dataset.jump}"]`);
      j.disabled = !sec || sec.hidden;
    }
    const empty = cat.querySelector('.jr-filter-empty');
    if (empty) empty.hidden = shown > 0;
  }
  function jumpTo(rid) {
    const sec = body.querySelector(`.jr-page[data-region="${rid}"]`);
    if (!sec || sec.hidden) return;
    const tabsH = (root.querySelector('.jr-tabs') || {}).offsetHeight || 0;
    const top = sec.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - tabsH - 22;
    try { el.scrollTo({ top, behavior: glide() }); } catch { el.scrollTop = top; }
  }
  function renderCatalog(state) {
    const parts = [];
    for (const rid of regionOrder(state)) {
      parts.push(sectionHTML(state, rid));
      for (const b of BIRDS_BY_REGION[rid]) sigs[b.id] = entrySig(state, b.id);
    }
    lastTools = '';
    body.innerHTML = `${toolsHTML(state)}<div class="jr-catalog">${parts.join('')}
      <p class="jr-filter-empty note" hidden>${filter === 'keep' ? 'No keepsakes yet. They take weeks: keep the favourite food out.' : 'Nothing to show here yet.'}</p></div>`;
    updateTools(state);
    applyFilter();
    observeEntries();
  }
  function replaceSection(state, rid) {
    const old = body.querySelector(`.jr-page[data-region="${rid}"]`);
    if (!old) return;
    const fresh = h(sectionHTML(state, rid));
    old.replaceWith(fresh);
    for (const b of BIRDS_BY_REGION[rid]) sigs[b.id] = entrySig(state, b.id);
    if (io) for (const n of fresh.querySelectorAll('.jr-entry')) io.observe(n);
    applyFilter();
    return fresh;
  }
  function updateCatalog(state) {
    const regionsDirty = new Set();
    for (const b of BIRDS) {
      const s = entrySig(state, b.id);
      if (s === sigs[b.id]) continue;
      sigs[b.id] = s;
      const old = body.querySelector(`.jr-entry[data-id="${b.id}"]`);
      if (old) {
        const fresh = h(entryHTML(state, b.id));
        if (old.className.replace(/\s*pop/, '') !== fresh.className) fresh.classList.add('pop'); // a sketch became a photo, etc.
        old.replaceWith(fresh); if (io) io.observe(fresh);
      }
      regionsDirty.add(b.region);
    }
    for (const rid of regionsDirty) {
      const sec = body.querySelector(`.jr-page[data-region="${rid}"]`);
      if (!sec) continue;
      if (!!sec.dataset.folded !== isFolded(state, rid)) { replaceSection(state, rid); continue; }
      const head = sec.querySelector('.jr-rhead');
      if (head) head.innerHTML = regionHeadHTML(state, rid);
    }
    if (regionsDirty.size) {
      updateTools(state);
      const msg = body.querySelector('.jr-filter-empty');
      if (msg) msg.textContent = filter === 'keep' ? 'No keepsakes yet. They take weeks: keep the favourite food out.' : 'Nothing to show here yet.';
      applyFilter();
    }
  }
  function observeEntries() {
    if (io) io.disconnect();
    if (!('IntersectionObserver' in window)) return;
    io = new IntersectionObserver(list => {
      for (const it of list) {
        it.target.classList.toggle('jr-away', !it.isIntersecting);   // its tags hold still until it is on screen
        if (it.intersectionRatio >= 0.6) inView.add(it.target.dataset.id);
      }
    }, { root: el, threshold: [0, 0.6] });
    for (const n of body.querySelectorAll('.jr-entry')) io.observe(n);
  }

  // ---------------- view: visiting list ----------------
  function rowHTML(state, id) {
    const b = BIRD_BY_ID[id];
    const e = entryOf(state, id);
    const seen = !!(e && (e.seenHome || e.seenAway));
    const on = isEnabled(state, id);
    const needs = E.birdNeeds(state, id);
    const trip = b.region !== state.homeRegion;
    let note = '';
    if (!on) note = 'staying away for now';
    else if (needs && needs.night) note = needs.comesNow ? 'about tonight' : 'comes after dark';
    else if (needs && !needs.comesNow) {
      const fav = needs.foods.find(f => f.feederOwned) || needs.foods[0];
      note = fav ? `waiting for ${lc(itemName(fav.seedId))}` : 'nothing out it wants';
    } else note = e && e.seenHome ? `${e.visits} visit${e.visits === 1 ? '' : 's'} so far` : 'not stopped by yet';
    const art = seen ? birdSVG(id, { pose: 'perch', size: 46 }) : silhouette(id, 46, false);
    return `<button class="jr-row ${on ? 'on' : 'off'}" data-id="${id}" role="switch" aria-checked="${on}" aria-label="${esc(b.name)}: ${on ? 'welcome' : 'not today'}">
      <span class="jr-tick" aria-hidden="true"><svg viewBox="0 0 32 32"><path class="jr-box" d="M5 7c7-1 15-1 21 0 1 6 1 13 0 19-7 1-14 1-21 0-1-6-1-13 0-19z"/><path class="jr-check" d="M8 17l6 6c3-8 8-15 15-20"/><path class="jr-cross" d="M10 10l12 12M22 10 10 22"/></svg></span>
      <span class="jr-row-art">${art}</span>
      <span class="jr-row-text"><span class="jr-row-name">${esc(b.name)}${trip ? `<em class="jr-row-from">${esc(REGION_BY_ID[b.region].name)}</em>` : ''}</span><span class="jr-row-note">${esc(note)}</span></span>
      <span class="jr-tag ${on ? 'yes' : 'no'}">${on ? 'welcome' : 'not today'}</span>
    </button>`;
  }
  function renderList(state) {
    const list = state.homeList.slice();
    const onCount = list.filter(id => isEnabled(state, id)).length;
    const homeIds = list.filter(id => BIRD_BY_ID[id] && BIRD_BY_ID[id].region === state.homeRegion);
    const brought = E.tripBirds(state);
    const awayIds = list.filter(id => BIRD_BY_ID[id] && BIRD_BY_ID[id].region !== state.homeRegion);
    const tripIds = awayIds.filter(id => brought.includes(id)), keptIds = awayIds.filter(id => !brought.includes(id));
    const notListed = BIRDS.length - list.length;
    body.innerHTML = `<section class="jr-listpage paper lined">
      <i class="tape mint"></i>
      <h2>Who's welcome on the porch</h2>
      <p class="note jr-list-intro">Tick the birds you'd like to see. Switched-off birds stay in the journal, they just won't drop by. Hiding birds never makes a rare one come sooner.</p>
      <p class="jr-list-count"><b class="jr-on-count">${onCount}</b> of ${list.length} welcome</p>
      <h3 class="jr-list-h">From around home</h3>
      <div class="jr-rows">${homeIds.map(id => rowHTML(state, id)).join('')}</div>
      ${tripIds.length ? `<h3 class="jr-list-h">Brought home from trips</h3><div class="jr-rows">${tripIds.map(id => rowHTML(state, id)).join('')}</div>` : ''}
      ${keptIds.length ? `<h3 class="jr-list-h">From an earlier home</h3><div class="jr-rows">${keptIds.map(id => rowHTML(state, id)).join('')}</div>` : ''}
      <p class="jr-list-status" role="status" hidden></p>
      ${notListed ? `<p class="note jr-list-foot">${notListed} more bird${notListed === 1 ? '' : 's'} can join this list: every trip brings one home.</p>` : '<p class="note jr-list-foot">Every bird that can visit a porch is on your list. What a porch.</p>'}
    </section>`;
    for (const id of list) sigs[id] = entrySig(state, id);
    lastPorch = porchSig(state);
  }
  function updateList(state) {
    const p = porchSig(state);
    let dirty = p !== lastPorch;
    if (!dirty) for (const id of state.homeList) if (entrySig(state, id) !== sigs[id]) { dirty = true; break; }
    if (!dirty) return;
    // Patch rows in place (keeps scroll and any running wiggle) unless the list itself grew.
    const rows = body.querySelectorAll('.jr-row');
    if (rows.length !== state.homeList.length) { renderList(state); return; }
    lastPorch = p;
    for (const row of rows) {
      const id = row.dataset.id;
      const s = entrySig(state, id);
      if (s !== sigs[id] || dirty) { sigs[id] = s; row.replaceWith(h(rowHTML(state, id))); }
    }
    const c = body.querySelector('.jr-on-count');
    if (c) c.textContent = state.homeList.filter(id => isEnabled(state, id)).length;
  }

  // ---------------- view: keepsake shelf ----------------
  function cellHTML(state, id) {
    const b = BIRD_BY_ID[id];
    const e = entryOf(state, id);
    const has = !!(e && e.keepsakeAt);
    const nb = newBits(state, id) & BIT_KEEP;
    if (has) {
      return `<button class="jr-cell has" data-id="${id}" data-ks="1" aria-label="${esc(b.keepsake.name)} from the ${esc(b.name)}">
        <span class="jr-cell-art" style="--t:${tilt('k' + id, 7)}deg">${keepsakeSVG(b.keepsake.id, { size: 54 })}</span>
        <span class="jr-cell-tag">${esc(b.keepsake.name)}</span>${nb ? '<span class="jr-new">new!</span>' : ''}
      </button>`;
    }
    const known = kindOf(state, id) !== 'unknown';
    const st = known ? E.birdStatus(state, id) : null;
    const mood = st && st.onHomeList && st.seenHome ? (MOOD_SHORT[st.keepsakeMood] || '') : '';
    const tag = !known ? 'unmet' : mood || (st && st.onHomeList ? 'not yet visited' : 'seen on a trip');
    return `<button class="jr-cell empty ${known ? 'known' : ''} ${mood ? 'm-' + st.keepsakeMood : ''}" data-id="${id}" data-ks="1" aria-label="${known ? `Empty slot for the ${esc(b.name)}'s keepsake${mood ? ', ' + mood : ''}` : 'Empty slot for an unmet bird'}">
      <span class="jr-cell-slot" style="--t:${tilt('k' + id, 7)}deg"><span class="jr-ghost">${keepsakeSVG(b.keepsake.id, { size: 50 })}</span>${known ? `<span class="jr-cell-bird">${birdSVG(id, { pose: 'perch', size: 26, edge: false })}</span>` : '<b>?</b>'}</span>
      <span class="jr-cell-tag">${esc(tag)}</span>
    </button>`;
  }
  function renderShelf(state) {
    const c = E.journalCompletion(state);
    const parts = [];
    for (const rid of regionOrder(state)) {
      const r = REGION_BY_ID[rid];
      const n = c.byRegion[rid].keepsakes;
      parts.push(`<section class="jr-sbox" data-region="${rid}">
        <h3 class="jr-box-title"><span>${esc(r.name)}</span><small>${n}/${c.byRegion[rid].total}</small></h3>
        <div class="jr-box-frame"><div class="jr-box-grid">${BIRDS_BY_REGION[rid].map(b => cellHTML(state, b.id)).join('')}</div></div>
      </section>`);
      for (const b of BIRDS_BY_REGION[rid]) sigs[b.id] = entrySig(state, b.id);
    }
    body.innerHTML = `<div class="jr-shelf">
      <div class="jr-shelf-intro paper tilt-l"><i class="tape pink"></i>
        <h2>Keepsake shelf</h2>
        <p class="note">${c.keepsakes ? `${c.keepsakes} of ${c.total} little gifts, each left by one bird, once.` : 'Nothing on the shelf yet. These take weeks, so be patient.'}</p>
        <p class="jr-shelf-how">Each bird leaves one keepsake, once, after it has been visiting home for a while. Its favourite food out and a favourite seat (spruced up) make it likelier. The word under each slot is how warm that bird is. Tap any slot to look closer.</p>
      </div>
      ${parts.join('')}
    </div>`;
  }
  function updateShelf(state) {
    let any = false;
    for (const b of BIRDS) {
      const s = entrySig(state, b.id);
      if (s === sigs[b.id]) continue;
      sigs[b.id] = s; any = true;
      const old = body.querySelector(`.jr-cell[data-id="${b.id}"]`);
      if (old) old.replaceWith(h(cellHTML(state, b.id)));
    }
    if (any) {
      const c = E.journalCompletion(state);
      for (const sec of body.querySelectorAll('.jr-sbox')) sec.querySelector('small').textContent = `${c.byRegion[sec.dataset.region].keepsakes}/${c.byRegion[sec.dataset.region].total}`;
    }
  }

  // ---------------- view: expeditions ----------------
  // One page per expedition (travel-only places, js/data/expeditions.js). Their birds are not porch birds: they stay
  // out of the catalog, the counts above, the visiting list and the keepsake shelf, and live only here.
  const xRec = (state, exId) => (state.expeditions && state.expeditions[exId]) || { trips: 0, clues: 0, found: {}, keepsakes: {}, souvenir: null, completedAt: null };
  const xSeenCount = (state, id) => Math.max(xFoundAt(state, id) ? 1 : 0, (state.expeditionLog || []).filter(x => (x.sightings || []).includes(id)).length);
  let lastX = '';
  function xSig(state) {
    return JSON.stringify([E.expeditionsUnlocked(state), state.stats.trips, state.expeditions, (state.expeditionLog || []).length, xNewCount(state)]);
  }
  function xEntryHTML(state, id) {
    const b = EXPEDITION_BIRD_BY_ID[id];
    const at = xFoundAt(state, id);
    const t = tilt('x' + id);
    if (at) {
      return `<button class="jr-entry jr-xentry found ${b.legend ? 'legend' : ''}" data-xid="${id}" style="--t:${t}deg" aria-label="${esc(b.name)}, found">
        <i class="tape ${tapeFor(id)}"></i>
        <span class="jr-xcard">
          <span class="jr-xart">${expeditionBirdSVG(id, { size: 112 })}</span>
          <span class="jr-cap">${esc(b.name)}</span>
          <span class="jr-xwhen">${b.legend ? 'the legend · ' : ''}found ${esc(fmtDate(at))}</span>
        </span>${xIsNew(state, id) ? '<span class="jr-new">new!</span>' : ''}
      </button>`;
    }
    const rec = xRec(state, b.expedition);
    return `<button class="jr-entry jr-unknown jr-xentry ${b.legend ? 'legend' : ''}" data-xid="${id}" style="--t:${t}deg" aria-label="${b.legend ? 'The legend, not found yet' : `A bird not found yet: ${esc(hintLine(b))}`}">
      <span class="jr-un-paper">
        <span class="jr-xart sil">${expeditionBirdSVG(id, { size: 96, found: false })}<b>?</b></span>
        <span class="jr-cap">${b.legend ? 'the legend' : '? ? ?'}</span>
        ${b.legend ? `<span class="jr-heard"><span>clues:</span> ${rec.clues}</span>` : ''}
        <span class="jr-hint">${esc(hintLine(b))}</span>
      </span>
    </button>`;
  }
  function xPageHTML(state, ex) {
    const rec = xRec(state, ex.id);
    const found = ex.birds.filter(id => rec.found[id] !== undefined).length;
    const ks = Object.keys(rec.keepsakes || {}).length;
    const legend = EXPEDITION_BIRD_BY_ID[ex.legend];
    const style = `--sky:${ex.palette.sky};--accent:${ex.palette.accent};--accent-ink:${inkier(ex.palette.accent)}`;
    const shelf = ex.birds.map(id => {
      const b = EXPEDITION_BIRD_BY_ID[id], has = rec.keepsakes && rec.keepsakes[b.keepsake.id] !== undefined;
      return `<span class="jr-xks ${has ? 'has' : ''}" title="${has ? esc(b.keepsake.name) : 'not yet'}">${has ? expeditionKeepsakeSVG(b.keepsake.id, { size: 40 }) : '<b>?</b>'}</span>`;
    }).join('');
    const scraps = E.expeditionOptions(state).find(o => o.expeditionId === ex.id);
    const nScraps = scraps ? scraps.clueNotes.length : 0;
    return `<section class="jr-page jr-xpage paper" data-exp="${ex.id}" style="${style}">
      <header class="jr-rhead">
        <i class="tape blue jr-rtape"></i>
        <div class="jr-xscene">${expeditionSceneSVG(ex.id, { w: 400, h: 120 })}<span class="jr-xflag">expedition</span></div>
        <h2 class="jr-rtitle">${esc(ex.name)}</h2>
        <p class="jr-rtag note">${esc(ex.tagline)}</p>
        <div class="jr-rcount"><b>${found}/${ex.birds.length}</b> found <span class="jr-rmini">· ${rec.trips} expedition${rec.trips === 1 ? '' : 's'} · ${ks} keepsake${ks === 1 ? '' : 's'}</span></div>
        <span class="jr-rbar" aria-hidden="true"><i style="width:${(found / ex.birds.length) * 100}%;background:${ex.palette.accent}"></i></span>
      </header>
      <div class="jr-grid">${ex.birds.map(id => xEntryHTML(state, id)).join('')}</div>
      <div class="jr-xfoot">
        <span class="jr-xfoot-k">keepsakes from here</span><span class="jr-xshelf">${shelf}</span>
        ${nScraps ? `<button class="jr-xscraps" data-xid="${ex.legend}">${ICONS.journal}<span><b>${nScraps} diary scrap${nScraps === 1 ? '' : 's'}</b> about the ${rec.found[ex.legend] !== undefined ? esc(legend.name) : 'legend'}</span></button>` : ''}
        ${rec.souvenir ? `<p class="jr-xsouv-line">${souvenirSVG(legend.souvenir.id, { size: 30 })}<span>The ${esc(legend.souvenir.name.toLowerCase())} sits on the porch rail.</span></p>` : ''}
      </div>
    </section>`;
  }
  function renderExp(state) {
    xRendered = true;
    lastX = xSig(state);
    const unlocked = E.expeditionsUnlocked(state);
    const anyFound = EXPEDITIONS.some(ex => Object.keys(xRec(state, ex.id).found).length);
    if (!unlocked && !anyFound) {
      const need = (E.TUNING.expedition && E.TUNING.expedition.unlockTrips) || 5, have = Math.min(need, state.stats.trips || 0);
      body.innerHTML = `<section class="jr-listpage jr-xlocked paper lined"><i class="tape blue"></i>
        <h2>Expeditions</h2>
        <p class="note">Far places nobody calls home, where the rarest birds still hide. Their birds never come to a porch: what I bring back is a page here and a keepsake.</p>
        <p class="jr-xlock-n"><b>${need - have} more trip${need - have === 1 ? '' : 's'}</b> until the first one opens (${have} of ${need}).</p>
        <button class="btn small" data-go="travel">To the travel desk</button>
      </section>`;
      return;
    }
    body.innerHTML = `<div class="jr-xintro note">Expedition birds live where they live: they never visit the porch, so they have their own pages and keep out of the counts above.</div>
      ${EXPEDITIONS.map(ex => xPageHTML(state, ex)).join('')}`;
  }
  function updateExp(state) {
    if (xSig(state) === lastX) return;
    const top = el.scrollTop;
    renderExp(state);
    el.scrollTop = top;
  }
  function xSheetHTML(state, id) {
    const b = EXPEDITION_BIRD_BY_ID[id];
    const ex = EXPEDITION_BY_ID[b.expedition];
    const rec = xRec(state, ex.id);
    const at = xFoundAt(state, id);
    const opt = E.expeditionOptions(state).find(o => o.expeditionId === ex.id) || { clueNotes: [], clues: 0, pityAt: 7, pityClues: 7 };
    const row = (E.expeditionChances(state, ex.id, false) || []).find(r => r.speciesId === id) || {};
    const gear = b.gear ? ITEM_BY_ID[b.gear] : null;
    const hero = at ? `<span class="jr-hero-art sticker">${expeditionBirdSVG(id, { size: 170 })}</span>`
      : `<span class="jr-xart sil big">${expeditionBirdSVG(id, { size: 150, found: false })}<b>?</b></span>`;
    const tags = `<div class="jr-tags">
      <span class="jr-chip" style="--c:${ex.palette.accent}">${esc(ex.name)}</span>
      ${b.legend && at ? '<span class="jr-chip jr-xlegend">the legend</span>' : ''}
      <span class="jr-chip">never visits the porch</span>
    </div>`;
    let story;
    if (at) {
      const fee = row.footage || { coins: 0, feathers: 0 };
      story = `<div class="jr-blurb paper lined tilt-l"><i class="tape ${tapeFor(id)}"></i><p>${esc(b.blurb)}</p></div>
        <div class="jr-call"><span class="jr-call-bubble">${esc(b.call)}</span><span class="jr-call-who">its call</span></div>
        <div class="jr-fact tilt-r"><b>Did you know?</b> ${esc(b.funFact)}</div>
        <div class="jr-stats">
          <div class="jr-stat"><b>${esc(fmtDate(at))}</b><span>first found</span></div>
          <div class="jr-stat"><b>${xSeenCount(state, id)}</b><span>expedition${xSeenCount(state, id) === 1 ? '' : 's'} seen on</span></div>
          <div class="jr-stat"><b>${ICONS.coin}${fee.coins}${fee.feathers ? `<small> + ${ICONS.feather}${fee.feathers}</small>` : ''}</b><span>if filmed again</span></div>
        </div>`;
    } else {
      const sure = !b.legend && opt.missing?.every(x => x === id || x === opt.legend);   // the new bird of the next expedition can only be this one
      const help = gear ? `${row.gearOwned ? 'My' : 'A'} ${lc(gear.name)} ${row.gearOwned ? 'helps' : 'would help'} with this one.` : '';
      story = `<div class="jr-blurb paper lined tilt-l"><i class="tape"></i><p class="jr-pencil">${b.legend
        ? `${esc(legendWords(b.expedition).rumour)} ${opt.clues ? `I have ${opt.clues} clue${opt.clues === 1 ? '' : 's'}; at ${opt.pityAt} I'll find it for sure.` : esc(legendWords(b.expedition).hidden)}`
        : `Not found yet: something ${esc(hintLine(b))}. ${help}`}</p></div>
        <p class="jr-xodds note">Next expedition: ${esc(chanceWord(sure ? 1 : row.chance))}${b.legend ? '' : '. Every expedition finds a new bird until the other five are found; only the legend can hide'}.</p>`;
    }
    const keep = at && rec.keepsakes[b.keepsake.id] !== undefined
      ? `<div class="jr-keep"><span class="jr-keep-box">${expeditionKeepsakeSVG(b.keepsake.id, { size: 76 })}</span>
          <div><b class="jr-keep-name">${esc(b.keepsake.name)}</b><p class="note">${esc(b.keepsake.note)}</p><p class="jr-keep-date">brought home ${esc(fmtDate(rec.keepsakes[b.keepsake.id]))}</p></div></div>`
      : `<div class="jr-keep"><span class="jr-keep-box empty"><b>?</b></span><div><b class="jr-keep-name">Not yet</b><p class="note">The first time I find it, I bring something home.</p></div></div>`;
    let legendBlock = '';
    if (b.legend) {
      const notes = opt.clueNotes || [];
      const total = (b.clues || []).length;
      const scraps = notes.map((n, i) => `<li class="jr-xscrap" style="--t:${tilt('sc' + i, 1.2)}deg"><span class="jr-xscrap-k">scrap ${i + 1}</span>${esc(n)}</li>`).join('')
        + (at ? '' : Array.from({ length: Math.max(0, opt.pityAt - notes.length) }, (_, i) => `<li class="jr-xscrap empty"><span class="jr-xscrap-k">scrap ${notes.length + i + 1}</span>not found yet</li>`).join(''));
      legendBlock = `<h3 class="jr-sec">Diary scraps <small>${at ? `all ${total}` : `${notes.length} of ${opt.pityAt}`}</small></h3>
        ${scraps ? `<ol class="jr-xscraplist">${scraps}</ol>` : ''}
        ${at && notes.length ? `<p class="jr-look-note note">Every clue I found, and the ones luck skipped, pieced together ${esc(legendWords(b.expedition).pieced)}.</p>` : ''}
        <h3 class="jr-sec">Souvenir</h3>
        ${rec.souvenir ? `<div class="jr-keep jr-xsouv"><span class="jr-keep-box">${souvenirSVG(b.souvenir.id, { size: 76 })}</span>
          <div><b class="jr-keep-name">${esc(b.souvenir.name)}</b><p class="note">${esc(b.souvenir.note)}</p><p class="jr-keep-date">on the porch rail since ${esc(fmtDate(rec.souvenir))}</p></div></div>`
          : `<div class="jr-keep"><span class="jr-keep-box empty"><b>?</b></span><div><b class="jr-keep-name">Not yet</b><p class="note">Something for the porch, ${esc(legendWords(b.expedition).souvenir)}.</p></div></div>`}`;
    }
    return `<div class="jr-sheet jr-xsheet" data-xid="${id}">
      <button class="jr-close" aria-label="Close">${ICONS.close}</button>
      <div class="jr-hero ${b.legend && !at ? 'night' : ''}" style="--sky:${b.legend ? '#2b3a55' : ex.palette.sky};--ground:${ex.palette.ground}">${hero}</div>
      <h2 class="jr-name">${at ? esc(b.name) : b.legend ? 'The legend' : 'A bird I haven\u2019t found'}</h2>
      ${at ? `<p class="jr-sci">${esc(b.sci)}</p>` : ''}
      ${tags}
      ${story}
      ${legendBlock}
      <h3 class="jr-sec">Keepsake</h3>${keep}
      ${at ? '' : '<button class="btn small secondary jr-xgo" data-go="travel">Plan an expedition</button>'}
    </div>`;
  }
  let xSheet = null;
  function openXDetail(id) {
    const state = store.get();
    if (!EXPEDITION_BIRD_BY_ID[id]) return;
    xMarkViewed(state, [id]);
    const s = openSheet(xSheetHTML(state, id), { onClose: () => { if (xSheet && xSheet.el === s.el) xSheet = null; } });
    s.el.classList.add('jr-sheet-wrap', 'jr-xsheet-wrap');
    xSheet = { id, el: s.el };
    s.el.querySelector('.jr-close').onclick = () => closeSheet();
    const go = s.el.querySelector('[data-go]');
    if (go) go.onclick = () => { closeSheet(); ctx.go(go.dataset.go); };
    refreshNow(true);
  }

  // ---------------- detail sheet ----------------
  function polaroidHTML(id, p, i) {
    return `<button class="jr-mini polaroid" data-photo="${i}" style="--t:${tilt(p.id, 4)}deg" aria-label="Photo ${i + 1}: ${count(p.quality, 'star')}, ${esc(POSE_WORD[p.pose] || 'perched')}. Tap to enlarge">
      ${i === 0 ? `<i class="tape ${tapeFor(p.id)}"></i>` : ''}
      ${shotHTML(id, p, 104)}
      ${stars(p.quality)}
      <span class="jr-mini-cap">${esc(TOD_WORD[p.timeOfDay] || '')}${p.at ? ' · ' + esc(fmtDate(p.at)) : ''}${p.auto ? ' · trail cam' : ''}</span>
    </button>`;
  }
  function sheetHTML(state, id) {
    const b = BIRD_BY_ID[id];
    const st = E.birdStatus(state, id);
    const kind = kindOf(state, id);
    const seen = kind === 'photo' || kind === 'sketch';
    const r = REGION_BY_ID[b.region];
    const needs = E.birdNeeds(state, id);
    const odds = E.keepsakeOdds(state, id);
    const listed = st.onHomeList;

    const hero = seen
      ? `<span class="jr-hero-art sticker">${birdSVG(id, { pose: signaturePose(id), size: 170 })}</span>`
      : silhouette(id, 150, false);
    const title = seen || listed ? esc(b.name) : 'A bird you have not met';
    const sci = seen || listed ? `<p class="jr-sci">${esc(b.sci)}</p>` : '';
    const tagRow = `<div class="jr-tags">
      <span class="jr-chip" style="--c:${r.palette.accent}">${esc(r.name)}</span>
      ${seen ? `<span class="jr-chip">${RARITY_WORD[b.rarity]}</span>` : ''}
      ${st.present ? (() => { const rv = state.visitors.find(v => v.speciesId === id && v.morph); return rv ? `<span class="stamp jr-now jr-now-rare">✦ a ${esc(RARE_LOOK_NAMES[rv.morph].toLowerCase())} one is on the porch now</span>` : '<span class="stamp jr-now">on the porch now</span>'; })() : ''}
      ${(seen || listed) && st.migrant ? `<span class="jr-chip jr-migrant">${esc(migrantWords(st.migrant))}</span>` : ''}
    </div>`;

    let story;
    if (seen) {
      story = `<div class="jr-blurb paper lined tilt-l"><i class="tape ${tapeFor(id)}"></i><p>${esc(b.blurb)}</p></div>
        <div class="jr-call"><span class="jr-call-bubble">${esc(b.call)}</span><span class="jr-call-who">its call</span></div>
        <div class="jr-fact tilt-r"><b>Did you know?</b> ${esc(b.funFact)}</div>`;
    } else {
      story = `<div class="jr-blurb paper lined tilt-l"><i class="tape"></i><p class="jr-pencil">${listed
        ? `On my list, but I haven't seen it yet. ${needs && needs.comesNow ? 'It could drop by any time now.' : 'Nothing on the porch is tempting it yet.'}`
        : `Somebody mentioned a bird around the ${esc(r.name)}. I'd have to go and see it for myself.`}</p></div>
        ${listed ? '' : (() => { const c = cluesFor(id); return `<div class="jr-clues">
          ${c.call ? `<div class="jr-call"><span class="jr-call-bubble">${esc(c.call)}</span><span class="jr-call-who">heard, not seen</span></div>` : ''}
          <p class="jr-clue big">${dabsHTML(id)}<span>${esc(c.size)}, ${esc(c.colourLine)}</span></p>
        </div>`; })()}`;
    }

    const stats = seen || listed ? `<div class="jr-stats">
      <div class="jr-stat"><b>${st.visits || 0}</b><span>visit${st.visits === 1 ? '' : 's'} home</span></div>
      <div class="jr-stat"><b>${st.firstSeenAt ? esc(fmtDate(st.firstSeenAt)) : '—'}</b><span>first at home</span></div>
      <div class="jr-stat"><b>${st.seenAway ? esc(fmtDate(st.firstSeenAwayAt) || 'yes') : 'not yet'}</b><span>seen away</span></div>
    </div>` : '';

    let notesBlock = '';
    if (st.seenHome) {
      const pn = porchNotes(state, id);
      const sub = pn.watched ? `from ${pn.watched} visit${pn.watched === 1 ? '' : 's'} I watched` : `${st.visits} visit${st.visits === 1 ? '' : 's'}`;
      notesBlock = `<h3 class="jr-sec">Porch notes <small>${sub}</small></h3>
        <ul class="jr-notes paper lined">${pn.notes.map((n, i) => `<li class="k-${n.kind}" style="--t:${tilt('pn' + id + i, 0.8)}deg">${esc(n.text)}</li>`).join('')}</ul>
        ${pn.todo.length ? `<div class="jr-todo"><b>To try</b><ul>${pn.todo.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}`;
    } else if (seen) {
      notesBlock = `<h3 class="jr-sec">Porch notes</h3><p class="jr-empty-slot">Only seen it on a trip. Once it visits home, I'll start keeping notes.</p>`;
    }
    const photos = (st.photos || []).slice(0, 4);
    // species whose female looks different: one page, two looks, a "pair seen" stamp once both have visited home
    // a male in his seasonal plumage (winter goldfinch, eclipse fairywren) is still the male of the pair
    const slm = st.seasonLook && st.seasonLook.who === 'm' ? st.seasonLook.variant : null;
    const maleLook = !st.looks.m && slm && st.looks[slm] ? slm : undefined;   // only ever seen in winter (or eclipse): draw him as he was seen
    const pairLooks = { m: st.looks.m || (!!slm && !!st.looks[slm]), f: st.looks.f };
    const pairBlock = st.female && st.seenHome ? `<h3 class="jr-sec">Male &amp; female ${pairLooks.m && pairLooks.f ? '<small class="stamp jr-pair">pair seen</small>' : ''}</h3>
      <div class="jr-looks">${[['m', '♂ male', maleLook], ['f', '♀ female', 'f']].map(([k, label, variant]) => `<div class="jr-look ${pairLooks[k] ? 'seen' : ''} ${k === 'm' ? 'picked' : ''}" data-look="${variant || ''}"${pairLooks[k] ? ` role="button" tabindex="0" aria-label="Show the ${label.slice(2)}"` : ''}>
        ${pairLooks[k] ? birdSVG(id, { pose: 'perch', size: 104, variant, props: false }) : silhouette(id, 104, false)}
        <span class="jr-look-cap">${label}${!pairLooks[k] ? ' · not yet' : k === 'm' && maleLook ? ` · ${esc(st.seasonLook.label)} dress` : ''}</span></div>`).join('')}</div>
      ${b.femaleNote ? `<p class="jr-look-note note">${esc(b.femaleNote)}</p>` : ''}` : '';
    // species whose male and female look alike (or nearly): a short note on how the pair can still be told apart
    const alikeBlock = !st.female && st.seenHome && b.alikeNote ? `<h3 class="jr-sec">Male &amp; female <small class="stamp jr-pair">look alike</small></h3>
      <p class="jr-look-note note">${esc(b.alikeNote)}</p>` : '';
    // seasonal plumage (v12): the usual look and the seasonal one (winter goldfinch and starling, eclipse fairywren)
    const sl = st.seasonLook;
    const seasonBlock = sl && st.seenHome ? `<h3 class="jr-sec">Through the year ${st.looks[sl.variant] && st.looks.m ? '<small class="stamp jr-pair">both seen</small>' : ''}</h3>
      <div class="jr-looks">${[['m', sl.variant === 'e' ? '♂ breeding blue' : sl.who === 'all' ? 'spring & summer' : '♂ summer', undefined], [sl.variant, sl.variant === 'e' ? '♂ in eclipse' : sl.who === 'all' ? 'winter' : '♂ winter', sl.variant], ...(sl.fVariant ? [[sl.fVariant, '♀ winter', sl.fVariant]] : [])].map(([k, label, variant]) => `<div class="jr-look ${st.looks[k] ? 'seen' : ''} ${k === 'm' ? 'picked' : ''}" data-look="${variant || ''}"${st.looks[k] ? ` role="button" tabindex="0" aria-label="Show the ${esc(label)} look"` : ''}>
        ${st.looks[k] ? birdSVG(id, { pose: 'perch', size: 104, variant, props: false }) : silhouette(id, 104, false)}
        <span class="jr-look-cap">${label}${st.looks[k] ? '' : ' · not yet'}</span></div>`).join('')}</div>
      <p class="jr-look-note note">${esc(SEASON_NOTES[id] || '')} ${esc(seasonMonths(sl.months))}</p>` : '';
    // colour forms (v13): the eastern screech-owl comes grey or red, both seen as they turn up
    const fm = b.forms;
    const formsBlock = fm && st.seenHome ? `<h3 class="jr-sec">${esc(fm.base[0].toUpperCase() + fm.base.slice(1))} &amp; ${esc(fm.label)} ${st.looks.m && st.looks[fm.variant] ? '<small class="stamp jr-pair">both seen</small>' : ''}</h3>
      <div class="jr-looks">${[['m', fm.base, undefined], [fm.variant, fm.label, fm.variant]].map(([k, label, variant]) => `<div class="jr-look ${st.looks[k] ? 'seen' : ''} ${k === 'm' ? 'picked' : ''}" data-look="${variant || ''}"${st.looks[k] ? ` role="button" tabindex="0" aria-label="Show the ${esc(label)} one"` : ''}>
        ${st.looks[k] ? birdSVG(id, { pose: 'perch', size: 104, variant, props: false }) : silhouette(id, 104, false, false)}
        <span class="jr-look-cap">${esc(label)}${st.looks[k] ? '' : ' · not yet'}</span></div>`).join('')}</div>
      <p class="jr-look-note note">${esc(fm.note)}</p>` : '';
    // the species' rare look (v12): a slot that fills when one turns up, with its best photo
    const rareBlock = st.seenHome ? (st.rare
      ? `<h3 class="jr-sec">Rare look <small class="stamp jr-rare-stamp">${esc(RARE_LOOK_NAMES[st.rare.look].toLowerCase())}</small></h3>
        <div class="jr-rare has"><span class="jr-rare-art">${st.rare.photo ? shotHTML(id, st.rare.photo, 96) : birdSVG(id, { pose: 'perch', size: 96, morph: st.rare.look, props: false })}</span>
          <div><p class="note">${esc(RARE_LOOK_NOTES[st.rare.look])}</p><p class="jr-keep-date">first seen ${esc(fmtDate(st.rare.firstAt))}${st.rare.seen > 1 ? ` · ${st.rare.seen} visits` : ''}${st.rare.photo ? ` · photo ${'★'.repeat(st.rare.photo.quality)}` : ' · no photo yet'}</p></div></div>`
      : `<h3 class="jr-sec">Rare look</h3><div class="jr-rare"><span class="jr-rare-art empty">${silhouette(id, 80, false)}</span><p class="note">Once in a long while a ${esc(RARE_LOOK_NAMES[st.rareLook].toLowerCase())} ${esc(b.name)} turns up. I'll know it when I see it.</p></div>`) : '';
    const photoBlock = seen ? `<h3 class="jr-sec">Best photos ${st.photoCount ? `<small>${st.photoCount} taken</small>` : ''}</h3>
      ${photos.length ? `<div class="jr-photos">${photos.map((p, i) => polaroidHTML(id, p, i)).join('')}</div>`
        : `<div class="jr-empty-slot">No photo yet. Tap a visitor on the porch to snap one.</div>`}` : '';

    let keep;
    if (st.hasKeepsake) {
      keep = `<div class="jr-keep has" data-kview="${id}" role="button" tabindex="0" aria-label="Look closer at the ${esc(b.keepsake.name)}"><span class="jr-keep-box">${keepsakeSVG(b.keepsake.id, { size: 76 })}</span>
        <div><b class="jr-keep-name">${esc(b.keepsake.name)}</b><p class="note">${esc(b.keepsake.note)}</p>${st.keepsakeAt ? `<p class="jr-keep-date">left on ${esc(fmtDate(st.keepsakeAt))}</p>` : ''}</div></div>`;
    } else {
      let hint = 'Keepsakes come from birds that visit home.';
      if (listed && odds) {
        hint = st.seenHome ? `It is ${MOOD_WORD[odds.mood] || 'getting to know you'}.` : 'It has to visit a few times first.';
        const tip = (odds.tips || [])[0];
        if (tip && st.seenHome) {
          if (tip.kind === 'food') hint += ` Its favourite is ${lc(itemName(tip.seedId))}.`;
          else if (tip.kind === 'seat') hint += ` ${withA(lc(itemName(tip.itemId))).replace('a', 'A')} on the porch would help.`;
          else if (tip.kind === 'upgrade') hint += ` Sprucing up the ${lc(itemName(tip.itemId))} would help.`;
        }
      } else if (!listed) hint = 'Bring it home from a trip first; keepsakes are left on your own porch.';
      keep = `<div class="jr-keep"><span class="jr-keep-box empty"><span class="jr-ghost">${keepsakeSVG(b.keepsake.id, { size: 64 })}</span><b>?</b></span><div><b class="jr-keep-name">Not yet</b><p class="note">${esc(hint)}</p></div></div>`;
    }

    const foodChips = (needs ? needs.foods : []).map((f, i) => {
      const show = seen || i === 0;
      if (!show) return '';
      return `<span class="jr-need ${f.loaded ? 'ok' : ''}">${itemSVG(f.seedId, { size: 30 })}<span>${esc(itemName(f.seedId))}${f.favourite && seen ? ' <em class="fav">♥ fav</em>' : ''}${f.loaded ? ' <em>out now</em>' : !f.feederOwned ? ' <em>needs a feeder</em>' : ''}</span></span>`;
    }).join('');
    const likeChips = seen ? (needs ? needs.likes : []).map(l =>
      `<span class="jr-need ${l.placed ? 'ok' : ''}">${itemSVG(l.itemId, { size: 30 })}<span>${esc(itemName(l.itemId))}${l.placed ? ' <em>out</em>' : l.owned ? ' <em>owned</em>' : ''}</span></span>`).join('') : '';
    const nightChip = needs && needs.night ? `<span class="jr-need ${needs.comesNow ? 'ok' : ''}">${MOON_ICON}<span>After dark${seen ? ' <em>hunts moths, no seed</em>' : ''}</span></span>` : '';
    const wants = `<h3 class="jr-sec">${seen ? 'What it eats & likes' : 'A clue'}</h3>
      <div class="jr-needs">${nightChip}${foodChips}${likeChips}</div>`;

    let toggle;
    if (listed) {
      const on = st.enabled;
      toggle = `<button class="jr-toggle ${on ? 'on' : 'off'}" data-toggle="${id}" role="switch" aria-checked="${on}">
        <span class="jr-tick" aria-hidden="true"><svg viewBox="0 0 32 32"><path class="jr-box" d="M5 7c7-1 15-1 21 0 1 6 1 13 0 19-7 1-14 1-21 0-1-6-1-13 0-19z"/><path class="jr-check" d="M8 17l6 6c3-8 8-15 15-20"/><path class="jr-cross" d="M10 10l12 12M22 10 10 22"/></svg></span>
        <span class="jr-toggle-text"><b>${on ? 'Welcome on the porch' : 'Not today'}</b><small>${on ? 'tap to keep it away for a while' : 'tap to welcome it back'}</small></span>
      </button><p class="jr-toggle-msg" aria-live="polite"></p>`;
    } else {
      toggle = `<div class="jr-notlisted note">Not on your visiting list. A trip to the ${esc(r.name)} could bring it home.
        <button class="btn small secondary" data-go="travel">Plan a trip</button></div>`;
    }

    return `<div class="jr-sheet" data-id="${id}">
      <button class="sheet-x jr-x" aria-label="Close">${ICONS.close}</button>
      <div class="jr-hero" style="--sky:${r.palette.sky};--ground:${r.palette.ground};--sil:url(#jr-sil-${b.region})">${hero}</div>
      <h2 class="jr-name">${title}</h2>${nickRowHTML(state, id)}${sci}
      ${tagRow}
      ${pairBlock}${alikeBlock}${seasonBlock}${formsBlock}
      ${story}
      ${stats}
      ${notesBlock}
      ${rareBlock}
      ${farSectionHTML(state, id, p => shotHTML(id, p, 64))}
      ${photoBlock}
      <h3 class="jr-sec">Keepsake</h3>${keep}
      ${wants}
      <h3 class="jr-sec">Visiting</h3>${toggle}
    </div>`;
  }
  // The names it goes by, with a button to give it (or him, or her) a name of my own once it has visited home.
  const SEX_MARK = { m: '♂', f: '♀', '': '' };
  function nickRowHTML(state, id) {
    const nn = nicknames(state, id), can = nameable(state, id);
    if (!nn.length && !can.length) return '';
    const shown = nn.map(x => `"${esc(x.name)}"${x.sex ? `<span class="jr-nick-sex" aria-label="${x.sex === 'f' ? 'female' : 'male'}"> ${SEX_MARK[x.sex]}</span>` : ''}`).join(' and ');
    const label = nn.length ? 'Rename' : can.length > 1 ? 'Name them' : `Give ${{ m: 'him', f: 'her', '': 'it' }[can[0]]} a nickname`;
    return `<div class="jr-nickrow">${shown ? `<p class="jr-nick big">known on the porch as ${shown}</p>` : ''}${can.length
      ? `<button class="jr-rename" data-rename="${id}" aria-label="${esc(label)}${nn.length ? `, ${esc(BIRD_BY_ID[id].name)}` : ''}">${esc(label)}</button>` : ''}</div>`;
  }
  // the inline editor: one field per bird I can name (him and her, or the pair), filled with the name it goes by now
  function nickEditHTML(state, id) {
    const earned = ((entryOf(state, id) || {}).visits || 0) >= NICK_AT;
    const fields = nameable(state, id).map(sex => {
      const porch = earned ? porchName(id, sex === 'f' ? 'f' : 'm') : '';
      const now = ownName(state, id, sex) || porch;
      const who = sex === 'f' ? '♀ Her name' : sex === 'm' ? '♂ His name' : 'Nickname';
      return `<label class="jr-nickfield"><span class="label">${who}</span><input class="st-input" data-sex="${sex}" maxlength="${E.NICK_MAX}" autocomplete="off" enterkeyhint="done" value="${esc(now)}" placeholder="${esc(porch || 'a nickname')}"></label>`;
    }).join('');
    return `<form class="jr-nickedit" novalidate>${fields}
      <p class="note jr-nickhint">${earned ? 'Leave it empty to go back to the name the porch gave it.' : 'Leave it empty for no nickname.'}</p>
      <div class="row"><button class="btn small" type="submit">Save</button><button class="btn small secondary" type="button" data-nick-cancel>Cancel</button></div></form>`;
  }
  function openNickEdit(sel, id) {
    const row = sel.querySelector('.jr-nickrow');
    if (!row || !sheet) return;
    sheet.editing = true;   // the 1 s tick must not redraw the page under the keyboard
    row.innerHTML = nickEditHTML(store.get(), id);
    const form = row.querySelector('form');
    const done = () => { if (!sheet) return; sheet.editing = false; sheet.sig = ''; rerenderSheet(store.get()); sheet?.el.querySelector('.jr-rename')?.focus({ preventScroll: true }); };
    form.onsubmit = ev => {
      ev.preventDefault();
      const state = store.get();
      const earned = ((entryOf(state, id) || {}).visits || 0) >= NICK_AT;
      let bad = false, changed = false;
      for (const inp of form.querySelectorAll('input[data-sex]')) {
        const sex = inp.dataset.sex;
        let name = inp.value.trim();
        if (earned && name === porchName(id, sex === 'f' ? 'f' : 'm')) name = '';   // the porch's own name needs no saving
        if (name === ownName(state, id, sex)) continue;
        const res = store.dispatch('renameBird', { speciesId: id, sex, name });
        if (res && res.ok === false) bad = true; else changed = true;
      }
      if (bad) ctx.toast?.('That name will not fit in the journal');
      else if (changed) ctx.toast?.('Name saved in the journal');
      done();
    };
    form.querySelector('[data-nick-cancel]').onclick = done;
    form.onkeydown = ev => { if (ev.key === 'Escape') { ev.preventDefault(); done(); } };
    form.querySelector('input')?.focus();
  }
  function openDetail(id) {
    const state = store.get();
    if (!BIRD_BY_ID[id]) return;
    markViewed(state, [id]);
    const s = openSheet(sheetHTML(state, id), { onClose: () => { if (sheet && sheet.el === s.el) sheet = null; } });
    s.el.classList.add('jr-sheet-wrap');
    sheet = { id, el: s.el, close: s.close, sig: sheetSig(state, id) };
    wireSheet(s.el);
    refreshNow(true);
  }
  function rerenderSheet(state) {
    if (!sheet || !sheet.el.isConnected) { sheet = null; return; }
    if (sheet.editing) return;
    const sig = sheetSig(state, sheet.id);
    if (sig === sheet.sig) return;
    sheet.sig = sig;
    const top = sheet.el.scrollTop;
    sheet.el.innerHTML = sheetHTML(state, sheet.id);
    sheet.el.scrollTop = top;
    wireSheet(sheet.el);
  }
  function wireSheet(sel) {
    sel.querySelector('.jr-x').onclick = () => closeSheet();
    const go = sel.querySelector('[data-go]');
    if (go) go.onclick = () => { closeSheet(); ctx.go(go.dataset.go); };
    const tg = sel.querySelector('[data-toggle]');
    if (tg) tg.onclick = () => toggleBird(tg.dataset.toggle, tg);
    for (const ph of sel.querySelectorAll('[data-photo]')) ph.onclick = () => openViewer(sheet ? sheet.id : sel.querySelector('.jr-sheet').dataset.id, +ph.dataset.photo);
    const ks = sel.querySelector('.jr-keep[data-kview]');
    if (ks) ks.onclick = () => openKeepsake(ks.dataset.kview);
    const rn = sel.querySelector('[data-rename]');
    if (rn) rn.onclick = () => openNickEdit(sel, rn.dataset.rename);
    // tapping a seen look shows that plumage in the big picture at the top
    const heroArt = sel.querySelector('.jr-hero-art'), sid = sel.querySelector('.jr-sheet')?.dataset.id;
    for (const lk of sel.querySelectorAll('.jr-look.seen[data-look]')) lk.onclick = () => {
      if (!heroArt || !sid) return;
      heroArt.innerHTML = birdSVG(sid, { pose: signaturePose(sid), size: 170, variant: lk.dataset.look || undefined });
      for (const o of sel.querySelectorAll('.jr-look')) o.classList.toggle('picked', o === lk);
    };
  }

  // ---------------- photo viewer ----------------
  // A full-screen look at one photo, laid over the open sheet (inside the shared overlay, so
  // closing the sheet or leaving the screen removes it too). Swipe or use the arrows.
  let viewer = null;
  function closeViewer() {
    if (!viewer) return;
    const v = viewer; viewer = null;
    if (v.onKey) document.removeEventListener('keydown', v.onKey);
    if (v.under) v.under.inert = false;
    const had = v.el.contains(document.activeElement);
    v.el.remove();
    if (had && v.under && v.under.isConnected) (v.under.querySelector(`[data-photo="${v.i}"]`) || v.under).focus({ preventScroll: true });
  }
  function viewerHTML(state, id, i) {
    const b = BIRD_BY_ID[id];
    const st = E.birdStatus(state, id);
    const photos = (st.photos || []).slice(0, 4);
    const p = photos[i];
    if (!p) return '';
    const where = p.itemId ? `on ${the(p.itemId)}` : p.spot === 'feeder' ? 'at the feeder' : 'on the porch';
    const rank = i === 0 ? 'My best photo of it' : `Best photo no. ${i + 1}`;
    return `<div class="jr-vcard">
      <button class="jr-close" aria-label="Close photo">${ICONS.close}</button>
      <figure class="jr-vpol polaroid" style="--t:${tilt('vw' + p.id, 1.6)}deg">
        <i class="tape ${tapeFor(p.id)}"></i>
        ${shotHTML(id, p, 300)}
        <figcaption><span class="jr-vname">${esc(b.name)}</span>${stars(p.quality, 'big')}</figcaption>
      </figure>
      <div class="jr-vmeta">
        <p class="jr-vline"><b>${esc(POSE_WORD[p.pose] || 'perched')}</b> ${esc(where)}</p>
        <p class="jr-vline">${esc(fmtDate(p.at))}${p.timeOfDay ? `, ${esc(TOD_LONG[p.timeOfDay] || '')}` : ''}</p>
        <p class="jr-vline small">${esc(rank)} · ${p.auto ? 'snapped by the trail cam' : 'taken by me'} · ${st.photoCount} taken in all</p>
      </div>
      ${photos.length > 1 ? `<div class="jr-vnav">
        <button class="btn small secondary" data-vstep="-1" aria-label="Previous photo" ${i === 0 ? 'disabled' : ''}>&larr;</button>
        <span class="jr-vdots">${photos.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</span>
        <button class="btn small secondary" data-vstep="1" aria-label="Next photo" ${i === photos.length - 1 ? 'disabled' : ''}>&rarr;</button>
      </div>` : ''}
    </div>`;
  }
  function openViewer(id, i) {
    const host = document.getElementById('overlay');
    if (!host || !BIRD_BY_ID[id]) return;
    closeViewer();
    const node = h(`<div class="jr-viewer" role="dialog" aria-modal="true" aria-label="Photo of the ${esc(BIRD_BY_ID[id].name)}" tabindex="-1"></div>`);
    viewer = { el: node, id, i, under: host.querySelector('.sheet') };
    const draw = () => {
      const html = viewerHTML(store.get(), id, viewer.i);
      if (!html) { closeViewer(); return; }
      node.innerHTML = html;
      node.querySelector('.jr-close').onclick = ev => { ev.stopPropagation(); closeViewer(); };
      for (const btn of node.querySelectorAll('[data-vstep]')) btn.onclick = ev => { ev.stopPropagation(); step(+btn.dataset.vstep); };
    };
    const step = d => {
      const n = Math.min(4, (E.birdStatus(store.get(), id).photos || []).length);
      const k = viewer.i + d;
      if (k < 0 || k >= n) return;
      viewer.i = k; draw();
      const card = node.querySelector('.jr-vpol'); if (card) card.classList.add(d > 0 ? 'in-r' : 'in-l');
    };
    node.addEventListener('click', ev => { if (ev.target === node) closeViewer(); });
    let x0 = null;
    node.addEventListener('pointerdown', ev => { x0 = ev.clientX; });
    node.addEventListener('pointerup', ev => { if (x0 == null) return; const dx = ev.clientX - x0; x0 = null; if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1); });
    viewer.onKey = ev => {
      if (!node.isConnected) { closeViewer(); return; }
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); closeViewer(); }
      else if (ev.key === 'ArrowRight') step(1);
      else if (ev.key === 'ArrowLeft') step(-1);
    };
    document.addEventListener('keydown', viewer.onKey);
    draw();
    host.appendChild(node);
    if (viewer && viewer.under) viewer.under.inert = true;   // only the photo is in reach until it is put away
    node.focus({ preventScroll: true });
  }

  // ---------------- keepsake close-up ----------------
  function keepsakeViewHTML(state, id) {
    const b = BIRD_BY_ID[id];
    const st = E.birdStatus(state, id);
    const known = kindOf(state, id) !== 'unknown';
    const r = REGION_BY_ID[b.region];
    const seen = st.seenHome || st.seenAway;
    if (st.hasKeepsake) {
      return `<div class="jr-kview has">
        <button class="sheet-x jr-x" aria-label="Close">${ICONS.close}</button>
        <div class="jr-kbox"><span class="jr-kart">${keepsakeSVG(b.keepsake.id, { size: 150 })}</span></div>
        <h2 class="jr-kname">${esc(b.keepsake.name)}</h2>
        <p class="jr-knote">${esc(b.keepsake.note)}</p>
        <div class="jr-kfrom">
          <span class="jr-kbird">${birdSVG(id, { pose: 'perch', size: 56 })}</span>
          <span><span class="jr-kwho">left by the <b>${esc(b.name)}</b>${nickLine(state, id) ? ` ("${esc(nickLine(state, id))}")` : ''}</span>
          <span class="jr-kdate">${st.keepsakeAt ? `on ${esc(fmtDate(st.keepsakeAt))}${st.keepsakeVisits ? `, after ${st.keepsakeVisits} visit${st.keepsakeVisits === 1 ? '' : 's'}` : ''}` : ''}</span></span>
        </div>
        <button class="btn small secondary jr-kopen" data-open="${id}">Open its journal page</button>
      </div>`;
    }
    let hint;
    if (st.onHomeList && st.seenHome) {
      const odds = E.keepsakeOdds(state, id);
      hint = `It is ${MOOD_WORD[odds && odds.mood] || 'getting to know you'}.`;
      const tip = odds && (odds.tips || [])[0];
      if (tip) hint += tip.kind === 'food' ? ` Its favourite food, ${lc(itemName(tip.seedId))}, would help.` : tip.kind === 'seat' ? ` ${withA(lc(itemName(tip.itemId))).replace('a', 'A')} on the porch would help.` : ` Sprucing up the ${lc(itemName(tip.itemId))} would help.`;
    } else if (st.onHomeList) hint = 'It is on your list but has not visited yet. Keepsakes come after a few visits.';
    else if (seen) hint = `You've seen it on a trip. Bring it home from the ${r.name} and let it visit for a while.`;
    else hint = `It belongs to a bird from the ${r.name} you haven't met yet.`;
    return `<div class="jr-kview">
      <button class="sheet-x jr-x" aria-label="Close">${ICONS.close}</button>
      <div class="jr-kbox empty"><span class="jr-ghost">${keepsakeSVG(b.keepsake.id, { size: 130 })}</span><b>?</b></div>
      <h2 class="jr-kname">${known ? `The ${esc(b.name)}'s keepsake` : 'An empty slot'}</h2>
      <p class="jr-knote">${esc(hint)}</p>
      <p class="jr-khow note">A bird leaves its keepsake once, on its own, after it has been visiting your porch for a while. Its favourite food and a favourite seat make it likelier.</p>
      ${known ? `<button class="btn small secondary jr-kopen" data-open="${id}">Open its journal page</button>` : ''}
    </div>`;
  }
  function openKeepsake(id) {
    if (!BIRD_BY_ID[id]) return;
    const state = store.get();
    markViewed(state, [id]);
    const s = openSheet(keepsakeViewHTML(state, id), { center: true });
    s.el.classList.add('jr-kview-wrap');
    s.el.querySelector('.jr-x').onclick = () => closeSheet();
    const op = s.el.querySelector('[data-open]');
    if (op) op.onclick = () => openDetail(op.dataset.open);
    refreshNow(true);
  }

  // ---------------- show / hide ----------------
  // Feedback lives on the page, in one place that is replaced (never stacked): the row itself,
  // a single status strip on the list page, and a line under the toggle in a bird's sheet.
  let statusTimer = 0;
  function setStatus(text, warn) {
    const st = body.querySelector('.jr-list-status');
    if (!st) return;
    st.textContent = text;
    st.classList.toggle('warn', !!warn);
    st.hidden = false;
    st.classList.remove('flash'); void st.offsetWidth; st.classList.add('flash');
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => { if (st.isConnected) st.hidden = true; }, 4000);
  }
  function toggleBird(id, btn) {
    const state = store.get();
    const want = !isEnabled(state, id);
    const res = store.dispatch('setBirdVisible', { speciesId: id, enabled: want });
    const b = BIRD_BY_ID[id];
    const inSheet = !!(btn && btn.closest && btn.closest('.jr-sheet'));
    if (!res.ok) {
      const msg = res.error === 'last_bird' ? `Someone has to stay welcome, so the ${b.name} stays on.`
        : res.error === 'not_on_list' ? `The ${b.name} isn't on your visiting list yet.` : 'That did not work.';
      const target = btn && btn.isConnected ? btn : body.querySelector(`.jr-row[data-id="${id}"]`);
      if (target) { target.classList.remove('nope'); void target.offsetWidth; target.classList.add('nope'); }
      if (inSheet) { const m = btn.parentElement.querySelector('.jr-toggle-msg'); if (m) { m.textContent = msg; m.classList.add('warn'); } }
      else {
        const note = target && target.querySelector('.jr-row-note');
        if (note) { note.textContent = 'has to stay'; note.classList.add('warn'); }
        setStatus(msg, true);
      }
      return;
    }
    refreshNow(true);
    if (!res.changed) return;
    const word = want ? 'welcome back' : 'not today';
    if (inSheet && sheet) {
      const m = sheet.el.querySelector('.jr-toggle-msg');
      if (m) m.textContent = want ? `Welcome back! It can visit again.` : `Not today. It stays in the journal, it just won't drop by.`;
    } else {
      const on = store.get().homeList.filter(x => isEnabled(store.get(), x)).length;
      setStatus(`${b.name}: ${word}. ${on} welcome now.`);
    }
  }

  // ---------------- wiring ----------------
  function render() {
    const state = store.get();
    sigs = {};
    lastHome = state.homeRegion;
    setTabs();
    if (view === 'birds') renderCatalog(state);
    else { if (io) { io.disconnect(); io = null; } if (view === 'list') renderList(state); else if (view === 'exp') renderExp(state); else renderShelf(state); }
    renderHead(state);
  }
  function switchView(v) {
    if (v === view) return;
    scrollMemo[view] = el.scrollTop;
    commitViewed();
    view = v;
    render();
    el.scrollTop = scrollMemo[v] || 0;
  }
  function commitViewed() {
    if (!inView.size) return;
    markViewed(store.get(), [...inView]);
    inView.clear();
  }
  function refreshNow(force) {
    const state = store.get();
    if (force) lastHead = '';
    if (state.homeRegion !== lastHome) render();   // another open tab moved house: home comes first on every page
    else if (view === 'birds') updateCatalog(state);
    else if (view === 'list') updateList(state);
    else if (view === 'exp') updateExp(state);
    else updateShelf(state);
    renderHead(state);
    rerenderSheet(state);
  }

  root.addEventListener('click', e => {
    const tab = e.target.closest('.jr-tab');
    if (tab) { switchView(tab.dataset.view); return; }
    const xe = e.target.closest('[data-xid]');
    if (xe) { openXDetail(xe.dataset.xid); return; }
    const ex = e.target.closest('[data-expand]');
    if (ex) {
      expanded.add(ex.dataset.expand);
      const sec = replaceSection(store.get(), ex.dataset.expand);
      if (sec) sec.classList.add('jr-unfold');
      return;
    }
    const fo = e.target.closest('[data-fold]');
    if (fo) {
      const rid = fo.dataset.fold;
      expanded.delete(rid);
      const sec = replaceSection(store.get(), rid);
      if (sec && sec.getBoundingClientRect().top < 0) el.scrollTop += sec.getBoundingClientRect().top - 60;
      return;
    }
    const goBtn = e.target.closest('.jr-body [data-go]');
    if (goBtn) { ctx.go(goBtn.dataset.go); return; }
    const row = e.target.closest('.jr-row');
    if (row) { toggleBird(row.dataset.id, row); return; }
    const cell = e.target.closest('.jr-cell');
    if (cell) { openKeepsake(cell.dataset.id); return; }
    const fc = e.target.closest('.jr-fchip');
    if (fc) {
      filter = fc.dataset.filter;
      const msg = body.querySelector('.jr-filter-empty');
      if (msg) msg.textContent = filter === 'keep' ? 'No keepsakes yet. They take weeks: keep the favourite food out.' : 'Nothing to show here yet.';
      applyFilter();
      const tools = body.querySelector('.jr-tools');
      if (tools && el.scrollTop > tools.offsetTop) el.scrollTop = Math.max(0, tools.offsetTop - 70);
      return;
    }
    const jc = e.target.closest('.jr-jchip');
    if (jc) { jumpTo(jc.dataset.jump); return; }
    const entry = e.target.closest('.jr-entry');
    if (entry) openDetail(entry.dataset.id);
  });

  render();
  if (scrollMemo[view] && !openFor) el.scrollTop = scrollMemo[view];
  if (openFor && BIRD_BY_ID[openFor]) {
    const target = body.querySelector(`.jr-entry[data-id="${openFor}"]`);
    if (target) el.scrollTop = Math.max(0, target.offsetTop - 120);
    openDetail(openFor);
  }
  if (openX) {
    const target = body.querySelector(`[data-xid="${openX}"]`);
    if (target) el.scrollTop = Math.max(0, target.offsetTop - 120);
    openXDetail(openX);
  }

  // Opening the journal counts as looking: the tab count clears now. The "new" stickers already drawn on
  // this visit stay until I leave, so I can still find what changed.
  journalOpen = true;
  const fresh = BIRDS.map(b => b.id).filter(id => newBits(store.get(), id));
  const unsub = store.subscribe(() => refreshNow(false));
  const onKey = e => { if (e.key === 'Escape' && !e.defaultPrevented && !viewer && ((sheet && sheet.el.isConnected) || (xSheet && xSheet.el.isConnected))) closeSheet(); };
  document.addEventListener('keydown', onKey);
  return () => {
    unsub();
    journalOpen = false;
    document.removeEventListener('keydown', onKey);
    markViewed(store.get(), fresh);
    if (xRendered) xMarkViewed(store.get(), EXPEDITIONS.flatMap(x => x.birds));
    clearTimeout(statusTimer);
    closeViewer();
    scrollMemo[view] = el.scrollTop;
    commitViewed();
    if (io) io.disconnect();
    if ((sheet && sheet.el.isConnected) || (xSheet && xSheet.el.isConnected)) closeSheet();
    sheet = null; xSheet = null;
  };
}
