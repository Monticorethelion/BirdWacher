// Porchlight Birds — "Signs in the snow": the Hokkaido expedition's tracking round, as a sheet over the wilderness porch.
// Owned by the porch part (porch.js opens it). The rules are the engine's (action trackSigns, expeditionStatus().signs)
// and the round is js/data/fieldsigns.js's signRound, seeded by the expedition's start, so reopening shows the same bank.
//
// Once per expedition: tap the signs the legend left among the other marks on the bank. A tap flips a sign to its name
// (on a tag under it) and a short note (in the intro's place above the bank, so nothing below the bank moves) (the legend's get an ink stamp on the tag; any other fades gently: no buzz, no
// fail screen). The round is over when every one of the legend's signs is found; then trackSigns is dispatched once,
// the end card (one warm ending: "Tracked!", the clue pips, a line) shows the part of a clue it adds, and the rest of
// the marks are free to tap and read (that changes nothing). Closing the sheet midway saves nothing.
// No timer, no sound, taps only. The player reads "clues", never "leads".
import * as E from '../engine.js';
import { SIGN_GAMES, signRound } from '../data/fieldsigns.js';
import { signSVG, bankSVG, BANK_SLOTS } from '../art/signs.js';
import { esc, reduceMotion } from '../ui.js';

/** The legend as the round's words name it. Never its name: the round is only offered before it is found, and until
 *  then every screen keeps it a mystery ("something at the stream", js/screens/xwords.js legendWords). */
export const SIGN_LEGEND = { hokkaido_marsh: 'the night visitor' };
const legendOf = id => SIGN_LEGEND[id] || 'the legend';
/** Tracking points as part of a clue (TUNING.expedition.signs: perClue 4, a sharp round 2, a clumsy one 1). */
export function clueShare(points, perClue = 4) {
  const q = (Math.floor(points) || 0) / (perClue || 4);
  return q >= 1 ? 'a whole clue' : q >= 0.75 ? 'three quarters of a clue' : q >= 0.5 ? 'half a clue' : q > 0 ? 'a quarter of a clue' : 'nothing yet';
}
/** The field notes' shorter words for the same: "a quarter clue", "half a clue". */
export function clueBit(points, perClue = 4) {
  const q = (Math.floor(points) || 0) / (perClue || 4);
  return q >= 1 ? 'a whole clue' : q >= 0.75 ? 'three quarters of a clue' : q >= 0.5 ? 'half a clue' : q > 0 ? 'a quarter clue' : 'nothing yet';
}
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
/** The ink stamp a found sign gets: a fish owl's face (ear tufts, round eyes, a little beak) in a rough ring, in the scrapbook's ink. */
const STAMP_SVG = '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-dasharray="22 1.6 13 1.2 30 2"/>' +
  '<path d="M9.4 9.6L11.6 13.2L13.6 12.2ZM22.6 9.6L20.4 13.2L18.4 12.2Z" fill="currentColor"/>' +
  '<path d="M16 25.4C10.4 25.4 8.6 21.4 8.8 17.6C9 14 11.6 12 16 12C20.4 12 23 14 23.2 17.6C23.4 21.4 21.6 25.4 16 25.4Z" fill="currentColor" opacity=".28"/>' +
  '<circle cx="12.8" cy="17" r="2.9" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="19.2" cy="17" r="2.9" fill="none" stroke="currentColor" stroke-width="1.5"/>' +
  '<circle cx="12.8" cy="17" r="1.2" fill="currentColor"/><circle cx="19.2" cy="17" r="1.2" fill="currentColor"/><path d="M15 19.6L16 21.8L17 19.6Z" fill="currentColor"/></svg>';

/**
 * The legend's clue pips for the end card, in the same style as the travel card's and the field notes' (tv-x-pips): the
 * clues held, then the part this round's tracking adds as a pie wedge that fills in (a quarter, a half), spilling into
 * the next pip when it completes one. Only pips up to the sure one.
 */
function endPipsHTML(held, need, leadBefore, points, per) {
  const pips = [];
  for (let i = 0; i < need; i++) {
    let from = 0, to = 0;
    if (i < held) from = to = 1;
    else if (i === held) { from = Math.min(1, leadBefore / per); to = Math.min(1, (leadBefore + points) / per); }
    else if (i === held + 1 && leadBefore + points > per) to = Math.min(1, (leadBefore + points - per) / per);
    const grow = to > from, part = (to > 0 && to < 1) || grow;
    const cls = [to >= 1 ? 'on' : '', i === need - 1 ? 'sure' : '', part ? 'part' : '', grow ? 'grow' : ''].filter(Boolean).join(' ');
    pips.push(`<i class="${cls}"${part || grow ? ` style="--part:${Math.round(to * 100)}%;--from:${Math.round(from * 100)}%"` : ''}></i>`);
  }
  return `<span class="tv-x-pips sg-clue-pips" role="img" aria-label="${held} ${held === 1 ? 'clue' : 'clues'} held, and part of the next">${pips.join('')}</span>`;
}

