// Rare bird chases (1.31.0): the screens' shared parts. A report names a bird you know from home that has turned up
// somewhere it doesn't belong; a chase is a short stay there to look for it; the Bird Observatory (sponsored with golden
// feathers) brings more news. Used by the travel desk (report cards, the chase pass, the stay's chase strip, the
// observatory panel), the porch (the wanderer's tag and card), the journal ("Far from home") and the notes.
import * as E from '../engine.js';
import { BIRD_BY_ID, REGIONS } from '../data/birds.js';
import { CHASE_BY_ID } from '../data/chases.js';
import { VIEW_BY_ID } from '../data/views.js';
import { birdSVG, signaturePose } from '../art/bird.js';
import { ICONS } from '../art/icons.js';
import { chanceWord } from './xwords.js';
import { esc, fmtNum, fmtDuration, count } from '../ui.js';

const T = E.TUNING;
const REGION = Object.fromEntries(REGIONS.map(r => [r.id, r]));
export const chaseOf = id => CHASE_BY_ID[id] || null;
export const regionName = id => (REGION[id] ? REGION[id].name : 'somewhere');
const viewName = id => (VIEW_BY_ID[id] ? VIEW_BY_ID[id].name : '');
const bName = id => (BIRD_BY_ID[id] ? BIRD_BY_ID[id].name : 'bird');
const homeOf = id => (BIRD_BY_ID[id] ? regionName(BIRD_BY_ID[id].region) : 'home');
const amt = (icon, n) => `<span class="cz-amt">${ICONS[icon]}<b>${fmtNum(n)}</b></span>`;
const feathers = n => amt('feather', n);

/** A wanderer drawn as it looks there (the junco in England is the grey eastern kind). */
export function wandererArt(chaseId, size = 64, pose) {
  const c = chaseOf(chaseId);
  return c ? birdSVG(c.speciesId, { size, pose: pose || signaturePose(c.speciesId), variant: c.form || undefined, props: false }) : '';
}
/** "the Rose-breasted Grosbeak at the Seaside, English Hedgerow" (or without the view). */
export function chasePlace(chaseId, { view = true } = {}) {
  const c = chaseOf(chaseId);
  if (!c) return '';
  return view && viewName(c.viewId) ? `the ${viewName(c.viewId)}, ${regionName(c.regionId)}` : `the ${regionName(c.regionId)}`;
}
/** "Farm fields, English Hedgerow" for a label (no article). */
function placeLabel(chaseId) {
  const c = chaseOf(chaseId);
  if (!c) return '';
  return viewName(c.viewId) ? `${viewName(c.viewId)}, ${regionName(c.regionId)}` : regionName(c.regionId);
}
/** Why a bird you already have is worth the trip, in one line: it is a long way from home, and that counts on its own list. */
export function whyItCounts(chaseId, firstFind = true, state = null) {
  const c = chaseOf(chaseId);
  if (!c) return '';
  const where = c.homeText || `the ${homeOf(c.speciesId)}`;
  const e = state && state.journal[c.speciesId];
  // any bird in the wrong place is news (Monti 2026-12-27): say how this player knows it, if at all
  const known = !state || (e && e.seenHome) ? 'you know it from your porch' : e && e.seenAway ? 'you have met it on your travels' : "you haven't met it yet";
  const look = c.form ? `It belongs in ${where}; ${known === "you haven't met it yet" ? "you haven't met it, or its hooded western cousin, yet" : `you know its hooded western cousin${known === 'you know it from your porch' ? ' from your porch' : ' from your travels'}`}.`
    : `It belongs in ${where}; ${known}.`;
  return firstFind ? `${look} At the ${regionName(c.regionId)} it's far off course, and birders keep a list for every place, so it's a new find on that list.`
    : `${look} You've found it at the ${regionName(c.regionId)} before, and a bird this far off course is still worth seeing again.`;
}
function priceChips(p = {}) {
  return [p.coins && `<span class="chip">${ICONS.coin}<b>${fmtNum(p.coins)}</b></span>`, p.trinkets && `<span class="chip">${ICONS.trinket}<b>${fmtNum(p.trinkets)}</b></span>`,
    p.feathers && `<span class="chip">${ICONS.feather}<b>${fmtNum(p.feathers)}</b></span>`].filter(Boolean).join('');
}
const stayWords = ms => (ms >= 36e5 * 36 ? `about ${Math.round(ms / 864e5)} more days` : ms >= 36e5 * 20 ? 'about a day more' : ms >= 36e5 * 2 ? `${Math.round(ms / 36e5)} more hours` : 'not much longer');
const rewardLine = row => `${row.firstFind ? `Finding it earns ${feathers(row.feathers)} and a stamp on its journal page.` : `Found here before: seeing it again earns from ${feathers(row.feathers)}, more on a longer chase.`}`
  + (row.accepted ? '' : ` A photo of ${T.chase.recordQuality} stars or more gets the record accepted: ${feathers(row.recordFeathers ?? T.chase.recordFeathers)} more.`);
