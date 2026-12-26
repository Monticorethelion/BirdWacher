// Shop screen: the "Seed & Sundry" general store, a scrapbook catalogue. Owned by the shop part.
import * as E from '../engine.js';
import { count } from '../ui.js';
import { ITEM_BY_ID, ITEMS, STREAM_TREATS, STREAM_TREAT_MAX, SIZE_BY_ID } from '../data/items.js';
import { BIRD_BY_ID } from '../data/birds.js';
import { itemSVG, seedPileSVG, treatSVG } from '../art/items.js';
import { birdSVG } from '../art/bird.js';
import { ICONS } from '../art/icons.js';
import { h, esc, openSheet, closeSheet, fmtNum, hash01, shortfall, CUR_WORD } from '../ui.js';
import { grantWants, cameraStars, channelOutlook, fmtEta } from './studio.js';

const CATS = [
  { id: 'feeder', label: 'Feeders', tape: '' },
  { id: 'seed', label: 'Seed & treats', tape: 'mint' },
  { id: 'furniture', label: 'Furniture', tape: 'pink' },
  { id: 'toy', label: 'Toys', tape: 'blue' },
  { id: 'camera', label: 'Camera gear', tape: '' },
  { id: 'porch', label: 'Upgrades', tape: 'mint' },
];
const CUR = [['coins', 'coin'], ['trinkets', 'trinket'], ['feathers', 'feather']];
const TIER_NAMES = ['Spruced up', 'Hand-painted', 'Heirloom'];

let category = 'feeder';
let mounted = false;

// ---------- "new affordable" badge (per-viewer convenience, so localStorage is fine) ----------
const SEEN_KEY = 'porchlight.shop.seenAffordable';
let seen = null;
function loadSeen() {
  if (seen) return seen;
  seen = new Set();
  try { const raw = localStorage.getItem(SEEN_KEY); if (raw) for (const id of JSON.parse(raw)) seen.add(id); } catch {}
  return seen;
}
function saveSeen() { try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seen])); } catch {} }
function buyableNow(state) {
  const out = [];
  for (const it of ITEMS) {
    if (it.starter || it.free) continue;
    if (it.category !== 'seed' && state.owned[it.id]) continue;
    if (E.canAfford(state, it.price)) out.push(it.id);
  }
  return out;
}
function markSeen(state) {
  const s = loadSeen(); let changed = false;
  for (const id of buyableNow(state)) if (!s.has(id)) { s.add(id); changed = true; }
  if (changed) saveSeen();
  badgeCache = { key: '', val: '' };   // the dot must clear as soon as the shop has been looked at
}
let badgeCache = { key: '', val: '' };
if (typeof window !== 'undefined') window.addEventListener?.('storage', e => { if (e.key === SEEN_KEY) { seen = null; badgeCache = { key: '', val: '' }; } });   // another tab looked at some: read them again
export function badge(state) {
  if (!state || !state.homeRegion) return '';
  if (mounted) return '';
  if (!state.visitors.length && !Object.keys(state.journal).length) return '';   // the first bird comes before any shopping
  const key = `${state.coins}|${state.trinkets}|${state.feathers}|${Object.keys(state.owned).length}`;
  if (key === badgeCache.key) return badgeCache.val;
  const s = loadSeen();
  const fresh = buyableNow(state).filter(id => !s.has(id)).length;
  badgeCache = { key, val: fresh ? '•' : '' };
  return badgeCache.val;
}

// ---------- small render helpers ----------
const icon = name => `<span class="sh-ic">${ICONS[name] || ''}</span>`;
function priceParts(price) { return CUR.filter(([k]) => price && price[k] > 0).map(([k, ic]) => ({ k, ic, n: price[k] })); }
function priceHTML(price, cls = '') {
  const parts = priceParts(price);
  if (!parts.length) return `<span class="sh-price free ${cls}">free</span>`;
  return `<span class="sh-price ${cls}">${parts.map(p => `<span class="sh-amt">${icon(p.ic)}<b>${fmtNum(p.n)}</b><span class="sr-only"> ${CUR_WORD[p.k][p.n === 1 ? 0 : 1]}</span></span>`).join('')}</span>`;
}
function scalePrice(price, q) { const o = {}; for (const [k] of CUR) if (price[k]) o[k] = price[k] * q; return o; }
const met = (state, id) => { const j = state.journal[id]; return !!(j && (j.seenHome || j.seenAway)); };
/**
 * Who an item would bring, honestly: for each listed bird, 'new' (would start visiting), 'more' (comes more often),
 * 'already' (comes anyway), 'no' (still would not come: needs something else) or 'off' (switched off).
 */
/**
 * The one "what if" both the catalog card and the detail sheet use: the porch now (base) against the porch
 * with this item (alt). Furniture/toys: placed in a free spot. Seed: loaded in the hung feeder, or in the
 * cheapest feeder that takes it (via). Feeder: hung up with the ONE seed you would load in it (the
 * one bringing the most visits, named in seedName), never a sum over seeds that cannot be out together.
 */
