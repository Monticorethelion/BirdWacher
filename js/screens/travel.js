// Travel screen: the travel desk (open destinations with a featured/wanted bird and exact bring-home odds,
// filled pages folded away), the boarding pass, the trip postcard with live suitcase odds, the bring-home
// reveal, and the habitat reserves. Owned by the travel part.
import * as E from '../engine.js';
import { REGIONS, BIRDS, BIRDS_BY_REGION, BIRD_BY_ID } from '../data/birds.js';
import { ITEM_BY_ID } from '../data/items.js';
import { birdSVG, signaturePose } from '../art/bird.js';
import { itemSVG } from '../art/items.js';
import { backdropSVG } from '../art/scenery.js';
import { ICONS } from '../art/icons.js';
import { h, esc, openSheet, fmtNum, fmtDuration, hash01 } from '../ui.js';

// ───────────────────────── shared bits ─────────────────────────
const IMG = new Map();
/** A region's scenery (no porch) as a cached image URL, cheap to show many times. */
export function postcardImage(regionId) {
  if (IMG.has(regionId)) return IMG.get(regionId);
  const svg = backdropSVG(regionId, { timeOfDay: 'day', porch: false });
  let url;
  try { url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); }
  catch { url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }
  IMG.set(regionId, url);
  return url;
}

const REGION = Object.fromEntries(REGIONS.map(r => [r.id, r]));
const bName = id => (BIRD_BY_ID[id] ? BIRD_BY_ID[id].name : id);
const iName = id => (ITEM_BY_ID[id] ? ITEM_BY_ID[id].name : id);
const TAPES = ['', 'pink', 'mint', 'blue'];
const CUR = [['coins', 'coin'], ['trinkets', 'trinket'], ['feathers', 'feather']];
const tilt = (key, amp = 1.6) => ((hash01(key) - 0.5) * 2 * amp).toFixed(2);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function priceChips(price) {
  return CUR.filter(([k]) => price && price[k]).map(([k, icon]) => `<span class="chip tv-chip">${ICONS[icon]}<b>${fmtNum(price[k])}</b><span class="sr-only"> ${price[k] === 1 ? icon : k}</span></span>`).join('');
}
function shortTime(ms) {
  const m = Math.round(ms / 60000), hh = Math.floor(m / 60), mm = m % 60;
  return hh ? (mm ? `${hh}h ${mm}m` : `${hh}h`) : `${mm}m`;
}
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
const anA = w => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;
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

// ───────────────────────── spotting odds ─────────────────────────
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
  const key = `${regionId}|${guide ? 1 : 0}|${missing.map(b => b.id).join(',')}|${[...observed].sort().join(',')}`;
  if (ODDS.has(key)) return ODDS.get(key);
  const W = T.tripPickWeight || [10, 7, 4, 2.5, 1.5];
  const boost = (T.guide && T.guide.rareBoost) || 2;
  const n = Math.min(T.tripSightings || 4, birds.length);
  const w = b => W[b.rarity - 1] * (guide && b.rarity >= 3 ? boost : 1);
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
const WISH_KEY = 'pb-travel-wanted';
let wishes = {};
try { wishes = JSON.parse(localStorage.getItem(WISH_KEY) || '{}') || {}; } catch { wishes = {}; }
function saveWishes() { try { localStorage.setItem(WISH_KEY, JSON.stringify(wishes)); } catch {} }
const seenAway = (state, id) => !!(state.journal && state.journal[id] && state.journal[id].seenAway);
/** The bird a destination card features: your wanted one, else the best one you have already spotted there, else its rarest. */
function featured(state, o) {
  const birds = (BIRDS_BY_REGION[o.regionId] || []).filter(b => o.missing.includes(b.id));
  if (!birds.length) return null;
  const want = wishes[o.regionId];
  if (want && o.missing.includes(want)) return { b: BIRD_BY_ID[want], wanted: true };
  // Spotted-but-not-home birds first (the rarest of them), else the bird likeliest to come home next.
  const seen = birds.filter(b => seenAway(state, b.id));
  if (seen.length) return { b: seen.reduce((m, b) => (!m || b.rarity > m.rarity ? b : m), null), wanted: false };
  const odds = bringHomeOdds(state, o.regionId, false) || {};
  return { b: birds.reduce((m, b) => (!m || (odds[b.id] || 0) > (odds[m.id] || 0) ? b : m), null), wanted: false, likeliest: true };
}

