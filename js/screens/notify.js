// Porchlight Birds — global reactions to engine events on any screen. Owned by the porch part.
// install(ctx) is called once at startup by main.js. It shows friendly toasts for the important
// moments (throttled, de-duplicated, never a flood) and the "While you were away" scrapbook page.
import * as E from '../engine.js';
import { count, withA, withThe } from '../ui.js';
import { BIRDS, BIRD_BY_ID, REGIONS } from '../data/birds.js';
import { EXPEDITION_BY_ID, EXPEDITION_BIRD_BY_ID } from '../data/expeditions.js';
import { birdSVG } from '../art/bird.js';
import { expeditionBirdSVG } from '../art/expedition.js';
import { openSheet, esc, fmtNum, fmtDuration, setToastHandler } from '../ui.js';
import { ICONS } from '../art/icons.js';
import { starsHTML, aBird, porchHooks, flyToHud, showKeepsakeReveal } from './porch.js';
import { hintWord, hintLine, legendWords } from './xwords.js';
import { RARE_LOOK_NAMES, SEASON_LOOKS, SEASON_NAMES } from '../data/seasons.js';
import { chaseOf, chaseHomeLine, wandererArt, reportNote, foundNote, recordNote } from './chases.js';

const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
/** "Spring has come to the Eastern Backyard." and the like (v12): one line for a season turning at home. */
function seasonLine(regionId, season) {
  const where = (REGIONS.find(r => r.id === regionId) || {}).name || 'the porch';
  const said = { winter: `Winter has come to the ${where}.`, spring: `Spring has come to the ${where}. Watch for birds coming back!`, summer: `Summer on the ${where}.`,
    fall: `Autumn on the ${where}: some birds are getting ready to leave.`, dry: `The dry season has come to the ${where}.`, green: `The rains have come: it is the green season at the ${where}.` };
  return said[season] || `${SEASON_NAMES[season] || 'A new season'} at the ${where}.`;
}
/** The note for a bird's first visit in its seasonal plumage (v12). */
export const seasonLookLine = id => `${cap(aBird(id))} in ${SEASON_LOOKS[id].label} plumage! A new look for the journal.`;
/** The note for a bird that comes in a look not seen before: `usualSeen` = its usual look (the male, the grey owl) has been here. */
export function newLookLine(id, look, usualSeen) {
  const sl = SEASON_LOOKS[id];
  if (sl && look === sl.variant) return seasonLookLine(id);
  const fm = BIRD_BY_ID[id].forms;   // a colour, not a sex: the red screech-owl
  if (fm && look === fm.variant) return `${cap(withA(fm.label))} ${birdName(id)} is on the porch!${usualSeen ? ' Now you have seen both colours.' : ''}`;
  // the first female of a species whose female looks different: worth a note, it fills the other half of its journal page
  return `A female ${birdName(id)} is on the porch!${usualSeen ? ' Now you have seen the pair.' : ''}`;
}
const birdName = id => (BIRD_BY_ID[id] && BIRD_BY_ID[id].name) || 'a bird';
const regionName = id => (REGIONS.find(r => r.id === id) || {}).name || 'far away';
const xBirdName = id => (EXPEDITION_BIRD_BY_ID[id] && EXPEDITION_BIRD_BY_ID[id].name) || 'a rare bird';
export const expeditionPlace = id => withThe((EXPEDITION_BY_ID[id] && EXPEDITION_BY_ID[id].name) || 'expedition');
/** Expedition finds in a recap that are new (not found on an earlier expedition: finds are recorded when you come home). */
function xNewFinds(state, ids) {
  return [...new Set(ids || [])].filter(id => { const b = EXPEDITION_BIRD_BY_ID[id]; const r = b && state && state.expeditions && state.expeditions[b.expedition]; return b && !(r && r.found && r.found[id] !== undefined); });
}
/** Every bird from there is home already, so a trip there brings souvenirs instead of a bird. */
const allHome = (s, regionId) => !BIRDS.some(b => b.region === regionId && !s.homeList.includes(b.id));
/** A length of time that can't be read as metres: "45 minutes", "3 hours", "2h 15m" (the h shows what m is). */
function spanWords(ms) {
  const m = Math.max(1, Math.round(ms / 60000)), hh = Math.floor(m / 60), mm = m % 60;
  return hh ? (mm ? `${hh}h ${mm}m` : `${hh} hour${hh === 1 ? '' : 's'}`) : `${mm} minute${mm === 1 ? '' : 's'}`;
}
const NUM_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const numWord = n => NUM_WORDS[n] || String(n);
/**
 * v14: where an odd half invite after a stay came from. A full 3-hour stay earns one; going home early keeps only full
 * days, so then the half was saved from an earlier stay. The stay's length is on its tripLog line.
 */
function halfWords(state, h) {
  const last = state && (state.tripLog || []).at(-1);
  const len = last && ((E.TUNING.stay && E.TUNING.stay.lengths) || []).find(l => l.id === last.lengthId);
  return !h.early && len && len.halves % 2 ? 'This short stay earned ½ invite. One more short stay makes it whole.' : 'Your ½ invite from before is still saved.';
}
/**
 * v14: the line for coming home from a stay (the tripHome event, or the away recap's copy of it): who is coming (they
 * still have to find the porch), whether invites are left to give, a souvenir. `opener`: false when a title says it.
 */
