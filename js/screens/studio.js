// Studio screen: the feeder-cam livestream channel, science grants and camera gear. Owned by the shop part.
import * as E from '../engine.js';
import { ITEM_BY_ID, ITEMS } from '../data/items.js';
import { BIRD_BY_ID, REGIONS } from '../data/birds.js';
import { itemSVG } from '../art/items.js';
import { birdSVG } from '../art/bird.js';
import { backdropSVG } from '../art/scenery.js';
import { ICONS } from '../art/icons.js';
import { h, esc, fmtNum, fmtDuration, hash01 } from '../ui.js';

const STREAM_GEAR = ['streaming_kit', 'parabolic_mic', 'trail_cam'];
const PHOTO_GEAR = ['phone_cam', 'point_shoot', 'zoom_lens', 'tripod', 'trail_cam'];
const HANDLES = ['mossy_mug', 'teakettle_tom', 'grandma_wren', 'birder_bea', 'sock_drawer', 'lunchbreak_lu', 'crumb_queen', 'quiet_owl_42',
  'porchsitter', 'fern_friend', 'drizzle_dan', 'oatmeal_ida', 'nightshift_nan', 'pip_and_pine', 'bus_stop_ben', 'hedge_hopper'];
const SPONSOR_INK = { 'County Bird Count': '#6f8f5b', 'Field Guide Society': '#7d5a7a', 'Natural History Museum': '#c8553d', 'Ornithology Lab': '#427b7d' };

let tab = 'channel';
let funded = []; // grants just claimed, shown stamped for a moment: {grant, reward, until}

export function badge(state) {
  if (!state || !state.homeRegion) return '';
  const done = state.grants.active.filter(g => g.done).length;
  let full = 0;
  try { full = E.channelInfo(state).full ? 1 : 0; } catch {}
  const n = done + full;
  return n ? String(n) : '';
}

// ---------- helpers ----------
const icon = name => `<span class="st-ic">${ICONS[name] || ''}</span>`;
function rewardHTML(r) {
  const parts = [['coins', 'coin'], ['trinkets', 'trinket'], ['feathers', 'feather']].filter(([k]) => r && r[k] > 0);
  return parts.map(([k, ic]) => `<span class="st-amt">${icon(ic)}<b>${fmtNum(r[k])}</b></span>`).join('');
}
const subsLabel = n => n >= 1000 ? `${(n / 1000).toFixed(n % 1000 ? 1 : 0).replace(/\.0$/, '')}k` : String(n);
const birdName = id => BIRD_BY_ID[id]?.name || 'mystery bird';
const pick = (arr, seed) => arr[Math.floor(hash01(seed) * arr.length) % arr.length];
function ago(ms) { if (ms < 60000) return 'just now'; if (ms < 3600000) return `${Math.floor(ms / 60000)}m`; if (ms < 86400000) return `${Math.floor(ms / 3600000)}h`; return `${Math.floor(ms / 86400000)}d`; }
function regionShort(state) { const r = REGIONS.find(x => x.id === state.homeRegion); return r ? r.name.split(' ')[0] : 'Porch'; }

// ---------- chat ----------
function chatNotes(state, now) {
  const notes = [];
  const vis = [...state.visitors].sort((a, b) => a.arrivedAt - b.arrivedAt);
  const presentIds = new Set(vis.map(v => v.speciesId));
  // recent past visitors (not here now), newest last
  const recent = Object.entries(state.journal)
    .filter(([id, j]) => j.lastSeenAt && !presentIds.has(id) && now - j.lastSeenAt < 6 * 3600000)
    .sort((a, b) => a[1].lastSeenAt - b[1].lastSeenAt).slice(-3);
  for (const [id, j] of recent) {
    const b = BIRD_BY_ID[id]; if (!b) continue;
    const seed = id + j.lastSeenAt;
    const t = pick([
      `missed the ${b.name} earlier, did anyone clip it?`,
      `the ${b.name} at ${new Date(j.lastSeenAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} made my whole morning`,
      `rewatched the ${b.name} bit three times. no regrets`,
      `${b.name} came, ate, left. a legend`,
    ], seed);
    notes.push({ at: j.lastSeenAt, who: pick(HANDLES, seed + 'w'), text: t, speciesId: id });
  }
  for (const v of vis) {
    const b = BIRD_BY_ID[v.speciesId]; if (!b) continue;
    const item = ITEM_BY_ID[v.itemId]?.name?.toLowerCase() || 'feeder';
    const seed = v.id;
    const pool = [
      `${b.name} on the ${item}!! hi friend`,
      `look at that little ${b.name} go`,
      `"${b.call}" turn the volume UP`,
      `the ${b.name} is back, lunch break saved`,
    ];
    if (v.why === 'decor') pool.push(`lol the ${b.name} only came for the ${item}`);
    if (v.why === 'scatter') pool.push(`${b.name} on clean-up duty under the feeder`);
    if (v.why === 'food' && v.seedId && v.seedId !== 'mixed_seed') pool.push(`the ${b.name} knows good ${ITEM_BY_ID[v.seedId]?.name.toLowerCase()} when it sees it`);
    if (b.rarity >= 3) pool.push(`WAIT. a ${b.name}?? clipping this`, `chat be quiet the ${b.name} is shy`);
    if (b.shy > 0.5) pool.push(`shhh nobody move, it's the ${b.name}`);
    notes.push({ at: v.arrivedAt, who: pick(HANDLES, seed + 'w'), text: pick(pool, seed), speciesId: v.speciesId, live: true });
  }
  if (!notes.length || !vis.length) {
    const quiet = [
      'quiet porch right now. still the coziest tab i have open',
      'the feeder swinging in the wind is content enough for me',
      'anyone else leave this on while they work?',
      'bring back the birds (respectfully)',
    ];
    const seed = String(Math.floor(now / 600000));
    notes.push({ at: now - 30000, who: pick(HANDLES, seed + 'q'), text: pick(quiet, seed) });
  }
  return notes.slice(-6);
}

// ---------- channel page ----------
function startHTML(state, info) {
  const short = regionShort(state);
  const ideas = [`${short} Feeder Cam`, 'Crumbs & Chirps', 'The Morning Perch', 'Live from my Porch'];
  return `<section class="st-start paper lined tilt-l">
    <i class="tape pink"></i>
    <h2>Start a feeder-cam channel</h2>
    <p>Point a camera at the feeder and let the internet watch. Every bird that lands brings new fans, fans bring in ad money (a second income next to the gifts), and the birds never ask for a cut.</p>
    ${info.canStart ? `
      <label class="label" for="st-name">Call it…</label>
      <input id="st-name" class="st-input" maxlength="28" autocomplete="off" placeholder="${esc(ideas[0])}" value="">
      <div class="st-ideas">${ideas.map(i => `<button class="st-idea" data-idea="${esc(i)}">${esc(i)}</button>`).join('')}</div>
      <button class="btn berry st-golive" data-act="start">${icon('studio')} Go live</button>`
    : `<p class="note">Wait for your first visitor: a feeder cam with no birds is just a feeder.</p>`}
  </section>`;
}