/** A report near your own home: no trip, it may just drop in at your porch (Monti 2026-12-27). */
const homeRewardLine = row => (row.homeFound ? '<b>It came to your porch!</b> It may look in again while it is about.'
  : 'No need to travel: keep the feeder full and it may drop in at your porch while it is about. Then again, it may not.')
  + ` Seeing it here earns ${feathers(row.feathers)}${row.accepted ? '' : `, and a photo of ${T.chase.recordQuality} stars or more ${feathers(row.recordFeathers)} more`}.`;

// ───────────────────────── the travel desk ─────────────────────────
/** The rare bird news: one pinned clipping per open report, with a "Chase it" button. Empty when there is none. */
export function reportsHTML(state, now) {
  const st = E.chaseStatus(state, now);
  if (!st.unlocked || !st.reports.length) return '';
  const cards = st.reports.map(row => {
    const c = row.chase, b = BIRD_BY_ID[row.speciesId];
    const why = row.reason === 'trip_in_progress' ? 'Come home from your trip first: one journey at a time.'
      : row.reason === 'expedition_in_progress' ? 'You are out on an expedition. It may still be there when you are back.'
        : row.reason === 'home_region' ? ''
          : row.reason === 'cannot_afford' ? `Not quite enough saved for the trip yet (from ${amt('coin', Math.min(...row.lengths.map(l => l.price.coins)))}).` : '';
    return `
    <article class="tv-chase paper" style="--accent:${(REGION[row.regionId] || {}).palette?.accent || '#c8553d'}">
      <i class="tape pink"></i>
      <p class="tv-chase-kicker"><span class="stamp tv-chase-stamp">${row.home ? 'Reported near you' : 'Rare bird reported'}</span><span class="tv-chase-left">likely there ${esc(stayWords(row.remainingMs))}</span></p>
      <div class="tv-chase-body">
        <span class="tv-chase-art sticker">${wandererArt(row.chaseId, 76)}</span>
        <div class="tv-chase-text">
          <h3>${esc(b.name)}${c.form ? ' <small>(the grey kind)</small>' : ''}</h3>
          <p class="tv-chase-where">Seen ${esc(c.where)}.<small>${esc(placeLabel(row.chaseId))}</small></p>
          <p class="tv-chase-why">${esc(c.why)}</p>
        </div>
      </div>
      <p class="tv-chase-count note">${esc(whyItCounts(row.chaseId, row.firstFind, state))}</p>
      <p class="tv-chase-reward">${row.home ? homeRewardLine(row) : `${row.sure ? `<b class="tv-chase-sure">Sure this time:</b> you have dipped it here twice, and the locals know just where it feeds. ` : ''}${rewardLine(row)}`}</p>
      ${row.home ? '' : `<div class="tv-chase-foot">
        ${why ? `<span class="tv-short">${why}</span>` : ''}
        <button class="btn berry" data-chase="${esc(row.id)}" ${row.available ? '' : 'disabled'}>Chase it</button>
      </div>`}
    </article>`;
  });
  return `<h2 class="tv-h2">Rare bird news</h2>${cards.join('')}`;
}