/**
 * Open the round over the porch. `open(html)` is the porch's own sheet opener (it adds the close button and returns
 * {el, close}); `onDone(result)` runs once the round is tracked. Returns the sheet, or null when there is no round to
 * play here now.
 */
export function openSigns({ open, store, now, onDone = () => {} }) {
  const s = store.get(), x = s.expedition, xs = E.expeditionStatus(s, now());
  if (!x || !xs || !xs.signs || !xs.signs.available) return null;
  const id = x.expeditionId, game = SIGN_GAMES[id], slots = BANK_SLOTS[id];
  const round = signRound(id, x.startedAt, xs.signs.clues);
  if (!game || !slots || !round) return null;
  const legend = legendOf(id), need = round.signs.filter(g => g.legend).length;
  // the field guide opens by itself on the very first round (no clue or tracking yet) and whenever a near lookalike
  // (a sign with close: true) lies on the bank; otherwise it is a small folded tab
  const first = !(xs.signs.clues > 0) && !(xs.signs.lead > 0);
  const guideOpen = first || round.signs.some(g => g.close);
  const per = xs.signs.leadPerClue || 4, leadBefore = xs.signs.lead || 0, heldBefore = xs.signs.clues || 0;
  const opt = (E.expeditionOptions(s) || []).find(o => o.expeditionId === id);
  const pityAt = (opt && opt.pityAt) || E.TUNING.expedition.pityClues;
  const tod = E.timeOfDay(now()) === 'dawn' ? 'dawn' : 'day';   // "Morning on the stream bank": the bank is walked in morning light
  const W = 360, H = 330;
  const signsHTML = round.signs.map((g, i) => {
    const p = slots[i % slots.length];
    return `<button class="sg-sign${p.far ? ' far' : ''}" data-i="${i}" style="left:${((p.x - p.s / 2) / W * 100).toFixed(2)}%;top:${((p.y - p.s / 2) / H * 100).toFixed(2)}%;width:${(p.s / W * 100).toFixed(2)}%;height:${(p.s / H * 100).toFixed(2)}%;--r:${p.r}deg" aria-label="A mark in the snow, ${i + 1} of ${round.signs.length}">
      <span class="sg-sign-art">${signSVG(g.id, { size: 100 })}</span><span class="sg-tag" hidden><span class="sg-tag-name"></span><i class="sg-stamp" aria-hidden="true" hidden>${STAMP_SVG}</i></span></button>`;
  }).join('');
  const sheet = open(`<div class="sg" data-x="${esc(id)}">
    <h2 class="label sg-title">${esc(game.title)}</h2>
    <p class="sg-say" aria-live="polite"><span class="note sg-intro">${esc(game.intro)}</span></p>
    <details class="sg-guide"${guideOpen ? ' open' : ''}><summary><span class="sg-guide-chev" aria-hidden="true">▸</span><span>Field guide</span><span class="sg-guide-more">: what ${esc(legend)} leaves</span></summary>
      <ul>${game.guide.map(l => `<li>${esc(l)}</li>`).join('')}</ul></details>
    <div class="sg-bank" role="group" aria-label="The stream bank">${bankSVG(id, { timeOfDay: tod })}${signsHTML}</div>
    <p class="sg-count"><span class="sg-pips" aria-hidden="true">${'<i></i>'.repeat(need)}</span><span class="sg-count-text"></span></p>
    <p class="sg-peek" aria-live="polite" hidden></p>
    <div class="sg-end" hidden></div>
  </div>`);
  if (!sheet) return null;
  const el = sheet.el, $ = q => el.querySelector(q);
  el.classList.add('sg-sheet');
  let found = 0, wrong = 0, over = false;
  const count = () => {
    $('.sg-count-text').textContent = `${found} of ${need} found`;
    el.querySelectorAll('.sg-pips i').forEach((p, i) => p.classList.toggle('on', i < found));
  };
  count();
  el.querySelectorAll('.sg-sign').forEach(b => {
    b.addEventListener('click', () => {
      if (b.classList.contains('flipped')) return;
      const g = round.signs[Number(b.dataset.i)];
      if (!g) return;
      const tag = b.querySelector('.sg-tag'), log = over ? $('.sg-peek') : $('.sg-say');
      tag.querySelector('.sg-tag-name').textContent = g.name; tag.hidden = false;
      if (!reduceMotion()) b.classList.add('flip');
      if (over) {
        // the round is scored: the rest are free to read, and change nothing
        b.classList.add('flipped', 'peek');
        b.setAttribute('aria-label', `${g.name}: ${g.note}`);
        log.innerHTML = `<b>${esc(g.name)}:</b> ${esc(g.note)}`;
        return;
      }
      b.classList.add('flipped', g.legend ? 'right' : 'miss');
      if (g.legend) { b.querySelector('.sg-stamp').hidden = false; found++; }
      else { wrong++; setTimeout(() => b.classList.add('tag-fade'), 2000); }   // the name fades; the note stays above the bank
      b.setAttribute('aria-label', `${g.name}: ${g.note}${g.legend ? ` One of ${legend}'s signs.` : ''}`);
      log.innerHTML = `<b class="${g.legend ? 'right' : 'miss'}">${esc(g.name)}:</b> ${esc(g.note)}${g.legend ? '' : ` <span class="sg-gentle">Not ${esc(legend)}'s.</span>`}`;
      count();
      if (found >= need) finish();
    });
  });
  function finish() {
    over = true;
    el.querySelectorAll('.sg-sign:not(.flipped)').forEach(b => b.classList.add('rest'));
    const r = store.dispatch('trackSigns', { wrong });
    const clean = r.ok ? !!r.sharp : !wrong;
    const end = $('.sg-end');
    let body;
    if (r.ok) {
      // one warm ending whichever way it went: the stamp, the clue pips filling in, one line; a round with no wrong tap
      // earns a small gold line, not a grade
      body = `<span class="stamp sg-end-stamp">${esc(game.done.stamp)}</span>
        <div class="sg-end-clue">${heldBefore < pityAt ? endPipsHTML(heldBefore, pityAt, leadBefore, r.points, per) : ''}<span class="sg-end-line">${esc(cap(clueShare(r.points, per)))} toward ${esc(legend)}.</span></div>
        ${clean ? `<p class="sg-end-clean">${esc(game.done.clean)}</p>` : ''}`;
    } else {
      const why = r.error === 'expedition_over' ? 'The trip wrapped up before I got back to the hide. No clue this time, but I know these signs now.'
        : r.error === 'already_tracked' ? 'I already tracked this bank this trip.'
          : 'Every sign found, but my notebook got soaked. No clue this time.';
      body = `<p class="sg-end-line">${esc(why)}</p>`;
    }
    // a small moment: one of the fish owl's feathers drifts down onto the card
    const drift = r.ok ? `<span class="sg-drift" aria-hidden="true">${signSVG('barred_feather', { size: 44 })}</span>` : '';
    end.innerHTML = `${drift}${body}<button class="btn sun sg-end-btn" data-act="sg-done">Back to the hide</button>`;
    end.querySelector('[data-act="sg-done"]').onclick = () => sheet.close();
    const show = () => {
      if (!el.isConnected) return;
      // the guide keeps its place, so the bank does not jump; only the count under the bank gives way to the card
      $('.sg-count').hidden = true;
      // under the bank, where the count was: the other marks are free to read now, and their notes show here
      const pk = $('.sg-peek');
      if (!pk.textContent) pk.innerHTML = `<span class="sg-gentle">The other marks are free to read now: tap any of them.</span>`;
      pk.hidden = false;
      end.hidden = false;
      if (!reduceMotion()) end.classList.add('in');
      end.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' });
      end.querySelector('.sg-end-btn').focus({ preventScroll: true });
    };
    if (reduceMotion()) show(); else setTimeout(show, 900);
    if (r.ok) onDone(r);
  }
  return sheet;
}

// ── the travel desk's words for tracking (travel.js) ──
/** Under the legend's clue pips on an expedition card (expeditionOptions row): the part of a clue held from tracking, or ''. */
export function leadMeterHTML(o) {
  if (!o || !o.signGame || o.legendFound || !(o.lead > 0) || o.clues >= o.pityAt) return '';
  return `<span class="tv-x-lead">and ${clueShare(o.lead, o.leadPerClue)} from tracking</span>`;
}
/**
 * In the field notes, under the trip's own diary scrap (finishExpedition's result or state.expeditionNotes): the page
 * tracking made into another clue, or one small line on the tracking when it made none. '' with no tracking.
 */
export function leadNotesHTML(res) {
  if (!res || !(res.leadPoints > 0)) return '';
  if (res.leadClue && res.leadClueText) {
    return `<p class="tv-x-small tv-x-leadk">Tracking on the bank added up to another clue:</p>
    <blockquote class="tv-x-scrap big tv-x-leadscrap"><span class="tv-x-scrap-k">diary scrap ${(res.leadClueIndex ?? 0) + 1}</span>${esc(res.leadClueText)}</blockquote>`;
  }
  return `<p class="tv-x-small tv-x-leadk">Tracking on the bank: ${clueBit(res.leadPoints)} toward the next one.</p>`;
}
