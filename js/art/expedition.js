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
  let s = cut([[0, 96], [12, 93.5], [30, 94.5], [50, 93.8], [70, 94.5], [88, 93.6], [100, 95], [100, 100], [0, 100]], '#4f6f84', { sh: 0 });
  s += cut([[13, 99], [15.5, 92.5], [23, 88.6], [38, 87.3], [60, 87.2], [76, 88.4], [85, 92], [87.5, 99]], '#6d6965', { id: 'rk' });
  s += inside('rk', flat([[60, 89], [80, 90], [86, 98], [66, 99]], '#57524e') + line('M24 95q8 -3 14 1M58 96q6 -2 12 0', '#8a8580', 1));
  s += snowCap([[19, 91.3], [26, 88.6], [42, 87.6], [60, 87.6], [73, 88.6], [81, 91.2], [72, 90.6], [64, 91.6], [52, 90.9], [40, 91.7], [30, 90.8]]);
  return s + line('M2 97.5h9M90 97.6h8M60 99h10', '#cfe2ee', 1, 0.8);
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
  let s = cut([[0, 94], [100, 94], [100, 100], [0, 100]], '#3f5f7a', { sh: 0 });
  s += line('M4 97.5h12M70 98.5h14', '#9cc0d8', 1, 0.8);
  s += cut([[6, 97.5], [9, 91.5], [20, 89.4], [44, 88.8], [70, 89], [86, 90.2], [93, 92.5], [91, 97.6], [60, 98.4], [30, 98.6]], '#e9f1f6', { id: 'ic' });
  s += inside('ic', flat([[6, 93.5], [94, 93], [94, 100], [6, 100]], '#b9d2e2') + line('M30 93.5l4 3M64 93.2l-3 3.6', '#93b4ca', 0.8));
  return s;
}

// ───────────────────────── the birds ─────────────────────────
// Blakiston's Fish Owl, on a rock at the stream edge, face on: the biggest owl in the world, bulky and shaggy, broad
// floppy ear tufts held out sideways, yellow eyes, a white throat patch, bold dark streaks on a buff-brown front and
// big bare grey toes made for gripping fish.
function fishOwl() {
  const BR = '#8a6a48', TU = '#765a3e', WG = '#6c5038', FR = '#b8946a', DK = '#3e2c1e';
  let s = SIL ? '' : streamRock();
  const tuft = [[38.5, 22], [29, 16.5], [18.5, 13.5], [8, 13.6, 1], [14.5, 17.2], [7.5, 20.3, 1], [16.5, 21.2], [11.5, 25.4, 1], [22, 25.2], [31, 30]];
  s += cut(tuft, TU, { id: 'tl' }) + inside('tl', line('M33 22.5L15 16M31 26L13 21.5M27 28.5L17 25.5', DK, 0.9, 0.7)) + rim('tl', TU);
  s += cut(mir(tuft), TU, { id: 'tr' }) + inside('tr', line('M67 22.5L85 16M69 26L87 21.5M73 28.5L83 25.5', DK, 0.9, 0.7)) + rim('tr', TU);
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
  const tail = [[42.8, 72], [41.4, 91.6], [43.6, 97.2], [47, 98.8], [50, 97.8], [53, 98.8], [56.4, 97.2], [58.6, 91.6], [57.2, 72]];
  s += cut(tail, TAIL, { id: 't' }) + inside('t', (LOD ? [84, 91] : [82.6, 86.8, 91, 95.2]).map(y => line(`M40 ${y}q5 1.5 10 0t10 0`, '#9a9082', LOD ? 1.4 : 1)).join('') + line('M50 74V98', '#b9b1a3', 0.6)) + rim('t', TAIL);
  if (!SIL) s += snowyBranch(4, 84.5, 98, 80.5, 4.6, '#5e4b40');
  const wing = [[36, 42], [29.4, 54], [28.8, 68], [32.4, 80], [38.6, 83.4], [43, 72], [42, 54]];
  const wm = sx => (LOD ? [[31.6, 60], [31.6, 70]] : [[32, 52], [30.8, 58], [30.6, 64], [31, 70], [32.4, 76]]).map(([x, y]) => line(`M${f(sx(x - 1.4))} ${y}q${f(sx(1.4) - sx(0))} 1 ${f(sx(2.8) - sx(0))} 0`, '#f4f0e8', LOD ? 1.4 : 1.1)).join('') + line(`M${sx(31)} 74.6q3 1.5 7 0M${sx(30.6)} 62q3 1 6 0`, '#968c7e', 0.8, 0.7);
  s += cut(wing, WING, { id: 'wl' }) + inside('wl', wm(x => x)) + rim('wl', WING);
  s += cut(mir(wing), WING, { id: 'wr' }) + inside('wr', wm(x => 100 - x)) + rim('wr', WING);
  const body = [[38, 41], [33.4, 52], [33, 64], [35.6, 75], [42, 81.6], [50, 83.2], [58, 81.6], [64.4, 75], [67, 64], [66.6, 52], [62, 41]];
  let m = '';
  const xs = LOD ? [42, 50, 58] : [38.6, 43.2, 47.8, 52.4, 57, 61.6];
  xs.forEach((x, i) => { for (let y = 45 + (i % 2) * 5; y < 80; y += LOD ? 13 : 10) m += streak(x + J(0.5), y + J(0.8), LOD ? 9 : 8.5, LOD ? 1.15 : 0.75, STK); });
  s += cut(body, BODY, { id: 'b' }) + inside('b', m) + rim('b', BODY);
  for (const x of [45, 55]) { // feathered toes hooked over the branch
    s += cut([[x - 2.8, 79], [x + 2.8, 79], [x + 3, 83.4], [x - 3, 83.4]], '#efebe3', { sh: 0 });
    s += line(`M${x - 2} 83.4l-.4 1.6M${x} 83.6v1.8M${x + 2} 83.4l.4 1.6`, '#3a302a', 0.9);
  }
  const head = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; head.push([50 + Math.cos(a) * 18, 30 + Math.sin(a) * 16.8]); }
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
  const lw = LOD ? 2.5 : 1.9;
  s += limb('M45 60L43.4 77.4L44.6 93.6', LEG, lw) + limb('M51.5 60L53.6 77L56.4 93.6', LEG, lw);
  if (!SIL) s += `<ellipse cx="50" cy="94.6" rx="13" ry="1.5" fill="${SHADOW}" opacity=".14"/>`;
  s += limb('M44.6 93.6l5 .4M44.6 93.6l-3.6 .7M56.4 93.6l5.2 .2M56.4 93.6l-3.5 .8', LEG, LOD ? 1.6 : 1.2);
  // neck (behind the body), white band down its back
  s += cut([[57, 47], [59.6, 37], [61, 28], [62.2, 19.6], [69.4, 20.4], [68.4, 28.4], [67.4, 37], [65.4, 47]], BK, { id: 'n' });
  s += inside('n', flat([[55, 48], [58.4, 37], [60.4, 27.5], [61.4, 18.5], [65.6, 16.5], [65.4, 22.5], [64.4, 29], [63, 37.5], [61.2, 46.5]], WH));
  const body = [[67, 46.5], [63, 40.4], [54, 37.8], [42, 38.4], [31, 41], [22.6, 45.4], [20.6, 49.4], [25.4, 53.6], [37, 58.4], [51, 61.2], [61.6, 58.6], [67.6, 52.6]];
  s += cut(body, WH, { id: 'b' });
  s += inside('b', (LOD ? '' : line('M40 48q9 4 20 2M44 53q8 2 16 0M54 42q6 1 10 5', '#d3cdc1', 0.8, 0.8)) + flat([[22, 50], [32, 57], [48, 61.6], [30, 62]], '#e6e1d6'));
  s += rim('b', WH);
  // the black bustle
  const bustle = [[43, 40], [34, 40.2], [26, 42.8], [20.4, 47.2], [16.8, 53.4], [14.2, 60.8, 1], [18.6, 57.6], [18.2, 65.2, 1], [22.4, 59.4], [24.4, 66.2, 1], [27.2, 59.8], [31.2, 64, 1], [31.6, 56.4], [36.4, 50.2], [43.4, 45.4]];
  s += cut(bustle, BK, { id: 'bu' }) + inside('bu', LOD ? '' : line('M40 42.4q-13 1 -20 10.6q-3 4 -4.4 7M38.6 45q-10 3.4 -15 12.4M36 48.6q-5 4.4 -6 11', '#4e4844', 0.9, 0.9)) + rim('bu', BK);
  // head, crown, nape patch, eye, bill
  const head = [[61.6, 17], [63.2, 12.8], [67, 11.2], [70.8, 12.6], [72, 16], [70.6, 19.4], [66.6, 21], [62.6, 20.2]];
  s += cut(bill(), BILL, { sh: 0 });
  s += cut(head, BK, { id: 'h' });
  const cr = LOD ? [[62.4, 14.6], [63.6, 11.2], [67.2, 10], [71, 11.8], [71.4, 14], [68.6, 14.6], [65, 15.4]] : [[62.8, 14.4], [64, 11.8], [67, 10.8], [70.4, 12.2], [70.8, 13.8], [68.2, 14.2], [65, 15]];
  s += inside('h', flat([[61, 15], [64.6, 16.2], [66, 18.6], [65.4, 22], [60, 22]], WH) + flat(cr, '#d42d38'));
  s += rim('h', BK);
  s += eye(68.6, 15.6, LOD ? 1.2 : 1, '#4a2a20', 0.7);
  return s;
  function bill() { return [[69.6, 13.2], [77.4, 8.6], [85.4, 5, 1], [79, 10.6], [71.2, 17.6]]; }
}