function scenario(state, it) {
  const base = E.ratePreview(state, {});
  let alt = null, via = '', seedName = '';
  if (it.category === 'furniture' || it.category === 'toy') {
    const placed = state.porch.spots.filter(Boolean);
    alt = placed.includes(it.id) ? base : E.ratePreview(state, { spots: [...placed, it.id] });
  } else if (it.category === 'seed') {
    const hung = ITEM_BY_ID[state.porch.feeder.itemId];
    if (hung.accepts.includes(it.id)) alt = E.ratePreview(state, { seedId: it.id });
    else {
      const f = ITEMS.find(x => x.category === 'feeder' && state.owned[x.id] && x.accepts.includes(it.id))
        || ITEMS.filter(x => x.category === 'feeder' && x.accepts.includes(it.id)).sort((a, b) => (a.price.coins || 0) - (b.price.coins || 0))[0];
      if (f) { alt = E.ratePreview(state, { feederId: f.id, seedId: it.id }); via = f.name; }
    }
  } else if (it.category === 'feeder') {
    if (state.porch.feeder.itemId === it.id) alt = base;
    else for (const sd of it.accepts) {
      const pv = E.ratePreview(state, { feederId: it.id, seedId: sd });
      if (!alt || pv.perHour > alt.perHour + 1e-9) { alt = pv; seedName = ITEM_BY_ID[sd]?.name || sd; }
    }
  }
  return { base, alt, via, seedName, delta: alt ? alt.perHour - base.perHour : 0 };
}
function bringsInfo(state, it) {
  const ap = E.attractionPreview(state, it.id);
  if (!ap) return null;
  const per = rp => { const m = {}; if (rp) for (const r of rp.rows) m[r.speciesId] = r.perHour; return m; };
  let base = {}, alt = {}, via = '', seedName = '', delta = 0;
  try {
    const sc = scenario(state, it);
    base = per(sc.base); alt = per(sc.alt); via = sc.via; seedName = sc.seedName; delta = sc.alt ? sc.delta : 0;
    // the owls come by night and have their own rates (visits a day, only compared here)
    for (const id of ap.listed) if (BIRD_BY_ID[id].night) { base[id] = E.nightVisitsPerDay(state, BIRD_BY_ID[id]); alt[id] = E.nightVisitsPerDay(state, BIRD_BY_ID[id], [...state.porch.spots, it.id]); }
  } catch {}
  const tag = id => {
    const b = base[id] || 0, a = alt[id] || 0;
    if (a > 0.001 && b <= 0.001) return 'new';
    if (a > b * 1.15 + 0.01) return 'more';
    if (b > 0.001) return 'already';
    return 'no';
  };
  const order = { new: 0, more: 1, already: 2, no: 3, off: 4 };
  const rows = [...ap.listed.map(id => ({ id, tag: tag(id) })), ...ap.hidden.map(id => ({ id, tag: 'off' }))]
    .sort((a, b) => (order[a.tag] - order[b.tag]) || (met(state, b.id) - met(state, a.id)) || ((BIRD_BY_ID[a.id]?.rarity || 0) - (BIRD_BY_ID[b.id]?.rarity || 0)));
  return { rows, elsewhere: ap.elsewhere || 0, hidden: ap.hidden.length, via, seedName, nNew: rows.filter(r => r.tag === 'new').length, nMore: rows.filter(r => r.tag === 'more').length, dVisits: delta };
}
const TAG_WORD = { new: 'new visitor!', more: 'comes more', already: 'comes already', no: 'needs more', off: 'switched off' };
function birdSticker(state, id, size, withName = false, tagName = '') {
  const known = met(state, id);
  const art = birdSVG(id, { size, pose: 'perch' });
  const name = known ? esc(BIRD_BY_ID[id]?.name || '') : '???';
  return `<span class="sh-bird ${known ? '' : 'unknown'} ${tagName ? 'tag-' + tagName : ''}" title="${name}" style="--rot:${(hash01(id) * 14 - 7).toFixed(1)}deg">${art}${known ? '' : '<i>?</i>'}${tagName === 'new' && !withName ? '<b class="sh-newdot">+</b>' : ''}${withName ? `<em>${name}</em>${tagName ? `<small>${TAG_WORD[tagName]}</small>` : ''}` : ''}</span>`;
}
function attractRow(state, bi, max = 4, tags = true) {
  if (!bi) return '';
  const shown = bi.rows.slice(0, max);
  const more = bi.rows.length - shown.length + bi.elsewhere;
  if (!shown.length && !more) return `<div class="sh-birds none note">no takers yet</div>`;
  if (!shown.length) return `<div class="sh-birds none note">none of my birds yet</div><div class="sh-abroad">${bi.elsewhere} abroad</div>`;
  const over = bi.rows.length - shown.length;
  return `<div class="sh-birds">${shown.map(r => birdSticker(state, r.id, 30, false, tags ? r.tag : '')).join('')}${over ? `<span class="sh-more" title="${over} more of your birds">+${over} more</span>` : ''}</div>${bi.elsewhere ? `<div class="sh-abroad">+${bi.elsewhere} abroad</div>` : ''}`;
}
function tierStars(tier) {
  return `<span class="sh-tier" role="img" aria-label="${tier ? TIER_NAMES[tier - 1] : 'not upgraded'}">${'✦'.repeat(tier)}<i>${'✦'.repeat(3 - tier)}</i></span>`;
}
/** "Tube or Tray feeder", "Suet cage", "Nectar feeder" */
function listFeeders(ids) { const last = ITEM_BY_ID[ids[ids.length - 1]]; return ids.map(feederShort).join(' or ') + (last && / Feeder$/.test(last.name) ? ' feeder' : ''); }
function feederShort(id) { return (ITEM_BY_ID[id]?.name || id).replace(/ Feeder$/, '').replace(/^Suet Cage$/, 'Suet cage'); }

function statusOf(state, row) {
  const it = row.item;
  if (it.category === 'seed') {
    if (it.free) return { cls: 'ok', text: row.loaded ? 'loaded' : 'always free' };
    if (row.loaded) return { cls: 'ok', text: row.stock ? `loaded +${row.stock}` : 'loaded' };
    if (row.stock) return { cls: 'ok', text: `${row.stock} in pantry` };
    return null;
  }
  if (!row.owned) return null;
  if (it.category === 'feeder') return row.placed === 'feeder' ? { cls: 'on', text: 'hanging up' } : { cls: 'ok', text: 'in the shed' };
  if (it.category === 'camera') return { cls: 'ok', text: 'in my bag' };
  return row.placed != null ? { cls: 'on', text: 'on the porch' } : { cls: 'ok', text: 'in storage' };
}