/** The chase pass (booking sheet): 3 hours or a day, a tip-off, your porch things, the chance in words and the fare. */
export function chasePassHTML(state, row, pick) {
  const c = row.chase, len = row.lengths.find(l => l.id === pick.len) || row.lengths[0];
  const opt = pick.tip ? len.tip : len;
  const ok = !!opt.affordable;
  const lens = row.lengths.map(l => {
    const o = pick.tip ? l.tip : l;
    const best = !l.dark && row.lengths.every(x => (pick.tip ? x.tip : x).chance <= o.chance) && row.lengths.some(x => (pick.tip ? x.tip : x).chance < o.chance);
    return `<button type="button" class="tv-len${l.id === len.id ? ' on' : ''}" role="radio" aria-checked="${l.id === len.id}" data-len="${l.id}" ${o.affordable && !l.dark ? '' : 'aria-disabled="true"'}>
        <b class="tv-len-name">${esc(l.name)}</b>
        <span class="tv-len-price">${ICONS.coin}${fmtNum(o.price.coins)}</span>
        <span class="tv-len-brings">${l.dark ? 'after dark: no' : esc(chanceWord(o.chance))}${best ? ' · best odds' : ''}</span>
      </button>`;
  }).join('');
  const tipCoins = len.tip.price.coins - len.price.coins;
  const chance = opt.chance >= 0.995 ? 'sure this time' : chanceWord(opt.chance);
  const left = Math.floor(state.coins) - opt.price.coins;
  const dark = row.lengths.some(l => l.dark);
  return `
  <div class="tv-pass tv-chase-pass" style="--accent:${(REGION[row.regionId] || {}).palette?.accent || '#c8553d'}">
    <div class="tv-pass-main">
      <p class="tv-pass-kicker">rare bird chase</p>
      <div class="tv-chase-passbird">
        <span class="sticker">${wandererArt(row.chaseId, 64)}</span>
        <div><b>${esc(bName(row.speciesId))}</b><span class="note">Seen ${esc(c.where)}. ${esc(placeLabel(row.chaseId))}</span></div>
      </div>
      <p class="tv-pass-k tv-pass-q">how long?</p>
      <div class="tv-lens" role="radiogroup" aria-label="How long to look">${lens}</div>
      <p class="tv-lens-note">A longer look is likelier to find it, and so is going while the news is fresh.${dark ? ' <b>It is dark there now:</b> a 3-hour chase would be over before first light.' : ' Three hours is the quick answer; a day gives it time to show up.'} It's a stay like any other: the birds there come too, and invites work as usual.</p>
      <button class="tv-guide tv-opt ${pick.tip ? 'on' : ''}" data-act="tip" aria-pressed="${pick.tip}" ${len.tip.affordable || pick.tip ? '' : 'disabled'}>
        <span class="tv-check">${pick.tip ? '&#10003;' : ''}</span>
        <span><b>A tip-off from a local birder</b> ${amt('coin', tipCoins)}<br>
        <small>Where it feeds and when. Makes finding it likelier.</small></span>
      </button>
      <p class="tv-pass-k tv-pass-q">your porch things</p>
      <button type="button" class="tv-guide tv-opt ${pick.home ? 'on' : ''}" data-act="homesetup" aria-pressed="${pick.home}">
        <span class="tv-check">${pick.home ? '&#10003;' : ''}</span>
        <span><b>Set out my home setup</b><br><small>${pick.home ? 'Furniture and toys go out as at home.' : 'Off: the porch there starts bare.'} Feeder and seed come along.</small></span>
      </button>
      <p class="tv-pass-pause">${ICONS.porch}<span>Home is paused while you're away.</span></p>
    </div>
    <div class="tv-pass-stub">
      <p class="tv-chase-rec">${row.accepted ? 'Its record here is already accepted.' : `A photo of ${T.chase.recordQuality} stars or more gets the record accepted: ${feathers(T.chase.recordFeathers)} more, once.`}</p>
      <p class="tv-chase-odds"><span class="tv-pass-k">finding it</span><b>${esc(chance)}</b></p>
      ${ok && left < 60 ? `<p class="tv-pass-warn">Leaves you ${amt('coin', Math.max(0, left))}. Mixed seed is free.</p>` : ''}
    </div>
  </div>
  <div class="tv-pass-go">
    <p class="tv-pass-total"><span class="tv-pass-k">fare</span>${priceChips(opt.price)}<span class="tv-pass-brings">&middot; ${row.firstFind ? 'a first find here' : 'seen here before'}: ${feathers(opt.feathers)}</span>${ok ? '' : `<span class="tv-short">need ${amt('coin', opt.price.coins - Math.floor(state.coins))} more</span>`}</p>
    <div class="tv-pass-foot">
      <button class="btn secondary" data-act="cancel">Not this time</button>
      <button class="btn berry" data-act="chasego" ${ok ? '' : 'disabled'}>Go!</button>
    </div>
  </div>`;
}