// Whooper Swan, swimming: all white, a long straight upright neck (not a mute swan's S), a long wedge bill with a big
// lemon-yellow wedge at the base reaching forward past the nostril to a point, and a black tip.
function swan() {
  const WH = '#fbfaf6', WG = '#f2eee5', YEL = '#f3c623', BK = '#262220', WATER = '#9fc2db';
  let s = '';
  if (!SIL) s += cut([[0, 80], [100, 80], [100, 100], [0, 100]], '#b7d3e6', { sh: 0 });
  s += cut([[61.5, 68], [64.6, 50], [66.6, 36], [68.2, 25], [75, 25.4], [74.2, 36], [73.8, 50], [75, 66]], WH, { id: 'n' });
  s += inside('n', line('M66.4 58q1.4 -14 3 -30', '#e7e2d6', 1.2, 0.9));
  const body = [[78, 70], [75, 62], [66, 57.5], [48, 56], [32, 57], [19, 59], [7.5, 61.5, 1], [11.5, 68], [15.5, 77], [25, 83.5], [48, 85.5], [66, 84], [75, 78.5]];
  s += cut(body, WH, { id: 'b' }) + inside('b', flat([[12, 74], [30, 80], [60, 81], [78, 74], [78, 90], [10, 90]], '#e8e4da')) + rim('b', WH);
  const wing = [[67, 61], [52, 58.8], [36, 59.2], [22, 60.4], [11.4, 60.6, 1], [18.6, 63.6], [13.6, 66.4, 1], [21.6, 68], [34, 74.4], [52, 75], [66, 69]];
  let wm = '';
  if (!LOD) for (const [x, y] of [[24, 66], [30, 69], [37, 71.5], [32, 64.5], [40, 67], [47, 69]]) wm += line(`M${x} ${y}q3 2.4 6 0`, '#d7d0c2', 0.8);
  s += cut(wing, WG, { id: 'w' }) + inside('w', wm) + rim('w', WG);
  const head = [[68.4, 23], [69.6, 17.8], [73.6, 15.6], [77.4, 17], [79.4, 20.2], [78.2, 24.6], [74.6, 26.8], [70, 26.4]];
  s += cut([[76.6, 17.2], [84.6, 20.4], [90.2, 23.2], [91.8, 25.2], [90.6, 26.9, 1], [85.6, 26.6], [77.8, 25]], BK, { id: 'bl' });
  s += inside('bl', flat([[75, 16.6], [80.2, 18.2], [86.4, 23.4, 1], [81.6, 25.2], [76, 25.6]], YEL, 0, 0.1) + (LOD ? '' : line('M81.2 21.2l1.6 .5', '#8a6a10', 0.8)));
  s += rim('bl', BK);
  s += cut(head, WH, { id: 'h', sh: 0 }) + inside('h', flat([[74.4, 17.2], [79.6, 18.6], [80, 24], [75, 23.4]], YEL, 0, 0.1)) + rim('h', WH);
  s += eye(74.4, 19.8, LOD ? 1.25 : 1.05, null);
  if (!SIL) {
    s += cut([[0, 85.6], [12, 84.4], [26, 85.8], [40, 84.6], [56, 85.8], [70, 84.4], [84, 85.6], [100, 84.6], [100, 100], [0, 100]], WATER, { sh: 0 });
    s += line('M6 90h12M30 89.4h18M62 90.2h14M86 89.6h9M16 95h16M52 95.4h20', '#e6f1f8', 1.1, 0.9);
  }
  return s;
}