let tvBackdrop = { key: '', svg: '' };
function tvBackdrop_(state, now) {
  const tod = E.timeOfDay(now);
  const key = `${state.homeRegion}|${tod}`;
  if (tvBackdrop.key !== key) {
    let svg = '';
    try { svg = backdropSVG(state.homeRegion, { timeOfDay: tod, porch: false }).replace(/preserveAspectRatio="[^"]*"/, 'preserveAspectRatio="xMidYMid slice"'); } catch {}
    tvBackdrop = { key, svg };
  }
  return tvBackdrop.svg;
}
function liveTVHTML(state, now, info) {
  const vis = state.visitors.slice(0, 4);
  const birds = vis.map((v, i) => {
    const pose = E.visitorPose(v, now);
    return `<span class="st-tvbird" style="--x:${8 + i * 22 + hash01(v.id) * 6}%;--r:${(hash01(v.id + 'r') * 10 - 5).toFixed(1)}deg">${birdSVG(v.speciesId, { pose: pose === 'fly' ? 'perch' : pose, size: 64, flip: hash01(v.id + 'f') > 0.5 })}</span>`;
  }).join('');
  let empty = false; try { empty = E.feederInfo(state, now).empty; } catch {}
  const watching = info.live ? Math.max(1, Math.round(Math.sqrt(info.subscribers) * 1.4 + hash01(String(Math.floor(now / 60000))) * 3)) : 0;
  const idle = empty
    ? `<span class="st-tvempty"><span>The feeder is empty, viewers are drifting off</span><button class="btn small sun" data-go="porch">Refill on the porch</button></span>`
    : `<span class="st-tvfeeder">${itemSVG(state.porch.feeder.itemId, { size: 70 })}</span><span class="st-tvempty quiet"><span>between birds… the feeder sways</span></span>`;
  return `<div class="st-tv">
    <div class="st-tvscreen ${info.live ? 'on' : 'off'}">
      <span class="st-tvbg">${tvBackdrop_(state, now)}</span>
      <span class="st-tvrail"></span>
      ${birds || idle}
      <span class="st-onair ${info.live ? 'live' : ''}"><i></i>${info.live ? 'LIVE' : empty ? 'off air' : 'stand by'}</span>
      ${info.live ? `<span class="st-watch">${icon('eye')}<b data-t="watch">${watching}</b> watching</span>` : ''}
    </div>
  </div>`;
}

function channelHTML(state, now) {
  const info = E.channelInfo(state, now);
  if (!info.started) return startHTML(state, info);
  const T = E.TUNING;
  const out = channelOutlook(state);
  const prevSubs = info.milestonesReached ? T.milestones[info.milestonesReached - 1].subs : 0;
  const nm = info.nextMilestone;
  const mPct = nm ? Math.max(0, Math.min(1, (info.subscribers - prevSubs) / (nm.subs - prevSubs))) : 1;
  const nf = out.nextFeather;
  const gear = STREAM_GEAR.map(id => {
    const it = ITEM_BY_ID[id]; const own = !!state.owned[id];
    let pay = '';
    if (!own) {
      const w = channelOutlook(state, [id]);
      const gain = w.fansPerHour - out.fansPerHour;
      const wf = w.nextFeather;
      const sooner = nf && wf && isFinite(nf.etaH) ? nf.etaH - wf.etaH : 0;
      pay = gain > 0.05 ? `<span class="st-gpay">+${gain.toFixed(1)} fans/h${sooner >= 1 ? `<br>feather ${fmtEta(sooner).replace('~', '')} sooner` : ''}</span>` : '';
    }
    return `<button class="st-gear ${own ? 'own' : ''}" data-go="shop" data-cat="camera" data-item="${id}">
      <span class="sticker">${itemSVG(id, { size: 44 })}</span>
      <span class="st-gname">${esc(it.name)}</span>
      <span class="st-gfx">+${Math.round(it.stream * 100)}% fans</span>
      ${pay}
      ${own ? '<span class="st-gown">hooked up</span>' : `<span class="st-gown no">${icon('lock')} ${rewardHTML(it.price)}</span>`}
    </button>`;
  }).join('');
  const notes = chatNotes(state, now);
  const upcoming = out.next.slice(0, 4);
  const ms = T.milestones.map((m, i) => `<span class="st-ms ${i < info.milestonesReached ? 'got' : i === info.milestonesReached ? 'next' : ''} ${m.feathers ? 'gold' : ''}" title="${m.subs} fans">${subsLabel(m.subs)}</span>`).join('');
  const paid = channelPaid(state);
  // golden feathers are what camera gear costs: show the next piece they bring closer
  const wantGear = ITEMS.filter(it => it.category === 'camera' && !state.owned[it.id] && it.price.feathers).sort((a, b) => a.price.feathers - b.price.feathers)[0];
  const featherLine = nf ? `<div class="st-fgoal">${icon('feather')}<span class="grow">Next golden feather${nf.feathers > 1 ? `s (${nf.feathers})` : ''} at <b>${fmtNum(nf.subs)} fans</b>, <b data-t="feta">${fmtEta(nf.etaH)}</b> at this pace.${wantGear ? ` Feathers buy camera gear: ${Math.floor(state.feathers)} / ${wantGear.price.feathers} toward the ${esc(wantGear.name)}.` : ''}</span></div>` : '';
  const footOffer = [...state.grants.offers, ...state.grants.active].find(g => g.type === 'footage');
  const footHTML = `<div class="st-footage ${footOffer ? 'has' : ''}"><span class="sticker">${sealSVG(SPONSOR_INK['Ornithology Lab'])}</span><span class="grow">${footOffer
      ? `The Ornithology Lab pays <b>${rewardHTML(footOffer.reward)}</b> for ${fmtNum(footOffer.params?.hours || 0)} hours of this footage.`
      : `The Ornithology Lab buys feeder-cam footage: watch the post for a footage grant (about ${Math.round(30 * (T.grantCoins ?? 1))} coins an hour of birds on air).`}</span>
      <button class="btn small secondary" data-act="tab" data-id="grants">Grants</button></div>`;
  return `
  <section class="st-channel paper">
    <i class="tape blue"></i>
    ${liveTVHTML(state, now, info)}
    <div class="st-chead">
      <span class="st-avatar sticker">${birdSVG(state.homeList[0], { size: 52, pose: 'sing', props: false })}</span>
      <div class="grow">
        <h2 class="st-cname">${esc(info.name)}</h2>
        <div class="st-csub"><b data-t="subs">${fmtNum(info.subscribers)}</b> fans · about <b>${out.fansPerHour.toFixed(1)}</b> new an hour</div>
      </div>
      <button class="st-rename" data-act="rename" aria-label="Rename channel">✎</button>
    </div>
    <div class="st-ledger">
      <div class="label">The channel has paid me</div>
      <div class="st-lamts">${rewardHTML(paid) || '<span class="note">nothing yet: the first bonus comes at 10 fans</span>'}</div>
      <div class="note">ad money + fan milestone bonuses · <b data-t="footage">${info.footageHours.toFixed(1)}</b> h of birds on air</div>
    </div>
  </section>

  <section class="st-milestones paper lined">
    <i class="tape corner-l"></i>
    <h3 class="st-mtitle">Fan milestones <small>bonus paydays, on top of ads</small></h3>
    ${nm ? `<div class="row st-mrow"><span class="label">Next: ${fmtNum(nm.subs)} fans</span><span class="grow"></span><span class="note"><span data-t="subs2">${fmtNum(info.subscribers)}</span> / ${fmtNum(nm.subs)}</span></div>
    <div class="st-bar mile"><i data-t="mile" style="width:${(mPct * 100).toFixed(1)}%"></i></div>` : '<div class="label">Every milestone reached!</div>'}
    ${upcoming.length ? `<div class="st-mup">${upcoming.map(m => `<span class="st-mcard ${m.feathers ? 'gold' : ''}"><b>${subsLabel(m.subs)}</b><small>fans</small><span class="st-mrew">${rewardHTML(m)}</span><em>${fmtEta(m.etaH)}</em></span>`).join('')}</div>` : ''}
    ${featherLine}
    <div class="st-mslist">${ms}</div>
    <p class="note st-grow">Fans come with every bird that lands (a rare one is worth ten commons or more) and with photos: a 4★ shot of a rare bird brings about ${Math.round(out.photoFans(4, 4))}. Paces assume a full feeder.</p>
  </section>

  <section class="st-tipjar paper kraft tilt-r">
    <div class="row">
      <div class="grow">
        <div class="label">Ad money</div>
        <div class="st-pending">${icon('coin')}<b data-t="unclaimed">${fmtNum(info.unclaimed)}</b><span class="note">/ ${fmtNum(info.cap)} max · <span data-t="rate">${info.ratePerHour.toFixed(1)}</span>/h</span></div>
        <div class="st-bar"><i data-t="jar" style="width:${(Math.min(1, info.unclaimed / Math.max(1, info.cap)) * 100).toFixed(1)}%"></i></div>
        <div class="note" data-t="jarnote">${jarNote(info)}</div>
      </div>
    </div>
    <button class="btn sun st-claim" data-act="claim" ${info.unclaimed >= 1 ? '' : 'disabled'}>Claim</button>
  </section>

  <section class="st-gearbox paper tilt-l">
    <i class="tape"></i>
    <div class="label">Stream gear</div>
    <p class="note">More fans per bird means every milestone (and its feathers) comes sooner.</p>
    <div class="st-gears">${gear}</div>
    ${footHTML}
  </section>

  <section class="st-chat paper">
    <i class="tape mint"></i>
    <div class="label">Live chat</div>
    <ul class="st-notes">${notes.map((n, i) => `<li class="st-note" style="--r:${(hash01(n.who + i) * 3 - 1.5).toFixed(1)}deg">
      ${n.speciesId ? `<span class="st-nbird">${birdSVG(n.speciesId, { size: 30 })}</span>` : ''}
      <span class="grow"><b>${esc(n.who)}</b> ${esc(n.text)}</span><small>${n.live ? 'live' : ago(now - n.at)}</small></li>`).join('')}</ul>
  </section>
  ${cameraHTML(state)}`;
}
const jarNote = info => info.full
  ? 'The jar is full: tip it out so it keeps filling.'
  : `About ${fmtNum(info.ratePerHour * 24)} coins a day at this size, and it grows with every fan. The jar holds ${E.TUNING.channelCapHours || 12} hours of it.`;

function cameraHTML(state) {
  const c = cameraStars(state);
  const stars = n => `<span class="st-stars">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}">${ICONS.star}</i>`).join('')}</span>`;
  return `<section class="st-camera paper lined tilt-r">
    <i class="tape pink"></i>
    <div class="label">${icon('camera')} Camera bag</div>
    <div class="st-camrow"><span>usually</span>${stars(c.usual)}</div>
    <div class="st-camrow"><span>best shot</span>${stars(c.best)}</div>
    <div class="st-camrow"><span>shy birds</span>${stars(c.shyUsual)}</div>
    <div class="st-camgear">${PHOTO_GEAR.map(id => `<button class="st-cg ${state.owned[id] ? 'own' : ''}" data-go="shop" data-cat="camera" data-item="${id}" title="${esc(ITEM_BY_ID[id].name)}"><span class="sticker">${itemSVG(id, { size: 40 })}</span><small>${esc(ITEM_BY_ID[id].name)}</small></button>`).join('')}</div>
    <p class="note">${state.owned.zoom_lens ? 'The zoom lens keeps shy birds calm.' : 'A zoom lens would stop shy birds bolting.'} ${state.owned.trail_cam ? 'The trail cam snaps birds while I am away.' : ''}</p>
  </section>`;
}

// ---------- "what do I need for this?" — grant planning, shared with the shop ----------
const RARITY_WORD = ['common', 'fairly common', 'uncommon', 'rare', 'very rare'];
const SIZE_WORD = { s: 'small', m: 'medium-sized', l: 'big' };
const isOn = (state, id) => state.homeList.includes(id) && !state.hidden[id];
function groupHas(group, b) {
  if (!group || group.kind === 'any') return true;
  if (group.kind === 'region') return b.region === group.value;
  if (group.kind === 'size') return b.size === group.value;
  if (group.kind === 'diet') return b.diet.includes(group.value);
  return false;
}
function cheapestFeederFor(seedId) {
  return ITEMS.filter(f => f.category === 'feeder' && !f.starter && f.accepts.includes(seedId)).sort((a, b) => (a.price.coins || 0) - (b.price.coins || 0))[0] || null;
}
/** Steady visits/h per species with the porch as it is (feeder assumed filled). */
function comingNow(state) {
  const out = {};
  try { for (const r of E.ratePreview(state, {}).rows) if (r.perHour > 0.001) out[r.speciesId] = r; } catch {}
  return out;
}
/** Best and usual stars my camera bag manages (optionally with extra gear). */
export function cameraStars(state, extra = []) {
  const has = id => !!state.owned[id] || extra.includes(id);
  const body = Math.max(...['phone_cam', 'point_shoot'].filter(has).map(id => ITEM_BY_ID[id].photo.body), 1.6);
  const base = body + (has('zoom_lens') ? ITEM_BY_ID.zoom_lens.photo.lens : 0) + (has('tripod') ? ITEM_BY_ID.tripod.photo.steady : 0);
  const T = E.TUNING;
  // a typical shy bird (shy 0.7): the zoom lens cuts its penalty
  const shy = 0.7 * (T.shyPhoto || 1.6) * (has('zoom_lens') ? (T.zoomShy ?? 0.4) : 1);
  const r = v => Math.max(1, Math.min(5, Math.round(v)));
  return { best: r(base + 0.6 + 1.6), usual: r(base + 0.1 + 0.8), shyUsual: r(base + 0.1 + 0.8 - shy), shyBest: r(base + 0.6 + 1.6 - shy) };
}

// ---------- channel outlook: where the fans (and the milestone pay) come from ----------
const streamMultWith = (state, extra = []) => {
  let m = 1;
  for (const it of ITEMS) if (it.category === 'camera' && it.stream && (state.owned[it.id] || extra.includes(it.id))) m += it.stream;
  return m;
};
/**
 * Fans an hour with the porch as it is (feeder full), and when each coming milestone lands at that pace.
 * extra: camera gear ids to imagine owning. Used by the studio and by the shop's stream-gear cards.
 */
export function channelOutlook(state, extra = []) {
  const T = E.TUNING;
  const mult = streamMultWith(state, extra);
  let raw = 0;
  try { for (const r of E.ratePreview(state, {}).rows) raw += r.perHour * T.hype[(BIRD_BY_ID[r.speciesId]?.rarity || 1) - 1]; } catch {}
  const fansPerHour = raw * mult;
  const subs = state.channel.subscribers || 0;
  const next = T.milestones.slice(state.channel.milestone).map(m => ({ ...m, etaH: fansPerHour > 0.001 ? Math.max(0, m.subs - subs) / fansPerHour : Infinity }));
  return { mult, fansPerHour, next, nextFeather: next.find(m => m.feathers) || null,
    photoFans: (stars, rarity) => T.photoSubs * stars * rarity * mult };
}
/** Everything the channel has paid out so far: ad money plus every milestone bonus. */
export function channelPaid(state) {
  const T = E.TUNING; const out = { coins: Math.floor(state.channel.earned || 0), trinkets: 0, feathers: 0 };
  for (const m of T.milestones.slice(0, state.channel.milestone)) { out.coins += m.coins || 0; out.trinkets += m.trinkets || 0; out.feathers += m.feathers || 0; }
  return out;
}
export function fmtEta(h) {
  if (!isFinite(h)) return 'when birds come';
  if (h < 0.05) return 'any minute';
  if (h < 1) return `~${Math.max(5, Math.round(h * 12) * 5)} min`;
  if (h < 36) return `~${Math.round(h)} h`;
  return `~${Math.round(h / 24)} days`;
}
/**
 * Concrete things that would bring a bird to this porch, easiest first:
 * {kind: load|seed|place|hang|decor|feeder|unhide, itemId, seedId?, price?, text}
 */
export function attractSteps(state, speciesId) {
  const b = BIRD_BY_ID[speciesId]; const steps = [];
  if (!b) return steps;
  if (state.hidden[speciesId]) steps.push({ kind: 'unhide', rank: 0, text: `Switch the ${b.name} back on in your journal` });
  const hung = ITEM_BY_ID[state.porch.feeder.itemId];
  b.diet.forEach((sd, i) => {
    if (sd === 'mixed_seed') return;
    const seed = ITEM_BY_ID[sd]; if (!seed) return;
    const stock = state.pantry[sd] || 0;
    const fav = i === 0 && b.diet.length > 1 ? ' (its favourite)' : '';
    if (hung.accepts.includes(sd)) {
      if (state.porch.feeder.seedId === sd) return;
      if (stock > 0) steps.push({ kind: 'load', rank: 1, itemId: sd, seedId: sd, text: `Load your ${seed.name}${fav}` });
      else steps.push({ kind: 'seed', rank: 2 + seed.price.coins / 100, itemId: sd, price: seed.price, text: `Put out ${seed.name}${fav}` });
    } else {
      const own = ITEMS.find(f => f.category === 'feeder' && state.owned[f.id] && f.accepts.includes(sd));
      if (own) steps.push({ kind: 'hang', feederId: own.id, rank: 3 + (stock ? 0 : seed.price.coins / 100), itemId: stock ? own.id : sd, price: stock ? null : seed.price, text: `Hang your ${own.name} with ${seed.name}${fav}` });
      else { const f = cheapestFeederFor(sd); if (f) steps.push({ kind: 'feeder', rank: 6 + f.price.coins / 1000, itemId: f.id, price: f.price, text: `${f.name}, then ${seed.name}${fav}` }); }
    }
  });
  for (const l of b.likes) {
    const it = ITEM_BY_ID[l]; if (!it || state.porch.spots.includes(l)) continue;
    if (state.owned[l]) steps.push({ kind: 'place', rank: 2.5, itemId: l, text: `Set out your ${it.name}: it can't resist one` });
    else steps.push({ kind: 'decor', rank: 4 + (it.price.trinkets || 0) / 100, itemId: l, price: it.price, text: `A ${it.name} tempts it over now and then` });
  }
  return steps.sort((a, c) => a.rank - c.rank);
}
/** Of several birds that don't come yet, the one that is cheapest to bring in. */
function easiestTarget(state, ids) {
  let best = null, bestCost = Infinity;
  for (const id of ids) {
    const st = attractSteps(state, id)[0];
    const cost = !st ? 1e9 : st.price ? (st.price.coins || 0) + (st.price.trinkets || 0) * 2 + (st.price.feathers || 0) * 100 : 0;
    const c = cost + (st && st.kind === 'decor' ? 40 : 0) + BIRD_BY_ID[id].rarity * 3; // decor alone only tempts a bird now and then
    if (c < bestCost) { bestCost = c; best = id; }
  }
  return best;
}
/** Plain wording of a grant's task (no jargon). */
export function grantTask(g) {
  const p = g.params || {};
  if (g.type === 'log_visits') return `Count ${g.goal} visits from the ${birdName(p.speciesId)} to your porch.`;
  if (g.type === 'photo_group') return `Photograph ${g.goal} different ${groupWords(p.group)}. Trail-cam snaps count too.`;
  if (g.type === 'quality_photo') return `Send in a ${p.minQuality}-star photo of a bird that is ${RARITY_WORD[p.minRarity - 1]} or rarer.`;
  return `Keep the feeder cam rolling: ${p.hours} hours with a bird in frame.`;
}
function groupWords(gp) {
  if (!gp || gp.kind === 'any') return 'kinds of bird';
  if (gp.kind === 'region') return `birds from ${REGIONS.find(r => r.id === gp.value)?.name || 'that region'}`;
  if (gp.kind === 'size') return `${SIZE_WORD[gp.value] || ''} birds`;
  if (gp.kind === 'diet') return `birds that eat ${(ITEM_BY_ID[gp.value]?.name || gp.value).toLowerCase()}`;
  return 'birds';
}
/**
 * How the player gets a grant done with the porch as it is.
 * {ready, need (short label), lines: [text], birds: [{id, comes, done}], steps: [...]}
 */
