// Travel screen: the travel desk (open destinations with who lives there and a wanted bird, filled pages folded
// away), the booking sheet for a stay (v14: the porch moves to the place for a length the player picks), the stay's
// postcard (time left, the view there, birds seen and "Invite home", Go home), "Who comes home?" after a stay, the
// habitat reserves, porch view and moving house. A timer trip from a save before v14 keeps its old postcard,
// suitcase odds and bring-home reveal. Owned by the travel part.
import { glide } from '../ui.js';
import * as E from '../engine.js';
import { count, withA, withThe } from '../ui.js';
import { REGIONS, BIRDS, BIRDS_BY_REGION, BIRD_BY_ID } from '../data/birds.js';
import { EXPEDITIONS, EXPEDITION_BY_ID, EXPEDITION_BIRD_BY_ID } from '../data/expeditions.js';
import { ITEM_BY_ID } from '../data/items.js';
import { birdSVG, signaturePose } from '../art/bird.js';
import { expeditionBirdSVG, expeditionSceneSVG, expeditionKeepsakeSVG, souvenirSVG } from '../art/expedition.js';
import { itemSVG } from '../art/items.js';
import { backdropSVG } from '../art/scenery.js';
import { VIEWS_BY_REGION, VIEW_BY_ID } from '../data/views.js';
import { holidayHints } from '../data/holidays.js';
import { ICONS } from '../art/icons.js';
import { chanceWord, hintWord, hintLine, beforeNotes, shortName, legendWords } from './xwords.js';
import { leadMeterHTML, leadNotesHTML } from './signs.js';
import { reportsHTML, chasePassHTML, chaseStripHTML, chaseHomeLine, observatoryHTML, observatorySheetHTML, setObservatoryOpen } from './chases.js';
import { h, esc, openSheet, fmtNum, fmtDuration, shortTime, hash01 } from '../ui.js';

// ───────────────────────── shared bits ─────────────────────────
const IMG = new Map();
/** A region's scenery (no porch) as a cached image URL, cheap to show many times. view: one of its porch views. */
export function postcardImage(regionId, season, view) {
  const key = regionId + '|' + (season || '') + '|' + (view && view !== regionId ? view : '');
  if (IMG.has(key)) return IMG.get(key);
  const svg = backdropSVG(regionId, { timeOfDay: 'day', season, view, porch: false });
  let url;
  try { url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); }
  catch { url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }
  IMG.set(key, url);
  return url;
}

/**
 * The porch-view picker: one small taped photo per view of a region, the selected one pressed. Used when choosing a
 * home, when moving house, and on the "Porch view" panel. Each button carries data-view; the caller handles taps.
 */
export function viewPickerHTML(regionId, selectedId, { season, label = 'Pick the view from your porch' } = {}) {
  const views = VIEWS_BY_REGION[regionId] || [];
  const sel = views.some(v => v.id === selectedId) ? selectedId : regionId;
  return `<div class="vw-pick" role="radiogroup" aria-label="${esc(label)}">
    ${views.map((v, i) => `
    <button type="button" class="vw-card${v.id === sel ? ' on' : ''}" role="radio" aria-checked="${v.id === sel}" data-view="${v.id}" style="--tilt:${tilt(v.id, 1.4)}deg">
      <span class="vw-photo"><img alt="" src="${postcardImage(regionId, season, v.id)}" loading="lazy"></span>
      <span class="vw-name">${esc(v.name)}</span>
      ${v.id === sel ? '<i class="vw-tick" aria-hidden="true">✓</i>' : ''}
    </button>`).join('')}
  </div>
  <p class="vw-blurb note" aria-live="polite">${esc((VIEW_BY_ID[sel] || {}).blurb || '')}</p>`;
}

const REGION = Object.fromEntries(REGIONS.map(r => [r.id, r]));
const bName = id => (BIRD_BY_ID[id] ? BIRD_BY_ID[id].name : id);
const iName = id => (ITEM_BY_ID[id] ? ITEM_BY_ID[id].name : id);
const TAPES = ['', 'pink', 'mint', 'blue'];
const CUR = [['coins', 'coin'], ['trinkets', 'trinket'], ['feathers', 'feather']];
const tilt = (key, amp = 1.6) => ((hash01(key) - 0.5) * 2 * amp).toFixed(2);
const hereWord = trip => (trip.ready ? 'Trip over' : "You're here");
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
/** v14: a stay under way (the porch is there), as opposed to a timer trip from an older save. */
const isStay = trip => !!(trip && trip.kind === 'stay');
/** The cheapest way to go: the 3-hour stay's fare (the old trip fare for a row without lengths). */
const fromPrice = o => (o.lengths && o.lengths[0] ? o.lengths[0].price.coins : o.cost);
// ── the one invite unit (v14): "invite", with a small heart, counted in halves ("½", "1", "1½") ──
/** Halves as a number: "½", "1", "1½", "0". */
const halfNum = halves => { const w = Math.floor(halves / 2), h = halves % 2; return w ? `${w}${h ? '½' : ''}` : h ? '½' : '0'; };
/** Halves in words: "½ invite", "1 invite", "1½ invites", "no invite". */
const invWord = halves => (halves ? `${halfNum(halves)} ${halves > 2 ? 'invites' : 'invite'}` : 'no invite');
/** Halves for a screen reader: "half an invite", "1 invite and a half". */
const invSaid = halves => { const w = Math.floor(halves / 2), h = halves % 2; return !w ? (h ? 'half an invite' : 'no invites') : `${plural(w, 'invite', 'invites')}${h ? ' and a half' : ''}`; };
/** The small heart that stands for an invite everywhere on the travel screens. */
const heartMini = `<svg class="tv-heart" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 14s-5.6-3.4-5.6-7.3A3 3 0 0 1 8 4.6a3 3 0 0 1 5.6 2.1C13.6 10.6 8 14 8 14z" fill="currentColor"/></svg>`;
/**
 * The invite tally, the same on the booking pass, the stay postcard, Go home and Home again: a heart, then short parts
 * joined by dots, e.g. "♥ 1 earned · 2 if you stay · +½ saved". `parts`: [text]; `said`: the line for a screen reader.
 */
function tallyHTML(parts, said) {
  const shown = parts.filter(Boolean);
  if (!shown.length) return '';
  return `<p class="tv-tally-inv" aria-label="${esc(said || shown.join(', '))}">${heartMini}<span>${shown.join(' &middot; ')}</span></p>`;
}
/** Invites a stay has earned so far, in halves, not counting saved ones: only full days count before its end. */
const stayEarnedHalves = t => (t.ready ? t.length.halves : 2 * Math.floor(Math.max(0, t.endsAt - t.remainingMs - t.startedAt) / 86400000));
/** The stay's tally: earned so far, what staying the whole time brings, any saved half or more. */
function stayTally(t) {
  const got = stayEarnedHalves(t), all = t.length.halves, kept = t.keptHalves || 0;
  const parts = [got ? `${halfNum(got)} earned` : 'none earned yet'];
  if (all > got) parts.push(`${halfNum(all)} if you stay`);
  if (kept) parts.push(`+${halfNum(kept)} saved`);
  const said = `Invites: ${got ? `${invSaid(got)} earned` : 'none earned yet'}${all > got ? `, ${invSaid(all)} if you stay the whole time` : ''}${kept ? `, plus ${invSaid(kept)} saved` : ''}.`;
  return tallyHTML(parts, said);
}
/** A row of hearts for the stay: one per invite it can bring (saved ones first), filled as they are earned, a half for a half. */
function inviteMeterHTML(t) {
  const kept = t.keptHalves || 0, all = kept + t.length.halves, have = kept + stayEarnedHalves(t);
  const n = Math.ceil(all / 2);
  if (!n) return '';
  const hearts = Array.from({ length: n }, (_, i) => {
    const f = Math.max(0, Math.min(2, have - 2 * i)), size = Math.min(2, all - 2 * i);
    return `<i class="tv-mh ${f === 2 ? 'full' : f === 1 ? 'half' : ''} ${size === 1 ? 'small' : ''}">${heartMini}${heartMini}</i>`;
  }).join('');
  return `<span class="tv-meter" aria-hidden="true">${hearts}</span>`;
}
/** "the Rainforest Lodge" for a region name, "the X and the Y" for a list of birds. */
const theList = ids => ids.map(id => `the ${esc(bName(id))}`).reduce((s, x, i, a) => (i === 0 ? x : i === a.length - 1 ? `${s} and ${x}` : `${s}, ${x}`), '');

function priceChips(price) {
  return CUR.filter(([k]) => price && price[k]).map(([k, icon]) => `<span class="chip tv-chip">${ICONS[icon]}<b>${fmtNum(price[k])}</b><span class="sr-only"> ${price[k] === 1 ? icon : k}</span></span>`).join('');
}
const NUM_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** A small number in words ("five"), a big one in figures. */
const numWord = n => NUM_WORDS[n] || String(n);
/** Bird names without "the", joined: "A", "A and B", "A, B and C". */
const nameList = ids => andList(ids.map(id => esc(bName(id))));
function shortfall(state, price) {
  const miss = [];
  for (const [k, icon] of CUR) if (price && price[k] && state[k] < price[k]) miss.push(`<span class="tv-need">${ICONS[icon]}${fmtNum(price[k] - Math.floor(state[k]))}</span>`);
  return miss.join(' ');
}
const bird = (id, size, pose) => birdSVG(id, { size, pose: pose || signaturePose(id) });
// The reveal shows the bird standing tall and calling. A few signature 'sing' poses hang upside down, so they perch instead.
const UPSIDE_DOWN_SING = new Set(['galah']);
const revealPose = id => (UPSIDE_DOWN_SING.has(id) ? 'perch' : 'sing');
const RARITY = ['', 'common', 'uncommon', 'scarce', 'rare', 'very rare'];
const T = E.TUNING || {};
const round5 = n => Math.round(n / 5) * 5;
/** Why a fare is what it is: every bird brought home (from anywhere) adds the same small step to every fare. */
function fareInfo(state, o) {
  const step = T.tripCostStep || 0;
  const sv = T.souvenir || { coinShare: 1, trinkets: 20, feathers: 1 };
  const souvenir = o.souvenir || { coins: Math.floor(o.cost * sv.coinShare / 5) * 5, trinkets: sv.trinkets, feathers: sv.feathers };
  return { step, souvenir };
}
function rarityDots(r) {
  return `<span class="tv-rar r${r}" aria-label="${RARITY[r]}">${'<i></i>'.repeat(r)}</span>`;
}
const timeIcon = `<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="16" cy="17" r="11"/><path d="M16 10v7l5 3"/></svg>`;

// ───────────────────────── spotting odds (legacy) ─────────────────────────
// Only for a timer trip from a save before v14 (its postcard). Stays have no odds on screen: they are told in words.
// The engine's own rules, worked out exactly (no peeking at the hidden trip plan): a trip sights
// `tripSightings` different birds of the region, the first always one not yet home, the rest drawn by
// rarity weight (rare ones doubled with a guide). Any new bird you spot can be the one you bring home:
// you choose in the suitcase. Enumerating every ordered draw (8x7x6x5 at most) gives the exact chance
// each missing bird is spotted; conditioning on the birds already sighted gives live odds during a trip.
const ODDS = new Map();
export function bringHomeOdds(state, regionId, guide = false, observed = []) {
  const birds = BIRDS_BY_REGION[regionId] || [];
  const listed = new Set(state.homeList);
  const missing = birds.filter(b => !listed.has(b.id));
  if (!missing.length) return null;
  const at = state.trip && state.trip.regionId === regionId ? state.trip.startedAt : state.lastTick;   // migrants are mostly away out of season
  const key = `${regionId}|${guide ? 1 : 0}|${missing.map(b => b.id).join(',')}|${[...observed].sort().join(',')}|${E.monthOf(at)}`;
  if (ODDS.has(key)) return ODDS.get(key);
  const W = T.tripPickWeight || [10, 7, 4, 2.5, 1.5];
  const boost = (T.guide && T.guide.rareBoost) || 2;
  const n = Math.min(T.tripSightings || 4, birds.length);
  const w = b => W[b.rarity - 1] * (guide && b.rarity >= 3 ? boost : 1) * E.seasonMultOf(b.id, at);
  const obs = [...new Set(observed)];
  const out = {}; let total = 0;
  const seq = [];
  (function rec(p) {
    if (seq.length === n) {
      if (!obs.every(id => seq.some(b => b.id === id))) return;
      total += p;
      for (const b of seq) if (!listed.has(b.id)) out[b.id] = (out[b.id] || 0) + p;
      return;
    }
    const pool = seq.length ? birds.filter(b => !seq.includes(b)) : missing;
    const sum = pool.reduce((a, b) => a + w(b), 0);
    for (const b of pool) { seq.push(b); rec(p * w(b) / sum); seq.pop(); }
  })(1);
  if (total > 0) for (const id in out) out[id] /= total;
  if (ODDS.size > 200) ODDS.clear();
  ODDS.set(key, out);
  return out;
}
const pct = p => { const v = (p || 0) * 100; return v >= 99.5 ? '100%' : v < 1 && v > 0 ? '<1%' : `${Math.round(v)}%`; };

// The player's wanted bird per region: a per-viewer bookmark (it aims the desk, it does not change the dice).
let kitOpen = false;   // the expedition card's "Field kit and notes", kept open across re-renders
const WISH_KEY = 'pb-travel-wanted';
let wishes = {};
try { wishes = JSON.parse(localStorage.getItem(WISH_KEY) || '{}') || {}; } catch { wishes = {}; }
if (typeof window !== 'undefined') window.addEventListener?.('storage', e => { if (e.key === WISH_KEY) try { wishes = JSON.parse(e.newValue) || {}; } catch {} });   // chosen in another tab
function saveWishes() { try { localStorage.setItem(WISH_KEY, JSON.stringify(wishes)); } catch {} }
const seenAway = (state, id) => !!(state.journal && state.journal[id] && state.journal[id].seenAway);
/** The bird a destination card features: your wanted one, else the best one you have already spotted there, else its rarest. */
function featured(state, o) {
  const birds = (BIRDS_BY_REGION[o.regionId] || []).filter(b => o.missing.includes(b.id));
  if (!birds.length) return null;
  const want = wishes[o.regionId];
  if (want && o.missing.includes(want)) return { b: BIRD_BY_ID[want], wanted: true };
  // Spotted-but-not-home birds first (the rarest of them), else the rarest bird still out there that is around now.
  const seen = birds.filter(b => seenAway(state, b.id));
  if (seen.length) return { b: seen.reduce((m, b) => (!m || b.rarity > m.rarity ? b : m), null), wanted: false };
  const around = birds.filter(b => E.presenceOf(b.id, state.lastTick) > 0);
  return { b: (around.length ? around : birds).reduce((m, b) => (!m || b.rarity > m.rarity ? b : m), null), wanted: false };
}

// ───────────────────────── badge ─────────────────────────
export function badge(state) {
  if (!state) return '';
  const back = x => x && (x.ready || state.lastTick >= x.endsAt);
  // a stay ends by itself; after it, "Who comes home?" waits on the desk (state.tripReturn)
  return (back(state.trip) && !isStay(state.trip)) || back(state.expedition) || state.expeditionNotes || state.tripReturn ? '!' : '';   // unopened field notes too
}