// Steller's Sea Eagle, hunched on a floe of drift ice: dark brown-black, bold white shoulders, white thighs, a white
// wedge-shaped tail, a massive arched yellow-orange bill and yellow feet.
function eagle(prop = true) {
  const DK = '#34291f', WG = '#2a211a', WH = '#f6f3ec', BILL = '#f39a1d', FOOT = '#f4c63c';
  let s = SIL || !prop ? '' : driftIce();
  const tail = [[38.6, 70], [30, 80], [22, 90], [14.6, 97.8, 1], [26.6, 93.6], [38.4, 86.4], [45, 78]];
  s += cut(tail, WH, { id: 't' }) + inside('t', line('M39 76L22 93M42 79L28 93', '#d6d0c4', 0.8)) + rim('t', WH);
  const body = [[62, 38], [52, 37], [42, 45], [35, 58], [34, 71], [39, 81], [48, 86], [58, 83], [64, 72], [67, 56], [66, 44]];
  s += cut(body, DK, { id: 'b' }) + inside('b', LOD ? '' : line('M58 60q3 6 2 12M54 66q2 5 1 10', '#4a3b2e', 0.9)) + rim('b', DK);
  for (const x of [49, 55.5]) s += limb(`M${x} 88.6l-3.6 3.4M${x} 88.6l.6 4.2M${x} 88.6l3.8 3.2`, FOOT, LOD ? 2.7 : 2.3);
  s += line('M45.2 92.2l-.8 1.2M49.6 93l.1 1.4M52.8 92l.9 1.2M51.7 92.2l-.8 1.2M56.1 93l.1 1.4M59.3 92l.9 1.2', '#1d1612', 1);
  const thigh = [[45.4, 73.6], [43.4, 82.6], [44.4, 89, 1], [46.8, 87.4], [48.2, 90.6, 1], [50.6, 88.2], [52.6, 90.8, 1], [54.6, 88.2], [57, 90.2, 1], [58.4, 86], [60.2, 80], [58.6, 72.6]];
  s += cut(thigh, WH, { id: 'th' }) + inside('th', line('M46.6 79q3 2 6 0M47.6 84q3 2 6 0M51.4 75.6q3 2 5 0', '#cfc8ba', 0.8)) + rim('th', WH);
  // folded wing, its leading edge white: the shoulder patch
  const wing = [[63.5, 41], [54, 39.6], [44, 47], [38, 60], [33, 74], [28.4, 86.4, 1], [37.4, 81], [46, 73], [55, 63], [62.6, 52]];
  let wm = flat([[64, 40.4], [55, 39], [45.6, 45.6], [41.6, 54.4, 1], [46.6, 53.4], [47.4, 57.6, 1], [52, 54.4], [54, 57.4, 1], [57.6, 52.4], [60.6, 53.6, 1], [64, 46.4]], WH);
  if (!LOD) wm += line('M44 64L35 80M47 66L39 78M50 63L42 74', '#463a30', 0.9, 0.9) + line('M48 52.5q2 .4 3 2M55 50.5q2 .4 2.5 2', '#d0c8bc', 0.7);
  s += cut(wing, WG, { id: 'w' }) + inside('w', wm) + rim('w', WG);
  const head = [[67, 22], [61, 21.5], [55.5, 24.6], [52.4, 27.4, 1], [54.6, 29], [52, 32.6, 1], [54.8, 34.2], [53.2, 38, 1], [57, 39.6], [63, 42], [70, 38.6], [73, 30], [72, 24]];
  s += cut(head, DK, { id: 'h' });
  s += inside('h', LOD ? '' : line('M57 26.5l5 1.5M56.5 30.5l5 1M57.5 34l4.5.4M60.5 24l4 1.6', '#7d6754', 0.8, 0.9));
  s += rim('h', DK);
  s += eye(66.6, 28.2, LOD ? 2 : 1.75, '#f5dc6a', 0.5) + line('M62.6 25.8q3.6 -1.4 7.6 .2', DK, LOD ? 1.6 : 1.3);
  // the bill: huge, deep, arched, hooked
  s += cut([[67, 34], [77.6, 34.4], [81.6, 34.6], [79.8, 38.4], [71.6, 40]], '#f6b84c', { sh: 0 });
  s += cut([[66, 23.6], [72, 20.4], [79.6, 21.4], [84.6, 26.4], [85.8, 33.6], [84.6, 37.8, 1], [82.6, 34.2], [78.6, 35.4], [71, 36.4], [66.8, 35.4]], BILL, { id: 'bi' });
  s += inside('bi', flat([[70, 22], [78.6, 22.2], [83, 26], [79, 25.2], [71, 24.6]], '#fbc965') + (LOD ? '' : ell(75.2, 27.6, 1.2, 0.8, '#8a4a0a')));
  s += rim('bi', BILL);
  return s;
}