export function grantHelp(state, g, now, comes = comingNow(state)) {
  const p = g.params || {};
  const out = { ready: true, need: '', lines: [], birds: [], steps: [] };
  const every = id => comes[id] ? fmtEvery(comes[id].perHour) : '';
  if (g.type === 'log_visits') {
    const b = BIRD_BY_ID[p.speciesId];
    const c = comes[p.speciesId];
    out.birds = [{ id: p.speciesId, comes: !!c }];
    if (c) {
      out.lines.push(`It comes to your porch now, ${every(p.speciesId)}.`);
      if (c.why !== 'food') { const fast = attractSteps(state, p.speciesId).filter(s => s.kind !== 'decor' && s.kind !== 'feeder').slice(0, 1); out.steps = fast.map(s => ({ ...s, text: `Faster: ${s.text.charAt(0).toLowerCase()}${s.text.slice(1)}` })); }
    } else {
      out.ready = false;
      out.lines.push(`It doesn't come to your porch yet. It eats ${dietWords(b)}.`);
      out.steps = attractSteps(state, p.speciesId).slice(0, 2);
    }
  } else if (g.type === 'photo_group') {
    const done = new Set(g.species || []);
    const members = state.homeList.filter(id => isOn(state, id) && groupHas(p.group, BIRD_BY_ID[id]));
    out.birds = members.map(id => ({ id, comes: !!comes[id], done: done.has(id) }))
      .sort((a, b) => (b.done - a.done) || (b.comes - a.comes) || (BIRD_BY_ID[a.id].rarity - BIRD_BY_ID[b.id].rarity));
    const left = Math.max(0, g.goal - done.size);
    const avail = out.birds.filter(x => x.comes && !x.done).length;
    if (left && avail >= left) out.lines.push(`${avail} of these already visit: snap ${left} more and it's done.`);
    else if (left) {
      out.ready = false;
      out.lines.push(avail ? `Only ${avail} of these visit now; you need ${left}.` : 'None of these visit your porch yet.');
      const tid = easiestTarget(state, out.birds.filter(x => !x.comes && !x.done).map(x => x.id));
      if (tid) { out.lines.push(`Easiest to add: the ${birdName(tid)}. It eats ${dietWords(BIRD_BY_ID[tid])}.`); out.steps = attractSteps(state, tid).slice(0, 2); }
    }
  } else if (g.type === 'quality_photo') {
    const members = state.homeList.filter(id => isOn(state, id) && BIRD_BY_ID[id].rarity >= p.minRarity);
    out.birds = members.map(id => ({ id, comes: !!comes[id] })).sort((a, b) => b.comes - a.comes);
    const cam = cameraStars(state);
    const coming = out.birds.filter(x => x.comes);
    if (coming.length) out.lines.push(`Any of these counts. ${birdName(coming[0].id)} visits ${every(coming[0].id)}.`);
    else {
      out.ready = false;
      const tid = easiestTarget(state, out.birds.map(x => x.id));
      out.lines.push(tid ? `None of these visit yet. Easiest: the ${birdName(tid)}, which eats ${dietWords(BIRD_BY_ID[tid])}.` : 'No bird that rare is on your list yet.');
      if (tid) out.steps = attractSteps(state, tid).slice(0, 2);
    }
    out.lines.push(`My camera's best shot: ${cam.best} stars${cam.best < p.minQuality ? ` (it needs ${p.minQuality})` : ''}. A singing or fluffed-up bird scores higher.`);
    if (cam.best < p.minQuality) {
      out.ready = false;
      const gear = ['point_shoot', 'tripod', 'zoom_lens'].find(id => !state.owned[id]);
      if (gear) out.steps.push({ kind: 'gear', itemId: gear, price: ITEM_BY_ID[gear].price, text: `${ITEM_BY_ID[gear].name}: sharper photos` });
    }
  } else {
    if (!state.channel.started) { out.ready = false; out.lines.push('Start your feeder-cam channel first.'); out.steps = [{ kind: 'channel', text: 'Open the Feeder cam tab' }]; }
    else out.lines.push('Every minute a bird is on the porch counts. Keep the feeder full and it ticks along by itself.');
  }
  let empty = false; try { empty = E.feederInfo(state, now).empty; } catch {}
  if (empty) { out.lines.push('Your feeder is empty, so nobody is coming right now.'); out.steps.unshift({ kind: 'porch', text: 'Refill the feeder on the porch' }); }
  if (empty && out.ready) { out.ready = false; out.need = 'a feeder refill'; return out; }
  if (!out.ready) {
    // the tag names the FIRST step of the field notes, so the tag and the notes never disagree
    const s = out.steps[0];
    const nm = s?.itemId ? ITEM_BY_ID[s.itemId]?.name : '';
    out.need = !s ? 'patience'
      : s.kind === 'load' ? `load your ${nm}`
      : s.kind === 'place' ? `set out your ${nm}`
      : s.kind === 'hang' ? `hang your ${ITEM_BY_ID[s.feederId]?.name || nm}`
      : s.kind === 'unhide' ? 'a journal switch'
      : s.kind === 'porch' ? 'a feeder refill'
      : s.kind === 'channel' ? 'a feeder-cam channel'
      : nm || 'one small job';
  }
  return out;
}
function dietWords(b) {
  const n = b.diet.map(d => d === 'mixed_seed' ? 'mixed seed' : ITEM_BY_ID[d]?.name || d);
  return n.length > 1 ? `${n.slice(0, -1).join(', ')} or ${n[n.length - 1]}` : n[0];
}
function fmtEvery(perHour) {
  const min = 60 / perHour;
  if (min < 50) return `about every ${Math.max(5, Math.round(min / 5) * 5)} min`;
  const h = min / 60;
  return h < 1.5 ? 'about once an hour' : h < 20 ? `about every ${Math.round(h)} hours` : 'now and then';
}
/** Items a grant (offered or on the go) is waiting for: Map itemId -> grant title. Used by the shop. */
export function grantWants(state) {
  const out = new Map();
  if (!state || !state.homeRegion) return out;
  const comes = comingNow(state);
  for (const g of [...state.grants.active.filter(x => !x.done), ...state.grants.offers]) {
    let help; try { help = grantHelp(state, g, state.lastTick, comes); } catch { continue; }
    if (help.ready) continue;
    const title = E.describeGrant(g).title;
    // a free fix first (load / set out what I own) means nothing needs buying for the bird, only maybe camera gear
    const freeFirst = help.steps.length && ['load', 'place', 'unhide', 'porch', 'channel'].includes(help.steps[0].kind);
    const buys = help.steps.filter(s => s.kind === 'gear' || (!freeFirst && ['seed', 'hang', 'feeder', 'decor'].includes(s.kind)));
    for (const s of buys) if (s.itemId && !out.has(s.itemId)) out.set(s.itemId, title);
  }
  return out;
}
function stepHTML(state, s) {
  const art = s.itemId ? `<span class="sticker st-stepart">${itemSVG(s.itemId, { size: 36 })}</span>` : '';
  let btn = '';
  if (s.kind === 'load') btn = `<button class="btn small" data-act="load" data-id="${s.seedId}">Load it</button>`;
  else if (s.kind === 'place') btn = `<button class="btn small" data-act="placeitem" data-id="${s.itemId}">Set it out</button>`;
  else if (s.kind === 'unhide') btn = `<button class="btn small secondary" data-go="journal">Journal</button>`;
  else if (s.kind === 'porch') btn = `<button class="btn small secondary" data-go="porch">Porch</button>`;
  else if (s.kind === 'channel') btn = `<button class="btn small secondary" data-act="tab" data-id="channel">Feeder cam</button>`;
  else if (s.itemId) {
    const it = ITEM_BY_ID[s.itemId];
    const can = !s.price || E.canAfford(state, s.price);
    btn = `<button class="btn small ${can ? 'sun' : 'secondary'} st-shopbtn" data-go="shop" data-cat="${it.category}" data-item="${it.id}">${s.price ? rewardHTML(s.price) : 'Shop'}</button>`;
  }
  return `<li class="st-step">${art}<span class="grow">${esc(s.text)}</span>${btn}</li>`;
}
function helpHTML(state, g, now, kind) {
  if (kind === 'funded') return '';
  const help = grantHelp(state, g, now);
  const p = kind === 'active' ? E.grantProgress(g) : null;
  if (p?.done) return '';
  const birds = help.birds.length && g.type !== 'log_visits' ? `<div class="st-hbirds">${help.birds.slice(0, 8).map(x => {
    const known = !!(state.journal[x.id]?.seenHome || state.journal[x.id]?.seenAway);
    return `<span class="st-hb ${x.comes ? 'comes' : 'no'} ${x.done ? 'done' : ''}" title="${esc(known ? birdName(x.id) : 'not met yet')}">${birdSVG(x.id, { size: 34 })}${x.done ? '<i>✓</i>' : x.comes ? '' : '<i>?</i>'}</span>`;
  }).join('')}${help.birds.length > 8 ? `<span class="st-hmore">+${help.birds.length - 8}</span>` : ''}</div>` : '';
  return `<div class="st-help ${help.ready ? 'ok' : 'todo'}">
    <div class="st-hhead">${help.ready ? 'Doable now' : 'What it needs'}</div>
    ${birds}
    ${help.lines.slice(0, help.ready ? 1 : 2).map(t => `<p>${esc(t)}</p>`).join('')}
    ${help.steps.length ? `<ul class="st-steps">${help.steps.map(s => stepHTML(state, s)).join('')}</ul>` : ''}
  </div>`;
}