// ───────────────────────── sections ─────────────────────────
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
const soonWord = n => (n <= 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`);
/** "June 1 to 30", "April 30 to May 2", "November 1 and 2", "May 8" */
function dayRange(from, to) {
  const a = new Date(from), b = new Date(to), am = MONTH_NAMES[a.getMonth()], bm = MONTH_NAMES[b.getMonth()];
  if (from === to) return `${am} ${a.getDate()}`;
  const sep = b.getDate() - a.getDate() === 1 && a.getMonth() === b.getMonth() ? 'and' : 'to';
  return a.getMonth() === b.getMonth() ? `${am} ${a.getDate()} ${sep} ${b.getDate()}` : `${am} ${a.getDate()} to ${bm} ${b.getDate()}`;
}
const andList = list => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);

/** Holidays kept at other homes (and one that starts off, like Hanukkah), on now or coming soon, each with a few words
 *  on what it is. The porch only dresses for its own home's holidays, so this is where a player hears of the rest. */
export function holidaysHTML(state, now) {
  const hints = holidayHints(state.homeRegion, now, state.holidays);
  if (!hints.length) return '';
  const regional = hints.some(x => x.regions !== 'all');
  const rows = hints.map(x => {
    const where = x.regions === 'all' ? 'Everywhere, but off on your porch' : `At ${andList(x.regions.map(id => esc(REGION[id] ? REGION[id].name : id)))}`;
    const when = x.now ? (x.to === x.from ? 'today' : `till ${dayRange(x.to, x.to)}`) : `${dayRange(x.from, x.to)}`;
    return `
      <div class="tv-hol-row${x.now ? ' now' : ''}">
        <div class="tv-hol-top"><b>${esc(x.holiday.name)}</b><span class="${x.now ? 'stamp tv-hol-on' : 'note tv-hol-soon'}">${x.now ? 'On now' : soonWord(x.inDays)}</span></div>
        <p class="tv-hol-where note">${where} &middot; ${when}</p>
        <p class="tv-hol-about">${esc(x.holiday.about || '')}</p>
        ${x.regions === 'all' ? '<p class="tv-hol-tip note">Turn it on in Settings to see it on your porch.</p>' : ''}
      </div>`;
  }).join('');
  return `
  <div class="tv-hol paper tilt-l">
    <i class="tape blue"></i>
    <p class="label">Holidays elsewhere</p>
    ${rows}
    ${regional ? '<p class="tv-hol-foot note">Each porch dresses up for its own home\'s holidays. Move house and theirs come with you.</p>' : ''}
  </div>`;
}
function headHTML(state) {
  const brought = E.tripBirds(state).length;
  const total = brought + BIRDS.length - state.homeList.length;   // and the birds still out there to bring home
  // Before the first trip, show the savings jar for the cheapest ticket so the wait has a visible goal.
  let jar = '';
  if (!state.trip && !(state.tripLog && state.tripLog.length)) {
    const cheapest = E.tripOptions(state).reduce((m, o) => (!m || fromPrice(o) < fromPrice(m) ? o : m), null);
    if (cheapest && state.coins < fromPrice(cheapest)) {
      const p = Math.min(100, state.coins / fromPrice(cheapest) * 100);
      jar = `
    <div class="tv-jar paper tilt-r">
      <i class="tape mint"></i>
      <p class="label">Saving for a first trip</p>
      <div class="tv-tally"><span class="tv-bar sun"><i data-jar style="width:${p.toFixed(1)}%"></i></span><b>${ICONS.coin}<span data-jar-n>${fmtNum(state.coins)}</span> / ${fmtNum(fromPrice(cheapest))}</b></div>
      <p class="tv-jar-note">A 3-hour stay at the ${esc(cheapest.region.name)}. Porch gifts and the channel fill the jar in a few hours.</p>
    </div>`;
    }
  }
  return `
    <h1>Travel desk</h1>
    <p class="tv-rule">Take your porch somewhere new for a while and <b>invite birds home</b>. Invited birds will look for your porch.</p>
    <div class="tv-tally">
      <span class="label">Brought home</span>
      <span class="tv-bar"><i style="width:${(brought / (total || 1) * 100).toFixed(1)}%"></i></span>
      <b>${brought} / ${total}</b>
    </div>${jar}`;
}

/** Standing invitations: trip birds that still have to find the porch. The porch setup is what brings them. */
function invitesHTML(state, now) {
  if (E.awayFromHome(state)) return '';   // home pauses: the guests wait for you to come back
  const rows = E.inviteInfo(state, now);
  if (!rows.length) return '';
  return `
  <div class="tv-inv paper">
    <i class="tape pink"></i>
    <p class="label">Invited home <span class="note">${rows.length === 1 ? 'on its way' : `${rows.length} on their way`}</span></p>
    ${rows.map(x => {
      const n = x.needs, b = BIRD_BY_ID[x.speciesId];
      let how;
      if (n.night) how = x.lured ? `It knows your porch. Look for it <b>after dark</b>.` : `A night bird: it comes once the sun is down.`;
      else if (x.lured) how = `Tempted! Expect it about every <b>${shortTime(x.everyMs)}</b>${b.rarity >= 4 ? ' (rare: be patient)' : ''}.`;
      else {
        const fav = easiestFood(state, n.foods);
        const like = n.likes.find(l => l.owned) || n.likes[0];
        const food = fav ? `${esc(iName(fav.seedId).toLowerCase())}${fav.seedId === 'mixed_seed' || fav.feeders.includes(state.porch.feeder.itemId) ? '' : ` (${feederFor(state, fav)})`}` : '';
        how = `Not tempted yet. Put out ${food}${like ? ` or ${like.owned ? 'your' : 'a'} ${esc(iName(like.itemId).toLowerCase())}` : ''}.`;
      }
      return `<div class="tv-inv-row ${x.lured ? 'lured' : ''}"><span class="sticker">${bird(x.speciesId, 44)}</span><span><b>${esc(b.name)}</b>${rarityDots(b.rarity)}<br><small>${how}</small></span></div>`;
    }).join('')}
    <button class="btn small secondary" data-go="porch">Set up the porch</button>
  </div>`;
}

function nextNoteMs(state, now) {
  const t = state.trip;
  if (!t || !t.plan || !t.plan.length) return null;
  return Math.max(0, Math.min(...t.plan.map(p => p.at)) - now);
}

function tripHTML(state, now, freshFrom) {
  const t = E.tripStatus(state, now);
  if (!t) return '';
  const r = REGION[t.regionId];
  const slots = t.sightings.length + t.sightingsToCome;
  const newSet = new Set(t.newSightings);
  const odds = bringHomeOdds(state, t.regionId, t.guide, t.sightings) || {};
  const want = wishes[t.regionId];
  const stickers = [];
  for (let i = 0; i < Math.max(slots, 4); i++) {
    const id = t.sightings[i];
    if (id) {
      const isNew = newSet.has(id);
      stickers.push(`<figure class="tv-seen ${i >= freshFrom ? 'fresh' : ''} ${isNew ? 'is-new' : 'is-home'} ${id === want ? 'wanted' : ''}" style="--tilt:${tilt(id, 7)}deg">
        <span class="sticker">${bird(id, 58)}</span>
        <figcaption>${esc(bName(id))}</figcaption>
        ${id === want ? '<span class="tv-new want">wanted!</span>' : isNew ? '<span class="tv-new">new!</span>' : '<span class="tv-old">already home</span>'}
        ${isNew ? `<span class="tv-case-odds" title="spotted: you can bring it home">${ICONS.travel}<b>yours<br>to pick</b></span>` : ''}
      </figure>`);
    } else stickers.push(`<figure class="tv-seen empty"><span class="tv-q">?</span><figcaption>${t.ready ? '' : 'keep looking'}</figcaption></figure>`);
  }
  const holiday = !(BIRDS_BY_REGION[t.regionId] || []).some(b => !state.homeList.includes(b.id));
  const fresh = t.newSightings;
  const unpack = `<button class="btn berry tv-unpack" data-act="finish">${ICONS.travel}<span>${holiday ? 'Unpack the souvenirs' : fresh.length > 1 ? 'Choose who comes home' : 'Open the suitcase'}</span></button>`;
  // what to check back for
  let oddsLine = '';
  if (holiday) oddsLine = '';
  else if (fresh.length === 1) oddsLine = t.ready || !t.sightingsToCome ? `One new bird spotted: the <b>${esc(bName(fresh[0]))}</b> is coming home with you.` : `So far the <b>${esc(bName(fresh[0]))}</b> is the only new bird. ${t.sightingsToCome} more ${t.sightingsToCome === 1 ? 'sighting' : 'sightings'} could add another to choose from.`;
  else if (fresh.length > 1) oddsLine = `${fresh.length} new birds spotted. The suitcase has room for one, and <b>you pick which</b> ${t.ready ? 'now that you are back' : 'when you get home'}${t.guide ? ' (your guide is good at finding the rare ones)' : ''}.`;
  const wantOn = want && odds[want] !== undefined && !t.sightings.includes(want) && !t.ready ? `<p class="tv-want-line">Still hoping for your wanted bird: <b>${pct(odds[want])}</b> it is spotted on the rest of this trip.</p>` : '';
  const nn = t.ready ? null : nextNoteMs(state, now);
  return `
  <article class="tv-card ${t.ready ? 'ready' : ''}" style="--accent:${r.palette.accent}">
    <div class="tv-front">
      <img alt="" src="${postcardImage(t.regionId)}">
      <span class="tv-greet">Greetings from<br><b>${esc(r.name)}</b></span>
      ${t.guide ? '<span class="tv-guide-tag">with a local guide</span>' : ''}
      ${t.ready ? '<span class="stamp tv-done">Trip over</span>' : ''}
    </div>
    <div class="tv-back paper">
      <i class="tape corner-l"></i>
      <p class="tv-wish">${t.ready ? (holiday ? 'Home again, with a bag of souvenirs.' : fresh.length > 1 ? 'Home again! Who gets the seat in the suitcase?' : 'Home again! Someone came with you...') : 'Wish you were here!'}</p>
      ${t.ready ? unpack : `
      <p class="tv-pencil">${esc(r.travelNote)}</p>
      <div class="tv-route" aria-label="trip progress"><i style="width:${(t.progress * 100).toFixed(1)}%"></i><span class="tv-plane" style="left:${(t.progress * 100).toFixed(1)}%">&#9992;</span></div>
      <p class="tv-left">${timeIcon}<span>back in <b data-left>${fmtDuration(t.remainingMs)}</b></span></p>`}
      <p class="note tv-spotted">${t.ready ? 'Spotted on this trip:' : t.sightings.length ? 'Spotted so far:' : 'Nothing spotted yet. Binoculars at the ready.'}</p>
      <div class="tv-sightings">${stickers.join('')}</div>
      ${oddsLine ? `<p class="tv-odds-line">${oddsLine}</p>` : ''}
      ${wantOn}
      ${t.ready ? '' : `<p class="tv-home-note">${nn != null ? `Next postcard in about <b data-next>${shortTime(Math.max(60000, nn))}</b>. ` : ''}Your porch carries on without you.</p>`}
    </div>
  </article>`;
}

/**
 * Who a "Go home" now would bring and who would wait. The engine gives the invites earned so far (saved ones included)
 * to the marked birds in the order they were marked, skipping any already home; the rest stay behind.
 */
function leaveNow(state, t) {
  const marked = t.invites.filter(id => !state.homeList.includes(id));
  return { comes: marked.slice(0, t.earnedNow), waits: marked.slice(t.earnedNow), marked };
}
/** The invite line under the birds seen on a stay: plain words, never a percent. */
function inviteLine(state, t) {
  if (t.complete) return 'Every bird from here lives with you already: this one is a holiday. Stay the whole time and the fare comes back as a souvenir.';
  const used = t.invites.length, cap = t.inviteCap;
  if (!cap) return `This short stay earns ½ invite. Two short stays make 1 invite.`;
  if (!used) return `Tap <b>Invite</b> on a new bird: ${cap === 1 ? 'one bird' : `up to ${numWord(cap)} birds`} can come home with you.`;
  const { comes, waits } = leaveNow(state, t);
  const head = `${used} of ${plural(cap, 'invite', 'invites')} used.`;
  if (!waits.length) return head;
  const verb = (ids, one, many) => `${nameList(ids)} ${ids.length === 1 ? one : many}`;
  return `${head} Leave now: ${comes.length ? `${verb(comes, 'comes', 'come')}, ` : ''}${verb(waits, 'waits', 'wait')}.`;
}
const SEEN_SHOWN = 8;   // birds seen on a stay before "+N more"
let seenAllOpen = false;
const heartIcon = on => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 14s-5.6-3.4-5.6-7.3A3 3 0 0 1 8 4.6a3 3 0 0 1 5.6 2.1C13.6 10.6 8 14 8 14z" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
/**
 * The stay under way (v14): a postcard from the place with the time left and Go home up top, the birds seen so far (new
 * ones can be invited home), then the porch there: its view (free to change, "like a temp home") and the home setup.
 */
function stayHTML(state, now, freshFrom) {
  const t = E.tripStatus(state, now);
  if (!t || !t.stay) return '';
  const r = REGION[t.regionId];
  const season = E.seasonOf(t.regionId, now);
  const homeSet = new Set(state.homeList);
  const want = wishes[t.regionId];
  const inv = new Set(t.invites);
  const full = t.invites.length >= t.inviteCap;
  // new birds first (in the order they were met), then the ones already home; the index keeps the "fresh" wiggle right
  const order = t.seen.map((id, i) => ({ id, i })).sort((a, b) => (homeSet.has(a.id) - homeSet.has(b.id)) || a.i - b.i);
  const extra = Math.max(0, order.length - SEEN_SHOWN);
  const shown = seenAllOpen || extra <= 1 ? order : order.slice(0, SEEN_SHOWN);
  const stickers = shown.map(({ id, i }) => {
    const isNew = !homeSet.has(id), on = inv.has(id);
    const btn = !isNew || !t.inviteCap ? '' : `<button type="button" class="tv-invbtn ${on ? 'on' : ''}" data-invite="${id}" aria-pressed="${on}" ${!on && full ? 'aria-disabled="true"' : ''} aria-label="Invite home: ${esc(bName(id))}">${heartIcon(on)}<span>${on ? 'Invited' : 'Invite'}</span></button>`;
    return `<figure class="tv-seen ${i >= freshFrom ? 'fresh' : ''} ${isNew ? 'is-new' : 'is-home'} ${on ? 'invited' : ''} ${id === want ? 'wanted' : ''}" style="--tilt:${tilt(id, 5)}deg">
        <span class="sticker">${bird(id, 58)}</span>
        <figcaption>${esc(bName(id))}</figcaption>
        ${id === want && isNew ? '<span class="tv-new want">wanted!</span>' : isNew ? '<span class="tv-new">new!</span>' : '<span class="tv-old">already home</span>'}
        ${btn}
      </figure>`;
  });
  const more = extra > 1 ? `<button type="button" class="tv-more" data-act="seenmore" aria-expanded="${seenAllOpen}">${seenAllOpen ? 'Show fewer' : `+${extra} more`}</button>` : '';
  const unseen = (BIRDS_BY_REGION[t.regionId] || []).filter(b => !homeSet.has(b.id) && !t.seen.includes(b.id)).length;
  const spotted = t.seen.length
    ? `Seen here so far${t.newSeen.length ? ` &middot; ${t.newSeen.length} new` : ''}:`
    : t.complete ? 'Nobody yet. Old friends will drop by once the feeder is out.' : 'Nobody yet. Keep the feeder full: someone new always drops in soon after you arrive.';
  const len = t.length;
  return `
  <article class="tv-card tv-stay" style="--accent:${r.palette.accent}">
    <div class="tv-front">
      <img alt="" src="${postcardImage(t.regionId, season, t.viewId)}">
      <span class="tv-greet">Greetings from<br><b>${esc(r.name)}</b></span>
      <span class="tv-stay-len">${esc(len.name)} stay</span>
      ${t.guide ? '<span class="tv-guide-tag">with a local guide</span>' : ''}
    </div>
    <div class="tv-back paper">
      <i class="tape corner-l"></i>
      <p class="tv-wish">Wish you were here!</p>
      <p class="tv-pencil">${esc(r.travelNote)}</p>
      <div class="tv-route" aria-label="stay progress"><i style="width:${(t.progress * 100).toFixed(1)}%"></i><span class="tv-plane" style="left:${(t.progress * 100).toFixed(1)}%">&#9992;</span><span class="tv-route-home" aria-hidden="true">${ICONS.porch}</span></div>
      <p class="tv-left">${timeIcon}<span>Stay ends in <b data-left>${fmtDuration(t.remainingMs)}</b></span></p>
      ${chaseStripHTML(state)}
      ${t.complete ? '' : `<div class="tv-meter-row" data-meter>${inviteMeterHTML(t)}${stayTally(t)}</div>`}
      <div class="tv-stay-btns">
        <button class="btn secondary" data-go="porch">To the porch</button>
        <button class="btn berry" data-act="gohome">${ICONS.porch}<span>Go home</span></button>
      </div>
      <p class="note tv-spotted">${spotted}</p>
      ${stickers.length ? `<div class="tv-sightings">${stickers.join('')}</div>` : ''}
      ${more}
      ${unseen && !t.complete ? `<p class="tv-unseen note">${plural(unseen, 'more bird lives', 'more birds live')} here that you haven't met yet.</p>` : ''}
      <p class="tv-invline" data-invline>${inviteLine(state, t)}</p>
      <div class="tv-stay-porch">
        <div class="tv-stay-view tv-vstrip">
          <p class="tv-vstrip-head"><span class="label">Porch view here</span><span class="note">change it any time</span></p>
          ${viewPickerHTML(t.regionId, t.viewId, { season, label: 'The view from the porch here' })}
        </div>
        ${t.setupDiffers ? `<div class="tv-stay-setup"><span>Want your things laid out as at home?</span><button class="btn small secondary" data-act="usehome">Set out my home setup</button></div>` : ''}
      </div>
      <p class="tv-home-note">Home is paused till you're back. Your home porch waits, just as you left it. You can still go live from here, and grants you can do anywhere carry on.</p>
    </div>
  </article>`;
}

/** A time to wait, in short words that can't be read as metres: "21h 59m", "3 hours", "45 minutes". */
const waitWords = ms => shortTime(Math.max(60000, ms));
/**
 * Why "Go home" now keeps what it keeps, in one plain line: the full days stayed and their invites, the unfinished part
 * and what it would have earned, and any saved invites. E.g. "Leaving now keeps 1 full day, so 1 invite. Day 2 isn't
 * finished, so its invite is lost. Your saved ½ stays."
 */
function leaveReason(t) {
  const got = stayEarnedHalves(t), days = got / 2, all = t.length.halves, kept = t.keptHalves || 0;
  const parts = [`Leaving now keeps ${days ? `${plural(days, 'full day', 'full days')}, so ${invWord(got)}` : 'no full day, so no invite'}.`];
  const lost = all - got;
  if (lost > 0) {
    const totalDays = Math.ceil(all / 2);
    if (all < 2) parts.push(`The ${esc(t.length.name)} aren't finished, so the ½ invite is lost.`);
    else if (totalDays - days === 1) parts.push(`Day ${days + 1} isn't finished, so its invite is lost.`);
    else parts.push(`Days ${days + 1} to ${totalDays} aren't finished, so their ${invWord(lost)} are lost.`);
  }
  if (kept) parts.push(kept < 2 ? `Your saved ½ stays.` : `Your saved ${halfNum(kept)} counts too.`);
  return parts.join(' ');
}
/**
 * What "Go home" now keeps and drops: the invite tally and one plain reason line, the bird groups side by side (comes /
 * waits, matching endStay: marked birds in the order they were marked get the invites earned so far), one line on what
 * staying on would change, and the fare footnote.
 */