// Crested Kingfisher, on a branch over the river: large, slaty black-and-white, heavily spotted and barred above, a
// shaggy white-spotted crest, a white throat and half-collar, a spotted dark breast band washed rusty (a male), a long
// dark dagger bill, a barred tail.
function kingfisher() {
  const SL = '#3b3c42', WH = '#faf8f2', SP = '#f3f1ea', RU = '#c27a46', BILL = '#2b2826';
  let s = '';
  const tail = [[38.5, 71], [30, 93.6], [34.8, 97.4], [39.8, 96], [45.2, 74]];
  s += cut(tail, SL, { id: 't' }) + inside('t', [78, 83, 88, 93].map(y => line(`M28 ${y + 4}L46 ${y - 2}`, SP, LOD ? 1.5 : 1.1)).join('')) + rim('t', SL);
  if (!SIL) s += snowyBranch(2, 86.5, 98, 79.5, 4.4, '#6e5547');
  const body = [[60, 43], [51, 41], [42, 47], [36, 58], [36, 70], [41, 79], [50, 81.5], [57, 77.5], [61.4, 66], [63, 54]];
  let bm = flat([[48, 46], [63.4, 47], [63.4, 58], [50, 58.6]], '#e9d2bd') + flat([[50, 47.6], [64, 50], [64, 55.4], [51, 55.4]], RU, 0.55);
  for (const [x, y] of LOD ? [[54, 50], [59, 51], [56.5, 55], [61.5, 55.4]] : [[52, 48.6], [56, 49.4], [60, 50], [54, 52.6], [58, 53.4], [62, 54], [55.6, 56.4], [60, 57.2]]) bm += ell(x, y, LOD ? 2 : 1.5, LOD ? 1.5 : 1.15, SL);
  for (const y of LOD ? [66, 72] : [64, 68, 72, 76]) bm += line(`M38 ${y}q4 1.6 9 0`, '#9b9aa0', LOD ? 1.4 : 0.9); // barred grey flanks
  s += cut(body, WH, { id: 'b' }) + inside('b', bm) + rim('b', WH);
  const wing = [[57, 44], [48, 43.4], [41, 49], [37, 60], [37.4, 73], [41.4, 80.6], [45.4, 76.6], [49, 66], [53, 55]];
  let wm = '';
  const SPOTS = LOD ? [[45, 50], [42, 58], [47, 57], [40.5, 66], [45, 65], [42.5, 73]] : [[46, 48], [50, 48.4], [43, 53], [47.4, 53.4], [51, 53], [41, 58.6], [45, 58.6], [48.6, 59], [40, 64], [43.6, 64.4], [47, 64.6], [40, 70], [43.6, 70.4], [41.6, 75.4], [44.6, 75]];
  for (const [x, y] of SPOTS) wm += ell(x, y, LOD ? 1.5 : 1.15, LOD ? 1 : 0.75, SP, -20);
  s += cut(wing, SL, { id: 'w' }) + inside('w', wm) + rim('w', SL);
  for (const x of [48, 53.5]) s += limb(`M${x} 79.6l-.6 2.6M${x - 0.6} 82.2l3 .2M${x - 0.6} 82.2l-2 .6`, '#55504c', LOD ? 1.8 : 1.4);
  // white half-collar round the neck
  s += cut([[51.6, 35.6], [50.2, 41.6], [54.6, 45], [62, 43.4], [68.6, 39.6], [64.6, 37.4]], WH, { sh: 0 });
  const crest = [[61, 22.4], [55.4, 12.6, 1], [55, 19.4], [47, 9.6, 1], [48.4, 18.4], [39.4, 12.6, 1], [43.2, 21.4], [34.6, 20, 1], [42, 26.4], [36, 29.4, 1], [46, 31.4], [52, 34]];
  const cm = (LOD ? [[52, 17], [45, 18], [41, 23.6]] : [[53.4, 16.4], [50.6, 13.6], [47, 17.6], [43.6, 15.6], [41, 20.6], [44.6, 23], [38.6, 25.6], [42, 28.6], [48.6, 22.6]]).map(([x, y]) => ell(x, y, LOD ? 1.4 : 1.05, LOD ? 1 : 0.75, SP)).join('');
  s += cut(crest, SL, { id: 'c' }) + inside('c', cm) + rim('c', SL);
  s += cut([[69.4, 27.2], [80, 28.4], [92.6, 31.4, 1], [80, 32.8], [70.2, 34]], BILL, { id: 'bi', sh: 0 }) + inside('bi', flat([[70, 31.6], [80, 31.2], [88, 31.6], [80, 33], [70.4, 34]], '#5e5754')) + rim('bi', BILL);
  const head = [[61.6, 22], [67.6, 23.4], [71.4, 27.6], [71.2, 33.6], [67.4, 38.6], [60, 40.2], [54, 37], [52, 30], [55, 24.6]];
  let hm = (LOD ? [[58, 26.6], [62, 25]] : [[57.6, 26.6], [61, 24.8], [64.6, 25], [55.8, 30.4], [59, 29.6]]).map(([x, y]) => ell(x, y, LOD ? 1.3 : 1, LOD ? 0.9 : 0.7, SP)).join('');
  hm += flat([[72, 32], [69.6, 38.4], [62, 41.4], [57, 40], [63.4, 36.4], [68.6, 34.4]], WH); // white throat
  hm += flat([[71.6, 30.8], [67, 34.2], [61, 37.8], [58.4, 40.4], [63.6, 38.8], [68.4, 36], [71.8, 33.4]], SL); // dark malar stripe
  if (!LOD) hm += dot(63, 37.6, 0.55, SP) + dot(66.4, 35.4, 0.55, SP) + dot(69.4, 33.2, 0.5, SP);
  s += cut(head, SL, { id: 'h' }) + inside('h', hm) + rim('h', SL);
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
// little far-off figures, feet at (x, y), facing right unless d = -1
function farCrane(k, x, y, s, d, pose, P) {
  const T = (px, py) => `${f(x + px * s * d)} ${f(y + py * s)}`;
  const legs = pose === 'leap' ? `M${T(-1, -10)}L${T(-3, -3)}L${T(-4.4, 0)}M${T(1, -10)}L${T(3, -4)}L${T(5, -2)}` : `M${T(-1, -9)}L${T(-1.6, 0)}M${T(1, -9)}L${T(1.8, 0)}`;
  let g = pose === 'roost' ? '' : `<path d="${legs}" stroke="${P.leg}" stroke-width="${f(0.55 * s)}" fill="none" stroke-linecap="round"/>`;
  if (pose === 'leap' || pose === 'dance') { // wings flung up: white with the black trailing edge
    for (const [tx, ty, bx] of [[-5, -28, -9], [6, -27, 1.6]]) // each wing: white, the inner trailing edge (secondaries) black
      g += `<path d="M${T(1.5, -12)}L${T(tx, ty)}L${T(bx, ty + 2)}L${T(bx * 0.4 - 2.4, -12)}Z" fill="${P.body}"/><path d="M${T(bx + (tx - bx) * 0.15, ty + 4.6)}L${T(bx * 0.4 - 2.4, -12)}L${T(bx * 0.4 - 0.6, -12.6)}L${T(bx + (tx - bx) * 0.45, ty + 5.4)}Z" fill="${P.dark}"/>`;
  }
  g += `<ellipse cx="${f(x)}" cy="${f(y - 11 * s)}" rx="${f(6 * s)}" ry="${f(3 * s)}" fill="${P.body}"/>`;
  if (pose !== 'leap' && pose !== 'dance') g += `<path d="M${T(-2, -13)}Q${T(-7, -13)} ${T(-8, -7.4)}L${T(-5, -9.6)}L${T(-4.4, -7.6)}L${T(-2.4, -10)}Z" fill="${P.dark}"/>`;
  const hx = pose === 'bow' ? 7 : pose === 'roost' ? 3 : 5.6, hy = pose === 'bow' ? -12 : pose === 'roost' ? -16 : -21;
  g += `<path d="M${T(4, -12)}Q${T(hx - 1, (hy - 12) / 2)} ${T(hx, hy)}" stroke="${P.dark}" stroke-width="${f(1.25 * s)}" fill="none" stroke-linecap="round"/>`;
  g += `<circle cx="${f(x + hx * s * d)}" cy="${f(y + hy * s)}" r="${f(1 * s)}" fill="${P.dark}"/>` + (P.red ? `<circle cx="${f(x + (hx - 0.1) * s * d)}" cy="${f(y + (hy - 0.6) * s)}" r="${f(0.55 * s)}" fill="${P.red}"/>` : '');
  if (pose !== 'roost') g += `<path d="M${T(hx + 0.6, hy)}L${T(hx + 3.6, hy + (pose === 'bow' ? 2.6 : -1))}" stroke="${P.bill}" stroke-width="${f(0.5 * s)}" stroke-linecap="round"/>`;
  k.raw(`<g opacity="${P.op || 1}">${g}</g>`);
}
function farSwan(k, x, y, s, P) {
  k.raw(`<path d="M${f(x - 5 * s)} ${f(y)}Q${f(x - 6.4 * s)} ${f(y - 3 * s)} ${f(x - 3 * s)} ${f(y - 2.6 * s)}L${f(x + 2.4 * s)} ${f(y - 2.6 * s)}Q${f(x + 5 * s)} ${f(y - 2.4 * s)} ${f(x + 4.6 * s)} ${f(y)}Z" fill="${P.body}"/>` +
    `<path d="M${f(x + 3 * s)} ${f(y - 2)}L${f(x + 3.4 * s)} ${f(y - 8.4 * s)}" stroke="${P.body}" stroke-width="${f(1.3 * s)}" stroke-linecap="round"/>` +
    `<path d="M${f(x + 3.5 * s)} ${f(y - 8.6 * s)}L${f(x + 5.8 * s)} ${f(y - 7.8 * s)}" stroke="${P.bill}" stroke-width="${f(0.8 * s)}" stroke-linecap="round"/>` +
    `<path d="M${f(x - 5 * s)} ${f(y + 0.6)}h${f(10 * s)}" stroke="#fff" stroke-width=".5" opacity=".6"/>`);
}

function hokkaidoMarsh(k, night) {
  const P = night
    ? { sky: ['#17203a', '#2a395c', '#4a5b80'], far: '#3a4866', cap: '#8c99b6', fir: '#26314a', bare: '#352f45', snow: '#c3cde0', snowRim: '#dfe6f2', shade: '#a9b6cf', river: '#1f2c46', glint: '#e8e4c8', steam: 0.16, reed: '#5c5866', plume: '#7d7787', elm: '#231f2a', birch: '#c9cdd8', mark: '#1d1b24', hide: '#3e3330', roof: '#d6dded', slot: '#f6c868', flake: 0.75 }
    : { sky: ['#c4d4e5', '#dfe6ec', '#f4efe4'], far: '#a9b9cc', cap: '#f1f5f9', fir: '#7d8d9f', bare: '#94848a', snow: '#f4f6f8', snowRim: '#ffffff', shade: '#d7e0ea', river: '#6f97b4', glint: '#d9e9f4', steam: 0.5, reed: '#b49358', plume: '#d8bf8a', elm: '#5a4b45', birch: '#f1eee6', mark: '#3a3330', hide: '#8a6a4a', roof: '#f7f9fb', slot: '#2a2220', flake: 0.9 };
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
    farCrane(k, 136, 98, 0.66, 1, 'leap', C); farCrane(k, 154, 98.6, 0.66, -1, 'bow', C);
    farCrane(k, 196, 93.4, 0.44, 1, 'stand', C); farCrane(k, 208, 93.8, 0.44, -1, 'bow', C); farCrane(k, 112, 94.4, 0.44, 1, 'stand', C);
  }
  // the river that never freezes, steaming in the cold
  const rT = x => 104 + 5 * Math.sin(x / 62 + 0.6) + x * 0.025, rB = x => rT(x) + 13 + 3.6 * Math.sin(x / 47 + 1.4);
  const top = [], bot = [];
  for (let x = -10; x <= SW + 10; x += 8) { top.push([x, rT(x) + Jr(0.4)]); bot.unshift([x, rB(x) + Jr(0.4)]); }
  k.raw(`<path d="M${[...top, ...bot].map(p => `${f(p[0])} ${f(p[1])}`).join('L')}Z" fill="${P.river}"/>`);
  for (let i = 0; i < 26; i++) { const x = rnd() * SW, y = rT(x) + 3 + rnd() * (rB(x) - rT(x) - 6), l = 4 + rnd() * 12; k.line(`M${f(x)} ${f(y)}h${f(l)}`, P.glint, 0.8, f(0.35 + rnd() * 0.4)); }
  if (night) { k.line('M302 112h18M306 116h12M309 120h8M304 124h10', P.glint, 1.2, 0.75); } // the moon on the water
  // swans on the open water (day), cranes roosting in the shallows (night)
  if (night) { const C = { body: '#c4cde0', dark: '#2a3450', leg: '#2a3450', bill: '#6d7590', op: 0.9 }; farCrane(k, 228, 116, 0.5, 1, 'roost', C); farCrane(k, 240, 117.4, 0.5, -1, 'roost', C); farCrane(k, 254, 118.2, 0.5, 1, 'stand', C); }
  else { const S = { body: '#fbfaf6', bill: '#2a2624' }; farSwan(k, 232, 116, 1, S); farSwan(k, 246, 118.4, 0.9, S); farSwan(k, 262, 117, 1, S); }
  // the near bank
  k.torn(x => rB(x) + 0.5, P.snow, { rimC: P.snowRim, so: 0.14, rim: 1.6, jag: 0.8 });
  // steam: tissue-thin wisps lifting off the water
  k.defs.push(`<filter id="${CU}st" x="-50%" y="-20%" width="200%" height="140%"><feGaussianBlur stdDeviation="1.1"/></filter>`);
  let st = '';
  for (const [x, hh] of [[24, 26], [118, 30], [176, 22], [214, 34], [286, 24], [372, 28]]) {
    const y = rT(x) + 6, sw2 = 5 + rnd() * 3, ph = rnd() * 6;
    const L = [], R = [];
    for (let i = 0; i <= 6; i++) { const t = i / 6, cx = x + Math.sin(t * 5 + ph) * 4 * t + t * 6, w = sw2 * (1 - 0.7 * t); L.push([cx - w / 2, y - hh * t]); R.unshift([cx + w / 2, y - hh * t]); }
    st += `<path d="${pathD([...L, ...R])}" fill="#fff"/>`;
  }
  k.raw(`<g filter="url(#${CU}st)" opacity="${P.steam}">${st}</g>`);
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
      k.line(`M${x1} ${y1}q${f(Math.cos(a) * l * 0.5)} ${f(Math.sin(a) * l * 0.5 - 1)} ${f(Math.cos(a) * l)} ${f(Math.sin(a) * l - 2)}`, P.elm, 0.7, 0.85);
    }
    for (let i = 0; i < 2; i++) { const t = 0.45 + i * 0.25, px = (1 - t) ** 2 * x0 + 2 * t * (1 - t) * cx + t * t * x1, py = (1 - t) ** 2 * y0 + 2 * t * (1 - t) * cy + t * t * y1, a = -Math.PI / 2 + Jr(0.7), l = 4 + rnd() * 5; k.line(`M${f(px)} ${f(py)}l${f(Math.cos(a) * l)} ${f(Math.sin(a) * l)}`, P.elm, 0.7, 0.85); }
  }
  if (night) { // something very big on the low branch, with yellow eyes
    k.raw(`<g transform="translate(86 100.4) scale(1.15)"><path d="M-4.6 -12.4L-9.6 -13.6L-6 -11.2M4.6 -12.4L9.6 -13.6L6 -11.2" stroke="#0e1320" stroke-width="1.6" fill="none" stroke-linejoin="round"/><path d="M0 -14.6C4.6 -14.6 6.6 -11.6 6.4 -8C6.2 -4.6 5.4 -1.8 3.2 0H-3.2C-5.4 -1.8 -6.2 -4.6 -6.4 -8C-6.6 -11.6 -4.6 -14.6 0 -14.6Z" fill="#0e1320"/>` + dot(-2, -10.4, 0.85, '#f6c431') + dot(2, -10.4, 0.85, '#f6c431') + '</g>');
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
  // a buff-brown tuft of down snagged on a snowy twig above the stream
  fish_owl_down: () => {
    const R = rngFrom('fish_owl_down'), cx = 31, cy = 39;
    const strands = (n, r0a, r0b, r1a, r1b) => { // a loose cloud of fine wavy barbs (bird.js's fur-tuft technique)
      let d = '';
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + R() * 0.4, r0 = r0a + R() * (r0b - r0a), r1 = r1a + R() * (r1b - r1a);
        const x0 = cx + Math.cos(a) * r0, y0 = cy + Math.sin(a) * r0 * 0.8, x1 = cx + Math.cos(a) * r1, y1 = cy + Math.sin(a) * r1 * 0.8 + 1.5;
        const bend = (R() - 0.5) * 9, mx = (x0 + x1) / 2 - Math.sin(a) * bend, my = (y0 + y1) / 2 + Math.cos(a) * bend;
        d += `M${f(x0)} ${f(y0)}Q${f(mx)} ${f(my)} ${f(x1)} ${f(y1)}`;
      }
      return d;
    };
    const under = strands(44, 2, 8, 12, 17), top = strands(24, 0, 6, 8, 13), wisps = strands(12, 14, 17, 19, 23);
    return ground(18, 59) +
      `<path d="M3 22C16 16 34 22 61 12" ${ln('#4a3020', 4.6)}/><path d="M3 22C16 16 34 22 61 12" ${ln('#7d5a3e', 2.6)}/><path d="M44 17l7 -9M51 14.6l5 3.4" ${ln('#4a3020', 2)}/>` +
      `<path d="M30.4 21.4L30.8 30" ${ln('#5e4630', 1.6)}/>` +
      `<ellipse cx="${cx}" cy="${cy}" rx="14" ry="10.5" fill="#b08d66"/><path d="${under}" ${ln('#82633f', 1.5)}/><path d="${wisps}" ${ln('#82633f', 0.9)} opacity=".75"/>` +
      `<ellipse cx="${cx}" cy="${cy - 1}" rx="9.5" ry="6.5" fill="#d2b48c"/><path d="${top}" ${ln('#c09a6c', 1.8)}/><path d="${top}" ${ln('#f2e4c8', 0.7)} opacity=".9"/>` +
      `<path d="M24 38c2 -2.6 5 -2.6 6 0s4 2.6 6 0M27 43.4c2 -2 4 -2 5 0" ${ln('#7a5a38', 1)}/>` +
      `<path d="M4 19.6C9 15.4 15 15.6 19 17.6C23 15.4 28 17.2 31 18.8C36 16.4 41 18.6 44 17.4C49 13.6 56 11.6 61 10C57 14.4 50 16 45 19.2C39 20.6 34 20.6 30 21C25 19.6 20 20.6 16 20.8C11 19.8 7 21.4 4 21.6Z" ${o('#fbfcfd', '#a9bccb', 1.1)}/>` +
      `<g fill="#fff" stroke="#a9bccb" stroke-width=".6"><circle cx="9" cy="33" r="1.2"/><circle cx="54" cy="30" r="1"/><circle cx="52" cy="48" r=".9"/></g>`;
  },
  // a long, curving white crane feather, light as anything
  crane_plume: () => `${ground(22, 59)}<path d="M13.6 55.4C10.6 40 22.6 15.6 54.4 6.6C55.2 25.6 41.6 47.4 18.8 55.6L19.6 50.6Z" ${o('#fbfaf6', '#9a948a', 1.3)}/>` +
    `<path d="M13 55.6C24 47 38 31 52.4 9" fill="none" stroke="#e7e2d8" stroke-width="5" stroke-linecap="round" opacity=".55"/>` +
    `<path d="M8 61L52.6 9" ${ln('#c4bcae', 1.5)}/><path d="M25 39l-6 -1.6M31 31l-6.4 -2M38 23.6l-6 -2.2M36 37l6.6 .6M43 29l6.4 0M29 45l6 1.4" ${ln('#b9b2a6', 0.9)} opacity=".8"/>` +
    `<path d="M41 39.4l4.4 -1.4M22 22.6l-1 3.6" ${ln('#9a948a', 1.1)}/>${shine('M20 44C22 34 28 26 36 19', 1.4, 0.8)}`,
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
  // a neat grey owl pellet on a folded tissue: fur, a few bones and a vole's skull with its orange front teeth
  owl_pellet: () => `${ground(24, 58)}<path d="M5 44L13 28L41 24L58 30L54 49L24 53Z" ${o('#fbfaf6', '#c9bfae', 1.2)}/><path d="M13 28L20 41L54 49M41 24L36 38" ${ln('#e2dbcd', 1)}/><path d="M58 30L50 33L54 49" fill="#efe9dd" stroke="#c9bfae" stroke-width="1" stroke-linejoin="round"/>` +
    `<path d="M17.4 39.6C17 33.4 23.4 30 31 30C39.6 30 46.6 32.4 46.8 37.6C47 42.6 40.6 45.6 32 45.6C23.4 45.6 17.8 44.6 17.4 39.6Z" ${o('#9d978e', '#655f58', 1.3)}/>` +
    `<path d="M21 36.4q2 -1.6 4 0M26 33.6q2 -1.6 4 0M32 33q2 -1.6 4 0M38 34.4q2 -1.6 4 0M23 41q2 -1.6 4 0M29 38.6q2 -1.6 4 0M35 40.4q2 -1.6 4 0M41 39.4q2 -1.6 3.6 0" ${ln('#7d776e', 1)}/><path d="M24 34.6q2 -1.4 4 0M34 36.6q2 -1.4 4 0M28 43q2 -1.4 4 0" ${ln('#c4beb4', 0.9)}/>` +
    `<path d="M19.6 33.4l-4.4 -3.4M15.2 30l-1 -.8M15.2 30l.2 -1.2" ${ln('#efe9dc', 1.6)}/><path d="M30 45l2.4 4.4" ${ln('#efe9dc', 1.6)}/><circle cx="32.6" cy="49.6" r="1" fill="#efe9dc"/>` +
    `<path d="M44.6 35.4L52.4 32.6" ${ln('#a89e8e', 2.8)}/><path d="M44.6 35.4L52.4 32.6" ${ln('#f2ecdf', 1.6)}/><circle cx="52.6" cy="32.2" r="1.4" ${o('#f2ecdf', '#a89e8e', 0.7)}/><circle cx="52.4" cy="33.8" r="1.2" ${o('#f2ecdf', '#a89e8e', 0.7)}/>` +
    `<path d="M14.6 44.6C17 41.6 21.6 41 25.4 42.2L24.8 44C21.6 43.2 18.4 44 16.4 45.8Z" ${o('#f2ecdf', '#a89e8e', 0.8)}/><path d="M16.6 44.6l.6 1M18.4 43.6l.4 1M20.2 43.1l.3 1" ${ln('#a89e8e', 0.6)}/><path d="M14.8 44.4l-1.6 .4" ${ln('#e88a2a', 1.2)}/>${shine('M22 34C24 32 27 31 30 31', 1.2, 0.45)}`,
};
const SOUV = {
  // a little carved wooden fish owl in the Ainu manner: broad ear tufts held out sideways, chip-carved chevrons for
  // feathers, inlaid eyes, standing on a log slice incised with a moreu swirl
  carved_fish_owl: (u) => `<ellipse cx="32" cy="60.6" rx="19" ry="2.4" fill="#2a1f1a" opacity=".2"/>` +
    `<path d="M13.6 51.4V56.6C19 61 45 61 50.4 56.6V51.4Z" ${o('#8a5a32', '#4e3018', 1.3)}/>` +
    `<path d="M20 58.4c-1.6 -2.6 .8 -4.6 2.6 -3.4c1.4 1 .4 2.8 -.8 2.2M28 59.4c-1.2 -2.6 1 -4.4 2.8 -3.2c1.2 .8 .2 2.6 -.9 2M36.4 59.2c-1.2 -2.6 1 -4.4 2.8 -3.2c1.2 .8 .2 2.6 -.9 2M44.4 57.8c-1.2 -2.4 .8 -4 2.4 -3" ${ln('#4e3018', 1)}/>` +
    `<ellipse cx="32" cy="51.4" rx="18.4" ry="4.4" ${o('#cf9f66', '#4e3018', 1.3)}/><ellipse cx="32" cy="51.4" rx="12" ry="2.6" ${ln('#a87a46', 0.8)}/><ellipse cx="32" cy="51.4" rx="6" ry="1.3" ${ln('#a87a46', 0.8)}/>` +
    `<path d="M22.6 18.6L13 13.6L8.6 15.4L12.4 17.6L9 19.6L17.6 21.4Z" ${o('#a56e3c', '#4e3018', 1.2)}/><path d="M41.4 18.6L51 13.6L55.4 15.4L51.6 17.6L55 19.6L46.4 21.4Z" ${o('#a56e3c', '#4e3018', 1.2)}/>` +
    `<path d="M32 13.4C42.6 13.4 46.4 20.6 46 29.4C45.6 37.6 46.8 44.4 43.6 49.4C40.6 52.4 23.4 52.4 20.4 49.4C17.2 44.4 18.4 37.6 18 29.4C17.6 20.6 21.4 13.4 32 13.4Z" ${o('#b9834e', '#4e3018', 1.4)}/>` +
    `<clipPath id="${u}o"><path d="M32 13.4C42.6 13.4 46.4 20.6 46 29.4C45.6 37.6 46.8 44.4 43.6 49.4C40.6 52.4 23.4 52.4 20.4 49.4C17.2 44.4 18.4 37.6 18 29.4C17.6 20.6 21.4 13.4 32 13.4Z"/></clipPath>` +
    `<g clip-path="url(#${u}o)"><path d="M18 34C21 38 21 46 24 51M46 34C43 38 43 46 40 51" ${ln('#7a4c26', 1.4)}/><path d="M17 30C21 33 22 42 23.6 52M47 30C43 33 42 42 40.4 52" fill="#9a6538" opacity=".55"/>` +
    `<path d="M26 37.6l3 2.6l3 -2.6l3 2.6l3 -2.6M25 42.4l3.4 2.6l3.6 -2.6l3.6 2.6l3.4 -2.6M26.4 47.2l2.8 2.2l2.8 -2.2l2.8 2.2l2.8 -2.2" ${ln('#6e4424', 1.1)}/><path d="M26 38.6l3 2.6l3 -2.6l3 2.6l3 -2.6" ${ln('#e2b680', 0.6)} opacity=".8"/>` +
    `<path d="M23 16C22 24 23.6 36 22 50M41.6 16C42.6 24 40.4 38 42 50" ${ln('#a06c3c', 0.6)} opacity=".7"/></g>` +
    `<circle cx="26.4" cy="25.6" r="5.4" ${o('#d6a771', '#6e4424', 1)}/><circle cx="37.6" cy="25.6" r="5.4" ${o('#d6a771', '#6e4424', 1)}/>` +
    `<circle cx="26.4" cy="25.6" r="2.7" fill="#3a2414"/><circle cx="37.6" cy="25.6" r="2.7" fill="#3a2414"/><circle cx="25.6" cy="24.8" r=".8" fill="#f3d9b0"/><circle cx="36.8" cy="24.8" r=".8" fill="#f3d9b0"/>` +
    `<path d="M30.2 29L32 34.4L33.8 29Z" ${o('#7a4c26', '#4e3018', 0.9)}/><path d="M28 32.4q4 2.6 8 0" ${ln('#e2b680', 0.9)}/>` +
    `<path d="M24.6 50.6l-1 1.6M27.4 50.8l0 1.8M36.6 50.8l0 1.8M39.4 50.6l1 1.6" ${ln('#4e3018', 1.2)}/>${shine('M22 20C23.6 17 26.4 15.4 29.4 15', 1.4, 0.55)}`,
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