// ---------- grants ----------
function sealSVG(color) {
  return `<svg viewBox="0 0 48 48" class="st-seal" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="none" stroke="${color}" stroke-width="2.5"/><circle cx="24" cy="24" r="16" fill="none" stroke="${color}" stroke-width="1.2" stroke-dasharray="2 2"/><path d="M15 27c4-7 11-9 18-6-3 1-5 3-6 6-4 1-8 1-12 0z" fill="${color}"/><circle cx="29" cy="20" r="1.4" fill="#fffaf0"/></svg>`;
}
function grantHTML(state, g, now, kind, stamp) {
  const d = E.describeGrant(g);
  const ink = SPONSOR_INK[d.sponsor] || '#6b5a50';
  const p = kind === 'active' ? E.grantProgress(g) : null;
  const tilt = (hash01(g.id) * 3 - 1.5).toFixed(2);
  const fileNo = String(g.id).replace(/\D/g, '').padStart(4, '0');
  const task = grantTask(g);
  let body = `<p class="st-gtext">${esc(task)}</p>`;
  if (g.type === 'photo_group' && kind !== 'offer' && g.species?.length && (kind === 'funded' || p?.done)) body += `<div class="st-gspecies">${g.species.map(id => `<span class="sticker" title="${esc(birdName(id))}">${birdSVG(id, { size: 34 })}</span>`).join('')}</div>`;
  if (g.type === 'log_visits' && g.params?.speciesId) body = `<div class="row st-gbirdrow"><span class="sticker">${birdSVG(g.params.speciesId, { size: 48 })}</span><p class="st-gtext grow">${esc(task)}</p></div>`;
  let tag = '';
  if (kind !== 'funded' && !p?.done) {
    const help = grantHelp(state, g, now);
    tag = help.ready ? '<span class="st-gtag ok">doable now</span>' : `<span class="st-gtag todo">needs: ${esc(help.need)}</span>`;
  }
  let foot = '';
  if (kind === 'offer') {
    const full = state.grants.active.length >= E.TUNING.grantActiveMax;
    foot = `<div class="st-gfoot"><span class="note">offer ends in <span data-exp="${g.expiresAt}">${fmtDuration(g.expiresAt - now)}</span></span><span class="grow"></span>
      <button class="btn ${full ? 'secondary' : ''}" data-act="accept" data-id="${g.id}" ${full ? 'disabled' : ''}>Accept</button></div>
      ${full ? '<div class="note center">Two grants on the go already: finish one first.</div>' : ''}`;
  } else if (kind === 'active') {
    const prog = g.type === 'footage' ? `${p.progress.toFixed(1)} / ${p.goal} h` : `${p.progress} / ${p.goal}`;
    foot = `<div class="st-bar grant"><i data-gp="${g.id}" style="width:${(p.pct * 100).toFixed(1)}%"></i></div>
      <div class="st-gfoot"><span class="note"><b data-gpt="${g.id}">${prog}</b></span><span class="grow"></span>
      ${p.done ? `<button class="btn berry" data-act="claimgrant" data-id="${g.id}">Collect funding</button>`
        : `<span class="note">due in <span data-exp="${g.expiresAt}">${fmtDuration(g.expiresAt - now)}</span></span><button class="st-withdraw" data-act="abandon" data-id="${g.id}">withdraw</button>`}</div>`;
  } else if (kind === 'funded') {
    foot = `<div class="st-gfoot"><span class="note">paid out:</span>${rewardHTML(stamp)}</div>`;
  }
  return `<article class="st-letter ${kind} ${p?.done ? 'done' : ''}" style="--tilt:${tilt}deg;--ink:${ink}" data-grant="${g.id}">
    <i class="tape ${kind === 'offer' ? 'corner-r' : 'mint'}"></i>
    <header class="st-lhead">${sealSVG(ink)}<div class="grow"><div class="st-sponsor">${esc(d.sponsor)}</div><div class="st-fileno">${kind === 'offer' ? 'grant offer' : 'application'} · file no. ${fileNo}</div></div></header>
    ${tag}
    <h3 class="st-gtitle">Re: ${esc(d.title)}</h3>
    ${body}
    <div class="st-greward"><span class="note">award</span>${rewardHTML(g.reward)}</div>
    ${helpHTML(state, g, now, kind)}
    ${foot}
    ${kind === 'active' && p.done ? '<span class="st-gstamp ready">COMPLETE</span>' : ''}
    ${kind === 'funded' ? '<span class="st-gstamp funded">FUNDED</span>' : ''}
  </article>`;
}

