// Porchlight Birds — expedition art (travel-only places and their very rare birds; see js/data/expeditions.js).
//
// PLACEHOLDERS (v11 screens step). The real drawings come in the art step, in the cut-paper style of js/art/bird.js.
// The screens only ever call the four functions below, so the art step can replace their insides without touching
// any screen. Every placeholder SVG carries data-placeholder="1" (drop it when the real art lands).
//
//   expeditionBirdSVG(speciesId, { size = 96, found = true, flip = false })
//       -> a bird standing on a 100x100 box, transparent background, feet near the bottom (like birdSVG's 'perch').
//          found: false draws a flat ink silhouette only (no colours, nothing that gives the bird away); screens
//          dim it with CSS and add their own "?" where they want one.
//   expeditionSceneSVG(expeditionId, { w = 390, h = 150, time = 'day' | 'night' })
//       -> a full-bleed landscape band (preserveAspectRatio slice), used as the place's postcard photo.
//   expeditionKeepsakeSVG(keepsakeId, { size = 64 })  -> a 64x64 keepsake (the first find of each bird brings one).
//   souvenirSVG(souvenirId, { size = 64 })            -> a porch souvenir (the legend's carved fish owl).
//
// Unknown ids never throw: they draw a dashed "?" tag (data-unknown="1"). Ids inside an SVG are unique per call.

import { EXPEDITION_BY_ID, EXPEDITION_BIRD_BY_ID } from '../data/expeditions.js';

let UID = 0;
const uid = () => 'xp' + (++UID).toString(36);
const INK = '#4a3d36';
const clean = s => String(s).replace(/[^\w-]/g, '');

// ───────────────────────── birds (placeholder shapes) ─────────────────────────
// Five simple cut-paper families, coloured per species. `c(col)` gives the colour when found, the ink when not.
const LOOK = {
  blakistons_fish_owl: { kind: 'owl', body: '#8a6a48', dark: '#5b4330', light: '#c9a77c', face: '#a98660', eye: '#f2c14e', tufts: true, w: 1 },
  ural_owl: { kind: 'owl', body: '#b9b2a6', dark: '#7d756a', light: '#e4ded3', face: '#d9d2c5', eye: '#2a1f1a', tufts: false, w: 0.82 },
  red_crowned_crane: { kind: 'crane', body: '#f7f5f0', dark: '#2a2624', cap: '#c8323c', bill: '#8c8f6a', leg: '#3d3a36' },
  whooper_swan: { kind: 'swan', body: '#fbfaf6', dark: '#2a2624', bill: '#f2c94c', water: '#9ec4de' },
  stellers_sea_eagle: { kind: 'eagle', body: '#3b2e26', light: '#f7f5f0', bill: '#f0a12c', leg: '#f2c14e' },
  crested_kingfisher: { kind: 'kingfisher', body: '#3a3a3e', light: '#f7f5f0', spot: '#f7f5f0', bill: '#2a2624', band: '#8f8f96' },
};

