// Porchlight Birds — owl art: six night birds drawn as dedicated cut-paper owls, not with bird.js's songbird rig.
//
//   owlSVG(id, { pose, size, flip, gift, variant, props, morph, edge, strict }) -> SVG string (birdSVG's contract)
//   owlAnchor(id, { flip })   -> feet anchor as fractions of the box
//   owlSignaturePose(id)      -> the pose that shows the owl at its most itself
//   OWL_IDS, OWL_VARIANTS ({ eastern_screech_owl: { r: { label: 'red' } } }), OWL_KEEPSAKES (64x64 keepsake bodies)
//   owlDoorwaySVG(id, { pose: 'sleep'|'perch', variant, r, cx, cy, px }) -> an owl's face filling a round door (the
//                             porch owl box draws it: itemSVG('owl_box', { occupant, pose, variant })); OWL_BOX_OWLS
//
// bird.js delegates to this module for these ids, so screens never call it directly. Same paper language as bird.js and
// expedition.js: flat layered paper with slightly wobbly hand-cut edges, a thin shadow under each layer, darker cut
// edges, eyes with bird.js's two highlights; at sprite size (<= 56 px) no layer shadows, bolder lighter cut edges, fewer
// and bigger marks. 120x120 box, facing right, feet resting at (56, 100) in every standing pose so poses swap in place.
//
// How an owl is built (one rig, six species): the head and body are ONE cut piece (the outline of a head ellipse and a
// body ellipse together, traced by rays from between them), so the big head sits down into the shoulders with no neck
// and is never a separate ball. On it: the pale underparts (clipped to the body), the folded wing, the facial disc
// (two eye lobes and a chin, clipped inside the head so it never pokes out), eyes, bill, brows. Ear tufts and the tail
// are cut separately and tucked behind the main piece; the tail hangs from under the body to a rounded end. Owls look
// at you: the face is turned to the viewer while the body faces right. Peering down (peck) only the head drops and cocks
// forward, the face low in it; calling (sing) the head lifts and the breast swells. A fluffed or sleeping owl's outline
// lifts into irregular soft tufts, mostly on the flanks and crown. In flight the wings are broad and round-ended, the
// outer primaries separated into fingers and every flight feather barred (wingGeom/openWing).
//
// Field marks (checked against Sibley, Collins, Pizzey & Knight, Garrigues & Dean):
//   eastern_screech_owl  stocky, ear tufts, yellow eyes, PALE greenish-horn bill, dark-rimmed disc, bark pattern of fine
//                        streaks with crossbars as bold as the streaks, a row of white scapular spots; variant 'r' = the
//                        red (rufous) morph with the same pattern
//   western_screech_owl  browner grey than the eastern, a bigger BLACKISH bill, a plainer, less contrasty face (thin
//                        rim), finer and denser streaks with fine crossbars below (the eastern: bold streaks, bold bars)
//   elf_owl              sparrow-sized, round head with no tufts, yellow eyes under bold white brows, grey-brown with buff
//                        spots, a white line along the scapulars, short tail, soft buff-streaked underparts, bare-ish legs
//   tawny_owl            big round head, no tufts, big black-brown eyes, plain disc with a thin broken dark rim with a pale V between the
//                        eyes, rich rufous-brown with dark streaks, white scapular spots
//   black_and_white_owl  sooty-black face and upperparts (paler feather edges show the rows of coverts), white-speckled
//                        brows and rim round the face, white underparts densely barred black, dark brown eyes, yellow-orange bill and toes, black tail with narrow white bars
//   australian_boobook   hawk-owl shape (smaller round head, no disc rim, no tufts, longer tail), dark chocolate upperparts
//                        with white spots on the wings, dark goggles round greenish-yellow eyes with pale brows and lores,
//                        pale underparts heavily blotched rufous-brown, grey bill

import { BIRD_BY_ID } from '../data/birds.js';

const VB = 120;
const GROUND = 100;
const FEET_X = 56;
const BASE = 1.48; // owls are modelled in local units (feet at 0,0) and scaled up about the feet by BASE * species k
const POSES = ['perch', 'peck', 'sing', 'fluff', 'fly', 'sleep'];
const INK = '#3b2f2a';
const SHADOW = '#2a1f1a';
const D2R = Math.PI / 180;
let UID = 0;
let RND = Math.random;
let LOD = 0;
let CU = 'ow', PN = 0;

// ───────────────────────── paper helpers (copied from bird.js / expedition.js, no import cycle) ─────────────────────────
const f = (n) => String(Math.round(n * 10) / 10);
function rngFrom(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const J = (a) => (RND() - 0.5) * 2 * a;
function hex2rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = [...h].map((x) => x + x).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function shade(h, a) {
  const rgb = hex2rgb(h), t = a < 0 ? [42, 31, 26] : [255, 252, 244], k = Math.abs(a);
  return '#' + rgb.map((v, i) => Math.round(v + (t[i] - v) * k).toString(16).padStart(2, '0')).join('');
}
function lum(h) { const [r, g, b] = hex2rgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
const edge = (fill) => (lum(fill) < 0.27 ? shade(fill, LOD ? 0.42 : 0.22) : shade(fill, LOD ? -0.4 : -0.3));
function rot(x, y, deg) { const a = deg * D2R, c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; }
function pathD(pts, closed = true) {
  const n = pts.length, g = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
    const c1 = p1[2] ? p1 : [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = p2[2] ? p2 : [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + (closed ? 'Z' : '');
}
const wob = (pts, a = 0.3) => pts.map((p) => [p[0] + J(a), p[1] + J(a), p[2]]);
const sw = () => (LOD ? 1.25 : 0.75);
/** One cut-paper piece. `id` lets marks be clipped to it (inside) and its cut edge redrawn over them (rim). */
function cut(pts, fill, { sh = 1, j = 0.3, id = '', w } = {}) {
  const d = typeof pts === 'string' ? pts : pathD(wob(pts, j));
  const st = `fill="${fill}" stroke="${edge(fill)}" stroke-width="${w ?? sw()}" stroke-linejoin="round"`;
  const shadow = sh && !LOD;
  if (!shadow && !id) return `<path d="${d}" ${st}/>`;
  const pid = CU + (id || 'q' + (PN++).toString(36));
  let s = `<defs><path id="${pid}" d="${d}"/></defs>`;
  if (id) s += `<clipPath id="${pid}c"><use href="#${pid}"/></clipPath>`;
  if (shadow) s += `<use href="#${pid}" fill="${SHADOW}" opacity=".2" transform="translate(.4 1.1)"/>`;
  return s + `<use href="#${pid}" ${st}/>`;
}
const inside = (id, s) => (s ? `<g clip-path="url(#${CU}${id}c)">${s}</g>` : '');
const rim = (id, fill) => `<use href="#${CU}${id}" fill="none" stroke="${edge(fill)}" stroke-width="${sw()}" stroke-linejoin="round"/>`;
const flat = (pts, fill, op) => `<path d="${typeof pts === 'string' ? pts : pathD(wob(pts, 0.15))}" fill="${fill}"${op ? ` opacity="${op}"` : ''}/>`;
const line = (d, col, w, op) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${f(w)}" stroke-linecap="round" stroke-linejoin="round"${op ? ` opacity="${op}"` : ''}/>`;
const dot = (x, y, r, col, op) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${col}"${op ? ` opacity="${op}"` : ''}/>`;
const ell = (x, y, rx, ry, col, r = 0, op) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}"${r ? ` transform="rotate(${f(r)} ${f(x)} ${f(y)})"` : ''} fill="${col}"${op ? ` opacity="${op}"` : ''}/>`;
/** a teardrop streak hanging from (x, y) */
const streak = (x, y, len, w, col, lean = 0) => `<path d="M${f(x)} ${f(y)}C${f(x + w)} ${f(y + len * 0.3)} ${f(x + w * 0.7 + lean)} ${f(y + len * 0.8)} ${f(x + lean)} ${f(y + len)}C${f(x - w * 0.7 + lean)} ${f(y + len * 0.8)} ${f(x - w)} ${f(y + len * 0.3)} ${f(x)} ${f(y)}Z" fill="${col}"/>`;
const ZED = (x, y, s) => `<path transform="translate(${f(x)} ${f(y)}) scale(${s})" d="M0 0H5L0 6H5" fill="none" stroke="${INK}" stroke-opacity=".75" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round"/>`;
const NOTE = (x, y, s, col) => `<g transform="translate(${f(x)} ${f(y)}) scale(${s}) rotate(-8)"><ellipse cx="0" cy="0" rx="2.3" ry="1.7" transform="rotate(-20)" fill="${col}"/><path d="M2 -.4V-8.500C3.500 -7.500 5.500 -7 5.200 -4.200" fill="none" stroke="${col}" stroke-width="1.300" stroke-linecap="round"/></g>`;
const tr = (x, y, r = 0) => `translate(${f(x)} ${f(y)})${r ? ` rotate(${f(r)})` : ''}`;

/**
 * The outline of several ellipses together, traced by rays from C: for each direction the farthest exit point of any
 * ellipse. ells: [{ x, y, rx, ry, r (deg) }]. tufts: [{ a (deg, 0 = +x, 90 = down), w (deg half-width), amp }] lifts soft
 * feather tufts out of the edge, each a rounded swell drawn up to a fine point.
 */
function hull(ells, C, n = 40, tufts = null) {
  const pts = [], a0 = RND() * 0.2;
  if (tufts && tufts.length) n = Math.max(n, 120);
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a);
    let best = 0;
    for (const e of ells) {
      const r = -(e.r || 0) * D2R, c = Math.cos(r), s = Math.sin(r), px = C[0] - e.x, py = C[1] - e.y;
      const PX = (px * c - py * s) / e.rx, PY = (px * s + py * c) / e.ry, DX = (dx * c - dy * s) / e.rx, DY = (dx * s + dy * c) / e.ry;
      const A = DX * DX + DY * DY, B = 2 * (PX * DX + PY * DY), Cc = PX * PX + PY * PY - 1, q = B * B - 4 * A * Cc;
      if (q < 0) continue;
      const t = (-B + Math.sqrt(q)) / (2 * A);
      if (t > best) best = t;
    }
    let t = best * (1 + J(0.008)), tip = 0;
    if (tufts) for (const u of tufts) {
      let d = Math.abs(((a / D2R - u.a) % 360 + 540) % 360 - 180);
      if (d < u.w) { const k = 1 - d / u.w; t *= 1 + u.amp * Math.pow(k, 1.7); if (d < 180 / n) tip = 1; }
    }
    pts.push([C[0] + dx * t, C[1] + dy * t, tip]);
  }
  return pts;
}
/** Soft feather tufts for a fluffed or sleeping owl: irregular, in little groups, mostly on the flanks and the crown. */
function fluffTufts(strength, { crown = 1 } = {}) {
  const T = [];
  const group = (a0, a1, k, ampK) => {
    for (let i = 0; i < k; i++) {
      const a = a0 + (a1 - a0) * ((i + 0.5 + J(0.35)) / k), big = RND() < 0.35;
      T.push({ a, w: (big ? 9 : 5) + RND() * 4, amp: strength * ampK * (big ? 1 : 0.55) * (0.7 + RND() * 0.6) });
    }
  };
  group(18, 72, 4, 1);      // front flank, below the face
  group(104, 168, 5, 1.15); // back flank
  if (crown) group(-118, -62, 3, 0.7); // crown
  group(-30, -8, 1, 0.5);    // a tuft at the nape/shoulder
  return T;
}
const ellPts = (x, y, rx, ry, r = 0, n = 14) => hull([{ x, y, rx, ry, r }], [x, y], n);

// ───────────────────────── species ─────────────────────────
// dim: body half-width/height (bw, bh), head radii (hw, hh), tail length/width, in local units (k = 1).
// tuft: ear tufts ({ len, w } in head radii) or null. eye: iris colour (null = dark eye) and radius (head widths).
// face: 'disc' (a facial disc with a rim), 'goggle' (the boobook's pale face and dark eye patches), 'black' (the
// black-and-white owl's sooty disc rimmed with white specks). under / back / wingM: which pattern.
const OWLS = {
  eastern_screech_owl: {
    name: 'Eastern Screech-Owl', k: 0.88, best: 'perch', prop: 'box', call: 'whinny',
    dim: { bw: 17, bh: 20, hw: 16.6, hh: 14.6, tail: 8, tw: 8.5 },
    tuft: { len: 0.6, w: 0.34 }, tuftPose: { perch: 0.5, peck: 0.35, sing: 0.45, fluff: 0.12, sleep: 1, fly: 0.15 },
    eye: { iris: '#f5c429', r: 0.25 }, bill: '#c2c48e', face: 'disc', lobe: 0.85, rimW: 1.05,
    pal: { up: '#8d8b85', under: '#d6d2c8', wing: '#85827b', tail: '#7e7b74', disc: '#bdb9af', rim: '#2b2624', mark: '#2f2b28', bar: '#3d3833', spot: '#f7f3ea', brow: '#e3ded2', leg: '#cdc8bc', toe: '#b9b48e' },
    under: 'bark', back: 'fine', wingM: 'bark', scap: 'spots', tailM: 'bars',
  },
  western_screech_owl: {
    name: 'Western Screech-Owl', k: 0.9, best: 'sleep', prop: 'trunk', call: 'bounce',
    dim: { bw: 17.4, bh: 20.6, hw: 16.6, hh: 14.6, tail: 8.5, tw: 8.5 },
    tuft: { len: 0.56, w: 0.33 }, tuftPose: { perch: 0.45, peck: 0.3, sing: 0.4, fluff: 0.12, sleep: 1, fly: 0.15 },
    eye: { iris: '#f2c12a', r: 0.24 }, bill: '#1f1b19', billK: 1.42, face: 'disc', lobe: 0.85, rimW: 0.8,
    pal: { up: '#7a6e60', under: '#c4b9a8', wing: '#736759', tail: '#6e6255', disc: '#9c8f7f', rim: '#4a3f35', mark: '#2e2620', bar: '#4a3f35', spot: '#ece3d2', brow: '#bfb3a2', leg: '#bdb2a1', toe: '#a39a7a' },
    under: 'fine', back: 'fine', wingM: 'bark', scap: 'spots', tailM: 'bars',
  },
  elf_owl: {
    name: 'Elf Owl', k: 0.86, best: 'perch', prop: 'saguaro', call: 'yip',
    dim: { bw: 15.6, bh: 18, hw: 16.4, hh: 14.8, tail: 5.5, tw: 7.5 },
    tuft: null, wing: { span: 0.8, chord: 1.06, slot: 0.1 },
    eye: { iris: '#f4c832', r: 0.25 }, bill: '#c9c2a4', face: 'disc', lobe: 0.7, rimW: 0,
    pal: { up: '#8a7a68', under: '#ece0cc', wing: '#857463', tail: '#7d6c5c', disc: '#c99a6c', rim: '#8a6a4c', mark: '#b98a5c', bar: '#9a7a5c', spot: '#ddc08e', brow: '#fbf7ee', leg: '#d8c3a6', toe: '#c9b49a' },
    under: 'soft', back: 'buffspots', wingM: 'buffspots', scap: 'line', tailM: 'spots', bareLegs: 1, brows: 'white',
  },
  tawny_owl: {
    name: 'Tawny Owl', k: 1, best: 'sing', prop: 'oak', call: 'hoot',
    dim: { bw: 18.4, bh: 23.5, hw: 18.2, hh: 16.2, tail: 6.5, tw: 10 },
    tuft: null,
    eye: { iris: null, r: 0.22 }, bill: '#d8cb9c', face: 'disc', lobe: 0.35, rimW: 0.75, rimBroken: 1,
    pal: { up: '#8b5530', under: '#c8955f', wing: '#82502e', tail: '#7a4b2b', disc: '#b0825a', rim: '#5a3820', mark: '#3a2416', bar: '#6e4426', spot: '#f5ead6', brow: '#efe2c6', leg: '#d9c3a0', toe: '#d9c3a0' },
    under: 'tawny', back: 'tawny', wingM: 'tawny', scap: 'spots', tailM: 'faint', brows: 'vee', featherToes: 1,
  },
  black_and_white_owl: {
    name: 'Black-and-white Owl', k: 1, best: 'perch', prop: 'cecropia', call: 'hoot',
    dim: { bw: 18, bh: 23.5, hw: 17.6, hh: 15.8, tail: 9, tw: 9.5 },
    tuft: null,
    eye: { iris: '#6b4428', r: 0.22, ring: '#615a55' }, bill: '#f0a530', face: 'black', lobe: 0.45,
    pal: { up: '#2b2725', under: '#f6f2ea', wing: '#38322f', tail: '#262220', disc: '#211d1b', rim: '#f6f2ea', mark: '#262220', bar: '#262220', spot: '#f6f2ea', brow: '#f6f2ea', leg: '#e8e2d6', toe: '#f0a530' },
    under: 'barred', back: 'none', wingM: 'sooty', scap: 'none', tailM: 'whitebars', toesBare: 1,
  },
  australian_boobook: {
    name: 'Australian Boobook', k: 0.94, best: 'sing', prop: 'gum', call: 'boobook',
    dim: { bw: 15.6, bh: 24.5, hw: 15.4, hh: 13.6, tail: 13.5, tw: 8.6 },
    tuft: null, wing: { span: 1.04, chord: 0.94, slot: 0.22 },
    eye: { iris: '#d6d64a', r: 0.23 }, bill: '#8f949a', face: 'goggle', lobe: 0.6,
    pal: { up: '#5a3d2a', under: '#efe3cc', wing: '#553826', tail: '#4f3423', disc: '#e9dcc2', rim: '#33231a', mark: '#8a4a28', bar: '#6e3c22', spot: '#f4ecdc', brow: '#f4ecdc', leg: '#d9c7a6', toe: '#c9b870' },
    under: 'blotch', back: 'none', wingM: 'whitespots', scap: 'spots', tailM: 'palebars', brows: 'boobook',
  },
};
export const OWL_IDS = Object.keys(OWLS);
const OWL_SET = new Set(OWL_IDS);
export const isOwl = (id) => OWL_SET.has(id);

/** Extra looks: the Eastern Screech-Owl's red (rufous) morph, about a third of eastern birds (more in the southeast). */
export const OWL_VARIANTS = { eastern_screech_owl: { r: { label: 'red' } } };
const VARIANT_PAL = {
  eastern_screech_owl: {
    r: { up: '#b45a28', under: '#e6ad78', wing: '#ab5426', tail: '#a24f24', disc: '#cf7d45', rim: '#4a2210', mark: '#3e1d0e', bar: '#6b2f14', spot: '#fbf1e2', brow: '#f2cfa4', leg: '#e7b88a', toe: '#c9b48a' },
  },
};

// ───────────────────────── rare plumages ─────────────────────────
function hsl(h) {
  const [r, g, b] = hex2rgb(h).map((x) => x / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [hh * 60, s, l];
}
function fromHsl(hh, s, l) {
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const ch = (t) => { t = (t + 360) % 360 / 360; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 0.5) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; };
  return '#' + [ch(hh + 120), ch(hh), ch(hh - 120)].map((x) => Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, '0')).join('');
}
// owl browns, greys, blacks and rufous are all melanin: leucism takes them out, to cream; the pattern stays a ghost
const leuc = (h) => { const [hh, s, l] = hsl(h); return fromHsl(hh || 40, Math.min(0.42, s * 0.45 + 0.12), 0.78 + 0.2 * l); };
const MORPHS = ['leucistic', 'pied'];
const KEEP_COLOUR = new Set(['toe']); // bare toes keep their colour (eyes and bill are not in the palette)