// ───────────────────────── badge ─────────────────────────
export function badge(state) {
  return state && state.trip && (state.trip.ready || state.lastTick >= state.trip.endsAt) ? '!' : '';
}

// ───────────────────────── sections ─────────────────────────
function headHTML(state) {
  const home = state.homeRegion;
  const homeCount = (BIRDS_BY_REGION[home] || []).length;
  const brought = Math.max(0, state.homeList.length - homeCount);
  const total = BIRDS.length - homeCount;
  // Before the first trip, show the savings jar for the cheapest ticket so the wait has a visible goal.
  let jar = '';
  if (!state.trip && !(state.tripLog && state.tripLog.length)) {
    const cheapest = E.tripOptions(state).reduce((m, o) => (!m || o.cost < m.cost ? o : m), null);
    if (cheapest && state.coins < cheapest.cost) {
      const p = Math.min(100, state.coins / cheapest.cost * 100);
      jar = `
    <div class="tv-jar paper tilt-r">
      <i class="tape mint"></i>
      <p class="label">Saving for a first ticket</p>
      <div class="tv-tally"><span class="tv-bar sun"><i data-jar style="width:${p.toFixed(1)}%"></i></span><b>${ICONS.coin}<span data-jar-n>${fmtNum(state.coins)}</span> / ${fmtNum(cheapest.cost)}</b></div>
      <p class="tv-jar-note">Nearest: ${esc(cheapest.region.name)}. Porch gifts and the channel fill the jar in a few hours.</p>
    </div>`;
    }
  }
  return `
    <h1>Travel desk</h1>
    <p class="tv-rule">Spot birds abroad, <b>invite one home</b>, then lure it to your porch.</p>
    <div class="tv-tally">
      <span class="label">Brought home</span>
      <span class="tv-bar"><i style="width:${(brought / total * 100).toFixed(1)}%"></i></span>
      <b>${brought} / ${total}</b>
    </div>${jar}`;
}