function firstSentence(t) { const m = String(t).match(/^.*?[.!?](\s|$)/); return (m ? m[0] : t).trim(); }
function cardHTML(state, row, wants) {
  const it = row.item;
  const st = statusOf(state, row);
  const tilt = (hash01(it.id + 'tilt') * 3 - 1.5).toFixed(2);
  const owned = it.category !== 'seed' && row.owned;
  let foot;
  if (it.category === 'seed' && it.free) foot = `<span class="sh-price free">free</span>`;
  else if (owned) foot = `<span class="sh-owned">${it.starter ? 'starter kit' : 'yours'}</span>`;
  else foot = priceHTML(it.price) + (row.affordable ? '' : `<span class="sh-need">${esc(shortfall(state, it.price))}</span>`);
  const bi = it.category === 'camera' ? null : bringsInfo(state, it);
  let extra = '';
  if (it.category === 'seed' && !it.free) {
    const fits = row.feeders || [];
    const ownedFit = fits.some(f => state.owned[f]);
    if (!ownedFit) extra = `<div class="sh-fits warn">needs: ${listFeeders(fits)}</div>`;
  }
  if (it.category === 'camera') extra = `<div class="sh-fits">${esc(gearShort(state, it))}</div>`;
  if ((it.category === 'furniture' || it.category === 'toy') && row.owned) extra += `<div class="sh-fits">${tierStars(row.tier)}</div>`;
  else if (it.seats > 1) extra += `<div class="sh-fits">seats two</div>`;
  const settled = owned || it.free || row.loaded || (it.category === 'seed' && row.stock > 0);
  if (bi && !settled) {
    const dv = bi.dVisits > 0.05 ? `<span class="sh-dv">+${bi.dVisits.toFixed(1)} visits/h${bi.seedName ? ` with ${esc(bi.seedName.toLowerCase())}` : ''}</span>` : '';
    if (bi.nNew) extra += `<div class="sh-brings new">+${bi.nNew} new visitor${bi.nNew === 1 ? '' : 's'}${dv}</div>`;
    else if (bi.nMore) extra += `<div class="sh-brings">more visits from ${bi.nMore}${dv}</div>`;
    else if (bi.rows.length) extra += `<div class="sh-brings dull">no new visitors yet</div>`;
  }
  const want = wants && wants.get(it.id);
  return `<button class="sh-card paper ${owned ? 'is-owned' : ''} ${!owned && !row.affordable && !(it.free) ? 'is-dear' : ''}" data-item="${it.id}" style="--tilt:${tilt}deg">
    <span class="sh-hole"></span>
    ${st ? `<span class="sh-status ${st.cls}">${esc(st.text)}</span>` : ''}
    ${want ? `<span class="sh-want" title="${esc(want)}">wanted for a grant</span>` : ''}
    <span class="sh-art sticker">${itemSVG(it.id, { size: 60, tier: owned ? row.tier || 0 : 0 })}</span>
    <span class="sh-name">${esc(it.name)}</span>
    <span class="sh-desc">${esc(firstSentence(it.desc))}</span>
    ${extra}
    ${attractRow(state, bi, 4, !settled)}
    <span class="sh-foot">${foot}</span>
  </button>`;
}

const SHOW_WORD = { cozy: 'cozy and easy, the regulars come', cheery: 'cheery, a good all-rounder', calm: 'a calm chat that watches for ages (more tips), finches', steady: 'long-lasting piles, woodpecker crowd', gasp: 'hummingbirds and big clip chances', bright: 'bright fruit birds, lively chat', hype: 'wrens and robins, the chat goes wild (most fans)' };
function gearShort(state, it) {
  if (it.photo?.body || it.photo?.lens || it.photo?.steady) {
    const now = cameraStars(state), w = cameraStars(state, [it.id]);
    const bits = [];
    const own = it.photo.body ? cameraStars(state, [], it.id) : now;
    if (state.owned[it.id]) return it.photo.body ? `usually ${own.usual}★ · best ${own.best}★` : it.photo.lens ? `shy birds ${now.shyUsual}★` : 'steadier shots';
    if (it.photo.lens) bits.push(`shy birds stay put: ${now.shyUsual}→${w.shyUsual}★`);
    if (it.photo.steady) bits.push('no blurry tails');
    if (it.photo.body) bits.push('sharper camera');
    if (!it.photo.lens && w.shyUsual > now.shyUsual) bits.push(`shy birds ${now.shyUsual}→${w.shyUsual}★`);
    if (w.usual > now.usual) bits.push(`usually ${now.usual}→${w.usual}★`);
    if (w.best > now.best) bits.push(`best ${now.best}→${w.best}★`);
    if (bits.length < 2) bits.push('no star change with my bag');
    return bits.join(' · ');
  }
  if (it.stream) {
    const now = channelOutlook(state), w = channelOutlook(state, state.owned[it.id] ? [] : [it.id]);
    if (state.owned[it.id]) return `+${Math.round(it.stream * 100)}% fans per bird`;
    const gain = w.fansPerHour - now.fansPerHour;
    return `+${Math.round(it.stream * 100)}% fans${gain > 0.05 ? ` ≈ +${gain.toFixed(1)}/h` : ''} → milestones sooner${it.autoPhoto ? ' · snaps birds while I\'m away' : ''}`;
  }
  if (it.autoPhoto) return 'snaps birds while I\'m away';
  return '';
}
function gearEffect(it) {
  const bits = [];
  if (it.photo?.body) bits.push(it.photo.body > 1.6 ? 'A real camera body: about one more star on most photos' : 'The camera I always have with me');
  if (it.photo?.lens) bits.push('Long lens: about one more star, and shy birds are far less likely to bolt');
  if (it.photo?.steady) bits.push('Steady legs: about half a star more on every shot');
  if (it.autoPhoto) bits.push(`Snaps ${Math.round(it.autoPhoto * 10)} in 10 birds I don't photograph myself, even while I'm away`);
  if (it.stream) bits.push(`+${Math.round(it.stream * 100)}% new fans for every bird on the feeder cam`);
  return bits.join('. ');
}