export function homeLine(state, h, { opener = true } = {}) {
  const where = regionName(h.regionId);
  const invited = (h.invited || []).filter(id => BIRD_BY_ID[id]);
  const parts = opener ? [`Home again from the ${where}!`] : [];
  if (h.chase) parts.push(chaseHomeLine(h.chase));   // v15: found the wanderer, or a dip
  // a bird that has already found the porch gets its own "Invitation accepted" line, so only the ones still on the way
  const coming = invited.filter(id => !(state && state.journal && state.journal[id] && state.journal[id].seenHome));
  if (coming.length) parts.push(`${cap(listNames(coming.map(id => `the ${birdName(id)}`)))} ${coming.length === 1 ? 'is' : 'are'} coming ${opener ? 'too' : 'home with you'}, and still ${coming.length === 1 ? 'has' : 'have'} to find your porch.`);
  if (state && state.tripReturn) parts.push(`You have ${count(Math.floor((state.inviteHalves || 0) / 2), 'invite')} to give: pick who comes home on the travel desk.`);
  else if (h.invitesLeft) parts.push(`${count(h.invitesLeft, 'invite')} saved for another trip.`);
  else if (!invited.length && state && (state.inviteHalves || 0) % 2) parts.push(halfWords(state, h));
  if (h.souvenir) parts.push(`A souvenir too: ${priceText(h.souvenir)}.`);
  if (!opener && !parts.length && !invited.length) parts.push('Nobody new came home this time, but what a view.');
  return parts.join(' ');
}
const currentScreen = () => (document.getElementById('screen') || {}).dataset?.screen || '';
const priceText = (p = {}) => [p.coins && count(p.coins, 'coin'), p.trinkets && count(p.trinkets, 'trinket'), p.feathers && `${p.feathers} feather${p.feathers > 1 ? 's' : ''}`].filter(Boolean).join(', ');

let installed = false;
let lastRecap = null;
/** The last away recap shown ({visits, newSpecies, shownAt (performance.now)}), so the porch can bring those birds back into view. */
export function recentRecap() { return lastRecap; }

// ───────────────────────── the note slot ─────────────────────────
// ONE small paper note at a time. On the porch it hangs in the sky just under the porch header (never
// over the floor spots, the gift pile or the seed panel); on other screens just above the tab bar. It
// never covers the HUD, a header, the tabs or an open sheet: event notes wait while a sheet / recap is
// open, and a note for something the player just did sits in the dim space above the sheet (or, with
// no room there, tucked into the top of the sheet's own content). Every ctx.toast goes through here.
const SHOW_MS = 2900, GAP_MS = 500, STALE_MS = 30000;
const readMs = (text, ms) => Math.max(ms, text.length * 60);   // a long note stays up long enough to read
const queue = [];
const lastByKey = new Map();
let slotEl = null, hideTimer = null, pumpTimer = null, showingUntil = 0, getState = () => null;

function slot() {
  const app = document.getElementById('app') || document.body;
  if (slotEl && slotEl.isConnected) { if (slotEl.parentElement !== app) { slotEl.remove(); slotEl.classList.remove('in-sheet'); app.appendChild(slotEl); } return slotEl; }
  slotEl = document.createElement('div');
  slotEl.className = 'nt-note';
  slotEl.setAttribute('role', 'status');
  slotEl.setAttribute('aria-live', 'polite');
  slotEl.hidden = true;
  app.appendChild(slotEl);
  return slotEl;
}
/** Where the slot goes now. Returns false when there is no calm place for it. */
function placeSlot(el, overSheet) {
  const app = document.getElementById('app');
  if (!app) return true;
  const ar = app.getBoundingClientRect();
  const ov = document.getElementById('overlay');
  const sheet = ov && ov.firstElementChild;
  el.style.top = ''; el.style.bottom = '';
  if (sheet) {
    if (!overSheet) return false;
    // in the dimmed space above the open sheet, never on it
    const sr = sheet.getBoundingClientRect();
    const hud = document.getElementById('hud');
    const topLimit = hud && !hud.hidden ? hud.getBoundingClientRect().bottom : ar.top;
    el.classList.add('over-sheet');
    if (sr.top - topLimit >= 58) { el.style.bottom = Math.round(ar.bottom - sr.top + 10) + 'px'; return true; }
    // no room above a tall sheet: the note goes into the top of the sheet's content instead of over it
    el.classList.add('in-sheet');
    sheet.insertBefore(el, sheet.firstChild);
    return true;
  }
  el.classList.remove('over-sheet');
  const porchScene = document.querySelector('.porch-scene');
  if (porchScene && porchScene.offsetParent) {
    el.style.top = Math.round(porchScene.getBoundingClientRect().top - ar.top + 14) + 'px';
    return true;
  }
  const tabs = document.getElementById('tabs');
  // no tab bar (onboarding): the bottom holds the big next-step button, so the note sits at the top
  if (!tabs || tabs.hidden) { el.style.top = '12px'; return true; }
  const tabTop = tabs.getBoundingClientRect().top;
  // a big button just above the tab bar (Go live, Tip it out ...): the note goes up under the HUD instead of over it
  const busy = [...document.querySelectorAll('#screen .btn')].some(b => { const r = b.getBoundingClientRect(); return r.height && r.bottom > tabTop - 64 && r.top < tabTop; });
  if (busy) {
    const hud = document.getElementById('hud');
    const above = hud && !hud.hidden ? hud.getBoundingClientRect().bottom : ar.top;
    const strip = document.querySelector('#screen .st-tabs, #screen .sh-tabs, #screen .jr-tabs');   // the screen's own tabs stay free
    const sr = strip && strip.getBoundingClientRect();
    el.style.top = Math.round((sr && sr.height && sr.top < above + 60 ? sr.bottom : above) - ar.top + 10) + 'px';
    return true;
  }
  el.style.bottom = Math.round(ar.bottom - tabTop + 8) + 'px';
  return true;
}
function clearNote() {
  clearTimeout(hideTimer); hideTimer = null;
  if (!slotEl) return;
  slotEl.hidden = true;
  slotEl.className = 'nt-note';
  slotEl.textContent = '';
  const app = document.getElementById('app');
  if (app && slotEl.parentElement && slotEl.parentElement !== app) { slotEl.remove(); app.appendChild(slotEl); }
}
function showNote(text, { overSheet = false, ms = SHOW_MS } = {}) {
  const el = slot();
  clearNote();
  if (!placeSlot(el, overSheet)) return false;
  el.textContent = text;
  el.style.setProperty('--tilt', ((text.length % 5) - 2) * 0.6 + 'deg');
  el.hidden = false;
  void el.offsetWidth;
  el.classList.add('in');
  showingUntil = performance.now() + ms;
  hideTimer = setTimeout(() => {
    el.classList.add('out');
    hideTimer = setTimeout(clearNote, 320);
  }, ms);
  return true;
}
const overlayOpen = () => { const o = document.getElementById('overlay'); return !!(o && o.children.length); };
function calm() {
  if (overlayOpen()) return false;                       // never over a card, sheet or recap
  const s = getState();
  if (s && s.away) return false;                         // the recap comes first
  return true;
}
function pump() {
  clearTimeout(pumpTimer); pumpTimer = null;
  const t = performance.now();
  for (let i = queue.length - 1; i >= 0; i--) if (t - queue[i].at > (queue[i].prio >= 3 ? STALE_MS * 3 : STALE_MS) || (queue[i].notOn && queue[i].notOn === currentScreen())) queue.splice(i, 1);
  if (!queue.length) return;
  const wait = showingUntil + GAP_MS - t;
  if (wait > 0) { pumpTimer = setTimeout(pump, wait + 20); return; }
  if (!calm()) { pumpTimer = setTimeout(pump, 700); return; }
  const next = queue.shift();
  const ms = readMs(next.text, SHOW_MS);
  showNote(next.text, { ms });
  if (queue.length) pumpTimer = setTimeout(pump, ms + GAP_MS + 20);
}
/** Queue a note about something that happened (engine events). De-duplicated, never more than 3 waiting. */
function say(text, { key = text, prio = 1, cooldown = 20000, notOn = null } = {}) {
  const t = performance.now();
  if (lastByKey.has(key) && t - lastByKey.get(key) < cooldown) return;
  lastByKey.set(key, t);
  queue.push({ text, prio, at: t, notOn });
  queue.sort((a, b) => b.prio - a.prio || a.at - b.at);
  while (queue.length > 3) queue.pop();
  pump();
}
/**
 * Immediate feedback for something the player just did ("Topped up.", "Not enough coins").
 * Replaces any note on screen. With a sheet open it sits in the dim space above the sheet, or is
 * skipped when there is no room (the sheet itself shows the result).
 */
