// Porchlight Birds — "Signs in the snow": the Hokkaido expedition's tracking round, as a sheet over the wilderness porch.
// Owned by the porch part (porch.js opens it). The rules are the engine's (action trackSigns, expeditionStatus().signs)
// and the round is js/data/fieldsigns.js's signRound, seeded by the expedition's start, so reopening shows the same bank.
//
// Once per expedition: tap the signs the legend left among the other marks on the bank. A tap flips a sign to its name
// and one-line note (the legend's get an ink stamp; any other a gentle pencil note: no buzz, no fail screen). The round
// is over when every one of the legend's signs is found; then trackSigns is dispatched once and the end card says what
// the lead means. Closing the sheet midway saves nothing. No timer, no sound, taps only.
import * as E from '../engine.js';
import { SIGN_GAMES, signRound } from '../data/fieldsigns.js';
import { signSVG, bankSVG, BANK_SLOTS } from '../art/signs.js';
import { esc, reduceMotion } from '../ui.js';

/** The legend as the round's words name it ("the fish owl"). */
export const SIGN_LEGEND = { hokkaido_marsh: 'the fish owl' };
const legendOf = id => SIGN_LEGEND[id] || 'the legend';
/** A lead's points in words: two leads make a clue (TUNING.expedition.signs: perClue 4, a sharp round 2, a clumsy one 1). */
export function leadWords(points) {
  return ['no lead', 'half a lead', 'a good lead', 'a lead and a half'][Math.max(0, Math.min(3, Math.floor(points) || 0))];
}
/** What a round's points come to, as part of a clue. */
export function clueShare(points, perClue = 4) {
  const q = (Math.floor(points) || 0) / (perClue || 4);
  return q >= 1 ? 'a whole clue' : q >= 0.75 ? 'three quarters of a clue' : q >= 0.5 ? 'half a clue' : q > 0 ? 'a quarter of a clue' : 'nothing yet';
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
  const tod = E.timeOfDay(now()) === 'dawn' ? 'dawn' : 'day';   // "Morning on the stream bank": the bank is walked in morning light
  const W = 360, H = 330;
  const signsHTML = round.signs.map((g, i) => {
    const p = slots[i % slots.length];
    return `<button class="sg-sign" data-i="${i}" style="left:${((p.x - p.s / 2) / W * 100).toFixed(2)}%;top:${((p.y - p.s / 2) / H * 100).toFixed(2)}%;width:${(p.s / W * 100).toFixed(2)}%;height:${(p.s / H * 100).toFixed(2)}%;--r:${p.r}deg" aria-label="A mark in the snow, ${i + 1} of ${round.signs.length}">
      <span class="sg-sign-art">${signSVG(g.id, { size: 100 })}</span><span class="sg-tag" hidden></span><i class="sg-stamp" aria-hidden="true" hidden></i></button>`;
  }).join('');
  const sheet = open(`<div class="sg" data-x="${esc(id)}">
    <h2 class="label sg-title">${esc(game.title)}</h2>
    <p class="note sg-intro">${esc(game.intro)}</p>
    <details class="sg-guide" open><summary>Field guide: what ${esc(legend)} leaves</summary>
      <ul>${game.guide.map(l => `<li>${esc(l)}</li>`).join('')}</ul></details>
    <div class="sg-bank" role="group" aria-label="The stream bank">${bankSVG(id, { timeOfDay: tod })}${signsHTML}</div>
    <div class="sg-foot">
      <p class="sg-count"><span class="sg-pips" aria-hidden="true">${'<i></i>'.repeat(need)}</span><span class="sg-count-text"></span></p>
      <p class="sg-log" aria-live="polite">Tap the signs ${esc(legend)} left. Take your time.</p>
    </div>
    <div class="sg-end" hidden></div>
  </div>`);
  if (!sheet) return null;
  const el = sheet.el, $ = q => el.querySelector(q);
  el.classList.add('sg-sheet');
  let found = 0, wrong = 0, over = false;
  const count = () => {
    $('.sg-count-text').textContent = `${found} of ${need} of its signs`;
    el.querySelectorAll('.sg-pips i').forEach((p, i) => p.classList.toggle('on', i < found));
  };
  count();
  el.querySelectorAll('.sg-sign').forEach(b => {
    b.addEventListener('click', () => {
      if (over || b.classList.contains('flipped')) return;
      const g = round.signs[Number(b.dataset.i)];
      if (!g) return;
      b.classList.add('flipped', g.legend ? 'right' : 'miss');
      if (!reduceMotion()) b.classList.add('flip');
      const tag = b.querySelector('.sg-tag');
      tag.textContent = g.name; tag.hidden = false;
      if (g.legend) { const st = b.querySelector('.sg-stamp'); st.hidden = false; st.textContent = '\u2713'; found++; }
      else wrong++;
      b.setAttribute('aria-label', `${g.name}: ${g.note}${g.legend ? ` One of ${legend}'s signs.` : ''}`);
      const log = $('.sg-log');
      log.innerHTML = `<b class="${g.legend ? 'right' : 'miss'}">${esc(g.name)}${g.legend ? ' \u2713' : ':'}</b> ${esc(g.note)}${g.legend ? '' : ` <span class="sg-gentle">Not ${esc(legend)}'s.</span>`}`;
      count();
      if (found >= need) finish();
    });
  });
  function finish() {
    over = true;
    el.querySelectorAll('.sg-sign:not(.flipped)').forEach(b => { b.disabled = true; b.classList.add('rest'); });
    const r = store.dispatch('trackSigns', { wrong });
    const sharp = r.ok ? !!r.sharp : !wrong;
    const end = $('.sg-end');
    let body;
    if (r.ok) {
      body = `<span class="stamp sg-end-stamp">${sharp ? 'Sharp eyes!' : 'Tracked'}</span>
        <p class="sg-end-line">${esc(sharp ? game.done.sharp : game.done.clumsy)}</p>
        <p class="note sg-end-lead">That is ${clueShare(r.points)} toward ${esc(legend)}. It goes in the diary when I'm home, if it keeps hiding this trip.</p>`;
    } else {
      const why = r.error === 'expedition_over' ? 'The trip wrapped up before I got back to the hide. No lead this time, but I know these signs now.'
        : r.error === 'already_tracked' ? 'I already tracked this bank this trip.'
          : 'Every sign found, but my notebook got soaked. No lead this time.';
      body = `<p class="sg-end-line">${esc(why)}</p>`;
    }
    end.innerHTML = `${body}<button class="btn sun sg-end-btn" data-act="sg-done">Back to the hide</button>`;
    end.querySelector('[data-act="sg-done"]').onclick = () => sheet.close();
    const show = () => {
      if (!el.isConnected) return;
      $('.sg-foot').hidden = true; end.hidden = false;
      if (!reduceMotion()) end.classList.add('in');
      end.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' });
      end.querySelector('.sg-end-btn').focus({ preventScroll: true });
    };
    if (reduceMotion()) show(); else setTimeout(show, 900);
    if (r.ok) onDone(r);
  }
  return sheet;
}

// ── the travel desk's words for leads (travel.js) ──
/** Under the legend's clue pips on an expedition card (expeditionOptions row): the lead held from the snow, or ''. */
export function leadMeterHTML(o) {
  if (!o || !o.signGame || o.legendFound || !(o.lead > 0) || o.clues >= o.pityAt) return '';
  return `<span class="tv-x-lead">and ${leadWords(o.lead)} from the snow</span>`;
}
/**
 * In the field notes, under the trip's own diary scrap (finishExpedition's result or state.expeditionNotes): the page
 * a lead from the snow made into another clue, or one small line on the tracking when it made none. '' with no tracking.
 */
export function leadNotesHTML(res) {
  if (!res || !(res.leadPoints > 0)) return '';
  if (res.leadClue && res.leadClueText) {
    return `<p class="tv-x-small tv-x-leadk">A lead from the snow made it another clue:</p>
    <blockquote class="tv-x-scrap big tv-x-leadscrap"><span class="tv-x-scrap-k">diary scrap ${(res.leadClueIndex ?? 0) + 1}</span>${esc(res.leadClueText)}</blockquote>`;
  }
  return `<p class="tv-x-small tv-x-leadk">Tracking on the bank: ${leadWords(res.leadPoints)}.${res.lead > 0 ? ` Two leads make a clue; I hold ${leadWords(res.lead)}.` : ''}</p>`;
}
