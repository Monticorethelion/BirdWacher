// Porchlight Birds — the porch: the main idle scene where birds visit. Owned by the porch part.
// mount(el, ctx) builds the scene once, then a 1 s store subscription diffs visitors / gifts / panel
// in place (by visitorId and giftId), so animations and taps survive the tick.
import * as E from '../engine.js';
import { count, shortCall, withA, withThe } from '../ui.js';
import { ITEM_BY_ID } from '../data/items.js';
import { BIRD_BY_ID, BIRDS_BY_REGION, REGIONS } from '../data/birds.js';
import { VIEW_BY_ID } from '../data/views.js';
import { RARE_LOOK_NAMES, RARE_LOOK_NOTES, SEASON_LOOKS, SEASON_NOTES } from '../data/seasons.js';
import { EXPEDITIONS, EXPEDITION_BY_ID, EXPEDITION_BIRD_BY_ID } from '../data/expeditions.js';
import { souvenirSVG, expeditionBirdSVG } from '../art/expedition.js';
import { wildernessSVG, wildSignSVG, WILD_SPOTS, WILD_Q } from '../art/wilderness.js';
import { bankMarkSVG, BANK_MARK } from '../art/signs.js';
import { openSigns, clueShare } from './signs.js';
import { backdropSVG, porchLayersSVG, porchPlacement, PORCH_ANCHORS, seasonFxSVG, holidayFxSVG, flockSVG, batsSVG, witchSVG, moonSpot, holidayTapSpot } from '../art/scenery.js';
import { itemSVG, ITEM_PERCH, ITEM_PERCH2, camBirdW, OWL_BOX_DOOR } from '../art/items.js';
import { birdSVG, birdAnchor, birdHeldReach, keepsakeSVG } from '../art/bird.js';
import { h, esc, openSheet, fmtNum, fmtDuration, shortTime, hash01, shortfall, reduceMotion } from '../ui.js';
import { ICONS } from '../art/icons.js';
import { note, recentRecap } from './notify.js';
import { beforeNotes, hintLine, hintWord, legendWords } from './xwords.js';
import { nickFor } from './nicknames.js';
import { wandererCardHTML } from './chases.js';
import { santaSVG } from '../art/santa.js';
import { dragonSVG } from '../art/dragon.js';
import { HOLIDAY_BY_ID, santaFlying, fireworksOn, hatsOn, visitorHat, hanukkahNight, HATS } from '../data/holidays.js';
import { fireworkSVG, fireworkTrailSVG, FIREWORK_COLORS, FIREWORK_KINDS } from '../art/fireworks.js';
// the year New Year's decorations welcome: from December 27 it is next year, on January 1 this one
const newYearOf = (t) => { const d = new Date(t); return d.getFullYear() + (d.getMonth() === 11 ? 1 : 0); };
import { getPreview, setPreview } from '../preview.js';