// ───────────────────────── poses ─────────────────────────
function poseSpec(pose, c) {
  const d = c.dim, scr = !!c.tuft;
  const P = { tilt: 4, bw: d.bw, bh: d.bh, hw: d.hw, hh: d.hh, hdx: 0.5, hdy: 0, headRot: 0, yaw: 0.06, eye: 'open', puff: 0, tufts: null, bill: 'shut', tailA: 98, tuft: (c.tuftPose && c.tuftPose[pose]) ?? 0.4 };
  // peering down: the body stays upright; only the head drops a little and cocks forward, the face low in it, eyes down
  if (pose === 'peck') Object.assign(P, { tilt: 6, hdx: 2.2, hdy: 2.4, headRot: 14, yaw: 0.28, tailA: 94, look: 1, down: 1 });
  if (pose === 'sing') { // calling: head raised, bill open, the throat swelling (a hooter leans forward into it)
    const lean = c.call === 'hoot' || c.call === 'boobook';
    Object.assign(P, { tilt: lean ? 9 : 4, hdx: lean ? 2.4 : 0.5, hdy: lean ? -0.6 : -2, headRot: lean ? -6 : -11, puff: 1, bill: 'open', yaw: lean ? 0.16 : 0.08 });
  }
  if (pose === 'fluff') Object.assign(P, { tilt: 0, bw: d.bw * 1.24, bh: d.bh * 0.92, hw: d.hw * 1.07, hh: d.hh * 1.02, hdy: d.hh * 0.3, eye: 'half', tufts: fluffTufts(0.11), headRot: 4 });
  if (pose === 'sleep') {
    if (scr) Object.assign(P, { tilt: 1, bw: d.bw * 0.9, bh: d.bh * 1.06, hw: d.hw * 0.94, eye: 'slit', headRot: 0, yaw: 0.04 }); // a roosting screech-owl: drawn up thin, tufts up, eyes slits
    else Object.assign(P, { tilt: 2, bw: d.bw * 1.1, bh: d.bh * 0.97, hdy: d.hh * 0.24, eye: 'closed', tufts: fluffTufts(0.05, { crown: 0 }), headRot: 9 });
  }
  return P;
}