// ---------- seed tab: the pantry and stream treats ----------
function pantryCardHTML(state) {
  const p = E.pantryInfo(state);
  const pct = Math.min(100, p.used / p.capacity * 100);
  const short = { sunflower: 'sunflower', nyjer: 'nyjer', suet_cake: 'suet', nectar: 'nectar', orange_halves: 'oranges', mealworms: 'worms' };
  const jars = p.stock.map(x => `<span class="sh-jar ${x.units ? '' : 'none'}" title="${esc(ITEM_BY_ID[x.seedId]?.name || x.seedId)}">${seedPileSVG(x.seedId, { size: 40, fill: x.units ? Math.min(1, 0.3 + x.units / 500) : 0 })}<b>${fmtNum(x.units)}</b><small>${esc(short[x.seedId] || x.seedId)}</small></span>`).join('');
  return `<section class="sh-pantry paper kraft tilt-l">
    <i class="tape mint"></i>
    <div class="row"><h3 class="grow">My pantry <small>${esc(p.name)}</small></h3><button class="btn small secondary" data-act="studio">Stream stage</button></div>
    <div class="sh-pbar"><i style="width:${pct.toFixed(1)}%"></i><span>${fmtNum(p.used)} / ${fmtNum(p.capacity)} scoops stored</span></div>
    <div class="sh-jars">${jars}</div>
    <p class="note">Seed waits here for the porch feeder and the livestream stage. Mixed seed is free and never takes room. Sacks and crates are cheaper per scoop.</p>
    ${p.next ? `<div class="sh-buyrow"><span class="grow note"><b>${esc(p.next.name)}</b>: room for ${fmtNum(p.next.capacity)}${p.next.level === 2 ? ', and bulk crates' : ''}</span><button class="btn small ${p.next.affordable ? 'sun' : 'secondary'}" data-act="pantryup" ${p.next.affordable ? '' : 'disabled'}>Build · ${priceHTML(p.next.price, 'inbtn')}</button></div>` : ''}
  </section>`;
}
function treatsHTML(state) {
  return `<section class="sh-treats paper lined tilt-r">
    <i class="tape pink"></i>
    <h3>Stream treats</h3>
    <p class="note">One per nook in the cam setup. In the ★ centrepiece vessel a treat brings rarer guests and bigger clips.</p>
    ${STREAM_TREATS.map(t => {
      const have = state.treats[t.id] || 0, full = have >= STREAM_TREAT_MAX, can = !full && E.canAfford(state, t.price);
      return `<div class="sh-treat"><span class="sh-treatart">${treatSVG(t.id, { size: 64 })}</span>
        <span class="grow"><b>${esc(t.name)}</b> <span class="note">${have} on the shelf</span><br><span class="sh-small">${esc(t.desc)}</span><br><span class="sh-small sh-treatpay">Eaten up on stream: about ${Math.round(t.units * t.show.pay)} coins from the snack fund, plus fans and clips.</span></span>
        <button class="btn small ${can ? '' : 'secondary'}" data-act="buytreat" data-id="${t.id}" ${can ? '' : 'disabled'}>${full ? 'shelf full' : `Buy · ${priceHTML(t.price, 'inbtn')}`}</button></div>`;
    }).join('')}
  </section>`;
}

// ---------- porch tab (spots + decor upgrades) ----------
function porchHTML(state) {
  const spots = state.porch.spots;
  const next = E.nextSpotPrice(state);
  const spotCells = spots.map((id, i) => `<span class="sh-spot ${id ? '' : 'empty'}">${id ? `<span class="sticker">${itemSVG(id, { size: 40 })}</span>` : `<span class="note">empty</span>`}<small>${i + 1}</small></span>`).join('')
    + (next ? `<span class="sh-spot locked">${icon('lock')}<small>${spots.length + 1}</small></span>` : '');
  const spotCard = `<section class="sh-porchcard paper lined tilt-l">
    <i class="tape mint"></i>
    <h3>Porch spots</h3>
    <p class="note">One piece per spot; swings, baths and mats seat two birds. ${spots.length} of 6 cleared.</p>
    <div class="sh-spots">${spotCells}</div>
    ${next ? `<div class="sh-buyrow">${priceHTML(next)}<button class="btn ${E.canAfford(state, next) ? '' : 'secondary'}" data-act="unlock" ${E.canAfford(state, next) ? '' : 'disabled'}>Clear spot ${spots.length + 1}</button></div>
      ${E.canAfford(state, next) ? '' : `<div class="sh-need">${esc(shortfall(state, next))}</div>`}` : `<p class="label">The whole porch is cleared!</p>`}
  </section>`;
  const decor = E.shopCatalog(state).filter(r => (r.category === 'furniture' || r.category === 'toy') && r.owned);
  const rows = decor.map(r => {
    const u = E.upgradeInfo(state, r.id);
    const can = u.nextPrice && E.canAfford(state, u.nextPrice);
    return `<div class="sh-uprow" data-item="${r.id}">
      <span class="sticker sh-upart">${itemSVG(r.id, { size: 52, tier: u.tier })}</span>
      <span class="grow"><b class="sh-upname">${esc(r.item.name)}</b>${tierStars(u.tier)}<span class="note">${u.tierName ? esc(u.tierName) : 'plain'}${u.nextTierName ? ` → ${esc(u.nextTierName)}` : ''}</span></span>
      ${u.nextPrice ? `<button class="btn small ${can ? 'sun' : 'secondary'}" data-act="upgrade" data-id="${r.id}" ${can ? '' : 'disabled'}>Fix up · ${priceHTML(u.nextPrice, 'inbtn')}</button>` : `<span class="stamp">heirloom</span>`}
    </div>`;
  }).join('');
  const upCard = `<section class="sh-porchcard paper tilt-r">
    <i class="tape pink"></i>
    <h3>Fix-ups with trinkets</h3>
    <p class="note">A lick of paint makes a favourite seat more tempting: more visits, longer stays, and birds feel more at home.</p>
    ${rows || `<p class="note">Buy some furniture or toys first, then spruce them up here.</p>`}
  </section>`;
  return spotCard + upCard;
}

