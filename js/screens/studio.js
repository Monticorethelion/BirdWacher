// Studio screen: the feeder-cam livestream channel, science grants and camera gear. Owned by the shop part.
import * as E from '../engine.js';
import { count, withA } from '../ui.js';
import { ITEM_BY_ID, ITEMS, STAGE_BY_ID, TREAT_BY_ID, STREAM_TREATS, STREAM_STYLES, STYLE_WORD, STREAM_LAYERS, VESSEL_BY_ID, LOCATION_BY_ID } from '../data/items.js';
import { BIRDS, BIRD_BY_ID, REGIONS } from '../data/birds.js';
import { itemSVG, treatSVG, camFoodSVG, camFoodInner, vesselSVG, decorSVG, camSpotPoint, camLayerSVG, critterSVG, camSlotBox, camSlotPos, camDecorPos, camBirdW, camBirdLen, camCritterW, camPerchPoints, camMomentSVG } from '../art/items.js';
import { birdSVG } from '../art/bird.js';
import { camPlaceSVG, camPlaceFrontSVG, camPlaceLight } from '../art/scenery.js';
import { ICONS } from '../art/icons.js';
import { h, esc, fmtNum, fmtDuration, hash01, shortfall, glide } from '../ui.js';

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
  return parts.map(([k, ic]) => `<span class="st-amt">${icon(ic)}<b>${fmtNum(r[k])}</b><span class="sr-only"> ${r[k] === 1 ? ic : k}</span></span>`).join('');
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

// ---------- the feeder cam: crafting the setup, the live cam, the recap ----------
// Words: one "scoop" is one unit of seed (pantry, sacks, feeder). A nook of a vessel holds 1-3 "heaps";
// a heap is stage.scoop scoops (10 on the porch step, more on the bigger setups).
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
const IDLE_LINE = ['the light on the cam is gorgeous right now', 'anyone else leave this on while they work?', 'hi from my lunch break', 'the little seed piles are so neat',
  'first time here, this is lovely', 'saving this channel forever', 'hello from the night shift', 'my cat is watching this with me',
  'who carved that little vessel?? so cute', 'i can hear a car going past lol', 'this is my screensaver now', 'the wind in the leaves, so relaxing',
  'the background blur is so dreamy', 'the setup gets cuter every stream', 'love when the cam cuts to the close-up', 'the heaps look so good on the close cam',
  'tea in hand, cam on, perfect evening', 'whoever arranged the food: chef\'s kiss', 'putting this on the big tv', 'that moss looks so soft'];
// lines that only make sense once birds have been coming for a while
const REGULAR_LINE = ['can we get a name for the regulars', 'the regulars know the drill by now', 'same crew as yesterday? i think i recognise them', 'they really trust this spot'];
// the opening line of a stream, before anyone has landed
const OPEN_LINE = ['we\'re live!! who lands first, place your bets', 'food\'s out, the cam is rolling', 'first! (the birds aren\'t though)', 'just in time for the opening', 'the calm before the first guest',
  'look at that fresh spread, not a seed out of place'];
const EMPTY_LINE = ['where is everyone, come back birds', 'quiet cam... the calm before the flock', 'staring at seed. i am at peace', 'they always come back, be patient chat'];
const LOC_LINE = {
  backyard: ['love a back garden stream', 'is that a shed in the back? i want a shed', 'the fence and the flowers blurred like that, so dreamy', 'the hollyhocks!!',
    'garden cam is comfort cam', 'you can tell the doves feel at home here', 'someone is mowing a lawn far away, very suburban asmr', 'the regulars know exactly where the porch is'],
  woodland_edge: ['ooh the meadow edge, wilder birds today', 'that golden light!!', 'the tall grass is swaying, i can hear it', 'look at all the poppies in the back',
    'the hedge is full of berries, no wonder they come', 'meadow cam on a sunny day, perfect', 'is that a bee? there\'s a bee', 'such a bright, happy spot'],
  deep_forest: ['DEEP FOREST stream, all hail the moss', 'it feels like a secret clearing', 'shy birds only, chat whisper please', 'those light beams through the trees...',
    'the trunks are so tall they go off the screen', 'smells like rain and moss through the screen somehow', 'woodpecker hours', 'the ferns!! a fern stream'],
};
/** Place moments: little things only the cam at that place sees (a butterfly over the garden, a deer stepping out of the
 *  meadow, a sunbeam sweeping the forest). Purely for the show: deterministic from the stream and the time on air. */
const MOMENT_MS = 9 * 60000;
const MOMENTS = {
  backyard: [{ kind: 'butterfly', ms: 14000, lines: ['a butterfly photobomb!!', 'BUTTERFLY', 'the butterfly is the real guest of honour', 'tiny butterfly fly-by, so cute'] },
    { kind: 'chime', ms: 6000, lines: ['the wind chime on the porch!! i heard it', 'that wind chime sound, instant calm', 'chime check: perfect'] }],
  woodland_edge: [{ kind: 'deer', ms: 26000, lines: ['WAIT is that a DEER in the back', 'a deer!! at the edge of the meadow', 'the deer is just strolling past, no big deal', 'deer cam?? deer cam'] },
    { kind: 'butterfly', ms: 14000, lines: ['a butterfly over the meadow!!', 'butterfly crossing the shot', 'meadow butterflies are the best butterflies'] }],
  deep_forest: [{ kind: 'beam', ms: 18000, lines: ['the SUNBEAM. look at the sunbeam', 'the light just hit the buffet, cinema', 'a ray of sun right on the food, gorgeous', 'god rays!!'] },
    { kind: 'owl', ms: 6000, lines: ['did anyone else hear an owl??', 'hoo hoo! an owl somewhere off camera', 'the owl is awake, spooky and lovely'] }],
};
function momentAt(si, now) {
  const k = Math.floor((now - si.startedAt) / MOMENT_MS);
  if (k < 1) return null;
  const seed = `${si.id}:m${k}`;
  if (hash01(seed) > 0.7) return null;
  const pool = MOMENTS[si.location] || MOMENTS.backyard;
  const m = pool[Math.floor(hash01(seed + 'k') * pool.length) % pool.length];
  const at = si.startedAt + k * MOMENT_MS + Math.floor(hash01(seed + 't') * (MOMENT_MS - m.ms - 30000));
  return now >= at && now < at + m.ms ? { ...m, at, key: seed } : null;
}
const CRITTER_WORD = { grey_squirrel: 'squirrel', red_squirrel: 'red squirrel', chipmunk: 'chipmunk' };
let sel = { kind: 'seed', id: 'mixed_seed' };   // what a tap on a nook puts there
let undo = null;             // the layout before the last tap that threw food away
let mode = null;             // the setup page: null (all of it at a glance) | 'food' | 'vessel' | 'decor' | 'place'
const STEPS = [['food', 'Food'], ['vessel', 'Vessels'], ['decor', 'Decor'], ['place', 'Place']];
let selSlot = -1;            // the slot being crafted (-1: the first front slot)
let selDecor = 0;            // the decor spot being decorated
let chat = { id: null, seen: 0, late: [], inShot: 0, recent: [], nextIdle: 0, mood: null, layoutAt: 0 };
let lastFc = null;          // the forecast numbers before the last change: a readout that moved gets a green/red wiggle
let justUnlocked = null;    // a setup that was just unlocked: a stamp on the scene instead of a toast
let confirmLive = false;    // the go-live button was tapped on a risky layout: show the "go live anyway?" card
let onAirUntil = 0;         // just went live: an "on air" stamp on the screen (no toast over the chat)

const stageOf = state => STAGE_BY_ID[state.channel.stage] || STAGE_BY_ID.tray;
const cellName = cell => (cell.treatId ? TREAT_BY_ID[cell.treatId].name : ITEM_BY_ID[cell.seedId]?.name || 'seed');
const keyName = key => (!key ? 'seed' : key.startsWith('t:') ? TREAT_BY_ID[key.slice(2)]?.name.toLowerCase() || 'treat' : FOOD_WORD[key] || 'seed');
const cellKey = c => (c ? (c.treatId ? 't:' + c.treatId : c.seedId) : null);
const bucket = p => Math.ceil(Math.max(0, Math.min(1, p)) * 8) / 8;
const plural = name => (/mouse$/.test(name) ? name.replace(/ouse$/, 'ice') : /(ch|sh|s|x)$/.test(name) ? name + 'es' : name + 's');
const heapFill = cell => (cell.treatId ? 1 : 0.45 + 0.18 * (cell.scoops || 1));
const roofArt = id => (id && BIRD_BY_ID[id] ? birdSVG(id, { pose: 'perch', size: 72, props: false }) : null);
const LAYER_WORD = { front: 'front', back: 'back shelf' };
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
export function clipCaption(clip) {
  if (!clip) return '';
  const b = birdName(clip.speciesId);
  if (clip.kind === 'first') return `First time on camera: the ${b}!`;
  if (clip.kind === 'rare') return `${cap(withA(b))} on the cam! Chat lost it.`;
  if (clip.kind === 'squabble') return `${b} vs ${birdName(clip.other)}: a squabble over the best perch`;
  if (clip.kind === 'crowd') return `Full house: ${clip.count || 'so many'} birds at once`;
  if (clip.kind === 'flock') return `A flock of ${clip.count || 'several'} ${plural(b)} drops in`;
  if (clip.kind === 'critter') return `A ${CRITTER_WORD[clip.critter] || 'squirrel'} crashes the buffet${clip.count ? ` and ${clip.count} bird${clip.count === 1 ? '' : 's'} scatter` : ''}!`;
  return 'A lovely moment';
}
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
const clipArt = (clip, size) => (clip.kind === 'critter' ? critterSVG(clip.critter, { size, pose: 'sit' }) : birdSVG(clip.speciesId, { size, pose: clip.kind === 'squabble' ? 'fluff' : 'sing' }));

function channelHeadHTML(state, info) {
  const n = info.streams + (info.live ? 1 : 0);   // the stream on air (or on hold) counts too, so the header agrees with its "aired" line
  return `<section class="st-channel paper">
    <i class="tape blue"></i>
    <div class="st-chead">
      <span class="st-avatar sticker">${birdSVG(state.homeList[0], { size: 52, pose: 'sing', props: false })}</span>
      <div class="grow">
        <h2 class="st-cname">${esc(info.name)}</h2>
        <div class="st-csub"><b data-t="subs">${fmtNum(info.subscribers)}</b> fans · ${n} stream${n === 1 ? '' : 's'}${info.live ? (state.channel.live && state.channel.live.pausedAt != null ? ' · <b class="st-livetag hold">on hold</b>' : ' · <b class="st-livetag">on air</b>') : ''}</div>
      </div>
      <button class="st-rename" data-act="rename" aria-label="Rename channel">✎</button>
    </div>
    <div class="st-jarrow">
      <span class="st-jar">${icon('coin')}<b data-t="unclaimed">${fmtNum(info.unclaimed)}</b><span class="note">in the tip jar</span></span>
      <button class="btn sun small st-claim" data-act="claim" ${info.unclaimed >= 1 ? '' : 'disabled'}>Tip it out</button>
    </div>
  </section>`;
}

// ----- the cam scene: blurred location backdrop, the back layer, the front layer (setup and live share it) -----
/**
 * o: {stage, vessels, roofs, decor, sign, location, foods: [{cell, fill} | null per spot], mode: 'setup' | 'live', select, decorMode}
 * The layers are stacked divs so birds on the back shelf sit behind the front vessels.
 */
function camSceneHTML(state, o, now) {
  const tod = E.timeOfDay(now);
  const regionId = o.regionId || state.homeRegion;   // 1.29.0: a stream from a trip porch shows that place
  const bg = camPlaceSVG(o.location, { regionId, timeOfDay: tod });
  const light = camPlaceLight(o.location, tod);
  const roofs = o.vessels.map((v, k) => (VESSEL_BY_ID[v]?.roof ? roofArt(o.roofs[k]) : null));
  const base = { stage: o.stage, vessels: o.vessels, foods: o.foods, roofs, decor: o.decor, sign: o.sign, place: o.location, select: o.mode === 'setup' && !o.decorMode ? o.select : -1, ghosts: o.mode === 'setup' };
  let hot = '';
  if (o.mode === 'setup' && !o.decorMode) hot = o.stage.slots.map((sl, k) => {
    const b = camSlotBox(o.stage, k);
    const v = VESSEL_BY_ID[o.vessels[k]];
    return `<button class="cam-slot ${k === o.select ? 'on' : ''} ${v ? '' : 'empty'}" data-slot="${k}" aria-pressed="${k === o.select}" style="left:${(b.x / 4).toFixed(2)}%;top:${(b.y / 3).toFixed(2)}%;width:${(b.w / 4).toFixed(2)}%;height:${(b.h / 3).toFixed(2)}%" aria-label="${esc(LAYER_WORD[sl.layer])} slot ${k + 1}: ${v ? esc(v.name) : 'empty'}"></button>`;
  }).join('');
  if (o.mode === 'setup' && o.decorMode) hot = o.stage.decor.map((d, k) => {
    const p = camDecorPos(o.stage, k), cy = p.y - 14 * p.s;
    return `<button class="cam-dspot ${k === selDecor ? 'on' : ''} ${o.decor[k] ? 'full' : ''}" data-dspot="${k}" aria-pressed="${k === selDecor}" style="left:${Math.max(7, Math.min(93, p.x / 4)).toFixed(2)}%;top:${(cy / 3).toFixed(2)}%" aria-label="decor spot ${k + 1}">${o.decor[k] ? '' : '+'}</button>`;
  }).join('');
  return `<div class="cam ${o.mode}" data-loc="${esc(o.location)}" data-stage="${esc(o.stage.id)}"><div class="cam-zoom">
    <div class="cam-bg">${bg}</div>${o.mode === 'live' ? '<div class="cam-moment far" aria-hidden="true"></div>' : ''}
    <div class="cam-lay back" style="filter:${light.filter}">${camLayerSVG({ ...base, layer: 'back' })}<div class="cam-birds" data-layer="back"></div></div>
    <div class="cam-lay front" style="filter:${light.filter}">${camLayerSVG({ ...base, layer: 'front' })}<div class="cam-birds" data-layer="front"></div></div>
    ${o.mode === 'live' ? '<div class="cam-crit" aria-hidden="true"></div><div class="cam-moment near" aria-hidden="true"></div>' : ''}
    <div class="cam-light" aria-hidden="true" style="background:${light.overlay}"></div>
    <div class="cam-fg" aria-hidden="true">${camPlaceFrontSVG(o.location, { regionId, timeOfDay: tod })}</div>
    ${hot ? `<div class="cam-hot">${hot}</div>` : ''}
  </div>${o.tag ? `<span class="st-buzztag">${esc(o.tag)}</span>` : ''}${o.mode === 'live' ? '<div class="cam-cut" aria-hidden="true"></div>' : ''}</div>`;
}
// ----- the recap -----
const END_WORD = { stopped: 'wrapped early', tired: 'the light went', quiet: 'the viewers drifted off', eaten: 'every crumb eaten', scraps: 'only scraps left', tripOver: 'wrapped up with your trip' };
export function recapHTML(state, r) {
  const st = STAGE_BY_ID[r.stage];
  const loc = LOCATION_BY_ID[r.loc] || LOCATION_BY_ID.backyard;
  const guests = Object.entries(r.guests).sort((a, b) => b[1] - a[1]);
  const f = E.streamForecast(state);
  const again = f.reason ? '' : f.ready ? 'Go live again (same setup)' : `Go live again · buy food ${fmtNum(f.buyPrice.coins)}`;
  const short = f.reason || f.ready ? [] : Object.entries(f.missing).map(([id, n]) => `${count(n, 'scoop')} of ${FOOD_WORD[id]}`).concat(Object.entries(f.missingTreats).map(([id, n]) => `${n > 1 ? n + ' ' : 'a '}${TREAT_BY_ID[id].name.toLowerCase()}${n > 1 ? 's' : ''}`));
  // going again tips out the jar first, so what is in it counts
  const purse = { ...state, coins: state.coins + E.channelInfo(state).unclaimed };
  const can = !f.reason && (f.ready || E.canAfford(purse, f.buyPrice));
  const clip = r.bestClip;
  const back = [...Object.entries(r.returned || {}).map(([id, n]) => `${count(n, 'scoop')} of ${esc(FOOD_WORD[id] || id)}`),
    ...Object.entries(r.treatsBack || {}).map(([id, n]) => `${n > 1 ? n + ' ' : 'the '}${esc(TREAT_BY_ID[id]?.name.toLowerCase() || id)}${n > 1 ? 's' : ''} (barely touched)`)];
  // the moments: the best of each kind first (a stream full of squirrels still shows its squabbles and first-timers)
  const caps = new Set(clip ? [clipCaption(clip)] : []);
  const all = (r.clips || []).filter(c => c && c !== clip && !caps.has(clipCaption(c)) && caps.add(clipCaption(c))), seen = new Set(), moments = [];
  const frame = clip ? clipFrameHTML(state, r, clip) : null;
  for (const c of all) if (!seen.has(c.kind)) { seen.add(c.kind); moments.push(c); }
  for (const c of all) if (moments.length < 5 && !moments.includes(c) && moments.filter(m => m.kind === c.kind).length < 2) moments.push(c);
  moments.splice(5);
  return `<section class="st-recap paper lined tilt-r">
    <i class="tape pink"></i>
    <span class="stamp st-wrap">that's a wrap</span>
    <h3 class="st-rtitle">Stream recap</h3>
    <p class="note st-rsub">${esc(st.name)} at the ${esc(loc.name)} · ${hoursText(r.durationMs)} on air · ${END_WORD[r.reason] || END_WORD.eaten}${r.critters ? ` · ${r.critters} buffet crasher${r.critters === 1 ? '' : 's'}` : ''}</p>
    <div class="st-rstats">
      <span><b>${fmtNum(r.peak)}</b><small>peak viewers</small></span>
      <span><b>${fmtNum(r.guestCount)}</b><small>guests · ${r.species} kind${r.species === 1 ? '' : 's'}</small></span>
      <span><b>+${fmtNum(Math.round(r.subs))}</b><small>fans</small></span>
    </div>
    ${clip ? (frame ? `<div class="st-clipday wide"><figure class="polaroid st-clipframe"><div class="st-clipcam">${frame}<span class="st-onair st-replay"><i></i>replay</span></div><figcaption>clip of the day</figcaption></figure>
      <p class="st-clipcap">${esc(clipCaption(clip))}</p></div>` : `<div class="st-clipday"><figure class="polaroid st-clippic"><span class="st-clipbird">${clipArt(clip, 84)}</span>${clip.other ? `<span class="st-clipbird two">${birdSVG(clip.other, { size: 60, pose: 'fluff', flip: true })}</span>` : ''}<figcaption>clip of the day</figcaption></figure>
      <p class="st-clipcap">${esc(clipCaption(clip))}</p></div>`) : ''}
    ${moments.length ? `<div class="st-moments"><div class="label">${moments.length > 1 ? 'More moments the chat loved' : 'Another moment the chat loved'}</div><ul>${moments.map(m => `<li><span class="st-mart">${clipArt(m, 30)}</span><span>${esc(clipCaption(m))}</span></li>`).join('')}</ul></div>` : ''}
    <div class="st-rguests">${guests.slice(0, 10).map(([id, n]) => `<span class="st-rg" title="${esc(birdName(id))}">${birdSVG(id, { size: 38 })}<i>x${n}</i></span>`).join('')}${guests.length > 10 ? `<span class="st-hmore">+${guests.length - 10}</span>` : ''}</div>
    ${recapMoneyHTML(r)}
    ${back.length ? `<p class="note">Back in the pantry: ${back.join(', ')}.</p>` : ''}
    <div class="st-rbtns">
      <button class="btn berry" data-act="again" ${can ? '' : 'disabled'}>${icon('studio')} ${again || 'Go live again'}</button>
      <button class="btn secondary" data-act="relayout">Change the setup</button>
    </div>
    ${short.length ? `<p class="note center st-againnote">${can ? `The pantry is short of ${esc(shortWords(f).list)}: going again buys ${short.length > 1 ? 'them' : 'it'} for ${fmtNum(f.buyPrice.coins)} coins.${buyNote(f)}` : `Not enough coins for ${esc(shortWords(f).list)}: change the setup or use what is in the pantry.`}</p>` : ''}
  </section>`;
}
/** The clip of the day as a still from the cam: the setup that streamed, the food, and the moment's birds (or the
 *  crasher) on the vessel it happened at, framed like the close cam. null when the recap is too old to have a setup. */