// ───────────────────────── markings ─────────────────────────
// Underparts, in the body frame (origin the body centre, unrotated; x toward the front, y down), clipped by the caller.
function underMarks(c, bw, bh, pal) {
  const kind = c.under, L = LOD;
  let s = '';
  const grid = (sx, sy, fn) => { let i = 0; for (let x = -0.7 * bw; x < 1.15 * bw; x += sx, i++) for (let y = -1.05 * bh + (i % 2) * sy * 0.5; y < 1.05 * bh; y += sy) fn(x + J(sx * 0.08), y + J(sy * 0.08)); };
  if (kind === 'bark' || kind === 'fine') {
    // screech-owls: columns of dark shaft streaks, each crossed by thin bars (a herringbone, like bark). Eastern: bold
    // streaks with bars as bold; Western: finer, denser streaks with fine crossbars.
    const fine = kind === 'fine';
    const sx = bw * (L ? (fine ? 0.34 : 0.4) : (fine ? 0.2 : 0.26)), sy = bh * (L ? 0.17 : (fine ? 0.085 : 0.095));
    const sw0 = fine ? (L ? 1.1 : 0.6) : (L ? 1.55 : 0.95), bw0 = fine ? (L ? 0.65 : 0.36) : (L ? 0.95 : 0.6);
    let col = 0;
    for (let x = -0.75 * bw; x < 1.15 * bw; x += sx, col++) {
      let y = -1.05 * bh + RND() * sy * 2;
      while (y < 1.05 * bh) {
        const segN = 3 + Math.floor(RND() * 4), x0 = x + J(sx * 0.12), lean = J(0.5);
        const y1 = y + segN * sy;
        // the shaft streak, a little wavy and tapered at both ends
        s += streak(x0, y, y1 - y, sw0, pal.mark, lean);
        for (let k = 0; k < segN; k++) { // crossbars, drooping slightly from the shaft like a fishbone
          const yy = y + (k + 0.6) * sy, hl = sx * (fine ? 0.26 : 0.3) * (0.8 + RND() * 0.4), xm = x0 + lean * ((yy - y) / (y1 - y));
          const wv = J(0.35);
          s += line(`M${f(xm - hl)} ${f(yy + wv)}Q${f(xm - hl * 0.5)} ${f(yy - 0.45)} ${f(xm)} ${f(yy)}T${f(xm + hl)} ${f(yy - wv)}`, pal.bar, bw0, fine ? 0.75 : 0.95);
        }
        y = y1 + sy * (0.3 + RND() * 0.6);
      }
    }
  } else if (kind === 'tawny') { // dark shaft streaks with faint fine crossbars on warm buff
    const sx = bw * (L ? 0.42 : 0.28), sy = bh * (L ? 0.34 : 0.24);
    grid(sx, sy, (x, y) => {
      s += streak(x, y, sy * 0.92, L ? 1.25 : 0.8, pal.mark);
      if (!L) s += line(`M${f(x - sx * 0.3)} ${f(y + sy * 0.55)}q${f(sx * 0.15)} -.6 ${f(sx * 0.3)} 0t${f(sx * 0.3)} 0`, pal.bar, 0.45, 0.7);
    });
    s += ell(0.55 * bw, -0.55 * bh, 0.5 * bw, 0.3 * bh, shade(pal.under, 0.25), -20, 0.6);
  } else if (kind === 'barred') { // the black-and-white owl: white, densely and finely barred black right up to the face
    const gap = L ? 2.6 : 1.65, w = L ? 1.05 : 0.6;
    for (let y = -1.1 * bh, i = 0; y < 1.1 * bh; y += gap, i++) {
      const ph = (i % 2) * 1.4;
      s += line(`M${f(-bw * 1.1)} ${f(y)}q1.4 -.55 2.8 0t2.8 0t2.8 0t2.8 0t2.8 0t2.8 0t2.8 0t2.8 0t2.8 0t2.8 0t2.8 0t2.8 0t2.8 0t2.8 0t2.8 0`.replace(/^M([-\d.]+)/, (m, x) => 'M' + f(+x + ph)), pal.bar, w);
    }
  } else if (kind === 'blotch') { // boobook: pale, heavily blotched and streaked rufous-brown, merging into mottling on the breast
    const sx = bw * (L ? 0.4 : 0.27), sy = bh * (L ? 0.24 : 0.16);
    const dark = shade(pal.mark, -0.22);
    grid(sx, sy, (x, y) => {
      if (RND() < 0.12) return;
      const top = y < -0.25 * bh, k = (top ? 1.3 : y > 0.55 * bh ? 0.7 : 1) * (0.75 + RND() * 0.5);
      const x0 = x + J(sx * 0.3), y0 = y + J(sy * 0.3), w = (L ? 1.9 : 1.35) * k, h = sy * (top ? 0.75 : 1.05) * k;
      // a ragged blotch: two or three overlapping lobes, a darker shaft in the bigger ones
      s += ell(x0, y0 + h * 0.5, w, h * 0.55, pal.mark, J(25)) + ell(x0 + J(w * 0.8), y0 + h * (0.2 + RND() * 0.6), w * (0.5 + RND() * 0.4), h * 0.35, pal.mark, J(50));
      if (!L && k > 1) s += ell(x0 + J(0.3), y0 + h * 0.5, w * 0.3, h * 0.42, dark, J(10), 0.8);
    });
    if (!L) grid(sx * 1.2, sy * 1.3, (x, y) => { if (RND() < 0.5) s += dot(x + J(sx * 0.4), y + J(sy * 0.4), 0.45 + RND() * 0.4, pal.mark, 0.85); }); // fine mottling between
  } else if (kind === 'soft') { // elf owl: soft broad buff-cinnamon streaks, a few grey vermiculations
    const sx = bw * (L ? 0.45 : 0.3), sy = bh * (L ? 0.4 : 0.27);
    grid(sx, sy, (x, y) => { s += streak(x, y, sy * 0.9, L ? 1.7 : 1.25, pal.mark, J(0.3)); });
    if (!L) grid(sx * 1.3, sy * 1.4, (x, y) => { s += line(`M${f(x - 1.2)} ${f(y + 3)}q.6 -.5 1.2 0t1.2 0`, '#8a7a6a', 0.4, 0.6); });
  }
  return s;
}
// Crown and forehead, in the head frame (origin the head centre, unrotated)
function crownMarks(c, hw, hh, pal) {
  const L = LOD;
  let s = '';
  if (c.back === 'fine' || c.back === 'tawny') {
    const pts = L ? [[-0.4, -0.78], [0.05, -0.86], [0.48, -0.72], [-0.7, -0.45], [0.75, -0.42]] : [[-0.5, -0.8], [-0.2, -0.9], [0.1, -0.92], [0.4, -0.82], [-0.7, -0.6], [-0.35, -0.66], [0.62, -0.6], [-0.85, -0.3], [0.85, -0.28], [0.22, -0.66]];
    for (const [x, y] of pts) s += streak(x * hw, y * hh, hh * (L ? 0.24 : 0.18), L ? 0.95 : 0.55, c.back === 'tawny' ? pal.mark : shade(pal.mark, 0.1));
    if (c.back === 'tawny' && !L) for (const [x, y] of [[-0.55, -0.72], [0.3, -0.75], [0.7, -0.5]]) s += ell(x * hw, y * hh, 0.9, 0.6, shade(pal.up, 0.35), 0, 0.8);
  } else if (c.back === 'buffspots') {
    const pts = L ? [[-0.35, -0.72], [0.15, -0.82], [0.55, -0.6], [-0.7, -0.4]] : [[-0.45, -0.78], [-0.1, -0.88], [0.22, -0.84], [0.5, -0.7], [-0.72, -0.5], [0.72, -0.45], [-0.25, -0.62], [0.12, -0.6], [-0.88, -0.2]];
    for (const [x, y] of pts) s += dot(x * hw, y * hh, L ? 1.05 : 0.7, pal.spot);
  }
  return s;
}
// The folded wing, in the body frame scaled to body units (u = x / bw, v = y / bh)
const WING_FOLD = [[-0.36, -0.76], [-0.08, -0.5], [0.0, -0.02], [-0.07, 0.46], [-0.22, 0.86], [-0.42, 1.14, 1], [-0.54, 1.0], [-0.62, 1.1, 1], [-0.76, 0.86], [-0.96, 0.3], [-1.02, -0.28], [-0.76, -0.68]];
// the far wing's edge, a crescent down the far side of the breast (the owl's body is turned three-quarters to us)
const WING_FAR = [[0.66, -0.6], [0.95, -0.2], [1.03, 0.3], [0.88, 0.76], [0.66, 1.02, 1], [0.74, 0.56], [0.8, 0.12], [0.75, -0.28]];
function wingMarks(c, bw, bh, pal, scale = 1) {
  const L = LOD, U = (u, v) => [u * bw, v * bh];
  let s = '';
  const kind = c.wingM;
  // flight feathers: bands across the folded primaries and secondaries (lower wing)
  const band = (v, col, w, op) => { const [x0, y0] = U(-1.05, v - 0.14), [x1, y1] = U(0.05, v + 0.1); return line(`M${f(x0)} ${f(y0)}Q${f((x0 + x1) / 2)} ${f((y0 + y1) / 2 + 1.2)} ${f(x1)} ${f(y1)}`, col, w, op); };
  // feather edges: the folded primaries' tips, lines running down to the notched tip
  if (!L) s += line(`M${f(-0.5 * bw)} ${f(0.5 * bh)}L${f(-0.56 * bw)} ${f(1.0 * bh)}M${f(-0.3 * bw)} ${f(0.48 * bh)}L${f(-0.4 * bw)} ${f(1.08 * bh)}M${f(-0.72 * bw)} ${f(0.45 * bh)}L${f(-0.7 * bw)} ${f(0.85 * bh)}`, shade(pal.wing, -0.25), 0.5, 0.7);
  if (kind === 'bark') {
    for (const v of L ? [0.55, 0.9] : [0.42, 0.6, 0.78, 0.96]) s += band(v, shade(pal.wing, 0.35), L ? 1.3 : 0.85, 0.85);
    const pts = L ? [[-0.6, -0.3], [-0.3, 0.0], [-0.7, 0.2]] : [[-0.65, -0.4], [-0.4, -0.2], [-0.2, 0.05], [-0.75, 0.0], [-0.5, 0.15], [-0.85, 0.3], [-0.1, -0.4]];
    for (const [u, v] of pts) { const [x, y] = U(u, v); s += streak(x, y, bh * 0.16, L ? 0.9 : 0.55, pal.mark); }
  } else if (kind === 'tawny') {
    for (const v of L ? [0.55, 0.9] : [0.45, 0.63, 0.81, 0.99]) s += band(v, pal.bar, L ? 1.4 : 1, 0.8);
    const pts = L ? [[-0.6, -0.3], [-0.3, 0.0], [-0.75, 0.2]] : [[-0.65, -0.42], [-0.4, -0.22], [-0.2, 0.05], [-0.78, -0.02], [-0.5, 0.15], [-0.88, 0.3]];
    for (const [u, v] of pts) { const [x, y] = U(u, v); s += streak(x, y, bh * 0.15, L ? 1.1 : 0.75, pal.mark); }
  } else if (kind === 'buffspots') {
    for (const v of L ? [0.6] : [0.5, 0.72, 0.94]) s += band(v, pal.spot, L ? 1.2 : 0.8, 0.8);
    const pts = L ? [[-0.55, -0.25], [-0.25, 0.05], [-0.75, 0.15]] : [[-0.6, -0.35], [-0.35, -0.15], [-0.15, 0.08], [-0.75, 0.05], [-0.48, 0.22], [-0.85, 0.32]];
    for (const [u, v] of pts) { const [x, y] = U(u, v); s += dot(x, y, L ? 1.1 : 0.75, pal.spot); }
  } else if (kind === 'sooty') { // sooty black-brown: the feathers' paler edges show the rows of coverts and the long primaries
    const ec = '#5e5651';
    let sc = '';
    const rows = L ? [[-0.42, 3], [-0.02, 3]] : [[-0.5, 4], [-0.22, 4], [0.06, 5], [0.3, 5]];
    for (const [v, n] of rows) for (let i = 0; i < n; i++) {
      const u0 = -0.95 + (i / n) * 0.9 + (v > 0 ? 0.04 : 0), u1 = u0 + 0.9 / n, [x0, y0] = U(u0, v + (u0 + 0.5) * 0.12), [x1, y1] = U(u1, v + (u1 + 0.5) * 0.12);
      sc += `M${f(x0)} ${f(y0)}Q${f((x0 + x1) / 2)} ${f((y0 + y1) / 2 + (L ? 2.6 : 2))} ${f(x1)} ${f(y1)}`;
    }
    s += line(sc, ec, L ? 1.1 : 0.65, 0.95);
    for (const v of L ? [0.75] : [0.62, 0.8, 0.98]) s += band(v, '#6a625c', L ? 0.9 : 0.5, 0.8);
  } else if (kind === 'whitespots') { // boobook: rows of white spots on the coverts and barred flight feathers
    for (const v of L ? [0.6, 0.92] : [0.5, 0.68, 0.86, 1.02]) s += band(v, shade(pal.wing, 0.3), L ? 1.2 : 0.75, 0.8);
    const pts = L ? [[-0.55, -0.15], [-0.25, 0.08], [-0.78, 0.1]] : [[-0.62, -0.25], [-0.38, -0.08], [-0.15, 0.12], [-0.8, 0.0], [-0.55, 0.18], [-0.3, 0.32], [-0.88, 0.32]];
    for (const [u, v] of pts) { const [x, y] = U(u, v); s += ell(x, y, L ? 1.35 : 1, L ? 1 : 0.75, pal.spot); }
  }
  // the scapular line: a row of white spots (or the elf owl's white line) along the top of the folded wing
  if (c.scap === 'spots') {
    const n = L ? 3 : 5;
    for (let i = 0; i < n; i++) { const t = i / (n - 1), [x, y] = U(-0.62 + t * 0.48, -0.36 + t * 0.5); s += ell(x, y, L ? 1.7 : 1.3, L ? 1.2 : 0.9, pal.spot, -55); }
  } else if (c.scap === 'line') {
    // the elf owl's white scapular line: white-edged scapulars making a broken white line down the front of the folded wing
    const n = L ? 3 : 5;
    for (let i = 0; i < n; i++) { const t = i / (n - 1), [x, y] = U(-0.5 + t * 0.36, -0.42 + t * 0.62); s += ell(x, y, L ? 1.1 : 0.75, L ? 2.2 : 1.7, pal.brow, -28); }
  }
  return s;
}
function tailMarks(c, len, w, pal) { // tail frame: x along the tail from its root (0) to its tip (len), y across
  const L = LOD;
  let s = '';
  const across = (t, col, wd, op) => line(`M${f(len * t)} ${f(-w)}L${f(len * t + 0.6)} ${f(w)}`, col, wd, op);
  if (c.tailM === 'bars') for (const t of L ? [0.55, 0.85] : [0.4, 0.6, 0.8]) s += across(t, shade(pal.tail, 0.32), L ? 1.3 : 0.85, 0.85);
  else if (c.tailM === 'faint') for (const t of L ? [0.6] : [0.45, 0.68, 0.9]) s += across(t, pal.bar, L ? 1.3 : 0.9, 0.7);
  else if (c.tailM === 'whitebars') for (const t of L ? [0.62, 0.9] : [0.5, 0.68, 0.86]) s += across(t, '#dcd6cc', L ? 1 : 0.6);
  else if (c.tailM === 'palebars') for (const t of L ? [0.4, 0.7] : [0.3, 0.48, 0.66, 0.84]) s += across(t, shade(pal.tail, 0.42), L ? 1.3 : 0.85);
  else if (c.tailM === 'spots') s += dot(len * 0.55, 0, 0.8, pal.spot);
  return s;
}

