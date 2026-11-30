// Shop screen: the "Seed & Sundry" general store, a scrapbook catalogue. Owned by the shop part.
import * as E from '../engine.js';
import { ITEM_BY_ID, ITEMS } from '../data/items.js';
import { BIRD_BY_ID } from '../data/birds.js';
import { itemSVG } from '../art/items.js';
import { birdSVG } from '../art/bird.js';
import { ICONS } from '../art/icons.js';
import { h, esc, openSheet, closeSheet, fmtNum, hash01 } from '../ui.js';

const CATS = [
  { id: 'feeder', label: 'Feeders', tape: '' },
  { id: 'seed', label: 'Seed & treats', tape: 'mint' },
  { id: 'furniture', label: 'Furniture', tape: 'pink' },
  { id: 'toy', label: 'Toys', tape: 'blue' },
  { id: 'camera', label: 'Camera gear', tape: '' },
  { id: 'porch', label: 'Porch', tape: 'mint' },
];
const CUR = [['coins', 'coin'], ['trinkets', 'trinket'], ['feathers', 'feather']];
const CUR_WORD = { coins: ['coin', 'coins'], trinkets: ['trinket', 'trinkets'], feathers: ['golden feather', 'golden feathers'] };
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
}
let badgeCache = { key: '', val: '' };
export function badge(state) {
  if (!state || !state.homeRegion) return '';
  if (mounted) return '';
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
  return `<span class="sh-price ${cls}">${parts.map(p => `<span class="sh-amt">${icon(p.ic)}<b>${fmtNum(p.n)}</b></span>`).join('')}</span>`;
}
function scalePrice(price, q) { const o = {}; for (const [k] of CUR) if (price[k]) o[k] = price[k] * q; return o; }
function shortfall(state, price) {
  const out = [];
  for (const [k] of CUR) { const need = (price[k] || 0) - Math.floor(state[k] || 0); if (need > 0) out.push(`${fmtNum(need)} ${CUR_WORD[k][need === 1 ? 0 : 1]}`); }
  return out.length ? `need ${out.join(' + ')} more` : '';
}
const met = (state, id) => { const j = state.journal[id]; return !!(j && (j.seenHome || j.seenAway)); };
function birdSticker(state, id, size, withName = false) {
  const known = met(state, id);
  const art = birdSVG(id, { size, pose: 'perch' });
  const name = known ? esc(BIRD_BY_ID[id]?.name || '') : '???';
  return `<span class="sh-bird ${known ? '' : 'unknown'}" title="${name}" style="--rot:${(hash01(id) * 14 - 7).toFixed(1)}deg">${art}${known ? '' : '<i>?</i>'}${withName ? `<em>${name}</em>` : ''}</span>`;
}
function attractRow(state, itemId, max = 4) {
  const it = ITEM_BY_ID[itemId];
  if (!it || it.category === 'camera') return '';
  const ap = E.attractionPreview(state, itemId);
  if (!ap) return '';
  const ids = [...ap.listed, ...ap.hidden];
  // known birds first, so the row reads as a promise not a mystery
  ids.sort((a, b) => (met(state, b) - met(state, a)) || ((BIRD_BY_ID[a]?.rarity || 0) - (BIRD_BY_ID[b]?.rarity || 0)));
  const shown = ids.slice(0, max);
  const more = ids.length - shown.length + (ap.elsewhere || 0);
  if (!shown.length && !more) return `<div class="sh-birds none note">no takers yet</div>`;
  return `<div class="sh-birds">${shown.map(id => birdSticker(state, id, 30)).join('')}${more ? `<span class="sh-more" title="more birds, some far from home">+${more}</span>` : ''}</div>`;
}
function tierStars(tier) {
  return `<span class="sh-tier" title="${tier ? TIER_NAMES[tier - 1] : 'not upgraded'}">${[1, 2, 3].map(i => `<i class="${i <= tier ? 'on' : ''}">${ICONS.star}</i>`).join('')}</span>`;
}
function feederShort(id) { return (ITEM_BY_ID[id]?.name || id).replace(/ Feeder$/, '').replace(/^Suet Cage$/, 'Suet cage'); }

