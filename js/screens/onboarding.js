// Onboarding: a three-page scrapbook opening (cover, map, confirm) that ends with choosing where home is.
// Owned by the travel part. Shown by the shell (no HUD, no tabs) while state.homeRegion is null.
import { REGIONS, BIRDS_BY_REGION, BIRD_BY_ID } from '../data/birds.js';
import { birdSVG, signaturePose } from '../art/bird.js';
import { h, esc, hash01 } from '../ui.js';
import { postcardImage, viewPickerHTML } from './travel.js';

const TAPES = ['', 'pink', 'mint', 'blue'];
const starters = rid => (BIRDS_BY_REGION[rid] || []).filter(b => b.rarity === 1).slice(0, 3);
const tilt = (key, amp = 2.4) => ((hash01(key) - 0.5) * 2 * amp).toFixed(2);

function sticker(id, size, pose) {
  const b = BIRD_BY_ID[id];
  return `<span class="ob-bird sticker" title="${esc(b ? b.name : id)}">${birdSVG(id, { size, pose: pose || signaturePose(id) })}</span>`;
}

// ── page 1: the cover, with the whole loop in three pencil lines ──
function coverPage() {
  const steps = [
    ['Seed out, birds drop in', 'even while the app is closed', 'black_capped_chickadee', 'peck'],
    ['Tap them', 'for photos, then gather their gifts', 'blue_tit', 'sing'],
    ['Travel', 'each trip brings a new bird home', 'keel_billed_toucan', 'perch'],
  ];
  return `
  <section class="ob-page ob-cover" data-page="cover">
    <button class="ob-skip" data-act="skip" aria-label="Skip to choosing home">skip &rarr;</button>
    <div class="ob-cover-card paper kraft">
      <i class="tape"></i>
      <p class="ob-kicker">property of a new birdwatcher</p>
      <h1 class="ob-title">Porchlight<br>Birds</h1>
      <div class="ob-cover-birds">
        <span style="--r:-8deg">${sticker('northern_cardinal', 92, 'sing')}</span>
        <span style="--r:6deg">${sticker('european_robin', 80, 'perch')}</span>
        <span style="--r:-3deg">${sticker('galah', 88, 'fluff')}</span>
      </div>
      <p class="ob-lead">This is your birding scrapbook.</p>
    </div>
    <ol class="ob-steps">
      ${steps.map(([t, d, bird, pose], i) => `
      <li style="--tilt:${tilt('step' + i, 2)}deg">${sticker(bird, 46, pose)}<span><b>${t}</b>${d}</span></li>`).join('')}
    </ol>
    <div class="ob-foot"><button class="btn" data-act="next">Where do I live?</button></div>
  </section>`;
}

// ── page 3: the map page with six taped postcards ─────────────────
function choosePage() {
  return `
  <section class="ob-page ob-choose" data-page="choose">
    <h2 class="ob-h">Where is home?</h2>
    <p class="ob-sub">Pick your porch; its birds are your first visitors. <b>No wrong answer:</b> the other five are a trip away, and every bird can come home later.</p>
    <div class="ob-map">
      ${REGIONS.map((r, i) => `
      <button class="ob-card" data-region="${r.id}" style="--tilt:${tilt(r.id)}deg;--accent:${r.palette.accent}" aria-label="${esc(r.name)}">
        <i class="tape ${TAPES[i % 4]}"></i>
        <span class="ob-photo"><img alt="" src="${postcardImage(r.id)}" loading="lazy"></span>
        <span class="ob-name">${esc(r.name)}</span>
        <span class="ob-tag">${esc(r.tagline)}</span>
        <span class="ob-peek">${starters(r.id).map(b => sticker(b.id, 34, 'perch')).join('')}</span>
      </button>`).join('')}
    </div>
  </section>`;
}