function grantsHTML(state, now) {
  const gr = state.grants;
  const done = gr.active.filter(g => g.done);
  const going = gr.active.filter(g => !g.done);
  const parts = [];
  parts.push(`<div class="st-ghead paper kraft tilt-l"><h2>Science grants</h2><p>Paid porch research. Two at a time, four days each.</p>
    <div class="st-gstats"><span><b>${gr.completed}</b> funded</span><span><b>${gr.active.length}</b>/${E.TUNING.grantActiveMax} on the go</span></div></div>`);
  for (const f of funded) parts.push(grantHTML(state, f.grant, now, 'funded', f.reward));
  for (const g of done) parts.push(grantHTML(state, g, now, 'active'));
  for (const g of going) parts.push(grantHTML(state, g, now, 'active'));
  if (gr.offers.length) parts.push(`<div class="label st-sect">In the post</div>`);
  const offers = gr.offers.map(g => ({ g, ready: grantHelp(state, g, now).ready })).sort((a, b) => b.ready - a.ready);
  for (const { g } of offers) parts.push(grantHTML(state, g, now, 'offer'));
  if (gr.offers.length < E.TUNING.grantSlots && gr.nextOfferAt) parts.push(`<p class="note center st-nextpost">${icon('journal')} next letter in about <span data-exp="${gr.nextOfferAt}">${fmtDuration(gr.nextOfferAt - now)}</span></p>`);
  if (!gr.offers.length && !gr.active.length && !funded.length) parts.push(`<p class="note center">The mailbox is empty for now.</p>`);
  return parts.join('');
}