function clipFrameHTML(state, r, clip) {
  const st = STAGE_BY_ID[r.stage];
  if (!st || !Array.isArray(r.vessels) || r.vessels.length !== st.slots.length) return null;
  const vessels = r.vessels.map(v => (VESSEL_BY_ID[v] ? v : null));
  const layout = Array.isArray(r.layout) ? r.layout : [];
  const foods = st.spotSlot.map((k, i) => (vessels[k] && layout[i] && (layout[i].seedId || layout[i].treatId) ? { cell: layout[i], fill: 0.75 } : null));
  const cands = foods.map((fd, i) => (fd ? i : -1)).filter(i => i >= 0);
  if (!cands.length) return null;
  const front = cands.filter(i => st.slots[st.spotSlot[i]].layer === 'front');
  // the moment happens where it would: at a dish of the bird's own food if there is one
  const diet = BIRD_BY_ID[clip.speciesId]?.diet || [];
  const fav = cands.filter(i => diet.includes(foods[i].cell.seedId));
  const pool = clip.kind !== 'critter' && fav.length ? fav : front.length ? front : cands;
  const spot = pool[Math.floor(hash01(`${clip.at}${clip.kind}`) * pool.length) % pool.length];
  const html = camSceneHTML(state, { stage: st, vessels, roofs: Array.isArray(r.roofs) ? r.roofs : [], decor: Array.isArray(r.decor) ? r.decor : [], sign: r.sign || '', location: LOCATION_BY_ID[r.loc] ? r.loc : 'backyard', foods, mode: 'clip' }, clip.at || r.endedAt || 0);
  const birdEl = (sp, i, pose, flip) => {
    const box = birdBox(st, vessels, { spot, speciesId: sp, id: `${clip.at}${i}` }, i);
    return { layer: box.layer, html: `<span class="cam-bird ${flip ?? box.flip ? 'flip' : ''}" style="left:${box.left.toFixed(2)}%;top:${box.top.toFixed(2)}%;width:${box.w.toFixed(2)}%;z-index:${Math.round(box.top * 10) - i * 40}">${birdSVG(sp, { pose, size: 96, flip: flip ?? box.flip, props: false })}</span>` };
  };
  const els = [];
  if (clip.kind === 'critter') {
    const pt = camSpotPoint(st, vessels, spot);
    els.push({ layer: pt.layer, html: `<span class="cam-crit on still" style="left:${(pt.x / 4).toFixed(2)}%;top:${((pt.y + 3) / 3).toFixed(2)}%;width:${(camCritterW(clip.critter, pt.s) / 4).toFixed(2)}%;opacity:1">${critterSVG(clip.critter, { size: 120, pose: 'nibble', flip: pt.x > 200 })}</span>` });
    if (BIRD_BY_ID[clip.speciesId]) els.push({ ...birdEl(clip.speciesId, 1, 'fly'), html: birdEl(clip.speciesId, 1, 'fly').html.replace('class="cam-bird', 'class="cam-bird flee') });
  } else if (BIRD_BY_ID[clip.speciesId]) {
    els.push(birdEl(clip.speciesId, 0, clip.kind === 'squabble' ? 'fluff' : 'sing', false));
    if (clip.kind === 'squabble' && BIRD_BY_ID[clip.other]) els.push(birdEl(clip.other, 1, 'fluff', true));
    if ((clip.kind === 'flock' || clip.kind === 'crowd') && clip.count > 1) els.push(birdEl(clip.speciesId, 1, 'peck'), birdEl(clip.speciesId, 2, 'perch'));
  }
  let out = html;
  for (const layer of ['back', 'front']) out = out.replace(`<div class="cam-birds" data-layer="${layer}"></div>`, `<div class="cam-birds" data-layer="${layer}">${els.filter(e => e.layer === layer).map(e => e.html).join('')}</div>`);
  // frame it like the close cam on that vessel
  const pt = camSpotPoint(st, vessels, spot), shots = camShots(st, vessels);
  const shot = shots.filter(s => !s.wide).sort((a, b) => Math.abs(a.x0 + 200 / a.z - pt.x) - Math.abs(b.x0 + 200 / b.z - pt.x))[0] || shots[0];
  return out.replace('<div class="cam-zoom">', `<div class="cam-zoom" style="transform:scale(${shot.z}) translate(${(-shot.x0 / 4).toFixed(3)}%, ${(-shot.y0 / 3).toFixed(3)}%)">`);
}
/** The recap's money: every source of takings, the food used up, and what the stream really made. */
function recapMoneyHTML(r) {
  const snack = r.snack || 0, ads = r.ads || 0;
  const tips = Math.max(0, r.coins - snack - ads);
  const rows = [['tips', tips], ['snack fund' + (r.fed ? ` (${count(r.fed, 'scoop')} eaten)` : ''), snack], ['ad money', ads], ['clip bonus', r.bonus.coins]].filter(([, v]) => v >= 1);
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

// ----- crafting the setup -----
/** The birds a place is known for, from my list: "jays · wrens · woodpeckers". */
function knownWord(state, l) {
  const words = [...new Set((l.known || []).filter(id => state.homeList.includes(id)).map(id => plural(birdName(id).split(' ').pop().toLowerCase())))];
  return words.length ? words.slice(0, 3).join(' · ') : l.rare > 1 ? `rare x${l.rare}` : 'the regulars';
}
// Studio buys that used to go through on one tap: the first tap asks, the second pays. Any other tap calls it off.
let sureKey = '';
const sureTag = (key, price) => (sureKey === key ? `<em class="st-vst buy sure">Tap again: ${rewardHTML(price)}</em>` : '');
function chipsHTML(state, info) {
  const locs = info.locations.map(o => {
    const l = o.location;
    if (o.unlocked) return `<button class="st-stage loc ${o.selected ? 'on' : ''}" data-act="loc" data-id="${l.id}" aria-pressed="${!!o.selected}"><b>${esc(l.name)}</b><small>${esc(knownWord(state, l))}</small></button>`;
    return `<button class="st-stage loc locked ${o.canUnlock ? 'ready' : ''}" data-act="unlockloc" data-id="${l.id}"><b>${icon('lock')} ${esc(l.name)}</b><small>${sureTag('loc:' + l.id, l.price) || (o.reason === 'needs_subscribers' ? `${fmtNum(l.subs)} fans` : rewardHTML(l.price))}</small></button>`;
  }).join('');
  const stages = E.stageOptions(state).map(o => {
    const st = o.stage;
    if (o.unlocked) return `<button class="st-stage ${o.selected ? 'on' : ''}" data-act="stage" data-id="${st.id}" aria-pressed="${!!o.selected}"><b>${esc(st.name)}</b><small>${st.slots.length} vessels · ${st.n} nooks</small></button>`;
    return `<button class="st-stage locked ${o.canUnlock ? 'ready' : ''}" data-act="unlockstage" data-id="${st.id}"><b>${icon('lock')} ${esc(st.name)}</b><small>${sureTag('stage:' + st.id, st.price) || (o.reason === 'needs_subscribers' ? `${fmtNum(st.subs)} fans` : rewardHTML(st.price))}</small></button>`;
  }).join('');
  return `<div class="st-placegroup"><span class="st-rowlab">Where</span><div class="st-stages" role="group" aria-label="Where to film">${locs}</div>
      <p class="note">${esc((LOCATION_BY_ID[info.location] || LOCATION_BY_ID.backyard).desc)}</p></div>
    <div class="st-placegroup"><span class="st-rowlab">Setup</span><div class="st-stages" role="group" aria-label="Which setup">${stages}</div>
      <p class="note">${esc(info.stage.desc)}</p></div>`;
}
function setupFoods(state, st) {
  return st.spotSlot.map((_, i) => { const c = state.channel.layout[i]; return c ? { cell: c, fill: heapFill(c) } : null; });
}
function setupSceneHTML(state, info, now) {
  const st = info.stage;
  return camSceneHTML(state, { stage: st, vessels: info.rig.vessels, roofs: info.rig.roofs, decor: info.rig.decor, sign: info.sign, location: info.location,
    foods: setupFoods(state, st), mode: 'setup', select: mode === 'food' || mode === 'vessel' ? selSlot : -1, decorMode: mode === 'decor',
    regionId: E.porchRegionOf(state), tag: E.awayFromHome(state) && !E.onExpedition(state) ? buzzWord() : '' }, now);
}
const DOTS = v => (v >= 1.3 ? 3 : v >= 1.05 ? 2 : v >= 0.85 ? 1 : 0);
function suitsHTML(suits) {
  if (!suits) return '';
  return `<span class="st-suits">${STREAM_STYLES.map(k => `<span class="st-suit d${DOTS(suits[k])}" title="how much ${esc(STYLE_WORD[k])}s like it"><i>${k}</i><b role="img" aria-label="${DOTS(suits[k])} of 3">${'●'.repeat(DOTS(suits[k]))}${'○'.repeat(3 - DOTS(suits[k]))}</b></span>`).join('')}</span>`;
}
function slotHeadHTML(info, sl) {
  const v = sl.vessel;
  return `<div class="st-slothead">
    <button class="st-slotnav" data-act="slotprev" aria-label="Previous vessel">‹</button>
    <span class="st-slotart">${v ? vesselSVG(v.id, { size: v.size === 'big' ? 64 : 36, nooks: sl.nooks, roof: v.roof ? roofArt(sl.roof) : null }) : '<i class="st-noslot">+</i>'}</span>
    <span class="grow"><b>${v ? esc(v.name) : 'Empty slot'}</b><small>${esc(LAYER_WORD[sl.layer])} · ${sl.size === 'big' ? `long vessel, ${sl.nooks} nooks` : 'small vessel, 1 nook'}${sl.feature ? ' · ★ centrepiece spot' : ''}</small>${suitsHTML(sl.suits)}</span>
    <button class="st-slotnav" data-act="slotnext" aria-label="Next vessel">›</button>
  </div>`;
}
function foodPanelHTML(state, info, f) {
  const sl = info.slots[selSlot];
  if (!sl.vessel) return `${slotHeadHTML(info, sl)}<p class="note">Nothing stands here yet. <button class="btn small secondary" data-act="mode" data-id="vessel">Pick a vessel</button></p>`;
  const idle = new Set(f ? f.idleFoods : []);
  const nooks = sl.spots.map((spot, j) => {
    const c = state.channel.layout[spot];
    const key = cellKey(c);
    const dots = c && c.seedId ? `<span class="st-scoops" aria-hidden="true">${[1, 2, 3].map(k => `<i class="${k <= c.scoops ? 'on' : ''}"></i>`).join('')}</span>` : '';
    return `<button class="st-nook ${c ? 'full' : 'empty'} ${key && idle.has(key) ? 'idle' : ''}" data-spot="${spot}" aria-label="nook ${j + 1}: ${c ? esc(cellName(c)) + (c.scoops ? `, ${c.scoops} heap${c.scoops > 1 ? 's' : ''}` : '') : 'empty'}">
      ${c ? `<span class="st-pile">${camFoodSVG(c, { fill: heapFill(c), size: 46 })}</span>${dots}<small>${esc(c.treatId ? TREAT_BY_ID[c.treatId].name : FOOD_WORD[c.seedId])}</small>` : '<span class="st-plus1">+</span><small>empty</small>'}
      ${key && idle.has(key) ? '<span class="st-idle" aria-hidden="true">?</span>' : ''}
    </button>`;
  }).join('');
  return `${slotHeadHTML(info, sl)}
    <div class="st-nooks n${sl.nooks}">${nooks}</div>
    <div data-part="palette">${paletteHTML(state, f)}</div>
    <p class="note st-how" data-part="hint">${hintHTML(state)}</p>
    <div class="st-quick"><button class="btn small secondary" data-act="fillall">Fill empty nooks</button><button class="btn small secondary" data-act="clearall">Clear all</button>${canUndo(state) ? '<button class="btn small sun" data-act="undo">Undo</button>' : ''}</div>`;
}
function vesselPanelHTML(state, info) {
  const sl = info.slots[selSlot];
  const cards = info.kit.filter(k => k.vessel.size === sl.size).map(k => {
    const v = k.vessel, here = sl.vesselId === v.id;
    const status = sureTag('vessel:' + v.id, v.price) || (here ? '<em class="st-vst on">here</em>' : k.free > 0 ? `<em class="st-vst">${k.free} free</em>`
      : k.owned > 0 ? (k.canBuy ? `<em class="st-vst buy">+1 ${rewardHTML(v.price)}</em>` : `<em class="st-vst">all in use</em>`)
      : k.reason === 'needs_subscribers' ? `<em class="st-vst lock">${icon('lock')} ${fmtNum(v.subs)} fans</em>` : `<em class="st-vst buy">${rewardHTML(v.price)}</em>`);
    const lay = STREAM_LAYERS[sl.layer];
    const suits = { ground: v.suits.ground * lay.ground, perch: v.suits.perch * lay.perch, cling: v.suits.cling * lay.cling };
    return `<button class="st-vcard ${here ? 'on' : ''} ${k.owned ? '' : 'unowned'} ${k.reason === 'needs_subscribers' && !k.owned ? 'locked' : ''}" data-act="vessel" data-id="${v.id}" aria-pressed="${here}" title="${esc(v.desc)}">
      <span class="st-vart">${vesselSVG(v.id, { size: v.size === 'big' ? 110 : 60, nooks: sl.nooks, roof: v.roof ? roofArt(here ? sl.roof : null) : null })}</span>
      <b>${esc(v.name)}</b><small>${esc(v.material)}</small>${suitsHTML(suits)}${status}</button>`;
  }).join('');
  const out = sl.vessel ? `<button class="st-vcard out" data-act="vessel" data-id="">${'<span class="st-vart st-noslot">✕</span>'}<b>Take it away</b><small>leave the slot empty</small></button>` : '';
  let roof = '';
  if (sl.vessel && sl.vessel.roof) {
    const birds = info.roofBirds;
    roof = `<div class="st-roofs"><div class="label">Carve the bird on the roof <small class="note">(from my journal: that bird drops in a little more often)</small></div>
      <div class="st-roofrow">${['', ...birds].map(id => `<button class="st-roof ${(sl.roof || '') === id ? 'on' : ''}" data-act="roof" data-id="${id}" aria-pressed="${(sl.roof || '') === id}" aria-label="${id ? esc(birdName(id)) : 'plain carving'}">${id ? birdSVG(id, { size: 40, pose: 'perch', props: false }) : '<span class="st-plain">plain</span>'}</button>`).join('')}</div></div>`;
  }
  return `${slotHeadHTML(info, sl)}${roof}
    <p class="note st-how">Dots: how much ground-feeders, perchers and clingers like this vessel in this spot. Low dishes at the front suit ground-feeders; perchers and clingers like the back shelf.</p>
    <div class="st-vcards" role="group" aria-label="Vessels">${cards}${out}</div>`;
}
function decorPanelHTML(state, info) {
  const d = info.decorSpots[selDecor] || info.decorSpots[0];
  const cards = info.decor.map(x => {
    const on = d && d.decorId === x.decorId;
    return `<button class="st-dcard ${on ? 'on' : ''} ${x.owned ? '' : 'unowned'}" data-act="decor" data-id="${x.decorId}" aria-pressed="${!!on}" title="${esc(x.decor.desc)}">
      <span>${decorSVG(x.decorId, { size: 44, sign: info.sign })}</span><b>${esc(x.decor.name)}</b>${x.owned ? '' : sureTag('decor:' + x.decorId, x.price) || `<em class="st-vst buy">${rewardHTML(x.price)}</em>`}</button>`;
  }).join('');
  const hasSign = info.rig.decor.includes('wood_sign');
  return `<div class="st-slothead"><span class="grow"><b>Decorate the cam</b><small>${d ? `spot ${selDecor + 1} of ${info.decorSpots.length}, ${esc(LAYER_WORD[d.layer])}` : ''} · tap a + on the cam to pick a spot</small></span></div>
    <p class="note st-how">Just for looks: decor never changes who comes or what the stream earns. It is mine.</p>
    <div class="st-vcards decor">${cards}<button class="st-dcard out" data-act="decor" data-id=""><span class="st-noslot">✕</span><b>Clear spot</b></button></div>
    ${hasSign ? `<div class="st-signrow"><label class="label" for="st-sign">The carved sign says</label><div class="row"><input id="st-sign" class="st-input" maxlength="24" value="${esc(info.sign)}" placeholder="Free seeds!"><button class="btn small" data-act="savesign">Carve</button></div></div>` : ''}`;
}
function panelHTML(state, info, f) {
  if (mode === 'vessel') return vesselPanelHTML(state, info);
  if (mode === 'decor') return decorPanelHTML(state, info);
  if (mode === 'place') return chipsHTML(state, info);
  return foodPanelHTML(state, info, f);
}
function paletteHTML(state, forecast) {
  const seeds = ITEMS.filter(i => i.category === 'seed');
  const used = forecast.units;
  const chip = (kind, id, art, name, stockText, warn, title) => `<button class="st-chip ${sel.kind === kind && sel.id === id ? 'on' : ''} ${warn ? 'short' : ''}" data-act="pick" data-kind="${kind}" data-id="${id}" aria-pressed="${sel.kind === kind && sel.id === id}"${title ? ` title="${esc(title)}"` : ''}>
      <span class="st-chipart">${art}</span><span class="st-chipname">${esc(name)}</span><small>${stockText}</small></button>`;
  const parts = seeds.map(it => {
    if (it.free) return chip('seed', it.id, camFoodSVG({ seedId: it.id, scoops: 3 }, { size: 40 }), 'Mixed', 'free');
    const have = state.pantry[it.id] || 0, need = used[it.id] || 0;
    return chip('seed', it.id, camFoodSVG({ seedId: it.id, scoops: 3 }, { size: 40, fill: have ? 1 : 0.4 }), FOOD_WORD[it.id],
      need ? (need > have ? `short ${need - have}` : `${fmtNum(need)} of ${fmtNum(have)}`) : `${fmtNum(have)} in stock`, need > have,
      need ? `${count(need, 'scoop')} out, ${have} in the pantry` : '');
  });
  for (const t of STREAM_TREATS) {
    const have = state.treats[t.id] || 0, need = forecast.treats[t.id] || 0;
    parts.push(chip('treat', t.id, camFoodSVG({ treatId: t.id }, { size: 40 }), t.name, need ? (need > have ? `buy · ${t.price.coins}c` : `${need} of ${have}`) : `${have} on shelf`, need > have));
  }
  parts.push(`<button class="st-chip erase ${sel.kind === 'erase' ? 'on' : ''}" data-act="pick" data-kind="erase" data-id="erase"><span class="st-chipart st-eraser">✕</span><span class="st-chipname">Clear</span><small>take back</small></button>`);
  return `<div class="st-palette" role="toolbar" aria-label="Foods">${parts.join('')}</div>`;
}
/** One short line under the foods: what a tap does, and who the picked food is for. */
function hintHTML(state) {
  if (sel.kind === 'erase') return '<span class="st-food">Tap a nook to clear it. Seed goes back to the pantry.</span>';
  const p = foodProfile(state, sel.kind, sel.id);
  const who = p.eaters.length ? `${p.eaters.slice(0, 2).map(b => esc(b.name.split(' ').pop().toLowerCase())).join(', ')}${p.eaters.length > 2 ? ` +${p.eaters.length - 2}` : ''}` : '<b class="st-warnword">nobody here eats it yet</b>';
  const tags = SHOW_WORD(p.show).slice(0, 2);
  const tap = sel.kind === 'treat' ? 'tap a nook' : 'tap a nook, again to heap it';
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
  if (w.kind === 'slow') return `The ${keyName(w.food)} will outlast the other nooks.`;
  return w.text;
}
/** The three headline readouts right under the cam, so every tap shows its effect. */
const AWAY_LINE = "The feeder cam waits at home while you're out in the wild.";   // 1.29.0: no new stream on an expedition (a stay can go live)
/** A place's name for the studio's lines ("the English Hedgerow"). */
/** One form for the trip's extra buzz everywhere: "trip buzz +50%". */
const buzzWord = (b = E.TUNING.stream.awayBuzz) => `trip buzz +${Math.round((b - 1) * 100)}%`;
const placeName = id => { const r = REGIONS.find(x => x.id === id); return r ? `the ${r.name}` : 'your trip'; };
/** On a stay, one line above the cam before going live: where you'd be live from and when it ends (a live countdown). */
function tripSoonHTML(state, now) {
  const st = state.trip;
  if (!E.awayFromHome(state) || E.onExpedition(state) || !st || !st.endsAt) return '';
  return `<p class="st-tripline st-tripsoon">${icon('studio')} Live from ${esc(placeName(E.porchRegionOf(state)))} · ends with your trip in <span data-exp="${st.endsAt}">${fmtDuration(st.endsAt - now)}</span></p>`;
}
/** On a stay the fans and profit readouts already count the trip buzz: a small tag in the sticker's colour says so. */
const buzzMark = f => (f.buzz > 1 ? `<i class="st-buzzmark" title="${buzzWord(f.buzz)}">+${Math.round((f.buzz - 1) * 100)}%</i>` : '');
function miniHTML(f) {
  if (f.reason === 'away') return `<span class="st-mnote">${AWAY_LINE}</span>`;
  if (f.reason === 'empty_layout') return '<span class="st-mnote">Pick a food, then tap a nook.</span>';
  if (f.reason === 'no_guests') return '<span class="st-mwarn">! nobody here eats this</span>';
  return `<span data-fk="lasts"><small>lasts</small><b>~${hoursShort(f.estMs)}</b></span><span data-fk="birds"><small>birds</small><b>${fmtRate(f.perHour)}/h</b></span><span data-fk="fans"><small>fans${buzzMark(f)}</small><b>+${fmtNum(Math.round(f.fans))}</b></span><span data-fk="earn" class="${f.net < 0 ? 'st-neg' : ''}"><small>profit${buzzMark(f)}</small><b>${icon('coin')}${signed(f.net)}</b></span>`;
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
/** The foods out, each with its price and pay per scoop (the details behind the bet). */
function foodsUsedHTML(state, f) {
  const rows = Object.entries(f.units).map(([id, n]) => { const p = foodProfile(state, 'seed', id); return `<li><b>${esc(FOOD_WORD[id])}</b> ${count(n, 'scoop')} · ${p.cost ? `${cents(p.cost)}c a scoop` : 'free'}, earns ${cents(p.pay)}c a scoop eaten</li>`; })
    .concat(Object.entries(f.treats).map(([id, n]) => { const t = TREAT_BY_ID[id]; return `<li><b>${esc(t.name.toLowerCase())}</b> ×${n} · ${t.price.coins}c each</li>`; }));
  return rows.length ? `<ul class="st-fused">${rows.join('')}</ul>` : '';
}
/** The forecast's own suggestions: each one was tried through the same forecast, so the numbers agree with it. */
function adviceHTML(f) {
  if (!f.advice || !f.advice.length) return '';
  return `<div class="st-advice">${f.advice.slice(0, 2).map((a, i) => {
    const g = a.gain, bits = [g.coins ? `${signed(g.coins)} coin${Math.abs(Math.round(g.coins)) === 1 ? '' : 's'}` : '', g.fans ? `${signed(g.fans)} fan${Math.abs(Math.round(g.fans)) === 1 ? '' : 's'}` : '', Math.abs(g.birds) >= 0.5 ? `${signed(g.birds)} birds/h` : ''].filter(Boolean);
    return `<div class="st-adv"><span class="grow">${icon('star')} ${esc(a.text)}<small>${bits.join(' · ')}</small></span><button class="btn small sun" data-act="advice" data-i="${i}">Try it</button></div>`;
  }).join('')}</div>`;
}
let fcMore = false;
let lastAdvice = [];   // the advice shown, so "Try it" applies exactly what was promised   // the full forecast is open (kept across taps)
function forecastHTML(state, f) {
  if (f.reason === 'empty_layout') return `<div class="st-fc empty"><p class="note">${esc(f.tips[0] || 'Pick a food, then tap a nook.')}</p></div>`;
  const known = id => !!(state.journal[id]?.seenHome || state.journal[id]?.seenAway || state.channel.guestbook[id]);
  const often = g => (g.perHour >= 6 ? 'lots' : g.perHour >= 1.5 ? 'often' : g.perHour >= 0.3 ? 'sometimes' : g.rarity >= 3 ? 'rare chance' : 'now and then');
  const hearts = Math.max(1, Math.min(5, Math.round((f.appeal - 0.6) / 0.25)));
  const n = f.rig.open.filter(Boolean).length;
  const seats = Math.round(f.peakOnStage);
  const rare = f.rareChance >= 0.95 ? `~${fmtRate(f.rareChance)}` : f.rareChance >= 0.3 ? 'maybe 1' : f.rareChance >= 0.05 ? 'a long shot' : 'unlikely';
  if (!f.guests.length) return `<div class="st-fc dead"><p class="st-fwarn dead">! None of my birds eat this. Try mixed seed or sunflower.</p></div>`;
  const shown = f.guests.slice(0, 6);
  // birds I have never met stay a mystery: a silhouette and a question mark, so who turns up is still a surprise
  const shortName = id => { const w = birdName(id).split(' '); return w.length > 2 ? w.slice(-2).join(' ') : w.join(' '); };
  const guests = shown.map(g => known(g.speciesId)
    ? `<span class="st-fg ${g.rarity >= 3 ? 'rare' : ''}" title="${esc(birdName(g.speciesId))} (${esc(STYLE_WORD[E.streamStyle(g.speciesId)])})"><span class="st-fgb">${birdSVG(g.speciesId, { size: 40 })}</span><span class="st-fgt"><b>${esc(shortName(g.speciesId))}</b><small>${often(g)}</small></span></span>`
    : `<span class="st-fg mystery" title="someone new"><span class="st-fgb unknown">${birdSVG(g.speciesId, { size: 40 })}<i class="st-q">?</i></span><span class="st-fgt"><b>someone new</b><small>${often(g)}</small></span></span>`).join('');
  const warns = f.warnings.slice(0, 2).map(w => `<p class="st-fwarn ${w.kind}">${w.kind === 'loss' ? icon('coin') : '!'} ${esc(warnShort(w))}</p>`).join('');
  const sty = f.styles || {};
  const styleBar = `<div class="st-stylebar" aria-label="who the setup suits">${STREAM_STYLES.map(k => `<i class="s-${k}" style="flex:${Math.max(0.04, sty[k] || 0).toFixed(3)}" title="${Math.round((sty[k] || 0) * 100)}% ${esc(STYLE_WORD[k])}s"><span>${(sty[k] || 0) >= 0.16 ? `${Math.round((sty[k] || 0) * 100)}% ${k === 'perch' ? 'perchers' : k === 'cling' ? 'clingers' : 'ground'}` : ''}</span></i>`).join('')}</div>`;
  return `<div class="st-fc ${f.warnings.some(w => w.kind === 'dead') ? 'dead' : ''}">
    <div class="st-fchead"><span class="label">Who might come</span><span class="note">${f.mood ? `${esc(f.mood)} chat` : ''}</span></div>
    <div class="st-fguests">${guests}${f.guests.length > 6 ? `<span class="st-hmore">+${f.guests.length - 6}</span>` : ''}</div>
    ${styleBar}
    <div class="st-fbig">
      <span data-fk="rare"><small>rare guests</small><b>${esc(rare)}</b></span>
      <span><small>busy at first</small><b>${seats} of ${n}</b></span>
      <span data-fk="appeal"><small>viewers</small><b class="st-hearts" aria-label="${hearts} of 5">${'♥'.repeat(hearts)}<i>${'♥'.repeat(5 - hearts)}</i></b></span>
    </div>
    ${warns}
    ${adviceHTML(f)}
    <details class="st-fmore" ${fcMore ? 'open' : ''}><summary>The full forecast</summary>
      ${betHTML(f)}
      <div class="st-fnums">
        <span><small>birds an hour</small><b>~${fmtRate(f.perHour)}</b></span>
        <span><small>clip chances</small><b>${esc(f.clipWord)}</b></span>
        <span><small>squirrel visits</small><b>${f.crashes >= 1.5 ? `~${Math.round(f.crashes)}` : f.crashes >= 0.5 ? 'maybe 1' : 'unlikely'}</b></span>
        <span><small>viewer appeal</small><b>${esc(f.appealWord)}</b><em>${f.rig.charm ? `+${Math.round(f.rig.charm * 100)}% cute vessels` : ''}</em></span>
      </div>
      ${foodsUsedHTML(state, f)}
      ${f.warnings.map(w => `<p class="st-fwarn long ${w.kind}">${esc(w.text)}</p>`).join('')}
      ${f.tips.map(t => `<p class="st-ftip">${icon('star')} ${esc(t)}</p>`).join('')}
    </details>
  </div>`;
}
/** What going live will buy, in plain words: seed comes in paper bags at full price; a treat costs its shop price. */
function shortWords(f) {
  const seeds = Object.entries(f.missing).map(([id, n]) => `${count(n, 'scoop')} of ${FOOD_WORD[id]}`);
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
  if (f.reason === 'away') return `<div class="st-gobar"><button class="btn berry st-golive" disabled>${icon('studio')} Go live</button></div>
    <p class="note center st-uses st-away">${AWAY_LINE}</p>`;
  if (f.reason) return `<div class="st-gobar"><button class="btn berry st-golive" disabled>${icon('studio')} Go live</button></div>`;
  const can = f.ready || E.canAfford(state, f.buyPrice);
  const risky = f.warnings.filter(w => w.kind === 'dead' || w.kind === 'loss');
  const free = Object.keys(f.units).every(id => ITEM_BY_ID[id].free) && !Object.keys(f.treats).length;
  if (confirmLive && risky.length && can) return `<div class="st-confirm paper">
      <p class="st-ctitle">Go live with this setup?</p>
      ${risky.map(w => `<p class="st-fwarn">${w.kind === 'loss' ? icon('coin') : '!'} ${esc(w.text)}</p>`).join('')}
      <div class="st-cbtns"><button class="btn secondary" data-act="golive-no">Change it</button><button class="btn berry" data-act="golive-yes">${icon('studio')} Go live anyway</button></div>
    </div>`;
  const w = shortWords(f);
  return `<div class="st-gobar"><button class="btn berry st-golive ${risky.length ? 'risky' : ''}" data-act="golive" ${risky.length ? 'data-risky="1"' : ''} ${can ? '' : 'disabled'}>${icon('studio')} Go live${f.ready ? '' : ` · buy for ${fmtNum(f.buyPrice.coins)}`}</button></div>
    <p class="note center st-uses">${f.ready ? `Uses ${count(f.totalUnits, 'scoop')}${free ? ' of free mixed seed' : ' from the pantry'}${Object.keys(f.treats).length ? ' and the treats' : ''}. Leftovers come back.` : can ? `Short of ${esc(w.list)}: bought as you go live.${buyNote(f)}` : `Short of ${esc(w.list)} and not enough coins: use what is in the pantry.`}</p>`;
}
/** The bar at the bottom: Go live, and Done in front of it while one part is open. */
function goBarHTML(state, f) {
  const html = goLiveHTML(state, f), bar = '<div class="st-gobar">';
  return mode ? html.replace(bar, `<div class="st-gobar two ${f.reason || f.ready ? '' : 'priced'}"><button class="btn secondary st-done" data-act="done">Done</button>`) : html;
}
function fixSel(info) {
  if (selSlot < 0 || selSlot >= info.slots.length) {
    const front = info.slots.findIndex(s => s.layer === 'front' && s.vessel);
    selSlot = front >= 0 ? front : 0;
  }
  if (selDecor >= info.decorSpots.length) selDecor = 0;
}
const listWords = (names, n) => names.slice(0, n).join(', ') + (names.length > n ? ` +${names.length - n}` : '');
/** The setup in four lines: what is out now, each one a way in to change it. */
function rowsHTML(state, info) {
  const count = {};
  for (const c of state.channel.layout) if (c) { const k = cellKey(c); count[k] = (count[k] || 0) + 1; }
  const foods = Object.keys(count).sort((a, b) => count[b] - count[a]);
  const first = state.channel.layout.find(c => c && cellKey(c) === foods[0]);
  const vessels = info.rig.vessels.filter(Boolean), decor = info.rig.decor.filter(Boolean);
  const v = VESSEL_BY_ID[vessels[0]];
  const more = info.locations.some(o => !o.unlocked && o.canUnlock) || E.stageOptions(state).some(o => !o.unlocked && o.canUnlock);
  const rows = {
    food: [first ? camFoodSVG(first, { size: 44, fill: 1 }) : '', foods.length ? listWords(foods.map(keyName), 2) : 'nothing yet'],
    vessel: [v ? vesselSVG(v.id, { size: v.size === 'big' ? 48 : 32, nooks: v.size === 'big' ? 3 : 1, roof: v.roof ? roofArt(info.rig.roofs[info.rig.vessels.indexOf(v.id)]) : null }) : '', vessels.length ? listWords(vessels.map(id => VESSEL_BY_ID[id].name), 1) : 'nothing yet'],
    decor: [decor.length ? decorSVG(decor[0], { size: 36, sign: info.sign }) : '', decor.length ? `${decor.length} of ${info.decorSpots.length} spots` : 'nothing yet'],
    place: [icon('travel'), `${(LOCATION_BY_ID[info.location] || LOCATION_BY_ID.backyard).name}, ${info.stage.name}`],
  };
  return `<div class="st-rows">${STEPS.map(([k, l]) => `<button class="st-row" data-act="mode" data-id="${k}"><span class="st-rowart">${rows[k][0]}</span><b>${l}</b><span class="st-rownow">${esc(rows[k][1])}${k === 'place' && more ? '<em>something new to get</em>' : ''}</span><i aria-hidden="true">›</i></button>`).join('')}</div>`;
}
const canUndo = state => undo && undo.length === state.channel.layout.length;
function readyHTML(state) {
  return `<div class="st-ready"><button class="btn secondary" data-act="readymade">Fill it for me<small>from my pantry, nothing to buy</small></button>${canUndo(state) ? '<button class="btn small sun" data-act="undo">Undo</button>' : ''}</div>`;
}
/** The food out now can go on air: some bird eats it, and it is in the pantry or I can pay for it. */
const canAir = (state, f) => !f.reason && (f.ready || E.canAfford(state, f.buyPrice));
/**
 * A ready-made spread from what is in the pantry: each food in turn over as many nooks as the stock covers, the rest free
 * mixed seed, all weighed by the same forecast and score as its own advice. Null when what is out does as well or better,
 * or when nothing can be laid out.
 */
export function readyMade(state) {
  const st = E.setupInfo(state).stage, open = E.setupInfo(state).slots.flatMap(sl => (sl.vessel ? sl.spots : []));
  const score = f => (f.reason ? -Infinity : f.net + 0.3 * f.fans);
  const now = E.streamForecast(state);
  let best = null, top = canAir(state, now) ? score(now) : -Infinity;
  for (const it of ITEMS.filter(i => i.category === 'seed')) {
    for (const scoops of [2, E.TUNING.stream.maxScoops]) {
      const nooks = it.free ? open.length : Math.min(open.length, Math.floor((state.pantry[it.id] || 0) / (scoops * st.scoop)));
      if (!nooks) continue;
      const spots = state.channel.layout.map(() => null);
      open.forEach((spot, i) => { spots[spot] = { seedId: i < nooks ? it.id : 'mixed_seed', scoops }; });
      const f = E.streamForecast(state, { spots });
      if (f.ready && score(f) > top + 1) { best = spots; top = score(f); }
    }
  }
  return best;
}
/** While one part is open: the first thing the forecast would warn about, in a line under the picture. */
const stepWarnHTML = f => (!f.reason && f.warnings.length ? `<p class="st-fwarn">! ${esc(warnShort(f.warnings[0]))}</p>` : '');
function setupHTML(state, now) {
  const info = E.setupInfo(state);
  fixSel(info);
  const f = E.streamForecast(state, { advice: !mode });
  lastAdvice = f.advice || [];
  const st = info.stage;
  const fresh = justUnlocked === st.id;
  const cam = `<div class="st-camwrap">${fresh ? '<span class="stamp st-newstage">new setup!</span>' : ''}<div data-part="scene">${setupSceneHTML(state, info, now)}</div></div>`;
  const mini = `<div class="st-mini" data-part="mini">${miniHTML(f)}</div>`;
  if (mode) return `<section class="st-setup paper step" data-step="${mode}">
    <h3 class="sr-only">Set up the cam</h3>
    <div class="st-pin"><div class="st-pinrow">${cam}${mini}</div><div data-part="warn">${stepWarnHTML(f)}</div></div>
    <div class="st-modes" role="tablist" aria-label="What to set up">${STEPS.map(([k, l]) => `<button class="st-mode" role="tab" aria-selected="${mode === k}" data-act="mode" data-id="${k}">${l}</button>`).join('')}</div>
    <div class="st-panel" data-part="panel">${panelHTML(state, info, f)}</div>
    <div data-part="golive">${goBarHTML(state, f)}</div>
  </section>`;
  return `<section class="st-setup paper ${fresh ? 'fresh' : ''}">
    <i class="tape mint"></i>
    <h3 class="st-mtitle">Set up the cam</h3>
    ${tripSoonHTML(state, now)}
    ${cam}
    <p class="st-locnote note">Tap a vessel to fill it.</p>
    ${mini}
    <div data-part="rows">${rowsHTML(state, info)}</div>
    <div data-part="ready">${readyHTML(state)}</div>
    <div data-part="forecast">${forecastHTML(state, f)}</div>
    <div data-part="golive">${goLiveHTML(state, f)}</div>
  </section>`;
}

function pantryHTML(state) {
  const p = E.pantryInfo(state);
  const jars = p.stock.map(s => `<span class="st-jarcell ${s.units ? '' : 'none'}" title="${esc(ITEM_BY_ID[s.seedId].name)}">${camFoodSVG({ seedId: s.seedId, scoops: 3 }, { size: 44, fill: s.units ? Math.min(1, 0.35 + s.units / 500) : 0.2 })}<b>${fmtNum(s.units)}</b><small>${esc(FOOD_WORD[s.seedId])}</small></span>`).join('');
  const treats = p.treats.map(t => `<span class="st-jarcell ${t.count ? '' : 'none'}">${treatSVG(t.treatId, { size: 40 })}<b>${t.count}</b><small>${esc(TREAT_BY_ID[t.treatId].name)}</small></span>`).join('');
  const pct = Math.min(100, p.used / p.capacity * 100);
  return `<section class="st-pantry paper kraft tilt-l">
    <i class="tape"></i>
    <div class="row"><h3 class="st-mtitle grow">Pantry <small>${esc(p.name)}</small></h3><button class="btn small secondary" data-go="shop" data-cat="seed">Buy seed</button></div>
    <div class="st-pbar ${p.over ? 'over' : ''}"><i style="width:${pct.toFixed(1)}%"></i><span>${p.over ? `full · ${fmtNum(p.capacity)} scoops + ${fmtNum(p.over)} squeezed in` : `${fmtNum(p.used)} / ${fmtNum(p.capacity)} scoops`}</span></div>
    ${p.over ? `<p class="note st-pover">Stream leftovers always come home, so ${count(p.over, 'scoop is', 'scoops are')} stacked on top of a full pantry. Nothing is lost: use them up first, or get more room, before buying more seed.</p>` : ''}
    <div class="st-jars">${jars}</div>
    <div class="st-jars treats">${treats}</div>
    ${p.next ? `<div class="st-pnext"><span class="grow"><b>${esc(p.next.name)}</b>: room for ${fmtNum(p.next.capacity)} scoops${p.next.level === 2 ? ' and bulk crates' : ''}</span><button class="btn small ${p.next.affordable ? 'sun' : 'secondary'}" data-act="pantryup" ${p.next.affordable ? '' : 'disabled'}>Build · ${rewardHTML(p.next.price)}</button></div>` : '<p class="note">The seed barn: room for everything.</p>'}
  </section>`;
}
/** What the channel grows into next: the next setup, the next place to film, the next vessel. */
function growHTML(state, info) {
  const rows = [];
  const ring = (have, need) => { const pct = Math.min(1, have / Math.max(1, need)); return `<span class="st-ring" style="--p:${(pct * 100).toFixed(0)}"><i>${Math.round(pct * 100)}%</i></span>`; };
  const o = E.stageOptions(state).find(x => !x.unlocked);
  if (o) {
    const st = o.stage;
    rows.push(`<div class="st-nextstage"><span class="grow"><b>Next setup: ${esc(st.name)}</b><br><span class="note">${st.slots.length} vessels on ${st.slots.some(s => s.layer === 'back') ? 'two layers' : 'one layer'}, ${st.n} nooks · ${o.reason === 'needs_subscribers' ? `${fmtNum(info.subscribers)} / ${fmtNum(st.subs)} fans` : o.canUnlock ? 'ready!' : 'save up'}</span></span>
      ${o.reason === 'needs_subscribers' ? ring(info.subscribers, st.subs) : `<button class="btn small ${o.canUnlock ? 'sun' : 'secondary'} ${sureKey === 'stage:' + st.id ? 'sure' : ''}" data-act="unlockstage" data-id="${st.id}" ${o.canUnlock ? '' : 'disabled'}>${sureKey === 'stage:' + st.id ? 'Tap again: ' : 'Get · '}${rewardHTML(st.price)}</button>`}</div>`);
  }
  const si = E.setupInfo(state);
  const lo = si.locations.find(x => !x.unlocked);
  if (lo) {
    const l = lo.location;
    rows.push(`<div class="st-nextstage"><span class="grow"><b>Film at the ${esc(l.name)}</b><br><span class="note">${esc(l.desc)} · ${lo.reason === 'needs_subscribers' ? `${fmtNum(info.subscribers)} / ${fmtNum(l.subs)} fans` : lo.canUnlock ? 'ready!' : 'save up'}</span></span>
      ${lo.reason === 'needs_subscribers' ? ring(info.subscribers, l.subs) : `<button class="btn small ${lo.canUnlock ? 'sun' : 'secondary'} ${sureKey === 'loc:' + l.id ? 'sure' : ''}" data-act="unlockloc" data-id="${l.id}" ${lo.canUnlock ? '' : 'disabled'}>${sureKey === 'loc:' + l.id ? 'Tap again: ' : 'Get · '}${rewardHTML(l.price)}</button>`}</div>`);
  }
  const nv = si.kit.filter(k => !k.owned).sort((a, b) => a.vessel.subs - b.vessel.subs)[0];
  if (nv) rows.push(`<div class="st-nextstage"><span class="st-gart">${vesselSVG(nv.vessel.id, { size: nv.vessel.size === 'big' ? 64 : 34, nooks: nv.vessel.size === 'big' ? 3 : 1 })}</span><span class="grow"><b>New vessel: ${esc(nv.vessel.name)}</b><br><span class="note">${nv.reason === 'needs_subscribers' ? `at ${fmtNum(nv.vessel.subs)} fans` : `in the Vessels drawer, ${esc(nv.vessel.material)}`}</span></span></div>`);
  return rows.length ? `<section class="st-growbox paper"><h3 class="st-mtitle">Growing the buffet</h3>${rows.join('')}</section>` : '';
}

// ----- the live cam -----
const STAND = 9;   // how far above a nook's base (vessel units) a guest's feet are: on the rim and the heap, not in it
function birdBox(stage, vessels, b, i = 0, perch = null) {
  const p = perch || camSpotPoint(stage, vessels, b.spot);
  // birds sharing a nook stand side by side, the later ones a step further back on the rim (higher, a touch smaller)
  const side = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2);
  const shrink = (1 - 0.08 * Math.min(2, i)) * (p.layer === 'back' ? 0.92 : 1);   // the back shelf is further from the lens
  const sz = camBirdW(b.speciesId, p.s) * shrink / 4;   // % of the scene width, by the species' real size
  const flip = perch ? p.x > 200 : side ? side > 0 : hash01(String(b.id ?? b.at) + 'f') > 0.5;
  // feet on the heap's front shoulder, just above the vessel rim: perched on the food, never sunk into it
  const lift = perch ? 0 : STAND * p.s;
  return { left: (p.x + side * p.w * 0.7) / 4, top: (p.y - lift - 5 * p.s * Math.min(2, i)) / 3, w: sz, len: camBirdLen(b.speciesId, p.s * shrink), layer: p.layer, flip, i };
}
/** How many birds the cam draws at once on a setup (the rest are counted but wait just out of shot): a calm picture. */
const CAST_CAP = { tray: 3, log_table: 5, stump_spread: 6, garden_buffet: 7, grand_banquet: 8 };
/** Who is drawn on the cam: on a long vessel about one bird for every other nook in the wide shot (one a nook up
 *  close), one on a small vessel, and never more than the setup's cap. Birds never stand on top of each other: one
 *  that would overlap a bird already drawn (by more than a little) waits on a perch of the stand instead (a rail
 *  end, the log between vessels), or just out of shot. So a crowd reads as individuals with room around them
 *  rather than a heap of stickers. The earliest arrivals keep their place. */
function camCast(si, wide = false) {
  const st = si.stage, perSlot = new Map(), perSpot = new Map(), out = new Map(), placed = [], waiting = [];
  const cap = (CAST_CAP[st.id] || 5) + (wide ? 0 : 1);
  const birds = si.birds.slice().sort((a, b) => (a.landedAt ?? a.at) - (b.landedAt ?? b.at) || String(a.id).localeCompare(String(b.id)));
  const clear = (box) => placed.every(q => q.layer !== box.layer || Math.abs(q.left - box.left) * 4 >= (q.len + box.len) / 2 * 0.78);
  for (const b of birds) {
    if (out.size >= cap) break;
    const k = st.spotSlot[b.spot];
    if (k === undefined) continue;
    const sl = st.slots[k], c = perSlot.get(k) || 0;
    const slotCap = sl.size === 'big' ? (wide ? Math.ceil(sl.nooks * 0.6) : sl.nooks) : 1;
    const i = perSpot.get(b.spot) || 0;
    const box = birdBox(st, si.vessels, b, 0);
    if (c >= slotCap || i >= 1 || !clear(box)) { waiting.push(b); continue; }
    perSlot.set(k, c + 1); perSpot.set(b.spot, i + 1); placed.push(box);
    out.set(String(b.id ?? `${b.speciesId}@${b.at}`), { b, i: 0 });
  }
  // the overflow waits its turn on the stand, in the open
  const perches = camPerchPoints(st).map((p, n) => ({ ...p, n }));
  for (const b of waiting) {
    if (out.size >= cap || !perches.length) break;
    const at = perches.findIndex(p => clear(birdBox(st, si.vessels, b, 0, p)));
    if (at < 0) continue;
    const p = perches.splice(at, 1)[0];
    placed.push(birdBox(st, si.vessels, b, 0, p));
    out.set(String(b.id ?? `${b.speciesId}@${b.at}`), { b, i: 0, perch: p });
  }
  return out;
}
/** A stream on hold while you are out in the wild (1.29.0): the cam is frozen where it was, nothing ticks, and it picks
 *  up again when you are home. Monti: "Expeditions should pause all grants and streams." */
function holdHTML(state, si) {
  const st = si.stage;
  const loc = LOCATION_BY_ID[si.location] || LOCATION_BY_ID.backyard;
  const foods = si.spots.map(s => (s ? { cell: s.cell, fill: bucket(s.pct) } : null));
  const total = si.spots.reduce((a, s) => a + (s ? s.units : 0), 0);
  return `<section class="st-live st-hold paper">
    <i class="tape pink"></i>
    <div class="st-tv"><div class="st-tvscreen on">
      ${camSceneHTML(state, { stage: st, vessels: si.vessels, roofs: si.roofs, decor: si.decor, sign: si.sign, location: si.location, foods, mode: 'hold', regionId: si.region }, si.startedAt + si.elapsedMs)}
      <span class="st-onair hold"><i></i>ON HOLD</span>
      <span class="st-loctag">${esc(loc.name)}</span>
      <span class="stamp st-holdstamp">back soon</span>
    </div></div>
    <p class="st-holdline">On hold${si.remainingMs > 0 ? `, with ~${hoursShort(si.remainingMs)} left` : ''}. It picks up when you're home.</p>
    <p class="note st-holdnote">The cam waits just as it was, with the food still out.</p>
    <div class="st-livestats">
      <span><small>aired</small><b>${hoursShort(si.elapsedMs)}</b></span>
      <span><small>guests</small><b>${fmtNum(si.guestCount)} · ${si.species} kind${si.species === 1 ? '' : 's'}</b></span>
      <span><small>new fans</small><b>+${Math.floor(si.subs)}</b></span>
      <span><small>earned</small><b>${icon('coin')}<em>${fmtNum(si.coins)}</em></b></span>
    </div>
    <div class="st-seedbar"><span class="note">food left</span><span class="st-sbar"><i style="width:${(si.unitsLeft / Math.max(1, total) * 100).toFixed(1)}%"></i></span><span class="note">${Math.round(si.unitsLeft)} / ${Math.round(total)} scoops</span></div>
  </section>`;
}
function liveHTML(state, now) {
  const si = E.streamInfo(state, now);
  if (si.paused) return holdHTML(state, si);
  const st = si.stage;
  const loc = LOCATION_BY_ID[si.location] || LOCATION_BY_ID.backyard;
  const foods = si.spots.map(s => (s ? { cell: s.cell, fill: bucket(s.pct) } : null));
  // 1.29.0: live from a trip porch (its birds, extra buzz, ends with the trip), or a home stream carrying on while you travel
  const trip = si.region ? `<p class="st-tripline">${icon('star')} Live from ${esc(placeName(si.region))}: somewhere new, so ${buzzWord(si.buzz)}.${si.tripEndsAt ? ` Ends with your trip in <span data-exp="${si.tripEndsAt}">${fmtDuration(si.tripEndsAt - now)}</span>.` : ''}</p>`
    : E.awayFromHome(state) ? '<p class="note st-tripline home">Still streaming from home while you travel.</p>' : '';
  return `<section class="st-live paper">
    <i class="tape pink"></i>
    <div class="st-tv"><div class="st-tvscreen on">
      ${camSceneHTML(state, { stage: st, vessels: si.vessels, roofs: si.roofs, decor: si.decor, sign: si.sign, location: si.location, foods, mode: 'live', regionId: si.region }, now)}
      <span class="st-onair live"><i></i>LIVE</span>${si.region ? `<span class="st-buzztag">${buzzWord(si.buzz)}</span>` : ''}
      <span class="st-watch">${icon('eye')}<b data-t="viewers">${si.viewers}</b></span>
      <span class="st-loctag">${esc(loc.name)}</span>
      <span class="st-camtag" data-t="camtag">cam 1</span>
      <span class="st-clipflash" data-t="clipflash"></span>
      <span class="cam-crash" data-t="crash"></span>
      ${onAirUntil > now ? `<span class="stamp st-onairstamp">on air! · ~${hoursText(si.remainingMs)}</span>` : ''}
    </div></div>
    ${trip}
    <div class="st-chatbox"><div class="label">Live chat <span class="st-chatn" data-t="chatn"></span></div><ul class="st-chatlog" aria-live="off"></ul></div>
    <div class="st-livestats">
      <span><small>on air</small><b data-t="elapsed"></b></span>
      <span><small>at the dishes</small><b data-t="onstage"></b></span>
      <span><small>crashers</small><b data-t="critters"></b></span>
      <span><small>guests</small><b data-t="guests"></b></span>
      <span><small>new fans</small><b data-t="subsgain"></b></span>
      <span><small>earned</small><b>${icon('coin')}<em data-t="tips"></em></b></span>
    </div>
    <div class="st-seedbar"><span class="note" data-t="timer">food left</span><span class="st-sbar"><i data-t="seedbar"></i></span><span class="note" data-t="seedleft"></span></div>
    <p class="note st-wrapnote" data-t="wrap"></p>
    <div class="st-bestclip" data-t="bestclip"></div>
    <button class="btn small secondary st-endbtn" data-act="endstream">Wrap up early (leftovers back to the pantry)</button>
  </section>`;
}
// ----- the live chat: reacts to what happens on the cam (engine log), never repeats itself for a while -----
/** One line of chat. `bird` is pictured beside it, in the look it wears on the cam. */
function chatAdd(log, who, text, bird, cls = '', ago = '', art = '') {
  if (!log || !text) return;
  const look = bird && bird.poseSeed !== undefined ? E.lookOf(bird.speciesId, bird.poseSeed, bird.at) : '';
  const pic = art || (bird ? birdSVG(bird.speciesId, { size: 26, variant: look || undefined }) : '');
  const li = h(`<li class="st-cl ${cls}">${pic ? `<span class="st-nbird">${pic}</span>` : ''}<span><b>${esc(who)}</b> ${esc(text)}${ago ? ` <i class="st-ago">${esc(ago)}</i>` : ''}</span></li>`);
  log.appendChild(li);
  while (log.children.length > 30) log.firstElementChild.remove();
  log.scrollTop = log.scrollHeight;
}
/** Pick a line from a pool that has not been said recently (deterministic for a given seed). Lines are compared by
 *  their shape (names and numbers blanked), so "welcome back Blue Jay" and "welcome back Mourning Dove" count as a repeat. */
const shapeOf = line => line.replace(/[A-Z][A-Za-z'-]+(?: [A-Z][A-Za-z'-]+)*/g, 'N').replace(/\ban N/g, 'a N').replace(/\d+/g, '#');
function fresh(pool, seed) {
  if (!pool.length) return '';
  const start = Math.floor(hash01(String(seed)) * pool.length);
  for (let k = 0; k < pool.length; k++) {
    const line = pool[(start + k) % pool.length], sh = shapeOf(line);
    if (!chat.recent.includes(sh)) { chat.recent.push(sh); if (chat.recent.length > 70) chat.recent.shift(); return line; }
  }
  return '';
}
const STYLE_LINES = {
  ground: [nm => `the ${nm} just strolled in like it owns the place`, nm => `${nm} doing the little ground shuffle`, nm => `${nm} kicking seed everywhere, messy eater`],
  perch: [nm => `${nm} on the rim, surveying the kingdom`, nm => `look at the ${nm} posing for us`, nm => `${nm} doing the head tilt. i'm gone`],
  cling: [nm => `${nm} hanging upside down for no reason at all`, nm => `tiny acrobat ${nm} on the side of it`, nm => `the ${nm} clinging on like a little climber`],
};
export function guestPool(bird, food, n, vessel, locName = '') {
  const nm = bird.name, many = plural(nm), style = E.streamStyle(bird.id);
  const pool = n >= 2
    ? [`here come ${n} ${many}!!`, `${nm} gang x${n} on the ${food}`, `a whole little flock of ${many}`, `${n} ${many} at once, i can't cope`, `the ${many} brought friends`, `${many} everywhere, love it`,
      `${many} arriving in formation`, `incoming: ${n} ${many} and zero manners`]
    : [`${nm} on the ${food}!! hi friend`, `look at that little ${nm} go`, `"${bird.call}" turn the volume UP`, `${nm} going straight for the ${food}`, `welcome back ${nm}`,
      `the ${nm} picked the ${food}, respect`, `${nm} spotted, chat behave`, `oh hello ${nm}`, `${nm}!! my favourite`, `is that the same ${nm} as yesterday?`, `the ${nm} has entered the chat`,
      `${nm} with the ${food}, a classic pairing`, `we love ${withA(nm)} on a weekday`];
  pool.push(...STYLE_LINES[style].map(fn => fn(nm)));
  if (bird.funFact && bird.funFact.length < 130) pool.push(`fun fact: ${bird.funFact.charAt(0).toLowerCase()}${bird.funFact.slice(1)}`);
  if (vessel) pool.push(`the ${nm} on the ${vessel.name.toLowerCase()}, so cute`, `${nm} + ${vessel.name.toLowerCase()} = perfect`, `the ${vessel.name.toLowerCase()} has a customer`);
  if (bird.rarity >= 3) pool.push(`WAIT. ${withA(nm)}?? clipping this`, `chat be quiet the ${nm} is shy`, `I have waited WEEKS for ${withA(nm)}`, `rare guest alert: ${nm}`);
  if (locName) pool.push(`${withA(nm)}! the ${locName} locals are out`, `this is why we came to the ${locName}`, `${nm} only ever shows up out here`);
  if (food === 'mealworms') pool.push(`the ${nm} found the worms, chaos incoming`, `worm acquired by ${nm}`);
  if (food === 'nyjer') pool.push(`tiny ${nm} nibbles. so calm`, `${nm} on the nyjer, peak finch hours`);
  if (food === 'nectar') pool.push(`sipping!! the ${nm} is SIPPING`);
  if (food === 'oranges') pool.push(`${nm} with orange on its face lol`);
  if (food === 'suet') pool.push(`${nm} chiselling the suet like a sculptor`);
  if (food === 'sunflower') pool.push(`crack crack crack, the ${nm} is shelling`);
  return pool;
}
function hopPool(bird, food) {
  const nm = bird.name;
  return [`the ${nm} is dish-hopping lol`, `${nm} moved over to the ${food}, good choice`, `${nm} doing a buffet lap`, `the ${nm} said "and now dessert"`, `${nm} checking every dish like a food critic`];
}
function critterLines(e) {
  const c = CRITTER_WORD[e.crit] || 'squirrel', C = c.toUpperCase();
  return [`${C}!!!!`, `NOT THE ${C}`, `the ${c} said "mine now"`, `everybody scatter lol`, `${c} heist in progress`, `look at those cheeks, absolute menace`,
    `clip it clip it CLIP IT`, `the audacity of this ${c}`, `${c} cam is the best cam`, `ok but the ${c} is cute though`, `security!! there's a ${c} in the buffet`, ...(e.n === null ? [] : [e.n ? `${e.n} bird${e.n === 1 ? '' : 's'} just vanished` : 'nobody home, free lunch for the ' + c])];
}
function clipLine(clip, seed) {
  const b = birdName(clip.speciesId);
  if (clip.kind === 'critter') return fresh(critterLines({ crit: clip.critter, n: clip.count }), seed);
  if (clip.kind === 'squabble') return fresh([`FIGHT FIGHT FIGHT (politely). ${b} vs ${birdName(clip.other)}`, `the ${b} said MINE. clipped.`, `${b} and ${birdName(clip.other)} squaring up over a seed`], seed);
  if (clip.kind === 'rare') return fresh([`CLIP IT. ${b} on stream!!`, `screenshotting the ${b} for my mum`, `${withA(b)}!!! I'm shaking`], seed);
  if (clip.kind === 'crowd') return fresh([`full house!! every dish taken`, `${clip.count || 'so many'} birds at once, new record?`], seed);
  if (clip.kind === 'flock') return fresh([...(clip.count >= 2 ? [`FLOCK INCOMING. ${clip.count} ${plural(b)}`] : []), `the ${b} family reunion is here`], seed);
  return fresh([`first time we've seen ${withA(b)} on here!`, `new guest alert: ${b}`, `${b} debut!! welcome`], seed);
}
/** Place and mood lines that are true right now: one that names a kind of bird waits until such a bird is in shot. */
const KIND_WORD = /\b(dove|woodpecker)s?\b/i;
const trueNow = (pool, shown) => pool.filter(line => {
  const kind = KIND_WORD.exec(line);
  return !kind || shown.some(b => birdName(b.speciesId).toLowerCase().includes(kind[1].toLowerCase()));
});
/** Chat about the setup itself: the centrepiece, dishes running low, how busy it is, where we are. */
function layoutLine(si, seed, shown, inShot) {
  const pool = [];
  const st = si.stage, live = si.spots.filter(s => s && s.left > 0);
  const keyOf = s => cellKey(s.cell);
  const kinds = new Set(live.map(keyOf));
  if (kinds.size >= 4) pool.push(`${kinds.size} different foods out, this is a proper buffet`);
  if (si.species >= 4) pool.push(`${si.species} kinds of birds already, the variety is unreal`);
  if (si.guestCount >= 12) pool.push(...REGULAR_LINE);
  const centre = si.spots.find(s => s && s.cell.treatId && st.centre.includes(s.index) && s.left > 0);
  if (centre) pool.push(`that ${keyName(keyOf(centre))} centrepiece is so pretty`, `the ${keyName(keyOf(centre))} is the star of the show`);
  const vs = si.vessels.filter(Boolean).map(v => VESSEL_BY_ID[v]).filter(v => v && !v.starter);
  if (vs.length) { const v = vs[Math.floor(hash01(seed + 'v') * vs.length)]; pool.push(`where did you get the ${v.name.toLowerCase()}?? i need one`, `the ${v.name.toLowerCase()} is adorable`); }
  if (si.decor.some(Boolean)) pool.push('the little decorations!! so much care in this', 'love the details on the set');
  if (si.sign) pool.push(`"${si.sign}" lol the sign`, `reading the sign: "${si.sign}". yes.`);
  pool.push(...trueNow(LOC_LINE[si.location] || [], shown));
  if (si.wrapAt) pool.push('last dish standing, this was a lovely stream', 'wrapping up soon? thanks for the stream!!', 'only crumbs left, see you next stream');
  const low = live.find(s => s.pct < 0.2);
  if (low) pool.push(`the ${keyName(keyOf(low))} is nearly gone`, `someone top up the ${keyName(keyOf(low))} please`);
  const gone = si.spots.find(s => s && s.left <= 0);
  if (gone) pool.push(`rip ${keyName(keyOf(gone))} dish, you fed many`, `the ${keyName(keyOf(gone))} dish is licked clean`);
  const n = si.birds.length;
  if (inShot >= 5) pool.push(`${inShot} birds on screen right now!!`);
  if (n >= 5) pool.push('it is RUSH HOUR at the buffet', 'every dish has a customer');
  else if (n === 0 && !si.critter) pool.push(...EMPTY_LINE);
  return fresh(everyDishBusy(si) ? pool : pool.filter(line => line !== 'every dish has a customer'), seed);
}
function logLine(state, si, e, seed, count = e.n) {
  if (e.k === 'critter') return fresh(critterLines({ ...e, n: count }), seed);
  const bird = BIRD_BY_ID[e.sp];
  if (!bird) return '';
  if (e.k === 'clip') return e.clip === 'critter' ? '' : clipLine({ kind: e.clip, speciesId: e.sp, other: e.other, count }, seed);
  if (e.k === 'hop') return hash01(seed + 'h') < 0.4 ? fresh(hopPool(bird, keyName(e.food)), seed) : '';
  const vessel = Number.isInteger(e.spot) ? VESSEL_BY_ID[si.vessels[si.stage.spotSlot[e.spot]]] : null;
  const loc = LOCATION_BY_ID[si.location];
  // the common regulars do not get a line every single time they land
  if (bird.rarity <= 2 && !(e.n >= 2) && hash01(seed + 'q') < 0.4) return '';
  return fresh(guestPool(bird, keyName(e.food), count || 1, hash01(seed + 'v') < 0.3 ? vessel : null, loc && loc.known && loc.known.includes(bird.id) ? loc.name : ''), seed);
}
const critArt = e => critterSVG(e.crit, { size: 26, pose: 'sit' });
/** The guests a viewer can see: drawn on the cam (camCast leaves some out) and at least `edge` inside the running shot
 *  (a close shot drifts by up to 10 to either side). */