function goHomeHTML(state, t) {
  const r = REGION[t.regionId];
  const { comes, waits, marked } = leaveNow(state, t);
  const spare = Math.max(0, t.earnedNow - marked.length);
  const fresh = t.newSeen.filter(id => !marked.includes(id));
  const rows = [];
  let after = '', head = '';
  if (t.complete) rows.push(`<p>Every bird from here lives with you already. The souvenir comes only with the full stay.</p>`);
  else {
    head = `${stayTally(t)}<p class="tv-gohome-why">${leaveReason(t)}</p>`;
    const group = (title, ids, cls) => `<div class="tv-gh-col ${cls}"><p class="tv-gh-k">${title}</p>${namedBirdsHTML(ids)}</div>`;
    if (comes.length || waits.length) {
      rows.push(`<div class="tv-gh-cols${comes.length && waits.length ? ' two' : ''}">${comes.length ? group('Comes home', comes, 'comes') : ''}${waits.length ? group('Waits there', waits, 'waits') : ''}</div>`);
    }
    const it = spare === 1 ? 'it' : 'them';
    if (!marked.length && t.earnedNow) rows.push(fresh.length ? `<p>Nobody invited yet. Once you're home you can pick ${t.earnedNow === 1 ? 'a bird' : `up to ${numWord(t.earnedNow)} birds`} seen here, or save the ${t.earnedNow === 1 ? 'invite' : 'invites'}.</p>`
      : `<p>Nobody new to invite yet, so your ${plural(t.earnedNow, 'invite is', 'invites are')} saved for another trip.</p>`);
    else if (spare && marked.length) rows.push(`<p>${plural(spare, 'invite is', 'invites are')} left over: ${fresh.length ? `give ${it} to another bird once you're home, or save ${it}` : `saved for another trip`}.</p>`);
    else if (!t.earnedNow && !marked.length) rows.push(`<p>Nobody comes home this time.</p>`);
    const more = waitWords(t.remainingMs);
    if (t.invitesAtEnd > t.earnedNow) {
      const who = waits.length ? (marked.length === 2 ? 'both come' : marked.length > 2 ? `all ${numWord(marked.length)} come` : `the ${nameList(waits)} comes${comes.length ? ' too' : ''}`)
        : `you get ${t.invitesAtEnd - t.earnedNow === 1 ? 'one more invite' : `${numWord(t.invitesAtEnd - t.earnedNow)} more invites`}`;
      after = `Stay ${more} more and ${who}.`;
    } else if (t.length.halves % 2) after = `Stay ${more} more to earn ½ invite.`;
  }
  return `
  <div class="tv-spon tv-gohome" style="--accent:${r.palette.accent}">
    <p class="label">Go home from the ${esc(r.name)}?</p>
    ${head}
    ${rows.join('')}
    ${after ? `<p class="tv-gohome-after">${after}</p>` : ''}
    <div class="tv-pass-foot">
      <button class="btn secondary" data-act="cancel">Stay longer</button>
      <button class="btn berry" data-act="gohome-yes">Go home</button>
    </div>
    <p class="tv-foot-note">The fare is not paid back.</p>
  </div>`;
}

/**
 * The home-again tally: what this stay earned (from its log line: a full stay earns its length's halves, an early one
 * only its full days), how many were given, and what is left (to give on the desk, or saved).
 */
function homeTally(state, res) {
  const last = (state.tripLog || []).at(-1);
  const len = last && ((T.stay && T.stay.lengths) || []).find(l => l.id === last.lengthId);
  if (!len) return '';
  const got = res.early ? 2 * Math.floor((last.finishedAt - last.startedAt) / 86400000) : len.halves;
  const left = state.inviteHalves || 0, given = res.invited.length;
  const parts = [got ? `${halfNum(got)} earned` : 'none earned', given ? `${given} given` : ''];
  if (state.tripReturn) parts.push(`${Math.floor(left / 2)} to give`, left % 2 ? '+½ saved' : '');
  else if (left) parts.push(`+${halfNum(left)} saved`);
  const said = `Invites: ${got ? invSaid(got) : 'none'} earned${given ? `, ${given} given` : ''}${state.tripReturn ? `, ${Math.floor(left / 2)} to give` : ''}${left && (!state.tripReturn || left % 2) ? `, ${state.tripReturn ? 'half an invite' : invSaid(left)} saved` : ''}.`;
  return tallyHTML(parts, said);
}
/** Back home: the invite tally, who is coming (they still have to find the porch), who waits there, and a souvenir. */
function homeAgainHTML(state, res) {
  const r = REGION[res.regionId];
  const lines = [];
  if (res.invited.length) lines.push(`<p><b>${res.invited.length === 1 ? 'Coming home:' : `${capFirst(numWord(res.invited.length))} birds coming home:`}</b></p>${namedBirdsHTML(res.invited)}<p class="note">${res.invited.length === 1 ? 'It still has' : 'They still have'} to find your porch: put out ${res.invited.length === 1 ? 'its' : 'their'} food or a favourite thing.</p>`);
  if (res.dropped.length) lines.push(`<p>${capFirst(theList(res.dropped))} ${res.dropped.length === 1 ? 'waits' : 'wait'} there for another stay.</p>`);
  const left = Math.floor((state.inviteHalves || 0) / 2);
  if (state.tripReturn) lines.push(`<p>Pick who comes home on the desk, or save ${left === 1 ? 'the invite' : 'them'} for another trip.</p>`);
  else if (res.invitesLeft) lines.push(`<p>${plural(res.invitesLeft, 'invite is', 'invites are')} saved for another trip.</p>`);
  else if ((state.inviteHalves || 0) % 2) lines.push(`<p class="note">One more short stay makes the ½ a whole invite.</p>`);
  if (res.souvenir) lines.push(`<p>A souvenir from the trip: ${priceChips(res.souvenir)}</p>`);
  if (res.chase) lines.unshift(`<p class="tv-chase-home">${esc(chaseHomeLine(res.chase))}</p>`);   // v15: found the wanderer, or a dip
  if (!lines.length) lines.push(`<p>Nobody new this time, but what a view.</p>`);
  return `
  <div class="tv-spon tv-homeagain" style="--accent:${r.palette.accent}">
    <p class="label">Home again from the ${esc(r.name)}</p>
    ${homeTally(state, res)}
    ${lines.join('')}
    <div class="tv-pass-foot">
      <button class="btn secondary" data-act="cancel">Back to the desk</button>
      <button class="btn" data-act="porch">To the porch</button>
    </div>
  </div>`;
}

/** After a stay with invites still to give: "Who comes home?" (pickTripBird), or keep the invite (keepTripInvites). */
function returnHTML(state, pick) {
  const ret = state.tripReturn;
  if (!ret || !ret.choices.length) return '';
  const r = REGION[ret.regionId];
  const n = Math.floor((state.inviteHalves || 0) / 2);
  const want = wishes[ret.regionId];
  return `
  <article class="tv-return paper" style="--accent:${r.palette.accent}">
    <i class="tape pink"></i>
    <p class="tv-kicker">Back from the ${esc(r.name)}</p>
    <h2>Who comes home?</h2>
    ${tallyHTML([`${plural(n, 'invite', 'invites')} to give`, (state.inviteHalves || 0) % 2 ? '+½ saved' : ''])}
    <p class="note">Birds whose food you have come first. Fewer dots: sooner at your porch.</p>
    <div class="tv-choices">${sortChoices(state, ret.choices, want).map(id => choiceHTML(state, id, { picked: pick === id, wanted: id === want })).join('')}</div>
    <div class="tv-pass-foot tv-return-foot">
      <button class="btn secondary" data-act="keepinvite">Keep the ${n === 1 ? 'invite' : 'invites'} for another trip</button>
      <button class="btn berry" data-act="takebird" ${pick ? '' : 'disabled'}>${pick ? `Invite the ${esc(bName(pick))}` : 'Pick a bird'}</button>
    </div>
  </article>`;
}

function hookHTML(state, o) {
  const f = featured(state, o);
  if (!f) return '';
  const b = f.b, seen = seenAway(state, b.id);
  const kicker = f.wanted ? 'Your wanted bird' : seen ? 'Seen here, not home yet' : 'Still out there';
  const who = seen ? esc(b.name) : `${withA(RARITY[b.rarity])} ${{ s: 'little', m: 'mid-sized', l: 'big' }[b.size] || ''} bird`;
  // no odds for a stay: what helps, in words
  const tip = b.rarity >= 3 ? 'Shy here: a longer stay or a local guide helps.' : 'A regular there, if the food suits it.';
  return `
  <div class="tv-hook ${f.wanted ? 'wanted' : ''}">
    <span class="tv-hook-art ${seen ? 'seen' : 'sil'}">${bird(b.id, 66, seen ? undefined : 'perch')}${seen ? '' : '<i>?</i>'}</span>
    <div class="tv-hook-text">
      <span class="tv-hook-k">${kicker}${rarityDots(b.rarity)}</span>
      <b class="tv-hook-who">${who}</b>
      ${b.call ? `<span class="tv-hook-call">listen for &ldquo;${esc(b.call)}&rdquo;</span>` : ''}
      <span class="tv-hook-odds">${tip}</span>
    </div>
  </div>`;
}

/** "Winter there now" and, when some of its birds are migrants away for the season, who (v12). */
function seasonLineHTML(state, regionId) {
  const t = state.lastTick, si = E.seasonInfo(regionId, t);
  const birds = (BIRDS_BY_REGION[regionId] || []).filter(b => !state.homeList.includes(b.id));
  // lead with the reason to go: migrants there in their own months (the ones still missing from home)
  const inSeason = birds.filter(b => { const m = E.migrantInfo(b.id, t); return m && m.here >= 0.5; });
  const away = birds.filter(b => E.presenceOf(b.id, t) === 0);
  const names = (list) => list.map(b => `the ${esc(b.name)}`).join(' and ');
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const backWord = (b) => { const m = E.migrantInfo(b.id, t); return m && m.back ? ` till ${MONTHS[E.monthOf(m.back)]}` : ''; };
  const parts = [`${esc(si.name)} there now`];
  if (inSeason.length) parts.push(`${inSeason.length > 2 ? `${inSeason.length} birds are` : `${names(inSeason)} ${inSeason.length === 1 ? 'is' : 'are'}`} in season`);
  if (away.length === 1) parts.push(`the ${esc(away[0].name)} is away${backWord(away[0])}`);
  else if (away.length) parts.push(`${away.length} birds are away for the season`);
  // a holiday kept there and not at home: on now, or within the week (the "Holidays elsewhere" card says more)
  for (const x of holidayHints(state.homeRegion, t, state.holidays, 7)) {
    if (x.regions !== 'all' && x.regions.includes(regionId)) parts.push(`${esc(x.holiday.name)} ${x.now ? 'on now' : soonWord(x.inDays)}`);
  }
  return `<p class="tv-season note">${parts.join(' &middot; ')}</p>`;
}
function destCardHTML(state, o, i) {
  const r = o.region;
  const ownedSet = new Set(o.owned);
  const trip = state.trip;
  const here = trip && trip.regionId === o.regionId;
  const birds = BIRDS_BY_REGION[o.regionId] || [];
  const f = featured(state, o);
  const slots = birds.map((b, i) => {
    const has = ownedSet.has(b.id), seen = !has && seenAway(state, b.id);
    const cls = `tv-slot ${has ? 'home' : 'missing'} ${seen ? 'seen' : ''} ${!has && E.presenceOf(b.id, state.lastTick) === 0 ? 'away' : ''} ${!has && b.rarity >= 4 ? 'prize' : ''} ${f && f.b.id === b.id ? 'picked' : ''}`;
    const away = !has && E.presenceOf(b.id, state.lastTick) === 0;   // a migrant away for the season: rarely seen there now
    const label = (has ? `${b.name}, home` : seen ? `${b.name}, spotted, not home yet` : `${withA(RARITY[b.rarity])} bird, not seen yet`) + (away ? ', mostly away for the season' : '');
    return has
      ? `<span class="${cls}" title="${esc(label)}">${bird(b.id, 40, 'perch')}${rarityDots(b.rarity)}</span>`
      : `<button class="${cls}" data-want="${o.regionId}|${b.id}" aria-label="Want this one: ${esc(label)}, ${esc(o.region.name)}, no. ${i + 1}" aria-pressed="${!!(f && f.wanted && f.b.id === b.id)}">${bird(b.id, 40, 'perch')}${rarityDots(b.rarity)}</button>`;
  }).join('');
  let action;
  if (here) action = `<span class="stamp tv-here">${hereWord(trip)}</span>`;
  else if (trip) action = `<button class="btn secondary small" disabled>One trip at a time</button>`;
  else if (o.reason === 'expedition_in_progress') action = `<button class="btn secondary small" disabled>Away on an expedition</button>`;
  else if (!o.affordable) action = `<span class="tv-short">need ${shortfall(state, { coins: fromPrice(o) })} more</span>`;
  else action = `<button class="btn" data-book="${o.regionId}">Plan a stay</button>`;
  const seenCount = o.seenAway.length;
  const fi = fareInfo(state, o);
  const longest = o.lengths && o.lengths.length ? o.lengths[o.lengths.length - 1].name : '';
  return `
  <article class="tv-dest" style="--tilt:${tilt(o.regionId)}deg;--accent:${r.palette.accent}">
    <i class="tape ${TAPES[i % 4]}"></i>
    <div class="tv-dest-photo">
      <img alt="" src="${postcardImage(o.regionId, E.seasonOf(o.regionId, state.lastTick))}" loading="lazy">
      <span class="tv-dest-name">${esc(r.name)}</span>
      <span class="tv-post">${o.owned.length}/${o.total} home</span>
    </div>
    <p class="tv-dest-tag">${esc(r.tagline)}</p>
    ${seasonLineHTML(state, o.regionId)}
    ${hookHTML(state, o)}
    <div class="tv-slots">${slots}</div>
    <p class="tv-slots-note">${o.owned.length ? `${o.owned.length} home` : 'none home yet'}${seenCount ? ` &middot; ${seenCount} seen, not home yet` : ''} &middot; ${plural(o.missing.length - seenCount, 'never seen', 'never seen')}</p>
    <div class="tv-dest-foot">
      <span class="chip tv-chip tv-from" title="+${fmtNum(fi.step)} for each bird you bring home from here"><small>from</small>${ICONS.coin}<b>${fmtNum(fromPrice(o))}</b></span>
      <span class="chip tv-chip tv-time">${timeIcon}<b>3h to ${esc(longest || '1 week')}</b></span>
      <span class="grow"></span>
      ${action}
    </div>
  </article>`;
}

export function doneCardHTML(state, o) {
  const r = o.region;
  const trip = state.trip;
  const fi = fareInfo(state, o);
  const birds = BIRDS_BY_REGION[o.regionId] || [];
  let action;
  if (trip && trip.regionId === o.regionId) action = `<span class="stamp tv-here">${hereWord(trip)}</span>`;
  else if (o.reason === 'invites_waiting') action = `<span class="tv-short">guests first</span>`;
  else if (trip || state.expedition || !o.affordable) action = '';
  else action = `<button class="btn secondary small" data-book="${o.regionId}" aria-label="Holiday: ${esc(r.name)}">Holiday</button>`;
  const one = (o.lengths || []).find(l => l.id === '1d');   // a full stay pays its own fare back: show the 1-day one
  return `
  <div class="tv-done-row" style="--accent:${r.palette.accent}">
    <span class="tv-done-stamp" aria-hidden="true"><img alt="" src="${postcardImage(o.regionId)}"><i>${esc(r.name.split(' ')[0])}</i></span>
    <div class="tv-done-text">
      <b>${esc(r.name)}</b>
      <span class="tv-done-birds">${birds.map(b => bird(b.id, 26, 'perch')).join('')}</span>
      <small>All ${birds.length} live with you. A day's holiday: <span>costs ${ICONS.coin}${fmtNum(one ? one.price.coins : o.cost)}</span>, <span>brings back ${ICONS.coin}${fmtNum(fi.souvenir.coins)} ${ICONS.trinket}${fi.souvenir.trinkets} ${ICONS.feather}${fi.souvenir.feathers}</span></small>
    </div>
    ${action}
  </div>`;
}

let doneOpen = false;
function destHTML(state) {
  const all = E.tripOptions(state).sort((a, b) => E.tripDistance(state, a.regionId) - E.tripDistance(state, b.regionId));
  const open = all.filter(o => !o.complete), done = all.filter(o => o.complete);
  const anyOwned = open.some(o => o.owned.length);
  return `
    ${open.length ? `
    <h2 class="tv-h2">Where to next?</h2>
    <p class="tv-dest-help">Stay 3 hours or up to a week. Your porch moves there and the birds of the place come to it. Tap a bird to mark it <b>wanted</b>.</p>
    <div class="tv-dests">${open.map((o, i) => destCardHTML(state, o, i)).join('')}</div>` : `
    <h2 class="tv-h2">Every trip is done!</h2>
    <p class="tv-dest-help">All ${BIRDS.length} birds can visit your porch. The holidays below are just for the view.</p>`}
    ${done.length ? `
    <details class="tv-donebox paper" ${doneOpen || !open.length ? 'open' : ''}>
      <summary><span class="label">Filled pages</span><span class="tv-done-count">${done.length}</span><span class="note">every bird home</span></summary>
      <p class="tv-done-what">A holiday here pays the fare back when you stay the whole time, plus trinkets and a feather.</p>
      ${done.map(o => doneCardHTML(state, o)).join('')}
    </details>` : ''}`;
}

let reservesOpen = false;
function reservesHTML(state) {
  const rows = E.reserveOptions(state);
  return `
  <details class="tv-res paper" ${reservesOpen ? 'open' : ''}>
    <summary><span class="label">Habitat reserves</span><span class="note">the long game</span></summary>
    <p class="tv-res-what">Each level: that region's birds visit <b>5% more often</b>.</p>
    ${rows.map(o => {
      const pips = Array.from({ length: o.maxLevel }, (_, i) => `<i class="${i < o.level ? 'on' : ''}"></i>`).join('');
      let act;
      if (o.reason === 'max_level') act = `<span class="stamp tv-max">Protected</span>`;
      else if (o.reason === 'no_birds') act = `<span class="tv-short">bring a bird home from here first</span>`;
      else act = `<button class="btn small ${o.affordable ? '' : 'secondary'}" data-sponsor="${o.regionId}" ${o.affordable ? '' : 'disabled'}>Sponsor</button>`;
      return `
      <div class="tv-res-row" style="--accent:${o.region.palette.accent}">
        <div class="tv-res-top"><b>${esc(o.region.name)}${o.regionId === state.homeRegion ? ' <span class="note">(home)</span>' : ''}</b><span class="tv-pips" aria-label="level ${o.level} of ${o.maxLevel}">${pips}</span></div>
        <div class="tv-res-bottom">
          <span class="note">${o.level ? `+${Math.round(o.bonus * 100)}% visits` : 'not yet'}</span>
          <span class="tv-res-price">${o.price && o.reason !== 'no_birds' ? priceChips(o.price) : ''}</span>
          ${act}
        </div>
      </div>`;
    }).join('')}
  </details>`;
}

let viewOpen = false;
function viewPanelHTML(state, season) {
  if (!state.homeRegion || isStay(state.trip)) return '';   // on a stay the view there is picked on its postcard
  const cur = E.homeViewOf(state);
  return `
  <details class="tv-res tv-view paper" ${viewOpen ? 'open' : ''}>
    <summary><span class="label">Porch view</span><span class="note">${esc((VIEW_BY_ID[cur] || {}).name || '')} · free to change</span></summary>
    <p class="tv-res-what">Pick what you see past the railing. It's free, and nothing else changes: same birds, same porch.</p>
    ${viewPickerHTML(state.homeRegion, cur, { season, label: 'The view from your porch' })}
  </details>`;
}

let moveOpen = false;
function movesHTML(state) {
  const rows = E.moveOptions(state).sort((a, b) => E.tripDistance(state, a.regionId) - E.tripDistance(state, b.regionId));
  if (!rows.length) return '';
  return `
  <details class="tv-res tv-move paper" ${moveOpen ? 'open' : ''}>
    <summary><span class="label">Move house</span><span class="note">make somewhere else home</span></summary>
    <p class="tv-res-what">Your porch, purse and journal come with you, and the new place's birds become your locals.</p>
    ${rows.some(o => o.reason === 'away') ? `<p class="tv-fare-why warn">You're away from home right now. You can move once you're home.</p>` : ''}
    ${rows.map(o => {
      const act = o.reason === 'away' ? ''   // the note above says it once
        : o.reason === 'trip_there' ? `<span class="tv-short">${state.trip && state.trip.ready ? 'unpack from your trip first' : "you're visiting right now"}</span>`
        : `<button class="btn small ${o.affordable ? '' : 'secondary'}" data-move="${o.regionId}">Look around</button>`;
      return `
      <div class="tv-res-row" style="--accent:${o.region.palette.accent}">
        <div class="tv-res-top"><b>${esc(o.region.name)}</b><span class="note">${o.gain.length ? `+${plural(o.gain.length, 'new local', 'new locals')}` : 'all already on your list'}</span></div>
        <div class="tv-res-bottom">
          <span class="tv-res-price">${priceChips(o.price)}</span>
          ${act}
        </div>
      </div>`;
    }).join('')}
  </details>`;
}
/** Birds with their names under them, for the Go home and Home again sheets. */
function namedBirdsHTML(ids) {
  return `<div class="tv-named">${ids.map(id => `<figure style="--tilt:${tilt(id, 4)}deg"><span class="sticker">${bird(id, 52)}</span><figcaption>${esc(bName(id))}</figcaption></figure>`).join('')}</div>`;
}
const capFirst = t => t.charAt(0).toUpperCase() + t.slice(1);
function moveBirdsHTML(ids) {
  return `<div class="tv-move-birds">${ids.map(id => `<span title="${esc(bName(id))}">${bird(id, 44)}</span>`).join('')}</div>`;
}
function moveSheetHTML(state, o, viewId, season) {
  const old = REGION[state.homeRegion];
  return `
  <div class="tv-spon tv-move-sheet" style="--accent:${o.region.palette.accent}">
    <p class="label">Move to ${esc(o.region.name)}?</p>
    <p class="tv-move-q">Which view from the new porch?</p>
    <div class="tv-move-views">${viewPickerHTML(o.regionId, viewId, { season, label: 'The view from the new porch' })}</div>
    ${o.gain.length ? `<p><b>${plural(o.gain.length, 'new local joins', 'new locals join')}</b> your list:</p>${moveBirdsHTML(o.gain)}`
      : `<p>Every bird from here is already on your list. They would all become locals.</p>`}
    ${o.keep.length ? `<p>${plural(o.keep.length, 'bird', 'birds')} from ${esc(old.name)} that you've seen at the porch ${o.keep.length === 1 ? 'stays' : 'stay'} on your list.</p>` : ''}
    ${o.drop.length ? `<p>${o.drop.length === 1 ? 'This bird' : `These ${o.drop.length} birds`} from ${esc(old.name)} never made it to your porch, so ${o.drop.length === 1 ? 'it goes' : 'they go'} back to being trip finds:</p>${moveBirdsHTML(o.drop)}` : ''}
    <p class="note">Feeder, furniture, pantry, stream and journal all come too. ${esc(old.name)} becomes a place to visit. Any birds on the porch now will see you off.</p>
    <p class="tv-spon-cost">The move costs ${priceChips(o.price)}</p>
    <p class="tv-spon-have note" role="status">You have ${count(state.coins, 'coin')}.</p>
    <div class="tv-pass-foot">
      <button class="btn secondary" data-act="cancel">Stay put</button>
      <button class="btn berry" data-act="move" ${o.affordable ? '' : 'disabled'}>Move!</button>
    </div>
  </div>`;
}

// ───────────────────────── sheets ─────────────────────────
/**
 * The booking sheet for a stay (v14): how long (each length with its fare and how many birds it can bring home), the
 * view from the porch there, whether to set out the home setup when you get there (off by default: Monti, "you keep
 * your current porch items but have to lay them out again. There could be an option to use current set up"), the
 * local guide, and what home does meanwhile. `pick`: {len, view, guide, home}.
 */
function stayPassHTML(state, o, pick, season) {
  const home = REGION[state.homeRegion];
  const kept = state.inviteHalves || 0;
  const len = o.lengths.find(l => l.id === pick.len) || o.lengths[0];
  const price = pick.guide ? len.guidePrice : len.price;
  const ok = pick.guide ? len.guideAffordable : len.affordable;
  const left = Math.floor(state.coins) - price.coins;
  const lens = o.lengths.map(l => {
    const can = pick.guide ? l.guideAffordable : l.affordable;
    // this length's own invites (saved ones are counted in the total by Go)
    const brings = o.complete ? 'fare back' : `${heartMini}${halfNum(l.halves)}<span class="sr-only"> ${l.halves > 2 ? 'invites' : 'invite'}</span>`;
    return `<button type="button" class="tv-len${l.id === len.id ? ' on' : ''}" role="radio" aria-checked="${l.id === len.id}" data-len="${l.id}" ${can ? '' : 'aria-disabled="true"'}>
        <b class="tv-len-name">${esc(l.name)}</b>
        <span class="tv-len-price">${ICONS.coin}${fmtNum(l.price.coins)}</span>
        <span class="tv-len-brings">${brings}</span>
      </button>`;
  }).join('');
  const howMany = o.complete
    ? `Every bird here lives with you already. Stay the whole time and the fare comes back, with trinkets and a feather.`
    : `Each full day earns ${heartMini}1 invite, for one bird to come home with you. 3 hours earns ½.${kept ? ` <b class="tv-saved-note">+${halfNum(kept)} ${kept > 2 ? 'invites' : 'invite'} saved from before.</b>` : ''}`;
  const total = kept + len.halves;
  const brings = o.complete ? 'fare back as a souvenir' : kept ? `brings ${heartMini}${halfNum(len.halves)} + ${halfNum(kept)} saved = ${invWord(total)}` : `brings ${heartMini}${invWord(total)}`;
  const gp = len.guidePrice || { trinkets: 0 };
  return `
  <div class="tv-pass tv-stay-pass" style="--accent:${o.region.palette.accent}">
    <div class="tv-pass-main">
      <p class="tv-pass-kicker">boarding pass</p>
      <div class="tv-pass-route">
        <div><span class="tv-pass-k">from</span><b>${esc(home ? home.name : 'Home')}</b></div>
        <span class="tv-pass-arrow">&#9992;</span>
        <div><span class="tv-pass-k">to</span><b>${esc(o.region.name)}</b></div>
      </div>
      <p class="tv-pass-k tv-pass-q">how long?</p>
      <div class="tv-lens" role="radiogroup" aria-label="How long to stay">${lens}</div>
      <p class="tv-lens-note">${howMany}</p>
      <p class="tv-pass-k tv-pass-q">the view there <span class="tv-pass-sub">change it any time</span></p>
      <div class="tv-stay-views tv-vstrip">${viewPickerHTML(o.regionId, pick.view, { season, label: 'The view from the porch there' })}</div>
      <p class="tv-pass-k tv-pass-q">your porch things</p>
      <button type="button" class="tv-guide tv-opt ${pick.home ? 'on' : ''}" data-act="homesetup" aria-pressed="${pick.home}">
        <span class="tv-check">${pick.home ? '&#10003;' : ''}</span>
        <span><b>Set out my home setup</b><br>
        <small>${pick.home ? 'Furniture and toys go out as at home.' : 'Off: the porch there starts bare.'} Feeder and seed come along.</small></span>
      </button>
      <p class="tv-pass-pause">${ICONS.porch}<span>Home grants wait for you. The rest keep going, and streams from there get trip buzz +${Math.round(((E.TUNING.stream?.awayBuzz ?? 1.5) - 1) * 100)}%. Come home early any time.</span></p>
    </div>
    <div class="tv-pass-stub">
      <button class="tv-guide ${pick.guide ? 'on' : ''}" data-act="guide" aria-pressed="${pick.guide}" ${len.guideAffordable || pick.guide ? '' : 'disabled'}>
        <span class="tv-check">${pick.guide ? '&#10003;' : ''}</span>
        <span><b>Hire a local guide</b> ${ICONS.trinket}${fmtNum(gp.trinkets)}<br>
        <small>${len.guideAffordable || pick.guide ? 'Rarer birds come more often.' : `Needs ${fmtNum(gp.trinkets)} trinkets for ${esc(len.name)} (you have ${fmtNum(state.trinkets)}).`}</small></span>
      </button>
      ${ok && left < 60 ? `<p class="tv-pass-warn">Leaves you ${ICONS.coin}${fmtNum(Math.max(0, left))}. Mixed seed is free.</p>` : ''}
    </div>
  </div>
  <div class="tv-pass-go">
    <p class="tv-pass-total"><span class="tv-pass-k">fare</span>${priceChips(price)}<span class="tv-pass-brings">&middot; ${brings}</span>${ok ? '' : `<span class="tv-short">need ${shortfall(state, price)} more</span>`}</p>
    <div class="tv-pass-foot">
      <button class="btn secondary" data-act="cancel">Not yet</button>
      <button class="btn berry" data-act="board" ${ok ? '' : 'disabled'}>Go!</button>
    </div>
  </div>`;
}

function suitcaseHTML() {
  return `
  <div class="tv-case" aria-hidden="true">
    <div class="tv-lid"><i></i></div>
    <div class="tv-body"><i class="s1"></i><i class="s2"></i><span class="tv-label"></span></div>
  </div>`;
}
function burstHTML() {
  const conf = Array.from({ length: 14 }, (_, i) => `<i style="--a:${i * (360 / 14)}deg;--d:${(i % 3) * 70}ms;--c:${['var(--berry)', 'var(--sun)', 'var(--sky)', 'var(--moss)'][i % 4]}"></i>`).join('');
  const sparks = [[8, 22, 0], [86, 14, 120], [14, 62, 240], [90, 54, 80], [50, 2, 180]]
    .map(([x, y, d]) => `<b style="left:${x}%;top:${y}%;--d:${d}ms">&#10022;</b>`).join('');
  return `<div class="tv-rays" aria-hidden="true"></div><div class="tv-confetti" aria-hidden="true">${conf}</div><div class="tv-sparks" aria-hidden="true">${sparks}</div>`;
}

/** How a food gets to the birds: the feeder that is hanging takes it, one in the shed does, or it needs a new one. */
function feederFor(state, f) {
  if (f.feeders.includes(state.porch.feeder.itemId)) return 'you have this food';
  const own = f.feeders.find(x => state.owned[x]);
  return own ? `hang up your ${esc(iName(own))}` : `needs a ${esc(iName(f.feeders[0]))}`;
}
/** The food to suggest first: one the hanging feeder takes, then one for a feeder in the shed. */
const easiestFood = (state, foods) => foods.find(f => f.feeders.includes(state.porch.feeder.itemId)) || foods.find(f => f.feederOwned) || foods[0];

/** How ready the porch is for a bird: 0 its food is out or free (or it hunts at night), 1 a feeder for it is in the shed, 2 it needs a new feeder. */
function foodRank(state, id) {
  const n = E.birdNeeds(state, id);
  if (!n || n.night || n.eatsFreeSeed || n.foods.some(f => f.feeders.includes(state.porch.feeder.itemId))) return 0;
  return n.foods.some(f => f.feederOwned) ? 1 : 2;
}
/** "Who comes home?" order: the wanted bird, then birds whose food you already have, then the rest, each in the order met. */
function sortChoices(state, ids, want) {
  return ids.map((id, i) => ({ id, i, k: id === want ? -1 : foodRank(state, id) })).sort((a, b) => a.k - b.k || a.i - b.i).map(x => x.id);
}
/** One bird on the "Who comes home with you?" card. Exported for the tests. */
export function choiceHTML(state, id, { picked = false, wanted = false } = {}) {
  const b = BIRD_BY_ID[id];
  const n = E.birdNeeds(state, id);
  const f = n && easiestFood(state, n.foods);   // none for an owl
  const eats = !n ? '' : n.night ? 'hunts moths and mice after dark' : n.eatsFreeSeed ? 'eats the free mixed seed' : `eats ${esc(iName(f.seedId).toLowerCase())}: ${feederFor(state, f)}`;
  return `<button class="tv-choice ${picked ? 'on' : ''}" data-pick="${id}" aria-pressed="${picked}" style="--tilt:${tilt(id, 3)}deg">${picked ? '<i class="tv-choice-tick" aria-hidden="true">&#10003;</i>' : ''}
              <span class="sticker">${bird(id, 64)}</span>
              <span class="tv-choice-text"><b>${esc(b.name)}</b>${rarityDots(b.rarity)}<small>${eats}</small>${wanted ? '<span class="tv-new want">wanted!</span>' : ''}</span>
            </button>`;
}

/** What the bird you brought home wants from the porch. Exported for the tests. */
export function needsHTML(state, id) {
  const n = E.birdNeeds(state, id);
  if (!n) return '';
  const foods = n.foods.map(f => {
    const fits = feederFor(state, f);
    return `<li><span class="tv-food sticker">${itemSVG(f.seedId, { size: 40 })}</span><span><b>${esc(iName(f.seedId))}</b>${f.favourite ? ' <span class="tv-fav">favourite</span>' : ''}<br><small>${f.seedId === 'mixed_seed' ? 'free, always out' : fits}</small></span></li>`;
  }).join('');
  const likes = n.likes.length ? `<p class="tv-likes">Also fond of: ${n.likes.map(l => `<b>${esc(iName(l.itemId))}</b>`).join(', ')}</p>` : '';
  if (n.night) return `<div class="tv-needs"><p class="label">A night bird</p><p class="tv-when">It hunts moths and mice and wants no seed. Look for it on the porch after dark.</p>${likes}</div>`;
  const when = n.comesNow
    ? 'Your porch already tempts it. Keep the feeder full and watch for it.'
    : 'Put out its food or a favourite thing to lure it to the porch.';
  return `<div class="tv-needs"><p class="label">What it likes to eat</p><ul>${foods}</ul>${likes}<p class="tv-when">${when}</p></div>`;
}

function leftBehindHTML(state, res) {
  // New birds you saw but could not fit in the suitcase: they stay out there, and you know where to look.
  const behind = (res.sightings || []).filter(x => x !== res.speciesId && !state.homeList.includes(x));
  if (!behind.length) return '';
  // the next trip is a stay (v14): no odds, just where to find it
  return `<div class="tv-behind"><p class="label">Seen, but left behind for next time</p><div class="tv-behind-row">
    ${behind.map(id => `<figure style="--tilt:${tilt(id, 6)}deg"><span class="sticker">${bird(id, 50)}</span><figcaption>${esc(bName(id))}<small>invite it on a stay there</small></figcaption></figure>`).join('')}
  </div></div>`;
}

function revealHTML(state, res, want) {
  const r = REGION[res.regionId];
  const homeAgain = (res.sightings || []).filter(x => x !== res.speciesId && !leftBehind(state, res).includes(x));
  const backdrop = `<span class="tv-stage-bg" aria-hidden="true"><img alt="" src="${postcardImage(res.regionId)}"></span>`;
  if (res.speciesId) {
    const b = BIRD_BY_ID[res.speciesId];
    const granted = want && want === res.speciesId;
    const wantB = want && !granted && !state.homeList.includes(want) ? BIRD_BY_ID[want] : null;
    const left = (BIRDS_BY_REGION[res.regionId] || []).filter(x => !state.homeList.includes(x.id)).length;
    return `
    <div class="tv-reveal" style="--accent:${r.palette.accent}">
      <div class="tv-reveal-scroll">
        <p class="tv-kicker">Back from the ${esc(r.name)}, and the suitcase is wriggling...</p>
        <div class="tv-stage">
          ${backdrop}
          ${burstHTML()}
          ${suitcaseHTML()}
          <div class="tv-lift">
            <div class="tv-pop">${birdSVG(res.speciesId, { size: 200, pose: revealPose(res.speciesId) })}</div>
            ${b.call ? `<span class="tv-call">&ldquo;${esc(b.call)}&rdquo;</span>` : ''}
          </div>
        </div>
        <div class="tv-reveal-name">
          <h2>${esc(b.name)}</h2>
          <p class="tv-sci">${esc(b.sci)} &middot; ${RARITY[b.rarity] || ''}</p>
          ${left ? '' : `<div class="tv-filled"><span class="stamp">Page filled!</span><span>All ${(BIRDS_BY_REGION[res.regionId] || []).length} birds of the ${esc(r.name)} live with you now.</span></div>`}
          <div class="tv-joined"><span class="stamp ${granted ? 'granted' : ''}">${granted ? 'Wish granted!' : 'Invited home'}</span><span>It still has to find your porch${b.rarity >= 4 ? ', and rare birds take their time' : ''}.</span></div>
        </div>
        <div class="tv-reveal-text">
          ${needsHTML(state, res.speciesId)}
          ${leftBehindHTML(state, res)}
          ${wantB && !(res.sightings || []).includes(want) ? `<p class="tv-also note">No sign of your wanted bird this time. A longer stay there gives it more time to turn up.</p>` : ''}
          ${homeAgain.length ? `<p class="tv-also note">Also waved at: ${homeAgain.map(bName).map(esc).join(', ')} (already home).</p>` : ''}
        </div>
      </div>
      <div class="tv-pass-foot tv-reveal-foot">
        <button class="btn secondary" data-act="close">Back to the desk</button>
        <button class="btn" data-act="porch">To the porch</button>
      </div>
    </div>`;
  }
  const s = res.souvenir || {};
  return `
  <div class="tv-reveal" style="--accent:${r.palette.accent}">
    <div class="tv-reveal-scroll">
      <p class="tv-kicker">Back from a holiday in the ${esc(r.name)}...</p>
      <div class="tv-stage souv">
        ${burstHTML()}
        ${suitcaseHTML()}
        <div class="tv-lift"><div class="tv-pop tv-souv"><img alt="" src="${postcardImage(res.regionId)}"><span>${esc(r.name)}</span></div></div>
      </div>
      <div class="tv-reveal-name">
        <h2>A souvenir!</h2>
        <p>Every bird from here already lives with you, so you brought back a memento instead.</p>
        <div class="tv-souv-chips">${priceChips(s)}</div>
      </div>
      <div class="tv-reveal-text">
        ${res.sightings?.length ? `<p class="tv-also note">Waved at old friends: ${(res.sightings || []).map(bName).map(esc).join(', ')}.</p>` : ''}
      </div>
    </div>
    <div class="tv-pass-foot tv-reveal-foot"><button class="btn" data-act="close">Lovely</button></div>
  </div>`;
}
const leftBehind = (state, res) => (res.sightings || []).filter(x => x !== res.speciesId && !state.homeList.includes(x));

function sponsorHTML(state, o) {
  const next = Math.round((o.nextBonus ?? (o.level + 1) * 0.05) * 100);
  return `
  <div class="tv-spon" style="--accent:${o.region.palette.accent}">
    <p class="label">Sponsor ${esc(o.region.name)}</p>
    <p>Level ${o.level} &rarr; <b>${o.level + 1}</b>: its birds visit your porch <b>+${next}%</b> as often${o.level ? ` (now +${Math.round(o.bonus * 100)}%)` : ''}.</p>
    <p class="tv-spon-cost">This costs ${priceChips(o.price)}</p>
    <p class="tv-spon-have note" role="status">You have ${count(state.coins, 'coin')}, ${count(state.trinkets, 'trinket')}, ${count(state.feathers, 'feather')}.</p>
    <div class="tv-pass-foot">
      <button class="btn secondary" data-act="cancel">Not now</button>
      <button class="btn berry" data-act="sponsor">Sponsor</button>
    </div>
  </div>`;
}

// ───────────────────────── expeditions ─────────────────────────
// Travel-only places with very rare birds of their own (js/data/expeditions.js). They never visit the porch: what
// you bring home is a page in the journal, a keepsake per bird, footage fees for repeats and, once, the legend.
const XT = T.expedition || { unlockTrips: 5, pityClues: 7, legendFeathers: 3, completeFeathers: 5 };
const XIMG = new Map();
/** An expedition's scene as a cached image URL (day or night). */
export function expeditionImage(expeditionId, time = 'day') {
  const key = expeditionId + '|' + time;
  if (XIMG.has(key)) return XIMG.get(key);
  const svg = expeditionSceneSVG(expeditionId, { w: 400, h: 150, time });
  let url;
  try { url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); }
  catch { url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }
  XIMG.set(key, url);
  return url;
}
const xb = id => EXPEDITION_BIRD_BY_ID[id];
const xName = id => (xb(id) ? xb(id).name : id);
const xBird = (id, size, found = true) => expeditionBirdSVG(id, { size, found });
const xFound = (state, exId) => (state.expeditions && state.expeditions[exId] && state.expeditions[exId].found) || {};
function shortDate(ms) {
  try { return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); } catch { return ''; }
}
/** What an unfound bird gives away: a word on its size or manner and where to look (never its call). */
const xHint = id => hintLine(xb(id));
/** Clue pips: filled for each clue held, the sure one marked. Only pips up to the sure one: no "2/6" to read as a score. */
function cluePips(held, need, lead = 0, perClue = 4) {   // 1.30.0: a lead from the snow part-fills the next pip
  const part = held < need && lead > 0 ? Math.min(1, lead / perClue) : 0;
  return `<span class="tv-x-pips" role="img" aria-label="${plural(held, 'clue', 'clues')}${part ? ' and part of the next' : ''}, sure at ${need}">${Array.from({ length: need }, (_, i) => `<i class="${i < held ? 'on' : ''} ${i === need - 1 ? 'sure' : ''}${i === held && part ? ' part' : ''}"${i === held && part ? ` style="--part:${Math.round(part * 100)}%"` : ''}></i>`).join('')}</span>`;
}