function statusOf(state, row) {
  const it = row.item;
  if (it.category === 'seed') {
    if (it.free) return { cls: 'ok', text: row.loaded ? 'in the feeder' : 'free, never runs out' };
    if (row.loaded) return { cls: 'ok', text: `in the feeder${row.stock ? ` · ${row.stock} spare` : ''}` };
    if (row.stock) return { cls: 'ok', text: `${row.stock} in the pantry` };
    return null;
  }
  if (!row.owned) return null;
  if (it.category === 'feeder') return row.placed === 'feeder' ? { cls: 'on', text: 'hanging up' } : { cls: 'ok', text: 'in the shed' };
  if (it.category === 'camera') return { cls: 'ok', text: 'in my bag' };
  return row.placed != null ? { cls: 'on', text: 'on the porch' } : { cls: 'ok', text: 'in storage' };
}

function cardHTML(state, row) {
  const it = row.item;
  const st = statusOf(state, row);
  const tilt = (hash01(it.id + 'tilt') * 3 - 1.5).toFixed(2);
  const owned = it.category !== 'seed' && row.owned;
  let foot;
  if (it.category === 'seed' && it.free) foot = `<span class="sh-price free">free</span>`;
  else if (owned) foot = `<span class="sh-owned">${it.starter ? 'starter kit' : 'yours'}</span>`;
  else foot = priceHTML(it.price) + (row.affordable ? '' : `<span class="sh-need">${esc(shortfall(state, it.price))}</span>`);
  let extra = '';
  if (it.category === 'seed' && !it.free) {
    const fits = row.feeders || [];
    const ownedFit = fits.some(f => state.owned[f]);
    extra = `<div class="sh-fits ${ownedFit ? '' : 'warn'}">${ownedFit ? 'fits' : 'needs'}: ${fits.map(feederShort).join(', ')}</div>`;
  }
  if (it.category === 'camera') extra = `<div class="sh-fits">${esc(gearEffect(it))}</div>`;
  if ((it.category === 'furniture' || it.category === 'toy') && row.owned) extra = `<div class="sh-fits">${tierStars(row.tier)}</div>`;
  return `<button class="sh-card paper ${owned ? 'is-owned' : ''} ${!owned && !row.affordable && !(it.free) ? 'is-dear' : ''}" data-item="${it.id}" style="--tilt:${tilt}deg">
    <span class="sh-hole"></span>
    ${st ? `<span class="sh-status ${st.cls}">${esc(st.text)}</span>` : ''}
    <span class="sh-art sticker">${itemSVG(it.id, { size: 76 })}</span>
    <span class="sh-name">${esc(it.name)}</span>
    <span class="sh-desc">${esc(it.desc)}</span>
    ${extra}
    ${attractRow(state, it.id)}
    <span class="sh-foot">${foot}</span>
  </button>`;
}

