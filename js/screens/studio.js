// Studio screen: the feeder-cam livestream channel, science grants and camera gear. Owned by the shop part.
import * as E from '../engine.js';
import { ITEM_BY_ID } from '../data/items.js';
import { BIRD_BY_ID, REGIONS } from '../data/birds.js';
import { itemSVG } from '../art/items.js';
import { birdSVG } from '../art/bird.js';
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
    <p>Point a camera at the feeder and let the internet watch. Every bird that lands brings new subscribers, subscribers pay a trickle of coins, and the birds never ask for a cut.</p>
    ${info.canStart ? `
      <label class="label" for="st-name">Call it…</label>
      <input id="st-name" class="st-input" maxlength="28" autocomplete="off" placeholder="${esc(ideas[0])}" value="">
      <div class="st-ideas">${ideas.map(i => `<button class="st-idea" data-idea="${esc(i)}">${esc(i)}</button>`).join('')}</div>
      <button class="btn berry st-golive" data-act="start">${icon('studio')} Go live</button>`
    : `<p class="note">Wait for your first visitor: a feeder cam with no birds is just a feeder.</p>`}
  </section>`;
}

function liveTVHTML(state, now, info) {
  const vis = state.visitors.slice(0, 4);
  const birds = vis.map((v, i) => {
    const pose = E.visitorPose(v, now);
    return `<span class="st-tvbird" style="--x:${12 + i * 22 + hash01(v.id) * 6}%;--r:${(hash01(v.id + 'r') * 10 - 5).toFixed(1)}deg">${birdSVG(v.speciesId, { pose: pose === 'fly' ? 'perch' : pose, size: 64, flip: hash01(v.id + 'f') > 0.5 })}</span>`;
  }).join('');
  const watching = info.live ? Math.max(1, Math.round(Math.sqrt(info.subscribers) * 1.4 + hash01(String(Math.floor(now / 60000))) * 3)) : 0;
  return `<div class="st-tv">
    <div class="st-tvscreen ${info.live ? 'on' : 'off'}">
      <span class="st-tvsun"></span>
      <span class="st-tvrail"></span>
      ${birds || '<span class="st-tvempty">waiting for birds…</span>'}
      <span class="st-onair ${info.live ? 'live' : ''}"><i></i>${info.live ? 'LIVE' : 'off air'}</span>
      ${info.live ? `<span class="st-watch">${icon('eye')}<b data-t="watch">${watching}</b> watching</span>` : ''}
    </div>
  </div>`;
}

function channelHTML(state, now) {
  const info = E.channelInfo(state, now);
  if (!info.started) return startHTML(state, info);
  const T = E.TUNING;
  const prevSubs = info.milestonesReached ? T.milestones[info.milestonesReached - 1].subs : 0;
  const nm = info.nextMilestone;
  const mPct = nm ? Math.max(0, Math.min(1, (info.subscribers - prevSubs) / (nm.subs - prevSubs))) : 1;
  const gear = STREAM_GEAR.map(id => {
    const it = ITEM_BY_ID[id]; const own = !!state.owned[id];
    return `<button class="st-gear ${own ? 'own' : ''}" data-go="shop" data-cat="camera">
      <span class="sticker">${itemSVG(id, { size: 44 })}</span>
      <span class="st-gname">${esc(it.name)}</span>
      <span class="st-gfx">+${Math.round(it.stream * 100)}%</span>
      ${own ? '<span class="st-gown">hooked up</span>' : `<span class="st-gown no">${icon('lock')}</span>`}
    </button>`;
  }).join('');
  const notes = chatNotes(state, now);
  const ms = T.milestones.map((m, i) => `<span class="st-ms ${i < info.milestonesReached ? 'got' : i === info.milestonesReached ? 'next' : ''}" title="${m.subs} subscribers">${subsLabel(m.subs)}</span>`).join('');
  return `
  <section class="st-channel paper">
    <i class="tape blue"></i>
    ${liveTVHTML(state, now, info)}
    <div class="st-chead">
      <span class="st-avatar sticker">${birdSVG(state.homeList[0], { size: 52, pose: 'sing' })}</span>
      <div class="grow">
        <h2 class="st-cname">${esc(info.name)}</h2>
        <div class="st-csub"><b data-t="subs">${fmtNum(info.subscribers)}</b> subscribers · <span data-t="rate">${info.ratePerHour.toFixed(1)}</span> ${icon('coin')}/hour</div>
      </div>
      <button class="st-rename" data-act="rename" aria-label="Rename channel">✎</button>
    </div>
    <div class="st-stats">
      <span><b data-t="footage">${info.footageHours.toFixed(1)}</b> h footage</span>
      <span>gear ×${info.gearMult.toFixed(1)}</span>
      <span><b data-t="earned">${fmtNum(info.earned)}</b> earned</span>
    </div>
  </section>

  <section class="st-tipjar paper kraft tilt-r">
    <div class="row">
      <div class="grow">
        <div class="label">Ad money waiting</div>
        <div class="st-pending">${icon('coin')}<b data-t="unclaimed">${fmtNum(info.unclaimed)}</b><span class="note">/ ${fmtNum(info.cap)} max</span></div>
        <div class="st-bar"><i data-t="jar" style="width:${(Math.min(1, info.unclaimed / Math.max(1, info.cap)) * 100).toFixed(1)}%"></i></div>
        <div class="note" data-t="jarnote">${info.full ? 'The jar is full: claim it before it stops filling!' : 'Fills while you are away, up to 8 hours of it.'}</div>
      </div>
    </div>
    <button class="btn sun st-claim" data-act="claim" ${info.unclaimed >= 1 ? '' : 'disabled'}>Claim</button>
  </section>

  <section class="st-milestones paper lined">
    <i class="tape corner-l"></i>
    <div class="label">${nm ? `Next milestone: ${fmtNum(nm.subs)} subscribers` : 'Every milestone reached!'}</div>
    ${nm ? `<div class="st-bar mile"><i data-t="mile" style="width:${(mPct * 100).toFixed(1)}%"></i></div>
    <div class="row st-mrow"><span class="note"><span data-t="subs2">${fmtNum(info.subscribers)}</span> / ${fmtNum(nm.subs)}</span><span class="grow"></span><span class="note">pays</span>${rewardHTML(nm)}</div>` : ''}
    <div class="st-mslist">${ms}</div>
  </section>

  <section class="st-chat paper">
    <i class="tape mint"></i>
    <div class="label">Live chat</div>
    <ul class="st-notes">${notes.map((n, i) => `<li class="st-note" style="--r:${(hash01(n.who + i) * 3 - 1.5).toFixed(1)}deg">
      ${n.speciesId ? `<span class="st-nbird">${birdSVG(n.speciesId, { size: 30 })}</span>` : ''}
      <span class="grow"><b>${esc(n.who)}</b> ${esc(n.text)}</span><small>${n.live ? 'live' : ago(now - n.at)}</small></li>`).join('')}</ul>
  </section>

  <section class="st-gearbox paper tilt-l">
    <i class="tape"></i>
    <div class="label">Stream gear</div>
    <p class="note">Each piece brings more subscribers per bird.</p>
    <div class="st-gears">${gear}</div>
  </section>
  ${cameraHTML(state)}`;
}

function cameraHTML(state) {
  const body = Math.max(...['phone_cam', 'point_shoot'].filter(id => state.owned[id]).map(id => ITEM_BY_ID[id].photo.body), 1.6);
  const lens = state.owned.zoom_lens ? ITEM_BY_ID.zoom_lens.photo.lens : 0;
  const steady = state.owned.tripod ? ITEM_BY_ID.tripod.photo.steady : 0;
  const base = body + lens + steady;
  const best = Math.max(1, Math.min(5, Math.round(base + 0.6 + 1.6)));
  const usual = Math.max(1, Math.min(5, Math.round(base + 0.1 + 0.8)));
  const stars = n => `<span class="st-stars">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}">${ICONS.star}</i>`).join('')}</span>`;
  return `<section class="st-camera paper lined tilt-r">
    <i class="tape pink"></i>
    <div class="label">${icon('camera')} Camera bag</div>
    <div class="st-camrow"><span>usually</span>${stars(usual)}</div>
    <div class="st-camrow"><span>best shot</span>${stars(best)}</div>
    <div class="st-camgear">${PHOTO_GEAR.map(id => `<button class="st-cg ${state.owned[id] ? 'own' : ''}" data-go="shop" data-cat="camera" title="${esc(ITEM_BY_ID[id].name)}"><span class="sticker">${itemSVG(id, { size: 40 })}</span><small>${esc(ITEM_BY_ID[id].name)}</small></button>`).join('')}</div>
    <p class="note">${state.owned.zoom_lens ? 'The zoom lens keeps shy birds calm.' : 'A zoom lens would stop shy birds bolting.'} ${state.owned.trail_cam ? 'The trail cam snaps birds while I am away.' : ''}</p>
  </section>`;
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
  let body = `<p class="st-gtext">${esc(d.text)}</p>`;
  if (g.type === 'photo_group' && kind === 'active' && g.species?.length) body += `<div class="st-gspecies">${g.species.map(id => `<span class="sticker" title="${esc(birdName(id))}">${birdSVG(id, { size: 34 })}</span>`).join('')}</div>`;
  if (g.type === 'log_visits' && g.params?.speciesId) body = `<div class="row st-gbirdrow"><span class="sticker">${birdSVG(g.params.speciesId, { size: 48 })}</span><p class="st-gtext grow">${esc(d.text)}</p></div>`;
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
    <h3 class="st-gtitle">Re: ${esc(d.title)}</h3>
    ${body}
    <div class="st-greward"><span class="note">award</span>${rewardHTML(g.reward)}</div>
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
  parts.push(`<div class="st-ghead paper kraft tilt-l"><h2>Science grants</h2><p>Researchers pay for good porch data. Accept up to two at once; each gives you four days.</p>
    <div class="st-gstats"><span><b>${gr.completed}</b> funded</span><span><b>${gr.active.length}</b>/${E.TUNING.grantActiveMax} on the go</span></div></div>`);
  for (const f of funded) parts.push(grantHTML(state, f.grant, now, 'funded', f.reward));
  for (const g of done) parts.push(grantHTML(state, g, now, 'active'));
  for (const g of going) parts.push(grantHTML(state, g, now, 'active'));
  if (gr.offers.length) parts.push(`<div class="label st-sect">In the post</div>`);
  for (const g of gr.offers) parts.push(grantHTML(state, g, now, 'offer'));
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
    else if (tab === 'channel') base.push(Math.floor(c.subscribers), s.visitors.map(v => v.id).join(','));
    if (tab === 'grants') base.push(s.grants.offers.map(g => g.id).join(','), s.grants.active.map(g => `${g.id}:${g.done}:${(g.species || []).length}`).join(','), s.grants.completed);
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
      set('jarnote', info.full ? 'The jar is full: claim it before it stops filling!' : 'Fills while you are away, up to 8 hours of it.');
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
    if (go) { ctx.go(go.dataset.go, go.dataset.cat ? { category: go.dataset.cat } : {}); return; }
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act, id = b.dataset.id;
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
      burst(b, res.coins);
      ctx.toast(`+${res.coins} coins from the channel`);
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
      ctx.toast('Grant funded!');
      render(true);
      setTimeout(() => { if (body.isConnected) render(true); }, 3600);
      return;
    }
  });
  render(true);
  const unsub = ctx.store.subscribe(() => render(false));
  return () => { unsub(); };
}

function burst(btn, coins) {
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
}