// ───────────────────────── the face ─────────────────────────
// In the head frame. Returns { s, tip: [x, y] (the bill tip), eyes }.
function faceSVG(c, P, hw, hh, pal, open = 'open') {
  const yaw = P.yaw, Fx = yaw * hw * 0.42, Fy = (P.down ? 0.24 : 0.12) * hh, dn = P.down ? 0.9 : 1;
  const ex = 0.4 * hw * (1 - 0.22 * Math.abs(yaw)), ey = Fy - 0.04 * hh;
  const E = [[Fx - ex, ey], [Fx + ex, ey]];
  const er = c.eye.r * hw * (LOD ? 1.08 : 1);
  const lob = c.lobe ?? 0.6;
  let s = '';
  // the disc: two eye lobes and a chin, or (lobe 0) one round disc
  const lobes = [
    { x: E[0][0] - 0.03 * hw, y: ey + 0.03 * hh, rx: hw * (0.42 + 0.2 * (1 - lob)) * (1 - yaw * 0.25), ry: hh * (0.5 + 0.12 * (1 - lob)) * dn },
    { x: E[1][0] + 0.03 * hw, y: ey + 0.03 * hh, rx: hw * (0.42 + 0.2 * (1 - lob)) * (1 + yaw * 0.12), ry: hh * (0.5 + 0.12 * (1 - lob)) * dn },
    { x: Fx, y: Fy + 0.3 * hh * dn, rx: hw * (0.34 + 0.14 * lob), ry: hh * 0.5 * dn },
  ];
  const discPts = hull(lobes, [Fx, Fy + 0.05 * hh], 36);
  if (c.face === 'disc' || c.face === 'black') {
    s += cut(discPts, pal.disc, { sh: 0, j: 0.12, id: 'd' });
    let dm = '';
    if (!LOD && c.face === 'disc') for (const [x, y] of E) for (let i = 0; i < 9; i++) { // fine radiating feathers of the disc
      const a = (200 + i * 28) * D2R, r0 = er * 1.55, r1 = er * 2.3;
      dm += `M${f(x + Math.cos(a) * r0)} ${f(y + Math.sin(a) * r0)}L${f(x + Math.cos(a) * r1)} ${f(y + Math.sin(a) * r1)}`;
    }
    if (dm) s += inside('d', line(dm, shade(pal.disc, -0.18), 0.45, 0.8));
    const rw = c.rimW ?? 1.25;
    if (c.face === 'black') { // white-speckled spectacles: rows of white specks round the black face and over the eyes
      const n = LOD ? 16 : 30;
      for (let i = 0; i < n; i++) { const p = discPts[Math.floor((i / n) * discPts.length)]; s += dot(p[0] + (Fx - p[0]) * 0.05, p[1] + (Fy - p[1]) * 0.05, LOD ? 0.85 : 0.6, pal.rim); }
      for (const [x, y] of E) for (let i = 0; i < (LOD ? 4 : 7); i++) { const a = (205 + i * (LOD ? 40 : 22)) * D2R; s += dot(x + Math.cos(a) * er * 1.75, y + Math.sin(a) * er * 1.75, LOD ? 0.8 : 0.55, pal.rim); }
    } else if (rw) { // the dark rim runs round the outside of the face and under the chin, fading out between the eyes
      const top = -2 * hh, gap = `M${f(Fx - 3 * hw)} ${f(top)}H${f(Fx + 3 * hw)}V${f(2 * hh)}H${f(Fx - 3 * hw)}ZM${f(Fx - 0.62 * hw)} ${f(top)}L${f(Fx + 0.62 * hw)} ${f(top)}L${f(Fx + 0.1 * hw)} ${f(ey - er * 0.3)}L${f(Fx - 0.1 * hw)} ${f(ey - er * 0.3)}Z`;
      s += `<clipPath id="${CU}rc"><path d="${gap}" clip-rule="evenodd"/></clipPath><use href="#${CU}d" clip-path="url(#${CU}rc)" fill="none" stroke="${pal.rim}" stroke-width="${f(rw * (LOD ? 1.3 : 1))}" stroke-linejoin="round" stroke-linecap="round"${c.rimBroken ? ` stroke-dasharray="${LOD ? '7 1.6 4 1.4 9 2' : '5 1.4 2.6 1.1 7 1.8 3.4 1.2'}" opacity=".85"` : ''}/>`;
    }
  } else if (c.face === 'goggle') { // boobook: a pale face, dark goggles round the eyes, pale brows and lores
    s += cut(discPts, pal.disc, { sh: 0, j: 0.12, w: 0.5 });
    const shut = open === 'closed' || open === 'slit';
    // asleep, the goggles are just soft dark smudges round the shut eyes (not a pair of sunglasses)
    for (const [x, y] of E) {
      if (shut) { const rx = er * 1.5, ry = er * 1.2, y0 = y + er * 0.05; s += `<path d="M${f(x - rx)} ${f(y0)}Q${f(x)} ${f(y0 - er * 0.4)} ${f(x + rx)} ${f(y0)}A${f(rx)} ${f(ry)} 0 0 1 ${f(x - rx)} ${f(y0)}Z" fill="${shade(pal.rim, 0.34)}" opacity=".85"/>`; }
      else s += cut(ellPts(x, y + er * 0.15, er * 1.9, er * 1.75, 0, 12), pal.rim, { sh: 0, j: 0.15 });
    }
  }
  // brows
  if (c.brows === 'white') { // the elf owl's bold white eyebrows, running down to white lores at the bill
    for (const [i, [x, y]] of E.entries()) { const sx = i ? 1 : -1; s += line(`M${f(Fx + sx * 0.06 * hw)} ${f(y + er * 0.9)}C${f(Fx + sx * 0.04 * hw)} ${f(y - er * 1.2)} ${f(x - sx * er * 0.3)} ${f(y - er * 1.9)} ${f(x + sx * er * 1.5)} ${f(y - er * 0.9)}`, pal.brow, LOD ? 2.4 : 1.9); }
  } else if (c.brows === 'vee') { // the tawny's pale V between the eyes
    for (const [i, [x, y]] of E.entries()) { const sx = i ? 1 : -1; s += line(`M${f(Fx + sx * 0.04 * hw)} ${f(y + er * 0.5)}Q${f(Fx + sx * 0.16 * hw)} ${f(y - er * 1.3)} ${f(x + sx * er * 0.6)} ${f(y - er * 1.55)}`, pal.brow, LOD ? 2.2 : 1.7); }
  } else if (c.brows === 'boobook') {
    for (const [i, [x, y]] of E.entries()) { const sx = i ? 1 : -1; s += line(`M${f(Fx + sx * 0.05 * hw)} ${f(y + er * 0.4)}Q${f(Fx + sx * 0.2 * hw)} ${f(y - er * 1.9)} ${f(x + sx * er * 1.5)} ${f(y - er * 1.5)}`, pal.brow, LOD ? 2 : 1.5); }
  } else if (c.tuft) { // screech-owls: pale inner edges of the tufts, a soft pale brow
    for (const [i, [x, y]] of E.entries()) { const sx = i ? 1 : -1; s += line(`M${f(Fx + sx * 0.06 * hw)} ${f(y - er * 0.4)}Q${f(Fx + sx * 0.18 * hw)} ${f(y - er * 1.6)} ${f(x + sx * er * 1.4)} ${f(y - er * 1.75)}`, pal.brow, LOD ? 1.7 : 1.2, 0.9); }
  }
  if (c.face === 'goggle') s += flat(ellPts(Fx, Fy + 0.1 * hh, 0.14 * hw, 0.16 * hh, 0, 8), pal.brow); // pale lores
  // eyes
  const darkFace = c.face === 'black' || c.face === 'goggle';
  E.forEach(([x, y], i) => { const r = er * (yaw > 0.2 && i === 0 ? 0.93 : 1); s += eyeSVG(x, y, r, c.eye.iris, open, c.face === 'goggle' ? pal.rim : pal.disc, c.face === 'goggle' && open === 'closed' ? false : darkFace, P.look, c.eye.ring); });
  // bill: a small hooked bill between and below the eyes, half hidden in the bristles
  const bk = c.billK || 1, bw = 0.11 * hw * bk, bl = 0.32 * hh * bk, bx = Fx, by = Fy + 0.06 * hh;
  const bc = c.bill;
  if (P.bill === 'open') {
    s += cut([[bx - bw * 0.85, by + bl * 0.55], [bx + bw * 0.85, by + bl * 0.55], [bx, by + bl * 1.3, 1]], shade(bc, -0.55), { sh: 0, j: 0.05, w: 0.4 });
    s += cut([[bx - bw * 0.7, by + bl * 0.62], [bx + bw * 0.7, by + bl * 0.62], [bx, by + bl * 1.25, 1]], shade(bc, -0.08), { sh: 0, j: 0.05 });
  }
  s += cut([[bx - bw, by], [bx + bw, by], [bx + bw * 0.62, by + bl * 0.55], [bx, by + bl * (P.bill === 'open' ? 0.82 : 1), 1], [bx - bw * 0.62, by + bl * 0.55]], bc, { sh: 0, j: 0.05 });
  if (!LOD) s += line(`M${f(bx - bw * 0.3)} ${f(by + bl * 0.12)}q${f(bw * 0.2)} ${f(bl * 0.3)} ${f(bw * 0.15)} ${f(bl * 0.55)}`, shade(bc, 0.45), 0.5, 0.8);
  return { s, tip: [bx, by + bl * (P.bill === 'open' ? 1.3 : 1)], E, Fx, Fy, er };
}
function eyeSVG(x, y, r, iris, mode, lidC, darkFace, look, ring) {
  if (mode === 'closed') {
    return `<path d="M${f(x - r)} ${f(y - 0.1 * r)}Q${f(x)} ${f(y + 1.0 * r)} ${f(x + r)} ${f(y - 0.1 * r)}" fill="none" stroke="${darkFace ? '#e9dcc4' : INK}" stroke-width="${f(Math.max(1.1, r * (darkFace ? 0.24 : 0.3)))}" stroke-linecap="round"${darkFace ? ' opacity=".85"' : ''}/>`;
  }
  let s = '';
  if (ring && mode === 'open') s += dot(x, y, r * (LOD ? 1.5 : 1.42), ring); // a faint grey surround, so a dark eye reads on a black face
  if (iris) {
    s += dot(x, y, r * 1.12, '#1d1714');
    s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${iris}"/>` + dot(x, y + (look ? r * 0.3 : 0), r * 0.5, '#15100d');
  } else {
    s += dot(x, y, r * 1.12, darkFace ? '#4a403a' : shade(lidC, -0.55)) + dot(x, y, r, '#1a1310');
  }
  s += dot(x - r * 0.32, y - r * 0.36, r * 0.3, '#fff') + dot(x + r * 0.34, y + r * 0.3, r * 0.13, '#fff', 0.75);
  if (mode === 'half' || mode === 'slit') { // a heavy upper lid: half-closed (fluffed) or a slit (a roosting screech-owl)
    const fr = mode === 'slit' ? 0.82 : 0.52, q = r * 1.16, yc = y - q + 2 * q * fr, w = Math.sqrt(Math.max(0, q * q - (yc - y) * (yc - y)));
    s += `<path d="M${f(x - w)} ${f(yc)}A${f(q)} ${f(q)} 0 ${fr > 0.5 ? 1 : 0} 1 ${f(x + w)} ${f(yc)}Z" fill="${lidC}"/>`;
    s += `<path d="M${f(x - w - 0.2)} ${f(yc)}L${f(x + w + 0.2)} ${f(yc)}" stroke="${darkFace ? '#f3ead8' : INK}" stroke-width="${f(Math.max(0.8, r * 0.2))}" stroke-linecap="round"/>`;
  }
  return s;
}

// ear tufts (head frame), drawn behind the head piece
function tuftsSVG(c, P, hw, hh, pal) {
  if (!c.tuft) return '';
  const up = P.tuft, len = hh * c.tuft.len * (0.45 + 0.6 * up), w = hw * c.tuft.w;
  let s = '';
  for (const sx of [-1, 1]) {
    const a = (-90 + sx * (40 - 17 * up) + P.yaw * 22) * D2R, b = [Math.cos(a) * hw * 0.7, Math.sin(a) * hh * 0.7]; // short tufts set on the crown's corners
    const ta = a + sx * (0.12 - 0.1 * up), d = [Math.cos(ta), Math.sin(ta)], n = [-d[1], d[0]];
    const tip = [b[0] + d[0] * (hh * 0.42 + len), b[1] + d[1] * (hh * 0.42 + len)];
    const p = (t, o) => [b[0] + d[0] * t * (hh * 0.42 + len) + n[0] * o, b[1] + d[1] * t * (hh * 0.42 + len) + n[1] * o];
    const pts = [p(0, -w * 0.55), p(0.55, -w * 0.42), p(0.85, -w * 0.18), [...tip, 1], p(0.82, w * 0.06), [...p(0.9, w * 0.3), 1], p(0.6, w * 0.4), p(0, w * 0.55)];
    const id = 'f' + (sx > 0 ? 'r' : 'l');
    s += cut(pts, pal.up, { id }) + inside(id, line(`M${f(p(0.3, -w * 0.05)[0])} ${f(p(0.3, -w * 0.05)[1])}L${f(p(0.85, 0)[0])} ${f(p(0.85, 0)[1])}`, pal.mark, LOD ? 1.4 : 0.9) + line(`M${f(p(0.25, w * 0.3)[0])} ${f(p(0.25, w * 0.3)[1])}L${f(p(0.7, w * 0.3)[0])} ${f(p(0.7, w * 0.3)[1])}`, pal.brow, LOD ? 1.2 : 0.8, 0.8)) + rim(id, pal.up);
  }
  return s;
}

// feet: feathered trousers and toes (bare yellow toes for the black-and-white owl, bare legs for the elf owl)
function feetSVG(c, pal, xs, fluffed) {
  let s = '';
  for (const x of xs) {
    if (c.bareLegs) s += line(`M${f(x)} -4.5L${f(x + 0.3)} -1.2`, pal.toe, LOD ? 2.4 : 1.8);
    else if (!fluffed) s += cut(ellPts(x, -2.6, 3.4, 3.2, 0, 10), pal.leg, { sh: 0, j: 0.2 });
    const toeW = c.featherToes ? (LOD ? 2.6 : 2.3) : c.bareLegs ? (LOD ? 1.9 : 1.4) : (LOD ? 2.3 : 1.9);
    const tc = c.featherToes ? pal.leg : pal.toe;
    const toes = [[3.6, -0.2], [1.6, 0.1], [-1.6, -0.1]];
    s += line(toes.map(([dx, dy]) => `M${f(x + 0.3)} -1.4L${f(x + dx)} ${f(dy)}`).join(''), shade(tc, -0.35), toeW + 0.7);
    s += line(toes.map(([dx, dy]) => `M${f(x + 0.3)} -1.4L${f(x + dx)} ${f(dy)}`).join(''), tc, toeW);
    s += line(toes.map(([dx, dy]) => `M${f(x + dx)} ${f(dy - 0.3)}q${f(dx > 0 ? 1 : -1)} .2 ${f(dx > 0 ? 0.9 : -0.9)} 1.2`).join(''), '#231c18', LOD ? 1.2 : 0.8);
  }
  return s;
}