const W = 390, H = 560;
// Birds are drawn by their real size, the same rule the livestream cam uses (camBirdW: real length in cm, corrected for
// how much of its box each species' art fills). A cardinal keeps the old medium width; a goldfinch or wren comes out
// about half a cardinal's length, a dove bigger. Tiny birds are floored so they stay tappable, and the giants are
// capped so they still fit on a porch piece.
const BIRD_W_REF = 0.235, BIRD_W_MIN = 0.125, BIRD_W_MAX = 0.32;
const birdW = id => Math.min(BIRD_W_MAX, Math.max(BIRD_W_MIN, BIRD_W_REF * camBirdW(id, 1) / camBirdW('northern_cardinal', 1)));
const FEEDER_W = 0.36;
const BIRD_HEAD = 0.9;                           // the art reaches this far above the feet, in bird-box heights
const SEAT_GAP = 0.15;                           // two birds sharing a two-seat piece stand at least this far apart
const TRAY_END = { hopper_feeder: 0.12, tray_feeder: 0.16 };  // with 3+ perches, birds spread out to these ends of the tray
const SEAT2_DX = 0.13;                           // how far the second bird on a two-seat piece sits from the first                           // the feeder hangs a little larger than the default: it is the stage
const RARITY_WORD = ['', 'common', 'uncommon', 'scarce', 'rare', 'very rare'];
// v13: where the owls sit at night (design-box fractions, feet): 0 the top of the railing at the left, 1 the arm of the
// feeder bracket on the corner post, close to the porch light
const NIGHT_PERCH = [{ x: 0.17, y: PORCH_ANCHORS.railTop + 0.003, flip: false }, { x: 0.83, y: PORCH_ANCHORS.railTop + 0.003, flip: true }];
/** How far along the "empty!" tag its string is tied (0..1): in the middle, or near the right end while an owl sits on the right perch, so the tag hangs clear of its face. */
export const tagHang = visitors => (visitors.some(v => v.spot === 'night' && v.perch === 1) ? 0.96 : 0.5);
// a moth: two pale paper wings, drawn once
const MOTH_SVG = '<svg viewBox="0 0 20 14" width="100%" height="100%"><path d="M10 7C6 0 0 1 1 6C2 10 7 10 10 7Z" fill="#efe3c4" stroke="#8a7a5c" stroke-width=".8"/><path d="M10 7C14 0 20 1 19 6C18 10 13 10 10 7Z" fill="#e6d6b0" stroke="#8a7a5c" stroke-width=".8"/><path d="M10 3.500V11" stroke="#6b5a3e" stroke-width="1.600" stroke-linecap="round"/></svg>';
const isRoost = v => v && v.why === 'roost';   // an owl dozing in the owl box doorway by day: drawn by the box itself
const TOD_WORD = { dawn: 'early morning', day: 'daytime', dusk: 'evening', night: 'night' };
/** "winter", "spring", ... "dry-season", "rainy-season": the season in front of the time of day ("· winter evening"). */
/** A tag for a bird in its seasonal plumage ("winter plumage", "eclipse plumage"), or ''. */
function seasonTag(v) {
  const sl = SEASON_LOOKS[v.speciesId], look = E.visitorLook(v);
  return sl && (look === sl.variant || (sl.fVariant && look === sl.fVariant)) ? `<span class="pb-tag">${esc(sl.label)} plumage</span>` : '';
}
const seasonWord = (season) => ({ fall: 'autumn', dry: 'dry-season', green: 'rainy-season' })[season] || season;
/** v14: the time left on a trip, as the luggage tag says it: "1 day 4 h", "5 h 20 min", "12 min". */
export function leftWords(ms) {
  const m = Math.max(0, Math.ceil(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
  if (d) return `${d} day${d > 1 ? 's' : ''}${h ? ` ${h} h` : ''}`;
  if (h) return `${h} h${mm ? ` ${mm} min` : ''}`;
  return m <= 1 ? 'a minute' : `${m} min`;
}
// v14: a trip porch left bare on arrival offers the home setup once per trip (dismissed: the trip's start time)
const BARE_KEY = 'pb-bare-dismissed';
/** Set while the porch is on screen, so the away recap can gather gifts with the porch's own animation. */
export const porchHooks = { collectAll: null };

export function badge(state) {
  const n = (state && state.gifts && state.gifts.length) || 0;
  return n ? (n > 99 ? '99+' : String(n)) : '';
}

// ───────────────────────── little helpers (also used by notify.js) ─────────────────────────
export function priceHTML(price = {}) {
  const parts = [];
  if (price.coins) parts.push(`<span class="pb-price">${ICONS.coin}${fmtNum(price.coins)}<span class="sr-only"> ${price.coins === 1 ? 'coin' : 'coins'}</span></span>`);
  if (price.trinkets) parts.push(`<span class="pb-price">${ICONS.trinket}${fmtNum(price.trinkets)}<span class="sr-only"> ${price.trinkets === 1 ? 'trinket' : 'trinkets'}</span></span>`);
  if (price.feathers) parts.push(`<span class="pb-price">${ICONS.feather}${fmtNum(price.feathers)}<span class="sr-only"> ${price.feathers === 1 ? 'feather' : 'feathers'}</span></span>`);
  return parts.join(' ') || 'free';
}
export function starsHTML(n, max = 5) {
  let s = '';
  for (let i = 1; i <= max; i++) s += `<i class="pb-star ${i <= n ? 'on' : ''}">${ICONS.star}</i>`;
  return `<span class="pb-stars" aria-label="${count(n, 'star')}">${s}</span>`;
}
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
const birdName = id => (BIRD_BY_ID[id] && BIRD_BY_ID[id].name) || 'a bird';
/** 'a Chickadee' / 'an American Goldfinch' */
export const aBird = id => withA(birdName(id));
const itemName = id => (ITEM_BY_ID[id] && ITEM_BY_ID[id].name) || id;
// what a bather has under it on this piece: it splashes only in the bird bath and dusts only in the dust bath (anywhere else it fluffs up dry)
const bathAt = itemId => (itemId === 'bird_bath' ? 'water' : itemId === 'dust_bath' ? 'dust' : undefined);
function miniBirds(ids, max = 5) {
  const shown = ids.slice(0, max).map(id => `<span class="pb-mini" title="${esc(birdName(id))}">${birdSVG(id, { size: 34 })}</span>`).join('');
  return shown + (ids.length > max ? `<span class="pb-mini-more">+${ids.length - max}</span>` : '');
}
function stayWords(ms) {
  if (ms <= 1500) return 'just leaving';
  if (ms < 60000) return 'only a moment longer';
  const m = Math.round(ms / 60000);
  if (m >= 90) return `about ${Math.round(m / 60)} more hours`;
  return m === 1 ? 'about a minute more' : `about ${m} more minutes`;
}
function whyWords(v) {
  if (v.wanderer) return 'a long way from home';
  if (v.why === 'food') return `came for the ${itemName(v.seedId).toLowerCase()}`;
  if (v.why === 'scatter') return 'pecking at the spilled mix';
  if (v.why === 'decor') return `came for the ${itemName(v.itemId).toLowerCase()}`;
  if (v.why === 'night') return 'watching for moths under the light';
  if (v.why === 'roost') return 'sleeping the day away in the owl box';
  return 'just passing by';
}

/** Small seed jar with pencil tick marks. pct 0..1 */
const SEED_TINT = { mixed_seed: ['#d9b56a', '#a27c3a'], sunflower: ['#4a403c', '#1f1a18'], nyjer: ['#3c342b', '#7a6a4f'], suet_cake: ['#efe1b8', '#c7a96a'], nectar: ['#e0505a', '#a8323c'], mealworms: ['#c99a5a', '#8b6233'], orange_halves: ['#f19a3a', '#c86b1c'] };
export function jarSVG(pct, seedId, size = 56, { labels = true } = {}) {
  const [c1, c2] = SEED_TINT[seedId] || SEED_TINT.mixed_seed;
  const p = Math.max(0, Math.min(1, pct || 0));
  const top = 18, bot = 74, lvl = bot - p * (bot - top);
  const uid = 'jar' + Math.floor(Math.random() * 1e9).toString(36);
  const ticks = [0.25, 0.5, 0.75, 1].map(t => { const y = bot - t * (bot - top); return `<path d="M44 ${y}h7" stroke="#6b5a50" stroke-width="1.3" stroke-linecap="round"/>${labels ? `<text x="52" y="${y + 3.5}" font-size="10.5" font-weight="700" font-family="Caveat, cursive" fill="#6b5a50">${t === 1 ? 'full' : t === 0.5 ? '½' : t === 0.25 ? '¼' : '¾'}</text>` : ''}`; }).join('');
  return `<svg viewBox="0 0 66 80" width="${size}" height="${size * 80 / 66}" aria-hidden="true" class="pb-jar-art">
    <defs><clipPath id="${uid}"><path d="M10 18Q8 20 8 26V70Q8 76 14 76H38Q44 76 44 70V26Q44 20 42 18Z"/></clipPath>
    <pattern id="${uid}p" width="6" height="5" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1.1" fill="${c2}" opacity=".7"/><circle cx="4.5" cy="3.8" r=".9" fill="#fff" opacity=".35"/></pattern></defs>
    <path d="M10 18Q8 20 8 26V70Q8 76 14 76H38Q44 76 44 70V26Q44 20 42 18Z" fill="#eef4f1" opacity=".85"/>
    <g clip-path="url(#${uid})"><rect x="6" y="${lvl}" width="40" height="${bot - lvl + 4}" fill="${c1}"/><rect x="6" y="${lvl}" width="40" height="${bot - lvl + 4}" fill="url(#${uid}p)"/>
    ${p > 0.02 ? `<path d="M7 ${lvl}q5 -2 10 0t10 0t10 0t10 0" fill="none" stroke="${c2}" stroke-width="1.2"/>` : ''}</g>
    <path d="M10 18Q8 20 8 26V70Q8 76 14 76H38Q44 76 44 70V26Q44 20 42 18Z" fill="none" stroke="#3b2f2a" stroke-width="2" stroke-linejoin="round"/>
    <path d="M14 26v34" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".6"/>
    <rect x="9" y="8" width="34" height="10" rx="2" fill="#c9a878" stroke="#3b2f2a" stroke-width="2"/>
    <path d="M12 11h28M12 15h28" stroke="#a9865a" stroke-width="1"/>
    ${ticks}
  </svg>`;
}

/** A little gift on the boards: coin pile, paper parcel, golden feather, or a keepsake parcel. */
export function giftSVG(g, size = 40) {
  const kind = g.keepsake ? 'keepsake' : g.feathers ? 'feather' : g.trinkets ? 'parcel' : 'coins';
  const seed = hash01(String(g.id));
  const paper = ['#e8d3a8', '#f0c6b8', '#cfe1cf', '#c9dbe8'][Math.floor(seed * 4)];
  let body = '';
  if (kind === 'coins') {
    body = `<ellipse cx="20" cy="31" rx="12" ry="4" fill="#3b2f2a" opacity=".18"/>
      <ellipse cx="17" cy="27" rx="8" ry="3.4" fill="#c98f1c" stroke="#8a5a12" stroke-width="1.4"/><ellipse cx="17" cy="25" rx="8" ry="3.4" fill="#e0a526" stroke="#8a5a12" stroke-width="1.4"/>
      <ellipse cx="24" cy="24" rx="7" ry="3" fill="#c98f1c" stroke="#8a5a12" stroke-width="1.4"/><ellipse cx="24" cy="22" rx="7" ry="3" fill="#e0a526" stroke="#8a5a12" stroke-width="1.4"/>
      <ellipse cx="20" cy="19" rx="7" ry="3" fill="#f2c14e" stroke="#8a5a12" stroke-width="1.4"/><path d="M17 18.5q3 1.5 6 0" stroke="#fbe29a" stroke-width="1.1" fill="none"/>`;
  } else if (kind === 'feather') {
    body = `<ellipse cx="20" cy="32" rx="12" ry="3.5" fill="#3b2f2a" opacity=".18"/>
      <path d="M33 8C22 9 12 16 10 28l-3 4 5-2c10-1 19-10 21-22z" fill="#f2c14e" stroke="#8a5a12" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M11 29C16 22 22 16 30 11M16 24l-1-4M20 20l-1-4M17 25l5 1M21 21l5 1" fill="none" stroke="#8a5a12" stroke-width="1.1" stroke-linecap="round"/>`;
  } else {
    const k = kind === 'keepsake';
    body = `<ellipse cx="20" cy="33" rx="14" ry="3.6" fill="#3b2f2a" opacity=".2"/>
      ${k ? '<circle cx="20" cy="21" r="17" fill="#fff3c4" opacity=".65"/>' : ''}
      <path d="M7 15l13-4 13 4v15l-13 4-13-4z" fill="${k ? '#f4e0a0' : paper}" stroke="#3b2f2a" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M7 15l13 4 13-4M20 19v15" fill="none" stroke="#3b2f2a" stroke-width="1.3" opacity=".55"/>
      <path d="M13.5 13l13 4.2M26.5 13l-13 4.2" stroke="${k ? '#c8553d' : '#c8553d'}" stroke-width="1.8"/>
      <path d="M20 12c-3-5-8-3-5 0 1 1 3 1 5 0zm0 0c3-5 8-3 5 0-1 1-3 1-5 0z" fill="${k ? '#c8553d' : '#e8857a'}" stroke="#3b2f2a" stroke-width="1.1"/>
      ${k ? '<path d="M33 4l1.2 3 3 1.2-3 1.2L33 12.4l-1.2-3-3-1.2 3-1.2z" fill="#f2c14e" stroke="#8a5a12" stroke-width=".8"/>' : ''}`;
  }
  return `<svg viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true">${body}</svg>`;
}

/** Fly a currency icon from a screen point to the matching HUD chip. */
export function flyToHud(fromRect, currency, count = 1) {
  if (reduceMotion()) return;
  const chip = document.querySelector(`#hud [data-currency="${currency}"]`);
  const app = document.getElementById('app');
  if (!chip || !app) return;
  const to = chip.getBoundingClientRect();
  const icon = currency === 'coins' ? ICONS.coin : currency === 'trinkets' ? ICONS.trinket : ICONS.feather;
  const n = Math.min(5, Math.max(1, count));
  for (let i = 0; i < n; i++) {
    const el = h(`<div class="pb-flyer">${icon}</div>`);
    const x0 = fromRect.left + fromRect.width / 2 - 12 + (i - n / 2) * 7, y0 = fromRect.top + fromRect.height / 2 - 12;
    el.style.left = x0 + 'px'; el.style.top = y0 + 'px';
    document.body.appendChild(el);
    const dx = to.left + 6 - x0, dy = to.top + to.height / 2 - 12 - y0;
    const mid = { transform: `translate(${dx * 0.35}px, ${dy * 0.35 - 60}px) scale(1.25)` };
    const anim = el.animate([{ transform: 'translate(0,0) scale(.6)', opacity: 0.2 }, { ...mid, opacity: 1, offset: 0.35 }, { transform: `translate(${dx}px, ${dy}px) scale(.8)`, opacity: 0.9 }],
      { duration: 720 + i * 70, delay: i * 70, easing: 'cubic-bezier(.4,.1,.5,1)', fill: 'backwards' });
    anim.onfinish = () => el.remove();
    setTimeout(() => el.remove(), 1600);
  }
}

/** The big reveal card for a keepsake (rare!). Calls onDone when closed. */
export function showKeepsakeReveal(speciesId, keepsakeId, { onDone, go } = {}) {
  const bird = BIRD_BY_ID[speciesId];
  const ks = (bird && bird.keepsake && bird.keepsake.id === keepsakeId) ? bird.keepsake : { name: 'A keepsake', note: '' };
  const s = openSheet(`<div class="pb-reveal">
      <div class="pb-reveal-rays" aria-hidden="true"></div>
      <span class="stamp">keepsake</span>
      <div class="pb-reveal-art">${keepsakeSVG(keepsakeId, { size: 150 })}</div>
      <h2>${esc(ks.name)}</h2>
      <p class="note">left by the ${esc(birdName(speciesId))}</p>
      <div class="paper lined pb-reveal-note tilt-l"><i class="tape pink"></i>${esc(ks.note)}</div>
      <div class="pb-reveal-btns">
        ${go ? '<button class="btn secondary" data-act="journal">See journal</button>' : ''}
        <button class="btn sun" data-act="ok">Tuck it away</button>
      </div></div>`, { center: true, modal: true, onClose: onDone });
  s.el.classList.add('pb-reveal-sheet');
  s.el.querySelector('[data-act="ok"]').onclick = () => s.close();
  const j = s.el.querySelector('[data-act="journal"]');
  if (j) j.onclick = () => { s.close(); go('journal', { speciesId }); };
  return s;
}

/** An empty feeder: take the seed heap and loose seeds out of the feeder art. */
function emptyFeederArt(svg) {
  const ds = [];
  svg.replace(/<path d="([^"]+)" fill="#dab765"/g, (m, d) => { ds.push(d); return m; });
  for (const d of ds) svg = svg.split(`<path d="${d}"`).map((part, i) => (i === 0 ? part : part.replace(/^[^>]*\/>/, ''))).join('');
  return svg.replace(/<circle cx="[\d.]+" cy="[\d.]+" r="[\d.]+" fill="#[0-9a-f]{6}"\/>/gi, '');
}

/** Big pieces (the porch swing) take room: nudge back-row floor pieces sideways so nothing is drawn
 *  on top of the swing seat. Returns { spot: dx } in design-box fractions. */
function floorShifts(s) {
  const out = {};
  const si = s.porch.spots.indexOf('porch_swing');
  if (si < 0) return out;
  const sw = porchPlacement('porch_swing', si);
  const sL = sw.anchor.x - sw.width * 0.44, sR = sw.anchor.x + sw.width * 0.44;
  for (let i = 0; i < 6; i++) {
    const fl = PORCH_ANCHORS.floor[i];
    if (fl.row || i === si) continue;
    const id = s.porch.spots[i];
    if (id && porchPlacement(id, i).mount === 'hang') continue;     // hanging pieces live up on the beam
    const half = id ? porchPlacement(id, i).width * 0.36 : 0.06;
    if (fl.x + half <= sL || fl.x - half >= sR) continue;
    const left = sL - half - 0.01, right = sR + half + 0.01;
    let x = Math.abs(fl.x - left) <= Math.abs(right - fl.x) ? left : right;
    if (x - half < 0.02) x = right;
    if (x + half > 0.98) x = left;
    out[i] = x - fl.x;
  }
  return out;
}

/** How far from the middle of the porch swing a railing bird has to stand for the swing, which hangs in front of the
 *  railing, not to cut off its tail or bill: the swing's posts (0.13) and half the widest railing bird (0.12). */
const SWING_CLEAR = 0.25;
const RAIL_GAP = 0.15;   // railing birds stand at least this far apart
/** Where the next bird stands on the railing (x as a fraction of the design box), or null when there is no room.
 *  isFree(x) says whether a place is free, others is where birds stand already. With a swing (its middle at `swing`)
 *  a bird goes where the most birds fit, then where the most of them are clear of the swing, then as far from the
 *  swing and the others as it can.
 *  Without a swing: as near to `near` as possible, or the nicest free one. */
export function railSpot(isFree, { near = null, others = [], swing = null } = {}) {
  let best = null, bd = Infinity;
  if (swing != null) {
    const open = (from, to) => {        // free places, the furthest from the swing first
      const xs = [];
      for (let i = from; i <= to; i++) if (isFree(i / 100)) xs.push(i / 100);
      return xs.sort((a, b) => Math.abs(b - swing) - Math.abs(a - swing));
    };
    const room = xs => { const at = []; for (const x of xs) if (at.every(o => Math.abs(o - x) >= RAIL_GAP)) at.push(x); return at.length; };
    let xs = open(swing > 0.5 ? 16 : 13, 79);                       // tails clear of the wall and the corner post too
    if (!xs.length || room(xs) + others.length < 2) xs = open(9, 81);
    const clear = x => Math.abs(x - swing) >= SWING_CLEAR;
    for (const x of xs) {
      const rest = xs.filter(v => Math.abs(v - x) >= RAIL_GAP);
      const space = Math.min(Math.abs(x - swing) - 0.1, ...others.map(o => Math.abs(o - x)));   // 0.1: the swing is wider than a bird
      const d = -100 * room(rest) - 10 * (room(rest.filter(clear)) + clear(x)) - space;
      if (d < bd) { bd = d; best = x; }
    }
    return best;
  }
  for (let x = 0.09; x <= 0.83; x += 0.02) {
    if (!isFree(x)) continue;
    const d = near == null ? hash01('ys' + Math.round(x * 50) + others.length) : Math.abs(x - near);
    if (d < bd) { bd = d; best = x; }
  }
  return best;
}

// ───────────────────────── the screen ─────────────────────────
// Expedition souvenirs (v11): purely decorative porch keepsakes, one per legend found (js/data/expeditions.js).
const SOUV_X = 40 / 390, SOUV_W = 0.13;   // on the railing at the far left, clear of the corner post, the back-row seats and the feeder (fractions of the design box)
const SOUV_STEP = SOUV_W + 0.01;            // each expedition has its own place on the rail, left to right in EXPEDITIONS order, so none overlap and none move
const SOUV_SEEN_KEY = 'pb-souvenirs-seen';   // souvenirs already welcomed with a glow and a note
function porchSouvenirs(s) {
  if (E.awayFromHome(s)) return [];   // v14: they stay on the home porch's rail while you are away
  s = beforeNotes(s);   // a souvenir waits for the field notes' reveal
  return EXPEDITIONS.map((ex, slot) => ({ expedition: ex, slot, x: SOUV_X + slot * SOUV_STEP }))
    .filter(v => s.expeditions && s.expeditions[v.expedition.id] && s.expeditions[v.expedition.id].souvenir)
    .map(v => ({ ...v, souvenir: EXPEDITION_BIRD_BY_ID[v.expedition.legend] && EXPEDITION_BIRD_BY_ID[v.expedition.legend].souvenir }))
    .filter(v => v.souvenir);
}

/** What a tap really buys: the bags it needs, as far as the coins go. `o` is one of E.refillOptions. */
function bagsBought(o, coins) {
  const price = o.seed.price.coins || 0, bags = o.seed.free ? 0 : Math.min(o.bagsNeeded, Math.floor(coins / (price || 1)));
  return { bags, cost: bags * price };
}
/** The words on the porch's Refill button. `o` is one of E.refillOptions; `coins` is what the player has. */
export function refillLabel(o, coins, fallback) {
  if (!o) return 'Refill';
  if (o.need < 1) return 'Full to the brim';
  if (fallback) return `Fill with ${o.seed.name.toLowerCase()} · free`;
  if (o.seed.free) return 'Refill · free';
  const tap = bagsBought(o, coins);
  if (!tap.bags && o.canRefill) return 'Refill from pantry';
  const bags = tap.bags || o.bagsNeeded;   // not even one bag: the button is off and names the whole price
  return `Refill · ${ICONS.coin}${fmtNum(tap.cost || o.buyCost)}<small>(${bags} bag${bags > 1 ? 's' : ''})</small>`;
}

export function mount(el, ctx) {
  const { store } = ctx;
  const now = () => ctx.now();
  const st = () => store.get();
  // v14: the porch is wherever you are staying (its region's scenery, seasons and holidays), else home; on an
  // expedition it is the wilderness (no porch, no feeder, none of your things)
  const where = () => E.porchRegionOf(st()) || 'eastern_backyard';
  const wildId = (s = st()) => (E.onExpedition(s) && s.expedition && EXPEDITION_BY_ID[s.expedition.expeditionId] ? s.expedition.expeditionId : null);
  const regionName = id => (REGIONS.find(r => r.id === id) || {}).name;

  el.innerHTML = '';
  const root = h(`<div class="porch">
    <div class="porch-head">
      <div class="porch-head-text">
        <div class="porch-title"><span class="label pb-where" role="heading" aria-level="1">${esc(regionName(where()) || 'My porch')}</span><span class="note pb-when"></span></div>
        <div class="note pb-status" aria-live="polite"></div>
      </div>
      <button class="pb-trip-tag" hidden><i class="pb-trip-hole" aria-hidden="true"></i><span class="pb-trip-k"></span><span class="pb-trip-left"></span><span class="pb-trip-sub"></span></button>
      <button class="btn secondary small pb-arrange">Arrange</button>
    </div>
    <div class="porch-scene">
      <div class="pb-box">
        <div class="pb-backdrop"></div><div class="pb-sfx"></div><div class="pb-hfx"></div><div class="pb-sky"></div><div class="pb-porch"></div><div class="pb-yard"></div><div class="pb-wild"></div><div class="pb-frame"></div><div class="pb-items"></div><div class="pb-moths" aria-hidden="true"></div><div class="pb-spots"></div><div class="pb-birds"></div><div class="pb-gifts"></div>
        <span class="pb-empty-note" hidden><b>empty!</b><small>fill me up below</small></span>
      </div>
      <div class="pb-preview" hidden role="status"><span class="pb-preview-text"></span><button class="btn small pb-preview-done">Done</button></div>
      <button class="pb-guests" hidden aria-label="Invited birds you are expecting"></button>
      <div class="pb-bare paper" hidden role="group" aria-label="A bare porch"><i class="tape"></i>
        <button class="pb-bare-x" aria-label="Not now">${ICONS.close}</button>
        <p class="pb-bare-text"></p>
        <div class="pb-bare-btns"><button class="btn sun small" data-act="home-setup">Set out my home setup</button></div>
      </div>
    </div>
    <div class="porch-panel">
      <button class="pb-jar" aria-label="Feeder and seed"><span class="pb-jar-svg"></span></button>
      <div class="pb-seed">
        <div class="pb-seed-name label"></div>
        <div class="pb-seed-sub note"></div>
        <button class="btn small pb-refill"></button>
      </div>
      <div class="pb-wild-panel" hidden>
        <b class="label">Your things stayed home</b>
        <span class="note pb-wild-sub"></span>
        <button class="btn secondary small pb-wild-kit">Field notes &amp; route</button>
      </div>
      <div class="pb-actions">
        <button class="btn secondary small pb-wild-track" hidden aria-label="Walk the bank, once this trip"><svg class="pb-track-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L5 11.6M7 17L9.4 11.8M7 17L10.6 19.4M7 17L4.6 18.4M16.4 9.4L14.6 4M16.4 9.4L18.8 4.2M16.4 9.4L20 11.8M16.4 9.4L14 10.8"/></svg><span class="pb-track-t"><span>Walk the bank</span><small>once this trip</small></span></button>
        <button class="btn sun small pb-collect" hidden></button>
      </div>
    </div>
  </div>`);
  el.appendChild(root);

  const $ = sel => root.querySelector(sel);
  const scene = $('.porch-scene'), backdropEl = $('.pb-backdrop'), itemsEl = $('.pb-items'), spotsEl = $('.pb-spots'),
    birdsEl = $('.pb-birds'), giftsEl = $('.pb-gifts'), yardEl = $('.pb-yard'), skyEl = $('.pb-sky'), boxEl = $('.pb-box'),
    porchEl = $('.pb-porch'), frameEl = $('.pb-frame'), wildEl = $('.pb-wild');
  const birdEls = new Map();   // visitorId -> {el, art, pose, spec}
  const giftEls = new Map();   // giftId -> el
  const firstVisit = new Set();
  let porchKey = '', arranging = false, sheet = null, sheetTick = null, panelKey = '', mounted = true;
  let placements = {};         // 'feeder' | index -> placement

  // ── layout of items & backdrop (only when the porch setup or the time of day changes) ──
  function placedList(s) {
    const list = [{ id: s.porch.feeder.itemId, spot: 'feeder' }];
    s.porch.spots.forEach((id, i) => { if (id) list.push({ id, spot: i }); });
    return list;
  }
  function renderPorch(force) {
    const s = st(), wild = wildId(s);
    if (wild) return renderWild(s, force, wild);
    if (root.classList.contains('wild')) { root.classList.remove('wild'); wildEl.innerHTML = ''; wildKey = ''; backdropEl.dataset.key = ''; $('.pb-where').style.fontSize = ''; }
    // a holiday preview (Settings) changes only the scenery: the time of day it shows and the holiday it is dressed for
    const pv = getPreview();
    const home = where(), away = E.awayFromHome(s);   // v14: on a stay, the place you are staying at
    const tod = pv ? pv.timeOfDay : E.timeOfDay(now()), empty = E.feederInfo(s, now()).empty;
    const season = E.seasonOf(home, now());
    const holiday = pv ? pv.holiday : (E.holidayOf(s, now())?.id || null);   // the porch dressed for a holiday (by the phone's date), looks only
    showPreviewBar(pv);
    const souv = away ? [] : porchSouvenirs(s);   // the expedition souvenirs stand on the home porch's rail: not on a trip porch
    const roost = s.visitors.find(isRoost);
    const view = E.porchViewOf(s) || home;   // the porch view the player picked (scenery only): at home, or on this stay
    const key = JSON.stringify([home, view, tod, season, holiday, newYearOf(now()), !!pv, s.porch.feeder.itemId, s.porch.spots, s.upgrades, arranging, E.nextSpotPrice(s), empty, souv.map(x => x.souvenir.id), roost ? [roost.id, E.visitorLook(roost)] : null]);
    if (key === porchKey && !force) return false;
    porchKey = key;
    root.dataset.time = tod;
    root.dataset.season = season;
    root.classList.toggle('away', away);
    const wn = $('.pb-where'), name = regionName(home) || 'My porch';
    if (wn.textContent !== name) wn.textContent = name;
    $('.pb-when').textContent = seasonWord(season) + ' ' + TOD_WORD[tod];   // (the "· " in front is CSS: on a stay this goes on its own line, no bullet)
    const list = placedList(s);
    // layers, back to front: the view, birds crossing the sky, railing + boards, birds on the railing,
    // the porch frame (posts, beam, eave), then placed items and the porch birds
    if (backdropEl.dataset.key !== home + view + tod + season) {
      backdropEl.innerHTML = backdropSVG(home, { timeOfDay: tod, season, view, porch: false, foreground: false }); backdropEl.dataset.key = home + view + tod + season;
      $('.pb-sfx').innerHTML = seasonFxSVG(home, { season, timeOfDay: tod, view });   // snow, petals, leaves or rain drifting past
    }
    const layers = porchLayersSVG({ regionId: home, timeOfDay: tod, season, holiday, year: newYearOf(now()), night: pv ? 8 : hanukkahNight(now()) || 8, items: list });
    porchEl.innerHTML = layers.floor; frameEl.innerHTML = layers.frame;
    $('.pb-hfx').innerHTML = holidayFxSVG(holiday, { timeOfDay: tod, view });   // Valentine's petals drifting past
    // Easter: tap the painted egg in the middle of the garland and it wobbles on its string
    const tap = holidayTapSpot(home, holiday);
    if (tap) {
      const eb = h(`<button class="pb-holtap" aria-label="Painted egg" style="left:${((tap.x - tap.r) * 100).toFixed(2)}%;top:${((tap.y - tap.r * W / H) * 100).toFixed(2)}%;width:${(tap.r * 200).toFixed(2)}%;aspect-ratio:1"></button>`);
      eb.onclick = (e) => { e.stopPropagation(); const g = frameEl.querySelector('.hol-wobble'); if (!g || reduceMotion()) return; g.getAnimations().forEach(a => a.cancel()); g.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(14deg)' }, { transform: 'rotate(-10deg)' }, { transform: 'rotate(6deg)' }, { transform: 'rotate(-3deg)' }, { transform: 'rotate(0)' }], { duration: 1400, easing: 'ease-out' }); };
      frameEl.appendChild(eb);
    }
    // expedition souvenirs (each legend's keepsake: the carved owl, the carved gourd) stand at the left of the railing, each in its own place
    for (const x of souv) {
      const w = SOUV_W, hh = w * W / H;
      const sv = h(`<button class="pb-souvenir" data-souvenir="${x.souvenir.id}" aria-label="${esc(x.souvenir.name)}"
        style="left:${(x.x - w / 2) * 100}%;top:${(PORCH_ANCHORS.railTop - hh * 0.94 + 0.002) * 100}%;width:${w * 100}%;height:${hh * 100}%">${souvenirSVG(x.souvenir.id, { size: 64 })}</button>`);
      sv.onclick = e => { e.stopPropagation(); if (arranging) return; sv.classList.remove('hop'); void sv.offsetWidth; sv.classList.add('hop'); note(`The ${x.souvenir.name.toLowerCase()} from ${withThe(x.expedition.name)} keeps an eye on the feeder for me.`); };
      porchEl.appendChild(sv);
    }
    placements = {};
    const lanterns = [];
    const shifts = floorShifts(s);
    for (const p of list) {
      const pl = p.spot === 'feeder' ? porchPlacement(p.id, 'feeder', { width: FEEDER_W }) : porchPlacement(p.id, p.spot);
      if (shifts[p.spot]) { pl.left += shifts[p.spot]; pl.anchor = { x: pl.anchor.x + shifts[p.spot], y: pl.anchor.y }; }
      placements[p.spot] = pl;
      if (p.id === 'lantern') lanterns.push(pl.anchor);
    }
    const dark = tod === 'dusk' || tod === 'night';
    // v13: after dark moths flutter round the porch light (the string of bulbs under the eave) and round every lantern
    const mothsEl = $('.pb-moths');
    mothsEl.innerHTML = '';
    if (dark) {
      const mothY = holiday ? 0.04 : 0;   // below a holiday strand, not in among its bulbs
      const spots = [[0.3, 0.07 + mothY], [0.58, 0.06 + mothY], [0.82, 0.075 + mothY]];
      for (const p of list) if (p.id === 'lantern') { const pl = placements[p.spot]; spots.push([pl.left + pl.width * 0.5, pl.top + pl.height * 0.42], [pl.left + pl.width * 0.5, pl.top + pl.height * 0.42]); }
      spots.slice(0, tod === 'night' ? 7 : 4).forEach(([x, y], i) => {
        const r = hash01('moth' + i + x);
        mothsEl.appendChild(h(`<span class="pb-moth" style="left:${(x * 100).toFixed(1)}%;top:${(y * 100).toFixed(1)}%;--md:${(3.2 + r * 2.6).toFixed(2)}s;--mdel:-${(r * 5).toFixed(2)}s;--mx:${(10 + r * 14).toFixed(0)}px;--my:${(6 + r * 8).toFixed(0)}px">${MOTH_SVG}</span>`));
      });
    }
    itemsEl.innerHTML = '';
    for (const p of list) {
      const pl = placements[p.spot];
      let warm = 0;
      if (dark) for (const a of lanterns) { const d = Math.hypot(a.x - pl.anchor.x, (a.y - pl.anchor.y) * H / W); warm = Math.max(warm, 1 - d / 0.35); }
      const tier = p.spot === 'feeder' ? 0 : (s.upgrades[p.id] || 0);
      const occ = p.id === 'owl_box' && roost && roost.spot === p.spot ? { occupant: roost.speciesId, pose: 'sleep', variant: E.visitorLook(roost) || undefined } : {};
      let art = itemSVG(p.id, { size: Math.round(pl.width * W), placed: true, timeOfDay: tod, warm: Math.max(0, warm), tier, ...occ });
      if (p.spot === 'feeder' && empty) art = emptyFeederArt(art);
      // a fixed-up piece shows its level in its own art (itemSVG tier), so no badge sits on the porch; the name says it
      const b = h(`<button class="pb-item ${p.spot === 'feeder' ? 'is-feeder' : ''}" data-spot="${p.spot}" data-item="${p.id}" aria-label="${esc(itemName(p.id))}${tier ? `, ${esc(E.upgradeInfo(s, p.id).tierName.toLowerCase())}` : ''}"
        style="left:${pl.left * 100}%;top:${pl.top * 100}%;width:${pl.width * 100}%;height:${pl.height * 100}%;z-index:${pl.z * 10}">
        ${art}
        ${arranging && p.spot !== 'feeder' ? `<span class="pb-no" aria-hidden="true">${p.spot + 1}</span>` : ''}</button>`);
      b.onclick = e => { e.stopPropagation(); p.spot === 'feeder' ? openFeederSheet() : openItemCard(p.spot); };
      itemsEl.appendChild(b);
    }
    // spot markers: empty spots always (a gentle "+"), locked spots while arranging
    spotsEl.innerHTML = '';
    const max = 6, unlocked = s.porch.spots.length, price = E.nextSpotPrice(s);
    for (let i = 0; i < max; i++) {
      const fl = PORCH_ANCHORS.floor[i];
      const locked = i >= unlocked, empty = !locked && !s.porch.spots[i];
      if (!locked && !empty && !arranging) continue;
      if (locked && !arranging) continue;
      if (locked && i > unlocked) continue;           // only the next lock is shown
      if (!locked && !empty) continue;                // occupied spots are their own items
      const m = h(`<button class="pb-spot ${locked ? 'locked' : ''} ${fl.row ? 'front' : 'back'}" data-spot="${i}"
        style="left:${(fl.x + (shifts[i] || 0)) * 100}%;top:${(fl.y - (fl.row ? 0.035 : 0.012)) * 100}%"
        aria-label="${locked ? 'Unlock another porch spot' : 'Empty spot ' + (i + 1) + ': place something'}">
        ${locked ? `${ICONS.lock}<span class="pb-spot-price">${price ? priceHTML(price) : ''}</span>` : `<span class="pb-plus">+</span>${arranging ? `<span class="pb-no" aria-hidden="true">${i + 1}</span>` : ''}`}</button>`);
      m.onclick = e => { e.stopPropagation(); locked ? openUnlockSheet() : openPlaceSheet(i); };
      spotsEl.appendChild(m);
    }
    for (const [vid, b] of birdEls) positionBird(b, s.visitors.find(v => v.id === vid));
    declutter(s);
    markOccupied(s);
    // the "empty" tag hangs just under the feeder tray, not over the sky
    const fp = placements.feeder, tag = $('.pb-empty-note');
    if (fp) { tag.style.left = (fp.anchor.x * 100) + '%'; tag.style.top = `calc(${((fp.top + fp.height * 0.9) * 100).toFixed(2)}% + 10px)`; }
    return true;
  }

  // ── v14: an expedition. The porch screen becomes the wilderness: no boards, no feeder, none of your things (Monti: "a
  // bit more of a Wilderness trip"). The place is drawn in two layers (js/art/wilderness.js) with the birds found so far
  // in between, each on its own spot; a first find stays a silhouette (the legend not even that: a small sign and a "?") until
  // the field notes are opened, as on the travel desk's postcard. ──
  /** Out in the wild the place's name keeps to one line: shrink it a little to fit, then ellipsize (CSS). */
  function fitWhere() {
    const wn = $('.pb-where');
    wn.style.fontSize = '';
    if (!root.classList.contains('wild')) return;
    requestAnimationFrame(() => {
      let size = parseFloat(getComputedStyle(wn).fontSize);
      const floor = size * 0.76;
      while (wn.scrollWidth > wn.clientWidth + 1 && size > floor) { size -= 1; wn.style.fontSize = size + 'px'; }
    });
  }
  let wildKey = '';
  // the "?" on a first find is pinned just above and right of its own bird's head, a little pointer down to the crown,
  // so it never floats off by a neighbour: HEAD_AT is the crown in the 100x100 art box, the bird facing right (unflipped)
  const HEAD_AT = {
    blakistons_fish_owl: [78, 18], red_crowned_crane: [66, 9], whooper_swan: [72, 9], stellers_sea_eagle: [70, 22],
    crested_kingfisher: [62, 14], ural_owl: [62, 10], marvelous_spatuletail: [62, 20], andean_cock_of_the_rock: [80, 28],
    giant_antpitta: [60, 16], sword_billed_hummingbird: [66, 54], jocotoco_antpitta: [60, 19], plate_billed_mountain_toucan: [60, 20],
    kakapo: [78, 30], takahe: [80, 32], hihi: [70, 34], kaka: [68, 14], kea: [76, 30], north_island_brown_kiwi: [62, 30],
  };
  const markAt = (id, flip) => { const [x, y] = HEAD_AT[id] || [50, 20]; return `left:${flip ? 100 - x : x}%;top:${y}%`; };
  // the legend before it is named: only a sign of it in the scene with a little "?" over it (not a glowing button). Where
  // wilderness.js draws the sign into the scene (wildSignSVG: the fish owl's eyes in the elm and its splash) the "?" goes by
  // it; else this small sign goes under the "?": a whirr of wings by the feeder
  const WQ_SIGN = {
    andes_antpitta_farm: `<svg class="pb-wq-sign" viewBox="0 0 48 32" aria-hidden="true"><g fill="none" stroke-linecap="round"><path d="M14 12q6-8 12-2M34 12q-6-8-12-2" stroke="#fff" stroke-width="2.4" opacity=".7"/><path d="M12 18q8-4 12 0M36 18q-8-4-12 0" stroke="#fff" stroke-width="1.6" opacity=".45"/><path d="M8 9l-4-2M8 14l-5 0M40 9l4-2M40 14l5 0" stroke="#3b4a3a" stroke-width="1.2" opacity=".6"/></g><ellipse cx="24" cy="14" rx="3" ry="4.2" fill="#2f6a4e"/><path d="M24 18q-2 6-7 10M24 18q3 6 8 9" stroke="#2a2a30" stroke-width=".9" fill="none"/><circle cx="16.4" cy="28.4" r="2" fill="#2a3a7a"/><circle cx="32.6" cy="27.4" r="2" fill="#2a3a7a"/></svg>`,
  };
  const HOVERING = new Set(['sword_billed_hummingbird', 'marvelous_spatuletail']);   // in the air at a flower or feeder: no shadow under them
  function renderWild(s, force, wild) {
    const tod = E.timeOfDay(now()), ex = EXPEDITION_BY_ID[wild];
    const key = JSON.stringify(['wild', wild, tod]);
    if (key === porchKey && !force) return false;
    porchKey = key;
    if (arranging) { arranging = false; root.classList.remove('arranging'); for (const n of [birdsEl, yardEl, giftsEl]) n.inert = false; $('.pb-arrange').textContent = 'Arrange'; $('.pb-arrange').classList.remove('sun'); }
    root.classList.add('wild'); root.classList.remove('away');
    root.dataset.time = tod; root.dataset.season = '';
    const wn = $('.pb-where');
    if (wn.textContent !== ex.name) wn.textContent = ex.name;
    $('.pb-when').textContent = TOD_WORD[tod];   // (hidden out here: the time leads the status line instead)
    fitWhere();
    if (backdropEl.dataset.key !== 'wild' + wild + tod) {
      backdropEl.innerHTML = wildernessSVG(wild, { timeOfDay: tod }); backdropEl.dataset.key = 'wild' + wild + tod;
      // snow drifting past the hide's window in Hokkaido (the same falling snow as a winter porch)
      $('.pb-sfx').innerHTML = wild === 'hokkaido_marsh' ? seasonFxSVG('eastern_backyard', { season: 'winter', timeOfDay: tod }) : '';
    }
    $('.pb-hfx').innerHTML = '';
    porchEl.innerHTML = '';
    frameEl.innerHTML = wildernessSVG(wild, { timeOfDay: tod, layer: 'front' });
    itemsEl.innerHTML = ''; spotsEl.innerHTML = ''; $('.pb-moths').innerHTML = '';
    placements = {};
    $('.pb-empty-note').hidden = true;
    wildKey = '';
    syncWild(s);
    return true;
  }
  function syncWild(s) {
    const wild = wildId(s), xs = wild ? E.expeditionStatus(s, now()) : null;
    const key = xs ? JSON.stringify([wild, xs.sightings, xs.newSightings, !!(xs.signs && xs.signs.available)]) : '';
    if (key === wildKey) return;
    const before = wildKey ? new Set(JSON.parse(wildKey)[1]) : null;   // a bird revealed while we watch rustles in
    wildKey = key;
    wildEl.innerHTML = '';
    if (!xs) return;
    wildEl.dataset.x = wild;   // the first finds' silhouettes take this place's own dark (styles/porch.css)
    const spots = WILD_SPOTS[wild] || {}, fresh = new Set(xs.newSightings), words = legendWords(wild);
    for (const id of xs.sightings) {
      const b = EXPEDITION_BIRD_BY_ID[id], sp = spots[id];
      if (!b || !sp) continue;
      const isNew = !!before && !before.has(id), hh = sp.w * W / H;
      let el;
      if (fresh.has(id) && b.legend) {
        // the legend's first find is not even drawn: only a sign of it with a small "?" where it showed up ("something at the stream")
        const q = WILD_Q[wild] || { x: sp.x, y: sp.y - hh / 2 };
        const big = wildSignSVG(wild, { timeOfDay: E.timeOfDay(now()) });   // a sign drawn into the scene itself (eyes in the elm...)
        if (big) wildEl.appendChild(h(big));
        el = h(`<button class="pb-wq${isNew ? ' fresh' : ''}${big ? ' scene' : ''}" data-x="${esc(wild)}" style="left:${(q.x * 100).toFixed(2)}%;top:${(q.y * 100).toFixed(2)}%" aria-label="${esc(cap(words.spot))}">${big ? '' : WQ_SIGN[wild] || ''}<i class="pb-wq-mark" aria-hidden="true">?</i></button>`);
        el.onclick = e => { e.stopPropagation(); note(cap(words.sighting)); };
      } else {
        const found = !fresh.has(id);
        const label = found ? `${b.name}, found on an earlier expedition` : `A bird I haven't found before: ${hintLine(b)}`;
        el = h(`<button class="pb-wbird${found ? '' : ' secret'}${isNew ? ' fresh' : ''}" style="left:${((sp.x - sp.w / 2) * 100).toFixed(2)}%;top:${((sp.y - hh) * 100).toFixed(2)}%;width:${(sp.w * 100).toFixed(2)}%;height:${(hh * 100).toFixed(2)}%" aria-label="${esc(label)}">
          ${HOVERING.has(id) ? '' : '<i class="pb-wshadow" aria-hidden="true"></i>'}${expeditionBirdSVG(id, { size: 96, found, flip: !!sp.flip, prop: false })}${found ? '' : `<i class="pb-wmark" style="${markAt(id, !!sp.flip)}" aria-hidden="true">?</i>`}</button>`);
        el.onclick = e => {
          e.stopPropagation();
          if (!reduceMotion()) { el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); }
          note(found ? `${cap(/'s /.test(b.name) ? b.name : 'the ' + b.name)} again. I got it on film; the footage pays when I'm home.` : `Something ${hintLine(b)}... a ${hintWord(b)} bird I haven't found before. I'll know for sure when I open the field notes.`);
        };
      }
      wildEl.appendChild(el);
    }
    // "Signs in the snow" (1.30.0): a line of fresh fish owl prints along the near bank while the round can be played;
    // tapping them opens it (a see-through button over the prints: no text in the scene)
    if (xs.signs && xs.signs.available && BANK_MARK[wild]) {
      const m = BANK_MARK[wild], tod = E.timeOfDay(now());
      wildEl.appendChild(h(bankMarkSVG(wild, { timeOfDay: tod })));
      const tag = h(`<button class="pb-sg-mark" style="left:${((m.x - m.w / 2) * 100).toFixed(2)}%;top:${((m.y - m.h / 2) * 100).toFixed(2)}%;width:${(m.w * 100).toFixed(2)}%;height:${(m.h * 100).toFixed(2)}%" aria-label="Fresh prints on the bank, huge ones. Walk the bank: Signs in the snow"></button>`);
      tag.onclick = e => { e.stopPropagation(); openTracking(); };
      wildEl.appendChild(tag);
    }
  }
  /** The tracking round's sheet (js/screens/signs.js); afterwards the marker goes and the panel says how it went. */
  function openTracking() {
    if (!wildId()) return;
    const sh = openSigns({ open: html => openMySheet(html), store, now, onDone: () => { wildKey = ''; wildPanelKey = ''; } });
    if (!sh) note('No fresh signs on the bank just now.');
  }

  // ── birds ──
  function perchPoint(v, mirror = false) {
    if (v.spot === 'night') { const p = NIGHT_PERCH[(v.perch || 0) % NIGHT_PERCH.length]; return { x: p.x, y: p.y, flip: mirror ? !p.flip : p.flip, row: 1 }; }
    const pl = placements[v.spot];
    if (!pl) return null;
    if (isRoost(v)) return { x: pl.left + OWL_BOX_DOOR.x * pl.width, y: pl.top + (OWL_BOX_DOOR.y + OWL_BOX_DOOR.r * 1.6) * pl.height, flip: false, row: pl.row };
    const perch = ITEM_PERCH[v.itemId] || { x: 0.5, y: 0.3 };
    let px = mirror ? 1 - perch.x : perch.x, flip = false;
    if (v.spot === 'feeder') {
      ({ px, flip } = feederSeat(v));
      px += feederRoom(v);
    } else {
      flip = pl.anchor.x > 0.55 ? hash01(v.id) < 0.8 : hash01(v.id) < 0.2;
      if (mirror) flip = !flip;
      // on a two-seat piece the first bird faces the other seat
      const s2 = ITEM_PERCH2[v.itemId];
      if (s2) flip = (mirror ? 1 - s2.x : s2.x) < px;
    }
    const pt = { x: pl.left + px * pl.width, y: pl.top + perch.y * pl.height, flip, row: pl.row };
    // two-seat pieces (bench, bath, mat...): the second bird sits on the piece's other seat and faces the first
    const seat2 = ITEM_PERCH2[v.itemId];
    if (v.spot !== 'feeder' && seat2) {
      // a small two-seat piece (dust bath, mat): the seats sit far enough apart for two birds side by side
      const x1 = mirror ? 1 - perch.x : perch.x, x2r = mirror ? 1 - seat2.x : seat2.x;
      const half = Math.max(Math.abs(x2r - x1) / 2, SEAT_GAP / 2 / pl.width), mid = (x1 + x2r) / 2, dir = x2r >= x1 ? 1 : -1;
      if ((v.perch || 0) === 0) { pt.x = pl.left + (mid - dir * half) * pl.width; pt.flip = dir < 0; }
    }
    if (v.spot !== 'feeder' && (v.perch || 0) > 0 && seat2) {
      const x1 = mirror ? 1 - perch.x : perch.x, x2r = mirror ? 1 - seat2.x : seat2.x;
      const half = Math.max(Math.abs(x2r - x1) / 2, SEAT_GAP / 2 / pl.width), dir = x2r >= x1 ? 1 : -1;
      const x2 = (x1 + x2r) / 2 + dir * half;
      pt.x = pl.left + x2 * pl.width; pt.y = pl.top + seat2.y * pl.height;
      pt.flip = x2 > px;
    } else if (v.spot !== 'feeder' && (v.perch || 0) > 0) {
      const dx = pt.x > 0.5 ? -SEAT2_DX : SEAT2_DX;
      pt.x += mirror ? -dx : dx; pt.y -= 0.006;
      pt.flip = (mirror ? -dx : dx) > 0;
    }
    return pt;
  }
  /** A feeder seat as the tray lays it out: x along the piece (box fraction) and which way the bird faces. */
  function feederSeat(v) {
    const perch = ITEM_PERCH[v.itemId] || { x: 0.5, y: 0.3 };
    const n = (ITEM_BY_ID[v.itemId] && ITEM_BY_ID[v.itemId].perches) || 2;
    // a long tray seats a full house end to end, tails over the rim, instead of shoulder to shoulder
    const a = n >= 3 && TRAY_END[v.itemId] != null ? TRAY_END[v.itemId] : perch.x, b = 1 - a;
    const order = n <= 1 ? [0] : [0, n - 1, ...Array.from({ length: n - 2 }, (_, k) => k + 1)];
    const slot = order[(v.perch || 0) % n] ?? 0;
    const px = n <= 1 ? a : a + (b - a) * slot / (n - 1);
    return { px, flip: px > 0.52, end: Math.min(a, TRAY_END[v.itemId] ?? a) };   // end: the farthest out a bird can stand (a tray's rim; a tube's or cage's own end perches)
  }
  /** Room for big birds on the feeder: neighbours that face each other are moved apart until one's bill (and
   *  anything in it: the jay's acorn) stays off the other's face, the row kept centred and in the picture.
   *  Small and medium birds keep their seats. Returns the shift along the piece (box fraction). */
  function feederRoom(v) {
    const pl = placements.feeder, vs = st().visitors.filter(x => x.spot === 'feeder');
    if (!pl || vs.length < 2) return 0;
    const k = pl.row === 0 ? 0.85 : 1, end = feederSeat(v).end;
    const row = vs.map(x => {
      const { px, flip } = feederSeat(x), bw = birdW(x.speciesId) * k, an = birdAnchor(x.speciesId, { flip }).x, held = birdHeldReach(x.speciesId) * bw;
      // how far its face reaches from its feet toward the side it faces: most of its box (the head and bill), plus anything it holds
      return { id: x.id, flip, x0: pl.left + px * pl.width, x: pl.left + px * pl.width, front: 0.8 * (flip ? an : 1 - an) * bw + held, l: an * bw, r: (1 - an) * bw };
    }).sort((p, q) => p.x0 - q.x0 || (p.id < q.id ? -1 : 1));
    // only a face-to-face pair needs room (a bill over a neighbour's tail is just a full tray)
    for (let i = 1; i < row.length; i++) row[i].x = Math.max(row[i].x, row[i].x0 - row[i - 1].x0 + row[i - 1].x, !row[i - 1].flip && row[i].flip ? row[i - 1].x + row[i - 1].front + row[i].front : -1);
    if (row.every(r => r.x === r.x0)) return 0;
    const mean = key => row.reduce((t, r) => t + r[key], 0) / row.length;
    let d = mean('x0') - mean('x');
    const lo = Math.min(...row.map(r => r.x + d - r.l)), hi = Math.max(...row.map(r => r.x + d + r.r));
    if (hi > 0.99) d -= Math.min(hi - 0.99, Math.max(0, lo - 0.01)); else if (lo < 0.01) d += Math.min(0.01 - lo, Math.max(0, 0.99 - hi));
    const me = row.find(r => r.id === v.id);
    if (!me) return 0;
    const x = Math.max(pl.left + end * pl.width, Math.min(pl.left + (1 - end) * pl.width, me.x + d));   // never off the end of the tray
    return (x - me.x0) / pl.width;
  }
  function birdBox(v, pt) {
    const bird = BIRD_BY_ID[v.speciesId];
    const bw = birdW(v.speciesId) * (pt.row === 0 ? 0.85 : 1);
    const an = birdAnchor(v.speciesId, { flip: pt.flip });
    return { bw, an, left: pt.x - an.x * bw };
  }
  function positionBird(b, v) {
    if (!v) return;
    let pt = perchPoint(v);
    if (!pt) { b.el.style.display = 'none'; return; }
    b.el.style.display = '';
    // a perch near the edge of the porch would push the bird out of frame: use the item's other side
    let box = birdBox(v, pt);
    const out = bx => Math.max(0, 0.01 - bx.left) + Math.max(0, bx.left + bx.bw - 0.99);
    if (v.spot !== 'feeder' && ITEM_PERCH2[v.itemId]) {
      // a two-seat piece flips as a whole, so its two birds never end up on the same seat
      const cost = m => [0, 1].reduce((sum, p) => { const w = { ...v, perch: p }; return sum + out(birdBox(w, perchPoint(w, m))); }, 0);
      if (cost(true) < cost(false)) { pt = perchPoint(v, true); box = birdBox(v, pt); }
    } else if (v.spot === 'feeder' && out(box) > 0) {
      // the end seat of a long tray near the post: shuffle along the tray so the bird stays in the picture
      const dx = Math.max(0, 0.01 - box.left) - Math.max(0, box.left + box.bw - 0.99);
      pt = { ...pt, x: pt.x + dx }; box = birdBox(v, pt);
    } else if (v.spot !== 'feeder' && out(box) > 0) {
      const pt2 = perchPoint(v, true), box2 = birdBox(v, pt2);
      if (out(box2) < out(box)) { pt = pt2; box = box2; }
    }
    if (v.spot !== 'feeder' && out(box) > 0) {
      // still poking out of the print (a big bird on a piece near the edge, like a robin on the bird bath, whose
      // fluttering pose fills its whole box): slide it along the piece just far enough to stay in the picture
      const dx = Math.max(0, 0.01 - box.left) - Math.max(0, box.left + box.bw - 0.99);
      pt = { ...pt, x: pt.x + dx }; box = birdBox(v, pt);
    }
    let { bw } = box;
    const { an } = box;
    bw *= b.scale || 1;   // a crowded seat: drawn a little smaller, feet still on the perch (see declutter)
    // a bird on a piece hanging high under the beam must not poke out of the top of the picture (short
    // screens crop a little sky): a big bird there is drawn a bit smaller, feet still on its perch
    const vis = visibleTop() + 0.012, head = BIRD_HEAD * bw * W / H;
    if (pt.y - head < vis) bw *= Math.max(0.5, (pt.y - vis) / head);
    const bh = bw * W / H;
    b.flip = pt.flip;
    b.el.style.left = (pt.x - an.x * bw) * 100 + '%';
    b.el.style.top = (pt.y - an.y * bh) * 100 + '%';
    b.el.style.width = bw * 100 + '%';
    b.el.style.height = bh * 100 + '%';
    b.el.classList.toggle('flip', pt.flip);
    // nearer the viewer (lower feet) is drawn in front, so a crowd overlaps the way a real one would
    b.el.style.zIndex = String(100 + Math.round(Math.max(0, Math.min(1, pt.y)) * 100));
    b.box = { left: pt.x - an.x * bw, top: pt.y - an.y * bh, w: bw, h: bh };
    // how far it may rise on its way in or out before the top of the picture (in bird heights), and
    // whether its tags and calls should hang below its head instead of above
    const room = (b.box.top - vis) / bh;
    // (the fly-in starts at 70% scale, which already brings its top edge ~0.15 of a height lower)
    b.el.style.setProperty('--rise', `${-Math.round(Math.min(3.2, Math.max(0, room + 0.12)) * 100)}%`);
    b.el.style.setProperty('--hop', `${-Math.round(Math.min(0.18, Math.max(0, room)) * 100)}%`);
    b.el.classList.toggle('high', room < 0.45);
  }
  /** A busy porch: birds whose bodies pile onto each other are drawn a little smaller (never moved off
   *  their perch), so a full feeder or a shared bench reads as a crowd, not a heap. */
  function declutter(s) {
    const list = [];
    for (const [vid, b] of birdEls) {
      const v = s.visitors.find(x => x.id === vid);
      if (!v) continue;
      if (b.scale && b.scale !== 1) { b.scale = 1; positionBird(b, v); }
      if (b.box && b.el.style.display !== 'none') list.push({ b, v, r: body(b.box) });
    }
    function body(bx) { return { l: bx.left + bx.w * 0.24, r: bx.left + bx.w * 0.76, t: bx.top + bx.h * 0.22, b: bx.top + bx.h * 0.92 }; }
    const area = r => (r.r - r.l) * (r.b - r.t);
    for (const a of list) {
      let crowd = 0;
      for (const o of list) {
        if (o === a) continue;
        const ov = Math.max(0, Math.min(a.r.r, o.r.r) - Math.max(a.r.l, o.r.l)) * Math.max(0, Math.min(a.r.b, o.r.b) - Math.max(a.r.t, o.r.t));
        crowd += ov / Math.min(area(a.r), area(o.r));
      }
      a.scale = Math.max(0.7, Math.min(1, 1 - 0.32 * crowd));
    }
    for (const a of list) if (a.scale < 0.99) { a.b.scale = a.scale; positionBird(a.b, a.v); }
  }
  /** The top of the visible part of the scene, as a fraction of the design box (short screens crop sky). */
  function visibleTop() {
    const sr = scene.getBoundingClientRect(), br = boxEl.getBoundingClientRect();
    return br.height > 0 ? Math.max(0, (sr.top - br.top) / br.height) : 0.04;
  }
  // Christmas: about one visitor in four comes in a tiny Santa hat (the same bird keeps it for its whole visit)
  // about one visitor in four wears a holiday hat: a Santa hat from December 16 to 30, a party hat on December 31 and
  // January 1 (js/data/holidays.js HATS); a preview shows its holiday's hat
  function hatsNow() { const pv = getPreview(); if (pv) return HATS.filter(x => x.holiday === pv.holiday).map(x => x.id); return hatsOn(where(), now(), st().holidays); }
  const hatOf = (v) => (v ? visitorHat(v.id, where(), now(), st().holidays, hatsNow()) : undefined);   // v14: the hats of the place you are staying   // its photos keep it (engine storePhoto)
  function drawPose(b, v, pose) {
    const hat = hatOf(v);
    if (b.pose === pose && b.drawnFlip === b.flip && b.drawnHat === hat) return;
    b.pose = pose; b.drawnFlip = b.flip; b.drawnHat = hat;
    if (isRoost(v)) { b.art.innerHTML = ''; b.el.dataset.pose = pose; b.el.classList.add('roost'); return; }   // the owl box draws the face in its door
    b.art.innerHTML = birdSVG(v.speciesId, { pose, size: 64, flip: b.flip, props: false, bath: bathAt(v.itemId), variant: b.look || undefined, morph: b.morph, hat });
    b.el.dataset.pose = pose;
    // over the dust bath a fluttering bird hangs a little higher, so its wingtips stay clear of the dish
    if (bathAt(v.itemId) === 'dust') b.el.dataset.bath = 'dust'; else delete b.el.dataset.bath;
  }
  function addBird(v, t, animate) {
    const bird = BIRD_BY_ID[v.speciesId];
    const el = h(`<button class="pb-bird" data-vid="${v.id}" aria-label="${esc(birdName(v.speciesId))}${(BIRD_BY_ID[v.speciesId] || {}).rarity >= 4 ? ', a rare visitor' : ''}: tap to look closer">
      <span class="pb-bird-move"><span class="pb-bird-bob"><span class="pb-bird-art"></span></span></span></button>`);
    const bob = el.querySelector('.pb-bird-bob');
    const r = hash01(v.id + 'b');
    bob.style.animationDelay = `-${(r * 3).toFixed(2)}s`;
    bob.style.animationDuration = `${(2.6 + r * 1.4).toFixed(2)}s`;
    el.querySelector('.pb-bird-art').style.animationDelay = `${(2 + hash01(v.id + 'h') * 7).toFixed(2)}s`;
    const b = { el, art: el.querySelector('.pb-bird-art'), pose: null, size: bird && bird.size, speciesId: v.speciesId, look: E.visitorLook(v), morph: v.morph || undefined };
    if (E.femaleLook(b.look)) el.setAttribute('aria-label', `${birdName(v.speciesId)} (female)${(BIRD_BY_ID[v.speciesId] || {}).rarity >= 4 ? ', a rare visitor' : ''}: tap to look closer`);
    if (b.morph) { el.classList.add('rare'); if (animate && t - v.arrivedAt < 60000) el.classList.add('rare-new'); el.setAttribute('aria-label', `A ${RARE_LOOK_NAMES[b.morph].toLowerCase()} ${birdName(v.speciesId)}, a rare look: tap to look closer`); }
    if (v.wanderer) {   // v15: the bird you came to chase, a long way from home: a postmark and an airmail tag, not the rare-look gold
      el.classList.add('wanderer');
      if (animate && t - v.arrivedAt < 60000) el.classList.add('wanderer-new');
      el.querySelector('.pb-bird-move').appendChild(h(`<span class="pb-wander-tag" aria-hidden="true">far from home</span>`));
      el.setAttribute('aria-label', `The ${birdName(v.speciesId)} you came to find, a long way from home: tap to look closer`);
    }
    birdEls.set(v.id, b);
    if (firstVisit.has(v.id)) markNew(b, animate);
    positionBird(b, v);
    drawPose(b, v, E.visitorPose(v, t));
    // the same species waiting on the railing: it is the one that just came down
    const fromYard = yard.get(v.speciesId);
    let fromRect = null;
    if (fromYard) { fromRect = fromYard.el.getBoundingClientRect(); fromYard.el.remove(); yard.delete(v.speciesId); }
    if (holding()) { el.classList.add('held'); held.push(v.id); }
    else if (animate && fromRect && fromRect.width && !reduceMotion()) flyFromRect(b, fromRect);
    else if (animate) el.classList.add(hash01(v.id + 'side') < 0.5 ? 'arrive-l' : 'arrive-r');
    el.onclick = e => { e.stopPropagation(); if (arranging) return; poke(el, v.speciesId); setTimeout(() => { if (mounted) openBirdCard(v.id); }, reduceMotion() ? 0 : 380); };
    birdsEl.appendChild(el);
  }
  /** Hop down from the railing (fromRect, screen px) onto the bird's perch. */
  function flyFromRect(b, fromRect) {
    const mv = b.el.querySelector('.pb-bird-move');
    requestAnimationFrame(() => {
      const to = b.el.getBoundingClientRect();
      if (!to.width) return;
      const dx = fromRect.left + fromRect.width / 2 - (to.left + to.width / 2), dy = fromRect.bottom - to.bottom, sc = fromRect.width / to.width;
      // the arc's high point stays below the top of the picture
      const br = boxEl.getBoundingClientRect(), room = b.box ? (b.box.top - visibleTop()) * br.height : 46;
      const midY = Math.max(dy * 0.45 - 46, Math.min(0, -room));
      mv.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(${sc})` },
        { transform: `translate(${dx * 0.45}px, ${midY}px) scale(${(sc + 1) / 2})`, offset: 0.5 },
        { transform: 'translate(0, -8%)', offset: 0.85 },
        { transform: 'none' }], { duration: 950, easing: 'cubic-bezier(.3,.6,.4,1)' });
    });
  }
  /** A tap on a bird in the scene: it hops and calls back before anything else happens. */
  function poke(el, speciesId) {
    if (reduceMotion()) return;
    el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop');
    const call = shortCall(BIRD_BY_ID[speciesId]?.call);
    el.querySelectorAll('.pb-call').forEach(c => c.remove());
    const c = h(`<span class="pb-call ${el.classList.contains('flip') ? 'flip' : ''}" aria-hidden="true">${esc(call)}${/[!?]$/.test(call) ? '' : '!'}</span>`);
    el.appendChild(c);
    setTimeout(() => c.remove(), 1700);
  }
  // a first-ever visitor gets a sparkle and a little "new!" tag in the scene (no text over the top)
  const SPARK = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 0l2.2 7.8L20 10l-7.8 2.2L10 20l-2.2-7.8L0 10l7.8-2.2z" fill="#ffe27a" stroke="#b07a18" stroke-width="1"/></svg>';
  function markNew(b, burst = true) {
    if (b.el.querySelector('.pb-new')) return;
    b.el.classList.add('is-new');
    b.el.insertAdjacentHTML('beforeend', `<span class="pb-new">new!</span>${burst && !reduceMotion() ? `<span class="pb-sparkles" aria-hidden="true"><i>${SPARK}</i><i>${SPARK}</i><i>${SPARK}</i><i>${SPARK}</i></span>` : ''}`);
    const sp = b.el.querySelector('.pb-sparkles'); if (sp) setTimeout(() => sp.remove(), 3200);
    b.el.setAttribute('aria-label', b.el.getAttribute('aria-label').replace(':', ' (first visit!):'));
  }
  function removeBird(vid) {
    const b = birdEls.get(vid);
    if (!b) return;
    birdEls.delete(vid);
    held = held.filter(x => x !== vid);
    if (reduceMotion() || b.el.classList.contains('held')) { b.el.remove(); return; }
    b.el.classList.remove('arrive-l', 'arrive-r', 'hop');
    b.el.style.pointerEvents = 'none';
    // an unhurried bird often just hops up to the railing for a while before it goes (it is pausing nearby)
    const t = now();
    const waitingIds = new Set(E.waitingBirds(st(), t).map(w => w.speciesId));
    const resting = [...yard.keys()].filter(id => !waitingIds.has(id)).length + yardReserve.size;
    if (!b.el.classList.contains('startled') && !BIRD_BY_ID[b.speciesId]?.night && E.timeOfDay(t) !== 'night' && !yard.has(b.speciesId) && hash01(vid + 'rail') < 0.6 && resting < 1 && yard.size < 5) {
      const x = yardSpot(b.box ? b.box.left + b.box.w / 2 : 0.5);
      if (x != null) {
        const box = yardBox(b.speciesId, x), br = boxEl.getBoundingClientRect(), from = b.el.getBoundingClientRect();
        if (br.width && from.width) {
          const tx = br.left + (box.left + box.w / 2) * br.width, ty = br.top + (box.top + box.h) * br.height;
          const dx = tx - (from.left + from.width / 2), dy = ty - from.bottom, sc = box.w * br.width / from.width;
          yardReserve.set(b.speciesId, x);
          b.art.innerHTML = birdSVG(b.speciesId, { pose: 'fly', size: 64, flip: dx < 0, variant: b.look || undefined, morph: b.morph, hat: b.drawnHat });
          const a = b.el.querySelector('.pb-bird-move').animate([
            { transform: 'none' }, { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 40}px) scale(${(1 + sc) / 2})`, offset: 0.5 },
            { transform: `translate(${dx}px, ${dy}px) scale(${sc})` }], { duration: 900, easing: 'cubic-bezier(.4,.2,.5,1)', fill: 'forwards' });
          a.onfinish = () => {
            b.el.remove(); yardReserve.delete(b.speciesId);
            if (!mounted || yard.has(b.speciesId) || st().visitors.some(v => v.speciesId === b.speciesId)) return;
            addYardBird(b.speciesId, x, false, Math.min(st().cooldowns[b.speciesId] || 0, now() + 150000));
          };
          setTimeout(() => b.el.remove(), 1600);
          return;
        }
      }
    }
    b.el.classList.add(b.flip ? 'leave-l' : 'leave-r');
    setTimeout(() => b.el.remove(), 1100);
  }
  function syncBirds(s, t, animate = true) {
    const seen = new Set();
    for (const v of s.visitors) {
      seen.add(v.id);
      const b = birdEls.get(v.id);
      if (!b) addBird(v, t, animate && t - v.arrivedAt < 4000);
      else { drawPose(b, v, E.visitorPose(v, t)); }
    }
    let gone = false;
    for (const vid of [...birdEls.keys()]) if (!seen.has(vid)) { removeBird(vid); gone = true; }
    if (gone || seen.size !== lastOccupied) declutter(s);
    if (gone || seen.size !== lastOccupied) markOccupied(s);
    // after the recap: everybody who is here flutters in, one after another
    if (held.length && !holding()) {
      const list = held; held = [];
      list.forEach((vid, i) => setTimeout(() => {
        const b = birdEls.get(vid); if (!b) return;
        b.el.classList.remove('held');
        if (!reduceMotion()) b.el.classList.add(hash01(vid + 'side') < 0.5 ? 'arrive-l' : 'arrive-r');
      }, 250 + i * 420));
      yardPause = performance.now() + 450 + list.length * 420;
    }
  }
  let lastOccupied = -1;
  /** Placed pieces nobody sits on sway, rock and spin a little by themselves. */
  function markOccupied(s) {
    lastOccupied = s.visitors.length;
    const taken = new Set(s.visitors.map(v => String(v.spot)));
    itemsEl.querySelectorAll('.pb-item').forEach(it => it.classList.toggle('occupied', taken.has(it.dataset.spot)));
  }

  // ── the railing: real birds only ──
  // Birds that found every seat taken wait on the railing (E.waitingBirds) and take the next seat that
  // comes free; when one lands, that very bird hops down onto its perch. As a light, honest ambient touch
  // one bird that has just left may pause on the railing for a moment (it really is resting nearby).
  const yard = new Map();        // speciesId -> {el, art, x, until, pose}
  const yardReserve = new Map(); // speciesId -> x, a porch bird on its way up to the railing
  const yardGone = new Map();    // speciesId -> when it last flew off the railing (no instant comebacks)
  let held = [], yardRefresh = false, yardPause = 0, yardFilled = false, yardLastAdd = 0, yardLastDrop = 0, yardSwing = null;
  const RAIL = PORCH_ANCHORS.railTop;
  const YARD_K = 0.17 / BIRD_W_REF;   // railing birds stand further back: the same real sizes, a little smaller
  const holding = () => !!(st().away || document.querySelector('.nt-recap'));
  function yardBox(speciesId, x) {
    const bird = BIRD_BY_ID[speciesId];
    const bw = birdW(speciesId) * YARD_K, bh = bw * W / H;
    const flip = x > 0.5 ? hash01(speciesId + 'f') < 0.75 : hash01(speciesId + 'f') < 0.25;
    const an = birdAnchor(speciesId, { flip });
    return { left: x - an.x * bw, top: RAIL + 0.004 - an.y * bh, w: bw, h: bh, flip };
  }
  /** The first time the porch shows a new souvenir: it glows, hops, and a note says where it came from. Waits for the
   *  away recap (or any sheet) to close first, so the moment isn't lost behind it. */
  function welcomeSouvenir() {
    let seen = [];
    try { seen = JSON.parse(localStorage.getItem(SOUV_SEEN_KEY) || '[]'); } catch {}
    const x = porchSouvenirs(st()).find(v => !seen.includes(v.souvenir.id));
    if (!x) return;
    let tries = 0;
    const go = () => {
      if (!mounted) return;
      const ov = document.getElementById('overlay');
      if (ov && ov.children.length && tries++ < 400) { setTimeout(go, 600); return; }
      const sv = root.querySelector(`.pb-souvenir[data-souvenir="${x.souvenir.id}"]`);
      if (!sv) return;
      try { localStorage.setItem(SOUV_SEEN_KEY, JSON.stringify([...seen, x.souvenir.id])); } catch {}
      sv.classList.remove('welcome'); void sv.offsetWidth; sv.classList.add('welcome');
      note(`The ${x.souvenir.name.toLowerCase()} from ${withThe(x.expedition.name)} has found its place on the porch rail.`);
    };
    setTimeout(go, 900);
  }
  /** Can a railing bird stand at x? Not behind a hanging swing, a tall piece, a porch bird or the post. */
  function railFree(x, ignore) {
    const half = 0.065;
    const blocks = [[0, 0.045], [0.875, 1]];
    const souv = porchSouvenirs(st());
    if (souv.length) blocks.push([0, Math.max(...souv.map(v => v.x)) + SOUV_W / 2 + 0.01]);   // the souvenirs on the rail
    for (const pl of Object.values(placements)) {
      if (pl.top < RAIL + 0.005 && pl.top + pl.height * 0.8 > RAIL - 0.105) blocks.push([pl.left + pl.width * 0.14, pl.left + pl.width * 0.86]);
    }
    for (const b of birdEls.values()) if (b.box && b.box.top < RAIL && b.box.top + b.box.h > RAIL - 0.13) blocks.push([b.box.left + b.box.w * 0.1, b.box.left + b.box.w * 0.9]);
    if (!blocks.every(([a, c]) => x + half <= a || x - half >= c)) return false;
    for (const [id, y] of yard) if (id !== ignore && Math.abs(y.x - x) < RAIL_GAP) return false;
    for (const [id, rx] of yardReserve) if (id !== ignore && Math.abs(rx - x) < RAIL_GAP) return false;
    return true;
  }
  /** The middle of the porch swing, or null when there is none. */
  function swingX() {
    const pl = placements[st().porch.spots.indexOf('porch_swing')];
    return pl ? pl.anchor.x : null;
  }
  const yardSpot = near => railSpot(x => railFree(x), { near, others: [...yard.values()].map(y => y.x), swing: swingX() });
  function yardTarget(s, t, fi) {
    const waiting = E.waitingBirds(s, t).length;
    return Math.min(5, waiting + (fi.empty ? 0 : 1));
  }
  function yardCandidates(s, t, fi) {
    const out = new Map();
    for (const w of E.waitingBirds(s, t)) out.set(w.speciesId, { waiting: true, until: w.until, score: 10 });
    if (fi.empty) return out;
    for (const r of E.visitChances(s, t)) {
      if (r.night) continue;   // an owl does not rest here: it flies off to hunt
      if (!r.enabled || r.present || yardReserve.has(r.speciesId) || out.has(r.speciesId)) continue;
      if (!(r.coolingUntil && r.coolingUntil > t)) continue;
      out.set(r.speciesId, { cooling: true, until: Math.min(r.coolingUntil, t + 150000), score: 1 + hash01(r.speciesId + Math.floor(t / 240000)) });
    }
    return out;
  }
  function yardPose(id, y, t) {
    if (E.timeOfDay(t) === 'night') return 'sleep';
    const k = Math.floor((t + hash01(id + 'p') * 12000) / 12000);
    return ['perch', 'sing', 'perch', 'fluff', 'peck', 'perch'][Math.floor(hash01(id + k) * 6)];
  }
  function addYardBird(id, x, animate, until) {
    const box = yardBox(id, x), { look, morph } = E.restingLook(st(), id, now());
    const el = h(`<button class="pb-ybird" data-species="${id}" aria-label="${esc(birdName(id))} on the railing: tap to say hello"
      style="left:${box.left * 100}%;top:${box.top * 100}%;width:${box.w * 100}%;height:${box.h * 100}%">
      <span class="pb-bird-move"><span class="pb-bird-bob"><span class="pb-bird-art"></span></span></span></button>`);
    if (box.flip) el.classList.add('flip');
    const r = hash01(id + 'yb');
    el.querySelector('.pb-bird-bob').style.animationDelay = `-${(r * 3).toFixed(2)}s`;
    const y = { el, art: el.querySelector('.pb-bird-art'), x, until, pose: null, flip: box.flip, look, morph };
    yard.set(id, y);
    drawYardPose(id, y, now());
    if (animate && !reduceMotion()) el.classList.add(x < 0.5 ? 'arrive-l' : 'arrive-r');
    el.onclick = e => { e.stopPropagation(); if (arranging) return; poke(el, id); note(yardWords(id)); };
    yardEl.appendChild(el);
  }
  function drawYardPose(id, y, t) {
    const pose = yardPose(id, y, t);
    if (pose === y.pose) return;
    y.pose = pose;
    y.art.innerHTML = birdSVG(id, { pose, size: 56, flip: y.flip, props: false, variant: y.look || undefined, morph: y.morph || undefined });
    y.el.dataset.pose = pose;
  }
  function yardLeave(id) {
    const y = yard.get(id);
    if (!y) return;
    yard.delete(id);
    yardGone.set(id, performance.now());
    if (reduceMotion()) { y.el.remove(); return; }
    y.el.style.pointerEvents = 'none';
    y.el.classList.remove('arrive-l', 'arrive-r');
    y.el.classList.add(y.x < 0.5 ? 'leave-l' : 'leave-r');
    y.el.removeAttribute('data-species');
    setTimeout(() => y.el.remove(), 1100);
  }
  function yardWords(id) {
    const s = st(), t = now(), name = birdName(id);
    const row = E.visitChances(s, t).find(r => r.speciesId === id);
    if (E.waitingBirds(s, t).some(w => w.speciesId === id)) return `The ${name} is waiting on the railing for a free seat. It hops down as soon as one comes free.`;
    if (E.timeOfDay(t) === 'night') return `The ${name} is dozing on the railing.`;
    if (!row) return `The ${name} is about the garden.`;
    const every = row.everyMs && isFinite(row.everyMs) ? ` It drops in about every ${shortTime(row.everyMs)}.` : '';
    if (row.coolingUntil && row.coolingUntil > t) return `The ${name} was just here and is resting nearby.${every}`;
    return `The ${name} is eyeing the porch.${every}`;
  }
  function syncYard(s, t) {
    if (wildId(s)) { for (const [id] of [...yard]) yardLeave(id); return; }   // v14: no railing out in the wild
    if (holding()) { yardFilled = true; yardRefresh = true; return; }   // after the recap they arrive one by one
    const rt = performance.now();
    if (rt < yardPause) return;
    const fi = E.feederInfo(s, t);
    const cands = yardCandidates(s, t, fi), target = yardTarget(s, t, fi);
    const swing = swingX(), beside = x => swing != null && swing !== yardSwing && Math.abs(x - swing) < SWING_CLEAR;   // a swing just hung next to a bird sends it off
    for (const [id, y] of [...yard]) if (!cands.has(id) || !railFree(y.x, id) || beside(y.x)) yardLeave(id);
    yardSwing = swing;
    for (const [id, y] of yard) drawYardPose(id, y, t);
    const expired = [...yard].filter(([, y]) => t > y.until).sort((a, b) => a[1].until - b[1].until);
    if (yardRefresh) {             // back from a long absence: the old crowd moves on, the recap's birds come by
      yardRefresh = false;
      for (const [id] of expired) yardLeave(id);
      expired.length = 0;
    }
    if (expired.length && (yard.size > target || rt - yardLastDrop > 8000)) { yardLeave(expired[0][0]); yardLastDrop = rt; }
    const first = !yardFilled;
    while (yard.size < target && (first || rt - yardLastAdd > 1300)) {
      const pick = [...cands].filter(([id]) => !yard.has(id) && !(rt - (yardGone.get(id) || -1e9) < 45000)).sort((a, b) => b[1].score - a[1].score)[0];
      if (!pick) break;
      const x = yardSpot(null);
      if (x == null) break;
      const [id, c] = pick;
      addYardBird(id, x, !first, c.until);
      yardLastAdd = rt;
      if (!first) break;
    }
    yardFilled = true;
  }

  // ── now and then a bird crosses the sky (just scenery) ──
  let skyTimer = null, skyN = 0;
  function skyFlyby() {
    skyTimer = setTimeout(skyFlyby, 16000 + hash01('sky' + skyN) * 22000);
    const s = st(), t = now();
    if (!mounted || document.hidden || reduceMotion() || (getPreview()?.timeOfDay || E.timeOfDay(t)) === 'night' || holding() || !s.homeList || !s.homeList.length || wildId(s)) return;
    // v14: on a stay the birds of that place fly past (day birds; the owls keep to the night)
    const ids = E.awayFromHome(s) ? (BIRDS_BY_REGION[where()] || []).filter(b => !b.night).map(b => b.id) : s.homeList.filter(id => !s.hidden[id]);
    const id = ids[Math.floor(hash01('skyb' + skyN++) * ids.length)];
    if (!id) return;
    const ltr = hash01('skyd' + skyN) < 0.5;
    const el = h(`<span class="pb-flyby" aria-hidden="true" style="top:${(10 + hash01('skyy' + skyN) * 18).toFixed(1)}%">${birdSVG(id, { pose: 'fly', size: 40, flip: !ltr })}</span>`);
    skyEl.appendChild(el);
    const w = skyEl.clientWidth, x = f => `translateX(${((ltr ? -0.12 + 1.16 * f : 1.04 - 1.16 * f) * w).toFixed(1)}px)`;   // moved by transform, so nothing is laid out again
    const a = el.animate([{ transform: `${x(0)} translateY(0)` }, { transform: `${x(0.3)} translateY(-14px)`, offset: 0.3 }, { transform: `${x(0.65)} translateY(8px)`, offset: 0.65 }, { transform: `${x(1)} translateY(-6px)` }],
      { duration: 6500 + hash01('skyt' + skyN) * 3000, easing: 'linear' });
    a.onfinish = () => el.remove();
  }
  skyTimer = setTimeout(skyFlyby, 5000);

  // ── Christmas Eve: Santa's sleigh crosses the sky now and then (6 PM on the 24th to 6 AM on the 25th, phone time),
  // far off and behind the porch frame like the birds. A preview of Christmas Eve sends him over every few seconds. ──
  let santaTimer = null, santaN = 0;
  function santaDue() {
    const pv = getPreview();
    if (pv) return pv.santa;
    return !wildId() && santaFlying(where(), now(), st().holidays);   // v14: over the place you are staying; never out in the wild
  }
  function santaTick() {
    const pv = getPreview();
    santaTimer = setTimeout(santaTick, pv && pv.santa ? 15000 : 60000 + hash01('santa' + santaN) * 90000);
    if (mounted && !document.hidden && !reduceMotion() && santaDue()) santaPass();
  }
  function santaPass() {
    const ltr = hash01('santad' + santaN++) < 0.6;
    const el = h(`<span class="pb-santa" aria-hidden="true" style="top:${(15 + hash01('santay' + santaN) * 6).toFixed(1)}%">${santaSVG({ flip: !ltr })}</span>`);
    skyEl.appendChild(el);
    const w = skyEl.clientWidth, x = f => `translateX(${((ltr ? -0.36 + 1.42 * f : 1.06 - 1.42 * f) * w).toFixed(1)}px)`;
    const a = el.animate([{ transform: `${x(0)} translateY(18px)` }, { transform: `${x(0.35)} translateY(-4px)`, offset: 0.35 }, { transform: `${x(0.7)} translateY(6px)`, offset: 0.7 }, { transform: `${x(1)} translateY(-16px)` }],
      { duration: 11000 + hash01('santat' + santaN) * 3000, easing: 'linear' });
    a.onfinish = () => el.remove();
  }
  santaTimer = setTimeout(santaTick, getPreview()?.santa ? 800 : 6000);

  // ── Lunar New Year: now and then a paper dragon glides across the sky, far off behind the porch frame. Rare (every few
  // minutes) so spotting one feels lucky; a preview of the holiday sends it over every quarter minute. ──
  let dragonTimer = null, dragonN = 0;
  function dragonDue() {
    const pv = getPreview();
    if (pv) return pv.holiday === 'lunar_new_year';
    return !wildId() && E.holidayOf(st(), now())?.id === 'lunar_new_year';
  }
  function dragonTick() {
    dragonTimer = setTimeout(dragonTick, getPreview() ? 15000 : 150000 + hash01('dragon' + dragonN) * 210000);
    if (mounted && !document.hidden && !reduceMotion() && dragonDue()) dragonPass();
  }
  function dragonPass() {
    const ltr = hash01('dragond' + dragonN++) < 0.5;
    const el = h(`<span class="pb-dragon" aria-hidden="true" style="top:${(17 + hash01('dragony' + dragonN) * 8).toFixed(1)}%">${dragonSVG({ flip: !ltr, phase: hash01('dragonp' + dragonN) * 6 })}</span>`);
    skyEl.appendChild(el);
    const w = skyEl.clientWidth, x = f => `translateX(${((ltr ? -0.5 + 1.6 * f : 1.1 - 1.6 * f) * w).toFixed(1)}px)`;
    const a = el.animate([{ transform: `${x(0)} translateY(10px)` }, { transform: `${x(0.25)} translateY(-8px)`, offset: 0.25 }, { transform: `${x(0.5)} translateY(6px)`, offset: 0.5 }, { transform: `${x(0.75)} translateY(-6px)`, offset: 0.75 }, { transform: `${x(1)} translateY(4px)` }],
      { duration: 16000 + hash01('dragont' + dragonN) * 4000, easing: 'linear' });
    a.onfinish = () => el.remove();
  }
  dragonTimer = setTimeout(dragonTick, getPreview() ? 900 : 9000);

  // ── World Migratory Bird Day: now and then a big flock crosses the sky far off, a long loose skein of small birds.
  // Rare like the dragon; a preview of the day sends one every quarter minute. ──
  let flockTimer = null, flockN = 0;
  function flockDue() {
    const pv = getPreview();
    if (pv) return pv.holiday === 'migratory_bird_day';
    return !wildId() && E.holidayOf(st(), now())?.id === 'migratory_bird_day';
  }
  function flockTick() {
    flockTimer = setTimeout(flockTick, getPreview() ? 15000 : 120000 + hash01('flock' + flockN) * 180000);
    if (mounted && !document.hidden && !reduceMotion() && flockDue()) flockPass();
  }
  function flockPass() {
    const ltr = hash01('flockd' + flockN++) < 0.5;
    const el = h(`<span class="pb-flock" aria-hidden="true" style="top:${(14 + hash01('flocky' + flockN) * 10).toFixed(1)}%">${flockSVG({ flip: !ltr, seed: flockN })}</span>`);
    skyEl.appendChild(el);
    const w = skyEl.clientWidth, x = f => `translateX(${((ltr ? -0.65 + 1.7 * f : 1.05 - 1.7 * f) * w).toFixed(1)}px)`;
    const a = el.animate([{ transform: `${x(0)} translateY(8px)` }, { transform: `${x(0.5)} translateY(-6px)`, offset: 0.5 }, { transform: `${x(1)} translateY(4px)` }],
      { duration: 22000 + hash01('flockt' + flockN) * 6000, easing: 'linear' });
    a.onfinish = () => el.remove();
  }
  flockTimer = setTimeout(flockTick, getPreview() ? 900 : 12000);

  // ── Halloween: a few bats flap across at dusk and after dark, every minute or two; and at night, rarely (every quarter
  // hour or so), a witch on her broom crosses the sky at the height of the moon. A preview sends them more often. ──
  let batTimer = null, batN = 0, witchAt = 0;
  function halloweenTod() {
    const pv = getPreview();
    if (pv) return pv.holiday === 'halloween' ? pv.timeOfDay : null;
    return !wildId() && E.holidayOf(st(), now())?.id === 'halloween' ? E.timeOfDay(now()) : null;
  }
  function batTick() {
    const pv = getPreview(), tod = halloweenTod();
    batTimer = setTimeout(batTick, pv ? 9000 : 60000 + hash01('bat' + batN) * 60000);
    if (!mounted || document.hidden || reduceMotion() || !(tod === 'dusk' || tod === 'night')) return;
    const witchDue = tod === 'night' && (pv ? batN % 2 === 1 : now() - witchAt > 900000 && hash01('witch' + batN) < 0.3);
    if (witchDue) { witchAt = now(); witchPass(); batN++; } else batsPass();
  }
  function crossSky(el, ltr, ms, bob, over = 0.4) {
    skyEl.appendChild(el);
    const w = skyEl.clientWidth, x = f => `translateX(${((ltr ? -over + (1 + 2 * over) * f : 1 + over - (1 + 2 * over) * f) * w).toFixed(1)}px)`;
    const a = el.animate([{ transform: `${x(0)} translateY(${bob}px)` }, { transform: `${x(0.5)} translateY(${-bob}px)`, offset: 0.5 }, { transform: `${x(1)} translateY(${bob * 0.5}px)` }], { duration: ms, easing: 'linear' });
    a.onfinish = () => el.remove();
  }
  function batsPass() {
    const ltr = hash01('batd' + batN++) < 0.5;
    crossSky(h(`<span class="pb-bats" aria-hidden="true" style="top:${(12 + hash01('baty' + batN) * 16).toFixed(1)}%">${batsSVG({ flip: !ltr, seed: batN })}</span>`), ltr, 7000 + hash01('batt' + batN) * 3000, 14);
  }
  function witchPass() {
    // at the moon's height (the moon sits where the sun does by day)
    const ltr = hash01('witchd' + batN) < 0.5, top = Math.max(4, moonSpot(where()).y * 100 - 6);
    crossSky(h(`<span class="pb-witch" aria-hidden="true" style="top:${top.toFixed(1)}%">${witchSVG({ flip: !ltr })}</span>`), ltr, 9000, 4, 0.3);
  }
  batTimer = setTimeout(batTick, getPreview() ? 900 : 15000);

  // ── fireworks: New Year's Eve and New Year's night at dusk and after dark (busiest round midnight), bursting far off
  // in the sky behind the porch frame. A preview of the holiday at dusk or night shows them too. ──
  let fwTimer = null, fwN = 0;
  function fireworksNow() {
    const pv = getPreview();
    if (pv) { const ph = HOLIDAY_BY_ID[pv.holiday]; return ph && (ph.fireworks || ph.fireworksNights) && (pv.timeOfDay === 'dusk' || pv.timeOfDay === 'night') ? { holiday: pv.holiday, busy: true, finale: !!ph.fireworks && pv.timeOfDay === 'night' } : null; }
    return wildId() ? null : fireworksOn(where(), now(), st().holidays);
  }
  function fwTick() {
    const fw = fireworksNow(), finale = fw && fw.finale;
    fwTimer = setTimeout(fwTick, !fw ? 30000 : finale ? 1100 + hash01('fwt' + fwN) * 500 : (fw.busy ? 1300 : 2400) + hash01('fwt' + fwN) * (fw.busy ? 900 : 3600));
    if (!fw || !mounted || document.hidden || reduceMotion()) return;
    burst(fw.holiday);
    // when it is busy, now and then a second burst goes up on the other side (one or two in the sky at a time)
    if (fw.busy && hash01('fw2' + fwN) < (finale ? 0.6 : 0.35)) setTimeout(() => mounted && burst(fw.holiday), 180 + hash01('fwd' + fwN) * 320);
  }
  function burst(holiday) {
    const n = fwN++, pal = FIREWORK_COLORS[holiday] || FIREWORK_COLORS.new_year;
    let colors = pal[Math.floor(hash01('fwc' + n) * pal.length)]; const kind = FIREWORK_KINDS[Math.floor(hash01('fwk' + n) * FIREWORK_KINDS.length)];
    // across the open sky left of the moon and the feeder bracket (the right third), each at its own height under the
    // year banner and the porch lights. Bigger as the year turns.
    const box = skyEl.getBoundingClientRect(), hFrac = box.height ? box.width / box.height : 0.7, big = fireworksNow()?.finale ? 1.1 : 1;
    // high on either side of the year banner, taking turns: below the spirals out to the left, or below its right end short of the moon
    // New Year's: the left ones big and gold, the right ones smaller and silver-white, so two never look alike
    const left = n % 2 === 0, ny = holiday === 'new_year', w = (ny ? (left ? 15 + hash01('fws' + n) * 4 : 9 + hash01('fws' + n) * 3) : (holiday === 'bonfire_night' ? 7 + hash01('fws' + n) * 4 : 11 + hash01('fws' + n) * 6)) * big;   // Bonfire Night's are smaller, far off over the village
    if (ny) colors = left ? (hash01('fwg' + n) < 0.5 ? ['#ffd76a', '#fff6dc'] : ['#f2c75a', '#ffffff']) : ['#ffffff', '#dfe3ee'];
    const ccx = left ? 10 + hash01('fwx' + n) * 8 : 54 + hash01('fwx' + n) * 8, ccy = left ? 21 + hash01('fwy' + n) * 3 : 25 + hash01('fwy' + n) * 3;
    const x = ccx - w / 2, y = ccy - (w * hFrac) / 2, cy = ccy;
    const trail = h(`<span class="pb-fw-trail" aria-hidden="true" style="left:${(x + w / 2).toFixed(1)}%;top:${cy.toFixed(1)}%">${fireworkTrailSVG(colors[0], 'fwt' + n)}</span>`);
    const el = h(`<span class="pb-firework" aria-hidden="true" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;width:${w.toFixed(1)}%">${fireworkSVG({ seed: n + holiday, colors, kind })}</span>`);
    skyEl.appendChild(trail);
    const rise = (box.height || 400) * 0.26, wob = (hash01('fww' + n) - 0.5) * 10;
    const t = trail.animate([
      { transform: `translate(${(-wob).toFixed(1)}px, ${rise.toFixed(0)}px)`, opacity: 0 },
      { transform: `translate(${(wob * 0.6).toFixed(1)}px, ${(rise * 0.45).toFixed(0)}px)`, opacity: 1, offset: 0.45 },
      { transform: 'translate(0, 0)', opacity: 0.9 }], { duration: 560, easing: 'cubic-bezier(.3,.6,.4,1)' });
    t.onfinish = () => {
      trail.remove();
      if (!mounted) return;
      skyEl.appendChild(el);
      // it keeps its full gold and white as it drifts and shrinks, then winks out in two quick steps (a half-faded burst
      // over the night sky reads as grey)
      const a = el.animate([{ transform: 'scale(.12)', opacity: 1 }, { transform: 'scale(.9)', opacity: 1, offset: 0.35 }, { transform: 'scale(.96) translateY(4%)', opacity: 1, offset: 0.86, easing: 'steps(2, end)' }, { transform: 'scale(.9) translateY(6%)', opacity: 0 }], { duration: 1800, easing: 'cubic-bezier(.2,.7,.3,1)' });
      a.onfinish = () => el.remove();
    };
  }
  fwTimer = setTimeout(fwTick, 1500);

  // ── the preview bar: what is being previewed, and Done to go back to the real day ──
  function showPreviewBar(pv) {
    const bar = $('.pb-preview'); if (!bar) return;
    bar.hidden = !pv;
    if (pv) $('.pb-preview-text').textContent = `Previewing ${pv.santa ? 'Christmas Eve' : HOLIDAY_BY_ID[pv.holiday]?.name || 'no holiday'}, ${TOD_WORD[pv.timeOfDay] || pv.timeOfDay}`;
  }
  $('.pb-preview-done').onclick = () => { setPreview(null); skyEl.querySelectorAll('.pb-santa, .pb-dragon, .pb-flock, .pb-bats, .pb-witch, .pb-firework, .pb-fw-trail').forEach(n => n.remove()); };
  const onPreview = () => {
    renderPorch(true);
    const pv = getPreview();
    if (pv && pv.santa) { clearTimeout(santaTimer); santaTimer = setTimeout(santaTick, 800); }
    if (pv && pv.holiday === 'lunar_new_year') { clearTimeout(dragonTimer); dragonTimer = setTimeout(dragonTick, 900); }
    if (pv && pv.holiday === 'migratory_bird_day') { clearTimeout(flockTimer); flockTimer = setTimeout(flockTick, 900); }
    if (pv && pv.holiday === 'halloween') { clearTimeout(batTimer); batTimer = setTimeout(batTick, 900); }
    clearTimeout(fwTimer); fwTimer = setTimeout(fwTick, 600);
  };
  window.addEventListener('porchlight:preview', onPreview);

  // ── gifts on the boards: one tidy pile ──
  // Every gift waits in a single basket with a count, set down in whichever gap on the boards is clear of
  // furniture, birds and the "+" spot markers. Special finds (a trinket parcel, a golden feather, a keepsake)
  // peek out of the basket so they stand out. One tap gathers the lot.
  const PILE_SPOTS = [[0.655, 0.945], [0.345, 0.945], [0.955, 0.94], [0.045, 0.94], [0.62, 0.815], [0.38, 0.815]];
  let PILE_W = 52 / W, PILE_H = 52 / H, SPOT_HW = 0.065, SPOT_H = 0.09;
  let pileEl = null, pileKey = '', pileAt = null;
  // the pile is a fixed 56px button (+ its count badge), so its share of the scene grows on small phones
  function pileSize() {
    const r = giftsEl.getBoundingClientRect();
    if (r.width > 40 && r.height > 40) { PILE_W = 66 / r.width; PILE_H = 60 / r.height; SPOT_HW = Math.max(0.065, 26 / r.width); SPOT_H = Math.max(0.09, 50 / r.height); }
  }
  function pileSpot(s) {
    pileSize();
    const boxes = [];
    for (const pl of Object.values(placements)) if (pl && pl.row != null) boxes.push({ l: pl.left + pl.width * 0.12, t: pl.top + pl.height * 0.15, r: pl.left + pl.width * 0.88, b: pl.top + pl.height });
    for (const b of birdEls.values()) if (b.box) boxes.push({ l: b.box.left, t: b.box.top, r: b.box.left + b.box.w, b: b.box.top + b.box.h });
    for (let i = 0; i < s.porch.spots.length; i++) if (!s.porch.spots[i]) {
      const fl = PORCH_ANCHORS.floor[i], cy = fl.y - (fl.row ? 0.035 : 0.012);
      boxes.push({ l: fl.x - SPOT_HW, t: cy - SPOT_H, r: fl.x + SPOT_HW, b: cy + 0.005 });
    }
    // the "empty!" tag under the feeder: the basket and its count badge keep clear of it
    const tagEl = $('.pb-empty-note'), gr = giftsEl.getBoundingClientRect();
    if (tagEl && !tagEl.hidden && gr.width) {
      const r = tagEl.getBoundingClientRect();
      if (r.width) boxes.push({ l: (r.left - gr.left) / gr.width - 0.03, t: (r.top - gr.top) / gr.height, r: (r.right - gr.left) / gr.width + 0.03, b: (r.bottom - gr.top) / gr.height + 0.05 });
    }
    let best = PILE_SPOTS[0], bd = Infinity;
    PILE_SPOTS.forEach(([x0, y], k) => {
      const x = Math.min(1 - PILE_W / 2 - 0.01, Math.max(PILE_W / 2 + 0.01, x0));   // keep the badge inside the scene
      const me = { l: x - PILE_W / 2, t: y - PILE_H, r: x + PILE_W / 2, b: y };
      let d = k * 0.001;
      for (const o of boxes) d += Math.max(0, Math.min(me.r, o.r) - Math.max(me.l, o.l)) * Math.max(0, Math.min(me.b, o.b) - Math.max(me.t, o.t)) * 1000;
      if (d < bd) { bd = d; best = [x, y]; }
    });
    return best;
  }
  function pileSVG(t) {
    const peek = [];
    if (t.trinkets) peek.push(`<g transform="translate(26 4) rotate(12)">${giftSVG({ id: 'pp', trinkets: 1 }, 26).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>`);
    if (t.feathers) peek.push(`<g transform="translate(4 -2) scale(.7) rotate(-14 20 20)">${giftSVG({ id: 'pf', feathers: 1 }, 26).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>`);
    if (t.keepsakes) peek.push(`<g class="pb-pile-ks" transform="translate(13 -4) scale(.8)">${giftSVG({ id: 'pk', keepsake: 'x' }, 26).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>`);
    return `<svg viewBox="0 -6 60 60" aria-hidden="true">
      <ellipse cx="30" cy="51" rx="24" ry="4.5" fill="#3b2f2a" opacity=".22"/>
      <ellipse cx="30" cy="27" rx="21" ry="7" fill="#c98f1c" stroke="#8a5a12" stroke-width="1.4"/>
      <ellipse cx="24" cy="23" rx="8" ry="3.4" fill="#e0a526" stroke="#8a5a12" stroke-width="1.2"/><ellipse cx="36" cy="22" rx="8" ry="3.4" fill="#f2c14e" stroke="#8a5a12" stroke-width="1.2"/>
      <ellipse cx="30" cy="19" rx="7" ry="3" fill="#f2c14e" stroke="#8a5a12" stroke-width="1.2"/>
      ${peek.join('')}
      <path d="M8 28h44l-5 21H13z" fill="#b98a52" stroke="#5a3d22" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M10 34h40M11.5 40h37M13 46h34" stroke="#7a5430" stroke-width="1.3" opacity=".7"/>
      <path d="M18 28l-2 21M26 28l-1 21M34 28l1 21M42 28l2 21" stroke="#7a5430" stroke-width="1.1" opacity=".55"/>
      <path d="M7 28h46" stroke="#5a3d22" stroke-width="3" stroke-linecap="round"/>
    </svg>`;
  }
  function syncGifts(s, animate = true) {
    const t = E.giftPileTotal(s);
    if (!t.count) {
      if (pileEl) { const el = pileEl; pileEl = null; pileKey = ''; giftEls.clear(); el.classList.add('picked'); setTimeout(() => el.remove(), 420); }
      return;
    }
    const [x, y] = pileSpot(s);
    if (!pileEl) {
      pileEl = h(`<button class="pb-gift pb-pile"><span class="pb-pile-art"></span><span class="pb-pile-n"></span></button>`);
      pileEl.onclick = e => { e.stopPropagation(); if (!arranging) collectAll(); };
      if (animate) pileEl.classList.add('drop');
      giftsEl.appendChild(pileEl);
      pileAt = null;
    }
    giftEls.clear(); giftEls.set('pile', pileEl);
    if (!pileAt || pileAt[0] !== x || pileAt[1] !== y) {
      pileAt = [x, y];
      Object.assign(pileEl.style, { left: `${x * 100}%`, top: `${(y - PILE_H / 2) * 100}%`, zIndex: String(60 + Math.round(y * 30)) });
    }
    const key = `${t.count}|${!!t.trinkets}|${!!t.feathers}|${!!t.keepsakes}`;
    if (key !== pileKey) {
      const grew = pileKey && t.count > +pileKey.split('|')[0];
      pileKey = key;
      pileEl.querySelector('.pb-pile-art').innerHTML = pileSVG(t);
      pileEl.querySelector('.pb-pile-n').textContent = t.count > 99 ? '99+' : String(t.count);
      pileEl.classList.toggle('keepsake', !!t.keepsakes);
      const what = [count(t.coins, 'coin'), t.trinkets ? count(t.trinkets, 'trinket') : '', t.feathers ? `${t.feathers} golden feather${t.feathers === 1 ? '' : 's'}` : '', t.keepsakes ? 'a keepsake!' : ''].filter(Boolean).join(', ');
      pileEl.setAttribute('aria-label', `${t.count} gift${t.count === 1 ? '' : 's'} waiting (${what}): tap to gather`);
      if (grew && animate && !reduceMotion()) { pileEl.classList.remove('bump'); void pileEl.offsetWidth; pileEl.classList.add('bump'); }
    }
  }
  function flyGift(res, fromEl) {
    const r = fromEl.getBoundingClientRect();
    if (res.coins) flyToHud(r, 'coins', Math.ceil(res.coins / 4));
    if (res.trinkets) setTimeout(() => flyToHud(r, 'trinkets', res.trinkets), 120);
    if (res.feathers) setTimeout(() => flyToHud(r, 'feathers', res.feathers), 240);
  }
  function revealKeepsakes(list) {
    const next = () => { const k = list.shift(); if (k) showKeepsakeReveal(k.speciesId, k.keepsakeId, { onDone: next, go: list.length ? null : ctx.go }); };   // the journal would hide the cards still to come: only the last one leads there
    next();
  }
  function collectOne(giftId, gel) {
    const res = store.dispatch('collectGifts', { giftId });
    if (!res.ok) { syncGifts(st()); return; }
    flyGift(res, gel);
    giftEls.delete(giftId);
    gel.classList.add('picked');
    setTimeout(() => gel.remove(), 380);
    const bits = [];
    if (res.coins) bits.push(`${res.coins} coin${res.coins === 1 ? '' : 's'}`);
    if (res.trinkets) bits.push(`${res.trinkets} trinket${res.trinkets === 1 ? '' : 's'}`);
    if (res.feathers) bits.push(`${res.feathers} golden feather${res.feathers === 1 ? '' : 's'}`);
    const g = (res.gifts && res.gifts[0]) || {};
    if (!res.keepsakes || !res.keepsakes.length) note(`From the ${birdName(g.speciesId)}: ${bits.join(', ') || 'a kind thought'}`);
    else revealKeepsakes([...res.keepsakes]);
    update();
  }
  function collectAll({ quiet = false } = {}) {
    const s = st();
    if (!s.gifts.length) return null;
    const els = [...giftEls.values()];
    const from = $('.pb-collect').getBoundingClientRect();   // measured now: the button is gone once the pile is
    const res = store.dispatch('collectGifts', {});
    if (!res.ok) return res;
    if (quiet) {                                  // the recap flies the coins itself; the boards just clear
      els.forEach(gel => gel.classList.add('picked'));
      setTimeout(() => { for (const gel of els) gel.remove(); }, 420);
      giftEls.clear(); pileEl = null; pileKey = '';
      update();
      return res;
    }
    if (!reduceMotion()) {
      els.forEach(gel => {
        const r = gel.getBoundingClientRect();
        flyToHud(r, 'coins', Math.min(5, 1 + Math.floor(res.count / 6)));
        gel.classList.add('picked');
      });
      if (res.trinkets) setTimeout(() => flyToHud(from, 'trinkets', res.trinkets), 200);
      if (res.feathers) setTimeout(() => flyToHud(from, 'feathers', res.feathers), 320);
    }
    setTimeout(() => { for (const gel of els) gel.remove(); }, 420);
    giftEls.clear(); pileEl = null; pileKey = '';
    const bits = [count(res.coins, 'coin')];
    if (res.trinkets) bits.push(`${res.trinkets} trinket${res.trinkets === 1 ? '' : 's'}`);
    if (res.feathers) bits.push(`${res.feathers} golden feather${res.feathers === 1 ? '' : 's'}`);
    note(`Gathered ${res.count} gift${res.count === 1 ? '' : 's'}: ${bits.join(', ')}`);
    if (res.keepsakes && res.keepsakes.length) setTimeout(() => revealKeepsakes([...res.keepsakes]), 500);
    update();
    return res;
  }
  porchHooks.collectAll = collectAll;

  // ── panel ──
  function quickRefill(s) {
    const opts = E.refillOptions(s, now());
    const f = s.porch.feeder;
    const loaded = opts.find(o => o.seedId === f.seedId) || opts[0];
    if (loaded && loaded.canRefill) return { opt: loaded, payload: { seedId: loaded.seedId, autoBuy: true } };
    if (loaded && loaded.need < 1) return { opt: loaded, payload: null };   // full: a second tap must not swap the seed just poured
    const free = opts.find(o => o.seed.free && o.canRefill);
    if (free) return { opt: free, payload: { seedId: free.seedId, autoBuy: true }, fallback: true };
    return { opt: loaded, payload: null };
  }
  function doRefill(payload, fromEl) {
    if (!payload) { note('Not enough coins for a bag of that seed.'); return null; }
    const res = store.dispatch('refillSeed', payload);
    if (!res.ok) {
      const msg = { feeder_full: 'It is already full to the brim.', cannot_afford: 'Not enough coins for a bag of that seed.', no_seed: 'The pantry is out of that seed.', wrong_feeder: 'This feeder cannot hold that.' }[res.error] || 'That did not work.';
      note(msg);
      return res;
    }
    if (fromEl && !reduceMotion()) { fromEl.classList.remove('poured'); void fromEl.offsetWidth; fromEl.classList.add('poured'); }
    const f = root.querySelector('.pb-item.is-feeder');
    if (f && !reduceMotion()) { f.classList.remove('jiggle'); void f.offsetWidth; f.classList.add('jiggle'); }
    const spent = res.price && res.price.coins ? ` (${res.price.coins} coins)` : '';
    const poured = itemName(payload.seedId).toLowerCase();
    note(res.flurry ? `Filled up with ${poured}${spent}. Hear that? Wings, already.` : `Topped up with ${poured}${spent}.`);
    update();
    return res;
  }
  $('.pb-refill').onclick = () => doRefill(quickRefill(st()).payload, $('.pb-jar'));
  $('.pb-guests').onclick = e => { e.stopPropagation(); openGuestsSheet(); };
  $('.pb-jar').onclick = () => openFeederSheet();
  $('.pb-collect').onclick = () => collectAll();
  $('.pb-arrange').onclick = () => setArranging(!arranging);

  function setArranging(on) {
    arranging = on;
    root.classList.toggle('arranging', on);
    for (const n of [birdsEl, yardEl, giftsEl]) n.inert = on;   // nothing in them answers a tap now, so the keyboard skips them too
    $('.pb-arrange').textContent = on ? 'Done' : 'Arrange';
    $('.pb-arrange').classList.toggle('sun', on);
    $('.pb-arrange').setAttribute('aria-pressed', on ? 'true' : 'false');
    renderPanel(st(), now());
    $('.pb-empty-note').hidden = !root.classList.contains('feeder-empty') || on;
    renderPorch(true);
  }

  function renderPanel(s, t) {
    renderTrip(s, t);
    if (wildId(s)) return renderWildPanel(s, t);
    const fi = E.feederInfo(s, t);
    const q = quickRefill(s);
    const gifts = s.gifts.length;
    const seedName = fi.seed ? fi.seed.name : 'No seed';
    const pctBucket = Math.round(fi.pct * 40);
    const key = [pctBucket, fi.seedId, fi.empty, q.opt && q.opt.seedId, q.opt && q.opt.buyCost, q.opt && Math.floor(q.opt.need), q.fallback, gifts, fi.flurry, Math.floor(s.coins / 1)].join('|');
    if (key !== panelKey) {
      panelKey = key;
      $('.pb-jar-svg').innerHTML = jarSVG(fi.pct, fi.seedId, 50, { labels: false });
      $('.pb-seed-name').textContent = fi.empty ? 'Feeder empty' : seedName;
      const rb = $('.pb-refill');
      rb.innerHTML = refillLabel(q.opt, s.coins, q.fallback);
      rb.disabled = !q.payload || (q.opt && q.opt.need < 1);
      rb.classList.toggle('berry', fi.empty);
      rb.classList.toggle('secondary', fi.pct > 0.8);   // nearly full: nothing to hurry about
      rb.classList.toggle('nudge', fi.empty || fi.pct < 0.15);
      const cb = $('.pb-collect');
      cb.hidden = !gifts;
      cb.innerHTML = `${ICONS.coin}<span>Collect ${gifts > 99 ? '99+' : gifts}</span>`;
      root.classList.toggle('feeder-empty', fi.empty);
      $('.pb-empty-note').hidden = !fi.empty || arranging;
    }
    $('.pb-empty-note').style.setProperty('--hang', tagHang(s.visitors) * 100 + '%');
    // seed sub-line updates each tick (cheap)
    let sub;
    if (fi.empty) sub = 'birds waiting';
    else if (fi.flurry) sub = `${Math.round(fi.pct * 100)}% · fresh-seed flurry!`;
    else if (fi.pct < 0.2) sub = `${Math.round(fi.pct * 100)}% · running low`;
    else sub = `${Math.round(fi.pct * 100)}% full`;
    const subEl = $('.pb-seed-sub'); if (subEl.textContent !== sub) subEl.textContent = sub;
    // status line: who is here, who is waiting on the railing, what is left on the boards
    const n = s.visitors.filter(v => !held.includes(v.id)).length, ny = yard.size;
    const firstYard = yard.keys().next().value;
    const giftsBit = gifts ? `${gifts} gift${gifts === 1 ? '' : 's'} on the boards` : '';
    const giftsShort = gifts ? `${gifts > 99 ? '99+' : gifts} gift${gifts === 1 ? '' : 's'} waiting` : '';   // fits beside a list of birds on one line
    let status;
    if (arranging) status = 'Arranging: tap a spot or a piece';
    else if (n === 0 && fi.empty) status = ny ? `${ny === 1 ? `the ${birdName(firstYard)} is` : `${ny} birds are`} waiting for seed` : 'the feeder needs filling';
    else if (n === 0 && ny === 1) status = `the ${birdName(firstYard)} is eyeing the porch`;
    else if (n === 0 && ny > 1) status = `${ny} birds on the railing, eyeing the porch`;
    else if (n === 0) status = giftsBit ? `${giftsBit}, someone will be by soon` : 'someone will be by soon';
    else if (n === 1) { const who = cap(aBird(s.visitors.find(v => !held.includes(v.id)).speciesId)); status = ny ? `${who} · ${ny} on the railing` : `${who} is visiting${giftsShort ? ` · ${giftsShort}` : ''}`; }
    else status = ny ? `${n} birds here · ${ny} on the railing` : giftsShort ? `${n} birds here · ${giftsShort}` : `${n} birds on the porch`;
    const stEl = $('.pb-status'); if (stEl.textContent !== status) stEl.textContent = status;
    // guests: trip birds invited home that have not found the porch yet
    const inv = E.inviteInfo(s, t);
    const gk = (arranging ? 'A' : '') + (E.awayFromHome(s) ? 'W' : '') + inv.map(x => x.speciesId + (x.lured ? '+' : '-')).join(',');
    if (gk !== guestKey) {
      guestKey = gk;
      const gb = $('.pb-guests');
      gb.hidden = !inv.length || arranging || E.awayFromHome(s);   // v14: the porch they are looking for is at home
      gb.innerHTML = `<span class="pb-guests-k">expecting</span>${inv.map(x => `<span class="pb-guest ${x.lured ? 'lured' : ''}">${birdSVG(x.speciesId, { size: 34 })}<i>${x.lured ? '♥' : '?'}</i></span>`).join('')}`;
    }
  }
  let guestKey = '', guestSpot = '';
  // ── v14: away from home: the luggage tag, the bare trip porch, the wilderness panel ──
  let tripKey = '';
  function renderTrip(s, t) {
    const wild = wildId(s), ts = !wild && E.awayFromHome(s) ? E.tripStatus(s, t) : null, xs = wild ? E.expeditionStatus(s, t) : null;
    const wp = $('.pb-wild-panel');
    if (wp.hidden === !!wild) { wp.hidden = !wild; wildPanelKey = ''; }
    if (!wild) $('.pb-wild-track').hidden = true;   // the tracking round's button lives in the actions column, out here only
    const tag = $('.pb-trip-tag');
    let k = '', left = '', label = '', sub = '';
    if (xs) { k = 'Out in the wild'; left = `${leftWords(xs.remainingMs)} left`; sub = 'Home paused'; label = `Out in the wild at ${withThe(EXPEDITION_BY_ID[wild].name)}, ${left}. Home is paused. Open the travel desk.`; }
    else if (ts && ts.stay) { k = 'On a trip'; left = `${leftWords(ts.remainingMs)} left`; sub = 'Home paused'; label = `Staying at ${withThe(regionName(ts.regionId) || '')}, ${left}. Home is paused. Open the travel desk.`; }
    const key = k + left + sub;
    if (key !== tripKey) {
      tripKey = key;
      tag.hidden = !k;
      $('.pb-trip-k').textContent = k; $('.pb-trip-left').textContent = left; $('.pb-trip-sub').textContent = sub;
      tag.setAttribute('aria-label', label);
    }
    // a bare trip porch right after arriving: offer the home setup once (Monti: "There could be an option to use current set up")
    const bare = $('.pb-bare');
    let show = false;
    if (ts && ts.stay && s.homeStash) {
      let gone = null;
      try { gone = sessionStorage.getItem(BARE_KEY); } catch {}
      const mine = String(ts.startedAt);
      if (s.porch.spots.some(Boolean)) { if (gone !== mine) try { sessionStorage.setItem(BARE_KEY, mine); } catch {} }   // something is out: never again this trip
      else show = gone !== mine && s.homeStash.spots.some(Boolean) && !arranging;
      if (show && bare.hidden) $('.pb-bare-text').textContent = 'Your porch things are packed (the feeder came along). Set them out?';
    }
    if (bare.hidden === show) bare.hidden = !show;
  }
  const dismissBare = () => { const ts = E.tripStatus(st(), now()); if (ts) try { sessionStorage.setItem(BARE_KEY, String(ts.startedAt)); } catch {} $('.pb-bare').hidden = true; };
  $('.pb-bare-x').onclick = e => { e.stopPropagation(); dismissBare(); };
  $('.pb-bare [data-act="home-setup"]').onclick = e => {
    e.stopPropagation();
    const r = store.dispatch('useHomeSetup', {});
    if (!r.ok) { note(r.error === 'same_setup' ? 'That is already how it is set out.' : 'That did not work.'); return; }
    dismissBare();
    note('Out come your things, set out just like at home.');
    update();
    if (!reduceMotion()) itemsEl.querySelectorAll('.pb-item:not(.is-feeder)').forEach(it => it.classList.add('plop'));
  };
  $('.pb-trip-tag').onclick = e => { e.stopPropagation(); ctx.go('travel'); };
  $('.pb-wild-kit').onclick = () => ctx.go('travel');
  $('.pb-wild-track').onclick = () => openTracking();
  let wildPanelKey = '';
  function renderWildPanel(s, t) {
    const xs = E.expeditionStatus(s, t), n = xs ? xs.sightings.length : 0, gifts = s.gifts.length, sg = xs && xs.signs;
    const key = `${n}|${gifts}|${E.timeOfDay(t)}|${sg ? `${sg.available}${sg.played}${sg.points}` : ''}`;
    if (key === wildPanelKey) return;
    wildPanelKey = key;
    panelKey = '';   // the feeder panel draws itself again when home
    // 1.30.0: the tracking round ("Walk the bank", its own action beside Collect) while it can be played; once played,
    // a quiet line says how it went. The actions column keeps its width out here, so the panel never jumps.
    $('.pb-wild-track').hidden = !(sg && sg.available);
    $('.pb-wild-sub').textContent = sg && sg.played ? `Bank tracked: ${clueShare(sg.points, sg.leadPerClue)}. Binoculars and a notebook, that is all.`
      : 'Binoculars and a notebook, that is all. The porch waits at home just as I left it.';
    const cb = $('.pb-collect');
    cb.hidden = !gifts;
    cb.innerHTML = `${ICONS.coin}<span>Collect ${gifts > 99 ? '99+' : gifts}</span>`;
    const status = `${TOD_WORD[E.timeOfDay(t)]} · ${n ? `${n} spotted · keep still` : 'binoculars at the ready'}`;
    const stEl = $('.pb-status'); if (stEl.textContent !== status) stEl.textContent = status;
    root.classList.remove('feeder-empty');
  }
  /** The "expecting" tag sits in a corner of the picture that has no bird in it (top left if it can). */
  function placeGuests() {
    const gb = $('.pb-guests');
    if (gb.hidden) return;
    const sr = scene.getBoundingClientRect(), br = boxEl.getBoundingClientRect();
    const tw = gb.offsetWidth + 4, th = gb.offsetHeight + 4;
    if (!sr.height || !br.height || !tw) return;
    const rects = [];
    const push = (l, t, w, h) => rects.push({ l: br.left - sr.left + l * br.width, t: br.top - sr.top + t * br.height, w: w * br.width, h: h * br.height });
    for (const b of birdEls.values()) if (b.box && !b.el.classList.contains('held')) push(b.box.left + b.box.w * 0.1, b.box.top + b.box.h * 0.08, b.box.w * 0.8, b.box.h * 0.84);
    for (const y of yard.values()) { const r = y.el.getBoundingClientRect(); if (r.width) rects.push({ l: r.left - sr.left, t: r.top - sr.top, w: r.width, h: r.height }); }
    if (pileEl) { const r = pileEl.getBoundingClientRect(); if (r.width) rects.push({ l: r.left - sr.left, t: r.top - sr.top, w: r.width, h: r.height }); }
    const midY = br.top - sr.top + 0.375 * br.height;
    const xs = [6, sr.width - tw - 6], ys = [6, midY, sr.height - th - 6];
    let best = null, cur = null;
    ys.forEach((y, j) => xs.forEach((x, i) => {
      let d = (j * 2 + i) * 0.01;
      for (const o of rects) d += Math.max(0, Math.min(x + tw, o.l + o.w) - Math.max(x, o.l)) * Math.max(0, Math.min(y + th, o.t + o.h) - Math.max(y, o.t));
      const c = { d, x, y, right: i === 1, key: `${Math.round(x)},${Math.round(y)}` };
      if (c.key === guestSpot) cur = c;
      if (!best || d < best.d - 1) best = c;
    }));
    // stay put unless the move clearly helps (bobbing birds must not make the tag hop about)
    if (cur && cur.d <= best.d + 150) return;
    const key = best.key;
    if (key === guestSpot) return;
    guestSpot = key;
    gb.style.left = best.right ? 'auto' : '6px'; gb.style.right = best.right ? '6px' : 'auto';
    gb.style.top = Math.round(best.y) + 'px';
  }
  function openGuestsSheet() {
    const s = st(), inv = E.inviteInfo(s, now());
    if (!inv.length) return;
    const rows = inv.map(x => {
      const b = BIRD_BY_ID[x.speciesId], n = x.needs;
      let how;
      if (n.night) how = x.lured ? `It knows your porch now. Look for it after dark.` : `It hunts at night. It may come once the sun is down.`;
      else if (x.lured) how = `Your porch tempts it. About one visit every ${shortTime(x.everyMs)}.`;
      else {
        const food = n.foods.find(f => f.feederOwned) || n.foods[0];
        const like = n.likes.find(l => l.owned) || n.likes[0];
        how = `Not tempted yet. Try ${food ? `${itemName(food.seedId).toLowerCase()}${food.seedId === 'mixed_seed' || food.feeders.includes(s.porch.feeder.itemId) ? '' : food.feederOwned ? ` (hang up your ${itemName(food.feeders.find(id => s.owned[id])).toLowerCase()})` : ` (needs a ${itemName(food.feeders[0]).toLowerCase()})`}` : ''}${like ? ` or ${like.owned ? 'putting out your' : 'a'} ${itemName(like.itemId).toLowerCase()}` : ''}.`;
      }
      return `<div class="pb-guest-row"><span class="pb-guest-art">${birdSVG(x.speciesId, { size: 52 })}</span><div><b>${esc(b.name)}</b><p class="note">${esc(how)}</p></div></div>`;
    }).join('');
    const sh = openMySheet(`<div class="pb-card pb-guests-card"><i class="tape"></i>
      <h2 class="label">Invited home</h2>
      <p class="note">They came back from your trips. Put out what they like and they'll find the porch.</p>
      ${rows}
      <div class="pb-card-btns"><button class="btn secondary" data-act="feeder">Feeder &amp; seed</button><button class="btn secondary" data-go>Shop</button></div></div>`, { center: true });
    sh.el.querySelector('[data-act="feeder"]').onclick = () => { closeMySheet(); openFeederSheet(); };
    sh.el.querySelector('[data-go]').onclick = () => { closeMySheet(); ctx.go('shop'); };
  }

  // ── sheets ──
  function openMySheet(html, opts = {}, onTick = null) {
    sheet = openSheet(`<button class="pb-close" aria-label="Close">${ICONS.close}</button>${html}`, { ...opts, onClose: () => { sheet = null; sheetTick = null; if (opts.onClose) opts.onClose(); } });
    sheet.el.classList.add('pb-sheet');
    const me = sheet;
    sheet.el.querySelector('.pb-close').onclick = () => me.close();
    sheetTick = onTick;
    return sheet;
  }
  const closeMySheet = () => { if (sheet) sheet.close(); };

  // Bird card
  function openBirdCard(vid) {
    const s = st(), v = s.visitors.find(x => x.id === vid);
    if (!v) return;
    const bird = BIRD_BY_ID[v.speciesId] || { name: '?', blurb: '' };
    const status = E.birdStatus(s, v.speciesId);
    const nick = nickFor(s, v.speciesId, bird.female && E.femaleLook(E.visitorLook(v)) ? 'f' : 'm');   // his name or hers
    const tilt = hash01(vid) < 0.5 ? 'tilt-l' : 'tilt-r';
    const sh = openMySheet(`<div class="pb-card">
      <div class="pb-card-top">
        <div class="pb-card-bird ${tilt}"><i class="tape corner-l"></i><div class="pb-card-bird-art"></div><div class="pb-flash"></div></div>
        <div class="pb-card-id">
          <h2>${esc(bird.name)}</h2>${nick ? `<div class="pb-card-nick">"${esc(nick)}"</div>` : ''}
          <div class="note"><i>${esc(bird.sci || '')}</i></div>
          <div class="pb-card-tags">
            ${v.morph ? '' : `<span class="pb-tag">${RARITY_WORD[bird.rarity] || ''}</span>`}
            ${bird.female && !v.form ? `<span class="pb-tag">${E.femaleLook(E.visitorLook(v)) ? '♀ female' : '♂ male'}</span>` : ''}
            ${seasonTag(v)}
            ${v.morph ? `<span class="stamp pb-rare-stamp">✦ rare · ${esc(RARE_LOOK_NAMES[v.morph].toLowerCase())}</span>` : ''}
            ${v.wanderer ? '<span class="stamp pb-wander-stamp">far from home</span>' : ''}
            ${v.wanderer ? '' : status && status.visits <= 1 ? '<span class="stamp">first visit</span>' : `<span class="pb-tag">visit no. ${status ? status.visits : 1}</span>`}
          </div>
          <div class="pb-card-call note">"${esc(bird.call || '')}"</div>
          ${bird.female && E.visitorLook(v) === 'f' && bird.femaleNote && !v.morph ? `<div class="pb-card-look note">${esc(bird.femaleNote)}</div>` : ''}
          ${v.morph ? `<div class="pb-card-look note">${esc(RARE_LOOK_NOTES[v.morph])} ${status && status.rare && status.rare.photo ? 'I have its photo; a better one would replace it.' : 'No photo of this look yet: the first earns a bonus and golden feathers.'}</div>` : ''}
          ${v.wanderer ? wandererCardHTML(s, v) : ''}
        </div>
      </div>
      ${v.morph || v.wanderer ? '' : SEASON_LOOKS[v.speciesId] && E.visitorLook(v) && E.visitorLook(v) !== 'f' ? `<p class="pb-blurb">${esc(SEASON_NOTES[v.speciesId] || '')}</p>` : `<p class="pb-blurb">${esc(bird.blurb || '')}</p>`}
      <div class="pb-card-stay note"></div>
      <div class="pb-invite" aria-live="polite"></div>
      <div class="pb-shoot">
        <button class="btn sun pb-snap">${ICONS.camera}<span>Snap photo</span></button>
        <div class="pb-odds"></div>
      </div>
      <div class="pb-result" role="status"></div>
    </div>`, {}, tick);
    const q = sel => sh.el.querySelector(sel);
    let lastPose = null, gone = false, invKey = null;
    // v14: on a stay, a bird that is not on your list yet can be asked home ("Invite home")
    q('.pb-invite').onclick = e => {
      const b = e.target.closest('[data-inv]');
      if (!b) return;
      const r = store.dispatch(b.dataset.inv === 'un' ? 'uninviteHome' : 'inviteHome', { speciesId: v.speciesId });
      if (!r.ok) note({ no_invites_left: 'No invites left on this trip.', not_seen: 'Give it a moment to settle in first.', already_home: 'It is already on your list at home.' }[r.error] || 'That did not work.');
      else if (b.dataset.inv !== 'un') note(`The ${birdName(v.speciesId)} is invited home. It comes along when the stay is over.`);
      invKey = null; tick();
    };
    function renderInvite(s2, t) {
      const ts = E.awayFromHome(s2) ? E.tripStatus(s2, t) : null;
      const el2 = q('.pb-invite');
      if (!ts || !ts.stay) { if (!el2.hidden) { el2.hidden = true; el2.innerHTML = ''; } return; }
      const id = v.speciesId, onList = s2.homeList.includes(id), marked = ts.invites.includes(id), left = ts.inviteCap - ts.invites.length;
      const key = [onList, marked, left, ts.inviteCap].join('|');
      if (key === invKey) return;
      invKey = key;
      let html;
      if (onList) html = `<p class="pb-inv-line"><span class="pb-inv-check" aria-hidden="true">✓</span> Already on your list at home.</p>`;
      else if (marked) html = `<button class="btn small pb-inv-btn on" data-inv="un" aria-pressed="true">✓ Invited home <small>· tap to undo</small></button><p class="note pb-inv-note">It comes home with you when the stay is over.${left > 0 ? ` ${left === 1 ? 'One invite' : `${left} invites`} still free.` : ''}</p>`;
      else if (ts.inviteCap <= 0) html = `<p class="note pb-inv-note">A three-hour stay earns half an invite. Two short stays make a whole one, so the next can bring a bird home.</p>`;
      else if (left <= 0) html = `<button class="btn small secondary pb-inv-btn" disabled>Invite home</button><p class="note pb-inv-note">Every invite on this trip is spoken for. Undo one if you'd rather bring this one home.</p>`;
      else html = `<button class="btn small pb-inv-btn" data-inv="do">Invite home</button><p class="note pb-inv-note">${left === 1 ? 'One invite' : `${left} invites`} left on this trip.</p>`;
      el2.innerHTML = html; el2.hidden = false;
    }
    function tick() {
      const s2 = st(), v2 = s2.visitors.find(x => x.id === vid), t = now();
      renderInvite(s2, t);
      if (!v2) {
        if (!gone) { gone = true; q('.pb-card-stay').textContent = 'It has flown off. It will be back another time.'; q('.pb-snap').disabled = true; q('.pb-odds').textContent = ''; q('.pb-card-bird').classList.add('gone'); }
        return;
      }
      const pose = E.visitorPose(v2, t);
      if (pose !== lastPose) { lastPose = pose; q('.pb-card-bird-art').innerHTML = birdSVG(v2.speciesId, { pose, size: 132, props: false, bath: bathAt(v2.itemId), variant: E.visitorLook(v2) || undefined, morph: v2.morph, hat: hatOf(v2) }); }
      const stay = `${stayWords(v2.leaveAt - t)} · ${whyWords(v2)}${v2.liked ? ` · loves the ${itemName(v2.itemId).toLowerCase()}` : ''}`;
      if (q('.pb-card-stay').textContent !== stay) q('.pb-card-stay').textContent = stay;
      const o = E.photoOdds(s2, v2, t);
      const oddsHTML = o.shotsLeft > 0
        ? `<span>${o.min === o.max ? starsHTML(o.min) : `${starsHTML(o.min)}<span class="pb-to">to</span>${starsHTML(o.max)}`}</span><span class="note">${o.pose === 'fly' ? 'it is fluttering: a blurry shot' : `${o.pose}ing`.replace('perching', 'perched').replace('flufing', 'fluffed up').replace('fluffing', 'fluffed up').replace('sleeping', 'dozing')} · ${o.shotsLeft} shot${o.shotsLeft > 1 ? 's' : ''} left</span>`
        : '<span class="note">That is all the film for this visit.</span>';
      if (q('.pb-odds').innerHTML !== oddsHTML) q('.pb-odds').innerHTML = oddsHTML;
      if (o.shotsLeft <= 0 && document.activeElement === q('.pb-snap')) q('.pb-close').focus({ preventScroll: true });   // out of film: a greyed button cannot hold the focus
      q('.pb-snap').disabled = o.shotsLeft <= 0;
    }
    tick();
    q('.pb-snap').onclick = () => {
      const res = store.dispatch('takePhoto', { visitorId: vid });
      const fl = q('.pb-flash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
      if (!res.ok) {
        q('.pb-result').innerHTML = `<p class="note">${res.error === 'bird_gone' ? 'Too slow, it is already gone.' : 'No more shots this visit.'}</p>`;
        tick(); return;
      }
      showPhotoResult(res);
      sh.el.classList.add('has-photo');
      tick();
    };
    function showPhotoResult(res) {
      const p = res.photo;
      const disc = (res.events || []).find(e => e.type === 'discovery');
      const stamps = [];
      if (res.first) stamps.push('<span class="stamp">new!</span>');
      else if (res.isBest) stamps.push('<span class="stamp green">best yet</span>');
      const lines = [];
      if (disc && disc.reward) lines.push(`First photo of this bird: ${priceHTML(disc.reward)} for the journal`);
      const rareEv = (res.events || []).find(e => e.type === 'rarePhoto');
      if (rareEv) { stamps.push(`<span class="stamp pb-rare-stamp">rare look! +${priceHTML(rareEv.reward)}</span>`); lines.push(`<b>My first photo of a ${esc(RARE_LOOK_NAMES[rareEv.morph].toLowerCase())} ${esc(birdName(p.speciesId))}!</b> ${priceHTML(rareEv.reward)}, and it gets a gold-edged slot in the journal.`); }
      const recEv = (res.events || []).find(e => e.type === 'recordAccepted');   // v15: a wanderer's record
      if (recEv) { stamps.push(`<span class="stamp pb-wander-stamp">record accepted</span>`); lines.push(`<b>Record accepted!</b> The ${esc(birdName(p.speciesId))} at the ${esc(regionName(recEv.regionId))} is in the book: ${priceHTML(recEv.reward)}.`); }
      if (!res.first && !res.isBest && res.kept && !recEv) lines.push('Tucked into the journal.');
      if (!res.kept && !res.first && !rareEv) lines.push('Not your best of this bird. Try a singing or fluffed-up moment.');
      if (res.spooked) lines.push('<b>Click!</b> That startled it. It is off in a flutter.');
      const photoTod = p.timeOfDay || E.timeOfDay(now());
      q('.pb-result').innerHTML = `<div class="pb-photo-row">
        <figure class="polaroid pb-polaroid${rareEv ? ' pb-rare-photo' : ''}">
          <div class="pb-photo"><div class="pb-photo-bg">${backdropSVG((p.view && VIEW_BY_ID[p.view] && VIEW_BY_ID[p.view].region) || where(), { timeOfDay: photoTod, season: p.season, view: p.view || E.porchViewOf(st()), porch: false })}</div>
            <div class="pb-photo-bird">${birdSVG(p.speciesId, { pose: p.pose, size: 120, props: false, bath: bathAt(p.itemId), variant: p.look || undefined, morph: p.morph, hat: p.hat })}</div></div>
          <figcaption>${starsHTML(p.quality)}</figcaption>${stamps.join('')}
        </figure>
        <div class="pb-photo-words">${lines.map(l => `<p>${l}</p>`).join('')}</div></div>`;
      const fig = q('.pb-polaroid');
      if (fig.scrollIntoView) setTimeout(() => fig.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' }), 60);
    }
  }

  // Feeder sheet: gauge, refill, choose seed, swap feeder
  function openFeederSheet() {
    let lastKey = '';
    const sh = openMySheet('<div class="pb-feeder-sheet"></div>', {}, render);
    function render() {
      const s = st(), t = now(), fi = E.feederInfo(s, t);
      const opts = E.refillOptions(s, t);
      const feeders = Object.keys(s.owned).filter(id => ITEM_BY_ID[id] && ITEM_BY_ID[id].category === 'feeder' && id !== fi.itemId);
      const key = JSON.stringify([Math.round(fi.pct * 100), fi.itemId, fi.seedId, opts.map(o => [o.stock, o.buyCost, o.canRefill, Math.floor(o.need)]), feeders, s.coins]);
      if (key === lastKey) return;
      lastKey = key;
      sh.el.setAttribute('aria-label', fi.item.name); sh.el.dataset.title = fi.item.name;   // the name at the top of a scrolled sheet follows a swap
      const loadedOpt = opts.find(o => o.loaded);
      const seedRows = opts.map(o => {
        const { bags, cost } = bagsBought(o, s.coins);
        let label, cls = 'secondary', act = '';
        if (o.loaded) { label = o.need < 1 ? 'Full' : !bags && o.canRefill ? 'Top up' : `Top up · ${priceHTML({ coins: cost || o.buyCost })}`; cls = 'sun'; }
        else if (!bags && o.canRefill) label = 'Load';
        else label = `Load · ${priceHTML({ coins: cost || o.buyCost })}`;
        act = o.canRefill ? '' : 'disabled';
        const stock = o.seed.free ? 'free, never runs out' : (o.stock ? `${count(o.stock, 'scoop')} in the pantry` : `${o.seed.price.coins} coins a bag`) + (bags && o.need >= 1 ? ` · buys ${bags} bag${bags === 1 ? '' : 's'}` : '');
        return `<div class="pb-row ${o.loaded ? 'is-loaded' : ''}">
          <span class="pb-row-icon sticker">${itemSVG(o.seedId, { size: 44 })}</span>
          <div class="pb-row-text"><b>${esc(o.seed.name)}</b>${o.loaded ? ' <span class="pb-tag">loaded</span>' : ''}<div class="note">${stock}</div>
            <div class="pb-minis">${o.birds.length ? miniBirds(o.birds, 6) : '<span class="note">none of your birds eat this yet</span>'}</div></div>
          <button class="btn small ${cls}" data-seed="${o.seedId}" ${act}>${label}</button></div>`;
      }).join('');
      const feederRows = feeders.map(id => {
        const it = ITEM_BY_ID[id], prev = E.attractionPreview(s, id);
        return `<div class="pb-row"><span class="pb-row-icon sticker">${itemSVG(id, { size: 44 })}</span>
          <div class="pb-row-text"><b>${esc(it.name)}</b><div class="note">holds ${it.capacity} · seats ${it.perches} · ${it.accepts.map(a => itemName(a).toLowerCase()).join(', ')}</div>
          <div class="pb-minis">${miniBirds(prev.listed, 6)}</div></div>
          <button class="btn small secondary" data-feeder="${id}" aria-label="Hang it: ${esc(itemName(id))}">Hang it</button></div>`;
      }).join('');
      const life = fi.empty ? 'Empty. A handful of seed brings them back within minutes.' : fi.emptyAt ? `Lasts about ${fi.emptyAt - t > 48 * 36e5 ? `${Math.round((fi.emptyAt - t) / 864e5)} days` : fmtDuration(fi.emptyAt - t).replace(/ \d+s$/, '')} if nobody eats (they will).` : '';
      sh.el.querySelector('.pb-feeder-sheet').innerHTML = `
        <div class="pb-feeder-top">
          <div class="pb-feeder-jar">${jarSVG(fi.pct, fi.seedId, 76)}</div>
          <div><h2>${esc(fi.item.name)}</h2>
            <div class="note">${esc(fi.seed ? fi.seed.name : 'nothing loaded')} · ${Math.floor(fi.amount)} of ${fi.capacity} · seats ${fi.perches}</div>
            <p class="pb-small">${life}</p></div>
        </div>
        <h3 class="pb-h">What's in the feeder</h3>
        <div class="pb-rows">${seedRows}</div>
        ${feederRows ? `<h3 class="pb-h">Swap the feeder</h3><p class="note pb-small">Birds on the old feeder will fly off. Seed it cannot take goes back in the pantry.</p><div class="pb-rows">${feederRows}</div>` : `<p class="note pb-small">More feeders (and the birds that love them) are in the shop.</p><button class="btn secondary small" data-go="shop">Visit the shop</button>`}
      `;
      sh.el.querySelectorAll('[data-seed]').forEach(b => b.onclick = () => { doRefill({ seedId: b.dataset.seed, autoBuy: true }, $('.pb-jar')); lastKey = ''; render(); });
      sh.el.querySelectorAll('[data-feeder]').forEach(b => b.onclick = () => {
        const r = store.dispatch('placeItem', { itemId: b.dataset.feeder, spot: 'feeder' });
        if (!r.ok) { note('Could not hang that one.'); return; }
        note(`The ${itemName(b.dataset.feeder)} is up.`);
        update(); lastKey = ''; render();
      });
      const g = sh.el.querySelector('[data-go]'); if (g) g.onclick = () => { closeMySheet(); ctx.go('shop', { category: 'feeder' }); };
      void loadedOpt;
    }
    render();
  }

  // Place sheet: choose an owned furniture/toy for a spot
  function decorRows(s, spot) {
    const current = s.porch.spots[spot];
    const owned = Object.keys(s.owned).filter(id => ITEM_BY_ID[id] && (ITEM_BY_ID[id].category === 'furniture' || ITEM_BY_ID[id].category === 'toy') && id !== current);
    return owned.map(id => {
      const it = ITEM_BY_ID[id], prev = E.attractionPreview(s, id), at = E.placedAt(s, id), tier = s.upgrades[id] || 0;
      const where = at != null ? `<span class="pb-tag">now in spot ${at + 1}</span>` : '';
      const word = at == null ? 'Place' : current ? 'Swap' : 'Move here';
      const fresh = prev.newToJournal.length ? `<span class="pb-tag new">${prev.newToJournal.length} not seen yet</span>` : '';
      return `<div class="pb-row"><span class="pb-row-icon sticker">${itemSVG(id, { size: 44, tier })}</span>
        <div class="pb-row-text"><b>${esc(it.name)}</b>${tier ? ` <span class="pb-tier-inline">${'✦'.repeat(tier)}</span>` : ''} ${where}
          <div class="pb-minis">${prev.listed.length ? miniBirds(prev.listed, 5) : '<span class="note">none of your birds care for it yet</span>'}${fresh}</div>
          ${prev.elsewhere ? `<div class="note pb-small">+${prev.elsewhere} far-off bird${prev.elsewhere > 1 ? 's' : ''} like it too</div>` : ''}</div>
        <button class="btn small" data-place="${id}" aria-label="${word}: ${esc(it.name)}">${word}</button></div>`;
    }).join('');
  }
  function openPlaceSheet(spot) {
    const s = st();
    const rows = decorRows(s, spot);
    const sh = openMySheet(`<div class="pb-place">
      <h2>Spot ${spot + 1}</h2><p class="note">${PORCH_ANCHORS.floor[spot].row ? 'front of the porch' : 'by the railing'}${s.porch.spots[spot] ? ` · now: ${esc(itemName(s.porch.spots[spot]))}` : ' · empty'}</p>
      ${rows ? `<div class="pb-rows">${rows}</div>` : `<div class="paper lined tilt-r pb-nudge"><i class="tape"></i>Nothing to put here yet. A welcome mat or a pinwheel from the shop makes a cosy perch, and birds who love it will come looking.</div>`}
      <button class="btn secondary small" data-go="shop">Browse furniture &amp; toys</button>
    </div>`);
    sh.el.querySelectorAll('[data-place]').forEach(b => b.onclick = () => {
      const from = E.placedAt(st(), b.dataset.place);
      const r = store.dispatch('placeItem', { itemId: b.dataset.place, spot });
      if (!r.ok) { note('That does not fit there.'); return; }
      const swapped = r.replaced && from != null && store.dispatch('placeItem', { itemId: r.replaced, spot: from }).ok;   // same as "swap with" on the item card
      closeMySheet();
      note(swapped ? `${itemName(b.dataset.place)} and ${itemName(r.replaced)} swapped places.`
        : r.replaced ? `${itemName(b.dataset.place)} placed. ${itemName(r.replaced)} put away.` : `${itemName(b.dataset.place)} placed.`);
      update();
      const it = root.querySelector(`.pb-item[data-spot="${spot}"]`);
      if (it && !reduceMotion()) it.classList.add('plop');
    });
    sh.el.querySelector('[data-go]').onclick = () => { closeMySheet(); ctx.go('shop', { category: 'furniture' }); };
  }

  // Item card: upgrade / move / swap / put away
  function openItemCard(spot) {
    let lastKey = '';
    const sh = openMySheet('<div class="pb-itemcard"></div>', {}, render);
    function render() {
      const s = st(), id = s.porch.spots[spot];
      if (!id) { closeMySheet(); return; }
      const it = ITEM_BY_ID[id], up = E.upgradeInfo(s, id), prev = E.attractionPreview(s, id);
      const sitter = s.visitors.find(v => v.spot === spot);
      const key = JSON.stringify([id, up, s.trinkets, sitter && sitter.id, prev.listed]);
      if (key === lastKey) return;
      lastKey = key;
      const tierLine = up ? (up.tier ? `<span class="pb-tier-inline">${'✦'.repeat(up.tier)}</span> ${esc(up.tierName)}` : 'plain as it came') : '';
      const upBtn = up && up.nextPrice
        ? `<button class="btn small ${up.canUpgrade ? 'sun' : 'secondary'}" data-act="upgrade" ${up.canUpgrade ? '' : 'disabled'}>Make it ${esc(up.nextTierName)} · ${priceHTML(up.nextPrice)}</button>`
        : '<span class="note">As fine as it gets.</span>';
      const others = [];
      for (let i = 0; i < s.porch.spots.length; i++) if (i !== spot) others.push(i);
      sh.el.querySelector('.pb-itemcard').innerHTML = `
        <div class="pb-feeder-top"><span class="sticker pb-itemcard-art">${itemSVG(id, { size: 84, tier: up ? up.tier : 0 })}</span>
          <div><h2>${esc(it.name)}</h2><div class="note">spot ${spot + 1} · ${tierLine}</div><p class="pb-small">${esc(it.desc || '')}</p></div></div>
        ${sitter ? `<p class="pb-small note">${esc(cap(aBird(sitter.speciesId)))} is sitting on it. Moving it will send the bird off early.</p>` : ''}
        <h3 class="pb-h">Who likes it</h3>
        <div class="pb-minis">${prev.listed.length ? miniBirds(prev.listed, 7) : '<span class="note">none of your birds yet</span>'}</div>
        ${prev.elsewhere ? `<div class="note pb-small">and ${prev.elsewhere} bird${prev.elsewhere > 1 ? 's' : ''} from far away</div>` : ''}
        <h3 class="pb-h">Fix it up</h3>
        <p class="note pb-small">Each upgrade draws its fans more often${it.category === 'furniture' ? ', makes them stay longer' : ', and makes trinkets likelier'}.</p>
        <div class="pb-upgrade">${upBtn}</div>
        <h3 class="pb-h">Move it</h3>
        <div class="pb-move">${others.map(i => `<button class="btn small secondary" data-move="${i}">Spot ${i + 1}: ${s.porch.spots[i] ? `swap with ${esc(itemName(s.porch.spots[i]))}` : 'empty'}</button>`).join('')}</div>
        <div class="pb-item-btns"><button class="btn small secondary" data-act="swap">Put something else here</button><button class="btn small berry" data-act="remove">Put away</button></div>`;
      const q = sel => sh.el.querySelector(sel);
      const ub = q('[data-act="upgrade"]');
      if (ub) ub.onclick = () => {
        const r = store.dispatch('upgradeItem', { itemId: id });
        if (!r.ok) { note(r.error === 'cannot_afford' ? `Not quite: ${shortfall(st(), E.upgradeInfo(st(), id).nextPrice)}.` : 'Cannot upgrade that.'); return; }
        note(`${it.name}: ${r.tierName}!`);
        lastKey = ''; update(); render();
      };
      sh.el.querySelectorAll('[data-move]').forEach(b => b.onclick = () => {
        const to = Number(b.dataset.move), other = s.porch.spots[to];
        const r = store.dispatch('placeItem', { itemId: id, spot: to });
        if (!r.ok) { note('Could not move it.'); return; }
        if (other && other !== id) store.dispatch('placeItem', { itemId: other, spot });
        closeMySheet(); update();
      });
      q('[data-act="swap"]').onclick = () => { closeMySheet(); openPlaceSheet(spot); };
      q('[data-act="remove"]').onclick = () => {
        const r = store.dispatch('removeItem', { spot });
        if (r.ok) note(`${it.name} put away. It is still yours.`);
        closeMySheet(); update();
      };
    }
    render();
  }

  function openUnlockSheet() {
    const s = st(), price = E.nextSpotPrice(s);
    if (!price) return;
    const can = E.canAfford(s, price);
    const sh = openMySheet(`<div class="pb-place center">
      <h2>Clear another spot</h2>
      <p class="note">Sweep a corner, shift the boots. Room for one more chair or toy.</p>
      <button class="btn ${can ? 'sun' : 'secondary'}" data-act="unlock" ${can ? '' : 'disabled'}>Unlock · ${priceHTML(price)}</button>
      ${can ? '' : `<p class="note pb-small">You still need ${[['coins', 'coin'], ['trinkets', 'trinket'], ['feathers', 'golden feather']].map(([k, w]) => [(price[k] || 0) - Math.floor(s[k] || 0), w]).filter(([n]) => n > 0).map(([n, w]) => `${fmtNum(n)} ${w}${n === 1 ? '' : 's'}`).join(' and ')}. Birds leave them as gifts.</p>`}
    </div>`);
    sh.el.querySelector('[data-act="unlock"]').onclick = () => {
      const r = store.dispatch('unlockSpot');
      if (!r.ok) { note('Not quite enough yet.'); return; }
      closeMySheet(); note('A new spot on the porch!'); update();
      openPlaceSheet(r.spots - 1);
    };
  }

  // ── events ──
  const offEvent = store.onEvent(ev => {
    if (ev.type === 'birdArrived' && ev.first) { firstVisit.add(ev.visitorId); const b = birdEls.get(ev.visitorId); if (b) markNew(b); }
    if (ev.type === 'birdSpooked') { const b = birdEls.get(ev.visitorId); if (b) b.el.classList.add('startled'); }
  });

  const onKey = e => { if (e.key === 'Escape' && sheet) closeMySheet(); };
  document.addEventListener('keydown', onKey);

  // ── main update ──
  function update() {
    if (!mounted) return;
    const s = st(), t = now();
    if (renderPorch(false)) hushFor = undefined;   // birds were re-placed: let a rare visitor turn heads again
    syncBirds(s, t);
    syncWild(s);
    syncYard(s, t);
    syncGifts(s);
    renderPanel(s, t);
    placeGuests();
    sceneLife(s, t);
    if (sheet && !sheet.el.isConnected) { sheet = null; sheetTick = null; }
    if (sheetTick) sheetTick();
  }
  // ── little scene events: a rare visitor hushes the porch; neighbours chatter now and then ──
  let hushFor = null, hushTagTimer = 0, nextChat = performance.now() + 9000;
  const hushEl = h(`<div class="pb-hush" hidden><span class="pb-hush-tag"></span></div>`);
  boxEl.appendChild(hushEl);
  const HUSH_LINES = ['Everyone has gone quiet...', 'The whole porch is watching.', 'Shh. Nobody move.', 'Even the regulars stopped chattering.'];
  /** The hush line goes in the clearest strip of the picture: never over a bird's head. */
  function placeHushTag(tag) {
    const br = boxEl.getBoundingClientRect();
    if (!br.height) return;
    const th = (tag.offsetHeight + 6) / br.height, tw = (tag.offsetWidth + 8) / br.width, top = visibleTop();
    const boxes = [...birdEls.values()].map(b => b.box).filter(Boolean);
    for (const y of yard.values()) { const r = y.el.getBoundingClientRect(); if (r.width) boxes.push({ left: (r.left - br.left) / br.width, top: (r.top - br.top) / br.height, w: r.width / br.width, h: r.height / br.height }); }
    // placed pieces count too (half as much as a bird): the tag should not sit on a feeder or its bracket
    const pieces = Object.values(placements).map(pl => ({ left: pl.left, top: pl.top, w: pl.width, h: pl.height, k: 0.5 }));
    const cover = (me, o) => Math.max(0, Math.min(me.r, o.left + o.w) - Math.max(me.l, o.left)) * Math.max(0, Math.min(me.b, o.top + o.h * 0.92) - Math.max(me.t, o.top + o.h * 0.08));
    let best = null;
    if (pileEl) { const r = pileEl.getBoundingClientRect(); if (r.width) boxes.push({ left: (r.left - br.left) / br.width, top: (r.top - br.top) / br.height, w: r.width / br.width, h: r.height / br.height }); }
    [top + 0.012, 0.25, 0.47, 0.17, 0.33].forEach((y, k) => {
      for (const x of [0.5, 0.06 + tw / 2, 0.94 - tw / 2]) {
        const me = { l: x - tw / 2, r: x + tw / 2, t: y, b: y + th };
        let d = k * 1e-4 + (x === 0.5 ? 0 : 5e-5);
        for (const o of boxes) d += cover(me, o);
        for (const o of pieces) d += cover(me, o) * o.k;
        if (!best || d < best.d) best = { d, y, x };
      }
    });
    tag.style.top = (best.y * 100) + '%';
    tag.style.left = (best.x * 100) + '%';
  }
  function sceneLife(s, t) {
    // the rarest bird here (rarity 4-5) turns heads: the others face it, a soft light falls on it
    let rare = null;
    for (const v of s.visitors) { const b = BIRD_BY_ID[v.speciesId]; if (b && b.rarity >= 4 && E.visitorPose(v, t) !== 'fly' && (!rare || b.rarity > BIRD_BY_ID[rare.speciesId].rarity)) rare = v; }
    const rid = rare ? rare.id : null;
    if (rid !== hushFor) {
      hushFor = rid;
      const rb = rid && birdEls.get(rid);
      if (rb && rb.box) {
        const cx = rb.box.left + rb.box.w / 2, cy = rb.box.top + rb.box.h / 2;
        hushEl.style.setProperty('--hx', (cx * 100) + '%'); hushEl.style.setProperty('--hy', (cy * 100) + '%');
        const tag = hushEl.querySelector('.pb-hush-tag');
        tag.textContent = HUSH_LINES[Math.floor(hash01(rid) * HUSH_LINES.length)];
        hushEl.hidden = false; hushEl.classList.remove('on'); void hushEl.offsetWidth; hushEl.classList.add('on');
        placeHushTag(tag);
        // the line is a moment, not a sign: it fades after a few seconds (the soft light stays)
        tag.classList.remove('gone'); clearTimeout(hushTagTimer);
        hushTagTimer = setTimeout(() => tag.classList.add('gone'), 6000);
        for (const [vid, b] of birdEls) {
          if (vid === rid || !b.box) continue;
          b.flip = b.box.left + b.box.w / 2 > cx;
          b.el.classList.toggle('flip', b.flip); b.el.classList.add('watching');
          const v = s.visitors.find(x => x.id === vid); if (v) drawPose(b, v, E.visitorPose(v, t));
        }
      } else {
        hushEl.classList.remove('on'); hushEl.hidden = true;
        for (const b of birdEls.values()) b.el.classList.remove('watching');
      }
    }
    if (reduceMotion()) return;
    // neighbours: two birds close together trade a note now and then (more often when they share a seat)
    const pn = performance.now();
    if (pn < nextChat || holding() || arranging) return;
    nextChat = pn + 11000 + Math.random() * 14000;
    const here = [...birdEls.entries()].filter(([, b]) => b.box && !b.el.classList.contains('held'));
    let best = null;
    for (let i = 0; i < here.length; i++) for (let j = i + 1; j < here.length; j++) {
      const a = here[i][1].box, c = here[j][1].box;
      const d = Math.hypot(a.left + a.w / 2 - c.left - c.w / 2, (a.top + a.h / 2 - c.top - c.h / 2) * H / W);
      if (d < 0.34 && (!best || d < best.d)) best = { d, a: here[i][1], c: here[j][1] };
    }
    if (!best) return;
    const glyph = ['♪', '♪♫', '?', '!', '♥', '…'][Math.floor(Math.random() * 6)];
    const ax = best.a.box.left + best.a.box.w / 2, cx2 = best.c.box.left + best.c.box.w / 2;
    const bh = boxEl.getBoundingClientRect().height || 500;
    const x = (ax + cx2) / 2, y = Math.max(visibleTop() + 40 / bh, Math.min(best.a.box.top, best.c.box.top) + 0.01);
    const bub = h(`<span class="pb-chat" aria-hidden="true" style="left:${x * 100}%;top:${y * 100}%">${glyph}</span>`);
    birdsEl.appendChild(bub);
    for (const b of [best.a, best.c]) { b.el.classList.remove('chirp'); void b.el.offsetWidth; b.el.classList.add('chirp'); }
    setTimeout(() => bub.remove(), 2400);
  }

  renderPorch(true);
  welcomeSouvenir();
  syncBirds(st(), now(), false);
  syncYard(st(), now());
  syncGifts(st(), false);
  renderPanel(st(), now());
  placeGuests();
  const unsub = store.subscribe(update);
  // a resize changes how much sky is cropped: re-fit the birds perched high up
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
    const vs = st().visitors;
    for (const [vid, b] of birdEls) positionBird(b, vs.find(v => v.id === vid));
    declutter(st());
  }) : null;
  if (ro) ro.observe(scene);
  // Very large text leaves little room between the title and the panel. Rather than shrink the picture until nothing
  // in it can be tapped, give it a real size and let the page scroll (styles/porch.css, .porch.tall).
  const fit = () => { root.classList.remove('tall'); root.classList.toggle('tall', scene.clientHeight < 270); };
  const fitter = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
  if (fitter) for (const n of [el, $('.porch-head'), $('.porch-panel')]) fitter.observe(n);   // these change size when our fonts arrive, too
  // pre-open a sheet when asked (e.g. go('porch', {open: 'feeder'}))
  if (ctx.params && ctx.params.open === 'feeder' && !wildId()) openFeederSheet();   // (the feeder stays home on an expedition)

  return () => {
    mounted = false;
    unsub(); offEvent();
    if (ro) ro.disconnect();
    if (fitter) fitter.disconnect();
    document.removeEventListener('keydown', onKey);
    clearTimeout(skyTimer); clearTimeout(hushTagTimer); clearTimeout(santaTimer); clearTimeout(dragonTimer); clearTimeout(flockTimer); clearTimeout(batTimer); clearTimeout(fwTimer);
    window.removeEventListener('porchlight:preview', onPreview);
    if (porchHooks.collectAll === collectAll) porchHooks.collectAll = null;
    if (sheet) { try { sheet.close(); } catch {} }
  };
}