function guestsInShot(si, edge = 12) {
  const shot = dir.shots[dir.cur], wide = !shot || !!shot.wide;
  const x0 = wide ? 0 : shot.x0 + edge, x1 = wide ? 400 : shot.x0 + 400 / shot.z - edge;
  return [...camCast(si, wide).values()]
    .filter(({ b, i, perch }) => { const x = birdBox(si.stage, si.vessels, b, i, perch).left * 4; return x >= x0 && x <= x1; })
    .map(({ b }) => b);
}
/** Are all the birds that a line about this event would name in shot? (Critter and full-house lines name none.) */
function namesInShot(e, shown) {
  if (e.k === 'critter' || e.clip === 'crowd') return true;
  return [e.sp, e.clip === 'squabble' ? e.other : e.sp].every(id => shown.some(b => b.speciesId === id));
}
/** The number a line about this event may state: the birds a viewer saw. (A full house is about the whole buffet.) */
function countInShot(e, shown) {
  if (e.clip === 'crowd') return e.n;
  if (e.k === 'critter') return chat.inShot;   // they have just bolted: whoever was in shot a moment ago
  return shown.filter(b => b.speciesId === e.sp && b.at === e.t).length;
}
const LATE_MS = 20000;   // how long the chat waits for the cam to show a bird before it lets the moment pass
/** The bird that a line about this event pictures: the one that landed or hopped just then, else another of its kind. */
function birdOf(e, birds) {
  const kin = birds.filter(b => b.speciesId === e.sp);
  return kin.find(b => b.at === e.t || b.landedAt === e.t) || kin[0] || null;
}
function seedChat(state, si, log, now, shown) {
  const mood = E.streamForecast(state, { stageId: si.stageId, spots: si.spots.map(s => s && s.cell), rig: { vessels: si.vessels, roofs: si.roofs }, location: si.location }).mood;
  chat = { id: si.id, seen: 0, late: [], inShot: 0, recent: [], nextIdle: 0, mood, layoutAt: now + 20000 };
  chatAdd(log, pick(HANDLES, si.id + 'h'), fresh(si.guestCount ? trueNow(MOOD_LINE[mood] || IDLE_LINE, shown) : OPEN_LINE, si.id), null, '', si.elapsedMs > 120000 ? ago(si.elapsedMs) + ' ago' : '');
  // catch up on what happened while I was away: the last few things at the buffet, oldest first
  const past = si.log.slice(-9);
  for (const e of past) {
    const old = now - e.t > 90000;   // these lines say how long ago it was
    if (!old && !namesInShot(e, shown)) continue;
    const k = `${e.t}:${e.k}:${e.sp}`;
    const line = e.k === 'hop' ? '' : logLine(state, si, e, k, old ? e.n : countInShot(e, shown));
    if (line) chatAdd(log, pick(HANDLES, k + 'w'), line, e.k === 'critter' ? null : birdOf(e, old ? si.birds : shown) || { speciesId: e.sp }, e.k === 'clip' || e.k === 'critter' ? 'clip' : '', old ? ago(now - e.t) + ' ago' : '', e.k === 'critter' ? critArt(e) : '');
  }
  chat.seen = si.log.length ? si.log[si.log.length - 1].t : 0;
}
let camBirds = new Map();   // bird id -> {el, layer, spot, pose}
function camBirdsTick(body, si, now) {
  const scene = body.querySelector('.st-live .cam');
  if (!scene) return;
  const want = camCast(si, !dir.shots[dir.cur] || !!dir.shots[dir.cur].wide);
  const tus = dir.tussle && dir.tussle.until > now ? dir.tussle : null;
  for (const [id, o] of camBirds) {
    if (!want.has(id) || !o.el.isConnected) {
      camBirds.delete(id);
      if (o.el.isConnected) { o.el.classList.add('leave'); setTimeout(() => o.el.remove(), 700); }
    }
  }
  for (const [id, { b, i, perch }] of want) {
    const box = birdBox(si.stage, si.vessels, b, i, perch);
    let o = camBirds.get(id);
    if (o && o.layer !== box.layer) { o.el.remove(); camBirds.delete(id); o = null; }
    if (!o) {
      const host = scene.querySelector(`.cam-birds[data-layer="${box.layer}"]`);
      if (!host) continue;
      const el = document.createElement('span');
      el.className = `cam-bird ${(b.landedAt ?? b.at) !== b.at ? 'hop' : 'land'}`;
      el.dataset.bid = id;
      host.appendChild(el);
      o = { el, layer: box.layer, spot: '', pose: '', flip: null };
      camBirds.set(id, o);
    }
    const pk = perch ? `p${perch.n}` : `${b.spot}:${i}`;
    const pose = perch && b.pose === 'peck' ? 'perch' : b.pose;   // nothing to peck at on a rail
    if (o.spot !== pk) {
      o.spot = pk;
      Object.assign(o.el.style, { left: `${box.left.toFixed(2)}%`, top: `${box.top.toFixed(2)}%`, width: `${box.w.toFixed(2)}%`, zIndex: String(Math.round(box.top * 10) - i * 40) });
    }
    if (o.pose !== pose || o.flip !== box.flip) { o.pose = pose; o.flip = box.flip; o.el.classList.toggle('flip', box.flip); o.el.innerHTML = birdSVG(b.speciesId, { pose, size: 96, flip: box.flip, props: false, variant: E.lookOf(b.speciesId, b.poseSeed, b.at) || undefined }); }
    o.el.classList.toggle('tussle', !!(tus && (b.speciesId === tus.sp || b.speciesId === tus.other)));
  }
  // the critter crashing the buffet
  const ce = body.querySelector('.cam-crit');
  if (ce) {
    const c = si.critter;
    const key = c ? `${c.kind}@${c.at}` : '';
    if (!c) { if (ce.dataset.k) { ce.dataset.k = ''; ce.classList.add('leave'); ce.classList.remove('on'); } }
    else {
      const age = now - c.at, pose = age < 1400 ? 'leap' : (Math.floor(age / 3500) % 3 === 2 ? 'sit' : 'nibble');
      const p = camSpotPoint(si.stage, si.vessels, c.spot);
      const flip = p.x > 200;
      if (ce.dataset.k !== key) {
        ce.dataset.k = key; ce.dataset.pose = ''; ce.classList.remove('leave'); ce.classList.add('on');
        Object.assign(ce.style, { left: `${(p.x / 4).toFixed(2)}%`, top: `${((p.y + 3) / 3).toFixed(2)}%`, width: `${(camCritterW(c.kind, p.s) / 4).toFixed(2)}%`, '--fx': flip ? '-1' : '1' });
        ce.classList.toggle('back', p.layer === 'back');
      }
      if (ce.dataset.pose !== pose) { ce.dataset.pose = pose; ce.innerHTML = critterSVG(c.kind, { size: 120, pose, flip }); }
    }
  }
}
// ----- the cam director: a feeder cam that cuts between close shots of 2-3 vessels and a wide shot -----
// The scene is 400x300; the live frame shows a 400 x CAM_FH window of it. A shot is {x0, y0, z, name}: scale z, window
// top-left (x0, y0). Big setups get close shots so the birds and the heaps read big; the wide shot shows the whole spread.
const CAM_FH = 285;
function closeZoom(n) { return n <= 4 ? 1.22 : n <= 6 ? 1.4 : n <= 9 ? 1.6 : n <= 12 ? 1.72 : 1.85; }
function camShots(stage, vessels) {
  const shots = [{ x0: 0, y0: 300 - CAM_FH, z: 1, name: 'wide', wide: true }];
  const fronts = stage.slots.map((sl, k) => k).filter(k => vessels[k] && stage.slots[k].layer === 'front');
  const backs = stage.slots.map((sl, k) => k).filter(k => stage.slots[k].layer === 'back');
  if (!fronts.length) return shots;
  // a close shot keeps the whole height of the setup in frame: the heads of the birds on the back shelf at the top,
  // the food line of the front vessels at the bottom; only the sides are cropped, so 2-3 vessels fill the frame
  const F = camSlotPos(stage, fronts[0]), B = backs.length ? camSlotPos(stage, backs[0]) : null;
  const top = B ? Math.min(B.y - 128 * B.s, F.y - 120 * F.s) : F.y - 120 * F.s, bottom = Math.min(300, F.y + 22 * F.s);
  const z = Math.max(1.15, Math.min(closeZoom(stage.n), CAM_FH / (bottom - top))), w = 400 / z, hh = CAM_FH / z;
  const y0 = Math.max(0, Math.min(300 - hh, bottom - hh));
  const seen = [];
  for (const k of fronts) {
    const x0 = Math.max(0, Math.min(400 - w, camSlotPos(stage, k).x - w / 2));
    if (seen.some(x => Math.abs(x - x0) < w * 0.25)) continue;
    seen.push(x0);
    shots.push({ x0, y0, z, name: (VESSEL_BY_ID[vessels[k]]?.name || 'the buffet').toLowerCase() });
  }
  // a long spread also gets a shot of the middle, between the two vessels nearest the centre
  if (fronts.length >= 3) {
    const x0 = Math.max(0, Math.min(400 - w, 200 - w / 2));
    if (!seen.some(x => Math.abs(x - x0) < w * 0.25)) {
      const near = fronts.slice().sort((a, b) => Math.abs(camSlotPos(stage, a).x - 200) - Math.abs(camSlotPos(stage, b).x - 200)).slice(0, 2)
        .sort((a, b) => camSlotPos(stage, a).x - camSlotPos(stage, b).x).map(k => (VESSEL_BY_ID[vessels[k]]?.name || '').split(' ').pop().toLowerCase());
      shots.push({ x0, y0, z, name: near.join(' & ') });
    }
  }
  return shots;
}
const inShot = (s, x, y, m = 0.12) => { const w = 400 / s.z, hh = CAM_FH / s.z; return x > s.x0 + w * m && x < s.x0 + w * (1 - m) && y > s.y0 + hh * 0.2 && y < s.y0 + hh * 1.02; };
let dir = { id: null, key: '', shots: [], cur: -1, prev: -1, until: 0, cuts: 0, tussle: null };
function setShot(scene, s, k, drift) {
  const zoom = scene.querySelector('.cam-zoom');
  if (!zoom) return;
  const tf = (x0, y0) => `scale(${s.z}) translate(${(-x0 / 4).toFixed(3)}%, ${(-y0 / 3).toFixed(3)}%)`;
  zoom.style.transition = 'none';
  zoom.style.transform = tf(s.x0, s.y0);
  if (s.z > 1 && drift) {
    // a slow drift within the shot, like a hand on the tripod head
    const w = 400 / s.z, dx = Math.max(0, Math.min(400 - w, s.x0 + drift * 10 / s.z));
    void zoom.offsetWidth;
    zoom.style.transition = 'transform 16s linear';
    zoom.style.transform = tf(dx, s.y0);
  }
  const cut = scene.querySelector('.cam-cut');
  if (cut) { cut.classList.remove('go'); void cut.offsetWidth; cut.classList.add('go'); }
  const tag = scene.closest('.st-tvscreen')?.querySelector('[data-t="camtag"]');
  if (tag) tag.textContent = s.wide ? (dir.shots.length > 1 ? 'cam 1 · wide' : 'cam 1') : `cam ${k + 1} · ${s.name}`;
}
function camDirect(body, si, now) {
  const scene = body.querySelector('.st-live .cam');
  if (!scene) return;
  const key = `${si.id}|${si.stageId}|${si.vessels.join(',')}`;
  if (dir.key !== key || !scene.dataset.dir) {
    dir = { id: si.id, key, shots: camShots(si.stage, si.vessels), cur: -1, prev: -1, until: 0, cuts: 0, tussle: dir.tussle };
    scene.dataset.dir = '1';
  }
  const pts = si.birds.map(b => camSpotPoint(si.stage, si.vessels, b.spot)).map(p => ({ x: p.x, y: p.y }));
  const crit = si.critter ? camSpotPoint(si.stage, si.vessels, si.critter.spot) : null;
  const tus = dir.tussle && dir.tussle.until > now ? si.birds.filter(b => b.speciesId === dir.tussle.sp || b.speciesId === dir.tussle.other).map(b => camSpotPoint(si.stage, si.vessels, b.spot)) : [];
  const score = (s, j) => pts.filter(p => inShot(s, p.x, p.y)).length + (crit && inShot(s, crit.x, crit.y, 0.05) ? 20 : 0) + tus.filter(p => inShot(s, p.x, p.y, 0.05)).length * 6 + hash01(`${si.id}:${dir.cuts}:${j}`) * 0.9 - (j === dir.prev ? 2.5 : 0);
  const cur = dir.shots[dir.cur];
  let want = -1;
  // a crasher or a scuffle: cut to it right away (and stay on it while it lasts)
  const urgent = (crit && !(cur && !cur.wide && inShot(cur, crit.x, crit.y, 0.05))) || (tus.length && !(cur && tus.some(p => inShot(cur, p.x, p.y, 0.05))));
  if (dir.cur < 0 || now >= dir.until || (urgent && dir.shots.length > 1)) {
    const closes = dir.shots.map((s, j) => ({ s, j })).filter(o => !o.s.wide);
    if (!closes.length) want = 0;
    else if (urgent) want = closes.reduce((a, o) => (score(o.s, o.j) > score(a.s, a.j) ? o : a)).j;
    else if (dir.cur < 0 || (!cur.wide && (dir.cuts % 4 === 3 || si.birds.length === 0))) want = 0;   // every fourth cut (and an empty stage) goes wide
    else {
      const pool = closes.filter(o => o.j !== dir.cur);
      want = (pool.length ? pool : closes).reduce((a, o) => (score(o.s, o.j) > score(a.s, a.j) ? o : a)).j;
    }
  }
  if (want >= 0 && (want !== dir.cur || dir.cur < 0)) {
    if (dir.cur > 0) dir.prev = dir.cur;
    dir.cur = want; dir.cuts++;
    setShot(scene, dir.shots[want], want, hash01(`${si.id}d${dir.cuts}`) < 0.5 ? -1 : 1);
    dir.until = now + (dir.shots[want].wide ? 7000 : 12000) + Math.floor(hash01(`${si.id}h${dir.cuts}`) * (dir.shots[want].wide ? 3000 : 6000));
  } else if (want >= 0) dir.until = now + 6000;
}
export function tickLive(body, state, now) {
  const si = E.streamInfo(state, now);
  if (!si || si.paused) return;   // on hold for an expedition: nothing moves
  const set = (k, v) => { const n = body.querySelector(`[data-t="${k}"]`); if (n && n.textContent !== v) n.textContent = v; };
  set('viewers', fmtNum(si.viewers));
  const tripCap = si.tripEndsAt && si.tripEndsAt - now <= si.remainingMs + 60000;   // the trip ends before the food runs out
  set('timer', si.wrapAt ? `wraps in ${hoursShort(si.remainingMs)}` : tripCap ? `trip ends in ${hoursShort(Math.max(0, si.tripEndsAt - now))}` : `food for ~${hoursShort(si.remainingMs)}`);
  set('wrap', si.wrapAt ? 'Only scraps left: the viewers are saying goodbye. Leftover food goes back to the pantry.'
    : `The snack fund so far: ${fmtNum(si.snack)} coin${Math.floor(si.snack) === 1 ? '' : 's'}${si.cost ? ` (the food out cost ${fmtNum(si.cost)})` : ''}.`);
  set('elapsed', hoursShort(si.elapsedMs));
  set('onstage', `${si.birds.length} / ${si.spots.filter(Boolean).length}`);
  set('guests', `${fmtNum(si.guestCount)} · ${si.species} kind${si.species === 1 ? '' : 's'}`);
  set('subsgain', `+${Math.floor(si.subs)}`);
  set('tips', fmtNum(si.coins));
  set('critters', String(si.critters));
  const total = si.spots.reduce((a, s) => a + (s ? s.units : 0), 0);
  const bar = body.querySelector('[data-t="seedbar"]'); if (bar) bar.style.width = `${(si.unitsLeft / Math.max(1, total) * 100).toFixed(1)}%`;
  set('seedleft', `${Math.round(si.unitsLeft)} / ${Math.round(total)} scoops`);
  // piles shrink (redrawn only when they drop a step)
  for (const s of si.spots) {
    if (!s) continue;
    const g = body.querySelector(`.st-live [data-pile="${s.index}"]`);
    if (!g) continue;
    const b = String(bucket(s.pct));
    if (g.dataset.b !== b) { g.dataset.b = b; g.innerHTML = s.pct > 0 ? camFoodInner(s.cell, Number(b), Number(g.dataset.w) || 34, String(s.index)) : ''; }
  }
  camDirect(body, si, now);
  camBirdsTick(body, si, now);
  camMomentTick(body, si, now);
  // chat reacts to what is on screen
  const log = body.querySelector('.st-chatlog'), shown = guestsInShot(si);
  if (log && chat.id !== si.id) { log.innerHTML = ''; seedChat(state, si, log, now, shown); }
  const fresh_ = si.log.filter(e => e.t > chat.seen);
  if (fresh_.length) chat.seen = fresh_[fresh_.length - 1].t;
  const due = chat.late.concat(fresh_.slice(-6));
  chat.late = [];
  if (due.length) {
    let said = 0;
    for (const e of due) {
      if (said >= 3) break;
      // a scuffle: the cam cuts to it (once)
      if (e.clip === 'squabble' && fresh_.includes(e) && now - e.t < 60000) dir.tussle = { sp: e.sp, other: e.other, until: now + 3400 };
      if (!namesInShot(e, shown)) { if (now - e.t < LATE_MS) chat.late.push(e); continue; }
      const k = `${e.t}:${e.k}:${e.sp}`;
      if (e.k === 'critter') {
        // the chat explodes: a burst of lines at once, and a banner over the cam
        for (let j = 0; j < 4; j++) chatAdd(log, pick(HANDLES, k + 'c' + j), fresh(critterLines({ ...e, n: countInShot(e, shown) }), k + j), null, 'clip crash', '', j === 0 ? critArt(e) : '');
        const cb = body.querySelector('[data-t="crash"]');
        if (cb) { cb.textContent = `${(CRITTER_WORD[e.crit] || 'squirrel').toUpperCase()}!`; cb.classList.remove('go'); void cb.offsetWidth; cb.classList.add('go'); }
        said += 3; continue;
      }
      const line = logLine(state, si, e, k, countInShot(e, shown));
      if (!line) continue;
      chatAdd(log, pick(HANDLES, k + 'w'), line, birdOf(e, shown), e.k === 'clip' ? 'clip' : '');
      said++;
      if (e.k === 'clip') {
        const fl = body.querySelector('[data-t="clipflash"]');
        if (fl) { fl.textContent = e.clip === 'first' ? 'new guest!' : e.clip === 'flock' ? 'flock!' : e.clip === 'squabble' ? 'squabble!' : e.clip === 'crowd' ? 'full house!' : 'clip!'; fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go'); }
      }
    }
  }
  // a bird on the very edge of a close shot could be counted either way: then no line gives a total (null)
  const inShot = guestsInShot(si, -12).length === shown.length ? shown.length : null;
  chat.inShot = inShot;
  if (now >= chat.nextIdle) {
    const slot = Math.floor(now / 6000);
    if (chat.nextIdle) {
      const r = hash01(slot + 'k');
      const on = shown[slot % Math.max(1, shown.length)];
      let text = '', bird = null;
      if (now >= chat.layoutAt && r < 0.3) { text = layoutLine(si, slot, shown, inShot); chat.layoutAt = now + 25000; }
      if (!text && r >= 0.3 && r < 0.42) text = fresh(trueNow(LOC_LINE[si.location] || [], shown), slot + 'p');
      if (!text && si.critter && r < 0.7) text = fresh(critterLines({ crit: si.critter.kind, n: 0 }), slot + 'c');
      if (!text && on && r < 0.65) {
        const c = si.spots[on.spot] ? si.spots[on.spot].cell : null;
        text = fresh(guestPool(BIRD_BY_ID[on.speciesId], keyName(cellKey(c)), 1, null), slot); bird = text ? on : null;
      }
      if (!text) text = fresh(si.birds.length ? (r < 0.6 ? trueNow(MOOD_LINE[chat.mood] || IDLE_LINE, shown) : IDLE_LINE) : si.guestCount ? EMPTY_LINE.concat(IDLE_LINE) : OPEN_LINE.concat(IDLE_LINE), slot + 'i') || fresh(IDLE_LINE, slot + 'j');
      if (text) chatAdd(log, pick(HANDLES, slot + 'i'), text, bird);
    }
    chat.nextIdle = now + 5000 + Math.floor(hash01(String(slot) + 'g') * 6000);
  }
  const bc = body.querySelector('[data-t="bestclip"]');
  const key = si.bestClip ? si.bestClip.kind + si.bestClip.at : '';
  if (bc && bc.dataset.k !== key) {
    bc.dataset.k = key;
    bc.innerHTML = si.bestClip ? `<span class="st-bcbird sticker">${clipArt(si.bestClip, 40)}</span><span class="grow"><span class="label">Clip of the day so far</span><br><span class="note">${esc(clipCaption(si.bestClip))}</span></span>` : '<span class="note">No clip yet: a rare guest, a squabble, a flock, a first-timer or a cheeky squirrel would do it.</span>';
  }
}

let momentKey = '';
function camMomentTick(body, si, now) {
  const m = momentAt(si, now);
  if (!m || momentKey === m.key) return;
  momentKey = m.key;
  if (now - m.at > 4000) return;   // came back in the middle of it: let it pass
  const far = body.querySelector('.st-live .cam-moment.far'), near = body.querySelector('.st-live .cam-moment.near');
  const add = (host, cls, html = '') => { if (!host) return; const el = document.createElement('span'); el.className = cls; el.innerHTML = html; host.appendChild(el); setTimeout(() => el.remove(), m.ms + 500); };
  if (m.kind === 'deer') add(far, 'cam-mo-deer', camMomentSVG('deer'));
  if (m.kind === 'butterfly') add(near, 'cam-mo-fly', camMomentSVG(si.location === 'woodland_edge' ? 'butterfly_blue' : 'butterfly'));
  if (m.kind === 'beam') add(near, 'cam-mo-beam');
  const log = body.querySelector('.st-chatlog');
  for (let j = 0; j < (m.kind === 'chime' || m.kind === 'owl' ? 1 : 2); j++) chatAdd(log, pick(HANDLES, m.key + j), fresh(m.lines, m.key + 'l' + j), null, j ? '' : 'clip');
}
function channelHTML(state, now) {
  const info = E.channelInfo(state, now);
  if (!info.started) return startHTML(state, info);
  const r = state.channel.recap;
  if (info.live) return channelHeadHTML(state, info) + liveHTML(state, now);
  if (r && !r.seen) return channelHeadHTML(state, info) + recapHTML(state, r);
  return (mode ? '' : channelHeadHTML(state, info)) + setupHTML(state, now);   // one part open: the picture goes to the top of the page
}
/** Everything about the channel that is not tonight's stream: what comes next, the pantry, milestones and gear. */
function backstageHTML(state, now) {
  const info = E.channelInfo(state, now);
  if (!info.started) return startHTML(state, info);
  return growHTML(state, info) + pantryHTML(state) + milestonesHTML(state, info) + gearHTML(state) + cameraHTML(state);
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
/** On a stay (porch moved to another place): every bird of that place may come, so tips use them, not the home list. */
const onStay = state => E.awayFromHome(state) && !E.onExpedition(state);
const porchBirds = state => onStay(state) ? BIRDS.filter(b => b.region === E.porchRegionOf(state)).map(b => b.id) : state.homeList.filter(id => isOn(state, id));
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
  for (const id of porchBirds(state)) if (BIRD_BY_ID[id].night) out[id] = { speciesId: id, why: 'night' };   // an owl needs nothing but the dark
  return out;
}
/** Best and usual stars my camera bag manages (optionally with extra gear). */
/** `body`: work it out as if photos were taken with this camera, not the best one in the bag. */
export function cameraStars(state, extra = [], body = null) {
  const has = id => !!state.owned[id] || extra.includes(id);
  const cam = Math.max(...(body ? [body] : ['phone_cam', 'point_shoot'].filter(has)).map(id => ITEM_BY_ID[id].photo.body), 1.6);
  const base = cam + (has('zoom_lens') ? ITEM_BY_ID.zoom_lens.photo.lens : 0) + (has('tripod') ? ITEM_BY_ID.tripod.photo.steady : 0);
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
  if (state.hidden[speciesId] && !onStay(state)) steps.push({ kind: 'unhide', rank: 0, text: `Switch the ${b.name} back on in your journal` });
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
    else steps.push({ kind: 'decor', rank: 4 + (it.price.trinkets || 0) / 100, itemId: l, price: it.price, text: `${cap(withA(it.name))} tempts it over now and then` });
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
/** Plain wording of a grant's task (no jargon). `away`: on a trip, so a task tied to home names the home porch. */
export function grantTask(g, away = false) {
  const p = g.params || {};
  if (g.type === 'log_visits') return `Count ${g.goal} visits from the ${birdName(p.speciesId)} to your ${away ? 'home ' : ''}porch.`;
  if (g.type === 'photo_group') return `Photograph ${g.goal} different ${groupWords(p.group)}${away && E.grantAtHomeOnly(g) ? ' at your home porch' : ''}. Trail-cam snaps count too.`;
  if (g.type === 'quality_photo') return `Send in a ${p.minQuality}-star photo of a bird that is ${RARITY_WORD[p.minRarity]} or rarer.`;
  return `Keep the feeder cam rolling: ${p.hours} hours with a bird in frame.`;
}
function groupWords(gp) {
  if (!gp || gp.kind === 'any') return 'kinds of bird';
  if (gp.kind === 'region') return `birds from ${gp.value && REGIONS.some(r => r.id === gp.value) ? `the ${REGIONS.find(r => r.id === gp.value).name}` : 'that region'}`;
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
  const isNight = id => !!BIRD_BY_ID[id]?.night;
  const every = id => !comes[id] ? '' : isNight(id) ? 'after dark' : fmtEvery(comes[id].perHour);
  if (g.type === 'log_visits') {
    const b = BIRD_BY_ID[p.speciesId];
    const c = comes[p.speciesId];
    out.birds = [{ id: p.speciesId, comes: !!c }];
    if (c) {
      out.lines.push(`It comes to your porch ${isNight(p.speciesId) ? '' : 'now, '}${every(p.speciesId)}.`);
      if (c.why !== 'food') { const fast = attractSteps(state, p.speciesId).filter(s => s.kind !== 'decor' && s.kind !== 'feeder').slice(0, 1); out.steps = fast.map(s => ({ ...s, text: `Faster: ${s.text.charAt(0).toLowerCase()}${s.text.slice(1)}` })); }
    } else {
      out.ready = false;
      out.lines.push(`It doesn't come to your porch yet. It eats ${dietWords(b)}.`);
      out.steps = attractSteps(state, p.speciesId).slice(0, 2);
    }
  } else if (g.type === 'photo_group') {
    const done = new Set(g.species || []);
    const members = porchBirds(state).filter(id => groupHas(p.group, BIRD_BY_ID[id]));
    out.birds = members.map(id => ({ id, comes: !!comes[id], done: done.has(id) }))
      .sort((a, b) => (b.done - a.done) || (b.comes - a.comes) || (BIRD_BY_ID[a.id].rarity - BIRD_BY_ID[b.id].rarity));
    const left = Math.max(0, g.goal - done.size);
    const avail = out.birds.filter(x => x.comes && !x.done).length;
    if (left && avail >= left) out.lines.push(`${avail} of these already ${avail === 1 ? 'visits' : 'visit'}: snap ${left} more and it's done.`);
    else if (left) {
      out.ready = false;
      out.lines.push(avail ? `Only ${avail} of these ${avail === 1 ? 'visits' : 'visit'} now; you need ${left}.` : 'None of these visit your porch yet.');
      const tid = easiestTarget(state, out.birds.filter(x => !x.comes && !x.done).map(x => x.id));
      if (tid) { out.lines.push(`Easiest to add: the ${birdName(tid)}. It eats ${dietWords(BIRD_BY_ID[tid])}.`); out.steps = attractSteps(state, tid).slice(0, 2); }
    }
  } else if (g.type === 'quality_photo') {
    const members = porchBirds(state).filter(id => BIRD_BY_ID[id].rarity >= p.minRarity);
    out.birds = members.map(id => ({ id, comes: !!comes[id] })).sort((a, b) => b.comes - a.comes);
    const cam = cameraStars(state);
    const coming = out.birds.filter(x => x.comes);
    if (coming.length) out.lines.push(`Any of these counts. ${birdName(coming[0].id)} visits ${every(coming[0].id)}.`);
    else {
      out.ready = false;
      const tid = easiestTarget(state, out.birds.map(x => x.id));
      out.lines.push(tid ? `None of these visit yet. Easiest: the ${birdName(tid)}, which eats ${dietWords(BIRD_BY_ID[tid])}.` : (onStay(state) ? 'No bird that rare lives here.' : 'No bird that rare is on your list yet.'));
      if (tid) out.steps = attractSteps(state, tid).slice(0, 2);
    }
    out.lines.push(`My camera's best shot: ${count(cam.best, 'star')}${cam.best < p.minQuality ? ` (it needs ${p.minQuality})` : ''}. A singing or fluffed-up bird scores higher.`);
    if (cam.best < p.minQuality) {
      out.ready = false;
      const gear = ['point_shoot', 'tripod', 'zoom_lens'].find(id => !state.owned[id]);
      if (gear) out.steps.push({ kind: 'gear', itemId: gear, price: ITEM_BY_ID[gear].price, text: `${ITEM_BY_ID[gear].name}: sharper photos` });
    }
  } else {
    if (!state.channel.started) { out.ready = false; out.lines.push('Start your feeder-cam channel first.'); out.steps = [{ kind: 'channel', text: 'Open the Livestream tab' }]; }
    else if (!state.channel.live) { out.ready = false; out.lines.push('Only time on air counts. Go live and keep birds at the dishes.'); out.steps = [{ kind: 'live', text: 'Set up the cam and go live' }]; }
    else out.lines.push('You are on air: every minute with a bird at the dishes counts.');
    return needTag(out);   // the porch feeder plays no part in stream footage
  }
  let empty = false; try { empty = E.feederInfo(state, now).empty; } catch {}
  if (g.type !== 'photo_group' && out.birds.some(x => x.comes && isNight(x.id))) empty = false;   // an owl comes without seed, and one is enough here
  if (empty) { out.lines.push('Your feeder is empty, so nobody is coming right now.'); out.steps.unshift({ kind: 'porch', text: 'Refill the feeder on the porch' }); }
  if (empty && out.ready) { out.ready = false; out.need = 'a feeder refill'; return out; }
  return needTag(out);
}
function needTag(out) {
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
      : s.kind === 'live' ? 'a livestream'
      : nm || 'one small job';
  }
  return out;
}
function dietWords(b) {
  if (b.night) return 'moths and mice, and only comes after dark';   // owls: no seed at all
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
    const freeFirst = help.steps.length && ['load', 'place', 'unhide', 'porch', 'channel', 'live'].includes(help.steps[0].kind);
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
  else if (s.kind === 'channel' || s.kind === 'live') btn = `<button class="btn small secondary" data-act="tab" data-id="channel">Livestream</button>`;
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
/** 1.29.0: this grant waits right now (every grant out in the wild; on a stay, the ones tied to the home porch). */
const grantWaitsNow = (state, g) => E.onExpedition(state) || (E.awayFromHome(state) && E.grantAtHomeOnly(g));
/** What happens to grants while you travel, in a line under the heading. */
function grantsAwayHTML(state) {
  if (E.onExpedition(state)) return `<p class="note st-gaway">Out in the wild, every grant waits, and its days don't count down while you're away. New letters wait at home. It all picks up when you're back.</p>`;
  if (E.awayFromHome(state)) return `<p class="note st-gaway">On your trip, grants you can do anywhere carry on: photos and stream footage from here count. The ones tied to your home porch wait for you, and their days don't count down while you're away.</p>`;
  return '';
}
function grantHTML(state, g, now, kind, stamp) {
  const d = E.describeGrant(g);
  const ink = SPONSOR_INK[d.sponsor] || '#6b5a50';
  const p = kind === 'active' ? E.grantProgress(g) : null;
  const tilt = (hash01(g.id) * 3 - 1.5).toFixed(2);
  const fileNo = String(g.id).replace(/\D/g, '').padStart(4, '0');
  const task = grantTask(g, E.awayFromHome(state));
  let body = `<p class="st-gtext">${esc(task)}</p>`;
  if (g.type === 'photo_group' && kind !== 'offer' && g.species?.length && (kind === 'funded' || p?.done)) body += `<div class="st-gspecies">${g.species.map(id => `<span class="sticker" title="${esc(birdName(id))}">${birdSVG(id, { size: 34 })}</span>`).join('')}</div>`;
  if (g.type === 'log_visits' && g.params?.speciesId) body = `<div class="row st-gbirdrow"><span class="sticker">${birdSVG(g.params.speciesId, { size: 48 })}</span><p class="st-gtext grow">${esc(task)}</p></div>`;
  let tag = '';
  const waits = grantWaitsNow(state, g) && kind !== 'funded' && !p?.done;   // 1.29.0: its days don't count down till you're home
  if (waits) tag = `<span class="st-gtag wait">waits till you're home</span>`;
  else if (kind !== 'funded' && !p?.done) {
    const help = grantHelp(state, g, now);
    if (E.awayFromHome(state) && !E.onExpedition(state)) {   // 1.29.0: on a stay this one carries on; any need goes on a smaller second line
      tag = `<span class="st-gtag here">counts here too${help.ready ? '' : `<small>needs: ${esc(help.need)}</small>`}</span>`;
    } else tag = help.ready ? '<span class="st-gtag ok">doable now</span>' : `<span class="st-gtag todo">needs: ${esc(help.need)}</span>`;
  }
  let foot = '';
  if (kind === 'offer') {
    const full = state.grants.active.length >= E.TUNING.grantActiveMax;
    foot = `<div class="st-gfoot"><span class="note">${waits ? 'the offer keeps till you\'re home' : `offer ends in <span data-exp="${g.expiresAt}">${fmtDuration(g.expiresAt - now)}</span>`}</span><span class="grow"></span>
      <button class="btn ${full ? 'secondary' : ''}" data-act="accept" data-id="${g.id}" ${full ? 'disabled' : ''}>Accept</button></div>
      ${full ? '<div class="note center">Two grants on the go already: finish one first.</div>' : ''}`;
  } else if (kind === 'active') {
    const prog = g.type === 'footage' ? `${p.progress.toFixed(1)} / ${p.goal} h` : `${p.progress} / ${p.goal}`;
    foot = `<div class="st-bar grant"><i data-gp="${g.id}" style="width:${(p.pct * 100).toFixed(1)}%"></i></div>
      <div class="st-gfoot"><span class="note"><b data-gpt="${g.id}">${prog}</b></span><span class="grow"></span>
      ${p.done ? `<button class="btn berry" data-act="claimgrant" data-id="${g.id}">Collect funding</button>`
        : `<span class="note">${waits ? 'its days don\'t count down' : `due in <span data-exp="${g.expiresAt}">${fmtDuration(g.expiresAt - now)}</span>`}</span><button class="st-withdraw" data-act="abandon" data-id="${g.id}">withdraw</button>`}</div>`;
  } else if (kind === 'funded') {
    foot = `<div class="st-gfoot"><span class="note">paid out:</span>${rewardHTML(stamp)}</div>`;
  }
  return `<article class="st-letter ${kind} ${p?.done ? 'done' : ''} ${waits ? 'waiting' : ''}" style="--tilt:${tilt}deg;--seal:${ink}" data-grant="${g.id}">
    <i class="tape ${kind === 'offer' ? 'corner-r' : 'mint'}"></i>
    <header class="st-lhead">${sealSVG(ink)}<div class="grow"><div class="st-sponsor">${esc(d.sponsor)}</div><div class="st-fileno">${kind === 'offer' ? 'grant offer' : 'application'} · file no. ${fileNo}</div></div></header>
    ${tag}
    <h3 class="st-gtitle">Re: ${esc(d.title)}</h3>
    ${body}
    <div class="st-greward"><span class="note">award</span>${rewardHTML(g.reward)}</div>
    ${waits ? '' : helpHTML(state, g, now, kind)}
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
    <div class="st-gstats"><span><b>${gr.completed}</b> funded</span><span><b>${gr.active.length}</b>/${E.TUNING.grantActiveMax} on the go</span></div>${grantsAwayHTML(state)}</div>`);
  for (const f of funded) parts.push(grantHTML(state, f.grant, now, 'funded', f.reward));
  for (const g of done) parts.push(grantHTML(state, g, now, 'active'));
  for (const g of going) parts.push(grantHTML(state, g, now, 'active'));
  if (gr.offers.length) parts.push(`<div class="label st-sect">In the post</div>`);
  const offers = gr.offers.map(g => ({ g, ready: grantHelp(state, g, now).ready })).sort((a, b) => b.ready - a.ready);
  for (const { g } of offers) parts.push(grantHTML(state, g, now, 'offer'));
  if (gr.offers.length < E.TUNING.grantSlots && gr.nextOfferAt && !E.onExpedition(state)) parts.push(`<p class="note center st-nextpost">${icon('journal')} next letter in about <span data-exp="${gr.nextOfferAt}">${fmtDuration(gr.nextOfferAt - now)}</span></p>`);
  if (!gr.offers.length && !gr.active.length && !funded.length) parts.push(`<p class="note center">The mailbox is empty for now.</p>`);
  return parts.join('');
}

// ---------- screen ----------
export function mount(el, ctx) {
  if (ctx.params?.tab === 'grants' || ctx.params?.tab === 'channel') tab = ctx.params.tab;
  mode = null;
  el.innerHTML = `<div class="st-screen">
    <h1 class="sr-only">Studio</h1>
    <nav class="st-tabs" role="tablist" aria-label="Studio sections">
      <button class="st-tab" role="tab" data-tab="channel">${icon('studio')} Livestream<span class="st-tbadge" data-b="channel"></span></button>
      <button class="st-tab" role="tab" data-tab="backstage">${icon('star')} Backstage</button>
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
    else if (tab !== 'grants') {
      // the live view updates itself every tick: only a new stream (or its end) rebuilds the page
      base.push(c.live ? 'live:' + c.live.id + (c.live.pausedAt != null ? ':hold' : '') : 'off', E.awayFromHome(s), E.onExpedition(s), c.recap ? c.recap.id + ':' + c.recap.seen : '', c.stage, Object.keys(c.stages).join(','), c.streams, Math.floor(c.bank) >= 1,
        Math.floor(c.subscribers / 10), Math.floor(s.feathers), s.grants.offers.length + ':' + s.grants.active.length);
      if (!c.live) base.push(JSON.stringify(c.layout), JSON.stringify(c.rigs), JSON.stringify(c.kit), c.location, Object.keys(c.locations).join(','), c.sign, mode, selSlot, selDecor, JSON.stringify(s.pantry), JSON.stringify(s.treats), s.pantryLevel, Math.floor(s.coins / 10), s.homeList.length, Object.keys(s.hidden).join(','));
    }
    if (tab === 'grants') {
      let empty = false; try { empty = E.feederInfo(s).empty; } catch {}
      base.push(s.grants.offers.map(g => g.id).join(','), s.grants.active.map(g => `${g.id}:${g.done}:${(g.species || []).length}`).join(','), s.grants.completed,
        JSON.stringify(s.owned), JSON.stringify(s.pantry), s.porch.feeder.itemId, s.porch.feeder.seedId, empty, s.porch.spots.join(','), s.homeList.length, Object.keys(s.hidden).join(','),
        Math.floor(s.coins / 5), Math.floor(s.trinkets), Math.floor(s.feathers), !!s.channel.live, E.awayFromHome(s), E.onExpedition(s));
    }
    return base.join('|');
  };
  // the badge is a mark to look at; the tab's name says what it means
  const setTabBadge = (id, mark, name) => {
    const el = tabsEl.querySelector(`[data-b="${id}"]`);
    el.textContent = mark; el.parentElement.setAttribute('aria-label', name);
  };
  const render = (force) => {
    const s = ctx.store.get();
    const now = ctx.now();
    funded = funded.filter(f => f.until > now);
    const k = signature(s);
    if (tab === 'backstage' && !s.channel.started) tab = 'channel';
    for (const t of tabsEl.children) { t.setAttribute('aria-selected', String(t.dataset.tab === tab)); if (t.dataset.tab === 'backstage') t.hidden = !s.channel.started; }
    const done = s.grants.active.filter(g => g.done).length;
    const offers = !done && s.grants.offers.length && s.grants.active.length < E.TUNING.grantActiveMax;
    setTabBadge('grants', done ? String(done) : offers ? '✉' : '', done ? `Grants, ${done} ready` : offers ? 'Grants, new offers' : 'Grants');
    const recap = s.channel.recap && !s.channel.recap.seen;
    const held = !!(s.channel.live && s.channel.live.pausedAt != null);   // on hold for an expedition
    setTabBadge('channel', s.channel.live && !held ? '●' : recap ? '!' : '', held ? 'Livestream, on hold' : s.channel.live ? 'Livestream, live now' : recap ? 'Livestream, new recap' : 'Livestream');
    if (force || (k !== sig && !editing)) {
      sig = k; editing = false;
      const y = el.scrollTop;
      const typing = body.querySelector('#st-name');
      const typed = typing ? typing.value : null;
      const signIn = body.querySelector('#st-sign');
      const signTyped = signIn ? signIn.value : null;
      camBirds = new Map();
      body.innerHTML = tab === 'channel' ? channelHTML(s, now) : tab === 'backstage' ? backstageHTML(s, now) : grantsHTML(s, now);
      el.firstElementChild.classList.toggle('stepping', !!body.querySelector('.st-setup.step'));   // the picture takes the tabs' place at the top
      if (typed != null) { const i = body.querySelector('#st-name'); if (i) i.value = typed; }
      if (signTyped != null) { const i = body.querySelector('#st-sign'); if (i) i.value = signTyped; }
      fitPin();
      el.scrollTop = y;
      chat.id = null;
    }
    tick(s, now);
  };
  /** The picture only stays at the top where it leaves room for the choices (not on a phone held sideways). */
  const fitPin = () => { const pin = body.querySelector('.st-pin'); if (pin) pin.classList.toggle('loose', pin.offsetHeight > el.clientHeight * 0.45); };
  window.addEventListener('resize', fitPin);
  /** Redraw just the setup parts after a tap on the stage (keeps the page and its scroll still). */
  const refreshSetup = () => {
    const s = ctx.store.get();
    if (!body.querySelector('.st-setup')) { render(true); return; }
    const f = E.streamForecast(s, { advice: !mode });
    lastAdvice = f.advice || [];
    const info = E.setupInfo(s);
    fixSel(info);
    const put = (part, html) => { const n = body.querySelector(`[data-part="${part}"]`); if (n) n.innerHTML = html; };
    const scrolls = [...body.querySelectorAll('.st-palette, .st-vcards')].map(n => n.scrollLeft);
    const signIn = body.querySelector('#st-sign'), signTyped = signIn ? signIn.value : null;
    put('scene', setupSceneHTML(s, info, ctx.now())); put('panel', panelHTML(s, info, f)); put('mini', miniHTML(f)); put('rows', rowsHTML(s, info)); put('ready', readyHTML(s)); put('warn', stepWarnHTML(f)); if (!mode) put('forecast', forecastHTML(s, f)); put('golive', goBarHTML(s, f));
    [...body.querySelectorAll('.st-palette, .st-vcards')].forEach((n, k) => { if (scrolls[k]) n.scrollLeft = scrolls[k]; });
    if (signTyped != null) { const i = body.querySelector('#st-sign'); if (i) i.value = signTyped; }
    for (const m of body.querySelectorAll('.st-mode')) m.setAttribute('aria-selected', String(m.dataset.id === mode));
    const stepEl = body.querySelector('.st-setup.step'); if (stepEl) stepEl.dataset.step = mode; fitPin();
    flashChanges(body, lastFc, f);
    lastFc = f.reason ? null : fcNums(f);
    sig = signature(s);
  };
  const tick = (s, now) => {
    const info = E.channelInfo(s, now);
    const set = (k, v) => { const n = body.querySelector(`[data-t="${k}"]`); if (n && n.textContent !== v) n.textContent = v; };
    if (info.started && tab !== 'grants') {
      set('unclaimed', fmtNum(info.unclaimed));
      set('subs', fmtNum(info.subscribers)); set('subs2', fmtNum(info.subscribers));
      const btn = body.querySelector('[data-act="claim"]'); if (btn) btn.disabled = info.unclaimed < 1;
      if (info.live && tab === 'channel') tickLive(body, s, now);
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
    away: AWAY_LINE,
  }[res.error] || 'Could not go live');
  const goLive = () => {
    const res = ctx.store.dispatch('goLive', { autoBuy: true });
    if (!res.ok) { ctx.toast(streamError(res)); render(true); return false; }
    undo = null;
    mode = null;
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
    const before = s.channel.layout.slice();
    if (sel.kind === 'erase') layout[i] = null;
    else if (sel.kind === 'treat') layout[i] = cur && cur.treatId === sel.id ? null : { treatId: sel.id };
    else if (cur && cur.seedId === sel.id) layout[i] = cur.scoops >= E.TUNING.stream.maxScoops ? null : { seedId: sel.id, scoops: cur.scoops + 1 };
    else layout[i] = { seedId: sel.id, scoops: 1 };
    editing = true;   // the store fires on dispatch: keep the page (and the food strip's scroll) still, refreshSetup redraws the parts
    const res = ctx.store.dispatch('setStreamLayout', { stageId: st.id, spots: layout });
    editing = false;
    if (!res.ok) { ctx.toast(res.error === 'closed_spot' ? 'Put a vessel there first' : 'That will not fit there'); return; }
    undo = cur && !(layout[i] && cur.seedId && layout[i].seedId === cur.seedId) ? before : null;   // one more heap of the same is not a loss
    refreshSetup();
    const spot = body.querySelector(`[data-spot="${i}"]`);
    if (spot) { spot.classList.add('pop'); }
  };
  /** Change the crafted setup (vessels, roofs, decor, sign, place) and redraw only the setup. */
  const rig = (payload, okText) => {
    confirmLive = false;
    const f0 = E.streamForecast(ctx.store.get()); lastFc = f0.reason ? null : fcNums(f0);
    editing = true; const res = ctx.store.dispatch('setStreamRig', payload); editing = false;
    if (!res.ok) { ctx.toast({ not_enough: 'All of those are in use: buy another', unknown_bird: 'Only birds from my journal can be carved', location_locked: 'That place is still locked' }[res.error] || 'That will not fit there'); return false; }
    if (okText) ctx.toast(okText);
    refreshSetup();
    return true;
  };
  const curRig = () => E.setupInfo(ctx.store.get()).rig;
  const short = price => `Not quite: ${shortfall(ctx.store.get(), price)}`;
  const buyErr = (res, name, need, price) => ctx.toast(res.error === 'needs_subscribers' ? `The ${name} unlocks at ${fmtNum(need)} fans` : res.error === 'cannot_afford' ? short(price) : res.error === 'max_owned' ? `Four of those is plenty` : 'Could not get that');
  body.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('st-fmore')) fcMore = e.target.open; }, true);
  tabsEl.addEventListener('click', e => {
    const b = e.target.closest('[data-tab]'); if (!b || b.dataset.tab === tab) return;
    tab = b.dataset.tab; mode = null; confirmAbandon = null; el.scrollTop = 0; render(true);
  });
  /** Open one part of the setup; Done (or Android's Back) returns to where the page was. */
  let glanceY = 0;
  const openStep = id => { glanceY = el.scrollTop; mode = id; render(true); el.scrollTop = body.offsetTop - el.firstElementChild.offsetTop; };
  /** First tap on something that costs: ask. Second tap on the same thing: go ahead. */
  const sure = (key, b) => {
    if (asked === key) return true;
    sureKey = key;
    if (b.closest('.st-panel')) { refreshSetup(); return false; }
    render(true);
    return false;
  };
  let asked = '';
  body.addEventListener('click', e => {
    if (sureKey && e.target.closest('button')) { asked = sureKey; sureKey = ''; queueMicrotask(() => { if (!sureKey && body.querySelector('.sure')) render(true); }); }
    else asked = '';
    const idea = e.target.closest('[data-idea]');
    if (idea) { const i = body.querySelector('#st-name'); if (i) i.value = idea.dataset.idea; return; }
    const spot = e.target.closest('[data-spot]');
    if (spot) { tapSpot(Number(spot.dataset.spot)); return; }
    const slot = e.target.closest('[data-slot]');
    if (slot && slot.classList.contains('cam-slot')) {
      const k = Number(slot.dataset.slot);
      const same = k === selSlot; selSlot = k;
      if (!mode) { openStep('food'); return; }
      if (same && mode === 'food') mode = 'vessel'; else if (mode === 'decor' || mode === 'place') mode = 'food';
      refreshSetup(); return;
    }
    const ds = e.target.closest('[data-dspot]');
    if (ds) { selDecor = Number(ds.dataset.dspot); refreshSetup(); return; }
    const go = e.target.closest('[data-go]');
    if (go) { const pr = {}; if (go.dataset.cat) pr.category = go.dataset.cat; if (go.dataset.item) pr.item = go.dataset.item; ctx.go(go.dataset.go, pr); return; }
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act, id = b.dataset.id, at = b.getBoundingClientRect();
    if (act === 'tab') { tab = id; el.scrollTop = 0; render(true); return; }
    if (act === 'mode') {
      if (!mode) openStep(id); else { mode = id; refreshSetup(); }
      return;
    }
    if (act === 'done') {
      const was = mode;
      mode = null; confirmLive = false; render(true); el.scrollTop = glanceY;
      body.querySelector(`[data-act="mode"][data-id="${was}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (act === 'readymade') {
      const s = ctx.store.get(), spots = readyMade(s);
      const f0 = E.streamForecast(s);
      if (!spots) { ctx.toast(canAir(s, f0) ? 'What is out now does better' : f0.rig.open.some(Boolean) ? 'Not enough in my pantry that my birds eat' : 'Put a vessel on the stage first'); return; }
      lastFc = f0.reason ? null : fcNums(f0);
      confirmLive = false; undo = s.channel.layout.some(Boolean) ? s.channel.layout.slice() : null;
      editing = true; ctx.store.dispatch('setStreamLayout', { spots }); editing = false;
      refreshSetup(); return;
    }
    if (act === 'slotprev' || act === 'slotnext') {
      const n = stageOf(ctx.store.get()).slots.length;
      selSlot = (selSlot + (act === 'slotnext' ? 1 : n - 1)) % n; refreshSetup(); return;
    }
    if (act === 'vessel') {
      const s = ctx.store.get(), info = E.setupInfo(s), r = info.rig;
      const vessels = r.vessels.slice();
      if (!id) { vessels[selSlot] = null; rig({ vessels }); return; }
      const k = info.kit.find(x => x.vessel.id === id);
      if (vessels[selSlot] === id) return;
      if (!k || k.free < 1) {
        if (!k || !k.canBuy) { buyErr({ error: k ? k.reason || (k.owned ? 'cannot_afford' : '') : '' }, k ? k.vessel.name : 'vessel', k ? k.vessel.subs : 0, k && k.vessel.price); return; }
        if (!sure('vessel:' + id, b)) return;
        const res = ctx.store.dispatch('buyVessel', { vesselId: id });
        if (!res.ok) { buyErr(res, k.vessel.name, k.vessel.subs, k.vessel.price); return; }
        burst(at, 0, `${k.vessel.name}!`);
      }
      vessels[selSlot] = id;
      rig({ vessels });
      return;
    }
    if (act === 'roof') {
      const roofs = curRig().roofs.slice(); roofs[selSlot] = id || null;
      rig({ roofs }, id ? `Carved ${withA(birdName(id))} for the hopper roof` : ''); return;
    }
    if (act === 'dspot') { selDecor = Number(b.dataset.dspot); refreshSetup(); return; }
    if (act === 'decor') {
      const s = ctx.store.get();
      if (id && !s.channel.kit.decor[id]) {
        const x = E.setupInfo(s).decor.find(d => d.decorId === id);
        if (x && E.canAfford(s, x.price) && !sure('decor:' + id, b)) return;
        const res = ctx.store.dispatch('buyDecor', { decorId: id });
        if (!res.ok) { ctx.toast(res.error === 'cannot_afford' ? short(E.setupInfo(ctx.store.get()).decor.find(d => d.decorId === id).price) : 'Could not get that'); return; }
      }
      const decor = curRig().decor.slice(); decor[selDecor] = id || null;
      if (rig({ decor }) && id) { const n = decor.length; for (let k = 1; k <= n; k++) if (!decor[(selDecor + k) % n]) { selDecor = (selDecor + k) % n; refreshSetup(); break; } }
      return;
    }
    if (act === 'savesign') { const v = body.querySelector('#st-sign')?.value || ''; rig({ sign: v }, v.trim() ? 'Carved into the sign' : ''); return; }
    if (act === 'loc') { if (ctx.store.get().channel.location !== id) { rig({ location: id }); render(true); } return; }
    if (act === 'unlockloc') {
      if (E.setupInfo(ctx.store.get()).locations.find(o => o.location.id === id)?.canUnlock && !sure('loc:' + id, b)) return;
      const res = ctx.store.dispatch('unlockLocation', { locationId: id });
      const l = LOCATION_BY_ID[id];
      if (!res.ok) { ctx.toast(res.error === 'needs_subscribers' ? `The ${l.name} opens at ${fmtNum(l.subs)} fans` : res.error === 'cannot_afford' ? short(l.price) : 'Could not go there'); return; }
      ctx.toast(`New place to film: the ${l.name}!`);
      const s1 = ctx.store.get();
      if (s1.channel.recap && !s1.channel.recap.seen) ctx.store.dispatch('dismissStreamRecap');
      lastFc = null; tab = 'channel'; render(true);
      body.querySelector('.st-camwrap')?.scrollIntoView({ block: 'center', behavior: glide() });
      return;
    }
    if (act === 'advice') {
      const a = lastAdvice[Number(b.dataset.i)];
      if (!a) return;
      const f0 = E.streamForecast(ctx.store.get()); lastFc = f0.reason ? null : fcNums(f0);
      editing = true;
      if (a.vessels) ctx.store.dispatch('setStreamRig', { vessels: a.vessels });
      if (a.spots) { undo = ctx.store.get().channel.layout.slice(); ctx.store.dispatch('setStreamLayout', { spots: a.spots }); }
      editing = false;
      refreshSetup(); return;
    }
    if (act === 'pick') { confirmLive = false; sel = { kind: b.dataset.kind, id }; const f0 = E.streamForecast(ctx.store.get()); lastFc = f0.reason ? null : fcNums(f0); refreshSetup(); return; }
    if (act === 'fillall' || act === 'clearall') {
      const s = ctx.store.get();
      const fillCell = sel.kind === 'treat' ? { seedId: 'mixed_seed', scoops: 2 } : sel.kind === 'seed' ? { seedId: sel.id, scoops: 2 } : null;
      const f0 = E.streamForecast(s), empty = f0.rig.open.map((o, i) => o && !s.channel.layout[i]);   // no vessel, no nook to fill
      if (act === 'fillall' && !(fillCell && empty.some(Boolean))) { ctx.toast(fillCell ? 'Every nook is full already' : 'Pick a food first'); return; }
      lastFc = f0.reason ? null : fcNums(f0);
      const layout = s.channel.layout.map((c, i) => (act === 'clearall' ? null : empty[i] ? { ...fillCell } : c));
      undo = act === 'clearall' && s.channel.layout.some(Boolean) ? s.channel.layout.slice() : null;
      editing = true; ctx.store.dispatch('setStreamLayout', { spots: layout }); editing = false;
      refreshSetup(); return;
    }
    if (act === 'undo') {
      const spots = undo; undo = null;
      editing = true; const res = spots ? ctx.store.dispatch('setStreamLayout', { spots }) : { ok: false }; editing = false;
      if (!res.ok) ctx.toast('The vessels have changed since: that cannot be put back');
      refreshSetup(); return;
    }
    if (act === 'stage') {
      undo = null;
      lastFc = null; selSlot = -1; selDecor = 0;
      const res = ctx.store.dispatch('setStreamLayout', { stageId: id });
      if (!res.ok) ctx.toast('That stage is still locked');
      render(true); return;
    }
    if (act === 'unlockstage') {
      if (E.stageOptions(ctx.store.get()).find(o => o.stage.id === id)?.canUnlock && !sure('stage:' + id, b)) return;
      const res = ctx.store.dispatch('unlockStage', { stageId: id });
      if (!res.ok) {
        const st = STAGE_BY_ID[id];
        ctx.toast(res.error === 'needs_subscribers' ? `The ${st.name} needs ${fmtNum(st.subs)} fans` : res.error === 'cannot_afford' ? short(st.price) : 'Could not set that up');
        return;
      }
      justUnlocked = id; lastFc = null;
      // unlocked from the recap: tip out the jar and put the recap away so the new stage itself is what shows
      const s1 = ctx.store.get();
      if (s1.channel.recap && !s1.channel.recap.seen) {
        if (E.channelInfo(s1).unclaimed >= 1) { const r2 = ctx.store.dispatch('claimChannel'); if (r2.ok) burst(at, r2.coins, `+${r2.coins}`); }
        ctx.store.dispatch('dismissStreamRecap');
      }
      ctx.toast(`New stage: the ${STAGE_BY_ID[id].name}!`);
      tab = 'channel'; render(true);
      body.querySelector('.st-camwrap')?.scrollIntoView({ block: 'center', behavior: glide() });
      return;
    }
    if (act === 'golive') {
      if (b.dataset.risky === '1') { confirmLive = true; refreshSetup(); body.querySelector('.st-confirm')?.scrollIntoView({ block: 'center', behavior: glide() }); return; }
      justUnlocked = null; goLive(); return;
    }
    if (act === 'golive-yes') { justUnlocked = null; goLive(); return; }
    if (act === 'golive-no') { confirmLive = false; refreshSetup(); body.querySelector('.st-camwrap')?.scrollIntoView({ block: 'center', behavior: glide() }); return; }
    if (act === 'again') {
      const s = ctx.store.get();
      if (E.channelInfo(s).unclaimed >= 1) { const res = ctx.store.dispatch('claimChannel'); if (res.ok) burst(at, res.coins, `+${res.coins}`); }
      ctx.store.dispatch('dismissStreamRecap');
      goLive(); return;
    }
    if (act === 'relayout') {
      const s = ctx.store.get();
      if (E.channelInfo(s).unclaimed >= 1) { const res = ctx.store.dispatch('claimChannel'); if (res.ok) burst(at, res.coins, `+${res.coins}`); }
      ctx.store.dispatch('dismissStreamRecap');
      render(true);
      body.querySelector('.st-setup')?.scrollIntoView({ block: 'start' });
      return;
    }
    if (act === 'endstream') {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to wrap up now'; return; }
      ctx.store.dispatch('endStream');
      el.scrollTop = 0; render(true); return;
    }
    if (act === 'pantryup') {
      const res = ctx.store.dispatch('upgradePantry');
      if (!res.ok) { ctx.toast(short(E.pantryInfo(ctx.store.get()).next?.price)); return; }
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
      head.innerHTML = `<input class="st-input" id="st-rename" aria-label="Channel name" maxlength="28" value="${esc(cur)}"><div class="row"><button class="btn small" data-act="saveName">Save</button><button class="btn small secondary" data-act="cancelName">Cancel</button></div>`;
      head.querySelector('input').focus();
      head.querySelector('input').onkeydown = e => { const go = { Enter: 'saveName', Escape: 'cancelName' }[e.key]; if (go) { e.preventDefault(); head.querySelector(`[data-act="${go}"]`).click(); } };
      editing = true; // keep the editor open until saved or cancelled
      return;
    }
    if (act === 'saveName') {
      const res = ctx.store.dispatch('renameChannel', { name: body.querySelector('#st-rename').value });
      if (!res.ok) ctx.toast('That name will not fit on the sign');
      render(true); body.querySelector('.st-rename')?.focus({ preventScroll: true }); return;
    }
    if (act === 'cancelName') { render(true); body.querySelector('.st-rename')?.focus({ preventScroll: true }); return; }
    if (act === 'claim') {
      const res = ctx.store.dispatch('claimChannel');
      if (!res.ok) { ctx.toast('Nothing in the jar yet'); return; }
      burst(at, res.coins, `+${res.coins}`);
      ctx.toast(`${count(res.coins, 'coin')} from the tip jar`);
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
      body.querySelector('.st-letter.funded')?.scrollIntoView({ block: 'nearest', behavior: glide() });
      setTimeout(() => { if (body.isConnected) render(true); }, 3600);
      return;
    }
  });
  render(true);
  const unsub = ctx.store.subscribe(() => render(false));
  // a fan milestone: on air it is a stamp on the cam and a cheer in the chat (never a note over the live panel);
  // off air a short note. (notify.js leaves milestones to this screen while it is open.)
  const unEvent = ctx.store.onEvent(ev => {
    if (ev.type !== 'milestone' || !body.isConnected) return;
    const r = ev.reward || {}, pay = [r.coins ? count(r.coins, 'coin') : '', r.trinkets ? count(r.trinkets, 'trinket') : '', r.feathers ? `${r.feathers} feather${r.feathers > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ');
    const fl = body.querySelector('.st-live [data-t="clipflash"]');
    if (fl) {
      fl.textContent = `${subsLabel(ev.subscribers)} fans!`;
      fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
      chatAdd(body.querySelector('.st-chatlog'), pick(HANDLES, 'ms' + ev.subscribers), `${fmtNum(ev.subscribers)} FANS!! congrats on the milestone${pay ? ` (+${pay})` : ''}`, null, 'clip');
    } else ctx.toast(`The channel reached ${fmtNum(ev.subscribers)} fans!${pay ? ` +${pay}` : ''}`);
  });
  return () => { unsub(); unEvent(); window.removeEventListener('resize', fitPin); };
}

/** Coins hop out of `r`: where the button was when it was tapped (the redraw may have replaced it since). */
function burst(r, coins, label) {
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
/** Does every vessel with food left in it have a bird? */
export function everyDishBusy(si) {
  const dish = spot => si.stage.spotSlot[spot], busy = new Set(si.birds.map(b => dish(b.spot)));
  return si.spots.every(s => !s || s.left <= 0 || busy.has(dish(s.index)));
}
export { clipLine, layoutLine };
