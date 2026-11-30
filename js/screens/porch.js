// Porchlight Birds — the porch: the main idle scene where birds visit. Owned by the porch part.
// mount(el, ctx) builds the scene once, then a 1 s store subscription diffs visitors / gifts / panel
// in place (by visitorId and giftId), so animations and taps survive the tick.
import * as E from '../engine.js';
import { ITEM_BY_ID } from '../data/items.js';
import { BIRD_BY_ID, REGIONS } from '../data/birds.js';
import { backdropSVG, porchPlacement, PORCH_ANCHORS } from '../art/scenery.js';
import { itemSVG, ITEM_PERCH } from '../art/items.js';
import { birdSVG, birdAnchor, keepsakeSVG } from '../art/bird.js';
import { h, esc, openSheet, fmtNum, fmtDuration, hash01 } from '../ui.js';
import { ICONS } from '../art/icons.js';
import { note, recentRecap } from './notify.js';

const W = 390, H = 560;
const BIRD_W = { s: 0.2, m: 0.235, l: 0.275 };  // bird box width as a fraction of the design box
const FEEDER_W = 0.36;                           // the feeder hangs a little larger than the default: it is the stage
const RARITY_WORD = ['', 'common', 'uncommon', 'scarce', 'rare', 'very rare'];
const TOD_WORD = { dawn: 'early morning', day: 'daytime', dusk: 'evening', night: 'night' };
const MAX_GIFT_SPRITES = 14;
// tidy places on the boards where gifts are set down (fractions of the design box): two loose rows
// (the third row keeps clear of the front spots' "+" markers)
const GIFT_SLOTS = [
  ...[0.1, 0.255, 0.41, 0.565, 0.72, 0.875].map(x => [x, 0.8]),
  ...[0.175, 0.33, 0.485, 0.64, 0.795, 0.93].map(x => [x, 0.852]),
  ...[0.065, 0.345, 0.655, 0.935].map(x => [x, 0.915]),
].map(([x, y], k) => ({ x: x + (hash01('gs' + k) - 0.5) * 0.03, y: y + (hash01('gy' + k) - 0.5) * 0.014 }));
/** Set while the porch is on screen, so the away recap can gather gifts with the porch's own animation. */
export const porchHooks = { collectAll: null };
const reduceMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

export function badge(state) {
  const n = (state && state.gifts && state.gifts.length) || 0;
  return n ? (n > 99 ? '99+' : String(n)) : '';
}