// ---------- screen ----------
export function mount(el, ctx) {
  if (ctx.params?.tab === 'grants' || ctx.params?.tab === 'channel') tab = ctx.params.tab;
  el.innerHTML = `<div class="st-screen">
    <nav class="st-tabs" role="tablist">
      <button class="st-tab" role="tab" data-tab="channel">${icon('studio')} Feeder cam<span class="st-tbadge" data-b="channel"></span></button>
      <button class="st-tab" role="tab" data-tab="grants">${icon('journal')} Grants<span class="st-tbadge" data-b="grants"></span></button>
    </nav>
    <div class="st-body"></div>
  </div>`;
  const body = el.querySelector('.st-body');
  const tabsEl = el.querySelector('.st-tabs');
  let sig = '';
  let confirmAbandon = null;
  let editing = false;
  const signature = s => {
    const c = s.channel;
    const base = [tab, c.started, c.name, c.milestone, Object.keys(s.owned).filter(k => ITEM_BY_ID[k]?.category === 'camera').join(','), funded.length, confirmAbandon];
    if (!c.started) base.push(s.stats.visits >= 1);
    else if (tab === 'channel') { let empty = false; try { empty = E.feederInfo(s).empty; } catch {} base.push(Math.floor(c.subscribers), s.visitors.map(v => v.id).join(','), empty, E.timeOfDay(ctx.now()), s.porch.feeder.itemId, s.porch.feeder.seedId, s.porch.spots.join(','), Math.floor(c.earned || 0), Math.floor(s.feathers), s.homeList.length, s.grants.offers.length + ':' + s.grants.active.length); }
    if (tab === 'grants') {
      let empty = false; try { empty = E.feederInfo(s).empty; } catch {}
      base.push(s.grants.offers.map(g => g.id).join(','), s.grants.active.map(g => `${g.id}:${g.done}:${(g.species || []).length}`).join(','), s.grants.completed,
        JSON.stringify(s.owned), JSON.stringify(s.pantry), s.porch.feeder.itemId, s.porch.feeder.seedId, empty, s.porch.spots.join(','), s.homeList.length, Object.keys(s.hidden).join(','),
        Math.floor(s.coins / 5), Math.floor(s.trinkets), Math.floor(s.feathers));
    }
    return base.join('|');
  };
  const render = (force) => {
    const s = ctx.store.get();
    const now = ctx.now();
    funded = funded.filter(f => f.until > now);
    const k = signature(s);
    for (const t of tabsEl.children) t.setAttribute('aria-selected', String(t.dataset.tab === tab));
    const done = s.grants.active.filter(g => g.done).length;
    let full = false; try { full = E.channelInfo(s, now).full; } catch {}
    tabsEl.querySelector('[data-b="grants"]').textContent = done ? String(done) : (s.grants.offers.length ? '✉' : '');
    tabsEl.querySelector('[data-b="channel"]').textContent = full ? '!' : '';
    if (force || (k !== sig && !editing)) {
      sig = k; editing = false;
      const y = el.scrollTop;
      const typing = body.querySelector('#st-name');
      const typed = typing ? typing.value : null;
      body.innerHTML = tab === 'channel' ? channelHTML(s, now) : grantsHTML(s, now);
      if (typed != null) { const i = body.querySelector('#st-name'); if (i) i.value = typed; }
      el.scrollTop = y;
    }
    tick(s, now);
  };
  const tick = (s, now) => {
    const info = E.channelInfo(s, now);
    const set = (k, v) => { const n = body.querySelector(`[data-t="${k}"]`); if (n && n.textContent !== v) n.textContent = v; };
    if (info.started && tab === 'channel') {
      set('unclaimed', fmtNum(info.unclaimed));
      set('subs', fmtNum(info.subscribers)); set('subs2', fmtNum(info.subscribers));
      set('footage', info.footageHours.toFixed(1));
      set('rate', info.ratePerHour.toFixed(1)); set('earned', fmtNum(info.earned));
      const jar = body.querySelector('[data-t="jar"]'); if (jar) jar.style.width = `${(Math.min(1, info.unclaimed / Math.max(1, info.cap)) * 100).toFixed(1)}%`;
      set('jarnote', jarNote(info));
      const btn = body.querySelector('[data-act="claim"]'); if (btn) btn.disabled = info.unclaimed < 1;
      body.querySelector('.st-tipjar')?.classList.toggle('full', info.full);
    }
    for (const n of body.querySelectorAll('[data-exp]')) { const v = fmtDuration(Number(n.dataset.exp) - now); if (n.textContent !== v) n.textContent = v; }
    if (tab === 'grants') for (const g of s.grants.active) {
      const p = E.grantProgress(g);
      const bar = body.querySelector(`[data-gp="${g.id}"]`); if (bar) bar.style.width = `${(p.pct * 100).toFixed(1)}%`;
      const t = body.querySelector(`[data-gpt="${g.id}"]`); if (t) { const v = g.type === 'footage' ? `${p.progress.toFixed(1)} / ${p.goal} h` : `${p.progress} / ${p.goal}`; if (t.textContent !== v) t.textContent = v; }
    }
  };
  tabsEl.addEventListener('click', e => {
    const b = e.target.closest('[data-tab]'); if (!b || b.dataset.tab === tab) return;
    tab = b.dataset.tab; confirmAbandon = null; el.scrollTop = 0; render(true);
  });
  body.addEventListener('click', e => {
    const idea = e.target.closest('[data-idea]');
    if (idea) { const i = body.querySelector('#st-name'); if (i) i.value = idea.dataset.idea; return; }
    const go = e.target.closest('[data-go]');
    if (go) { const pr = {}; if (go.dataset.cat) pr.category = go.dataset.cat; if (go.dataset.item) pr.item = go.dataset.item; ctx.go(go.dataset.go, pr); return; }
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act, id = b.dataset.id;
    if (act === 'tab') { tab = id; el.scrollTop = 0; render(true); return; }
    if (act === 'load') {
      const res = ctx.store.dispatch('refillSeed', { seedId: id });
      if (!res.ok) { ctx.toast(res.error === 'feeder_full' ? 'The feeder is already full' : 'Could not load it'); return; }
      ctx.toast(`${ITEM_BY_ID[id]?.name || 'Seed'} in the feeder!`);
      render(true); return;
    }
    if (act === 'placeitem') {
      const res = ctx.store.dispatch('placeItem', { itemId: id });
      if (!res.ok) { if (res.error === 'no_free_spot') { ctx.toast('Every porch spot is taken: swap something on the porch'); ctx.go('porch'); } else ctx.toast('Could not set it out'); return; }
      ctx.toast(`${ITEM_BY_ID[id]?.name || 'It'} is out on the porch`);
      render(true); return;
    }
    if (act === 'start') {
      const name = (body.querySelector('#st-name')?.value || '').trim() || body.querySelector('#st-name')?.placeholder || '';
      const res = ctx.store.dispatch('startChannel', { name });
      if (!res.ok) { ctx.toast(res.error === 'no_visitors_yet' ? 'Wait for the first bird to land' : 'Could not start the channel'); return; }
      ctx.toast(`"${res.name}" is live!`);
      render(true); return;
    }
    if (act === 'rename') {
      const cur = ctx.store.get().channel.name;
      const head = body.querySelector('.st-chead .grow');
      head.innerHTML = `<input class="st-input" id="st-rename" maxlength="28" value="${esc(cur)}"><div class="row"><button class="btn small" data-act="saveName">Save</button><button class="btn small secondary" data-act="cancelName">Cancel</button></div>`;
      head.querySelector('input').focus();
      editing = true; // keep the editor open until saved or cancelled
      return;
    }
    if (act === 'saveName') {
      const res = ctx.store.dispatch('renameChannel', { name: body.querySelector('#st-rename').value });
      if (!res.ok) ctx.toast('That name will not fit on the sign');
      render(true); return;
    }
    if (act === 'cancelName') { render(true); return; }
    if (act === 'claim') {
      const res = ctx.store.dispatch('claimChannel');
      if (!res.ok) { ctx.toast('Nothing in the jar yet'); return; }
      burst(b, res.coins, `+${res.coins}`);
      render(false); return;
    }
    if (act === 'accept') {
      const res = ctx.store.dispatch('acceptGrant', { grantId: id });
      if (!res.ok) { ctx.toast(res.error === 'too_many_grants' ? 'Two grants on the go already' : 'That offer has gone'); render(true); return; }
      ctx.toast('Signed and posted back!');
      render(true); return;
    }
    if (act === 'abandon') {
      if (confirmAbandon !== id) { confirmAbandon = id; render(true); const w = body.querySelector(`[data-act="abandon"][data-id="${id}"]`); if (w) w.textContent = 'tap again to withdraw'; return; }
      confirmAbandon = null;
      ctx.store.dispatch('abandonGrant', { grantId: id });
      render(true); return;
    }
    if (act === 'claimgrant') {
      const g = ctx.store.get().grants.active.find(x => x.id === id);
      const res = ctx.store.dispatch('claimGrant', { grantId: id });
      if (!res.ok) { ctx.toast('Not finished yet'); return; }
      funded.push({ grant: g, reward: res.reward, until: ctx.now() + 3500 });
      render(true);
      body.querySelector('.st-letter.funded')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      setTimeout(() => { if (body.isConnected) render(true); }, 3600);
      return;
    }
  });
  render(true);
  const unsub = ctx.store.subscribe(() => render(false));
  return () => { unsub(); };
}

function burst(btn, coins, label) {
  const r = btn.getBoundingClientRect();
  const root = document.getElementById('app') || document.body;
  const box = root.getBoundingClientRect();
  const n = Math.min(10, 3 + Math.floor(Math.sqrt(coins)));
  for (let i = 0; i < n; i++) {
    const c = h(`<span class="st-coin">${ICONS.coin}</span>`);
    c.style.left = `${r.left - box.left + r.width / 2 - 12}px`;
    c.style.top = `${r.top - box.top}px`;
    c.style.setProperty('--dx', `${(Math.random() * 2 - 1) * 90}px`);
    c.style.setProperty('--dy', `${-60 - Math.random() * 90}px`);
    c.style.animationDelay = `${i * 40}ms`;
    root.appendChild(c);
    setTimeout(() => c.remove(), 1400);
  }
  if (label) {
    const t = h(`<span class="st-plus">${esc(label)}</span>`);
    t.style.left = `${r.left - box.left + r.width / 2}px`;
    t.style.top = `${r.top - box.top - 10}px`;
    root.appendChild(t);
    setTimeout(() => t.remove(), 1600);
  }
}