function expLockedHTML(state) {
  const need = XT.unlockTrips, have = Math.min(need, state.stats.trips || 0), left = need - have;
  const ex = EXPEDITIONS[0];
  return `
  <h2 class="tv-h2">Expeditions</h2>
  <article class="tv-xcard locked" style="--accent:${ex.palette.accent}">
    <i class="tape blue"></i>
    <div class="tv-x-photo"><img alt="" src="${expeditionImage(ex.id, 'night')}"><span class="tv-x-seal">${ICONS.lock}<b>sealed</b></span></div>
    <p class="tv-x-kicker">Far places nobody calls home</p>
    <p class="tv-x-tease">A postcard came with a stamp I can't read. Snow on the reeds, steam on the river, and something
      very big that only comes down to the water after dark. Not a trip for beginners.</p>
    <div class="tv-x-lockrow"><span class="tv-x-pips trips" aria-label="${have} of ${need} trips">${Array.from({ length: need }, (_, i) => `<i class="${i < have ? 'on' : ''}"></i>`).join('')}</span>
      <span><b>${left} more trip${left === 1 ? '' : 's'}</b> and I'm ready to go looking.</span></div>
  </article>`;
}

function expBirdSlotHTML(state, o, id, chances) {
  const b = xb(id), found = o.found.includes(id);
  const row = chances.find(c => c.speciesId === id) || {};
  const gear = row.gearOwned ? `<span class="tv-x-gear" title="${esc(ITEM_BY_ID[row.gear]?.name || '')} helps">${ICONS.camera}</span>` : '';
  const label = found ? `${b.name}, found` : b.legend ? `The legend, not found yet: ${xHint(id)}` : `A bird not found yet: ${xHint(id)}`;
  return `<button class="tv-x-slot ${found ? 'found' : 'missing'} ${b.legend ? 'legend' : ''}" data-xbird="${id}" aria-label="${esc(label)}">
    <span class="tv-x-slot-art">${xBird(id, 52, found)}${found ? '' : '<i>?</i>'}</span>${gear}
    <span class="tv-x-slot-cap ${found || b.legend ? '' : 'hint'}">${found ? esc(shortName(b)) : esc(hintWord(b))}</span>
  </button>`;
}