// ───────────────────────── little helpers (also used by notify.js) ─────────────────────────
export function priceHTML(price = {}) {
  const parts = [];
  if (price.coins) parts.push(`<span class="pb-price">${ICONS.coin}${fmtNum(price.coins)}</span>`);
  if (price.trinkets) parts.push(`<span class="pb-price">${ICONS.trinket}${fmtNum(price.trinkets)}</span>`);
  if (price.feathers) parts.push(`<span class="pb-price">${ICONS.feather}${fmtNum(price.feathers)}</span>`);
  return parts.join(' ') || 'free';
}
export function starsHTML(n, max = 5) {
  let s = '';
  for (let i = 1; i <= max; i++) s += `<i class="pb-star ${i <= n ? 'on' : ''}">${ICONS.star}</i>`;
  return `<span class="pb-stars" aria-label="${n} stars">${s}</span>`;
}
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
const birdName = id => (BIRD_BY_ID[id] && BIRD_BY_ID[id].name) || 'a bird';
/** 'a Chickadee' / 'an American Goldfinch' */
export const aBird = id => { const n = birdName(id); return (/^[aeiou]/i.test(n) ? 'an ' : 'a ') + n; };
const itemName = id => (ITEM_BY_ID[id] && ITEM_BY_ID[id].name) || id;
function miniBirds(ids, max = 5) {
  const shown = ids.slice(0, max).map(id => `<span class="pb-mini" title="${esc(birdName(id))}">${birdSVG(id, { size: 34 })}</span>`).join('');
  return shown + (ids.length > max ? `<span class="pb-mini-more">+${ids.length - max}</span>` : '');
}
function stayWords(ms) {
  if (ms <= 1500) return 'just leaving';
  if (ms < 60000) return 'only a moment longer';
  const m = Math.round(ms / 60000);
  return m === 1 ? 'about a minute more' : `about ${m} more minutes`;
}
function whyWords(v) {
  if (v.why === 'food') return `came for the ${itemName(v.seedId).toLowerCase()}`;
  if (v.why === 'scatter') return 'pecking at the spilled mix';
  if (v.why === 'decor') return `came for the ${itemName(v.itemId).toLowerCase()}`;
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

// ───────────────────────── the screen ─────────────────────────
export function mount(el, ctx) {
  const { store } = ctx;
  const now = () => ctx.now();
  const st = () => store.get();
  const home = st().homeRegion || 'eastern_backyard';
  const region = REGIONS.find(r => r.id === home);

  el.innerHTML = '';
  const root = h(`<div class="porch">
    <div class="porch-head">
      <div class="porch-head-text">
        <div class="porch-title"><span class="label pb-where">${esc(region ? region.name : 'My porch')}</span><span class="note pb-when"></span></div>
        <div class="note pb-status" aria-live="polite"></div>
      </div>
      <button class="btn secondary small pb-arrange">Arrange</button>
    </div>
    <div class="porch-scene">
      <div class="pb-box">
        <div class="pb-backdrop"></div><div class="pb-sky"></div><div class="pb-yard"></div><div class="pb-items"></div><div class="pb-spots"></div><div class="pb-birds"></div><div class="pb-gifts"></div>
        <span class="pb-empty-note" hidden><b>empty!</b><small>fill me up below</small></span>
      </div>
    </div>
    <div class="porch-panel">
      <button class="pb-jar" aria-label="Feeder and seed"><span class="pb-jar-svg"></span></button>
      <div class="pb-seed">
        <div class="pb-seed-name label"></div>
        <div class="pb-seed-sub note"></div>
        <button class="btn small pb-refill"></button>
      </div>
      <div class="pb-actions">
        <button class="btn sun small pb-collect" hidden></button>
      </div>
    </div>
  </div>`);
  el.appendChild(root);

  const $ = sel => root.querySelector(sel);
  const scene = $('.porch-scene'), backdropEl = $('.pb-backdrop'), itemsEl = $('.pb-items'), spotsEl = $('.pb-spots'),
    birdsEl = $('.pb-birds'), giftsEl = $('.pb-gifts'), yardEl = $('.pb-yard'), skyEl = $('.pb-sky'), boxEl = $('.pb-box');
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
    const s = st(), tod = E.timeOfDay(now()), empty = E.feederInfo(s, now()).empty;
    const key = JSON.stringify([tod, s.porch.feeder.itemId, s.porch.spots, s.upgrades, arranging, E.nextSpotPrice(s), empty]);
    if (key === porchKey && !force) return false;
    porchKey = key;
    root.dataset.time = tod;
    $('.pb-when').textContent = '· ' + TOD_WORD[tod];
    const list = placedList(s);
    backdropEl.innerHTML = backdropSVG(home, { timeOfDay: tod, items: list });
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
    itemsEl.innerHTML = '';
    for (const p of list) {
      const pl = placements[p.spot];
      let warm = 0;
      if (dark) for (const a of lanterns) { const d = Math.hypot(a.x - pl.anchor.x, (a.y - pl.anchor.y) * H / W); warm = Math.max(warm, 1 - d / 0.35); }
      const tier = p.spot === 'feeder' ? 0 : (s.upgrades[p.id] || 0);
      let art = itemSVG(p.id, { size: Math.round(pl.width * W), placed: true, timeOfDay: tod, warm: Math.max(0, warm) });
      if (p.spot === 'feeder' && empty) art = emptyFeederArt(art);
      const b = h(`<button class="pb-item ${p.spot === 'feeder' ? 'is-feeder' : ''}" data-spot="${p.spot}" data-item="${p.id}" aria-label="${esc(itemName(p.id))}"
        style="left:${pl.left * 100}%;top:${pl.top * 100}%;width:${pl.width * 100}%;height:${pl.height * 100}%;z-index:${pl.z * 10}">
        ${art}
        ${tier ? `<span class="pb-tier" aria-label="upgrade tier ${tier}">${'✦'.repeat(tier)}</span>` : ''}</button>`);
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
        ${locked ? `${ICONS.lock}<span class="pb-spot-price">${price ? priceHTML(price) : ''}</span>` : '<span class="pb-plus">+</span>'}</button>`);
      m.onclick = e => { e.stopPropagation(); locked ? openUnlockSheet() : openPlaceSheet(i); };
      spotsEl.appendChild(m);
    }
    for (const [vid, b] of birdEls) positionBird(b, s.visitors.find(v => v.id === vid));
    markOccupied(s);
    // the "empty" tag hangs just under the feeder tray, not over the sky
    const fp = placements.feeder, tag = $('.pb-empty-note');
    if (fp) { tag.style.left = (fp.anchor.x * 100) + '%'; tag.style.top = ((fp.top + fp.height * 0.84) * 100) + '%'; }
    return true;
  }

  // ── birds ──
  function perchPoint(v, mirror = false) {
    const pl = placements[v.spot];
    if (!pl) return null;
    const perch = ITEM_PERCH[v.itemId] || { x: 0.5, y: 0.3 };
    let px = mirror ? 1 - perch.x : perch.x, flip = false;
    if (v.spot === 'feeder') {
      const n = (ITEM_BY_ID[v.itemId] && ITEM_BY_ID[v.itemId].perches) || 2;
      const a = perch.x, b = 1 - perch.x;
      const order = n <= 1 ? [0] : [0, n - 1, ...Array.from({ length: n - 2 }, (_, k) => k + 1)];
      const slot = order[(v.perch || 0) % n] ?? 0;
      px = n <= 1 ? a : a + (b - a) * slot / (n - 1);
      flip = px > 0.52;
    } else {
      flip = pl.anchor.x > 0.55 ? hash01(v.id) < 0.8 : hash01(v.id) < 0.2;
      if (mirror) flip = !flip;
    }
    return { x: pl.left + px * pl.width, y: pl.top + perch.y * pl.height, flip, row: pl.row };
  }
  function birdBox(v, pt) {
    const bird = BIRD_BY_ID[v.speciesId];
    const bw = (BIRD_W[bird ? bird.size : 'm'] || 0.17) * (pt.row === 0 ? 0.85 : 1);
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
    if (v.spot !== 'feeder' && out(box) > 0) {
      const pt2 = perchPoint(v, true), box2 = birdBox(v, pt2);
      if (out(box2) < out(box)) { pt = pt2; box = box2; }
    }
    const { bw, an } = box;
    const bh = bw * W / H;
    b.flip = pt.flip;
    b.el.style.left = (pt.x - an.x * bw) * 100 + '%';
    b.el.style.top = (pt.y - an.y * bh) * 100 + '%';
    b.el.style.width = bw * 100 + '%';
    b.el.style.height = bh * 100 + '%';
    b.el.classList.toggle('flip', pt.flip);
    b.box = { left: pt.x - an.x * bw, top: pt.y - an.y * bh, w: bw, h: bh };
  }
  function drawPose(b, v, pose) {
    if (b.pose === pose && b.drawnFlip === b.flip) return;
    b.pose = pose; b.drawnFlip = b.flip;
    b.art.innerHTML = birdSVG(v.speciesId, { pose, size: 64, flip: b.flip });
    b.el.dataset.pose = pose;
  }
  function addBird(v, t, animate) {
    const bird = BIRD_BY_ID[v.speciesId];
    const el = h(`<button class="pb-bird" data-vid="${v.id}" aria-label="${esc(birdName(v.speciesId))}: tap to look closer">
      <span class="pb-bird-move"><span class="pb-bird-bob"><span class="pb-bird-art"></span></span></span></button>`);
    const bob = el.querySelector('.pb-bird-bob');
    const r = hash01(v.id + 'b');
    bob.style.animationDelay = `-${(r * 3).toFixed(2)}s`;
    bob.style.animationDuration = `${(2.6 + r * 1.4).toFixed(2)}s`;
    el.querySelector('.pb-bird-art').style.animationDelay = `${(2 + hash01(v.id + 'h') * 7).toFixed(2)}s`;
    const b = { el, art: el.querySelector('.pb-bird-art'), pose: null, size: bird && bird.size, speciesId: v.speciesId };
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
    el.onclick = e => { e.stopPropagation(); if (arranging) return; poke(el, v.speciesId); setTimeout(() => openBirdCard(v.id), reduceMotion() ? 0 : 380); };
    birdsEl.appendChild(el);
  }
  /** Hop down from the railing (fromRect, screen px) onto the bird's perch. */
  function flyFromRect(b, fromRect) {
    const mv = b.el.querySelector('.pb-bird-move');
    requestAnimationFrame(() => {
      const to = b.el.getBoundingClientRect();
      if (!to.width) return;
      const dx = fromRect.left + fromRect.width / 2 - (to.left + to.width / 2), dy = fromRect.bottom - to.bottom, sc = fromRect.width / to.width;
      mv.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(${sc})` },
        { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 46}px) scale(${(sc + 1) / 2})`, offset: 0.5 },
        { transform: 'translate(0, -8%)', offset: 0.85 },
        { transform: 'none' }], { duration: 950, easing: 'cubic-bezier(.3,.6,.4,1)' });
    });
  }
  /** A tap on a bird in the scene: it hops and calls back before anything else happens. */
  function poke(el, speciesId) {
    if (reduceMotion()) return;
    el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop');
    const call = ((BIRD_BY_ID[speciesId] && BIRD_BY_ID[speciesId].call) || 'chip!').split(/[,;.]/)[0].trim().slice(0, 18);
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
    if (!b.el.classList.contains('startled') && E.timeOfDay(t) !== 'night' && !yard.has(b.speciesId) && hash01(vid + 'rail') < 0.6 && yard.size < 5) {
      const x = yardSpot(b.box ? b.box.left + b.box.w / 2 : 0.5);
      if (x != null) {
        const box = yardBox(b.speciesId, x), br = boxEl.getBoundingClientRect(), from = b.el.getBoundingClientRect();
        if (br.width && from.width) {
          const tx = br.left + (box.left + box.w / 2) * br.width, ty = br.top + (box.top + box.h) * br.height;
          const dx = tx - (from.left + from.width / 2), dy = ty - from.bottom, sc = box.w * br.width / from.width;
          yardReserve.set(b.speciesId, x);
          b.art.innerHTML = birdSVG(b.speciesId, { pose: 'fly', size: 64, flip: dx < 0 });
          const a = b.el.querySelector('.pb-bird-move').animate([
            { transform: 'none' }, { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 40}px) scale(${(1 + sc) / 2})`, offset: 0.5 },
            { transform: `translate(${dx}px, ${dy}px) scale(${sc})` }], { duration: 900, easing: 'cubic-bezier(.4,.2,.5,1)', fill: 'forwards' });
          a.onfinish = () => {
            b.el.remove(); yardReserve.delete(b.speciesId);
            if (!mounted || yard.has(b.speciesId) || st().visitors.some(v => v.speciesId === b.speciesId)) return;
            addYardBird(b.speciesId, x, false, now() + (100 + hash01(vid + 'u') * 140) * 1000);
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

  // ── the yard: birds about the garden, waiting on the porch railing ──
  // They are not visitors (they cannot be photographed or leave gifts). They are the home birds that
  // are about right now: ones that just left and are pausing nearby, the ones most likely to land next,
  // and after a long absence the ones from the recap. How many there are follows the real traffic
  // (trafficRate) and how furnished the porch is, so a busier porch looks busier. When one of them
  // actually arrives, that very bird hops down onto its perch.
  const yard = new Map();        // speciesId -> {el, art, x, until, pose}
  const yardReserve = new Map(); // speciesId -> x, a porch bird on its way up to the railing
  const yardGone = new Map();    // speciesId -> when it last flew off the railing (no instant comebacks)
  let held = [], yardRefresh = false, yardPause = 0, yardFilled = false, yardLastAdd = 0, yardLastDrop = 0;
  const RAIL = PORCH_ANCHORS.railTop;
  const YARD_W = { s: 0.15, m: 0.17, l: 0.195 };
  const holding = () => !!(st().away || document.querySelector('.nt-recap'));
  function yardBox(speciesId, x) {
    const bird = BIRD_BY_ID[speciesId];
    const bw = YARD_W[bird ? bird.size : 'm'] || 0.155, bh = bw * W / H;
    const flip = x > 0.5 ? hash01(speciesId + 'f') < 0.75 : hash01(speciesId + 'f') < 0.25;
    const an = birdAnchor(speciesId, { flip });
    return { left: x - an.x * bw, top: RAIL + 0.004 - an.y * bh, w: bw, h: bh, flip };
  }
  /** Can a railing bird stand at x? Not behind a hanging swing, a tall piece, a porch bird or the post. */
  function railFree(x, ignore) {
    const half = 0.065;
    const blocks = [[0, 0.045], [0.875, 1]];
    for (const pl of Object.values(placements)) {
      if (pl.top < RAIL + 0.005 && pl.top + pl.height * 0.8 > RAIL - 0.105) blocks.push([pl.left + pl.width * 0.14, pl.left + pl.width * 0.86]);
    }
    for (const b of birdEls.values()) if (b.box && b.box.top < RAIL && b.box.top + b.box.h > RAIL - 0.13) blocks.push([b.box.left + b.box.w * 0.1, b.box.left + b.box.w * 0.9]);
    if (!blocks.every(([a, c]) => x + half <= a || x - half >= c)) return false;
    for (const [id, y] of yard) if (id !== ignore && Math.abs(y.x - x) < 0.15) return false;
    for (const [id, rx] of yardReserve) if (id !== ignore && Math.abs(rx - x) < 0.15) return false;
    return true;
  }
  /** A free railing position, as near to `near` as possible (or the nicest free one). */
  function yardSpot(near) {
    let best = null, bd = Infinity;
    for (let x = 0.09; x <= 0.83; x += 0.02) {
      if (!railFree(x)) continue;
      const d = near == null ? hash01('ys' + Math.round(x * 50) + yard.size) : Math.abs(x - near);
      if (d < bd) { bd = d; best = x; }
    }
    return best;
  }
  function yardTarget(s, t, fi) {
    const items = s.porch.spots.filter(Boolean).length;
    let n = fi.empty ? 2 : 1 + Math.min(2, Math.floor(E.trafficRate(s, t) / 3)) + (items >= 2 ? 1 : 0) + (items >= 5 ? 1 : 0);
    if (E.timeOfDay(t) === 'night') n = Math.min(n, 4);
    return Math.min(5, n);
  }
  function yardCandidates(s, t, fi) {
    const ep = Math.floor(t / 240000), rc = recentRecap(), out = new Map();
    const fromRecap = new Set(rc && performance.now() - rc.shownAt < 15 * 60000 ? Object.keys(rc.visits || {}) : []);
    for (const r of E.visitChances(s, t)) {
      if (!r.enabled || r.present || yardReserve.has(r.speciesId)) continue;
      const cooling = !!(r.coolingUntil && r.coolingUntil > t);
      if (!(fi.empty ? (r.reason === 'no_seed' || cooling) : (r.rate > 0 || cooling))) continue;
      out.set(r.speciesId, { row: r, cooling, score: (cooling ? 0.6 : 0) + (fromRecap.has(r.speciesId) ? 3 : 0) + Math.min(2.5, (r.rate || 0) * 0.8) + hash01(r.speciesId + ep) * 1.2 });
    }
    return out;
  }
  function yardPose(id, y, t) {
    if (E.timeOfDay(t) === 'night') return 'sleep';
    const k = Math.floor((t + hash01(id + 'p') * 12000) / 12000);
    return ['perch', 'sing', 'perch', 'fluff', 'peck', 'perch'][Math.floor(hash01(id + k) * 6)];
  }
  function addYardBird(id, x, animate, until) {
    const box = yardBox(id, x);
    const el = h(`<button class="pb-ybird" data-species="${id}" aria-label="${esc(birdName(id))} on the railing: tap to say hello"
      style="left:${box.left * 100}%;top:${box.top * 100}%;width:${box.w * 100}%;height:${box.h * 100}%">
      <span class="pb-bird-move"><span class="pb-bird-bob"><span class="pb-bird-art"></span></span></span></button>`);
    if (box.flip) el.classList.add('flip');
    const r = hash01(id + 'yb');
    el.querySelector('.pb-bird-bob').style.animationDelay = `-${(r * 3).toFixed(2)}s`;
    const y = { el, art: el.querySelector('.pb-bird-art'), x, until, pose: null, flip: box.flip };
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
    y.art.innerHTML = birdSVG(id, { pose, size: 56, flip: y.flip });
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
    if (E.timeOfDay(t) === 'night') return `The ${name} is dozing on the railing.`;
    if (E.feederInfo(s, t).empty) return `The ${name} is on the railing, waiting for seed.`;
    if (!row) return `The ${name} is about the garden.`;
    const every = row.everyMs && isFinite(row.everyMs) ? ` It drops in about every ${fmtDuration(row.everyMs).replace(/ \d+s$/, '')}.` : '';
    if (row.coolingUntil && row.coolingUntil > t) return `The ${name} was just here and is resting nearby.${every}`;
    return `The ${name} is eyeing the porch.${every}`;
  }
  function syncYard(s, t) {
    if (holding()) { yardFilled = true; yardRefresh = true; return; }   // after the recap they arrive one by one
    const rt = performance.now();
    if (rt < yardPause) return;
    const fi = E.feederInfo(s, t);
    const cands = yardCandidates(s, t, fi), target = yardTarget(s, t, fi);
    for (const [id, y] of [...yard]) if (!cands.has(id) || !railFree(y.x, id)) yardLeave(id);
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
      const stay = (c.cooling ? 90 : 150) + hash01(id + Math.floor(t / 60000)) * 240;
      addYardBird(id, x, !first, t + stay * 1000);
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
    if (!mounted || document.hidden || reduceMotion() || E.timeOfDay(t) === 'night' || holding() || !s.homeList || !s.homeList.length) return;
    const ids = s.homeList.filter(id => !s.hidden[id]);
    const id = ids[Math.floor(hash01('skyb' + skyN++) * ids.length)];
    if (!id) return;
    const ltr = hash01('skyd' + skyN) < 0.5;
    const el = h(`<span class="pb-flyby" aria-hidden="true" style="top:${(10 + hash01('skyy' + skyN) * 18).toFixed(1)}%">${birdSVG(id, { pose: 'fly', size: 40, flip: !ltr })}</span>`);
    skyEl.appendChild(el);
    const a = el.animate([{ left: ltr ? '-12%' : '104%', transform: 'translateY(0)' }, { transform: 'translateY(-14px)', offset: 0.3 }, { transform: 'translateY(8px)', offset: 0.65 }, { left: ltr ? '104%' : '-12%', transform: 'translateY(-6px)' }],
      { duration: 6500 + hash01('skyt' + skyN) * 3000, easing: 'linear' });
    a.onfinish = () => el.remove();
  }
  skyTimer = setTimeout(skyFlyby, 5000);

  // ── gifts on the boards ──
  // Each gift is set down in its own tidy place on the boards, as close as possible to where the bird sat.
  const giftSlot = new Map();   // giftId -> slot index
  function wantX(g, s) {
    const at = E.placedAt(s, g.itemId), r1 = hash01(g.id + 'x');
    if (at === 'feeder') return PORCH_ANCHORS.feederHook.x - 0.1 + r1 * 0.16;
    if (at != null && placements[at]) return placements[at].anchor.x - 0.06 + r1 * 0.12;
    return 0.12 + r1 * 0.76;
  }
  function giftPos(g, s) {
    let i = giftSlot.get(g.id);
    if (i == null) {
      const used = new Set(giftSlot.values()), x = wantX(g, s);
      // keep parcels off the birds and off the body of the front-row pieces
      const birdsAt = [...birdEls.values()].map(b => b.box).filter(Boolean);
      const fronts = Object.values(placements).filter(pl => pl.row === 1);
      const inside = (p, bx, l0, l1, t0, t1) => p.x > bx.left + bx.w * l0 && p.x < bx.left + bx.w * l1 && p.y > bx.top + bx.h * t0 && p.y < bx.top + bx.h * t1;
      let best = -1, bd = Infinity;
      GIFT_SLOTS.forEach((p, k) => {
        if (used.has(k)) return;
        let d = Math.abs(p.x - x) + k * 0.0005 + (p.y - 0.8) * 0.4;
        for (const bx of birdsAt) if (inside({ x: p.x, y: p.y - 0.02 }, { left: bx.left - 0.03, top: bx.top, w: bx.w + 0.06, h: bx.h + 0.03 }, 0, 1, 0, 1)) d += 2;
        for (const pl of fronts) if (inside(p, { left: pl.left, top: pl.top, w: pl.width, h: pl.height }, 0.18, 0.82, 0.3, 0.95)) d += 0.6;
        if (d < bd) { bd = d; best = k; }
      });
      if (best < 0) return { x: Math.max(0.08, Math.min(0.9, x)), y: 0.86 };
      i = best; giftSlot.set(g.id, i);
    }
    return GIFT_SLOTS[i];
  }
  function syncGifts(s, animate = true) {
    const shown = s.gifts.filter(g => g.keepsake).concat(s.gifts.filter(g => !g.keepsake).slice(-MAX_GIFT_SPRITES)).slice(-GIFT_SLOTS.length);
    const keep = new Set(shown.map(g => g.id));
    for (const [id, el] of [...giftEls]) if (!keep.has(id)) { el.remove(); giftEls.delete(id); }
    for (const id of [...giftSlot.keys()]) if (!keep.has(id)) giftSlot.delete(id);
    for (const g of shown) {
      if (giftEls.has(g.id)) continue;
      const p = giftPos(g, s);
      const el = h(`<button class="pb-gift ${g.keepsake ? 'keepsake' : ''}" style="left:${p.x * 100}%;top:${p.y * 100}%;z-index:${60 + Math.round(p.y * 30)}"
        aria-label="Gift from the ${esc(birdName(g.speciesId))}: tap to collect">${giftSVG(g, 40)}</button>`);
      if (animate) el.classList.add('drop');
      el.onclick = e => { e.stopPropagation(); collectOne(g.id, el); };
      giftsEl.appendChild(el);
      giftEls.set(g.id, el);
    }
    // more gifts than sprites: the panel's "Collect N" button counts them all; the boards stay tidy
  }
  function flyGift(res, fromEl) {
    const r = fromEl.getBoundingClientRect();
    if (res.coins) flyToHud(r, 'coins', Math.ceil(res.coins / 4));
    if (res.trinkets) setTimeout(() => flyToHud(r, 'trinkets', res.trinkets), 120);
    if (res.feathers) setTimeout(() => flyToHud(r, 'feathers', res.feathers), 240);
  }
  function revealKeepsakes(list) {
    const next = () => { const k = list.shift(); if (k) showKeepsakeReveal(k.speciesId, k.keepsakeId, { onDone: next, go: ctx.go }); };
    next();
  }
  function collectOne(giftId, gel) {
    const res = store.dispatch('collectGifts', { giftId });
    if (!res.ok) { syncGifts(st()); return; }
    flyGift(res, gel);
    giftEls.delete(giftId); giftSlot.delete(giftId);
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
    const res = store.dispatch('collectGifts', {});
    if (!res.ok) return res;
    const btn = $('.pb-collect');
    if (quiet) {                                  // the recap flies the coins itself; the boards just clear
      els.forEach(gel => gel.classList.add('picked'));
      setTimeout(() => { for (const gel of els) gel.remove(); }, 420);
      giftEls.clear(); giftSlot.clear();
      update();
      return res;
    }
    if (!reduceMotion()) {
      els.forEach((gel, i) => {
        const r = gel.getBoundingClientRect();
        setTimeout(() => flyToHud(r, gel.classList.contains('keepsake') ? 'feathers' : 'coins', 1), i * 45);
        gel.classList.add('picked');
      });
      const r = btn.getBoundingClientRect();
      if (res.trinkets) setTimeout(() => flyToHud(r, 'trinkets', res.trinkets), 200);
      if (res.feathers) setTimeout(() => flyToHud(r, 'feathers', res.feathers), 320);
    }
    setTimeout(() => { for (const gel of els) gel.remove(); }, 420);
    giftEls.clear(); giftSlot.clear();
    const bits = [`${fmtNum(res.coins)} coins`];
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
    const free = opts.find(o => o.seed.free && o.canRefill);
    if (free) return { opt: free, payload: { seedId: free.seedId, autoBuy: true }, fallback: true };
    return { opt: loaded, payload: null };
  }
  function refillLabel(o, fallback) {
    if (!o) return 'Refill';
    if (o.need < 1) return 'Full to the brim';
    if (fallback) return `Fill with ${o.seed.name.toLowerCase()} · free`;
    if (o.seed.free) return 'Refill · free';
    if (o.bagsNeeded === 0) return 'Refill from pantry';
    const bags = o.bagsNeeded;
    return `Refill · ${ICONS.coin}${fmtNum(o.buyCost)}<small>(${bags} bag${bags > 1 ? 's' : ''})</small>`;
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
    note(res.flurry ? `Filled up${spent}. Hear that? Wings, already.` : `Topped up${spent}.`);
    update();
    return res;
  }
  $('.pb-refill').onclick = () => doRefill(quickRefill(st()).payload, $('.pb-jar'));
  $('.pb-jar').onclick = () => openFeederSheet();
  $('.pb-collect').onclick = () => collectAll();
  $('.pb-arrange').onclick = () => setArranging(!arranging);

  function setArranging(on) {
    arranging = on;
    root.classList.toggle('arranging', on);
    $('.pb-arrange').textContent = on ? 'Done' : 'Arrange';
    $('.pb-arrange').classList.toggle('sun', on);
    $('.pb-arrange').setAttribute('aria-pressed', on ? 'true' : 'false');
    renderPanel(st(), now());
    $('.pb-empty-note').hidden = !root.classList.contains('feeder-empty') || on;
    renderPorch(true);
  }

  function renderPanel(s, t) {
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
      rb.innerHTML = refillLabel(q.opt, q.fallback);
      rb.disabled = !q.payload || (q.opt && q.opt.need < 1);
      rb.classList.toggle('berry', fi.empty);
      rb.classList.toggle('nudge', fi.empty || fi.pct < 0.15);
      const cb = $('.pb-collect');
      cb.hidden = !gifts;
      cb.innerHTML = `${ICONS.coin}<span>Collect ${gifts > 99 ? '99+' : gifts}</span>`;
      root.classList.toggle('feeder-empty', fi.empty);
      $('.pb-empty-note').hidden = !fi.empty || arranging;
    }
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
    let status;
    if (arranging) status = 'Arranging: tap a spot or a piece';
    else if (n === 0 && fi.empty) status = ny ? `${ny === 1 ? `the ${birdName(firstYard)} is` : `${ny} birds are`} waiting for seed` : 'the feeder needs filling';
    else if (n === 0 && ny === 1) status = `the ${birdName(firstYard)} is eyeing the porch`;
    else if (n === 0 && ny > 1) status = `${ny} birds on the railing, eyeing the porch`;
    else if (n === 0) status = giftsBit ? `${giftsBit}, someone will be by soon` : 'someone will be by soon';
    else if (n === 1) { const who = cap(aBird(s.visitors.find(v => !held.includes(v.id)).speciesId)); status = ny ? `${who} · ${ny} on the railing` : `${who} is visiting${giftsBit ? ` · ${giftsBit}` : ''}`; }
    else status = `${n} birds on the porch${ny ? ` · ${ny} more on the railing` : giftsBit ? ` · ${giftsBit}` : ''}`;
    const stEl = $('.pb-status'); if (stEl.textContent !== status) stEl.textContent = status;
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
    const tilt = hash01(vid) < 0.5 ? 'tilt-l' : 'tilt-r';
    const sh = openMySheet(`<div class="pb-card">
      <div class="pb-card-top">
        <div class="pb-card-bird ${tilt}"><i class="tape corner-l"></i><div class="pb-card-bird-art"></div><div class="pb-flash"></div></div>
        <div class="pb-card-id">
          <h2>${esc(bird.name)}</h2>
          <div class="note"><i>${esc(bird.sci || '')}</i></div>
          <div class="pb-card-tags">
            <span class="pb-tag">${RARITY_WORD[bird.rarity] || ''}</span>
            ${status && status.visits <= 1 ? '<span class="stamp">first visit</span>' : `<span class="pb-tag">visit no. ${status ? status.visits : 1}</span>`}
          </div>
          <div class="pb-card-call note">"${esc(bird.call || '')}"</div>
        </div>
      </div>
      <p class="pb-blurb">${esc(bird.blurb || '')}</p>
      <div class="pb-card-stay note"></div>
      <div class="pb-shoot">
        <button class="btn sun pb-snap">${ICONS.camera}<span>Snap photo</span></button>
        <div class="pb-odds"></div>
      </div>
      <div class="pb-result"></div>
    </div>`, {}, tick);
    const q = sel => sh.el.querySelector(sel);
    let lastPose = null, gone = false;
    function tick() {
      const s2 = st(), v2 = s2.visitors.find(x => x.id === vid), t = now();
      if (!v2) {
        if (!gone) { gone = true; q('.pb-card-stay').textContent = 'It has flown off. It will be back another time.'; q('.pb-snap').disabled = true; q('.pb-odds').textContent = ''; q('.pb-card-bird').classList.add('gone'); }
        return;
      }
      const pose = E.visitorPose(v2, t);
      if (pose !== lastPose) { lastPose = pose; q('.pb-card-bird-art').innerHTML = birdSVG(v2.speciesId, { pose, size: 132 }); }
      const stay = `${stayWords(v2.leaveAt - t)} · ${whyWords(v2)}${v2.liked ? ` · loves the ${itemName(v2.itemId).toLowerCase()}` : ''}`;
      if (q('.pb-card-stay').textContent !== stay) q('.pb-card-stay').textContent = stay;
      const o = E.photoOdds(s2, v2, t);
      const oddsHTML = o.shotsLeft > 0
        ? `<span>${o.min === o.max ? starsHTML(o.min) : `${starsHTML(o.min)}<span class="pb-to">to</span>${starsHTML(o.max)}`}</span><span class="note">${o.pose === 'fly' ? 'it is fluttering: a blurry shot' : `${o.pose}ing`.replace('perching', 'perched').replace('flufing', 'fluffed up').replace('fluffing', 'fluffed up').replace('sleeping', 'dozing')} · ${o.shotsLeft} shot${o.shotsLeft > 1 ? 's' : ''} left</span>`
        : '<span class="note">That is all the film for this visit.</span>';
      if (q('.pb-odds').innerHTML !== oddsHTML) q('.pb-odds').innerHTML = oddsHTML;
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
      if (!res.first && !res.isBest && res.kept) lines.push('Tucked into the journal.');
      if (!res.kept && !res.first) lines.push('Not your best of this bird. Try a singing or fluffed-up moment.');
      if (res.spooked) lines.push('<b>Click!</b> That startled it. It is off in a flutter.');
      const photoTod = p.timeOfDay || E.timeOfDay(now());
      q('.pb-result').innerHTML = `<div class="pb-photo-row">
        <figure class="polaroid pb-polaroid">
          <div class="pb-photo"><div class="pb-photo-bg">${backdropSVG(home, { timeOfDay: photoTod, porch: false })}</div>
            <div class="pb-photo-bird">${birdSVG(p.speciesId, { pose: p.pose, size: 120 })}</div></div>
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
      const loadedOpt = opts.find(o => o.loaded);
      const seedRows = opts.map(o => {
        let label, cls = 'secondary', act = '';
        if (o.loaded) { label = o.need < 1 ? 'Full' : (o.seed.free || o.bagsNeeded === 0) ? 'Top up' : `Top up · ${priceHTML({ coins: o.buyCost })}`; cls = 'sun'; }
        else if (o.seed.free || o.bagsNeeded === 0) label = 'Load';
        else label = `Load · ${priceHTML({ coins: o.buyCost })}`;
        act = o.canRefill ? '' : 'disabled';
        const stock = o.seed.free ? 'free, never runs out' : o.stock ? `${o.stock} units in the pantry` : `${o.seed.price.coins} coins a bag`;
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
          <button class="btn small secondary" data-feeder="${id}">Hang it</button></div>`;
      }).join('');
      const life = fi.empty ? 'Empty. A handful of seed brings them back within minutes.' : fi.emptyAt ? `Lasts about ${fmtDuration(fi.emptyAt - t).replace(/ \d+s$/, '')} if nobody eats (they will).` : '';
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
      const g = sh.el.querySelector('[data-go]'); if (g) g.onclick = () => { closeMySheet(); ctx.go('shop'); };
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
      const fresh = prev.newToJournal.length ? `<span class="pb-tag new">${prev.newToJournal.length} not seen yet</span>` : '';
      return `<div class="pb-row"><span class="pb-row-icon sticker">${itemSVG(id, { size: 44 })}</span>
        <div class="pb-row-text"><b>${esc(it.name)}</b>${tier ? ` <span class="pb-tier-inline">${'✦'.repeat(tier)}</span>` : ''} ${where}
          <div class="pb-minis">${prev.listed.length ? miniBirds(prev.listed, 5) : '<span class="note">none of your birds care for it yet</span>'}${fresh}</div>
          ${prev.elsewhere ? `<div class="note pb-small">+${prev.elsewhere} far-off bird${prev.elsewhere > 1 ? 's' : ''} like it too</div>` : ''}</div>
        <button class="btn small" data-place="${id}">${at != null ? 'Move here' : 'Place'}</button></div>`;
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
      const r = store.dispatch('placeItem', { itemId: b.dataset.place, spot });
      if (!r.ok) { note('That does not fit there.'); return; }
      closeMySheet();
      note(`${itemName(b.dataset.place)} placed.`);
      update();
      const it = root.querySelector(`.pb-item[data-spot="${spot}"]`);
      if (it && !reduceMotion()) it.classList.add('plop');
    });
    sh.el.querySelector('[data-go]').onclick = () => { closeMySheet(); ctx.go('shop'); };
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
        <div class="pb-feeder-top"><span class="sticker pb-itemcard-art">${itemSVG(id, { size: 84 })}</span>
          <div><h2>${esc(it.name)}</h2><div class="note">spot ${spot + 1} · ${tierLine}</div><p class="pb-small">${esc(it.desc || '')}</p></div></div>
        ${sitter ? `<p class="pb-small note">A ${esc(birdName(sitter.speciesId))} is sitting on it. Moving it will send the bird off early.</p>` : ''}
        <h3 class="pb-h">Who likes it</h3>
        <div class="pb-minis">${prev.listed.length ? miniBirds(prev.listed, 7) : '<span class="note">none of your birds yet</span>'}</div>
        ${prev.elsewhere ? `<div class="note pb-small">and ${prev.elsewhere} bird${prev.elsewhere > 1 ? 's' : ''} from far away</div>` : ''}
        <h3 class="pb-h">Fix it up</h3>
        <p class="note pb-small">Each upgrade draws its fans more often${it.category === 'furniture' ? ', makes them stay longer' : ', and makes trinkets likelier'}.</p>
        <div class="pb-upgrade">${upBtn}</div>
        <h3 class="pb-h">Move it</h3>
        <div class="pb-move">${others.map(i => `<button class="btn small secondary" data-move="${i}">Spot ${i + 1}${s.porch.spots[i] ? ' (swap)' : ''}</button>`).join('')}</div>
        <div class="pb-item-btns"><button class="btn small secondary" data-act="swap">Put something else here</button><button class="btn small berry" data-act="remove">Put away</button></div>`;
      const q = sel => sh.el.querySelector(sel);
      const ub = q('[data-act="upgrade"]');
      if (ub) ub.onclick = () => {
        const r = store.dispatch('upgradeItem', { itemId: id });
        if (!r.ok) { note(r.error === 'cannot_afford' ? 'Not enough trinkets yet.' : 'Cannot upgrade that.'); return; }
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
      ${can ? '' : '<p class="note pb-small">Birds leave trinkets as gifts. A few more visits and it is yours.</p>'}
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
    renderPorch(false);
    syncBirds(s, t);
    syncYard(s, t);
    syncGifts(s);
    renderPanel(s, t);
    if (sheet && !sheet.el.isConnected) { sheet = null; sheetTick = null; }
    if (sheetTick) sheetTick();
  }
  renderPorch(true);
  syncBirds(st(), now(), false);
  syncYard(st(), now());
  syncGifts(st(), false);
  renderPanel(st(), now());
  const unsub = store.subscribe(update);
  // pre-open a sheet when asked (e.g. go('porch', {open: 'feeder'}))
  if (ctx.params && ctx.params.open === 'feeder') openFeederSheet();

  return () => {
    mounted = false;
    unsub(); offEvent();
    document.removeEventListener('keydown', onKey);
    clearTimeout(skyTimer);
    if (porchHooks.collectAll === collectAll) porchHooks.collectAll = null;
    if (sheet) { try { sheet.close(); } catch {} }
  };
}