/** On a chase stay's postcard: who you are looking for, and how it is going. */
export function chaseStripHTML(state) {
  const ch = E.chaseOfTrip(state);
  if (!ch) return '';
  const c = ch.chase, name = bName(ch.speciesId);
  let line;
  if (ch.here) line = `<b>It's on the porch right now!</b> Quick, a photo of ${T.chase.recordQuality} stars or more gets the record accepted.`;
  else if (ch.found) line = `<b>Found it!</b> ${ch.accepted ? 'Record accepted.' : `It comes back now and then: a photo of ${T.chase.recordQuality} stars or more gets the record accepted.`}`;
  else if (ch.noSign) line = `No sign of it today; the locals think it has moved on. Going home now still counts as a dip, and two dips make the next chase of it sure.`;
  else line = `Keep the feeder full and an eye on the porch. It was seen ${esc(c.where)}.`;
  return `
  <div class="tv-chase-strip${ch.found ? ' found' : ''}${ch.here ? ' here' : ''}">
    <span class="sticker">${wandererArt(ch.chaseId, 52)}</span>
    <p><span class="tv-pass-k">on the chase</span><b>${esc(name)}</b><span class="tv-chase-strip-line">${line}</span></p>
    ${ch.found ? `<span class="stamp tv-chase-got">${ch.accepted ? 'record accepted' : 'found'}</span>` : ''}
  </div>`;
}

/** A line for coming home from a chase (the "Home again" card, the notes, the away recap). */
export function chaseHomeLine(chase) {
  if (!chase || !chaseOf(chase.chaseId)) return '';
  const name = bName(chase.speciesId);
  if (chase.found) return `${chase.first ? `A first for the ${regionName(chase.regionId)}: the ${name} is on your "Far from home" list.` : `You saw the ${name} at the ${regionName(chase.regionId)} again.`}${chase.accepted ? ' Record accepted.' : ''}`;
  if (!chase.dipped) return `You came home before the ${name} showed. That's no dip; there will be other reports.`;
  return chase.sureNext ? `You dipped the ${name} (missed it, as birders say). That's twice: the next report of it at the ${regionName(chase.regionId)} is a sure find.` : `You dipped the ${name} (missed it, as birders say). It happens to everyone. There will be other reports.`;
}

let obsOpen = false;
export function setObservatoryOpen(open) { obsOpen = open; }
/** The Bird Observatory panel on the travel desk: what it does, its level, the next level and its price. */
export function observatoryHTML(state, now) {
  const info = E.observatoryInfo(state);
  if (!info.unlocked) return '';
  const st = E.chaseStatus(state, now);
  const pips = Array.from({ length: info.max }, (_, i) => `<i class="${i < info.level ? 'on' : ''}"></i>`).join('');
  const half = x => { const r = Math.round(x * 2) / 2; return Number.isInteger(r) ? String(r) : `${Math.floor(r)}½`; };
  const days = ([a, b]) => `${half(a)} to ${half(b)} days`;
  const built = info.levels.filter(l => l.built);
  const news = st.reports.length ? `${count(st.reports.length, 'report')} open above.`
    : st.quiet ? 'No wanderers about this month. Most turn up in autumn and winter.'
      : 'No news right now. The next report could come any day.';
  const next = info.next;
  return `
  <details class="tv-res tv-obs paper" ${obsOpen ? 'open' : ''}>
    <summary><span class="label">Bird Observatory</span><span class="note">${info.level ? `level ${info.level} · ` : ''}rare bird news</span></summary>
    <p class="tv-res-what">Rare bird reports come in every ${days(info.now.reportEveryDays)}, and each bird is likely to stay ${days(info.now.reportDays)}. ${news}</p>
    <p class="tv-res-what">Your "Far from home" list: <b>${st.farCount}</b> of the ${st.reachable} birds and places that make the news.</p>
    <div class="tv-res-row">
      <div class="tv-res-top"><b>Sponsor the observatory</b><span class="tv-pips" aria-label="level ${info.level} of ${info.max}">${pips}</span></div>
      ${built.length ? `<p class="note tv-obs-built">${built.map(l => esc(l.name)).join(' · ')}</p>` : ''}
      ${next ? `<p class="tv-obs-next">Next: <b>${esc(next.name)}</b>. ${esc(next.note)} Reports every ${days(next.effects.reportEveryDays)}, birds stay ${days(next.effects.reportDays)}${next.effects.maxOpen > info.now.maxOpen ? `, up to ${next.effects.maxOpen} reports at once` : ''}, a tip-off costs ${amt('coin', next.effects.tipCoins)}, chases are a little likelier, and every find pays ${feathers(next.effects.findBonus)} more than a plain one.</p>
      <div class="tv-res-bottom"><span class="tv-res-price">${priceChips(next.price)}</span><button class="btn small ${next.affordable ? '' : 'secondary'}" data-act="observatory" ${next.affordable ? '' : 'disabled'}>Sponsor</button></div>`
    : `<p class="tv-obs-next"><span class="stamp tv-max">Fully staffed</span> The observatory is all it can be.</p>`}
    </div>
  </details>`;
}
/** The confirm sheet for sponsoring the observatory. */
export function observatorySheetHTML(state) {
  const info = E.observatoryInfo(state), next = info.next;
  if (!next) return '';
  return `
  <div class="tv-spon tv-obs-spon">
    <p class="label">Sponsor the Bird Observatory</p>
    <p>Level ${info.level} &rarr; <b>${next.level}: ${esc(next.name)}</b>. ${esc(next.note)}</p>
    <p class="note">Rare bird news more often, birds that stay longer, better local knowledge on every chase.</p>
    <p class="tv-spon-cost">This costs ${priceChips(next.price)}</p>
    <p class="tv-spon-have note" role="status">You have ${count(state.coins, 'coin')} and ${count(state.feathers, 'feather')}.</p>
    <div class="tv-pass-foot">
      <button class="btn secondary" data-act="cancel">Not now</button>
      <button class="btn berry" data-act="obsgo">Sponsor</button>
    </div>
  </div>`;
}