/** The legend's card: one line under the clue pips. `out`: an expedition is out there now (its outcome is already rolled). */
function expLegendHTML(state, o, out) {
  const L = xb(o.legend), lr = (E.expeditionChances(state, o.expeditionId, false) || []).find(r => r.legend) || {};
  const lg = (E.expeditionChances(state, o.expeditionId, true) || []).find(r => r.legend) || {};
  const gearName = L.gear ? (ITEM_BY_ID[L.gear]?.name || L.gear).toLowerCase() : '';
  if (o.legendFound) {
    const at = xFound(state, o.expeditionId)[o.legend];
    return `<div class="tv-x-legend found">
      <span class="tv-x-legend-art sticker">${xBird(o.legend, 58)}</span>
      <div class="tv-x-legend-text">
        <span class="tv-hook-k">The legend &middot; found ${esc(shortDate(at))}</span>
        <b class="tv-hook-who">${esc(L.name)}</b>
        <span class="tv-x-small">The ${esc((L.souvenir ? L.souvenir.name : 'souvenir').toLowerCase())} keeps watch on your porch rail. Seeing it again pays ${ICONS.coin}${fmtNum(lr.footage?.coins || 0)} ${ICONS.feather}${lr.footage?.feathers || 0}.</span>
      </div></div>`;
  }
  // when it is sure, in words, so the pips never read like the "2/6 found" count: "sure at 6 (trail cam)", "sure at 7, 6 with a trail cam"
  const sureAt = `sure at ${o.pityAt}${o.gearPity ? ` (${esc(gearName)})` : gearName && o.pityClues > 1 ? `, ${o.pityClues - 1} with a ${esc(gearName)}` : ''}`;
  let line;
  if (out) line = 'I\u2019m out there now. <b>This one might be it...</b>';
  else if (o.clues >= o.pityAt) line = 'Enough clues: <b>the next expedition finds it for sure.</b>';
  else line = `Next time <b>${chanceWord(lr.chance)}</b>${chanceWord(lg.chance) !== chanceWord(lr.chance) ? `, <b>${chanceWord(lg.chance)}</b> with a guide` : ''}. Each miss adds a clue, ${sureAt}.`;
  return `<div class="tv-x-legend">
    <span class="tv-x-legend-art sil">${xBird(o.legend, 58, false)}<i>?</i></span>
    <div class="tv-x-legend-text">
      <span class="tv-hook-k">The legend &middot; extremely rare</span>
      <b class="tv-hook-who">Something ${esc(hintLine(L))}</b>
      <div class="tv-x-meter">${cluePips(o.clues, o.pityAt, o.lead, o.leadPerClue)}${leadMeterHTML(o)}</div>
      <span class="tv-x-small">${line}</span>
    </div></div>`;
}
/** The latest diary scrap, for the field kit. */
function expScrapHTML(o) {
  if (o.legendFound || !o.clueNotes.length) return '';
  return `<blockquote class="tv-x-scrap"><span class="tv-x-scrap-k">diary scrap ${o.clueNotes.length}</span>${esc(o.clueNotes[o.clueNotes.length - 1])}</blockquote>`;
}

