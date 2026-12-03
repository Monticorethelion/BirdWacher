// Studio screen: the feeder-cam livestream channel, science grants and camera gear. Owned by the shop part.
import * as E from '../engine.js';
import { ITEM_BY_ID, ITEMS, STAGE_BY_ID, TREAT_BY_ID, STREAM_TREATS } from '../data/items.js';
import { BIRD_BY_ID, REGIONS } from '../data/birds.js';
import { itemSVG, seedPileSVG, treatSVG } from '../art/items.js';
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
  const recap = state.channel && state.channel.recap && !state.channel.recap.seen ? 1 : 0;
  const n = done + recap;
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

// ---------- channel page ----------
function startHTML(state, info) {
  const short = regionShort(state);
  const ideas = [`${short} Feeder Cam`, 'Crumbs & Chirps', 'The Morning Perch', 'Live from my Porch'];
  return `<section class="st-start paper lined tilt-l">
    <i class="tape pink"></i>
    <h2>Start a feeder livestream</h2>
    <p>Set out a little stage of seed piles in front of the camera, go live, and the show runs for as long as the seed lasts (even while I'm away). Different seed brings different guests; every guest brings fans and tips, and rare ones make the clip of the day.</p>
    ${info.canStart ? `
      <label class="label" for="st-name">Call it…</label>
      <input id="st-name" class="st-input" maxlength="28" autocomplete="off" placeholder="${esc(ideas[0])}" value="">
      <div class="st-ideas">${ideas.map(i => `<button class="st-idea" data-idea="${esc(i)}">${esc(i)}</button>`).join('')}</div>
      <button class="btn berry st-golive" data-act="start">${icon('studio')} Open the channel</button>`
    : `<p class="note">Wait for your first visitor: a feeder cam with no birds is just a feeder.</p>`}
  </section>`;
}

// ---------- the feeder livestream: setup, live view, recap ----------
// Words: one "scoop" is one unit of seed (pantry, sacks, feeder). On the stage a dish holds 1-3 "heaps";
// a heap is stage.scoop scoops (10 on the tray, more on the bigger stages).
const FOOD_WORD = { mixed_seed: 'mixed seed', sunflower: 'sunflower', nyjer: 'nyjer', suet_cake: 'suet', nectar: 'nectar', orange_halves: 'oranges', mealworms: 'mealworms' };
const MOOD_LINE = {
  cozy: ['cozy little spread today', 'mixed seed and a cup of tea, perfect', 'the classics never miss', 'this is my comfort stream'],
  cheery: ['sunflower day!! best day', 'listen to that cracking, so satisfying', 'the black seeds look like little gems on camera', 'shell confetti everywhere lol'],
  calm: ['this is better than meditation', 'so peaceful. putting this on the big screen', 'nyjer days are my favourite days', 'my blood pressure just dropped 10 points'],
  steady: ['the suet crew is here to work', 'woodpecker energy only', 'someone is going to hang upside down, i can feel it', 'suet: the protein bar of the bird world'],
  gasp: ['watching for hummingbirds like a hawk', 'if a hummingbird shows up i am screaming', 'the red dish looks so pretty', 'sugar water season!!'],
  bright: ['the oranges pop so much on camera', 'citrus cam!!', 'smells like summer through the screen', 'orange slices are such a vibe'],
  hype: ['MEALWORM MAYHEM', 'chat is going feral for the worms', 'this is the good stuff, bring everyone', 'worm count update: dropping fast'],
};
const IDLE_LINE = ['the light on the stage is gorgeous right now', 'anyone else leave this on while they work?', 'hi from my lunch break', 'the little seed piles are so neat',
  'first time here, this is lovely', 'is that a squirrel tail in the corner lol', 'saving this channel forever', 'hello from the night shift', 'my cat is watching this with me',
  'the dish arrangement is so satisfying', 'can we get a name for the regulars', 'i can hear a car going past lol', 'this is my screensaver now', 'the wind in the leaves, so relaxing'];
const EMPTY_LINE = ['where is everyone, come back birds', 'quiet stage... the calm before the flock', 'staring at seed. i am at peace', 'they always come back, be patient chat'];
let sel = { kind: 'seed', id: 'mixed_seed' };   // what a tap on a stage spot puts there
let chat = { id: null, seen: 0, recent: [], nextIdle: 0, mood: null, layoutAt: 0 };
let lastFc = null;          // the forecast numbers before the last change: a readout that moved gets a green/red wiggle
let justUnlocked = null;    // a stage that was just set up: a stamp on the setup card instead of a toast over the grid
let confirmLive = false;    // the go-live button was tapped on a risky layout: show the "go live anyway?" card
let onAirUntil = 0;         // just went live: an "on air" stamp on the screen (no toast over the chat)