function gearEffect(it) {
  const bits = [];
  if (it.photo?.body) bits.push(`camera body ${it.photo.body}`);
  if (it.photo?.lens) bits.push('sharper, shy birds stay');
  if (it.photo?.steady) bits.push('steadier shots');
  if (it.autoPhoto) bits.push('snaps birds while away');
  if (it.stream) bits.push(`+${Math.round(it.stream * 100)}% new subscribers`);
  return bits.join(' · ');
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
    <p class="note">Every spot seats one bird on a chair, toy or tub. ${spots.length} of 6 cleared.</p>
    <div class="sh-spots">${spotCells}</div>
    ${next ? `<div class="sh-buyrow">${priceHTML(next)}<button class="btn ${E.canAfford(state, next) ? '' : 'secondary'}" data-act="unlock" ${E.canAfford(state, next) ? '' : 'disabled'}>Clear spot ${spots.length + 1}</button></div>
      ${E.canAfford(state, next) ? '' : `<div class="sh-need">${esc(shortfall(state, next))}</div>`}` : `<p class="label">The whole porch is cleared!</p>`}
  </section>`;
  const decor = E.shopCatalog(state).filter(r => (r.category === 'furniture' || r.category === 'toy') && r.owned);
  const rows = decor.map(r => {
    const u = E.upgradeInfo(state, r.id);
    const can = u.nextPrice && E.canAfford(state, u.nextPrice);
    return `<div class="sh-uprow" data-item="${r.id}">
      <span class="sticker sh-upart">${itemSVG(r.id, { size: 52 })}</span>
      <span class="grow"><b class="sh-upname">${esc(r.item.name)}</b>${tierStars(u.tier)}<span class="note">${u.tierName ? esc(u.tierName) : 'plain'}${u.nextTierName ? ` → ${esc(u.nextTierName)}` : ''}</span></span>
      ${u.nextPrice ? `<button class="btn small ${can ? 'sun' : 'secondary'}" data-act="upgrade" data-id="${r.id}" ${can ? '' : 'disabled'}>${priceHTML(u.nextPrice, 'inbtn')}</button>` : `<span class="stamp">heirloom</span>`}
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
    const base = E.ratePreview(state, {});
    let alt = null, label = '';
    if (it.category === 'feeder') { alt = E.ratePreview(state, { feederId: it.id }); label = 'with this feeder up'; }
    else if (it.category === 'seed') {
      const fi = ITEM_BY_ID[state.porch.feeder.itemId];
      if (!fi.accepts.includes(it.id)) return `<p class="note">Your ${esc(fi.name.toLowerCase())} can't hold this. It fits: ${(ITEMS.filter(f => f.category === 'feeder' && f.accepts.includes(it.id)).map(f => esc(f.name))).join(', ')}.</p>`;
      alt = E.ratePreview(state, { seedId: it.id }); label = 'with this in the feeder';
    } else if (it.category === 'furniture' || it.category === 'toy') {
      const placed = state.porch.spots.filter(Boolean);
      if (placed.includes(it.id)) return '';
      alt = E.ratePreview(state, { spots: [...placed, it.id] }); label = 'with this on the porch';
    }
    if (!alt) return '';
    const d = alt.perHour - base.perHour;
    const ds = Math.abs(d) < 0.05 ? 'about the same as now' : `${d > 0 ? '+' : ''}${d.toFixed(1)} on now`;
    return `<p class="sh-rate">About <b>${alt.perHour.toFixed(1)}</b> visits an hour ${label} <span class="note">(${ds})</span></p>`;
  } catch { return ''; }
}
function effectsHTML(it) {
  const li = [];
  if (it.category === 'feeder') { li.push(`Holds ${it.capacity} scoops, seats ${it.perches} birds`); li.push(`Takes: ${it.accepts.map(s => ITEM_BY_ID[s]?.name).join(', ')}`); if (it.draw > 1) li.push(`Draws ${Math.round((it.draw - 1) * 100)}% more traffic`); }
  if (it.category === 'seed') { li.push(it.free ? 'Free and endless: the big sack by the door' : `One bag = ${it.bagUnits} scoops`); if (it.giftMult > 1) li.push(`Birds who came for it leave ${Math.round((it.giftMult - 1) * 100)}% more coins`); }
  if (it.category === 'furniture') li.push(`A comfy seat: birds stay ${Math.round((it.comfort - 1) * 100)}% longer`);
  if (it.category === 'toy') li.push(`A fun perch: +${Math.round(it.play * 100)}% chance of a trinket gift`);
  if (it.category === 'camera') li.push(gearEffect(it));
  return li.length ? `<ul class="sh-fx">${li.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '';
}

function openDetail(ctx, itemId) {
  const it = ITEM_BY_ID[itemId];
  if (!it) return;
  let qty = 1;
  let receipt = null; // {qty, price} after a purchase
  const sheet = openSheet(`<div class="sh-sheet" data-sheet="${it.id}"></div>`, { onClose: () => { current = null; } });
  const root = sheet.el.querySelector('.sh-sheet');
  const render = () => {
    const state = ctx.store.get();
    const row = E.shopCatalog(state, it.category).find(r => r.id === it.id);
    const ap = it.category === 'camera' ? null : E.attractionPreview(state, it.id);
    const isSeed = it.category === 'seed';
    const decor = it.category === 'furniture' || it.category === 'toy';
    let birds = '';
    if (ap) {
      const ids = [...ap.listed, ...ap.hidden].sort((a, b) => met(state, b) - met(state, a));
      birds = `<div class="sh-who"><div class="label">Who it brings</div>
        <div class="sh-birdgrid">${ids.map(id => birdSticker(state, id, 46, true)).join('') || '<span class="note">Nobody on your list yet.</span>'}</div>
        ${ap.elsewhere ? `<p class="note">…and ${ap.elsewhere} bird${ap.elsewhere === 1 ? '' : 's'} you haven't brought home from your travels yet.</p>` : ''}
        ${ap.hidden.length ? `<p class="note">${ap.hidden.length} of them switched off in your journal.</p>` : ''}
      </div>`;
    }
    let action = '';
    if (receipt) action = receiptHTML(it, receipt) + followUpHTML(state, it, row);
    else if (isSeed && it.free) action = `<p class="label center">On the house. It's always in the feeder sack.</p>`;
    else if (!isSeed && row.owned) action = followUpHTML(state, it, row, true);
    else {
      const total = isSeed ? scalePrice(it.price, qty) : it.price;
      const ok = E.canAfford(state, total);
      action = `${isSeed ? `<div class="sh-qty"><button class="btn secondary" data-act="minus" aria-label="one bag fewer" ${qty <= 1 ? 'disabled' : ''}>−</button><span class="sh-qtyv"><b>${qty}</b> bag${qty === 1 ? '' : 's'}<small>${qty * it.bagUnits} scoops${row.stock ? ` · ${row.stock} in pantry` : ''}</small></span><button class="btn secondary" data-act="plus" aria-label="one more bag" ${qty >= 20 ? 'disabled' : ''}>+</button></div>` : ''}
        <div class="sh-buyrow big">${priceHTML(total)}<button class="btn ${ok ? '' : 'secondary'}" data-act="buy" ${ok ? '' : 'disabled'}>Buy${isSeed ? '' : ' it'}</button></div>
        ${ok ? '' : `<div class="sh-need center">${esc(shortfall(state, total))}</div>`}`;
    }
    root.innerHTML = `
      <button class="sh-x" data-act="close" aria-label="Close">${ICONS.close}</button>
      <div class="sh-head">
        <span class="sh-bigart sticker ${receipt ? 'hop' : ''}">${itemSVG(it.id, { size: 112 })}</span>
        <div class="grow"><h2>${esc(it.name)}</h2><p class="sh-hand">${esc(it.desc)}</p>
        ${decor && row.owned ? tierStars(row.tier) : ''}</div>
      </div>
      ${effectsHTML(it)}
      ${previewLine(state, it)}
      ${birds}
      <div class="sh-action">${action}</div>`;
  };
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act;
    const state = ctx.store.get();
    if (act === 'close') { closeSheet(); current = null; return; }
    if (act === 'minus') { qty = Math.max(1, qty - 1); render(); return; }
    if (act === 'plus') { qty = Math.min(20, qty + 1); render(); return; }
    if (act === 'buy') {
      const res = ctx.store.dispatch('buyItem', it.category === 'seed' ? { itemId: it.id, qty } : { itemId: it.id });
      if (!res.ok) { ctx.toast(errorText(res.error, state, res.price)); render(); return; }
      receipt = { qty: it.category === 'seed' ? qty : 1, price: res.price || it.price, n: ++receiptNo };
      markSeen(ctx.store.get());
      render(); refreshList(ctx);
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
let current = null; // the open detail sheet, so store changes can refresh it
let receiptNo = Math.floor(Math.random() * 400) + 100;

function receiptHTML(it, r) {
  const parts = priceParts(r.price);
  return `<div class="sh-receipt" role="status">
    <div class="sh-rhead">Seed &amp; Sundry · receipt no. ${r.n}</div>
    <div class="sh-rline"><span>${r.qty > 1 ? `${r.qty} × ` : ''}${esc(it.name)}</span><span class="sh-dots"></span><span>${parts.map(p => `<span class="sh-rp">${fmtNum(p.n)} ${p.k}</span>`).join('') || 'free'}</span></div>
    <div class="sh-rthanks">thank you, come again!</div>
    <span class="sh-paid">PAID</span>
  </div>`;
}
function followUpHTML(state, it, row, ownedView = false) {
  const decor = it.category === 'furniture' || it.category === 'toy';
  let out = '';
  if (decor) {
    const at = E.placedAt(state, it.id);
    if (at != null) out += `<p class="note center">It's on porch spot ${at + 1}.</p><button class="btn secondary wide" data-act="porch">Go and see it</button>`;
    else {
      const free = state.porch.spots.some(s => !s);
      out += free ? `<button class="btn sun wide" data-act="place">Place it on the porch now</button>`
        : `<p class="note center">Every porch spot is taken: clear another spot (Porch tab) or swap something out on the porch.</p><button class="btn secondary wide" data-act="porch">Go to the porch</button>`;
    }
    const u = E.upgradeInfo(state, it.id);
    if (u && u.nextPrice) {
      const can = E.canAfford(state, u.nextPrice);
      out += `<div class="sh-buyrow"><span class="note">Fix it up: ${esc(u.nextTierName)}</span><button class="btn small ${can ? '' : 'secondary'}" data-act="upgrade" ${can ? '' : 'disabled'}>${priceHTML(u.nextPrice, 'inbtn')}</button></div>`;
    }
  } else if (it.category === 'feeder') {
    out += row.placed === 'feeder' ? `<p class="note center">Hanging on the porch right now.</p>`
      : `<button class="btn sun wide" data-act="place">Hang it up now</button><p class="note center">Birds at the old feeder will flutter off; spare seed goes back in the pantry.</p>`;
  } else if (it.category === 'seed') {
    const fi = ITEM_BY_ID[state.porch.feeder.itemId];
    if (fi.accepts.includes(it.id)) out += `<button class="btn sun wide" data-act="load">${state.porch.feeder.seedId === it.id ? 'Top up the feeder now' : 'Load it into the feeder now'}</button>`;
    else out += `<p class="note center">It's in the pantry until you hang a feeder that takes it.</p>`;
    out += `<button class="btn secondary wide" data-act="more">Buy more</button>`;
  } else if (it.category === 'camera') {
    out += it.stream ? `<p class="note center">Already hooked up to the feeder cam.</p><button class="btn secondary wide" data-act="studio">See the channel</button>`
      : `<p class="note center">In my bag. Every photo uses the best gear I own.</p>`;
  }
  if (ownedView && !out) out = `<p class="note center">Already yours.</p>`;
  return out;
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
    default: return 'Hmm, that did not work (' + code + ')';
  }
}