/** Standing invitations: trip birds that still have to find the porch. The porch setup is what brings them. */
function invitesHTML(state, now) {
  const rows = E.inviteInfo(state, now);
  if (!rows.length) return '';
  const max = (T.invite && T.invite.max) || 2;
  const full = rows.length >= max;
  return `
  <div class="tv-inv paper">
    <i class="tape pink"></i>
    <p class="label">Invited home <span class="note">${rows.length}/${max}</span></p>
    ${rows.map(x => {
      const n = x.needs, b = BIRD_BY_ID[x.speciesId];
      let how;
      if (x.lured) how = `Tempted! Expect it about every <b>${shortTime(x.everyMs)}</b>${b.rarity >= 4 ? ' (rare: be patient)' : ''}.`;
      else {
        const fav = n.foods.find(f => f.feederOwned) || n.foods[0];
        const like = n.likes.find(l => l.owned) || n.likes[0];
        const food = fav ? `${esc(iName(fav.seedId).toLowerCase())}${fav.feederOwned || fav.seedId === 'mixed_seed' ? '' : ` (in a ${esc(iName(fav.feeders[0]).toLowerCase())})`}` : '';
        how = `Not tempted yet. Put out ${food}${like ? ` or ${like.owned ? 'your' : 'a'} ${esc(iName(like.itemId).toLowerCase())}` : ''}.`;
      }
      return `<div class="tv-inv-row ${x.lured ? 'lured' : ''}"><span class="sticker">${bird(x.speciesId, 44)}</span><span><b>${esc(b.name)}</b>${rarityDots(b.rarity)}<br><small>${how}</small></span></div>`;
    }).join('')}
    ${full ? `<p class="tv-inv-full">Your guests need to visit before the next trip.</p>` : ''}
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

function hookHTML(state, o) {
  const f = featured(state, o);
  if (!f) return '';
  const b = f.b, seen = seenAway(state, b.id);
  const plain = bringHomeOdds(state, o.regionId, false) || {};
  const guided = bringHomeOdds(state, o.regionId, true) || {};
  const kicker = f.wanted ? 'Your wanted bird' : seen ? 'Spotted here, not home yet' : f.likeliest ? 'Likeliest to be spotted' : 'Still out there';
  const who = seen ? esc(b.name) : `${anA(RARITY[b.rarity])} ${{ s: 'little', m: 'mid-sized', l: 'big' }[b.size] || ''} bird`;
  const gBetter = Math.round((guided[b.id] || 0) * 100) > Math.round((plain[b.id] || 0) * 100);
  return `
  <div class="tv-hook ${f.wanted ? 'wanted' : ''}">
    <span class="tv-hook-art ${seen ? 'seen' : 'sil'}">${bird(b.id, 66, seen ? undefined : 'perch')}${seen ? '' : '<i>?</i>'}</span>
    <div class="tv-hook-text">
      <span class="tv-hook-k">${kicker}${rarityDots(b.rarity)}</span>
      <b class="tv-hook-who">${who}</b>
      ${b.call ? `<span class="tv-hook-call">listen for &ldquo;${esc(b.call)}&rdquo;</span>` : ''}
      <span class="tv-hook-odds">Spotted next trip: <b>${pct(plain[b.id])}</b>${gBetter ? ` &middot; with a guide <b>${pct(guided[b.id])}</b>` : ''}</span>
    </div>
  </div>`;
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
    const cls = `tv-slot ${has ? 'home' : 'missing'} ${seen ? 'seen' : ''} ${!has && b.rarity >= 4 ? 'prize' : ''} ${f && f.b.id === b.id ? 'picked' : ''}`;
    const label = has ? `${b.name}, home` : seen ? `${b.name}, spotted, not home yet` : `${anA(RARITY[b.rarity])} bird, not seen yet`;
    return has
      ? `<span class="${cls}" title="${esc(label)}">${bird(b.id, 40, 'perch')}${rarityDots(b.rarity)}</span>`
      : `<button class="${cls}" data-want="${o.regionId}|${b.id}" aria-label="Want this one: ${esc(label)}, ${esc(o.region.name)}, no. ${i + 1}" aria-pressed="${!!(f && f.wanted && f.b.id === b.id)}">${bird(b.id, 40, 'perch')}${rarityDots(b.rarity)}</button>`;
  }).join('');
  let action;
  if (here) action = `<span class="stamp tv-here">You're here</span>`;
  else if (trip) action = `<button class="btn secondary small" disabled>One trip at a time</button>`;
  else if (o.reason === 'invites_waiting') action = `<span class="tv-short">guests first</span>`;
  else if (!o.affordable) action = `<span class="tv-short">need ${shortfall(state, { coins: o.cost })} more</span>`;
  else action = `<button class="btn" data-book="${o.regionId}">Book trip</button>`;
  const seenCount = o.seenAway.length;
  const fi = fareInfo(state, o);
  return `
  <article class="tv-dest" style="--tilt:${tilt(o.regionId)}deg;--accent:${r.palette.accent}">
    <i class="tape ${TAPES[i % 4]}"></i>
    <div class="tv-dest-photo">
      <img alt="" src="${postcardImage(o.regionId)}" loading="lazy">
      <span class="tv-dest-name">${esc(r.name)}</span>
      <span class="tv-post">${o.owned.length}/${o.total} home</span>
    </div>
    <p class="tv-dest-tag">${esc(r.tagline)}</p>
    ${hookHTML(state, o)}
    <div class="tv-slots">${slots}</div>
    <p class="tv-slots-note">${o.owned.length ? `${o.owned.length} home` : 'none home yet'}${seenCount ? ` &middot; ${seenCount} spotted, not home yet` : ''} &middot; ${plural(o.missing.length - seenCount, 'never seen', 'never seen')}</p>
    <div class="tv-dest-foot">
      <span class="chip tv-chip" title="+${fmtNum(fi.step)} for each bird you bring home from here">${ICONS.coin}<b>${fmtNum(o.cost)}</b></span>
      <span class="chip tv-chip tv-time">${timeIcon}<b>${shortTime(o.durationMs)}</b></span>
      <span class="grow"></span>
      ${action}
    </div>
  </article>`;
}