export function note(text) {
  if (!text) return;
  const ms = readMs(text, 2400);
  showNote(text, { overSheet: true, ms });
  if (queue.length) { clearTimeout(pumpTimer); pumpTimer = setTimeout(pump, ms + GAP_MS); }
}

function listNames(names) {
  if (names.length <= 1) return names.join('');
  if (names.length === 2) return names.join(' and ');
  return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
}

export function install(ctx) {
  if (installed) return;
  installed = true;
  setToastHandler(note);
  const { store } = ctx;
  getState = () => store.get();
  let lastTouch = -Infinity;
  // a card or sheet opening takes the stage: a note placed for the open screen leaves at once
  const ov = document.getElementById('overlay');
  if (ov && 'MutationObserver' in window) new MutationObserver(() => {
    if (slotEl && !slotEl.hidden && ov.children.length && !slotEl.classList.contains('over-sheet')) clearNote();
    if (slotEl && !slotEl.hidden && !ov.children.length && slotEl.classList.contains('over-sheet')) clearNote();
    if (!ov.children.length && queue.length) { clearTimeout(pumpTimer); pumpTimer = setTimeout(pump, 400); }
  }).observe(ov, { childList: true });
  // another tab opened under a note: it moves to that screen's own calm place
  const scrEl = document.getElementById('screen');
  if (scrEl && 'MutationObserver' in window) new MutationObserver(() => { if (slotEl && !slotEl.hidden && !overlayOpen()) placeSlot(slotEl, false); }).observe(scrEl, { attributes: true, attributeFilter: ['data-screen'] });
  document.addEventListener('pointerdown', () => { lastTouch = performance.now(); }, true);

  // arrivals close together become one note ("3 new visitors on the porch: ...")
  const arrivals = { fresh: [], rare: [], timer: null };
  function flushArrivals() {
    arrivals.timer = null;
    const fresh = [...new Set(arrivals.fresh)], rare = [...new Set(arrivals.rare)].filter(id => !fresh.includes(id));
    arrivals.fresh = []; arrivals.rare = [];
    if (currentScreen() === 'porch' || currentScreen() === 'onboarding') return;   // the scene itself marks them
    if (fresh.length === 1) say(`New visitor! ${cap(aBird(fresh[0]))} is on the porch.`, { key: 'new:' + fresh[0], prio: 3 });
    else if (fresh.length > 1) say(`${fresh.length} new visitors on the porch: ${listNames(fresh.map(birdName))}!`, { key: 'new:' + fresh.join(), prio: 3 });
    else if (rare.length === 1) say(`${cap(aBird(rare[0]))} is on the porch right now.`, { key: 'rare:' + rare[0], prio: 2, cooldown: 120000 });
    else if (rare.length > 1) say(`Rare company on the porch: ${listNames(rare.map(birdName))}.`, { key: 'rare:' + rare.join(), prio: 2, cooldown: 120000 });
  }
  function noteArrival(kind, id) {
    arrivals[kind].push(id);
    clearTimeout(arrivals.timer);
    arrivals.timer = setTimeout(flushArrivals, 1600);
  }

  // ── away recap ──
  let recapTimer = null;
  function maybeShowRecap(delay = 700) {
    clearTimeout(recapTimer);
    recapTimer = setTimeout(() => {
      const s = store.get();
      if (!s || !s.homeRegion || !s.away) return;
      if (currentScreen() === 'onboarding') return;
      // never in the middle of something: wait for an open card to close, for Arrange mode to end,
      // and for a moment without taps
      if (openRecap && openRecap.sh.el.isConnected) { showRecap(s.away); return; }
      const busy = overlayOpen() || document.querySelector('.porch.arranging') || performance.now() - lastTouch < 2500;
      if (busy) { maybeShowRecap(1200); return; }
      showRecap(s.away);
    }, delay);
  }
  /** The live stream line of the card: read from the stream as it is now, so it never shows old numbers. */
  function liveLine(recap) {
    const st0 = store.get(), live = st0.channel && st0.channel.live;
    const a = recap.onAir && live && live.id === recap.onAir.id ? E.streamInfo(st0, ctx.now()) : null;
    if (!a) {
      if (recap.onAir && !(recap.streams || []).some(x => x.id === recap.onAir.id)) return 'The livestream has wrapped up since: the recap is in the studio.';
      return '';
    }
    const g = recap.streamGuests || 0;
    const so = `${fmtNum(a.guestCount)} guest${a.guestCount === 1 ? '' : 's'} of ${a.species} kind${a.species === 1 ? '' : 's'} so far`;
    // 1.29.0: out in the wild the stream is on hold (frozen where it was), and picks up when you're home
    if (a.paused) return `Your livestream is on hold till you're back from the wild: ${so}, and the food is still out for when it picks up again.`;
    const best = a.bestClip || (recap.streamClips || [])[0];
    const hrs = ms => spanWords(ms >= 3600000 ? Math.floor(ms / 3600000) * 3600000 : ms);
    const tripLeft = a.tripEndsAt ? Math.max(0, a.tripEndsAt - ctx.now()) : null;
    const left = a.wrapAt ? 'it is wrapping up (only scraps left)' : tripLeft !== null && tripLeft <= a.remainingMs + 60000 ? `it ends with your trip in about ${hrs(tripLeft)}` : `seed for about ${hrs(a.remainingMs)} more`;
    const away = g ? ` (${g >= a.guestCount ? 'all' : fmtNum(g)} of them while you were out)` : '';
    if (a.region) return `Your livestream from the ${regionName(a.region)} is still on air, with extra buzz for somewhere new: ${so}${away}${best ? `, and a moment worth clipping (${birdName(best.speciesId)})` : ''}. ${a.birds.length ? `${a.birds.length} on the stage right now` : 'The stage is quiet right now'}, ${fmtNum(a.viewers)} watching, ${left}.`;
    return `Your livestream is still on air: ${fmtNum(a.guestCount)} guest${a.guestCount === 1 ? '' : 's'} of ${a.species} kind${a.species === 1 ? '' : 's'} so far${away}${best ? `, and a moment worth clipping (${birdName(best.speciesId)})` : ''}. ${a.birds.length ? `${a.birds.length} on the stage right now` : 'The stage is quiet right now'}, ${fmtNum(a.viewers)} watching, ${left}.`;
  }
  /** Two away stretches seen as one (a second gap while the card was still open). */
  function mergeRecap(a, b) {
    const out = { ...a, to: b.to, onAir: b.onAir };
    for (const k of Object.keys(b)) {
      if (k === 'from' || k === 'to' || k === 'onAir') continue;
      const x = a[k], y = b[k];
      if (typeof y === 'number') out[k] = (x || 0) + y;
      else if (typeof y === 'boolean') out[k] = !!x || y;
      else if (Array.isArray(y)) out[k] = [...(Array.isArray(x) ? x : []), ...y];
      else if (typeof y === 'string') out[k] = y;                 // the season the porch turned to (v12): the newest one
      else if (y && typeof y === 'object') { const o = { ...(x || {}) }; for (const [kk, v] of Object.entries(y)) o[kk] = typeof v === 'number' ? (o[kk] || 0) + v : v; out[k] = o; }
    }
    out.newSpecies = [...new Set(out.newSpecies || [])];
    out.keepsakes = [...new Set(out.keepsakes || [])];
    out.migrantsBack = [...new Set(out.migrantsBack || [])];
    if (out.streamClips) { out.streamClips.sort((p, q) => (q.score || 0) - (p.score || 0) || p.at - q.at); out.streamClips.length = Math.min(3, out.streamClips.length); }
    return out;
  }
  let openRecap = null;   // {sh, recap} while the card is up
  function showRecap(away) {
    const fresh = JSON.parse(JSON.stringify(away));
    store.dispatch('dismissAway');                 // shown once, whatever happens to the page next
    // still showing the last card (a second gap went by without it being closed): fold the new stretch into it
    const merging = openRecap && openRecap.sh.el.isConnected;
    const recap = merging ? mergeRecap(openRecap.recap, fresh) : fresh;
    lastRecap = { visits: recap.visits || {}, newSpecies: recap.newSpecies || [], shownAt: performance.now() };
    const span = spanWords(Math.max(0, recap.to - recap.from));
    const visits = Object.entries(recap.visits || {}).sort((a, b) => b[1] - a[1]);
    const isNew = new Set(recap.newSpecies || []);
    const kept = new Set(recap.keepsakes || []);
    const trip = store.get().trip;
    const holiday = !!trip && allHome(store.get(), trip.regionId);
    const tile = ([id, n]) => `<div class="nt-bird">${isNew.has(id) ? '<span class="stamp">new</span>' : kept.has(id) ? '<span class="stamp">gift</span>' : ''}
        ${birdSVG(id, { size: 60 })}<div class="nt-n">x${n}</div><span class="nt-name">${esc(birdName(id))}</span></div>`;
    // the news first: birds never seen before, then birds that left a keepsake. The regulars fold into one line.
    const stars = [...visits.filter(([id]) => isNew.has(id)), ...visits.filter(([id]) => kept.has(id) && !isNew.has(id))];
    const regulars = visits.filter(v => !stars.includes(v));
    const short = !stars.length && regulars.length <= 4;
    const birds = short ? regulars.map(tile).join('') : stars.map(tile).join('');
    const regularVisits = regulars.reduce((a, [, n]) => a + n, 0);
    const folded = !short && regulars.length ? `<details class="nt-regulars"><summary><span>${stars.length ? 'And the' : 'The'} regulars: ${regulars.length} kind${regulars.length === 1 ? '' : 's'}, ${regularVisits} visit${regularVisits === 1 ? '' : 's'}</span></summary><div class="nt-birds">${regulars.map(tile).join('')}</div></details>` : '';
    // the amounts belong to the count beside them: with gifts on the boards that is the whole pile, older gifts included
    const pile = E.giftPileTotal(store.get()), sum = pile.count ? pile : recap;
    const loot = [];
    if (sum.coins) loot.push(`<span class="chip" data-cur="coins">${ICONS.coin}<b>${fmtNum(sum.coins)}</b></span>`);
    if (sum.trinkets) loot.push(`<span class="chip" data-cur="trinkets">${ICONS.trinket}<b>${fmtNum(sum.trinkets)}</b></span>`);
    if (sum.feathers) loot.push(`<span class="chip" data-cur="feathers">${ICONS.feather}<b>${fmtNum(sum.feathers)}</b></span>`);
    const lines = [], small = [];   // the headlines, and the rest of the news
    const home = store.get().homeRegion;
    // a bird met at a trip porch for the first time is new too, but not a guest at home yet (v14: it has no home visit)
    const metAway = id => BIRD_BY_ID[id] && BIRD_BY_ID[id].region !== home && !(store.get().journal[id] || {}).seenHome;
    const guests = [...isNew].filter(id => BIRD_BY_ID[id] && BIRD_BY_ID[id].region !== home && !metAway(id)), locals = [...isNew].filter(id => !guests.includes(id) && !metAway(id));
    if (guests.length) lines.push(`Invitation accepted: ${listNames(guests.map(id => `the ${birdName(id)}`))} found your porch!`);
    if (locals.length) lines.push(`First visit${locals.length > 1 ? 's' : ''} ever: ${locals.map(birdName).join(', ')}!`);
    // seasons and rare plumages (v12): a new season, migrants back for it, and any rare-look visitors
    if (recap.season) lines.push(seasonLine(home, recap.season));
    if (recap.migrantsBack && recap.migrantsBack.length) lines.push(recap.migrantsBack.length > 2 ? `${cap(numWord(recap.migrantsBack.length))} birds are back for the season!` : `Back for the season: ${listNames(recap.migrantsBack.map(id => `the ${birdName(id)}`))}!`);
    const rares = recap.rareVisits || [];
    if (rares.length) {
      const st1 = store.get(), r1 = rares[0];
      const photo = st1.journal[r1.speciesId] && st1.journal[r1.speciesId].rare && st1.journal[r1.speciesId].rare.photo;
      lines.push(`<span class="nt-rare">${birdSVG(r1.speciesId, { size: 44, morph: r1.morph, props: false })}<span>A <b>${esc(RARE_LOOK_NAMES[r1.morph].toLowerCase())} ${esc(birdName(r1.speciesId))}</b> came by while you were out${rares.length > 1 ? `, and ${rares.length - 1} more rare look${rares.length > 2 ? 's' : ''}` : ''}!${photo ? ' The trail cam got its picture.' : ''}${store.get().visitors.some(v => v.morph) ? ' One is still on the porch.' : ''}</span></span>`);
    }
    // v15: rare bird news, and a wanderer found at a chase porch while you were out
    const wand = (recap.wanderers || []).filter(x => chaseOf(x.chaseId));
    if (wand.length) lines.push(`<span class="nt-rare">${wandererArt(wand[0].chaseId, 44)}<span><b>${wand[0].first ? 'Found it' : 'Seen again'}: the ${esc(birdName(wand[0].speciesId))}</b> came to your porch at the ${esc(regionName(wand[0].regionId))}, a long way from home. +${wand.reduce((a, x) => a + x.feathers, 0)} feathers.</span></span>`);
    const recs = (recap.records || []).filter(x => chaseOf(x.chaseId));
    if (recs.length) lines.push(`Record accepted: the trail cam's photo of the ${esc(listNames(recs.map(x => birdName(x.speciesId))))} is in the book. +${recs.reduce((a, x) => a + (x.feathers || 0), 0)} feathers.`);
    const news = (recap.chaseReports || []).filter(x => chaseOf(x.chaseId) && E.chaseStatus(store.get(), ctx.now()).reports.some(r => r.chaseId === x.chaseId));
    if (news.length) lines.push(`Rare bird reported: ${esc(listNames(news.map(x => `the ${birdName(x.speciesId)} at the ${regionName(x.regionId)}`)))}!${currentScreen() !== 'travel' ? '<div class="nt-act"><button class="btn small secondary" data-go="travel">See the news</button></div>' : ''}`);
    if (kept.size) lines.push(`Something special is waiting on the boards: a keepsake from ${listNames([...kept].map(id => `the ${birdName(id)}`))}.`);
    // v14: a stay. New birds met at the trip porch, and the homecoming
    const stayNew = (recap.staySightings || []).filter(id => BIRD_BY_ID[id]);
    const stayNow = E.tripStatus(store.get(), ctx.now());
    const stayWho = stayNew.length > 2 ? `${cap(numWord(stayNew.length))} new birds at the ${esc(regionName(stayNow && stayNow.regionId))}!`
      : `New at the ${esc(regionName(stayNow && stayNow.regionId))}: ${esc(listNames(stayNew.map(id => `the ${birdName(id)}`)))}!`;
    if (stayNew.length && stayNow && stayNow.stay && !recap.tripHome) lines.push(`${stayWho} You can invite ${stayNew.length === 1 ? 'it' : 'them'} home from the travel desk.${currentScreen() !== 'travel' ? '<div class="nt-act"><button class="btn small secondary" data-go="travel">See the trip</button></div>' : ''}`);
    const homeWords = recap.tripHome ? homeLine(store.get(), recap.tripHome, { opener: false }) : '';
    if (homeWords || (recap.tripHome && store.get().tripReturn)) lines.push(`${esc(homeWords)}${store.get().tripReturn && currentScreen() !== 'travel' ? '<div class="nt-act"><button class="btn small secondary" data-go="travel">Who comes home?</button></div>' : ''}`);
    if (recap.tripReady) lines.push(`Your trip is over. ${holiday ? 'The suitcase is full of souvenirs.' : 'Come and see who is coming home with you.'}${currentScreen() !== 'travel' ? '<div class="nt-act"><button class="btn small secondary" data-go="travel">See the trip</button></div>' : ''}`);
    if (recap.grantsCompleted && recap.grantsCompleted.length) lines.push(`${recap.grantsCompleted.length} grant${recap.grantsCompleted.length > 1 ? 's' : ''} finished: claim ${recap.grantsCompleted.length > 1 ? 'them' : 'it'} in the studio.`);
    if (recap.seedEmpty && visits.length) lines.push('The feeder ran dry while you were out.');
    if (recap.autoPhotos && recap.autoPhotos.length) {
      const best = recap.autoPhotos.reduce((a, b) => (b.quality > a.quality ? b : a));
      small.push(`The trail cam caught ${recap.autoPhotos.length} photo${recap.autoPhotos.length > 1 ? 's' : ''} (best: ${birdName(best.speciesId)}, ${starsHTML(best.quality)}).`);
    }
    if (recap.giftsLost) small.push(`${recap.giftsLost} bird${recap.giftsLost > 1 ? 's' : ''} found no room for a gift: the pile was full.`);
    if (recap.sightings && recap.sightings.length) small.push(`On the trip: spotted ${recap.sightings.map(birdName).join(', ')}.`);
    if (recap.milestones && recap.milestones.length) small.push(`The channel passed ${listNames(recap.milestones.map(fmtNum))} fans!`);
    else if (recap.subscribersGained >= 1) small.push(`${fmtNum(recap.subscribersGained)} new fan${recap.subscribersGained >= 2 ? 's' : ''} on the feeder channel.`);
    // expedition news: finds revealed while away (their birds never visit the porch) and the expedition ending
    const xIds = [...new Set(recap.expeditionSightings || [])].filter(id => EXPEDITION_BIRD_BY_ID[id]);
    const xNew = xNewFinds(store.get(), xIds);
    const xLegend = xNew.find(id => EXPEDITION_BIRD_BY_ID[id].legend);
    const xWhere = expeditionPlace((store.get().expedition || {}).expeditionId || (xIds[0] && EXPEDITION_BIRD_BY_ID[xIds[0]].expedition));
    // first finds are the field notes' surprise: the cards below show them as silhouettes (the legend as "something at
    // the stream"), so the lines name nobody; one closing line says where the notes are
    const xWords = legendWords(xLegend ? EXPEDITION_BIRD_BY_ID[xLegend].expedition : null);
    if (recap.expeditionReady) lines.push(`${xLegend ? `<b>${esc(xWords.news)}</b> ` : ''}The expedition to ${esc(xWhere)} is over, and the field notes are waiting.`);
    else if (xLegend) lines.push(`<b>${esc(xWords.news)}</b> The field notes will tell, once the expedition is home.`);
    if (recap.streams && recap.streams.length) {
      const g = recap.streams.reduce((a, x) => a + (x.guestCount || 0), 0), c = recap.streams.reduce((a, x) => a + (x.total || 0), 0);
      // why it ended: the last stream's own recap says (1.29.0: a stream from a trip porch ends with the trip)
      const last = recap.streams[recap.streams.length - 1], cr = store.get().channel.recap;
      const why = last.reason || (cr && cr.id === last.id ? cr.reason : '');
      small.push(`${why === 'tripOver' ? 'The livestream from your trip wrapped up when the trip did' : why === 'eaten' || why === 'scraps' || !why ? 'The livestream ran out of seed' : 'The livestream has wrapped up'}: ${fmtNum(g)} guest${g === 1 ? '' : 's'} on camera${recap.streamGuests && recap.streamGuests < g ? ` in all (${fmtNum(recap.streamGuests)} while you were out)` : ''}, ${count(c, 'coin')} in the tip jar. The recap is in the studio.`);
    }
    const ll = liveLine(recap);
    if (ll) small.push(`<span data-nt="live">${esc(ll)}</span>`);
    else if (recap.streamGuests && !(recap.streams && recap.streams.length)) small.push(`${count(recap.streamGuests, 'guest')} dropped in on the livestream.`);
    const list = (a, cls = '') => (a.length ? `<ul class="nt-lines ${cls}${a.length === 1 ? ' nt-one' : ''}">${a.map(l => `<li>${l}</li>`).join('')}</ul>` : '');
    const gifts = (store.get().gifts || []).length;
    // an expedition is back: its field notes are the news, so they get the bright button and "Lovely" steps back
    const xNotes = recap.expeditionReady && !recap.tripReady && currentScreen() !== 'travel';
    // v14: a stay ended in this stretch. Home was paused while you were there, so the visits were at the trip porch
    // (and, if the stay ended a while before you looked, some at home after it): say which, and that home waited
    const backFrom = recap.tripHome;
    const vc = recap.visitCount || 0, vWord = `${vc} visit${vc === 1 ? '' : 's'}`;
    let whenLine;
    if (backFrom) {
      const there = esc(regionName(backFrom.regionId));
      const av = Math.min(vc, recap.awayVisitCount ?? vc), hv = vc - av;
      const visitWord = n => `${n} visit${n === 1 ? '' : 's'}`;
      whenLine = `${span} away · ${!vc ? 'no visits' : `${visitWord(av)} at the ${there}${hv ? ` · ${visitWord(hv)} at home since you got back` : ''}`}`;
    } else whenLine = `${span} on the porch${E.porchRegionOf(store.get()) !== home ? ` at the ${esc(regionName(E.porchRegionOf(store.get())))}` : ''} · ${vWord}`;
    const html = `<div class="nt-recap">
        <i class="tape"></i>
        <h2>${backFrom ? `Back from the ${esc(regionName(backFrom.regionId))}` : 'While you were away'}</h2>
        <div class="note nt-when">${whenLine}${recap.streamGuests ? ` · ${fmtNum(recap.streamGuests)} on the stream` : ''}${xIds.length ? ` · ${xIds.length} bird${xIds.length === 1 ? '' : 's'} on the expedition` : ''}</div>${backFrom ? '\n        <p class="note nt-waited">Your porch at home waited for you, just as you left it.</p>' : ''}
        ${birds ? `<div class="nt-birds">${birds}</div>` : ''}${visits.length ? '' : `<p class="note">${E.feederInfo(store.get(), recap.to).empty ? 'The feeder was empty, so nobody stopped by. Fill it and they will be back within minutes.' : xIds.length || lines.length ? 'Nobody came by the porch.' : 'Nobody came by. It was a quiet one.'}</p>`}
        ${xIds.length ? `<div class="nt-xfinds"><div class="note">${birds ? 'and far away, on the expedition' : 'Far away, on the expedition'}</div><div class="nt-birds nt-xbirds">${xIds.map(id => id === xLegend
          ? `<div class="nt-bird nt-secret"><span class="nt-q">?</span><span class="nt-name">${esc(xWords.spot)}</span></div>`
          : xNew.includes(id)
          ? `<div class="nt-bird is-new nt-hidden" aria-label="A new bird: ${esc(hintLine(EXPEDITION_BIRD_BY_ID[id]))}"><span class="stamp">new</span><span class="nt-sil">${expeditionBirdSVG(id, { size: 60, found: false })}<i>?</i></span><span class="nt-name">a ${esc(hintWord(EXPEDITION_BIRD_BY_ID[id]))} bird</span></div>`
          : `<div class="nt-bird">${expeditionBirdSVG(id, { size: 60 })}<span class="nt-name">${esc(xBirdName(id))}</span><span class="nt-again">filmed again</span></div>`).join('')}</div></div>` : ''}
        ${list(lines, 'nt-top')}
        ${folded}
        ${list(small)}
        <div class="nt-foot">
        ${loot.length || gifts ? `<div class="nt-gifts"><span class="note">${gifts ? `${gifts} gift${gifts === 1 ? '' : 's'} on the porch` : 'left on the porch'}</span>
          <span class="nt-loot">${loot.join('')}</span></div>` : ''}
        <div class="nt-btns">
          ${gifts ? `<button class="btn sun nt-gather" data-act="gather">${ICONS.coin}<span>Gather ${gifts === 1 ? 'it' : 'them all'}</span></button>` : ''}
          ${currentScreen() !== 'porch' ? '<button class="btn secondary" data-go="porch">To the porch</button>' : ''}
          <button class="btn ${gifts || xNotes ? 'secondary' : 'sun'}" data-act="ok">${currentScreen() === 'porch' && visits.length ? 'Go and see' : 'Lovely'}</button>
          ${xNotes ? '<button class="btn sun" data-go="travel" data-notes="1">Open the field notes</button>' : ''}
        </div></div></div>`;
    const sh = merging ? openRecap.sh : openSheet(html, { center: true });
    if (merging) sh.el.innerHTML = html;
    sh.el.classList.add('pb-sheet', 'nt-recap-sheet');
    openRecap = { sh, recap };
    sh.el.querySelector('[data-act="ok"]').onclick = () => sh.close();
    const gather = sh.el.querySelector('[data-act="gather"]');
    if (gather) gather.onclick = () => {
      gather.disabled = true;
      const res = porchHooks.collectAll ? porchHooks.collectAll({ quiet: true }) : store.dispatch('collectGifts', {});
      if (!res || !res.ok) { gather.querySelector('span').textContent = 'Already gathered'; return; }
      // the coins lift off the recap's own chips and fly up to the pockets
      const from = cur => (sh.el.querySelector(`.nt-loot [data-cur="${cur}"]`) || gather).getBoundingClientRect();
      if (res.coins) flyToHud(from('coins'), 'coins', Math.ceil(res.coins / 6));
      if (res.trinkets) setTimeout(() => flyToHud(from('trinkets'), 'trinkets', res.trinkets), 140);
      if (res.feathers) setTimeout(() => flyToHud(from('feathers'), 'feathers', res.feathers), 280);
      sh.el.querySelectorAll('.nt-loot .chip').forEach(c => c.classList.add('gone'));
      gather.querySelector('span').textContent = `Gathered: ${priceText(res) || 'all of it'}`;
      gather.classList.add('done');
      const ks = [...(res.keepsakes || [])];
      setTimeout(() => {
        if (sh.el.isConnected) sh.close();
        const next = () => { const k = ks.shift(); if (k) showKeepsakeReveal(k.speciesId, k.keepsakeId, { onDone: next, go: ks.length ? null : ctx.go }); };   // only the last card leads to the journal
        next();
      }, ks.length ? 1100 : 1500);
    };
    if (!merging) {
      const onKey = e => { if (e.key === 'Escape' && sh.el.isConnected) sh.close(); };
      document.addEventListener('keydown', onKey);
      // the stream line follows the stream while the card is up
      const unsub = store.subscribe(() => {
        const n = sh.el.querySelector('[data-nt="live"]');
        if (n && openRecap && openRecap.sh === sh) { const v = liveLine(openRecap.recap); if (v && n.textContent !== v) n.textContent = v; }
      });
      const obs = new MutationObserver(() => { if (!sh.el.isConnected) { document.removeEventListener('keydown', onKey); unsub(); obs.disconnect(); if (openRecap && openRecap.sh === sh) openRecap = null; } });
      obs.observe(document.getElementById('overlay') || document.body, { childList: true });
    }
    sh.el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { sh.close(); ctx.go(b.dataset.go, b.dataset.notes ? { notes: true } : undefined); });
    clearNote();                                    // nothing sits over the recap
  }

  // ── engine events ──
  store.onEvent(ev => {
    const scr = currentScreen();
    if (scr === 'onboarding') return;
    switch (ev.type) {
      case 'awayRecap': maybeShowRecap(); break;
      case 'newSpecies': {
        // a trip bird answering its invitation is the payoff of setting up the porch: say so, wherever we are
        const b = BIRD_BY_ID[ev.speciesId], st = store.get();
        if (b && st && E.porchRegionOf(st) !== st.homeRegion) break;   // v14: a first sighting at a trip porch (staySighting says it)
        if (b && st && b.region !== st.homeRegion) say(`Invitation accepted! The ${b.name} found your porch.`, { key: 'inv:' + ev.speciesId, prio: 3 });
        else noteArrival('fresh', ev.speciesId);
        break;
      }
      case 'newLook': {
        const st = store.get(), e = st && st.journal[ev.speciesId];
        say(newLookLine(ev.speciesId, ev.look, !!(e && e.looks && e.looks.m)), { key: 'look:' + ev.speciesId + ev.look, prio: 2 });
        break;
      }
      // seasons and rare plumages (v12)
      case 'rareArrived': say(`✦ Something unusual is at the feeder: a ${RARE_LOOK_NAMES[ev.morph].toLowerCase()} ${birdName(ev.speciesId)}!${ev.first ? ' Quick, get its picture!' : ''}`, { key: 'rare:' + ev.visitorId, prio: 3, cooldown: 0 }); break;
      case 'rarePhoto': if (scr !== 'porch') say(`The trail cam caught the ${RARE_LOOK_NAMES[ev.morph].toLowerCase()} ${birdName(ev.speciesId)}! +${priceText(ev.reward)}`, { key: 'rarep:' + ev.speciesId, prio: 3 }); break;
      case 'migrantBack': say(`The ${birdName(ev.speciesId)} is back for the season!`, { key: 'back:' + ev.speciesId, prio: 3 }); break;
      case 'seasonTurned': say(seasonLine(ev.regionId, ev.season).replace(/<[^>]+>/g, ''), { key: 'season:' + ev.season, prio: 2, cooldown: 0 }); break;
      case 'birdArrived': {
        const b = BIRD_BY_ID[ev.speciesId];
        if (!ev.first && b && b.rarity >= 3) noteArrival('rare', ev.speciesId);
        break;
      }
      case 'keepsake': if (scr !== 'porch') say(`The ${birdName(ev.speciesId)} left something precious on the porch...`, { key: 'ks:' + ev.speciesId, prio: 3 }); break;
      case 'seedEmpty': if (scr !== 'porch') say('The feeder on the porch has run empty.', { key: 'empty', prio: 2, cooldown: 600000 }); break;   // the porch shows it on the feeder
      case 'tripReady': say(`Your trip to ${regionName(ev.regionId)} is over. ${allHome(store.get(), ev.regionId) ? 'The suitcase is full of souvenirs.' : 'Who is coming home?'}`, { key: 'trip', prio: 3, cooldown: 60000 }); break;
      // v14: a stay. A new bird at the trip porch, and coming home (by itself at the end, or with Go home)
      case 'staySighting': if (ev.isNew) say(`A new bird at the ${regionName(ev.regionId)}: the ${birdName(ev.speciesId)}! You can invite it home from the travel desk.`, { key: 'stay:' + ev.speciesId, prio: 3 }); break;
      case 'tripHome':
        if (store.get().away || (scr === 'travel' && ev.early)) break;   // the away recap tells it, or the desk's own "Home again" card
        say(homeLine(store.get(), ev), { key: 'home:' + ev.at, prio: 4, cooldown: 0 });   // above any sighting notes still waiting
        break;
      case 'tripSighting': if (ev.isNew && scr !== 'travel') say(`Trip note: spotted ${aBird(ev.speciesId)}!`, { key: 'sight:' + ev.speciesId, prio: 1 }); break;
      case 'expeditionReady': if (scr !== 'travel') say(`Your expedition to ${expeditionPlace(ev.expeditionId)} is over. Open the field notes!`, { key: 'xready', prio: 3, cooldown: 60000, notOn: 'travel' }); break;   // the travel desk shows it on the postcard
      case 'expeditionSighting': {
        const b = EXPEDITION_BIRD_BY_ID[ev.speciesId];
        if (!b || !ev.isNew) break;   // a bird filmed again is told on the way home
        if (b.legend) say(`Expedition note: ${legendWords(b.expedition).sighting}`, { key: 'xsight:' + ev.speciesId, prio: 3 });   // the field notes tell the rest
        else if (scr !== 'travel') say(`Expedition note: a new bird, something ${hintLine(b)}!`, { key: 'xsight:' + ev.speciesId, prio: 2 });   // named in the field notes
        break;
      }
      case 'grantComplete': say(`Grant finished! Claim it in the studio.`, { key: 'grant:' + ev.grantId, prio: 2 }); break;
      // v15: rare bird chases
      case 'chaseReported': say(reportNote(ev, getState()), { key: 'chase:' + ev.reportId, prio: 3 }); break;
      case 'wandererFound': say(foundNote(ev), { key: 'wfound:' + ev.visitorId, prio: 4, cooldown: 0 }); break;
      case 'wandererArrived': if (ev.again && scr !== 'porch') say(`The ${birdName(ev.speciesId)} is back at the feeder. Another chance at a photo!`, { key: 'warr:' + ev.visitorId, prio: 2 }); break;
      case 'recordAccepted': if (scr !== 'porch') say(recordNote(ev), { key: 'rec:' + ev.chaseId, prio: 3 }); break;
      case 'observatoryUpgraded': break;   // the travel desk stamps it
      case 'milestone': if (scr !== 'studio') say(`The channel reached ${fmtNum(ev.subscribers)} fans!${ev.reward ? ' +' + priceText(ev.reward) : ''}`, { key: 'ms:' + ev.subscribers, prio: 2 }); break;
      case 'streamEnded': if (scr !== 'studio') say(`${ev.recap.reason === 'tripOver' ? 'Your trip is over, so the stream from there wrapped up' : 'Stream over'}! ${count(ev.recap.guestCount, 'guest')}, peak ${count(ev.recap.peak, 'viewer')}. The recap is in the studio.`, { key: 'stream:' + ev.recap.id, prio: 2 }); break;
      case 'giftPileFull': say('The gift pile is full. Collect a few so birds can leave more.', { key: 'full', prio: 2, cooldown: 300000 }); break;
      case 'autoPhoto': if (ev.first) say(`The trail cam caught your first photo of ${aBird(ev.speciesId)}.`, { key: 'auto:' + ev.speciesId }); break;
      default: break;
    }
  });

  // a recap that was made before install (store.init emits before we are listening)
  maybeShowRecap(900);
  // field notes left unopened (the app was closed with them up): the travel tab has its "!", and a note says where they are
  setTimeout(() => {
    const st = store.get(), n = st && st.expeditionNotes;
    if (n && currentScreen() !== 'travel') say(`The field notes from ${expeditionPlace(n.expeditionId)} are waiting on the travel desk.`, { key: 'xnotes', prio: 3, notOn: 'travel' });
  }, 1600);
}