// ───────────────────────── call marks (box coordinates; sx = facing) ─────────────────────────
function callSVG(type, x, y, sx) {
  const A = '#4a3a55', B = '#c8553d', X = (d) => Math.max(6, Math.min(114, x + sx * d));
  const MO = (col, w = 1.4) => `fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
  switch (type) {
    case 'whinny': { // the eastern's descending horse-like whinny: a quavering line falling away from the bill
      let d = `M${f(X(0))} ${f(y - 8)}`;
      for (let i = 0; i < 7; i++) d += `q${f(1.4 * sx)} ${i % 2 ? 2.6 : -2.6} ${f(2.8 * sx)} ${f(1.3)}`;
      return `<path d="${d}" ${MO(B, 1.5)}/>` + NOTE(X(6), y - 16, 0.6, A);
    }
    case 'bounce': { // the western's "bouncing ball": hoots speeding up, a ball bouncing lower and quicker each time
      let d = `M${f(X(0))} ${f(y - 4)}`, xx = 0, s = '';
      for (const w of [7, 5.2, 3.8, 2.8, 2]) { d += `q${f(w * 0.5 * sx)} ${f(-w * 1.1)} ${f(w * sx)} 0`; xx += w; s += `<circle cx="${f(X(xx))}" cy="${f(y - 4)}" r="1.1" fill="${B}"/>`; }
      return `<path d="${d}" ${MO(A, 1.3)} stroke-dasharray="2 1.6"/>` + `<circle cx="${f(X(0))}" cy="${f(y - 4)}" r="1.6" fill="${B}"/>` + s;
    }
    case 'yip': { // the elf owl's yipping chatter: a burst of short sharp chips
      let d = '';
      for (const [dx, dy] of [[0, -4], [5, -10], [10, -5], [14, -13], [18, -7]]) d += `M${f(X(dx))} ${f(y + dy)}l${f(1.6 * sx)} -2.2l${f(1.6 * sx)} 2.2`;
      return `<path d="${d}" ${MO(B, 1.5)}/>`;
    }
    case 'hoot': { // a deep hoot: soft round rings swelling out from the bill
      return `<g ${MO(A, 1.6)}><path d="M${f(X(1))} ${f(y - 6)}q${f(3.5 * sx)} 3.5 0 7" opacity=".9"/><path d="M${f(X(5))} ${f(y - 9)}q${f(6 * sx)} 6.5 0 13" opacity=".7"/><path d="M${f(X(9.5))} ${f(y - 12)}q${f(8.5 * sx)} 9.5 0 19" opacity=".5"/></g>` + NOTE(X(16), y - 16, 0.6, B);
    }
    case 'boobook': { // "boo-book": two notes, the second a little lower
      return NOTE(X(2), y - 7, 0.85, A) + NOTE(X(11), y - 3, 0.85, B) + `<path d="M${f(X(1))} ${f(y + 3)}q${f(4 * sx)} -3 ${f(8 * sx)} 0" ${MO(A, 1.2)} opacity=".6"/>`;
    }
    default: return NOTE(X(0), y, 1, A) + NOTE(X(9), y - 11, 0.8, B);
  }
}

// ───────────────────────── props (box coordinates) ─────────────────────────
// Each returns { back, front } drawn behind and over the owl. hc: the face centre in the box; R: its radius in the box.
function nestBox(hc, R) { // an owl box on a post: a plank front with a slanted roof and the round door the owl looks out of
  const hx = hc[0], hy = hc[1] - R * 0.1, x0 = hx - 28, x1 = hx + 28, rr = R * 1.3, top = hy - rr - 9;
  const front = `M${f(x0)} ${f(top + 6)}L${f(x1)} ${f(top)}L${f(x1)} 118L${f(x0)} 118Z`;
  const hole = `M${f(hx + rr)} ${f(hy)}A${f(rr)} ${f(rr)} 0 1 0 ${f(hx - rr)} ${f(hy)}A${f(rr)} ${f(rr)} 0 1 0 ${f(hx + rr)} ${f(hy)}Z`;
  const back = `<circle cx="${f(hx)}" cy="${f(hy)}" r="${f(rr + 0.3)}" fill="#2a1d14"/>`;
  let s = `<path d="${front}${hole}" fill-rule="evenodd" fill="#b98a58" stroke="#7a5532" stroke-width="${sw()}" stroke-linejoin="round"/>`;
  if (!LOD) s += line(`M${f(x0 + 9)} ${f(top + 6)}V${f(hy - rr - 2)}M${f(x0 + 9)} ${f(hy + rr + 3)}V118M${f(x1 - 10)} ${f(top + 2)}V${f(hy - rr - 1)}M${f(x1 - 10)} ${f(hy + rr + 2)}V118`, '#a07444', 0.8, 0.8);
  s += `<path d="M${f(hx - rr * 0.9)} ${f(hy + rr * 0.45)}A${f(rr)} ${f(rr)} 0 0 0 ${f(hx + rr * 0.9)} ${f(hy + rr * 0.45)}" fill="none" stroke="#e2c08e" stroke-width="1.2" opacity=".8"/>`;
  s += cut([[x0 - 5, top + 7.5], [x1 + 5, top - 2.5], [x1 + 5.5, top + 2.5], [x0 - 4.5, top + 12.5]], '#7d5a3c', { sh: 1, j: 0.1 }); // the roof
  s += line(`M${f(x0 + 4)} 112h3M${f(x1 - 7)} 112h3`, '#6a4a2c', 1.4, 0.6);
  return { back, front: s };
}
function saguaro(hc, R) { // a saguaro trunk with an old woodpecker hole (a boot of scar tissue round it), the elf owl peeking out
  const hx = hc[0], hy = hc[1], x0 = hx - 30, x1 = hx + 26, rr = R * 1.16;
  const trunk = `M${f(x0)} 116C${f(x0 - 1)} 60 ${f(x0 + 1)} 26 ${f(x0 + 6)} 13C${f(x0 + 14)} 3 ${f(x1 - 14)} 3 ${f(x1 - 6)} 13C${f(x1 + 1)} 26 ${f(x1 + 1)} 60 ${f(x1)} 116Z`;
  const hole = `M${f(hx + rr)} ${f(hy)}A${f(rr)} ${f(rr * 1.05)} 0 1 0 ${f(hx - rr)} ${f(hy)}A${f(rr)} ${f(rr * 1.05)} 0 1 0 ${f(hx + rr)} ${f(hy)}Z`;
  const back = `<ellipse cx="${f(hx)}" cy="${f(hy)}" rx="${f(rr + 0.3)}" ry="${f(rr * 1.05 + 0.3)}" fill="#2b2016"/>`;
  let s = '';
  // an arm curving up behind on the left
  s += cut([[x0 + 2, 70], [x0 - 12, 70], [x0 - 18, 62], [x0 - 19, 36], [x0 - 15, 31], [x0 - 11, 35], [x0 - 10, 58], [x0 + 2, 60]], '#6f9a5a', { sh: 0 });
  s += `<path d="${trunk}${hole}" fill-rule="evenodd" fill="#79a463" stroke="#466c38" stroke-width="${sw()}" stroke-linejoin="round"/>`;
  const ribs = [x0 + 8, x0 + 17, x1 - 15, x1 - 7];
  let rb = '';
  for (const x of ribs) { const t = Math.abs(x - (x0 + x1) / 2) > 15 ? 17 : 10; if (Math.abs(x - hx) < rr + 1) rb += `M${f(x)} ${t}V${f(hy - rr * 1.2)}M${f(x)} ${f(hy + rr * 1.25)}V114`; else rb += `M${f(x)} ${t}V114`; }
  s += line(rb, '#5a8648', LOD ? 1.4 : 1, 0.9);
  if (!LOD) { let sp = ''; for (const x of ribs) for (let y = 20; y < 112; y += 9) { if (Math.hypot(x - hx, y - hy) < rr + 4) continue; sp += `M${f(x)} ${f(y)}l-1.6 -1.2M${f(x)} ${f(y)}l1.6 -1.2M${f(x)} ${f(y)}l0 -1.8`; } s += line(sp, '#efe6c8', 0.5, 0.9); }
  s += `<ellipse cx="${f(hx)}" cy="${f(hy)}" rx="${f(rr + 1.2)}" ry="${f(rr * 1.05 + 1.2)}" fill="none" stroke="#a38a62" stroke-width="2.4"/>`; // the callus round the hole
  s += cut([[x0 - 18, 116], [x0 - 13, 112], [x0 + 4, 110.6], [hx, 111.4], [x1 + 2, 110.4], [x1 + 15, 112], [x1 + 20, 116], [hx, 117]], '#d9c29a', { sh: 0, j: 0.3 }); // desert sand round its foot
  s += line(`M${f(x0 - 8)} 115.5l2 -2M${f(x1 + 8)} 115l-2 -1.6M${f(hx + 4)} 116l1.6 -1.6`, '#a88c5c', 0.9, 0.8);
  return { back, front: s };
}
function branch(x0, x1, y, th, bark, { stub = 0 } = {}) { // a cut-paper branch under the feet: rounded snapped end at x0, a tapered tip at x1
  const top = [], bot = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8, x = x0 + (x1 - x0) * t, w = th * (1 - 0.45 * t), yy = y + Math.sin(t * 3) * 0.6; top.push([x, yy - 0.2 + J(0.2)]); bot.unshift([x, yy + w + J(0.2)]); }
  top[8][2] = 1;
  const pts = [[x0 - th * 0.35, y + th * 0.5], ...top, ...bot];
  let s = cut(pts, bark, { id: 'br' + (stub ? 's' : '') });
  if (!LOD) s += inside('br' + (stub ? 's' : ''), line(`M${f(x0 + 6)} ${f(y + th * 0.55)}l9 .5M${f(x0 + 30)} ${f(y + th * 0.35)}l12 .3M${f(x1 - 30)} ${f(y + th * 0.4)}l10 0`, shade(bark, -0.3), 0.7, 0.8));
  return s;
}
const leafPts = (x, y, L, W, a) => { const P = (u, v) => { const [X, Y] = rot(u, v, a); return [x + X, y + Y]; }; return [P(0, 0), P(L * 0.3, -W), P(L * 0.75, -W * 0.7), [...P(L, 0), 1], P(L * 0.75, W * 0.7), P(L * 0.3, W)]; };
function oakLeaf(x, y, a, L = 13) { // a lobed oak leaf
  const P = (u, v) => { const [X, Y] = rot(u * L, v * L, a); return [x + X, y + Y]; };
  const pts = [P(0, 0), P(0.15, -0.2), P(0.25, -0.14, 1), P(0.38, -0.32), P(0.5, -0.18, 1), P(0.64, -0.32), P(0.75, -0.16, 1), P(0.9, -0.22), [...P(1, 0), 1], P(0.9, 0.22), P(0.75, 0.16, 1), P(0.64, 0.32), P(0.5, 0.18, 1), P(0.38, 0.32), P(0.25, 0.14, 1), P(0.15, 0.2)];
  return cut(pts, '#8a9a4a', { sh: 0, j: 0.1 }) + line(`M${f(P(0, 0)[0])} ${f(P(0, 0)[1])}L${f(P(0.92, 0)[0])} ${f(P(0.92, 0)[1])}`, '#5f6e2e', 0.6);
}
function propSVG(kind, hcBox, R, flip) {
  const fx = (s) => (flip ? `<g transform="translate(${VB} 0) scale(-1 1)">${s}</g>` : s);
  if (kind === 'box') { const p = nestBox(hcBox, R); return { back: fx(p.back), front: fx(p.front) }; }
  if (kind === 'saguaro') { const p = saguaro(hcBox, R); return { back: fx(p.back), front: fx(p.front) }; }
  let back = '';
  if (kind === 'trunk') { // a mossy conifer trunk to roost against, a short branch stub under the feet
    back += cut([[9, 11], [13, 6, 1], [16, 10], [21, 4, 1], [25, 9], [29, 5.5, 1], [32, 12], [33, 40], [35, 80], [38, 113], [6, 113], [8, 70], [9, 30]], '#6b5545', { id: 'tk' });
    let m = '';
    for (const x of [14, 20, 27]) m += `M${x} 6C${x + 1} 30 ${x - 1} 70 ${x + 2} 114`;
    back += inside('tk', line(m, '#4e3d31', LOD ? 1.5 : 1, 0.8) + flat([[6, 52], [16, 48], [24, 54], [34, 52], [34, 64], [20, 66], [6, 62]], '#8aa04e', 0.9) + flat([[6, 96], [14, 92], [22, 98], [10, 104]], '#7f9748', 0.85));
    back += branch(26, 92, GROUND, 4.4, '#6b5545', { stub: 1 }) + cut([[3, 116], [5, 111], [12, 108.5], [24, 109], [36, 108.6], [43, 111.5], [45, 116], [22, 117]], '#7f9748', { sh: 0, j: 0.3 }) + line('M8 113l2 -3M18 112l1 -3.4M30 112.4l-1.4 -3M39 113.6l2 -2.6', '#5f7a36', 0.9);
  } else if (kind === 'oak') {
    back += branch(6, 110, GROUND, 6.4, '#6e5442') + oakLeaf(96, 102, 35, 14) + oakLeaf(20, 101, 140, 12);
  } else if (kind === 'cecropia') { // a mossy rainforest branch with a fern sprig
    back += branch(6, 110, GROUND, 6.2, '#5e4c3c') + flat([[16, 100], [24, 97.6], [36, 98.4], [34, 101], [20, 102]], '#7f9a48', 0.95) + flat([[78, 99.6], [90, 98.6], [96, 100.4], [84, 101.6]], '#7f9a48', 0.95);
    let fern = `M100 102q6 6 6 14`;
    for (let i = 0; i < 5; i++) fern += `M${f(101 + i * 1.3)} ${f(104 + i * 2.6)}l-4 1.5M${f(101.5 + i * 1.3)} ${f(104 + i * 2.6)}l3.5 -1.6`;
    back += line(fern, '#5f8a3a', 1.3);
  } else if (kind === 'gum') { // a pale eucalyptus branch with sickle-shaped gum leaves
    back += branch(6, 110, GROUND, 5.6, '#b8a68c') + cut(leafPts(96, 102, 14, 3, 62), '#8fa27a', { sh: 0, j: 0.1 }) + cut(leafPts(20, 101, 14, 2.8, 120), '#879c72', { sh: 0, j: 0.1 }) + cut(leafPts(102, 101, 13, 2.6, 32), '#97aa82', { sh: 0, j: 0.1 });
  }
  return { back: fx(back), front: '' };
}

// ───────────────────────── keepsakes (64x64, bird.js's style) ─────────────────────────
const o = (fill, st, w = 1.3) => `fill="${fill}" stroke="${st}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const ln = (st, w = 1.2) => `fill="none" stroke="${st}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const shine = (d, w = 1.6, op = 0.7) => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${op}" stroke-width="${w}" stroke-linecap="round"/>`;
const ground = (x, w) => `<ellipse cx="32" cy="58" rx="${w / 2}" ry="3" fill="#2a1f1a" opacity=".14"/>`;
// a feather lying on the diagonal, base bottom-left (the quill) to tip top-right; vane drawn by `vane`
const FEATHER = 'M15.6 55C11.6 42 20.6 20.6 46.6 10.2C50.6 13 51.4 17 49.6 21.6C46 36 34.6 49.6 19.6 56.6L19 51.6Z';
export const OWL_KEEPSAKES = {
  // a small screech-owl body feather: soft grey, a dark shaft streak with fine crossbars (the bark pattern), a downy base
  screech_tuft: (u) => {
    let bars = '';
    for (let i = 0; i < 7; i++) { const t = 0.18 + i * 0.1, x = 14 + 34 * t, y = 53 - 40 * t; bars += `M${f(x - 9)} ${f(y - 8)}q4 2 9 8t9 8`; }
    return `${ground(32, 40)}<clipPath id="${u}c"><path d="${FEATHER}"/></clipPath><path d="${FEATHER}" ${o('#9c9a94', '#5e5b56')}/>` +
      `<g clip-path="url(#${u}c)"><path d="${bars}" ${ln('#4a4642', 1.1)} opacity=".75"/><path d="M8 60L16 46L26 52L20 64Z" fill="#d8d4cc"/><path d="M10 50l6 4M14 46l5 5M8 55l5 3" ${ln('#f2efe8', 1.2)}/></g>` +
      `<path d="M10 61L47 13.6" ${ln('#2e2b28', 2.4)}/><path d="M10 61L47 13.6" ${ln('#d8d4cc', 0.7)} opacity=".6"/>` +
      `<path d="M16.4 50.6l-5 1.4M15 46.4l-4.4 -.6M17.6 54.4l-2.6 3.4" ${ln('#d8d4cc', 1.1)}/>${shine('M22 44C24 34 31 26 39 20', 1.1, 0.35)}`;
  },
  // a brown owl flight feather whose leading edge is a comb of fine stiff teeth (the silent-flight fringe), barred
  fringed_feather: (u) => {
    let comb = '';
    const P0 = [15.6, 55], P1 = [11.6, 42], P2 = [20.6, 20.6], P3 = [46.6, 10.2]; // the vane's leading edge (a cubic)
    for (let i = 0; i < 22; i++) {
      const t = 0.08 + i * 0.04, m = 1 - t, B = (k) => m * m * m * P0[k] + 3 * m * m * t * P1[k] + 3 * m * t * t * P2[k] + t * t * t * P3[k];
      const D = (k) => 3 * m * m * (P1[k] - P0[k]) + 6 * m * t * (P2[k] - P1[k]) + 3 * t * t * (P3[k] - P2[k]), L = Math.hypot(D(0), D(1)), nx = D(1) / L, ny = -D(0) / L;
      comb += `M${f(B(0) - nx * 0.4)} ${f(B(1) - ny * 0.4)}l${f(nx * 2.8 + D(0) / L * 1.1)} ${f(ny * 2.8 + D(1) / L * 1.1)}`;
    }
    let bars = '';
    for (let i = 0; i < 5; i++) { const t = 0.22 + i * 0.15, x = 14 + 34 * t, y = 53 - 40 * t; bars += `M${f(x - 10)} ${f(y - 10)}L${f(x + 10)} ${f(y + 10)}`; }
    return `${ground(32, 42)}<clipPath id="${u}c"><path d="${FEATHER}"/></clipPath>` +
      `<path d="${comb}" ${ln('#5e4026', 1.5)}/><path d="${comb}" ${ln('#c8a272', 0.7)}/>` +
      `<path d="${FEATHER}" ${o('#a57a4e', '#5e4026')}/><g clip-path="url(#${u}c)"><path d="${bars}" ${ln('#6a4828', 3.2)} opacity=".7"/><path d="M30 60L56 14L60 20L36 64Z" fill="#c8a272" opacity=".55"/></g>` +
      `<path d="M10 61L47 13.6" ${ln('#f2e6cf', 1.4)}/>${shine('M20 46C22 36 28 28 37 21', 1.1, 0.35)}`;
  },
  // a beetle's wing case (elytron): a glossy dark shell with ridged lines and a bronze sheen, left over from an elf owl's supper
  beetle_shell: (u) => {
    // one elytron: a straight inner (sutural) edge, a rounded outer edge, a shoulder at the base, rows of fine punctured
    // striae, and a bronze-green sheen on the dark chitin
    const d = 'M25 9C30 7.4 37 7.6 40.4 9.6L41 50C41 55 39.6 58 37.4 58.6C27 55 18.6 42 18.4 27C18.4 17 20.6 10.6 25 9Z';
    let st = '';
    for (const k of [0, 1, 2, 3]) st += `M${37 - k * 4.4} ${12 + k * 0.6}C${36 - k * 4.8} ${28} ${36.4 - k * 4} ${44 - k * 2} ${37.6 - k * 1.2} ${56 - k * 3}`;
    return `${ground(32, 30)}<linearGradient id="${u}g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a2a1e"/><stop offset=".45" stop-color="#4c5a32"/><stop offset=".62" stop-color="#7a6a36"/><stop offset="1" stop-color="#2a2418"/></linearGradient>` +
      `<clipPath id="${u}c"><path d="${d}"/></clipPath><path d="${d}" fill="url(#${u}g)" stroke="#15120c" stroke-width="1.4" stroke-linejoin="round"/>` +
      `<g clip-path="url(#${u}c)"><path d="${st}" ${ln('#16140e', 0.9)} stroke-dasharray="1.2 1"/><path d="M39 9V58" ${ln('#0f0d09', 2)}/></g>` +
      `${shine('M22.6 20C23.4 15 25.6 11.6 29 10.6', 1.8, 0.8)}${shine('M21.4 30C21.6 38 24 45 28 50', 1, 0.35)}${shine('M33.6 15.4C34.4 19 34.6 23 34.2 27', 1.2, 0.45)}`;
  },
  // an owl pellet: a felted grey capsule of fur, a vole's tiny lower jaw (curved orange incisor, row of cheek teeth)
  // poking out of one end and a little leg bone out of the other
  tawny_pellet: (u) => {
    const R = rngFrom('tawny_pellet');
    const pts = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 6.283, c = Math.cos(a), sn = Math.sin(a), r = 1 + (R() - 0.5) * 0.1;
      pts.push([32 + Math.sign(c) * Math.pow(Math.abs(c), 0.7) * 20 * r, 39 + Math.sign(sn) * Math.pow(Math.abs(sn), 0.8) * (9.6 - c * 1.6) * r]);
    }
    const body = pathD(pts);
    let fur = '';
    for (let i = 0; i < 30; i++) { const x = 15 + R() * 34, y = 33 + R() * 12, a = (R() - 0.5) * 0.8; fur += `M${f(x)} ${f(y)}q${f(1.6 + a)} ${f(-1 - R())} ${f(3.4)} ${f(a)}`; }
    const boneC = '#f6f0e4', boneE = '#857a6a';
    const leg = 'M21 36L8.6 29.4';
    return `${ground(32, 46)}` +
      // the leg bone, its knobbed end out of the left end
      `<path d="${leg}" ${ln(boneE, 4)}/><path d="${leg}" ${ln(boneC, 2.4)}/><circle cx="8" cy="28.2" r="2.1" fill="${boneC}" stroke="${boneE}" stroke-width=".9"/><circle cx="9.6" cy="31" r="1.8" fill="${boneC}" stroke="${boneE}" stroke-width=".9"/>` +
      // the jaw, out of the right end: a curved jawbone, the coronoid tip up at the back, an orange incisor curling forward
      `<path d="M41 43C44 39 48 37.4 50 38.6L52 36.6C53.2 36 54 37 53.4 38.2L52.6 39.8C55 40 57 41 57.6 42.6C55.6 44.8 51 46.6 46 47.4C43.4 47.6 41.6 46 41 43Z" ${o(boneC, boneE, 1)}/>` +
      `<path d="M57.4 42.4C59.6 41.2 61.2 41.8 61.4 43.6" ${ln('#7a5a2a', 2.6)}/><path d="M57.4 42.4C59.6 41.2 61.2 41.8 61.4 43.6" ${ln('#e3a24a', 1.5)}/>` +
      `<path d="M47.6 40.6v-1.4M50 40.2v-1.5M52.4 40.4v-1.4M54.6 41v-1.3" ${ln('#a89c88', 1.3)}/>` +
      `<path d="${body}" ${o('#a39b90', '#655d55', 1.4)}/><clipPath id="${u}p"><path d="${body}"/></clipPath>` +
      `<g clip-path="url(#${u}p)"><path d="M8 42Q32 51 58 41V56H8Z" fill="#7f776d" opacity=".55"/><path d="M15 34Q30 29 49 33" ${ln('#c8c0b4', 2.8)} opacity=".6"/>` +
      `<path d="M27 41.5l4 -1.2M36 44l3.4 .4" ${ln(boneC, 1.5)} opacity=".9"/><circle cx="23" cy="44" r="1.1" fill="${boneC}" opacity=".85"/></g>` +
      `<path d="${fur}" ${ln('#776f65', 0.9)}/>${shine('M20 33.4C26 31 33 30.6 39 31.4', 1.2, 0.35)}`;
  },
  // a white breast feather with fine black bars (the black-and-white owl's underparts)
  barred_feather: (u) => {
    let bars = '';
    for (let i = 0; i < 11; i++) { const t = 0.1 + i * 0.08, x = 14 + 34 * t, y = 53 - 40 * t; bars += `M${f(x - 12)} ${f(y - 9)}q5 3 12 9t12 9`; }
    return `${ground(32, 40)}<clipPath id="${u}c"><path d="${FEATHER}"/></clipPath><path d="${FEATHER}" ${o('#faf6ee', '#8a847c')}/>` +
      `<g clip-path="url(#${u}c)"><path d="${bars}" ${ln('#24201e', 1.2)}/><path d="M8 60L16 46L26 52L20 64Z" fill="#fffdf8"/></g>` +
      `<path d="M10 61L47 13.6" ${ln('#c9c3b8', 1.4)}/><path d="M16.4 50.6l-5 1.4M15 46.4l-4.4 -.6M17.6 54.4l-2.6 3.4" ${ln('#e8e2d8', 1.1)}/>`;
  },
  // a Bogong moth's forewing: a long dusty-brown triangle, veins from the base, a dark dagger streak, a pale round spot
  // and a pale kidney mark, and a soft fringe of scales along the outer edge
  bogong_wing: (u) => {
    const d = 'M8.6 41.4C14 35 29 22.4 55 12.6C56.8 20 55.8 30.4 51.6 40.2C40 44.4 22 45.4 8.6 41.4Z';
    let fringe = '';
    for (let i = 0; i <= 10; i++) { const t = i / 10, x = 55 + (51.6 - 55) * t + Math.sin(t * 3.1) * 1.6, y = 12.6 + (40.2 - 12.6) * t; fringe += `M${f(x)} ${f(y)}l${f(2.6 - t * 0.8)} ${f(0.4 + t * 0.8)}`; }
    let veins = '';
    for (const [x, y] of [[54, 19], [53.6, 26], [52.6, 33], [49, 39.6], [38, 42.4]]) veins += `M12 40.6Q${f((12 + x) / 2)} ${f((40.6 + y) / 2 + 1.4)} ${f(x)} ${f(y)}`;
    return `${ground(32, 46)}<clipPath id="${u}c"><path d="${d}"/></clipPath>` +
      `<path d="${fringe}" ${ln('#9c8466', 1.4)}/>` +
      `<path d="${d}" ${o('#806349', '#45321f', 1.3)}/>` +
      `<g clip-path="url(#${u}c)"><path d="M6 45C24 42 42 38 58 33V50H6Z" fill="#9a7d5e" opacity=".55"/><path d="${veins}" ${ln('#5c4430', 0.6)} opacity=".75"/>` +
      `<path d="M15 39.4C22 36.4 30 34 38.4 31.6C31 35.4 23 38.6 15 39.4Z" fill="#2c1f14" stroke="#2c1f14" stroke-width="1.4" stroke-linejoin="round"/>` +
      `<ellipse cx="31" cy="29" rx="2.2" ry="1.7" fill="#cdb48e" stroke="#3a2a1c" stroke-width=".7"/>` +
      `<path d="M39 25.4C41.6 22.6 46 23 46.4 25.6C46.6 28.4 42.6 29.4 40 28C41.8 27.6 42.6 26.6 42 25.6C41.2 24.8 40 25 39 25.4Z" fill="#dcc6a0" stroke="#3a2a1c" stroke-width=".7"/>` +
      `<path d="M10 40C24 30 40 21 55 13.4" ${ln('#4e3a28', 1.4)} opacity=".6"/></g>` +
      `<path d="M8.6 41.4l-3.2 1.4" ${ln('#45321f', 1.6)}/>${shine('M17 33.6C26 27 36 21.6 47 17.4', 1, 0.3)}`;
  },
};
const KEEP_OF = { eastern_screech_owl: 'screech_tuft', western_screech_owl: 'fringed_feather', elf_owl: 'beetle_shell', tawny_owl: 'tawny_pellet', black_and_white_owl: 'barred_feather', australian_boobook: 'bogong_wing' };
const keepId = (id) => { const k = BIRD_BY_ID[id] && BIRD_BY_ID[id].keepsake && BIRD_BY_ID[id].keepsake.id; return OWL_KEEPSAKES[k] ? k : KEEP_OF[id]; };
function keepBody(id) { const b = OWL_KEEPSAKES[keepId(id)]; return typeof b === 'function' ? b(CU + 'g') : b || ''; }