function doneCardHTML(state, o) {
  const r = o.region;
  const trip = state.trip;
  const fi = fareInfo(state, o);
  const birds = BIRDS_BY_REGION[o.regionId] || [];
  let action;
  if (trip && trip.regionId === o.regionId) action = `<span class="stamp tv-here">You're here</span>`;
  else if (trip || !o.affordable) action = '';
  else action = `<button class="btn secondary small" data-book="${o.regionId}" aria-label="Holiday: ${esc(r.name)}">Holiday</button>`;
  return `
  <div class="tv-done-row" style="--accent:${r.palette.accent}">
    <span class="tv-done-stamp" aria-hidden="true"><img alt="" src="${postcardImage(o.regionId)}"><i>${esc(r.name.split(' ')[0])}</i></span>
    <div class="tv-done-text">
      <b>${esc(r.name)}</b>
      <span class="tv-done-birds">${birds.map(b => bird(b.id, 26, 'perch')).join('')}</span>
      <small>All ${birds.length} live with you. Holiday: <span>costs ${ICONS.coin}${fmtNum(o.cost)}</span>, <span>brings back ${ICONS.coin}${fmtNum(fi.souvenir.coins)} ${ICONS.trinket}${fi.souvenir.trinkets} ${ICONS.feather}${fi.souvenir.feathers}</span></small>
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
    <p class="tv-dest-help">Tap a bird to mark it <b>wanted</b>. Guides make rare ones easier to find.</p>
    <div class="tv-dests">${open.map((o, i) => destCardHTML(state, o, i)).join('')}</div>` : `
    <h2 class="tv-h2">Every trip is done!</h2>
    <p class="tv-dest-help">All ${BIRDS.length} birds can visit your porch. The holidays below are just for the view.</p>`}
    ${done.length ? `
    <details class="tv-donebox paper" ${doneOpen || !open.length ? 'open' : ''}>
      <summary><span class="label">Filled pages</span><span class="tv-done-count">${done.length}</span><span class="note">every bird home</span></summary>
      <p class="tv-done-what">A holiday here pays the fare back, plus trinkets and a feather.</p>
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

// ───────────────────────── sheets ─────────────────────────
function passOddsHTML(state, o, guide) {
  const odds = bringHomeOdds(state, o.regionId, guide) || {};
  const want = wishes[o.regionId];
  const birds = (BIRDS_BY_REGION[o.regionId] || []).filter(b => o.missing.includes(b.id)).sort((a, b) => a.rarity - b.rarity);
  return `<div class="tv-pass-odds" aria-label="chance each bird comes home">
    ${birds.map(b => {
      const seen = seenAway(state, b.id);
      return `<span class="tv-po ${seen ? 'seen' : 'sil'} ${b.id === want ? 'wanted' : ''}" title="${esc(seen ? b.name : `${anA(RARITY[b.rarity])} bird`)}">${bird(b.id, 34, 'perch')}<b>${pct(odds[b.id])}</b></span>`;
    }).join('')}
  </div>`;
}

function boardingPassHTML(state, o, guide) {
  const home = REGION[state.homeRegion];
  const dur = guide ? o.guideDurationMs : o.durationMs;
  const gp = o.guidePrice || { trinkets: 0 };
  const left = Math.floor(state.coins) - o.cost;
  const want = wishes[o.regionId] && o.missing.includes(wishes[o.regionId]) ? BIRD_BY_ID[wishes[o.regionId]] : null;
  const wOdds = want ? [bringHomeOdds(state, o.regionId, false)[want.id], bringHomeOdds(state, o.regionId, true)[want.id]] : null;
  return `
  <div class="tv-pass" style="--accent:${o.region.palette.accent}">
    <div class="tv-pass-main">
      <p class="tv-pass-kicker">boarding pass</p>
      <div class="tv-pass-route">
        <div><span class="tv-pass-k">from</span><b>${esc(home ? home.name : 'Home')}</b></div>
        <span class="tv-pass-arrow">&#9992;</span>
        <div><span class="tv-pass-k">to</span><b>${esc(o.region.name)}</b></div>
      </div>
      <div class="tv-pass-grid">
        <div><span class="tv-pass-k">away for</span><b data-dur>${shortTime(dur)}</b></div>
        <div><span class="tv-pass-k">fare</span><b>${ICONS.coin}${fmtNum(o.cost)}</b></div>
        <div><span class="tv-pass-k">you'll spot</span><b>4 birds</b></div>
      </div>
      ${o.complete ? (() => { const sv = fareInfo(state, o).souvenir; return `
      <p class="tv-pass-promise">You have every bird from here, so this is a holiday.</p>
      <p class="tv-pass-warn">Souvenir: ${ICONS.coin}${fmtNum(sv.coins)} back (your fare), plus ${ICONS.trinket}${sv.trinkets} and ${ICONS.feather}${sv.feathers}.</p>`; })() : `
      <p class="tv-pass-promise">At least one is new. Invite one home; your porch does the rest.</p>
      <p class="tv-pass-k tv-pass-ok">chance you spot each one ${guide ? '(with your guide)' : ''}</p>
      ${passOddsHTML(state, o, guide)}
      ${want ? `<p class="tv-pass-want">Your wanted bird: <b>${pct(wOdds[guide ? 1 : 0])}</b>${Math.round(wOdds[1] * 100) === Math.round(wOdds[0] * 100) ? '' : guide ? ` (${pct(wOdds[0])} without the guide)` : ` (a guide makes it ${pct(wOdds[1])})`}</p>` : ''}`}
      ${left < 60 ? `<p class="tv-pass-warn">Leaves you ${ICONS.coin}${fmtNum(Math.max(0, left))}. Mixed seed is free.</p>` : ''}
    </div>
    <div class="tv-pass-stub">
      <button class="tv-guide ${guide ? 'on' : ''}" data-act="guide" aria-pressed="${guide}" ${o.guideAffordable ? '' : 'disabled'}>
        <span class="tv-check">${guide ? '&#10003;' : ''}</span>
        <span><b>Hire a local guide</b> ${ICONS.trinket}${fmtNum(gp.trinkets)}<br>
        <small>${o.guideAffordable ? `Back in ${shortTime(o.guideDurationMs)}${o.complete ? '.' : ', and rare birds are easier to spot (common ones a little harder).'}` : `Needs ${fmtNum(gp.trinkets)} trinkets (you have ${fmtNum(state.trinkets)}).`}</small></span>
      </button>
    </div>
  </div>
  <div class="tv-pass-foot">
    <button class="btn secondary" data-act="cancel">Not yet</button>
    <button class="btn berry" data-act="board">Board!</button>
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

function needsHTML(state, id) {
  const n = E.birdNeeds(state, id);
  if (!n) return '';
  const foods = n.foods.map(f => {
    const fits = f.feederOwned ? 'your feeder takes it' : `needs a ${esc(iName(f.feeders[0]))}`;
    return `<li><span class="tv-food sticker">${itemSVG(f.seedId, { size: 40 })}</span><span><b>${esc(iName(f.seedId))}</b>${f.favourite ? ' <span class="tv-fav">favourite</span>' : ''}<br><small>${f.seedId === 'mixed_seed' ? 'free, always out' : fits}</small></span></li>`;
  }).join('');
  const likes = n.likes.length ? `<p class="tv-likes">Also fond of: ${n.likes.map(l => `<b>${esc(iName(l.itemId))}</b>`).join(', ')}</p>` : '';
  const when = n.comesNow
    ? 'Your porch already tempts it. Keep the feeder full and watch for it.'
    : 'Put out its food or a favourite thing to lure it to the porch.';
  return `<div class="tv-needs"><p class="label">What it likes to eat</p><ul>${foods}</ul>${likes}<p class="tv-when">${when}</p></div>`;
}

function leftBehindHTML(state, res) {
  // New birds you saw but could not fit in the suitcase: they stay out there, and you know where to look.
  const behind = (res.sightings || []).filter(x => x !== res.speciesId && !state.homeList.includes(x));
  if (!behind.length) return '';
  const odds = bringHomeOdds(state, res.regionId, false) || {};
  return `<div class="tv-behind"><p class="label">Seen, but left behind for next time</p><div class="tv-behind-row">
    ${behind.map(id => `<figure style="--tilt:${tilt(id, 6)}deg"><span class="sticker">${bird(id, 50)}</span><figcaption>${esc(bName(id))}<small>${pct(odds[id])} to spot it next trip</small></figcaption></figure>`).join('')}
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
    const wantOdds = wantB ? (bringHomeOdds(state, res.regionId, false) || {})[want] : 0;
    const left = (BIRDS_BY_REGION[res.regionId] || []).filter(x => !state.homeList.includes(x.id)).length;
    return `
    <div class="tv-reveal" style="--accent:${r.palette.accent}">
      <div class="tv-reveal-scroll">
        <p class="tv-kicker">Back from ${esc(r.name)}, and the suitcase is wriggling...</p>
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
          ${left ? '' : `<div class="tv-filled"><span class="stamp">Page filled!</span><span>All ${(BIRDS_BY_REGION[res.regionId] || []).length} birds of ${esc(r.name)} live with you now.</span></div>`}
          <div class="tv-joined"><span class="stamp ${granted ? 'granted' : ''}">${granted ? 'Wish granted!' : 'Invited home'}</span><span>It still has to find your porch${b.rarity >= 4 ? ', and rare birds take their time' : ''}.</span></div>
        </div>
        <div class="tv-reveal-text">
          ${needsHTML(state, res.speciesId)}
          ${leftBehindHTML(state, res)}
          ${wantB && !(res.sightings || []).includes(want) ? `<p class="tv-also note">No sign of your wanted bird this time. ${pct(wantOdds)} to spot it on the next trip.</p>` : ''}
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
      <p class="tv-kicker">Back from a holiday in ${esc(r.name)}...</p>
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
    <p class="tv-spon-have note" role="status">You have ${fmtNum(state.coins)} coins, ${fmtNum(state.trinkets)} trinkets, ${fmtNum(state.feathers)} feathers.</p>
    <div class="tv-pass-foot">
      <button class="btn secondary" data-act="cancel">Not now</button>
      <button class="btn berry" data-act="sponsor">Sponsor</button>
    </div>
  </div>`;
}

// ───────────────────────── mount ─────────────────────────
export function mount(el, ctx) {
  const { store } = ctx;
  const root = h(`<div class="tv">
    <header class="tv-head screen-title"></header>
    <section class="tv-trip"></section>
    <section class="tv-inv-wrap"></section>
    <section class="tv-dest-wrap"></section>
    <section class="tv-res-wrap"></section>
  </div>`);
  el.appendChild(root);
  const $ = sel => root.querySelector(sel);
  const keys = { head: '', trip: '', dest: '', res: '', inv: '' };
  let sheet = null, sightCount = -1;

  function keyTrip(s) {
    const t = s.trip;
    return t ? `${t.regionId}|${t.guide}|${t.ready || s.lastTick >= t.endsAt}|${t.sightings.length}|${wishes[t.regionId] || ''}` : '';
  }
  function keyDest(s) {
    return E.tripOptions(s).map(o => `${o.regionId}:${o.cost}:${o.affordable ? 1 : 0}:${o.reason}:${o.owned.length}:${o.seenAway.join('.')}:${wishes[o.regionId] || ''}`).join(',') + '|' + (s.trip ? s.trip.regionId : '');
  }
  function keyRes(s) {
    return E.reserveOptions(s).map(o => `${o.level}:${o.reason}`).join(',');
  }

  function render() {
    const s = store.get(), now = ctx.now();
    if (!s.homeRegion) return;
    const jarOn = !s.trip && !(s.tripLog && s.tripLog.length) && E.tripOptions(s).some(o => !o.affordable) && !E.tripOptions(s).some(o => o.affordable);
    const kh = `${s.homeList.length}|${jarOn}|${jarOn ? Math.min(...E.tripOptions(s).map(o => o.cost)) : ''}`;
    if (kh !== keys.head) { keys.head = kh; $('.tv-head').innerHTML = headHTML(s); }
    else if (jarOn) {
      const cheapest = Math.min(...E.tripOptions(s).map(o => o.cost));
      const bar = $('[data-jar]'), n = $('[data-jar-n]');
      if (bar) bar.style.width = Math.min(100, s.coins / cheapest * 100).toFixed(1) + '%';
      if (n) n.textContent = fmtNum(s.coins);
    }
    const kt = keyTrip(s);
    if (kt !== keys.trip) {
      keys.trip = kt;
      const n = s.trip ? s.trip.sightings.length : 0;
      $('.tv-trip').innerHTML = tripHTML(s, now, sightCount < 0 ? Infinity : sightCount);
      sightCount = n;
    } else if (s.trip) {
      const t = E.tripStatus(s, now);
      const left = $('[data-left]');
      if (left) left.textContent = fmtDuration(t.remainingMs);
      const bar = $('.tv-route i'), plane = $('.tv-plane');
      if (bar) bar.style.width = (t.progress * 100).toFixed(1) + '%';
      if (plane) plane.style.left = (t.progress * 100).toFixed(1) + '%';
      const nx = $('[data-next]'), nn = nextNoteMs(s, now);
      if (nx && nn != null) nx.textContent = shortTime(Math.max(60000, nn));
    }
    const inv = E.inviteInfo(s, now);
    const ki = inv.map(x => `${x.speciesId}:${x.lured}:${Math.round((x.everyMs || 0) / 600000)}`).join(',');
    if (ki !== keys.inv) { keys.inv = ki; $('.tv-inv-wrap').innerHTML = invitesHTML(s, now); }
    const kd = keyDest(s);
    if (kd !== keys.dest) { keys.dest = kd; $('.tv-dest-wrap').innerHTML = destHTML(s); }
    const kr = keyRes(s);
    if (kr !== keys.res) { keys.res = kr; $('.tv-res-wrap').innerHTML = reservesHTML(s); }
  }

  function openBooking(regionId) {
    let guide = false;
    const draw = () => {
      const o = E.tripOptions(store.get()).find(x => x.regionId === regionId);
      if (!o) return;
      sheet.el.innerHTML = boardingPassHTML(store.get(), o, guide);
    };
    sheet = openSheet('', { center: true, label: 'Boarding pass', onClose: () => { sheet = null; } });
    sheet.el.classList.add('tv-sheet');
    draw();
    sheet.el.addEventListener('click', e => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'guide') { guide = !guide; draw(); }
      else if (act === 'cancel') sheet.close();
      else if (act === 'board') {
        const res = store.dispatch('startTrip', { regionId, guide });
        if (!res.ok) {
          if (res.error === 'cannot_afford') ctx.toast(`Not quite enough for that ticket yet.`);
          else if (res.error === 'trip_in_progress') ctx.toast('You are already on a trip.');
          else if (res.error === 'invites_waiting') ctx.toast('Your invited birds have not visited yet. Lure them to the porch first.');
          else ctx.toast('The ticket desk is closed. Try again?');
          return;
        }
        const s2 = sheet;
        s2.el.querySelector('.tv-pass').appendChild(h(`<span class="stamp tv-stamp">Bon voyage</span>`));
        s2.el.querySelectorAll('button').forEach(b => { b.disabled = true; });
        sightCount = 0;
        setTimeout(() => { if (s2.el.isConnected) s2.close(); }, 1000);
        render();
        el.scrollTop = 0;   // the trip and its countdown are at the top
      }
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
        <p class="tv-kicker">Back from ${esc(r.name)}</p>
        <h2>Who comes home with you?</h2>
        <p class="note">Room for one invitation. Rarer birds are slower to accept.</p>
        <div class="tv-choices">
          ${choices.map(id => {
            const b = BIRD_BY_ID[id];
            const n = E.birdNeeds(s, id);
            const eats = n ? (n.eatsFreeSeed ? 'eats the free mixed seed' : n.foods.some(f => f.feederOwned) ? `eats ${esc(iName(n.foods.find(f => f.feederOwned).seedId).toLowerCase())}, your feeder takes it` : `needs a ${esc(iName(n.foods[0].feeders[0]))}`) : '';
            return `<button class="tv-choice ${pick === id ? 'on' : ''}" data-pick="${id}" aria-pressed="${pick === id}" style="--tilt:${tilt(id, 3)}deg">
              <span class="sticker">${bird(id, 64)}</span>
              <span class="tv-choice-text"><b>${esc(b.name)}</b>${rarityDots(b.rarity)}<small>${eats}</small>${id === want ? '<span class="tv-new want">wanted!</span>' : ''}</span>
            </button>`;
          }).join('')}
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

  root.addEventListener('click', e => {
    const book = e.target.closest('[data-book]');
    if (book) { openBooking(book.dataset.book); return; }
    if (e.target.closest('[data-act="finish"]')) { finish(); return; }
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
  });
  root.addEventListener('toggle', e => {
    if (e.target.matches('.tv-res')) reservesOpen = e.target.open;
    if (e.target.matches('.tv-donebox')) doneOpen = e.target.open;
  }, true);

  render();
  const unsub = store.subscribe(render);
  return () => {
    unsub();
    if (sheet && sheet.el.isConnected) sheet.close();
  };
}