// ---------- detail sheet ----------
function previewLine(state, it) {
  try {
    if (it.category === 'furniture' || it.category === 'toy') { if (state.porch.spots.includes(it.id)) return ''; }
    if (it.category === 'feeder' && state.porch.feeder.itemId === it.id) return '';
    const sc = scenario(state, it);
    if (!sc.alt) return '';
    const fi = ITEM_BY_ID[state.porch.feeder.itemId];
    const note = it.category === 'seed' && sc.via ? `<p class="note">Your ${esc(fi.name.toLowerCase())} can't hold this. It fits: ${(ITEMS.filter(f => f.category === 'feeder' && f.accepts.includes(it.id)).map(f => esc(f.name))).join(', ')}.</p>` : '';
    const label = it.category === 'feeder' ? `with this feeder up and ${esc(sc.seedName.toLowerCase())} in it`
      : it.category === 'seed' ? (sc.via ? `in a ${esc(sc.via.toLowerCase())}` : 'with this in the feeder')
      : 'with this on the porch';
    const d = sc.delta;
    const ds = Math.abs(d) < 0.05 ? 'about the same as now' : `${d > 0 ? '+' : ''}${d.toFixed(1)} on now`;
    return `${note}<p class="sh-rate">About <b>${sc.alt.perHour.toFixed(1)}</b> visits an hour ${label} <span class="note">(${ds})</span></p>`;
  } catch { return ''; }
}
function effectsHTML(it) {
  const li = [];
  if (it.category === 'feeder') { li.push(`Holds ${it.capacity} scoops, seats ${it.perches} birds`); li.push(`Takes: ${it.accepts.map(s => ITEM_BY_ID[s]?.name).join(', ')}`); if (it.draw > 1) li.push(`Draws ${Math.round((it.draw - 1) * 100)}% more traffic`); }
  if (it.category === 'seed') { li.push(it.free ? 'Free and endless: the big sack by the door' : `One bag = ${it.bagUnits} scoops; sacks and crates are cheaper per scoop`); if (it.show) li.push(`On the livestream: ${SHOW_WORD[it.show.mood] || 'a nice show'}`); if (it.show && it.show.pay) li.push(it.free ? `Stream snack fund: viewers chip in ${it.show.pay}c for every scoop a guest eats (paid seed earns far more)` : `Stream snack fund: costs ${(it.price.coins / it.bagUnits).toFixed(2)}c a scoop, viewers chip in ${it.show.pay}c for every scoop a guest eats`); if (it.giftMult > 1) li.push(`Birds who came for it leave ${Math.round((it.giftMult - 1) * 100)}% more coins`); }
  if (it.category === 'furniture') li.push(`A comfy seat: birds stay ${Math.round((it.comfort - 1) * 100)}% longer`);
  if (it.category === 'toy') li.push(`A fun perch: +${Math.round(it.play * 100)}% chance of a trinket gift`);
  if (it.seats > 1) li.push(`Room for ${it.seats} birds at once`);
  if (it.category === 'camera') li.push(gearEffect(it));
  return li.length ? `<ul class="sh-fx">${li.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '';
}

function openDetail(ctx, itemId) {
  const it = ITEM_BY_ID[itemId];
  if (!it) return;
  let qty = 1;
  let size = 'bag';
  let receipt = null; // {qty, price} after a purchase
  const sheet = openSheet(`<div class="sh-sheet" data-sheet="${it.id}"></div>`, { onClose: () => { current = null; } });
  const root = sheet.el.querySelector('.sh-sheet');
  const render = () => {
    const hadFocus = root.contains(document.activeElement) ? document.activeElement.dataset.act : '';   // + and - keep the keyboard's place
    const state = ctx.store.get();
    const row = E.shopCatalog(state, it.category).find(r => r.id === it.id);
    const bi = it.category === 'camera' ? null : bringsInfo(state, it);
    const isSeed = it.category === 'seed';
    const decor = it.category === 'furniture' || it.category === 'toy';
    const mine = !isSeed && row.owned;
    let birds = '';
    if (bi) {
      let verdict = '';
      if (it.free) verdict = '';
      else if (bi.nNew) verdict = `<p class="sh-verdict new">Brings ${bi.nNew} bird${bi.nNew === 1 ? '' : 's'} that ${bi.nNew === 1 ? "doesn't" : "don't"} visit you now${bi.via ? ` (in a ${esc(bi.via)})` : it.category === 'feeder' ? ', once it holds the seed they eat' : ''}.</p>`;
      else if (bi.nMore) verdict = `<p class="sh-verdict">No new faces, but ${bi.nMore} of your visitors would come more often.</p>`;
      else if (!mine && !row.loaded && bi.rows.length && bi.rows.every(r => r.tag === 'already' || r.tag === 'off')) verdict = `<p class="sh-verdict warn">Heads up: everyone it attracts already visits. ${decor ? 'It still gives a bird a seat and longer stays.' : ''}</p>`;
      else if (!mine && !bi.rows.length) verdict = `<p class="sh-verdict warn">None of the birds that love it are on your home list yet${bi.elsewhere ? ': they live in other regions' : ''}.${decor ? ' It still seats a bird and keeps it longer.' : ''}</p>`;
      birds = `<div class="sh-who"><div class="label">Who it brings</div>
        ${verdict}
        ${bi.rows.length ? `<div class="sh-birdgrid">${bi.rows.map(r => birdSticker(state, r.id, 46, true, r.tag)).join('')}</div>` : ''}
        ${bi.elsewhere ? `<p class="note">${bi.rows.length ? '…and ' : ''}${bi.elsewhere} more abroad.</p>` : ''}
      </div>`;
    }
    const want = grantWants(state).get(it.id);
    const wantHTML = want ? `<p class="sh-wantnote">${ICONS.journal ? `<span class="sh-ic">${ICONS.journal}</span>` : ''}<span>Wanted for the <b>${esc(want)}</b> grant (see Studio &gt; Grants).</span></p>` : '';
    const camHTML = it.category === 'camera' ? cameraPreviewHTML(state, it, row) : '';
    // action: the choices, in the flow of the card. pin: the price and the one button that matters, always in view.
    let action = '', pin = '';
    if (receipt) { const f = followUpHTML(state, it, row); action = f.info + receiptHTML(it, receipt); pin = f.main; }
    else if (isSeed && it.free) action = `<p class="label center">On the house. It's always in the feeder sack.</p>`;
    else if (!isSeed && row.owned) { const f = followUpHTML(state, it, row, true); action = f.info; pin = f.main; }
    else {
      const sizes = isSeed ? E.seedSizes(state, it.id) : [];
      const sz = sizes.find(x => x.sizeId === size) || sizes[0];
      const total = isSeed ? E.seedPrice(it.id, sz.sizeId, qty) : it.price;
      const room = isSeed ? E.pantryInfo(state).free : Infinity;
      const fits = !isSeed || sz.units * qty <= room;
      const ok = E.canAfford(state, total) && fits && !(sz && sz.locked);
      // only advice that can be followed: there is nothing smaller than one bag
      const pantry = isSeed ? E.pantryInfo(state) : null;
      const tooBig = fits ? '' : `The pantry has room for ${count(Math.max(0, room), 'more scoop')}. ${qty > 1 && sz.units <= room ? 'Take fewer' : sizes.some(x => x.units < sz.units) ? 'Pick a smaller size' : 'Use some up first'}${pantry.next ? `, or build the ${esc(pantry.next.name.toLowerCase())} on the Seed &amp; treats shelf` : ''}.`;
      const word = sz ? sz.size.name.toLowerCase().replace('paper ', '').replace('burlap ', '').replace('bulk ', '') : '';
      action = `${isSeed ? `<div class="sh-sizes" role="radiogroup">${sizes.map(x => `<button class="sh-size ${x.sizeId === sz.sizeId ? 'on' : ''}" data-act="size" data-id="${x.sizeId}" role="radio" aria-checked="${x.sizeId === sz.sizeId}" ${x.locked ? 'disabled' : ''}>
          <b>${esc(x.size.name)}</b><small>${x.units} scoops</small><small>${x.locked ? 'needs the shed' : x.discount ? `${Math.round(x.discount * 100)}% off` : (x.price.coins / x.units * 100).toFixed(0) + 'c / 100'}</small></button>`).join('')}</div>
        <div class="sh-qty"><button class="btn secondary" data-act="minus" aria-label="one fewer" ${qty <= 1 ? 'disabled' : ''}>−</button><span class="sh-qtyv"><b>${qty}</b> ${esc(word)}${qty === 1 ? '' : 's'}<small>${qty * sz.units} scoops · pantry room ${fmtNum(room)}${row.stock ? ` · ${row.stock} in` : ''}</small></span><button class="btn secondary" data-act="plus" aria-label="one more" ${qty >= 20 ? 'disabled' : ''}>+</button></div>${fits ? '' : `<p class="sh-verdict warn">${tooBig}</p>`}` : ''}
        ${decor && !state.porch.spots.includes(null) ? `<p class="sh-verdict warn">Porch full: it waits in storage until you clear a spot (Upgrades shelf) or swap something out.</p>` : ''}`;
      // one compact row; whatever greys the button out is said right beside it
      const why = !E.canAfford(state, total) ? esc(shortfall(state, total)) : fits ? '' : 'no room in the pantry';
      pin = `<div class="sh-buyrow big">${priceHTML(total)}${why ? `<span class="sh-need center">${why}</span>` : ''}<button class="btn ${ok ? '' : 'secondary'}" data-act="buy" ${ok ? '' : 'disabled'}>Buy ${isSeed ? `${fmtNum(sz.units * qty)} scoops` : 'it'}</button></div>`;
    }
    const choose = !receipt && !mine && !(isSeed && it.free);   // size, amount and "porch full" come before the long list of birds
    root.innerHTML = `
      <button class="sheet-x" data-act="close" aria-label="Close">${ICONS.close}</button>
      <div class="sh-head">
        <span class="sh-bigart sticker ${receipt ? 'hop' : ''}">${itemSVG(it.id, { size: 112, tier: row.owned ? row.tier || 0 : 0 })}</span>
        <div class="grow"><h2>${esc(it.name)}</h2><p class="sh-hand">${esc(it.desc)}</p>
        ${decor && row.owned ? tierStars(row.tier) : ''}</div>
      </div>
      ${wantHTML}
      ${effectsHTML(it)}
      ${choose && action.trim() ? `<div class="sh-action">${action}</div>` : ''}
      ${camHTML}
      ${previewLine(state, it)}
      ${birds}
      ${action && !choose ? `<div class="sh-action">${action}</div>` : ''}
      ${pin ? `<div class="sh-action sh-pin">${pin}</div>` : ''}`;
    if (hadFocus) root.querySelector(`[data-act="${hadFocus}"]:not([disabled])`)?.focus({ preventScroll: true });
  };
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act;
    const state = ctx.store.get();
    if (act === 'close') { closeSheet(); current = null; return; }
    if (act === 'minus') { qty = Math.max(1, qty - 1); render(); return; }
    if (act === 'size') { size = b.dataset.id; qty = 1; render(); return; }
    if (act === 'plus') { qty = Math.min(20, qty + 1); render(); return; }
    if (act === 'buy') {
      const res = ctx.store.dispatch('buyItem', it.category === 'seed' ? { itemId: it.id, qty, size } : { itemId: it.id });
      if (!res.ok) { ctx.toast(errorText(res.error, state, res.price)); render(); return; }
      receipt = { qty: it.category === 'seed' ? qty : 1, size: it.category === 'seed' ? SIZE_BY_ID[size].name.toLowerCase() : '', price: res.price || it.price, n: ++receiptNo };
      markSeen(ctx.store.get());
      render(); refreshList(ctx);
      sheet.el.scrollTop = sheet.el.scrollHeight;   // the receipt prints just above the pinned button
      return;
    }
    if (act === 'place') {
      const res = ctx.store.dispatch('placeItem', { itemId: it.id });
      if (!res.ok) { ctx.toast(errorText(res.error, state)); return; }
      closeSheet(); current = null; ctx.go('porch'); return;
    }
    if (act === 'load') {
      const res = ctx.store.dispatch('refillSeed', { seedId: it.id });
      if (!res.ok) { ctx.toast(errorText(res.error, state)); return; }
      ctx.toast(`${it.name} in the feeder!`);
      closeSheet(); current = null; ctx.go('porch'); return;
    }
    if (act === 'porch') { closeSheet(); current = null; ctx.go('porch'); return; }
    if (act === 'studio') { closeSheet(); current = null; ctx.go('studio'); return; }
    if (act === 'upgrade') {
      const res = ctx.store.dispatch('upgradeItem', { itemId: it.id });
      if (!res.ok) { ctx.toast(errorText(res.error, state, res.price)); return; }
      ctx.toast(`${it.name}: ${res.tierName}!`);
      render(); refreshList(ctx); return;
    }
    if (act === 'more') { receipt = null; qty = 1; render(); return; }
  });
  current = { id: it.id, render };
  render();
}
function cameraPreviewHTML(state, it, row) {
  const stars = n => `<span class="sh-stars">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}">${ICONS.star}</i>`).join('')}</span>`;
  let out = '';
  if (it.photo) {
    const owned = row.owned;
    const a = cameraStars(state, [], owned && it.photo.body ? it.id : null), b = cameraStars(state, [it.id]);
    out += `<div class="sh-campv"><div class="label">${owned ? 'My photos with it' : 'My photos, now → with it'}</div>
      <div class="sh-camrow"><span>usually</span>${owned ? stars(a.usual) : `${stars(a.usual)}<span class="sh-arrow">→</span>${stars(b.usual)}`}</div>
      <div class="sh-camrow"><span>best shot</span>${owned ? stars(a.best) : `${stars(a.best)}<span class="sh-arrow">→</span>${stars(b.best)}`}</div></div>`;
  }
  if (it.stream && !row.owned) {
    const a = channelOutlook(state), b = channelOutlook(state, [it.id]);
    const live = state.channel.started;
    const nf = a.nextFeather, bf = b.nextFeather;
    out += `<div class="sh-chpay"><div class="label">What it does for the feeder cam</div><ul>
      <li>New fans an hour: <b>${a.fansPerHour.toFixed(1)}</b> → <b>${b.fansPerHour.toFixed(1)}</b> (with the feeder full)</li>
      ${live && a.next[0] ? `<li>${fmtNum(a.next[0].subs)}-fan bonus (${rewardText(a.next[0])}): ${fmtEta(a.next[0].etaH)} → ${fmtEta(b.next[0].etaH)}</li>` : ''}
      ${live && nf && bf && nf !== a.next[0] ? `<li>Next golden feather (${fmtNum(nf.subs)} fans): ${fmtEta(nf.etaH)} → ${fmtEta(bf.etaH)}</li>` : ''}
      ${!live ? '<li>Start the feeder-cam channel in the Studio to put it to work.</li>' : ''}
      <li>Every photo also brings ${Math.round((b.mult / a.mult - 1) * 100)}% more fans.</li></ul></div>`;
  }
  if (!row.owned && it.price.feathers) {
    const have = Math.floor(state.feathers || 0), need = it.price.feathers;
    out += `<div class="sh-feathers"><div class="row"><span class="sh-ic">${ICONS.feather}</span><b>${Math.min(have, need)} / ${need}</b><span class="note">golden feathers saved</span></div>
      <div class="sh-fbar"><i style="width:${Math.min(100, have / need * 100).toFixed(0)}%"></i></div>
      <p class="note">Golden feathers turn up in rarer birds' gifts, the first photo of a very rare bird, grants and channel milestones.</p></div>`;
  }
  return out;
}
const rewardText = m => [['coins', 'coins'], ['trinkets', 'trinkets'], ['feathers', m.feathers === 1 ? 'feather' : 'feathers']].filter(([k]) => m[k]).map(([k, w]) => `${m[k]} ${w}`).join(' + ');
let current = null; // the open detail sheet, so store changes can refresh it
let receiptNo = Math.floor(Math.random() * 400) + 100;