/**
 * A tail: narrow where it comes out from under the body, widening a little to a rounded, faintly scalloped end.
 * root/ang in the drawing frame; returns { s, T } (T maps tail coords to the frame).
 */
function tailPiece(c, pal, root, ang, len, w0, w1) {
  const T = (u, v) => { const [X, Y] = rot(u, v, ang); return [root[0] + X, root[1] + Y]; };
  const cx = len - w1 * 0.75, pts = [T(-1, -w0), T(len * 0.45, -w1 * 0.92)];
  const n = LOD ? 5 : 7;
  for (let i = 0; i <= n; i++) { // the rounded end: a half ellipse, the feather tips just showing as soft scallops
    const th = -90 + (180 * i) / n, r = 1 - (!LOD && i % 2 ? 0.05 : 0);
    pts.push([...T(cx + Math.cos(th * D2R) * w1 * 0.75 * r, Math.sin(th * D2R) * w1 * r), 0]);
  }
  pts.push(T(len * 0.45, w1 * 0.92), T(-1, w0));
  const s = cut(pts, pal.tail, { id: 'tl' }) + inside('tl', `<g transform="${tr(...T(0, 0), ang)}">${tailMarks(c, len, w1, pal)}</g>`) + rim('tl', pal.tail);
  return { s, T };
}
/** A keepsake held in the bill (or the feet), cut out with a cream outline so it reads against the owl. */
function giftSVG(id, at, scale, rotDeg, grip) {
  const fid = CU + 'gh', r = LOD ? 3.4 : 2.4;
  return `<filter id="${fid}" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB"><feMorphology in="SourceAlpha" operator="dilate" radius="${r}" result="d"/><feFlood flood-color="#fffaf0"/><feComposite in2="d" operator="in" result="h"/><feOffset in="h" dy="1.4" result="o"/><feFlood flood-color="#2a1f1a" flood-opacity=".22"/><feComposite in2="o" operator="in"/><feMerge><feMergeNode/><feMergeNode in="h"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` +
    `<g transform="translate(${f(at[0])} ${f(at[1])}) scale(${f(scale)}) rotate(${f(rotDeg)}) translate(${f(-grip[0])} ${f(-grip[1])})"><g filter="url(#${fid})">${keepBody(id).replace(/<ellipse cx="32" cy="58"[^>]*\/>/, '')}</g></g>`;
}
// where each keepsake is gripped (64x64 keepsake coords) and how it hangs from the bill (degrees)
// (standing: crosswise in the bill, sticking out forward past the face; flying: hanging from the feet)
const GRIP = { screech_tuft: [[11, 60], 60], fringed_feather: [[11, 60], 60], barred_feather: [[11, 60], 60], beetle_shell: [[30, 10], -78], tawny_pellet: [[11, 38], 4], bogong_wing: [[9, 41], 22] };
const GRIP_FEET = { screech_tuft: [[11, 60], 150], fringed_feather: [[11, 60], 150], barred_feather: [[11, 60], 150], beetle_shell: [[30, 10], 0], tawny_pellet: [[30, 31], 0], bogong_wing: [[30, 24], 0] };