// ── page 4: confirm ───────────────────────────────────────────────
function confirmPage(rid, view) {
  const r = REGIONS.find(x => x.id === rid);
  const birds = starters(rid);
  const rare = (BIRDS_BY_REGION[rid] || []).reduce((m, b) => (!m || b.rarity > m.rarity ? b : m), null);
  return `
  <section class="ob-page ob-confirm" data-page="confirm" style="--accent:${r.palette.accent}">
    <div class="ob-big polaroid tilt-l">
      <i class="tape mint"></i>
      <span class="ob-photo big"><img alt="" src="${postcardImage(rid, undefined, view)}"></span>
      <span class="caption">home, sweet home</span>
    </div>
    <h2 class="ob-h">${esc(r.name)}</h2>
    <p class="ob-tagline">${esc(r.tagline)}</p>
    <div class="ob-views">
      <p class="note">Which view feels most like home? <span>(you can change it later, free)</span></p>
      <div class="ob-views-pick">${viewPickerHTML(rid, view, { label: 'The view from your porch' })}</div>
    </div>
    <div class="ob-first">
      <p class="note">First on the porch, probably:</p>
      <div class="ob-first-birds">
        ${birds.map(b => `<figure>${sticker(b.id, 64, 'perch')}<figcaption>${esc(b.name)}</figcaption></figure>`).join('')}
      </div>
      ${rare ? `<p class="ob-rare"><span class="ob-rare-sil" aria-hidden="true">${birdSVG(rare.id, { size: 56, pose: 'perch' })}<i>?</i></span><span>${(BIRDS_BY_REGION[rid] || []).length} local birds in all. The rarest, a <b>${esc(rare.name)}</b>, takes patience.</span></p>` : ''}
      <p class="ob-job">The feeder is already full. <b>Your first job:</b> tap whoever lands to snap their photo.</p>
    </div>
    <div class="ob-foot two">
      <button class="btn secondary" data-act="back">Look again</button>
      <button class="btn berry" data-act="home">Make this home</button>
    </div>
  </section>`;
}

export function mount(el, ctx) {
  const root = h(`<div class="ob" data-step="cover"></div>`);
  el.appendChild(root);
  let picked = null, view = null, busy = false, page = 'cover';

  function show(name, dir = 1) {
    page = name;
    root.dataset.step = name;
    root.innerHTML = name === 'cover' ? coverPage() : name === 'choose' ? choosePage() : confirmPage(picked, view);
    const pg = root.firstElementChild;
    pg.classList.add(dir > 0 ? 'turn-in' : 'turn-back');
    el.scrollTop = 0;
  }

  const back = () => { if (!busy) show(page === 'confirm' ? 'choose' : 'cover', -1); };
  root.addEventListener('back', back);   // Android's Back button (js/main.js)
  root.addEventListener('click', e => {
    if (busy) return;
    const card = e.target.closest('[data-region]');
    if (card) { picked = card.dataset.region; view = picked; show('confirm'); return; }
    const vw = e.target.closest('[data-view]');
    if (vw && picked) {
      view = vw.dataset.view;
      root.querySelector('.ob-views-pick').innerHTML = viewPickerHTML(picked, view, { label: 'The view from your porch' });
      root.querySelector('.ob-big img').src = postcardImage(picked, undefined, view);
      root.querySelector(`.ob-views-pick [data-view="${view}"]`)?.focus();
      return;
    }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'skip') show('choose');
    else if (act === 'next') show('choose');
    else if (act === 'back') back();
    else if (act === 'home') {
      const res = ctx.store.dispatch('chooseHome', { regionId: picked, viewId: view });
      if (!res.ok && res.error !== 'already_home') { ctx.toast('Hmm, that page will not stick. Try again?'); return; }
      busy = true;
      const pg = root.firstElementChild;
      pg.appendChild(h(`<span class="stamp ob-stamp">Home!</span>`));
      setTimeout(() => ctx.go('porch'), 650);
    }
  });

  show('cover');
  return () => { busy = true; };
}