function expGearHTML(state, o, chances) {
  const rows = chances.filter(c => c.gear);
  if (!rows.length) return '';
  return `<div class="tv-x-gearbox"><p class="tv-pass-k">camera gear that helps here</p>
    ${rows.map(c => {
      const found = c.found, item = ITEM_BY_ID[c.gear];
      const who = found ? `${/'s /.test(c.bird.name) ? '' : 'the '}${esc(c.bird.name)}` : c.legend ? 'the legend' : `a ${esc(hintWord(c.bird))} bird you haven't found`;
      const what = c.legend && !found ? 'sure one clue sooner, and likelier every time' : 'likelier every time';
      return `<div class="tv-x-gearrow ${c.gearOwned ? 'owned' : ''}"><span class="tv-x-gear-art">${itemSVG(c.gear, { size: 30 })}</span>
        <span><b>${esc(item ? item.name : c.gear)}</b> &rarr; ${who}<small>${what}</small></span>
        <span class="tv-x-own">${c.gearOwned ? '&#10003; owned' : 'not yet'}</span></div>`;
    }).join('')}</div>`;
}

export function expCardHTML(state, o) {
  const ex = o.expedition;
  const chances = E.expeditionChances(state, o.expeditionId, false) || [];
  const x = state.expedition;
  let action;
  if (x && x.expeditionId === o.expeditionId) action = `<span class="stamp tv-here">${x.ready ? 'Trip over' : "You're there"}</span>`;
  else if (o.reason === 'trip_in_progress') action = `<button class="btn secondary small" disabled>Back from your trip first</button>`;
  else if (o.reason === 'expedition_in_progress') action = `<button class="btn secondary small" disabled>One expedition at a time</button>`;
  else if (o.reason === 'notes_unopened') action = `<button class="btn berry" data-act="xnotes">Open the field notes</button>`;
  else if (o.reason === 'expeditions_locked') action = `<button class="btn secondary small" disabled>Locked</button>`;
  else if (o.reason === 'cannot_afford') action = `<span class="tv-short">need ${shortfall(state, o.cost)} more</span>`;
  else action = `<button class="btn berry" data-xbook="${o.expeditionId}">${o.complete ? 'Go back' : 'Plan it'}</button>`;
  const kit = expScrapHTML(o) + expGearHTML(state, o, chances);
  return `
  <article class="tv-xcard" style="--accent:${ex.palette.accent}">
    <i class="tape mint"></i>
    <div class="tv-x-photo">
      <img alt="" src="${expeditionImage(o.expeditionId)}" loading="lazy">
      <span class="tv-x-flag">expedition</span>
      <span class="tv-dest-name">${esc(ex.name)}</span>
      <span class="tv-post">${o.found.length}/${ex.birds.length} found</span>
    </div>
    <p class="tv-dest-tag">${esc(ex.tagline)}</p>
    <div class="tv-x-birds">${ex.birds.map(id => expBirdSlotHTML(state, o, id, chances)).join('')}</div>
    ${o.complete ? `<p class="tv-slots-note">Every bird found${o.trips ? ` &middot; ${plural(o.trips, 'expedition', 'expeditions')}` : ''}. Seeing them again pays for the footage.</p>` : ''}
    ${expLegendHTML(state, o, !!(x && x.expeditionId === o.expeditionId))}
    ${kit ? `<details class="tv-x-kit" ${kitOpen ? 'open' : ''}><summary>Field kit and notes</summary>${kit}</details>` : ''}
    <div class="tv-dest-foot">
      ${priceChips(o.cost)}
      <span class="chip tv-chip tv-time">${timeIcon}<b>${shortTime(o.durationMs)}</b></span>
      <span class="grow"></span>
      ${action}
    </div>
    ${o.revisit ? `<p class="tv-x-small tv-x-revisit">A revisit: half the coins (full fare was ${ICONS.coin}${fmtNum(o.fullFare.coins)} ${ICONS.feather}${o.fullFare.feathers}) and no feather.</p>` : ''}
  </article>`;
}

function expSectionHTML(state) {
  if (!state.homeRegion) return '';
  if (!E.expeditionsUnlocked(state)) return expLockedHTML(state);
  const opts = E.expeditionOptions(state);
  return `
  <h2 class="tv-h2">Expeditions</h2>
  <p class="tv-dest-help">Far places nobody calls home. Their birds never come to the porch: you bring back <b>a journal page and a keepsake</b>.</p>
  <div class="tv-xcards">${opts.map(o => expCardHTML(state, o)).join('')}</div>`;
}

/**
 * The expedition under way: a postcard like a trip's, with what has been found so far. Once home, until the field
 * notes are opened, the same postcard comes from the notes (`notes`: state.expeditionNotes plus `guide`).
 */
function expTripHTML(state, now, freshFrom, notes) {
  let t = E.expeditionStatus(state, now);
  if (!t && notes && EXPEDITION_BY_ID[notes.expeditionId]) {
    t = { expeditionId: notes.expeditionId, expedition: EXPEDITION_BY_ID[notes.expeditionId], ready: true, progress: 1, remainingMs: 0,
      guide: !!notes.guide, sightings: notes.sightings, newSightings: notes.newFinds, notes: true };
  }
  if (!t) return '';
  const ex = t.expedition;
  const fresh = new Set(t.newSightings);
  // first finds stay a secret until the field notes: the legend is a glowing "?", never its name or picture, and a new
  // commoner bird is its silhouette and a hint ("a pale bird"); birds found before can be named
  const stickers = t.sightings.map((id, i) => (!fresh.has(id)
    ? `<figure class="tv-seen ${i >= freshFrom ? 'fresh' : ''} is-home" style="--tilt:${tilt(id, 7)}deg">
      <span class="sticker">${xBird(id, 58)}</span>
      <figcaption>${esc(xName(id))}</figcaption>
      <span class="tv-old">filmed again</span>
    </figure>`
    : xb(id).legend
    ? `<figure class="tv-seen secret ${i >= freshFrom ? 'fresh' : ''}" style="--tilt:${tilt(id, 7)}deg">
      <span class="tv-q glow">?</span><figcaption>${esc(legendWords(t.expeditionId).spot)}</figcaption>
    </figure>`
    : `<figure class="tv-seen hidden ${i >= freshFrom ? 'fresh' : ''} is-new" style="--tilt:${tilt(id, 7)}deg" aria-label="A new bird: ${esc(hintLine(xb(id)))}">
      <span class="tv-x-hid">${xBird(id, 58, false)}<i>?</i></span>
      <figcaption>a ${esc(hintWord(xb(id)))} bird</figcaption>
      <span class="tv-new">new!</span>
    </figure>`));
  if (!t.ready) stickers.push(`<figure class="tv-seen empty"><span class="tv-q">?</span><figcaption>keep looking</figcaption></figure>`);
  const cols = Math.min(6, Math.max(4, stickers.length));
  const night = t.progress > 0.5 && !t.ready;
  return `
  <article class="tv-card tv-xtrip ${t.ready ? 'ready' : ''}" style="--accent:${ex.palette.accent}">
    <div class="tv-front">
      <img alt="" src="${expeditionImage(t.expeditionId, night ? 'night' : 'day')}">
      <span class="tv-greet">Greetings from<br><b>${esc(ex.name)}</b></span>
      ${t.guide ? '<span class="tv-guide-tag">with a guide</span>' : ''}
      ${t.ready ? '<span class="stamp tv-done">Expedition over</span>' : '<span class="tv-x-flag">expedition</span>'}
    </div>
    <div class="tv-back paper">
      <i class="tape corner-l"></i>
      <p class="tv-wish">${t.ready ? 'Home again, with a full field notebook.' : 'Wish you were here!'}</p>
      ${t.ready ? `<button class="btn berry tv-unpack" data-act="${t.notes ? 'xnotes' : 'xfinish'}">${ICONS.journal}<span>Open the field notes</span></button>` : ''}
      <p class="note tv-spotted">${t.sightings.length ? (t.ready ? 'Found on this expedition:' : 'Found so far:') : 'Nothing yet. Binoculars at the ready.'}</p>
      <div class="tv-sightings" style="--cols:${cols}">${stickers.join('')}</div>
      ${t.ready ? '' : `
      <div class="tv-route" aria-label="expedition progress"><i style="width:${(t.progress * 100).toFixed(1)}%"></i><span class="tv-plane" style="left:${(t.progress * 100).toFixed(1)}%">&#9992;</span></div>
      <p class="tv-left">${timeIcon}<span>back in <b data-xleft>${fmtDuration(t.remainingMs)}</b></span></p>
      <p class="tv-pencil tv-x-letter">${esc(ex.travelNote)}</p>
      <p class="tv-home-note">${E.onExpedition(state) ? "Home is paused till you're back: your porch is just as you left it, and grants and the stream wait too." : 'Your porch carries on without you.'}</p>`}
    </div>
  </article>`;
}

export function expPermitHTML(state, o, guide) {
  const home = REGION[state.homeRegion];
  const ex = o.expedition;
  const dur = o.durationMs;   // v14: every expedition is 3 hours, guide or not
  const gp = o.guidePrice || { trinkets: 0 };
  const chances = E.expeditionChances(state, o.expeditionId, guide) || [];
  const legendRow = o.legendFound ? null : chances.find(c => c.legend);
  const left = Math.floor(state.coins) - o.cost.coins;
  const promise = o.complete ? `A revisit: no new birds, but footage fees for every bird you film, ${esc(legendWords(o.expeditionId).revisit)}.`
    : o.missing.some(id => id !== o.legend) ? `At least one bird you haven\u2019t found yet.${o.legendFound ? '' : ' If the legend stays hidden, a clue for the diary.'}`
    : o.clues >= o.pityAt ? 'Enough clues: this time the legend shows itself.' : 'The legend, or a clue for the diary. Never home empty-handed.';
  return `
  <div class="tv-pass tv-xpass" style="--accent:${ex.palette.accent}">
    <div class="tv-pass-main">
      <p class="tv-pass-kicker">expedition permit</p>
      <div class="tv-pass-route">
        <div><span class="tv-pass-k">from</span><b>${esc(home ? home.name : 'Home')}</b></div>
        <span class="tv-pass-arrow">&#9992;</span>
        <div><span class="tv-pass-k">to</span><b>${esc(ex.name)}</b></div>
      </div>
      <div class="tv-pass-grid">
        <div><span class="tv-pass-k">away for</span><b>${shortTime(dur)}</b></div>
        <div><span class="tv-pass-k">fare</span><b class="tv-x-fare"><span>${ICONS.coin}${fmtNum(o.cost.coins)}</span>${o.cost.feathers ? `<span>${ICONS.feather}${o.cost.feathers}</span>` : ''}</b></div>
        <div class="tv-x-nobox"><span class="tv-pass-k">expedition</span><b class="tv-x-no"><small>No.</small>${o.trips + 1}</b></div>
      </div>
      <p class="tv-pass-promise">${promise}</p>
      <p class="tv-pass-pause">${ICONS.porch}<span>A wilderness trip: none of your porch things come along. Home, grants and the stream all wait till you're home.</span></p>
      ${legendRow ? `<p class="tv-x-permit-legend"><span class="tv-pass-k">the legend${guide ? ', with your guide' : ''}</span><b>${legendRow.chance >= 0.995 ? 'sure this time' : chanceWord(legendRow.chance)}</b></p>` : ''}
      ${left < 60 ? `<p class="tv-pass-warn">Leaves you ${ICONS.coin}${fmtNum(Math.max(0, left))}. Mixed seed is free.</p>` : ''}
    </div>
    <div class="tv-pass-stub">
      <button class="tv-guide ${guide ? 'on' : ''}" data-act="guide" aria-pressed="${guide}" ${o.guideAffordable ? '' : 'disabled'}>
        <span class="tv-check">${guide ? '&#10003;' : ''}</span>
        <span><b>Hire a local guide</b> ${ICONS.trinket}${fmtNum(gp.trinkets)}<br>
        <small>${o.guideAffordable ? 'Every bird is likelier, the legend too.' : `Needs ${fmtNum(gp.trinkets)} trinkets (you have ${fmtNum(state.trinkets)}).`}</small></span>
      </button>
    </div>
  </div>
  <div class="tv-pass-foot">
    <button class="btn secondary" data-act="cancel">Not yet</button>
    <button class="btn berry" data-act="xboard">Set off!</button>
  </div>`;
}

/** Coming home from an expedition: new finds with their keepsakes, the clue and its diary note, footage, the legend. */
export function expResultHTML(state, res, prev = {}) {
  const ex = EXPEDITION_BY_ID[res.expeditionId];
  const words = legendWords(ex.id, ex.name);
  const legendNew = res.newFinds.includes(ex.legend);
  const others = res.newFinds.filter(id => id !== ex.legend);
  const heroId = legendNew ? ex.legend : others[0] || null;
  const hero = heroId ? xb(heroId) : null;
  const rec = state.expeditions[res.expeditionId] || {};
  const opt = E.expeditionOptions(state).find(o => o.expeditionId === res.expeditionId) || {};
  const firstEver = Object.values(state.expeditions).reduce((n, r) => n + (r.trips || 0), 0) <= 1;
  const legendFeathers = legendNew ? (XT.legendFeathers || 0) : 0, completeFeathers = res.completed ? (XT.completeFeathers || 0) : 0;
  const keepRow = id => {
    const b = xb(id);
    return `<div class="tv-x-keep"><span class="tv-x-keep-art">${expeditionKeepsakeSVG(b.keepsake.id, { size: 56 })}</span>
      <span><b>${esc(b.keepsake.name)}</b><small>${esc(b.keepsake.note)}</small></span></div>`;
  };
  let stage, name;
  if (hero) {
    // the legend comes in two steps: a dark shape by the stream at night (tap it), then the owl itself and one stamp
    stage = `
      <div class="tv-stage tv-xstage ${legendNew ? 'legend' : ''}" ${legendNew ? 'data-act="xreveal" role="button" tabindex="0" aria-label="Look closer"' : ''}>
        <span class="tv-stage-bg" aria-hidden="true"><img alt="" src="${expeditionImage(res.expeditionId, legendNew ? 'night' : 'day')}"></span>
        ${burstHTML()}${legendNew ? burstHTML() : ''}
        <div class="tv-lift tv-xlift"><div class="tv-pop">${xBird(heroId, 200)}</div>
          <span class="tv-call">&ldquo;${esc(hero.call)}&rdquo;</span></div>
      </div>
      ${legendNew ? `<p class="tv-x-veilnote">${esc(words.veil)}</p>` : ''}`;
    name = legendNew ? `
      <div class="tv-reveal-name">
        <span class="stamp tv-x-legendstamp">The legend!</span>
        <h2 class="tv-x-legendname">${esc(hero.name)}</h2>
        <p class="tv-sci">${esc(hero.sci)}</p>
        <p class="tv-x-legendline">${rec.trips > 1 ? `${plural(rec.trips, 'expedition', 'expeditions')}${prev.clues ? ` and ${plural(prev.clues, 'clue', 'clues')} in the diary` : ''}, and` : firstEver ? 'On my very first expedition,' : 'On my very first visit,'} there it was: ${esc(words.there)}.</p>
      </div>` : `
      <div class="tv-reveal-name">
        <h2>${esc(hero.name)}</h2>
        <p class="tv-sci">${esc(hero.sci)}</p>
        <div class="tv-joined"><span class="stamp granted">First find</span><span>A new page in the journal.</span></div>
      </div>`;
  } else {
    stage = res.clueGained
      ? `<div class="tv-x-cluehero"><span class="tv-x-legend-art sil">${xBird(ex.legend, 120, false)}<i>?</i></span></div>`
      : `<div class="tv-x-cluehero day"><img alt="" src="${expeditionImage(res.expeditionId)}"></div>`;
    name = `<div class="tv-reveal-name"><h2>${res.clueGained ? esc(words.missed) : 'Old friends'}</h2>
      <p class="tv-sci">${res.clueGained ? 'but it was here. I found a clue.' : 'Every bird here is already in the journal.'}</p></div>`;
  }
  const parts = [];
  if (hero) parts.push(`<div class="tv-x-sec"><p class="label">Keepsake</p>${keepRow(heroId)}</div>`);
  if (res.souvenir) parts.push(`<div class="tv-x-souv"><span class="tv-x-souv-art">${souvenirSVG(res.souvenir.id, { size: 84 })}</span>
      <span><span class="tv-pass-k">a souvenir for the porch</span><b>${esc(res.souvenir.name)}</b><small>${esc(res.souvenir.note)}</small></span></div>`);
  const more = legendNew ? others : others.slice(1);
  if (more.length) parts.push(`<div class="tv-x-sec"><p class="label">Also found, for the first time</p>
    ${more.map(id => `<div class="tv-x-find"><span class="sticker">${xBird(id, 54)}</span><span class="tv-x-find-text"><b>${esc(xName(id))}</b><span class="tv-new">new!</span></span></div>${keepRow(id)}`).join('')}</div>`);
  if (res.clueGained && res.clueText) parts.push(`<div class="tv-x-sec"><p class="label">A clue to the legend</p>
    <blockquote class="tv-x-scrap big"><span class="tv-x-scrap-k">diary scrap ${(res.clueIndex ?? 0) + 1}</span>${esc(res.clueText)}</blockquote>
    ${leadNotesHTML(res)}
    <div class="tv-x-meter">${cluePips(res.clues, opt.pityAt || XT.pityClues, res.lead, XT.signs?.perClue)}</div>
    <p class="tv-x-small">${res.clues >= (opt.pityAt || XT.pityClues) ? 'That is enough: next time, it will be there.' : `${plural((opt.pityAt || XT.pityClues) - res.clues, 'more clue', 'more clues')} and the next expedition finds it for sure.`}</p></div>`);
  if (res.footage.length) parts.push(`<div class="tv-x-sec"><p class="label">Footage fees</p>
    <p class="tv-x-small">Filmed again, and the nature channel pays by rarity.</p>
    ${res.footage.map(f => `<div class="tv-x-fee"><span class="sticker">${xBird(f.speciesId, 36)}</span><span>${esc(xName(f.speciesId))}</span><span class="tv-x-fee-chips">${priceChips({ coins: f.coins, feathers: f.feathers })}</span></div>`).join('')}</div>`);
  if (res.completed) parts.push(`<div class="tv-filled"><span class="stamp">Page complete!</span><span>Every bird of ${esc(withThe(ex.name))} found: ${completeFeathers} golden feathers ${ICONS.feather}</span></div>`);
  const total = { coins: res.coins, feathers: res.feathers };
  const totalLine = res.coins || res.feathers ? `<div class="tv-x-total"><span class="tv-pass-k">brought home</span>${priceChips(total)}${legendFeathers ? `<small>(${legendFeathers} feathers for the legend${completeFeathers ? `, ${completeFeathers} for the full page` : ''})</small>` : completeFeathers ? `<small>(${completeFeathers} for the full page)</small>` : ''}</div>` : '';
  return `
  <div class="tv-reveal tv-xreveal ${legendNew ? 'legend veiled' : ''}" style="--accent:${ex.palette.accent}">
    <div class="tv-reveal-scroll">
      ${legendNew ? `<p class="tv-kicker tv-x-veilonly">${esc(words.kicker)}</p>` : ''}
      <p class="tv-kicker tv-x-afteronly">Back from ${esc(withThe(ex.name))}${legendNew ? ', and my hands are still shaking...' : hero ? ', with a new page...' : '...'}</p>
      ${stage}${name}
      <div class="tv-reveal-text">${parts.join('')}${totalLine}</div>
    </div>
    <div class="tv-pass-foot tv-reveal-foot">
      ${legendNew ? '<button class="btn sun tv-x-veilonly" data-act="xreveal">Look closer</button>' : ''}
      <button class="btn secondary tv-x-afteronly" data-act="close">Back to the desk</button>
      <button class="btn tv-x-afteronly" data-act="xjournal">Open the journal</button>
    </div>
  </div>`;
}

// ───────────────────────── mount ─────────────────────────
export function mount(el, ctx) {
  const { store } = ctx;
  const root = h(`<div class="tv">
    <header class="tv-head screen-title"></header>
    <section class="tv-return-wrap"></section>
    <section class="tv-trip"></section>
    <section class="tv-xtrip-wrap"></section>
    <section class="tv-inv-wrap"></section>
    <section class="tv-chase-wrap"></section>
    <section class="tv-dest-wrap"></section>
    <section class="tv-hol-wrap"></section>
    <section class="tv-exp-wrap"></section>
    <section class="tv-obs-wrap"></section>
    <section class="tv-res-wrap"></section>
    <section class="tv-view-wrap"></section>
    <section class="tv-move-wrap"></section>
  </div>`);
  el.appendChild(root);
  const $ = sel => root.querySelector(sel);
  const keys = { head: '', ret: '', trip: '', xtrip: '', dest: '', hol: '', exp: '', res: '', inv: '', move: '', view: '', chase: '', obs: '' };
  let sheet = null, sightCount = -1, xCount = -1, returnPick = null;

  function keyTrip(s, now) {
    const t = s.trip;
    if (!t) return '';
    if (isStay(t)) {
      const st = E.tripStatus(s, now);
      const ch = E.chaseOfTrip(s);
      return `stay|${t.regionId}|${t.guide}|${st.viewId}|${st.lengthId}|${st.seen.join('.')}|${st.invites.join('.')}|${st.inviteCap}|${st.earnedNow}|${st.setupDiffers}|${s.homeList.length}|${E.seasonOf(t.regionId, now)}|${wishes[t.regionId] || ''}|${seenAllOpen}|${ch ? `${ch.found}:${!!ch.here}:${ch.accepted}` : ''}`;
    }
    return `${t.regionId}|${t.guide}|${t.ready || s.lastTick >= t.endsAt}|${t.sightings.length}|${wishes[t.regionId] || ''}`;
  }
  const seenCount = s => (!s.trip ? 0 : isStay(s.trip) ? s.trip.seen.length : s.trip.sightings.length);
  function keyDest(s) {
    return E.tripOptions(s).map(o => `${o.regionId}:${fromPrice(o)}:${o.affordable ? 1 : 0}:${o.reason}:${o.owned.length}:${o.seenAway.join('.')}:${wishes[o.regionId] || ''}`).join(',') + '|' + (s.trip ? `${s.trip.regionId}:${s.trip.ready}` : '') + '|' + (s.expedition ? s.expedition.expeditionId : '') + '|' + dayKey(s.lastTick) + '|' + JSON.stringify(s.holidays || null);
  }
  function keyXTrip(s, now, notes) {
    const x = s.expedition;
    if (!x) return notes ? `notes|${notes.expeditionId}|${notes.finishedAt}` : '';
    const t = E.expeditionStatus(s, now);
    return `${x.expeditionId}|${x.guide}|${t.ready}|${x.sightings.length}|${t.progress > 0.5}`;
  }
  function keyExp(s) {
    if (!s.homeRegion) return '';
    if (!E.expeditionsUnlocked(s)) return `locked|${s.stats.trips}`;
    const gear = ['trail_cam', 'zoom_lens', 'tripod', 'parabolic_mic'].map(id => (s.owned[id] ? 1 : 0)).join('');
    return E.expeditionOptions(s).map(o => `${o.expeditionId}:${o.reason}:${o.affordable ? 1 : 0}:${o.guideAffordable ? 1 : 0}:${o.found.length}:${o.clues}:${o.lead}:${o.pityAt}:${o.complete ? 1 : 0}:${o.trips}:${o.cost.coins}`).join(',') + '|' + gear + '|' + (s.expedition ? `${s.expedition.expeditionId}:${s.expedition.ready}` : '') + '|' + E.awayFromHome(s);
  }
  function keyRes(s) {
    return `${s.homeRegion}|` + E.reserveOptions(s).map(o => `${o.level}:${o.reason}`).join(',');
  }

  /** The unopened field notes (state.expeditionNotes), with whether that expedition had a guide (from its log line). */
  function pendingNotes() {
    const real = store.get(), n = real.expeditionNotes;
    if (!n) return null;
    const last = (real.expeditionLog || []).at(-1);
    return { ...n, guide: !!(last && last.finishedAt === n.finishedAt && last.guide) };
  }
  function render() {
    // until the field notes are opened, the desk shows the game as it was before them (no spoilers behind the sheet)
    const s = beforeNotes(store.get()), now = ctx.now(), notes = pendingNotes();
    if (!s.homeRegion) return;
    const opts = E.tripOptions(s);
    const jarOn = !s.trip && !(s.tripLog && s.tripLog.length) && opts.some(o => !o.affordable) && !opts.some(o => o.affordable);
    const cheapest = jarOn ? Math.min(...opts.map(fromPrice)) : 0;
    const kh = `${E.tripBirds(s).length}|${s.homeList.length}|${jarOn}|${cheapest}`;
    if (kh !== keys.head) { keys.head = kh; $('.tv-head').innerHTML = headHTML(s); }
    else if (jarOn) {
      const bar = $('[data-jar]'), n = $('[data-jar-n]');
      if (bar) bar.style.width = Math.min(100, s.coins / cheapest * 100).toFixed(1) + '%';
      if (n) n.textContent = fmtNum(s.coins);
    }
    if (returnPick && !(s.tripReturn && s.tripReturn.choices.includes(returnPick))) returnPick = null;
    const kret = `${JSON.stringify(s.tripReturn || null)}|${s.inviteHalves || 0}|${returnPick || ''}|${s.porch.feeder.itemId}|${Object.keys(s.owned || {}).length}`;
    if (kret !== keys.ret) { keys.ret = kret; $('.tv-return-wrap').innerHTML = returnHTML(s, returnPick); }
    const kt = keyTrip(s, now);
    if (kt !== keys.trip) {
      keys.trip = kt;
      const n = seenCount(s), from = sightCount < 0 ? Infinity : sightCount;
      $('.tv-trip').innerHTML = isStay(s.trip) ? stayHTML(s, now, from) : tripHTML(s, now, from);
      sightCount = n;
    } else if (s.trip) {
      const t = E.tripStatus(s, now);
      const left = $('[data-left]');
      if (left) left.textContent = fmtDuration(t.remainingMs);
      const bar = $('.tv-trip .tv-route i'), plane = $('.tv-trip .tv-plane');
      if (bar) bar.style.width = (t.progress * 100).toFixed(1) + '%';
      if (plane) plane.style.left = (t.progress * 100).toFixed(1) + '%';
      const nx = $('[data-next]'), nn = nextNoteMs(s, now);
      if (nx && nn != null) nx.textContent = shortTime(Math.max(60000, nn));
    }
    const kx = keyXTrip(s, now, notes);
    if (kx !== keys.xtrip) {
      keys.xtrip = kx;
      $('.tv-xtrip-wrap').innerHTML = expTripHTML(s, now, xCount < 0 ? Infinity : xCount, notes);
      xCount = s.expedition ? s.expedition.sightings.length : 0;
    } else if (s.expedition) {
      const t = E.expeditionStatus(s, now);
      const left = $('[data-xleft]');
      if (left) left.textContent = fmtDuration(t.remainingMs);
      const bar = $('.tv-xtrip-wrap .tv-route i'), plane = $('.tv-xtrip-wrap .tv-plane');
      if (bar) bar.style.width = (t.progress * 100).toFixed(1) + '%';
      if (plane) plane.style.left = (t.progress * 100).toFixed(1) + '%';
    }
    const inv = E.awayFromHome(s) ? [] : E.inviteInfo(s, now);
    const ki = inv.map(x => `${x.speciesId}:${x.lured}:${Math.round((x.everyMs || 0) / 600000)}`).join(',');
    if (ki !== keys.inv) { keys.inv = ki; $('.tv-inv-wrap').innerHTML = invitesHTML(s, now); }
    const st = E.chaseStatus(s, now);
    const kc = st.reports.map(r => `${r.id}:${r.reason}:${Math.round(r.remainingMs / 36e5)}:${r.lengths.map(l => `${l.affordable}${l.tip.affordable}${l.dark}`).join('')}`).join(',') + '|' + st.unlocked;
    if (kc !== keys.chase) { keys.chase = kc; $('.tv-chase-wrap').innerHTML = reportsHTML(s, now); }
    const ob = E.observatoryInfo(s);
    const kob = `${ob.unlocked}|${ob.level}|${ob.next ? ob.next.affordable : ''}|${st.reports.length}|${st.quiet}|${st.farCount}|${st.reachable}`;
    if (kob !== keys.obs) { keys.obs = kob; $('.tv-obs-wrap').innerHTML = observatoryHTML(s, now); }
    const kd = keyDest(s);
    if (kd !== keys.dest) { keys.dest = kd; $('.tv-dest-wrap').innerHTML = destHTML(s); }
    const kho = `${s.homeRegion}|${dayKey(now)}|${JSON.stringify(s.holidays || null)}`;
    if (kho !== keys.hol) { keys.hol = kho; $('.tv-hol-wrap').innerHTML = holidaysHTML(s, now); }
    const ke = keyExp(s);
    if (ke !== keys.exp) { keys.exp = ke; $('.tv-exp-wrap').innerHTML = expSectionHTML(s); }
    const kr = keyRes(s);
    if (kr !== keys.res) { keys.res = kr; $('.tv-res-wrap').innerHTML = reservesHTML(s); }
    const km = `${s.homeRegion}|${s.trip?.ready}|` + E.moveOptions(s).map(o => `${o.regionId}:${o.price.coins}:${o.reason}`).join(',');
    if (km !== keys.move) { keys.move = km; $('.tv-move-wrap').innerHTML = movesHTML(s); }
    const season = s.homeRegion ? E.seasonOf(s.homeRegion, ctx.now()) : null;
    const kv = `${s.homeRegion}|${E.homeViewOf(s)}|${season}|${isStay(s.trip)}`;
    if (kv !== keys.view) { keys.view = kv; $('.tv-view-wrap').innerHTML = viewPanelHTML(s, season); }
  }

  /** The booking sheet for a stay: length, view, home setup, guide (v14). */
  function openBooking(regionId) {
    const first = E.tripOptions(store.get()).find(x => x.regionId === regionId);
    if (!first) return;
    const pick = { len: (first.lengths.find(l => l.id === '1d' && l.affordable) || first.lengths.find(l => l.affordable) || first.lengths[0]).id, view: regionId, guide: false, home: false };
    const season = E.seasonOf(regionId, ctx.now());
    sheet = openSheet('', { center: true, label: 'Boarding pass', onClose: () => { sheet = null; } });
    sheet.el.classList.add('tv-sheet');
    const s2 = sheet;
    const draw = () => {
      const o = E.tripOptions(store.get()).find(x => x.regionId === regionId);
      if (!o) { s2.close(); return; }
      s2.el.innerHTML = stayPassHTML(store.get(), o, pick, season);
    };
    draw();
    const refocus = sel => s2.el.querySelector(sel)?.focus({ preventScroll: true });
    s2.el.addEventListener('click', e => {
      const len = e.target.closest('[data-len]');
      if (len) { pick.len = len.dataset.len; draw(); refocus(`[data-len="${pick.len}"]`); return; }
      const vw = e.target.closest('[data-view]');
      if (vw) { pick.view = vw.dataset.view; draw(); refocus(`[data-view="${pick.view}"]`); return; }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'guide') { pick.guide = !pick.guide; draw(); refocus('[data-act="guide"]'); }
      else if (act === 'homesetup') { pick.home = !pick.home; draw(); refocus('[data-act="homesetup"]'); }
      else if (act === 'cancel') s2.close();
      else if (act === 'board') {
        const res = store.dispatch('startTrip', { regionId, lengthId: pick.len, viewId: pick.view, guide: pick.guide, setup: pick.home ? 'home' : 'bare' });
        if (!res.ok) {
          if (res.error === 'cannot_afford') ctx.toast(`Not quite enough for that ticket yet.`);
          else if (res.error === 'trip_in_progress') ctx.toast('You are already on a trip.');
          else if (res.error === 'expedition_in_progress') ctx.toast('You are away on an expedition. One journey at a time!');
          else ctx.toast('The ticket desk is closed. Try again?');
          return;
        }
        s2.el.querySelector('.tv-pass').appendChild(h(`<span class="stamp tv-stamp">Bon voyage</span>`));
        s2.el.querySelectorAll('button').forEach(b => { b.disabled = true; });
        sightCount = 0;
        render();
        el.scrollTop = 0;   // the stay and its countdown are at the top
        // the porch is there now: go and see it
        setTimeout(() => { if (s2.el.isConnected) s2.close(); if (alive) ctx.go('porch'); }, 1100);
      }
    });
  }

  /** v15: the chase pass for a rare bird report: 3 hours or a day, a tip-off, your porch things. */
  function openChase(reportId) {
    const row0 = E.chaseStatus(store.get(), ctx.now()).reports.find(r => r.id === reportId);
    if (!row0) return;
    const pick = { len: (row0.lengths.find(l => l.id === '1d' && l.affordable) || row0.lengths.find(l => l.affordable && !l.dark) || row0.lengths.find(l => !l.dark) || row0.lengths[0]).id, tip: false, home: false };
    sheet = openSheet('', { center: true, label: 'Rare bird chase', onClose: () => { sheet = null; } });
    sheet.el.classList.add('tv-sheet');
    const s2 = sheet;
    const draw = () => {
      const row = E.chaseStatus(store.get(), ctx.now()).reports.find(r => r.id === reportId);
      if (!row) { s2.close(); return; }
      s2.el.innerHTML = chasePassHTML(store.get(), row, pick);
    };
    draw();
    const refocus = sel => s2.el.querySelector(sel)?.focus({ preventScroll: true });
    s2.el.addEventListener('click', e => {
      const len = e.target.closest('[data-len]');
      if (len) { pick.len = len.dataset.len; draw(); refocus(`[data-len="${pick.len}"]`); return; }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'tip') { pick.tip = !pick.tip; draw(); refocus('[data-act="tip"]'); }
      else if (act === 'homesetup') { pick.home = !pick.home; draw(); refocus('[data-act="homesetup"]'); }
      else if (act === 'cancel') s2.close();
      else if (act === 'chasego') {
        const res = store.dispatch('startChase', { reportId, lengthId: pick.len, tip: pick.tip, setup: pick.home ? 'home' : 'bare' });
        if (!res.ok) {
          if (res.error === 'cannot_afford') ctx.toast('Not quite enough for that trip yet.');
          else if (res.error === 'trip_in_progress') ctx.toast('You are already on a trip.');
          else if (res.error === 'expedition_in_progress') ctx.toast('You are away on an expedition. One journey at a time!');
          else if (res.error === 'unknown_report') { ctx.toast('Too late: the bird has moved on.'); s2.close(); }
          else if (res.error === 'dark') ctx.toast('It is dark there now: three hours would be over before first light. Try a day.');
          else ctx.toast('That did not go through. Try again?');
          return;
        }
        s2.el.querySelector('.tv-pass').appendChild(h(`<span class="stamp tv-stamp">Off we go</span>`));
        s2.el.querySelectorAll('button').forEach(b => { b.disabled = true; });
        sightCount = 0;
        render();
        el.scrollTop = 0;
        setTimeout(() => { if (s2.el.isConnected) s2.close(); if (alive) ctx.go('porch'); }, 1100);
      }
    });
  }
  function openObservatory() {
    const html = observatorySheetHTML(store.get());
    if (!html) return;
    sheet = openSheet(html, { center: true, label: 'Bird Observatory', onClose: () => { sheet = null; } });
    sheet.el.classList.add('tv-sheet');
    const s2 = sheet;
    s2.el.addEventListener('click', e => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'cancel') s2.close();
      else if (act === 'obsgo') {
        const res = store.dispatch('sponsorObservatory', {});
        if (!res.ok) {
          s2.el.querySelector('.tv-spon-have').textContent = res.error === 'cannot_afford' ? 'Not quite enough saved up for that yet.' : 'That did not go through. Try again?';
          return;
        }
        s2.el.querySelector('.tv-spon').appendChild(h(`<span class="stamp tv-stamp">Level ${res.level}!</span>`));
        s2.el.querySelectorAll('button').forEach(b => { b.disabled = true; });
        setTimeout(() => { if (s2.el.isConnected) s2.close(); }, 1100);
        render();
      }
    });
  }

  /** "Go home": what is kept and what is dropped, then home. */
  function openGoHome() {
    const t = E.tripStatus(store.get(), ctx.now());
    if (!t || !t.stay) return;
    sheet = openSheet(goHomeHTML(store.get(), t), { center: true, label: 'Go home', onClose: () => { sheet = null; } });
    sheet.el.classList.add('tv-sheet');
    const s2 = sheet;
    s2.el.addEventListener('click', e => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'cancel') s2.close();
      else if (act === 'gohome-yes') {
        const res = store.dispatch('goHome', {});
        if (!res.ok) { s2.close(); if (res.error === 'no_stay') ctx.toast('You are home already.'); return; }
        s2.close();
        sightCount = -1;
        render();
        try { el.scrollTo({ top: 0, behavior: glide() }); } catch { el.scrollTop = 0; }
        openHomeAgain(res);
      }
    });
  }
  function openHomeAgain(res) {
    sheet = openSheet(homeAgainHTML(store.get(), res), { center: true, label: 'Home again', onClose: () => { sheet = null; } });
    sheet.el.classList.add('tv-sheet');
    const s2 = sheet;
    s2.el.addEventListener('click', e => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'cancel') s2.close();
      else if (act === 'porch') { s2.close(); ctx.go('porch'); }
    });
  }

  function openSponsor(regionId) {
    const o = E.reserveOptions(store.get()).find(x => x.regionId === regionId);
    if (!o || !o.price) return;
    sheet = openSheet(sponsorHTML(store.get(), o), { center: true, onClose: () => { sheet = null; } });
    sheet.el.classList.add('tv-sheet');
    const s2 = sheet;
    s2.el.addEventListener('click', e => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'cancel') s2.close();
      else if (act === 'sponsor') {
        const res = store.dispatch('sponsorReserve', { regionId });
        if (!res.ok) {
          s2.el.querySelector('.tv-spon-have').textContent = res.error === 'cannot_afford' ? 'Not quite enough saved up for that yet.' : 'That did not go through. Try again?';
          return;
        }
        s2.el.querySelector('.tv-spon').appendChild(h(`<span class="stamp tv-stamp">Level ${res.level}!</span>`));
        s2.el.querySelectorAll('button').forEach(b => { b.disabled = true; });
        setTimeout(() => { if (s2.el.isConnected) s2.close(); }, 1100);
        render();
      }
    });
  }

  function openMove(regionId) {
    const o = E.moveOptions(store.get()).find(x => x.regionId === regionId);
    if (!o) return;
    let viewId = regionId;   // the new region's classic view unless another is picked
    const season = E.seasonOf(regionId, ctx.now());
    sheet = openSheet(moveSheetHTML(store.get(), o, viewId, season), { center: true, label: 'Move house', onClose: () => { sheet = null; } });
    sheet.el.classList.add('tv-sheet');
    const s2 = sheet;
    s2.el.addEventListener('click', e => {
      const pick = e.target.closest('[data-view]');
      if (pick && !pick.closest('[disabled]')) {
        viewId = pick.dataset.view;
        s2.el.querySelector('.tv-move-views').innerHTML = viewPickerHTML(regionId, viewId, { season, label: 'The view from the new porch' });
        s2.el.querySelector(`.tv-move-views [data-view="${viewId}"]`)?.focus();
        return;
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'cancel') s2.close();
      else if (act === 'move') {
        const res = store.dispatch('moveHome', { regionId, viewId });
        if (!res.ok) {
          s2.el.querySelector('.tv-spon-have').textContent = res.error === 'cannot_afford' ? 'Not quite enough saved up for the move yet.'
            : res.error === 'trip_there' ? 'You are visiting there right now. Come home from the trip first.'
            : res.error === 'away' ? 'You are away right now. You can move once you are home.' : 'The movers did not turn up. Try again?';
          return;
        }
        s2.el.querySelector('.tv-spon').appendChild(h(`<span class="stamp tv-stamp">Home sweet home</span>`));
        s2.el.querySelectorAll('button').forEach(b => { b.disabled = true; });
        setTimeout(() => { if (s2.el.isConnected) { s2.close(); ctx.go('porch'); } }, 1300);   // the card is gone: I went somewhere else
      }
    });
  }

  function finish() {
    const st = store.get();
    const t = E.tripStatus(st, ctx.now());
    if (!t) return;
    if (!t.ready) { ctx.toast('Not back yet. Almost!'); return; }
    const choices = t.newSightings;
    if (choices.length > 1) { openChooser(t.regionId, choices); return; }
    unpack(choices[0] || null);
  }

  /** More than one new bird was spotted: the player picks who gets the seat in the suitcase. */
  function openChooser(regionId, choices) {
    const want = wishes[regionId];
    let pick = choices.includes(want) ? want : null;
    const r = REGION[regionId];
    const draw = () => {
      const s = store.get();
      sheet.el.innerHTML = `
      <div class="tv-choose" style="--accent:${r.palette.accent}">
        <p class="tv-kicker">Back from the ${esc(r.name)}</p>
        <h2>Who comes home with you?</h2>
        <p class="note">Room for one invitation. Rarer birds are slower to accept.</p>
        <div class="tv-choices">
          ${choices.map(id => choiceHTML(s, id, { picked: pick === id, wanted: id === want })).join('')}
        </div>
        <div class="tv-pass-foot">
          <button class="btn secondary" data-act="cancel">Later</button>
          <button class="btn berry" data-act="take" ${pick ? '' : 'disabled'}>${pick ? `Bring this one home` : 'Pick a bird'}</button>
        </div>
      </div>`;
    };
    sheet = openSheet('', { center: true, onClose: () => { sheet = null; } });
    sheet.el.classList.add('tv-sheet');
    draw();
    const s2 = sheet;
    s2.el.addEventListener('click', e => {
      const p = e.target.closest('[data-pick]');
      if (p) { pick = p.dataset.pick; draw(); return; }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'cancel') s2.close();
      else if (act === 'take' && pick) { s2.close(); unpack(pick); }
    });
  }

  function unpack(speciesId) {
    const regionBefore = store.get().trip && store.get().trip.regionId;
    const want = regionBefore ? wishes[regionBefore] : null;
    const res = store.dispatch('finishTrip', speciesId ? { speciesId } : {});
    if (!res.ok) {
      if (res.error === 'trip_not_finished') ctx.toast('Not back yet. Almost!');
      return;
    }
    sightCount = -1;
    if (want && res.speciesId === want) { delete wishes[res.regionId]; saveWishes(); }
    render();
    sheet = openSheet(revealHTML(store.get(), res, want), { center: true, modal: true, onClose: () => { sheet = null; } });
    sheet.el.classList.add('tv-sheet', 'tv-reveal-sheet');
    sheet.el.addEventListener('click', e => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'close') sheet.close();
      else if (act === 'porch') { sheet.close(); ctx.go('porch'); }
    });
  }

  function openExpBooking(expeditionId) {
    let guide = false;
    sheet = openSheet('', { center: true, label: 'Expedition permit', onClose: () => { sheet = null; } });
    sheet.el.classList.add('tv-sheet');
    const s2 = sheet;
    const draw = () => {
      const o = E.expeditionOptions(store.get()).find(x => x.expeditionId === expeditionId);
      if (!o) { s2.close(); return; }
      s2.el.innerHTML = expPermitHTML(store.get(), o, guide);
    };
    draw();
    s2.el.addEventListener('click', e => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'guide') { guide = !guide; draw(); }
      else if (act === 'cancel') s2.close();
      else if (act === 'xboard') {
        const res = store.dispatch('startExpedition', { expeditionId, guide });
        if (!res.ok) {
          if (res.error === 'cannot_afford') ctx.toast('Not quite enough saved up for this expedition yet.');
          else if (res.error === 'trip_in_progress') ctx.toast('Come back from your trip first: one journey at a time.');
          else if (res.error === 'expedition_in_progress') ctx.toast('You are already out on an expedition.');
          else if (res.error === 'notes_unopened') ctx.toast('Open the field notes from the last expedition first.');
          else if (res.error === 'expeditions_locked') ctx.toast(`Expeditions open after ${res.need || XT.unlockTrips} trips.`);
          else ctx.toast('The permit office is closed. Try again?');
          return;
        }
        s2.el.querySelector('.tv-pass').appendChild(h(`<span class="stamp tv-stamp">Bon voyage</span>`));
        s2.el.querySelectorAll('button').forEach(b => { b.disabled = true; });
        xCount = 0;
        setTimeout(() => { if (s2.el.isConnected) s2.close(); }, 1000);
        render();
        try { el.scrollTo({ top: 0, behavior: glide() }); } catch { el.scrollTop = 0; }
      }
    });
  }

  function finishExp() {
    const st = store.get();
    const t = E.expeditionStatus(st, ctx.now());
    if (!t) { if (st.expeditionNotes) openNotes(); return; }
    if (!t.ready) { ctx.toast('Not back yet. Almost!'); return; }
    const res = store.dispatch('finishExpedition', {});
    if (!res.ok) {
      if (res.error === 'expedition_not_finished') ctx.toast('Not back yet. Almost!');
      return;
    }
    xCount = -1;
    render();
    openNotes();
  }

  /**
   * The field notes: built from state.expeditionNotes, which finishExpedition keeps in the save until they are opened,
   * so an app kill with the notes up (or the legend still in the dark) brings them back on the next visit. They count
   * as opened (seenExpeditionNotes) when the sheet is closed, or as the stamp lands after "Look closer"; until then the
   * top bar, the badges and the rest of the game show the game as it was before them (see beforeNotes).
   */
  let notesSheet = null;
  function openNotes() {
    const real = store.get(), n = real.expeditionNotes;
    if (!n || (notesSheet && notesSheet.el.isConnected)) return;
    const ex = EXPEDITION_BY_ID[n.expeditionId];
    if (!ex) { store.dispatch('seenExpeditionNotes', {}); return; }
    const legendNew = n.newFinds.includes(ex.legend);
    const focus = legendNew ? ex.legend : n.newFinds[0] || (n.clueGained ? ex.legend : null);
    let revealed = !legendNew, seen = false, timer = 0;
    const markSeen = () => {
      clearTimeout(timer);
      if (seen) return;
      seen = true;
      const cur = store.get().expeditionNotes;
      if (cur && cur.finishedAt === n.finishedAt && cur.expeditionId === n.expeditionId) store.dispatch('seenExpeditionNotes', {});
    };
    if (sheet && sheet.el.isConnected) sheet.close();
    // closed while the legend is still in the dark (the back button): nothing is spent, the notes wait for the next visit
    const s2 = sheet = notesSheet = openSheet(expResultHTML(real, n, { clues: n.prevClues }), { center: true, modal: true,
      onClose: () => { if (sheet === s2) sheet = null; if (notesSheet === s2) notesSheet = null; if (revealed) markSeen(); else clearTimeout(timer); } });
    s2.el.classList.add('tv-sheet', 'tv-reveal-sheet', 'tv-xreveal-sheet');
    const veil = s2.el.querySelector('.tv-xreveal.veiled');
    if (veil) s2.el.classList.add('veiled', 'tv-xlegend-sheet');
    const reveal = () => {
      if (revealed || !veil) return;
      revealed = true;
      const stage = veil.querySelector('.tv-xstage'), sc = veil.querySelector('.tv-reveal-scroll');
      const was = stage ? stage.getBoundingClientRect().top : 0;   // in the dark the owl sits in the middle of the sheet
      veil.classList.remove('veiled'); veil.classList.add('unveiled');
      s2.el.classList.remove('veiled');
      if (stage) for (const a of ['role', 'tabindex', 'aria-label', 'data-act']) stage.removeAttribute(a);
      if (sc) sc.scrollTop = 0;
      // lit, the notes start at the top: the owl glides up there as the lamp warms, rather than jumping
      const dy = stage ? was - stage.getBoundingClientRect().top : 0;
      if (sc && dy > 2 && sc.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        sc.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.3,0,.2,1)' });
      }
      veil.querySelector('[data-act="xjournal"]')?.focus({ preventScroll: true });
      timer = setTimeout(markSeen, 1150);   // the top bar and the badges catch up as the stamp lands
    };
    s2.el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.tv-xreveal.veiled [data-act="xreveal"]')) { e.preventDefault(); reveal(); } });
    s2.el.addEventListener('click', e => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'xreveal') reveal();
      else if (act === 'close') s2.close();
      else if (act === 'xjournal') { s2.close(); ctx.go('journal', { view: 'exp', expBird: focus || undefined }); }
    });
  }
  /** Open the field notes once nothing else is on screen (the away recap first). */
  let alive = true;
  function openNotesWhenCalm(tries = 0) {
    setTimeout(() => {
      if (!alive || !store.get().expeditionNotes || (notesSheet && notesSheet.el.isConnected)) return;
      const ov = document.getElementById('overlay');
      if ((ov && ov.children.length) || store.get().away) { if (tries < 120) openNotesWhenCalm(tries + 1); return; }
      openNotes();
    }, tries ? 500 : 450);
  }

  root.addEventListener('click', e => {
    const book = e.target.closest('[data-book]');
    if (book) { openBooking(book.dataset.book); return; }
    const chase = e.target.closest('[data-chase]');
    if (chase) { openChase(chase.dataset.chase); return; }
    if (e.target.closest('[data-act="observatory"]')) { openObservatory(); return; }
    // ── a stay (v14) ──
    const invite = e.target.closest('[data-invite]');
    if (invite) {
      const id = invite.dataset.invite, on = store.get().trip?.invites?.includes(id);
      const res = store.dispatch(on ? 'uninviteHome' : 'inviteHome', { speciesId: id });
      if (!res.ok) {
        if (res.error === 'no_invites_left') ctx.toast('No invites left on this stay. Take one back to invite another bird.');
        else if (res.error === 'already_home') ctx.toast(`The ${bName(id)} is on your list already.`);
        else ctx.toast('That did not work. Try again?');
      }
      root.querySelector(`[data-invite="${id}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (e.target.closest('[data-act="gohome"]')) { openGoHome(); return; }
    if (e.target.closest('[data-act="seenmore"]')) {
      seenAllOpen = !seenAllOpen;
      render();
      root.querySelector('[data-act="seenmore"]')?.focus({ preventScroll: true });
      return;
    }
    if (e.target.closest('[data-act="usehome"]')) {
      const res = store.dispatch('useHomeSetup', {});
      if (res.ok) ctx.toast('Your home setup is out on the porch here.');
      else if (res.error !== 'same_setup') ctx.toast('That did not work. Try again?');
      return;
    }
    const svw = e.target.closest('.tv-stay-view [data-view]');
    if (svw) {
      const res = store.dispatch('setView', { viewId: svw.dataset.view });
      if (res.ok) ctx.toast(`The porch here now looks out on the ${((VIEW_BY_ID[svw.dataset.view] || {}).name || 'view').toLowerCase()}.`);
      else if (res.error !== 'same_view') ctx.toast('The view would not change. Try again?');
      root.querySelector(`.tv-stay-view [data-view="${svw.dataset.view}"]`)?.focus({ preventScroll: true });
      return;
    }
    // ── who comes home after a stay ──
    const rp = e.target.closest('.tv-return [data-pick]');
    if (rp) { returnPick = returnPick === rp.dataset.pick ? null : rp.dataset.pick; render(); root.querySelector(`.tv-return [data-pick="${rp.dataset.pick}"]`)?.focus({ preventScroll: true }); return; }
    if (e.target.closest('[data-act="takebird"]') && returnPick) {
      const id = returnPick;
      const res = store.dispatch('pickTripBird', { speciesId: id });
      returnPick = null;
      if (res.ok) ctx.toast(`Invited home: the ${bName(id)}. It still has to find your porch.`);
      else ctx.toast('That did not work. Try again?');
      render();
      return;
    }
    if (e.target.closest('[data-act="keepinvite"]')) {
      const res = store.dispatch('keepTripInvites', {});
      returnPick = null;
      if (res.ok) ctx.toast(res.invitesLeft === 1 ? 'Kept: the invite waits for your next trip.' : `Kept: ${res.invitesLeft} invites wait for your next trip.`);
      render();
      return;
    }
    if (e.target.closest('[data-act="finish"]')) { finish(); return; }
    const xbook = e.target.closest('[data-xbook]');
    if (xbook) { openExpBooking(xbook.dataset.xbook); return; }
    if (e.target.closest('[data-act="xfinish"]')) { finishExp(); return; }
    if (e.target.closest('[data-act="xnotes"]')) { openNotes(); return; }
    const xbird = e.target.closest('[data-xbird]');
    if (xbird) { ctx.go('journal', { view: 'exp', expBird: xbird.dataset.xbird }); return; }
    const go = e.target.closest('[data-go]');
    if (go) { ctx.go(go.dataset.go); return; }
    const want = e.target.closest('[data-want]');
    if (want) {
      const [rid, sid] = want.dataset.want.split('|');
      if (wishes[rid] === sid) delete wishes[rid]; else wishes[rid] = sid;
      saveWishes();
      render();
      const card = root.querySelector(`[data-want="${rid}|${sid}"]`)?.closest('.tv-dest');
      if (card) { card.classList.remove('wiggle'); void card.offsetWidth; card.classList.add('wiggle'); }
      return;
    }
    const sp = e.target.closest('[data-sponsor]');
    if (sp) openSponsor(sp.dataset.sponsor);
    const mv = e.target.closest('[data-move]');
    if (mv) openMove(mv.dataset.move);
    const vw = e.target.closest('.tv-view [data-view]');
    if (vw) {
      const res = store.dispatch('setView', { viewId: vw.dataset.view });
      if (res.ok) ctx.toast(`The porch now looks out on the ${(VIEW_BY_ID[vw.dataset.view] || {}).name.toLowerCase()}.`);
      else if (res.error !== 'same_view') ctx.toast('The view would not change. Try again?');
      root.querySelector(`.tv-view [data-view="${vw.dataset.view}"]`)?.focus();
    }
  });
  root.addEventListener('toggle', e => {
    if (e.target.matches('.tv-move')) moveOpen = e.target.open;
    else if (e.target.matches('.tv-view')) viewOpen = e.target.open;
    else if (e.target.matches('.tv-obs')) setObservatoryOpen(e.target.open);
    else if (e.target.matches('.tv-res')) reservesOpen = e.target.open;
    if (e.target.matches('.tv-donebox')) doneOpen = e.target.open;
    if (e.target.matches('.tv-x-kit')) kitOpen = e.target.open;
  }, true);

  render();
  const unsub = store.subscribe(render);
  // field notes waiting (the app was closed with them up, or the legend still in the dark): they open again here. Asked
  // for from a note or the away recap ("Open the field notes"), an expedition that is over opens its notes too.
  if (store.get().expeditionNotes) openNotesWhenCalm();
  else if (ctx.params && ctx.params.notes && store.get().expedition) setTimeout(() => { if (alive && E.expeditionStatus(store.get(), ctx.now())?.ready) finishExp(); }, 350);
  return () => {
    alive = false;
    unsub();
    if (sheet && sheet.el.isConnected) sheet.close();
  };
}