// ───────────────────────── the standing owl ─────────────────────────
function standing(id, c, pose, pal, opts) {
  const P = poseSpec(pose, c);
  const { bw, bh, hw, hh, tilt } = P;
  // body rotated about the feet; head on its front top, sitting down into the shoulders
  const [bx, by] = rot(-1.5, -bh - 2.4, tilt);
  const [ox, oy] = rot(0, -bh + 0.36 * hh, tilt);
  const hx = bx + ox + P.hdx, hy = by + oy + P.hdy;
  const Cx = bx + (hx - bx) * 0.6, Cy = by + (hy - by) * 0.6;
  const ells = [{ x: bx, y: by, rx: bw, ry: bh, r: tilt }, { x: hx, y: hy, rx: hw, ry: hh, r: P.headRot }];
  if (P.puff) { const [px, py] = rot(0.5 * bw, -0.5 * bh, tilt); ells.push({ x: bx + px, y: by + py, rx: 0.62 * bw, ry: 0.42 * bh, r: tilt - 20 }); } // the breast swelling to call
  const mainPts = hull(ells, [Cx, Cy], 48, P.tufts);
  const bodyF = (s) => `<g transform="${tr(bx, by, tilt)}">${s}</g>`;
  const headF = (s) => `<g transform="${tr(hx, hy, P.headRot)}">${s}</g>`;
  let s = '';
  // tail, behind: from under the middle of the body, hanging down behind the feet to a rounded end
  {
    // it shows just below and behind the folded wing tips (the boobook's longer tail hangs well below, still centred)
    const tl = c.dim.tail, long = tl > 10, root = rot(long ? -0.08 * bw : -0.22 * bw, 0.4 * bh, tilt);
    const ang = (long ? 91 : 97) + tilt * 0.3, rootY = by + root[1], tipY = tl * 0.42 + (long ? 1.6 : 0);
    const len = (tipY - rootY) / Math.sin(ang * D2R);
    s += tailPiece(c, pal, [bx + root[0], rootY], ang, len, c.dim.tw * (long ? 0.62 : 0.5), c.dim.tw * (long ? 0.68 : 0.62)).s;
  }
  s += headF(tuftsSVG(c, P, hw, hh, pal));
  // the head and body, one piece; its markings
  const U = { x: 0.16 * bw, y: 0.16 * bh, rx: 0.92 * bw, ry: 0.98 * bh };
  let m = headF(crownMarks(c, hw, hh, pal));
  m += bodyF(cut(ellPts(U.x, U.y, U.rx, U.ry, -6, 14), pal.under, { sh: 0, j: 0.25, id: 'u' }) + inside('u', underMarks(c, bw, bh, pal)));
  // the wing, folded on the near side, its tip reaching the tail
  const wpts = WING_FOLD.map(([u, v, k]) => [u * bw, v * bh, k]);
  m += bodyF(cut(WING_FAR.map(([u, v, k]) => [u * bw, v * bh, k]), shade(pal.wing, -0.06), { id: 'wf' }) + inside('wf', c.scap === 'spots' && !LOD ? ell(0.8 * bw, -0.1 * bh, 0.9, 1.2, pal.spot) + ell(0.86 * bw, 0.18 * bh, 0.8, 1.1, pal.spot) : ''));
  m += bodyF(cut(wpts, pal.wing, { id: 'w' }) + inside('w', wingMarks(c, bw, bh, pal)) + rim('w', pal.wing));
  if (opts.morph === 'pied') m += piedPatches(id, bw, bh, hw, hh, bodyF, headF);
  s += cut(mainPts, pal.up, { id: 'b' }) + inside('b', m) + rim('b', pal.up);
  // face over the top, clipped inside the head (and the head inside the outline) so the disc never crosses the body edge
  const face = faceSVG(c, P, hw, hh, pal, P.eye);
  s += inside('b', headF(`<clipPath id="${CU}hc"><ellipse cx="0" cy="0" rx="${f(hw * 0.985)}" ry="${f(hh * 0.985)}"/></clipPath><g clip-path="url(#${CU}hc)">${face.s}</g>`));
  // feet
  s += feetSVG(c, pal, [-4.6, 4.2], pose === 'fluff');
  // the keepsake in the bill
  const toL = (x, y) => { const [X, Y] = rot(x, y, P.headRot); return [hx + X, hy + Y]; };
  const tip = toL(face.tip[0], face.tip[1]);
  if (opts.gift) { // held by one end in the bill, hanging forward and down clear of the face, cut out in cream
    const kid = keepId(id), [grip, a] = GRIP[kid] || [[32, 32], 0];
    s += giftSVG(id, [tip[0] - 1, tip[1] - 1.4], (0.5 / (c.k * BASE)) * (c.dim.hw / 16.6) * (kid === 'tawny_pellet' ? 1.2 : 1) * (c.k < 0.9 ? 1.06 : 1), a, grip);
  }
  const fcL = toL(face.Fx, face.Fy);
  return { s, tip, head: [hx, hy], hw, hh, faceC: fcL, P };
}
/** The pied morph: a few big ragged white patches, on the wing, the flank and the crown. */
function piedPatches(id, bw, bh, hw, hh, bodyF, headF) {
  const r = rngFrom(id + ':pied'), j = (a) => (r() - 0.5) * a, W = '#fbf8f0';
  const blob = (x, y, rx, ry, a) => cut(hull([{ x, y, rx, ry, r: a }, { x: x + rx * 0.5, y: y + ry * 0.4, rx: rx * 0.6, ry: ry * 0.7, r: a + 30 }], [x, y], 20).map((p) => [p[0] + j(rx * 0.25), p[1] + j(ry * 0.25)]), W, { sh: 0, j: 0.4, w: LOD ? 0.9 : 0.5 });
  return bodyF(blob(-0.5 * bw + j(3), 0.1 * bh + j(4), bw * 0.34, bh * 0.24, j(40)) + blob(0.45 * bw + j(2), 0.42 * bh + j(3), bw * 0.3, bh * 0.2, j(40))) +
    headF(blob(-0.5 * hw + j(2), -0.62 * hh, hw * 0.34, hh * 0.22, j(30)));
}

// ───────────────────────── the flying owl ─────────────────────────
// A 3/4 view: body slanting up to the right, both broad rounded wings raised (the near one spread back over the body,
// the far one up behind it), the face turned toward us, feathered feet tucked under the rounded tail.
// An owl's wing: broad and round-ended, the outer primaries separated into fingers, every flight feather barred, the
// bars running round the hand parallel to its edge; coverts over the base in the species' own pattern.
const FLIGHT_BAR = {
  bark: (p) => [shade(p.wing, 0.42), 1.5], tawny: (p) => [shade(p.mark, 0.08), 1.4], buffspots: (p) => [p.spot, 1.4],
  sooty: () => ['#6c6560', 0.8], whitespots: (p) => [shade(p.wing, 0.36), 1.4],
};
function wingGeom(c, S, Cd) {
  const W = c.wing || {}, nF = W.fingers || 5, slotK = W.slot ?? 0.2;
  const O = [0.42 * S, 0.06 * Cd], Rx = 0.58 * S, Ry = 0.6 * Cd, hwf = (W.fw || 0.072) * S;
  const fan = [];
  for (let i = 0; i < nF; i++) {
    const th = (-46 + (106 * i) / (nF - 1)) * D2R, k = i === 0 ? 0.86 : i === 1 ? 0.97 : 1;
    const T = [O[0] + Rx * Math.cos(th) * k, O[1] + Ry * Math.sin(th) * k], L = Math.hypot(T[0] - O[0], T[1] - O[1]);
    const d = [(T[0] - O[0]) / L, (T[1] - O[1]) / L], n = [d[1], -d[0]];
    fan.push({ T, L, d, n, slot: L * slotK * Math.pow(1 - i / (nF - 1), 0.8) });
  }
  const at = (F, along, side) => [F.T[0] - F.d[0] * along + F.n[0] * side, F.T[1] - F.d[1] * along + F.n[1] * side];
  const pts = [[0, -0.34 * Cd], [0.2 * S, -0.5 * Cd], [0.42 * S, -0.55 * Cd]];
  fan.forEach((F, i) => {
    if (i === 0) pts.push([0.62 * S, -0.52 * Cd], at(F, F.L * 0.3, hwf));
    pts.push(at(F, Math.max(F.slot, F.L * 0.1), hwf * 0.95), at(F, hwf * 0.3, hwf * 0.62), [...F.T, 0], at(F, hwf * 0.3, -hwf * 0.62), at(F, Math.max(F.slot * 0.6, F.L * 0.08), -hwf * 0.95));
    const G = fan[i + 1];
    if (G) { const a = at(F, F.slot, -hwf), b = at(G, F.slot, hwf); pts.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, F.slot > 0.5 ? 1 : 0]); }
  });
  // the secondaries' trailing edge: soft scallops back to the body
  const last = fan[nF - 1].T, nS = LOD ? 3 : 5, notches = [];
  for (let j = 1; j <= nS; j++) {
    const t0 = (j - 0.5) / nS, t1 = j / nS, x = (t) => last[0] - 1 + (0.04 * S - last[0] + 1) * t;
    const bul = (t) => 0.6 - 0.16 * t * t; // the trailing edge bows out, narrowing to the body
    pts.push([x(t0), bul(t0) * Cd]);
    if (j < nS) { pts.push([x(t1), (bul(t1) - 0.055) * Cd, 1]); notches.push([x(t1), (bul(t1) - 0.055) * Cd]); }
  }
  pts.push([0, 0.36 * Cd]);
  // the coverts: a second layer over the arm and the base of the hand, its lower edge a row of rounded feather ends
  const cov = [[-0.5, -0.3 * Cd], [0.2 * S, -0.47 * Cd], [0.42 * S, -0.52 * Cd], [0.58 * S, -0.48 * Cd]];
  const nC = LOD ? 4 : 6;
  for (let j = 0; j <= nC; j++) { const t = j / nC, x = 0.58 * S * (1 - t), y = (-0.36 + 0.3 * t) * Cd; cov.push([x + 0.02 * S, y + 0.08 * Cd]); if (j < nC) cov.push([x - 0.045 * S, y + 0.01 * Cd, 1]); }
  cov.push([-0.5, -0.02 * Cd]);
  return { pts, cov, fan, O, Rx, Ry, notches, hwf };
}
function openWing(c, pal, root, ang, S, Cd, near) {
  const M = ([u, v, k]) => { const [X, Y] = rot(u, -v, ang); return [root[0] + X, root[1] + Y, k]; }; // mirrored: leading edge forward
  const G = wingGeom(c, S, Cd);
  const fill = near ? pal.wing : shade(pal.wing, -0.14), flight = shade(fill, c.wingM === 'sooty' ? 0.05 : -0.1);
  const id = near ? 'wn' : 'wx', cid = near ? 'vn' : 'vx';
  const P = (x, y) => M([x, y]);
  let m = '';
  // bars across the flight feathers: arcs round the hand following its rounded edge, straight bands across the arm
  const [barC, barW0] = (FLIGHT_BAR[c.wingM] || FLIGHT_BAR.bark)(pal), barW = LOD ? barW0 * 1.35 : barW0;
  const arcs = LOD ? [0.6, 0.84] : [0.46, 0.6, 0.74, 0.88];
  let bd = '';
  for (const t of arcs) {
    const q = [];
    for (let th = -56; th <= 74; th += 8) q.push(P(G.O[0] + G.Rx * t * Math.cos(th * D2R), G.O[1] + G.Ry * t * Math.sin(th * D2R)));
    bd += pathD(q, false);
  }
  for (const t of LOD ? [0.18, 0.42] : [0.1, 0.26, 0.42]) { const a = P(0, t * Cd), b = P(G.O[0] - 0.02 * S, (t + 0.03) * Cd); bd += `M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}`; }
  m += line(bd, barC, barW, c.wingM === 'sooty' ? 0.85 : 0.9);
  if (!LOD) { // the edges between the feathers: each primary separate, the secondaries' shafts up from the notches
    let fe = '';
    G.fan.forEach((F, i) => { if (i === G.fan.length - 1) return; const H = G.fan[i + 1], a = [(F.T[0] + H.T[0]) / 2 - (F.d[0] + H.d[0]) * F.slot * 0.5, (F.T[1] + H.T[1]) / 2 - (F.d[1] + H.d[1]) * F.slot * 0.5], b = [G.O[0] + (a[0] - G.O[0]) * 0.35, G.O[1] + (a[1] - G.O[1]) * 0.35]; const A = P(...a), B = P(...b); fe += `M${f(A[0])} ${f(A[1])}L${f(B[0])} ${f(B[1])}`; });
    for (const [x, y] of G.notches) { const A = P(x, y), B = P(x + 0.02 * S, 0.1 * Cd); fe += `M${f(A[0])} ${f(A[1])}L${f(B[0])} ${f(B[1])}`; }
    m += line(fe, shade(flight, -0.32), 0.55, 0.8);
  }
  let s = cut(G.pts.map(M), flight, { id }) + inside(id, m) + rim(id, flight);
  // coverts with the species' pattern
  let cm = '';
  const spots = LOD ? [[0.18, -0.3], [0.34, -0.16], [0.5, -0.3]] : [[0.1, -0.32], [0.22, -0.18], [0.34, -0.34], [0.44, -0.18], [0.56, -0.3], [0.3, -0.02], [0.14, 0.0], [0.5, -0.06]];
  for (const [u, v] of spots) {
    const [x, y] = P(u * S, v * Cd);
    if (c.wingM === 'bark' || c.wingM === 'tawny') cm += streak(x, y - 1.6, 3.4, LOD ? 1 : 0.65, pal.mark, 0.6);
    else if (c.wingM === 'buffspots' || c.wingM === 'whitespots') cm += ell(x, y, LOD ? 1.3 : 1, LOD ? 1 : 0.75, pal.spot);
  }
  if (c.wingM === 'sooty') { let sc = ''; for (const [u, v] of spots) { const [x, y] = P(u * S, v * Cd); sc += `M${f(x - 2.2)} ${f(y)}q2.2 2 4.4 0`; } cm += line(sc, '#5a5350', LOD ? 1 : 0.6, 0.9); }
  if (near && (c.scap === 'spots' || c.scap === 'line')) for (const [u, v] of [[0.04, -0.3], [0.12, -0.36], [0.2, -0.4]].slice(0, LOD ? 2 : 3)) { const [x, y] = P(u * S, v * Cd); cm += ell(x, y, 1.4, 1, pal.spot, ang); }
  s += cut(G.cov.map(M), fill, { id: cid, sh: near ? 1 : 0 }) + inside(cid, cm) + rim(cid, fill);
  return { s, ext: G.pts.map(M) };
}
function flying(id, c, pal, opts) {
  const d = c.dim, bw = d.bw * 0.92, bh = d.bh * 1.02, hw = d.hw, hh = d.hh, tilt = 56;
  const P = { yaw: 0.12, eye: 'open', bill: 'shut', tuft: (c.tuftPose && c.tuftPose.fly) ?? 0.2, headRot: -4 };
  const bx = 0, by = 0;
  const [ox, oy] = rot(0, -bh + 0.42 * hh, tilt);
  const hx = bx + ox + 2, hy = by + oy - 3;
  const W = c.wing || {}, span = (40 + bw * 1.1) * (W.span || 1), chord = span * 0.42 * (W.chord || 1);
  let s = '', feet = null;
  const ext = [];
  // far wing, raised up behind the body
  const far = openWing(c, pal, [bx + 6, by - 10], -112, span * 0.86, chord * 0.92, false);
  s += far.s; ext.push(...far.ext);
  // tail: fanned a little, faired into the body under the rump, with a rounded end
  {
    const a = 180 + tilt - 90 + 4, [rx0, ry0] = rot(0, bh * 0.5, tilt), len = d.tail + bh * 0.42 + 2;
    const tp = tailPiece(c, pal, [bx + rx0, by + ry0], a, len, d.tw * 0.78, d.tw * 0.86);
    s += tp.s;
    ext.push(tp.T(len, 0), tp.T(len * 0.8, d.tw * 0.8), tp.T(len * 0.8, -d.tw * 0.8));
    // feathered feet tucked up under the tail
    const [fx, fy] = tp.T(len * 0.22, d.tw * 0.55 + 1.5);
    s += cut(ellPts(fx, fy, 3.6, 2.6, a, 10), pal.leg, { sh: 0 }) + line(`M${f(fx + 1.5)} ${f(fy + 1.8)}l-1.2 1.5M${f(fx - 0.5)} ${f(fy + 2.2)}l-1.2 1.4`, '#231c18', LOD ? 1.3 : 0.9);
    if (opts.gift) feet = [fx, fy + 2];
  }
  s += `<g transform="${tr(hx, hy, P.headRot)}">${tuftsSVG(c, P, hw, hh, pal)}</g>`;
  const ells = [{ x: bx, y: by, rx: bw, ry: bh, r: tilt }, { x: hx, y: hy, rx: hw, ry: hh, r: P.headRot }];
  const mainPts = hull(ells, [bx + (hx - bx) * 0.55, by + (hy - by) * 0.55], 42);
  const bodyF = (q) => `<g transform="${tr(bx, by, tilt)}">${q}</g>`;
  let m = `<g transform="${tr(hx, hy, P.headRot)}">${crownMarks(c, hw, hh, pal)}</g>`;
  m += bodyF(cut(ellPts(0.35 * bw, 0.1 * bh, 0.8 * bw, 1.0 * bh, 0, 14), pal.under, { sh: 0, id: 'u' }) + inside('u', underMarks(c, bw, bh, pal)));
  if (opts.morph === 'pied') m += piedPatches(id, bw, bh, hw, hh, bodyF, (q) => `<g transform="${tr(hx, hy, P.headRot)}">${q}</g>`);
  s += cut(mainPts, pal.up, { id: 'b' }) + inside('b', m) + rim('b', pal.up);
  const face = faceSVG(c, P, hw, hh, pal, 'open');
  s += inside('b', `<g transform="${tr(hx, hy, P.headRot)}">${face.s}</g>`);
  // near wing, spread up and back over the body
  const near = openWing(c, pal, [bx - 2, by - 5], -166, span, chord, true);
  s += near.s; ext.push(...near.ext, ...mainPts);
  if (feet) { const [grip, a] = GRIP_FEET[keepId(id)] || [[32, 20], 0]; s += giftSVG(id, feet, 0.42, a, grip); } // carried in the feet
  const toL = (x, y) => { const [X, Y] = rot(x, y, P.headRot); return [hx + X, hy + Y]; };
  return { s, ext, head: [hx, hy], tip: toL(face.tip[0], face.tip[1]), hw, hh };
}