function owl(L, c) {
  const s = L.w || 1, cx = 50, top = 100 - 86 * s;
  const tufts = L.tufts ? `<path d="M${cx - 22 * s} ${top + 14 * s}l-6 ${-16 * s}l14 ${10 * s}zM${cx + 22 * s} ${top + 14 * s}l6 ${-16 * s}l-14 ${10 * s}z" fill="${c(L.dark)}"/>` : '';
  const face = c(L.face) === INK ? '' : `
    <ellipse cx="${cx - 10 * s}" cy="${top + 26 * s}" rx="${11 * s}" ry="${10 * s}" fill="${L.face}" stroke="${L.dark}" stroke-width="1.2"/>
    <ellipse cx="${cx + 10 * s}" cy="${top + 26 * s}" rx="${11 * s}" ry="${10 * s}" fill="${L.face}" stroke="${L.dark}" stroke-width="1.2"/>
    <circle cx="${cx - 10 * s}" cy="${top + 26 * s}" r="${4.2 * s}" fill="${L.eye}"/><circle cx="${cx + 10 * s}" cy="${top + 26 * s}" r="${4.2 * s}" fill="${L.eye}"/>
    <circle cx="${cx - 10 * s}" cy="${top + 26 * s}" r="${1.8 * s}" fill="#1d1612"/><circle cx="${cx + 10 * s}" cy="${top + 26 * s}" r="${1.8 * s}" fill="#1d1612"/>
    <path d="M${cx - 2.5 * s} ${top + 32 * s}l2.5 ${6 * s}l2.5 ${-6 * s}z" fill="#3b2f2a"/>
    <path d="M${cx - 14 * s} ${top + 52 * s}q4 3 8 0M${cx + 2 * s} ${top + 58 * s}q4 3 8 0M${cx - 8 * s} ${top + 66 * s}q4 3 8 0M${cx + 6 * s} ${top + 72 * s}q4 3 8 0" fill="none" stroke="${L.dark}" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M${cx - 30 * s} ${top + 44 * s}q-4 ${22 * s} ${6 * s} ${38 * s}" fill="none" stroke="${L.light}" stroke-width="2" opacity=".7"/>`;
  return `${tufts}
    <path d="M${cx} ${top + 4 * s}c${22 * s} 0 ${33 * s} ${14 * s} ${33 * s} ${36 * s}c0 ${26 * s} ${-10 * s} ${44 * s} ${-33 * s} ${44 * s}s${-33 * s} ${-18 * s} ${-33 * s} ${-44 * s}c0 ${-22 * s} ${11 * s} ${-36 * s} ${33 * s} ${-36 * s}z" fill="${c(L.body)}"/>
    <path d="M${cx - 12 * s} ${top + 84 * s}v${6 * s}m6 ${-6 * s}v${6 * s}M${cx + 6 * s} ${top + 84 * s}v${6 * s}m6 ${-6 * s}v${6 * s}" stroke="${c('#c79a52')}" stroke-width="3" stroke-linecap="round"/>
    ${face}`;
}
function crane(L, c) {
  const found = c(L.body) !== INK;
  return `
    <path d="M44 66l-3 30M52 66l3 30" stroke="${c(L.leg)}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M24 50c4-14 28-18 40-8c6 5 4 18-8 22c-12 4-30 2-32-14z" fill="${c(L.body)}"/>
    <path d="M22 50c-6 2-10 8-8 14c6-2 12-6 16-12z" fill="${c(L.dark)}"/>
    <path d="M58 46c6-6 8-18 6-30" fill="none" stroke="${c(L.dark)}" stroke-width="6" stroke-linecap="round"/>
    <circle cx="65" cy="13" r="5.5" fill="${c(L.body)}"/>
    ${found ? `<path d="M62 9a4 3 0 0 1 7 0z" fill="${L.cap}"/><circle cx="67" cy="13" r="1.1" fill="#1d1612"/>` : ''}
    <path d="M69 13l14 3l-14 1z" fill="${c(L.bill)}"/>`;
}
function swan(L, c) {
  const found = c(L.body) !== INK;
  return `${found ? `<path d="M6 84q22-6 44 0t44 0v10H6z" fill="${L.water}" opacity=".55"/>` : ''}
    <path d="M14 70c0-14 18-20 40-16c14 3 26 10 26 20c0 8-12 10-30 10c-22 0-36-4-36-14z" fill="${c(L.body)}"/>
    <path d="M66 62c4-10 2-24-4-34c-3-6 0-12 6-12s9 5 7 10" fill="none" stroke="${c(L.body)}" stroke-width="7" stroke-linecap="round"/>
    <path d="M74 17l12 5l-11 3z" fill="${c(L.bill)}"/>
    ${found ? `<path d="M80 21l6 1l-6 2z" fill="${L.dark}"/><circle cx="71" cy="18" r="1.1" fill="#1d1612"/>
    <path d="M22 66c10-4 22-4 34 0" fill="none" stroke="#d8d4cb" stroke-width="1.6"/>` : ''}`;
}
function eagle(L, c) {
  const found = c(L.body) !== INK;
  return `
    <path d="M38 88l-2 8M46 88l2 8" stroke="${c(L.leg)}" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M34 88l-8 8h20zM40 88l2 8h-4z" fill="${c(L.light)}"/>
    <path d="M26 40c0-16 12-26 24-26s20 10 20 22c0 22-6 52-28 52c-12 0-16-24-16-48z" fill="${c(L.body)}"/>
    <path d="M30 86l-6 10h16z" fill="${c(L.light)}"/>
    ${found ? `<path d="M28 34c6-2 10 2 12 8c-6 0-12-2-12-8z" fill="${L.light}"/><path d="M26 58c3 6 8 9 12 9" fill="none" stroke="${L.light}" stroke-width="5" stroke-linecap="round"/>` : ''}
    <path d="M56 18c10-2 22 2 26 10c-4 4-10 2-14 0c-2 6-8 8-12 6z" fill="${c(L.bill)}"/>
    ${found ? `<circle cx="56" cy="22" r="1.6" fill="#f2c14e"/><circle cx="56" cy="22" r=".8" fill="#1d1612"/>` : ''}`;
}
function kingfisher(L, c) {
  const found = c(L.body) !== INK;
  const spots = found ? [[34, 54], [42, 60], [30, 64], [40, 70], [48, 66], [36, 76]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="${L.spot}"/>`).join('') : '';
  return `
    <path d="M44 86l-2 8M50 86l2 8" stroke="${c('#5a5048')}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M24 62c0-14 10-22 22-22c10 0 16 8 16 20c0 16-8 28-20 28c-10 0-18-10-18-26z" fill="${c(L.body)}"/>
    <path d="M18 80l10-8l4 14z" fill="${c(L.body)}"/>
    ${found ? `<path d="M44 62c6 0 14 4 16 12c-4 10-12 14-18 12z" fill="${L.light}"/><path d="M44 66c5 0 10 2 13 6" fill="none" stroke="${L.band}" stroke-width="3"/>` : ''}
    <circle cx="50" cy="34" r="12" fill="${c(L.body)}"/>
    <path d="M40 28l-8-10l12 4l-2-10l8 8l2-10l4 12z" fill="${c(L.body)}"/>
    <path d="M60 32l26 3l-26 4z" fill="${c(L.bill)}"/>
    ${found ? `<path d="M48 40c4 2 8 2 12 0" fill="none" stroke="${L.light}" stroke-width="3" stroke-linecap="round"/><circle cx="54" cy="32" r="1.4" fill="#1d1612"/>${spots}` : ''}`;
}
const KINDS = { owl, crane, swan, eagle, kingfisher };

/** An expedition bird (placeholder until the art step). `found: false` draws an ink silhouette only. */
export function expeditionBirdSVG(speciesId, { size = 96, found = true, flip = false } = {}) {
  const L = LOOK[speciesId];
  const b = EXPEDITION_BIRD_BY_ID[speciesId];
  const px = Number(size) || 96;
  if (!L || !b) return unknownTag(px, 'bird', speciesId);
  const c = col => (found ? col : INK);
  const inner = KINDS[L.kind](L, c);
  const label = found ? b.name : 'an expedition bird not found yet';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${px}" height="${px}" class="xp-bird-art bird-art" data-species="${clean(speciesId)}" data-found="${found ? 1 : 0}" data-placeholder="1" role="img" aria-label="${label.replace(/[<>&"]/g, '')}">
    <g${flip ? ' transform="translate(100 0) scale(-1 1)"' : ''}>${inner}</g></svg>`;
}

// ───────────────────────── place scenes ─────────────────────────
/** A landscape band for an expedition (placeholder): sky, far hills, snowy marsh, a steaming river, reeds. */
export function expeditionSceneSVG(expeditionId, { w = 390, h = 150, time = 'day' } = {}) {
  const ex = EXPEDITION_BY_ID[expeditionId];
  const pal = ex ? ex.palette : { sky: '#dce6ef', ground: '#f3f5f7', accent: '#c8323c' };
  const id = uid(), night = time === 'night';
  const sky1 = night ? '#1d2a44' : pal.sky, sky2 = night ? '#3c4f72' : '#f4f1ea';
  const snow = night ? '#c9d3e2' : pal.ground;
  // a gentle seeded scatter so every call of one place looks the same
  let seed = 0; for (const ch of String(expeditionId)) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const reeds = Array.from({ length: 26 }, (_, i) => {
    const x = (i / 26) * 400 - 5 + rnd() * 10, hh = 14 + rnd() * 22, lean = (rnd() - 0.5) * 8, y = 128 + rnd() * 10;
    return `<path d="M${x.toFixed(1)} ${y.toFixed(1)}q${(lean / 2).toFixed(1)} ${(-hh / 2).toFixed(1)} ${lean.toFixed(1)} ${(-hh).toFixed(1)}" stroke="${night ? '#6d6a63' : '#b59b6b'}" stroke-width="1.6" fill="none"/>`;
  }).join('');
  const flakes = Array.from({ length: 22 }, () => `<circle cx="${(rnd() * 400).toFixed(1)}" cy="${(rnd() * 110).toFixed(1)}" r="${(0.8 + rnd() * 1.4).toFixed(1)}" fill="#fff" opacity="${(0.5 + rnd() * 0.5).toFixed(2)}"/>`).join('');
  const steam = [60, 150, 250, 330].map((x, i) => `<path d="M${x} 112q-6 -10 0 -20t0 -20" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="${night ? 0.18 : 0.45}" transform="translate(${i * 6} 0)"/>`).join('');
  // two tiny dancing crane shapes far off (day only): the marsh's postcard moment
  const far = night ? `<circle cx="318" cy="28" r="12" fill="#f4efd9" opacity=".9"/>` : `<g fill="#3b2f2a" opacity=".55"><path d="M108 104l-1 10M111 104l1 10M100 100c4-4 12-4 14 0c-2 3-10 4-14 0zM112 100c2-4 2-9 4-12l3 1-4 3z"/><path d="M128 104l-1 10M131 104l1 10M124 99c4-4 12-4 14 0c-2 3-10 4-14 0zM126 99c-3-3-5-7-4-11l3 0-1 4z"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 150" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" class="xp-scene" data-expedition="${clean(expeditionId)}" data-placeholder="1" aria-hidden="true">
    <defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky1}"/><stop offset="1" stop-color="${sky2}"/></linearGradient></defs>
    <rect width="400" height="150" fill="url(#${id}s)"/>
    <path d="M0 78q40-26 86-14t90-18t104 10t120-6V150H0z" fill="${night ? '#33405c' : '#b9c7d6'}"/>
    <path d="M0 92q60-14 130-4t140-8t130 6V150H0z" fill="${night ? '#46546f' : '#d6dee6'}"/>
    <path d="M0 100q80-10 200 0t200-2V150H0z" fill="${snow}"/>
    <path d="M-10 126q70-18 150-8t150-4t120 10V140q-60 6-130 0t-160 4t-130-4z" fill="${night ? '#2b3a55' : '#7fa3bf'}" opacity=".85"/>
    ${steam}${far}${reeds}
    <path d="M0 140q100-6 200 0t200 0V150H0z" fill="${snow}"/>
    ${flakes}
  </svg>`;
}

// ───────────────────────── keepsakes & souvenirs ─────────────────────────
const KEEP = {
  // a soft brown down tuft
  fish_owl_down: `<path d="M32 50c-2-8-14-10-16-20c6 4 10 2 12-4c2 6 6 6 8 0c2 6 6 8 10 4c-2 10-12 12-14 20z" fill="#a98660" stroke="#6e5238" stroke-width="1.6" stroke-linejoin="round"/><path d="M32 50v8" stroke="#6e5238" stroke-width="2" stroke-linecap="round"/>`,
  // a long white crane feather
  crane_plume: `<path d="M16 54C22 34 36 16 52 10C48 26 38 44 20 54z" fill="#fbfaf6" stroke="#8a8378" stroke-width="1.6" stroke-linejoin="round"/><path d="M14 58L50 12" stroke="#8a8378" stroke-width="1.4"/><path d="M48 14l4-4" stroke="#2a2624" stroke-width="3" stroke-linecap="round"/>`,
  // a white swan quill with a cut nib
  swan_quill: `<path d="M18 50C24 30 38 16 54 12C50 30 38 44 22 50z" fill="#fbfaf6" stroke="#8a8378" stroke-width="1.6" stroke-linejoin="round"/><path d="M10 58L48 18" stroke="#c9b79a" stroke-width="2.4" stroke-linecap="round"/><path d="M8 60l4-1-1 4z" fill="#3b2f2a"/>`,
  // a faded harbour postcard with an eagle on a floe
  drift_ice_postcard: `<rect x="8" y="16" width="48" height="34" rx="2" fill="#fffaf0" stroke="#8a7b70" stroke-width="1.6" transform="rotate(-6 32 33)"/><g transform="rotate(-6 32 33)"><rect x="12" y="20" width="40" height="22" fill="#c9d8e6"/><path d="M14 38h16l-3-4H17z" fill="#fff"/><path d="M20 34c0-6 3-9 6-9s4 3 3 6c-1 4-4 5-9 3z" fill="#3b2e26"/><path d="M28 27l5 1-4 2z" fill="#f0a12c"/><path d="M14 46h22" stroke="#8a7b70" stroke-width="1.2"/></g>`,
  // a black feather with white spots
  speckled_crest_feather: `<path d="M18 52C22 34 34 18 50 12C48 30 36 46 22 52z" fill="#3a3a3e" stroke="#1d1d20" stroke-width="1.4" stroke-linejoin="round"/><path d="M14 56L48 16" stroke="#8f8f96" stroke-width="1.4"/><g fill="#f7f5f0"><circle cx="30" cy="36" r="1.8"/><circle cx="38" cy="28" r="1.8"/><circle cx="26" cy="44" r="1.6"/><circle cx="36" cy="38" r="1.6"/><circle cx="44" cy="22" r="1.4"/></g>`,
  // a grey owl pellet in a tissue
  owl_pellet: `<path d="M10 44c6-8 38-8 44 0c-4 10-40 10-44 0z" fill="#fbfaf6" stroke="#c9bfae" stroke-width="1.4"/><ellipse cx="32" cy="38" rx="14" ry="8" fill="#9d978e" stroke="#6b655d" stroke-width="1.4"/><path d="M24 36l4 2M34 34l3 3M38 40l3-1" stroke="#e8e2d6" stroke-width="1.6" stroke-linecap="round"/>`,
};
const SOUV = {
  // a little carved wooden owl, ear tufts and all, on a round plinth
  carved_fish_owl: `<ellipse cx="32" cy="56" rx="16" ry="4" fill="#7a5a3c"/><path d="M20 22l-2-10l7 6zM44 22l2-10l-7 6z" fill="#8a6440"/>
    <path d="M32 14c11 0 16 8 16 20c0 13-6 21-16 21s-16-8-16-21c0-12 5-20 16-20z" fill="#b58658" stroke="#7a5a3c" stroke-width="1.6"/>
    <circle cx="26.5" cy="27" r="5" fill="#d8b285" stroke="#7a5a3c" stroke-width="1.3"/><circle cx="37.5" cy="27" r="5" fill="#d8b285" stroke="#7a5a3c" stroke-width="1.3"/>
    <circle cx="26.5" cy="27" r="1.8" fill="#4a3424"/><circle cx="37.5" cy="27" r="1.8" fill="#4a3424"/><path d="M30.5 31l1.5 4l1.5-4z" fill="#7a5a3c"/>
    <path d="M24 40q3 2 6 0M34 44q3 2 6 0M26 48q3 2 6 0" fill="none" stroke="#7a5a3c" stroke-width="1.4" stroke-linecap="round"/>`,
};
function unknownTag(px, what, id) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${px}" height="${px}" data-unknown="1" data-placeholder="1" data-${what}="${clean(id)}" aria-hidden="true"><path d="M12 14H52V52H12Z" fill="#efe6d2" stroke="#8a7f72" stroke-width="2" stroke-dasharray="5 4"/><path d="M25 27C25 18 40 18 40 27C40 33 32 32 32 39M32 45v.5" fill="none" stroke="#c8553d" stroke-width="4" stroke-linecap="round"/></svg>`;
}
/** An expedition bird's keepsake (placeholder until the art step). */
export function expeditionKeepsakeSVG(keepsakeId, { size = 64 } = {}) {
  const px = Number(size) || 64;
  if (!KEEP[keepsakeId]) return unknownTag(px, 'keepsake', keepsakeId);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${px}" height="${px}" class="keepsake-art" data-keepsake="${clean(keepsakeId)}" data-placeholder="1" role="img" aria-label="keepsake">${KEEP[keepsakeId]}</svg>`;
}
/** A porch souvenir from an expedition (placeholder until the art step). */
export function souvenirSVG(souvenirId, { size = 64 } = {}) {
  const px = Number(size) || 64;
  if (!SOUV[souvenirId]) return unknownTag(px, 'souvenir', souvenirId);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${px}" height="${px}" class="souvenir-art" data-souvenir="${clean(souvenirId)}" data-placeholder="1" role="img" aria-label="souvenir">${SOUV[souvenirId]}</svg>`;
}