function receiptHTML(it, r) {
  const parts = priceParts(r.price);
  return `<div class="sh-receipt" role="status">
    <div class="sh-rhead">Seed &amp; Sundry · receipt no. ${r.n}</div>
    <div class="sh-rline"><span>${r.qty > 1 ? `${r.qty} × ` : ''}${r.size ? esc(r.size) + ' of ' : ''}${esc(it.name)}</span><span class="sh-dots"></span><span>${parts.map(p => `<span class="sh-rp">${fmtNum(p.n)} ${p.k}</span>`).join('') || 'free'}</span></div>
    <div class="sh-rfoot"><span class="sh-rthanks">thank you, come again!</span><span class="sh-paid">PAID</span></div>
  </div>`;
}
/** What to do with it now: {main: the one button that stays pinned, info: notes and side actions in the card}. */
function followUpHTML(state, it, row, ownedView = false) {
  const decor = it.category === 'furniture' || it.category === 'toy';
  let out = '', main = '';
  if (decor) {
    const at = E.placedAt(state, it.id);
    if (at != null) { out += `<p class="note center">It's on porch spot ${at + 1}.</p>`; main = `<button class="btn secondary wide" data-act="porch">Go and see it</button>`; }
    else {
      const free = state.porch.spots.some(s => !s);
      if (!free) out += `<p class="note center">Every porch spot is taken: clear another spot (Upgrades shelf) or swap something out on the porch.</p>`;
      main = free ? `<button class="btn sun wide" data-act="place">Place it on the porch now</button>`
        : `<button class="btn secondary wide" data-act="porch">Go to the porch</button>`;
    }
    const u = E.upgradeInfo(state, it.id);
    if (u && u.nextPrice) {
      const can = E.canAfford(state, u.nextPrice);
      out += `<div class="sh-buyrow"><span class="note">Next: ${esc(u.nextTierName)}</span><button class="btn small ${can ? '' : 'secondary'}" data-act="upgrade" ${can ? '' : 'disabled'}>Fix up · ${priceHTML(u.nextPrice, 'inbtn')}</button></div>`;
    }
  } else if (it.category === 'feeder') {
    const up = row.placed === 'feeder';
    out += `<p class="note center">${up ? 'Hanging on the porch right now.' : 'Birds at the old feeder will flutter off; spare seed goes back in the pantry.'}</p>`;
    if (!up) main = `<button class="btn sun wide" data-act="place">Hang it up now</button>`;
  } else if (it.category === 'seed') {
    const fi = ITEM_BY_ID[state.porch.feeder.itemId];
    const fitsNow = fi.accepts.includes(it.id), more = `<button class="btn secondary wide" data-act="more">Buy more</button>`;
    if (fitsNow) main = `<button class="btn sun wide" data-act="load">${state.porch.feeder.seedId === it.id ? 'Top up the feeder now' : 'Load it into the feeder now'}</button>`;
    else out += `<p class="note center">It's in the pantry until you hang a feeder that takes it.</p>`;
    if (fitsNow) out += more; else main = more;
  } else if (it.category === 'camera') {
    if (it.stream) main = `<button class="btn secondary wide" data-act="studio">See the channel</button>`;
    out += it.stream ? `<p class="note center">Already hooked up to the feeder cam.</p>`
      : `<p class="note center">In my bag. Every photo uses the best gear I own.</p>`;
  }
  if (ownedView && !out && !main) out = `<p class="note center">Already yours.</p>`;
  return { main, info: out };
}
function errorText(code, state, price) {
  switch (code) {
    case 'cannot_afford': return price ? `Not quite: ${shortfall(state, price)}` : 'Not enough in my pockets yet';
    case 'already_owned': return 'Already got one of those';
    case 'no_free_spot': return 'No empty porch spot: clear one first';
    case 'max_spots': return 'The porch is as big as it gets';
    case 'wrong_feeder': return "That feeder can't hold it";
    case 'feeder_full': return 'The feeder is already full';
    case 'max_tier': return 'Already an heirloom';
    case 'already_placed': return 'It is already out';
    case 'pantry_full': return 'No room in the pantry for that much';
    case 'size_locked': return 'Bulk crates need the potting shed';
    case 'shelf_full': return 'The treat shelf is full';
    case 'max_level': return 'The pantry is as big as it gets';
    default: return 'Hmm, that did not work (' + code + ')';
  }
}