// ───────────────────────── the porch ─────────────────────────
/** The wanderer's card lines: where it should be, why it's here, and what a good photo does. */
export function wandererCardHTML(state, v) {
  const c = chaseOf(v.wanderer);
  if (!c) return '';
  const f = state.chases.far[c.id];
  const rec = f && f.accepted ? 'Record accepted: it is in the book.' : `A photo of ${T.chase.recordQuality} stars or more gets the record accepted: ${feathers(T.chase.recordFeathers)}.`;
  const first = !f || f.finds <= 1;
  const line = first ? `Far off course here: a first for your ${regionName(c.regionId)} list.` : `Far off course here, and you've found it at the ${regionName(c.regionId)} before.`;
  return `<div class="pb-card-look note pb-wander-note">${esc(line)} ${rec}</div>`;
}

// ───────────────────────── the journal ─────────────────────────
/** A species page's "Far from home" section (empty when it has never been found away from where it belongs). */
export function farSectionHTML(state, speciesId, photoHTML) {
  const rows = E.farFromHome(state, speciesId);
  if (!rows.length) return '';
  const date = t => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  return `
  <section class="jr-far">
    <h3 class="jr-sec">Far from home <small>${rows.length === 1 ? 'seen away from where it belongs' : `${rows.length} places`}</small></h3>
    ${rows.map(r => `
      <div class="jr-far-row">
        ${r.photo && photoHTML ? `<span class="jr-far-photo">${photoHTML(r.photo)}</span>` : `<span class="jr-far-art">${wandererArt(r.chaseId, 56)}</span>`}
        <p><b>${esc(regionName(r.regionId))}</b>, ${esc(date(r.firstAt))}${r.finds > 1 ? ` · seen on ${r.finds} chases` : ''}<br>
        <span class="note">${esc(r.chase.where)}.</span></p>
        <span class="stamp jr-far-stamp${r.accepted ? '' : ' plain'}">${r.accepted ? 'record accepted' : 'seen'}</span>
      </div>`).join('')}
  </section>`;
}

// ───────────────────────── notes ─────────────────────────
export function reportNote(ev, state = null) {
  if (state && ev.regionId === state.homeRegion) return `Rare bird reported near you: ${withName(ev.speciesId)}! Keep the feeder full; it may drop in.`;
  return `Rare bird reported: ${withName(ev.speciesId)} at the ${regionName(ev.regionId)}! It's on the travel desk.`;
}
const withName = id => `${/^[AEIOU]/.test(bName(id)) ? 'an' : 'a'} ${bName(id)}`;
export function foundNote(ev) {
  return `${ev.first ? 'Found it!' : 'There it is again!'} ${ev.home ? 'The rare' : 'The'} ${bName(ev.speciesId)} ${ev.home ? 'reported near you has dropped in' : 'is at your porch'}, a long way from home. +${ev.reward.feathers} feather${ev.reward.feathers === 1 ? '' : 's'}.`;
}
export function recordNote(ev) {
  return `Record accepted: your photo of the ${bName(ev.speciesId)} at the ${regionName(ev.regionId)} is in the book. +${ev.reward.feathers} feathers.`;
}
export { fmtDuration };
