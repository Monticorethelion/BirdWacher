// Porchlight Birds — expedition art (travel-only places and their very rare birds; see js/data/expeditions.js).
//
// Cut-paper drawings in the same paper language as js/art/bird.js (flat layered paper, slightly wobbly hand-cut edges,
// a thin shadow under each layer, darker cut edges, small sprites drop the shadows and cut bolder edges). The big
// expedition birds (an owl the size of a fire hydrant, a crane, a swan, a sea eagle) do not fit bird.js's songbird rig,
// so each one is a dedicated drawing in one signature pose, built from shared helpers below. The screens only ever call
// the four functions below:
//
//   expeditionBirdSVG(speciesId, { size = 96, found = true, flip = false })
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
  let s = SIL ? '' : streamRock();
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
  if (!SIL) s += snowyBranch(4, 84.5, 98, 80.5, 4.6, '#5e4b40');
  // broad shoulders, as wide as the head, so the big round head sits down into the body
  const wing = [[35.4, 34.6], [28.8, 41.6], [26.6, 52], [26.8, 66], [31, 79], [38.6, 83.4], [43, 72], [42, 50]];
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
  const head = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; head.push([50 + Math.cos(a) * 18.8, 30 + Math.sin(a) * 16.8]); }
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
  if (!SIL) s += pool(4, 96, 79.4, 99.6, '#b7d3e6', { rimC: '#e4eff7', seed: 3 });
  // neck and head in one piece: a long straight neck, thick at its base, and the Whooper's long wedge of a head, the
  // crown sloping straight down into the bill with no step at the forehead
  const nh = [[59.6, 68], [63, 52], [65.8, 38], [67.4, 26.4], [68.2, 20], [70.2, 16.4], [73.4, 15], [76.6, 15.8], [80, 18.2], [79.4, 23.4], [76.2, 25.6], [74.8, 28.4], [74.2, 37], [74.4, 52], [77.4, 66]];
  s += cut(nh, WH, { id: 'n' });
  s += inside('n', flat([[72.4, 16.6], [80.6, 18.4], [80.4, 24.6], [75.6, 24.2], [73.6, 21.6]], YEL, 0, 0.1));
  s += rim('n', WH);
  // the bill: long, flat-topped, black, the lemon-yellow wedge from the lores reaching forward to a point past the nostril
  s += cut([[76.4, 16.6], [81.6, 19], [86.8, 21.8], [91.2, 24.2], [92.4, 25.8], [91.2, 27, 1], [86, 26.8], [81, 25.6], [76.6, 25]], BK, { id: 'bl', sh: 0 });
  s += inside('bl', flat([[75, 16], [81.6, 18.8], [87.8, 22.6, 1], [82.4, 24.2], [76.6, 25.2]], YEL, 0, 0.1) + (LOD ? '' : line('M83.4 22.2l1.7 .6', '#8a6a10', 0.8)));
  s += eye(74, 19.4, LOD ? 1.3 : 1.05, null);
  const body = [[78, 70], [75, 62], [66, 57.5], [48, 56], [32, 57], [19, 59], [7.5, 61.5, 1], [11.5, 68], [15.5, 77], [25, 83.5], [48, 85.5], [66, 84], [75, 78.5]];
  s += cut(body, WH, { id: 'b' }) + inside('b', flat([[12, 74], [30, 80], [60, 81], [78, 74], [78, 90], [10, 90]], '#e8e4da')) + rim('b', WH);
  const wing = [[67, 61], [52, 58.8], [36, 59.2], [22, 60.4], [11.4, 60.6, 1], [18.6, 63.6], [13.6, 66.4, 1], [21.6, 68], [34, 74.4], [52, 75], [66, 69]];
  let wm = '';
  if (!LOD) for (const [x, y] of [[24, 66], [30, 69], [37, 71.5], [32, 64.5], [40, 67], [47, 69]]) wm += line(`M${x} ${y}q3 2.4 6 0`, '#d7d0c2', 0.8);
  s += cut(wing, WG, { id: 'w' }) + inside('w', wm) + rim('w', WG);
  if (!SIL) {
    s += pool(6, 94, 84.6, 99.4, WATER, { rimC: '#e6f1f8', seed: 5 });
    s += line('M12 90h10M32 89.4h16M62 90.2h14M16 95h14M52 95.4h18', '#e6f1f8', 1.1, 0.9);
  }
  return s;
}

// Steller's Sea Eagle, hunched on a floe of drift ice: dark brown-black, bold white shoulders, white thighs, a white
// wedge-shaped tail, a massive arched yellow-orange bill and yellow feet.
function eagle(prop = true) {
  const DK = '#34291f', WG = '#2a211a', WH = '#f6f3ec', BILL = '#f39a1d', FOOT = '#f4c63c';
  let s = SIL || !prop ? '' : driftIce();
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
  if (!SIL) s += snowyBranch(2, 86.5, 98, 79.5, 4.4, '#6e5547');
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

/** a bird drawing at low detail and without its prop, to sit inside another picture (the postcard's eagle) */
function miniBird(draw, u, seed) {
  const keep = [RND, LOD, SIL, CU, PN];
  RND = rngFrom(seed); LOD = 1; SIL = 0; CU = u; PN = 0;
  try { return draw(false); } finally { [RND, LOD, SIL, CU, PN] = keep; }
}
const BIRD_ART = { blakistons_fish_owl: fishOwl, ural_owl: uralOwl, red_crowned_crane: crane, whooper_swan: swan, stellers_sea_eagle: eagle, crested_kingfisher: kingfisher };

/** An expedition bird. `found: false` draws an ink silhouette of the bird alone. */
export function expeditionBirdSVG(speciesId, { size = 96, found = true, flip = false } = {}) {
  const draw = Object.prototype.hasOwnProperty.call(BIRD_ART, speciesId) ? BIRD_ART[speciesId] : null;
  const b = EXPEDITION_BIRD_BY_ID[speciesId];
  const px = Number(size) || 96;
  if (!draw || !b) return unknownTag(px, 'bird', speciesId);
  const u = 'xp' + (++UID).toString(36);
  let inner;
  RND = rngFrom(String(speciesId)); LOD = px <= 60 ? 1 : 0; SIL = found ? 0 : 1; CU = u; PN = 0;
  try { inner = draw(); } finally { LOD = 0; SIL = 0; RND = Math.random; }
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
const SCENES = { hokkaido_marsh: hokkaidoMarsh };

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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${px}" height="${px}" class="souvenir-art" data-souvenir="${clean(souvenirId)}" role="img" aria-label="souvenir">${SOUV[souvenirId]('xv' + (++UID).toString(36))}</svg>`;
}
