// Porchlight Birds — expedition art (travel-only places and their very rare birds; see js/data/expeditions.js).
//
// Cut-paper drawings in the same paper language as js/art/bird.js (flat layered paper, slightly wobbly hand-cut edges,
// a thin shadow under each layer, darker cut edges, small sprites drop the shadows and cut bolder edges). The big
// expedition birds (an owl the size of a fire hydrant, a crane, a swan, a sea eagle) do not fit bird.js's songbird rig,
// so each one is a dedicated drawing in one signature pose, built from shared helpers below. The screens only ever call
// the four functions below:
//
//   expeditionBirdSVG(speciesId, { size = 96, found = true, flip = false, prop = true })
//          prop: false leaves out the perch or patch of ground under a perched or standing bird (the porch's wilderness
//          has its own); a hovering bird keeps its flower or feeder, the hihi its feeder.
//       -> the bird in a 100x100 box facing right, transparent background, feet (or waterline) near the bottom
//          (y ~ 88-94, like birdSVG's 'perch'), standing on its own little prop (stream rock, branch, ice floe, water).
//          found: false draws a flat ink silhouette of the bird alone (no prop, no colours, no markings), so the true
//          outline is the player's only hint; screens dim it with CSS and add their own "?". Up to 64 px a found bird
//          gets bird.js's cream die-cut rim; up to 60 px it is drawn at low detail (no layer shadows, bolder marks).
//   expeditionSceneSVG(expeditionId, { w = 390, h = 150, time = 'day' | 'night' })
//       -> a full-bleed landscape band (viewBox 400x150, preserveAspectRatio slice; keep the story in y 15-135, the
//          journal crops it to 400x120), used as the place's postcard photo. Night is the legend's time.
//   expeditionKeepsakeSVG(keepsakeId, { size = 64 })  -> a 64x64 keepsake (the first find of each bird brings one).
//   souvenirSVG(souvenirId, { size = 64 })            -> a 64x64 porch souvenir standing on its base (bottom at y ~60),
//                                                       the porch stands it on the railing.
//
// Unknown ids never throw: they draw a dashed "?" tag (data-unknown="1"). Ids inside an SVG are unique per call, and
// the same id always draws the same picture (the paper wobble is seeded by the id).

import { EXPEDITION_BY_ID, EXPEDITION_BIRD_BY_ID } from '../data/expeditions.js';

let UID = 0;
const INK = '#4a3d36'; // silhouette ink
const SHADOW = '#2a1f1a';
const clean = s => String(s).replace(/[^\w-]/g, '');

// ───────────────────────── paper toolkit (the bird.js look, for hand-placed drawings) ─────────────────────────
let RND = Math.random;
let LOD = 0; // 1 for small sprites: no layer shadows, bolder cut edges, fewer and bigger marks
let SIL = 0; // 1 while drawing an unfound bird: every piece in flat ink, no marks, no props
let PROP = 1; // 0 when the bird is laid into a bigger picture that has its own branch or ground (the wilderness): perches and mats left out
let CU = 'xp', PN = 0; // id prefix for this call + counter
const f = n => String(Math.round(n * 10) / 10);
function rngFrom(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const J = a => (RND() - 0.5) * 2 * a;
function hex2rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(x => x + x).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function shade(h, a) {
  const rgb = hex2rgb(h), t = a < 0 ? [42, 31, 26] : [255, 252, 244], k = Math.abs(a);
  return '#' + rgb.map((v, i) => Math.round(v + (t[i] - v) * k).toString(16).padStart(2, '0')).join('');
}
function lum(h) { const [r, g, b] = hex2rgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
const edge = fill => (lum(fill) < 0.27 ? shade(fill, LOD ? 0.42 : 0.22) : shade(fill, LOD ? -0.4 : -0.3));
// smooth path through points; [x, y, 1] is a sharp (scissor-cut) corner
function pathD(pts, closed = true) {
  const n = pts.length, g = i => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
    const c1 = p1[2] ? p1 : [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = p2[2] ? p2 : [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + (closed ? 'Z' : '');
}
const wob = (pts, a = 0.3) => pts.map(p => [p[0] + J(a), p[1] + J(a), p[2]]);
const mir = (pts, ax = 50) => pts.map(([x, y, k]) => [2 * ax - x, y, k]).reverse();
const sw = () => (LOD ? 1.2 : 0.7);
/** One cut-paper piece (part of the bird's outline, so it stays in the silhouette). `id` lets marks be clipped to it. */
function cut(pts, fill, { sh = 1, j = 0.3, id = '' } = {}) {
  const d = typeof pts === 'string' ? pts : pathD(wob(pts, j));
  if (SIL) return `<path d="${d}" fill="${INK}" stroke="${INK}" stroke-width=".8" stroke-linejoin="round"/>`;
  const st = `fill="${fill}" stroke="${edge(fill)}" stroke-width="${sw()}" stroke-linejoin="round"`;
  const shadow = sh && !LOD;
  if (!shadow && !id) return `<path d="${d}" ${st}/>`;
  const pid = CU + (id || 'q' + (PN++).toString(36));
  let s = `<defs><path id="${pid}" d="${d}"/></defs>`;
  if (id) s += `<clipPath id="${pid}c"><use href="#${pid}"/></clipPath>`;
  if (shadow) s += `<use href="#${pid}" fill="${SHADOW}" opacity=".2" transform="translate(.5 1.3)"/>`;
  return s + `<use href="#${pid}" ${st}/>`;
}
/** markings clipped inside piece `id` (left out of a silhouette) */
const inside = (id, s) => (SIL || !s ? '' : `<g clip-path="url(#${CU}${id}c)">${s}</g>`);
/** the piece's cut edge again, on top of its markings */
const rim = (id, fill) => (SIL ? '' : `<use href="#${CU}${id}" fill="none" stroke="${edge(fill)}" stroke-width="${sw()}" stroke-linejoin="round"/>`);
/** a flat unshadowed mark (left out of a silhouette) */
const flat = (pts, fill, op, j = 0.2) => (SIL ? '' : `<path d="${typeof pts === 'string' ? pts : pathD(wob(pts, j))}" fill="${fill}"${op ? ` opacity="${op}"` : ''}/>`);
const line = (d, col, w, op) => (SIL ? '' : `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${op ? ` opacity="${op}"` : ''}/>`);
/** legs, toes: strokes that are part of the outline (kept, in ink, in a silhouette) */
const limb = (d, col, w) => `<path d="${d}" fill="none" stroke="${SIL ? INK : col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** a teardrop streak hanging from (x, y) */
const streak = (x, y, len, w, col, lean = 0) => `<path d="M${f(x)} ${f(y)}C${f(x + w)} ${f(y + len * 0.3)} ${f(x + w * 0.7 + lean)} ${f(y + len * 0.8)} ${f(x + lean)} ${f(y + len)}C${f(x - w * 0.7 + lean)} ${f(y + len * 0.8)} ${f(x - w)} ${f(y + len * 0.3)} ${f(x)} ${f(y)}Z" fill="${col}"/>`;
const dot = (x, y, r, col, op) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${col}"${op ? ` opacity="${op}"` : ''}/>`;
const ell = (x, y, rx, ry, col, r = 0) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}"${r ? ` transform="rotate(${f(r)} ${f(x)} ${f(y)})"` : ''} fill="${col}"/>`;
/** an eye: iris (null for an all-dark eye), pupil, and bird.js's two highlights */
function eye(x, y, r, iris, pupil = 0.6) {
  if (SIL) return '';
  let s = iris
    ? `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${iris}" stroke="${shade(iris, -0.5)}" stroke-width="${f(Math.max(0.4, r * 0.12))}"/>` + dot(x, y, r * pupil, '#1d1612')
    : dot(x, y, r, '#1f1814');
  return s + dot(x - r * 0.3, y - r * 0.36, r * 0.34, '#fff') + dot(x + r * 0.34, y + r * 0.3, r * 0.14, '#fff', 0.75);
}

// ───────────────────────── the props the birds stand on (found only) ─────────────────────────
function snowCap(pts) { return cut(pts, '#fbfcfd', { sh: 0, j: 0.25 }); }
function streamRock() { // a dark wet boulder at the stream edge, snow on its back, black water lapping round it
  let s = pool(4, 96, 93.4, 99.6, '#4f6f84', { rimC: '#a9c6d6', seed: 2 });
  s += cut([[13, 99], [15.5, 92.5], [23, 88.6], [38, 87.3], [60, 87.2], [76, 88.4], [85, 92], [87.5, 99]], '#6d6965', { id: 'rk' });
  s += inside('rk', flat([[60, 89], [80, 90], [86, 98], [66, 99]], '#57524e') + line('M24 95q8 -3 14 1M58 96q6 -2 12 0', '#8a8580', 1));
  s += snowCap([[19, 91.3], [26, 88.6], [42, 87.6], [60, 87.6], [73, 88.6], [81, 91.2], [72, 90.6], [64, 91.6], [52, 90.9], [40, 91.7], [30, 90.8]]);
  return s + line('M7 97h6M89 97.2h5M60 98.6h9', '#cfe2ee', 1, 0.8);
}
function snowyBranch(x0, y0, x1, y1, th = 4.2, bark = '#6b5446') { // a twig with a cushion of snow on top
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L, P = (t, o) => [x0 + dx * t + nx * o, y0 + dy * t + ny * o];
  const top = [], bot = [];
  for (let i = 0; i <= 6; i++) { const t = i / 6, w = th * (1 - 0.3 * t); top.push(P(t, -w / 2)); bot.unshift(P(t, w / 2)); }
  top[6][2] = 1; bot[0] = [...bot[0], 1];
  let s = cut([...top, ...bot], bark, { id: 'br' }) + inside('br', line(`M${f(P(0.2, 0.5)[0])} ${f(P(0.2, 0.5)[1])}L${f(P(0.45, 0.8)[0])} ${f(P(0.45, 0.8)[1])}M${f(P(0.62, -0.2)[0])} ${f(P(0.62, -0.2)[1])}L${f(P(0.84, 0.2)[0])} ${f(P(0.84, 0.2)[1])}`, shade(bark, -0.35), 0.8, 0.7));
  const snow = []; for (let i = 0; i <= 7; i++) { const t = 0.04 + i * 0.13; snow.push(P(t, -th / 2 - 1.3 - (i % 2) * 0.5 - Math.sin(t * Math.PI) * 0.8)); }
  for (let i = 7; i >= 0; i--) { const t = 0.04 + i * 0.13; snow.push(P(t, -th / 2 + 0.6)); }
  return s + snowCap(snow);
}
function driftIce() { // a floe of drift ice on dark winter sea
  let s = pool(3, 97, 93.2, 99.6, '#3f5f7a', { rimC: '#9cc0d8', seed: 4 });
  s += line('M6 97.5h5M84 98.4h8', '#9cc0d8', 1, 0.8);
  s += cut([[6, 97.5], [9, 91.5], [20, 89.4], [44, 88.8], [70, 89], [86, 90.2], [93, 92.5], [91, 97.6], [60, 98.4], [30, 98.6]], '#e9f1f6', { id: 'ic' });
  s += inside('ic', flat([[6, 93.5], [94, 93], [94, 100], [6, 100]], '#b9d2e2') + line('M30 93.5l4 3M64 93.2l-3 3.6', '#93b4ca', 0.8));
  return s;
}

/** a torn-paper pool of water from x0 to x1 (soft rounded ends, a ragged top edge and a pale ripped rim) */
function pool(x0, x1, top, bot, fill, { rimC = shade(fill, 0.5), seed = 1 } = {}) {
  if (SIL) return '';
  const n = 18, w = x1 - x0, h = bot - top, pts = [];
  for (let i = 0; i <= n; i++) { // the top edge, left to right: a flat lens with soft rounded ends and little torn steps
    const t = i / n, e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 1), 2)), 0.7);
    pts.push([x0 + w * t + (i && i < n ? J(0.5) : 0), bot - (h - 0.6) * e - 0.3 + (i && i < n ? Math.sin(t * 9 + seed) * 0.45 + J(0.3) : 0), i % 2]);
  }
  for (let i = n - 1; i >= 1; i--) pts.push([x0 + w * (i / n) + J(0.4), bot - 0.2 + J(0.15)]);
  const d = pathD(pts), dr = pathD(pts.map(([x, y, c], i) => [x, y - (i > 0 && i < n ? 0.6 + RND() * 0.6 : 0), c]));
  return `<path d="${dr}" fill="${rimC}"/><path d="${d}" fill="${fill}"/>`;
}

// ───────────────────────── the birds ─────────────────────────
// Blakiston's Fish Owl, on a rock at the stream edge, face on: the biggest owl in the world, bulky and shaggy, broad
// floppy ear tufts held out sideways, yellow eyes, a white throat patch, bold dark streaks on a buff-brown front and
// big bare grey toes made for gripping fish.
function fishOwl() {
  const BR = '#8a6a48', TU = '#765a3e', WG = '#6c5038', FR = '#b8946a', DK = '#3e2c1e';
  let s = SIL || !PROP ? '' : streamRock();
  // the ear tufts: short, broad-based and floppy, drooping at the tips like a shaggy dog's ears
  const tuft = [[42, 17.6], [34, 16.2], [26.6, 16.8], [20.8, 18.8], [17.2, 22], [15.4, 26.2, 1], [19.4, 24.8], [16.6, 29.4, 1], [21, 27.6], [20, 32, 1], [24.4, 29.4], [31, 31]];
  const tm = sx => line(`M${sx(33)} 19.6Q${sx(24)} 19.6 ${sx(18.6)} 24.4M${sx(32)} 23.6Q${sx(24)} 23.4 ${sx(19.6)} 28.2M${sx(30)} 27.4Q${sx(25)} 27.6 ${sx(22.4)} 30.4`, DK, LOD ? 1.2 : 0.9, 0.7);
  s += cut(tuft, TU, { id: 'tl' }) + inside('tl', tm(x => x)) + rim('tl', TU);
  s += cut(mir(tuft), TU, { id: 'tr' }) + inside('tr', tm(x => 100 - x)) + rim('tr', TU);
  const body = [[31, 40], [24, 51], [21, 64], [23, 77], [30, 86], [40, 90.5], [50, 91.5], [60, 90.5], [70, 86], [77, 77], [79, 64], [76, 51], [69, 40]];
  s += cut(body, BR);
  const wing = [[30.5, 42], [23, 54], [20.6, 67], [22.6, 80], [29.6, 89], [39, 89], [38, 70], [36.5, 52]];
  const wm = (sx) => {
    let q = '';
    for (const [x, y] of LOD ? [[25.5, 56], [24.5, 66], [28.5, 63], [26, 75]] : [[26, 51.5], [24.6, 58], [28.4, 56.6], [23.8, 65], [27.4, 63.6], [31, 61], [24.8, 72.6], [28.4, 70.6], [32, 68.4]]) q += line(`M${f(sx(x - 1.6))} ${y}q${f(sx(1.6) - sx(0))} 1.1 ${f(sx(3.2) - sx(0))} 0`, '#c9a679', LOD ? 1.5 : 1.1);
    return q + line(`M${sx(22)} 80q4 2 9 -1M${sx(23)} 84.6q3 2 7 0`, DK, 0.8, 0.6);
  };
  s += cut(wing, WG, { id: 'wl' }) + inside('wl', wm(x => x)) + rim('wl', WG);
  s += cut(mir(wing), WG, { id: 'wr' }) + inside('wr', wm(x => 100 - x)) + rim('wr', WG);
  // the breast and belly, in front of the folded wings: buff-brown with bold dark shaft streaks and fine wavy cross-bars
  const front = [[37.4, 45], [33.8, 60], [34.6, 76], [39.6, 86.4], [46, 90.6], [54, 90.6], [60.4, 86.4], [65.4, 76], [66.2, 60], [62.6, 45], [50, 41.6]];
  let m = '';
  if (!LOD) for (let y = 47; y < 90; y += 3.1) m += line(`M33 ${f(y)}q4 1.4 8.5 0t8.5 0t8.5 0t8.5 0`, '#8f6e4a', 0.55, 0.6);
  const cols = LOD ? [39.5, 45.5, 51.5, 57.5, 62.5] : [38, 42.5, 47, 51.5, 56, 60.5, 64];
  cols.forEach((x, i) => { for (let y = 46 + (i % 2) * (LOD ? 5.5 : 4.5); y < 86; y += LOD ? 11 : 9) m += streak(x + J(0.6), y + J(0.8), LOD ? 8.5 : 7, LOD ? 1.6 : 1.15, DK); });
  s += cut(front, FR, { id: 'b' }) + inside('b', m) + rim('b', FR);
  // feathered shins, big bare grey toes curled over the rock, dark talons
  for (const x of [42, 58]) {
    const k = x < 50 ? -1 : 1;
    s += cut([[x - 3.8, 83.4], [x + 3.8, 83.4], [x + 3.4, 88.6], [x - 3.4, 88.6]], '#a7835c', { sh: 0 });
    s += limb(`M${x} 88l${5.4 * k} 2.6l${0.8 * k} 1.8M${x} 88l${1.4 * k} 4.6M${x} 88l${-3 * k} 3.8M${x} 88l${-5 * k} 1`, '#8e8a83', LOD ? 3 : 2.7);
    s += line(`M${f(x + 6.2 * k)} 92.4l${f(-0.4 * k)} 1.6M${f(x + 1.4 * k)} 92.6l${f(-0.2 * k)} 1.7M${f(x - 3 * k)} 91.8l${f(0.3 * k)} 1.7M${f(x - 5 * k)} 89l${f(-0.6 * k)} 1.4`, '#2a211c', 1.2);
  }
  const head = [[50, 15.5], [62, 17], [72, 22.5], [76, 31], [73, 42], [64, 49.5], [50, 52.5], [36, 49.5], [27, 42], [24, 31], [28, 22.5], [38, 17]];
  s += cut(head, BR, { id: 'h' });
  let hm = '';
  for (const [x, y] of [[40, 20], [46, 18.5], [53, 18.5], [59, 20], [43, 23], [50, 22], [57, 23], [34, 24], [66, 24]]) hm += streak(x, y, 3.8, 0.75, DK);
  hm += ell(40.5, 33.5, 10.5, 10, '#a3825e') + ell(59.5, 33.5, 10.5, 10, '#a3825e'); // the indistinct greyish-brown facial disc
  if (!LOD) hm += line('M31 28q-1.5 6 0 11M69 28q1.5 6 0 11M33.5 41q4 4.5 10 4.5M66.5 41q-4 4.5 -10 4.5', '#7a5c3e', 0.8, 0.7);
  hm += flat([[44, 26], [50, 28.5], [56, 26], [53.5, 36], [50, 38.5], [46.5, 36]], '#c3a47e'); // paler lores round the bill
  hm += ell(40.5, 33, 6.6, 6.4, '#5c4330') + ell(59.5, 33, 6.6, 6.4, '#5c4330'); // dark eye-surrounds
  s += inside('h', hm) + rim('h', BR);
  s += cut([[40.6, 48.4], [50, 46.4], [59.4, 48.4], [58.4, 51.8], [56.2, 51.2, 1], [54.6, 53.8, 1], [52.4, 52.4], [50, 55.4, 1], [47.6, 52.4], [45.4, 53.8, 1], [43.8, 51.2], [41.6, 51.8, 1]], '#f3ede1', { sh: 0, j: 0.15 }); // the white throat
  s += eye(40.5, 33, LOD ? 5.4 : 5, '#f6c431', 0.56) + eye(59.5, 33, LOD ? 5.4 : 5, '#f6c431', 0.56);
  s += cut([[47.4, 35.5], [52.6, 35.5], [52, 41], [50, 44.2, 1], [48, 41]], '#4b4540', { sh: 0 });
  return s;
}

// Ural Owl (the very pale Hokkaido form), on a snowy branch, face on: round head with no ear tufts, a plain round
// greyish-white facial disc with a fine dark rim, small dark eyes, a yellow bill, crisp brown streaks, a long tail.
function uralOwl() {
  const BODY = '#ece8e0', WING = '#cbc3b5', STK = '#7d7264', DISC = '#f6f3ec', TAIL = '#d3ccbf';
  let s = '';
  const tail = [[40, 70], [41.4, 84], [43, 93.4], [45.6, 97.8], [50, 99.2], [54.4, 97.8], [57, 93.4], [58.6, 84], [60, 70]]; // the long tail: one tapered, round-tipped wedge
  s += cut(tail, TAIL, { id: 't' }) + inside('t', (LOD ? [84, 91] : [82.6, 86.8, 91, 95.2]).map(y => line(`M40 ${y}q5 1.5 10 0t10 0`, '#9a9082', LOD ? 1.4 : 1)).join('') + line('M50 74V98', '#b9b1a3', 0.6)) + rim('t', TAIL);
  if (!SIL && PROP) s += snowyBranch(4, 84.5, 98, 80.5, 4.6, '#5e4b40');
  // broad shoulders, as wide as the head, so the big round head sits down into the body
  const wing = SIL ? [[37, 41], [29.6, 46], [26.6, 55], [26.8, 66], [31, 79], [38.6, 83.4], [43, 72], [42, 50]] : [[35.4, 34.6], [28.8, 41.6], [26.6, 52], [26.8, 66], [31, 79], [38.6, 83.4], [43, 72], [42, 50]];
  const wm = sx => (LOD ? [[30, 58], [30.4, 69]] : [[30, 50], [29, 56.4], [28.8, 62.6], [29.4, 69], [31, 75.4]]).map(([x, y]) => line(`M${f(sx(x - 1.4))} ${y}q${f(sx(1.4) - sx(0))} 1 ${f(sx(2.8) - sx(0))} 0`, '#f4f0e8', LOD ? 1.4 : 1.1)).join('') + line(`M${sx(31)} 74.6q3 1.5 7 0M${sx(30.6)} 62q3 1 6 0`, '#968c7e', 0.8, 0.7);
  s += cut(wing, WING, { id: 'wl' }) + inside('wl', wm(x => x)) + rim('wl', WING);
  s += cut(mir(wing), WING, { id: 'wr' }) + inside('wr', wm(x => 100 - x)) + rim('wr', WING);
  const body = [[39, 34], [33.6, 41.4], [31.8, 52], [32.2, 64], [35.2, 75], [42, 81.6], [50, 83.2], [58, 81.6], [64.8, 75], [67.8, 64], [68.2, 52], [66.4, 41.4], [61, 34]];
  let m = '';
  const xs = LOD ? [42, 50, 58] : [38.6, 43.2, 47.8, 52.4, 57, 61.6];
  xs.forEach((x, i) => { for (let y = 45 + (i % 2) * 5; y < 80; y += LOD ? 13 : 10) m += streak(x + J(0.5), y + J(0.8), LOD ? 9 : 8.5, LOD ? 1.15 : 0.75, STK); });
  s += cut(body, BODY, { id: 'b' }) + inside('b', m) + rim('b', BODY);
  for (const x of [45, 55]) { // feathered toes hooked over the branch
    s += cut([[x - 2.8, 79], [x + 2.8, 79], [x + 3, 83.4], [x - 3, 83.4]], '#efebe3', { sh: 0 });
    s += line(`M${x - 2} 83.4l-.4 1.6M${x} 83.6v1.8M${x + 2} 83.4l.4 1.6`, '#3a302a', 0.9);
  }
  // (unfound, the round head is drawn a little bigger and the wings' shoulders a touch lower, so the big tuftless owl head
  // still stands out from the body as a notch each side in a small ink silhouette and doesn't melt into an egg)
  const hr = SIL ? 1.12 : 1, head = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; head.push([50 + Math.cos(a) * 18.8 * hr, (SIL ? 25.6 : 29) + Math.sin(a) * 16.8 * hr]); }
  s += cut(head, BODY, { id: 'h' });
  let hm = '';
  for (const [x, y] of [[44, 15.5], [50, 14.6], [56, 15.5], [40, 18.5], [47, 18], [53, 18], [60, 18.5], [35.5, 23], [64.5, 23]]) hm += streak(x, y, 3.2, 0.55, STK);
  hm += ell(50, 32, 13.4, 12.4, '#8c8173'); // the dark rim of the disc
  hm += ell(50, 32, 12.4, 11.4, DISC);
  if (!LOD) {
    hm += `<ellipse cx="50" cy="32" rx="12.9" ry="11.9" fill="none" stroke="#5e554a" stroke-width=".9" stroke-dasharray=".9 1.4"/>`;
    hm += line('M50 22.5v4M41 26q-3 6 0 12M59 26q3 6 0 12M45 41q5 2.5 10 0', '#d8d1c4', 0.7, 0.9); // faint concentric lines
  }
  hm += line('M42 27.3q3.4 -1.6 6.4 .6M58 27.3q-3.4 -1.6 -6.4 .6', '#b3a998', LOD ? 1.3 : 0.9);
  s += inside('h', hm) + rim('h', BODY);
  s += eye(45, 31, LOD ? 2.8 : 2.5, null) + eye(55, 31, LOD ? 2.8 : 2.5, null);
  s += cut([[48.4, 33.2], [51.6, 33.2], [51.1, 36.6], [50, 38.6, 1], [48.9, 36.6]], '#ecc54f', { sh: 0 });
  return s;
}

// Red-crowned Crane, standing and calling (bill raised): snow-white body, black face and neck with a white band from
// behind the eye down the back of the neck, a red bare crown, a black bustle of secondaries and tertials draped over
// the white tail, long dark legs, an olive-grey bill.
function crane() {
  const WH = '#f8f6f0', BK = '#262220', LEG = '#3e3a37', BILL = '#9b9a70';
  let s = '';
  const lw = LOD ? 3.1 : 2, k = LOD ? 0.9 : 0; // at sprite size the neck and legs fatten up to match bird.js's chunky birds
  s += limb('M45 60L43.4 77.4L44.6 93.6', LEG, lw) + limb('M51.5 60L53.6 77L56.4 93.6', LEG, lw);
  if (!SIL) s += `<ellipse cx="50" cy="94.6" rx="13" ry="1.5" fill="${SHADOW}" opacity=".14"/>`;
  s += limb('M44.6 93.6l5 .4M44.6 93.6l-3.6 .7M56.4 93.6l5.2 .2M56.4 93.6l-3.5 .8', LEG, LOD ? 1.9 : 1.2);
  // the bill, under the head
  s += cut([[69.6, 13.2], [77.4, 8.6], [85.4, 5, 1], [79, 10.6], [71.2, 17.6]], BILL, { sh: 0 });
  // neck and head in one piece (no seam at the throat): black, a white band from behind the eye down the back of the neck
  const nh = [[57 - k, 47], [59.6 - k, 37], [61 - k, 28], [61.6 - k, 20.6], [61.8, 15.6], [63.2, 12.6], [67, 11.1], [70.8, 12.5], [72.1, 15.8], [70.8, 19], [69 + k, 22.4], [68.4 + k, 28.4], [67.4 + k, 37], [65.4 + k, 47]];
  s += cut(nh, BK, { id: 'n' });
  const cr = LOD ? [[62.4, 14.6], [63.6, 11.2], [67.2, 10], [71, 11.8], [71.4, 14], [68.6, 14.6], [65, 15.4]] : [[62.8, 14.4], [64, 11.8], [67, 10.8], [70.4, 12.2], [70.8, 13.8], [68.2, 14.2], [65, 15]];
  s += inside('n', flat([[54, 48], [57.4 - k, 37], [59.4 - k, 27.5], [60.2, 18.6], [61.6, 15.4], [64.6, 16.4], [66.2, 18.8], [65.2, 22.4], [64.4 + k * 0.3, 29], [63 + k * 0.3, 37.5], [61.2 + k * 0.3, 46.5]], WH) + flat(cr, '#d42d38'));
  s += rim('n', BK);
  const body = [[67, 46.5], [63, 40.4], [54, 37.8], [42, 38.4], [31, 41], [22.6, 45.4], [20.6, 49.4], [25.4, 53.6], [37, 58.4], [51, 61.2], [61.6, 58.6], [67.6, 52.6]];
  s += cut(body, WH, { id: 'b' });
  s += inside('b', (LOD ? '' : line('M40 48q9 4 20 2M44 53q8 2 16 0M54 42q6 1 10 5', '#d3cdc1', 0.8, 0.8)) + flat([[22, 50], [32, 57], [48, 61.6], [30, 62]], '#e6e1d6'));
  s += rim('b', WH);
  // the black bustle
  const bustle = [[43, 40], [34, 40.2], [26, 42.8], [20.4, 47.2], [16.8, 53.4], [14.2, 60.8, 1], [18.6, 57.6], [18.2, 65.2, 1], [22.4, 59.4], [24.4, 66.2, 1], [27.2, 59.8], [31.2, 64, 1], [31.6, 56.4], [36.4, 50.2], [43.4, 45.4]];
  s += cut(bustle, BK, { id: 'bu' }) + inside('bu', LOD ? '' : line('M40 42.4q-13 1 -20 10.6q-3 4 -4.4 7M38.6 45q-10 3.4 -15 12.4M36 48.6q-5 4.4 -6 11', '#4e4844', 0.9, 0.9)) + rim('bu', BK);
  s += eye(68.6, 15.6, LOD ? 1.2 : 1, '#4a2a20', 0.7);
  return s;
}

// Whooper Swan, swimming: all white, a long straight upright neck (not a mute swan's S), a long wedge bill with a big
// lemon-yellow wedge at the base reaching forward past the nostril to a point, and a black tip.
function swan() {
  const WH = '#fbfaf6', WG = '#f2eee5', YEL = '#f3c623', BK = '#262220', WATER = '#9fc2db';
  let s = '';
  if (!SIL && PROP) s += pool(4, 96, 79.4, 99.6, '#b7d3e6', { rimC: '#e4eff7', seed: 3 });
  // neck and head in one piece: a long straight neck, thick at its base, and the Whooper's long wedge of a head, the
  // crown sloping straight down into the bill with no step at the forehead
  const nh = [[61.6, 66], [64.6, 50], [66, 36], [66.6, 24], [66.8, 16.6], [67.6, 12.2], [70.4, 9.4], [73.2, 9], [75.4, 10.2], [76.6, 13.6], [75.4, 16.4], [73.6, 19.4], [73.4, 30], [73.8, 46], [78, 64]];
  s += cut(nh, WH, { id: 'n' });
  s += inside('n', flat([[71.8, 9.8], [77, 11], [77, 16.6], [74, 16.4], [72.6, 13.4]], YEL, 0, 0.1));
  s += rim('n', WH);
  // the bill: long, straight, flat-topped, black, carrying the crown's line on down to the tip (a wedge, no forehead step),
  // the lemon-yellow wedge from the lores reaching forward to a point past the nostril
  s += cut([[73.6, 9.8, 1], [79, 11.4], [85, 13.2], [89.4, 14.8], [90.6, 16.2], [89.6, 17.4, 1], [84.6, 17.4], [79.4, 17], [74.6, 16.6, 1]], BK, { id: 'bl', sh: 0 });
  s += inside('bl', flat([[72, 9.4], [79, 11.2], [84.4, 13.8, 1], [79.4, 16.4], [74, 16.8]], YEL, 0, 0.1) + (LOD ? '' : line('M80.2 13.4l1.7 .5', '#8a6a10', 0.8)));
  s += eye(71.4, 12.6, LOD ? 1.3 : 1.05, null);
  const body = [[78, 70], [75, 62], [66, 57.5], [48, 56], [32, 57], [19, 59], [7.5, 61.5, 1], [11.5, 68], [15.5, 77], [25, 83.5], [48, 85.5], [66, 84], [75, 78.5]];
  s += cut(body, WH, { id: 'b' }) + inside('b', flat([[12, 74], [30, 80], [60, 81], [78, 74], [78, 90], [10, 90]], '#e8e4da')) + rim('b', WH);
  const wing = [[67, 61], [52, 58.8], [36, 59.2], [22, 60.4], [11.4, 60.6, 1], [18.6, 63.6], [13.6, 66.4, 1], [21.6, 68], [34, 74.4], [52, 75], [66, 69]];
  let wm = '';
  if (!LOD) for (const [x, y] of [[24, 66], [30, 69], [37, 71.5], [32, 64.5], [40, 67], [47, 69]]) wm += line(`M${x} ${y}q3 2.4 6 0`, '#d7d0c2', 0.8);
  s += cut(wing, WG, { id: 'w' }) + inside('w', wm) + rim('w', WG);
  if (!SIL && PROP) {
    s += pool(6, 94, 84.6, 99.4, WATER, { rimC: '#e6f1f8', seed: 5 });
    s += line('M12 90h10M32 89.4h16M62 90.2h14M16 95h14M52 95.4h18', '#e6f1f8', 1.1, 0.9);
  }
  return s;
}

// Steller's Sea Eagle, hunched on a floe of drift ice: dark brown-black, bold white shoulders, white thighs, a white
// wedge-shaped tail, a massive arched yellow-orange bill and yellow feet.
function eagle(prop = true) {
  const DK = '#34291f', WG = '#2a211a', WH = '#f6f3ec', BILL = '#f39a1d', FOOT = '#f4c63c';
  let s = SIL || !prop || !PROP ? '' : driftIce();
  // the long white wedge of the tail, hanging steeply behind the floe
  const tail = [[40.6, 70], [33.6, 82], [27.8, 92.6], [26.6, 99.4, 1], [33.4, 98], [41.4, 92.4], [47, 84], [50, 76]];
  s += cut(tail, WH, { id: 't' }) + inside('t', line('M37 84L29.6 97M44 84L37.4 95M47 82L41 91', '#d6d0c4', 0.8)) + rim('t', WH);
  const body = [[65, 37.4], [54, 36], [43.4, 42], [36.8, 55], [35.8, 70], [40, 81], [49.4, 87], [59.6, 84], [67.4, 73], [72, 57], [71.8, 45]];
  s += cut(body, DK, { id: 'b' }) + inside('b', LOD ? '' : line('M60.6 60q3 6 2 12M56.6 66q2 5 1 10', '#4a3b2e', 0.9)) + rim('b', DK);
  for (const x of [50.6, 57]) s += limb(`M${x} 88.6l-3.6 3.4M${x} 88.6l.6 4.2M${x} 88.6l3.8 3.2`, FOOT, LOD ? 2.7 : 2.3);
  s += line('M46.8 92.2l-.8 1.2M51.2 93l.1 1.4M54.4 92l.9 1.2M53.2 92.2l-.8 1.2M57.6 93l.1 1.4M60.8 92l.9 1.2', '#1d1612', 1);
  const thigh = [[47, 73.6], [45, 82.6], [46, 89, 1], [48.4, 87.4], [49.8, 90.6, 1], [52.2, 88.2], [54.2, 90.8, 1], [56.2, 88.2], [58.6, 90.2, 1], [60, 86], [61.8, 80], [60.2, 72.6]];
  s += cut(thigh, WH, { id: 'th' }) + inside('th', line('M48.2 79q3 2 6 0M49.2 84q3 2 6 0M53 75.6q3 2 5 0', '#cfc8ba', 0.8)) + rim('th', WH);
  // folded wing, its leading edge white: the shoulder patch
  // (the long primaries run down past the thighs nearly to the tail tip: a sea eagle, not a parrot)
  const wing = [[67, 41], [56, 38.6], [45.6, 45], [39.4, 57], [36.6, 71], [34, 94, 1], [39.6, 86], [45.4, 75.6], [53, 64], [64, 53]];
  let wm = flat([[66.6, 40.4], [56, 38.2], [46.6, 44.8], [42.4, 54.4, 1], [47.4, 53.2], [48.6, 57.8, 1], [53.4, 54.2], [55.6, 57.6, 1], [59.2, 52.4], [62.4, 54, 1], [66.4, 46.4]], WH);
  if (!LOD) wm += line('M44.4 64L37 89M47.6 66L40.4 85M51 64.6L44 79', '#463a30', 0.9, 0.9) + line('M50 52.5q2 .4 3 2M56.6 50.5q2 .4 2.5 2', '#d0c8bc', 0.7);
  s += cut(wing, WG, { id: 'w' }) + inside('w', wm) + rim('w', WG);
  // the bill first, so the head's face overlaps its base: huge, deep, arched, hooked, the lower mandible paler
  s += cut([[68.4, 35.8], [80.4, 36], [84.4, 36.6], [81.6, 40.6], [72, 42], [68.4, 40.4]], '#f6b84c', { sh: 0 });
  s += cut([[68, 23.8], [74.6, 22.2], [81.6, 22.6], [86.8, 26.2], [89, 32.2], [88.2, 38], [86.4, 41.8, 1], [85, 36.8], [80.6, 36.4], [72.4, 37.8], [68, 38]], BILL, { id: 'bi' });
  s += inside('bi', flat([[71, 23], [80.4, 23], [85.4, 26.6], [81, 25.8], [72, 25.6]], '#fbc965') + line('M73.6 36.4q5 -1.6 11.2 -.4', '#c2700e', LOD ? 1.1 : 0.8) + (LOD ? '' : ell(76.6, 28.2, 1.3, 0.85, '#8a4a0a')));
  s += rim('bi', BILL);
  // a big square head with shaggy hackles at the nape; the face's edge sits over the bill's base
  const head = [[62.4, 21], [55.4, 21.6], [50.6, 23.6], [45.4, 25.8, 1], [49.6, 28.2], [45, 31.8, 1], [49.6, 33.8], [46.8, 38, 1], [52.4, 39.8], [57.6, 43], [64.4, 43.4], [69.6, 40.4], [72.4, 34.6], [73, 28], [72.2, 23.6], [68.6, 21.4]];
  s += cut(head, DK, { id: 'h' });
  s += inside('h', (LOD ? '' : line('M52.6 25l5 1.4M51.6 29.6l5 1M52.6 34.2l4.6.4M57.4 22.8l4 1.2M55.4 38.6l4.4 -.6', '#7d6754', 0.8, 0.9)) +
    flat([[69, 21.4], [72.6, 22.2], [73.6, 25.4], [72.8, 28], [70.6, 26.8], [69.4, 24.2]], WH, 0, 0.1)); // the adult's small white forehead
  s += rim('h', DK);
  // the pale eye under a heavy frowning brow
  s += eye(63.5, 27.5, LOD ? 2.3 : 2, '#f5e27a', 0.46);
  s += cut([[57.6, 25], [62, 23], [67.2, 23.1], [70.6, 24.8], [67.4, 25.6], [62.4, 25.4]], '#1e1712', { sh: 0, j: 0.1 });
  return s;
}

// Crested Kingfisher, on a branch over the river: large, slaty black-and-white, heavily spotted and barred above, a
// shaggy white-spotted crest, a white throat and half-collar, a spotted dark breast band washed rusty (a male), a long
// dark dagger bill, a barred tail.
function kingfisher() {
  const SL = '#3b3c42', WH = '#faf8f2', SP = '#f3f1ea', RU = '#b8693a', BILL = '#2b2826';
  let s = '';
  const tail = [[38.5, 71], [30, 93.6], [34.8, 97.4], [39.8, 96], [45.2, 74]];
  s += cut(tail, SL, { id: 't' }) + inside('t', [78, 83, 88, 93].map(y => line(`M28 ${y + 4}L46 ${y - 2}`, SP, LOD ? 1.5 : 1.1)).join('')) + rim('t', SL);
  if (!SIL && PROP) s += snowyBranch(2, 86.5, 98, 79.5, 4.4, '#6e5547');
  // the male's breast band: slate, scalloped with white, only washed and flecked with rufous, right across the breast
  const band = (x0, x1) => {
    let q = '', r2 = '';
    const rows = LOD ? [[49, 2.8], [53.8, 2.8]] : [[47.6, 2.3], [50.8, 2.3], [54, 2.3]];
    rows.forEach(([y, st], r) => { for (let x = x0 + (r % 2) * st * 0.9; x < x1; x += st * 1.8) q += `M${f(x)} ${f(y + (x - 50) * 0.06)}q${f(st * 0.5)} ${f(st * 0.75)} ${f(st)} 0q${f(-st * 0.5)} ${f(st * 0.3)} ${f(-st)} 0Z`; });
    if (!LOD) for (const [x, y] of [[47.6, 49.6], [53.4, 48.6], [58.6, 50.2], [50.4, 53.4], [56, 53.2], [61.4, 54]]) r2 += ell(x, y, 1.3, 0.8, RU, -15);
    return `<path d="${q}" fill="${SP}" opacity=".92"/>` + (r2 ? `<g opacity=".75">${r2}</g>` : '');
  };
  const body = [[60, 43], [51, 41], [42, 47], [36, 58], [36, 70], [41, 79], [50, 81.5], [57, 77.5], [61.4, 66], [63, 54]];
  const BAND = [[44, 45.6], [52, 45.4], [58, 45.2], [64, 46.4], [64.4, 57.2], [61.4, 58.6, 1], [59.4, 57.6], [56.6, 59, 1], [54, 57.8], [51, 59, 1], [48.4, 57.8], [44, 58.4]];
  let bm = flat(BAND, SL) + flat(BAND, RU, 0.3) + band(44, 64);
  for (const y of LOD ? [66, 72] : [64, 68, 72, 76]) bm += line(`M38 ${y}q4 1.6 9 0`, '#9b9aa0', LOD ? 1.4 : 0.9); // barred grey flanks
  s += cut(body, WH, { id: 'b' }) + inside('b', bm) + rim('b', WH);
  const wing = [[57, 44], [48, 43.4], [41, 49], [37, 60], [37.4, 73], [41.4, 80.6], [45.4, 76.6], [49, 66], [53, 55]];
  let wm = '';
  const SPOTS = LOD ? [[44.4, 53], [41.6, 60], [46.6, 61], [40.5, 67], [45, 67], [42.5, 74]] : [[45, 53.4], [41.8, 57.2], [45.4, 58.6], [48.6, 59.6], [40, 63.4], [43.6, 64], [47, 64.6], [40, 69.4], [43.6, 70], [41.6, 75.4], [44.6, 75]];
  for (const [x, y] of SPOTS) wm += ell(x, y, LOD ? 1.5 : 1.15, LOD ? 1 : 0.75, SP, -20);
  s += cut(wing, SL, { id: 'w' }) + inside('w', wm) + rim('w', SL);
  for (const x of [48, 53.5]) s += limb(`M${x} 79.6l-.6 2.6M${x - 0.6} 82.2l3 .2M${x - 0.6} 82.2l-2 .6`, '#55504c', LOD ? 1.8 : 1.4);
  // white half-collar round the neck
  s += cut([[51.6, 35.6], [50.2, 41.6], [54.6, 45.2], [61, 45.4], [64.4, 43.2], [66.6, 40.2], [64.6, 37.4]], WH, { sh: 0 });
  s += cut([[69.4, 27.2], [80, 28.4], [92.6, 31.4, 1], [80, 32.8], [70.2, 34]], BILL, { id: 'bi', sh: 0 }) + inside('bi', flat([[70, 31.6], [80, 31.2], [88, 31.6], [80, 33], [70.4, 34]], '#5e5754')) + rim('bi', BILL);
  // the shaggy crest and the head in one piece, spotted white
  const head = [[62.6, 22], [55.4, 12.6, 1], [55, 19.4], [47, 9.6, 1], [48.4, 18.4], [39.4, 12.6, 1], [43.2, 21.4], [34.6, 20, 1], [42, 26.4], [36, 29.4, 1], [46, 31.4], [51.4, 35.4], [56.6, 38.6], [62.4, 39.8], [67.4, 38], [70.8, 33.6], [71.4, 27.6], [67.8, 23.4]];
  const cm = (LOD ? [[52, 17], [45, 18], [41, 23.6], [58, 26.6], [62, 24.6], [55, 31]] : [[53.4, 16.4], [50.6, 13.6], [47, 17.6], [43.6, 15.6], [41, 20.6], [44.6, 23], [38.6, 25.6], [42, 28.6], [48.6, 22.6], [57.6, 26.6], [61, 24.8], [64.6, 25], [55.8, 30.4], [59, 29.6], [52, 27], [49.6, 30.4], [60.4, 33.8]]).map(([x, y]) => ell(x, y, LOD ? 1.4 : 1.05, LOD ? 1 : 0.75, SP)).join('');
  s += cut(head, SL, { id: 'h' }) + inside('h', cm) + rim('h', SL);
  if (!SIL) {
    // the white throat runs on, unbroken, into the collar and breast (no seam); its front edge is part of the outline
    s += flat([[70.9, 33], [70.3, 37], [67.8, 40.8], [64.6, 44], [62.6, 47], [58, 47.2], [60, 43], [63.2, 39.2], [67, 35.6]], WH, 0, 0.05);
    s += line('M70.9 33.4Q70.6 37 67.8 40.8T62.7 47', edge(WH), sw());
    // the dark spotted moustache, broad, from the gape right down to the breast band
    s += flat([[71, 31.2], [66.2, 32.8], [61.4, 36.2], [57.6, 41], [55, 46.9], [58.8, 47.3], [60.4, 43.2], [63.6, 39.4], [67.6, 35.8], [71, 33.4]], SL, 0, 0.05);
    if (!LOD) s += dot(65.6, 34.6, 0.55, SP) + dot(61.6, 38.4, 0.55, SP) + dot(58.6, 42.6, 0.55, SP) + dot(63.4, 36.8, 0.45, SP);
    s += ell(70, 27, LOD ? 1.2 : 0.9, LOD ? 1 : 0.75, WH, -10); // the small white loral spot, in front of the eye and clear of it
  }
  s += eye(65.4, 28.6, LOD ? 1.9 : 1.65, null);
  return s;
}

// ── Andean Antpitta Farm: the cloud-forest birds ──
/** a cut-paper bough along `spine` (width w0 at the start, w1 at the end): a rounded snapped stub at the start, a tapered
 *  tip at the end (never a square cut), bark lines, and (moss > 0) a green cushion of moss along its top with a few
 *  hanging strands. Found only. */
function bough(spine, w0, w1, bark, { id = 'br', moss = 0, mossC = '#6e9a40', from = 0.08, to = 0.85 } = {}) {
  if (SIL) return '';
  const n = spine.length, top = [], bot = [], nrm = [];
  for (let i = 0; i < n; i++) {
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(n - 1, i + 1)], p = spine[i];
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, w = (w0 + (w1 - w0) * (i / (n - 1))) / 2;
    nrm.push([nx, ny, w]); top.push([p[0] - nx * w, p[1] - ny * w]); bot.unshift([p[0] + nx * w, p[1] + ny * w]);
  }
  const d0 = [spine[1][0] - spine[0][0], spine[1][1] - spine[0][1]], l0 = Math.hypot(...d0), e = spine[n - 1], q = spine[n - 2], d1 = [e[0] - q[0], e[1] - q[1]], l1 = Math.hypot(...d1);
  const cap = [spine[0][0] - (d0[0] / l0) * w0 * 0.55, spine[0][1] - (d0[1] / l0) * w0 * 0.55], tip = [e[0] + (d1[0] / l1) * w1 * 1.4, e[1] + (d1[1] / l1) * w1 * 1.4, 1];
  let s = cut([cap, ...top, tip, ...bot], bark, { id });
  let m = '';
  for (let i = 1; i < n - 1; i += 2) { const [x, y] = spine[i], [nx, ny, w] = nrm[i]; m += `M${f(x - nx * w * 0.3 - 2)} ${f(y - ny * w * 0.3)}l4.4 ${f(0.4 * (i % 3 ? 1 : -1))}`; }
  s += inside(id, line(m, shade(bark, -0.35), LOD ? 1.1 : 0.7, 0.7));
  if (moss) { // a cushion of moss along the top edge, lumpy, with a darker underside and a few strands hanging below
    const i0 = Math.round(from * (n - 1)), i1 = Math.round(to * (n - 1)), up = [], dn = [];
    for (let i = i0; i <= i1; i++) { const [x, y] = top[i], [nx, ny] = nrm[i], h = moss * (0.55 + RND() * 0.6) * (i === i0 || i === i1 ? 0.3 : 1); up.push([x - nx * h, y - ny * h]); dn.unshift([x + nx * 0.9, y + ny * 0.9]); }
    s += cut([...up, ...dn], mossC, { sh: 0, j: 0.5 });
    if (!LOD) for (let i = i0 + 1; i < i1; i += 2) { const [x, y] = up[i - i0]; s += dot(x + J(0.6), y + 0.6, 0.55, shade(mossC, 0.35)); }
    let st = '';
    for (let i = i0 + 1; i < i1; i += 3) { const [x, y] = bot[n - 1 - i], l = 3 + RND() * 4; st += `M${f(x)} ${f(y - 0.4)}q${f(J(1))} ${f(l * 0.5)} ${f(J(1.2))} ${f(l)}`; }
    s += line(st, shade(mossC, -0.15), LOD ? 1.3 : 0.8, 0.9);
  }
  return s;
}
/** hummingbird wings whirring over the back: the near wing, and two paler ghosts of it fanned behind */
function whirr(x, y, len, ang, col) {
  const w = a => { const r = (a * Math.PI) / 180, c = Math.cos(r), s2 = Math.sin(r), P = (u, v) => [x + c * u - s2 * v, y + s2 * u + c * v];
    return [P(0, 0), P(len * 0.35, -len * 0.13), P(len * 0.8, -len * 0.12), P(len, 0, 1), P(len * 0.62, len * 0.1), P(len * 0.2, len * 0.11)]; };
  if (SIL) return cut(w(ang + 8), col);
  return `<g opacity=".28">${cut(w(ang + 34), '#b9b2a6', { sh: 0 })}</g><g opacity=".45">${cut(w(ang + 17), '#a49c90', { sh: 0 })}</g>` + cut(w(ang), col, { sh: 0 });
}

// Marvelous Spatuletail (male), hovering at a red feeder flower at Huembo and waving his tail: a tiny bronze-green
// hummingbird with a short straight black bill, a glittering violet-blue crown, a turquoise gorget, white underparts
// with a black line down the middle, two short narrow blue central tail feathers, and the two outer feathers: bare
// wire-thin shafts that cross and end in big violet-blue rackets.
function spatuletail() {
  const GR = '#5f9447', WG = '#4a4540', CR = '#4565d9', GO = '#2cc3b0', RK = '#3a3294', WH = '#fbfaf5', BL = '#1c1a1e';
  let s = '';
  const ww = LOD ? 1.6 : 0.95;
  // the two wires, crossing once, and their rackets: flat dark spoons a little longer than wide, the bare shaft running
  // on along one straight edge, the vane all on the other side
  const racket = (ex, ey, rot, id) => {
    const rx = LOD ? 6.8 : 6.2, ry = LOD ? 4.8 : 4.3, r = (rot * Math.PI) / 180, cx = ex + Math.cos(r) * rx * 0.95, cy = ey + Math.sin(r) * rx * 0.95;
    const R = (x, y) => [cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)];
    const pts = [[-rx, -0.5 * ry], [-0.2 * rx, -0.74 * ry], [0.6 * rx, -0.76 * ry], [0.96 * rx, -0.42 * ry], [rx, 0.12 * ry], [0.74 * rx, 0.74 * ry], [0.16 * rx, ry], [-0.46 * rx, 0.72 * ry], [-0.86 * rx, 0.16 * ry]].map(([x, y]) => R(x, y));
    const [sx0, sy0] = R(-rx * 1.04, -ry * 0.52), [sx1, sy1] = R(rx * 0.7, -ry * 0.72);
    return cut(pts, RK, { id, sh: 0 }) + inside(id, flat([R(-0.4 * rx, -0.5 * ry), R(0.6 * rx, -0.6 * ry), R(0.7 * rx, -0.1 * ry), R(-0.2 * rx, 0)], '#5a52bc', 0.45) + line(`M${f(sx0)} ${f(sy0)}L${f(sx1)} ${f(sy1)}`, '#1c1640', LOD ? 1.2 : 0.8)) + rim(id, RK);
  };
  if (!SIL) { // the feeder hanging above: a wire, a clear bottle of nectar, the red base, a red flower port
    s += '<g transform="translate(-5.4 4.8)">';
    s += line('M88 -6V-2', '#5a5450', 0.8);
    s += cut([[86.4, 10.6], [86.2, 7.8], [83.8, 5.8], [82.8, 2.2], [84.4, -1.4], [88, -2.8], [91.6, -1.4], [93.2, 2.2], [92.2, 5.8], [89.8, 7.8], [89.6, 10.6]], '#f6dcd6', { sh: 0, j: 0.1, id: 'bt' }) + inside('bt', flat([[80, 1.6], [96, 1.6], [96, 12], [80, 12]], '#f2a0a0', 0.8) + line('M85.4 .4q-1 2 0 4', '#ffffff', 0.9, 0.8));
    s += cut([[76.4, 13.6], [80, 10.4], [88, 9.4], [96, 10.4], [99, 13.6], [94.6, 16.4], [88, 17], [81, 16.4]], '#d8323c', { id: 'fd' }) + inside('fd', flat([[76, 13.6], [99, 13.6], [99, 18], [76, 18]], '#a8222c', 0.7)) + rim('fd', '#d8323c');
    let pt = ''; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.4; pt += ell(79.4 + Math.cos(a) * 2.2, 17.2 + Math.sin(a) * 1.5, 1.9, 1.3, '#e8414a', (a * 180) / Math.PI); }
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.9; pt += ell(95.6 + Math.cos(a) * 1.7, 15.8 + Math.sin(a) * 1.1, 1.4, 1, '#e8414a', (a * 180) / Math.PI); }
    s += `<g stroke="#8f1f27" stroke-width="${sw()}">${pt}</g>` + dot(95.6, 15.8, 0.8, '#f6d33a') + dot(79.4, 17.2, 1.1, '#f6d33a') + dot(79.4, 17.2, 0.45, '#3a1a14') + '</g>';
  }
  let g = '';
  // the wires are about twice as long as the bird without its tail: they cross once below the body, then swing apart
  // so the rackets hang low on either side
  s += limb('M53 54.6C53.6 63 54.8 68 57.4 74.6C62 86 72 95 84 94', BL, ww) + limb('M57.2 54.6C56.8 63 55.8 68.4 53.6 74.6C49.4 85 31 92.4 18 93', BL, ww);
  s += racket(18, 93, 176, 'ra') + racket(84, 94, -6, 'rb');
  // the two short, narrow, pointed blue central feathers
  g += cut([[44.6, 59.6], [39.6, 66.4], [35.8, 72.6, 1], [40.8, 68], [42.4, 67.6], [38.8, 74.6, 1], [44.4, 68.2], [47.4, 62]], '#3b4fa6', { sh: 0 });
  g += whirr(49.4, 43, LOD ? 24 : 23, -150, '#4a4540'); // the far wing
  // body and head in one piece: a round head, a plump little body (the whole bird tilted up to the flower)
  const body = [[57, 26.8], [62.6, 26.6], [66.6, 29.4], [68.4, 33.4, 1], [67.8, 37], [65.6, 40.6], [63.4, 44.4], [62, 49.6], [59, 55], [54, 59.8], [48.4, 62.6], [44, 62.6], [41.6, 60], [41.6, 54], [43.4, 47.4], [47, 41.4], [50.6, 36.6], [52.8, 31], [54.8, 28.2]];
  let m = '';
  m += flat([[61.8, 48.6], [59.6, 54], [55, 59], [49, 62.2], [46, 62.2], [50, 57], [54.6, 52.6], [58.4, 49.8]], WH); // white underparts
  m += line('M61.2 49.4Q57.8 55.6 50.4 61.4', BL, LOD ? 1.9 : 1.3); // the black line down the middle of the belly
  m += flat([[52.6, 30.6], [56.4, 27], [62.6, 26.4], [66.8, 29.4], [68.4, 32.4], [64.6, 31.2], [60, 30.8], [55.6, 31.8], [53.4, 33.6]], CR); // the violet-blue crown
  m += flat([[68.4, 36.2], [66.4, 40.6], [64, 45.4], [60.8, 49.6], [57.4, 50.2], [58.6, 45.6], [61, 41.8], [63.8, 38.6], [66, 36.8]], GO); // the turquoise gorget
  if (!LOD) m += flat([[57.6, 27.8], [62.4, 27.6], [65.6, 29.6], [61.4, 29.4]], '#8ea6ff', 0.9) + flat([[66.8, 38.4], [64.4, 42.6], [63, 43.4], [64.8, 39.6]], '#a6f3e4', 0.9);
  g += cut(body, GR, { id: 'b' }) + inside('b', m) + rim('b', GR);
  g += whirr(50.6, 44, LOD ? 25 : 24, -124, WG); // the near wing, whirring
  // the short straight black bill, about as long as the head
  g += cut([[67.6, 33.4], [71.4, 34], [76, 34.9, 1], [71.4, 35.8], [67.6, 36.4]], BL, { sh: 0 });
  g += eye(63, 33.8, LOD ? 1.8 : 1.5, null);
  if (!SIL) g += dot(59.8, 35, LOD ? 0.9 : 0.65, WH);
  s += `<g transform="translate(0 -6) rotate(-20 60 40) matrix(.8 0 0 .8 14.4 6.92)">${g}</g>`; // (drawn at 0.8 about the face)
  return s;
}

// Andean Cock-of-the-rock (male), bowing on a mossy branch at the lek: brilliant orange-red, a huge disc-like crest
// running from the nape right out over the bill (hiding it), a pale orange eye, black wings and tail, broad pale grey
// tertials, yellow-orange feet.
function cockOfTheRock() {
  const OR = '#f0611c', BK = '#211c1d', GY = '#bfc2c4';
  let s = '';
  // the black tail, angled down behind the branch, its tip just showing below it
  s += cut([[31, 68], [26.6, 77.6], [24.2, 88.6], [27, 92.2, 1], [30.2, 88.4], [34.8, 79.4], [38.6, 72.6]], BK, { id: 't' }) + inside('t', LOD ? '' : line('M31 76l-4 11M34 77l-3.6 9', '#3c3536', 0.7)) + rim('t', BK);
  if (!SIL && PROP) s += bough([[3, 90.6], [24, 87.6], [48, 84.8], [72, 82.2], [96, 78.8]], LOD ? 6.4 : 5.8, 3.2, '#6e5442', { id: 'br', moss: LOD ? 3 : 2.6, from: 0.04, to: 0.9 });
  // the bill: only its yellowish tip peeks out from under the front of the crest
  // (a little longer than it was, with a dark brown edge, so the pale tip still shows against the orange at phone size)
  s += cut([[82.4, 54.8], [88.6, 54.2], [96.4, 57.6, 1], [90, 60.8], [83.4, 61]], '#f2d266', { sh: 0, j: 0.1, id: 'bi' }) + (SIL ? '' : `<use href="#${CU}bi" fill="none" stroke="#7a4a16" stroke-width="${LOD ? 1.2 : 0.9}" stroke-linejoin="round"/>`) + line('M85 57.8L94.6 57.6', '#9a6a1e', 0.7, 0.9);
  // body, head and crest in one piece, the bird bowing forward: the crest a tall rounded half-disc from the nape right
  // out over the bill, sweeping down and forward to a soft point above the bill tip, its underside running smoothly back
  // into the throat
  const body = [[26.6, 66], [29.6, 57.4], [37, 51.6], [43.6, 48.4], [49, 44.8], [53.4, 41], [56.6, 37.6], [59.4, 34.8], [64.4, 30.8], [71, 29.4], [79.4, 31.6], [85.4, 36.4], [89.2, 42], [91, 47.4], [91.2, 52.4], [89.6, 55.8], [86.4, 57.6], [82.2, 58.8], [78.6, 61.2], [73, 65.4], [67.6, 71.2], [60.6, 77], [52.4, 80.6], [43, 80.6], [34.6, 77], [28.6, 72]];
  // (unfound, the crest is drawn about a tenth taller, so the dome still reads in a small ink silhouette)
  if (SIL) for (const p of body) { const w = Math.max(0, Math.min(1, (p[0] - 55) / 10)); if (p[1] < 58) p[1] -= w * 0.1 * (58 - p[1]); }
  let m = '';
  m += line('M55 50.6Q66.6 50.4 74.4 53Q80.6 55.6 87.4 56.8', shade(OR, -0.28), LOD ? 1.5 : 1, 0.85); // the lower edge of the crest
  if (!LOD) m += line('M61 36Q71 36 80.4 42.6M58.4 41.6Q70 42 83.4 49M57 46.6Q69 47 84.4 53.4', shade(OR, 0.25), 0.8, 0.8) + line('M66 66q1 5 -2.4 9.4M59.6 71q0 4 -3 7', shade(OR, -0.18), 0.8, 0.8);
  s += cut(body, OR, { id: 'b' }) + inside('b', m) + rim('b', OR);
  // the folded wing: black, its front edge orange (the lesser coverts), broad pale grey tertials lying over the rump
  const wing = [[61, 62.4], [54, 55.8], [44, 54.4], [34.6, 57.6], [28.4, 63.6], [25.6, 72.2, 1], [32, 73.6], [42.6, 71.6], [54, 68.4]];
  let wm = flat([[60.4, 61.6], [54, 55.6], [46, 54.6], [48.6, 58.6], [54, 61], [58.4, 64.6]], OR);
  wm += flat([[45.4, 55.2], [38, 56], [31.8, 59.6], [28.2, 64.4], [28.6, 68.8], [33.6, 67.8], [39.2, 64.8], [44, 61], [47, 57.6]], GY);
  wm += line(LOD ? 'M42 58.4q-7 1 -12 7' : 'M43.4 57.6q-7 .8 -12 6.4M44.4 60.6q-5.6 1 -10.4 5.6M40.4 63.8q-3.6 1.4 -7 3.6', '#8e9295', LOD ? 1.1 : 0.8) + (LOD ? '' : line('M33 72l-5 .6M39.4 71l-6 1.6M46 69.4l-6.4 1.8', '#3c3536', 0.7));
  s += cut(wing, BK, { id: 'w' }) + inside('w', wm) + rim('w', BK);
  s += limb('M50 80.2l1 4M56.4 79.2l1 3.8', '#f2a62a', LOD ? 2.4 : 1.8) + limb('M51 84.2l3.6 -.4M51 84.2l-2.6 .8M57.4 83l3.4 -.6M57.4 83l-2.4 1', '#f2a62a', LOD ? 1.6 : 1.1);
  // the pale eye set in the crest, ringed darker so it reads against the orange even small
  if (!SIL) s += dot(77, 51.8, LOD ? 4.4 : 4, shade(OR, -0.6));
  s += eye(77, 51.8, LOD ? 3.4 : 3, '#f6e3a2', 0.42);
  return s;
}

// Giant Antpitta, standing upright on the forest floor with a worm: big, round and nearly tailless on long pale legs,
// a grey-olive crown and nape, an olive-brown back and wings, the face and underparts deep rufous-chestnut finely
// barred with black, a big dark eye and a heavy bill.
function giantAntpitta() {
  const RU = '#b2582c', GY = '#8c8b7c', OL = '#6f6040', BAR = '#2e1d14', LEG = '#bdb3ab';
  let s = '';
  if (!SIL && PROP) {
    s += pool(5, 95, 88.4, 99.6, '#5c4231', { rimC: '#8b6a4c', seed: 6 });
    s += line('M14 95q6 -2 11 0M62 96q7 -2 13 .4M40 98h8', '#7b5c43', 1, 0.8);
    // a curl of young fern and some moss at the edge of the trail
    s += cut([[8, 92], [10.4, 88.4], [16, 87.6], [20, 89.6], [18, 92.6], [12, 93.4]], '#6e9a40', { sh: 0 }) + cut([[80, 92.6], [83, 89.2], [89.6, 88.6], [93, 91.4], [88, 93.6]], '#6e9a40', { sh: 0 });
    s += line('M86 90q1 -9 -2 -14q-3 -4 -6 -1.6q-2 2 .4 3.6q2 1 2.6 -1', '#4f7a2e', LOD ? 1.8 : 1.3);
    if (!LOD) s += line('M85.6 84.6l3 -1.6M85.4 81.6l2.8 -1.8M84.6 87.6l3.2 -1', '#6e9a40', 1.1);
  }
  // long pale legs, a step apart
  s += limb('M42.4 73L40 91.4M56.4 73L58.4 91.2', LEG, LOD ? 3.4 : 2.6);
  s += limb('M40 91.4l6 .6M40 91.4l-4.4 .8M58.4 91.2l6.2 .2M58.4 91.2l-4.4 1', LEG, LOD ? 1.9 : 1.4);
  // the bird itself is drawn a size up, wider than tall, so it fills its frame as the biggest, roundest antpitta
  let g = cut([[30, 62], [22.6, 66.4], [21.4, 69.6, 1], [26.6, 69], [32.6, 67]], OL, { sh: 0 }); // the stub of a tail
  const body = [[48, 20.6], [56, 21.4], [61.6, 25.6], [64.4, 30.4, 1], [64.8, 35.4], [67, 41], [69.6, 49], [69.2, 58.6], [65.4, 67.6], [58, 74.4], [48, 76.6], [38, 74.2], [30.4, 67.4], [26, 58], [25.6, 47], [27.8, 37.4], [32.6, 28.6], [39.8, 22.6]];
  let m = '';
  m += flat([[20, 34], [32, 34.4], [40, 31.6], [47, 32], [44, 46], [34, 62], [20, 62]], OL); // the olive-brown back, below the nape
  m += flat([[24, 20], [48, 18], [60, 21.6], [64.4, 27.4], [58, 25.8], [51.6, 26], [45.6, 29.6], [40, 33.2], [32, 36.4], [22, 38.4]], GY); // grey-olive crown and nape
  // fine black barring on the rufous face and underparts (bolder and fewer when small)
  const rows = LOD ? [40, 47, 54, 61, 68] : [37.4, 41, 44.6, 48.2, 51.8, 55.4, 59, 62.6, 66.2, 69.8];
  for (const y of rows) m += line(`M${f(46 - (y - 37) * 0.2)} ${f(y)}q3 -1.2 6 0t6 0t6 0t6 0`, BAR, LOD ? 1.1 : 0.62, LOD ? 0.6 : 0.65);
  if (!LOD) for (const y of [32, 35]) m += line(`M54 ${y}q2.4 -1 5 0`, BAR, 0.5, 0.45);
  m += flat([[56, 28.6], [63, 29.6], [64.2, 33.6], [58, 33.6]], shade(RU, 0.18), 0.8); // paler lores
  g += cut(body, RU, { id: 'b' }) + inside('b', m) + rim('b', RU);
  // olive-brown wing over the back and flank
  g += cut([[45.4, 34.4], [37.6, 36.4], [31, 44.6], [28.6, 55], [30, 64.6], [36, 70.4, 1], [39.6, 62], [44, 52.6], [47.8, 43]], OL, { id: 'w' }) + inside('w', LOD ? '' : line('M42 44q-5 7 -7 18M45 46q-4 6 -5.6 13', '#5b4e33', 0.8)) + rim('w', OL);
  // the heavy bill
  g += cut([[62, 27.8], [67.4, 28.4], [72, 30.8], [74.6, 33.4, 1], [70.2, 34.2], [63.6, 35.4]], '#2f2a28', { sh: 0, id: 'bi' }) + inside('bi', flat([[63, 33.2], [70.4, 33], [74.6, 33.6], [69.6, 35.6], [63, 36]], '#6b625c'));
  g += eye(56, 30.6, LOD ? 2.5 : 2.2, null);
  // the worm, dangling from the bill (left out of the silhouette: in ink it hooked off the bill like a teapot's spout)
  const wd = 'M73.4 34.4Q75.6 38 73.6 41.6T74.6 48.6Q75.4 51.4 73 52.6';
  if (!SIL) g += limb(wd, '#8e4a4a', LOD ? 3 : 2.4) + line(wd, '#d88a84', LOD ? 1.8 : 1.5);
  if (!LOD) g += line('M73.4 38.4l1.6 .4M74.2 44l1.6 .2M74.4 49l1.6 0', '#9b5552', 0.55);
  return s + `<g transform="matrix(1.16 0 0 1.1 -7.7 -7.8)">${g}</g>`;
}

// Jocotoco Antpitta, striding through the bamboo: plump, upright and stub-tailed on long blue-grey legs, a black crown
// and face with a big white fan of feathers from the lores out below the eye, a white throat, pale grey underparts,
// an olive-brown back, a chestnut wing panel, a dark red eye.
function jocotoco() {
  const BK = '#221f20', WH = '#fbfaf6', GY = '#c5c8c3', OL = '#6f6447', CH = '#a75a2c', LEG = '#8396ad';
  let s = '';
  if (!SIL && PROP) { // the bamboo (Chusquea) behind: two slender jointed canes arching over, with sprays of narrow leaves
    for (const [x0, x1, x2, y2, w] of [[12, 8, 40, 6, LOD ? 2.6 : 2], [90, 96, 80, 26, LOD ? 2.4 : 1.8]]) {
      const B = t => [(1 - t) ** 2 * x0 + 2 * t * (1 - t) * x1 + t * t * x2, (1 - t) ** 2 * 96 + 2 * t * (1 - t) * 44 + t * t * y2];
      s += line(`M${x0} 96Q${x1} 44 ${x2} ${y2}`, '#9a9a46', w + 0.8) + line(`M${x0} 96Q${x1} 44 ${x2} ${y2}`, '#c9c46a', w);
      for (let t = 0.16; t < 0.96; t += 0.2) {
        const [x, y] = B(t); s += line(`M${f(x - w * 0.9)} ${f(y)}h${f(w * 1.8)}`, '#7d7a34', LOD ? 1.2 : 0.8);
        for (const [k, dy, l] of [[-1, 0, 13], [1, 1.4, 12], [1, -1.8, 10]]) s += cut([[x, y], [x + k * l * 0.4, y + dy - 1], [x + k * l, y + dy + 4, 1], [x + k * l * 0.45, y + dy + 1.4]], dy > 0 ? '#7fa04a' : '#9ab858', { sh: 0, j: 0.15 });
      }
    }
    s += pool(6, 94, 89, 99.6, '#6a5238', { rimC: '#9a7c58', seed: 8 });
    for (const [x, y, r] of [[22, 94, -20], [70, 95.4, 15], [50, 97.6, -6]]) s += ell(x, y, 5, 1.4, '#c9a45c', r);
  }
  s += cut([[30.8, 60], [25, 63.4], [24.2, 66.4, 1], [28.8, 66], [33, 64]], OL, { sh: 0 });
  // long blue-grey legs, mid-stride
  s += limb('M42.4 70L37.4 80L32.6 91.4M53 70.4L56.6 80.6L62.4 91.8', LEG, LOD ? 3 : 2.2);
  s += limb('M32.6 91.4l5.4 .4M32.6 91.4l-4 1M62.4 91.8l5.6 0M62.4 91.8l-4.2 .9', LEG, LOD ? 1.8 : 1.3);
  // (a little slimmer than the Giant: drawn 0.93 wide about x 47)
  const body = [[47, 19.4], [54.4, 20], [60, 23.4], [62.8, 27.6, 1], [64.4, 31.6], [65.4, 37.6], [66.4, 46], [65, 55.6], [60.6, 64], [53.6, 70.6], [45, 72], [36.6, 68.6], [30.4, 61.6], [28.2, 51.6], [29.6, 41.4], [33.4, 32.2], [38.6, 24.6]].map(([x, y, c]) => [47 + (x - 47) * 0.93, y, c]);
  let m = flat([[40, 60], [46, 52], [56, 46], [68, 44], [68, 80], [36, 80]], shade(GY, 0.4)); // the belly, whitish
  m += flat([[30, 46], [34, 52], [40, 60], [36, 72], [26, 72]], '#8f8a6a', 0.7); // an olive-brown wash on the flank
  // black crown and face, running on below the white puff as a black band before the white throat
  m += flat([[20, 14], [50, 16], [62, 22], [64, 29.4], [66.4, 40.6], [62.6, 42], [58.6, 43.6], [53, 45], [46.4, 45.6], [40, 43.6], [33, 49], [20, 49]], BK);
  m += flat([[66.6, 41], [67, 44], [66.8, 49], [61.6, 50.4], [55.6, 49], [51.4, 46.4], [55.6, 45.4], [59.6, 44], [63, 42.4]], WH); // white throat
  s += cut(body, GY, { id: 'b' }) + inside('b', m) + rim('b', GY);
  // olive-brown back and wing, a chestnut panel of flight feathers and a black band across the coverts
  const wing = [[46.6, 34.4], [38, 36.6], [31.6, 44.6], [29.4, 54.6], [31, 63.4], [36.4, 68.6, 1], [40, 60.4], [44.4, 51], [48.6, 41.4]];
  s += cut(wing, OL, { id: 'w' }) + inside('w', flat([[30, 52], [40, 49], [45.4, 50.6], [40.4, 60.6], [36.4, 68], [29, 62]], CH) + line('M32.4 49.4q6 -2.4 12.2 -1.6', BK, LOD ? 1.8 : 1.2) + (LOD ? '' : line('M42 53q-3 5 -5 11M44 52.6q-2.6 5 -4.6 9.4', '#7d4120', 0.7))) + rim('w', CH);
  // the white puff of feathers on the face: a soft cushion from the lores by the bill, under the eye and back along the
  // cheek, black face all round it; it bulges a little proud of the face in two rounded lobes under the bill, so it
  // shows in the outline too (cut as a separate piece)
  const puff = [[62.2, 31.4], [64.4, 31.6], [65.8, 32.8], [65.6, 34.6], [64.8, 35.6], [65.6, 37], [65, 38.8], [62.6, 40.2], [58, 41], [53, 40.8], [48.4, 39.4], [45.2, 37.4], [44.4, 35.4], [46, 33.8], [49.6, 33.4], [53.4, 33], [57, 32.8], [60, 32.2]];
  s += cut(puff, WH, { id: 'f', sh: 1, j: 0.15 }) + inside('f', LOD ? '' : line('M62.6 35Q56 37.4 48.6 36.2M62 38.2Q56.4 39.6 51.4 38.8', '#e2dfd6', 0.6)) + rim('f', WH);
  s += cut([[62, 26.4], [66.6, 27.4], [70.6, 30.2, 1], [66.4, 31.4], [62.6, 31.4]], '#2a2626', { sh: 0 });
  s += eye(55.2, 28.6, LOD ? 2.3 : 2.05, '#7a1f1c', 0.62);
  return s;
}

// Sword-billed Hummingbird (male), hovering under a hanging pink passionflower with its bill right up the flower's long
// tube: bronze-green, a coppery head, a dark green throat, a small white spot behind the eye, a forked tail, and a
// slightly upturned bill longer than its body without the tail (about as long as the whole bird).
function swordbill() {
  const GR = '#5a8a3a', HD = '#866a34', TH = '#2c5638', BL = '#1e1a19';
  // (K scales the bird about (48, 72); at 1 the bill, face to tip, is about as long as the bird, face to tail tip)
  const K = 1, OX = 48, OY = 72, S = (x, y) => [OX + (x - OX) * K, OY + (y - OY) * K], sp = pts => pts.map(([x, y, c]) => [...S(x, y), c]);
  const G = m => (m ? `<g transform="matrix(${K} 0 0 ${K} ${f(OX - OX * K)} ${f(OY - OY * K)})">${m}</g>` : '');
  const [TX, TY] = [84, 23], FD = TY - 20; // the bill tip, up inside the flower (FD: how far the flower hangs below 20)
  let s = '';
  if (!SIL) { // the vine across the top and the flower's long green tube hanging from it
    s += line('M22 5.4Q46 .4 66 5.4T99 3.6', '#4f7a2e', LOD ? 2.2 : 1.6);
    s += cut([[38, 4], [34, .2], [28, 1.6], [26.6, 7], [30.6, 10], [35.6, 8.2]], '#5f8f3a', { sh: 0 }) + line('M38 4l-8 3', '#3f6a24', 0.7);
    s += line('M93 5.4q3 4 0 7q-3 3 0 5', '#4f7a2e', 0.9);
    s += cut([[82.4, 5.6], [85.8, 5.4], [86.2, 9], [85.8, 15], [85.6, 19.6 + FD], [82.6, 19.8 + FD], [82.6, 15], [82.2, 9]], '#89a84e', { id: 'tb', sh: 0 }) + inside('tb', line(`M84.2 7.6v${f(11 + FD)}`, '#a7c46a', 0.8));
  }
  s += whirr(...S(47.4, 68.4), (LOD ? 25 : 24) * K, -150, '#4f4a52'); // the far wing, a whirr above the back
  // the forked tail
  s += cut(sp([[42.4, 75], [36, 83.4], [31.8, 93.4, 1], [36.6, 87.8], [38.6, 95.6, 1], [41, 86.4], [46, 78.6]]), '#3b4a2c', { id: 't', sh: 0 }) + inside('t', LOD ? '' : G(line('M39 82l-4 8M41.6 83.4l-1.6 8', '#56653f', 1)));
  const body = [[56.4, 56], [59.2, 58.6], [59.8, 61.8], [58.6, 64.6], [55.6, 68.6], [51.6, 75.4], [47.4, 79.8], [42.8, 81], [40.8, 77.4], [41.6, 71], [44.6, 64.6], [48, 59.8], [52, 56.4]];
  let m = flat([[47, 56], [53.4, 54], [60, 56.4], [60.4, 61], [56, 61.4], [51.8, 63.4], [47.6, 64]], HD); // the coppery head
  m += flat([[59.6, 61.2], [58.4, 65.6], [55.4, 70.4], [52.4, 70.4], [54.6, 66], [56.4, 62.6]], TH); // dark green throat
  if (!LOD) m += line('M54.4 66.6q-3 5 -7.4 9.4M51.4 66q-2.4 4 -5.6 7', '#7aa858', 1, 0.8);
  s += cut(sp(body), GR, { id: 'b' }) + inside('b', G(m)) + rim('b', GR);
  s += whirr(...S(48.8, 68.6), (LOD ? 26 : 25) * K, -122, '#4f4a52'); // the near wing
  // the bill: a thin rapier from the face right up into the flower, longer than the body, nearly straight with a faint upturn
  const [BX, BY] = S(59.4, 59.6), dx = TX - BX, dy = TY - BY, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
  const up = [], dn = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8, bow = 1 * 4 * t * (1 - t), w = (LOD ? 1.1 : 0.8) * (1 - t * 0.6), cx = BX + dx * t + nx * bow, cy = BY + dy * t + ny * bow;
    up.push([cx - nx * w, cy - ny * w]); dn.unshift([cx + nx * w, cy + ny * w]);
  }
  up[8] = [TX + ux * 0.4, TY + uy * 0.4, 1]; dn.shift();
  s += cut([...up, ...dn], BL, { sh: 0, j: 0 });
  s += eye(...S(56, 59), LOD ? 1.45 : 1.15, null);
  if (!SIL) s += dot(...S(52.8, 60), LOD ? 0.8 : 0.6, '#fbfaf5');
  if (!SIL) { // the pink flower, hanging, seen from below and to the side: a star of ten pointed petals spread round the
    // mouth of the tube, a ring of purple-and-white filaments, the bill tip inside
    const P = [], FX = 84, FY = 20.6 + FD;
    for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, r = i % 2 ? 0.55 : 1; P.push([FX + Math.cos(a) * 14 * r, FY + Math.sin(a) * 5.8 * r, i % 2 ? 0 : 1]); }
    s += cut(P, '#ec7aa6', { id: 'fl' }) + inside('fl', flat(P.map(([x, y, c]) => [x, y + 3, c]), '#cf5687', 0.9) + line(`M${FX} ${FY}l-12 -.4M${FX} ${FY}l12 .4M${FX} ${FY}l-6.4 -3.6M${FX} ${FY}l6.4 3.6M${FX} ${FY}l6 -4M${FX} ${FY}l-6 4`, '#f9bfd4', LOD ? 1 : 0.6)) + rim('fl', '#ec7aa6');
    s += ell(FX, FY, 5.6, 2.2, '#8d3f8e') + ell(FX, FY, 4, 1.5, '#f4eef6') + ell(FX, FY + 0.2, 2.2, 0.85, '#6a2a62');
    s += line(`M${f(TX - ux * 3.2)} ${f(TY - uy * 3.2)}L${f(TX)} ${f(TY)}`, BL, LOD ? 1 : 0.7); // the tip, in the mouth of the flower
  }
  return s;
}

// Plate-billed Mountain-Toucan, on a branch in a fruiting tree with a palm fruit in its bill: a black cap, powder
// blue-grey throat and underparts, an olive-brown back and wings, a yellow rump, chestnut thighs, a yellow flank patch,
// red under the tail, a long black tail; bare yellow skin before the eye and blue above it; a black bill, dark red at
// the base, with a raised ivory-yellow plate on the side of the upper mandible.
function mountainToucan() {
  const BG = '#a9bccd', OL = '#6c5c37', BK = '#1f1c1d', RD = '#8e1f26', YE = '#f2d13e';
  let s = '';
  // the long dark tail hanging below the branch, chestnut-tipped
  s += cut([[34.4, 68], [27.6, 80], [22.6, 92.6], [24.8, 96.8, 1], [29.4, 94.4], [36, 82], [41.4, 71]], '#2b2a2b', { id: 't' }) + inside('t', flat([[20, 92], [26, 90.4], [31.4, 92.2], [26, 99]], '#7a3e1c')) + rim('t', '#2b2a2b');
  if (!SIL && PROP) s += bough([[3, 80], [26, 78.4], [52, 77.2], [76, 75.4], [95, 73.2]], LOD ? 5.4 : 4.8, 2.8, '#6b5444', { id: 'br', moss: LOD ? 2.2 : 1.8, from: 0.5, to: 0.95 });
  // body and head in one piece
  const body = [[46, 22.6], [52.6, 20.6], [58.4, 22], [61.4, 26.4, 1], [61.8, 31.6], [61.4, 37], [62.6, 44], [62.4, 53], [59, 63], [53, 70.6], [45.4, 74.2], [38.8, 73.2], [34.4, 68], [33.2, 58], [35.2, 46], [38.6, 35.4], [42, 27.4]];
  let m = flat([[30, 20], [50, 17], [60, 20], [62.6, 26.6], [58, 26.4], [53.6, 28], [49.4, 31.4], [45.4, 35.6], [40.4, 38.6], [30, 41]], BK); // the black cap, down the nape
  m += flat([[56.6, 30.2], [61.6, 30.6], [62, 36], [57.6, 35.4], [55, 32.8]], YE); // yellow bare skin before and below the eye
  m += flat([[50.4, 28], [54.8, 26.6], [59, 27.4], [57.4, 29.4], [53.4, 30.6], [50.6, 31.6]], '#4ea4d6'); // blue skin above and behind the eye
  m += flat([[53.6, 31.4], [56, 30], [55.2, 33], [52.6, 33.6]], '#7fbf7e', 0.9); // green where they meet behind the eye
  m += flat([[44, 68], [48, 66], [53.6, 67.6], [52, 72], [45, 75]], '#8a4a26'); // chestnut thighs
  m += flat([[39, 72.6], [44, 72], [46.6, 75], [40, 76]], '#cf2a2f'); // red under the tail
  s += cut(body, BG, { id: 'b' }) + inside('b', m) + rim('b', BG);
  // the olive-brown back and wing in one piece (its top edge is the back's outline, under the black nape), with the
  // yellow rump showing above the tail and a yellow patch on the flank below it
  s += flat([[33.8, 62.8], [37.6, 64.2], [37.2, 68.8], [33.8, 68.4]], YE); // the yellow rump
  const wing = [[50.6, 36.4], [45.6, 36.2], [40.4, 38.4], [36.6, 42.6], [34.6, 48.6], [33.2, 56.4], [33.6, 64.6, 1], [40.6, 61], [46, 54], [50.4, 45]];
  s += cut(wing, OL, { id: 'w' }) + inside('w', LOD ? '' : line('M47 44q-5 6 -8 15M49 47q-4 5 -6 10', '#594b2c', 0.8)) + rim('w', OL);
  s += flat([[43.2, 60.4], [48.6, 56.4], [52.6, 57.4], [50.6, 61.4], [45, 63.4]], YE); // the yellow flank patch
  s += limb('M48.6 72.6l.6 3.6M53.4 70.8l1 4.2', '#8fa3b5', LOD ? 2.4 : 1.8) + limb('M49.2 76.2l3 .3M49.2 76.2l-2.6 .6M54.4 75l3 -.2M54.4 75l-2.4 .8', '#8fa3b5', LOD ? 1.5 : 1.1);
  // the bill: deep, slightly curved, black, dark red at the base, a raised ivory-yellow plate on the upper mandible
  const bill = [[60.4, 24.4], [68, 23], [78, 24], [87.6, 27.4], [94.4, 32.4], [96.2, 36.8, 1], [91, 35.4], [80, 35.6], [70.4, 37], [61.4, 37.2]];
  let bm = flat([[58, 21], [64, 21.6], [65.4, 30], [64.8, 38.6], [58, 39]], RD); // dark red base
  bm += flat([[61, 31.4], [74, 31.4], [74, 34], [70, 38.6], [61, 38.6]], RD); // and the base half of the lower mandible
  bm += flat([[64.8, 25.6], [72.4, 24.4], [74.2, 25.4], [73.6, 29.2], [66, 30.2], [64.6, 29]], '#f1e08a'); // the raised plate
  bm += line(LOD ? 'M61.4 31.6Q76 31 94.6 34.4' : 'M61.4 31.8Q76 31 94.6 34.4', '#463c3a', LOD ? 1 : 0.7);
  s += cut(bill, BK, { id: 'bi' }) + inside('bi', bm) + rim('bi', BK);
  if (!SIL) s += `<path d="M64.8 25.6L72.4 24.4L74.2 25.4L73.6 29.2L66 30.2L64.6 29Z" fill="none" stroke="#a8954a" stroke-width="${sw()}" stroke-linejoin="round"/>`;
  if (!SIL) s += dot(97, 37.4, LOD ? 2.6 : 2.2, '#3b2348') + (LOD ? '' : dot(96.2, 36.6, 0.7, '#9b84b0'));
  s += eye(56.4, 30.4, LOD ? 1.9 : 1.6, '#7a2a1e', 0.6);
  return s;
}

// ── New Zealand Sanctuary Island: the birds of the predator-free islands ──
/** a fern frond arching from (x0, y0) to (x1, y1) through (cx, cy), a row of narrow leaflets down each side, longest in
 *  the middle (found only) */
function frond(x0, y0, cx, cy, x1, y1, len, col, w = 0.9) {
  if (SIL) return '';
  const B = t => [(1 - t) ** 2 * x0 + 2 * t * (1 - t) * cx + t * t * x1, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * cy + t * t * y1];
  let d = '';
  for (let t = 0.18; t < 0.97; t += 0.075) {
    const [x, y] = B(t), [xa, ya] = B(t + 0.02), L = Math.hypot(xa - x, ya - y) || 1, ux = (xa - x) / L, uy = (ya - y) / L, l = len * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.95)) + 0.8;
    d += `M${f(x)} ${f(y)}l${f((-uy + ux * 0.7) * l)} ${f((ux + uy * 0.7) * l)}M${f(x)} ${f(y)}l${f((uy + ux * 0.7) * l)} ${f((-ux + uy * 0.7) * l)}`;
  }
  return line(`M${x0} ${y0}Q${cx} ${cy} ${x1} ${y1}`, shade(col, -0.2), w + 0.3) + line(d, col, LOD ? 1.9 : 1.5);
}
/** rows of small dark arcs (feather edges / bars) inside a region, for a barred or scalloped plumage */
function scallops(x0, x1, y0, y1, dx, dy, col, w, lean = 0, cup = 1) {
  let d = '';
  for (let y = y0, r = 0; y <= y1; y += dy, r++) for (let x = x0 + (r % 2) * dx * 0.5; x <= x1; x += dx) d += `M${f(x - dx * 0.32 + lean * (y - y0))} ${f(y)}q${f(dx * 0.32)} ${f(dy * 0.36 * cup)} ${f(dx * 0.64)} 0`;
  return line(d, col, w);
}

/** fine broken barring for a mottled plumage: short wavy dark bars on a jittered grid, each with a paler fleck under it
 *  (seeded, so the same every time); `lop` sets the flecks' opacity */
function mottle(seed, x0, x1, y0, y1, dx, dy, dark, light, w, lop = 0) {
  const R = rngFrom(seed);
  let d = '', l = '';
  for (let y = y0, r = 0; y <= y1; y += dy, r++) for (let x = x0 + (r % 2) * dx * 0.5; x <= x1; x += dx) {
    const px = x + (R() - 0.5) * dx * 0.5, py = y + (R() - 0.5) * dy * 0.4, len = dx * (0.45 + R() * 0.4), bow = (R() - 0.3) * 1.2;
    d += `M${f(px)} ${f(py)}q${f(len * 0.5)} ${f(bow)} ${f(len)} ${f(R() - 0.5)}`;
    if (light && R() < 0.7) l += `M${f(px + len * 0.2)} ${f(py + dy * 0.34)}l${f(len * 0.55)} ${f((R() - 0.5) * 0.6)}`;
  }
  return line(d, dark, w) + (l ? line(l, light, w * 0.85, lop) : '');
}
/** rows of small feather-edge arcs like scallops(), but each nudged, sized and bowed a little at random (seeded) */
function jscallops(seed, x0, x1, y0, y1, dx, dy, col, w, cup = 1) {
  const R = rngFrom(seed);
  let d = '';
  for (let y = y0, r = 0; y <= y1; y += dy, r++) for (let x = x0 + (r % 2) * dx * 0.5; x <= x1; x += dx) {
    const px = x + (R() - 0.5) * dx * 0.3, py = y + (R() - 0.5) * dy * 0.3, k = 0.85 + R() * 0.3;
    d += `M${f(px - dx * 0.34 * k)} ${f(py)}q${f(dx * 0.34 * k)} ${f(dy * 0.4 * cup * k)} ${f(dx * 0.68 * k)} ${f((R() - 0.5) * 0.5)}`;
  }
  return line(d, col, w);
}

// Kākāpō, walking out of the ferns along a forest-floor track at night: a heavy, squat, flightless parrot hunched well
// forward, moss-green above finely vermiculated dark olive with faint yellow flecks, yellowish-green below, a big round
// head pushed out in front with an owl-like disc of fine pale bristly feathers round the face and whiskers at the bill,
// a big pale grey bill, short legs and big grey feet, a worn tail dragging low on the ground. A ripe rimu fruit (a red cup, a black seed) lies on the track.
function kakapo() {
  const GR = '#78993c', DK = '#5d7f2c', WG = '#6e9036', BE = '#b7c25c', DISC = '#b5b26a', BILL = '#cfcbc1', FOOT = '#8c8781', BAR = shade(GR, -0.3), YE = '#e8dc78';
  const bw = LOD ? 0.8 : 0.5, bx = LOD ? 6.4 : 4.4, by = LOD ? 5 : 3.4; // soft, sparse vermiculation
  let s = '';
  if (!SIL && PROP) {
    s += frond(16, 92, 4, 62, 14, 40, 5.4, '#4f7a2e') + frond(24, 92, 20, 66, 34, 50, 4.4, '#5f8a3a');
    s += pool(4, 96, 87.6, 99.6, '#5a4632', { rimC: '#86704f', seed: 9 });
    for (const [x, y, r, c] of [[12, 93.6, -14, '#9a6a3a'], [34, 96.4, 10, '#b98a4a'], [70, 95.8, -8, '#8a5a32'], [88, 92.6, 16, '#a8743e'], [58, 98, 4, '#c49a5a']]) s += ell(x, y, LOD ? 4 : 3.4, LOD ? 1.4 : 1.1, c, r);
    s += dot(91.6, 95, LOD ? 1.9 : 1.6, '#d43a2a') + dot(92.8, 93.4, LOD ? 1.3 : 1.1, '#2a1e1a'); // a fallen rimu fruit
  }
  /** a few short pale yellow shaft flecks, scattered thinly (seeded) */
  const flecks = (seed, x0, x1, y0, y1, n, op) => {
    if (LOD) return '';
    const R = rngFrom(seed);
    let d = '';
    for (let i = 0; i < n; i++) { const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0), l = 0.9 + R() * 0.9; d += `M${f(x)} ${f(y)}l${f(l)} ${f(-l * 0.28 + (R() - 0.5) * 0.4)}`; }
    return line(d, YE, 0.55, op);
  };
  // the tail: short, broad and worn, dragged low along the ground behind
  const tail = [[22, 70], [13, 76], [6.4, 82.6], [2, 89], [3, 92.4, 1], [7, 90.6], [8, 94, 1], [13, 90.6], [21, 86], [30, 80]];
  s += cut(tail, DK, { id: 't' }) + inside('t', `<g opacity=".55">${mottle('kk-t', 0, 30, 70, 94, bx, by, BAR, 0, bw)}</g>` + (LOD ? '' : line('M20 75.6L7 88.4M24 77.6L11 90.6', shade(DK, -0.25), 0.55, 0.6))) + rim('t', DK);
  // short thick legs and big grey feet, two toes forward and one back on each, mid-stride
  const lw = LOD ? 3.6 : 3.1;
  s += limb('M47.4 83L45.6 89.8', FOOT, lw + 0.6) + limb('M57 79L60.6 87.4', FOOT, lw + 1.2);
  s += limb('M45.6 89.8l7.6 .4M45.6 89.8l6 3M45.6 89.8l-6 1.4M60.6 87.4l7.8 0M60.6 87.4l6.4 3M60.6 87.4l-5.4 1.8', FOOT, LOD ? 2.8 : 2.4);
  s += line('M53.2 90.2l1.1 .7M51.6 92.8l1 .9M39.6 91.2l-1 .7M68.4 87.4l1.1 .7M67 90.4l1 .9M55.2 89.2l-1 .7', '#3a3430', 1);
  // the body and the big round head in one piece, tipped well forward as it walks: a broad dome of a back, the head
  // pushed out in front, the belly slung low to the ground
  const body = [[46, 29.2], [52, 28.6], [57.4, 28], [61.4, 23.4], [68.4, 21.2], [76.4, 22.2], [82.4, 27], [85, 34.6], [82.6, 42.4], [79.6, 47.4], [78.2, 53.2], [75.8, 59.8], [71.4, 67.4], [64, 74.6], [55, 79.8], [45, 83.4], [35.4, 84.6], [25.6, 83.2], [17, 78.6], [11.4, 70.4], [10.8, 60], [14, 50.4], [18.8, 42.6], [25.4, 36.6], [32.4, 32.4], [39.4, 29.8]];
  let m = flat([[80.6, 46], [78.4, 56], [74.4, 64.4], [66.4, 73], [56, 80], [47, 83.6], [53, 75], [60.6, 65], [67.6, 55], [73, 47]], BE); // the yellowish-green front
  m += LOD ? line('M64 64q4 1.4 7 -.4M56 73q4 1.4 7 -1', '#8f9a3e', 1.1) : line('M71 57q3 1 5.6 -.4M67.4 63q4 1 6.8 -.6M62.6 69q4 1 6.4 -1M57 74.4q4 1 6 -1.2M50.6 79q4 1 5.6 -1.2', '#909c40', 0.5, 0.8);
  m += flat([[50, 26], [64, 20], [74, 21], [66, 26.4], [60, 30], [52, 32.4], [42, 33.4], [32, 36.6]], DK, 0.45); // a darker crown and nape
  m += `<g opacity="${LOD ? 0.5 : 0.55}">${mottle('kk-b', 9, 68, 25, 70, bx, by, BAR, 0, bw)}</g>` + flecks('kk-yb', 24, 58, 30, 46, 14, 0.5);
  s += cut(body, GR, { id: 'b' }) + inside('b', m) + rim('b', GR);
  // the short rounded wing on its side, more closely barred than the body, its leading edge melting into the shoulder
  // and only its lower edge and the worn primary tips cut clean
  const wing = [[62.4, 40.4], [54.6, 33.8], [43.4, 31.4], [32.4, 34.4], [22.6, 41.6], [16.2, 51.4], [14.6, 62], [16.4, 70.4, 1], [26.4, 68.6], [38.4, 63.4], [50.4, 56.4], [59.4, 48.4]];
  if (!SIL) {
    const wid = CU + 'w', wd = pathD(wob(wing, 0.3));
    let wm = `<g opacity="${LOD ? 0.85 : 0.72}">${mottle('kk-w', 12, 64, 32, 71, LOD ? 5 : 3.2, LOD ? 4 : 2.5, BAR, 0, bw + 0.05)}</g>`;
    wm += flecks('kk-yw', 18, 56, 36, 64, 11, 0.6);
    wm += line('M24 67.6l-6 3M29.6 66.6l-6 3.6M35.4 64.6l-6 4.2', shade(WG, -0.3), LOD ? 1.1 : 0.6, 0.7);
    s += `<defs><path id="${wid}" d="${wd}"/><clipPath id="${wid}c"><use href="#${wid}"/></clipPath></defs>`;
    s += inside('b', (LOD ? '' : `<use href="#${wid}" fill="${SHADOW}" opacity=".1" transform="translate(.4 1)"/>`) + `<use href="#${wid}" fill="${WG}"/>` + inside('w', wm) +
      line('M16.4 70.4C20 69.8 23 69.4 26.4 68.6C31 67.4 34.4 65.6 38.4 63.4C43 60.8 46.6 59.4 50.4 56.4C54.4 53.4 57.6 51.4 59.4 48.4', shade(WG, -0.32), sw(), 0.5) +
      line('M59.4 48.4C61.4 45 62.4 43 62.4 40.4C60 37 57.6 35 54.6 33.8C51 32.2 47 31.2 43.4 31.4C39 31.6 35.6 32.6 32.4 34.4C28.6 36.6 25.6 38.6 22.6 41.6', shade(WG, -0.2), sw() * 0.7, 0.3));
  }
  // the owl-like facial disc, facing forward: fine pale bristly feathers fanned out all round the bill
  const disc = [[68, 24.8], [76, 24.4], [81.6, 28.6], [84.6, 35], [83.8, 42.4], [80.2, 48], [74, 49.4], [68.8, 46], [65.8, 39.4], [65.8, 31.4]];
  let dm = '';
  for (let a = -2.5; a <= 2.6; a += LOD ? 0.55 : 0.3) dm += `M${f(81.8 + Math.cos(a + Math.PI) * 4)} ${f(38.2 + Math.sin(a + Math.PI) * 4)}l${f(Math.cos(a + Math.PI) * 13)} ${f(Math.sin(a + Math.PI) * 13)}`;
  s += inside('b', flat(disc, DISC, 0, 0.5) + line(dm, '#8c8a4c', LOD ? 0.9 : 0.5, 0.8) + flat([[68, 28], [73.8, 26.6], [77.8, 29.6], [74, 32], [70, 34], [67.4, 32]], '#d2cc92', 0.7)) + rim('b', GR);
  s += eye(74.4, 32.4, LOD ? 2.4 : 2.1, '#3a2414', 0.7);
  // the big pale grey bill, hooked, half-buried in the bristles; fine whiskers at its base
  s += cut([[80.6, 32.8], [84.2, 32.6], [87.2, 35], [88.4, 39.8], [87.8, 45.6, 1], [85.6, 41.8], [82.4, 41.6], [80.2, 40.8]], BILL, { id: 'bi', sh: 0 }) + inside('bi', flat([[79.4, 39.2], [86.4, 39.6], [88, 42.8], [85.4, 42.2], [79.4, 42.2]], '#a9a59c') + (LOD ? '' : dot(82.8, 34.6, 0.5, '#7a766e')));
  s += cut([[80.8, 41.6], [85, 42], [84.2, 45], [81, 44.6]], '#b8b4ab', { sh: 0, j: 0.1 });
  if (!SIL) s += line('M82 36.6l7.6 -1.6M82 38.4l8.4 .6M81.8 40l7.6 3M81.4 42.4l6 4.6', '#f2ecc8', LOD ? 0.7 : 0.45, 0.9);
  return s;
}

// Takahē, grazing the lawn up by the lighthouse: a big, stocky, flightless rail, a deep indigo-blue head, neck and
// breast, an olive-green and teal back and wings, a massive red bill and frontal shield, stout red legs, a short tail
// flicked up over a white undertail. It has a beakful of grass it has just torn up.
function takahe() {
  const BL = '#33509c', IN = '#22336e', OL = '#5f7d3c', TE = '#3f7d78', RD = '#d8282e', LEG = '#d9493e', WH = '#f8f6f0';
  let s = '';
  if (!SIL && PROP) {
    s += pool(3, 97, 87.4, 99.6, '#7da24a', { rimC: '#a9c86e', seed: 10 });
    let g = '';
    for (const [x, h, l] of [[8, 7, -2], [16, 5, 1.6], [26, 8, 2], [70, 6, -1.4], [80, 7, 2.4], [94, 6, -2]]) g += `M${x} 93q${f(l * 0.4)} ${f(-h * 0.6)} ${f(l)} ${-h}M${x + 1.4} 93.4q${f(-l * 0.2)} ${f(-h * 0.5)} ${f(-l * 0.6)} ${f(-h * 0.8)}`;
    s += line(g, '#5f8a34', LOD ? 1.6 : 1.1);
  }
  // the short rounded tail, cocked up, the fluffy white undertail showing along its underside
  s += cut([[31.4, 45.4], [24.6, 41.4], [17.6, 40], [12.4, 42.2], [10.4, 47.6], [11.4, 54], [14.2, 60], [18.8, 64.8], [25, 66.2], [30.4, 62]], '#3e5a34', { id: 't' }) +
    inside('t', flat([[6, 46.4], [11, 48.6], [16, 51.6], [22, 54], [34, 54.6], [34, 72], [6, 72]], WH) + (LOD ? line('M11.4 47q6 4 16 6', '#2c4426', 0.9) : line('M14.6 44q5 1.4 12 2.8', '#33492c', 0.6) + line('M12.4 53.4q3 2.6 6.6 4M13.8 58q2.6 2 6 3', '#d9d4c8', 0.7))) + rim('t', '#3e5a34');
  // stout red legs, long toes
  const lw = LOD ? 4.6 : 4;
  s += limb('M45 76L42.6 90.4M57.4 77L59.6 90.2', LEG, lw);
  s += limb('M42.6 90.4l8 .8M42.6 90.4l5.4 2.8M42.6 90.4l-6 .8M59.6 90.2l8.4 .2M59.6 90.2l6 2.8M59.6 90.2l-5.6 1.2', LEG, LOD ? 2.4 : 2);
  // body, neck and head in one piece, the head lowered to the grass
  const body = [[17.6, 54], [25, 44.6], [36, 38.2], [50, 36.4], [61, 37.6], [68.6, 39.4], [74.4, 39.4], [79, 38.4], [83.4, 40.8], [85.8, 46.4], [85.8, 52.6], [83.6, 58], [79.4, 61.8], [75, 65.6], [70.4, 70.4], [63.4, 77.4], [53, 80.4], [41, 79.8], [30.4, 75.4], [21.6, 68.4], [16.8, 61]];
  // the olive-green back, turning teal over the shoulder and fading out into the indigo-blue of the neck (no edge)
  if (!SIL) s += `<defs><linearGradient id="${CU}bk" gradientUnits="userSpaceOnUse" x1="30" y1="0" x2="69" y2="0"><stop offset=".5" stop-color="${OL}"/><stop offset=".76" stop-color="${TE}" stop-opacity=".85"/><stop offset="1" stop-color="${TE}" stop-opacity="0"/></linearGradient></defs>`;
  let m = flat([[2, 30], [36, 34], [52, 34], [64, 37], [66, 44], [58, 52], [44, 58], [28, 64], [2, 72]], `url(#${CU}bk)`);
  if (!SIL) s += `<defs><linearGradient id="${CU}nk" gradientUnits="userSpaceOnUse" x1="61" y1="0" x2="70" y2="0"><stop offset="0" stop-color="${IN}" stop-opacity="0"/><stop offset="1" stop-color="${IN}" stop-opacity=".4"/></linearGradient></defs>`;
  m += flat([[64, 36], [72, 40], [80, 44], [80, 54], [76, 64], [68, 72], [60, 66], [62, 56]], `url(#${CU}nk)`); // the deeper indigo neck, shading in from the breast
  m += flat([[74, 38], [86, 40], [88, 56], [82, 60], [77, 58], [74.6, 50]], IN); // the dark face round the shield
  if (!LOD) m += line('M66 56q-2 6 -6 12M60 60q-2 6 -6 10M70 52q-1 6 -4 12', '#4d6cb8', 0.8, 0.8);
  m += line('M28 74q8 4 20 5', '#24346a', LOD ? 1.4 : 1, 0.7);
  s += cut(body, BL, { id: 'b' }) + inside('b', m) + rim('b', BL);
  // the folded wing: olive-green, the shoulder and coverts glossed teal-blue, darker flight feathers along the bottom
  const wing = [[62, 42.4], [50, 39.6], [37, 41.2], [26, 46.6], [18.6, 55], [17.6, 61.4, 1], [26, 64.2], [40, 65.6], [53, 61.6], [61.4, 53.4]];
  // its top and leading edges are not cut: they melt into the back and shoulder, olive through teal into the indigo-blue
  // (a soft mask), and only the lower edge of the flight feathers is cut clean, with a dark line and a thin shadow under it
  const wd = pathD(wob(wing, 0.3)), wid = CU + 'w', FF = '#4d6a30';
  if (SIL) s += cut(wd, OL);
  else {
    const U = 'maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"';
    s += `<defs><path id="${wid}" d="${wd}"/><clipPath id="${wid}c"><use href="#${wid}"/></clipPath>` +
      `<linearGradient id="${wid}g" gradientUnits="userSpaceOnUse" x1="66" y1="38" x2="30" y2="60"><stop offset="0" stop-color="#30508f"/><stop offset=".14" stop-color="#36648e"/><stop offset=".27" stop-color="${TE}"/><stop offset=".42" stop-color="#577e48"/><stop offset=".56" stop-color="${OL}"/></linearGradient>` +
      `<linearGradient id="${wid}l" gradientUnits="userSpaceOnUse" x1="40.4" y1="53" x2="41.5" y2="58.4"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient>` +
      `<filter id="${wid}f" filterUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><feGaussianBlur stdDeviation="${LOD ? 1 : 1.3}"/></filter>` +
      `<mask id="${wid}m" ${U}><use href="#${wid}" fill="#fff" stroke="#000" stroke-width="${LOD ? 2.4 : 3.4}" filter="url(#${wid}f)"/><use href="#${wid}" fill="url(#${wid}l)"/></mask>` +
      `<mask id="${wid}k" ${U}><rect width="100" height="100" fill="url(#${wid}l)"/></mask></defs>`;
    let wm = LOD ? '' : `<g opacity=".45">${scallops(48, 62, 42.4, 49, 3.6, 3, '#2f5c58', 0.55)}</g>`; // the scaly teal gloss on the shoulder
    wm += flat([[18, 56], [30, 58], [44, 60], [56, 58], [50, 66], [30, 66], [16, 62]], FF); // the darker flight feathers
    if (!LOD) wm += line('M46 47q-6 4 -14 6M52 51q-8 5 -18 6M24 58l-4 3M30 60l-5 3M36 61l-5 3M42 61l-5 3', '#46632c', 0.7);
    if (!LOD) s += `<g mask="url(#${wid}k)"><use href="#${wid}" fill="${SHADOW}" opacity=".2" transform="translate(.5 1.3)"/></g>`;
    s += `<g mask="url(#${wid}m)"><use href="#${wid}" fill="url(#${wid}g)"/>${inside('w', wm)}</g>`;
    s += `<g mask="url(#${wid}k)"><use href="#${wid}" fill="none" stroke="${edge(FF)}" stroke-width="${sw()}" stroke-linejoin="round"/></g>`;
  }
  // the massive red bill and frontal shield: a deep, stout cone, its ridge straight (a touch convex) from the shield to a
  // blunt tip, as deep at the base as the head; the shield runs back over the forehead to above the eye
  const bill = [[80.4, 40.8], [84.6, 40.6, 1], [88.4, 45], [91.9, 49.4], [94.6, 53.2], [95.4, 55.4, 1], [94.2, 57.2], [90.4, 58.6], [86.6, 59.6], [84.6, 59.8], [83.2, 55.2], [82.4, 50], [81, 45]];
  s += cut(bill, RD, { id: 'bi' }) + inside('bi', flat([[84, 56.2], [89.4, 55.4], [95.4, 55.2], [94.4, 57.6], [89.4, 59.2], [84, 60.6]], '#f0646a') + (LOD ? '' : line('M84.2 56.4Q89.4 55.2 95 55.4', '#9a1a20', 0.6) + flat([[81.6, 41.6], [85, 41.6], [88, 45.2], [84, 45]], '#ef5a60', 0.8))) + rim('bi', RD);
  s += eye(78, 45, LOD ? 1.9 : 1.6, '#7a2a1a', 0.62);
  // a beakful of torn-up grass hanging from the bill tip
  if (!SIL) s += line('M92.4 56.8q-2 8 -6 14M93.4 57.2q0 9 -2.4 15M94.4 56.6q2.4 6 2 12M93 57.6q-4 4 -9.6 6.4', '#6f9a3a', LOD ? 1.5 : 1) + line('M91 58q-1 3 -3 4.4', '#8a6a3e', 1.4);
  return s;
}

// Hihi (Stitchbird), a male at a sugar-water feeder in the bush: small, a velvet-black head with white ear tufts raised
// behind the eye, a golden-yellow band from the shoulder across the breast, a white wing bar, an olive-brown back, pale
// greyish underparts, a thin dark bill and the tail cocked up. The feeder: a bottle of sugar water upside down over a
// little dish on a wooden shelf.
function hihi() {
  const BK = '#1d1b1d', YE = '#f2c12e', OL = '#857a5c', UN = '#d6d0c0', WG = '#4d4538', WH = '#fbfaf5', TL = '#463f33';
  let s = '';
  if (!SIL) { // the feeder: an upturned bottle of sugar water in a wire bracket over a white dish, on a wooden shelf
    s += cut([[4, 86.6], [10, 84.4], [96, 84.2], [97.4, 86.2], [96, 90.6], [10, 90.8]], '#8a6646', { id: 'sf' }) + inside('sf', line('M12 88.4h22M48 88h20M78 88.6h14', '#6e4e34', 0.8, 0.8)) + rim('sf', '#8a6646');
    s += cut([[78.4, 77.6], [96.2, 77.6], [95, 83.6], [79.6, 83.6]], '#f3efe6', { id: 'ds' }) + inside('ds', flat([[78, 77.4], [96.6, 77.4], [96, 79.4], [78, 79.4]], '#e9c97a', 0.9));
    s += cut([[84.4, 79], [84.4, 74.6], [82.6, 71.8], [82.2, 52], [84, 48.4], [91, 48.4], [92.8, 52], [92.4, 71.8], [90.6, 74.6], [90.6, 79]], '#e9eef0', { id: 'bt', j: 0.15 }) +
      inside('bt', flat([[80, 58], [96, 57.4], [96, 80], [80, 80]], '#f1d88a', 0.75) + line('M84.6 51v18', '#ffffff', 1.2, 0.9));
    s += line('M81.6 60.6h11.6M81.6 72.6h11.6M82 60.6V48.2M93 60.6V48.2', '#7c7f84', 0.8);
  }
  // the tail, cocked steeply up behind
  s += cut([[36.4, 64.6], [29.4, 55.6], [23.4, 45.6], [20.4, 38.6, 1], [25.6, 40.2], [31.4, 48.6], [41, 59.4]], TL, { id: 't' }) + inside('t', LOD ? '' : line('M26 44l3.6 6M29.4 45l3.6 6', '#5c5444', 0.7)) + rim('t', TL);
  // legs on the rim of the dish
  s += limb('M50.6 79.4l-.8 5M57.4 79l1 5.2', '#5d5650', LOD ? 1.8 : 1.3) + limb('M49.8 84.4l3 .1M49.8 84.4l-2.4 .4M58.4 84.2l3 0M58.4 84.2l-2.4 .5', '#5d5650', LOD ? 1.4 : 1);
  // head and body in one piece, leaning towards the dish
  const body = [[63.6, 36.6], [69.6, 36.8], [74.4, 39.8], [76.6, 43.8, 1], [75.8, 48], [72.6, 52], [69.6, 58], [67.6, 66], [63.2, 73.4], [56, 79.2], [47, 80.4], [40, 76.4], [36, 69], [36.6, 61], [41, 53.6], [48.4, 47.6], [55.4, 43.2], [59.4, 38.8]];
  let m = flat([[34, 66], [44, 62], [56, 62], [66, 60], [70, 70], [62, 80], [44, 82], [34, 76]], UN); // pale grey-buff underparts
  m += flat([[52, 30], [80, 30], [80, 50], [74, 53.4], [69, 56.8], [64.6, 55.6], [59.2, 50.6], [53.6, 46]], BK); // the velvet-black head and bib
  m += flat([[51, 45], [55, 46.2], [60, 51.4], [65, 56.6], [70, 57.6], [69.6, 62.4], [63.6, 62], [57.6, 57.4], [51, 52.6], [47.6, 49]], YE); // the golden band
  s += cut(body, OL, { id: 'b' }) + inside('b', m) + rim('b', OL);
  // the folded wing: dark brown with a white bar across it
  const wing = [[58.4, 53], [49.6, 51.6], [41.6, 56.2], [36.8, 64.2], [36, 72], [37.6, 76.4, 1], [45, 73.6], [53, 67.4], [58.6, 60]];
  s += cut(wing, WG, { id: 'w' }) + inside('w', flat([[56.6, 56.4], [54.6, 55.2], [43, 64.8], [40.8, 68], [43.6, 66.8]], WH) + (LOD ? '' : line('M44 72l-5 3M48 70l-5 3.4', '#352f26', 0.7))) + rim('w', WG);
  // the white ear tufts: from the side of the head behind and below the eye, raised back and up, sticking out past the
  // back of the head but no higher than the crown (part of the outline)
  {
    const plume = (x0, y0, cx, cy, x1, y1, w) => { const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = (-dy / L) * w, ny = (dx / L) * w; return `M${f(x0 + nx)} ${f(y0 + ny)}Q${f(cx + nx * 0.6)} ${f(cy + ny * 0.6)} ${f(x1)} ${f(y1)}Q${f(cx - nx * 0.6)} ${f(cy - ny * 0.6)} ${f(x0 - nx)} ${f(y0 - ny)}Z`; };
    const d = plume(69.6, 46, 63, 45.6, 56.8, 42.6, 1.5) + plume(69.4, 44.8, 63.4, 42.8, 57.8, 39, 1.35) + plume(69.2, 43.8, 64.4, 40.8, 60.4, 36.8, 1.2) + plume(69.6, 43.2, 66.6, 40.4, 63.6, 37.8, 0.95) + (LOD ? '' : plume(69.8, 46.6, 65, 47, 60, 45.4, 0.8));
    s += SIL ? `<path d="${d}" fill="${INK}"/>` : `<path d="${d}" fill="${WH}" stroke="#cfcabd" stroke-width=".25" stroke-linejoin="round"/>` + ell(68.8, 44.8, 1.9, 1.6, WH) + (LOD ? '' : line('M68 45.2L59.4 42.4M68 44.4L60.6 39.8M68.2 43.8L62.6 38.4', '#dedad0', 0.3, 0.8));
  }
  // the fine, short, slightly curved black bill
  s += cut([[75.6, 42.4], [79.2, 43.2], [82.6, 45.2, 1], [79.2, 44.8], [75.6, 45]], '#1a1718', { sh: 0, j: 0.06 });
  s += eye(71, 41.6, LOD ? 1.8 : 1.55, null);
  return s;
}

// Kākā, up in the canopy on Ulva Island, tearing a strip of bark off a branch: a big olive-brown forest parrot, every
// feather edged darker, a pale grey-white crown, orange-brown cheeks, a crimson collar round the nape, a dull crimson
// belly and rump, a long heavy grey hooked bill.
function kaka() {
  const BR = '#6f5a38', WG = '#5c4a2e', CR = '#c22c38', GY = '#d8d6cc', BILL = '#7d7b78', FOOT = '#7a7570', EDGE = '#33261a';
  let s = '';
  // the tail, short and square-ended, hanging below the branch
  s += cut([[44, 70], [40, 78.4], [37.2, 87.2, 1], [45.6, 88.6, 1], [48.6, 80], [52.4, 72]], WG, { id: 't' }) + inside('t', LOD ? '' : line('M41.4 80.4l-1.6 6.6M45.4 80.6l-1.4 6.6', '#3e3220', 0.7)) + rim('t', WG);
  if (!SIL && PROP) s += bough([[3, 86.4], [28, 84.2], [54, 82.6], [78, 80.8], [97, 78.6]], LOD ? 6.4 : 5.8, 3.4, '#5e4a3c', { id: 'br', moss: LOD ? 2.2 : 1.8, mossC: '#7a9a46', from: 0.05, to: 0.5 });
  // the strip of bark it has just torn off, held in the bill: flat and wide, its pale fibrous inner face towards us, the
  // rough brown outer bark rolled over along one edge, ragged where it tore
  if (!SIL) {
    s += cut([[81.4, 38.8], [88.4, 38.6], [90.4, 45], [91.8, 53], [92.6, 61], [93.4, 67.8, 1], [91.6, 66.4], [90.6, 70.4, 1], [88.8, 67], [87, 71.6, 1], [85.6, 67.6], [83.6, 70.4, 1], [82.4, 62], [81.8, 54], [81.2, 46]], '#e3cd9e', { id: 'bk', j: 0.15 });
    s += inside('bk', flat([[78, 38], [83.8, 38], [84.2, 50], [85, 62], [86, 74], [78, 74]], '#7a5e42') + line('M81.8 44l.4 8M82.6 56l.8 9', '#5a4430', LOD ? 0.9 : 0.6) + (LOD ? '' : line('M86.8 42l1 24M89.4 45l1.4 19M88.2 52l.6 14M91 56l.8 8', '#c4a676', 0.5))) + rim('bk', '#a8845c');
  }
  // grey feet gripping the branch, two toes forward and two back
  s += limb('M53 76.6l-1.2 5M62 75.4l.4 5', FOOT, LOD ? 2.8 : 2.2) + limb('M51.8 81.6l3.4 1.2M51.8 81.6l-2.8 1.2M62.4 80.4l3.4 .8M62.4 80.4l-2.8 1.4', FOOT, LOD ? 1.8 : 1.4);
  // body and the big head in one piece: chunky, upright
  const body = [[58.3, 14.9], [67.3, 14.9], [74.1, 19.3], [78.1, 25.7], [77.8, 32.5], [75.2, 38.3], [72.8, 45], [73.4, 54], [71.4, 63.4], [65.6, 71.6], [56.6, 77.4], [47.4, 77.6], [40.4, 72], [37.6, 62], [38.2, 50.4], [39.1, 38.9], [44.8, 28.4], [51.7, 19.3]];
  let m = flat([[73, 50], [73, 60], [70, 68], [62, 76], [54, 79], [52, 72], [60, 62], [66, 52]], '#8e3c32'); // the dull crimson-brown belly
  m += flat([[43.3, 25.1], [49.2, 28.4], [54.7, 31], [59.8, 34.7], [56.5, 38.5], [48.8, 38.3], [41.1, 37.2], [36.7, 35.8]], CR); // the crimson collar round the nape
  // the grey-white crown, greying off into the brown of the nape and face through a fringe of short pale feather tips
  if (!SIL) s += `<defs><linearGradient id="${CU}cr" gradientUnits="userSpaceOnUse" x1="8.5" y1="31.8" x2="10.2" y2="38.1"><stop offset="0" stop-color="${GY}"/><stop offset=".55" stop-color="${GY}" stop-opacity=".85"/><stop offset="1" stop-color="${GY}" stop-opacity=".3"/></linearGradient></defs>`;
  m += flat([[44.4, 11.2], [66.4, 9], [77.4, 17.8], [73, 20.7], [64.2, 19.3], [56.9, 21.8], [51, 26.2], [44.4, 26.6]], `url(#${CU}cr)`);
  if (!LOD) {
    const R = rngFrom('kaka-crown');
    let d = '';
    for (const [x, y, k] of [[72.6, 18.8, 1], [69.4, 18.4, 0.8], [66.6, 18.6, 1.1], [63.2, 18.8, 0.9], [60.4, 19.6, 1], [57.6, 20.6, 0.8], [54.6, 22, 1.1], [52.2, 23.8, 0.9], [49.2, 25, 1], [67.8, 20.4, 0.6], [61.8, 21.2, 0.7], [55.8, 23.6, 0.6]]) {
      const px = x + (R() - 0.5) * 1.2, py = y + (R() - 0.5) * 0.8, l = (1.2 + R() * 0.8) * k;
      d += `M${f(px)} ${f(py)}q${f(-0.3 * l)} ${f(0.6 * l)} ${f(-0.8 * l - R() * 0.4)} ${f(1.1 * l)}`;
    }
    m += line(d, GY, 0.6, 0.45);
  }
  m += flat([[59.4, 28.4], [66.4, 30.1], [72.6, 33.2], [72.3, 39.1], [65.3, 40.2], [59.8, 35.8]], '#b97a38'); // orange-brown cheeks
  m += scallops(40, 76, 42, 58, LOD ? 6 : 4.8, LOD ? 5 : 4, EDGE, LOD ? 1.1 : 0.65, 0, 1) + `<g opacity=".55">${scallops(40, 76, 62, 76, LOD ? 6 : 4.8, LOD ? 5 : 4, EDGE, LOD ? 1.1 : 0.65, 0, 1)}</g>`; // the edging fades on the belly
  m += line(LOD ? 'M42.4 30q7 3 13 5M39.6 34.4q7 2 13.6 2.6' : 'M44 29q6 2.6 11.6 4.8M40.6 32.4q7 2.6 14.2 3.6M38.6 35.6q6.4 1.6 12.6 1.6', '#e2545a', LOD ? 1.3 : 0.9, 0.65); // soft crimson feathering on the collar
  s += cut(body, BR, { id: 'b' }) + inside('b', m) + rim('b', BR);
  // the folded wing, darker, every feather edged; the crimson rump just showing below it
  s += flat([[42, 66], [46.6, 70], [44.6, 75.4], [40.8, 72]], CR);
  const wing = [[62.6, 41], [53, 38.6], [45.6, 43.2], [41.2, 54], [40.6, 65], [43, 74, 1], [50.6, 68.4], [58, 59], [63.6, 49.4]];
  s += cut(wing, WG, { id: 'w' }) + inside('w', scallops(40, 64, 42, 72, LOD ? 5.6 : 3.8, LOD ? 5.2 : 3.6, EDGE, LOD ? 1.2 : 0.75, -0.1) + flat([[62, 41], [54, 39], [47, 43.4], [52, 45], [58, 46.6]], '#7d6844', 0.7) + line('M47 66l-4 6M51 62l-5 8', '#3e3020', LOD ? 1.1 : 0.8)) + rim('w', WG);
  // the long, deep, hooked grey bill
  s += cut([[73.4, 23.7], [79.6, 23.5], [85.1, 26.8], [88.2, 33], [88, 41.8, 1], [85.1, 36.7], [81.4, 34.3], [74.8, 33.6]], BILL, { id: 'bi', sh: 0 }) + inside('bi', flat([[73, 29.9], [81.8, 31], [86.2, 35.4], [81.8, 34.7], [73, 34.3]], '#5f5d5a', 0.7));
  s += cut([[74.8, 33.4], [81.1, 34.3], [80, 38.3], [75.6, 38.3]], '#6a6865', { sh: 0, j: 0.1 });
  s += eye(68.8, 26.2, LOD ? 2 : 1.75, '#3a2414', 0.7);
  return s;
}

// Kea, at the top of Arthur's Pass on a wet alpine rock, tugging at the rubber foot of my tripod leg with one wing half
// raised: an olive-green mountain parrot, every feather edged black, a long, narrow, sharply down-curved upper bill, and
// the flash of orange-red under the wing (and on the rump).
function kea() {
  const GR = '#6a8a3a', DK = '#53722c', OR = '#ee5a24', EDGE = '#2f4220', BILL = '#3f3e3c', FOOT = '#6e6a66';
  let s = '';
  if (!SIL && PROP) { // the tripod leg coming down from the top right, its lock and rubber foot; a wet grey rock; a tussock
    s += cut([[91.6, -2], [96.4, -2], [93.6, 50], [90, 50]], '#2e2f33', { id: 'tl', sh: 1, j: 0.05 }) + inside('tl', line('M93.4 -2L91.4 50', '#5c5e64', 0.8));
    s += cut([[89.4, 48.6], [94.4, 48.6], [94, 55.6], [89.2, 55.6]], '#8e9096', { sh: 1, j: 0.05 });
    s += cut([[90.4, 55], [93.2, 55], [92.4, 78], [89.8, 78]], '#3a3b40', { sh: 0, j: 0.05 });
    s += cut([[88.4, 77.6], [94, 77.6], [95.2, 87.6], [87.4, 87.6]], '#202022', { id: 'rf', sh: 1, j: 0.1 }) + inside('rf', line('M88.6 81h6M88.2 84.4h6.6', '#3a3a3c', 0.7));
    s += cut([[4, 99], [8, 91.4], [20, 87.4], [44, 86], [68, 86.4], [86, 87.4], [96, 92], [97.6, 99]], '#8a8a86', { id: 'rk' }) + inside('rk', flat([[50, 90], [90, 89], [97, 99], [56, 99]], '#74746f') + flat([[18, 89], [28, 88], [30, 91], [20, 92]], '#c9c26a', 0.8) + dot(62, 89.4, 1.2, '#c9c26a', 0.8) + line('M30 94q8 -2 14 1M66 95q6 -2 12 0', '#9c9c96', 1));
    s += line('M8 90q-2 -8 -6 -12M10 89.6q0 -9 2 -14M12 90q3 -6 8 -8M6 90q-4 -4 -6 -4', '#b9a35a', LOD ? 1.4 : 1);
  }
  // the tail: short, flat and broad, fanned out a little to a square, notched end, a dark band near the tip
  s += cut([[36.4, 63], [28, 65.4], [20, 67.6], [11.6, 68.8, 1], [13.2, 71.6], [10.8, 73.6, 1], [12.8, 76.4], [10.8, 78.8, 1], [13.2, 81], [12.8, 83.6, 1], [21, 81], [29, 77.6], [38, 73.4]], '#4f6e3a', { id: 't' }) +
    inside('t', flat([[17, 64], [21.4, 64], [23.4, 86], [18.4, 86]], '#26301c', 0.75) + flat([[6, 64], [14.6, 64], [15.6, 86], [6, 86]], '#7f8a3e', 0.85) +
      (LOD ? '' : line('M36 68.4L12.4 72.6M36 68.6L12.4 77.6M36 68.8L13.4 82.2', '#3a5228', 0.55, 0.7))) + rim('t', '#4f6e3a');
  // grey feet on the rock
  s += limb('M48 76.4l-1.4 8.6M58 76l1.6 9', FOOT, LOD ? 2.8 : 2.3) + limb('M46.6 85l4.2 1.2M46.6 85l-3.6 1.2M59.6 85l4.4 .6M59.6 85l-3.4 1.4', FOOT, LOD ? 1.8 : 1.4);
  // body and head in one piece, stretched forward to the tripod leg
  const body = [[61, 33.4], [68.4, 32.6], [74.4, 35.4], [77.8, 40.6], [78, 46.6], [75.4, 52], [71, 57], [67.4, 64.4], [61, 71.8], [52, 77], [42, 77.4], [34.4, 73.4], [30.4, 66], [31.6, 58], [37.4, 50.6], [46, 44.6], [53.6, 39.4]];
  let m = flat([[30, 64], [34, 72], [40, 76], [36, 78], [28, 72]], OR); // the orange-red rump, low on the back
  // every feather edged black, from the neck down, the edging fading out over the lower flank and belly
  m += jscallops('kea-b', 30, 76, 48, 62, LOD ? 7.4 : 5.2, LOD ? 6 : 4.3, EDGE, LOD ? 1.3 : 0.85) + `<g opacity=".5">${jscallops('kea-c', 30, 76, 64.6, 77, LOD ? 7.4 : 5.2, LOD ? 6 : 4.3, EDGE, LOD ? 1.3 : 0.85)}</g>`;
  m += flat([[57, 31], [72, 30], [80, 37], [79.4, 46], [73, 49.6], [64, 48.4], [57.4, 43]], '#7b7a40', 0.6); // the plainer, olive-brown head
  m += flat([[62, 32], [72, 32], [78, 38], [74, 40], [66, 38]], '#8a9a50', 0.6);
  if (!LOD) m += line('M62 36.4q3 -1 6 -.4M60 40q3 -1 6 -.2M64.4 34q3 -.8 5.6 0M66 44.4q2.4 -.6 4.6 0', '#4c5228', 0.5, 0.5);
  s += cut(body, GR, { id: 'b' }) + inside('b', m) + rim('b', GR);
  // the near wing half raised over the back, showing its orange-red lining and the yellow-barred undersides of the
  // flight feathers
  const wing = [[61, 44.6], [54.6, 36], [47, 27.4], [39.4, 20.6], [31, 15.4], [22, 11.6], [14.4, 10.8, 1], [18.8, 15.6], [13.4, 17.4, 1], [21, 20.8], [16.4, 24.4, 1], [24.8, 27], [21.6, 31.4, 1], [30.4, 33.2], [28.8, 38, 1], [36.6, 39.6], [37.2, 44.6, 1], [43.6, 46.4], [49.6, 52.4]];
  // the lining: orange-red coverts in a broad band along the leading edge, rows of feathers edged darker
  const lin = [[63, 47], [55, 36], [47, 27.4], [39.4, 20.6], [31, 15.4], [24, 12.6], [30, 20.6], [36, 26.4], [41, 32.4], [45.6, 38.6], [50, 45], [54, 50.6]];
  let wm = flat(lin, OR) + (LOD ? '' : line('M27 16.6Q38 22 46 33.4Q50 40 55 46M33.6 23.6Q42 30 47 39.6', '#c23e12', 0.7) + flat([[56, 38], [50, 30], [44, 24.6], [47, 31], [52, 38]], '#f7a04a', 0.8));
  // the flight feathers: dull olive-grey underneath, barred pale yellow
  wm += line(LOD ? 'M18 14l7 4M19 22l7 2.6M25 30.6l7 1.6M33 38l6 1' : 'M16.6 13l5 2.4M20.4 13.4l4.6 3.4M17.4 19.4l5.6 1.8M21 18l5 3M20.4 26l5.6 1.4M24 24.8l5 2.6M25.8 32.4l5.6 1.2M29 31l5 2.6M33.6 40.2l5.4.8M36.2 38.4l4.8 2.2', '#d8c464', LOD ? 1.4 : 0.9);
  wm += line('M30 20.6L19 15.6M35 27L19.4 21.6M40.6 33.6L23.4 28.4M45.4 40L31 34.6M49.4 46.4L38 42', '#3e4628', LOD ? 1 : 0.6, 0.8);
  s += cut(wing, '#626a44', { id: 'w' }) + inside('w', wm) + rim('w', '#626a44');
  // the long, narrow, sharply down-curved upper bill, hooked over the tripod's rubber foot
  s += cut([[74, 38.6], [79.6, 38.8], [84.6, 42.6], [87.6, 48.4], [88.2, 55], [87.2, 60.4, 1], [85.6, 54], [83.2, 48.6], [79.4, 46], [75.4, 45.4]], BILL, { id: 'bi', sh: 0 }) + inside('bi', flat([[76, 39], [82, 40], [85.6, 44], [80, 42.4], [76, 42]], '#6a6966', 0.8));
  s += cut([[75.4, 45.2], [79.6, 45.8], [79, 49], [75.8, 48.6]], '#555452', { sh: 0, j: 0.1 });
  s += eye(70.4, 40.2, LOD ? 1.9 : 1.65, '#3a2414', 0.7);
  return s;
}

// North Island Brown Kiwi, probing the leaf litter at night: a pear-shaped ball of shaggy, streaky brown hair-like
// feathers with no wings or tail to see, a small head, a long pale ivory bill (nostrils at the very tip) pushed into the
// ground, long whiskers at its base, stout scaly legs and thick toes.
function kiwi() {
  const BR = '#6b4a2c', DK = '#2e2016', LT = '#a3845e', BILL = '#e6dcc6', LEG = '#a7988a';
  let s = '';
  if (!SIL && PROP) {
    s += frond(10, 90, 2, 60, 22, 36, 4.6, '#4d6e34') + frond(88, 88, 98, 58, 78, 42, 4, '#56783a');
    s += pool(3, 97, 86.4, 99.6, '#4a3a2a', { rimC: '#6e5a44', seed: 12 });
    for (const [x, y, r, c] of [[16, 90.6, -16, '#a8743e'], [30, 94.6, 8, '#c49a5a'], [52, 96.6, -6, '#8a5a32'], [70, 94, 14, '#b98a4a'], [80, 97, -10, '#9a6a3a'], [92, 92.4, 20, '#c49a5a'], [40, 98.4, 2, '#a8743e']]) s += ell(x, y, LOD ? 4.2 : 3.6, LOD ? 1.5 : 1.2, c, r);
  }
  // stout legs and thick toes
  s += limb('M44 76L41.6 89M58 75.4L60.8 88.6', LEG, LOD ? 4 : 3.4);
  s += limb('M41.6 89l7 .8M41.6 89l4.6 3M41.6 89l-5 1.2M60.8 88.6l7 .4M60.8 88.6l5 2.8M60.8 88.6l-5 1.4', LEG, LOD ? 2.4 : 2);
  if (!LOD && !SIL) s += line('M43.2 80.4h2.4M42.8 83.4h2.4M42.4 86.4h2.4M58.6 79.6h2.4M59.2 82.6h2.4M59.8 85.6h2.4', '#7d6e62', 0.6);
  // the body and small head in one piece: a big pear, tipped forward, the rump its highest point, the back sloping down
  // from it to the small head low at the narrow end
  const body = [[66.2, 47.6], [72, 49.6], [75.6, 54], [76, 59.6], [73.6, 64.4], [69, 68.6], [62.4, 73.6], [53.4, 77.8], [42, 79.6], [30.4, 78], [21, 72.4], [15.6, 62.4], [15.4, 50.4], [19.4, 39.6], [26.4, 32.4], [35, 30], [43.6, 31.8], [51.6, 36.2], [59.2, 41.8]];
  let m = flat([[18, 66], [30, 72], [44, 74], [58, 72], [66, 66], [70, 72], [56, 82], [30, 82], [14, 72]], '#4e3620', 0.7);
  // shaggy streaks: long hair-like feathers lying lengthwise along the body, front to back, each a pale stripe or a
  // dark one, following the curve of the back down over the rump
  const R = rngFrom('kiwi-streaks');
  let dkS = '', ltS = '';
  for (let i = 0; i < (LOD ? 40 : 96); i++) {
    const x = 18 + R() * 56, y = 33 + R() * 44, l = LOD ? 7.4 : 6 + R() * 4, a = Math.PI + 0.12 + (40 - x) * 0.012 + (y - 52) * 0.006 + (R() - 0.5) * 0.24;
    const c = `M${f(x)} ${f(y)}q${f(Math.cos(a) * l * 0.5 + 0.6)} ${f(Math.sin(a) * l * 0.5)} ${f(Math.cos(a) * l)} ${f(Math.sin(a) * l)}`;
    if (i % 3) dkS += c; else ltS += c;
  }
  m += line(dkS, DK, LOD ? 1.3 : 0.6, 0.75) + line(ltS, LT, LOD ? 1.3 : 0.6, 0.85);
  m += flat([[60, 44], [70, 48], [74, 54], [68, 52], [62, 50]], '#56402a', 0.6);
  // a shaggy fringe of hair-like feathers hanging off the back and belly (behind the body piece, so only the tips show)
  if (!SIL) {
    let fr = '';
    for (let i = 0; i < (LOD ? 12 : 22); i++) { const t = i / (LOD ? 11 : 21), a = Math.PI * (0.66 + t * 0.66), x = 46.4 + Math.cos(a) * 30.4, y = 55.6 + Math.sin(a) * 23.6; const l = 0.6 + ((i * 7) % 5) / 6; fr += `M${f(x)} ${f(y)}l${f((Math.cos(a) * 2.4 - 0.8) * l)} ${f((Math.sin(a) * 1.6 + 1.6) * l)}`; }
    s += line(fr, shade(BR, -0.2), LOD ? 2 : 1.4);
  }
  s += cut(body, BR, { id: 'b' }) + inside('b', m) + rim('b', BR);
  // the long pale bill, slightly down-curved, its tip pushed into the litter
  s += cut([[72.4, 54.4], [75.4, 55.6], [79.4, 61], [83.6, 69], [87.2, 78], [89.6, 86.4], [88.6, 88.4, 1], [86, 87.2], [83.2, 79], [79.4, 70.4], [74.8, 63], [71.6, 59.4]], BILL, { id: 'bi', sh: 0 }) + inside('bi', line('M74 57.6Q81 64 85.4 76', '#c2b69c', 0.6) + flat([[87, 84], [90, 84], [90, 89], [87, 89]], '#5a4632', 0.6)) + (LOD && !SIL ? `<use href="#${CU}bi" fill="none" stroke="#4a3626" stroke-width="1.3" stroke-linejoin="round"/>` : '');
  // whiskers fanned out at the base of the bill
  if (!SIL) s += line('M74.4 55.2l9 -5.6M74.8 56l9.6 -2.4M75.4 57.4l9 .8M74 58l6.6 4.6M73.2 54.8l5.6 -7', '#2e2218', LOD ? 0.7 : 0.45, 0.9);
  s += eye(69.2, 53.2, LOD ? 1.4 : 1.15, null);
  return s;
}

/** a bird drawing at low detail and without its prop, to sit inside another picture (the postcard's eagle) */
function miniBird(draw, u, seed) {
  const keep = [RND, LOD, SIL, CU, PN];
  RND = rngFrom(seed); LOD = 1; SIL = 0; CU = u; PN = 0;
  try { return draw(false); } finally { [RND, LOD, SIL, CU, PN] = keep; }
}
const BIRD_ART = { blakistons_fish_owl: fishOwl, ural_owl: uralOwl, red_crowned_crane: crane, whooper_swan: swan, stellers_sea_eagle: eagle, crested_kingfisher: kingfisher,
  marvelous_spatuletail: spatuletail, andean_cock_of_the_rock: cockOfTheRock, giant_antpitta: giantAntpitta, jocotoco_antpitta: jocotoco,
  sword_billed_hummingbird: swordbill, plate_billed_mountain_toucan: mountainToucan,
  kakapo, takahe, hihi, kaka, kea, north_island_brown_kiwi: kiwi };

/** An expedition bird. `found: false` draws an ink silhouette of the bird alone. */
export function expeditionBirdSVG(speciesId, { size = 96, found = true, flip = false, prop = true } = {}) {
  const draw = Object.prototype.hasOwnProperty.call(BIRD_ART, speciesId) ? BIRD_ART[speciesId] : null;
  const b = EXPEDITION_BIRD_BY_ID[speciesId];
  const px = Number(size) || 96;
  if (!draw || !b) return unknownTag(px, 'bird', speciesId);
  const u = 'xp' + (++UID).toString(36);
  let inner;
  RND = rngFrom(String(speciesId)); LOD = px <= 60 ? 1 : 0; SIL = found ? 0 : 1; CU = u; PN = 0;
  PROP = prop ? 1 : 0;
  try { inner = draw(); } finally { LOD = 0; SIL = 0; PROP = 1; RND = Math.random; }
  inner = `<g${flip ? ' transform="translate(100 0) scale(-1 1)"' : ''}>${inner}</g>`;
  if (found && px <= 64) { // bird.js's die-cut rim: a cream edge round the whole sticker so a small bird reads on any ground
    const r = Math.max(1.8, Math.min(4.2, (100 / px) * 1.5));
    inner = `<filter id="${u}E" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feMorphology in="SourceAlpha" operator="dilate" radius="${f(r)}" result="d"/><feFlood flood-color="#fffaf0"/><feComposite in2="d" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter><g filter="url(#${u}E)">${inner}</g>`;
  }
  const label = found ? b.name : 'an expedition bird not found yet';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${px}" height="${px}" class="xp-bird-art bird-art" data-species="${clean(speciesId)}" data-found="${found ? 1 : 0}" role="img" aria-label="${label.replace(/[<>&"]/g, '')}">${inner}</svg>`;
}

// ───────────────────────── place scenes ─────────────────────────
// A cut-paper landscape in the scenery.js manner (torn strips of paper, each with a pale ripped rim and a soft shadow,
// a faint paper grain), drawn in a 400x150 box.
const SW = 400, SHH = 150;
function sceneKit(seed) {
  const rnd = rngFrom(seed), o = [], defs = [];
  const Jr = a => (rnd() - 0.5) * 2 * a;
  const poly = (pts, closed = true) => 'M' + pts.map(p => `${f(p[0])} ${f(p[1])}`).join('L') + (closed ? 'Z' : '');
  const k = {
    rnd, Jr, defs,
    raw(x) { o.push(x); },
    /** paper filling everything below yFn(x), a pale ripped rim along its top edge */
    torn(yFn, fill, { rimC, so = 0.12, jag = 1.2, step = 5, rim = 1.8, bottom = SHH + 4, op } = {}) {
      const top = [], rp = [];
      for (let x = -8; x <= SW + 8; x += step) { const y = yFn(x) + Jr(jag); top.push([x + Jr(0.8), y]); rp.push([x + Jr(1), y - rim * (0.3 + rnd() * 0.9 + (rnd() < 0.1 ? 1 : 0))]); }
      const close = pts => poly(pts, false) + `L${SW + 8} ${bottom}L-8 ${bottom}Z`;
      const a = op ? ` opacity="${op}"` : '';
      if (so) o.push(`<path d="${close(rp)}" transform="translate(1.2 -2.4)" fill="#1f1820" opacity="${so}"/>`);
      if (rimC) o.push(`<path d="${close(rp)}" fill="${rimC}"${a}/>`);
      o.push(`<path d="${close(top)}" fill="${fill}"${a}/>`);
    },
    /** a cut shape with a soft shadow; [x, y, 1] corners stay sharp */
    cut(pts, fill, { sh = 0.15, j = 0.5, op, smooth = true, sx = 1.2, sy = 1.8 } = {}) {
      const d = smooth ? pathD(pts.map(p => [p[0] + Jr(j), p[1] + Jr(j), p[2]])) : poly(pts.map(p => [p[0] + Jr(j), p[1] + Jr(j)]));
      if (sh) o.push(`<path d="${d}" transform="translate(${sx} ${sy})" fill="#1f1820" opacity="${sh}"/>`);
      o.push(`<path d="${d}" fill="${fill}"${op ? ` opacity="${op}"` : ''}/>`);
    },
    line(d, col, w, op, extra = '') { o.push(`<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${op ? ` opacity="${op}"` : ''}${extra}/>`); },
    out: () => ({ defs: defs.join(''), body: o.join('') }),
  };
  return k;
}
// little far-off figures, feet at (x, y), facing right unless d = -1, drawn in a local box (1 unit = s px)
function farCrane(k, x, y, s, d, pose, P) {
  const L = (a, b, w, c) => `<path d="M${a}L${b}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const wing = (S, W, T, B) => { // a white wing, its inner trailing edge (the secondaries and tertials) black
    const lp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    const N = lp(T, B, 0.4), P3 = lp(N, W, 0.3), P4 = lp(B, S, 0.45);
    const q = pt => `${f(pt[0])} ${f(pt[1])}`;
    return `<path d="M${q(S)}Q${q(lp(S, W, 0.5).map((v, i) => v + (i ? -1 : 0.6)))} ${q(W)}L${q(T)}L${q(lp(T, B, 0.22))}L${q(N)}L${q(B)}Z" fill="${P.body}" stroke="${P.edge || '#b9c4d0'}" stroke-width=".4" stroke-linejoin="round"/>` +
      `<path d="M${q(B)}L${q(N)}L${q(lp(N, T, 0.12))}L${q(P3)}L${q(P4)}Z" fill="${P.dark}"/>`;
  };
  let g = '';
  const neck = (d0, w = 1.5) => `<path d="${d0}" stroke="${P.dark}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
  const head = (hx, hy, bx, by) => `<circle cx="${hx}" cy="${hy}" r="1.15" fill="${P.dark}"/>` + (P.red ? `<circle cx="${f(hx - 0.1)}" cy="${f(hy - 0.62)}" r=".62" fill="${P.red}"/>` : '') + L(`${hx + 0.6} ${hy}`, `${bx} ${by}`, 0.62, P.bill);
  const bodyE = (r = 0) => `<ellipse cx="0" cy="-12" rx="6.4" ry="3.2" transform="rotate(${r} 0 -12)" fill="${P.body}" stroke="${P.edge || '#b9c4d0'}" stroke-width=".45"/>`;
  if (pose !== 'leap' && pose !== 'roost' && !P.wade) g += `<ellipse cx="1" cy=".2" rx="6.4" ry="1" fill="${P.shadow || '#9fb0c4'}" opacity=".45"/>`;
  const bustle = `<path d="M-1.6 -13.4Q-7.6 -13.8 -9.2 -8L-6.8 -9.8L-6.2 -7.8L-3.4 -10.6Z" fill="${P.dark}"/>`;
  if (pose === 'leap') { // up in the air, legs trailing, both wings flung up
    g += L('-1 -10.6', '-3.6 -5.6', 0.62, P.leg) + L('-3.6 -5.6', '-6.6 -3.4', 0.62, P.leg) + L('1 -10.6', '1.4 -5.6', 0.62, P.leg) + L('1.4 -5.6', '-0.6 -2.4', 0.62, P.leg);
    g += wing([-1, -13.6], [-7.4, -19.2], [-16, -21.6], [-6.2, -12.8]);
    g += bodyE(-18) + neck('M4.4 -14.6Q7.2 -19 7.4 -24.4') + head(7.5, -25, 10.2, -27);
    g += wing([1.2, -13.6], [6.4, -21.6], [3.6, -31.4], [-1.6, -15.4]);
  } else if (pose === 'bowwings') { // bowing low, wings half open over the back
    g += L('-1 -9.6', '-1.6 0', 0.62, P.leg) + L('1.2 -9.6', '2.6 0', 0.62, P.leg);
    g += wing([-0.6, -13.6], [-4, -19.4], [-11.4, -20.4], [-5.6, -12.8]);
    g += bodyE(6) + neck('M4.6 -12.4Q8.6 -12.4 9.4 -7.4') + head(9.6, -7, 11.8, -5.4);
    g += wing([1, -13.8], [3.6, -20.6], [-3.4, -24.6], [-3.6, -13.6]);
  } else if (pose === 'feed') { // head down, probing the snow
    g += L('-1 -9.6', '-1.6 0', 0.62, P.leg) + L('1.2 -9.6', '2.2 0', 0.62, P.leg);
    g += bodyE(10) + bustle + neck('M4.6 -12.4Q9.4 -12 8.8 -3') + head(8.8, -2.6, 9.4, -0.4);
  } else if (pose === 'roost') { // standing in the shallows, head tucked into the back
    g += L('0 -9.6', '0 0', 0.62, P.leg) + bodyE(-6) + bustle + neck('M4 -13.8Q5.4 -18.6 2.4 -17.4', 1.8) + `<circle cx="2.3" cy="-17.3" r="1.3" fill="${P.dark}"/>` + (P.red ? `<circle cx="2.6" cy="-18.1" r=".6" fill="${P.red}"/>` : '') + L('2.4 -17.6', '-1 -16', 0.6, P.bill);
  } else { // stand / walk
    g += L('-1 -9.6', '-1.4 0', 0.62, P.leg) + (pose === 'walk' ? L('1.2 -9.6', '3.6 -4.6', 0.62, P.leg) + L('3.6 -4.6', '3.4 -1.2', 0.62, P.leg) : L('1.2 -9.6', '2 0', 0.62, P.leg));
    g += bodyE(-4) + bustle + neck('M4.4 -13.4Q6.4 -17 6 -22.2') + head(6.1, -22.6, 9, -22.2);
  }
  if (P.wade) { // standing in the river: the legs go under at y -3, a ripple there and the bird reflected below it
    const cid = CU + 'wd' + (++PN).toString(36);
    k.defs.push(`<clipPath id="${cid}"><rect x="-20" y="-40" width="40" height="37"/></clipPath><clipPath id="${cid}r"><rect x="-20" y="-3" width="40" height="30"/></clipPath>`);
    g = `<g clip-path="url(#${cid}r)" opacity=".28"><g transform="translate(0 -6) scale(1 -1)">${g}</g></g><g clip-path="url(#${cid})">${g}</g>` +
      `<path d="M-4.6 -3h9.4M-3 -1.6h6" stroke="${P.wade}" stroke-width=".55" stroke-linecap="round" fill="none" opacity=".8"/>`;
  }
  k.raw(`<g transform="translate(${f(x)} ${f(y)}) scale(${f(s * d)} ${f(s)})"${P.op ? ` opacity="${P.op}"` : ''}>${g}</g>`);
}
function farSwan(k, x, y, s, P) { // swimming: a long straight neck and the Whooper's wedge head, a yellow-and-black bill
  k.raw(`<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})">` +
    `<path d="M-6.2 0Q-7.6 -3.6 -4.6 -3.4Q-1 -2.6 2.6 -3.4Q5.8 -3.6 5.6 0Z" fill="${P.body}" stroke="#a9bccb" stroke-width=".35"/>` +
    `<path d="M-4.6 -2.6Q-1 -4.6 2.4 -3.2Q-.6 -1.8 -4.6 -2.6Z" fill="${P.wing}"/>` +
    `<path d="M2.6 -2.8Q4.2 -3.6 4.2 -6L4.3 -10.8L5.5 -10.6L5.4 -6Q5.4 -3.2 6 -2Z" fill="${P.body}"/>` +
    `<path d="M4.1 -10.4Q4.2 -12.8 5.6 -12.8L9.6 -10.9L9.4 -10.3L5.5 -9.8Z" fill="${P.body}"/>` +
    `<path d="M6 -12.5L9.6 -10.9L9.4 -10.3L6.4 -9.9Z" fill="${P.bill}"/><path d="M5.4 -12.7L7.7 -11.7L6 -10.1Z" fill="${P.yel}"/>` +
    `<path d="M-6.6 .3h12.6" stroke="#4d7390" stroke-width=".7" stroke-linecap="round" opacity=".55"/><path d="M-5 1.2h9" stroke="#fff" stroke-width=".5" opacity=".6"/></g>`);
}

function hokkaidoMarsh(k, night) {
  const P = night
    ? { sky: ['#17203a', '#2a395c', '#4a5b80'], far: '#3a4866', cap: '#8c99b6', fir: '#26314a', bare: '#352f45', snow: '#c3cde0', snowRim: '#dfe6f2', shade: '#a9b6cf', river: '#1f2c46', glint: '#e8e4c8', reed: '#5c5866', plume: '#7d7787', elm: '#231f2a', birch: '#c9cdd8', mark: '#1d1b24', hide: '#3e3330', roof: '#d6dded', slot: '#f6c868', flake: 0.75 }
    : { sky: ['#c4d4e5', '#dfe6ec', '#f4efe4'], far: '#a9b9cc', cap: '#f1f5f9', fir: '#7d8d9f', bare: '#94848a', snow: '#f4f6f8', snowRim: '#ffffff', shade: '#d7e0ea', river: '#6f97b4', glint: '#d9e9f4', reed: '#b49358', plume: '#d8bf8a', elm: '#5a4b45', birch: '#f1eee6', mark: '#3a3330', hide: '#8a6a4a', roof: '#f7f9fb', slot: '#2a2220', flake: 0.9 };
  const { rnd, Jr } = k;
  // sky
  const gid = CU + 'sky';
  k.defs.push(`<linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">${P.sky.map((c, i) => `<stop offset="${i / (P.sky.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient><radialGradient id="${gid}g"><stop offset="0" stop-color="${night ? '#dfe6ff' : '#fff6dc'}" stop-opacity="${night ? 0.35 : 0.7}"/><stop offset="1" stop-color="${night ? '#dfe6ff' : '#fff6dc'}" stop-opacity="0"/></radialGradient>`);
  k.raw(`<rect x="-4" y="-4" width="${SW + 8}" height="${SHH + 8}" fill="url(#${gid})"/>`);
  if (night) {
    for (let i = 0; i < 34; i++) { const x = rnd() * SW, y = 4 + rnd() * 56, r = 0.4 + rnd() * 0.8; k.raw(dot(x, y, r, '#fdf6dc', f(0.5 + rnd() * 0.5))); }
    k.raw(`<circle cx="318" cy="30" r="40" fill="url(#${gid}g)"/><path d="M320 17A13.5 13.5 0 1 0 331 37A10.5 10.5 0 1 1 320 17Z" transform="translate(1 1.6)" fill="#0a0f26" opacity=".35"/><path d="M320 17A13.5 13.5 0 1 0 331 37A10.5 10.5 0 1 1 320 17Z" fill="#fbf1cf"/>`);
  } else {
    k.raw(`<circle cx="318" cy="32" r="46" fill="url(#${gid}g)"/>`);
    k.cut([[318 - 11, 32], [318, 21], [318 + 11, 32], [318, 43]], '#fdf1cc', { sh: 0, j: 0.3 });
    for (const [cx, cy, w] of [[70, 22, 46], [196, 14, 34]]) k.cut([[cx - w, cy + 3, 1], [cx - w * 0.6, cy - 2], [cx - w * 0.2, cy - 6], [cx + w * 0.3, cy - 4], [cx + w * 0.7, cy - 1], [cx + w, cy + 3, 1]], '#fbfbf8', { sh: 0.06, op: 0.8, j: 0.6 });
  }
  // far mountains: a snowy volcano and its ridges
  const peaks = [[250, 30, 0.72], [150, 50, 0.45], [64, 52, 0.5], [352, 55, 0.55]];
  const mY = x => Math.min(78, ...peaks.map(([px, py, s]) => py + s * (Math.sqrt((x - px) ** 2 + 30) - 5.5)));
  k.torn(mY, P.far, { rimC: shade(P.far, 0.25), so: 0.06, jag: 0.5, step: 4, rim: 1 });
  for (const [px, py, s, dep] of [[250, 30, 0.72, 15], [150, 50, 0.45, 7], [64, 52, 0.5, 6]]) {
    const w = dep / s, top = [], bot = [];
    for (let x = px - w; x <= px + w + 0.01; x += w / 6) top.push([x, mY(x) - 0.2]);
    for (let i = 1; i < 10; i++) { const x = px + w - (2 * w * i) / 10; bot.push([x, Math.max(mY(x) + 0.4, py + dep * (0.5 + 0.5 * (i % 2) * (0.5 + rnd())) + Jr(0.8))]); }
    k.cut([...top, ...bot], P.cap, { sh: 0, smooth: false, j: 0.2 });
  }
  // a thin plume of steam off the volcano, drifting with the wind
  k.raw(`<path d="M249 28.6q1 -4 6 -6.4t13 -3.6t16 -2.4" fill="none" stroke="${night ? '#8c99b6' : '#ffffff'}" stroke-width="2.6" stroke-linecap="round" opacity="${night ? 0.25 : 0.6}" filter="url(#${CU}pl)"/>`);
  k.defs.push(`<filter id="${CU}pl" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation=".9"/></filter>`);
  // the far woods: dark firs, and a band of bare purple-brown birch and larch in front
  const wood = (y0, fill, fir) => {
    const pts = [[-10, SHH]]; let x = -10;
    while (x < SW + 10) {
      if (fir) { const h = 3 + rnd() * 7, w = 1.6 + rnd() * 2; pts.push([x, y0 + Jr(0.8)], [x + w, y0 - h], [x + 2 * w, y0 + Jr(0.8)]); x += 2 * w + rnd() * 3; }
      else { const h = 3 + rnd() * 5, w = 7 + rnd() * 9; for (let i = 0; i <= 5; i++) pts.push([x + (w * i) / 5, y0 - Math.sin((i / 5) * Math.PI) * h + Jr(0.7)]); x += w * 0.75; }
    }
    pts.push([SW + 10, SHH]);
    k.raw(`<path d="M${pts.map(p => `${f(p[0])} ${f(p[1])}`).join('L')}Z" transform="translate(1 1.6)" fill="#1f1820" opacity=".1"/><path d="M${pts.map(p => `${f(p[0])} ${f(p[1])}`).join('L')}Z" fill="${fill}"/>`);
  };
  wood(80, P.fir, true);
  wood(85, P.bare, false);
  // the snowy marsh
  k.torn(x => 88 + Math.sin(x / 50) * 1.6, P.snow, { rimC: P.snowRim, so: 0.1, rim: 1.6 });
  k.line('M10 95q40 -3 90 0M150 94q50 -3 110 0M290 95q40 -2 80 0', P.shade, 1.4, 0.8);
  if (!night) { // cranes on the snow: a pair dancing, a few more feeding
    const C = { body: '#fbfaf6', dark: '#2a2624', red: '#d42d38', leg: '#3e3a37', bill: '#8f8f68' };
    // a loose flock out on the snowfield, standing and probing for food, the further ones smaller
    for (const [cx, cy, cs, cd, pose] of [[270, 93.4, 0.36, 1, 'stand'], [218, 93.2, 0.36, 1, 'feed'], [281, 94.8, 0.4, -1, 'feed'], [244, 94.2, 0.4, -1, 'walk'], [206, 95, 0.42, -1, 'feed'], [194, 94.2, 0.42, 1, 'stand'], [231, 95.6, 0.44, 1, 'stand'], [257, 96.6, 0.46, -1, 'feed'], [109, 94.2, 0.4, 1, 'stand'], [119, 96, 0.44, 1, 'feed'], [212, 99.6, 0.5, -1, 'stand']]) farCrane(k, cx, cy, cs, cd, pose, C);
    // and the dancing pair in front: one leaping with its wings flung up, its mate bowing
    farCrane(k, 148, 101.6, 1.2, 1, 'leap', C); farCrane(k, 176, 102.2, 1.2, -1, 'bowwings', C);
  }
  // the river that never freezes, steaming in the cold
  const rT = x => 104 + 5 * Math.sin(x / 62 + 0.6) + x * 0.025, rB = x => rT(x) + 13 + 3.6 * Math.sin(x / 47 + 1.4);
  const top = [], bot = [];
  for (let x = -10; x <= SW + 10; x += 8) { top.push([x, rT(x) + Jr(0.4)]); bot.unshift([x, rB(x) + Jr(0.4)]); }
  k.raw(`<path d="M${[...top, ...bot].map(p => `${f(p[0])} ${f(p[1])}`).join('L')}Z" fill="${P.river}"/>`);
  for (let i = 0; i < 26; i++) { const x = rnd() * SW, y = rT(x) + 3 + rnd() * (rB(x) - rT(x) - 6), l = 4 + rnd() * 12; k.line(`M${f(x)} ${f(y)}h${f(l)}`, P.glint, 0.8, f(0.35 + rnd() * 0.4)); }
  if (night) { k.line('M302 112h18M306 116h12M309 120h8M304 124h10', P.glint, 1.2, 0.75); } // the moon on the water
  // swans on the open water (day), cranes roosting in the shallows (night)
  // (the day's swans swim in front of the frost smoke, below, so their bodies are not lost in it)
  if (night) { const C = { body: '#c4cde0', dark: '#1d2540', leg: '#a3aecb', bill: '#6d7590', edge: '#8a96b2', op: 0.95, wade: P.glint }; farCrane(k, 222, 117.4, 0.84, 1, 'stand', C); farCrane(k, 239, 119, 0.84, -1, 'roost', C); farCrane(k, 258, 118.2, 0.84, -1, 'stand', C); }
  // the near bank
  k.torn(x => rB(x) + 0.5, P.snow, { rimC: P.snowRim, so: 0.14, rim: 1.6, jag: 0.8 });
  // frost smoke: long low hazy bands lying on the water, a few short curls lifting off (warm in the sunrise)
  const fog = night ? '#cfd8ea' : '#fbf8f3';
  k.defs.push(`<filter id="${CU}st" x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation="1.5"/></filter>`);
  let st = '';
  for (const [x0, x1, dy, th] of [[-12, 170, 3.4, 3.4], [120, 300, 5.8, 3], [250, 412, 3, 3.6], [30, 120, 10, 2.2]]) {
    const T = [], B = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12, x = x0 + (x1 - x0) * t, hw = th * Math.pow(Math.sin(t * Math.PI), 0.6); T.push([x, rT(x) + dy - hw - Jr(0.3)]); B.unshift([x, rT(x) + dy + hw * 0.7]); }
    st += `<path d="${pathD([...T, ...B])}" fill="${fog}"/>`;
  }
  for (const [x, l] of [[36, 8], [104, 6], [186, 9], [212, 7], [290, 6], [374, 8]]) { // a few curls rising and leaning in the breeze
    const y = rT(x) + 2.4;
    st += `<path d="M${f(x)} ${f(y)}q-2 -${f(l * 0.3)} .6 -${f(l * 0.55)}t1.4 -${f(l * 0.45)}" fill="none" stroke="${fog}" stroke-width="2" stroke-linecap="round"/>`;
  }
  k.raw(`<g filter="url(#${CU}st)" opacity="${night ? 0.32 : 0.85}">${st}</g>`);
  if (!night) { const S = { body: '#fbfaf6', wing: '#e9e5dc', bill: '#2a2624', yel: '#f3c623' }; farSwan(k, 228, 115.4, 1.45, S); farSwan(k, 249, 118.2, 1.3, S); farSwan(k, 268, 116.4, 1.45, S); }
  // the big riverside elm on the left (its low branch over the water), white birches and the hide on the right
  k.line('M44 133L47 104L49 84L50 70', '#1f1820', 7.4, 0.12, ' transform="translate(1.4 1.6)"');
  k.line('M44 133L47 104L49 84L50 70', P.elm, 7);
  const limbs = [[49, 86, 36, 70, 16, 58, 4], [50, 80, 66, 64, 92, 54, 4.2], [50, 72, 48, 52, 40, 30, 3.4], [50, 74, 60, 46, 74, 32, 2.6], [31, 66, 24, 52, 26, 40, 2], [74, 61, 88, 46, 104, 44, 1.8], [47, 104, 66, 98, 98, 100, 3], [26, 62, 16, 60, 6, 56, 1.4], [44, 44, 38, 34, 30, 26, 1.4], [67, 40, 72, 30, 80, 22, 1.2], [60, 70, 72, 76, 84, 74, 1.4]];
  for (const [x0, y0, cx, cy, x1, y1, w] of limbs) {
    const d = `M${x0} ${y0}Q${cx} ${cy} ${x1} ${y1}`;
    k.line(d, P.elm, w);
    if (w > 2.4) k.line(d, P.snowRim, 0.9, 0.95, ` transform="translate(0 ${f(-w / 2)})"`);
    const a0 = Math.atan2(y1 - cy, x1 - cx), low = y1 > 90; // a spray of fine twigs off the end (upward, the elm's vase shape)
    for (let i = 0; i < (low ? 2 : 4); i++) {
      const a = a0 + (i - 1.5) * 0.42 + Jr(0.12) - (low ? 0 : 0.25), l = 5 + rnd() * 6;
      const tw = `M${x1} ${y1}q${f(Math.cos(a) * l * 0.5)} ${f(Math.sin(a) * l * 0.5 - 1)} ${f(Math.cos(a) * l)} ${f(Math.sin(a) * l - 2)}`;
      k.line(tw, P.elm, 0.7, 0.85);
      k.line(tw, P.snowRim, 0.5, night ? 0.4 : 0.85, ' transform="translate(0 -.45)" stroke-dasharray="1.6 1"'); // hoar frost on the twigs
    }
    for (let i = 0; i < 2; i++) { const t = 0.45 + i * 0.25, px = (1 - t) ** 2 * x0 + 2 * t * (1 - t) * cx + t * t * x1, py = (1 - t) ** 2 * y0 + 2 * t * (1 - t) * cy + t * t * y1, a = -Math.PI / 2 + Jr(0.7), l = 4 + rnd() * 5; k.line(`M${f(px)} ${f(py)}l${f(Math.cos(a) * l)} ${f(Math.sin(a) * l)}`, P.elm, 0.7, 0.85); }
  }
  if (night) { // something very big on the low branch, with yellow eyes: a broad flat head, floppy ear tufts held out
    // sideways (not up, like a cat's ears), a small hooked bill, a tall shaggy bulk
    const OW = '#0d1220', tuft = 'M-4.4 -20.2C-7.4 -20.8 -10.4 -20 -12.2 -18L-10.6 -17.9L-11.8 -16L-9.4 -16.9L-9 -15.5L-6.8 -16.8Z';
    k.raw(`<g transform="translate(86 100.8) scale(1.12)"><path d="${tuft}" fill="${OW}"/><path d="${tuft}" transform="scale(-1 1)" fill="${OW}"/>` +
      `<path d="M-2.2 0L-1.4 4.6L1.4 4.6L2.2 0Z" fill="${OW}"/>` + // the tail hanging below the branch
      `<path d="M0 -20.8C4.8 -20.8 7.2 -19.4 7.2 -16.4C7 -14.2 6.4 -13 6.6 -12C8.2 -9 8.4 -4.6 7.2 -1.4L5.4 .6L3.8 -.4L1.8 .8L0 -.2L-1.8 .8L-3.8 -.4L-5.4 .6L-7.2 -1.4C-8.4 -4.6 -8.2 -9 -6.6 -12C-6.4 -13 -7 -14.2 -7.2 -16.4C-7.2 -19.4 -4.8 -20.8 0 -20.8Z" fill="${OW}"/>` +
      `<path d="M6 -19.4C7.2 -18 7.2 -16.2 7 -14.6M6.8 -11.6C8.2 -9 8.4 -5 7.4 -2" fill="none" stroke="#8c99b6" stroke-width=".55" stroke-linecap="round" opacity=".55"/>` +
      `<path d="M-4.8 -17.3L0 -18.3L4.8 -17.3" fill="none" stroke="#2a3248" stroke-width=".6" stroke-linecap="round" stroke-linejoin="round"/>` + // a shallow brow over the eyes
      `<path d="M-1.2 -13.4L1.2 -13.4L0 -10.6Z" fill="#4a5268"/>` + // the bill, pointing down
      `<path d="M-4.4 -7L-3.6 -4.6M-1.4 -7.4L-.8 -4.8M1.4 -7.4L.8 -4.8M4.4 -7L3.6 -4.6M-3 -3.4L-2.4 -1.2M0 -3.6V-1.2M3 -3.4L2.4 -1.2" stroke="#1f2638" stroke-width=".6" stroke-linecap="round"/>` +
      dot(-2.7, -15.4, 1.15, '#f6c431') + dot(2.7, -15.4, 1.15, '#f6c431') + dot(-2.7, -15.4, 0.5, OW) + dot(2.7, -15.4, 0.5, OW) + '</g>');
  }
  for (const [x, wd, top2] of [[352, 4.6, 10], [367, 3.6, 22], [383, 5.4, 4]]) {
    k.cut([[x - wd / 2, 136, 1], [x - wd * 0.4, top2, 1], [x + wd * 0.4, top2, 1], [x + wd / 2, 136, 1]], P.birch, { smooth: false, j: 0.2, sh: 0.18 });
    for (let y = top2 + 6; y < 132; y += 6 + rnd() * 7) k.line(`M${f(x - wd * 0.45 + rnd())} ${f(y)}h${f(wd * (0.3 + rnd() * 0.5))}`, P.mark, 0.9 + rnd() * 0.6, 0.85);
    k.raw(`<path d="M${f(x - wd / 2)} ${f(top2 + 30)}l${f(wd * 0.5)} 2l${f(-wd * 0.5)} 2z" fill="${P.mark}"/>`);
    for (let i = 0; i < 6; i++) { const y0 = top2 + 4 + i * 6, s2 = i % 2 ? 1 : -1; k.line(`M${x} ${f(y0)}q${f(s2 * 5)} -3 ${f(s2 * (8 + rnd() * 6))} -${f(6 + rnd() * 6)}`, night ? '#3a3346' : '#7d6a6e', 0.7, 0.85); }
  }
  // the hide: a plank hut on the bank with a long viewing slot (and someone's long lens poking out of it)
  k.cut([[298, 125, 1], [298.6, 104, 1], [333.4, 104, 1], [334, 125, 1]], P.hide, { smooth: false, j: 0.3 });
  for (let x = 302; x < 333; x += 4.4) k.line(`M${f(x)} 105V124`, shade(P.hide, -0.3), 0.6, 0.7);
  k.raw(`<rect x="303" y="109.4" width="25" height="4.4" rx=".6" fill="${P.slot}"/>`);
  if (night) k.raw(`<circle cx="315" cy="111.6" r="16" fill="url(#${CU}hw)"/>`), k.defs.push(`<radialGradient id="${CU}hw"><stop offset="0" stop-color="#ffd98a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>`);
  else k.raw(`<rect x="320" y="110.2" width="6.4" height="2.8" rx=".8" fill="#3e3c3c"/><circle cx="326.6" cy="111.6" r="1.5" fill="#2a2828" stroke="#6a6a70" stroke-width=".4"/>`);
  k.cut([[293.4, 106.6, 1], [315.6, 95.4], [338.6, 106, 1], [333, 107.4], [316, 99.6], [299, 107.6]], shade(P.hide, -0.35), { smooth: false, j: 0.2 });
  k.cut([[294, 105.2], [304, 98.6], [315.6, 94], [327, 98.4], [338, 104.6], [330, 104.4], [316, 97.8], [301, 104.8]], P.roof, { sh: 0.08, j: 0.3 });
  k.cut([[292, 127], [298, 122.4], [310, 123.6], [334, 122.4], [342, 127]], P.snow, { sh: 0, j: 0.3 });
  // reeds along the near bank
  const reeds = (x0, x1, n) => {
    for (let i = 0; i < n; i++) {
      const x = x0 + ((x1 - x0) * i) / n + Jr(3), base = 142 + rnd() * 4, h = 14 + rnd() * 18, lean = Jr(5) + 1.5;
      const tx = x + lean, ty = base - h;
      k.line(`M${f(x)} ${f(base)}Q${f(x + lean * 0.2)} ${f(base - h * 0.6)} ${f(tx)} ${f(ty)}`, P.reed, 0.9 + rnd() * 0.5);
      if (rnd() < 0.7) k.raw(`<ellipse cx="${f(tx + lean * 0.12)}" cy="${f(ty - 2.6)}" rx="1.4" ry="3.6" transform="rotate(${f(lean * 5 + 10)} ${f(tx)} ${f(ty)})" fill="${P.plume}"/>`);
      if (rnd() < 0.5) k.line(`M${f(x + lean * 0.1)} ${f(base - h * 0.4)}q${f(4 + rnd() * 3)} -2 ${f(7 + rnd() * 4)} ${f(1 + rnd() * 3)}`, P.reed, 0.8, 0.9);
    }
  };
  reeds(-4, 120, 26); reeds(254, 300, 9); reeds(336, 404, 14);
  k.torn(x => 140 + Math.sin(x / 33) * 1.8, P.snow, { rimC: P.snowRim, so: 0.12, rim: 1.6 });
  // snow in the air
  for (let i = 0; i < 40; i++) k.raw(dot(rnd() * SW, rnd() * 140, 0.5 + rnd() * 1, '#fff', f((0.5 + rnd() * 0.5) * P.flake)));
}
// ── Andean Antpitta Farm: the cloud forest ──
/** a bromeliad: a rosette of stiff strap leaves fanning up from (x, y), a red flower spike in the middle */
function bromeliad(k, x, y, s, leaf, red, dir = 1) {
  const { rnd } = k;
  let g = '';
  for (const a of [-150, -128, -108, -90, -72, -52, -30]) {
    const r = ((a + (rnd() - 0.5) * 10) * Math.PI) / 180, l = (a === -90 ? 9 : 7.4 + rnd() * 2) * s, c = Math.cos(r), sn = Math.sin(r), w = 1.3 * s;
    const tip = [x + c * l + (c > 0 ? 1 : -1) * s * 1.6, y + sn * l + s * 1.8];
    g += `<path d="M${f(x - sn * w)} ${f(y + c * w)}Q${f(x + c * l * 0.6 - sn * w)} ${f(y + sn * l * 0.62 + c * w)} ${f(tip[0])} ${f(tip[1])}Q${f(x + c * l * 0.6 + sn * w)} ${f(y + sn * l * 0.62 - c * w)} ${f(x + sn * w)} ${f(y - c * w)}Z" fill="${a % 4 ? leaf : shade(leaf, -0.15)}"/>`;
  }
  if (red) g += `<path d="M${f(x - 1.2 * s)} ${f(y)}L${f(x + dir * 0.6 * s)} ${f(y - 7 * s)}L${f(x + 1.6 * s)} ${f(y)}Z" fill="${red}"/>` + dot(x + dir * 0.5 * s, y - 6.4 * s, 0.9 * s, shade(red, 0.3));
  k.raw(g);
}
/** a tree fern: a stout shaggy trunk, a short brown skirt of dead fronds under the crown, and a broad flat-topped
 *  umbrella of long lacy fronds (a few rising over the top, the rest spread flat and drooping at the tips), each leaflet
 *  longest at the frond's base; fiddleheads uncurling in the middle. The crown leans `lean` units from the trunk's foot. */
function treeFern(k, x, y0, y1, s, trunk, frond, op, lean = 0, night = false) {
  const { rnd, Jr } = k;
  const cx = x + lean, dead = night ? '#1c2220' : '#8a6a48', scar = shade(trunk, -0.3); // (dead fronds: rusty brown, or dark at night)
  let g = `<path d="M${f(x)} ${f(y0)}Q${f(x + lean * 0.3 + Jr(2))} ${f((y0 + y1) / 2)} ${f(cx)} ${f(y1)}" fill="none" stroke="${trunk}" stroke-width="${f(4 * s)}" stroke-linecap="round"/>`;
  let tk = ''; // leaf-base scars up the trunk
  for (let y = y1 + 9 * s; y < y0 - 2; y += 3.2 * s) { const t = (y - y1) / (y0 - y1), tx = cx + (x - cx) * t; tk += `M${f(tx - 1.4 * s)} ${f(y)}l${f(1.4 * s)} ${f(0.9 * s)}l${f(1.4 * s)} ${f(-0.9 * s)}`; }
  g += `<path d="${tk}" fill="none" stroke="${scar}" stroke-width="${f(0.6 * s)}" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/>`;
  let sk = ''; // the skirt of dead fronds, hanging down the trunk
  for (let i = 0; i < 5; i++) { const dx = (i - 2) * 1.2 * s + Jr(0.3 * s), l = (3.6 + rnd() * 2.6) * s; sk += `M${f(cx + dx * 0.6)} ${f(y1 + 0.6 * s)}q${f(dx * 0.8)} ${f(l * 0.4)} ${f(dx * 0.7 + Jr(0.8 * s))} ${f(l)}`; }
  g += `<path d="${sk}" fill="none" stroke="${dead}" stroke-width="${f(1 * s)}" stroke-linecap="round"/>`;
  for (const a of [-188, -174, -160, -146, -132, -118, -106, -96, -84, -74, -62, -48, -34, -20, -6, 8]) {
    const r = ((a + Jr(5)) * Math.PI) / 180, c = Math.cos(r), sn = Math.sin(r), up = a > -110 && a < -70, l = (up ? 18 + rnd() * 4 : 24 + rnd() * 6) * s, flatness = 1 + sn * 0.5;
    const side = a < -90 ? -1 : 1, q = Math.min(1, Math.abs(a + 90) / 20);
    // up and out, then drooping; the rising ones arch over the top of the crown and level off, so it is flat-topped
    const p1 = up ? [cx + side * l * (0.08 + 0.22 * q), y1 - l * (0.4 - 0.04 * q)] : [cx + c * l * 0.5, y1 + sn * l * 0.5 - 2.4 * s];
    const p2 = up ? [cx + side * l * (0.5 + 0.36 * q), y1 - l * (0.2 - 0.1 * q)] : [cx + c * l, y1 + sn * l * 0.3 + l * 0.17 * flatness];
    let lf = '';
    for (let t = 0.1; t < 0.97; t += 0.05) {
      const px = (1 - t) ** 2 * cx + 2 * t * (1 - t) * p1[0] + t * t * p2[0], py = (1 - t) ** 2 * y1 + 2 * t * (1 - t) * p1[1] + t * t * p2[1];
      const dx = 2 * (1 - t) * (p1[0] - cx) + 2 * t * (p2[0] - p1[0]), dy = 2 * (1 - t) * (p1[1] - y1) + 2 * t * (p2[1] - p1[1]), L = Math.hypot(dx, dy), ll = 4.4 * s * Math.sin(Math.PI * (0.1 + t * 0.86)) ** 0.7 + 0.3 * s; // a lacy lance: leaflets longest a third of the way out
      lf += `M${f(px - (dy / L) * ll + (dx / L) * ll * 0.45)} ${f(py + (dx / L) * ll + (dy / L) * ll * 0.45)}L${f(px)} ${f(py)}L${f(px + (dy / L) * ll + (dx / L) * ll * 0.45)} ${f(py - (dx / L) * ll + (dy / L) * ll * 0.45)}`;
    }
    g += `<path d="M${f(cx)} ${f(y1)}Q${f(p1[0])} ${f(p1[1])} ${f(p2[0])} ${f(p2[1])}" fill="none" stroke="${frond}" stroke-width="${f(0.9 * s)}" stroke-linecap="round"/><path d="${lf}" fill="none" stroke="${frond}" stroke-width="${f(0.68 * s)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  for (const [dx, h, d] of [[-1.6, 5.6, -1], [0.6, 7, 1], [2.2, 4.4, 1]]) { // fiddleheads uncurling in the crown
    const bx = cx + dx * s, ty = y1 - h * s;
    g += `<path d="M${f(bx)} ${f(y1)}Q${f(bx - d * 0.6 * s)} ${f(y1 - h * 0.6 * s)} ${f(bx + d * 0.4 * s)} ${f(ty)}q${f(d * 1.6 * s)} ${f(-0.6 * s)} ${f(d * 1.6 * s)} ${f(1.2 * s)}q${f(-d * 0.2 * s)} ${f(1 * s)} ${f(-d * 1.1 * s)} ${f(0.3 * s)}" fill="none" stroke="${night ? shade(frond, -0.2) : shade(frond, 0.12)}" stroke-width="${f(1 * s)}" stroke-linecap="round"/>`;
  }
  k.raw(`<g${op ? ` opacity="${op}"` : ''}>${g}</g>`);
}
// little far-off birds of the farm, feet (or the hover point) at (x, y), facing right unless d = -1, 1 unit = s px
function farBird(k, kind, x, y, s, d = 1, night = false) {
  let g = '';
  const E = (cx, cy, rx, ry, col, r = 0) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"${r ? ` transform="rotate(${r} ${cx} ${cy})"` : ''} fill="${col}"/>`;
  const L = (d0, col, w) => `<path d="${d0}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (kind === 'antpitta') { // Maria: an upright rufous egg, finely barred, grey-capped, on long pale legs, a heavy blunt bill
    g += L('M-1.5 -5.4L-2.1 0M1.7 -5.4L2.5 0M-2.1 0h-1.7M-2.1 0h2.1M2.5 0h2.1M2.5 0h-1.5', '#bdb3ab', 1.2);
    const egg = (k0) => `M${f(.2 * k0)} ${f(-19.4 - .4 * k0)}C${f(3.8 + .4 * k0)} ${f(-19.4 - .4 * k0)} ${f(5.6 + .4 * k0)} -14 ${f(5.4 + .4 * k0)} -10C${f(5.2 + .4 * k0)} ${f(-5.6 + .4 * k0)} 3 ${f(-4.2 + .4 * k0)} 0 ${f(-4.2 + .4 * k0)}C-3 ${f(-4.2 + .4 * k0)} ${f(-5.6 - .4 * k0)} ${f(-5.6 + .4 * k0)} ${f(-5.6 - .4 * k0)} -10C${f(-5.6 - .4 * k0)} -14 ${f(-3.6 - .4 * k0)} ${f(-19.4 - .4 * k0)} ${f(.2 * k0)} ${f(-19.4 - .4 * k0)}Z`;
    g += `<path d="${egg(1)}" fill="#2a1f1a"/><path d="${egg(0)}" fill="#b2582c"/>` +
      `<path d="M-5 -15.6Q-3.4 -19.4 .8 -19.2Q3.8 -18.8 4.4 -16.4Q1 -17.2 -1.4 -15Q-3.8 -12.6 -5.2 -10.6Z" fill="#8c8b7c"/>` + E(-3.2, -10.8, 2.2, 4.4, '#6f6040', -8) +
      L('M-1.6 -12.4q2 -.8 4.4 0M-2.2 -10.2q2.2 -.8 4.6 0M-2 -8q2 -.8 4.4 0M-1.4 -5.9q1.6 -.6 3.2 0', '#3a2216', 0.4) +
      `<path d="M4.1 -17.3L7.1 -16.4Q8 -15.7 7.3 -14.9L4.3 -13.6Z" fill="#2f2a28"/><path d="M4.3 -15.3L7.6 -15.2L7.3 -14.9L4.3 -13.6Z" fill="#6b625c"/>` +
      `<circle cx="2.4" cy="-15.8" r=".8" fill="#1f1814"/><circle cx="2.2" cy="-16.1" r=".28" fill="#fff"/>`;
  } else if (kind === 'cock') { // a blaze of orange, bowing: the big rounded half-disc crest bulging forward over the bill
    // (just its yellow tip showing), the black wing with its grey tertials, black tail
    g += `<path d="M-4 -3L-6.6 3.4L-4.6 3.8L-2 -1.6Z" fill="#211c1d"/>` + `<path d="M7.4 -7.4L9.6 -6.5L7.2 -6Z" fill="#eec456"/>` +
      `<path d="M-6.2 -3C-6 -6.6 -3.4 -9.2 -.8 -11.4C1.2 -13.2 3 -15.6 6.2 -15.6Q9 -15.2 9.9 -11.8Q10.3 -9.2 8.8 -7.2Q7.2 -6.3 5.4 -6Q4.2 -5 3.2 -3Q1.2 .4 -2.4 .2Q-5.8 0 -6.2 -3Z" fill="#f0611c" stroke="#b9420f" stroke-width=".35"/>` +
      L('M3 -8.6Q6 -7.6 8.8 -7.2', '#c84c14', 0.35) +
      `<path d="M2.6 -6.6Q-1 -8.4 -4 -6.6Q-6 -4.4 -6.4 -1.4Q-2 -3 2 -4.4Z" fill="#211c1d"/><path d="M-1 -6.4Q-3.4 -6.2 -4.6 -4.2L-1.6 -4.8Z" fill="#bfc2c4"/>` + `<circle cx="6.6" cy="-9" r=".55" fill="#f7c463"/>` + L('M-.6 .2v1.6M1 0v1.6', '#f2a62a', 0.5);
  } else if (kind === 'toucan') { // perched upright: black cap, blue-grey front, olive back, the big black-and-red bill with its yellow plate
    g += `<path d="M-3 -4L-5.4 4.8L-3.6 5.2L-1 -2Z" fill="#2b2a2b"/>` + E(0, -9, 3.6, 6.4, '#a9bccd', 8) + `<path d="M-3.4 -11Q-3 -16 .6 -16.4Q2.6 -16.2 3 -14.2Q.4 -14.6 -1 -12Q-2.2 -8 -3 -5Z" fill="#1f1c1d"/>` +
      E(-1.6, -7.6, 2.2, 4.6, '#6c5c37', 10) + `<path d="M2.6 -15.6Q8 -16 11.4 -12.6L11 -12Q7 -13.2 2.8 -12.4Z" fill="#1f1c1d"/><path d="M2.6 -15.4Q3.6 -15.6 4.2 -15.4L4.2 -12.6L2.8 -12.4Z" fill="#8e1f26"/><path d="M4.6 -15.4L6.6 -15.3L6.6 -14.3L4.6 -14.2Z" fill="#f1e08a"/>` +
      `<circle cx="1.6" cy="-14" r=".55" fill="#3a1a14"/>` + E(-0.4, -3.2, 1.4, 1, '#cf2a2f');
  } else { // a hummingbird on whirring wings, tilted up at the feeder: the farm's own feeder birds, 'violetear' (all
    // green, a violet patch from the eye down over the ear) and 'coronet' (dark green above, rufous-chestnut below, a buff
    // tail); 'swordbill' with its bill up into a flower; 'spatuletail' small, trailing two long crossing wires and rackets
    const nk = night ? '#0c111c' : null, wg = nk || '#5f5a62';
    const body = nk || { swordbill: '#5a8a3a', coronet: '#2f6a46', violetear: '#3f9a5c' }[kind] || '#3f8f6a';
    const tail = nk || { spatuletail: '#3b4fa6', coronet: '#c98a4a' }[kind] || body;
    let h = `<path d="M-.6 -2.2L-7.4 -7.6L-6.6 -6L-2.6 -1.4Z" fill="${wg}" opacity="${night ? 1 : 0.8}"/><path d="M0 -2.6L-3 -9.6L-1.6 -9.4L.8 -2.4Z" fill="${wg}" opacity="${night ? 0.9 : 0.95}"/>` +
      `<path d="M-4.2 2.2Q-4.4 -1 -1.4 -2.8Q1.4 -4.4 2.8 -4.2Q4.4 -4 4.2 -2.4Q4 -1 1.6 .4Q-1.4 2 -4.2 2.2Z" fill="${body}"/>` +
      (kind === 'swordbill' ? L('M4 -3.6L12.6 -10.4', nk || '#1e1a19', 0.55) : L('M4.2 -3.2L7.8 -3.6', nk || '#1e1a19', 0.5)) +
      `<path d="M-4 1.6L-7 3.6L-4.6 4L-2.8 2.2Z" fill="${tail}"/>`;
    if (!night) {
      if (kind === 'coronet') h += `<path d="M3.8 -2.2Q3.2 -.2 1 .8Q-1.4 1.8 -3.8 2.1Q-1.4 2.6 1.6 1.4Q3.8 .2 4.2 -1.6Z" fill="#b8602c"/>`;
      if (kind === 'violetear') h += `<path d="M3.6 -3.4Q2 -3.4 1.2 -1.8Q2.6 -1 3.8 -1.8Q4 -2.6 3.6 -3.4Z" fill="#6c52d6"/>` + `<path d="M-4.6 3.6L-6.6 3.4L-5.8 2.6Z" fill="#26402e"/>`;
      if (kind === 'swordbill') h += `<path d="M2.4 -1.6Q1.2 .2 -1 1Q1.6 .8 3 -.8Z" fill="#2c5638"/><path d="M2.9 -4.1Q4 -3.8 3.9 -2.9Q3 -3.4 2.4 -3.2Z" fill="#866a34"/>`;
      h += dot(2.6, -2.9, 0.45, '#1f1814');
    }
    if (kind === 'spatuletail') { // the body drawn at 0.8 about the head; the wires about twice its length, crossing once
      // just below the tail, then swinging apart to the rackets hanging low on either side
      g += L('M-3.2 .6C-3 3.6 -2.4 6 -1.2 8.2C.6 11.6 3.6 14.4 7.6 14.2M-2.2 .6C-2.4 3.6 -2.8 6 -3.6 8.2C-5 11.6 -8 14.2 -12 14', nk || '#1c1a1e', 0.45) +
        E(8.8, 14.1, 1.3, 1, nk || '#4a42b6', -4) + E(-13.2, 13.9, 1.3, 1, nk || '#4a42b6', 4);
      g += `<g transform="matrix(.8 0 0 .8 .52 -.6)">${h}</g>`;
    } else g += h;
  }
  k.raw(`<g transform="translate(${f(x)} ${f(y)}) scale(${f(s * d)} ${f(s)})">${g}</g>`);
}

function andesFarm(k, night) {
  const P = night
    ? { sky: ['#18202e', '#28354a', '#4a5868'], dawn: '#8d8aa0', far: '#3a4757', far2: '#33404e', mid: '#2c3945', can: '#22303a', canL: '#2c3c44', fern: '#2a3a3a', fernT: '#1d2526', mist: '#8796a8', mistOp: 0.42, ground: '#22312d', groundL: '#2b3b34', trail: '#3a3634', trailL: '#4a4440', wood: '#3b3230', woodL: '#4a3e3a', brom: '#2e3f36', red: '#6a3038', moss: '#30423a', trunk: '#241e20', leaf: '#2c3c34' }
    : { sky: ['#bfd5cc', '#dce7dc', '#f0efe1'], dawn: '#fff6dc', far: '#a9c3b6', far2: '#93b19f', mid: '#77997d', can: '#557d4f', canL: '#6f9a5c', fern: '#4f7a3e', fernT: '#4a3a2e', mist: '#f6f7f1', mistOp: 0.8, ground: '#6c9845', groundL: '#86ad58', trail: '#7a5a3e', trailL: '#9a7752', wood: '#8a6446', woodL: '#a98060', brom: '#6f9a46', red: '#d8323c', moss: '#7da84a', trunk: '#5a4636', leaf: '#5f8f3e' };
  const { rnd, Jr } = k;
  const gid = CU + 'sky';
  k.defs.push(`<linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">${P.sky.map((c, i) => `<stop offset="${i / (P.sky.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient><radialGradient id="${gid}g"><stop offset="0" stop-color="${P.dawn}" stop-opacity="${night ? 0.4 : 0.8}"/><stop offset="1" stop-color="${P.dawn}" stop-opacity="0"/></radialGradient>`);
  k.defs.push(`<filter id="${CU}mi" x="-10%" y="-80%" width="120%" height="260%"><feGaussianBlur stdDeviation="2.2"/></filter>`);
  k.raw(`<rect x="-4" y="-4" width="${SW + 8}" height="${SHH + 8}" fill="url(#${gid})"/>`);
  if (night) { // the last stars through a gap in the cloud, and the first grey light behind the ridges
    for (let i = 0; i < 16; i++) k.raw(dot(20 + rnd() * 220, 4 + rnd() * 26, 0.35 + rnd() * 0.6, '#e8ecf6', f(0.35 + rnd() * 0.45)));
    k.raw(`<ellipse cx="300" cy="44" rx="120" ry="30" fill="url(#${gid}g)"/>`);
  } else k.raw(`<circle cx="292" cy="30" r="52" fill="url(#${gid}g)"/><circle cx="292" cy="30" r="9" fill="#fffaf0" opacity=".85"/>`);
  // mist: soft, blurred bands lying in the valleys
  const mist = (bands, op) => {
    let st = '';
    for (const [x0, x1, y, th] of bands) {
      const T = [], B = [];
      for (let i = 0; i <= 10; i++) { const t = i / 10, x = x0 + (x1 - x0) * t, hw = th * Math.pow(Math.sin(t * Math.PI), 0.7); T.push([x, y - hw + Jr(0.5)]); B.unshift([x, y + hw * 0.8]); }
      st += `<path d="${pathD([...T, ...B])}" fill="${P.mist}"/>`;
    }
    k.raw(`<g filter="url(#${CU}mi)" opacity="${f(op)}">${st}</g>`);
  };
  // the far ridges of the Andes: steep, sharp-backed, one behind another
  const ridge = (peaks, cap) => x => Math.min(cap, ...peaks.map(([px, py, sl]) => py + sl * Math.abs(x - px) + Math.sin(x / 7 + px) * 0.8));
  k.torn(ridge([[30, 30, 0.9], [128, 20, 1.05], [214, 36, 0.8], [318, 16, 1.1], [404, 30, 0.95]], 82), P.far, { rimC: shade(P.far, 0.25), so: 0.05, jag: 0.4, step: 4, rim: 1 });
  mist([[-20, 160, 50, 5], [180, 420, 46, 6]], P.mistOp * 0.8);
  k.torn(ridge([[70, 44, 0.75], [176, 48, 0.7], [262, 40, 0.8], [372, 50, 0.7]], 86), P.far2, { rimC: shade(P.far2, 0.2), so: 0.06, jag: 1.1, step: 3, rim: 1 });
  mist([[-20, 120, 64, 4], [100, 300, 68, 5], [260, 420, 62, 4]], P.mistOp);
  // the near slope of forest: a lumpy line of crowns
  const crowns = (y0, amp, fill, rimC) => k.torn(x => y0 - Math.abs(Math.sin(x / 9.5 + Math.sin(x / 31) * 2)) * amp - Math.sin(x / 70) * 3, fill, { rimC, so: 0.08, jag: 0.4, step: 2.5, rim: 1.2 });
  crowns(80, 5, P.mid, shade(P.mid, 0.15));
  // tree ferns standing up above the canopy
  for (const [x, y1, s, lean] of [[104, 58, 0.95, -3], [131, 71, 0.68, 2], [189, 66, 0.8, 4], [256, 56, 1, -2], [279, 72, 0.62, 3]]) treeFern(k, x, 92, y1, s, night ? '#22302f' : '#5b5240', night ? '#33463f' : '#5f8a4a', night ? 1 : 0.92, lean, night);
  crowns(94, 7, P.can, P.canL);
  mist([[40, 200, 88, 3], [230, 330, 90, 3]], P.mistOp * 0.7);
  // the farm's clearing: a steep green slope down to the front, a muddy trail zig-zagging up it
  const gY = x => 104 + Math.sin(x / 46) * 3 - x * 0.012;
  k.torn(gY, P.ground, { rimC: P.groundL, so: 0.12, rim: 1.4 });
  const tr = [[176, 152], [168, 140], [178, 128], [200, 120], [212, 112], [214, 104.6]];
  const tl = [], trr = [], tw = i => 1.4 + (tr.length - 1 - i) * 1.7;
  tr.forEach(([x, y], i) => { const w = tw(i); tl.push([x - w, y]); trr.unshift([x + w, y]); });
  k.cut([...tl, [214, 103.4, 1], ...trr], P.trail, { sh: 0.1, j: 0.4 });
  k.line('M171 146q3 -6 9 -13M192 122q8 -3 15 -8', P.trailL, 0.8, 0.6);
  for (const [i, u] of [[0, 0.45], [1, 0.55], [2, 0.6], [3, 0.4]]) { // log steps set across the trail
    const [x0, y0] = tr[i], [x1, y1] = tr[i + 1], x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u, w = tw(i + u) + 1.2;
    k.line(`M${f(x - w)} ${f(y)}L${f(x + w)} ${f(y)}`, P.wood, 2.2);
    k.line(`M${f(x - w + 0.6)} ${f(y - 0.5)}L${f(x + w - 0.6)} ${f(y - 0.5)}`, P.woodL, 0.7, 0.9);
    k.raw(dot(x + w, y, 1.05, P.woodL) + dot(x + w, y, 0.45, P.wood));
  }
  // the wooden bench beside the trail, and the worm dish on the ground in front of it
  k.line('M228.4 108.6v8.6M259 107v8.6', P.wood, 2.2);
  k.cut([[224, 107.6, 1], [262, 105.6, 1], [262.4, 108.4, 1], [224.2, 110.6, 1]], P.woodL, { smooth: false, j: 0.2, sh: 0.18 });
  k.cut([[225, 98.6, 1], [261.4, 96.6, 1], [261.6, 99.4, 1], [225.2, 101.4, 1]], P.wood, { smooth: false, j: 0.2, sh: 0.1 });
  k.line('M228 101.4v5.6M258.6 99.4v5.6', P.wood, 1.4);
  k.raw(`<path d="M190.6 117.6Q191 121 196.6 121Q202.2 121 202.6 117.6Z" fill="${night ? '#3a4656' : '#5b87b3'}"/><ellipse cx="196.6" cy="117.6" rx="6" ry="1.5" fill="${night ? '#4b5868' : '#7aa3cc'}"/><ellipse cx="196.6" cy="117.6" rx="4.6" ry="1" fill="${night ? '#3a3230' : '#6b4630'}"/>`);
  if (!night) {
    k.line('M194 117.4q1.4 -1 2.6 0t2.6 0M195 118q1.2 .6 2.6 -.2', '#d88a84', 0.7);
    farBird(k, 'antpitta', 210, 121, 0.98, -1); // Maria, come out for her worms
  }
  // the feeder shed on the right: posts, a tin roof, hummingbird feeders hanging from the eaves
  k.cut([[312, 120, 1], [312.6, 86, 1], [315.4, 86, 1], [315.6, 120, 1]], P.wood, { smooth: false, j: 0.2 });
  k.cut([[382, 118, 1], [382.4, 84, 1], [385.2, 84, 1], [385.6, 118, 1]], P.wood, { smooth: false, j: 0.2 });
  k.cut([[304, 89, 1], [348, 74, 1], [394, 86, 1], [392, 89.4, 1], [348, 78.4, 1], [306, 92.4, 1]], night ? '#4e5a66' : '#b5bfc4', { smooth: false, j: 0.2, sh: 0.2 });
  for (let x = 312; x < 390; x += 5) k.line(`M${x} ${f(x < 348 ? 89.6 - (x - 306) * 0.33 : 76.6 + (x - 348) * 0.24)}l0 2.2`, night ? '#3c4652' : '#8f9a9f', 0.6, 0.8);
  if (night) { // a lamp under the eaves, the feeders and the dripping leaves round it lit warm
    k.defs.push(`<radialGradient id="${CU}lp"><stop offset="0" stop-color="#ffd98a" stop-opacity=".75"/><stop offset=".45" stop-color="#ffc870" stop-opacity=".28"/><stop offset="1" stop-color="#ffc870" stop-opacity="0"/></radialGradient>`);
    k.raw(`<circle cx="356" cy="88" r="34" fill="url(#${CU}lp)"/>`);
    k.line('M356 79v4', '#2a2624', 0.6);
    k.raw(`<path d="M353.4 83h5.2l-.8 5.4h-3.6Z" fill="#ffe7a8" stroke="#3a302a" stroke-width=".6"/><path d="M353 82.6h6" stroke="#3a302a" stroke-width="1" stroke-linecap="round"/>`);
  }
  const feeder = (x, y) => { // a hanger, a clear bottle of red-tinted nectar, the red base with yellow flower ports
    k.line(`M${x} ${y - 9}v3`, night ? '#1d1a1a' : '#3a3634', 0.5);
    k.raw(`<path d="M${f(x - 2.2)} ${y - 6}h4.4l.4 5.6h-5.2Z" fill="${night ? '#c99a7a' : '#f4d6d0'}" opacity=".9" stroke="${night ? '#6a4a3a' : '#c08a80'}" stroke-width=".4"/>` +
      `<ellipse cx="${x}" cy="${y}" rx="5.4" ry="1.7" fill="${night ? '#8a3a30' : '#d8323c'}"/><ellipse cx="${x}" cy="${f(y - 0.5)}" rx="5.4" ry="1.1" fill="${night ? '#a64a3a' : '#ec5a5a'}"/>` +
      [-3.6, 0, 3.6].map(dx => dot(x + dx, y - 0.4, 0.75, night ? '#d6b45a' : '#f6d33a')).join(''));
  };
  feeder(330, 94); feeder(356, 98); feeder(372, 92.4);
  if (night) farBird(k, 'spatuletail', 344, 101, 0.65, 1, true); // something tiny, hovering in the lamplight, trailing two discs
  else { farBird(k, 'violetear', 322, 99.6, 0.9, 1); farBird(k, 'coronet', 347, 103.6, 0.85, 1); farBird(k, 'violetear', 381, 97.6, 0.9, -1); farBird(k, 'swordbill', 366, 109, 0.9, -1); }
  // the big mossy tree on the left, hung with bromeliads and moss, a branch out over the clearing
  const T = P.trunk;
  k.line('M28 150L30 110L27 70L31 30L29 -6', '#1f1820', 10.4, 0.12, ' transform="translate(1.6 1.6)"');
  k.line('M28 150L30 110L27 70L31 30L29 -6', T, 10);
  k.line('M30.6 140L32.6 110L30 76L33.6 40L32 0', P.moss, 3.4, 0.9);
  k.line('M30 66Q60 58 98 62', T, 4.4); k.line('M30 64.4Q60 56.4 98 60.6', P.moss, 1.8, 0.95);
  k.line('M31 50Q52 40 74 42', T, 3); k.line('M31 48.8Q52 38.8 74 40.8', P.moss, 1.3, 0.9);
  for (const [x, y, l] of [[44, 61.4, 7], [56, 59.6, 10], [70, 59.4, 6], [86, 60.6, 9], [44, 45.6, 8], [64, 42.4, 5], [24, 36, 9], [35, 92, 6]]) k.line(`M${x} ${y}q${f(Jr(1))} ${f(l * 0.5)} ${f(Jr(1.4))} ${l}`, night ? '#4a5a52' : '#9ab06a', 0.8, 0.85);
  bromeliad(k, 40, 62.2, 0.85, P.brom, P.red); bromeliad(k, 22, 32, 0.9, P.brom, P.red, -1); bromeliad(k, 68, 41.4, 0.75, P.brom, night ? '' : '#e0812e');
  if (!night) { farBird(k, 'cock', 80, 59.6, 0.9, -1); farBird(k, 'toucan', 52, 43.4, 1.35, 1); }
  // the front: tree-fern fronds and bromeliads along the bottom, a big fern leaning in from the right edge
  k.torn(x => 138 + Math.sin(x / 27) * 2.2, P.groundL, { rimC: shade(P.groundL, 0.2), so: 0.12, rim: 1.2 });
  for (const [x, y, s, r] of [[96, 137, 1.6, 1], [130, 139.6, 1.1, 0], [236, 138, 1.3, 0], [276, 136.6, 1.7, 1], [330, 139, 1.2, 0]]) bromeliad(k, x, y, s, P.leaf, r ? P.red : '');
  treeFern(k, 402, 160, 114, 1.5, night ? '#1d2526' : '#4a3a2e', night ? '#2d4038' : '#4f7a3e', 0, 0, night);
  treeFern(k, -4, 160, 122, 1.3, night ? '#1d2526' : '#4a3a2e', night ? '#2d4038' : '#4f7a3e', 0, 0, night);
  mist([[-30, 130, 112, 4], [240, 330, 116, 3]], P.mistOp * (night ? 0.8 : 0.45));
  // drizzle drifting through (night: dripping mist)
  for (let i = 0; i < 26; i++) { const x = rnd() * SW, y = rnd() * 130; k.line(`M${f(x)} ${f(y)}l-.8 3`, night ? '#9aa8ba' : '#ffffff', 0.5, f(0.35 + rnd() * 0.35)); }
}

// ── New Zealand Sanctuary Island: Tiritiri Matangi by day, the kākāpō's island at night ──
/** a clump of harakeke (New Zealand flax): a fan of long stiff sword leaves from one base, some bent over at the tip,
 *  and tall dark flower stalks with red tubular flowers (on ``stalks`` of them) */
function harakeke(k, x, y, s, leaf, dark, stalk, flower, stalks = 2) {
  const { rnd, Jr } = k;
  let g = '';
  for (let i = 0; i < stalks; i++) { // the flower stalks, behind the leaves: tall, dark, a few short side branches with red flowers
    const sx = x + (i - (stalks - 1) / 2) * 5 * s + Jr(1), top = y - (38 + rnd() * 10) * s, lean = (i - 0.5) * 4 * s;
    g += `<path d="M${f(sx)} ${f(y)}Q${f(sx + lean * 0.4)} ${f((y + top) / 2)} ${f(sx + lean)} ${f(top)}" fill="none" stroke="${stalk}" stroke-width="${f(1.2 * s)}" stroke-linecap="round"/>`;
    for (let t = 0.5; t < 0.98; t += 0.12) {
      const px = sx + lean * t * t, py = y + (top - y) * t, d = (Math.round(t * 50) % 2 ? 1 : -1);
      g += `<path d="M${f(px)} ${f(py)}l${f(d * 3 * s)} ${f(-1.4 * s)}" fill="none" stroke="${stalk}" stroke-width="${f(0.6 * s)}" stroke-linecap="round"/>`;
      if (flower) g += `<path d="M${f(px + d * 3 * s)} ${f(py - 1.4 * s)}l${f(d * 0.6 * s)} ${f(2.6 * s)}M${f(px + d * 1.6 * s)} ${f(py - 0.8 * s)}l${f(d * 0.2 * s)} ${f(2.4 * s)}" fill="none" stroke="${flower}" stroke-width="${f(1.1 * s)}" stroke-linecap="round"/>`;
    }
  }
  for (const a of [-160, -146, -132, -120, -108, -98, -88, -80, -70, -58, -44, -30, -18]) { // the leaves
    const r = ((a + Jr(4)) * Math.PI) / 180, l = (a > -120 && a < -60 ? 26 + rnd() * 8 : 16 + rnd() * 8) * s, c = Math.cos(r), sn = Math.sin(r), w = 1.5 * s;
    const bend = Math.abs(a + 90) > 50 || rnd() < 0.25; // the long outer leaves bend over and droop at the tip
    const tx = x + c * l, ty = y + sn * l, mx = x + c * l * 0.55, my = y + sn * l * 0.6;
    const tip = bend ? [tx + c * 5 * s, ty + 6 * s] : [tx, ty];
    const col = rnd() < 0.35 ? dark : leaf;
    g += `<path d="M${f(x - sn * w)} ${f(y + c * w * 0.3)}Q${f(mx - sn * w)} ${f(my + c * w * 0.3)} ${f(tx - sn * w * 0.4)} ${f(ty)}L${f(tip[0])} ${f(tip[1])}L${f(tx + sn * w * 0.3)} ${f(ty + 0.4)}Q${f(mx + sn * w)} ${f(my - c * w * 0.3)} ${f(x + sn * w)} ${f(y - c * w * 0.3)}Z" fill="${col}"/>`;
    g += `<path d="M${f(x)} ${f(y)}Q${f(mx)} ${f(my)} ${f(tx)} ${f(ty)}" fill="none" stroke="${shade(col, -0.25)}" stroke-width="${f(0.35 * s)}" opacity=".7"/>`;
  }
  k.raw(g);
}
/** a nīkau palm: a slender grey-green ringed trunk, a smooth swollen green crownshaft bulging out above it, and a stiff
 *  shuttlecock of fronds rising steeply up and out of its top, their long leaflets hanging from them; a cluster of pinkish
 *  flowers under the crownshaft (on ``flower``) */
function nikau(k, x, y0, y1, s, trunk, shaft, frond, lean = 0, flower = '') {
  const { Jr } = k, tx = x + lean;
  let g = `<path d="M${f(x)} ${f(y0)}Q${f(x + lean * 0.2)} ${f((y0 + y1) / 2)} ${f(tx)} ${f(y1)}" fill="none" stroke="${trunk}" stroke-width="${f(2.2 * s)}" stroke-linecap="round"/>`;
  let rings = '';
  for (let y = y1 + 3 * s; y < y0 - 1; y += 2.2 * s) { const t = (y - y1) / (y0 - y1), px = tx + (x - tx) * t; rings += `M${f(px - 1.1 * s)} ${f(y)}h${f(2.2 * s)}`; }
  g += `<path d="${rings}" fill="none" stroke="${shade(trunk, -0.3)}" stroke-width="${f(0.45 * s)}" opacity=".8"/>`;
  const cy = y1 - 9 * s; // the crownshaft: a bulb, swollen to twice the trunk's width, from the trunk top up to the fronds
  g += `<path d="M${f(tx - 1.1 * s)} ${f(y1 + 1)}C${f(tx - 2.9 * s)} ${f(y1 - 2 * s)} ${f(tx - 2.6 * s)} ${f(y1 - 6.4 * s)} ${f(tx - 0.9 * s)} ${f(cy)}L${f(tx + 0.9 * s)} ${f(cy)}C${f(tx + 2.6 * s)} ${f(y1 - 6.4 * s)} ${f(tx + 2.9 * s)} ${f(y1 - 2 * s)} ${f(tx + 1.1 * s)} ${f(y1 + 1)}Z" fill="${shaft}"/>`;
  g += `<path d="M${f(tx - 1.3 * s)} ${f(y1 - 1.4 * s)}Q${f(tx - 1.9 * s)} ${f(y1 - 4.6 * s)} ${f(tx - 0.6 * s)} ${f(cy + 1 * s)}" fill="none" stroke="${shade(shaft, 0.3)}" stroke-width="${f(0.5 * s)}" stroke-linecap="round" opacity=".8"/>`;
  if (flower) g += `<g fill="${flower}">${[[-2.2, 1.4], [-3, 2.8], [-1.6, 3.2], [2.2, 1.4], [2.8, 2.8], [1.4, 3]].map(([dx, dy]) => `<circle cx="${f(tx + dx * s)}" cy="${f(y1 + dy * s)}" r="${f(0.55 * s)}"/>`).join('')}</g>`;
  for (const a of [-128, -116, -104, -92, -80, -68, -56]) {
    const out = Math.abs(a + 92) > 30, r = ((a + Jr(3)) * Math.PI) / 180, l = (out ? 13 : 15) * s, c = Math.cos(r), sn = Math.sin(r);
    const ex = tx + c * l, ey = cy + sn * l + (out ? 1.6 * s : 0), mx = tx + c * l * 0.55, my = cy + sn * l * 0.62;
    let lf = '';
    for (let t = 0.22; t < 0.98; t += 0.085) {
      const px = (1 - t) ** 2 * tx + 2 * t * (1 - t) * mx + t * t * ex, py = (1 - t) ** 2 * cy + 2 * t * (1 - t) * my + t * t * ey, ll = (3.4 - t * 1.6) * s;
      lf += `M${f(px)} ${f(py)}l${f(-sn * ll * 0.5 + c * ll * 0.3)} ${f(ll * 0.9)}M${f(px)} ${f(py)}l${f(sn * ll * 0.5 + c * ll * 0.3)} ${f(ll * 0.9)}`;
    }
    g += `<path d="M${f(tx)} ${f(cy)}Q${f(mx)} ${f(my)} ${f(ex)} ${f(ey)}" fill="none" stroke="${frond}" stroke-width="${f(0.85 * s)}" stroke-linecap="round"/><path d="${lf}" fill="none" stroke="${frond}" stroke-width="${f(0.5 * s)}" stroke-linecap="round"/>`;
  }
  k.raw(g);
}
/** a rimu, dark against the night: a tall straight trunk and an open, ragged crown of weeping tassels of branchlets
 *  hanging off short upswept limbs */
function rimu(k, x, y0, y1, s, trunk, leaf) {
  const { rnd, Jr } = k;
  k.line(`M${f(x)} ${f(y0)}L${f(x + Jr(0.6))} ${f(y1 + 3 * s)}`, trunk, 1.5 * s);
  const tassels = [[0, -1.4, 1], [-3, 1.6, 0.9], [3, 1.2, 0.9], [-5.4, 5, 1], [5.2, 4.6, 1], [-1.6, 3.6, 0.9], [1.8, 6.6, 1], [-3.8, 8.6, 1], [4.6, 9.4, 0.9], [-6.6, 10.4, 0.8], [0.4, 11, 0.9]];
  let br = '';
  for (const [dx, dy] of tassels) br += `M${f(x)} ${f(y1 + dy * s + 2.6 * s)}Q${f(x + dx * 0.5 * s)} ${f(y1 + dy * s + 1.6 * s)} ${f(x + dx * s)} ${f(y1 + dy * s)}`;
  k.line(br, trunk, 0.6 * s);
  for (const [dx, dy, r] of tassels) { // each tassel hangs straight down from its limb: narrow at the top, long and ragged below
    const cx = x + dx * s + Jr(0.3), cy = y1 + dy * s, w = 1.5 * r * s * (0.9 + rnd() * 0.2), h = 4.6 * r * s * (0.85 + rnd() * 0.3);
    k.cut([[cx - w * 0.4, cy - w * 0.4], [cx + w * 0.4, cy - w * 0.4], [cx + w, cy + h * 0.4], [cx + w * 0.8, cy + h], [cx + w * 0.3, cy + h * 0.8], [cx - w * 0.1, cy + h * 1.08], [cx - w * 0.5, cy + h * 0.82], [cx - w * 0.9, cy + h * 0.96], [cx - w, cy + h * 0.4]], leaf, { sh: 0.1, j: 0.2 });
  }
}
/** a pōhutukawa crown: a cluster of dense dark round lumps of leaves, paler on top, studded with crimson flowers */
function pohutukawa(k, lumps, leaf, light, flower, nFlowers) {
  const { rnd } = k;
  for (const [x, y, r] of lumps) k.cut(Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; return [x + Math.cos(a) * r * (0.92 + rnd() * 0.16), y + Math.sin(a) * r * 0.72 * (0.92 + rnd() * 0.16)]; }), leaf, { sh: 0.12, j: 0.4 });
  for (const [x, y, r] of lumps) k.cut([[x - r * 0.7, y - r * 0.2], [x - r * 0.3, y - r * 0.62], [x + r * 0.3, y - r * 0.66], [x + r * 0.7, y - r * 0.3], [x + r * 0.2, y - r * 0.32], [x - r * 0.3, y - r * 0.2]], light, { sh: 0, j: 0.3 });
  if (!flower) return;
  let fl = '', st = ''; // the flowers: little fuzzy crimson pompoms of stamens, in clusters, mostly on the sunny tops
  for (let i = 0; i < nFlowers; i++) {
    const [x, y, r] = lumps[Math.floor(rnd() * lumps.length)], a = -Math.PI * (0.05 + rnd() * 0.9), d = r * (0.2 + rnd() * 0.72);
    const fx = x + Math.cos(a) * d, fy = y + Math.sin(a) * d * 0.7, n = 3 + Math.floor(rnd() * 3);
    for (let j = 0; j < n; j++) { const b = rnd() * 6.28, e = 0.4 + rnd() * 0.9; fl += `<circle cx="${f(fx + Math.cos(b) * e)}" cy="${f(fy + Math.sin(b) * e * 0.8)}" r="${f(0.5 + rnd() * 0.35)}"/>`; }
    if (rnd() < 0.6) st += `<circle cx="${f(fx - 0.3)}" cy="${f(fy - 0.5)}" r=".32"/>`;
  }
  k.raw(`<g fill="${flower}">${fl}</g><g fill="${shade(flower, 0.35)}">${st}</g>`);
}
/** little far-off takahē grazing: a chunky, round blue body under an olive-green back and wings, a big red bill and
 *  shield, stout red legs, a white flash under the tail (1 unit = s px) */
function farTakahe(k, x, y, s, d = 1, head = 'down') {
  const g = `<path d="M-2 -3.6L-2.6 0M2 -3.6L2.6 0" stroke="#d9493e" stroke-width="1.2" stroke-linecap="round"/>` +
    `<path d="M-8.4 -8L-10 -9.6L-9.6 -6.4Z" fill="#f8f6f0"/>` +
    `<path d="M-8.8 -8C-8.6 -12.4 -4.4 -14.6 0 -14.6C4 -14.6 6.6 -12.6 7.4 -10.4C${head === 'down' ? '8.6 -8.4 9 -6.2 9.6 -4.6L8 -3.2C6.4 -3.8 5.2 -4 4.2 -3.6' : '8.2 -11.8 9.4 -13.2 10.8 -13.2C12.4 -13.2 12.8 -11.4 12.2 -10C11.2 -8 8.8 -6 5.4 -4.6'}C2 -2.6 -2 -2.4 -5 -3.4C-7.4 -4.2 -8.8 -5.8 -8.8 -8Z" fill="#33509c"/>` +
    // the olive-green back and folded wing: a saddle over the back, the blue showing on the neck, breast and lower flank
    `<path d="M-8.6 -8.8C-8.2 -12.2 -5 -14 -1.4 -14.2C1 -14.3 2.8 -13.6 3.8 -12.4C3.4 -10.8 2.2 -9.6 .4 -9C-2.4 -8.2 -6 -7.8 -8.6 -8.8Z" fill="#5f7d3c"/>` +
    `<path d="M1.4 -13.6Q3.6 -12.6 3.2 -10.8Q2 -9.4 .4 -9.1" fill="none" stroke="#3f7d78" stroke-width=".9" opacity=".9"/><path d="M-7 -8.5Q-3.4 -8 .4 -9.1" fill="none" stroke="#3f5a2a" stroke-width=".55"/>` +
    (head === 'down' ? `<path d="M8.4 -6.2L9.6 -6.6L13.4 -2L9.4 -1.2L7.6 -3Z" fill="#d8282e"/>` : `<path d="M11 -13.6L12.4 -13.8L15.8 -10.4L12.4 -9.2L11.4 -10.6Z" fill="#d8282e"/>`);
  k.raw(`<g transform="translate(${f(x)} ${f(y)}) scale(${f(s * d)} ${f(s)})">${g}</g>`);
}
/** a gnarled limb: a cut-paper strip along a kinked line, tapering from w0 to w1 and swelling a little at each bend */
function gnarl(k, pts, w0, w1, fill, { sh = 0.14, hi = '' } = {}) {
  const n = pts.length, L = [], R = [], seg = [0];
  for (let i = 1; i < n; i++) seg.push(seg[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const w = (w0 + (w1 - w0) * (seg[i] / seg[n - 1])) * (i && i < n - 1 ? 1.1 + k.rnd() * 0.2 : 1) / 2;
    L.push([pts[i][0] - (dy / l) * w, pts[i][1] + (dx / l) * w]); R.push([pts[i][0] + (dy / l) * w, pts[i][1] - (dx / l) * w]);
  }
  const lit = 'M' + R.slice(0, -1).map(p => `${f(p[0] + 0.5)} ${f(p[1] + 0.3)}`).join('L');
  k.cut([...L, ...R.reverse()], fill, { sh, j: 0.2 });
  if (hi) k.line(lit, hi, 0.9, 0.5);
}

function nzIsland(k, night) {
  const P = night
    ? { sky: ['#121a2e', '#1f2c46', '#33445e'], far: '#2a3a4c', cone: '#24333f', sea: '#1a2a3e', seaL: '#2c4058', glint: '#9fb4d0', grass: '#263826', grassL: '#304432', bush: '#18261e', bushL: '#203026', bush2: '#1c2c22', bush2L: '#24362a', fern: '#2a4034', fernT: '#1a2420', trunk: '#2a2628', palm: '#3a4038', shaft: '#2e4430', frond: '#2c4234', poh: '#18261c', pohL: '#1f3024', red: '', ground: '#1c2620', groundL: '#26322a', track: '#2c2a26', trackL: '#3a3630', flax: '#22301e', flaxD: '#1a2418', stalk: '#1a1616', lh: '#aab2c0', lhS: '#7d8596', post: '#2a2420' }
    : { sky: ['#b9d6e4', '#d8e8ec', '#f3efe1'], far: '#a3bcc4', cone: '#93acb6', sea: '#5e98b0', seaL: '#86b6c8', glint: '#e6f2f6', grass: '#9abb5e', grassL: '#bad48a', bush: '#4c7638', bushL: '#5f8a46', bush2: '#3f6a32', bush2L: '#557d40', fern: '#5a8a42', fernT: '#4a3a2e', trunk: '#6a5240', palm: '#8a8a70', shaft: '#86a85a', frond: '#5c8a3e', poh: '#3c5c34', pohL: '#557a44', red: '#d42a3a', ground: '#5f7d40', groundL: '#7a9a50', track: '#b99a6c', trackL: '#d2b88a', flax: '#5b7238', flaxD: '#465a2c', stalk: '#4a3028', lh: '#f8f6f0', lhS: '#d6d3cb', post: '#7a5a40' };
  const { rnd, Jr } = k;
  const gid = CU + 'sky';
  k.defs.push(`<linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">${P.sky.map((c, i) => `<stop offset="${i / (P.sky.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient><radialGradient id="${gid}g"><stop offset="0" stop-color="${night ? '#ffe7a8' : '#fff8e0'}" stop-opacity="${night ? 0.55 : 0.8}"/><stop offset="1" stop-color="${night ? '#ffe7a8' : '#fff8e0'}" stop-opacity="0"/></radialGradient>`);
  k.raw(`<rect x="-4" y="-4" width="${SW + 8}" height="${SHH + 8}" fill="url(#${gid})"/>`);
  if (night) { // stars, and the Southern Cross with its two Pointers low over the sea (Alpha Centauri, the farther and brighter)
    for (let i = 0; i < 40; i++) k.raw(dot(rnd() * SW, 3 + rnd() * 52, 0.3 + rnd() * 0.6, '#eef0fa', f(0.3 + rnd() * 0.5)));
    for (const [x, y, r] of [[372, 12, 1.3], [369, 31, 1.4], [361.6, 20, 1.1], [380.6, 22, 1.2], [375.6, 26.4, 0.7], [347, 33, 1.2], [336, 37.6, 1.6]]) k.raw(dot(x, y, r * 1.9, '#e8eeff', 0.16) + dot(x, y, r, '#fbfaf2'));
  } else {
    k.raw(`<circle cx="86" cy="30" r="44" fill="url(#${gid}g)"/><circle cx="86" cy="30" r="8.4" fill="#fffaf0" opacity=".9"/>`);
    for (const [cx, cy, w] of [[180, 20, 40], [356, 14, 30]]) k.cut([[cx - w, cy + 3, 1], [cx - w * 0.6, cy - 2], [cx - w * 0.2, cy - 6], [cx + w * 0.3, cy - 4], [cx + w * 0.7, cy - 1], [cx + w, cy + 3, 1]], '#fbfbf8', { sh: 0.06, op: 0.85, j: 0.6 });
  }
  // the far mainland and the low cone of an old volcano across the gulf (by day); at night, on Whenua Hou, the long dark
  // hills of Rakiura across the water, a tiny light on a far headland
  k.torn(x => 61 + Math.sin(x / 23) * 1.4 - Math.max(0, 6 - Math.abs(x - 30) / 8), P.far, { rimC: shade(P.far, 0.2), so: 0.04, jag: 0.4, step: 4, rim: 0.8 });
  if (night) {
    k.cut([[40, 64, 1], [62, 59.4], [86, 56], [104, 56.6], [124, 54.2], [146, 55.6], [170, 59], [196, 64, 1]], P.cone, { sh: 0.05, j: 0.3 });
    k.defs.push(`<radialGradient id="${CU}fl"><stop offset="0" stop-color="#ffe6a8" stop-opacity=".7"/><stop offset="1" stop-color="#ffe6a8" stop-opacity="0"/></radialGradient>`);
    k.raw(`<circle cx="186" cy="61.4" r="3.4" fill="url(#${CU}fl)"/>` + dot(186, 61.4, 0.5, '#fff4cc'));
  } else k.cut([[54, 64, 1], [80, 58], [104, 52.4], [116, 50.6], [128, 52.4], [152, 58], [178, 64, 1]], P.cone, { sh: 0.05, j: 0.3 });
  // the sea
  k.torn(() => 63.4, P.sea, { rimC: P.seaL, so: 0.06, jag: 0.15, step: 6, rim: 1 });
  for (let i = 0; i < 30; i++) { const x = rnd() * 260, y = 66 + rnd() * 26, l = 3 + rnd() * 9; k.line(`M${f(x)} ${f(y)}h${f(l)}`, P.glint, 0.7, f(0.25 + rnd() * 0.4)); }
  if (night) k.line('M183 66.4h6M184.4 69h3', '#e8dcb0', 0.7, 0.35); // the far light's glimmer on the water
  // the ferry, coming in across the gulf with a white wake (by day)
  if (!night) {
    k.line('M124 79.6q8 -1.2 16 -.4M118 81q10 -.8 22 .2', '#f6fbfc', 1, 0.85);
    k.cut([[138, 75.6, 1], [164, 75.6, 1], [160.4, 80.4], [141, 80.4]], '#2c4a6e', { smooth: false, sh: 0.1, j: 0.1 });
    k.cut([[142.6, 75.8, 1], [143.6, 71.2, 1], [156.4, 71.2, 1], [159, 75.8, 1]], '#f8f8f4', { smooth: false, sh: 0, j: 0.1 });
    k.cut([[145.6, 71.4, 1], [146.4, 68.4, 1], [153, 68.4, 1], [154.4, 71.4, 1]], '#f0eee8', { smooth: false, sh: 0, j: 0.1 });
    k.line('M144.6 73.4h12.6M147.6 70h4.8', '#3a5068', 0.9);
    k.line('M138.6 77h24.6', '#d8323c', 0.7);
  }
  // the island: a grassy rise with the lighthouse on top, bush down its slopes to the sea
  const iY = x => 47 + Math.pow(Math.abs(x - 306) / 92, 1.8) * 22 + Math.sin(x / 13) * 0.5;
  k.torn(x => Math.min(96, x < 150 ? 96 : iY(x)), P.grass, { rimC: P.grassL, so: 0.1, rim: 1.4, step: 4 });
  if (night) { // Whenua Hou: no lawn and no lighthouse, forest to the top, rimu standing up out of the canopy
    for (const [x, s] of [[266, 0.9], [298, 1.05], [322, 0.86], [350, 0.96], [380, 0.8]]) rimu(k, x, iY(x) + 6, iY(x) - 9 * s, s, '#141c18', '#22342a');
    k.torn(x => (x < 150 ? 160 : iY(x) + 2.6 - Math.abs(Math.sin(x / 5.4 + Math.sin(x / 17) * 2)) * 2.6), P.bush2, { rimC: P.bush2L, so: 0.1, jag: 0.3, step: 2.5, rim: 1 });
    k.torn(x => (x > 156 ? 160 : 84 - Math.abs(Math.sin(x / 7 + Math.sin(x / 23) * 2)) * 4 - Math.sin(x / 40) * 2 + Math.max(0, x - 136) * 0.5), P.bush2, { rimC: P.bush2L, so: 0.1, jag: 0.4, step: 2.5, rim: 1.2 });
    for (let i = 0; i < 12; i++) { const x = rnd() * 150, y = 84 + rnd() * 12, r = 2.6 + rnd() * 2.6; k.cut([[x - r, y + 1], [x - r * 0.6, y - r * 0.7], [x + r * 0.4, y - r * 0.8], [x + r, y + 0.6]], i % 2 ? P.bushL : P.bush2L, { sh: 0.08, j: 0.3 }); }
  } else for (let i = 0; i < 26; i++) { const x = 230 + rnd() * 168, y = iY(x) + 3 + rnd() * 18; k.line(`M${f(x)} ${f(y)}l-.8 -2.4M${f(x + 1)} ${f(y)}l.6 -2.6`, shade(P.grass, -0.18), 0.6, 0.8); }
  // the lighthouse (by day): a white tower, a black lantern roof over pale glass
  const LX = 306, LB = 50;
  if (!night) {
    k.cut([[LX - 6, LB, 1], [LX - 3.8, LB - 23, 1], [LX + 3.8, LB - 23, 1], [LX + 6, LB, 1]], P.lh, { smooth: false, j: 0.1, sh: 0.16 });
    k.raw(`<path d="M${LX + 0.6} ${LB - 23}L${LX + 3.8} ${LB - 23}L${LX + 6} ${LB}L${LX + 1} ${LB}Z" fill="${P.lhS}" opacity=".8"/>`);
    k.raw(`<path d="M${LX - 1.3} ${LB}v-3.4a1.3 1.3 0 0 1 2.6 0v3.4Z" fill="#3a3634"/><rect x="${LX - 0.7}" y="${LB - 14}" width="1.4" height="2.2" fill="#3a3634"/>`);
    k.raw(`<rect x="${LX - 5.4}" y="${LB - 24.6}" width="10.8" height="1.8" fill="#2e2c2c"/><path d="M${LX - 5} ${LB - 26.6}h10" stroke="#2e2c2c" stroke-width=".5"/><path d="M${LX - 4.6} ${LB - 26.6}v2M${LX - 2} ${LB - 26.6}v2M${LX + 0.6} ${LB - 26.6}v2M${LX + 3.2} ${LB - 26.6}v2" stroke="#2e2c2c" stroke-width=".4"/>`);
    k.raw(`<rect x="${LX - 3.2}" y="${LB - 30}" width="6.4" height="5.4" fill="#dcebf0" stroke="#2e2c2c" stroke-width=".6"/><path d="M${LX - 1} ${LB - 30}v5.4M${LX + 1.2} ${LB - 30}v5.4" stroke="#2e2c2c" stroke-width=".4"/>`);
    k.raw(`<path d="M${LX - 3.8} ${LB - 29.8}Q${LX - 3.4} ${LB - 34} ${LX} ${LB - 34.4}Q${LX + 3.4} ${LB - 34} ${LX + 3.8} ${LB - 29.8}Z" fill="#2e2e32"/><path d="M${LX} ${LB - 34.4}v-1.8" stroke="#2e2c2c" stroke-width=".7"/>`);
    farTakahe(k, 279, 60.6, 0.7, 1, 'down'); farTakahe(k, 335, 59.4, 0.64, -1, 'up'); // two takahē grazing on the lawn by the lighthouse
  }
  // bush down the slopes: lumpy crowns, nīkau palms and tree ferns standing up out of them
  const crowns = (y0, amp, fill, rimC, x0 = -10) => k.torn(x => (x < x0 ? 160 : y0 - Math.abs(Math.sin(x / 8 + Math.sin(x / 27) * 2)) * amp - Math.sin(x / 60) * 3), fill, { rimC, so: 0.08, jag: 0.4, step: 2.5, rim: 1.2 });
  for (const [x, y1, s, lean] of [[214, 74, 0.7, -2], [372, 64, 0.8, 3], [392, 70, 0.62, -2]]) treeFern(k, x, 94, y1, s, night ? '#22302c' : '#5b5240', P.fern, night ? 1 : 0.95, lean, night);
  if (night) for (const [x, y1, s] of [[236, 66, 1.1], [254, 74, 0.9]]) rimu(k, x, 98, y1, s, '#141c18', '#22342a');
  else for (const [x, y1, s, lean] of [[236, 68, 0.9, -2], [252, 74, 0.76, 2], [354, 70, 0.8, -1]]) nikau(k, x, 96, y1, s, P.palm, P.shaft, P.frond, lean, '#c86a8a');
  crowns(88, 5, P.bush, P.bushL, 150);
  // the pōhutukawa along the island's cliff edge, out over the water
  if (night) for (const [x, y1, s] of [[176, 66, 0.95], [194, 71, 0.8]]) rimu(k, x, 92, y1, s, '#141c18', '#22342a');
  else pohutukawa(k, [[172, 82, 9], [186, 78, 10], [200, 82, 8]], P.poh, P.pohL, P.red, 22);
  crowns(100, 6, P.bush2, P.bush2L, 120);
  for (let i = 0; i < 16; i++) { const x = 130 + rnd() * 270, y = 92 + rnd() * 8, r = 2.4 + rnd() * 2.4; k.cut([[x - r, y + 1], [x - r * 0.6, y - r * 0.7], [x + r * 0.4, y - r * 0.8], [x + r, y + 0.6]], i % 2 ? P.bushL : P.bush2L, { sh: 0.08, j: 0.3 }); } // lighter crowns in the canopy
  // the near slope: a track up through the bush, the hihi feeder on its post beside it
  const gY = x => 112 + Math.sin(x / 40) * 2.4 - x * 0.01;
  k.torn(gY, P.ground, { rimC: P.groundL, so: 0.12, rim: 1.4 });
  k.cut([[150, 152], [170, 136], [186, 124], [200, 116], [214, 110.6], [218, 109.6, 1], [208, 117], [196, 126], [186, 140], [180, 152]], P.track, { sh: 0.1, j: 0.4 });
  k.line('M168 146q8 -12 22 -24M196 120q8 -5 16 -8', P.trackL, 0.8, 0.6);
  for (const [x, y, r] of [[222, 110, 6], [232, 112, 5], [160, 114, 5.4], [290, 108, 6.4], [300, 110, 4.6], [28, 116, 6], [316, 109, 5]]) { // shrubs along the track
    k.cut(Array.from({ length: 8 }, (_, i) => { const a = Math.PI + (i / 7) * Math.PI; return [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8]; }), night ? '#1c2a20' : '#4f7a3a', { sh: 0.12, j: 0.4 });
    k.cut([[x - r * 0.6, y - r * 0.3], [x - r * 0.2, y - r * 0.7], [x + r * 0.4, y - r * 0.6], [x + r * 0.1, y - r * 0.3]], night ? '#223228' : '#6a9a4c', { sh: 0, j: 0.3 });
  }
  // the hihi feeder: a post, a little wooden shelf with an upturned bottle of sugar water, a hihi on it (by day)
  if (!night) {
    k.line('M134 129V107', P.post, 1.8);
    k.cut([[128, 107.6, 1], [141, 107.6, 1], [141, 109.6, 1], [128, 109.6, 1]], P.post, { smooth: false, sh: 0.15, j: 0.1 });
    k.raw(`<path d="M136.4 107.6v-1.4l-.6 -1v-5.4h3.4v5.4l-.6 1v1.4Z" fill="#f2ead0" stroke="#9a9a8a" stroke-width=".35"/>`);
    k.raw(`<g transform="translate(131.2 107.4) scale(.42)"><path d="M-1 -6L-6 -14L-4 -14L1 -7Z" fill="#463f33"/><ellipse cx="0" cy="-5" rx="4.6" ry="3.4" fill="#857a5c"/><ellipse cx="1.2" cy="-3.8" rx="3" ry="2" fill="#d6d0c0"/><circle cx="3.6" cy="-8" r="2.6" fill="#1d1b1d"/><path d="M1.8 -6.4L4 -5.8L5 -4.2L2.6 -4.6Z" fill="#f2c12e"/><path d="M2.4 -9.4L1.6 -11.6L3.2 -10Z" fill="#fff"/><path d="M5.8 -8L8.4 -7.2L5.8 -7Z" fill="#1d1b1d"/><path d="M-3 -4.8L1.6 -6.4" stroke="#fff" stroke-width=".7"/><path d="M-1 -1.8v2M1 -1.8v2" stroke="#5d5650" stroke-width=".6"/></g>`);
  }
  if (night) { // a dim red torch beam on the ground ahead, and something heavy and moss-green walking into it
    k.defs.push(`<radialGradient id="${CU}rt"><stop offset="0" stop-color="#ff4a30" stop-opacity=".46"/><stop offset=".5" stop-color="#e2321e" stop-opacity=".18"/><stop offset="1" stop-color="#e2321e" stop-opacity="0"/></radialGradient>`);
    k.defs.push(`<filter id="${CU}rb" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="2.4"/></filter>`);
    k.raw(`<path d="M156 152L212 124.6L252 133.6L216 152Z" fill="#ff4a30" opacity=".15" filter="url(#${CU}rb)"/><ellipse cx="226" cy="130.4" rx="20" ry="5.6" fill="url(#${CU}rt)"/>`);
    const KG = '#2c3c22';
    /** a stroke that swells and tapers: a filled strip along pts, half-width hw(t) for t from 0 to 1 along it */
    const taper = (pts, hw, col, op) => {
      const n = pts.length, L = [], R = [];
      pts.forEach(([x, y], i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, w = hw(i / (n - 1));
        L.push([x - (dy / l) * w, y + (dx / l) * w]); R.push([x + (dy / l) * w, y - (dx / l) * w]);
      });
      return `<path d="${pathD([[...pts[0], 1], ...L.slice(1, -1), [...pts[n - 1], 1], ...R.slice(1, -1).reverse()])}" fill="${col}" opacity="${op}"/>`;
    };
    k.raw(`<g transform="translate(198 131) scale(1.05)">` +
      `<path d="M-8.2 -4.4C-11 -2.8 -13.6 -.4 -16 1.8Q-16.4 2.6 -15.4 2.6C-12.4 2.4 -9.4 1.8 -6.6 1Z" fill="${KG}"/>` + // the short, broad, worn tail, dragging on the ground
      `<path d="M-1.6 .4l-.2 2.2M3.4 -.2l.2 2.4" stroke="${KG}" stroke-width="1.5" stroke-linecap="round"/>` +
      `<path d="M-1.8 2.7l3.4 .1M-1.8 2.7l2.6 1.3M-1.8 2.7l-1.9 .5M3.6 2.3l3.6 0M3.6 2.3l2.8 1.3M3.6 2.3l-1.9 .6" fill="none" stroke="#8a8682" stroke-width=".55" stroke-linecap="round" opacity=".9"/>` + // two big pale grey feet, each toe on its own
      // a hunched dome of a body, the big round head raised at the front
      `<path d="M-10.2 -.6C-11.8 -6 -8.8 -12.6 -2.8 -14.6C.2 -15.6 2.2 -15.6 3.4 -15.4C4.6 -18.8 7.6 -20.4 10.4 -19.8C13.2 -19 14.2 -15.8 13.2 -13.2C12.6 -11.6 11.2 -10.6 10.2 -10.2C10.2 -6 8.2 -1.6 3 .4C-2 1.6 -7.4 1.4 -10.2 -.6Z" fill="${KG}"/>` +
      `<ellipse cx="11" cy="-15" rx="2.7" ry="3.5" fill="#56643a" stroke="#8a9a5c" stroke-width=".5" opacity=".7"/>` + // the paler face disc, its rim catching the light
      `<path d="M12.6 -15.8Q15.6 -15.2 15.4 -12.2Q15.2 -10.8 13.8 -10.6Q13.8 -12.4 12.4 -12.8Z" fill="#7a7260"/>` + // the big pale bill
      taper([[-15.4, 1.5], [-13.4, -.2], [-11.2, -2.2], [-9.9, -4.8], [-9, -8.6], [-6.4, -11.8], [-2.6, -13.9], [1, -14.6], [3.6, -14.8], [5.2, -17.3], [7.4, -18.7], [10, -18.9]],
        t => .08 + .46 * Math.min(1, t / .42) - .2 * Math.max(0, (t - .6) / .4), '#7a9a44', .7) + // moss-green where the starlight catches its back, running out along the tail
      `<path d="M15.4 -13.6Q15.6 -11.4 14.2 -10.8" fill="none" stroke="#d0583e" stroke-width=".6" stroke-linecap="round" opacity=".5"/>` + // red torchlight catching its bill
      dot(10.6, -16.2, 0.55, '#d8c890', 0.85) + '</g>');
  }
  // the near bush: harakeke flax with its tall flower stalks, ferns, and the pōhutukawa leaning in from the left
  k.torn(x => 138 + Math.sin(x / 27) * 2.2, P.groundL, { rimC: shade(P.groundL, 0.2), so: 0.12, rim: 1.2 });
  harakeke(k, 360, 140, 1.15, P.flax, P.flaxD, P.stalk, night ? '' : '#c8342a', 3);
  harakeke(k, 252, 142, 0.8, P.flax, P.flaxD, P.stalk, night ? '' : '#c8342a', 1);
  harakeke(k, 100, 142, 0.9, P.flax, P.flaxD, P.stalk, night ? '' : '#c8342a', 2);
  for (const [x, y, s2, d] of [[64, 140, 1, 1], [196, 142, 0.8, -1], [300, 141, 0.9, 1], [150, 141, 0.7, 1]]) { // low ferns along the bank
    let fr = '';
    for (const a of [-150, -120, -96, -70, -40]) { const r = (a * Math.PI) / 180, l = 9 * s2, ex = x + Math.cos(r) * l * d, ey = y + Math.sin(r) * l * 0.8; fr += `M${x} ${y}Q${f(x + Math.cos(r) * l * 0.5 * d)} ${f(y + Math.sin(r) * l * 0.7)} ${f(ex)} ${f(ey + 2)}`;
      for (let t = 0.3; t < 1; t += 0.15) { const px = x + (ex - x) * t, py = y + (ey + 2 - y) * t - Math.sin(t * Math.PI) * 1.4; fr += `M${f(px)} ${f(py)}l${f(-1.6 * s2)} ${f(1.6 * s2)}M${f(px)} ${f(py)}l${f(1.6 * s2)} ${f(1.2 * s2)}`; } }
    k.line(fr, night ? '#2a3a2c' : '#6a9a48', 0.7);
  }
  treeFern(k, 404, 160, 112, 1.4, night ? '#1d2526' : '#4a3a2e', night ? '#2d4038' : '#4f7a3e', 0, -6, night);
  // the big pōhutukawa (by day; at night a southern rātā, its Whenua Hou cousin, with a smaller, more open crown): a
  // gnarled, many-stemmed trunk leaning out from the left, its limbs kinked and tapering, a few aerial roots hanging from
  // them, its crown dark and crimson
  const hi = night ? '' : '#9a7c62';
  gnarl(k, [[-7, 152], [-1, 136], [2.4, 121], [-0.6, 106], [3.4, 92], [2, 78], [8, 62], [14, 47]], 8.4, 2, P.trunk, { hi });
  gnarl(k, [[3.4, 92], [11, 85], [17, 75], [25, 67.4], [29, 58], [37, 50]], 4, 1.2, P.trunk, { hi });
  gnarl(k, [[20, 118], [31, 113], [43, 106.4], [53, 99], [65, 95], [78, 90.6], [94, 84]], 5, 1.2, P.trunk, { hi });
  gnarl(k, [[5, 152], [12, 138], [14.4, 126], [22, 116], [25, 104], [35.6, 96.4], [41, 86], [51, 78.6], [57, 68.4], [68, 60.4]], 11, 2.2, P.trunk, { hi });
  k.line('M48 103q.6 6 -.4 11M62 96q-.4 5 .4 9M22 72q.6 5 0 9M74 91.6q.4 4 -.2 7', night ? '#241f22' : '#8a6e56', 0.5, 0.8); // aerial roots
  if (night) pohutukawa(k, [[4, 49, 9], [14, 41, 10.4], [23, 47, 7], [32, 46, 9], [43, 49, 8], [38, 40.4, 6.4], [60, 57, 8], [70, 60, 7], [65, 51.6, 6], [88, 80.6, 7], [95.4, 84, 5]], P.poh, P.pohL, '', 0); // a southern rātā on Whenua Hou: a smaller, more open crown
  else pohutukawa(k, [[6, 46, 16], [22, 34, 18], [46, 28, 16], [66, 36, 15], [80, 50, 13], [96, 70, 10], [84, 66, 9], [14, 60, 14], [36, 48, 15], [58, 54, 12], [98, 82, 7]], P.poh, P.pohL, P.red, 110);
  // drifting sea mist low over the water (day) / a little cloud over the stars (night)
  for (let i = 0; i < 18; i++) k.raw(dot(rnd() * SW, rnd() * (night ? 52 : 140), 0.4 + rnd() * 0.6, night ? '#dfe4f0' : '#ffffff', f(0.2 + rnd() * 0.3)));
}
const SCENES = { hokkaido_marsh: hokkaidoMarsh, andes_antpitta_farm: andesFarm, nz_sanctuary_island: nzIsland };

/** The landscape band for an expedition: day, or night (the legend's time). */
export function expeditionSceneSVG(expeditionId, { w = 390, h = 150, time = 'day' } = {}) {
  const draw = Object.prototype.hasOwnProperty.call(SCENES, expeditionId) ? SCENES[expeditionId] : null;
  if (!draw) return unknownTag(Number(h) || 150, 'expedition', expeditionId);
  const night = time === 'night';
  const u = 'xs' + (++UID).toString(36);
  const k = sceneKit(String(expeditionId) + (night ? ':night' : ':day'));
  CU = u;
  draw(k, night);
  // paper grain
  k.defs.push(`<filter id="${u}g" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="7" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .2  0 0 0 0 .15  0 0 0 0 .12  0 0 0 .8 -.34"/></filter>`);
  k.raw(`<rect width="${SW}" height="${SHH}" filter="url(#${u}g)" opacity="${night ? 0.14 : 0.2}"/>`);
  const { defs, body } = k.out();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SW} ${SHH}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" class="xp-scene" data-expedition="${clean(expeditionId)}" data-time="${night ? 'night' : 'day'}" aria-hidden="true"><defs>${defs}</defs>${body}</svg>`;
}

// ───────────────────────── keepsakes & souvenirs ─────────────────────────
// In the keepsakeSVG look of bird.js: a little object on a 64x64 card, outlined pieces, a soft ground shadow, a shine.
const o = (fill, st, w = 1.3) => `fill="${fill}" stroke="${st}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const ln = (st, w = 1.2) => `fill="none" stroke="${st}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const shine = (d, w = 1.6, op = 0.7) => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${op}" stroke-width="${w}" stroke-linecap="round"/>`;
const ground = (rx = 20, cy = 58) => `<ellipse cx="32" cy="${cy}" rx="${rx}" ry="3" fill="#2a1f1a" opacity=".15"/>`;
const KEEP = {
  // two buff down feathers (and a small third) snagged on a snowy twig above the stream: each a short pale quill and a
  // loose fan of long, soft, curving barbs from one base, darker towards their tips
  fish_owl_down: () => {
    const R = rngFrom('fish_owl_down');
    const P = (p, q, c, t) => [(1 - t) ** 2 * p[0] + 2 * t * (1 - t) * c[0] + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * c[1] + t * t * q[1]];
    // one down feather hanging from (bx, by): a short quill pointing up at angle `qa`, a few long soft barbs fanning round
    // `dir` over `spread`, each curling a little at its end and fuzzed with fine barbules, buff with darker tips
    const down = (bx, by, dir, spread, len, n, qa, curl) => {
      const qx = bx + Math.cos(qa) * 3.2, qy = by + Math.sin(qa) * 3.2;
      let light = '', dark = '', fuzzL = '', fuzzD = '', pale = '';
      for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0.5 : i / (n - 1), a = dir + (t - 0.5) * spread + (R() - 0.5) * 0.14, l = len * (0.8 + R() * 0.28) * (1 - Math.abs(t - 0.5) * 0.3);
        const p0 = [bx, by], p2 = [bx + Math.cos(a) * l, by + Math.sin(a) * l];
        const bend = (t - 0.5) * curl + (R() - 0.5) * 2.4, c = [(p0[0] + p2[0]) / 2 - Math.sin(a) * bend, (p0[1] + p2[1]) / 2 + Math.cos(a) * bend];
        const at = u => P(p0, p2, c, u);
        const qd = (u0, u1) => { const s0 = at(u0), e = at(u1), m = at((u0 + u1) / 2), cc = [2 * m[0] - (s0[0] + e[0]) / 2, 2 * m[1] - (s0[1] + e[1]) / 2]; return `M${f(s0[0])} ${f(s0[1])}Q${f(cc[0])} ${f(cc[1])} ${f(e[0])} ${f(e[1])}`; };
        light += qd(0, 0.66); dark += qd(0.62, 1);
        // the tip curls over
        const e = at(1), pe = at(0.92), da = Math.atan2(e[1] - pe[1], e[0] - pe[0]) + (bend >= 0 ? 1.4 : -1.4);
        dark += `q${f(Math.cos(da) * 1.6)} ${f(Math.sin(da) * 1.6)} ${f(Math.cos(da) * 1.4 + Math.cos(da - (bend >= 0 ? 1.4 : -1.4)) * -0.4)} ${f(Math.sin(da) * 2.2)}`;
        for (let u = 0.16; u < 0.94; u += 0.085) for (const side of [1, -1]) { // barbules: soft hairs leaning out both sides
          const p = at(u), q = at(u + 0.03), ta = Math.atan2(q[1] - p[1], q[0] - p[0]), ba = ta + side * (0.32 + R() * 0.22), bl = 2.2 + R() * 1.8;
          const tick = `M${f(p[0])} ${f(p[1])}q${f(Math.cos(ba) * bl * 0.55)} ${f(Math.sin(ba) * bl * 0.55)} ${f(Math.cos(ba - side * 0.15) * bl)} ${f(Math.sin(ba - side * 0.15) * bl)}`;
          if (u < 0.62) fuzzL += tick; else fuzzD += tick;
        }
        if (i % 2 === 0) pale += qd(0.08, 0.42);
      }
      return `<path d="${light}${dark}" ${ln('#eddcbc', 5.4)} opacity=".35"/><path d="${fuzzL}" ${ln('#d4b88e', 0.45)} opacity=".85"/><path d="${fuzzD}" ${ln('#a9845a', 0.45)} opacity=".8"/>` +
        `<path d="${light}" ${ln('#c09c6e', 1.1)}/><path d="${dark}" ${ln('#94704a', 1)}/><path d="${pale}" ${ln('#f6ead2', 0.5)}/>` +
        `<path d="M${f(bx)} ${f(by)}L${f(qx)} ${f(qy)}" ${ln('#a88d68', 1.9)}/><path d="M${f(bx)} ${f(by)}L${f(qx)} ${f(qy)}" ${ln('#f4ead6', 0.9)}/>`;
    };
    const twig = 'M3 22C16 16 34 22 61 12', snow = 'M4 19.6C9 15.4 15 15.6 19 17.6C23 15.4 28 17.2 31 18.8C36 16.4 41 18.6 44 17.4C49 13.6 56 11.6 61 10C57 14.4 50 16 45 19.2C39 20.6 34 20.6 30 21C25 19.6 20 20.6 16 20.8C11 19.8 7 21.4 4 21.6Z';
    return `<ellipse cx="31" cy="58.4" rx="14" ry="2" fill="#2a1f1a" opacity=".1"/>` +
      `<path d="${twig}" ${ln('#4a3020', 4.6)}/><path d="${twig}" ${ln('#7d5a3e', 2.6)}/><path d="M44 17l7 -9M51 14.6l5 3.4" ${ln('#4a3020', 2)}/>` +
      `<path d="${snow}" ${o('#fbfcfd', '#a9bccb', 1.1)}/>` +
      down(42.4, 20.6, 1.05, 1.3, 15, 6, -1.9, 5) + // the small one, behind
      down(20.6, 22.6, 1.85, 1.6, 22, 7, -1.3, -7) +
      down(32.4, 24, 1.4, 1.6, 27, 8, -1.65, 6) +
      `<g fill="#fff" stroke="#a9bccb" stroke-width=".6"><circle cx="9" cy="33" r="1.2"/><circle cx="56" cy="31" r="1"/><circle cx="54" cy="49" r=".9"/></g>`;
  },
  // a long, curving crane feather: white, with a black tip
  crane_plume: (u) => {
    const vane = 'M13.6 55.4C10.6 40 22.6 15.6 54.4 6.6C55.2 25.6 41.6 47.4 18.8 55.6L19.6 50.6Z';
    return `${ground(22, 59)}<clipPath id="${u}v"><path d="${vane}"/></clipPath><path d="${vane}" ${o('#fbfaf6', '#9a948a', 1.3)}/>` +
      `<g clip-path="url(#${u}v)"><path d="M13 55.6C24 47 38 31 52.4 9" fill="none" stroke="#e7e2d8" stroke-width="5" stroke-linecap="round" opacity=".55"/>` +
      `<path d="M25 39l-6 -1.6M36 37l6.6 .6M29 45l6 1.4" ${ln('#b9b2a6', 0.9)} opacity=".8"/>` +
      `<path d="M33 13.6L36.4 17.6L38.8 17L41.4 21.4L44 21L46.4 25.4L49.2 25.2L51.8 29.6L70 30L64 -4L30 0Z" fill="#2a2624"/>` +
      `<path d="M46.4 15.4l-4.6 -1.4M49 19.8l4.4 .2M50.4 11.6l3.4 -.6" ${ln('#57504a', 0.9)}/></g>` +
      `<path d="${vane}" fill="none" stroke="#9a948a" stroke-width="1.3" stroke-linejoin="round"/><path d="M44.6 17.4L54.4 6.6" fill="none" stroke="#1a1614" stroke-width="1.3"/>` +
      `<path d="M8 61L52.6 9" ${ln('#c4bcae', 1.5)}/><path d="M43.4 19.6L52.6 9" ${ln('#77706a', 1.2)}/>${shine('M20 44C22 38 25 33 28.6 29', 1.4, 0.8)}${shine('M30 25.6C33 22 35.6 19.6 38 18', 1.1, 0.55)}`;
  },
  // a white swan quill cut into a pen, a blot of ink by its nib
  swan_quill: () => `${ground(20, 59)}<path d="M8 58.4c-3 1.4 -3.6 4 -.4 4.6c3.6 .6 8.4 -1 8 -3.4c-.4 -2.2 -4.4 -2.6 -7.6 -1.2Z" fill="#2c3550" opacity=".85"/>` +
    `<path d="M22.6 40.6C20.6 27 31 12.6 53 5.4C54.6 21 44.6 35.6 26.6 43.6L27 38.6Z" ${o('#fbfaf6', '#9a948a', 1.3)}/>` +
    `<path d="M21.6 41.4C30 33 39 23 51 9" fill="none" stroke="#e7e2d8" stroke-width="4" stroke-linecap="round" opacity=".6"/>` +
    `<path d="M10.6 56.4L51 8" ${ln('#d6c49c', 2.4)}/><path d="M10.6 56.4L22 42.8" ${ln('#e9dcbc', 1.2)}/>` +
    `<path d="M7.4 60.4L10 55.4L12.6 57.4Z" fill="#2c3550" stroke="#1c2338" stroke-width=".7" stroke-linejoin="round"/><path d="M9.6 57.8l1.6 -1.6" ${ln('#e9dcbc', 0.6)}/>` +
    `<path d="M31 30l-6 -1M37 23l-6 -1.6M38 30.6l6 0M30 37l6 1.4" ${ln('#b9b2a6', 0.9)} opacity=".8"/>${shine('M27 36C29 28 34 21 41 15', 1.4, 0.8)}`,
  // a faded postcard from the harbour shop: a sea eagle on a floe of drift ice at sunrise
  drift_ice_postcard: (u) => `${ground(24, 58)}<g transform="rotate(-6 32 33)"><rect x="6" y="13" width="52" height="40" rx="1.6" ${o('#fffaf0', '#8a7b70', 1.4)}/>` +
    `<linearGradient id="${u}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8c9b8"/><stop offset="1" stop-color="#f4e2c8"/></linearGradient>` +
    `<rect x="9.4" y="16.4" width="45.2" height="27" fill="url(#${u}s)"/><circle cx="46" cy="27" r="3.4" fill="#f9d79a"/>` +
    `<path d="M9.4 31L17 27.4L24 30L31 26.6L39 30.4L54.6 28.4V34H9.4Z" fill="#a9b6c6"/><rect x="9.4" y="33.6" width="45.2" height="9.8" fill="#6f94ad"/>` +
    `<path d="M11 41.6L13 37.6L22 36.4L34 36.8L40 38.6L39 41.8Z" fill="#f3f6f8" stroke="#9fb6c6" stroke-width=".6"/><path d="M42 40.4L44 38.6L51 38.8L52.6 40.6Z" fill="#eef3f6"/>` +
    `<g transform="translate(19.4 20.8) scale(.19)">${miniBird(eagle, u + 'e', 'stellers_sea_eagle')}</g>` +
    `<path d="M10 16.4h44.6v27H10" fill="#f6dcb6" opacity=".16"/>` +
    `<path d="M10 47.6h22M10 50.4h15" ${ln('#8a7b70', 1)}/><path d="M38 46.6l14 -.4" ${ln('#c8323c', 1.1)} opacity=".7"/></g>` +
    `<path d="M44 9.6l10 2.6l-1.4 5.4l-10 -2.6Z" fill="#efe1b4" opacity=".8"/>`,
  // a slate-black crest feather with neat white spots, like snow on a dark coat
  speckled_crest_feather: () => {
    let sp = '';
    for (const [t, w, r] of [[0.2, 4.2, 1.5], [0.34, 5.4, 1.7], [0.48, 5.8, 1.8], [0.62, 5.2, 1.7], [0.76, 4, 1.5], [0.88, 2.4, 1.2]]) {
      const x = 14 + 34 * t, y = 53 - 40 * t; // along the shaft, a spot either side of it
      sp += `<ellipse cx="${f(x - w * 0.62)}" cy="${f(y - w * 0.5)}" rx="${r}" ry="${f(r * 0.7)}" transform="rotate(-50 ${f(x - w * 0.62)} ${f(y - w * 0.5)})"/><ellipse cx="${f(x + w * 0.62)}" cy="${f(y + w * 0.55)}" rx="${r}" ry="${f(r * 0.7)}" transform="rotate(-50 ${f(x + w * 0.62)} ${f(y + w * 0.55)})"/>`;
    }
    return `${ground(19, 59)}<path d="M15.6 55C11.6 42 20.6 20.6 46.6 10.2C50.6 13 51.4 17 49.6 21.6C46 36 34.6 49.6 19.6 56.6L19 51.6Z" ${o('#3b3c42', '#1b1b1f', 1.3)}/>` +
      `<path d="M10 61L47 13.6" ${ln('#9d9ca3', 1.3)}/><g fill="#f7f5f0">${sp}</g>` +
      `<path d="M47.4 14.6l3.6 -1.4M49.6 19.4l2.4 .4M24.4 49.6l-1.6 3" ${ln('#1b1b1f', 1)}/>${shine('M20.4 46C21.6 36 28 27 37 19.6', 1.2, 0.35)}`;
  },
  // an owl pellet on a folded tissue: a blunt, lumpy, felted grey plug of fur, a few small bones poking out of it
  owl_pellet: (u) => {
    const R = rngFrom('owl_pellet');
    const pts = []; // the lumpy outline: a short fat cylinder with blunt rounded ends
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 6.283, c = Math.cos(a), sn = Math.sin(a);
      const r = 1 + (R() - 0.5) * 0.14 + (i % 5 === 2 ? 0.07 : 0), ry = 7.8 * (1 - c * 0.12); // fatter at the left end
      pts.push([32 + Math.sign(c) * Math.pow(Math.abs(c), 0.8) * 17.6 * r, 38.6 + Math.sign(sn) * Math.pow(Math.abs(sn), 0.85) * ry * r]);
    }
    const body = pathD(pts);
    let fuzz = '', fur = '';
    pts.forEach(([x, y], i) => { const a = Math.atan2(y - 38.6, (x - 32) / 2) + (R() - 0.5), l = 0.8 + R() * 1.1; fuzz += `M${f(x)} ${f(y)}l${f(Math.cos(a) * l)} ${f(Math.sin(a) * l)}`; });
    for (let i = 0; i < 30; i++) { const x = 17 + R() * 30, y = 32.6 + R() * 12, a = R() * 3; fur += `M${f(x)} ${f(y)}q${f(Math.cos(a) * 1.6)} ${f(-1 - R())} ${f(Math.cos(a) * 3.2)} 0`; }
    // small bones: a couple of shaft ends, a rib and a bit of jaw, sticking out at odd angles
    const bone = (d, w) => `<path d="${d}" ${ln('#7d7366', w + 1.1)}/><path d="${d}" ${ln('#f2ece0', w)}/>`;
    return `${ground(24, 58)}<path d="M5 44L13 28L41 24L58 30L54 49L24 53Z" ${o('#fbfaf6', '#c9bfae', 1.2)}/><path d="M13 28L20 41L54 49M41 24L36 38" ${ln('#e2dbcd', 1)}/><path d="M58 30L50 33L54 49" fill="#efe9dd" stroke="#c9bfae" stroke-width="1" stroke-linejoin="round"/>` +
      bone('M40.6 33.4L46.4 27.4', 1.8) + bone('M17.6 41.6Q14.4 43.6 12.6 47.2', 1.1) +
      `<path d="${fuzz}" ${ln('#8a8072', 0.6)}/><path d="${body}" ${o('#8f877c', '#5a5249', 1.2)}/>` +
      `<clipPath id="${u}p"><path d="${body}"/></clipPath><g clip-path="url(#${u}p)"><path d="M10 41.6Q32 47 56 40.4V52H10Z" fill="#6f675d" opacity=".55"/><path d="M14 34.6Q30 29.4 50 33.4" ${ln('#aaa195', 2.4)} opacity=".6"/></g>` +
      `<path d="M20 35.6q4 -2 7 .4M34 33.4q4 -1.6 6.6 .6M24 44q4 1.6 8 -.2M38.4 43.2q3 1.2 6 -.6" ${ln('#a39a8d', 1.6)} opacity=".8"/>` +
      `<path d="${fur}" ${ln('#6a6157', 0.9)}/><path d="M22 35q3 -1.6 5 0M33 33.6q3 -1.6 5 0M28 42q3 -1.6 5 0M40 41q3 -1.6 5 0" ${ln('#c4baa8', 0.8)} opacity=".8"/>` +
      bone('M28.4 38.4L32.8 36.6', 1.4) + bone('M45.6 42.2L50.4 44.4', 1.5) +
      `<path d="M45.8 42.6l.4 1.3M47.4 43.3l.3 1.3M49 44l.2 1.2" ${ln('#a89e8e', 0.6)}/>` + // teeth on the bit of jaw
      `${shine('M26 33C30 31.6 35 31.4 39 32', 1, 0.3)}`;
  },
  // ── Andean Antpitta Farm ──
  // a spare red plastic flower off a Huembo feeder: five round petals, a yellow ring round the hole in the middle, the
  // short peg on its back that snaps into the feeder, a shine on the plastic
  huembo_feeder_flower: () => {
    let p = '';
    for (let i = 0; i < 5; i++) { const a = -90 + i * 72, r = (a * Math.PI) / 180, cx = 31 + Math.cos(r) * 10.4, cy = 30 + Math.sin(r) * 9.2; p += `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="9.4" ry="7.6" transform="rotate(${a} ${f(cx)} ${f(cy)})"/>`; }
    return `${ground(19, 57)}<path d="M36.4 40.6L41.6 51.6Q42.4 54 40 54.8Q37.6 55.4 36.6 53L32 42.4Z" ${o('#c42a34', '#7d1a20', 1.2)}/><ellipse cx="39.2" cy="53.4" rx="2.6" ry="1.6" fill="#7d1a20" transform="rotate(-24 39.2 53.4)"/>` +
      `<g fill="#d8323c" stroke="#8f1f27" stroke-width="1.3" stroke-linejoin="round">${p}</g><g fill="#d8323c">${p.replace(/rx="9.4" ry="7.6"/g, 'rx="8.2" ry="6.4"')}</g>` +
      `<path d="M31 21.4v6M22.6 27.6l5.4 2M39.4 27.6l-5.4 2M25.6 38.6l3.4 -4.4M36.4 38.6l-3.4 -4.4" ${ln('#a8222c', 1)}/>` +
      `<circle cx="31" cy="30.4" r="6.2" ${o('#f6d33a', '#b98a14', 1.2)}/><circle cx="31" cy="30.4" r="2.6" fill="#3a1a14"/><circle cx="31" cy="30.4" r="4.2" fill="none" stroke="#fbe78a" stroke-width=".8"/>` +
      shine('M18.4 22.6C19.6 19.6 22 18 24.6 17.6', 1.6, 0.75) + shine('M43.6 31.6C44 34 43 36.4 41.4 38', 1.2, 0.5);
  },
  // a single flame-orange body feather from the lek, stuck to the wet sill of the hide: an asymmetric vane (broad on one
  // side of the shaft, narrow on the other) with a rounded tip and two splits between its barbs, a fluffy pale down at
  // its base, and the bare pale quill running on past the vane
  flame_orange_feather: (u) => {
    const B = [22.6, 43], T = [47.4, 12.4], dx = T[0] - B[0], dy = T[1] - B[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
    const P = (t, w, c) => [B[0] + dx * t + nx * w, B[1] + dy * t + ny * w, c];
    const vd = pathD([P(0, 0.8), P(0.1, 6), P(0.28, 9.8), P(0.47, 11), P(0.56, 10.8), P(0.53, 8, 1), P(0.6, 10.4), P(0.78, 9.2), P(0.92, 6), P(1, 1.8), P(1.03, -1.4), P(0.96, -3.8), P(0.8, -5.6), P(0.6, -6.2), P(0.46, -6), P(0.39, -4.2, 1), P(0.41, -6), P(0.24, -5.4), P(0.1, -3.8), P(0, -0.8)]);
    let barbs = '';
    for (let t = 0.12; t < 0.95; t += 0.085) { const a = P(t, 0), b = P(t + 0.14, 11.6), c = P(t + 0.1, -6.6); barbs += `M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}M${f(a[0])} ${f(a[1])}L${f(c[0])} ${f(c[1])}`; }
    const q0 = P(-0.33, 0), r1 = P(0.97, 0);
    return `<path d="M2 46.6L62 41.4L62.4 52.6L2.4 58.4Z" ${o('#8a6446', '#5a3e2a', 1.2)}/><path d="M2.2 49.6L62.2 44.4" ${ln('#a98060', 1)}/><path d="M10 54.4l12 -1.2M38 51.6l14 -1.2" ${ln('#6e4c34', 0.8)}/>` +
      `<g fill="#cfe4f0" stroke="#7f9fb4" stroke-width=".6"><ellipse cx="7.4" cy="50" rx="2.2" ry="1.3"/><ellipse cx="52.6" cy="45" rx="1.8" ry="1.1"/><ellipse cx="44" cy="52" rx="1.4" ry=".9"/></g>` +
      // the bare quill, lying on the sill past the end of the vane
      `<path d="M${f(q0[0])} ${f(q0[1])}L${f(B[0])} ${f(B[1])}" ${ln('#a8805a', 2.6)}/><path d="M${f(q0[0])} ${f(q0[1])}L${f(B[0])} ${f(B[1])}" ${ln('#f6e6cf', 1.5)}/>` +
      `<path d="${vd}" transform="translate(.6 1.2)" fill="#2a1f1a" opacity=".2"/><clipPath id="${u}v"><path d="${vd}"/></clipPath><path d="${vd}" ${o('#f2651d', '#a63c0e', 1.2)}/>` +
      `<g clip-path="url(#${u}v)"><path d="M34 0L64 0L64 34L44 30C44 20 40 12 34 8Z" fill="#d94a14" opacity=".6"/><path d="M8 40C16 34 24 33 30 36L32 52L8 52Z" fill="#f7a25a" opacity=".6"/>` +
      `<path d="${barbs}" ${ln('#c4480f', 0.6)} opacity=".75"/></g>` +
      // the downy afterfeather at the base: loose pale wisps either side of the shaft
      `<path d="M22.6 43.4c-3.4 .4 -6.8 -.8 -8 -3.2M22.4 42.6c-2.2 -2 -3.4 -5 -2.6 -7.8M23.4 43.6c-.4 2.8 -3 4.6 -6.2 4.6M24.6 41.8c2.2 2 5 2.4 7.6 1.4" ${ln('#f6cfa8', 1.4)} opacity=".9"/>` +
      `<path d="M${f(B[0])} ${f(B[1])}L${f(r1[0])} ${f(r1[1])}" ${ln('#fbe3c6', 0.9)}/>${shine('M26.4 31C28.6 27 31.8 23.6 35.8 20.8', 1.2, 0.5)}`;
  },
  // the farm's own postcard of Maria the Giant Antpitta (a round rufous bird on long legs, in the ferns), signed by the
  // farmer with a worm drawn in blue biro
  maria_postcard: (u) => `${ground(20, 59)}<g transform="rotate(7 32 32)"><rect x="13" y="5" width="38" height="52" rx="1.6" ${o('#fffaf0', '#8a7b70', 1.4)}/>` +
    `<linearGradient id="${u}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9d3b4"/><stop offset="1" stop-color="#6f9a52"/></linearGradient>` +
    `<rect x="16" y="8" width="32" height="34" fill="url(#${u}g)"/>` +
    `<path d="M16 20L21 17L26 21L31 14L37 20L42 16L48 21V42H16Z" fill="#5f8a44" opacity=".75"/><path d="M18 26q4 -6 8 -1M38 25q5 -7 9 -1M44 30q2 -4 4 -3" ${ln('#3f6a2e', 1.2)}/>` +
    `<path d="M16 37.4Q30 34.4 48 37V42H16Z" fill="#6b4c34"/>` +
    // Maria: round, rufous with fine bars, a grey cap, a heavy bill, long pale legs
    `<path d="M29.2 33.4l-1 4.6M34 33.4l1.2 4.6M28.2 38h-2.4M28.2 38h2.6M35.2 38h2.6M35.2 38h-2" ${ln('#d7cdc4', 1.1)}/>` +
    `<ellipse cx="31.6" cy="27" rx="7" ry="7.6" ${o('#b2582c', '#6e3418', 1)}/><path d="M24.8 25.6Q25.2 18.6 31 18.8Q36 19 37.4 22.4Q33.4 21.6 30 23.6Q27 25.6 25.4 29Z" fill="#8c8b7c"/>` +
    `<ellipse cx="28" cy="28" rx="3" ry="4.6" fill="#6f6040" transform="rotate(-14 28 28)"/><path d="M31 28.6q2.4 -1 5 0M31 31q2.4 -1 5 0M31.4 33.2q2 -.8 4 0" ${ln('#3a2216', 0.6)}/>` +
    `<path d="M37.2 21.8L41.6 23.4L37.4 24.8Z" fill="#2f2a28"/><circle cx="35" cy="22.6" r="1.1" fill="#1f1814"/><circle cx="34.7" cy="22.2" r=".4" fill="#fff"/>` +
    // the farmer's worm and signature in blue biro
    `<path d="M17.6 49.6q2 -3 4 0t4 0t4 0q1.4 1.6 3 .6" ${ln('#2f4fa6', 1.3)}/><circle cx="32.6" cy="49.6" r=".5" fill="#2f4fa6"/>` +
    `<path d="M36 52.4c1.4 -3.6 2.4 -4 2.6 -1.4c.4 2 1.4 -2.6 2.6 -1.6c1 .8 .4 2 1.8 1.2c1.2 -.8 2 -1 4 -.6" ${ln('#2f4fa6', 0.9)}/></g>`,
  // a page of my field notebook (spiral-bound, faintly ruled): a pencil sketch of a pink passionflower hanging on its
  // long tube, washed with watercolour, and the pencil
  passionflower_sketch: (u) => {
    let rings = '';
    for (let x = 15.4; x <= 49; x += 4.2) rings += `<circle cx="${f(x)}" cy="10.6" r=".9" fill="#c9bfae"/><path d="M${f(x - 0.3)} 11c-1.8 -.4 -2 -4.6 .2 -4.8c1.8 -.1 1.8 2.6 .9 3.6" ${ln('#6d6f76', 1.1)}/>`;
    // the flower at the foot of its long tube, turned towards me: ten pointed pink petals, a fringed purple-and-white
    // corona, the stamens in the middle
    let pet = '', fil = '';
    for (let i = 0; i < 20; i++) { const a = Math.PI * (i / 20) * 2 - Math.PI / 2, r = (i % 2 ? 0.5 : 1); pet += `${i ? 'L' : 'M'}${f(32 + Math.cos(a) * 12.6 * r)} ${f(41.6 + Math.sin(a) * 9.6 * r)}`; }
    for (let i = 0; i < 16; i++) { const a = Math.PI * (i / 16) * 2, c = Math.cos(a), sn = Math.sin(a); fil += `M${f(32 + c * 2.2)} ${f(41.6 + sn * 1.8)}L${f(32 + c * 6.4)} ${f(41.6 + sn * 5)}`; }
    return `${ground(20, 59)}<g transform="rotate(-5 32 32)"><rect x="11" y="8" width="42" height="49" rx="1.6" ${o('#fdf8ea', '#9a8f80', 1.3)}/>` +
      `<path d="M14 18h36M14 24h36M14 30h36M14 36h36M14 42h36M14 48h36" ${ln('#c9dbe6', 0.6)}/><path d="M17 12v42" ${ln('#e8b4b4', 0.6)}/>${rings}` +
      `<path d="M18 15Q28 11 46 15" ${ln('#7a8a5a', 1)}/><path d="M24.6 13.4q-4 -1 -6 2q2.4 3 6 -.2Z" fill="#a9c48a" stroke="#6a7a4a" stroke-width=".6"/>` +
      `<path d="M30.6 14.6L30.8 33.6L33.2 33.6L33.2 14.4" fill="#b9d08a" stroke="#6a7a4a" stroke-width=".8" stroke-linejoin="round"/>` +
      `<path d="${pet}Z" fill="#f08fb6" stroke="#9a3a62" stroke-width=".8" stroke-linejoin="round"/><ellipse cx="32" cy="41.6" rx="6.8" ry="5.4" fill="#f6eef6" stroke="#9a3a62" stroke-width=".5"/>` +
      `<path d="${fil}" ${ln('#7b3a7a', 0.9)}/><circle cx="32" cy="41.6" r="1.8" fill="#c8d68a" stroke="#6a7a4a" stroke-width=".5"/>` +
      `<path d="M19 52c2 -1 4 1 6 0M27 52.4h8" ${ln('#8a8a90', 0.7)}/></g>` +
      // the pencil
      `<g transform="translate(-2 -4.4)"><path d="M38 61.4L58.6 43.4L61.6 46.4L41 64.4Z" ${o('#f2c13a', '#a07a14', 1)}/><path d="M58.6 43.4L61.6 46.4L63 42Z" fill="#e8c9a0" stroke="#a07a14" stroke-width=".8" stroke-linejoin="round"/><path d="M62.2 43l.8 -1" ${ln('#3a3030', 1.2)}/>` +
      `<path d="M38 61.4L41 64.4L39 66.2L36 63.2Z" fill="#e07a8a" stroke="#a85060" stroke-width=".8" stroke-linejoin="round"/></g>`;
  },
  // a long fallen bamboo leaf, pressed flat, sticking out of the top of my field guide as a bookmark
  bamboo_leaf_bookmark: (u) => {
    const leaf = 'M30.6 38C32 27 38 15 50.4 2.6C50.6 9.6 45 22 35.4 38.6Z';
    return `${ground(22, 58)}<clipPath id="${u}l"><path d="${leaf}"/></clipPath><path d="${leaf}" ${o('#a9c45a', '#5f7a2a', 1.2)}/>` +
      `<g clip-path="url(#${u}l)"><path d="M40 2L60 2L60 20L44 18Z" fill="#c9a45c" opacity=".85"/><path d="M33 38L49.6 4M31.6 36L47 6M35 37.4L50.4 6" ${ln('#7d9a3a', 0.6)}/></g>` +
      `<path d="M32.8 38.4L49.8 4" ${ln('#e4eeb4', 0.9)}/>` +
      // the book: a green cloth cover with a little bird stamped on it, cream page edges
      `<path d="M8 40.4L46.6 32.6L56.6 47.6L17.6 56.4Z" ${o('#efe6cc', '#8a7b60', 1.2)}/><path d="M17.6 56.4L56.6 47.6L56.8 50.6L18 59.6Z" ${o('#3f6a4a', '#23402c', 1.2)}/>` +
      `<path d="M10 39.4L47.6 31.8L57.4 46.4L18.4 55Z" ${o('#4a7a56', '#23402c', 1.3)}/>` +
      `<path d="M13 40.6L46 34M15.4 44.2L49 37.4" ${ln('#6a9a74', 0.9)}/>` +
      `<path d="M30.6 45.6q2.4 -3 5 -1.6l2.6 -.6l-1.6 1.6q.4 2.4 -2.4 3.4l-3.6 2.4l1 -2.4Z" fill="#d9c27a"/>` +
      `<path d="M31.4 37.6L35.6 36.8" ${ln('#4a7a56', 2.4)}/>${shine('M14.6 42.6L28 40', 1.2, 0.4)}`;
  },
  // a palm fruit that bounced off my hat: a glossy blue-black drupe with its little brown cap, on a piece of the palm's
  // feathery leaf
  dropped_palm_seed: () => {
    let lf = '';
    for (let i = 0; i < 7; i++) { const x = 8 + i * 7.2, y = 40 - i * 4.2; lf += `M${f(x)} ${f(y)}q-5 -7 -6 -15q4 7 9 13Z M${f(x + 1)} ${f(y + 0.6)}q7 3 12 10q-7 -2 -13 -8Z`; }
    return `${ground(20, 58)}<path d="M4 44.4L58 12" ${ln('#5f7a3a', 2)}/><path d="${lf}" fill="#7fa04a" stroke="#4f6a2a" stroke-width=".8" stroke-linejoin="round"/>` +
      `<ellipse cx="33" cy="41" rx="10.6" ry="12.6" transform="rotate(-18 33 41)" ${o('#3b2a4e', '#1c1226', 1.4)}/>` +
      `<ellipse cx="35.6" cy="44" rx="6" ry="7.6" transform="rotate(-18 35.6 44)" fill="#2a1c38" opacity=".7"/>` +
      `<path d="M25.4 30.8L28 29.6L29.2 27.4L31 29.6L33.6 29.4L32.4 31.6L33.6 33.6L30.6 33.4L28.8 35L28 32.6Z" ${o('#8a5a34', '#5a3a1e', 0.8)}/>` +
      `<path d="M29.4 30.4Q28.6 25 31.6 21.6" ${ln('#6a4a2a', 1.6)}/>` +
      shine('M26.4 40C26 36.4 27.6 34 30 33', 1.8, 0.75) + `<ellipse cx="38.6" cy="49.4" rx="1.4" ry=".9" fill="#7d6aa0" opacity=".7"/>`;
  },
  // ── New Zealand Sanctuary Island ──
  // a photocopy of the nest-minder's log, a little grey from the hut's tired copier: a printed table, my night written in
  // blue biro (two times and "all well"), the ranger's signature at the bottom, a staple in the corner
  nest_minder_log_page: () => {
    const R = rngFrom('nest_minder_log_page');
    let specks = '';
    for (let i = 0; i < 14; i++) specks += `<circle cx="${f(12 + R() * 40)}" cy="${f(10 + R() * 46)}" r="${f(0.2 + R() * 0.35)}"/>`;
    const hand = (x, y, w, k = 1) => { let d = `M${f(x)} ${f(y)}`; for (let t = 0; t < w; t += 1.6) d += `q.5 ${f(-1.6 * k)} 1 0q.3 ${f(0.8 * k)} .6 ${f(-0.3 * k)}`; return d; };
    return `${ground(22, 59)}<g transform="rotate(-4 32 32)"><path d="M10 6h44v52H10Z" ${o('#f2f1eb', '#8a867c', 1.3)}/>` +
      `<path d="M10.6 6.6h42.8v2.2H10.6Z" fill="#a9a69c" opacity=".55"/><path d="M53.2 6.6v51" ${ln('#b9b6ac', 1.4)}/>` + // the copier's grey edges
      `<path d="M13.4 12.2h37.2v4.6H13.4Z" fill="#d6d4cb"/><path d="M15 14.6h7M26.4 14.6h6M38 14.6h9" ${ln('#55524c', 1.1)}/>` + // the printed header
      `<path d="M13.4 12.2h37.2v35.4H13.4ZM13.4 22.2h37.2M13.4 28.2h37.2M13.4 34.2h37.2M13.4 40.2h37.2M24.6 12.2v35.4M35.8 12.2v35.4" ${ln('#77746c', 0.6)}/>` +
      `<path d="M13.4 16.8h37.2" ${ln('#77746c', 0.6)}/>` +
      `<path d="${hand(15, 20.6, 7)}${hand(26.6, 20.6, 6)}${hand(15, 26.6, 7)}${hand(26.6, 26.6, 5)}${hand(37.6, 26.6, 9)}" ${ln('#2f4fa6', 0.75)}/>` +
      `<path d="M38.2 19.4l1.6 1.6l3.2 -3.6" ${ln('#2f4fa6', 0.8)}/>` + // a tick in the third column
      `<path d="M15 51.6c1.6 -4 3 -4 2.6 -1.2c-.2 2 1.6 -3 3 -2.4c1.4 .6 -.6 2.8 1 2.6c2.4 -.4 3 -3 5 -2.6c1.6 .4 .8 2 3 1.4c2 -.6 4 -.8 8 -.4" ${ln('#2a2624', 0.85)}/>` + // the ranger's signature
      `<path d="M15 54.4h20" ${ln('#99958b', 0.5)}/>` +
      `<g fill="#6a675f" opacity=".55">${specks}</g>` +
      `<path d="M12 9.4l4.4 -2.2" ${ln('#8f9298', 1.4)}/><path d="M12.2 9.2l4.2 -2.1" ${ln('#d6d8dc', 0.5)}/></g>`;
  },
  // my ferry ticket to the island: a deep blue band with a little white ferry and the sea, printed lines, a hole the
  // deckhand punched, a perforated stub, and a little takahē in the corner as the island's badge
  island_ferry_ticket: () => {
    let perf = '';
    for (let y = 16.6; y < 46; y += 2.6) perf += `<circle cx="44.6" cy="${f(y)}" r=".55"/>`;
    return `${ground(24, 58)}<g transform="rotate(-10 32 32)"><path d="M6 15h50v32H6Z" ${o('#f6efdc', '#8a7b60', 1.3)}/>` +
      `<path d="M6.7 15.7h37.2v11H6.7Z" fill="#2b5d8c"/><path d="M6.7 23.4q5 -1.4 9.4 0t9.4 0t9.4 0t9 0v3.3H6.7Z" fill="#4e86b4"/>` +
      `<path d="M13 22.4h14.4l-1.8 2.2H14.4Z" fill="#fbfaf5"/><path d="M15.4 22.4v-2.4h8.4l1.6 2.4ZM17.6 20v-1.6h4.4l.8 1.6Z" fill="#fbfaf5"/><path d="M16.6 21.2h6.4" ${ln('#2b5d8c', 0.5)}/>` +
      `<path d="M30.6 18.8h10M30.6 21.4h7" ${ln('#e6eef4', 1)}/>` +
      `<path d="M10 31h20M10 34.4h14M10 37.8h17M10 41.2h11" ${ln('#7a6e5c', 1)}/>` +
      `<circle cx="37.4" cy="38.4" r="2.4" fill="#cfc4b0" stroke="#8a7b60" stroke-width=".8"/>` + // the punched hole
      `<g fill="#8a7b60">${perf}</g><path d="M48 19.6v4M50.6 19.6v4M48 30h6M48 33.4h4.4" ${ln('#7a6e5c', 0.9)}/>` +
      // the island's badge: a little takahē
      `<g transform="translate(51 42.6) scale(.5)"><path d="M-1.4 -1L-1.8 2M1.4 -1L1.8 2" stroke="#d9493e" stroke-width="1"/><path d="M-6 -3C-5.6 -6.4 -2.6 -7.6 0 -7.6C2.6 -7.6 4.4 -6.4 5 -5C6.4 -6 7.4 -6 8 -4.6L7 -3.4C5 -2.6 3 -.6 0 -.6C-3 -.6 -5.6 -1.4 -6 -3Z" fill="#33509c"/><path d="M-5.6 -3.4C-4.6 -6.4 -1.6 -7 1 -6.4C1.8 -5 1 -3.6 -1 -3.2C-3 -2.8 -4.4 -3 -5.6 -3.4Z" fill="#5f7d3c"/><path d="M7.4 -5.4L10 -3.8L7.6 -3.2Z" fill="#d8282e"/></g></g>`;
  },
  // a quick sketch at the feeder in three colours on a loose page taped into my notebook: the male's black head, white
  // ear tufts and yellow shoulder band, the female beside him as a brown smudge with a white wing bar; the three pencils
  hihi_sketch: () => `${ground(22, 59)}<g transform="rotate(4 32 32)"><path d="M9 8h46v46H9Z" ${o('#fbf7ea', '#9a8f80', 1.3)}/>` +
    `<path d="M24 5.4l12 1.6l-.6 4.4l-12 -1.6Z" fill="#efe1b4" opacity=".85"/>` + // a strip of tape
    `<path d="M14 44q10 -2.4 20 -1M14 46.6q8 -1 14 0" ${ln('#a39a8a', 0.6)}/>` + // the pencil-line twig
    // the male: grey-olive body, a cocked tail, black head and bib, white tufts, the yellow band, a white wing bar
    `<path d="M17.4 37.6L12.6 27.4L14.8 27.2L20.4 35.6Z" fill="#5c5548" stroke="#3a3530" stroke-width=".6" stroke-linejoin="round"/>` +
    `<path d="M18.6 37.8C18 33 21.6 29.4 26 28.2C28.4 26.6 31.6 25.8 33.6 27.4C35.2 29 34.6 31.4 33.4 32.6C33 36.4 30.6 40.6 25.6 41.6C21.8 42.2 19 40.6 18.6 37.8Z" fill="#9b9278" stroke="#3a3530" stroke-width=".7" stroke-linejoin="round"/>` +
    `<path d="M24.6 28.8C27 26.6 31 25.6 33.4 27.2C35 28.6 34.8 31.2 33.4 32.6C31.6 33 29.6 32.6 28 31.6C26.6 30.6 25.4 29.8 24.6 28.8Z" fill="#1d1b1d"/>` +
    `<path d="M24.4 29.2C26 30.8 28 32.2 30 32.8L33.2 32.8L32.4 34.6C30 34.8 27 33.6 24.8 31.8Z" fill="#f2c12e"/>` +
    `<path d="M29.6 27.6L28.4 24.8L30.2 26.4L30.6 24.4L31.4 27.4Z" fill="#fff" stroke="#9a948a" stroke-width=".3"/>` +
    `<path d="M33.6 29.4L37 30.6L33.6 31Z" fill="#1d1b1d"/><path d="M21.4 36.2l5.6 -3.8" ${ln('#fbfaf5', 1.2)}/><circle cx="31.8" cy="29.2" r=".55" fill="#fff"/>` +
    // the female: a brown smudge, a white wing bar
    `<path d="M38.6 40.4C38.2 36.6 40.8 34 44 33.4C46.4 32.4 49 33.2 49.4 35.4C49.6 37.6 48.6 39.6 46.6 40.8C44 42.4 39.2 42.6 38.6 40.4Z" fill="#9a7a56" opacity=".85"/>` +
    `<path d="M38.6 39.6L34.8 33.6L36.6 33.4L40.4 38.4Z" fill="#8a6a4a" opacity=".8"/><path d="M41 39l4.4 -2.2" ${ln('#fbfaf5', 1)}/><path d="M49.4 35L51.8 35.6L49.6 36.2Z" fill="#4a3a2a"/>` +
    `<path d="M12.6 14h14M12.6 17h9" ${ln('#8a8a90', 0.7)}/></g>` +
    // the three pencils: black, yellow and brown
    `<g transform="translate(32 53.6) rotate(-10)"><path d="M0 0h20v2.6H0Z" ${o('#2a2828', '#111', 0.7)}/><path d="M20 0l3.4 1.3L20 2.6Z" fill="#e8c9a0"/><path d="M0 3.4h18v2.6H0Z" ${o('#f2c12e', '#a07a14', 0.7)}/><path d="M18 3.4l3.4 1.3L18 6Z" fill="#e8c9a0"/><path d="M0 6.8h16v2.6H0Z" ${o('#8a6a4a', '#5a4030', 0.7)}/><path d="M16 6.8l3.4 1.3L16 9.4Z" fill="#e8c9a0"/></g>`,
  // my pencil, after the kākā on the café table had finished with it: the painted end chewed off in a mess of splinters
  // and bite marks, and a ring of tea where it landed
  kaka_chewed_pencil: () => `${ground(22, 58)}<ellipse cx="25" cy="40" rx="12.4" ry="8.4" fill="none" stroke="#b98a54" stroke-width="2.2" opacity=".45"/><ellipse cx="25" cy="40" rx="11" ry="7.2" fill="#d8b47a" opacity=".2"/>` +
    `<g transform="rotate(-32 32 34)"><path d="M14 30.6h30v6.4H14Z" ${o('#3f7a4a', '#22442a', 1.2)}/><path d="M14 32.8h30" ${ln('#5a9a64', 1)}/><path d="M14 35.2h30" ${ln('#2c5a36', 0.8)}/>` +
    `<path d="M44 30.6L53.4 33.8L44 37Z" ${o('#e8c9a0', '#9a7a50', 1)}/><path d="M50.6 32.8L54.6 33.8L50.6 34.8Z" fill="#3a3434"/>` +
    // the chewed end: splintered pale wood, ragged and gnawed, with a few loose splinters
    `<path d="M14.4 30.6L10.6 29.4L12 31.4L7.4 31.2L10.4 33L6.4 34L10.2 35L7.6 37.6L11.6 36.6L12.2 38.6L14.4 37Z" ${o('#e9cfa2', '#9a7a50', 0.9)}/>` +
    `<path d="M14 31.6l-3 .6M14 34l-4.6 .2M14 36l-2.6 .8" ${ln('#b89668', 0.6)}/><path d="M17.6 30.6l-.6 1.6M21 30.6l-.4 1.4M18.4 37l-.4 -1.4" ${ln('#22442a', 0.8)}/></g>` +
    `<path d="M10 49l3.6 -1M14.6 52.4l2 -2.6M6.6 44.6l3.4 .4" ${ln('#d8b88a', 1.1)}/>${shine('M30.4 27C35 24 40 21 44 19', 1, 0.5)}`,
  // the wiper rubber off the hire car's windscreen, still in its slim steel frame: a straight blade with one bend where it
  // was pulled loose, nibbled all along its top edge, the clip and a stub of the silver wiper arm still on one end
  kea_chewed_wiper: () => {
    const R = rngFrom('kea_chewed_wiper');
    const pts = [];
    for (let t = 0; t <= 1.0001; t += 0.05) { const x = 6 + t * 37, y = 48 - t * 8 - Math.pow(Math.max(0, 1 - t / 0.36), 2) * 3; pts.push([x, y]); }
    let nibble = `M${f(pts[0][0])} ${f(pts[0][1] - 2.6)}`;
    pts.forEach(([x, y], i) => { if (i) nibble += `L${f(x)} ${f(y - 2.6 + (i % 3 === 1 ? R() * 1.6 : 0))}`; });
    const back = pts.slice().reverse().map(([x, y]) => `L${f(x)} ${f(y + 2.6)}`).join('');
    const edge = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y + 1.2)}`).join('');
    const frame = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y + 3.9)}`).join('');
    const [ex, ey] = pts[20], ang = f((Math.atan2(pts[20][1] - pts[17][1], pts[20][0] - pts[17][0]) * 180) / Math.PI);
    // the clip that holds the blade to the arm, and the arm itself snapped off a little way up: in the blade's own frame
    const arm = 'M1.4 -1.6L13.6 -12.8L15.8 -10.6L4.2 1.4Z';
    const clip = `<g transform="translate(${f(ex)} ${f(ey + 1)}) rotate(${ang})">` +
      `<path d="${arm}" ${o('#c9ccd2', '#5e6066', 0.8)}/><path d="M3 -1.2L14.2 -11.6" ${ln('#eef0f3', 0.6)}/><path d="M13.6 -12.8L15.8 -10.6" ${ln('#8e9096', 0.9)}/>` +
      `<path d="M-3.4 -4.4h8.2a1.2 1.2 0 0 1 1.2 1.2v7.4a1.2 1.2 0 0 1 -1.2 1.2h-8.2Z" ${o('#b9bcc2', '#5e6066', 0.9)}/><path d="M-2.4 -3.4h6.4" ${ln('#eef0f3', 0.7)}/>` +
      `${dot(2.6, 0.6, 1.1, '#7c7e84')}${dot(2.3, 0.3, 0.4, '#eef0f3')}</g>`;
    return `${ground(24, 58)}<path d="${nibble}${back}Z" transform="translate(.8 1.4)" fill="#2a1f1a" opacity=".2"/><path d="${frame}" transform="translate(.8 1.4)" ${ln('#2a1f1a', 3.4)} opacity=".2"/>` +
      `<g transform="translate(.8 1.4)" opacity=".2"><g transform="translate(${f(ex)} ${f(ey + 1)}) rotate(${ang})"><path d="${arm}" fill="#2a1f1a"/></g></g>` +
      // the slim steel frame the rubber is clipped into, along its back, with the little claws that hold it
      `<path d="${frame}" ${ln('#5e6066', 3.4)}/><path d="${frame}" ${ln('#c9ccd2', 1.9)}/><path d="${frame}" transform="translate(0 -.5)" ${ln('#eef0f3', 0.6)}/>` +
      [4, 10, 15].map(i => `<path d="M${f(pts[i][0] - 1.2)} ${f(pts[i][1] + 1.6)}h2.4v3.4h-2.4Z" ${o('#b9bcc2', '#6e7076', 0.6)}/>`).join('') +
      `<path d="${nibble}${back}Z" ${o('#2c2c2e', '#111112', 1.1)}/>` +
      `<path d="${edge}" ${ln('#4c4c50', 0.8)}/>` +
      // bite marks: little crescents out of the top edge, pale where the rubber is torn
      pts.filter((_, i) => i % 3 === 1).map(([x, y]) => `<path d="M${f(x - 1)} ${f(y - 2.4)}q1 1.4 2 0" ${ln('#77777c', 0.6)}/>`).join('') +
      clip + shine(`M${f(pts[7][0])} ${f(pts[7][1] - 1)}L${f(pts[14][0])} ${f(pts[14][1] - 1)}`, 1, 0.35);
  },
  // the square of red cellophane the guide put over my torch: thin and crinkled, light coming through it, the rubber band
  // still round one corner
  red_torch_cellophane: (u) => {
    const sq = 'M11.4 13.6L22 12.2L31 13L40.6 10.8L50.6 10.4L51.6 20L50.8 30L52.6 40L53.6 49.8L43 50.6L33 52.2L24 51.8L14.2 53.4L13.4 44L14.6 34L12.4 24Z';
    return `${ground(22, 58)}<path d="${sq}" transform="translate(.8 1.4)" fill="#7a1a14" opacity=".14"/>` +
      `<path d="M19.6 40.4c-6 3 -5 9 1 8.4c6 -.6 9.6 -4.6 7.6 -8.4c-1.6 -3 -5.4 -2.4 -8.6 0Z" fill="none" stroke="#c9a46a" stroke-width="1.6"/>` + // the band, seen through it
      `<path d="${sq}" fill="#e2242c" opacity=".6" stroke="#a8141c" stroke-width="1" stroke-linejoin="round"/>` +
      `<clipPath id="${u}c"><path d="${sq}"/></clipPath><g clip-path="url(#${u}c)">` +
      // crumpled facets: pale and dark planes where it was screwed up and smoothed out again
      `<path d="M22 12L31 24L12 24ZM40.6 10.8L46 22L31 24ZM51.6 20L46 22L50.8 30ZM31 24L46 22L38 36ZM14.6 34L31 24L26 40ZM38 36L50.8 30L52.6 40ZM26 40L38 36L33 52ZM43 50.6L38 36L52.6 40Z" fill="#ff7a70" opacity=".22"/>` +
      `<path d="M31 24L12 24L14.6 34ZM46 22L50.8 30L38 36ZM26 40L14.2 53.4L33 52ZM38 36L43 50.6L33 52Z" fill="#9a0c16" opacity=".16"/>` +
      `<path d="M22 12L31 24L46 22L51.6 20M12 24L31 24L26 40L33 52M14.6 34L26 40L38 36L52.6 40M31 24L38 36L43 50.6M46 22L38 36" ${ln('#ffb4ac', 0.6)} opacity=".55"/></g>` +
      `<path d="M27.8 41.6c.8 2.6 -1.6 5.6 -5.4 6.6" fill="none" stroke="#d9b678" stroke-width="1.6" stroke-linecap="round"/>` + // the band, on top where it crosses the edge
      shine('M15 17.4L29 15.6', 1.4, 0.75) + shine('M48.4 22.6L49.4 34', 1, 0.5);
  },
};
const SOUV = {
  // a fish owl (Kotan kor kamuy, the god who guards the village) carved in the Ainu manner from one block of pale,
  // unpainted wood: flat knife-cut planes catching the light, short sideways ear tufts, eyes cut as deep rings, the
  // breast incised with thorned aiushi lines and moreu spirals, standing on a log slice incised with a moreu swirl; an
  // inaw (a willow wand shaved into curls) stuck in the base beside it
  carved_fish_owl: (u) => {
    const W = '#d2a46c', LT = '#e6c592', DK = '#ad7d48', DD = '#8e6136', CUT = '#5c3b1e', EDGE = '#6e4a28';
    const body = 'M26 12.6L38 12.6L42.4 15.8L44.8 23.6L45.6 32.6L44.6 41.6L42.2 47.6L37.6 50.6L26.4 50.6L21.8 47.6L19.4 41.6L18.4 32.6L19.2 23.6L21.6 15.8Z';
    const tuft = 'M22.6 15.4L13.4 12.2L11.6 15.2L15.6 17.2L13.6 19.2L20.6 20.4Z';
    const INAW = 'M50.6 21.6C53 22.4 54 25 53.4 27.6C53 29.4 54 30.6 55.2 30.2C56.2 29.8 55.8 28.4 54.8 28.8M50.6 22.6C51.8 25 51.6 28 50.8 30.4C50.4 31.8 51.4 33 52.6 32.4C53.4 31.8 52.8 30.8 52 31.2M50.4 22C48.6 23.6 48.4 26 49.2 28.2C49.8 29.6 48.8 30.8 47.8 30.2M50.8 20.8C53.6 20.2 55.8 21.8 56.2 24.4C56.4 26 57.6 26.8 58.4 26.2C59 25.6 58.4 24.6 57.6 25';
    const thorns = (x, y0, y1, k) => { let d = `M${x} ${y0}V${y1}`; for (let y = y0 + 2.4; y < y1 - 0.5; y += 3) d += `M${x} ${f(y)}l${f(-1.9 * k)} -1.5M${x} ${f(y)}l${f(1.9 * k)} -1.5`; return d; };
    const spiral = (x, y, r, k) => `M${f(x + r * k)} ${f(y)}A${f(r)} ${f(r)} 0 1 ${k > 0 ? 0 : 1} ${f(x - r * k)} ${f(y)}A${f(r * 0.66)} ${f(r * 0.66)} 0 1 ${k > 0 ? 0 : 1} ${f(x + r * 0.3 * k)} ${f(y)}A${f(r * 0.3)} ${f(r * 0.3)} 0 1 ${k > 0 ? 0 : 1} ${f(x - r * 0.1 * k)} ${f(y - r * 0.2)}`;
    // the inaw, behind: a pale peeled wand with long curled shavings falling from its top
    let s = `<ellipse cx="32" cy="60.6" rx="20" ry="2.4" fill="#2a1f1a" opacity=".2"/>` +
      `<path d="M49.6 52L50.6 20.6" ${ln('#8f7a5e', 2.6)}/><path d="M49.6 52L50.6 20.6" ${ln('#efe3c6', 1.6)}/>` +
      `<path d="${INAW}" ${ln('#a08d70', 1.7)}/><path d="${INAW}" ${ln('#fbf3de', 0.9)}/>`;
    // the base: a thick log slice, its side incised all round with a moreu swirl
    s += `<path d="M13.6 51.4V56.6C19 61 45 61 50.4 56.6V51.4Z" ${o('#b98a56', EDGE, 1.3)}/>` +
      `<path d="M16.6 57.4c-.4 -2.4 2 -3.6 3.6 -2.4c1.4 1 .2 2.8 -1 2.2c3 1.6 5 1.8 7 1.2c-1 -2.4 1.4 -3.8 3 -2.6c1.2 .9 .2 2.6 -1 2c2.6 .8 5 .8 7.6 0c-1.2 -.6 -2.2 -1.1 -1 -2c1.6 -1.2 4 .2 3 2.6c2 .6 4 .4 7 -1.2c-1.2 .6 -2.4 -1.2 -1 -2.2c1.6 -1.2 4 0 3.6 2.4" ${ln(CUT, 0.9)}/>` +
      `<ellipse cx="32" cy="51.4" rx="18.4" ry="4.4" ${o('#e2c08e', EDGE, 1.3)}/><ellipse cx="32" cy="51.4" rx="12" ry="2.6" ${ln('#c29a62', 0.7)}/><ellipse cx="32" cy="51.4" rx="6" ry="1.3" ${ln('#c29a62', 0.7)}/>`;
    // ear tufts: short flat wedges, cut with a ridge down the middle
    s += `<path d="${tuft}" ${o(DK, EDGE, 1.1)}/><path d="M22 16.6L13.4 14.4L15.6 17.2L20.6 20.4Z" fill="${LT}"/>` +
      `<g transform="translate(64 0) scale(-1 1)"><path d="${tuft}" ${o(DK, EDGE, 1.1)}/><path d="M22 16.6L13.4 14.4L15.6 17.2L20.6 20.4Z" fill="${DD}"/></g>`;
    // the body: one block, faceted by the knife: a lit left plane, a shaded right plane, the front between
    s += `<path d="${body}" ${o(W, EDGE, 1.3)}/><clipPath id="${u}o"><path d="${body}"/></clipPath><g clip-path="url(#${u}o)">` +
      `<path d="M18 12L26 12.6L24.4 22L23 33L23.8 43L26.4 51L18 51Z" fill="${LT}"/>` +
      `<path d="M46 12L38 12.6L39.6 22L41 33L40.2 43L37.6 51L46 51Z" fill="${DK}"/>` +
      `<path d="M38 12.6L42.4 15.8L44.8 23.6L45.6 32.6L44.6 41.6L42.2 47.6L37.6 50.6L40.2 43L41 33L39.6 22Z" fill="${DD}" opacity=".45"/>` +
      // the folded wings, cut as long planes down each side, with notched feather cuts
      `<path d="M23.6 27.4L22.4 38L24.2 47.4M40.4 27.4L41.6 38L39.8 47.4" ${ln(CUT, 0.9)}/>` +
      `<path d="M21.4 31.6l1.8 -1.2M21.2 35.8l1.8 -1.2M21.4 40l1.8 -1.2M22.2 44.2l1.8 -1.2M42.6 31.6l-1.8 -1.2M42.8 35.8l-1.8 -1.2M42.6 40l-1.8 -1.2M41.8 44.2l-1.8 -1.2" ${ln(CUT, 0.7)} opacity=".8"/>` +
      // the breast panel: an incised outline, a thorned aiushi line down the middle and either side, moreu spirals
      `<path d="M32 36.4C32 32.6 28.2 31.4 26.6 33.4C25.2 35.2 27 37.2 28.6 36.2C29.6 35.4 28.8 34.2 28 34.6M32 36.4C32 32.6 35.8 31.4 37.4 33.4C38.8 35.2 37 37.2 35.4 36.2C34.4 35.4 35.2 34.2 36 34.6" ${ln(CUT, 0.85)}/>` +
      `<path d="${thorns(32, 36.4, 48.4, 1)}" ${ln(CUT, 0.8)}/>` +
      `<path d="M26.4 38.6Q25.6 43.6 28 48.6M37.6 38.6Q38.4 43.6 36 48.6M26.2 41.4l1.6 -.4M26.4 44.4l1.7 -.2M27 47.2l1.6 0M37.8 41.4l-1.6 -.4M37.6 44.4l-1.7 -.2M37 47.2l-1.6 0" ${ln(CUT, 0.75)}/>` +
      `</g>`;
    // the face: the brow cut as a ridge, the eyes as almond-shaped chisel cuts (a shadowed upper facet, a lit lower one, a
    // dark pit), a faceted beak
    s += `<path d="M22.4 19.4Q27 17.4 31.2 20.4M41.6 19.4Q37 17.4 32.8 20.4" ${ln(LT, 1.5)}/><path d="M22.8 20.4Q27 18.6 31 21.2M41.2 20.4Q37 18.6 33 21.2" ${ln(CUT, 0.8)}/>` +
      [[1, LT, DD], [-1, W, '#7a5230']].map(([k, lit, sh]) => { const x = (v) => f(32 - k * (32 - v)); // left eye, then its mirror
        return `<path d="M${x(22.6)} 24.4Q${x(26.6)} 20.4 ${x(31)} 24.2Q${x(27.2)} 28.6 ${x(22.6)} 24.4Z" fill="${lit}" stroke="${CUT}" stroke-width="1" stroke-linejoin="round"/>` +
          `<path d="M${x(22.6)} 24.4Q${x(26.6)} 20.4 ${x(31)} 24.2Q${x(27)} 23.4 ${x(22.6)} 24.4Z" fill="${sh}"/>` +
          `<path d="M${x(24.4)} 24.4Q${x(27)} 22.8 ${x(29.4)} 24.4Q${x(27)} 26 ${x(24.4)} 24.4Z" fill="#3a2210"/>`; }).join('') +
      `<path d="M30.2 25.4L32 25.4L32 31.4Z" fill="${LT}" stroke="${CUT}" stroke-width=".6" stroke-linejoin="round"/><path d="M32 25.4L33.8 25.4L32 31.4Z" fill="${DD}" stroke="${CUT}" stroke-width=".6" stroke-linejoin="round"/>` +
      `<path d="M24.4 50.6l-1 1.6M27.2 50.8v1.8M36.8 50.8v1.8M39.6 50.6l1 1.6" ${ln(CUT, 1.2)}/>${shine('M21.8 21C22.6 17.8 24.6 15 27 13.8', 1.2, 0.5)}`;
    return s;
  },
  // a mate burilado from Peru: a little round gourd, its skin scratched with a burin into fine black line drawings and
  // toned brown with burning, a spatuletail hovering at a trumpet flower on the front, zig-zag bands round the top and
  // bottom, a lid cut round the stalk; it stands on a coiled straw ring
  carved_hummingbird_gourd: (u) => {
    const CUT = '#3a2210', BURN = '#8a5426';
    const band = (y, k) => { let d = ''; for (let x = 11; x < 53; x += 3.4) { const yy = v => y + 3.4 * (1 - ((v - 32) / 22) ** 2) * k; d += `${x === 11 ? 'M' : 'L'}${f(x)} ${f(yy(x))}L${f(x + 1.7)} ${f(yy(x + 1.7) - 2.6)}`; } return d; };
    const curve = (y, k) => `M10.4 ${f(y)}Q32 ${f(y + 7 * k)} 53.6 ${f(y)}`;
    let s = `<ellipse cx="32" cy="60.6" rx="22" ry="2.4" fill="#2a1f1a" opacity=".2"/>`;
    // the straw ring
    s += `<ellipse cx="32" cy="56.6" rx="15.6" ry="3.6" ${o('#c9a46a', '#7a5a2e', 1.2)}/><path d="M18.6 55.6l2 2.6M23 54.2l2 3.4M28 53.6l1.4 3.6M33 53.6l1 3.6M38 54l.6 3.4M42.6 54.6l.4 3" ${ln('#8a6a3a', 0.8)}/>`;
    // the gourd, burnt darker towards its edges
    const body = 'M27 15.4C28.6 13.8 35.4 13.8 37 15.4C37.6 17.6 37.8 18.6 40 19.4C49.6 22 55.4 29.2 55.4 37C55.4 47.4 45.6 54.6 32 54.6C18.4 54.6 8.6 47.4 8.6 37C8.6 29.2 14.4 22 24 19.4C26.2 18.6 26.4 17.6 27 15.4Z';
    s += `<radialGradient id="${u}g" cx=".38" cy=".38" r=".7"><stop offset="0" stop-color="#f1d196"/><stop offset=".55" stop-color="#dcae68"/><stop offset="1" stop-color="#a8723a"/></radialGradient>`;
    s += `<path d="${body}" fill="url(#${u}g)" stroke="#6e4a24" stroke-width="1.3" stroke-linejoin="round"/><clipPath id="${u}c"><path d="${body}"/></clipPath><g clip-path="url(#${u}c)">`;
    // the lid's cut line, and burnt bands with incised zig-zags round the shoulder and the foot
    s += `<path d="M24.4 19.6Q32 23 39.6 19.6" ${ln(CUT, 0.9)}/>`;
    s += `<path d="${curve(23.6, 1)}L53.6 27.6Q32 34.6 10.4 27.6Z" fill="${BURN}" opacity=".75"/><path d="${band(26.6, 1)}" ${ln(CUT, 0.9)}/><path d="${curve(23.6, 1)}M10.4 27.6Q32 34.6 53.6 27.6" ${ln(CUT, 0.8)}/>`;
    s += `<path d="${curve(47.4, 1)}L53.6 51.4Q32 58.4 10.4 51.4Z" fill="${BURN}" opacity=".75"/><path d="${band(50.8, 1)}" ${ln(CUT, 0.9)}/><path d="${curve(47.4, 1)}" ${ln(CUT, 0.8)}/>`;
    // the hummingbird, burnt dark, its outline and feathers scratched in, drawn small (0.72 about its bill) so its two
    // wires can be what they are, about twice its length: crossing once just past its tail, then trailing back to the
    // two racket spoons
    s += '<g transform="translate(0 2)">';
    s += `<path d="M33.6 38.6C32.2 38.8 31.2 39.4 29.8 40C26.8 41.4 23.4 42.8 20.4 43.3C18.8 43.6 17.4 43.8 15.8 43.6M33.6 39.4C32.2 40 31.2 40.2 29.8 40C26.8 39.6 22 39 19 39C17.4 39 15.6 39.2 14 39.2" ${ln(CUT, 0.75)}/>` +
      `<ellipse cx="13.6" cy="43.2" rx="2.4" ry="1.5" fill="${CUT}" transform="rotate(14 13.6 43.2)"/><ellipse cx="11.8" cy="39.2" rx="2.4" ry="1.5" fill="${CUT}" transform="rotate(-4 11.8 39.2)"/>`;
    s += '<g transform="matrix(.72 0 0 .72 15.93 10.03)">';
    s += `<path d="M24.6 38.4C25.6 35.4 29.4 34 32.6 34.6C34.6 33 36.8 33 37.8 34.6L42.6 34.4L37.8 35.6C37.8 37.6 36 39.6 32.6 40.4C29.6 41.6 26.4 41.6 24.6 38.4Z" fill="#4a2c16" stroke="${CUT}" stroke-width=".9" stroke-linejoin="round"/>`;
    s += `<path d="M29.8 35.4L25.4 30.6L27.6 31L31.6 34.8Z" fill="#6a4020" stroke="${CUT}" stroke-width=".8" stroke-linejoin="round"/><path d="M31.4 34.8L29.8 30L32 30.8L33.2 34.4Z" fill="#7a4c26" stroke="${CUT}" stroke-width=".8" stroke-linejoin="round"/>`;
    s += `<path d="M25.4 39.2L22.2 41.6L25.2 41.2L27 40.2Z" fill="#4a2c16" stroke="${CUT}" stroke-width=".7" stroke-linejoin="round"/>`; // the short central tail
    s += `<circle cx="36.2" cy="35.4" r=".8" fill="#f1d196"/><path d="M27.4 37.6q3 -.6 5 1.2M28.4 39.6q2.4 0 3.6 -1" ${ln('#c89a5a', 0.7)}/></g></g>`;
    // the flower it's visiting: a narrow tube hanging from the curl of a stem, drooping and turning to open in a small
    // flared mouth of three lobes facing the bill; two leaves lower on the stem
    s += `<path d="M53.4 47.4Q55.6 39 53.4 33.2Q52.6 31.2 51.4 31.2" ${ln(CUT, 0.8)}/>`;
    s += `<path d="M51.2 31Q51.8 33.6 50.6 35.4Q49.8 36.2 48.8 36.2L48.8 37.2Q50.6 37.4 51.6 35.8Q52.8 33.6 52 31Z" fill="#4a2c16" stroke="${CUT}" stroke-width=".5" stroke-linejoin="round"/>`;
    s += `<path d="M48.9 36.2L47.4 34.9Q46.4 35.1 46.6 36Q45.8 36.6 46.4 37.4Q46.1 38.4 47.1 38.5L48.9 37.2Z" fill="#6a4020" stroke="${CUT}" stroke-width=".5" stroke-linejoin="round"/>`;
    s += `<path d="M54.8 39.6q-.2 3.4 -3 4.6q-.4 -3 3 -4.6Z M53.6 44.8q-3 -1.6 -4.6 -.2q2.4 2.2 4.6 .2Z" fill="#6a4020" stroke="${CUT}" stroke-width=".6" stroke-linejoin="round"/></g>`;
    // the stalk on the lid, and a shine
    s += `<path d="M32 15Q31.6 11.6 34.2 10" ${ln('#6a4a2a', 2)}/><path d="M32 15Q31.6 11.6 34.2 10" ${ln('#9a7a4a', 0.8)}/>`;
    return s + shine('M14.4 32C15.6 27.6 19 24 23 22.4', 1.6, 0.55);
  },
  // a little kākāpō whittled from a piece of old rimu floorboard: warm reddish-brown heartwood with a fine dark streaky
  // grain, flat knife facets catching the light; the heavy, squat parrot leaning forward as it walks, wider than it is
  // tall, a broad dome of a back, a big round head with its owlish facial disc carved as a ring of radiating grooves, a
  // rounded bulbous bill, the short tail lying flat on the base. It stands on an offcut of the same board, its
  // tongue-and-groove ends and an old nail hole still showing.
  carved_rimu_kakapo: (u, px = 64) => {
    const sm = px <= 64; // small: no face grooves; a longer tail and bigger feet, so it reads as a parrot, not a loaf
    const W = '#b0643c', LT = '#cc8458', DK = '#8e4a2a', DD = '#73381e', CUT = '#4e2412', EDGE = '#5e2c16';
    const body = 'M14.6 52.4C11.4 45.4 12.6 36.4 18.6 30.4C23.6 25.4 30.6 22.6 37.4 23C39.8 23.2 41.4 23.6 42.6 24.2C44.6 20.6 48.4 18.8 52.2 19.2C57.6 19.8 61.4 24.4 61.4 30.2C61.4 35.6 58.8 40 54.8 42.4C54 46.6 51 50.6 46.6 52.4Z';
    let s = `<ellipse cx="32" cy="60.6" rx="23" ry="2.4" fill="#2a1f1a" opacity=".2"/>`;
    // the base: an offcut of the floorboard, the tongue on its left end, the groove in its right, an old nail hole
    s += `<path d="M7.6 52.2H56.4V59H7.6V57.2H5V54H7.6Z" ${o('#a85c36', EDGE, 1.2)}/><path d="M53.6 54.6h2.8v1.8h-2.8Z" fill="${CUT}"/>` +
      `<path d="M7.6 52.2H56.4L55.6 50.8H8.6Z" ${o('#c98256', EDGE, 1)}/>` +
      `<path d="M10 55.4q8 -1 16 .2t20 -.4M12 57.6q10 -.6 18 .2" ${ln('#7a3a1e', 0.6)}/>` +
      `<rect x="47.4" y="54.4" width="1.9" height="1.9" rx=".3" fill="#24150e"/><circle cx="48.35" cy="55.35" r="2.1" fill="none" stroke="#4a2a1a" stroke-width=".7" opacity=".6"/>`;
    // the short tail, lying flat on the base behind
    s += sm ? `<g transform="translate(-1.2 0)"><path d="M18.4 42L9.6 45.6L3.2 49.6L3.6 52.2L19.4 52.2Z" ${o(DK, EDGE, 1.2)}/><path d="M6 50.4l11 -6" ${ln(CUT, 0.9)}/>`
      : `<g transform="translate(-1.2 0)"><path d="M17.8 43.6L10.2 48.4L7.4 51.4L8.4 52.2L19.4 52.2Z" ${o(DK, EDGE, 1.1)}/><path d="M10.4 50.4l7 -4.4M13.4 51.4l6 -3.8" ${ln(CUT, 0.6)}/>`;
    s += `<path d="${body}" ${o(W, EDGE, 1.3)}/><clipPath id="${u}k"><path d="${body}"/></clipPath><g clip-path="url(#${u}k)">`;
    // the knife facets: a lit plane over the dome of the back and the crown, a shaded plane under the belly and chin
    s += `<path d="M10 40L16 32L24 26L34 22.6L42 23.4L48 19L56 19.4L48 23.6L43 27L34 28L26 32L20 40L16 54L10 54Z" fill="${LT}"/>` +
      `<path d="M59 38L55 44L51 50L43 53.4L57 56L63 40Z" fill="${DK}"/>` +
      `<path d="M31 41L41 37L49 41L47 48.6L39 52L29 50Z" fill="#bc7046" opacity=".7"/>`;
    // the folded wing, a long low plane, its trailing edge notched into feathers
    const wing = 'M45 31.6C36.4 30.2 27.4 32.8 21.8 38.2C19.2 40.8 18 43.6 18.2 46.2L21.4 45.4L22.6 47.8L25.8 46.2L27.6 48.2L31 45.8C38 42.8 42.8 37.8 45 31.6Z';
    s += `<path d="${wing}" fill="${DK}" opacity=".5"/><path d="${wing}" ${ln(CUT, 0.85)}/><path d="M37.6 36.4l-4.4 4.4M32.4 38.6l-4.2 4M27.4 41.4l-3.4 3" ${ln(CUT, 0.6)} opacity=".8"/>` +
      // the rimu grain: fine dark streaks running along the board, one darker heart streak
      `<path d="M8 30q14 2 26 -1t30 0M8 37q14 3 28 0t28 1M8 45q14 2 28 -.6t28 1.4M8 50.6q14 1.4 28 0t28 1" ${ln('#7a3a1e', 0.55)} opacity=".55"/><path d="M10 41.4q16 3 30 -.4t22 .8" ${ln('#5e2a14', 0.9)} opacity=".35"/></g>`;
    // the face: a carved disc, its rim cut in round the face and radiating grooves fanned out from the bill, the eye
    // drilled in its upper edge
    let gr = '';
    for (let a = -2.75; a <= 2.8; a += 0.34) { if (Math.abs(a) < 0.55) continue; const c = Math.cos(a), sn = Math.sin(a); gr += `M${f(57.6 + c * 3)} ${f(33 + sn * 3)}L${f(57.6 + c * 7.2)} ${f(33 + sn * 7.2)}`; }
    s += (sm ? `<path d="M57.8 26.2A6.8 6.8 0 0 0 51 32.8" ${ln('#e0a074', 1)} opacity=".7"/>` : `<path d="M59 24.8A8.2 8.2 0 1 0 58.2 41.2" ${ln(CUT, 1)}/><path d="M57.8 26.2A6.8 6.8 0 0 0 51 32.8" ${ln('#e0a074', 0.7)} opacity=".7"/>` +
      `<path d="${gr}" ${ln('#7a3a1e', 0.65)}/>`) +
      `<circle cx="53.4" cy="28.2" r="1.5" fill="#2a1408"/><circle cx="53" cy="27.8" r=".45" fill="#f1c9a2" opacity=".8"/>` +
      // the big rounded bill, bulbous and hooked: a lit top plane, a shaded side
      `<path d="M56.8 29.4C60.4 28.4 63.6 30.4 63.8 34.2C64 37 62.8 39.4 61 40.2C60.8 38.4 59.6 37.4 58 37.6C56.4 35.6 56 31.4 56.8 29.4Z" fill="${LT}" stroke="${CUT}" stroke-width=".8" stroke-linejoin="round"/>` +
      `<path d="M61 29.8C62.8 30.8 63.8 32.4 63.8 34.2C64 37 62.8 39.4 61 40.2C60.8 38.4 60.2 37.4 59.4 37.2C61 35.4 61.6 32.4 61 29.8Z" fill="${DD}"/>` +
      // the big feet, cut as two rounded lumps at the front
      (sm ? `<path d="M35.4 52.4q.2 -4 3.2 -3.8q2.6 .2 2.8 3.8ZM43.4 52.4q.2 -3.8 3.2 -3.6q2.6 .2 2.6 3.6Z" ${o('#a85e3a', CUT, 1)}/><path d="M38.4 50.4v2M46.4 50.4v2" ${ln(CUT, 0.8)}/>`
        : `<path d="M37.6 52.6q.4 -2.6 2.6 -2.4q2 .2 2.2 2.4M44.2 52.6q.4 -2.4 2.6 -2.2q2 .2 2 2.2" ${o('#9a5232', CUT, 0.7)}/>`);
    s += shine('M16.4 40C18 34.6 22 30 27 27.4', 1.3, 0.45) + shine('M46.6 22.4C48 21 50 20.4 52 20.6', 1, 0.4) + '</g>';
    return s;
  },
};
function unknownTag(px, what, id) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${px}" height="${px}" data-unknown="1" data-${what}="${clean(id)}" aria-hidden="true"><path d="M12 14H52V52H12Z" fill="#efe6d2" stroke="#8a7f72" stroke-width="2" stroke-dasharray="5 4"/><path d="M25 27C25 18 40 18 40 27C40 33 32 32 32 39M32 45v.5" fill="none" stroke="#c8553d" stroke-width="4" stroke-linecap="round"/></svg>`;
}
/** An expedition bird's keepsake. */
export function expeditionKeepsakeSVG(keepsakeId, { size = 64 } = {}) {
  const px = Number(size) || 64;
  if (!Object.prototype.hasOwnProperty.call(KEEP, keepsakeId)) return unknownTag(px, 'keepsake', keepsakeId);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${px}" height="${px}" class="keepsake-art" data-keepsake="${clean(keepsakeId)}" role="img" aria-label="keepsake">${KEEP[keepsakeId]('xk' + (++UID).toString(36))}</svg>`;
}
/** A porch souvenir from an expedition, standing on its base near the bottom edge. */
export function souvenirSVG(souvenirId, { size = 64 } = {}) {
  const px = Number(size) || 64;
  if (!Object.prototype.hasOwnProperty.call(SOUV, souvenirId)) return unknownTag(px, 'souvenir', souvenirId);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${px}" height="${px}" class="souvenir-art" data-souvenir="${clean(souvenirId)}" role="img" aria-label="souvenir">${SOUV[souvenirId]('xv' + (++UID).toString(36), px)}</svg>`;
}