// ───────────────────────── public API ─────────────────────────
const WARNED = new Set();
function placeholder(id, size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VB} ${VB}" width="${size}" height="${size}" class="bird-art bird-art--unknown" data-bird="${String(id).replace(/[^\w-]/g, '')}" data-unknown="1" role="img" aria-label="Unknown bird"><path d="M40 92C26 80 30 44 60 40C90 44 94 80 80 92Z" fill="#efe6d2" stroke="#8a7f72" stroke-width="2" stroke-dasharray="5 4"/><path d="M52 58C52 48 68 48 68 58C68 65 60 64 60 72M60 79v.5" fill="none" stroke="#c8553d" stroke-width="4.500" stroke-linecap="round"/></svg>`;
}
/** The owl in a 120x120 box facing right, feet at (56, 100). Same options and output contract as birdSVG. */
export function owlSVG(id, { pose = 'perch', size = 96, flip = false, gift = false, variant, props, morph, edge: rimOn, strict = false } = {}) {
  const c0 = OWLS[id];
  if (!c0) { if (strict) throw new Error(`[owl art] unknown owl id "${id}"`); return placeholder(id, size); }
  if (!POSES.includes(pose)) { if (strict) throw new Error(`[bird art] unknown pose "${pose}"`); if (!WARNED.has(pose)) { WARNED.add(pose); if (typeof console !== 'undefined') console.error(`[owl art] unknown pose "${pose}"`); } pose = 'perch'; }
  if (morph && !MORPHS.includes(morph)) { if (strict && !['yellow', 'blue'].includes(morph)) throw new Error(`[bird art] unknown morph "${morph}"`); morph = undefined; }
  const vn = variant && OWL_VARIANTS[id] && OWL_VARIANTS[id][variant] ? variant : '';
  const uid = 'po' + (++UID).toString(36);
  const px = Number(size) || 96;
  const name = (BIRD_BY_ID[id] && BIRD_BY_ID[id].name) || c0.name;
  LOD = px <= 56 ? 1 : 0;
  CU = uid + '_'; PN = 0;
  RND = rngFrom(id + ':' + pose);
  let pal = { ...c0.pal, ...(vn ? VARIANT_PAL[id][vn] : {}) };
  const c = { ...c0, bill: c0.bill };
  if (morph === 'leucistic') { const o2 = {}; for (const [k, v] of Object.entries(pal)) o2[k] = KEEP_COLOUR.has(k) ? v : leuc(v); o2.rim = c0.face === 'black' ? '#f8f3e8' : leuc(shade(pal.rim, 0.25)); pal = o2; }
  const noProps = props === false || !!gift;
  let inner = '';
  try {
    const sx = flip ? -1 : 1;
    const flipT = (s) => (flip ? `<g transform="translate(${VB} 0) scale(-1 1)">${s}</g>` : s);
    let headB, tipB, R;
    if (pose === 'fly') {
      const F = flying(id, c, pal, { gift, morph });
      const xs = F.ext.map((p) => p[0]), ys = F.ext.map((p) => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const s = Math.min(BASE * c.k * 1.08, 110 / (x1 - x0), 104 / (y1 - y0));
      const tx = 60 - s * (x0 + x1) / 2, ty = 57 - s * (y0 + y1) / 2;
      inner = flipT(`<g transform="translate(${f(tx)} ${f(ty)}) scale(${f(s)})">${F.s}</g>`);
      const toB = ([x, y]) => [flip ? VB - (tx + s * x) : tx + s * x, ty + s * y];
      headB = toB(F.head); tipB = toB(F.tip); R = F.hw * s;
    } else {
      const S = BASE * c.k;
      const B = standing(id, c, pose, pal, { gift, morph });
      const toB = ([x, y]) => [flip ? VB - (FEET_X + S * x) : FEET_X + S * x, GROUND + S * y];
      const toBn = ([x, y]) => [FEET_X + S * x, GROUND + S * y]; // unflipped (props are flipped with the owl)
      let back = '', front = '';
      if (!noProps && pose === c.best) {
        const pr = propSVG(c.prop, toBn(B.faceC), B.hw * S * (c.prop === 'saguaro' ? 0.92 : 1.02), flip);
        back = pr.back; front = pr.front;
      }
      inner = back + flipT(`<g transform="translate(${FEET_X} ${GROUND}) scale(${f(S)})">${B.s}</g>`) + front;
      headB = toB(B.head); tipB = toB(B.tip); R = B.hw * S;
    }
    // call marks and Zs (never mirrored)
    if (pose === 'sing') { const nx = Math.max(sx > 0 ? 10 : 30, Math.min(sx > 0 ? 90 : 110, headB[0] + sx * (R * 0.92 + 3))); inner += callSVG(c.call, nx, Math.max(22, tipB[1] - 3), sx); }
    if (pose === 'sleep') {
      const nx = Math.max(12, Math.min(104, headB[0] + sx * R * 0.85)), ny = Math.max(20, headB[1] - R * 1.0 - (c.tuft ? 11 : 0));
      inner += ZED(nx - 2, ny - 4, 1) + ZED(Math.max(8, Math.min(108, nx + sx * 7)), ny - 14, 0.75);
    }
  } finally { LOD = 0; }
  if (rimOn ?? px <= 64) {
    const r = Math.max(2.2, Math.min(5, (VB / px) * 1.5));
    inner = `<filter id="${uid}E" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feMorphology in="SourceAlpha" operator="dilate" radius="${f(r)}" result="d"/><feFlood flood-color="#fffaf0"/><feComposite in2="d" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter><g filter="url(#${uid}E)">${inner}</g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VB} ${VB}" width="${size}" height="${size}" class="bird-art bird-art--${pose}" data-bird="${id}" data-pose="${pose}"${vn ? ` data-variant="${vn}"` : ''}${morph ? ` data-morph="${morph}"` : ''} role="img" aria-label="${name}${vn ? ` (${OWL_VARIANTS[id][vn].label})` : ''}${morph ? ` (${morph})` : ''}">${inner}</svg>`;
}
/** Feet anchor as fractions of the svg box. */
export function owlAnchor(id, { flip = false } = {}) { const x = FEET_X / VB; return { x: flip ? 1 - x : x, y: GROUND / VB }; }
/** The pose that shows this owl at its most itself (with props on, it is drawn on its own perch, box or cactus). */
export function owlSignaturePose(id) { return (OWLS[id] && OWLS[id].best) || 'perch'; }

/** The owls that will roost in the porch owl box (the Black-and-white Owl roosts in forest trees, not boxes). */
export const OWL_BOX_OWLS = ['eastern_screech_owl', 'western_screech_owl', 'elf_owl', 'tawny_owl', 'australian_boobook'];
/**
 * An owl's face filling a round doorway (the owl box's door, a tree hole): the head and face, ear tufts up, cut to the
 * door circle so the crown and tufts tuck behind its edge. Returns bare SVG markup (no <svg>) drawn in the caller's
 * coordinates: door centre (cx, cy), radius r. pose 'sleep' = eyes shut (a screech-owl's slits), dozing by day;
 * 'perch' = awake, looking out. px is the door's diameter on screen (bolder, simpler marks when small).
 */
const DOOR_K = { eastern_screech_owl: 1, western_screech_owl: 1.02, elf_owl: 0.72, tawny_owl: 1.22, australian_boobook: 0.98, black_and_white_owl: 1.18 }; // head size against a screech-owl's
export function owlDoorwaySVG(id, { pose = 'sleep', variant, r = 12, cx = 0, cy = 0, px = 24 } = {}) {
  const c = OWLS[id];
  if (!c) return '';
  const vn = variant && OWL_VARIANTS[id] && OWL_VARIANTS[id][variant] ? variant : '';
  const pal = { ...c.pal, ...(vn ? VARIANT_PAL[id][vn] : {}) };
  const uid = 'pd' + (++UID).toString(36), prevLOD = LOD;
  CU = uid + '_'; PN = 0; RND = rngFrom(id + ':door:' + pose);
  LOD = px <= 40 ? 1 : 0;
  try {
    const sleep = pose === 'sleep';
    const P = { yaw: 0, eye: sleep ? (c.tuft ? 'slit' : 'closed') : 'open', bill: 'shut', headRot: sleep ? 3 : 0, tuft: sleep && c.tuft ? 0.9 : 0.5 };
    // the face is drawn at the bird's own size against the door: an elf owl's face sits small in it, a tawny's fills it
    const hw = c.dim.hw, hh = c.dim.hh, sc = (r * 0.98 * (DOOR_K[id] || 1)) / hw;
    const hy = Math.max(0, r / sc - hh * 1.04); // a small owl sits low in the door, its chin on the sill
    let body = `<ellipse cx="0" cy="${f(hy + hh * 1.3)}" rx="${f(hw * 1.15)}" ry="${f(hh * 0.9)}" fill="${pal.under}"/>`; // its breast below the face
    body += `<g transform="translate(0 ${f(hy)}) rotate(${f(P.headRot)})">${tuftsSVG(c, P, hw, hh, pal)}</g>`;
    const hid = 'h';
    let m = `<g transform="translate(0 ${f(hy)}) rotate(${f(P.headRot)})">${crownMarks(c, hw, hh, pal)}</g>`;
    body += cut(ellPts(0, hy, hw, hh, P.headRot, 18), pal.up, { id: hid, sh: 0 }) + inside(hid, m);
    const face = faceSVG(c, P, hw, hh, pal, P.eye);
    body += inside(hid, `<g transform="translate(0 ${f(hy)}) rotate(${f(P.headRot)})">${face.s}</g>`) + rim(hid, pal.up);
    const clip = `<clipPath id="${uid}dc"><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}"/></clipPath>`;
    return `${clip}<g clip-path="url(#${uid}dc)"><g transform="translate(${f(cx)} ${f(cy)}) scale(${f(sc)})">${body}</g></g>`;
  } finally { LOD = prevLOD; }
}