// When nothing (or almost nothing) is affordable, say plainly where money comes from.
function moneyTipHTML(state) {
  const wanted = ITEMS.filter(it => !it.starter && !it.free && it.category !== 'seed' && !state.owned[it.id]);
  if (!wanted.length || wanted.some(it => E.canAfford(state, it.price))) return '';   // nothing left to save for, or something in reach
  const gifts = state.gifts?.length || 0;
  return `<div class="sh-tip" role="note">${icon('coin')}<span class="grow">Saving up? Birds leave <b>coins and trinkets</b> on the porch: ${gifts ? `<b>${gifts} gift${gifts === 1 ? ' is' : 's are'} waiting</b> there now, tap the pile to collect` : 'collect the gift pile whenever it grows'}. Science grants in the Studio pay well too, and the feeder cam pays bonuses at fan milestones.</span></div>`;
}

// ---------- screen ----------
let refreshList = () => {};

export function mount(el, ctx) {
  mounted = true;
  if (ctx.params?.category && CATS.some(c => c.id === ctx.params.category)) category = ctx.params.category;
  else if (ctx.params?.item && ITEM_BY_ID[ctx.params.item]) category = ITEM_BY_ID[ctx.params.item].category;
  const state0 = ctx.store.get();
  markSeen(state0);
  el.innerHTML = `<div class="sh-screen">
    <header class="sh-sign">
      <span class="sh-signboard" role="heading" aria-level="1">Seed &amp; Sundry</span><span class="sh-signsmall">general store · est. on my porch</span>
    </header>
    <nav class="sh-tabs" role="tablist" aria-label="Shop shelves">${CATS.map((c, i) => `<button class="sh-tab" role="tab" data-cat="${c.id}" style="--i:${i}" aria-selected="${c.id === category}">${esc(c.label)}</button>`).join('')}</nav>
    <div class="sh-list"></div>
  </div>`;
  const list = el.querySelector('.sh-list');
  const tabs = el.querySelector('.sh-tabs');
  const tabEnds = () => tabs.classList.toggle('at-end', tabs.scrollLeft + tabs.clientWidth >= tabs.scrollWidth - 4);
  tabs.addEventListener('scroll', tabEnds, { passive: true });
  requestAnimationFrame(tabEnds);
  // the open tab sits clear of the fade and arrow at the end of the row; the last one scrolls to the very end
  const showTab = () => { const t = tabs.querySelector('[aria-selected="true"]'); if (t) tabs.scrollLeft = t.offsetLeft - (tabs.clientWidth - t.offsetWidth) / 2; };
  let sig = '';
  const signature = s => [category, Math.floor(s.coins), Math.floor(s.trinkets), Math.floor(s.feathers), JSON.stringify(s.owned), JSON.stringify(s.pantry), JSON.stringify(s.treats), s.pantryLevel,
    s.porch.feeder.itemId, s.porch.feeder.seedId, s.porch.spots.join(','), JSON.stringify(s.upgrades), s.homeList.length, Object.keys(s.hidden).length,
    Object.keys(s.journal).length, s.grants.offers.map(g => g.id).join(','), s.grants.active.map(g => g.id + g.done).join(','), (s.gifts?.length || 0) > 0, Math.floor(s.channel?.subscribers || 0)].join('|');
  const render = (force) => {
    const s = ctx.store.get();
    const k = signature(s);
    if (!force && k === sig) return;
    sig = k;
    const y = el.scrollTop;
    if (category === 'porch') list.innerHTML = porchHTML(s);
    else { const wants = grantWants(s); list.innerHTML = `${moneyTipHTML(s)}${category === 'seed' ? pantryCardHTML(s) : ''}<div class="sh-grid">${E.shopCatalog(s, category).map(r => cardHTML(s, r, wants)).join('')}</div>${category === 'seed' ? treatsHTML(s) : ''}`; }
    el.scrollTop = y;
    if (current) current.render();
  };
  refreshList = () => render(true);
  tabs.addEventListener('click', e => {
    const b = e.target.closest('[data-cat]'); if (!b) return;
    category = b.dataset.cat;
    for (const t of tabs.children) t.setAttribute('aria-selected', String(t.dataset.cat === category));
    showTab();
    render(true);
    list.classList.remove('flip'); void list.offsetWidth; list.classList.add('flip');
    el.scrollTop = 0;
  });
  list.addEventListener('click', e => {
    const act = e.target.closest('[data-act]');
    if (act && act.dataset.act === 'pantryup') {
      const res = ctx.store.dispatch('upgradePantry');
      if (!res.ok) ctx.toast(errorText(res.error, ctx.store.get(), res.price));
      else ctx.toast(`${E.pantryInfo(ctx.store.get()).name}: room for ${fmtNum(res.capacity)} scoops!`);
      render(true); return;
    }
    if (act && act.dataset.act === 'buytreat') {
      const res = ctx.store.dispatch('buyTreat', { treatId: act.dataset.id });
      if (!res.ok) ctx.toast(errorText(res.error, ctx.store.get(), res.price));
      else ctx.toast(`A ${STREAM_TREATS.find(t => t.id === act.dataset.id).name.toLowerCase()} on the shelf (${res.count})`);
      render(true); return;
    }
    if (act && act.dataset.act === 'studio') { ctx.go('studio', { tab: 'channel' }); return; }
    if (act && act.dataset.act === 'unlock') {
      const res = ctx.store.dispatch('unlockSpot');
      if (!res.ok) ctx.toast(errorText(res.error, ctx.store.get(), res.price));
      else ctx.toast(`Spot ${res.spots} cleared and swept!`);
      render(true); return;
    }
    if (act && act.dataset.act === 'upgrade') {
      const res = ctx.store.dispatch('upgradeItem', { itemId: act.dataset.id });
      if (!res.ok) ctx.toast(errorText(res.error, ctx.store.get(), res.price));
      else { ctx.toast(`${ITEM_BY_ID[act.dataset.id].name}: ${res.tierName}!`); }
      render(true); return;
    }
    const card = e.target.closest('[data-item]');
    if (card) openDetail(ctx, card.dataset.item);
  });
  render(true);
  showTab();
  if (ctx.params?.item && ITEM_BY_ID[ctx.params.item]) openDetail(ctx, ctx.params.item);
  const unsub = ctx.store.subscribe(() => { render(false); markSeen(ctx.store.get()); });
  return () => { unsub(); mounted = false; markSeen(ctx.store.get()); if (current) { closeSheet(); current = null; } refreshList = () => {}; };
}