// ---------- screen ----------
let refreshList = () => {};

export function mount(el, ctx) {
  mounted = true;
  if (ctx.params?.category && CATS.some(c => c.id === ctx.params.category)) category = ctx.params.category;
  const state0 = ctx.store.get();
  markSeen(state0);
  el.innerHTML = `<div class="sh-screen">
    <header class="sh-sign">
      <span class="sh-signboard"><span class="sh-signsmall">the</span> Seed &amp; Sundry<span class="sh-signsmall">general store · est. on my porch</span></span>
    </header>
    <nav class="sh-tabs" role="tablist">${CATS.map((c, i) => `<button class="sh-tab" role="tab" data-cat="${c.id}" style="--i:${i}" aria-selected="${c.id === category}">${esc(c.label)}</button>`).join('')}</nav>
    <div class="sh-list"></div>
  </div>`;
  const list = el.querySelector('.sh-list');
  const tabs = el.querySelector('.sh-tabs');
  let sig = '';
  const signature = s => [category, Math.floor(s.coins), Math.floor(s.trinkets), Math.floor(s.feathers), JSON.stringify(s.owned), JSON.stringify(s.pantry),
    s.porch.feeder.itemId, s.porch.feeder.seedId, s.porch.spots.join(','), JSON.stringify(s.upgrades), s.homeList.length, Object.keys(s.hidden).length,
    Object.keys(s.journal).length].join('|');
  const render = (force) => {
    const s = ctx.store.get();
    const k = signature(s);
    if (!force && k === sig) return;
    sig = k;
    const y = el.scrollTop;
    if (category === 'porch') list.innerHTML = porchHTML(s);
    else list.innerHTML = `<div class="sh-grid">${E.shopCatalog(s, category).map(r => cardHTML(s, r)).join('')}</div>`;
    el.scrollTop = y;
    if (current) current.render();
  };
  refreshList = () => render(true);
  tabs.addEventListener('click', e => {
    const b = e.target.closest('[data-cat]'); if (!b) return;
    category = b.dataset.cat;
    for (const t of tabs.children) t.setAttribute('aria-selected', String(t.dataset.cat === category));
    render(true);
    list.classList.remove('flip'); void list.offsetWidth; list.classList.add('flip');
    el.scrollTop = 0;
  });
  list.addEventListener('click', e => {
    const act = e.target.closest('[data-act]');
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
  const unsub = ctx.store.subscribe(() => { render(false); markSeen(ctx.store.get()); });
  return () => { unsub(); mounted = false; markSeen(ctx.store.get()); if (current) { closeSheet(); current = null; } refreshList = () => {}; };
}