const stageOf = state => STAGE_BY_ID[state.channel.stage] || STAGE_BY_ID.tray;
const cellArt = (cell, fill, size) => (cell.treatId ? treatSVG(cell.treatId, { fill, size }) : seedPileSVG(cell.seedId, { fill, size }));
const cellName = cell => (cell.treatId ? TREAT_BY_ID[cell.treatId].name : ITEM_BY_ID[cell.seedId]?.name || 'seed');
const keyName = key => (!key ? 'seed' : key.startsWith('t:') ? TREAT_BY_ID[key.slice(2)]?.name.toLowerCase() || 'treat' : FOOD_WORD[key] || 'seed');
const bucket = p => Math.ceil(Math.max(0, Math.min(1, p)) * 8) / 8;
const plural = name => (/(ch|sh|s|x)$/.test(name) ? name + 'es' : name + 's');
function hoursText(ms) {
  if (!(ms > 0)) return 'a moment';
  const m = Math.round(ms / 60000);
  if (m < 60) return `${Math.max(1, m)} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return r >= 10 ? `${h} h ${r} min` : `${h} h`;
}
/** Compact hours for the tight readouts: "3h 50m", "45m". */
function hoursShort(ms) {
  const m = Math.max(1, Math.round((ms || 0) / 60000));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60), r = m % 60;
  return r >= 5 ? `${h}h ${r}m` : `${h}h`;
}
function clipCaption(clip) {
  if (!clip) return '';
  const b = birdName(clip.speciesId);
  if (clip.kind === 'first') return `First time on camera: the ${b}!`;
  if (clip.kind === 'rare') return `A ${b} on the stage! Chat lost it.`;
  if (clip.kind === 'squabble') return `${b} vs ${birdName(clip.other)}: the great standoff`;
  if (clip.kind === 'crowd') return `Full house: ${clip.count || 'so many'} birds at once`;
  if (clip.kind === 'flock') return `A flock of ${clip.count || 'several'} ${plural(b)} drops in`;
  return 'A lovely moment';
}

function channelHeadHTML(state, info) {
  return `<section class="st-channel paper">
    <i class="tape blue"></i>
    <div class="st-chead">
      <span class="st-avatar sticker">${birdSVG(state.homeList[0], { size: 52, pose: 'sing', props: false })}</span>
      <div class="grow">
        <h2 class="st-cname">${esc(info.name)}</h2>
        <div class="st-csub"><b data-t="subs">${fmtNum(info.subscribers)}</b> fans · ${info.streams} stream${info.streams === 1 ? '' : 's'}${info.live ? ' · <b class="st-livetag">on air</b>' : ''}</div>
      </div>
      <button class="st-rename" data-act="rename" aria-label="Rename channel">✎</button>
    </div>
    <div class="st-jarrow">
      <span class="st-jar">${icon('coin')}<b data-t="unclaimed">${fmtNum(info.unclaimed)}</b><span class="note">in the tip jar</span></span>
      <button class="btn sun small st-claim" data-act="claim" ${info.unclaimed >= 1 ? '' : 'disabled'}>Tip it out</button>
    </div>
  </section>`;
}

const END_WORD = { stopped: 'wrapped early', tired: 'the light went', quiet: 'the viewers drifted off', eaten: 'every crumb eaten', scraps: 'only scraps left' };
function recapHTML(state, r) {
  const st = STAGE_BY_ID[r.stage];
  const guests = Object.entries(r.guests).sort((a, b) => b[1] - a[1]);
  const f = E.streamForecast(state);
  const again = f.reason ? '' : f.ready ? 'Set up again (same layout)' : `Set up again · buy food ${fmtNum(f.buyPrice.coins)}`;
  const short = f.reason || f.ready ? [] : Object.entries(f.missing).map(([id, n]) => `${n} scoops of ${FOOD_WORD[id]}`).concat(Object.entries(f.missingTreats).map(([id, n]) => `${n > 1 ? n + ' ' : 'a '}${TREAT_BY_ID[id].name.toLowerCase()}${n > 1 ? 's' : ''}`));
  const can = !f.reason && (f.ready || E.canAfford(state, f.buyPrice));
  const clip = r.bestClip;
  const back = [...Object.entries(r.returned || {}).map(([id, n]) => `${n} scoops of ${esc(FOOD_WORD[id] || id)}`),
    ...Object.entries(r.treatsBack || {}).map(([id, n]) => `${n > 1 ? n + ' ' : 'the '}${esc(TREAT_BY_ID[id]?.name.toLowerCase() || id)}${n > 1 ? 's' : ''} (barely touched)`)];
  return `<section class="st-recap paper lined tilt-r">
    <i class="tape pink"></i>
    <span class="stamp st-wrap">that's a wrap</span>
    <h3 class="st-rtitle">Stream recap</h3>
    <p class="note st-rsub">${esc(st.name)} · ${hoursText(r.durationMs)} on air · ${END_WORD[r.reason] || END_WORD.eaten}</p>
    <div class="st-rstats">
      <span><b>${fmtNum(r.peak)}</b><small>peak viewers</small></span>
      <span><b>${fmtNum(r.guestCount)}</b><small>guests · ${r.species} kind${r.species === 1 ? '' : 's'}</small></span>
      <span><b>+${fmtNum(Math.round(r.subs))}</b><small>fans</small></span>
    </div>
    ${clip ? `<div class="st-clipday"><figure class="polaroid st-clippic"><span class="st-clipbird">${birdSVG(clip.speciesId, { size: 84, pose: clip.kind === 'squabble' ? 'fluff' : 'sing' })}</span>${clip.other ? `<span class="st-clipbird two">${birdSVG(clip.other, { size: 60, pose: 'fluff', flip: true })}</span>` : ''}<figcaption>clip of the day</figcaption></figure>
      <p class="st-clipcap">${esc(clipCaption(clip))}</p></div>` : ''}
    <div class="st-rguests">${guests.slice(0, 10).map(([id, n]) => `<span class="st-rg" title="${esc(birdName(id))}">${birdSVG(id, { size: 38 })}<i>x${n}</i></span>`).join('')}${guests.length > 10 ? `<span class="st-hmore">+${guests.length - 10}</span>` : ''}</div>
    ${recapMoneyHTML(r)}
    ${back.length ? `<p class="note">Back in the pantry: ${back.join(', ')}.</p>` : ''}
    <div class="st-rbtns">
      <button class="btn berry" data-act="again" ${can ? '' : 'disabled'}>${icon('studio')} ${again || 'Set up again'}</button>
      <button class="btn secondary" data-act="relayout">Change the layout</button>
    </div>
    ${short.length ? `<p class="note center st-againnote">${can ? `The pantry is short of ${esc(shortWords(f).list)}: going again buys ${short.length > 1 ? 'them' : 'it'} for ${fmtNum(f.buyPrice.coins)} coins.${buyNote(f)}` : `Not enough coins for ${esc(shortWords(f).list)}: change the layout or use what is in the pantry.`}</p>` : ''}
  </section>`;
}

/** The recap's money: every source of takings, the food used up, and what the stream really made. */
function recapMoneyHTML(r) {
  const snack = r.snack || 0, ads = r.ads || 0;
  const tips = Math.max(0, r.coins - snack - ads);
  const rows = [['tips', tips], ['snack fund' + (r.fed ? ` (${fmtNum(r.fed)} scoops eaten)` : ''), snack], ['ad money', ads], ['clip bonus', r.bonus.coins]].filter(([, v]) => v >= 1);
  if (r.snack === undefined) rows.splice(0, rows.length, ['tips & ads', r.coins], ['clip bonus', r.bonus.coins]);
  const used = r.used ?? null;
  const net = used === null ? null : r.total - used;
  return `<div class="st-rmoney">
    ${rows.filter(([, v]) => v >= 1).map(([k, v]) => `<div class="st-rrow"><span>${esc(k)}</span><b>+${fmtNum(v)}</b></div>`).join('')}
    ${r.bonus.feathers ? `<div class="st-rrow"><span>golden feather</span><b>+${rewardHTML({ feathers: r.bonus.feathers })}</b></div>` : ''}
    ${used ? `<div class="st-rrow cost"><span>food used up</span><b>−${fmtNum(used)}</b></div>` : ''}
    <div class="st-rrow total ${net !== null && net < 0 ? 'neg' : ''}"><span>${used ? 'profit' : 'into the tip jar'}</span><b>${icon('coin')}${net !== null && used ? signed(net) : fmtNum(r.total)}</b></div>
  </div>`;
}
function stageChipsHTML(state) {
  return `<div class="st-stages" role="list">${E.stageOptions(state).map(o => {
    const st = o.stage;
    if (o.unlocked) return `<button class="st-stage ${o.selected ? 'on' : ''}" data-act="stage" data-id="${st.id}" role="listitem"><b>${esc(st.name)}</b><small>${st.cols}×${st.rows}</small></button>`;
    return `<button class="st-stage locked ${o.canUnlock ? 'ready' : ''}" data-act="unlockstage" data-id="${st.id}" role="listitem"><b>${icon('lock')} ${esc(st.name)}</b><small>${o.reason === 'needs_subscribers' ? `${fmtNum(st.subs)} fans` : rewardHTML(st.price)}</small></button>`;
  }).join('')}</div>`;
}
function boardHTML(state, f) {
  const st = stageOf(state);
  const cells = state.channel.layout;
  const idle = new Set(f ? f.idleFoods : []);
  return `<div class="st-board" style="--cols:${st.cols}" data-stage="${st.id}">${cells.map((c, i) => {
    const star = st.centre.includes(i);
    const key = c ? (c.treatId ? 't:' + c.treatId : c.seedId) : null;
    const dots = c && c.seedId ? `<span class="st-scoops" aria-hidden="true">${[1, 2, 3].map(k => `<i class="${k <= c.scoops ? 'on' : ''}"></i>`).join('')}</span>` : '';
    return `<button class="st-spot ${c ? 'full' : 'empty'} ${star ? 'star' : ''} ${key && idle.has(key) ? 'idle' : ''}" data-spot="${i}" aria-label="spot ${i + 1}: ${c ? esc(cellName(c)) + (c.scoops ? `, ${c.scoops} heap${c.scoops > 1 ? 's' : ''}` : '') : 'empty'}">
      ${star ? '<span class="st-star" aria-hidden="true">★</span>' : ''}
      ${c ? `<span class="st-pile">${cellArt(c, c.treatId ? 1 : 0.35 + 0.22 * c.scoops, 64)}</span>${dots}` : '<span class="st-plus1">+</span>'}
      ${key && idle.has(key) ? '<span class="st-idle" aria-hidden="true">?</span>' : ''}
    </button>`;
  }).join('')}</div>`;
}
function paletteHTML(state, forecast) {
  const seeds = ITEMS.filter(i => i.category === 'seed');
  const used = forecast.units;
  const chip = (kind, id, art, name, stockText, warn, title) => `<button class="st-chip ${sel.kind === kind && sel.id === id ? 'on' : ''} ${warn ? 'short' : ''}" data-act="pick" data-kind="${kind}" data-id="${id}"${title ? ` title="${esc(title)}"` : ''}>
      <span class="st-chipart">${art}</span><span class="st-chipname">${esc(name)}</span><small>${stockText}</small></button>`;
  // the stock line always starts from what the pantry holds (the same number as the pantry card): "72 of 440" = 72 out on the stage
  const parts = seeds.map(it => {
    if (it.free) return chip('seed', it.id, seedPileSVG(it.id, { size: 40 }), 'Mixed', 'free');
    const have = state.pantry[it.id] || 0, need = used[it.id] || 0;
    return chip('seed', it.id, seedPileSVG(it.id, { size: 40, fill: have ? 1 : 0.15 }), FOOD_WORD[it.id],
      need ? (need > have ? `short ${need - have}` : `${fmtNum(need)} of ${fmtNum(have)}`) : `${fmtNum(have)} in stock`, need > have,
      need ? `${need} scoops on the stage, ${have} in the pantry` : '');
  });
  for (const t of STREAM_TREATS) {
    const have = state.treats[t.id] || 0, need = forecast.treats[t.id] || 0;
    parts.push(chip('treat', t.id, treatSVG(t.id, { size: 40 }), t.name, need ? (need > have ? `buy · ${t.price.coins}c` : `${need} of ${have}`) : `${have} on shelf`, need > have));
  }
  parts.push(`<button class="st-chip erase ${sel.kind === 'erase' ? 'on' : ''}" data-act="pick" data-kind="erase" data-id="erase"><span class="st-chipart st-eraser">✕</span><span class="st-chipname">Clear</span><small>take back</small></button>`);
  return `<div class="st-palette" role="toolbar" aria-label="Foods">${parts.join('')}</div>`;
}
/** One short line under the foods: what a tap does, and who the picked food is for. */
function hintHTML(state) {
  if (sel.kind === 'erase') return '<span class="st-food">Tap a dish to clear it. Seed goes back to the pantry.</span>';
  const p = foodProfile(state, sel.kind, sel.id);
  const who = p.eaters.length ? `${p.eaters.slice(0, 2).map(b => esc(b.name.split(' ').pop().toLowerCase())).join(', ')}${p.eaters.length > 2 ? ` +${p.eaters.length - 2}` : ''}` : '<b class="st-warnword">nobody here eats it yet</b>';
  const tags = SHOW_WORD(p.show).slice(0, 2);
  const tap = sel.kind === 'treat' ? 'tap a dish' : 'tap a dish, again to heap it';
  return `<span class="st-food"><b>${esc(p.treat ? p.name : FOOD_WORD[sel.id] || p.name)}</b> for ${who}${tags.length ? ` · <i>${tags.join(', ')}</i>` : ''}</span><span class="st-howtap">${tap}</span>`;
}
const fmtRate = v => (v < 10 ? v.toFixed(1) : String(Math.round(v)));
const signed = v => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${fmtNum(Math.abs(Math.round(v)))}`;
const cents = v => (v >= 1 ? v.toFixed(2).replace(/0$/, '') : v.toFixed(2).replace(/^0/, ''));
/** What one food does on the stream: price a scoop, the snack fund it earns a scoop eaten, who at home eats it. */
function foodProfile(state, kind, id) {
  const listed = state.homeList.filter(b => !state.hidden[b]).map(b => BIRD_BY_ID[b]).filter(Boolean);
  if (kind === 'treat') {
    const t = TREAT_BY_ID[id];
    return { name: t.name, cost: t.price.coins / t.units, pay: t.show.pay, mood: t.show.mood, eaters: listed.filter(b => b.diet.some(d => t.eats.includes(d))), treat: true, show: t.show };
  }
  const it = ITEM_BY_ID[id];
  return { name: it.name, cost: it.free ? 0 : (it.price.coins || 0) / it.bagUnits, pay: it.show.pay, mood: it.show.mood, eaters: listed.filter(b => b.diet.includes(id)), treat: false, show: it.show };
}
const SHOW_WORD = s => [s.hype >= 1.3 ? 'more fans' : '', s.tips >= 1.3 ? 'big tips' : '', s.clip >= 1.5 ? 'clips' : '', s.bite <= 0.6 ? 'lasts long' : s.bite >= 1.3 ? 'eaten fast' : ''].filter(Boolean);
/** The headline numbers; a readout that changes after a tap gives a little green/red wiggle (no extra numbers). */
function fcNums(f) { return { lasts: f.estMs, birds: f.perHour, earn: f.net, fans: f.fans, rare: f.rareChance, appeal: f.appeal }; }
const FC_TOL = { lasts: 60000, birds: 0.5, earn: 1, fans: 1, rare: 0.05, appeal: 0.02 };
function flashChanges(root, before, f) {
  if (!before || f.reason) return;
  const now = fcNums(f);
  for (const n of root.querySelectorAll('[data-fk]')) {
    const k = n.dataset.fk, d = now[k] - before[k];
    if (!(Math.abs(d) >= FC_TOL[k])) continue;
    n.classList.remove('up', 'down'); void n.offsetWidth; n.classList.add(d > 0 ? 'up' : 'down');
  }
}
/** Short words for the engine's warnings; the long version waits in the full forecast. */
function warnShort(w) {
  if (w.kind === 'idle') return `Nobody here eats ${keyName(w.food)} yet.`;
  if (w.kind === 'dead') return 'Hardly any birds will come for this.';
  if (w.kind === 'loss') return 'The food costs more than it should bring in.';
  if (w.kind === 'slow') return `The ${keyName(w.food)} will outlast the other dishes.`;
  return w.text;
}
/** The three headline readouts in the food dock, right above the board, so every tap shows its effect. */
function miniHTML(f) {
  if (f.reason === 'empty_layout') return '<span class="st-mnote">Pick a food, then tap a dish.</span>';
  if (f.reason === 'no_guests') return '<span class="st-mwarn">! nobody here eats this</span>';
  return `<span data-fk="lasts"><small>lasts</small>~${hoursShort(f.estMs)}</span><span data-fk="birds"><small>birds</small>${fmtRate(f.perHour)}/h</span><span data-fk="earn" class="${f.net < 0 ? 'st-neg' : ''}"><small>profit</small>${icon('coin')}${signed(f.net)}</span>`;
}
/** The bet in coins: what the stream should bring in, the food it uses up, and the profit, plus the trade-off against free mixed seed. */
function betHTML(f) {
  const e = f.earn;
  const parts = [['tips', e.tips], ['snack fund', e.snack], ['ads', e.ads], ['clip bonus', e.clip]].filter(([, v]) => v >= 1);
  let vs = '';
  if (f.vsMixed) {
    const c = f.vsMixed.coins, fa = f.vsMixed.fans;
    const tag = (d, label) => `<b class="st-vs ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${signed(d)} ${label}</b>`;
    const verdict = c > 2 && fa >= 0 ? 'worth it' : c > 2 ? 'more coins, fewer fans' : fa > 2 && c >= -2 ? 'more fans for free' : fa > 2 ? 'fans for coins' : c < -2 ? 'not worth it' : 'about the same';
    vs = `<p class="st-vsline"><span class="note">vs. free mixed seed:</span> ${tag(c, 'coins')} ${tag(fa, 'fans')} <em class="st-verdict ${c < -2 && fa <= 2 ? 'bad' : c > 2 || fa > 2 ? 'good' : ''}">${verdict}</em></p>`;
  }
  return `<div class="st-bet">
    <span class="st-bcol"><small>brings in</small><b>${icon('coin')}${fmtNum(f.estCoins)}</b></span>
    <span class="st-bop">−</span>
    <span class="st-bcol"><small>food used</small><b>${fmtNum(f.foodCost)}</b></span>
    <span class="st-bop">=</span>
    <span class="st-bcol net ${f.net < 0 ? 'neg' : ''}"><small>profit</small><b>${signed(f.net)}</b></span>
  </div>
  <p class="st-bparts note">${parts.map(([k, v]) => `${esc(k)} ${fmtNum(v)}`).join(' · ')}${f.foodCost ? ' · leftover seed goes back' : ''}</p>
  ${vs}`;
}
/** The foods out on the stage, each with its price and pay per scoop (the details behind the bet). */
function foodsUsedHTML(state, f) {
  const rows = Object.entries(f.units).map(([id, n]) => { const p = foodProfile(state, 'seed', id); return `<li><b>${esc(FOOD_WORD[id])}</b> ${fmtNum(n)} scoops · ${p.cost ? `${cents(p.cost)}c a scoop` : 'free'}, earns ${cents(p.pay)}c a scoop eaten</li>`; })
    .concat(Object.entries(f.treats).map(([id, n]) => { const t = TREAT_BY_ID[id]; return `<li><b>${esc(t.name.toLowerCase())}</b> ×${n} · ${t.price.coins}c each</li>`; }));
  return rows.length ? `<ul class="st-fused">${rows.join('')}</ul>` : '';
}
let fcMore = false;   // the full forecast is open (kept across taps)
function forecastHTML(state, f) {
  if (f.reason === 'empty_layout') return `<div class="st-fc empty"><p class="note">${esc(f.tips[0])}</p></div>`;
  const known = id => !!(state.journal[id]?.seenHome || state.journal[id]?.seenAway || state.channel.guestbook[id]);
  const often = g => (g.perHour >= 6 ? 'lots' : g.perHour >= 1.5 ? 'often' : g.perHour >= 0.3 ? 'sometimes' : g.rarity >= 3 ? 'rare chance' : 'now and then');
  const hearts = Math.max(1, Math.min(5, Math.round((f.appeal - 0.6) / 0.25)));
  const n = f.stage.cols * f.stage.rows;
  const seats = Math.round(f.peakOnStage);
  const rare = f.rareChance >= 0.95 ? `~${fmtRate(f.rareChance)}` : f.rareChance >= 0.3 ? 'maybe 1' : f.rareChance >= 0.05 ? 'a long shot' : 'unlikely';
  if (!f.guests.length) return `<div class="st-fc dead"><p class="st-fwarn dead">! None of my birds eat this. Try mixed seed or sunflower.</p></div>`;
  const shown = f.guests.slice(0, 6);
  // birds I have never met stay a mystery: a silhouette and a question mark, so who turns up is still a surprise
  const guests = shown.map(g => known(g.speciesId)
    ? `<span class="st-fg ${g.rarity >= 3 ? 'rare' : ''}" title="${esc(birdName(g.speciesId))}"><span class="st-fgb">${birdSVG(g.speciesId, { size: 40 })}</span><small>${often(g)}</small></span>`
    : `<span class="st-fg mystery" title="someone new"><span class="st-fgb unknown">${birdSVG(g.speciesId, { size: 40 })}<i class="st-q">?</i></span><small>someone new</small></span>`).join('');
  const warns = f.warnings.slice(0, 2).map(w => `<p class="st-fwarn ${w.kind}">${w.kind === 'loss' ? icon('coin') : '!'} ${esc(warnShort(w))}</p>`).join('');
  return `<div class="st-fc ${f.warnings.some(w => w.kind === 'dead') ? 'dead' : ''}">
    <div class="st-fchead"><span class="label">Who might come</span><span class="note">${f.mood ? `${esc(f.mood)} chat` : ''}</span></div>
    <div class="st-fguests">${guests}${f.guests.length > 6 ? `<span class="st-hmore">+${f.guests.length - 6}</span>` : ''}</div>
    <div class="st-fbig">
      <span data-fk="fans"><small>new fans</small><b>+${fmtNum(Math.round(f.fans))}</b></span>
      <span data-fk="rare"><small>rare guests</small><b>${esc(rare)}</b></span>
      <span data-fk="appeal"><small>viewers</small><b class="st-hearts" aria-label="${hearts} of 5">${'♥'.repeat(hearts)}<i>${'♥'.repeat(5 - hearts)}</i></b></span>
    </div>
    ${warns}
    ${!warns && f.tips.length ? `<p class="st-ftip">${icon('star')} ${esc(f.tips[0])}</p>` : ''}
    <details class="st-fmore" ${fcMore ? 'open' : ''}><summary>The full forecast</summary>
      ${betHTML(f)}
      <div class="st-fnums">
        <span><small>birds an hour</small><b>~${fmtRate(f.perHour)}</b></span>
        <span><small>clip chances</small><b>${esc(f.clipWord)}</b></span>
        <span><small>busy at first</small><b>${seats} of ${n}</b><em>${esc(f.busyWord)}</em></span>
        <span><small>viewer appeal</small><b>${esc(f.appealWord)}</b></span>
      </div>
      ${foodsUsedHTML(state, f)}
      ${f.warnings.map(w => `<p class="st-fwarn long ${w.kind}">${esc(w.text)}</p>`).join('')}
      ${f.tips.slice(warns ? 0 : 1).map(t => `<p class="st-ftip">${icon('star')} ${esc(t)}</p>`).join('')}
    </details>
  </div>`;
}
/** What going live will buy, in plain words: seed comes in paper bags at full price; a treat costs its shop price. */
function shortWords(f) {
  const seeds = Object.entries(f.missing).map(([id, n]) => `${n} scoops of ${FOOD_WORD[id]}`);
  const treats = Object.entries(f.missingTreats).map(([id, n]) => `${n > 1 ? n + ' ' : 'a '}${TREAT_BY_ID[id].name.toLowerCase()}${n > 1 ? 's' : ''}`);
  const all = seeds.concat(treats);
  const list = all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}` : all[0] || '';
  return { list, seeds: seeds.length, treats: treats.length };
}
function buyNote(f) {
  const w = shortWords(f);
  return w.seeds ? ' Loose seed costs more than a sack from the shop.' : '';
}
function goLiveHTML(state, f) {
  if (f.reason) return `<button class="btn berry st-golive" disabled>${icon('studio')} Go live</button>`;
  const can = f.ready || E.canAfford(state, f.buyPrice);
  const risky = f.warnings.filter(w => w.kind === 'dead' || w.kind === 'loss');
  const free = Object.keys(f.units).every(id => ITEM_BY_ID[id].free) && !Object.keys(f.treats).length;
  if (confirmLive && risky.length && can) return `<div class="st-confirm paper">
      <p class="st-ctitle">Go live with this layout?</p>
      ${risky.map(w => `<p class="st-fwarn">${w.kind === 'loss' ? icon('coin') : '!'} ${esc(w.text)}</p>`).join('')}
      <div class="st-cbtns"><button class="btn secondary" data-act="golive-no">Change it</button><button class="btn berry" data-act="golive-yes">${icon('studio')} Go live anyway</button></div>
    </div>`;
  const w = shortWords(f);
  return `<button class="btn berry st-golive ${risky.length ? 'risky' : ''}" data-act="golive" ${risky.length ? 'data-risky="1"' : ''} ${can ? '' : 'disabled'}>${icon('studio')} Go live${f.ready ? '' : ` · buy for ${fmtNum(f.buyPrice.coins)}`}</button>
    <p class="note center st-uses">${f.ready ? `Puts out ${fmtNum(f.totalUnits)} scoops${free ? ' of free mixed seed' : ' from the pantry'}${Object.keys(f.treats).length ? ' and the treats' : ''}. Leftovers come back.` : can ? `Short of ${esc(w.list)}: bought as you go live.${buyNote(f)}` : `Short of ${esc(w.list)} and not enough coins: use what is in the pantry.`}</p>`;
}

function setupHTML(state) {
  const f = E.streamForecast(state);
  const st = stageOf(state);
  const fresh = justUnlocked === st.id;
  return `<section class="st-setup paper ${fresh ? 'fresh' : ''}">
    <i class="tape mint"></i>
    <h3 class="st-mtitle">Set the stage <small>${esc(st.desc)}</small></h3>
    ${stageChipsHTML(state)}
    <div class="st-dock">
      <div data-part="palette">${paletteHTML(state, f)}</div>
      <p class="note st-how" data-part="hint">${hintHTML(state)}</p>
      <div class="st-mini" data-part="mini">${miniHTML(f)}</div>
    </div>
    <div class="st-boardwrap">${fresh ? '<span class="stamp st-newstage">new stage!</span>' : ''}<div data-part="board">${boardHTML(state, f)}</div></div>
    <div class="st-quick"><button class="btn small secondary" data-act="fillall">Fill empty dishes</button><button class="btn small secondary" data-act="clearall">Clear all</button></div>
    <div data-part="forecast">${forecastHTML(state, f)}</div>
    <div data-part="golive">${goLiveHTML(state, f)}</div>
  </section>`;
}
function pantryHTML(state) {
  const p = E.pantryInfo(state);
  const jars = p.stock.map(s => `<span class="st-jarcell ${s.units ? '' : 'none'}" title="${esc(ITEM_BY_ID[s.seedId].name)}">${seedPileSVG(s.seedId, { size: 44, fill: s.units ? Math.min(1, 0.3 + s.units / 500) : 0 })}<b>${fmtNum(s.units)}</b><small>${esc(FOOD_WORD[s.seedId])}</small></span>`).join('');
  const treats = p.treats.map(t => `<span class="st-jarcell ${t.count ? '' : 'none'}">${treatSVG(t.treatId, { size: 40 })}<b>${t.count}</b><small>${esc(TREAT_BY_ID[t.treatId].name)}</small></span>`).join('');
  const pct = Math.min(100, p.used / p.capacity * 100);
  return `<section class="st-pantry paper kraft tilt-l">
    <i class="tape"></i>
    <div class="row"><h3 class="st-mtitle grow">Pantry <small>${esc(p.name)}</small></h3><button class="btn small secondary" data-go="shop" data-cat="seed">Buy seed</button></div>
    <div class="st-pbar"><i style="width:${pct.toFixed(1)}%"></i><span>${fmtNum(p.used)} / ${fmtNum(p.capacity)} scoops</span></div>
    <div class="st-jars">${jars}</div>
    <div class="st-jars treats">${treats}</div>
    ${p.next ? `<div class="st-pnext"><span class="grow"><b>${esc(p.next.name)}</b>: room for ${fmtNum(p.next.capacity)} scoops${p.next.level === 2 ? ' and bulk crates' : ''}</span><button class="btn small ${p.next.affordable ? 'sun' : 'secondary'}" data-act="pantryup" ${p.next.affordable ? '' : 'disabled'}>${rewardHTML(p.next.price)}</button></div>` : '<p class="note">The seed barn: room for everything.</p>'}
  </section>`;
}
function nextStageHTML(state, info) {
  const o = E.stageOptions(state).find(x => !x.unlocked);
  if (!o) return '';
  const st = o.stage;
  const pct = Math.min(1, info.subscribers / Math.max(1, st.subs));
  return `<div class="st-nextstage"><span class="grow"><b>Next stage: ${esc(st.name)}</b> (${st.cols}×${st.rows}${st.centre.length ? ', centrepiece spot' : ''})<br><span class="note">${o.reason === 'needs_subscribers' ? `${fmtNum(info.subscribers)} / ${fmtNum(st.subs)} fans` : `ready! ${o.canUnlock ? '' : 'save up:'}`}</span></span>
    ${o.reason === 'needs_subscribers' ? `<span class="st-ring" style="--p:${(pct * 100).toFixed(0)}"><i>${Math.round(pct * 100)}%</i></span>` : `<button class="btn small ${o.canUnlock ? 'sun' : 'secondary'}" data-act="unlockstage" data-id="${st.id}" ${o.canUnlock ? '' : 'disabled'}>${rewardHTML(st.price)}</button>`}</div>`;
}

// ----- the live view -----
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
function liveHTML(state, now) {
  const si = E.streamInfo(state, now);
  const st = si.stage;
  return `<section class="st-live paper">
    <i class="tape pink"></i>
    <div class="st-tv"><div class="st-tvscreen on st-stagecam" data-cols="${st.cols}" data-rows="${st.rows}">
      <span class="st-tvbg">${tvBackdrop_(state, now)}</span>
      <div class="st-tvboard st-board" style="--cols:${st.cols}">${si.spots.map((s, i) => `<span class="st-tvspot ${s ? '' : 'empty'} ${st.centre.includes(i) ? 'star' : ''}" data-tvspot="${i}"><span class="st-tvpile" data-b=""></span><span class="st-tvbirds"></span></span>`).join('')}</div>
      <span class="st-onair live"><i></i>LIVE</span>
      <span class="st-watch">${icon('eye')}<b data-t="viewers">${si.viewers}</b></span>
      <span class="st-timer" data-t="timer"></span>
      <span class="st-clipflash" data-t="clipflash"></span>
      ${onAirUntil > now ? `<span class="stamp st-onairstamp">on air! · ~${hoursText(si.remainingMs)}</span>` : ''}
    </div></div>
    <div class="st-livestats">
      <span><small>on air</small><b data-t="elapsed"></b></span>
      <span><small>on stage now</small><b data-t="onstage"></b></span>
      <span><small>guests</small><b data-t="guests"></b></span>
      <span><small>kinds</small><b data-t="kinds"></b></span>
      <span><small>new fans</small><b data-t="subsgain"></b></span>
      <span><small>earned so far</small><b>${icon('coin')}<em data-t="tips"></em></b></span>
    </div>
    <div class="st-seedbar"><span class="note">seed left</span><span class="st-sbar"><i data-t="seedbar"></i></span><span class="note" data-t="seedleft"></span></div>
    <p class="note st-wrapnote" data-t="wrap"></p>
    <div class="st-chatbox"><div class="label">Live chat</div><ul class="st-chatlog" aria-live="off"></ul></div>
    <div class="st-bestclip" data-t="bestclip"></div>
    <button class="btn small secondary st-endbtn" data-act="endstream">Wrap up early (leftovers back to the pantry)</button>
  </section>`;
}
// ----- the live chat: reacts to what happens on the stage (engine log), never repeats itself for a while -----
function chatAdd(log, who, text, speciesId, cls = '', ago = '') {
  if (!log || !text) return;
  const li = h(`<li class="st-cl ${cls}">${speciesId ? `<span class="st-nbird">${birdSVG(speciesId, { size: 26 })}</span>` : ''}<span><b>${esc(who)}</b> ${esc(text)}${ago ? ` <i class="st-ago">${esc(ago)}</i>` : ''}</span></li>`);
  log.appendChild(li);
  while (log.children.length > 30) log.firstElementChild.remove();
  log.scrollTop = log.scrollHeight;
}
/** Pick a line from a pool that has not been said recently (deterministic for a given seed). */
function fresh(pool, seed) {
  if (!pool.length) return '';
  const start = Math.floor(hash01(String(seed)) * pool.length);
  for (let k = 0; k < pool.length; k++) {
    const line = pool[(start + k) % pool.length];
    if (!chat.recent.includes(line)) { chat.recent.push(line); if (chat.recent.length > 40) chat.recent.shift(); return line; }
  }
  return '';
}
function guestPool(bird, food, n) {
  const nm = bird.name, many = plural(nm);
  const pool = n >= 2
    ? [`here come ${n} ${many}!!`, `${nm} gang x${n} on the ${food}`, `a whole little flock of ${many}`, `${n} ${many} at once, i can't cope`, `the ${many} brought friends`, `${many} everywhere, love it`]
    : [`${nm} on the ${food}!! hi friend`, `look at that little ${nm} go`, `"${bird.call}" turn the volume UP`, `${nm} going straight for the ${food}`, `welcome back ${nm}`, `the ${nm} picked the ${food}, respect`, `${nm} spotted, chat behave`];
  if (bird.rarity >= 3) pool.push(`WAIT. a ${nm}?? clipping this`, `chat be quiet the ${nm} is shy`, `I have waited WEEKS for a ${nm}`, `rare guest alert: ${nm}`);
  if (food === 'mealworms') pool.push(`the ${nm} found the worms, chaos incoming`, `worm acquired by ${nm}`);
  if (food === 'nyjer') pool.push(`tiny ${nm} nibbles. so calm`, `${nm} on the nyjer, peak finch hours`);
  if (food === 'nectar') pool.push(`sipping!! the ${nm} is SIPPING`);
  if (food === 'oranges') pool.push(`${nm} with orange on its face lol`);
  if (food === 'suet') pool.push(`${nm} chiselling the suet like a sculptor`);
  return pool;
}
function hopPool(bird, food) {
  const nm = bird.name;
  return [`the ${nm} is dish-hopping lol`, `${nm} moved over to the ${food}, good choice`, `${nm} doing a buffet lap`, `the ${nm} said "and now dessert"`, `${nm} checking every dish like a food critic`];
}
function clipLine(clip, seed) {
  const b = birdName(clip.speciesId);
  if (clip.kind === 'squabble') return fresh([`FIGHT FIGHT FIGHT (politely). ${b} vs ${birdName(clip.other)}`, `the ${b} said MINE. clipped.`, `${b} and ${birdName(clip.other)} squaring up over a seed`], seed);
  if (clip.kind === 'rare') return fresh([`CLIP IT. ${b} on stream!!`, `screenshotting the ${b} for my mum`, `a ${b}!!! I'm shaking`], seed);
  if (clip.kind === 'crowd') return fresh([`full house!! every dish taken`, `${clip.count || 'so many'} birds on stage, new record?`], seed);
  if (clip.kind === 'flock') return fresh([`FLOCK INCOMING. ${clip.count} ${plural(b)}`, `the ${b} family reunion is here`], seed);
  return fresh([`first time we've seen a ${b} on here!`, `new guest alert: ${b}`, `${b} debut!! welcome`], seed);
}
/** Chat about the stage itself: patches, the centrepiece, dishes running low, how busy it is. */
function layoutLine(si, seed) {
  const pool = [];
  const st = si.stage, live = si.spots.filter(s => s && s.left > 0);
  const keyOf = s => (s.cell.treatId ? 't:' + s.cell.treatId : s.cell.seedId);
  const kinds = new Set(live.map(keyOf));
  if (kinds.size >= 4) pool.push(`${kinds.size} different foods out, this is a proper buffet`, 'the variety on this stage is unreal');
  const centre = si.spots.find(s => s && s.cell.treatId && st.centre.includes(s.index) && s.left > 0);
  if (centre) pool.push(`that ${keyName(keyOf(centre))} centrepiece is so pretty`, `the ${keyName(keyOf(centre))} in the middle is the star of the show`);
  for (const s of live) {
    const nb = si.spots.filter(o => o && o !== s && keyOf(o) === keyOf(s) && Math.abs(o.index - s.index) === 1);
    if (nb.length) { pool.push(`love the ${keyName(keyOf(s))} patch`, `the ${keyName(keyOf(s))} corner is busy today`); break; }
  }
  if (si.wrapAt) pool.push('last dish standing, this was a lovely stream', 'wrapping up soon? thanks for the stream!!', 'only crumbs left, see you next stream');
  const low = live.find(s => s.pct < 0.2);
  if (low) pool.push(`the ${keyName(keyOf(low))} is nearly gone`, `someone top up the ${keyName(keyOf(low))} please`);
  const gone = si.spots.find(s => s && s.left <= 0);
  if (gone) pool.push(`rip ${keyName(keyOf(gone))} dish, you fed many`, `the ${keyName(keyOf(gone))} dish is licked clean`);
  const n = si.birds.length;
  if (n >= 5) pool.push(`${n} birds on screen right now!!`, 'it is RUSH HOUR on the stage', 'every dish has a customer');
  else if (n === 0) pool.push(...EMPTY_LINE);
  return fresh(pool, seed);
}
function logLine(state, e, seed) {
  const bird = BIRD_BY_ID[e.sp];
  if (!bird) return '';
  if (e.k === 'clip') return clipLine({ kind: e.clip, speciesId: e.sp, other: e.other, count: e.n }, seed);
  if (e.k === 'hop') return hash01(seed + 'h') < 0.4 ? fresh(hopPool(bird, keyName(e.food)), seed) : '';
  return fresh(guestPool(bird, keyName(e.food), e.n || 1), seed);
}
function seedChat(state, si, log, now) {
  const mood = E.streamForecast(state, { stageId: si.stageId, spots: si.spots.map(s => s && s.cell) }).mood;
  chat = { id: si.id, seen: 0, recent: [], nextIdle: 0, mood, layoutAt: now + 20000 };
  chatAdd(log, pick(HANDLES, si.id + 'h'), fresh(MOOD_LINE[mood] || IDLE_LINE, si.id), null, '', si.elapsedMs > 120000 ? ago(si.elapsedMs) + ' ago' : '');
  // catch up on what happened while I was away: the last few things on the stage, oldest first
  const past = si.log.slice(-9);
  for (const e of past) {
    const k = `${e.t}:${e.k}:${e.sp}`;
    const line = e.k === 'hop' ? '' : logLine(state, e, k);
    if (line) chatAdd(log, pick(HANDLES, k + 'w'), line, e.sp, e.k === 'clip' ? 'clip' : '', now - e.t > 90000 ? ago(now - e.t) + ' ago' : '');
  }
  chat.seen = si.log.length ? si.log[si.log.length - 1].t : 0;
}
function tickLive(body, state, now) {
  const si = E.streamInfo(state, now);
  if (!si) return;
  const set = (k, v) => { const n = body.querySelector(`[data-t="${k}"]`); if (n && n.textContent !== v) n.textContent = v; };
  set('viewers', fmtNum(si.viewers));
  set('timer', si.wrapAt ? `wrapping up · ${hoursText(si.remainingMs)}` : `seed lasts ~${hoursText(si.remainingMs)}`);
  set('wrap', si.wrapAt ? 'Only scraps left on the stage: the viewers are saying goodbye. Leftover seed goes back to the pantry.'
    : `The snack fund so far: ${fmtNum(si.snack)} coins${si.cost ? ` (the food out cost ${fmtNum(si.cost)})` : ''}.`);
  set('elapsed', hoursText(si.elapsedMs));
  set('onstage', `${si.birds.length} / ${si.spots.filter(Boolean).length}`);
  set('guests', fmtNum(si.guestCount));
  set('kinds', String(si.species));
  set('subsgain', `+${Math.floor(si.subs)}`);
  set('tips', fmtNum(si.coins));
  const total = si.spots.reduce((a, s) => a + (s ? s.units : 0), 0);
  const bar = body.querySelector('[data-t="seedbar"]'); if (bar) bar.style.width = `${(si.unitsLeft / Math.max(1, total) * 100).toFixed(1)}%`;
  set('seedleft', `${Math.round(si.unitsLeft)} / ${Math.round(total)} scoops`);
  // piles shrink (redrawn only when they drop a step)
  for (const s of si.spots) {
    if (!s) continue;
    const el = body.querySelector(`[data-tvspot="${s.index}"] .st-tvpile`);
    if (!el) continue;
    const b = String(bucket(s.pct));
    if (el.dataset.b !== b) { el.dataset.b = b; el.innerHTML = cellArt(s.cell, Number(b), 72); el.parentElement.classList.toggle('gone', s.pct <= 0); }
  }
  // birds on the stage, keyed by bird so a bird is only redrawn when it lands, hops or changes pose
  const want = new Map(si.birds.map(b => [String(b.spot), b]));
  for (const spot of body.querySelectorAll('[data-tvspot]')) {
    const slot = spot.querySelector('.st-tvbirds');
    const b = want.get(spot.dataset.tvspot);
    const id = b ? `${b.id ?? b.speciesId + b.at}@${b.landedAt ?? b.at}` : '';
    const key = b ? `${id}:${b.pose}` : '';
    if (slot.dataset.k !== key) {
      const arriving = b && !(slot.dataset.k || '').startsWith(id + ':');
      const hop = arriving && (b.landedAt ?? b.at) !== b.at;
      slot.dataset.k = key;
      slot.innerHTML = b ? `<span class="st-tvbird2 ${arriving ? (hop ? 'hop' : 'land') : ''}" style="--r:${(hash01(b.speciesId + b.at) * 10 - 5).toFixed(1)}deg">${birdSVG(b.speciesId, { pose: b.pose, size: 72, flip: hash01(b.at + 'f' + b.spot) > 0.5 })}</span>` : '';
    }
  }
  // chat reacts to what is on screen
  const log = body.querySelector('.st-chatlog');
  if (log && chat.id !== si.id) { log.innerHTML = ''; seedChat(state, si, log, now); }
  const fresh_ = si.log.filter(e => e.t > chat.seen);
  if (fresh_.length) {
    chat.seen = fresh_[fresh_.length - 1].t;
    let said = 0;
    for (const e of fresh_.slice(-6)) {
      if (said >= 3) break;
      const k = `${e.t}:${e.k}:${e.sp}`;
      const line = logLine(state, e, k);
      if (!line) continue;
      chatAdd(log, pick(HANDLES, k + 'w'), line, e.sp, e.k === 'clip' ? 'clip' : '');
      said++;
      if (e.k === 'clip') {
        const fl = body.querySelector('[data-t="clipflash"]');
        if (fl) { fl.textContent = e.clip === 'first' ? 'new guest!' : e.clip === 'flock' ? 'flock!' : 'clip!'; fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go'); }
      }
    }
  }
  if (now >= chat.nextIdle) {
    const slot = Math.floor(now / 6000);
    if (chat.nextIdle) {
      const r = hash01(slot + 'k');
      const on = si.birds[slot % Math.max(1, si.birds.length)];
      let text = '', sp = null;
      if (now >= chat.layoutAt && r < 0.3) { text = layoutLine(si, slot); chat.layoutAt = now + 25000; }
      if (!text && on && r < 0.65) {
        const food = si.spots[on.spot] ? keyName(si.spots[on.spot].cell.treatId ? 't:' + si.spots[on.spot].cell.treatId : si.spots[on.spot].cell.seedId) : 'seed';
        text = fresh(guestPool(BIRD_BY_ID[on.speciesId], food, 1), slot); sp = text ? on.speciesId : null;
      }
      if (!text) text = fresh(si.birds.length ? (r < 0.8 ? MOOD_LINE[chat.mood] || IDLE_LINE : IDLE_LINE) : EMPTY_LINE.concat(IDLE_LINE), slot + 'i') || fresh(IDLE_LINE, slot + 'j');
      chatAdd(log, pick(HANDLES, slot + 'i'), text, sp);
    }
    chat.nextIdle = now + 5000 + Math.floor(hash01(String(slot) + 'g') * 6000);
  }
  const bc = body.querySelector('[data-t="bestclip"]');
  const key = si.bestClip ? si.bestClip.kind + si.bestClip.at : '';
  if (bc && bc.dataset.k !== key) {
    bc.dataset.k = key;
    bc.innerHTML = si.bestClip ? `<span class="st-bcbird sticker">${birdSVG(si.bestClip.speciesId, { size: 40 })}</span><span class="grow"><span class="label">Clip of the day so far</span><br><span class="note">${esc(clipCaption(si.bestClip))}</span></span>` : '<span class="note">No clip yet: a rare guest, a squabble, a flock or a first-timer would do it.</span>';
  }
}

function channelHTML(state, now) {
  const info = E.channelInfo(state, now);
  if (!info.started) return startHTML(state, info);
  const r = state.channel.recap;
  const parts = [channelHeadHTML(state, info)];
  if (info.live) parts.push(liveHTML(state, now));
  else {
    if (r && !r.seen) parts.push(recapHTML(state, r));
    else parts.push(setupHTML(state));
  }
  const grow = nextStageHTML(state, info);
  if (grow) parts.push(`<section class="st-growbox paper">${grow}</section>`);
  parts.push(pantryHTML(state));
  parts.push(milestonesHTML(state, info));
  parts.push(gearHTML(state));
  parts.push(cameraHTML(state));
  return parts.join('');
}
function milestonesHTML(state, info) {
  const T = E.TUNING;
  const out = channelOutlook(state);
  const prevSubs = info.milestonesReached ? T.milestones[info.milestonesReached - 1].subs : 0;
  const nm = info.nextMilestone;
  const mPct = nm ? Math.max(0, Math.min(1, (info.subscribers - prevSubs) / (nm.subs - prevSubs))) : 1;
  const upcoming = out.next.slice(0, 4);
  const paid = channelPaid(state);
  return `<section class="st-milestones paper lined">
    <i class="tape corner-l"></i>
    <h3 class="st-mtitle">Fan milestones <small>bonus paydays</small></h3>
    ${nm ? `<div class="row st-mrow"><span class="label">Next: ${fmtNum(nm.subs)} fans</span><span class="grow"></span><span class="note"><span data-t="subs2">${fmtNum(info.subscribers)}</span> / ${fmtNum(nm.subs)}</span></div>
    <div class="st-bar mile"><i data-t="mile" style="width:${(mPct * 100).toFixed(1)}%"></i></div>` : '<div class="label">Every milestone reached!</div>'}
    ${upcoming.length ? `<div class="st-mup">${upcoming.map(m => `<span class="st-mcard ${m.feathers ? 'gold' : ''}"><b>${subsLabel(m.subs)}</b><small>fans</small><span class="st-mrew">${rewardHTML(m)}</span><em>${fmtEta(m.etaH)}</em></span>`).join('')}</div>` : ''}
    <p class="note st-grownote">Fans come from stream guests (rare ones and mealworm crowds most of all) and from photos. Paces assume you stream your current layout around the clock.</p>
    <div class="st-ledger"><div class="label">The channel has paid me</div><div class="st-lamts">${rewardHTML(paid) || '<span class="note">nothing yet</span>'}</div></div>
  </section>`;
}
function gearHTML(state) {
  const out = channelOutlook(state);
  const gear = STREAM_GEAR.map(id => {
    const it = ITEM_BY_ID[id]; const own = !!state.owned[id];
    let pay = '';
    if (!own) { const gain = channelOutlook(state, [id]).fansPerHour - out.fansPerHour; pay = gain > 0.05 ? `<span class="st-gpay">+${gain.toFixed(1)} fans/h</span>` : ''; }
    return `<button class="st-gear ${own ? 'own' : ''}" data-go="shop" data-cat="camera" data-item="${id}">
      <span class="sticker">${itemSVG(id, { size: 44 })}</span><span class="st-gname">${esc(it.name)}</span><span class="st-gfx">+${Math.round(it.stream * 100)}% fans</span>${pay}
      ${own ? '<span class="st-gown">hooked up</span>' : `<span class="st-gown no">${icon('lock')} ${rewardHTML(it.price)}</span>`}</button>`;
  }).join('');
  const footOffer = [...state.grants.offers, ...state.grants.active].find(g => g.type === 'footage');
  return `<section class="st-gearbox paper tilt-r">
    <i class="tape"></i>
    <div class="label">Stream gear</div>
    <p class="note">More fans per guest, and bigger audiences.</p>
    <div class="st-gears">${gear}</div>
    <div class="st-footage ${footOffer ? 'has' : ''}"><span class="sticker">${sealSVG(SPONSOR_INK['Ornithology Lab'])}</span><span class="grow">${footOffer
      ? `The Ornithology Lab pays <b>${rewardHTML(footOffer.reward)}</b> for ${fmtNum(footOffer.params?.hours || 0)} hours of birds on stream.`
      : 'The Ornithology Lab buys stream footage: watch the post for a footage grant.'}</span>
      <button class="btn small secondary" data-act="tab" data-id="grants">Grants</button></div>
  </section>`;
}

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
const RARITY_WORD = ['', 'common', 'uncommon', 'scarce', 'rare', 'very rare']; // same words as the porch, journal and travel screens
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
 * Fans an hour while streaming the current stage layout, and when each coming milestone lands at that pace.
 * extra: camera gear ids to imagine owning. Used by the studio and by the shop's stream-gear cards.
 */
export function channelOutlook(state, extra = []) {
  const T = E.TUNING;
  const mult = streamMultWith(state, extra);
  let raw = 0;
  try {
    const f = E.streamForecast(state);
    raw = f.fansPerHour / Math.max(1, streamMultWith(state));
  } catch {}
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
  if (!isFinite(h)) return 'stream to grow';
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
  if (g.type === 'quality_photo') return `Send in a ${p.minQuality}-star photo of a bird that is ${RARITY_WORD[p.minRarity]} or rarer.`;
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
      <button class="st-tab" role="tab" data-tab="channel">${icon('studio')} Livestream<span class="st-tbadge" data-b="channel"></span></button>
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
    const base = [tab, justUnlocked, c.started, c.name, c.milestone, Object.keys(s.owned).filter(k => ITEM_BY_ID[k]?.category === 'camera').join(','), funded.length, confirmAbandon];
    if (!c.started) base.push(s.stats.visits >= 1);
    else if (tab === 'channel') {
      // the live view updates itself every tick: only a new stream (or its end) rebuilds the page
      base.push(c.live ? 'live:' + c.live.id : 'off', c.recap ? c.recap.id + ':' + c.recap.seen : '', c.stage, Object.keys(c.stages).join(','), c.streams, Math.floor(c.bank) >= 1,
        Math.floor(c.subscribers / 10), Math.floor(s.feathers), s.grants.offers.length + ':' + s.grants.active.length);
      if (!c.live) base.push(JSON.stringify(c.layout), JSON.stringify(s.pantry), JSON.stringify(s.treats), s.pantryLevel, Math.floor(s.coins / 10), s.homeList.length, Object.keys(s.hidden).join(','));
    }
    if (tab === 'grants') {
      let empty = false; try { empty = E.feederInfo(s).empty; } catch {}
      base.push(s.grants.offers.map(g => g.id).join(','), s.grants.active.map(g => `${g.id}:${g.done}:${(g.species || []).length}`).join(','), s.grants.completed,
        JSON.stringify(s.owned), JSON.stringify(s.pantry), s.porch.feeder.itemId, s.porch.feeder.seedId, empty, s.porch.spots.join(','), s.homeList.length, Object.keys(s.hidden).join(','),
        Math.floor(s.coins / 5), Math.floor(s.trinkets), Math.floor(s.feathers), !!s.channel.live);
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
    tabsEl.querySelector('[data-b="grants"]').textContent = done ? String(done) : (s.grants.offers.length ? '✉' : '');
    tabsEl.querySelector('[data-b="channel"]').textContent = s.channel.live ? '●' : (s.channel.recap && !s.channel.recap.seen) ? '!' : '';
    if (force || (k !== sig && !editing)) {
      sig = k; editing = false;
      const y = el.scrollTop;
      const typing = body.querySelector('#st-name');
      const typed = typing ? typing.value : null;
      body.innerHTML = tab === 'channel' ? channelHTML(s, now) : grantsHTML(s, now);
      if (typed != null) { const i = body.querySelector('#st-name'); if (i) i.value = typed; }
      el.scrollTop = y;
      // the chosen stage chip may sit past the edge of its scrolling row: bring it into view
      const row = body.querySelector('.st-stages'), on = row && row.querySelector('.st-stage.on');
      if (on) {
        const rr = row.getBoundingClientRect(), orr = on.getBoundingClientRect();
        if (orr.right > rr.right || orr.left < rr.left) row.scrollLeft += orr.left - rr.left - (rr.width - orr.width) / 2;
      }
      chat.id = null;
    }
    tick(s, now);
  };
  /** Redraw just the setup parts after a tap on the stage (keeps the page and its scroll still). */
  const refreshSetup = () => {
    const s = ctx.store.get();
    const f = E.streamForecast(s);
    const put = (part, html) => { const n = body.querySelector(`[data-part="${part}"]`); if (n) n.innerHTML = html; };
    const pal = body.querySelector('.st-palette'), px = pal ? pal.scrollLeft : 0;
    put('board', boardHTML(s, f)); put('palette', paletteHTML(s, f)); put('hint', hintHTML(s)); put('mini', miniHTML(f)); put('forecast', forecastHTML(s, f)); put('golive', goLiveHTML(s, f));
    const pal2 = body.querySelector('.st-palette'); if (pal2) pal2.scrollLeft = px;
    flashChanges(body, lastFc, f);
    lastFc = f.reason ? null : fcNums(f);
    sig = signature(s);
  };
  const tick = (s, now) => {
    const info = E.channelInfo(s, now);
    const set = (k, v) => { const n = body.querySelector(`[data-t="${k}"]`); if (n && n.textContent !== v) n.textContent = v; };
    if (info.started && tab === 'channel') {
      set('unclaimed', fmtNum(info.unclaimed));
      set('subs', fmtNum(info.subscribers)); set('subs2', fmtNum(info.subscribers));
      const btn = body.querySelector('[data-act="claim"]'); if (btn) btn.disabled = info.unclaimed < 1;
      if (info.live) tickLive(body, s, now);
    }
    for (const n of body.querySelectorAll('[data-exp]')) { const v = fmtDuration(Number(n.dataset.exp) - now); if (n.textContent !== v) n.textContent = v; }
    if (tab === 'grants') for (const g of s.grants.active) {
      const p = E.grantProgress(g);
      const bar = body.querySelector(`[data-gp="${g.id}"]`); if (bar) bar.style.width = `${(p.pct * 100).toFixed(1)}%`;
      const t = body.querySelector(`[data-gpt="${g.id}"]`); if (t) { const v = g.type === 'footage' ? `${p.progress.toFixed(1)} / ${p.goal} h` : `${p.progress} / ${p.goal}`; if (t.textContent !== v) t.textContent = v; }
    }
  };
  const streamError = (res) => ({
    no_stock: 'Not enough in the pantry for that layout',
    cannot_afford: 'Not enough coins for the missing seed',
    no_guests: 'None of your birds eat what is on the stage',
    empty_layout: 'Put some food on the stage first',
    already_live: 'Already live!',
  }[res.error] || 'Could not go live');
  const goLive = () => {
    const res = ctx.store.dispatch('goLive', { autoBuy: true });
    if (!res.ok) { ctx.toast(streamError(res)); render(true); return false; }
    onAirUntil = ctx.now() + 5000;   // a stamp on the stream itself instead of a toast over the chat
    confirmLive = false;
    el.scrollTop = 0;
    render(true);
    return true;
  };
  const tapSpot = (i) => {
    confirmLive = false;
    const s = ctx.store.get();
    const f0 = E.streamForecast(s); lastFc = f0.reason ? null : fcNums(f0);
    const st = stageOf(s);
    const layout = s.channel.layout.map(c => (c ? { ...c } : null));
    const cur = layout[i];
    if (sel.kind === 'erase') layout[i] = null;
    else if (sel.kind === 'treat') layout[i] = cur && cur.treatId === sel.id ? null : { treatId: sel.id };
    else if (cur && cur.seedId === sel.id) layout[i] = cur.scoops >= E.TUNING.stream.maxScoops ? null : { seedId: sel.id, scoops: cur.scoops + 1 };
    else layout[i] = { seedId: sel.id, scoops: 1 };
    editing = true;   // the store fires on dispatch: keep the page (and the food strip's scroll) still, refreshSetup redraws the parts
    const res = ctx.store.dispatch('setStreamLayout', { stageId: st.id, spots: layout });
    editing = false;
    if (!res.ok) { ctx.toast('That will not fit there'); return; }
    refreshSetup();
    const spot = body.querySelector(`[data-spot="${i}"]`);
    if (spot) { spot.classList.add('pop'); }
  };
  body.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('st-fmore')) fcMore = e.target.open; }, true);
  tabsEl.addEventListener('click', e => {
    const b = e.target.closest('[data-tab]'); if (!b || b.dataset.tab === tab) return;
    tab = b.dataset.tab; confirmAbandon = null; el.scrollTop = 0; render(true);
  });
  body.addEventListener('click', e => {
    const idea = e.target.closest('[data-idea]');
    if (idea) { const i = body.querySelector('#st-name'); if (i) i.value = idea.dataset.idea; return; }
    const spot = e.target.closest('[data-spot]');
    if (spot) { tapSpot(Number(spot.dataset.spot)); return; }
    const go = e.target.closest('[data-go]');
    if (go) { const pr = {}; if (go.dataset.cat) pr.category = go.dataset.cat; if (go.dataset.item) pr.item = go.dataset.item; ctx.go(go.dataset.go, pr); return; }
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act, id = b.dataset.id;
    if (act === 'tab') { tab = id; el.scrollTop = 0; render(true); return; }
    if (act === 'pick') { confirmLive = false; sel = { kind: b.dataset.kind, id }; const f0 = E.streamForecast(ctx.store.get()); lastFc = f0.reason ? null : fcNums(f0); refreshSetup(); return; }
    if (act === 'fillall' || act === 'clearall') {
      const s = ctx.store.get();
      const fillCell = sel.kind === 'treat' ? { seedId: 'mixed_seed', scoops: 2 } : sel.kind === 'seed' ? { seedId: sel.id, scoops: 2 } : null;
      const f0 = E.streamForecast(s); lastFc = f0.reason ? null : fcNums(f0);
      const layout = act === 'clearall' ? s.channel.layout.map(() => null) : s.channel.layout.map(c => c || (fillCell ? { ...fillCell } : null));
      editing = true; ctx.store.dispatch('setStreamLayout', { spots: layout }); editing = false;
      refreshSetup(); return;
    }
    if (act === 'stage') {
      lastFc = null;
      const res = ctx.store.dispatch('setStreamLayout', { stageId: id });
      if (!res.ok) ctx.toast('That stage is still locked');
      render(true); return;
    }
    if (act === 'unlockstage') {
      const res = ctx.store.dispatch('unlockStage', { stageId: id });
      if (!res.ok) {
        const st = STAGE_BY_ID[id];
        ctx.toast(res.error === 'needs_subscribers' ? `The ${st.name} needs ${fmtNum(st.subs)} fans` : res.error === 'cannot_afford' ? `The ${st.name} costs more than I have` : 'Could not set that up');
        return;
      }
      justUnlocked = id; lastFc = null;
      // unlocked from the recap: tip out the jar and put the recap away so the new stage itself is what shows
      const s1 = ctx.store.get();
      if (s1.channel.recap && !s1.channel.recap.seen) {
        if (E.channelInfo(s1).unclaimed >= 1) { const r2 = ctx.store.dispatch('claimChannel'); if (r2.ok) burst(b, r2.coins, `+${r2.coins}`); }
        ctx.store.dispatch('dismissStreamRecap');
      }
      ctx.toast(`New stage: the ${STAGE_BY_ID[id].name}!`);
      tab = 'channel'; render(true);
      body.querySelector('.st-boardwrap')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    if (act === 'golive') {
      if (b.dataset.risky === '1') { confirmLive = true; refreshSetup(); body.querySelector('.st-confirm')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
      justUnlocked = null; goLive(); return;
    }
    if (act === 'golive-yes') { justUnlocked = null; goLive(); return; }
    if (act === 'golive-no') { confirmLive = false; refreshSetup(); body.querySelector('.st-boardwrap')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    if (act === 'again') {
      const s = ctx.store.get();
      if (E.channelInfo(s).unclaimed >= 1) { const res = ctx.store.dispatch('claimChannel'); if (res.ok) burst(b, res.coins, `+${res.coins}`); }
      ctx.store.dispatch('dismissStreamRecap');
      goLive(); return;
    }
    if (act === 'relayout') {
      const s = ctx.store.get();
      if (E.channelInfo(s).unclaimed >= 1) { const res = ctx.store.dispatch('claimChannel'); if (res.ok) burst(b, res.coins, `+${res.coins}`); }
      ctx.store.dispatch('dismissStreamRecap');
      render(true); return;
    }
    if (act === 'endstream') {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to wrap up now'; return; }
      ctx.store.dispatch('endStream');
      el.scrollTop = 0; render(true); return;
    }
    if (act === 'pantryup') {
      const res = ctx.store.dispatch('upgradePantry');
      if (!res.ok) { ctx.toast('Not enough for the new shelves yet'); return; }
      ctx.toast(`${E.pantryInfo(ctx.store.get()).name}: room for ${fmtNum(res.capacity)} scoops!`);
      render(true); return;
    }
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
      ctx.toast(`"${res.name}" is ready. Set the stage and go live!`);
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
