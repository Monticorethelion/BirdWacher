// Porchlight Birds — bird illustrations and keepsake art.
// Cut-paper / die-cut sticker style: every bird is a stack of flat "paper" shapes with slightly
// wobbly hand-cut edges and a thin shadow between layers. A parametric builder (body, head, bill,
// tail, wing, legs, crest, marking layers) is driven by one config per species.
//
//   birdSVG(speciesId, { pose = 'perch', size = 96, flip = false }) -> SVG string
//   keepsakeSVG(keepsakeId, { size = 64 })                          -> SVG string
//   signaturePose(speciesId)                                        -> the pose where that species does its own thing
//   birdSVG(id, { props: false }) leaves out the bird's own branch, wire or snag (and hanging poses) so it sits on the porch.
//   birdSVG(id, { gift: true }) draws the bird carrying its keepsake. Unknown ids warn and return a dashed "?" placeholder.
//   birdSVG(id, { hat }) puts a tiny holiday hat on its head (visitors on the porch and in their photos): 'santa' | 'party' |
//     'flower_crown' | 'rainbow_bow' | 'top_hat' | 'birder_hat' | 'witch_hat' (see HAT_ART; an unknown id draws no hat).
//
// On top of the shared six-pose rig every species has a signature layer (see SIG): woodpeckers cling to a snag and
// hammer, hummingbirds hover on blurred wings, some birds hang upside down, others stride, hop, fan a tail or crest,
// carry something, and each has its own resting expression and its own call marks when it sings.
//
// All birds are drawn in a 120x120 box facing right, feet resting at (BIRD_FEET.x, BIRD_FEET.y)
// (fractions of the box) in every standing pose, so poses can be swapped in place.
// SVGs are self-contained (ids are unique per call) with a transparent background.
// Add the `.sticker` class from base.css around/on the svg for the white die-cut border.

import { BIRD_BY_ID } from '../data/birds.js';
import { isOwl, owlSVG, owlAnchor, owlSignaturePose, OWL_KEEPSAKES, OWL_VARIANTS } from './owl.js'; // owls are drawn by their own module (js/art/owl.js)

export const BIRD_POSES = ['perch', 'peck', 'sing', 'fluff', 'fly', 'sleep'];

const VB = 120;
const GROUND = 100;
const FEET_X = 56;
const BASE_SCALE = 1.18; // birds are modelled small, then scaled up about their feet to fill the box
/** Where the feet rest, as fractions of the svg box (before `flip`; mirrored x is 1 - x). */
export const BIRD_FEET = { x: FEET_X / VB, y: GROUND / VB };

const INK = '#3b2f2a';
const K = '#2d2826'; // black paper
const W = '#fbf6ea'; // white paper
const D2R = Math.PI / 180;
let UID = 0;
let RND = Math.random;
let SH = 1; // -1 while drawing a vertically flipped (hanging) bird so paper shadows still fall downward
let LOD = 0; // 1 for small sprites (<= 56px): no paper shadows between layers, bolder and lighter cut edges
let CUID = 'pb', PN = 0; // id prefix + counter for shapes that are defined once and re-used (shadow, fill, clip, outline)
let NOPROPS = false;
let BATHIN = null; // what the bird is sitting in on the porch: 'water' (a bird bath) | 'dust' (a dust bath) | null (see birdSVG's `bath`)
let LVL = 0; // while drawing body marks: how far (deg) this pose tips the body from its resting tilt (see a mark's lvl)

// ───────────────────────── small helpers ─────────────────────────
const f = (n) => String(Math.round(n * 10) / 10);
function rngFrom(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const J = (amt) => (RND() - 0.5) * 2 * amt;
function hex2rgb(h) {
  h = h.replace('#', '');
  if (h.length === 3) h = [...h].map((x) => x + x).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function shade(h, a) {
  const rgb = hex2rgb(h);
  const t = a < 0 ? [42, 31, 26] : [255, 252, 244];
  const k = Math.abs(a);
  return '#' + rgb.map((v, i) => Math.round(v + (t[i] - v) * k).toString(16).padStart(2, '0')).join('');
}
function lum(h) { const [r, g, b] = hex2rgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
const edge = (fill) => (lum(fill) < 0.27 ? shade(fill, LOD ? 0.42 : 0.22) : shade(fill, LOD ? -0.4 : -0.3));
function rot(x, y, deg) { const a = deg * D2R, c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; }

// Smooth closed/open path through points. A point [x, y, 1] is a sharp (scissor-cut) corner.
function pathD(pts, closed = true) {
  const n = pts.length;
  const g = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
    const c1 = p1[2] ? p1 : [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = p2[2] ? p2 : [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + (closed ? 'Z' : '');
}
const wob = (pts, a = 0.4) => pts.map((p) => [p[0] + J(a), p[1] + J(a), p[2]]);

// A "space" maps normalised part coordinates into drawing units.
function mkSpace(ox, oy, ux, uy, r = 0) {
  return { ox, oy, ux, uy, r, map(x, y) { const [X, Y] = rot(x * ux, y * uy, r); return [ox + X, oy + Y]; } };
}
const mapPts = (sp, pts) => pts.map(([x, y, k]) => { const p = sp.map(x, y); return [p[0], p[1], k]; });

function blobPts(cx, cy, rx, ry, r = 0, n = 10, jit = 0.035) {
  const pts = [];
  const off = RND() * 6.28;
  for (let i = 0; i < n; i++) {
    const a = off + (i / n) * Math.PI * 2;
    const k = 1 + J(jit);
    const [x, y] = rot(Math.cos(a) * rx * k, Math.sin(a) * ry * k, r);
    pts.push([cx + x, cy + y]);
  }
  return pts;
}

// One marking: [colour, cx, cy, rx, ry, rot] (ellipse) or {c, p:[[x,y,corner?]...]} (cut shape).
function markSVG(sp, m) {
  if (!Array.isArray(m)) {
    let pts = mapPts(sp, m.p);
    if (m.lvl && LVL) { // lvl [px, py, k]: a body mark turned back by k of the pose's extra tilt about (px, py), so a band across the breast stays near level when the bird bows (default: turns with the body)
      const [qx, qy] = sp.map(m.lvl[0], m.lvl[1]), a = LVL * m.lvl[2];
      pts = pts.map(([x, y, k]) => { const [X, Y] = rot(x - qx, y - qy, a); return [qx + X, qy + Y, k]; });
    }
    return `<path d="${pathD(wob(pts, 0.25))}" fill="${m.c}"${m.o ? ` opacity="${m.o}"` : ''}/>`; // o: a see-through wash (default solid)
  }
  const [c, cx, cy, rx, ry, r = 0] = m;
  const [X, Y] = sp.map(cx, cy);
  const RX = Math.abs(rx * sp.ux), RY = Math.abs(ry * sp.uy);
  const sgn = (sp.ux < 0 ? -1 : 1) * (sp.uy < 0 ? -1 : 1);
  const ang = sp.r + r * sgn;
  if (Math.max(RX, RY) < 3.2) {
    return `<ellipse cx="${f(X)}" cy="${f(Y)}" rx="${f(RX)}" ry="${f(RY)}"${ang ? ` transform="rotate(${f(ang)} ${f(X)} ${f(Y)})"` : ''} fill="${c}"/>`;
  }
  return `<path d="${pathD(blobPts(X, Y, RX, RY, ang, 9, 0.04))}" fill="${c}"/>`;
}
function marksSVG(sp, list, clipId) {
  if (!list || !list.length) return '';
  return `<clipPath id="${clipId}"><use href="#${clipId}s"/></clipPath><g clip-path="url(#${clipId})">${list.map((m) => markSVG(sp, m)).join('')}</g>`;
}
const SHADOW = '#2a1f1a';
// One cut-paper piece. With a shadow or an `id` the outline is written once in <defs> and re-used
// (shadow, fill, clip for its markings, top outline) so each shape costs one path string, not four.
function piece(d, fill, { shadow = 0, groupRot = 0, sw = LOD ? 1.3 : 0.8, id = '' } = {}) {
  const st = `fill="${fill}" stroke="${edge(fill)}" stroke-width="${sw}" stroke-linejoin="round"`;
  const sh = shadow && !LOD;
  if (!sh && !id) return `<path d="${d}" ${st}/>`;
  const pid = id ? id + 's' : CUID + 'q' + (PN++).toString(36);
  let s = `<defs><path id="${pid}" d="${d}"/></defs>`;
  if (sh) {
    const [sx, sy] = rot(0.5, 1.3 * SH, -groupRot);
    s += `<use href="#${pid}" fill="${SHADOW}" opacity=".2" transform="translate(${f(sx)} ${f(sy)})"/>`;
  }
  return `${s}<use href="#${pid}" ${st}/>`;
}
const outline = (id) => (LOD ? '' : `<use href="#${id}s" fill="none" stroke="${SHADOW}" stroke-opacity=".3" stroke-width=".8" stroke-linejoin="round"/>`);

// ───────────────────────── marking shorthands (used by species configs) ─────────────────────────
// Head space: unit = head radius, +x toward the bill, +y down. Eye sits near (0.38, -0.12).
const cap = (c, k = -0.25, r = 0) => [c, 0, -1.25, 1.45, 1.25 + k, r]; // everything above y≈k
const bibM = (c, s = 1) => [c, 0.72, 0.78, 0.52 * s, 0.5 * s];
// Body space: unit = body radii, +x toward the head, -y is the back, +y the belly.
const under = (c, k = 1) => [c, 0.42, 0.78, 1.05, 0.8 * k, -18];
const spots = (c, cx, cy, rx, ry, n, sx, sy = sx, r = 0) => Array.from({ length: n }, (_, i) => {
  const rr = Math.sqrt((i + 0.5) / n), a = i * 2.39996 + 0.5;
  return [c, cx + Math.cos(a) * rr * rx, cy + Math.sin(a) * rr * ry, sx, sy, r];
});
// a crescent hugging the head's rim between angles a0 and a1 (deg; 0 = toward the bill, 90 = straight down), r0 deep at its middle, tapering to the rim at both ends
const rimCrescent = (c, a0, a1, r0, n = 8) => {
  const o = [], inn = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = (a0 + (a1 - a0) * u) * D2R, r = 1 - (1 - r0) * Math.pow(Math.sin(Math.PI * u), 0.7);
    o.push([Math.cos(a) * 1.3, Math.sin(a) * 1.3, i === 0 || i === n ? 1 : 0]);
    inn.unshift([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return { c, p: [...o, ...inn] };
};
// Scaly plumage: staggered little crescents (each a feather's dark edge, bulging toward +y) filling the ellipse (cx, cy, rx, ry)
// at spacing s; they are boldest and densest at the anchor (ax, ay) and thin out and drop away by `fade` from it, so a
// scaled throat grades into a clean pale breast.
const scales = (c, cx, cy, rx, ry, s, ax, ay, fade) => {
  const out = [];
  for (let j = 0, y = cy - ry; y <= cy + ry; j++, y += s * 0.72) {
    for (let x = cx - rx + (j % 2) * s * 0.5; x <= cx + rx; x += s) {
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 > 1) continue;
      const d = Math.hypot(x - ax, y - ay) / fade, h0 = ((Math.sin(x * 91.7 + y * 47.3) + 1) * 0.5); // h0: a fixed pseudo-random 0..1 per scale
      if (d > 1 || h0 < d * d * 0.85) continue;
      const w = s * 0.5, h = s * 0.42, t = 0.72 - 0.42 * d, hi = h * (1 - t);
      out.push({ c, p: [[x - w, y, 1], [x - w * 0.62, y + h * 0.8], [x, y + h], [x + w * 0.62, y + h * 0.8], [x + w, y, 1], [x + w * 0.55, y + hi * 0.8], [x, y + hi], [x - w * 0.55, y + hi * 0.8]] });
    }
  }
  return out;
};
const bars = (c, x0, x1, n, y, h, w, r = 0) => Array.from({ length: n }, (_, i) => [c, x0 + (x1 - x0) * (n === 1 ? 0 : i / (n - 1)), y, w, h, r]);
// arrowhead spots (a thrush's breast): [x, y, size] each, a teardrop with its point up toward the throat; k scales them all
const arrows = (c, list, k = 1) => list.map(([x, y, q]) => { q *= k; return { c, p: [[x + q * 0.55, y - q * 1.05, 1], [x + q * 0.75, y + q * 0.2], [x + q * 0.1, y + q * 0.85], [x - q * 0.6, y + q * 0.35]] }; });
// short dashes of one length and width at the given points (a streaked crown)
const streaks = (c, list, len, w, r = 0) => list.map(([x, y]) => [c, x, y, len, w, r]);
// A colour washed over the front of the head whose back and lower edge breaks into little feather points (head space),
// so a red face fades into the nape instead of stopping on a hard line; `o` pushes the edge back (an under-layer).
const wash = (o = 0, tooth = 0.08) => {
  const pts = [[1.4, -1.4]];
  for (let i = 0; i <= 8; i++) {
    const a = (258 - i * 16.5) * D2R, r = 0.92 + o - (i % 2) * tooth;
    pts.push([0.42 + Math.cos(a) * r, 0.06 + Math.sin(a) * r * 1.02, tooth && !(i % 2) ? 1 : 0]);
  }
  return [...pts, [1.4, 1.1]];
};

// ───────────────────────── species configs ─────────────────────────
const DEF = {
  bw: 24, bh: 19.5, hr: 16, tilt: 24, leg: 9, legC: '#6b5a50', legW: 1.6, hx: 0.72, hy: 0.62,
  body: '#9a9a9a', marks: [], hm: [],
};
const TAIL_DEF = { len: 21, w0: 5.2, w1: 4.8, end: 'notch', droop: 8 };
const BILL_DEF = { L: 0.45, D: 0.3, c: K };

const WOODPECKER = { bw: 26, bh: 17, hr: 14.5, tilt: 60, leg: 5, hx: 1.0, hy: 0.3, legC: '#6a6a6a' };
const HUMMER = { bw: 16.5, bh: 13, hr: 12.2, tilt: 48, leg: 3.5, legC: '#3a3432', legW: 1.1, hx: 0.9, hy: 0.45, fit: [1.18, 0], flyFit: 1.05 };
// the spinifex pigeon's breast band edge (body space): level across the front of the breast, curving down under the wing, d below the grey
// one of the spinifex pigeon's fine wing bars (folded-wing space): a short thin black crescent at (x, y), h tall, bowed back
const SPX_BAR = (x, y, h) => ({ c: '#2a1f1a', p: [[x, y - h, 1], [x + 0.035, y - h * 0.5], [x + 0.045, y], [x + 0.035, y + h * 0.5], [x, y + h, 1], [x + 0.008, y + h * 0.5], [x + 0.014, y], [x + 0.008, y - h * 0.5]] });
// a wing bar as a strap (folded-wing space): an even band w wide across the folded wing from (x0, y0) to (x1, y1), bowed back toward the tip by bow, its ends blunt; start it past the wing's top edge so the
// wing's own outline cuts it off square, so it crosses the coverts like a thin strap and not a tapering comma
const STRAP = (c, x0, y0, x1, y1, w = 0.055, bow = 0.03) => {
  const fr = [], bk = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8, x = x0 + (x1 - x0) * u + bow * Math.sin(Math.PI * u), y = y0 + (y1 - y0) * u, h = w * 0.5 * (u > 0.85 ? 0.55 + 0.45 * Math.cos((u - 0.85) / 0.15 * 1.2) : 1);
    fr.push([x - h, y, i === 0 ? 1 : 0]);
    bk.unshift([x + h, y, i === 0 ? 1 : 0]);
  }
  return { c, p: [...fr, ...bk] };
};
// a Zonotrichia sparrow's folded wing (folded-wing space): rusty lesser coverts, two thin white bars, dark-centred tertials edged rusty, dusky primaries with a buff edge
const SPARROW_WING = (cov, dk, rust) => [[cov, 0.12, -0.3, 0.3, 0.5], // rusty lesser coverts at the front
  { c: '#4e3626', p: [[0.33, -1.0, 1], [0.44, -1.0, 1], [0.47, 0.4], [0.36, 0.34]] }, // the dark-centred greater coverts between the bars
  STRAP(W, 0.3, -1.0, 0.31, 0.24, 0.06, 0.03), STRAP('#f4efe4', 0.47, -1.0, 0.47, 0.44, 0.06, 0.035), // two thin white bars straight across the coverts
  ...[[0.6, -0.5], [0.66, -0.3], [0.74, -0.1]].flatMap(([x, y]) => [[rust, x, y + 0.03, 0.22, 0.12, 3], [dk, x + 0.01, y - 0.01, 0.18, 0.07, 3]]), // the tertials, dark-centred and edged rusty, lying along the wing
  ['#4a3626', 0.82, 0.32, 0.26, 0.12, 8], ['#c9a27a', 0.7, 0.5, 0.24, 0.035, 8]];
// lengthwise streaks (body space): each [x, y, angle] a thin lens len long, w wide, pointed at both ends and a little fuller toward its lower end; angle (deg) 90 runs straight down the body,
// so a breast streak can follow the curve of the breast (about 105 down the front, flattening toward 150 along the belly)
// a wing bar of covert tips (coal tit): a row of n joined rounded white tips from (x0, y0) to (x1, y1) in wing space, each tip d deep toward the wing tip, the row bowed by bow
const TIPBAR = (c, x0, y0, x1, y1, n, d, bow = 0) => {
  const L = Math.hypot(x1 - x0, y1 - y0), nx = (y1 - y0) / L, ny = -(x1 - x0) / L, P = (u, v, k) => { const b = bow * Math.sin(Math.PI * u) + v; return [x0 + (x1 - x0) * u + nx * b, y0 + (y1 - y0) * u + ny * b, k]; };
  const p = [P(0, 0, 1), P(0.5, -d * 0.1), P(1, 0, 1)];
  for (let i = n; i > 0; i--) { p.push(P(i / n, d * 0.72, 1), P((i - 0.25) / n, d * 0.95), P((i - 0.5) / n, d), P((i - 0.75) / n, d * 0.95)); }
  p.push(P(0, d * 0.72, 1));
  return { c, p };
};
// a zebra-barred back (body space): a bar at each x, its centre line bowed by bow about yc so the bars follow the curve of the body, w wide, from y0 down to y1 (a number, or a function of x for a lower edge that slopes)
const ZEBRA = (c, xs, w, y0, y1, bow = 0.1, yc = -0.4) => xs.map((x0) => {
  const yb = typeof y1 === 'function' ? y1(x0) : y1, fr = [], bk = [];
  for (let i = 0; i <= 6; i++) {
    const u = i / 6, y = y0 + (yb - y0) * u, x = x0 + bow * ((y - yc) * (y - yc) - 0.25), h = w * 0.5 * (u > 0.8 ? 1 - (u - 0.8) * 2.2 : 1);
    fr.push([x - h, y, i === 6 ? 1 : 0]); bk.unshift([x + h, y]);
  }
  return { c, p: [...fr, ...bk] };
});
const HOF_ZEB = (y1) => ZEBRA(K, Array.from({ length: 17 }, (_, i) => -0.6 + i * 0.086), 0.046, -1.3, y1, 0.2, -0.5); // Hoffmann's woodpecker's back and folded wing barred in one even field (body space)
// a band of even width w along a polyline (any space), its ends rounded off; taper: the far end thinned to a point
const RIBBON = (c, pts, w, taper = 0, lead = 0) => { // taper: how far along the line (0 to 1) it starts thinning toward a point at the far end (default 0: no taper, both ends rounded); lead: how far along the line it takes to swell from a fine start to full width (default 0: full width from the start)
  const L = [], Rr = [], n = pts.length;
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, u = i / (n - 1);
    const h = (w / 2) * (taper && u > taper ? 1 - ((u - taper) / (1 - taper)) * 0.85 : lead && u < lead ? 0.35 + 0.65 * (u / lead) : i === 0 || i === n - 1 ? 0.8 : 1);
    L.push([p[0] - (dy / d) * h, p[1] + (dx / d) * h]); Rr.unshift([p[0] + (dy / d) * h, p[1] - (dx / d) * h]);
  });
  return { c, p: [...L, ...Rr] };
};
const SALT_MALAR = [[0.91, 0.39], [0.76, 0.51], [0.62, 0.64], [0.52, 0.8], [0.45, 0.98], [0.42, 1.16], [0.4, 1.36], [0.39, 1.56]]; // the buff-throated saltator's black stripe down the side of the throat (head space), from the base of the lower mandible (tucked under the bill) down and back along the edge of the throat onto the breast
const SALT_MALAR_FLY = SALT_MALAR.slice(1); // in flight, with the head stretched out level, the stripe starts a little way down the throat, well below and behind the gape (from the bill it read as a grimace)
// the mulga parrot's long graduated tail (tail space): on each side two blue outer feathers stepping shorter, each ending in a white tip, a fine darker line where one steps out from under the next
const MULGA_TAIL = (bc, ec, ic) => [1, -1].flatMap((k) => [
  { c: ic, p: [[0, 0.34 * k], [0.3, 0.36 * k], [0.56, 0.4 * k], [0.66, 0.44 * k, 1], [0.68, 1.4 * k, 1], [0, 1.4 * k, 1]] }, { c: ec, o: 0.6, p: [[0.08, 0.34 * k], [0.32, 0.35 * k], [0.58, 0.39 * k], [0.58, 0.42 * k], [0.32, 0.39 * k], [0.08, 0.38 * k]] }, { c: W, p: [[0.56, 0.4 * k, 1], [0.66, 0.44 * k, 1], [0.68, 1.4 * k, 1], [0.6, 1.4 * k, 1], [0.55, 0.6 * k]] },
  { c: bc, p: [[0, 0.6 * k], [0.2, 0.62 * k], [0.36, 0.66 * k], [0.45, 0.72 * k, 1], [0.48, 1.4 * k, 1], [0, 1.4 * k, 1]] }, { c: ec, o: 0.6, p: [[0.06, 0.6 * k], [0.22, 0.61 * k], [0.38, 0.65 * k], [0.38, 0.69 * k], [0.22, 0.65 * k], [0.06, 0.64 * k]] }, { c: W, p: [[0.36, 0.66 * k, 1], [0.45, 0.72 * k, 1], [0.48, 1.4 * k, 1], [0.4, 1.4 * k, 1], [0.35, 0.86 * k]] }]);
const MINER_THROAT = [{ c: '#d6d6d2', p: [[0.94, 0.3, 1], [0.8, 0.4], [0.66, 0.5], [0.56, 0.64], [0.54, 0.84], [0.6, 1.04], [0.76, 1.2], [1.0, 1.3], [1.6, 1.3, 1], [1.6, 0.3, 1]] }, // the yellow-throated miner's throat (head space, the same shapes on the head and carried on below it): the pale grey middle...
  { c: '#ecd44a', o: 0.2, p: [[0.56, 0.34], [0.32, 0.42], [0.08, 0.52], [-0.12, 0.66], [-0.16, 0.86], [-0.04, 1.04], [0.12, 1.2], [0.3, 1.3], [0.46, 1.22], [0.54, 0.98], [0.58, 0.68]] }, { c: '#ecd44a', o: 0.3, p: [[0.5, 0.44], [0.3, 0.5], [0.1, 0.6], [-0.04, 0.72], [-0.06, 0.88], [0.04, 1.02], [0.18, 1.14], [0.32, 1.18], [0.44, 1.08], [0.5, 0.88], [0.52, 0.64]] }, { c: '#ecd44a', o: 0.4, p: [[0.44, 0.54], [0.28, 0.6], [0.14, 0.68], [0.08, 0.8], [0.12, 0.92], [0.22, 1.02], [0.32, 1.04], [0.4, 0.96], [0.44, 0.8], [0.46, 0.66]] }]; // ...and a soft yellow wedge on the side of the throat below the cheek, tapering down the neck
const lstreaks = (c, list, len, w) => list.map(([x, y, a]) => {
  const d = [Math.cos(a * D2R), Math.sin(a * D2R)], n = [-d[1], d[0]], P = (u, v) => [x + d[0] * u * len + n[0] * v * w, y + d[1] * u * len + n[1] * v * w];
  return { c, p: [[...P(-0.5, 0), 1], P(-0.22, 0.32), P(0.1, 0.5), P(0.32, 0.42), [...P(0.5, 0), 1], P(0.32, -0.42), P(0.1, -0.5), P(-0.22, -0.32)] };
});
// Townsend's warbler head shapes (head space), black on him and olive on her: the crown from the bill back over the head, and the cheek patch round the eye
// the white-throated sparrow's white throat (head space): from under the bill back below the cheek on a slant, down the side of the neck, its lower edge level just below the head
const WTS_THROAT = [[0.94, 0.28, 1], [0.72, 0.38], [0.48, 0.47], [0.24, 0.56], [0.04, 0.67], [-0.1, 0.82], [-0.16, 1.12, 1], [0.4, 1.12], [0.8, 1.13], [1.4, 1.12, 1], [1.4, 0.28, 1]];
// a band round the head (head space) between radii r0 and r1 from angle a0 to a1 (deg; 0 = toward the bill, 90 = straight down), as ARC's crescent tapering to a point at both ends (taper 0) or with rounded ends (taper 1)
const ARC = (r0, r1, a0, a1, taper = 0, n = 12) => {
  const o = [], i = [];
  for (let k = 0; k <= n; k++) {
    const u = k / n, a = (a0 + (a1 - a0) * u) * D2R, h = taper ? Math.pow(Math.sin(Math.PI * u), 0.35) : Math.pow(Math.sin(Math.PI * u), 0.7), m = (r0 + r1) / 2, w = (r1 - r0) / 2 * h;
    o.push([Math.cos(a) * (m + w), Math.sin(a) * (m + w), k === 0 || k === n ? 1 : 0]);
    i.unshift([Math.cos(a) * (m - w), Math.sin(a) * (m - w)]);
  }
  return [...o, ...i.slice(1, -1)];
};
// one feather's dark edge as a little crescent bulging toward +y, s wide, at (x, y)
const SCALLOP = (c, x, y, s) => { const w = s * 0.5, h = s * 0.42, hi = h * 0.45; return { c, p: [[x - w, y, 1], [x - w * 0.62, y + h * 0.8], [x, y + h], [x + w * 0.62, y + h * 0.8], [x + w, y, 1], [x + w * 0.55, y + hi * 0.8], [x, y + hi], [x - w * 0.55, y + hi * 0.8]] }; };
const TOWN_CROWN = [[0.94, 0.02, 1], [0.74, -0.32], [0.42, -0.48], [0.0, -0.55], [-0.4, -0.53], [-0.78, -0.42], [-1.0, -0.26, 1], [-1.3, -1.4, 1], [1.3, -1.4, 1]];
const TOWN_CHEEK = [[0.95, -0.03, 1], [0.7, -0.2], [0.46, -0.3], [0.2, -0.33], [-0.1, -0.31], [-0.42, -0.23], [-0.64, -0.06, 1], [-0.52, 0.2], [-0.3, 0.42], [-0.06, 0.56, 1], [0.16, 0.42], [0.4, 0.24], [0.66, 0.1], [0.92, 0.02, 1]]; // a rounded triangle behind and below the eye, its point at the bill through the lores
// the black bib (head space): from just below the bill back along the yellow stripe under the cheek, down to a level, slightly ragged lower edge across the upper breast
const TOWN_BIB = [[0.93, 0.3, 1], [0.66, 0.4], [0.4, 0.52], [0.18, 0.66], [0.0, 0.8], [-0.16, 0.98], [-0.24, 1.22, 1], [-0.06, 1.17], [0.1, 1.25, 1], [0.26, 1.19], [0.42, 1.26, 1], [0.58, 1.19], [0.74, 1.26, 1], [0.9, 1.2], [1.5, 1.22, 1], [1.5, 0.3, 1]];
// pale underparts (body space) whose top edge curves along under the folded wing's lower edge, so no straight seam splits the back from the front (Townsend's warbler, female rose-breasted grosbeak)
const BELOW_WING = (c) => ({ c, p: [[1.3, -0.9, 1], [0.9, -0.5], [0.6, -0.16], [0.3, 0.06], [0.0, 0.14], [-0.3, 0.14], [-0.6, 0.06], [-0.9, -0.04], [-1.3, -0.1, 1], [-1.3, 1.3, 1], [1.3, 1.3, 1]] });
// the flank streaks (body space): separate streaks from the side of the breast back along the flank, just under the wing's edge
const TOWN_FLANK = [[0.6, 0.34, 146], [0.36, 0.38, 156], [0.1, 0.38, 164], [-0.16, 0.34, 170], [-0.42, 0.26, 174]];
// the grosbeak's white patch at the base of the primaries (open-wing space): a short band across the wing where the long outer feathers start
const GRB_PRIM = { c: W, p: [[0.56, -0.34, 1], [0.66, -0.36, 1], [0.69, 0.26], [0.66, 0.42, 1], [0.58, 0.36, 1], [0.58, 0.0]] };
const TOWN_CRESC = [[0.12, 0.06, 1], [0.38, 0.18], [0.64, 0.04, 1], [0.56, 0.2], [0.38, 0.28], [0.2, 0.2]]; // the yellow crescent under the eye, inside the cheek patch
const SPX_LVL = [0.8, 0.3, 0.8]; // ...turned back toward level about the front of the breast when it bows (see a mark's lvl)
const SPX_BAND = (d) => [[1.4, d + 0.16], [0.92, d], [0.55, d - 0.13], [0.2, d - 0.24], [-0.1, d - 0.22], [-0.36, d - 0.08]];
// the collared aracari's belly band edge (body space): level across the lower yellow, bowed with the belly's curve, d below its top
const ARC_BAND = (d) => [[1.4, 1.02 + d], [0.7, 0.62 + d], [0.36, 0.38 + d], [0.08, 0.26 + d], [-0.2, 0.2 + d], [-0.5, 0.2 + d]];
// the rufous-tailed hummingbird's grey lower belly (body space): from below the breast back to between the legs, its top edge cut in little feather points; o lifts it (a mid-tone under-layer)
const HUM_TAIL_BASE = { c: '#6a8a44', p: [[-0.1, -1.4, 1], [0.2, -1.4, 1], [0.27, -0.4], [0.28, 0], [0.27, 0.4], [0.2, 1.4, 1], [-0.1, 1.4, 1]] }; // ...and the bronze-green base of each of its tail feathers
const HUM_BELLY = (o) => [[0.62, 1.3, 1], [0.56, 0.86 + o], [0.42, 0.7 + o, 1], [0.26, 0.62 + o], [0.1, 0.58 + o, 1], [-0.06, 0.56 + o], [-0.22, 0.58 + o, 1], [-0.38, 0.62 + o], [-0.52, 0.7 + o, 1], [-0.62, 0.84 + o], [-0.66, 1.3, 1]];
// the crimson chat's breast (body space): the level edge between the white upper breast and the crimson below, carried back low under the brown behind the throat
const CHAT_BREAST = [[1.4, 0.8], [0.9, 0.5], [0.6, 0.36], [0.3, 0.3], [-0.1, 0.32], [-0.6, 0.4], [-1.4, 0.5]];
// a soft see-through oval wash (body or head space) as a cut shape, so it can carry an opacity
const oval = (c, cx, cy, rx, ry, o, n = 14) => ({ c, o, p: Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * 6.2832) * rx, cy + Math.sin((i / n) * 6.2832) * ry]) });
const DOVE = { bw: 30, bh: 20, hr: 12.5, tilt: 14, leg: 6, hx: 0.86, hy: 0.7 };
const PARROT = { bw: 25, bh: 20, hr: 16.5, tilt: 46, leg: 5, legW: 2.2, hx: 0.85, hy: 0.48 };

const SPECIES = {
  // ───────── eastern_backyard ─────────
  black_capped_chickadee: {
    bw: 21, bh: 19.5, hr: 18.5, tilt: 16, leg: 7, legC: '#59626b',
    body: '#8d989f', marks: [under('#f6efe0'), ['#e9cfa6', -0.15, 0.55, 0.6, 0.32, -8]],
    hc: W, hm: [cap(K, 0.12, 6), bibM(K)], dark: 1,
    bill: { L: 0.4, D: 0.28 },
    wing: { c: '#727d85', marks: [['#eef1f0', 0.55, 0.6, 0.5, 0.14], ['#eef1f0', 0.3, 0.15, 0.03, 0.4, 15]] },
    tail: { c: '#727d85', len: 27, w0: 4.2, w1: 3.4, droop: 2 },
  },
  mourning_dove: {
    ...DOVE, legC: '#c8606a', fit: [0.86, 10],
    body: '#d0ab8a', marks: [under('#e6c3ab')],
    hc: '#d6b394', hm: [['#e6c3ab', 0.6, 0.5, 0.6, 0.6], [K, 0.04, 0.4, 0.17, 0.085, -16]], // the small black cheek spot
    eye: { ring: '#8fc0d6' },
    bill: { L: 0.6, D: 0.2, c: '#3a3432', droop: 0.06 },
    wing: { c: '#b29c84', fs: 'pt', marks: [...spots(K, 0.48, 0.2, 0.3, 0.5, 5, 0.045, 0.16), ['#8f7c68', 0.92, 0.1, 0.25, 0.6]] },
    tail: { c: '#a8937c', len: 36, w0: 6, w1: 2.4, end: 'point', droop: 3, marks: [[W, 0.8, 0.62, 0.26, 0.3], [K, 0.62, 0.5, 0.05, 0.2]] },
  },
  american_goldfinch: {
    bw: 21, bh: 19, hr: 15.5, tilt: 30, legC: '#c98a6a',
    body: '#f6d32b', marks: [[W, -0.78, 0.5, 0.4, 0.4]],
    hc: '#f6d32b', hm: [{ c: K, p: [[1.0, -0.1], [0.98, -0.5], [0.7, -0.86], [0.25, -1.02], [-0.12, -0.9, 1], [0.2, -0.64], [0.52, -0.42], [0.74, -0.18]] }], // black cap on the forehead, not the back of the head
    bill: { L: 0.48, D: 0.46, c: '#f0a36a' },
    wing: { c: K, marks: [['#f6d32b', 0.06, -0.1, 0.14, 0.34], [W, 0.3, 0.3, 0.04, 0.5, 15], [W, 0.66, 0.62, 0.3, 0.1]] },
    tail: { c: K, len: 16, w0: 5, w1: 5, end: 'fork', marks: [[W, 0.8, 0.9, 0.25, 0.35]] },
  },
  northern_cardinal: {
    bw: 25, bh: 20, hr: 16, tilt: 30, legC: '#8a5a4a', fit: [0.94, 7],
    body: '#d5332c',
    hc: '#d5332c', hm: [[K, 0.92, 0.25, 0.42, 0.52]],
    crest: { t: 'point', c: '#d5332c', len: 1.0, ang: 28, w: 0.5 },
    bill: { L: 0.56, D: 0.62, c: '#f0702a', arch: 0.04 },
    wing: { c: '#b62b2a', marks: [['#8f2a2c', 0.85, 0.1, 0.3, 0.55]] },
    tail: { c: '#b62b2a', len: 28, w0: 5.5, w1: 5, end: 'round', droop: 6 },
  },
  blue_jay: {
    bw: 26, bh: 19, hr: 15.5, tilt: 26, legC: K, fit: [0.92, 8],
    body: '#4f84c4', marks: [under('#eeece6'), [K, 0.6, -0.1, 0.07, 0.5, -30]],
    hc: '#f1efe9', hm: [cap('#4f84c4', -0.3, -4), [K, -0.52, 0.25, 0.13, 0.75, -14], [K, 0.3, 0.95, 0.75, 0.13, -4], [K, 0.66, -0.1, 0.26, 0.05]],
    crest: { t: 'point', c: '#4f84c4', len: 0.95, ang: 40, w: 0.5 },
    bill: { L: 0.68, D: 0.34 },
    wing: { c: '#3f76ba', marks: [...bars(K, 0.4, 0.92, 5, 0.1, 0.6, 0.02, 10), [W, 0.3, 0.3, 0.045, 0.5, 15], [W, 0.6, 0.78, 0.26, 0.1]] },
    tail: { c: '#3f76ba', len: 30, w0: 5.5, w1: 5, end: 'round', marks: [...bars(K, 0.25, 0.75, 4, 0, 1.2, 0.02), [W, 1, 0, 0.13, 1.3]] },
  },
  carolina_wren: { // round rufous wren: long white eyebrow over a dark eye-line, buffy-cinnamon belly, barred cocked tail
    bw: 22, bh: 19.5, hr: 15.5, tilt: 20, leg: 8, legC: '#d39c82', hx: 0.74, hy: 0.62,
    body: '#a8582c', marks: [under('#e6ae72'), ['#f1d3a4', 0.82, 0.32, 0.36, 0.5, -20], ['#97492a', -0.3, -0.62, 0.8, 0.36, -6]],
    hc: '#a8582c', hm: [
      // the long white eyebrow arches over the eye and tapers off before the nape and the bill
      { c: '#fbf3e2', p: [[-0.98, -0.36, 1], [-0.5, -0.55], [0.08, -0.66], [0.52, -0.6], [0.86, -0.42, 1], [0.5, -0.47], [0.1, -0.5], [-0.5, -0.42]] },
      // the dark line runs from the nape up to the eye and stops there, so the eye always sits on a pale ring
      { c: '#5b2e19', p: [[-0.96, -0.04, 1], [-0.52, -0.2], [-0.04, -0.21], [0.13, -0.13, 1], [-0.04, -0.05], [-0.52, -0.01]] },
      { c: '#5b2e19', p: [[0.66, -0.2, 1], [0.82, -0.21], [0.97, -0.15, 1], [0.82, -0.1]] },
      ['#f6e6c9', 0.6, 0.84, 0.62, 0.5], ...spots('#7a3d1e', 0.1, 0.38, 0.3, 0.14, 5, 0.05, 0.035)],
    eye: { ring: '#f7ebd2', shut: '#f7ebd2' },
    bill: { L: 0.72, D: 0.26, c: '#4a3a32', c2: '#c9a088', droop: 0.14, arch: 0.05 },
    wing: { c: '#9a4f28', marks: [...bars('#3e2416', 0.16, 0.95, 7, 0.08, 0.55, 0.024, 10), ...spots('#f3dcb4', 0.22, -0.32, 0.18, 0.2, 3, 0.03, 0.03)] },
    tail: { c: '#93492a', len: 24, w0: 4.6, w1: 5.4, end: 'round', droop: -72, marks: [...bars('#3e2416', 0.18, 0.92, 6, 0, 1.3, 0.035)] },
    fit: [1.02, 0],
  },
  baltimore_oriole: {
    bw: 26, bh: 17.5, hr: 14, tilt: 32, hx: 0.84, hy: 0.52, legC: '#5a646e',
    body: '#f28c1c', marks: [[K, 0.1, -0.9, 1.0, 0.32], [K, 0.9, -0.3, 0.4, 0.5]],
    hc: K, dark: 1,
    bill: { L: 0.7, D: 0.3, c: '#3a3838', c2: '#9fb0bd' },
    wing: { c: K, marks: [['#f28c1c', 0.15, -0.02, 0.075, 0.66, 15], [W, 0.36, 0.3, 0.04, 0.5, 15], [W, 0.68, 0.62, 0.3, 0.07]] }, // orange shoulder bar, white lower bar
    tail: { c: K, len: 24, w0: 5, w1: 4.5, end: 'round', marks: [['#f28c1c', 0.72, 0.9, 0.42, 0.32], ['#f28c1c', 0.72, -0.9, 0.42, 0.32]] }, // orange outer tail feathers
  },
  ruby_throated_hummingbird: {
    ...HUMMER,
    body: '#3f9d5e', marks: [under('#f3f0e6'), ['#a5cf9f', -0.1, 0.62, 0.5, 0.25, -10]],
    hc: '#3f9d5e', hm: [['#b0122e', 0.48, 0.72, 1.0, 0.7, -10], [W, 0.1, -0.1, 0.07, 0.07]],
    bill: { L: 1.5, D: 0.16 },
    wing: { c: '#4a4744', len: 1.05, w: 0.7, span: 1.2, chord: 0.7 },
    tail: { c: '#3a3735', len: 13, w0: 4, w1: 5, end: 'fork', droop: 0 },
  },
  pileated_woodpecker: { // crow-sized: long neck, flaming swept-back crest, black eye-stripe between a white brow and a white stripe from the bill down the neck, red moustache (male)
    bw: 32, bh: 17, hr: 13, tilt: 60, leg: 5, legC: '#4a4a4a', legW: 2, hx: 1.3, hy: 0.16, neck: { c: K, stripe: W },
    body: K, marks: [{ c: W, p: [[1.06, -0.56], [0.84, -0.2], [0.6, 0.1], [0.4, 0.4, 1], [0.64, 0.28], [0.92, 0.04], [1.1, -0.3]] }], // the neck stripe runs on down the side of the breast
    hc: K, hm: [
      cap('#d6281e', -0.5, -6),
      { c: W, p: [[0.62, -0.5], [0.1, -0.5], [-0.6, -0.38], [-0.95, -0.26, 1], [-0.55, -0.3], [0.05, -0.38], [0.58, -0.4, 1]] }, // thin white brow over the eye-stripe
      { c: W, p: [[1.05, -0.02], [0.4, 0.1], [-0.25, 0.14], [-0.75, 0.3], [-0.55, 1.1, 1], [-0.32, 1.1, 1], [-0.42, 0.48], [-0.05, 0.34], [0.5, 0.3], [1.05, 0.2, 1]] }, // white stripe from the bill down the neck
      { c: '#d6281e', p: [[1.05, 0.26], [0.55, 0.36], [0.05, 0.42], [-0.3, 0.56], [-0.05, 0.6], [0.5, 0.52], [1.05, 0.44, 1]] }, // red moustache
      { c: W, p: [[1.05, 0.5], [0.6, 0.62], [0.35, 0.8], [0.7, 0.95], [1.05, 0.75]] }, // pale chin
    ],
    crest: { t: 'point', c: '#d6281e', len: 1.55, ang: 74, w: 0.55, x: -0.2 },
    dark: 1, eye: { iris: '#f2d24a' },
    bill: { L: 1.1, D: 0.34, c: '#4a4a4c', c2: '#77777a' },
    wing: { c: K, fm: [[W, 0.3, -0.1, 0.34, 0.5], [W, 0.62, -0.28, 0.2, 0.16]], marks: [[W, 0.22, -0.25, 0.1, 0.22]] },
    tail: { c: K, len: 28, w0: 6, w1: 2.5, end: 'point', droop: -10 },
    fit: [0.8, 0],
  },
  tufted_titmouse: { // soft grey with a pointed crest, a black smudge over the bill, huge dark eye in a pale face, peach flanks
    bw: 21, bh: 19, hr: 16.5, tilt: 22, leg: 8, legC: '#6b7078', hx: 0.7, hy: 0.6,
    body: '#9aa2ac', marks: [under('#f3efe6'), ['#e8b08a', -0.18, 0.46, 0.5, 0.24, -8]],
    hc: '#9aa2ac', hm: [['#f3efe6', 0.45, 0.62, 0.9, 0.62], [K, 0.96, -0.26, 0.26, 0.26, 0]],
    crest: { t: 'point', c: '#9aa2ac', len: 0.95, ang: 34, w: 0.52 },
    bill: { L: 0.4, D: 0.32 },
    wing: { c: '#858e99', marks: [['#737c87', 0.85, 0.1, 0.3, 0.55]] },
    tail: { c: '#858e99', len: 24, w0: 4.6, w1: 4.4, end: 'round', droop: 4 },
  },
  downy_woodpecker: { // a sparrow-sized black-and-white woodpecker: clean white belly, white stripe down the back, spotted wings, striped face, tiny bill, red nape dot
    ...WOODPECKER, bw: 23, bh: 16, hr: 13.5,
    body: K, marks: [under(W, 1.3), [W, 0.2, 0.55, 0.95, 0.5, -10], [W, -0.12, -0.8, 0.98, 0.2, -3]], // the white back stripe shows above the folded wing (wing dy sets it a little lower)
    hc: W, hm: [cap(K, -0.44, -6), ['#d6281e', -0.78, -0.5, 0.15, 0.11, 30], [K, -0.25, 0.02, 0.85, 0.15, 4], [K, 0.0, 0.5, 0.75, 0.13, -10], [K, -0.85, 0.3, 0.3, 0.6]],
    dark: 1, lining: W, // in flight the white back runs on between the wings
    bill: { L: 0.32, D: 0.24, c: '#3a3838' }, // short chisel
    wing: { c: K, w: 0.72, len: 0.92, dy: 0.16, fm: [...bars(W, 0.3, 0.95, 5, -0.12, 0.08, 0.05), ...bars(W, 0.25, 0.9, 5, 0.28, 0.08, 0.05)], marks: [[W, 0.36, 0.1, 0.72, 0.27, 0], ...spots(W, 0.66, 0.32, 0.28, 0.28, 6, 0.075, 0.065)] },
    tail: { c: K, len: 19, w0: 5.5, w1: 2.5, end: 'point', droop: -10, marks: [[W, 0.55, 0.85, 0.35, 0.28], ...bars(K, 0.4, 0.75, 3, 0.85, 0.25, 0.03)] },
    fit: [1.02, 0],
  },
  white_breasted_nuthatch: { // blue-grey back, black cap and nape, a clean white face round the eye, long upturned bill, rusty undertail
    bw: 24, bh: 16.5, hr: 14, tilt: 12, leg: 6, hx: 0.92, hy: 0.42, legC: '#5a5450',
    body: '#7d91a6', marks: [under(W), ['#b0603a', -0.86, 0.62, 0.42, 0.42]],
    hc: W, hm: [cap(K, -0.6, -4), [K, -0.95, -0.25, 0.22, 0.5]], // a narrow black cap and nape: the white face shows all round the eye
    bill: { L: 0.9, D: 0.28, c: '#3a3d42', c2: '#a7adb5', droop: -0.06 },
    wing: { c: '#6f8398', marks: [['#3a3f48', 0.8, 0.3, 0.2, 0.3, 8], ['#3a3f48', 0.62, 0.42, 0.14, 0.22, 8], ['#a9b8c8', 0.45, 0.62, 0.3, 0.06, 4]] },
    tail: { c: '#6f8398', len: 13, w0: 5, w1: 5.2, end: 'square', droop: -2, marks: [[K, 0.75, 0.62, 0.3, 0.4], [W, 0.9, 0.8, 0.12, 0.22]] },
    fit: [1.02, 0],
  },
  eastern_bluebird: { // royal blue above, rusty orange throat and breast, white belly
    bw: 24, bh: 19.5, hr: 14.5, tilt: 24, leg: 8, legC: '#3a3432', hx: 0.78, hy: 0.58,
    body: '#3b6fc9', marks: [under('#cf7438'), [W, -0.25, 0.95, 0.62, 0.3, -6]],
    hc: '#3b6fc9', hm: [['#cf7438', 0.55, 0.95, 0.66, 0.46]],
    bill: { L: 0.5, D: 0.28 },
    wing: { c: '#3567c2', marks: [['#24498e', 0.85, 0.1, 0.32, 0.6], ['#5f8fe0', 0.2, -0.4, 0.3, 0.3]] },
    tail: { c: '#3567c2', len: 20, w0: 5, w1: 4.8, end: 'notch', marks: [['#24498e', 0.85, 0, 0.2, 1.2]] },
  },
  american_robin: { // a big upright thrush: grey-brown back, near-black head, white broken eye-ring, white throat streaked black, brick-orange breast, white vent, yellow bill
    bw: 28, bh: 20, hr: 14.5, tilt: 32, leg: 12, legW: 1.8, legC: '#8a6e60', hx: 0.84, hy: 0.6, fit: [0.92, 6],
    body: '#6f655c', marks: [under('#c95a2a', 1.2), ['#d8703a', 0.5, 0.5, 0.5, 0.34, -16], [W, -0.62, 0.9, 0.42, 0.22, -6]],
    hc: '#2f2a29', dark: 1, hm: [
      { c: W, p: [[0.12, -0.3, 1], [0.38, -0.44], [0.64, -0.3, 1], [0.38, -0.37]] }, // the broken white eye-ring: a crescent above the eye...
      { c: W, p: [[0.14, 0.04, 1], [0.38, 0.2], [0.62, 0.04, 1], [0.38, 0.12]] }, // ...and one below
      ['#f3ede2', 0.74, 0.82, 0.3, 0.32, -12], ...bars('#2f2a29', 0.62, 0.86, 3, 0.84, 0.2, 0.035, -14), // white chin streaked black
      ['#c95a2a', 0.2, 1.16, 0.62, 0.26]], // the orange breast runs up under the chin
    eye: { shut: '#2f2a29' },
    bill: { L: 0.64, D: 0.3, c: '#f0b429', c2: '#e09e1c', mu: [['#5a4a30', 1.48, 0.04, 0.13, 0.12]] },
    wing: { c: '#625850', marks: [['#7a7068', 0.3, 0.28, 0.035, 0.45, 15], ['#7a7068', 0.5, 0.4, 0.03, 0.4, 15], ['#463e39', 0.86, 0.1, 0.24, 0.55]] },
    tail: { c: '#2f2a29', len: 28, w0: 5, w1: 5.4, end: 'round', droop: 4, marks: [[W, 0.97, 0.82, 0.1, 0.22], [W, 0.97, -0.82, 0.1, 0.22]] },
  },
  red_bellied_woodpecker: { // zebra-barred back, pale grey-buff face and breast, red from the bill over the crown to the nape (male), a faint pink belly, long chisel bill
    ...WOODPECKER, bw: 26, bh: 17, hr: 14,
    body: '#e6dfd2', marks: [['#e8a4a0', 0.0, 0.92, 0.42, 0.22], { c: W, p: [[0.75, -1.2], [0.7, -0.62], [0.2, -0.42], [-0.4, -0.3], [-1.1, -0.1], [-1.2, -1.2, 1]] }, ...bars(K, -0.95, 0.62, 9, -0.75, 0.32, 0.036, 8), [W, -0.98, -0.1, 0.16, 0.3]], // barred back, pink wash low on the belly
    hc: '#ebe5da', hm: [
      { c: '#d6281e', p: [[1.02, -0.24, 1], [0.86, -0.62], [0.42, -0.98], [-0.2, -1.04], [-0.72, -0.8], [-1.02, -0.3], [-1.0, 0.34, 1], [-0.74, 0.2], [-0.56, -0.24], [-0.1, -0.5], [0.42, -0.52], [0.8, -0.36]] }], // red from bill to nape in one band; the face plain pale buff
    bill: { L: 0.98, D: 0.28, c: '#2f2b2a', c2: '#4a4644' },
    lining: W, face: { pupil: 0.9 },
    wing: { c: W, marks: bars(K, 0.02, 0.98, 14, 0, 1.2, 0.027, 5), fm: [...bars(K, 0.0, 0.5, 7, 0, 1.2, 0.028, 0), [K, 0.8, 0, 0.26, 1.2], [W, 0.72, -0.1, 0.06, 0.1]], fmTop: bars(K, 0.1, 0.3, 3, 0.05, 0.62, 0.028, 0) }, // finely barred coverts; flight: black primaries with the white flash near the tip, the barring carried on into the shoulder
    tail: { c: K, len: 20, w0: 6, w1: 2.5, end: 'point', droop: -10, marks: [...bars(W, 0.15, 0.7, 4, -0.2, 0.36, 0.045), [W, 0.15, 0.5, 0.18, 0.2]] },
    fit: [0.95, 0],
  },
  indigo_bunting: { // a small finch-shaped bird blue all over, deeper indigo on the head, blackish wings and tail edged blue, a silver conical bill
    bw: 21, bh: 17.5, hr: 14.2, tilt: 28, leg: 8, legC: '#4a4440', hx: 0.78, hy: 0.56,
    body: '#2747b8', marks: [['#3158c6', 0.45, 0.62, 0.7, 0.4, -12]],
    hc: '#2540ae', hm: [['#22309a', 0, -1.3, 1.4, 1.02], ['#1a2266', 0.66, -0.06, 0.14, 0.07, -10]], dark: 1, noBlush: 1, // a deeper indigo crown, a tiny blackish lore before the eye
    bill: { L: 0.5, D: 0.48, c: '#8f99a6', c2: '#bcc4ce', arch: 0.03 },
    wing: { c: '#24357a', marks: [['#3666d4', 0.15, -0.25, 0.4, 0.42], ...bars('#3c68cc', 0.4, 0.9, 4, 0.2, 0.42, 0.025, 12)], fm: [['#3666d4', 0.25, -0.1, 0.4, 0.5], ...bars('#3c68cc', 0.5, 0.95, 4, 0.2, 0.5, 0.03, 8)] },
    tail: { c: '#24357a', len: 19, w0: 4.6, w1: 4.6, end: 'notch', marks: [['#3c68cc', 0.5, 0.7, 0.6, 0.2], ['#3c68cc', 0.5, -0.7, 0.6, 0.2]] },
  },
  white_throated_sparrow: { // a plump sparrow: a black-and-white striped crown, a white eyebrow with a yellow spot before the eye, a black line behind the eye, grey cheeks, a white throat edged by a thin dark whisker, a grey breast, a warm brown nape and back streaked black, rufous-brown wings with two thin white bars
    bw: 22, bh: 18.5, hr: 15.5, tilt: 22, leg: 8, legC: '#cfa892', hx: 0.74, hy: 0.6,
    body: '#93694a', marks: [under('#9a9ea2', 1.12), oval('#c4c4c0', -0.1, 0.9, 0.78, 0.4, 0.55), oval('#ecebe4', -0.1, 0.96, 0.6, 0.28, 0.9), oval('#a8896c', -0.5, 0.46, 0.56, 0.3, 0.45), oval('#a8896c', -0.6, 0.4, 0.4, 0.2, 0.5), // the grey breast fading softly to a white belly, the flanks washed brown
      { c: '#93694a', p: [[1.2, -1.3, 1], [0.86, -0.7], [0.62, -0.34], [0.4, -0.08], [0.16, 0.08], [-0.2, 0.12], [-1.3, 0.1, 1], [-1.3, -1.3, 1]] }, // the warm brown back, right up behind the head
      ...lstreaks('#3a2a1e', [[0.36, -0.5, 200], [0.12, -0.62, 192], [0.3, -0.22, 205], [-0.1, -0.78, 186], [-0.34, -0.86, 180]], 0.34, 0.1)], // short black streaks down it
    hc: '#8f9397', hm: [
      { c: '#93694a', p: [[-0.3, -1.3, 1], [-0.56, -0.78], [-0.72, -0.42], [-0.7, -0.08], [-0.6, 0.3], [-0.6, 0.66], [-0.7, 1.3, 1], [-1.4, 1.3, 1], [-1.4, -1.3, 1]] }, // the warm brown nape, running on down into the back
      ...lstreaks('#3a2a1e', [[-0.86, 0.1, 120], [-0.8, 0.5, 112]], 0.3, 0.1),
      { c: '#26221f', p: [[0.94, -0.34, 1], [0.84, -0.6], [0.6, -0.86], [0.2, -1.3], [-0.4, -1.3], [-0.62, -0.78], [-0.8, -0.58], [-0.92, -0.44, 1], [-0.7, -0.5], [-0.4, -0.56], [0.0, -0.58], [0.4, -0.56], [0.7, -0.47]] }, // the black side of the crown over the whole dome, tapering to a point at the bill and at the nape
      { c: W, p: [[0.66, -0.76, 1], [0.34, -0.86], [-0.04, -0.9], [-0.42, -0.84], [-0.7, -0.7, 1], [-0.42, -0.95], [-0.04, -1.04], [0.34, -0.99]] }, // the white stripe down the middle of the crown, pointed at the forehead and the nape
      { c: W, p: [[0.93, -0.35, 1], [0.7, -0.48], [0.4, -0.57], [0.0, -0.59], [-0.4, -0.57], [-0.7, -0.51], [-0.95, -0.42, 1], [-0.6, -0.36], [-0.25, -0.3], [0.1, -0.26], [0.3, -0.33], [0.6, -0.33], [0.93, -0.24, 1]] }, // the white eyebrow from the bill back over the eye, widest behind it, tapering at the nape
      { c: '#f2c832', p: [[0.84, -0.33, 1], [0.76, -0.4], [0.66, -0.44], [0.56, -0.43], [0.5, -0.37], [0.53, -0.29], [0.62, -0.26], [0.74, -0.28]] }, // the yellow teardrop between the eye and the bill, its point toward the bill
      { c: '#2a2420', p: [[0.24, -0.21, 1], [-0.1, -0.25], [-0.5, -0.31], [-0.9, -0.38, 1], [-0.55, -0.18], [-0.15, -0.07], [0.24, -0.03, 1]] }, // the black line from the back edge of the eye, tapering off toward the nape
      { c: '#f6f4ee', p: WTS_THROAT }, // the white throat: its upper edge slants back and down from under the bill below the grey cheek...
      { c: '#3a3430', p: [[0.7, 0.4, 1], [0.48, 0.47], [0.26, 0.56], [0.06, 0.66], [-0.08, 0.8], [-0.14, 0.96, 1], [-0.04, 0.78], [0.1, 0.7], [0.3, 0.6], [0.5, 0.52]] }], // ...along a thin dark whisker (starting below the bill, so it can't read as a mouth)
    hlow: [{ c: '#f6f4ee', p: WTS_THROAT }], // the throat carries on just below the head, its lower edge level across the top of the breast
    ruff: '#26221f', merge: [{ c: '#93694a', y: -0.2, x: -1.2, x1: -0.62 }, { c: '#9a9ea2', y: 0.4, x: -0.62, x1: -0.1 }, { c: '#f6f4ee', y: 0.3, x: -0.1 }],
    bill: { L: 0.46, D: 0.4, c: '#5e5c60', c2: '#8e8c8e' },
    wing: { c: '#8e5c36', marks: SPARROW_WING('#a8683a', '#3a281c', '#b8743e') },
    tail: { c: '#7a5a40', len: 24, w0: 4.6, w1: 5, end: 'notch', droop: 4 },
  },
  red_winged_blackbird: { // glossy black all over, a long sharp black bill, a scarlet shoulder patch with a buff-yellow lower edge at the bend of the wing, a longish rounded tail
    bw: 25, bh: 18, hr: 12.8, hk: [1.04, 0.95], tilt: 24, leg: 10, legC: '#2e2a2a', hx: 0.8, hy: 0.6, fit: [0.92, 6],
    body: '#28262c', marks: [oval('#4a6670', 0.1, -0.5, 0.7, 0.3, 0.22), { c: '#56768a', o: 0.85, p: [[0.4, -0.9, 1], [0.1, -0.99], [-0.3, -0.98], [-0.72, -0.84, 1], [-0.3, -0.9], [0.1, -0.91]] }], // a soft blue-green gloss along the back, one blue-black sheen arc along its top
    hc: '#28262c', dark: 1, hm: [{ c: '#4e6a7c', o: 0.8, p: ARC(0.7, 0.86, 216, 296) }], // ...and one over the crown
    bill: { L: 1.3, D: 0.46, uf: 0.6, y: 0.1, c: '#1e1c20' }, // a long sharp cone, deep at the base, its top running straight on into the forehead
    wing: { c: '#232127', puff: ['#d8222a', '#d9b45e'], ffm: [], marks: [{ c: '#d9b45e', p: [[-0.1, -0.06], [-0.1, -0.7], [0.12, -1.0], [0.44, -1.0, 1], [0.42, -0.5], [0.33, -0.2], [0.16, -0.04]] }, { c: '#d8222a', p: [[-0.1, -0.24], [-0.1, -0.76], [0.12, -1.04], [0.44, -1.04, 1], [0.43, -0.6, 1], [0.32, -0.34], [0.15, -0.2]] }, { c: '#28262c', p: [[-0.2, 0.2], [-0.2, -1.0], [0.0, -1.0], [0.05, -0.6], [0.06, -0.3], [0.04, 0.2]] }, { c: '#56768a', o: 0.8, p: [[0.44, -0.8, 1], [0.6, -0.7], [0.76, -0.54], [0.92, -0.24, 1], [0.7, -0.32], [0.56, -0.44]] }], // a blue-black sheen along the back behind it; the epaulet at the bend of the wing: its top edge is the wing's own edge, its back edge cut straight down, the buff-yellow only along its lower edge; its front half tucked under the black breast feathers; the far wing in flight shows its plain black underside
      fm: [{ c: '#f2c84a', p: [[0.02, -0.5], [0.4, -0.56], [0.42, -0.2], [0.02, -0.06]] }, { c: '#d8222a', p: [[0.02, -0.56], [0.4, -0.62], [0.4, -0.3], [0.02, -0.18]] }] },
    lining: '#232127',
    tail: { c: '#211f24', t: 'fan', n: 5, len: 27, w0: 5, w1: 5.4, tip: 0, end: 'round', droop: 4 }, // cut as feathers, so in song it spreads into a fan of rounded tips from the rump
  },
  rose_breasted_grosbeak: { // black hood, throat and back, a rose-red triangle down the white breast from the black throat, white belly, white rump, black wings with two white bars and a white square at the base of the primaries, a huge pale bill
    bw: 25, bh: 19.5, hr: 15.5, tilt: 26, leg: 8, legC: '#8a8e9c', fit: [0.94, 6],
    body: '#f6f2ea', marks: [[K, -0.15, -0.92, 1.05, 0.46, -4], [W, -0.92, -0.3, 0.17, 0.22], // the black back, the white rump just above the tail
      { c: '#e9a2b4', o: 0.7, p: [[1.3, -0.2, 1], [1.3, 0.5], [1.0, 0.66], [0.6, 0.82], [0.18, 0.94, 1], [0.22, 0.72], [0.28, 0.44], [0.34, -0.2, 1]] }, { c: '#d3264f', p: [[1.3, -0.2, 1], [1.3, 0.42], [1.02, 0.56], [0.68, 0.7], [0.3, 0.84, 1], [0.3, 0.62], [0.34, 0.36], [0.4, -0.2, 1]] }, { c: K, off: ['perch', 'peck', 'sing', 'fly'], p: [[1.3, -1.3, 1], [1.3, 0.26], [1.12, 0.34, 1], [0.98, 0.27], [0.84, 0.38, 1], [0.7, 0.3], [0.56, 0.4, 1], [0.44, 0.3], [0.3, 0.1, 1], [0.2, -1.3, 1]] }], // (fluffed or asleep, with the hood's lower edge on the head left off, the black of the throat comes down over the top of the wedge here instead) the rose wedge: broadest right under the black hood, tapering down the front of the white breast to a point about two-thirds of the way down the belly, its tip softened by a pale pink edge into the white
    hc: K, dark: 1, merge: { c: K, y: 0.2, x: -0.9 }, neck: { c: K, flat: 1 }, // a short black neck so the hood grows out of the black back instead of sitting on it like a ball
    hlow: [{ c: K, p: [[-0.9, 0.3, 1], [-0.6, 0.78], [-0.35, 0.92, 1], [-0.15, 0.94], [0.05, 1.04, 1], [0.25, 1.06], [0.45, 1.16, 1], [0.62, 1.16], [0.8, 1.26, 1], [0.98, 1.24], [1.5, 1.3, 1], [1.5, 0.0, 1], [-0.9, 0.0, 1]] }], // the hood's lower edge, carried down over the upper breast in a ragged V
    bill: { x: 1.0, L: 0.8, D: 1.04, uf: 0.56, c: '#e8dccf', c2: '#f4ece2', arch: 0.06 }, // under the head's rim, so its top grows out of the forehead in a curve
    lining: K,
    // two short white straps across the coverts (the upper one broad), a white square at the base of the primaries, white-edged tertials; in flight two white bars along the coverts and a white patch at the base of the primaries (no loose white spots), the far wing showing the rose lining
    wing: { c: K, ffm: [[K, 0.5, 0.1, 0.9, 1.0], ['#e0486a', 0.12, 0.05, 0.3, 0.42], GRB_PRIM], marks: [STRAP(W, 0.3, -1.0, 0.31, 0.12, 0.1, 0.03), STRAP(W, 0.47, -1.0, 0.47, 0.3, 0.06, 0.035), { c: W, p: [[0.5, 0.42, 1], [0.62, 0.38, 1], [0.64, 0.66, 1], [0.52, 0.72, 1]] }, ...[[0.66, -0.42], [0.76, -0.2]].map(([x, y]) => ({ c: W, p: [[x - 0.05, y + 0.07], [x + 0.06, y + 0.06], [x + 0.12, y + 0.01, 1], [x + 0.07, y + 0.11], [x - 0.05, y + 0.11]] }))],
      fm: [{ c: W, p: [[0.2, -0.22, 1], [0.42, -0.3], [0.56, -0.27, 1], [0.42, -0.18]] }, { c: W, p: [[0.2, 0.04, 1], [0.42, -0.02], [0.56, 0.0, 1], [0.42, 0.1]] }, GRB_PRIM] }, // flight: the two bars running out along the coverts and a white band across the base of the primaries (no loose white spots, which read as holes)
    tail: { c: K, t: 'fan', n: 5, len: 23, w0: 5.2, w1: 5.2, tip: 0, end: 'notch', um: [{ c: W, p: [[0.64, 1.4, 1], [0.9, 1.4, 1], [0.92, -0.1], [0.68, -0.1]] }] }, // cut as feathers, the central pair a little short so the end is softly notched; the white inner web near the tip of the outer feather shows only as a corner on the underside
  },


  // ───────── pacific_coast ─────────
  dark_eyed_junco: {
    bw: 23, bh: 21.5, hr: 16, tilt: 14, leg: 7, hy: 0.56, legC: '#c08a7a',
    body: '#8c6242', marks: [under('#f4efe4'), ['#d9a584', -0.05, 0.5, 0.65, 0.3, -8], ['#3a3a40', 0.9, -0.3, 0.45, 0.65]],
    hc: '#3a3a40', dark: 1,
    bill: { L: 0.44, D: 0.42, c: '#f0b9b0' },
    wing: { c: '#6f5a4c', marks: [['#8c6242', 0.15, -0.4, 0.45, 0.5]] },
    tail: { c: '#45454b', len: 24, w0: 5, w1: 4.6, marks: [[W, 0.6, 0.95, 0.5, 0.32], [W, 0.6, -0.95, 0.5, 0.2]] },
  },
  house_finch: {
    bw: 25, bh: 17.5, hr: 14.5, hk: [1.08, 0.92], tilt: 34, leg: 8, hx: 0.8, hy: 0.56,
    body: '#9a826c', marks: [under('#e9e0d0'), ...spots('#8a7460', -0.1, 0.72, 0.6, 0.3, 7, 0.13, 0.035, -10), ['#d6453a', 0.85, 0.25, 0.42, 0.62], ['#d6453a', -0.9, -0.42, 0.3, 0.3]], // red bib onto the breast, red rump
    hc: '#9a826c', hm: [
      { c: '#d6453a', p: [[1.0, -0.1], [0.96, -0.5], [0.62, -0.86], [0.12, -0.96], [-0.45, -0.78], [-0.9, -0.38, 1], [-0.45, -0.44], [0.05, -0.46], [0.5, -0.38], [0.76, -0.16]] }, // red forehead and broad eyebrow
      { c: '#d6453a', p: [[0.96, 0.28], [0.9, 0.7], [0.5, 1.02], [-0.1, 1.02], [-0.25, 0.72, 1], [0.15, 0.56], [0.6, 0.4]] }, // red throat
    ],
    bill: { L: 0.46, D: 0.5, c: '#8a8078', arch: 0.05 },
    wing: { c: '#7d6a58', marks: [['#cbbba6', 0.3, 0.3, 0.03, 0.45, 15], ['#cbbba6', 0.43, 0.4, 0.03, 0.4, 15]] },
    tail: { c: '#7d6a58', len: 25, w0: 4.6, w1: 4.4, droop: 14 },
  },
  chestnut_backed_chickadee: {
    bw: 20, bh: 19.5, hr: 17, tilt: 28, leg: 8, hx: 0.66, legC: '#59626b',
    body: '#9c4b2a', marks: [under('#f1ede4'), ['#9c4b2a', -0.15, 0.5, 0.7, 0.3, -8]],
    hc: W, hm: [cap('#4a3228', 0.12, 6), bibM(K)], dark: 1,
    bill: { L: 0.4, D: 0.28 },
    wing: { c: '#6f737a', marks: [['#9c4b2a', 0.15, -0.5, 0.45, 0.5], ['#e8e8e4', 0.34, 0.25, 0.03, 0.4, 15], ['#e8e8e4', 0.62, 0.62, 0.4, 0.1]] },
    tail: { c: '#6f737a', len: 17, w0: 4.6, w1: 4 },
  },
  stellers_jay: {
    bw: 26, bh: 19, hr: 15.5, tilt: 26, legC: K, fit: [0.92, 8],
    body: '#2b5fae', marks: [['#33363c', 0.75, -0.2, 0.6, 0.9]],
    hc: '#33363c', hm: [['#6fa8e6', 0.55, -0.5, 0.045, 0.2, 10], ['#6fa8e6', 0.72, -0.44, 0.04, 0.16, 15]], dark: 1,
    crest: { t: 'point', c: '#33363c', len: 1.3, ang: 30, w: 0.55 },
    bill: { L: 0.66, D: 0.34 },
    wing: { c: '#2f6cc4', marks: [...bars('#1c2f58', 0.4, 0.95, 6, 0.1, 0.7, 0.018, 10), ['#33363c', 0.05, -0.4, 0.25, 0.5]] },
    tail: { c: '#2f6cc4', len: 28, w0: 5.5, w1: 5, end: 'round', marks: bars('#1c2f58', 0.2, 0.92, 6, 0, 1.2, 0.018) },
  },
  annas_hummingbird: {
    ...HUMMER, bw: 17, bh: 13.5, hr: 12.6,
    body: '#5aa36a', marks: [under('#cfd3c8'), ['#86b886', -0.05, 0.58, 0.6, 0.3, -10]],
    hc: '#d83f8f', hm: [['#5aa36a', -0.75, -0.15, 0.5, 0.95], [W, 0.1, -0.1, 0.07, 0.07]],
    hback: [{ c: '#d83f8f', p: [[0.5, 0.7], [0.0, 0.95], [-0.5, 1.3, 1], [0.1, 1.25], [0.6, 1.0]] }],
    bill: { L: 1.3, D: 0.16 },
    wing: { c: '#4a4744', len: 1.05, w: 0.7, span: 1.2, chord: 0.7 },
    tail: { c: '#4a5a52', len: 14, w0: 4, w1: 5, end: 'notch', droop: 0 },
  },
  acorn_woodpecker: { // the clown face: cream forehead band joined down past the eye to a cream throat, black mask round a white eye, red cap, black breast band streaked into a white belly
    ...WOODPECKER,
    body: K, marks: [under(W), [K, 0.8, 0.1, 0.36, 0.75], ...[0.08, 0.3, 0.52, 0.74].map((y, i) => [K, 0.42 - i * 0.03, y + 0.05, 0.2, 0.045, 4])],
    hc: K, hm: [
      { c: '#d6281e', p: [[0.22, -0.66], [0.05, -1.05], [-0.5, -1.0], [-0.95, -0.55], [-0.98, -0.2, 1], [-0.55, -0.42], [-0.1, -0.56]] }, // red cap
      { c: '#f4ecc6', p: [[1.02, -0.2], [0.95, -0.58], [0.6, -0.95], [0.2, -1.05], [0.05, -0.8, 1], [0.28, -0.6], [0.6, -0.48], [0.68, -0.25], [0.66, 0.05], [0.7, 0.18], [0.82, 0.06], [0.88, -0.15, 1]] }, // cream forehead running down in front of the eye
      { c: '#f4ecc6', p: [[0.7, 0.18], [0.82, 0.32], [0.88, 0.62], [0.55, 0.96], [0.0, 0.92], [-0.3, 0.62, 1], [0.05, 0.42], [0.45, 0.3]] }, // cream throat
    ],
    dark: 1, eye: { iris: W },
    bill: { L: 0.85, D: 0.3 },
    wing: { c: K, fm: [[W, 0.66, 0.05, 0.13, 0.36]], marks: [[W, 0.58, 0.62, 0.2, 0.2]] },
    tail: { c: K, len: 21, w0: 6, w1: 2.5, end: 'point', droop: -10 },
    fit: [0.95, 0],
  },
  varied_thrush: {
    bw: 27, bh: 21.5, hr: 14.5, leg: 11, legW: 1.8, legC: '#c9966a',
    body: '#57677c', marks: [under('#e8872f'), [K, 0.6, 0.1, 0.1, 0.8, -22], ['#eae3d8', -0.72, 0.62, 0.4, 0.3]],
    hc: '#57677c', hm: [['#e8872f', 0.55, 0.85, 0.85, 0.5], [K, 0.3, -0.05, 0.8, 0.2, 5], ['#e8872f', -0.35, -0.4, 0.5, 0.09, 10]], dark: 1,
    bill: { L: 0.6, D: 0.26, c: '#3a3432' },
    wing: { c: '#4a5868', fm: [['#e8872f', 0.42, 0.0, 0.04, 0.46, 4], ['#e8872f', 0.56, 0.06, 0.04, 0.46, 4]], // two clean orange bars across the coverts
      marks: [['#e8872f', 0.28, 0.25, 0.04, 0.5, 15], ['#e8872f', 0.42, 0.4, 0.04, 0.45, 15], ['#e8872f', 0.72, 0.68, 0.25, 0.08]] },
    tail: { c: '#4a5868', len: 19, w0: 5.6, w1: 5.4, end: 'square' },
  },
  western_tanager: {
    bw: 26, bh: 20, hr: 14.5, tilt: 18, hx: 0.8, legC: '#6b7078',
    body: '#f5d02c', marks: [[K, -0.15, -0.8, 1.0, 0.42, -4]], // black back
    // a red wash over the face and forehead, feathering out through orange into the yellow nape and throat (not rings: the fade sits on the back and lower edge only)
    hc: '#f5d02c', hm: [
      { c: '#f4a22c', p: wash(0.17, 0) },
      { c: '#e5482a', p: wash(0) },
    ],
    bill: { L: 0.56, D: 0.4, c: '#e0c48a' },
    wing: { c: K, marks: [['#f5d02c', 0.17, -0.05, 0.085, 0.62, 15], [W, 0.4, 0.3, 0.045, 0.52, 15]] }, // broad yellow upper bar, white lower bar
    tail: { c: K, len: 21 },
  },
  spotted_towhee: { // a big long-tailed sparrow: black hood and back with white spots, rufous flanks, white belly, red eye
    bw: 27, bh: 19, hr: 14.5, tilt: 18, leg: 10, legC: '#b89482', hx: 0.82, hy: 0.58, fit: [0.92, 6],
    body: '#2b2727', marks: [under(W), ['#c55a26', -0.2, 0.5, 0.72, 0.34, -6], [K, 0.85, 0.0, 0.38, 0.85], ...spots(W, -0.35, -0.62, 0.35, 0.18, 4, 0.06, 0.05)],
    hc: '#2b2727', dark: 1, eye: { iris: '#c8202a' },
    bill: { L: 0.5, D: 0.4, c: '#2b2727' },
    wing: { c: '#2b2727', marks: [...spots(W, 0.42, 0.05, 0.35, 0.45, 9, 0.05, 0.045), [W, 0.3, 0.32, 0.03, 0.42, 15]] },
    tail: { c: '#2b2727', len: 33, w0: 5, w1: 5.6, end: 'round', droop: 6, marks: [[W, 0.92, 0.8, 0.14, 0.32], [W, 0.92, -0.8, 0.14, 0.32]] },
  },
  bushtit: { // a tiny plain grey puffball: stubby bill, warm brown cap, pale throat, long thin tail
    bw: 20.5, bh: 18.5, hr: 16, tilt: 20, leg: 8, hx: 0.66, hy: 0.6, legC: '#4a4642',
    body: '#959690', marks: [under('#e4e0d4')],
    hc: '#a3a39c', hm: [cap('#9a6a3e', -0.28, 4), ['#b08e6a', -0.2, 0.18, 0.42, 0.3], ['#f4f1e8', 0.55, 0.85, 0.62, 0.44]],
    bill: { L: 0.26, D: 0.3 },
    wing: { c: '#7c7d76', marks: [['#696a63', 0.85, 0.1, 0.3, 0.55]] },
    tail: { c: '#74756e', len: 35, w0: 4.8, w1: 5.4, end: 'round', droop: 6 }, // long but soft and full, not a stick
    fit: [1, 5],
  },
  red_breasted_nuthatch: { // smaller and rustier: black cap, white eyebrow, black line through the eye, rusty orange underparts
    bw: 21, bh: 15.5, hr: 13, tilt: 12, leg: 6, hx: 0.92, hy: 0.42, legC: '#5a5450',
    body: '#6f86a0', marks: [under('#d4692a', 1.2), ['#c45a24', -0.7, 0.6, 0.4, 0.34]],
    hc: W, hm: [cap(K, -0.58, -4), { c: K, p: [[-1.0, -0.1, 1], [-0.4, -0.26], [0.2, -0.32], [0.95, -0.1, 1], [0.2, 0.12], [-0.4, 0.18]] }, ['#de7a3a', 0.35, 1.0, 0.8, 0.4]],
    bill: { L: 0.78, D: 0.27, c: '#3a3d42', c2: '#8a9098', droop: -0.04 },
    wing: { c: '#64798f', marks: [['#4b5c6e', 0.82, 0.15, 0.25, 0.5]] },
    tail: { c: '#64798f', len: 12, w0: 4.6, w1: 4.8, end: 'square', droop: -2, marks: [[K, 0.75, 0.62, 0.3, 0.4], [W, 0.9, 0.8, 0.12, 0.22]] },
  },
  black_headed_grosbeak: { // black head, dull cinnamon breast and collar, lemon belly centre, black wings with bold white patches, a huge pale conical bill
    bw: 25, bh: 19.5, hr: 15.5, tilt: 26, leg: 8, legC: '#7a8a9a', fit: [0.94, 6],
    body: '#b8703f', marks: [['#f0dc5c', -0.1, 0.86, 0.5, 0.3, -4], [K, -0.1, -0.92, 0.95, 0.3], ...spots('#b8703f', -0.25, -0.8, 0.45, 0.1, 4, 0.1, 0.03)],
    hc: K, dark: 1, hm: [['#b8703f', -0.98, 0.55, 0.3, 0.45]], eye: { ring: W },
    bill: { x: 0.8, L: 0.9, D: 0.9, uf: 0.56, c: '#b9ab8e', c2: '#e6dcc2', arch: 0.06, front: 1 }, lining: K, // heavy pale-horn cone set deep into the face
    wing: { c: K, marks: [[W, 0.2, -0.02, 0.06, 0.56, 15], [W, 0.38, 0.3, 0.045, 0.52, 15], [W, 0.6, 0.58, 0.1, 0.09], ...[0.2, 0.42, 0.64].map((y) => [W, 0.88, y - 0.05, 0.05, 0.035])], // two clean white bars, a small primary patch, white-tipped tertials
      fm: [[W, 0.2, -0.05, 0.05, 0.42, 8], [W, 0.36, 0.1, 0.04, 0.46, 8], [W, 0.7, -0.12, 0.1, 0.14], ...[0.55, 0.75, 0.92].map((x) => [W, x, 0.4 + (x - 0.55) * -0.6, 0.035, 0.05])] }, // flight: bars across the coverts, a white patch at the base of the primaries, spots on the trailing edge
    tail: { c: K, len: 23, w0: 5.4, w1: 5, end: 'notch', marks: [[W, 0.9, 0.75, 0.14, 0.3], [W, 0.9, -0.75, 0.14, 0.3]] },
  },
  northern_flicker: { // red-shafted (western) form: a big brown ground woodpecker, black-barred back, buff breast with round black spots, black crescent bib, grey face, brown crown, red moustache (male), white rump, salmon under the wings and tail
    bw: 30, bh: 18.5, hr: 14, tilt: 24, leg: 8, legW: 1.8, legC: '#7a7270', hx: 0.88, hy: 0.5, fit: [0.98, 2],
    body: '#a8896e', marks: [under('#efe2cf', 1.1), ...spots(K, 0.14, 0.56, 0.62, 0.34, 14, 0.065, 0.06), ...bars(K, -0.9, 0.55, 8, -0.72, 0.3, 0.04, 10), [W, -0.98, -0.12, 0.17, 0.32]], // spotted breast, a barred back, the white rump
    band: { c: K, w: 5.5, gap: 1.3, gc: '#efe2cf', a: [40, 140] }, // the black crescent bib, cut round just below the head (see c.band)
    hc: '#a9a5a0', hm: [cap('#a8805e', -0.42, -4), ['#bdb8b2', 0.6, 0.86, 0.5, 0.36],
      { c: '#cf2e22', p: [[1.02, 0.2], [0.6, 0.23], [0.22, 0.27, 1], [0.2, 0.35, 1], [0.6, 0.37], [1.02, 0.36, 1]] }], // the red moustache: short, back from the bill
    bill: { L: 1.08, D: 0.3, c: '#2f2b2a', c2: '#4a4644', droop: 0.1, arch: 0.04 },
    lining: '#e88a70', face: { pupil: 0.85 },
    wing: { c: '#a8896e', fs: 'pt', upOff: '#3a3230', marks: [...bars(K, 0.15, 0.95, 8, 0.1, 0.55, 0.03, 10), ['#3a3230', 0.9, 0.2, 0.18, 0.5]],
      // flight, near wing: the barred brown upperside ending in a clean dark point, the salmon showing only as the shafts of the primaries and one thin straight trailing edge
      fm: [...bars(K, 0.36, 0.64, 5, 0.08, 0.36, 0.018, 12), ['#8e7260', 0.9, 0.1, 0.26, 0.7], ['#6e5646', 1.02, 0.05, 0.16, 0.5],
        ...[-0.14, 0.0, 0.14].map((y, i) => ['#ee9478', 0.84 - i * 0.03, y, 0.22, 0.02, 4]),
        ['#e88a70', 0.8, 0.16, 0.32, 0.05, -10]],
      nl: '#a8896e',
      // far, raised wing: the salmon underside flashing, red shafts, dusky tips
      ffm: [['#e88a70', 0.55, 0.1, 0.75, 1.0], ['#7a5e50', 1.0, 0.1, 0.12, 0.7], ...[[0.88, 0.14], [0.72, 0.33], [0.53, 0.5], [0.32, 0.64]].map(([x, y]) => ['#c9563c', x - 0.08, y - 0.18, 0.02, 0.22, -28])] },
    tail: { c: K, len: 24, w0: 6, w1: 3, end: 'point', droop: 4, marks: [['#e2795c', 0.45, 0, 0.55, 0.07], ['#e2795c', 0.98, 0, 0.12, 0.2]] }, // the red shaft down the black tail
  },
  rufous_hummingbird: { // male: copper-orange back, belly and tail, a flame orange-red gorget, a white breast patch under it
    ...HUMMER, bw: 16.5, bh: 13, hr: 12.2,
    body: '#d4702e', marks: [under('#e8a26a')], band: { c: W, w: 6.5, a: [76, 170] }, // the white bib under the gorget (see c.band)
    hc: '#c4672c', hm: [['#e2301a', 0.48, 0.74, 1.0, 0.68, -10], { c: '#ff7a3a', p: [[0.22, 0.56, 1], [0.55, 0.5], [0.22, 0.6, 1]] }, [W, 0.1, -0.1, 0.07, 0.07]], // one short straight glint high at the back of the gorget
    hback: [{ c: '#e2301a', p: [[0.5, 0.7], [0.0, 0.9], [-0.3, 0.98, 1], [0.15, 0.98], [0.6, 0.9]] }], // the gorget's flared corners, kept above the white bib
    bill: { L: 1.25, D: 0.16 },
    wing: { c: '#4a4744', len: 1.05, w: 0.7, span: 1.2, chord: 0.7 },
    tail: { c: '#cf6a2c', t: 'fan', n: 5, off: 3, len: 13, w0: 4, w1: 4.6, tip: 0.2, ftip: [K, K], end: 'point', droop: 0 },
  },
  california_scrub_jay: { // no crest: blue head, wings and tail, a grey-brown back patch, a dark ear mask under a thin white brow, white throat in a blue streaked necklace, pale grey below
    bw: 27, bh: 18, hr: 15, tilt: 24, leg: 10, legC: K, hx: 0.8, hy: 0.56, fit: [0.9, 8],
    body: '#d6d4cf', marks: [['#8a7b6a', -0.1, -0.72, 1.0, 0.6, -4]],
    band: { c: '#3d6fc4', w: 4.2, gap: 1.8, gc: '#f3f0ea', a: [22, 116] }, // the white throat edged below by the blue necklace (see c.band)
    hc: '#3d6fc4', hm: [
      ['#f3f0ea', 0.62, 0.86, 0.52, 0.42],
      { c: '#3a4054', p: [[0.62, -0.08], [0.3, -0.22], [-0.2, -0.16], [-0.55, 0.02], [-0.4, 0.42], [0.05, 0.46], [0.45, 0.28], [0.7, 0.12]] }, // the dark ear mask back from the eye
      { c: W, p: [[0.72, -0.34, 1], [0.3, -0.42], [-0.25, -0.36], [-0.55, -0.24, 1], [-0.2, -0.28], [0.3, -0.32]] }, // a thin white brow
      ...spots('#2a4f96', 0.5, 0.94, 0.4, 0.1, 7, 0.045, 0.1, 20)], // the streaked necklace
    eye: { shut: '#3a4054', shutInk: '#eef0f4' }, noBlush: 1, // the shut eye a pale line across the dark mask
    bill: { L: 0.64, D: 0.36, c: '#2a2626', arch: 0.06, hook: 0 },
    lining: '#3d6fc4', // in flight the blue wings run right into the body
    wing: { c: '#3d6fc4', dy: 0.14, marks: [['#2f58a6', 0.86, 0.12, 0.28, 0.55]], fm: [['#2f58a6', 0.75, 0.2, 0.4, 0.7]] },
    tail: { c: '#3a6abd', len: 33, w0: 5.2, w1: 5.6, end: 'round', droop: 4 },
  },
  golden_crowned_sparrow: { // a big plain sparrow, bigger, browner and longer-tailed than the white-throated: a golden oval on the forecrown, a broad black stripe from the bill base back over the eye fading into a grey-brown rear crown and nape, a plain grey face blending into a grey-brown throat and breast, brown flanks, a buffy belly, a brown back streaked black, two thin white wing bars, a dusky upper and pale lower bill
    bw: 25.5, bh: 19.5, hr: 15.5, tilt: 20, leg: 8, legC: '#c8a890', hx: 0.74, hy: 0.6, fit: [1.0, 4],
    body: '#86643f', marks: [under('#a89a86', 1.12), oval('#9a7652', -0.3, 0.5, 0.74, 0.38, 0.6), oval('#946e4a', -0.45, 0.42, 0.5, 0.26, 0.6), oval('#cdbf9f', -0.1, 0.9, 0.7, 0.36, 0.6), oval('#e2d6bc', -0.12, 0.96, 0.5, 0.24, 0.85), // the warm grey-brown breast, brown flanks blending softly into the buffy belly
      { c: '#86643f', p: [[1.2, -1.3, 1], [0.86, -0.7], [0.62, -0.34], [0.4, -0.08], [0.16, 0.08], [-0.2, 0.12], [-1.3, 0.1, 1], [-1.3, -1.3, 1]] }, // the brown back, right up behind the head
      ...lstreaks('#3a2a1e', [[0.36, -0.5, 200], [0.12, -0.62, 192], [0.3, -0.22, 205], [-0.1, -0.78, 186], [-0.34, -0.86, 180]], 0.34, 0.1)], // black streaks down it
    hc: '#a89a86', hm: [
      oval('#a4a29c', 0.2, -0.05, 0.86, 0.62, 0.45), oval('#a4a29c', 0.24, -0.1, 0.66, 0.46, 0.5), // a plain grey face, shading softly down into the grey-brown throat (the head's own colour, so no rim shows across the throat)
      { c: '#8a6a48', p: [[-0.2, -1.3, 1], [-0.5, -0.82], [-0.7, -0.5], [-0.74, -0.1], [-0.66, 0.3], [-0.64, 0.66], [-0.7, 1.3, 1], [-1.4, 1.3, 1], [-1.4, -1.3, 1]] }, // the brown nape, running on down into the back
      ...lstreaks('#3a2a1e', [[-0.86, 0.1, 120], [-0.8, 0.5, 112]], 0.3, 0.1),
      { c: '#9c9080', p: [[0.4, -1.3, 1], [0.1, -0.84], [-0.3, -0.72], [-0.6, -0.56], [-0.8, -0.42], [-1.3, -0.5, 1], [-1.3, -1.3, 1]] }, // the grey-brown rear crown
      { c: '#24201d', p: [[0.97, -0.02, 1], [0.86, -0.2], [0.7, -0.32], [0.5, -0.37], [0.3, -0.38], [0.06, -0.37], [-0.2, -0.4], [-0.46, -0.45], [-0.8, -0.52, 1], [-0.54, -0.6], [-0.3, -0.66], [-0.04, -0.72], [0.2, -0.78], [0.4, -0.84], [0.6, -1.3, 1], [1.3, -1.3, 1]] }, // the broad black stripe from the bill base, arching back over the eye and tapering toward the nape...
      { c: '#5a4c3e', o: 0.5, p: [[-0.24, -0.408], [-0.46, -0.45], [-0.8, -0.52, 1], [-0.54, -0.6], [-0.3, -0.66], [-0.24, -0.674]] }, { c: '#9c9080', o: 0.6, p: [[-0.52, -0.462], [-0.8, -0.52, 1], [-0.54, -0.6], [-0.52, -0.605]] }, // ...fading out into the grey-brown rear crown
      { c: '#f2c62c', p: [[0.84, -0.42, 1], [0.66, -0.55], [0.46, -0.62], [0.24, -0.66], [0.02, -0.68], [-0.18, -0.72], [-0.28, -0.82], [-0.22, -0.95], [0.0, -1.3, 1], [0.5, -1.3, 1], [0.66, -0.82], [0.78, -0.6]] }, // the golden oval on the forehead, pointed forward toward the bill, rounded off at the back above the eye with the grey-brown rear crown behind it
      { c: '#ffe27a', o: 0.7, p: [[0.64, -0.66], [0.44, -0.76], [0.22, -0.82], [0.0, -0.86], [0.2, -0.9], [0.44, -0.84]] }], // ...brightest along its top
    ruff: '#9c9080', merge: [{ c: '#86643f', y: -0.2, x: -1.2, x1: -0.62 }, { c: '#a89a86', y: 0.3, x: -0.62 }],
    bill: { L: 0.56, D: 0.42, uf: 0.52, c: '#3e3834', c2: '#cdb9a0' }, // two-tone: a dusky upper and a pale pinkish-horn lower mandible
    wing: { c: '#86603e', marks: SPARROW_WING('#9a6c44', '#3a281c', '#a8784a') },
    tail: { c: '#74563a', len: 32, w0: 4.8, w1: 5.4, end: 'notch', droop: 4 },
  },
  band_tailed_pigeon: { // a big soft-grey wood pigeon: a pinkish-grey head and breast fading to a pale vent, a thin white crescent across the back of the neck over a patch of bronze-green, a yellow bill tipped black, yellow feet, dark wingtips, a tail grey at the base, crossed by a dark band and pale grey on its broad tip
    ...DOVE, bw: 31, bh: 21, hr: 11.5, tilt: 16, leg: 6, legW: 2, legC: '#e6b42a', fit: [0.84, 10],
    body: '#939ba8', marks: [under('#aaa0ac'), oval('#aaa0ac', 0.5, 0.42, 0.7, 0.62, 0.55), ['#a89caa', 0.6, 0.2, 0.45, 0.5, -16], oval('#c2a2b6', 0.62, 0.3, 0.42, 0.44, 0.38), oval('#bab4bc', -0.1, 0.82, 0.62, 0.32, 0.6), oval('#cfccd0', -0.32, 0.9, 0.42, 0.22, 0.7)], // the vinaceous breast with a faint pink-lilac sheen, fading softly into the grey back and down to a pale vent
    hc: '#a59ba8', neck: { c: '#a39cab', flat: 1 }, merge: { c: '#a9a0ac', y: 0.25, x: -0.4 }, // a short soft neck so the small head grows out of the body
    hlow: [{ c: '#7a9466', p: ARC(1.16, 1.46, 112, 174, 1) }, { c: '#97ae7c', o: 0.7, p: ARC(1.19, 1.3, 118, 164, 1) }, ...[[124, 1.34], [141, 1.32], [158, 1.34]].map(([a, r]) => SCALLOP('#52683f', Math.cos(a * D2R) * r, Math.sin(a * D2R) * r, 0.22)), // on the back of the neck: a smooth bronze-green patch with a few darker feather scallops...
      { c: W, p: ARC(1.05, 1.21, 106, 200, 0) }], // ...and right over it, below the head, the thin white crescent across the nape, its ends pointing forward
    eye: { ring: '#c25a66', r: 0.18 },
    bill: { L: 0.94, D: 0.38, c: '#f2c41e', droop: 0.06, mu: [{ c: '#2e2a28', p: [[1.52, -0.6, 1], [1.47, 0.0], [1.5, 0.4, 1], [2.2, 0.4, 1], [2.2, -0.6, 1]] }], ml: [{ c: '#2e2a28', p: [[1.49, -0.2, 1], [1.45, 0.2], [1.48, 0.7, 1], [2.2, 0.7, 1], [2.2, -0.2, 1]] }] }, // the outer third black
    wing: { c: '#959daa', fs: 'pg', len: 1.06, w: 0.92, marks: [['#a3aab6', 0.18, -0.3, 0.3, 0.4], ...[[0.5, -0.42], [0.6, -0.2], [0.7, 0.02]].map(([x, y]) => ['#87909e', x, y, 0.2, 0.08, 4]), { c: '#4e525c', p: [[0.56, 0.14], [0.7, -0.14], [0.86, -0.12], [1.06, 0.06, 1], [0.84, 0.4], [0.62, 0.44]] }], fm: [{ c: '#4e525c', p: [[0.58, -0.6, 1], [1.2, -0.6, 1], [1.2, 0.8, 1], [0.66, 0.8, 1], [0.6, 0.1]] }, ...[0.66, 0.8].map((x) => ({ c: '#6a6e78', p: [[x, 0.02, 1], [x + 0.2, 0.08, 1], [x + 0.2, 0.1, 1], [x, 0.04, 1]] }))] }, // soft grey coverts, the tertials' edges, the blackish primaries tapering to the tip; in flight the dark outer wing cut into separate primary tips
    tail: { c: '#8a929e', len: 33, w0: 3.6, w1: 7.8, end: 'round', droop: 3, marks: [{ c: '#5a606a', p: [[0.5, -1.4, 1], [0.62, -1.4, 1], [0.64, 0.0], [0.62, 1.4, 1], [0.5, 1.4, 1], [0.52, 0.0]] }, { c: '#b9bec6', p: [[0.62, -1.4, 1], [1.3, -1.4, 1], [1.3, 1.4, 1], [0.62, 1.4, 1], [0.64, 0.0]] }, { c: '#9ea4ae', p: [[0.66, -0.4, 1], [1.02, -0.46, 1], [1.02, -0.4, 1], [0.66, -0.34, 1]] }, { c: '#9ea4ae', p: [[0.66, 0.34, 1], [1.02, 0.4, 1], [1.02, 0.46, 1], [0.66, 0.4, 1]] }] }, // a broad fan, narrow at the rump and spreading to a rounded end: grey at the base, a dark band across the middle, a broad pale grey tip with a couple of feather edges
  },

  townsends_warbler: { // a small yellow-and-black warbler: a black crown from the bill to the nape, a black cheek patch framed in yellow with a yellow crescent under the eye, a black bib from the chin onto the upper breast with a level lower edge, a yellow breast with separate black streaks back along the flanks, a white belly, an olive back spotted black, dark grey wings with two white bars and white-edged tertials, white outer tail feathers
    bw: 19, bh: 15, hr: 13, tilt: 26, leg: 8, legW: 1.2, legC: '#4a4644', hx: 0.8, hy: 0.58,
    body: '#6e8a3c', marks: [BELOW_WING('#f4d62a'), oval('#f6f3e8', -0.3, 0.9, 0.62, 0.34, 1), oval('#f6f3e8', 0.06, 0.96, 0.5, 0.22, 0.8), // the yellow underparts, their edge curving up under the wing's lower edge (no seam), the lower belly and vent clean white
      ...lstreaks(K, TOWN_FLANK, 0.32, 0.1), // separate black streaks from the side of the breast back along the flank under the wing
      ...spots('#2e3420', 0.0, -0.84, 0.36, 0.1, 4, 0.06, 0.045)], // a few black spots on the olive back
    hc: '#f2d22a', dark: 1, noBlush: 1, hm: [
      { c: '#6e8a3c', p: [[-0.6, -0.5, 1], [-0.78, -0.2], [-0.86, 0.1], [-0.86, 0.5, 1], [-1.3, 0.6, 1], [-1.3, -0.6, 1]] }, // the olive nape, so the black crown doesn't run round the back of the head as a band
      { c: K, p: TOWN_CROWN }, // the black crown, right down to the bill
      { c: K, p: TOWN_CHEEK }, // the black cheek patch, framed by the yellow eyebrow above and the yellow stripe below that runs round behind it into the yellow side of the neck
      { c: '#f2d22a', p: TOWN_CRESC },
      { c: K, p: TOWN_BIB }], // the black chin and throat (starting just below the bill, so an open bill can't read as a gaping black mouth)
    hlow: [{ c: K, p: TOWN_BIB }], // the bib carried on down over the upper breast to a level, slightly ragged lower edge
    merge: [{ c: K, y: 0.5, x: -0.12 }, { c: '#f2d22a', y: 0.5, x: -0.5, x1: -0.12 }],
    bill: { L: 0.56, D: 0.22, c: '#262428' },
    wing: { c: '#5a6258', marks: [oval('#6e8a3c', 0.1, -0.48, 0.42, 0.42, 0.8), oval('#6e8a3c', 0.3, -0.62, 0.36, 0.3, 0.5), STRAP(W, 0.3, -1.0, 0.31, 0.2, 0.075, 0.03), STRAP(W, 0.48, -1.0, 0.48, 0.4, 0.075, 0.035), [W, 0.74, -0.3, 0.16, 0.03, 4], [W, 0.8, -0.1, 0.14, 0.03, 4], ['#454a4c', 0.86, 0.22, 0.24, 0.4]],
      fm: [oval('#6e8a3c', 0.14, -0.2, 0.3, 0.3, 0.8), { c: W, p: [[0.06, -0.12, 1], [0.3, -0.18], [0.56, -0.14, 1], [0.3, -0.1]] }, { c: W, p: [[0.08, 0.1, 1], [0.34, 0.04], [0.62, 0.08, 1], [0.34, 0.14]] }] }, // flight: olive coverts, two white bars running out along the wing
    tail: { c: '#4e5258', t: 'fan', n: 5, len: 17, w0: 3.8, w1: 4.6, tip: 0, om: [{ c: W, p: [[0.36, -0.15, 1], [0.6, -0.42], [0.9, -0.36, 1], [0.9, 0.5, 1], [0.36, 0.5, 1]] }], um: [{ c: W, p: [[0.3, 0.2, 1], [0.6, -0.2], [0.94, -0.3, 1], [0.94, 1.4, 1], [0.3, 1.4, 1]] }], droop: 6 }, // cut as feathers, narrowing into the rump with rounded tips; a white panel in the outer feathers, showing along the lower edge of the folded tail and on both sides when it spreads in flight
  },


  // ───────── desert_canyon ─────────
  gambels_quail: {
    bw: 27, bh: 23, hr: 12.5, tilt: 10, leg: 8, legC: '#6a6a6a', hx: 0.76, hy: 0.74, neck: { c: '#8d98a1' }, fit: [1, -4],
    body: '#8d98a1', marks: [under('#ead9b4'), [K, 0.25, 0.95, 0.32, 0.22], ['#9a4a2a', -0.2, 0.42, 0.68, 0.3, -5], ...bars(W, -0.6, 0.1, 4, 0.42, 0.2, 0.03, -25)],
    hc: '#8d98a1', hm: [cap('#9a4a2a', -0.45), [W, 0.2, -0.45, 0.9, 0.07, 3], [W, 0.48, 0.36, 0.78, 0.74], [K, 0.55, 0.4, 0.66, 0.62]], dark: 1,
    crest: { t: 'topknot', c: K },
    bill: { L: 0.34, D: 0.36, arch: 0.05, droop: 0.06 },
    wing: { c: '#7f8a8f', marks: [['#a8937c', 0.7, 0.3, 0.4, 0.5]] },
    tail: { c: '#76828a', len: 14, w0: 6, w1: 5, end: 'round', droop: 4 },
  },
  white_winged_dove: {
    ...DOVE, legC: '#d0504a', fit: [0.92, 9],
    body: '#a7a29c', marks: [under('#bdb8b2')],
    hc: '#aaa59f', hm: [[K, 0.08, 0.42, 0.2, 0.075, -14]], // the black cheek mark
    eye: { ring: '#3f9ee0', iris: '#e2622a', r: 0.22 },
    bill: { L: 0.62, D: 0.2, droop: 0.06 },
    lining: '#9d8f7f',
    // folded: one clean white bar along the lower edge, dark primaries; in flight: dark flight feathers behind one long white stripe
    wing: { c: '#9d8f7f', fs: 'pt', fm: [['#4a423c', 0.78, 0.42, 0.52, 0.42, -6], ['#4a423c', 1.0, 0.1, 0.2, 0.5], { c: W, p: [[0.04, -0.02], [0.4, -0.16], [0.8, -0.14], [0.98, -0.04, 1], [0.78, -0.02], [0.4, 0.0], [0.04, 0.1]] }], marks: [['#4a423c', 0.92, 0.0, 0.25, 0.6], { c: W, p: [[0.05, 0.62], [0.4, 0.5], [0.78, 0.36], [0.86, 0.4, 1], [0.66, 0.62], [0.3, 0.8], [0.05, 0.78]] }] },
    tail: { c: '#8f8272', len: 19, w0: 4.4, w1: 7, end: 'round', droop: 6, marks: [[W, 0.98, 0.8, 0.3, 0.46], [W, 1.0, -0.86, 0.16, 0.24], [K, 0.68, 0.8, 0.05, 0.36]] }, // short, rounded, white corners
  },
  lesser_goldfinch: {
    bw: 21, bh: 18, hr: 16, leg: 8,
    body: '#7f8c3c', marks: [under('#f3d43a')],
    hc: '#f3d43a', hm: [['#7f8c3c', -0.8, 0.2, 0.45, 0.7], cap(K, 0.14, 4)], dark: 1,
    bill: { L: 0.42, D: 0.42, c: '#9a948a' },
    wing: { c: K, marks: [[W, 0.5, 0.42, 0.11, 0.25], [W, 0.3, 0.25, 0.03, 0.4, 15]] },
    tail: { c: K, len: 14, end: 'fork', w1: 5 },
  },
  cactus_wren: {
    bw: 26, bh: 19, hr: 14.5, tilt: 18, legC: '#8a7a6a',
    body: '#9a6f48', marks: [under('#f3e9d6'), ['#e3b98a', -0.5, 0.65, 0.5, 0.3], ...spots(K, 0.72, 0.15, 0.36, 0.6, 11, 0.07, 0.07), ...spots('#3a3432', 0.0, 0.75, 0.6, 0.22, 6, 0.05, 0.05)],
    hc: '#f1e8d8', hm: [cap('#7a4a2c', -0.38), ['#7a4a2c', -0.3, -0.06, 0.75, 0.1, 8], ...spots('#5a4a3a', 0.35, 0.62, 0.5, 0.3, 5, 0.04, 0.04)],
    eye: { iris: '#b8432a' },
    bill: { L: 0.8, D: 0.26, c: '#4a4440', droop: 0.14, arch: 0.04 },
    wing: { c: '#8a6444', marks: [...spots('#f1e8d8', 0.45, -0.1, 0.42, 0.6, 9, 0.07, 0.02, 10), ...bars('#3a3028', 0.62, 0.95, 4, 0.3, 0.5, 0.014, 8)] },
    tail: { c: '#8a6444', len: 22, w0: 5.5, w1: 6, end: 'round', droop: -4, marks: [...bars('#3a3028', 0.2, 0.86, 5, 0, 1.3, 0.03), [W, 1, 0, 0.07, 1.3]] },
  },
  gila_woodpecker: {
    ...WOODPECKER,
    body: '#cbb391', marks: [['#d9c6a6', 0.3, 0.8, 0.9, 0.5], { c: '#f2ede0', p: [[0.75, -1.2], [0.7, -0.62], [0.2, -0.42], [-0.4, -0.3], [-1.1, -0.1], [-1.2, -1.2, 1]] }, ...bars(K, -0.95, 0.62, 9, -0.75, 0.32, 0.034, 8)], // zebra-barred back, plain tan below
    hc: '#cbb391', hm: [['#d6281e', 0.1, -0.86, 0.34, 0.2]], // plain tan head, a small red cap (male)
    bill: { L: 0.9, D: 0.28 },
    wing: { c: '#f2ede0', marks: bars(K, 0.02, 0.98, 12, 0, 1.2, 0.03, 5), fm: [...bars(K, 0.0, 0.5, 6, 0, 1.2, 0.035, 0), [K, 0.8, 0, 0.26, 1.2], [W, 0.72, -0.1, 0.07, 0.12]] }, // barred coverts, black primaries with the white flash
    tail: { c: K, len: 20, w0: 6, w1: 2.5, end: 'point', droop: -10, marks: bars(W, 0.15, 0.7, 4, 0, 0.6, 0.04) },
    fit: [0.95, 0],
  },
  costas_hummingbird: {
    ...HUMMER, bw: 15.5, bh: 12.5, hr: 12.2,
    body: '#5aa37a', marks: [under('#f3f0e6'), ['#a5cfae', -0.1, 0.62, 0.5, 0.25, -10]],
    hc: '#7b3fc4', hm: [['#5aa37a', -0.8, -0.1, 0.5, 0.95], [W, -0.15, 0.2, 0.3, 0.14, -30]],
    hback: [{ c: '#7b3fc4', p: [[0.5, 0.6], [-0.1, 0.9], [-0.85, 1.55, 1], [0.0, 1.3], [0.7, 1.0]] }],
    bill: { L: 1.2, D: 0.16 },
    wing: { c: '#4a4744', len: 1.05, w: 0.7, span: 1.2, chord: 0.7 },
    tail: { c: '#4a5a52', len: 11, w0: 4, w1: 4.5, end: 'round', droop: 0 },
  },
  vermilion_flycatcher: {
    bw: 22, bh: 17, hr: 15.5, tilt: 40, leg: 6, hx: 0.85, hy: 0.5, legC: K, legW: 1.3,
    body: '#e9331f', marks: [['#4c3b33', -0.5, -0.65, 0.9, 0.5]],
    hc: '#e9331f', hm: [{ c: '#4c3b33', p: [[0.7, -0.1], [0.45, -0.26], [0.1, -0.22], [-0.45, -0.3], [-0.85, -0.5], [-1.2, -0.2, 1], [-1.2, 1.0, 1], [-0.8, 1.0], [-0.65, 0.3], [-0.3, 0.0], [0.1, 0.0], [0.45, 0.04]] }], dark: 1, // a thin dark line through the eye running back into the brown nape
    crest: { t: 'point', c: '#e9331f', len: 0.42, ang: 62, w: 0.6 },
    bill: { L: 0.5, D: 0.2 },
    wing: { c: '#4c3b33', marks: [['#6a564a', 0.3, 0.3, 0.03, 0.4, 15]] },
    tail: { c: '#4c3b33', len: 20, w0: 5, w1: 5, droop: 0 },
  },
  greater_roadrunner: {
    bw: 28, bh: 16, hr: 14, tilt: 8, leg: 19, legC: '#8a8a86', legW: 2.2, hx: 1.02, hy: 0.85, neck: { c: '#e9dfc8' },
    body: '#6b5a48', marks: [under('#efe6d2'), ...spots('#4a3c30', 0.78, -0.1, 0.3, 0.7, 8, 0.03, 0.12, -70)],
    hc: '#e9dfc8', hm: [cap('#4a3c30', -0.45), ...spots('#4a3c30', -0.3, 0.55, 0.5, 0.3, 4, 0.1, 0.03, 0), ['#5aa6d6', -0.05, -0.15, 0.25, 0.09], ['#e8762a', -0.42, -0.12, 0.16, 0.09]],
    crest: { t: 'fan', c: '#4a3c30', n: 4, len: 0.75, from: 25, to: 80, w: 0.16 },
    eye: { iris: '#e8d24a' },
    bill: { L: 1.45, D: 0.46, uf: 0.58, c: '#4e4844', c2: '#8a827a', droop: 0.14 }, // long, heavy, slightly hooked
    wing: { c: '#5a4a3c', marks: spots('#e9dfc8', 0.5, 0, 0.45, 0.8, 12, 0.1, 0.012, 0) },
    tail: { c: '#4a4038', len: 42, w0: 5, w1: 5.5, end: 'round', droop: -46, marks: [[W, 1, 0, 0.05, 1.3], ['#6b5a48', 0.5, -0.8, 0.5, 0.3]] },
    fit: [0.8, 6],
  },

  curve_billed_thrasher: { // a long, plain grey-brown thrasher: long tail, faint blurry breast spots, a long down-curved black bill and a fierce orange eye
    bw: 28, bh: 17.5, hr: 14, tilt: 20, leg: 12, legC: '#5a5450', hx: 0.86, hy: 0.6, fit: [0.84, 8],
    body: '#8d857b', marks: [under('#cfc5b5'), ...spots('#8a8074', 0.35, 0.62, 0.5, 0.3, 9, 0.09, 0.07)],
    hc: '#8d857b', hm: [['#cfc5b5', 0.62, 0.86, 0.55, 0.4], ['#6f675e', 0.05, 0.05, 0.6, 0.12, 4]],
    eye: { iris: '#f2861a', r: 0.22 },
    bill: { L: 1.6, D: 0.3, c: '#2e2a28', droop: 0.9, arch: 0.24 },
    wing: { c: '#7b746b', marks: [['#c2b8a8', 0.36, 0.3, 0.03, 0.42, 15], ['#c2b8a8', 0.56, 0.42, 0.03, 0.36, 15]] },
    tail: { c: '#6a635b', len: 33, w0: 5, w1: 5.8, end: 'round', droop: 4, marks: [['#e2d8c6', 1, 0.62, 0.1, 0.34], ['#e2d8c6', 1, -0.62, 0.1, 0.34]] },
  },
  verdin: { // a tiny grey desert tit-like bird: bright yellow face and throat, chestnut shoulder patch, short sharp bill
    bw: 19, bh: 16, hr: 14.5, tilt: 22, leg: 7, legC: '#4a4642', legW: 1.3, hx: 0.74, hy: 0.6,
    body: '#9b9d99', marks: [under('#e2e2da')],
    hc: '#f2cc22', hm: [['#9b9d99', -0.92, 0.4, 0.42, 0.72, 6], ['#f8dc52', 0.6, 0.76, 0.55, 0.4], ['#8a6e1a', 0.8, -0.02, 0.22, 0.09]],
    bill: { L: 0.56, D: 0.24, c: '#3a3836' },
    wing: { c: '#868884', marks: [['#c0461e', 0.18, -0.26, 0.4, 0.52], ['#a6a8a4', 0.6, 0.4, 0.03, 0.4, 15]] },
    tail: { c: '#7a7c78', len: 19, w0: 3.8, w1: 3.8, end: 'square', droop: 4 },
  },
  pyrrhuloxia: { // the desert's grey cardinal: silver-grey with a red face, a red stripe down the front, a tall red-tipped crest and a stubby yellow parrot bill
    bw: 25, bh: 19.5, hr: 15, tilt: 28, leg: 9, legC: '#8a7a6a', hx: 0.74, hy: 0.58,
    body: '#9c9da1', marks: [under('#bdb9b3'), { c: '#d8283c', p: [[0.92, 0.2, 1], [0.62, 0.62], [0.2, 0.9], [-0.3, 0.98, 1], [0.1, 0.72], [0.45, 0.42]] }],
    hc: '#9c9da1', hm: [{ c: '#d8283c', p: [[0.98, -0.3, 1], [0.6, -0.36], [0.36, 0.1], [0.4, 0.62], [0.72, 1.0, 1], [1.02, 0.5]] }],
    crest: { t: 'point', c: '#9c9da1', tip: '#d8283c', len: 1.45, ang: 30, w: 0.34, x: 0.0, back: [26, 0.62] },
    eye: { ring: '#9c9da1' },
    bill: { L: 0.44, D: 0.74, c: '#f4c62a', c2: '#e2ae1a', hook: 0.24, uf: 0.6, arch: 0.1 }, // stubby and parrot-curved
    wing: { c: '#8a8b8f', marks: [['#d0404e', 0.55, 0.74, 0.62, 0.16, 4], ['#d0404e', 0.96, 0.35, 0.16, 0.45, 10]], fm: [['#d0404e', 0.6, 0.9, 0.5, 0.14, 4], ['#d0404e', 0.95, 0.3, 0.2, 0.6, 8]] }, // soft red edging, no bars
    tail: { c: '#86787b', len: 30, w0: 4.8, w1: 5.6, end: 'round', droop: 6, marks: [['#c8303f', 0.62, 1.02, 0.6, 0.24], ['#c8303f', 0.62, -1.02, 0.6, 0.24], ['#b83a48', 1.0, 0, 0.12, 0.7]] }, // long, rounded and graduated like the cardinal's: grey down the middle, red along the edges and tip
  },
  phainopepla: { // a slim, glossy blue-black silky-flycatcher: ragged shaggy crest, red eye, long tail, white wing windows that only show in flight
    bw: 24, bh: 16, hr: 13.5, tilt: 34, leg: 8, legC: K, legW: 1.4, hx: 0.8, hy: 0.55, fit: [0.92, 6],
    body: '#24222c', marks: [['#4a4c66', 0.55, -0.15, 0.32, 0.5, -30], ['#6878c0', 0.62, -0.3, 0.12, 0.34, -30], ['#3a3c54', -0.1, -0.55, 0.55, 0.16, -6]],
    hc: '#24222c', hm: [['#4a4c66', -0.3, -0.48, 0.45, 0.14, -18]], dark: 1,
    crest: { t: 'fan', c: '#24222c', n: 5, len: 1.05, from: 8, to: 62, w: 0.17 },
    eye: { iris: '#e0202a', r: 0.22 },
    bill: { L: 0.42, D: 0.24, c: '#1c1a20' },
    wing: { c: '#211f28', fm: [{ c: W, p: [[0.56, -0.3], [0.86, -0.3], [0.94, -0.12], [0.88, 0.06], [0.64, 0.24], [0.54, 0.0]] }], marks: [['#3a3c54', 0.3, -0.25, 0.3, 0.2], ['#5a6ab0', 0.35, -0.42, 0.42, 0.07, 6], ['#eef0f6', 0.55, 0.42, 0.27, 0.14, -36]] }, // a blue gloss along the folded wing, and the white window just peeking at its lower edge
    tail: { c: '#1e1c24', len: 31, w0: 4.4, w1: 5.4, end: 'round', droop: 2 },
  },
  inca_dove: { // a small long-tailed ground dove: grey-brown scaled all over with dark feather edges, a paler pinkish-buff breast, a red eye, rusty-chestnut flight feathers and white tail edges that only show in flight
    ...DOVE, bw: 26, bh: 18, hr: 11.5, tilt: 14, leg: 5.5, legC: '#cf7b7e', fit: [0.88, 10],
    body: '#a89a8a', marks: [under('#d8c5b6'), ['#cdb3a6', 0.6, 0.3, 0.42, 0.36, -16], ...scales('#6f6157', 0.12, 0.0, 1.05, 0.98, 0.34, 0.2, -0.6, 1.75)],
    hc: '#aea79e', hm: [['#d4c6b8', 0.62, 0.64, 0.5, 0.42], ...scales('#7a6c62', -0.3, -0.2, 0.66, 0.6, 0.36, -0.5, -0.3, 1.0)],
    eye: { iris: '#c8302a', r: 0.19 },
    bill: { L: 0.5, D: 0.2, c: '#3a3432', droop: 0.06 },
    wing: { c: '#9a8b7b', fs: 'pt', marks: [...scales('#54473d', 0.42, 0.05, 0.5, 0.7, 0.24, 0.3, 0.0, 1.2), ['#7f6f61', 0.94, 0.1, 0.22, 0.55], ['#a9532e', 0.78, 0.62, 0.22, 0.08, 6]], // the rusty primaries only peep out at the lower edge
      fm: [['#b4572c', 0.74, 0.18, 0.42, 0.78], ['#4e4038', 1.0, 0.1, 0.12, 0.62], ...scales('#5e5046', 0.24, 0.0, 0.22, 0.55, 0.22, 0.15, -0.1, 0.8)], nl: '#9a8b7b', fmTop: [['#b4572c', 0.22, 0.5, 0.2, 0.42], ...scales('#5e5046', 0.06, -0.12, 0.18, 0.4, 0.2, 0.1, -0.1, 0.8)] }, // flight: the chestnut primaries with dark tips; the root of the wing scaled like the coverts with rufous on its trailing edge (a plain grey oval there reads as a skirt)
    tail: { c: '#8e8070', len: 31, w0: 4.2, w1: 4.6, end: 'round', droop: 3, marks: [[W, 0.6, 0.86, 0.74, 0.32], [W, 0.62, -0.92, 0.7, 0.2]] }, // long and graduated to a point, white down both edges (broad along the lower one)
  },
  hooded_oriole: { // a slim, long-tailed oriole: golden-yellow hood and underparts, a black mask and throat from the bill down onto the upper breast, black back, black wings with a broad white upper bar and a thin lower one, a long slightly down-curved bill
    bw: 25, bh: 16, hr: 13.4, tilt: 30, leg: 8, hx: 0.86, hy: 0.52, legC: '#5a646e', fit: [0.9, 6],
    body: '#f4bd2e', marks: [{ c: K, p: [[0.62, -1.1], [0.5, -0.66], [0.1, -0.5], [-0.5, -0.5], [-1.1, -0.3], [-1.1, -1.1]] }, { c: K, p: [[1.06, -0.66], [1.0, 0.08], [0.8, 0.48, 1], [0.58, 0.16], [0.46, -0.56]] }], // a black back showing above the wing; the bib carried on down the breast
    hc: '#f5b12c', dark: 1, hm: [{ c: K, p: [[1.1, -0.36, 1], [0.76, -0.44], [0.4, -0.44], [0.16, -0.3], [0.12, 0.0], [0.2, 0.5], [0.26, 1.25, 1], [1.25, 1.25, 1], [1.15, 0.3]] }], // the black mask and throat bib: up through the lores to the forehead, round the eye, straight down behind it to the throat
    bill: { L: 0.96, D: 0.26, c: '#2e2c2e', c2: '#8794a2', droop: 0.18, arch: 0.05 },
    wing: { c: K, marks: [{ c: W, p: [[0.06, -1.15, 1], [0.3, -1.15, 1], [0.26, -0.5], [0.19, -0.04, 1], [0.12, -0.5]] }, [W, 0.5, 0.36, 0.03, 0.42, 20], ['#ece8dc', 0.68, 0.64, 0.28, 0.06]], fm: [[W, 0.3, -0.18, 0.08, 0.42, 8], [W, 0.46, 0.0, 0.035, 0.44, 8], ['#3a3838', 0.88, 0.1, 0.2, 0.6]] }, // two white bars across the wing, a long upper one along the covert edge and a thin one parallel below it, pale tertial edges
    tail: { c: K, len: 30, w0: 4.4, w1: 4.8, end: 'round', droop: 4, marks: [[W, 0.99, 0.8, 0.05, 0.22], [W, 0.99, -0.8, 0.05, 0.22]] },
  },
  gilded_flicker: { // the saguaro's flicker: a bright cinnamon crown, a grey face (a red moustache on the male), a black crescent bib, buff-white breast with round black spots, a pale lightly barred grey-brown back, white rump, and yellow ("gilded") under the wings and tail
    bw: 27, bh: 17, hr: 13.4, tilt: 34, leg: 7, legW: 1.7, legC: '#7a7270', hx: 0.9, hy: 0.46, fit: [0.95, 2],
    body: '#b4a38c', marks: [under('#f1e9db', 1.12), ...spots(K, 0.2, 0.58, 0.6, 0.32, 14, 0.06, 0.055), ...bars('#5a4a3c', -0.86, 0.5, 6, -0.74, 0.24, 0.026, 10), [W, -0.98, -0.12, 0.17, 0.32]], // round black spots on the breast (as the northern flicker's), a fine barred back, the white rump
    band: { c: K, w: 5.2, gap: 1.3, gc: '#ebe5da', a: [40, 140], ca: [104, 168] }, // the black crescent bib, cut round just below the head (see c.band); on the saguaro (ca) only the front crescent on the upper breast, not a collar round the nape
    hc: '#a9a6a2', hm: [cap('#b8693a', -0.3, -4), ['#bebbb5', 0.6, 0.86, 0.5, 0.36],
      { c: '#d02c22', p: [[0.84, 0.37, 1], [0.5, 0.38], [0.24, 0.4, 1], [0.15, 0.445], [0.24, 0.49, 1], [0.5, 0.5], [0.84, 0.5, 1]] }], // the red moustache (male; always last, the female leaves it off): a straight bar from just under the base of the lower bill (a sliver of grey between, never touching the gape, or it reads as a lipsticked mouth) running back level with the gape to below the rear of the eye, tapering a little to a rounded end
    bill: { L: 1.0, D: 0.29, c: '#2f2b2a', c2: '#4a4644', droop: 0.08, arch: 0.04 },
    lining: '#f2c23a', face: { pupil: 0.85 }, noBlush: 1, // no pink cheek on the male: over the red moustache it smears into a mouth (the female keeps it)
    wing: { c: '#ab9a84', fs: 'pt', upOff: '#3e3530', marks: [...bars('#5a4a3c', 0.2, 0.86, 6, 0.1, 0.5, 0.022, 10), ['#3e3530', 0.92, 0.2, 0.17, 0.48], ['#f2c23a', 0.88, 0.36, 0.13, 0.018, 4]], // the folded primaries dark, one gold shaft line showing
      // flight, near wing: the barred brown upperside ending in a dark point, gold only along the shafts and a thin trailing edge
      fm: [...bars('#5a4a3c', 0.36, 0.64, 5, 0.08, 0.36, 0.018, 12), ['#8e7e6a', 0.9, 0.1, 0.26, 0.7], ['#6e5e50', 1.02, 0.05, 0.16, 0.5],
        ...[-0.14, 0.0, 0.14].map((y, i) => ['#f6cc4a', 0.84 - i * 0.03, y, 0.22, 0.02, 4]), ['#f2c23a', 0.8, 0.16, 0.32, 0.05, -10]],
      nl: '#b4a38c',
      // far, raised wing: the gold underside flashing, darker gold shafts, dusky tips
      ffm: [['#f2c23a', 0.55, 0.1, 0.75, 1.0], ['#7a6a58', 1.0, 0.1, 0.12, 0.7], ...[[0.88, 0.14], [0.72, 0.33], [0.53, 0.5], [0.32, 0.64]].map(([x, y]) => ['#d8a020', x - 0.08, y - 0.18, 0.02, 0.22, -28])] },
    tail: { c: K, len: 22, w0: 5.6, w1: 3, end: 'point', droop: 4, marks: [['#f2c23a', 0.45, 0, 0.55, 0.07], ['#f2c23a', 0.98, 0, 0.12, 0.2]] }, // the gold shaft down the black tail
  },
  black_throated_sparrow: { // a neat grey desert sparrow: a slate-grey head with a bold white eyebrow and a white stripe from the bill down the side of the throat, a crisp black bib from the chin onto the breast, black lores, a plain grey-brown back, clean white underparts washed grey-buff on the flanks, a blackish tail edged white
    noTuft: 1, bw: 21, bh: 17.5, hr: 14.5, tilt: 24, leg: 8, legC: '#5e5a58', hx: 0.76, hy: 0.6,
    body: '#8b857e', marks: [under('#f3f0ea', 1.12), oval('#d6cfc4', -0.4, 0.46, 0.6, 0.3, 0.7), oval('#c9c1b6', -0.55, 0.38, 0.4, 0.2, 0.5), // white below, the flanks washed pale grey-buff
      { c: '#24201e', off: ['perch', 'peck', 'sing', 'fly'], p: [[1.3, -0.4, 1], [1.3, 0.46], [1.08, 0.6], [0.86, 0.62], [0.68, 0.5], [0.6, 0.24], [0.62, -0.4, 1]] }], // fluffed or asleep, with the head sunk in (the bib's lower part on the head is left off), the black bib shows on the breast here instead
    hc: '#85878b', noBlush: 1, hm: [
      { c: '#8b857e', p: [[-0.5, -1.3, 1], [-0.7, -0.6], [-0.8, -0.2], [-0.76, 0.3], [-0.7, 0.7], [-0.76, 1.3, 1], [-1.4, 1.3, 1], [-1.4, -1.3, 1]] }, // the grey-brown nape, running on down into the back
      oval('#76787c', 0.0, -0.84, 0.9, 0.34, 0.8), // a slightly darker grey crown
      { c: W, p: [[0.94, -0.3, 1], [0.8, -0.36], [0.6, -0.42], [0.38, -0.46], [0.14, -0.48], [-0.12, -0.46], [-0.36, -0.4], [-0.58, -0.3], [-0.8, -0.15, 1], [-0.7, -0.14], [-0.5, -0.17], [-0.28, -0.21], [-0.04, -0.27], [0.18, -0.34], [0.38, -0.38], [0.58, -0.36], [0.76, -0.3], [0.92, -0.26]] }, // the white eyebrow: from the top of the bill base, thin in front of the eye, broadening over and behind it, then running on straight back (not round the crown's curve) to taper out behind the ear coverts
      { c: '#24201e', p: [[1.4, -0.3, 1], [0.92, -0.25], [0.72, -0.24], [0.56, -0.16], [0.52, -0.04], [0.6, 0.08], [0.72, 0.18], [0.7, 0.26], [0.5, 0.36], [0.24, 0.52], [-0.04, 0.68], [-0.3, 0.82], [-0.5, 0.9, 1], [-0.5, 1.4, 1], [1.5, 1.4, 1]] }, // the black lores, from the eye to the bill, running on into the black chin and throat
      { c: W, p: [[0.95, 0.13, 1], [0.92, 0.21], [0.68, 0.32], [0.42, 0.45], [0.16, 0.59], [-0.1, 0.73], [-0.3, 0.83], [-0.42, 0.84], [-0.44, 0.76], [-0.3, 0.67], [0.0, 0.52], [0.26, 0.38], [0.52, 0.25], [0.74, 0.15], [0.9, 0.1]] }], // the white stripe down the side of the throat: starting right at the gape under the bill, a clean straight divider between the grey cheek and the black bib
    hlow: [{ c: '#24201e', o: 0.55, p: [[0.9, 0.2, 1], [0.3, 0.58], [-0.1, 0.8], [-0.28, 0.92], [-0.22, 1.06], [0.06, 1.2], [0.38, 1.34], [0.7, 1.46], [1.0, 1.5], [1.5, 1.46, 1], [1.5, 0.2, 1]] }, { c: '#24201e', p: [[0.9, 0.2, 1], [0.3, 0.6], [-0.1, 0.82], [-0.24, 0.92], [-0.18, 1.02], [0.08, 1.14], [0.4, 1.27], [0.7, 1.38], [1.0, 1.42], [1.5, 1.38, 1], [1.5, 0.2, 1]] }], // the black bib carried on down onto the upper breast as a triangle, its upper edge following the white stripe, its lower edge running straight down to a point at the front of the breast, softened
    merge: [{ c: '#8b857e', y: -0.2, x: -1.2, x1: -0.7 }, { c: '#24201e', y: 0.5, x: -0.3 }],
    bill: { L: 0.44, D: 0.36, c: '#4e5258', c2: '#6a6e76', gc: '#e48a8a' },
    wing: { c: '#857868', marks: [['#958878', 0.14, -0.3, 0.3, 0.5], ...[[0.6, -0.5], [0.66, -0.3], [0.74, -0.1]].flatMap(([x, y]) => [['#bcae98', x, y + 0.03, 0.22, 0.12, 3], ['#5c5048', x + 0.01, y - 0.01, 0.18, 0.07, 3]]), ['#4e443c', 0.82, 0.32, 0.26, 0.12, 8], ['#b8a890', 0.7, 0.5, 0.24, 0.035, 8]] }, // plain grey-brown coverts, dark-centred tertials edged buff, dusky primaries
    tail: { c: '#36322f', t: 'fan', n: 5, len: 20, w0: 3.6, w1: 7.4, tip: 0, grad: 0.12, ic: '#2a2624', end: 'round', om: [{ c: W, p: [[0.3, 0.78, 1], [0.7, 0.66], [1.1, 0.56, 1], [1.1, 1.4, 1], [0.3, 1.4, 1]] }, { c: W, p: [[0.86, 0.1], [0.96, -0.2, 1], [1.1, -0.3, 1], [1.1, 1.4, 1], [0.86, 1.4, 1]] }], droop: 4 }, // a blackish tail cut as feathers, the central pair a little longer and darker, the outer feathers edged and tipped white
  },
  aberts_towhee: { // a big plain towhee the colour of cinnamon toast: warm cinnamon-brown all over, the back a little duller, the belly a little paler, a rusty patch under the tail, a sooty face round the base of the pale bill, a long tail
    noTuft: 1, bw: 28, bh: 18, hr: 14, hk: [1.05, 0.93], tilt: 16, leg: 10, legC: '#b89a84', hx: 0.82, hy: 0.58, fit: [0.84, 12],
    body: '#86705c', marks: [under('#c4926a', 1.15), oval('#cc9e74', 0.4, 0.62, 0.62, 0.42, 0.7), oval('#d4aa80', 0.1, 0.8, 0.5, 0.26, 0.6), { c: '#b8643c', o: 0.55, p: [[-0.3, 1.2, 1], [-0.34, 0.86], [-0.5, 0.6], [-0.74, 0.36], [-1.0, 0.16], [-1.2, 0.04, 1], [-1.2, 1.2, 1]] }, { c: '#b25c36', p: [[-0.42, 1.2, 1], [-0.46, 0.88], [-0.6, 0.64], [-0.8, 0.42], [-1.02, 0.24], [-1.2, 0.12, 1], [-1.2, 1.2, 1]] }], // greyer brown above, warm cinnamon-buff below, a little paler down the belly; the cinnamon-rust undertail coverts a broad wedge under the rear of the body, shading in from the buff
    hc: '#8c745e', neck: { c: '#8c745e', flat: 1 }, hm: [oval('#827060', -0.1, -0.78, 1.0, 0.42, 0.7), oval('#a2845e', 0.0, 0.3, 0.52, 0.34, 0.55), oval('#c2926a', 0.5, 0.66, 0.6, 0.44, 0.7), // a slightly duller crown, warmer cheeks, a paler cinnamon throat
      { c: '#2a201c', o: 0.5, p: [[1.4, -0.62, 1], [0.86, -0.56], [0.74, -0.44], [0.6, -0.28], [0.5, -0.14], [0.56, 0.04], [0.62, 0.16], [0.56, 0.32], [0.44, 0.48], [0.34, 0.66], [0.28, 0.86], [0.28, 1.0], [1.4, 1.0, 1]] }, { c: '#1e1816', p: [[1.4, -0.56, 1], [0.88, -0.5], [0.78, -0.4], [0.65, -0.26], [0.56, -0.13], [0.6, 0.02], [0.67, 0.14], [0.61, 0.3], [0.49, 0.46], [0.39, 0.64], [0.33, 0.84], [0.33, 1.0], [1.4, 1.0, 1]] }], // the sooty-black face: a crisp mask round the base of the bill, the forehead just above it, the lores up to (not round) the eye, the chin and on down the upper throat, its edge feathered a little into the brown; the eye left in the brown
    hedge: ['#141010', 0.7, -0.6],
    merge: [{ c: '#86705c', y: -0.3, x: -1.3, x1: -0.3 }, { c: '#c4926a', y: 0.3, x: -0.3, x1: 0.3 }, { c: '#1e1816', y: 0.3, x: 0.3 }],
    hlow: [{ c: '#2a201c', o: 0.4, p: [[0.28, 0.7, 1], [0.28, 0.94], [0.4, 1.1], [0.62, 1.2], [0.92, 1.2], [1.5, 1.1, 1], [1.5, 0.7, 1]] }, { c: '#1e1816', p: [[0.33, 0.7, 1], [0.34, 0.92], [0.44, 1.04], [0.62, 1.12], [0.9, 1.12], [1.5, 1.04, 1], [1.5, 0.7, 1]] }], // the black chin carried on down the upper throat below the head, its lower edge softened
    bill: { L: 0.68, D: 0.44, c: '#d6b6a2', c2: '#ecd4c2', gc: '#e48a8a' }, // pale pinkish horn, bright inside the black face; a pink gape
    wing: { c: '#7e6854', marks: [['#88715a', 0.14, -0.3, 0.3, 0.5], ...[[0.56, -0.46], [0.63, -0.26], [0.71, -0.06]].flatMap(([x, y]) => [['#a08670', x, y + 0.03, 0.22, 0.11, 3], ['#62503e', x + 0.01, y - 0.01, 0.18, 0.06, 3]]), ['#6e533c', 0.84, 0.3, 0.26, 0.14, 8], ['#62483a', 0.76, 0.48, 0.24, 0.035, 8]] }, // dark-centred tertials with paler edges, dusky primaries
    tail: { c: '#66523f', t: 'fan', n: 3, len: 48, w0: 4.6, w1: 7, tip: 0, grad: 0.14, oc: '#76604c', end: 'round', droop: 10, um: [{ c: '#b25c36', p: [[-0.1, -0.7, 1], [0.24, -0.4], [0.4, 0.1], [0.42, 1.4, 1], [-0.1, 1.4, 1]] }] }, // long: three feathers in two browns, the outer ones a little shorter so the tip is rounded; the cinnamon-rufous undertail coverts showing under its base
  },

  // ───────── english_hedgerow ─────────
  european_robin: {
    bw: 21, bh: 21, hr: 16.5, tilt: 36, leg: 13, hx: 0.62, hy: 0.7, legW: 1.3, legC: '#7a5a4a',
    body: '#8c7551', marks: [under('#f1ebdc'), ['#aab3bb', 0.72, 0.08, 0.68, 0.84, -10], ['#e3672b', 0.76, 0.06, 0.58, 0.74, -10]],
    hc: '#8c7551', hm: [['#aab3bb', 0.42, 0.34, 0.98, 1.04], ['#e3672b', 0.5, 0.36, 0.88, 0.96]],
    bill: { L: 0.42, D: 0.22, c: '#3a3432' },
    wing: { c: '#7c6646', marks: [['#c9a878', 0.32, 0.3, 0.025, 0.3, 15]] },
    tail: { c: '#7c6646', len: 17, end: 'square', droop: 12 },
  },
  blue_tit: {
    bw: 19.5, bh: 19, hr: 16.2, tilt: 22, leg: 8, legC: '#5a6a80',
    body: '#8fa860', marks: [under('#f3d63c')],
    hc: W, hm: [cap('#3f80d2', -0.5),
      // the navy line runs level from the bill through the eye to the nape, and there joins the navy collar that rings the white cheek down to the dark chin
      { c: '#27407a', p: [[0.98, 0.0, 1], [0.62, -0.1], [0.2, -0.17], [-0.4, -0.24], [-1.1, -0.3, 1], [-1.1, 1.2, 1], [0.3, 1.2], [0.62, 1.02], [0.8, 0.8, 1], [0.58, 0.86], [0.3, 0.9], [-0.1, 0.87], [-0.5, 0.7], [-0.76, 0.4], [-0.86, 0.04], [-0.4, -0.08], [0.2, -0.05], [0.62, 0.04]] }],
    bill: { L: 0.36, D: 0.26, c: '#3a3432' },
    wing: { c: '#4a86d0', marks: [[W, 0.3, 0.25, 0.035, 0.45, 15]] },
    tail: { c: '#4a86d0', len: 15, w0: 4.6, w1: 4.2 },
  },
  common_chaffinch: {
    bw: 26.5, bh: 17.5, hr: 14.2, tilt: 14, leg: 8, hx: 0.84, hy: 0.6, legC: '#8a6a5a',
    body: '#9a5a3a', marks: [under('#d68f70'), [W, -0.78, 0.6, 0.4, 0.3]],
    hc: '#d68f70', hm: [cap('#7f98b2', -0.42, -6), ['#7f98b2', -1.0, 0.1, 0.32, 0.75], [K, 0.88, -0.32, 0.15, 0.1]], // blue-grey only on the crown and nape: face and cheeks rusty pink like the breast
    crest: { t: 'point', c: '#7f98b2', len: 0.34, ang: 62, w: 0.5, x: -0.3 },
    bill: { L: 0.48, D: 0.42, c: '#8a98a8' },
    wing: { c: K, marks: [[W, 0.12, -0.15, 0.17, 0.4, 10], [W, 0.42, 0.35, 0.035, 0.5, 15], ['#d9d48a', 0.72, 0.62, 0.25, 0.07]] },
    tail: { c: '#3a3a3c', len: 27, w0: 4.6, w1: 5, end: 'fork', droop: 4, marks: [[W, 0.6, 0.95, 0.5, 0.3]] },
  },
  european_goldfinch: {
    bw: 22.5, bh: 17.5, hr: 15.5, tilt: 20, legC: '#c9a08a',
    body: '#c59c6c', marks: [under(W), ['#c59c6c', 0.62, 0.3, 0.4, 0.32], ['#c59c6c', -0.2, 0.55, 0.5, 0.28]],
    hc: W, hm: [[K, -0.35, -0.98, 0.9, 0.56], [K, -0.74, -0.1, 0.28, 0.9, 8], ['#d2281e', 0.74, 0.05, 0.45, 0.72]],
    bill: { L: 0.72, D: 0.38, c: '#f1dccb' },
    wing: { c: K, fm: [['#f8c81e', 0.56, 0.12, 0.36, 0.2, 6], ...spots(W, 0.9, 0.3, 0.08, 0.3, 3, 0.03, 0.03)], marks: [['#f8c81e', 0.5, 0.3, 0.34, 0.32, 5], ...spots(W, 0.88, 0.3, 0.1, 0.4, 3, 0.03, 0.03)] },
    tail: { c: K, len: 20, w0: 4.6, w1: 5.2, end: 'fork', marks: [[W, 0.9, 0, 0.08, 0.5]] },
  },
  long_tailed_tit: {
    bw: 17, bh: 16.5, hr: 15, tilt: 18, leg: 7, legW: 1.2, legC: '#4a4440', hx: 0.6, hy: 0.55,
    body: '#e6b0aa', marks: [under('#f6efe6'), ['#e2a6a0', -0.3, 0.5, 0.6, 0.3]],
    // white crown and face; a broad black stripe from above the eye back over the side of the head to the black mantle
    hc: W, hm: [{ c: K, p: [[0.62, -0.32, 1], [0.3, -0.5], [-0.2, -0.64], [-0.7, -0.66], [-1.1, -0.6, 1], [-1.1, 0.1, 1], [-0.7, -0.02], [-0.2, -0.18], [0.25, -0.3]] }],
    eye: { r: 0.17 },
    bill: { L: 0.22, D: 0.22 },
    wing: { c: K, marks: [['#e6b0aa', 0.15, -0.3, 0.3, 0.45], [W, 0.62, 0.5, 0.35, 0.1]], fm: [['#e6b0aa', 0.24, -0.25, 0.2, 0.5], [W, 0.5, 0.6, 0.36, 0.12, -6]] }, // in flight: black wings, a pink shoulder at the root, white tertial edges
    lining: K,
    tail: { c: K, len: 40, w0: 3.5, w1: 3, end: 'round', droop: -6, marks: [[W, 0.6, 0.9, 0.5, 0.35]] },
    fit: [0.95, 12],
  },
  great_spotted_woodpecker: {
    ...WOODPECKER,
    body: K, marks: [under('#f1ead8'), ['#d6281e', -0.72, 0.55, 0.42, 0.42]],
    // the black moustache runs from the bill base back into a black bar that goes up to the nape and down the side of the neck, boxing in the white cheek
    hc: '#f6f0e2', hm: [cap(K, -0.4), ['#d6281e', -0.78, -0.42, 0.3, 0.3],
      { c: K, p: [[0.72, 0.26, 1], [0.3, 0.32], [-0.2, 0.34], [-0.56, 0.24], [-0.74, -0.2], [-0.96, -0.36, 1], [-1.1, -0.2], [-0.84, 0.3], [-0.62, 0.7], [-0.5, 1.1, 1], [-0.3, 1.1, 1], [-0.34, 0.7], [-0.4, 0.5], [-0.1, 0.48], [0.3, 0.46], [0.7, 0.4, 1]] }],
    bill: { L: 0.8, D: 0.3, c: '#4a4a50' },
    wing: { c: K, marks: [[W, 0.2, -0.25, 0.2, 0.44, 10], ...spots(W, 0.72, 0.3, 0.25, 0.55, 7, 0.03, 0.1)] },
    tail: { c: K, len: 21, w0: 6, w1: 2.5, end: 'point', droop: -10, marks: [[W, 0.5, 0.9, 0.3, 0.3]] },
    fit: [0.95, 0],
  },
  eurasian_bullfinch: {
    bw: 24, bh: 21, hr: 17.5, tilt: 26, hx: 0.68, hy: 0.58, legC: '#5a4a44',
    body: '#8b98a8', marks: [['#e8434f', 0.36, 0.62, 1.1, 0.92, -18], [W, -0.82, 0.5, 0.4, 0.4], [W, -0.9, -0.05, 0.24, 0.4]], // white vent, and the bright white rump above the tail
    // the black cap stops above the eye (the eye sits on the rosy cheek), dipping only to the bill; a small black chin
    hc: '#e8434f', hm: [['#8b98a8', -0.95, 0.35, 0.4, 0.7], { c: K, p: [[1.08, 0.04, 1], [0.84, -0.26], [0.42, -0.38], [-0.1, -0.42], [-0.6, -0.36], [-1.1, -0.2, 1], [-1.2, -1.3, 1], [1.2, -1.3, 1]] }, [K, 0.82, 0.36, 0.2, 0.2]], ruff: K,
    bill: { L: 0.34, D: 0.48, arch: 0.06 },
    wing: { c: K, len: 0.9, marks: [['#8b98a8', 0.1, -0.5, 0.3, 0.4], { c: '#d2d6da', p: [[0.2, -0.7], [0.36, -0.7], [0.5, 0.9], [0.32, 0.9]] }, ['#3a3a3e', 0.74, 0.35, 0.03, 0.4, 15]] }, // the broad pale-grey wing bar; folded a little short so the white rump shows
    tail: { c: K, len: 15, w0: 4.6, w1: 4.6, end: 'notch', droop: 0 }, // short, glossy, a little notched
  },
  bohemian_waxwing: {
    bw: 25, bh: 19, hr: 13.4, tilt: 30, legC: K, hx: 0.8, hy: 0.6,
    body: '#9b989c', marks: [under('#aeaaab'), ['#9a4a2c', -0.72, 0.62, 0.42, 0.36], ['#b39a90', 0.86, -0.2, 0.3, 0.6]], // cool grey, a chestnut undertail, the warm face colour running just into the breast
    hc: '#b4988f', hm: [['#b9744c', 0.6, -0.35, 0.5, 0.4], [K, 0.25, -0.14, 0.85, 0.15, -8], [K, 0.78, 0.55, 0.3, 0.36], [W, 0.5, 0.18, 0.28, 0.04, 12]], dark: 1,
    crest: { t: 'point', c: '#ab958e', len: 1.4, ang: 74, w: 0.46, x: 0.32, back: [7, 0.82] }, // a sleek crest swept back off the crown // swept back off the crown, the same pinkish grey-buff as the face
    bill: { L: 0.42, D: 0.3 },
    // grey flight feathers: a white bar on the primary coverts, the red waxy tips on the secondaries, yellow-and-white edges on the primaries
    wing: { c: '#77777d', fs: 'pt', marks: [['#8f8c91', 0.2, -0.2, 0.4, 0.65], [W, 0.38, -0.05, 0.03, 0.34, 12], ...bars('#e0281e', 0.4, 0.6, 4, 0.66, 0.1, 0.045, 15), ...bars('#f6d02c', 0.68, 0.92, 4, 0.34, 0.16, 0.035, 15), ...bars(W, 0.72, 0.96, 4, 0.12, 0.1, 0.025, 15)] },
    tail: { c: '#6f7076', len: 19, end: 'square', marks: [[K, 0.74, 0, 0.12, 1.3], ['#f6d02c', 1, 0, 0.2, 1.3]] }, // black band, broad yellow tip
  },

  eurasian_blackbird: { // the garden blackbird: all black, a long tail, an egg-yolk bill and a yellow ring round the eye
    bw: 27, bh: 19, hr: 14.5, tilt: 24, leg: 12, legC: '#4a3e36', hx: 0.8, hy: 0.6, fit: [0.9, 6],
    body: '#27231f', marks: [['#3c3631', 0.5, 0.5, 0.5, 0.3, -10]],
    hc: '#27231f', dark: 1, eye: { ring: '#f59a14', r: 0.16, ringW: 1.85 },
    bill: { L: 0.66, D: 0.3, c: '#f59614', c2: '#e88a10' },
    wing: { c: '#211d1a', marks: [['#38322d', 0.5, 0.35, 0.03, 0.45, 15]] },
    tail: { c: '#1f1b18', len: 32, w0: 5, w1: 5.8, end: 'round', droop: 2 },
  },
  great_tit: { // the big tit: glossy black head, white cheeks, yellow breast split by a black tie, green back, blue-grey wings with a white bar
    bw: 21.5, bh: 19, hr: 16.5, tilt: 24, leg: 8, legC: '#5a6a80', hx: 0.72, hy: 0.6,
    body: '#86a050', marks: [under('#f2d22a'), { c: K, p: [[0.95, 0.1, 1], [0.72, 0.5], [0.3, 0.84], [-0.3, 1.0, 1], [0.16, 0.66], [0.52, 0.34]] }],
    hc: K, dark: 1, hm: [[W, 0.14, 0.3, 0.6, 0.34, -6], ['#f0e6b0', -0.86, -0.28, 0.16, 0.2]],
    bill: { L: 0.36, D: 0.28, c: '#2a2a2a' },
    wing: { c: '#6d87a6', marks: [['#86a050', 0.08, -0.5, 0.3, 0.36], [W, 0.3, 0.24, 0.04, 0.52, 15], ['#c9d4e0', 0.72, 0.5, 0.25, 0.06]] },
    tail: { c: '#4e6280', len: 21, w0: 4.6, w1: 4.6, marks: [[W, 0.9, 0.85, 0.12, 0.3]] },
  },
  common_starling: { // glossy black shot with green and purple, freckled with pale stars, a sharp yellow bill, short square tail
    bw: 25, bh: 18, hr: 13.5, tilt: 22, leg: 10, legC: '#c9877c', hx: 0.86, hy: 0.6,
    // the sheen is a wash, not patches: big soft-edged fields of bottle-green and violet that run off the edges into the black
    body: '#24222a', marks: [['#283a36', 0.5, -0.35, 1.0, 0.8, -20], ['#2c4a3e', 0.7, -0.2, 0.5, 0.45, -20], ['#33293e', 0.15, 0.85, 1.1, 0.45], ...spots('#f2e6c4', -0.2, 0.45, 0.6, 0.45, 7, 0.07, 0.06)], // spring and summer: glossy, only a few worn pale tips left (winter brings the stars)
    hc: '#24222a', dark: 1, hm: [['#2e2a3c', 0.5, 0.85, 1.0, 0.6], ['#29342f', -0.7, -0.5, 0.95, 0.95], ['#2c4a3e', -0.85, -0.35, 0.4, 0.5]],
    bill: { L: 1.08, D: 0.2, c: '#f2c62a' },
    wing: { c: '#2a2629', marks: [['#2c3632', 0.1, -0.4, 0.7, 0.55], ...bars('#d0aa72', 0.2, 0.95, 5, 0.42, 0.1, 0.04, 15)] },
    tail: { c: '#2a2629', len: 15, w0: 5, w1: 5.2, end: 'square', droop: 6, marks: [['#b8966a', 1, 0, 0.06, 1.3]] },
  },
  eurasian_wren: { // a tiny round brown ball: finely barred all over, a faint buff eyebrow, thin bill, stubby tail cocked bolt upright
    bw: 18, bh: 18.5, hr: 13.5, tilt: 6, leg: 6, legC: '#c49c84', legW: 1.4, hx: 0.7, hy: 0.66,
    body: '#7a4a28', marks: [under('#a87a50'), ...bars('#5e3a1e', -0.75, 0.15, 6, 0.62, 0.24, 0.04, -20), ...bars('#6e4628', -0.65, 0.35, 7, -0.5, 0.22, 0.035, 10), ...bars('#7a5232', 0.1, 0.6, 4, 0.9, 0.16, 0.03, -24)],
    hc: '#7a4a28', hm: [['#c49a6a', 0.1, -0.42, 0.7, 0.07, 4], ['#4e2c14', 0.08, -0.2, 0.62, 0.06, 4], ['#b88c60', 0.6, 0.8, 0.5, 0.36], ...spots('#55331a', -0.55, -0.62, 0.35, 0.18, 4, 0.06, 0.04)],
    eye: { r: 0.25, ring: '#8a5c36' },
    bill: { L: 0.64, D: 0.2, c: '#4a3a30', droop: 0.08 },
    wing: { c: '#673e20', len: 0.78, marks: bars('#2e1a0a', 0.2, 0.95, 8, 0.15, 0.75, 0.04, 0) },
    tail: { c: '#5a361c', len: 18, w0: 4.6, w1: 5.6, end: 'round', droop: -118, marks: bars('#3a2312', 0.18, 0.92, 5, 0, 1.3, 0.055) },
  },
  house_sparrow: { // a chunky sparrow: grey crown, chestnut from behind the eye round to the nape, pale grey cheeks, black lores and a black bib, a warm brown back streaked black, chestnut wings with one white bar, grey below, a stout dark bill
    bw: 22, bh: 18.5, hr: 15.5, tilt: 22, leg: 7, legC: '#b08a76', hx: 0.74, hy: 0.6,
    body: '#9b7650', marks: [under('#c6c3bc', 1.1), { c: K, p: [[1.06, -0.5], [1.04, 0.28], [0.88, 0.64], [0.62, 0.8, 1], [0.4, 0.8, 1], [0.39, 0.3], [0.37, -0.5]] }, ['#3a2a1c', -0.42, -0.72, 0.24, 0.05, -6], ['#3a2a1c', -0.05, -0.8, 0.2, 0.045, -4]], // grey below; the bib runs on down the breast; a couple of dark streaks on the back
    hc: '#d0cec8', hm: [cap('#8a8a8e', -0.44, -4),
      { c: '#9a4e26', p: [[0.24, -0.4, 1], [-0.2, -0.52], [-0.72, -0.52], [-1.25, -0.46, 1], [-1.25, 0.62, 1], [-0.86, 0.36], [-0.56, 0.02], [-0.14, -0.22], [0.2, -0.27]] }, // chestnut from behind the eye round the nape
      [K, 0.74, -0.08, 0.24, 0.1, -6], // black lores
      { c: K, p: [[1.0, 0.27, 1], [0.78, 0.34], [0.6, 0.52], [0.42, 0.8], [0.22, 1.25, 1], [1.2, 1.25, 1], [1.1, 0.4]] }], // the black bib: on the head only a narrow chin strip under the bill base, the pale cheek coming right down beside it; it widens into the shield on the breast (body marks). A broad black wedge from the bill reads as an open jaw
    bill: { L: 0.46, D: 0.44, c: '#2e2a28', arch: 0.03 },
    wing: { c: '#8f5c34', marks: [['#a8622e', 0.1, -0.3, 0.34, 0.38], { c: '#5a321c', p: [[0.31, -0.04, 1], [0.47, -0.16, 1], [0.475, -0.08, 1], [0.315, 0.04, 1]] }, { c: W, p: [[0.315, 0.02, 1], [0.475, -0.1, 1], [0.485, 0.14, 1], [0.325, 0.26, 1]] }, { c: '#d8b88c', p: [[0.35, 0.4, 1], [0.53, 0.26, 1], [0.535, 0.33, 1], [0.355, 0.47, 1]] }, ['#4a3020', 0.64, 0.36, 0.3, 0.14, 8], ['#4a3020', 0.82, 0.54, 0.22, 0.11, 8], ['#c9a27a', 0.66, 0.5, 0.26, 0.04, 8]] }, // chestnut lesser coverts, then one short white bar across the median coverts, about half again as wide as tall and laid level when perched (a thin dark chestnut strip above it; slanted or long it reads as a tally mark), a thin buff greater-covert bar below, dark-centred tertials edged buff
    tail: { c: '#6e5a46', len: 19, w0: 4.6, w1: 4.6, end: 'notch', droop: 4 },
  },
  song_thrush: { // a warm-brown thrush: cream below washed buff on the breast, neat dark arrowhead spots in rows down the breast and flanks, a pale face framed by a dark moustache line, pinkish legs
    bw: 25, bh: 19, hr: 14, tilt: 26, leg: 11, legW: 1.6, legC: '#cfa292', hx: 0.82, hy: 0.6, fit: [0.92, 6],
    body: '#8c6a48', marks: [under('#f4ecdc', 1.15), ['#efd4a4', 0.6, 0.28, 0.42, 0.34, -16], ...arrows('#3e2c1e', [[0.82, 0.02, 0.07], [0.66, 0.06, 0.075], [0.78, 0.26, 0.08], [0.6, 0.3, 0.08], [0.42, 0.22, 0.075], [0.66, 0.52, 0.085], [0.46, 0.5, 0.085], [0.26, 0.46, 0.075], [0.5, 0.74, 0.075], [0.3, 0.7, 0.075], [0.1, 0.62, 0.07], [0.32, 0.9, 0.06], [0.12, 0.84, 0.065], [-0.08, 0.76, 0.06]])],
    hc: '#8c6a48', hm: [['#f0e2c8', 0.58, 0.64, 0.58, 0.5], { c: '#6e5238', p: [[0.62, 0.02], [0.2, 0.08], [-0.25, 0.0], [-0.38, 0.42, 1], [-0.2, 0.2], [0.2, 0.2], [0.55, 0.16]] }, // a dark line rimming the ear coverts
      ['#7a5c40', 0.71, 0.53, 0.2, 0.03, -52], ...arrows('#3e2c1e', [[0.6, 0.98, 0.07], [0.82, 1.0, 0.06]], 0.9)], // a thin brown moustache line from just under the base of the lower bill, running down and back along the throat side (from the gape it reads as a mouth; low on the chin it reads as a frown), a few spots on the throat sides
    merge: { c: '#f0e2c8', y: 0.5, x: 0.1 }, // the pale throat runs on into the pale breast: no rim across it (it reads as a chin)
    eye: { ring: '#e2d2b0', ringW: 1.1 }, // only a faint pale eye ring: a bold one is the mistle thrush's look
    bill: { L: 0.66, D: 0.28, c: '#3e3530', c2: '#c9a052' },
    wing: { c: '#7f6042', marks: [...spots('#e6c896', 0.42, 0.06, 0.2, 0.08, 4, 0.04, 0.03), ['#62482f', 0.88, 0.1, 0.24, 0.55]] }, // a row of buff tips on the coverts, darker primaries
    tail: { c: '#7a5c3e', len: 22, w0: 5, w1: 5.2, end: 'square', droop: 6 },
  },
  eurasian_jay: { // a pinkish-brown jay: a whitish crown streaked black that it raises in a short crest, a thick black moustache, white throat, pale eye, black wings with a white patch and a panel of electric blue barred black, white rump, black tail
    bw: 28, bh: 19, hr: 14.5, tilt: 22, leg: 10, legC: '#b49a8a', hx: 0.82, hy: 0.58, fit: [0.88, 8],
    body: '#c49f8c', marks: [under('#dbc1b2'), ['#f8f3ec', 0.92, -0.18, 0.32, 0.46, -24], [W, -0.97, -0.24, 0.2, 0.38], ['#ece0d6', -0.62, 0.72, 0.36, 0.28]], // the white throat carried on down the front, the white rump just above the tail, a pale vent
    hc: '#c8a290', hm: [cap('#e8dfd6', -0.44, -4), ...streaks(K, [[0.4, -0.92], [0.05, -1.0], [-0.3, -0.92], [0.22, -0.72], [-0.12, -0.74], [-0.5, -0.7]], 0.17, 0.045, -8),
      ['#fdfaf4', 0.84, 0.82, 0.5, 0.45], // white throat
      { c: K, p: [[0.56, 0.27, 1], [0.46, 0.58], [0.16, 1.02, 1], [0.5, 1.06, 1], [0.62, 0.64], [0.7, 0.29, 1]] }], // the black moustache: a narrow-topped wedge tucked right under the base of the lower bill (no white between, which reads as a tooth), steeply down and back, widening as it goes, a stripe between the white throat and the pink cheek (never from the gape, where it reads as a mouth)
    crest: { t: 'point', c: '#e2d6cc', len: 0.55, ang: 48, w: 0.5, x: -0.05 },
    eye: { iris: '#bccbdc', r: 0.2 }, face: { pupil: 0.55 },
    bill: { L: 0.62, D: 0.42, c: '#2a2626', arch: 0.05 },
    lining: '#c49f8c',
    wing: { c: K, fs: 'rd', marks: [['#b48d7a', 0.06, -0.42, 0.34, 0.42], // pinkish-brown shoulder
      { c: '#3f8ce6', p: [[0.12, -0.6], [0.3, -0.66], [0.44, -0.5], [0.5, -0.05], [0.42, 0.16, 1], [0.24, 0.06], [0.16, -0.18]] }, ['#7cb6f4', 0.26, -0.4, 0.1, 0.16, 10], ...bars('#16264e', 0.24, 0.44, 4, -0.22, 0.26, 0.014, 6), // the electric-blue panel, finely barred black
      [W, 0.5, 0.46, 0.17, 0.22, 10]], // the white patch on the secondaries
      fm: [{ c: '#3f8ce6', p: [[0.42, -0.52], [0.56, -0.54], [0.66, -0.42], [0.62, -0.1], [0.5, -0.06], [0.44, -0.24]] }, ...bars('#16264e', 0.48, 0.6, 3, -0.3, 0.18, 0.014, 0), { c: W, p: [[0.12, 0.42], [0.42, 0.3], [0.5, 0.52], [0.44, 0.74, 1], [0.14, 0.82]] }], nl: '#b48d7a' }, // flight: the blue panel at the wrist, the white patch on the inner wing
    tail: { c: K, len: 26, w0: 5.4, w1: 5.6, end: 'round', droop: 4 },
  },
  dunnock: { // a quiet grey-and-brown hedge bird: a slate-grey head and breast, a brown crown and ear patch finely streaked, a warm brown back streaked black, buff-brown flanks streaked darker, a greyish-buff belly, a thin fine dark bill, a reddish-brown eye, pinkish legs; it creeps about low and level
    bw: 22, bh: 15, hr: 12, tilt: 6, leg: 8, legC: '#d09a7c', hx: 0.8, hy: 0.5,
    body: '#8a6a4c', marks: [under('#88898e', 1.12), oval('#b6ab98', -0.1, 0.94, 0.62, 0.3, 0.85), oval('#c2b8a6', 0.0, 1.0, 0.4, 0.16, 0.7), // the slate-grey breast going greyish-buff down the belly
      oval('#a88a60', -0.24, 0.56, 0.68, 0.28, 0.7), oval('#a88a60', -0.36, 0.5, 0.44, 0.16, 0.6), // a buff-brown wash along the flanks
      ...lstreaks('#4a3626', [[0.36, 0.46, 156], [0.14, 0.58, 164], [-0.12, 0.5, 170], [-0.36, 0.62, 176], [-0.56, 0.5, 168]], 0.26, 0.075), ...lstreaks('#5a4432', [[0.22, 0.36, 150], [-0.02, 0.68, 172], [-0.26, 0.4, 162], [-0.48, 0.7, 180]], 0.18, 0.055), // short dark streaks on the flanks, staggered, tapering and at varied angles
      oval('#94683e', 0.1, -0.7, 0.7, 0.36, 0.8), ...lstreaks('#2e2016', [[0.36, -0.5, 200], [0.12, -0.62, 192], [0.3, -0.22, 205], [-0.1, -0.78, 186], [-0.34, -0.86, 180], [0.52, -0.36, 206], [-0.02, -0.5, 196]], 0.4, 0.14)], // the rufous-brown mantle boldly streaked black-brown
    hc: '#88898e', noBlush: 1, neck: { c: '#8a6a4c', flat: 1 }, hm: [
      { c: '#8a6a4c', p: [[-0.5, -1.3, 1], [-0.72, -0.6], [-0.84, -0.2], [-0.86, 0.2], [-0.84, 0.6], [-0.9, 1.3, 1], [-1.4, 1.3, 1], [-1.4, -1.3, 1]] }, ...lstreaks('#3a2a1c', [[-0.9, -0.36, 112], [-0.92, 0.12, 100]], 0.4, 0.13), // the brown nape running into the back, its streaks carried over the head's edge
      oval('#8c7660', -0.24, -1.0, 1.1, 0.62, 0.45), oval('#8c7660', -0.2, -1.02, 0.92, 0.48, 0.55), oval('#8c7660', -0.66, -0.56, 0.42, 0.44, 0.6), ...lstreaks('#5a4434', [[0.3, -0.82, 192], [0.02, -0.9, 186], [-0.28, -0.88, 180], [-0.56, -0.74, 172], [0.16, -0.66, 196], [-0.14, -0.72, 184], [-0.42, -0.58, 176]], 0.24, 0.06), // a grey-brown crown washed brown and finely streaked, fading out into the grey over the eye
      { c: '#866e5a', o: 0.6, p: [[0.22, 0.1, 1], [0.0, 0.03], [-0.24, 0.0], [-0.46, 0.06], [-0.56, 0.22], [-0.5, 0.4], [-0.34, 0.5], [-0.14, 0.44], [0.06, 0.28]] }, ...lstreaks('#6a5240', [[-0.12, 0.14, 166], [-0.3, 0.26, 160], [-0.08, 0.3, 164], [-0.38, 0.12, 170]], 0.2, 0.05)], // a brown ear patch behind and below the eye: a rounded triangle, its point at the eye, widening back to the rear of the cheek, a few fine darker streaks in it
    merge: [{ c: '#8a6a4c', y: -0.5, y1: 0.1, x: -1.3, x1: -0.55 }, { c: '#88898e', y: 0.2, x: -0.55 }],
    eye: { iris: '#9a4a2a' },
    bill: { L: 0.66, D: 0.22, c: '#2e2a28' },
    wing: { c: '#83603e', marks: [['#946c46', 0.14, -0.3, 0.3, 0.5], ...lstreaks('#b27c4a', [[0.22, -0.46, 4], [0.24, -0.2, 2], [0.25, 0.06, 0], [0.24, 0.3, -2]], 0.24, 0.17), ...lstreaks('#3a281a', [[0.23, -0.46, 4], [0.25, -0.2, 2], [0.26, 0.06, 0], [0.25, 0.3, -2]], 0.17, 0.09), ...lstreaks('#b27c4a', [[0.44, -0.4, 4], [0.46, -0.16, 2], [0.47, 0.08, 0], [0.46, 0.32, -2]], 0.26, 0.18), ...lstreaks('#3a281a', [[0.45, -0.4, 4], [0.47, -0.16, 2], [0.48, 0.08, 0], [0.47, 0.32, -2]], 0.19, 0.1), ...[[0.6, -0.5], [0.66, -0.3], [0.74, -0.1]].flatMap(([x, y]) => [['#b2844e', x, y + 0.03, 0.22, 0.12, 3], ['#36261a', x + 0.01, y - 0.01, 0.18, 0.07, 3]]), ['#4a3626', 0.82, 0.32, 0.26, 0.12, 8]] }, // busy like a sparrow's: rows of coverts with black-brown centres and warm rufous edges, dark-centred tertials edged rufous, dusky primaries
    tail: { c: '#6e5640', t: 'fan', n: 5, len: 24, w0: 4.2, w1: 5.4, tip: 0, grad: 0.05, oc: '#5e4834', droop: 2 }, // cut as feathers, two browns, the tip softly rounded
  },
  coal_tit: { // smaller even than the blue tit: a glossy black cap and big black bib, a big white cheek patch, a white blaze on the nape, a grey back tinged olive, grey wings with two white bars of spots, buff underparts warming on the flanks
    noTuft: 1, bw: 19, bh: 17, hr: 13, tilt: 22, leg: 7, legC: '#5a6070', hx: 0.74, hy: 0.62,
    body: '#737a7c', marks: [under('#ead8bc'), oval('#d8b890', -0.4, 0.5, 0.6, 0.34, 0.8), { c: K, off: ['perch', 'peck', 'sing', 'fly'], p: [[1.1, -0.2, 1], [1.0, 0.3], [0.84, 0.54], [0.66, 0.66], [0.52, 0.5], [0.46, 0.2], [0.5, -0.2, 1]] }], // buff below, the flanks warmer; fluffed or asleep (head sunk in), the black bib shows on the breast
    hc: K, dark: 1, hm: [
      { c: W, p: [[0.52, 0.4], [0.44, 0.32], [0.3, 0.25], [0.12, 0.14], [-0.1, 0.02], [-0.3, -0.08], [-0.46, -0.12], [-0.57, -0.04], [-0.63, 0.14], [-0.63, 0.38], [-0.56, 0.6], [-0.42, 0.76], [-0.2, 0.8], [0.04, 0.74], [0.26, 0.64], [0.44, 0.52]] }, // the white cheek: a wedge widening to the rear, its point well back from the bill under the front of the eye, its top edge climbing from there behind the eye toward the nape (so it never lies level under the eye like a grin), the black of the cap round the eye and the black lores between it and the bill
      { c: W, p: [[-0.5, -0.98, 1], [-0.6, -0.62], [-0.68, -0.32], [-0.76, -0.04], [-0.86, 0.22, 1], [-1.4, 0.3, 1], [-1.4, -1.1, 1]] }], // the white nape blaze: a long oblong down the back of the crown on the head's own edge (its rim drawn pale, so it bites into the black outline), carried on down the back of the neck below, a black band between it and the cheek
    hedge: ['#ece8e0', -1.3, -0.84, 0.6, 1.0],
    hlow: [{ c: W, off: ['fly', 'flip'], p: [[-0.86, 0.1, 1], [-0.86, 0.34], [-0.92, 0.56], [-1.04, 0.78, 1], [-1.2, 0.5], [-1.4, 0.1, 1]] }, { c: K, p: [[1.0, 0.3, 1], [1.0, 0.9], [0.84, 1.18], [0.56, 1.32], [0.26, 1.32], [0.0, 1.2], [-0.24, 1.0], [-0.5, 0.86], [-0.72, 0.76, 1], [-0.7, 0.3, 1]] }], // the broad black bib, down onto the upper breast to a clean rounded lower edge
    merge: { c: K, y: 0.3, x: -0.72 },
    bill: { L: 0.36, D: 0.24, c: '#2a2a2a' },
    wing: { c: '#646a70', marks: [oval('#737a7c', 0.1, -0.48, 0.42, 0.42, 0.8), ...[0, 1, 2, 3].map((i) => [W, 0.12 + i * 0.12, -0.16 - i * 0.08, 0.055, 0.075]), ...[0, 1, 2, 3, 4].map((i) => [W, 0.16 + i * 0.12, 0.14 - i * 0.08, 0.055, 0.075]), ['#4e5256', 0.86, 0.22, 0.24, 0.4]] }, // two short white bars across the coverts (the white tips of the median and greater coverts, each a row of joined spots), dusky flight feathers
    tail: { c: '#585e64', t: 'fan', n: 5, len: 18, w0: 4, w1: 4.6, tip: 0, grad: -0.05, droop: 2 }, // short, cut as feathers, the tip softly notched
  },
  eurasian_nuthatch: { // blue-grey above with no cap, a long black stripe from the bill through the eye to the side of the neck, white cheeks and throat, warm buff-orange below going chestnut on the flanks and under the tail, a long straight bill, a short tail
    noTuft: 1, bw: 24, bh: 16.5, hr: 14, tilt: 12, leg: 6, hx: 0.92, hy: 0.42, legC: '#9a7a5c',
    body: '#6f88a4', marks: [oval('#9c8c8c', 0.42, 0.7, 1.12, 0.96, 0.55), under('#e4a974', 1.0), oval('#ebbc8a', 0.6, 0.5, 0.5, 0.4, 0.7), { c: '#e4a974', off: ['perch', 'peck', 'sing', 'fly'], p: [[1.3, -0.1, 1], [0.8, 0.12], [0.3, 0.2], [-0.2, 0.22], [-0.7, 0.2], [-1.3, 0.16, 1], [-1.3, 1.3, 1], [1.3, 1.3, 1]] }, // buff-orange below (puffed up, it wraps on round the flanks under the wing)
      oval('#b65e34', -0.5, 0.56, 0.56, 0.36, 0.45), oval('#a8522e', -0.66, 0.62, 0.4, 0.3, 0.75), oval('#9c4a28', -0.76, 0.66, 0.26, 0.22, 1), ...[[-0.52, 0.52], [-0.7, 0.42], [-0.72, 0.6]].map(([x, y]) => ({ c: W, p: [[x + 0.08, y - 0.04, 1], [x + 0.03, y + 0.0], [x - 0.07, y + 0.01, 1], [x - 0.03, y + 0.08], [x + 0.06, y + 0.05]] }))], // the chestnut flanks and vent, shading softly in from the buff, the undertail coverts edged white
    hc: '#6f88a4', hk: [1.06, 0.9], noBlush: 1, neck: { c: '#6f88a4', flat: 1 }, hm: [
      { c: '#f6f2ea', p: [[1.3, -0.04, 1], [0.95, -0.02], [0.6, -0.04], [0.38, 0.03], [0.1, 0.01], [-0.2, 0.02], [-0.5, 0.08], [-0.8, 0.2], [-0.92, 0.42], [-0.84, 0.7], [-0.7, 1.3, 1], [1.5, 1.3, 1]] }, // white cheeks and throat right up to the stripe, the blue-grey of the nape coming down behind them
      { c: '#22201f', p: [[1.3, -0.16, 1], [0.95, -0.15], [0.7, -0.17], [0.5, -0.26], [0.3, -0.33], [0.1, -0.31], [-0.2, -0.26], [-0.5, -0.17], [-0.76, 0.0], [-1.0, 0.34, 1], [-0.82, 0.3], [-0.52, 0.18], [-0.2, 0.11], [0.1, 0.06], [0.36, 0.04], [0.6, -0.06], [0.8, -0.07], [0.95, -0.07], [1.3, -0.07, 1]] }], // the black eye-stripe: narrow from the base of the bill to the eye, a little broader behind it, then tapering away down the side of the neck toward the back
    hlow: [
      { c: '#22201f', p: [[-0.7, 0.04], [-0.96, 0.3], [-1.14, 0.56], [-1.26, 0.76, 1], [-1.08, 0.6], [-0.86, 0.42], [-0.68, 0.24]] }], // the eye-stripe tapering on down the side of the neck past the head's edge
    merge: [{ c: '#6f88a4', y: -1.2, x: -1.5, x1: -0.98 }, { c: '#6f88a4', y: -1.2, y1: 0.1, x: -0.98, x1: -0.2 }, { c: '#e4a974', y: 0.3, x: -0.66, x1: -0.1 }, { c: '#e9b683', y: 0.3, x: -0.1 }], // (o: a merge stroke see-through, to fade its end; y1: the stretch stops there) no outlined disc: the crown runs on into the mantle and the white throat meets the buff breast on a clean edge with no pale seam (the rim left where the eye-stripe crosses it and over the wing's shoulder): the blue crown runs on into the blue mantle, the white throat into the breast
    bill: { L: 0.92, D: 0.3, c: '#33363c', c2: '#8e949c' },
    wing: { c: '#647c96', marks: [['#3a4450', 0.82, 0.3, 0.2, 0.3, 8], ['#3a4450', 0.64, 0.44, 0.14, 0.22, 8]] },
    tail: { c: '#647c96', len: 13, w0: 5, w1: 5.4, end: 'square', droop: -2, marks: [['#2a2e36', 0.76, 0.62, 0.3, 0.42], [W, 0.9, 0.8, 0.12, 0.22]] }, // short and square: blue-grey in the middle, the outer feathers black toward the corners with a white spot
    fit: [1.02, 0],
  },

  // ───────── rainforest_lodge ─────────
  rufous_collared_sparrow: {
    bw: 20.5, bh: 19, hr: 16.5, tilt: 38, leg: 12, legW: 1.4, hx: 0.6, hy: 0.7, legC: '#c9a08a',
    body: '#9a7650', marks: [under('#e9e4da'), ['#c0602c', 0.72, -0.5, 0.36, 0.42, -20], [K, 0.72, 0.3, 0.2, 0.24, -20]], // the rufous collar carries on round the neck, a black spot at the side of the breast
    // grey head: black stripes along the sides of the crown above a clean grey brow, a black line behind the eye,
    // the rufous collar on the nape and sides of the neck, a white throat with a thin black whisker
    hc: '#a5acb2', hm: [
      { c: K, p: [[0.78, -0.5, 1], [0.4, -0.72], [-0.1, -0.82], [-0.7, -0.72], [-1.1, -0.5, 1], [-1.1, -0.36], [-0.6, -0.54], [-0.1, -0.62], [0.4, -0.56]] },
      [K, -0.3, -0.1, 0.5, 0.055, 4],
      { c: '#c0602c', p: [[-1.1, -0.36, 1], [-0.78, -0.24], [-0.6, 0.1], [-0.42, 0.5], [-0.1, 0.8], [0.3, 0.98], [0.3, 1.2, 1], [-1.2, 1.2, 1]] },
      [W, 0.62, 0.78, 0.55, 0.36], [K, 0.32, 0.44, 0.36, 0.045, 18]],
    crest: { t: 'point', c: '#a5acb2', len: 0.62, ang: 34, w: 0.5 },
    bill: { L: 0.44, D: 0.4, c: '#7a7068' },
    wing: { c: '#8a6442', marks: [...spots('#3a3028', 0.4, -0.2, 0.4, 0.5, 5, 0.12, 0.02), [W, 0.3, 0.3, 0.03, 0.4, 15]] },
    tail: { c: '#7a5a40', len: 18, droop: -6 },
  },
  blue_gray_tanager: {
    bw: 26, bh: 19, hr: 14.8, tilt: 20, leg: 8, hx: 0.8, legC: '#4a5058',
    body: '#9cc2dd', marks: [under('#b9d6e8')],
    hc: '#a9cbe2',
    bill: { L: 0.48, D: 0.36, c: '#4a5058' },
    wing: { c: '#3f90d4', marks: [['#74c4ee', 0.1, -0.2, 0.2, 0.4], ['#2f6fb0', 0.9, 0.1, 0.25, 0.5]] },
    tail: { c: '#3f90d4', len: 23, w0: 5.2, w1: 5 },
  },
  clay_colored_thrush: {
    bw: 27, bh: 18, hr: 13.2, tilt: 44, leg: 14, legW: 1.9, hx: 0.86, hy: 0.58, fit: [0.92, 5], legC: '#b89a6a', // a slim, upright thrush
    body: '#a8825a', marks: [under('#cfae84'), ['#d8bf98', 0.86, 0.25, 0.22, 0.45, -20], ...[0.62, 0.74].map((x) => ['#9a7a54', x, 0.38 - (x - 0.62), 0.025, 0.2, -30])],
    hc: '#a8825a', hm: [{ c: '#eadbbd', p: [[0.92, 0.3], [0.86, 0.62], [0.58, 0.96], [0.12, 1.02], [-0.1, 0.8, 1], [0.3, 0.6], [0.62, 0.38]] }, ...[0.22, 0.4, 0.58].map((x, i) => ['#8f7052', x, 0.86 - i * 0.12, 0.03, 0.14, -30])], // a pale, faintly streaked throat
    eye: { iris: '#b8532a' },
    bill: { L: 0.66, D: 0.26, c: '#b8ad3c', c2: '#d2c45a' }, // olive-yellow
    wing: { c: '#97724c', marks: [['#86633f', 0.85, 0.1, 0.3, 0.5]] },
    tail: { c: '#8f6c48', len: 27, w0: 5.6, w1: 5.4, end: 'square', droop: 14 },
  },
  green_honeycreeper: {
    bw: 22, bh: 16.5, hr: 14.5, tilt: 30, leg: 8, hx: 0.8, legC: '#5a5a60',
    body: '#2fb38c', marks: [under('#52caa3')],
    hc: '#2fb38c', hm: [cap(K, 0.18, 12), [K, 0.65, 0.2, 0.5, 0.42]], dark: 1,
    eye: { iris: '#c8322a' },
    bill: { L: 0.78, D: 0.26, c: K, c2: '#f5d62a', droop: 0.16, uf: 0.45 },
    wing: { c: '#259878', marks: [['#1f6f5c', 0.85, 0.1, 0.3, 0.5]] },
    tail: { c: '#1f7f68', len: 13, w0: 5, w1: 4.6, end: 'square' },
  },
  white_necked_jacobin: {
    ...HUMMER, bw: 17.5, bh: 13.5, hr: 12.4,
    body: '#2f9c5c', marks: [{ c: W, p: [[1.5, 0.02, 1], [0.7, 0.06], [0.1, 0.16], [-0.6, 0.26], [-1.5, 0.3, 1], [-1.5, 1.6, 1], [1.5, 1.6, 1]] }, { c: '#2441b3', p: [[0.2, -1.3, 1], [1.4, -1.3, 1], [1.4, 1.36, 1], [0.7, 1.1], [0.28, 0.86], [0.02, 0.52], [-0.06, 0.1]] }], // the whole underside white from the breast down to the vent (green only on the back and upper flanks); the blue hood runs down over the throat as a full bib on the breast, cut off crisply where the white starts
    band: { c: W, w: 7.5, a: [150, 296] }, // the broad white crescent across the hind-neck (nape), behind the blue hood where it meets the green back (see c.band)
    hc: '#2441b3', hm: [], dark: 1, noBlush: 1, // the face and whole hood plain blue; no pink cheek on either sex
    bill: { L: 1.2, D: 0.16 },
    wing: { c: '#3a3a48', len: 1.05, w: 0.7, span: 1.2, chord: 0.7, lod: [0.78, 0.45] }, // lod: a smaller, fainter blur on the tiny sprite so the white nape and belly show
    tail: { c: W, t: 'fan', n: 5, off: 3, len: 16, w0: 4.2, w1: 4.8, tip: 0.16, ftip: [K, K], end: 'square', droop: 0 }, // short, square white tail cut as feathers fanned from the rump, each with a narrow (but clearly visible) black tip band
  },
  lessons_motmot: {
    bw: 25, bh: 18, hr: 16, tilt: 32, leg: 6, hx: 0.84, hy: 0.52, legC: '#6a6a6a',
    body: '#5fa55c', marks: [under('#b9a850'), [K, 0.78, 0.2, 0.07, 0.13]],
    hc: '#5fa55c', hm: [cap('#2fb7d8', -0.3), cap(K, -0.52), [K, 0.3, -0.1, 0.8, 0.18, 5], ['#2fb7d8', 0.1, 0.12, 0.4, 0.05, 5]], dark: 1,
    eye: { iris: '#b8322a' },
    bill: { L: 0.8, D: 0.34, droop: 0.1 },
    wing: { c: '#4a9a6a', marks: [['#2f8fc0', 0.82, 0.3, 0.3, 0.45]] },
    tail: { t: 'racket', c: '#3f9a8a', rc: '#2fa0d8', len: 48, w0: 5, w1: 4.5, droop: 2 },
    fit: [0.75, 16],
  },
  keel_billed_toucan: {
    bw: 27, bh: 20, hr: 14.5, tilt: 42, leg: 7, legC: '#4a90d0', legW: 2.2, hx: 0.88, hy: 0.5,
    body: K, marks: [['#f6dc30', 0.9, 0.0, 0.5, 0.78], ['#d6281e', -0.8, 0.55, 0.36, 0.36], [W, -0.88, -0.4, 0.25, 0.28]],
    hc: '#f6dc30', hm: [cap(K, -0.32, -12), [K, -0.95, 0.2, 0.5, 1], ['#9ccf5a', 0.38, -0.1, 0.36, 0.32]],
    eye: { r: 0.17 },
    bill: {
      L: 2.25, D: 0.95, c: '#a4d13c', c2: '#a4d13c', arch: 0.2, droop: 0.35, front: 1, uf: 0.6,
      mu: [['#f08a2a', 1.85, -0.02, 0.65, 0.13, 8], ['#c2203a', 3.08, 0.4, 0.34, 0.45]],
      ml: [['#4aa6e0', 1.9, 0.5, 0.8, 0.2, 10], ['#c2203a', 3.0, 0.5, 0.32, 0.4]],
    },
    wing: { c: K },
    tail: { c: K, len: 22, w0: 6, w1: 5.5, end: 'square', droop: 0 },
    fit: [0.78, -12],
  },
  resplendent_quetzal: {
    bw: 25, bh: 19, hr: 15, tilt: 52, leg: 4, hx: 0.88, hy: 0.45, legC: '#6a6a6a',
    body: '#1fa56c', marks: [under('#c8202c'), ['#1fa56c', 0.82, -0.1, 0.45, 0.72]],
    hc: '#27b276',
    crest: { t: 'fan', c: '#2fbf80', n: 8, len: 0.42, from: -75, to: 60, w: 0.2 },
    bill: { L: 0.36, D: 0.34, c: '#f2d23a', droop: 0.06 },
    wing: { c: '#2a2a30', marks: [['#1fa56c', 0.2, -0.1, 0.55, 0.9], ...bars('#3fd092', 0.3, 0.62, 4, 0.5, 0.5, 0.03, -25)] },
    tail: { t: 'streamer', c: '#167a52', sc: '#1fa56c', len: 18, w0: 5.5, w1: 5, slen: 56, droop: 0 },
    fit: [0.74, 22],
  },

  passerinis_tanager: { // velvet black with a scarlet rump that glows below the folded wings, a pale silvery-blue bill and a dark eye
    bw: 23, bh: 18, hr: 15, tilt: 24, leg: 9, legC: '#4a4048', legW: 1.5, hx: 0.78, hy: 0.6,
    body: '#1f1b21', marks: [['#e3192b', -0.74, -0.12, 0.44, 0.72, 8], ['#ff5a4a', -0.66, -0.36, 0.2, 0.18], ['#3a3442', 0.55, 0.3, 0.32, 0.42, -24], ['#4e4860', 0.7, 0.05, 0.1, 0.32, -24], ['#46405a', 0.15, -0.9, 0.72, 0.13, 4]],
    hc: '#1f1b21', hm: [['#4a4458', -0.15, -0.66, 0.52, 0.15, -14], ['#3a3446', 0.7, 0.3, 0.2, 0.3]], dark: 1,
    eye: { r: 0.21 },
    bill: { L: 0.6, D: 0.5, c: '#c8d8ec', c2: '#a9bfdc', arch: 0.05 }, // swollen, silvery-blue
    wing: { c: '#19161b', len: 0.7, marks: [['#3a3442', 0.4, -0.3, 0.4, 0.12, 6], ['#34303a', 0.55, 0.36, 0.03, 0.42, 15]] },
    tail: { c: '#1a171c', len: 22, w0: 5.2, w1: 5.3, end: 'square', droop: 4, marks: [['#e3192b', 0.04, 0, 0.16, 1.3]] },
  },
  great_kiskadee: { // a big-headed flycatcher: brown back, lemon-yellow belly, white throat, black crown and mask with a bold white band between, a heavy flat black bill
    bw: 25, bh: 19, hr: 14.6, tilt: 22, leg: 9, legC: '#2a2624', legW: 1.6, hx: 0.8, hy: 0.62, fit: [0.92, 4],
    body: '#86683e', marks: [under('#f8d01c', 1.2), ['#f8d01c', 0.72, 0.32, 0.36, 0.5]],
    // black crown; a broad white eyebrow from the forehead round to the nape, where the two meet; a black mask from the
    // bill through the eye to the nape; a white throat below it, then the yellow belly
    hc: W, hm: [cap(K, -0.5, -4), ['#f6c81a', -0.15, -1.0, 0.3, 0.08, 8],
      { c: K, p: [[1.0, -0.06, 1], [0.6, -0.24], [0.1, -0.28], [-0.5, -0.24], [-0.9, -0.16, 1], [-0.86, 0.06], [-0.4, 0.2], [0.1, 0.26], [0.6, 0.2], [0.98, 0.16, 1]] },
      ['#f8d01c', -0.3, 1.08, 0.75, 0.3]], dark: 1,
    bill: { L: 0.9, D: 0.36, c: '#221e1c', arch: 0.03 },
    wing: { c: '#7a5a32', marks: [['#c4702e', 0.5, 0.22, 0.62, 0.5], ['#d8843a', 0.62, 0.52, 0.5, 0.14, 6], ['#e09048', 0.32, 0.2, 0.04, 0.55, 15], ['#e09048', 0.55, 0.3, 0.04, 0.5, 15], ['#c4702e', 0.05, -0.3, 0.34, 0.32]] },
    tail: { c: '#7a5832', len: 22, w0: 5.4, w1: 5.6, end: 'square', droop: 6, marks: [['#c4702e', 0.6, 0.8, 0.5, 0.28], ['#c4702e', 0.6, -0.8, 0.5, 0.28]] },
  },
  red_legged_honeycreeper: { // a small violet-blue honeycreeper: turquoise cap, black mask, black back, wings and tail, a long curved bill and bright red legs
    bw: 19, bh: 15.5, hr: 13.5, tilt: 26, leg: 12, legC: '#ec2e26', legW: 2.1, hx: 0.8, hy: 0.6,
    body: '#3f44cc', marks: [[K, -0.25, -0.8, 0.95, 0.42, 6], ['#5a5fe0', 0.55, 0.35, 0.36, 0.42]],
    hc: '#3f44cc', hm: [cap('#58eee6', -0.4, 8), [K, 0.3, -0.06, 0.78, 0.17, 6]], dark: 1,
    bill: { L: 1.0, D: 0.22, c: K, droop: 0.24 },
    lining: '#f6d02a', // a flash of lemon-yellow under the wings, only in flight
    wing: { c: '#1d1b22', marks: [['#36343e', 0.55, 0.32, 0.03, 0.45, 15]] },
    tail: { c: '#1d1b22', len: 14, w0: 4.2, w1: 4.2, end: 'square', droop: 6 },
  },
  montezuma_oropendola: { // a crow-sized oropendola: chestnut body, black head, a bare blue cheek and pink wattle, a huge black bill tipped orange, a yellow tail with a dark centre
    bw: 34, bh: 19.5, hr: 12.5, tilt: 34, leg: 14, legC: '#2a2422', legW: 2.6, hx: 0.9, hy: 0.56, fit: [0.86, 5], // long and heavy: a slim head on a big body
    body: '#6a2e16', marks: [['#221c1a', 0.86, 0.1, 0.36, 0.72, -10], ['#3a1c12', 0.55, 0.45, 0.42, 0.45, -20], ['#8a4426', -0.3, -0.3, 0.5, 0.3, -6]],
    hc: '#221c1a', hm: [['#463c3a', -0.2, -0.66, 0.52, 0.15, -14], ['#4aa8ea', 0.38, 0.3, 0.46, 0.36, -14], ['#9cd6f6', 0.3, 0.2, 0.16, 0.1, -12], ['#f27a96', 0.82, 0.86, 0.3, 0.4]], dark: 1,
    eye: { r: 0.2 },
    bill: { L: 2.1, D: 0.9, c: '#1e1a18', c2: '#1e1a18', arch: 0.1, droop: 0.1, front: 1, uf: 0.56, mu: [['#f2841c', 2.85, 0.0, 0.5, 0.7]], ml: [['#f2841c', 2.75, 0.3, 0.5, 0.6]] },
    wing: { c: '#7e3a1c', len: 1.1, marks: [['#9a5030', 0.3, -0.2, 0.4, 0.3], ['#5e2a14', 0.86, 0.1, 0.3, 0.55], ['#5e2a14', 0.55, 0.36, 0.03, 0.42, 15]] },
    tail: { c: '#f4c41c', len: 40, w0: 6.5, w1: 7.6, end: 'round', droop: 8, marks: [['#3e2010', 0.55, 0, 0.6, 0.2], ['#fbe27a', 0.55, 0.62, 0.5, 0.1]] },
  },  rufous_tailed_hummingbird: { // all glittering green in front down to a grey lower belly, a red bill tipped black, a cinnamon-rufous tail with dusky bronze tips and rufous under the tail
    ...HUMMER, bw: 17, bh: 13.5, hr: 12.6,
    body: '#3f9552', marks: [['#4aa85e', 0.55, 0.55, 0.55, 0.5, -18], // glittering green from the throat down over the breast and most of the belly
      { c: '#6f8f6e', p: HUM_BELLY(-0.1) }, { c: '#9b9a93', p: HUM_BELLY(0) }, // the lower belly grey, from below the green breast back between the legs, its top edge feathered into the green through a grey-green
      { c: '#3f9552', p: [[-0.5, 1.4, 1], [-0.52, 0.8], [-0.62, 0.56], [-0.8, 0.4], [-1.4, 0.3, 1], [-1.4, 1.4, 1]] }, ['#c46a32', -0.86, 0.66, 0.2, 0.15, -24], // green again behind the legs, and a small rufous tuft under the base of the tail
      { c: '#6a8a44', p: [[-1.4, -0.7, 1], [-0.9, -0.62], [-0.72, -0.4], [-0.72, -0.1], [-0.86, 0.12], [-1.4, 0.2, 1]] }, // the bronze-green rump, running on into the tail
      { c: '#e6f4e2', p: [[0.5, 0.3, 1], [0.64, 0.22], [0.8, 0.24, 1], [0.64, 0.27]] }], // a whitish gloss on the breast: glittering
    hc: '#409c56', hm: [{ c: '#c6f2cf', p: [[0.56, 0.5, 1], [0.66, 0.45], [0.76, 0.46, 1], [0.66, 0.49]] }, { c: '#c6f2cf', p: [[0.64, 0.64, 1], [0.72, 0.6], [0.8, 0.61, 1], [0.72, 0.64]] }, // two tiny glints of light on the glittering throat, well below and behind the bill
      { c: '#e6f4e2', p: [[-0.46, -0.6, 1], [-0.18, -0.78], [0.14, -0.78, 1], [-0.18, -0.72]] }], noBlush: 1, // a whitish gloss on the crown: glittering
    bill: { L: 1.28, D: 0.2, c: '#2a2422', droop: 0.06, mu: [{ c: '#e2523e', p: [[0.4, -0.6, 1], [1.72, -0.6, 1], [1.72, 0.6, 1], [0.4, 0.6, 1]] }], ml: [{ c: '#e86450', p: [[0.4, -0.6, 1], [1.72, -0.6, 1], [1.72, 0.6, 1], [0.4, 0.6, 1]] }] }, // coral-red, the outer third of both mandibles black, cut off crisply (a black bill painted red at the base, so the thin tip keeps its black edge); a very slight downward curve
    wing: { c: '#4a4744', len: 1.05, w: 0.7, span: 1.2, chord: 0.7 },
    tail: { c: '#c8642c', t: 'fan', n: 5, off: 3, len: 15, w0: 5, w1: 5, tip: 0.13, ftip: ['#6e6a3a', '#6e6a3a'], im: [HUM_TAIL_BASE], om: [HUM_TAIL_BASE], end: 'square', droop: 0 }, // cinnamon, each feather tipped dusky bronze-green, its base in the bronze-green of the rump so it grows out of the back
  },
  bananaquit: { // a tiny warbler-like bird: sooty grey cap and back, a long white eyebrow, a pale grey throat, a bright yellow breast and rump, a little white flash on the wing, a short curved bill
    bw: 19, bh: 15.5, hr: 13.5, tilt: 28, leg: 8, legC: '#4a4a52', legW: 1.3, hx: 0.8, hy: 0.58,
    body: '#585a62', marks: [under('#f7d42e', 1.12), ['#efe8cc', -0.32, 0.86, 0.5, 0.22, -6], { c: '#f4cf2c', p: [[-1.2, 0.02, 1], [-1.2, -0.45], [-0.9, -0.8, 1], [-0.7, -0.64], [-0.78, -0.4], [-0.84, -0.16], [-0.9, 0.02, 1]], off: ['sleep'] }], // yellow breast fading to off-white under the tail; the yellow rump, a narrow band where the back meets the tail, peeking out above the wingtip (hidden under the wings when it roosts)
    hc: '#2f2f36', dark: 1, noBlush: 1, hm: [{ c: '#b9bbbd', p: [[1.3, 0.24, 1], [0.92, 0.25], [0.56, 0.32], [0.22, 0.46], [-0.06, 0.66], [-0.24, 0.94], [-0.3, 1.3, 1], [1.3, 1.3, 1]] }, // the full pale grey chin and throat from under the bill down to the yellow breast; its edge drops away steeply behind the bill so it never reads as a mouth
      { c: '#fbf8ee', p: [[0.93, -0.06, 1], [0.7, -0.4], [0.4, -0.56], [0.04, -0.55], [-0.36, -0.44], [-0.72, -0.28], [-1.02, -0.12, 1], [-0.7, -0.15], [-0.34, -0.22], [0.0, -0.28], [0.24, -0.3], [0.52, -0.26], [0.86, -0.01, 1]] }, // the bold white eyebrow from the base of the upper bill, broadest over the eye, its lower edge resting on top of it, then running straight back and tapering to a point at the nape, so the black crown above it widens toward the back
      ['#e8606a', 0.97, 0.15, 0.045, 0.04]], // the tiny pink-red gape spot at the corner of the bill
    merge: { c: '#b9bbbd', y: 0.3, x: 0.08 }, // the grey throat runs on into the yellow breast: no rim under it (it reads as a jowl)
    eye: { ring: '#8e8e96', ringW: 1.28 }, // a thin grey ring so the dark eye reads on the black face
    bill: { L: 0.76, D: 0.24, c: '#232126', droop: 0.34, arch: 0.1 }, // short and clearly decurved
    wing: { c: '#3a3a42', marks: [['#2c2c33', 0.86, 0.1, 0.26, 0.52], { c: '#f4f2ea', p: [[0.5, 0.78, 1], [0.62, 0.24, 1], [0.78, 0.6, 1]] }] }, // dark primaries, a small white wedge at their base running in from the wing's lower edge
    tail: { c: '#2f2f36', len: 15, w0: 4.4, w1: 4.8, end: 'round', droop: 6, marks: [-1, 1].map((k) => ({ c: W, p: [[0.78, 1.4 * k, 1], [1.1, 1.4 * k, 1], [1.1, 0.38 * k, 1], [0.95, 0.4 * k], [0.9, 0.7 * k], [0.83, 0.95 * k]] })) }, // thin white edges round the corners of the tail
  },
  collared_aracari: { // a slim toucan: greenish-black hood and back, a pale yellow eye in bare red skin, a long ivory bill with a black lower mandible, culmen and saw-toothed edge, yellow below washed red with a dark breast spot and a red-and-black band across the belly, a red rump, a long graduated tail
    bw: 24, bh: 15.5, hr: 12.4, tilt: 34, leg: 8, legC: '#7c8a5a', legW: 2, hx: 0.88, hy: 0.5, fit: [0.8, -9],
    body: '#2c3d31', marks: [under('#f4d22c', 1.15), // yellow below
      oval('#26201e', 0.5, 0.36, 0.1, 0.16), // the dark spot in the middle of the breast, a slightly uneven oval
      ...[['#d22a22', 0.1], [K, 0.36]].map(([c, d]) => ({ c, p: [...ARC_BAND(d), ...ARC_BAND(d + 0.28).reverse()] })), // the belly band across the lower yellow, level and bowed with the belly's curve, wrapping round the sides: a broad red bar, a black bar as broad under it
      ['#7a3b1e', -0.24, 0.9, 0.17, 0.2], // the small chestnut thighs at the tops of the legs
      { c: '#d22a22', p: [[-1.3, -0.84, 1], [-0.9, -0.84], [-0.68, -0.62], [-0.66, -0.3], [-0.8, -0.04], [-1.3, 0.02, 1]] }], // the red rump above the base of the tail, clear of the short rounded wing
    band: { c: '#9c4a26', w: 3.4, a: [150, 262] }, // the chestnut collar round the hindneck where the hood meets the back (see c.band)
    hc: '#1d2420', dark: 1, noBlush: 1, hm: [rimCrescent('#9c4a26', 140, 205, 0.86)], // the collar carried on round the back of the head's lower rim, so the crescent wraps the whole nape
    eye: { ring: '#d8302a', ringW: 1.85, iris: '#f2d84a', r: 0.17, shutRing: 1 }, face: { pupil: 0.6 }, // pale yellow eye in bare red skin, the red skin still there when it shuts
    bill: { L: 2.62, D: 0.88, c: '#efe3c4', c2: '#24201e', arch: 0.22, droop: 0.22, front: 1, uf: 0.62, // a long bill (head and neck long), the top edge gently curved: ivory upper mandible, black lower one
      mu: [{ c: K, p: [[0.5, -0.64, 1], [1.8, -0.7], [3.0, -0.46], [3.6, 0.02, 1], [3.0, -0.22], [1.8, -0.36], [0.5, -0.3, 1]] }, { c: K, p: [[2.98, -0.46, 1], [3.7, -0.1], [3.7, 0.5, 1], [3.12, 0.42, 1]] }, // a black culmen stripe running into the black tip
        ...[1.2, 1.62, 2.04, 2.46].map((x) => { const y = 0.13 + 0.03 * (x - 0.6) + 0.035 * (x - 0.6) ** 2; return { c: K, p: [[x - 0.1, y + 0.1, 1], [x + 0.02, y - 0.17, 1], [x + 0.11, y + 0.1, 1]] }; }), // the saw-toothed edge
        ['#b88a6a', 0.66, -0.12, 0.14, 0.5]] }, // the base of the bill reddish-brown
    wing: { c: '#4a6648', len: 0.84, marks: [['#5f7d58', 0.28, -0.18, 0.36, 0.42], ['#2e4030', 0.86, 0.1, 0.24, 0.52], ...[[0.2, 0.62], [0.38, 0.44], [0.54, 0.24]].map(([x, y]) => ({ c: '#33473a', p: [[x, y - 0.05, 1], [x + 0.3, y - 0.12], [x + 0.46, y - 0.15, 1], [x + 0.3, y - 0.06], [x, y + 0.04, 1]] }))] }, // olive-green, clearly lighter than the black hood, a paler mid-green panel on the coverts and darker flight feathers, its feather edges drawn in fine dark strokes toward the tip; short and rounded, so the red rump shows behind it
    tail: { c: '#24302a', t: 'fan', n: 3, grad: 0.22, tip: 0, oc: '#2e3a30', len: 34, w0: 3.6, w1: 6.4, droop: 6, im: [{ c: '#d22a22', p: [[-0.1, -1.4, 1], [0.28, -1.4, 1], [0.33, -0.5], [0.35, 0], [0.33, 0.5], [0.28, 1.4, 1], [-0.1, 1.4, 1]] }] }, // a long graduated tail: three stepped feathers, the central pair longest, the red of the rump running onto its base (so it shows in flight too)
  },
  buff_throated_saltator: { // a big olive-green saltator: a grey face under an olive crown that runs on down the nape into the back, a short flat white eyebrow from over the lores to just past the eye, a white chin, a black stripe down each side of the throat from the bill, a pale cinnamon-buff lower throat, warm grey below going cinnamon-buff on the lower belly and under the tail, a stout conical black bill
    bw: 26, bh: 19, hr: 15, tilt: 24, leg: 9, legC: '#4e4844', hx: 0.6, hy: 0.6, fit: [0.92, 4],
    body: '#6f8a3c', marks: [under('#a3a19b', 1.12), oval('#b9b6ae', 0.2, 0.9, 0.6, 0.3, 0.7), oval('#d6a868', -0.5, 1.0, 0.7, 0.44, 0.3), oval('#d6a868', -0.62, 1.0, 0.54, 0.36, 0.45), oval('#d2a062', -0.74, 0.98, 0.4, 0.3, 0.7), { c: '#e0b67e', o: 0.45, off: ['perch', 'peck', 'sing', 'fly'], p: [[1.1, -0.36, 1], [1.04, 0.14], [0.94, 0.38], [0.78, 0.48], [0.64, 0.4], [0.58, 0.14], [0.6, -0.36, 1]] }, { c: '#e0b67e', o: 0.85, off: ['perch', 'peck', 'sing', 'fly'], p: [[1.1, -0.36, 1], [1.02, 0.06], [0.92, 0.26], [0.81, 0.34], [0.71, 0.28], [0.67, 0.06], [0.69, -0.36, 1]] }, { c: '#e0b67e', o: 0.45, off: ['perch', 'sing', 'fluff', 'fly', 'sleep'], p: [[1.1, -0.2, 1], [1.06, 0.3], [0.96, 0.62], [0.8, 0.76], [0.66, 0.66], [0.62, 0.3], [0.66, -0.2, 1]] }, { c: '#e0b67e', o: 0.85, off: ['perch', 'sing', 'fluff', 'fly', 'sleep'], p: [[1.1, -0.2, 1], [1.04, 0.24], [0.95, 0.52], [0.82, 0.64], [0.72, 0.56], [0.69, 0.26], [0.72, -0.2, 1]] }], // (head bent down to feed, sunk into the fluffed breast or asleep, the buff of the throat shows as a soft patch at the top of the breast) warm grey below, paler on the belly, the cinnamon-buff spreading forward from under the tail over the lower belly
    hc: '#8e9492', noBlush: 1, hm: [
      { c: '#76884e', o: 0.3, p: [[0.94, -0.3, 1], [0.6, -0.4], [0.2, -0.4], [-0.2, -0.26], [-0.5, 0.0], [-0.72, 0.36], [-0.84, 0.8], [-0.9, 1.3, 1], [-1.4, 1.3, 1], [-1.4, -1.4, 1], [1.3, -1.4, 1]] }, // the olive of the crown fading out softly over the grey face and the ear coverts...
      { c: '#76884e', o: 0.5, p: [[0.94, -0.42, 1], [0.6, -0.5], [0.2, -0.52], [-0.2, -0.42], [-0.54, -0.18], [-0.8, 0.2], [-0.94, 0.66], [-1.0, 1.3, 1], [-1.4, 1.3, 1], [-1.4, -1.4, 1], [1.3, -1.4, 1]] },
      { c: '#6f8a3c', p: [[0.9, -0.56, 1], [0.6, -0.64], [0.2, -0.66], [-0.2, -0.6], [-0.6, -0.4], [-0.9, -0.04], [-1.08, 0.5], [-1.14, 1.3, 1], [-1.4, 1.3, 1], [-1.4, -1.4, 1], [1.3, -1.4, 1]] }, // ...and solid on the crown and down the nape into the olive back
      { c: W, p: [[0.8, -0.22, 1], [0.66, -0.31], [0.5, -0.36], [0.36, -0.37], [0.22, -0.35], [0.12, -0.3, 1], [0.2, -0.38], [0.34, -0.44], [0.5, -0.44], [0.66, -0.38]] }, // the short white eyebrow from over the lores to just past the eye, hugging the top of the eye
      { c: '#e0b67e', p: [[0.66, 0.6, 1], [0.56, 0.76], [0.5, 0.92], [0.46, 1.3, 1], [1.3, 1.3, 1], [1.3, 0.6, 1]] }, // the cinnamon-buff throat (on the head it shows as a hint along the lower rim even with the head bent down or sunk in)...
      { c: '#f4f1ea', o: 0.6, p: [[0.93, 0.28, 1], [0.76, 0.46], [0.62, 0.6], [0.54, 0.72], [0.62, 0.8], [0.76, 0.82], [1.3, 0.84, 1], [1.3, 0.28, 1]] }, { c: '#f4f1ea', p: [[0.93, 0.28, 1], [0.77, 0.45], [0.64, 0.58], [0.58, 0.68], [0.66, 0.74], [0.8, 0.76], [1.3, 0.78, 1], [1.3, 0.28, 1]] }, // ...under a clear white wedge of chin right below the bill
      { ...RIBBON('#2a2624', SALT_MALAR, 0.13, 0.55, 0.4), off: ['peck/np', 'fluff', 'sleep', 'fly'] }, { ...RIBBON('#2a2624', SALT_MALAR_FLY, 0.13, 0.5, 0.4), off: ['perch', 'peck', 'sing', 'fluff', 'sleep'] }], // the narrow black stripe from the base of the lower mandible down the side of the throat, the grey cheek behind it (with the head bent down to feed the throat faces the ground: only the pale chin shows, a dark line along the underside of the head would read as a mouth; so too with the head sunk into the fluffed breast)
    hlow: [{ c: '#e0b67e', o: 0.3, p: [[0.44, 1.0, 1], [0.41, 1.3], [0.4, 1.62, 1], [0.56, 1.58], [0.7, 1.64], [0.86, 1.56], [1.02, 1.6], [1.6, 1.6, 1], [1.6, 0.6, 1]] }, { c: '#e0b67e', o: 0.55, p: [[0.46, 1.0, 1], [0.43, 1.25], [0.42, 1.48, 1], [0.56, 1.44], [0.7, 1.5], [0.86, 1.42], [1.02, 1.46], [1.6, 1.44, 1], [1.6, 0.6, 1]] }, { c: '#e0b67e', p: [[0.56, 0.74, 1], [0.5, 0.92], [0.46, 1.12], [0.44, 1.34, 1], [0.58, 1.3], [0.72, 1.36], [0.88, 1.28], [1.04, 1.32], [1.6, 1.3, 1], [1.6, 0.6, 1]] }, // the cinnamon-buff throat down the front of the neck, its lower edge stepping out softly into the grey breast...
      { c: '#f4f1ea', o: 0.6, p: [[0.93, 0.28, 1], [0.76, 0.46], [0.62, 0.6], [0.54, 0.72], [0.62, 0.8], [0.76, 0.82], [1.6, 0.86, 1], [1.6, 0.28, 1]] }, { c: '#f4f1ea', p: [[0.93, 0.28, 1], [0.77, 0.45], [0.64, 0.58], [0.58, 0.68], [0.66, 0.74], [0.8, 0.76], [1.6, 0.8, 1], [1.6, 0.28, 1]] }, // ...under the white chin
      { ...RIBBON('#2a2624', SALT_MALAR, 0.13, 0.55, 0.4), off: ['fly'] }, { ...RIBBON('#2a2624', SALT_MALAR_FLY, 0.13, 0.5, 0.4), off: ['perch', 'peck', 'sing', 'fluff', 'sleep'] }], // the black stripe carried on down, framing the buff and tapering out on the breast
    merge: [{ c: '#6f8a3c', y: -0.9, x: -2, x1: -0.5 }, { c: '#8e9492', y: 0.3, x: -0.5, x1: 0.5 }, { hl: 1, y: 0.3, x: 0.38, off: ['fluff', 'sleep', 'peck/np'] }], // (with the head sunk into the breast or bent down the throat stays inside the head's rim)
    bill: { L: 0.6, D: 0.8, c: '#26221f', c2: '#3a3532', arch: 0.1 },
    wing: { c: '#6a8434', marks: [['#7c9440', 0.14, -0.3, 0.3, 0.5], { c: '#5c7430', p: [[0.6, 0.9, 1], [0.66, 0.3], [0.78, 0.0], [0.94, -0.1], [1.1, 0.0, 1], [1.1, 0.9, 1]] }] }, // the duskier olive primaries at the tip of the folded wing
    tail: { c: '#5c7630', len: 30, w0: 5, w1: 5.8, end: 'round', droop: 6 }, // a long, slightly rounded tail, the outer feathers a little shorter
  },
  golden_hooded_tanager: { // a small jewel of a tanager: a shining golden-buff hood with a green-gold sheen over the crown, the sides of the head and the neck, a black mask from the forehead and lores round the eye and down over the chin and throat into a black breast, the mask edged all round with a thin line of violet-blue; a black back, a turquoise crescent on the shoulder and a turquoise rump, cobalt-blue flanks, a white belly from the lower breast to the vent, black wings and tail edged blue
    bw: 20, bh: 16.5, hr: 14.2, tilt: 24, leg: 8, legC: '#4a4a52', hx: 0.78, hy: 0.6, fit: [0.86, 4],
    body: '#1f1d22', marks: [{ c: '#3a6cd0', p: [[0.6, 0.16], [0.3, 0.06], [-0.1, 0.06], [-0.46, 0.16], [-0.78, 0.36], [-0.86, 0.52], [-0.6, 0.6], [-0.2, 0.62], [0.2, 0.68], [0.56, 0.72]] }, // cobalt-blue flanks, tapering out toward the vent...
      oval('#1f1d22', 0.74, 0.3, 0.56, 0.62, 1), // ...behind the black breast
      { c: W, p: [[0.66, 0.78], [0.4, 0.68], [0.1, 0.62], [-0.2, 0.58], [-0.5, 0.56], [-0.8, 0.58], [-1.0, 0.66], [-1.2, 1.3, 1], [1.2, 1.3, 1], [0.92, 0.92]] }, // the white belly from the lower breast to the vent
      oval('#46c6d2', -0.9, -0.16, 0.3, 0.4, 0.5), oval('#46c6d2', -0.94, -0.14, 0.2, 0.3, 0.9), // a soft turquoise rump, showing between the wing tip and the tail
      { c: '#e8c050', p: [[1.4, -1.4, 1], [1.4, -0.5, 1], [1.12, -0.44], [0.84, -0.5], [0.58, -0.66], [0.4, -0.9], [0.3, -1.4, 1]] }], // the golden hood carried a little way down the nape, its lower edge a soft curve into the black back
    hc: '#e8c050', dark: 1, noBlush: 1, eye: { iris: '#6e4632' }, hm: [
      oval('#bcc04c', -0.36, -0.46, 0.8, 0.56, 0.2), // a green-gold sheen on the crown and nape
      { c: '#6a64d8', p: [[1.0, -0.38, 1], [0.86, -0.46], [0.62, -0.53], [0.38, -0.56], [0.12, -0.53], [-0.12, -0.42], [-0.29, -0.22], [-0.35, 0.04], [-0.3, 0.3], [-0.17, 0.53], [-0.03, 0.74], [0.08, 0.94], [0.15, 1.3, 1], [1.3, 1.3, 1], [1.3, -0.38, 1]] }, // the thin violet-blue rim along the top and back of the mask
      { c: '#1f1d22', p: [[1.02, -0.27, 1], [0.86, -0.36], [0.62, -0.43], [0.38, -0.46], [0.14, -0.43], [-0.06, -0.33], [-0.2, -0.15], [-0.25, 0.07], [-0.2, 0.29], [-0.08, 0.5], [0.06, 0.7], [0.17, 0.9], [0.25, 1.3, 1], [1.3, 1.3, 1], [1.3, -0.27, 1]] }], // the black mask: a thin line across the forehead at the base of the bill (the forecrown gold), the lores, round the eye and back over the ear coverts (the eye in its middle), down over the chin and throat
    hlow: [{ c: '#e8c050', p: [[-0.7, 0.6, 1], [-0.62, 0.86], [-0.4, 1.02], [-0.14, 1.06], [0.06, 1.0], [0.17, 0.9, 1], [0.12, 0.6, 1]] }, { c: '#1f1d22', p: [[0.17, 0.9, 1], [0.24, 1.1], [0.32, 1.3], [0.4, 1.6], [1.5, 1.6, 1], [1.5, 0.8, 1]] }], // the gold carried a little way down the side of the neck, its lower edge a curve round into the black breast; the black throat carried on down into the black breast (the violet-blue edge stays on the head)
    merge: [{ c: '#e8c050', y: -0.6, x: -2, x1: 0.12 }, { hl: 1, y: 0.3, x: 0.0 }], hedge: ['#cfa23c', -1.4, -1.4, 1.62, 2.8], // the hood's cut edge drawn in a deeper gold, not a heavy dark rim
    bill: { L: 0.44, D: 0.36, c: '#24222a' },
    wing: { c: '#1c1a1f', marks: [oval('#46c6d2', 0.26, -0.42, 0.25, 0.21, 0.55), oval('#46c6d2', 0.26, -0.44, 0.18, 0.15, 1)], fm: [{ c: '#46c6d2', p: [[-0.02, -0.3], [0.2, -0.46], [0.46, -0.44], [0.3, -0.34], [0.1, -0.2]] }, { c: '#3466c8', o: 0.45, p: [[0.2, -0.3], [0.62, -0.34], [0.64, 0.5], [0.2, 0.7]] }, { c: '#3466c8', o: 0.35, p: [[0.62, -0.3], [0.98, -0.1, 1], [0.84, 0.3], [0.62, 0.5]] }] }, // a clear turquoise oval on the bend of the wing; in flight the black wing washed blue over the coverts and flight feathers
    tail: { c: '#1c1a1f', t: 'fan', fsq: 1, n: 3, grad: 0.1, tip: 0, len: 17, w0: 4.2, w1: 5.2, droop: 4, im: [{ c: '#3a7ad8', p: [[0.2, -0.56, 1], [0.5, -0.8], [0.86, -0.86], [0.98, -0.6, 1], [0.84, -0.66], [0.5, -0.62], [0.2, -0.42, 1]] }], om: [{ c: '#3a7ad8', p: [[0.2, -0.56, 1], [0.5, -0.8], [0.86, -0.86], [0.98, -0.6, 1], [0.84, -0.66], [0.5, -0.62], [0.2, -0.42, 1]] }] }, // a short black tail, slightly fanned and tapering to a rounded tip, each feather finely edged blue
  },
  hoffmanns_woodpecker: { // zebra-barred back, a buff-grey face and front, a whitish forehead, a small rounded red patch in the middle of the crown (male), a golden-yellow nape, yellowish nasal tufts over the bill, a soft yellow wash low on the belly, a white rump; the back and wings barred black and white in one even field, the primaries black spotted white
    ...WOODPECKER, bw: 25, bh: 16.5, hr: 13.8,
    body: '#ddd5c4', marks: [...[[0.0, 0.98, 0.56, 0.4], [0.02, 1.0, 0.46, 0.32], [0.04, 1.02, 0.36, 0.25], [0.06, 1.04, 0.26, 0.18]].map(([x, y, a, b]) => oval('#f2cc34', x, y, a, b, 0.24)), // a soft yellow wash low on the belly, deepening toward the belly's lower edge
      { c: W, p: [[0.75, -1.2], [0.7, -0.62], [0.2, -0.42], [-0.4, -0.3], [-1.1, -0.1], [-1.2, -1.2, 1]] }, ...HOF_ZEB((x) => (x > 0.2 ? -0.42 - (x - 0.2) * 0.4 : -0.42 + (0.2 - x) * 0.2)), // the back barred black and white
      { c: W, p: [[-0.8, -1.2, 1], [-0.78, -0.6], [-0.84, -0.2], [-0.9, 0.1], [-1.2, 0.2, 1]] }], // the white rump, unbarred
    hc: '#e2dacb', hm: [
      { c: '#f6f1e6', p: [[1.02, -0.24, 1], [0.86, -0.62], [0.66, -0.86], [0.52, -1.1, 1], [0.38, -0.84], [0.5, -0.56], [0.72, -0.4]] }, // the whitish forehead
      { c: '#dc3a26', o: 0.7, p: [[0.42, -1.1, 1], [0.39, -0.86], [0.24, -0.71], [0.07, -0.67], [-0.1, -0.71], [-0.24, -0.86], [-0.28, -1.1, 1]] }, { c: '#d6281e', p: [[0.38, -1.1, 1], [0.35, -0.88], [0.22, -0.74], [0.07, -0.7], [-0.08, -0.74], [-0.2, -0.88], [-0.24, -1.1, 1]] }, // a smaller rounded red spot in the middle of the crown, its edge softened only a touch, buff-grey between it and the nape
      { c: '#f2c230', o: 0.55, p: [[-0.18, -1.2, 1], [-0.22, -0.96], [-0.3, -0.72], [-0.38, -0.46], [-0.44, -0.2], [-0.5, 0.06], [-0.62, 0.26], [-0.84, 0.36], [-1.2, 0.4, 1]] }, { c: '#f2c230', p: [[-0.26, -1.2, 1], [-0.3, -0.94], [-0.38, -0.7], [-0.46, -0.44], [-0.52, -0.2], [-0.58, 0.02], [-0.68, 0.18], [-0.86, 0.26], [-1.2, 0.28, 1]] }, // the golden nape, a broad patch from the back of the crown down the back of the head, its lower edge soft
      oval('#e6d07a', 0.93, -0.13, 0.08, 0.06, 0.55)], // the yellowish nasal tufts over the base of the bill, faint
    hlow: [{ c: '#f2c230', o: 0.45, off: ['flip', 'fly'], p: [[-0.5, 0.06, 1], [-0.56, 0.34], [-0.66, 0.54], [-0.84, 0.64], [-1.4, 0.66, 1], [-1.4, 0.0, 1]] }, { c: '#f2c230', o: 0.8, off: ['flip', 'fly'], p: [[-0.56, 0.0, 1], [-0.6, 0.26], [-0.7, 0.42], [-0.86, 0.5], [-1.4, 0.52, 1], [-1.4, 0.0, 1]] }], // the gold carried on a little way down the hindneck, fading out onto the barred mantle
    merge: { c: '#e2dacb', y: 0.1, x: -0.4 }, // the buff-grey face runs on into the buff-grey breast, no rim between them
    bill: { L: 0.94, D: 0.28, c: '#2f2b2a', c2: '#4a4644' },
    lining: W, face: { pupil: 0.9 },
    wing: { c: W, nl: W, zb: HOF_ZEB(0.95), zbFlat: 1, marks: [{ c: K, p: [[0.5, 1.0, 1], [0.54, 0.5], [0.62, 0.2], [0.74, -0.06], [0.88, -0.2], [1.1, -0.2, 1], [1.1, 1.0, 1]] }, // the black primaries showing past the barred tertials...
      ...[[0.66, 0.4], [0.76, 0.26], [0.86, 0.14], [0.72, 0.62], [0.82, 0.48], [0.92, 0.34]].map(([x, y]) => [W, x, y, 0.035, 0.05])], // ...spotted white
    fmTop: [0.06, 0.18, 0.3, 0.42, 0.54].map((x) => STRAP(K, x, -0.6, x + 0.05, 0.8, 0.07, 0.03)), fm: [{ c: K, p: [[0.64, -0.6, 1], [0.66, 0.0], [0.62, 0.7, 1], [1.2, 0.7, 1], [1.2, -0.6, 1]] }, ...[[0.72, -0.2], [0.72, 0.08], [0.72, 0.34], [0.84, -0.12], [0.84, 0.12], [0.84, 0.32]].map(([x, y]) => [W, x, y, 0.03, 0.045])] }, // in flight: the inner wing barred evenly black and white, the primaries black spotted white
    tail: { c: K, len: 20, w0: 6, w1: 2.5, end: 'point', droop: -10, marks: [0.18, 0.32, 0.46, 0.6].map((x) => STRAP(W, x, -0.62, x + 0.03, 0.04, 0.032, 0.02)) }, // thin white bars on the inner webs of the central feathers
    fit: [0.95, 0],
  },





  // ───────── outback_station ─────────
  galah: {
    ...PARROT, legC: '#7a7a80',
    body: '#e3718c', marks: [['#a3a8ae', -0.25, -0.78, 1.05, 0.6, -6]], // grey back, wings and tail; rose-pink face, neck and underparts
    hc: '#e3718c', hm: [cap('#f7d9df', -0.3, -5)],
    crest: { t: 'fan', c: '#f7d9df', n: 4, len: 0.5, from: 0, to: 60, w: 0.3 },
    eye: { ring: '#e9b9c0', r: 0.18 },
    bill: { L: 0.48, D: 0.7, c: '#efe6d2', hook: 0.38, front: 1, uf: 0.62 },
    wing: { c: '#a3a8ae', fs: 'pt', marks: [['#8f959c', 0.88, 0.1, 0.3, 0.5]] },
    tail: { c: '#8f959c', len: 20, w0: 6, w1: 5.5, end: 'square', droop: 0 },
  },
  zebra_finch: {
    bw: 21, bh: 18.5, hr: 16.5, leg: 8, legC: '#e8762a',
    // zebra-barred throat and upper breast ending in a black breast bar; chestnut flanks spotted white
    body: '#8f8a80', marks: [under(W), ['#c4c2bc', 0.8, 0.05, 0.3, 0.75, -20], ...bars(K, 0.7, 0.98, 4, 0.05, 0.75, 0.024, -20), [K, 0.56, 0.2, 0.1, 0.78, -22], ['#b5562a', -0.15, 0.5, 0.6, 0.25, -6], ...spots(W, -0.15, 0.5, 0.48, 0.14, 5, 0.035, 0.035)],
    // the tear mark hangs straight down from the eye (black, white, black), the orange cheek behind it, fine bars on the throat
    hc: '#9da3a8', hm: [['#e8862e', 0.0, 0.24, 0.38, 0.3], [W, 0.52, 0.3, 0.13, 0.28], [K, 0.36, 0.3, 0.06, 0.28], [K, 0.68, 0.28, 0.05, 0.24],
      [K, 0.58, 0.66, 0.26, 0.04, -14], [K, 0.46, 0.77, 0.3, 0.04, -14], [K, 0.32, 0.87, 0.3, 0.04, -14]],
    bill: { L: 0.44, D: 0.46, c: '#e8401e' },
    wing: { c: '#857f74' },
    tail: { c: K, len: 14, w0: 5, w1: 5, end: 'square', marks: bars(W, 0.2, 0.9, 4, 0, 1.3, 0.05) },
  },
  crested_pigeon: {
    ...DOVE, hr: 12.5, legC: '#d86a7a', fit: [0.9, 8],
    body: '#b7adb0', marks: [under('#ccb6b9')],
    hc: '#b3adb2',
    crest: { t: 'point', c: '#3a3432', len: 1.6, ang: 8, w: 0.13, x: -0.1 },
    eye: { ring: '#e2503a', iris: '#e88a2a' },
    bill: { L: 0.5, D: 0.2, c: '#3a3432', droop: 0.06 },
    wing: { c: '#b09a86', fs: 'pt', marks: [...bars(K, 0.12, 0.6, 6, -0.1, 0.5, 0.016, 12), ['#3fb08a', 0.6, 0.55, 0.14, 0.18], ['#8a4fc0', 0.82, 0.5, 0.14, 0.18]] },
    tail: { c: '#5a5458', len: 24, w0: 6, w1: 5, end: 'round', droop: -4, marks: [[W, 1, 0, 0.06, 1.3]] },
  },
  budgerigar: {
    bw: 21, bh: 16, hr: 15, tilt: 48, leg: 4, hx: 0.85, hy: 0.45, legC: '#8a9ab0',
    body: '#72cf4c',
    hc: '#f8e24e', hm: [...bars(K, -0.95, -0.1, 5, -0.3, 0.6, 0.022, -20), ['#6a4fc8', 0.5, 0.52, 0.15, 0.11, 20], [K, 0.3, 0.8, 0.06, 0.06], [K, 0.55, 0.87, 0.06, 0.06], [K, 0.78, 0.82, 0.06, 0.06]],
    bill: { L: 0.3, D: 0.5, c: '#c9b88a', hook: 0.3, front: 1, cere: '#4a8ad8' },
    wing: { c: '#f2e052', fs: 'pt', marks: spots(K, 0.48, 0, 0.5, 0.85, 14, 0.035, 0.1, -30) },
    tail: { c: '#2a4a9a', len: 28, w0: 4.5, w1: 1.5, end: 'point', droop: -8 },
    fit: [0.95, 4],
  },
  australian_magpie: {
    bw: 28, bh: 19, hr: 14, tilt: 26, leg: 14, legC: '#3a3432', legW: 2.2, hx: 0.82, hy: 0.6,
    body: K, marks: [[W, 0.3, -0.9, 0.75, 0.34, 6], [W, -0.88, 0.2, 0.3, 0.5]], // the white hindneck runs on down onto the back
    // a clean white nape: from behind the crown down the back of the neck
    hc: K, hm: [{ c: W, p: [[-0.1, -1.1, 1], [-0.32, -0.7], [-0.46, -0.2], [-0.44, 0.4], [-0.3, 1.1, 1], [-1.2, 1.1, 1], [-1.2, -1.1, 1]] }], dark: 1,
    eye: { iris: '#a8522a' },
    bill: { L: 0.95, D: 0.34, c: '#dfe6ea', c2: '#dfe6ea', mu: [[K, 1.76, 0.15, 0.25, 0.3]], ml: [[K, 1.76, 0.2, 0.25, 0.3]] },
    wing: { c: K, fm: [[W, 0.32, -0.12, 0.3, 0.42, 6]], marks: [[W, 0.3, -0.1, 0.3, 0.5, 10]] },
    tail: { c: W, len: 22, w0: 6, w1: 5.5, end: 'square', marks: [[K, 0.9, 0, 0.3, 1.3]] },
    fit: [0.9, 0],
  },
  laughing_kookaburra: {
    bw: 26, bh: 21, hr: 20, tilt: 44, leg: 5, legW: 2.2, legC: '#8a8a7a', hx: 0.72, hy: 0.55,
    body: '#6b513c', marks: [under('#f1e9d6')],
    hc: '#f3ecda', hm: [['#6b513c', -0.05, -0.1, 1.0, 0.2, 8], ['#7a6048', -0.1, -1.02, 0.6, 0.4]], dark: 1, merge: { c: '#f2ebd8' },
    eye: { r: 0.17 },
    bill: { L: 1.3, D: 0.5, c: '#3a3432', c2: '#e3cfa0', arch: 0.03 },
    wing: { c: '#6b513c', fm: [['#6fb8e0', 0.3, -0.22, 0.24, 0.3, 8]], marks: spots('#6fb8e0', 0.32, -0.05, 0.3, 0.55, 7, 0.05, 0.11) },
    tail: { c: '#b5652e', len: 20, w0: 6, w1: 5.5, end: 'round', droop: 0, marks: [...bars(K, 0.2, 0.85, 4, 0, 1.3, 0.035), [W, 1, 0, 0.07, 1.3]] },
    fit: [0.82, -6],
  },
  splendid_fairywren: {
    bw: 18, bh: 17, hr: 15.5, tilt: 20, leg: 10, legW: 1.2, legC: '#4a4440', hx: 0.62, hy: 0.55,
    body: '#2a4fd6', band: [{ c: '#141a2e', w: 4.6, gap: 2.2, gc: '#4a3fd0', a: [24, 140] }, { c: '#141a2e', w: 7, a: [170, 290] }], // deep blue body; the black breast band drawn round under the head, and the black nape band across the top of the back (see c.band)
    hc: '#3f7cf0', hm: [cap('#1f2fa8', -0.2), ['#4a3fd0', 0.42, 0.9, 0.72, 0.42, -10], ['#62cdf2', -0.22, 0.22, 0.42, 0.3], [K, 0.1, -0.12, 0.95, 0.11, 3],
      rimCrescent('#141a2e', 118, 226, 0.66)], dark: 1, noBlush: 1, // deep cobalt crown, violet-blue throat, turquoise ear patch, and the black eye-line carried round the back of the head into the black nape band
    bill: { L: 0.34, D: 0.2 },
    wing: { c: '#2a56c8', marks: [['#5a8af0', 0.1, -0.2, 0.25, 0.4]], fm: [['#22398e', 0.74, 0.42, 0.5, 0.5], ['#3a68dc', 0.28, -0.22, 0.5, 0.3], ...[[0.88, 0.14], [0.72, 0.33], [0.53, 0.5], [0.32, 0.64]].map(([x, y]) => ['#5f8cf0', x - 0.06, y - 0.15, 0.02, 0.19, -28])] }, // open wing: blue coverts over darker flight feathers, each feather's pale edge running in from a notch of the trailing edge
    tail: { c: '#2a4fc0', len: 32, w0: 3.2, w1: 3.5, end: 'round', droop: -64 },
  },
  pink_cockatoo: {
    ...PARROT, bw: 26, hr: 17, legC: '#8a8a8a',
    body: '#f19886', marks: [[W, -0.7, -0.2, 0.6, 0.8], ['#f6c2b4', 0.3, 0.75, 0.8, 0.4]],
    hc: '#f4ab9c', hm: [['#e2604e', 0.85, -0.25, 0.2, 0.1]],
    crest: { t: 'fan', c: W, fold: 1, n: 6, len: 1.35, from: -18, to: 78, w: 0.22, bands: [[0.72, '#e0412e'], [0.5, '#f6cf3a'], [0.3, '#e0412e']] },
    eye: { r: 0.18 },
    bill: { L: 0.46, D: 0.68, c: '#f1e9da', hook: 0.36, front: 1, uf: 0.62 },
    wing: { c: '#fdf8f0', fm: [['#f39a84', 0.3, 0.25, 0.42, 0.5], ['#f8c9b6', 0.62, 0.3, 0.2, 0.5]], marks: [['#ece4da', 0.85, 0.1, 0.3, 0.5]] }, // white above; the salmon is only under the wing, seen in flight
    tail: { c: '#fbf7ef', len: 20, w0: 6, w1: 5.5, end: 'square', droop: 0 },
    fit: [0.84, 0],
  },
  diamond_dove: { // a tiny long-tailed dove: blue-grey head and breast, grey-brown wings starred with white, a thick coral-red eye ring
    ...DOVE, bw: 23, bh: 16, hr: 11.5, tilt: 16, leg: 5, legC: '#e07a80', hx: 0.86, hy: 0.7, fit: [0.94, 10],
    body: '#a7b2be', marks: [under('#c8d0d8'), ['#f4f2ec', -0.4, 0.78, 0.5, 0.28]],
    hc: '#aab6c4',
    eye: { ring: '#f0483a', ringW: 2.7, iris: '#f2902a', r: 0.19 },
    bill: { L: 0.46, D: 0.2, c: '#5a5660', droop: 0.05 },
    wing: { c: '#958e82', fs: 'pt', marks: [['#857f76', 0.92, 0.1, 0.25, 0.6], ...spots(W, 0.48, 0.1, 0.36, 0.42, 14, 0.052)] },
    tail: { c: '#8a8f97', len: 32, w0: 4.6, w1: 3, end: 'point', droop: 2, marks: [[W, 0.75, 0.82, 0.42, 0.3], [W, 0.75, -0.82, 0.42, 0.3]] },
  },
  willie_wagtail: { // a black-and-white fantail: black head, throat, back and wings, a white belly, a white eyebrow and a long fanned tail swished side to side
    bw: 20, bh: 16, hr: 14, tilt: 16, leg: 11, legC: '#2a2624', legW: 1.3, hx: 0.76, hy: 0.62,
    body: '#1f1d20', marks: [[W, 0.32, 0.72, 1.16, 0.98, -16], ['#1f1d20', 0.96, -0.18, 0.24, 0.5, -24], ['#3a3840', -0.2, -0.6, 0.6, 0.18, -6]], // white from the breast to the vent, under the black bib
    hc: '#1f1d20', hm: [[W, 0.4, -0.52, 0.82, 0.28, -10], ['#e8e4dc', 0.62, 0.34, 0.06, 0.05], ['#3a3840', -0.3, -0.6, 0.45, 0.14, -14]], dark: 1,
    eye: { r: 0.21 },
    bill: { L: 0.44, D: 0.24, c: '#1a181a' },
    wing: { c: '#19171a', marks: [['#38363e', 0.4, -0.25, 0.4, 0.12, 6], ['#34323a', 0.55, 0.36, 0.03, 0.42, 15]] },
    tail: { c: '#1b191c', len: 40, w0: 3.4, w1: 5.4, end: 'round', droop: -30 },
  },
  apostlebird: { // a stocky grey bird streaked paler on the head and breast, warm brown wings, a long black tail and a short stout black bill
    bw: 27, bh: 20, hr: 15, tilt: 22, leg: 12, legC: '#2a2624', legW: 2, hx: 0.8, hy: 0.6, fit: [0.88, 6],
    body: '#7d8185', marks: [under('#90949a'), ...spots('#b0b4b8', 0.58, 0.32, 0.38, 0.45, 9, 0.12, 0.03, -20)],
    hc: '#7d8185', hm: [...spots('#adb1b6', 0.05, -0.15, 0.68, 0.62, 8, 0.22, 0.05, -8), ['#9ca0a5', 0.62, 0.7, 0.5, 0.35]],
    bill: { L: 0.5, D: 0.44, c: '#24201e', arch: 0.06 },
    wing: { c: '#8a5228', len: 1.08, marks: [['#a8683a', 0.3, -0.2, 0.45, 0.34], ['#c08050', 0.55, 0.36, 0.03, 0.42, 15], ['#5a3418', 0.88, 0.1, 0.28, 0.55]] },
    tail: { c: '#141214', len: 42, w0: 5.6, w1: 6.8, end: 'round', droop: 4, marks: [['#2e3632', 0.5, 0.2, 0.5, 0.1]] },
  },
  australian_ringneck: { // the Twenty-eight form of the ringneck: a sooty-black hood with blue cheeks and a red brow, a thick yellow collar, green all over below, a long green-blue tail
    ...PARROT, bw: 24, bh: 18.5, hr: 15, legC: '#6a6a72', fit: [0.86, 8],
    body: '#38a04a', marks: [['#5cc05a', 0.05, 0.9, 0.9, 0.55, -10], ['#2c8a3e', -0.35, -0.62, 0.8, 0.4], ['#f4d42a', 0.74, -0.46, 0.2, 0.8, 22]], // the Twenty-eight form: green below too, no yellow belly
    hc: '#2a2a2e', hm: [['#4f78d8', 0.4, 0.44, 0.4, 0.3, -12], ['#f4d42a', -0.48, 0.58, 0.85, 0.32, 48], ['#d8302a', 0.8, -0.44, 0.24, 0.14, -32], ['#3a3a40', -0.2, -0.6, 0.5, 0.2, -10]], dark: 1,
    bill: { L: 0.46, D: 0.66, c: '#d9d8d0', hook: 0.36, front: 1, uf: 0.62 },
    wing: { c: '#2f9a46', fs: 'pt', marks: [['#5ac25a', 0.25, -0.3, 0.4, 0.3], ['#3a6ac8', 0.86, 0.1, 0.3, 0.55]] },
    tail: { c: '#2f8c6a', len: 38, w0: 5, w1: 2.4, end: 'point', droop: -2, marks: [['#4a8ad8', 0.75, 0.7, 0.4, 0.35], ['#4a8ad8', 0.75, -0.7, 0.4, 0.35]] },
  },  cockatiel: { // a slim grey cockatoo: yellow face, a round orange ear patch, a wispy yellow-and-grey crest, a broad white patch along the wing, a long pointed grey tail
    ...PARROT, bw: 24, bh: 17.5, hr: 14, tilt: 52, leg: 5, legW: 2, legC: '#8a8086', hx: 0.86, hy: 0.46, fit: [0.86, 6],
    body: '#82817f', marks: [under('#959391', 1.05)],
    hc: '#82817f', hm: [{ c: '#f2d43c', p: wash(0, 0) }, ['#ee7a2c', 0.04, 0.32, 0.25, 0.23]], hedge: ['#c9a21c', -0.2], noBlush: 1, // a grey head, the face and fore-crown yellow from the forehead and lores into the crest and down the throat, its smooth back edge running into the grey nape behind the eye; the orange patch on the ear coverts; the face's front edge cut in gold, not grey
    crest: { t: 'wisp', c: '#9a9a9a', base: '#f2c230', n: 5, len: 1.6, ang: 30, spread: 22, w: 0.13, split: 0.52, x: 0.34 }, // a bundle of long tapering crest feathers from the forehead, swept up and back with the tips curling forward: yellow below, grey tips
    bill: { L: 0.36, D: 0.56, c: '#8c8886', hook: 0.3, front: 1, uf: 0.62 },
    wing: { c: '#737170', fs: 'pt', marks: [{ c: W, p: [[-0.3, -1.1, 1], [0.74, -1.1, 1], [0.74, -0.46, 1], [0.6, -0.28], [0.42, -0.08], [0.24, 0.07], [0.04, 0.16], [-0.3, 0.2, 1]] }, ['#5f5d5c', 0.9, 0.1, 0.24, 0.55]], // the broad white shoulder panel: the leading edge and inner coverts, about a third of the folded wing, its lower edge one clean curve sweeping up toward the wingtip
      fm: [{ c: W, p: [[0.08, -0.5], [0.44, -0.6], [0.6, -0.4], [0.5, -0.08], [0.12, -0.1]] }, ['#5f5d5c', 0.88, 0.1, 0.24, 0.6]] }, // flight: the white band across the upper wing
    tail: { c: '#5c5a59', t: 'fan', fp: 1, n: 3, grad: 0.32, tip: 0, oc: '#8a8886', len: 36, w0: 3.4, w1: 6.2, droop: -4 }, // a long graduated tail: three tapering feathers stacked and splayed a little, the dark central pair longest, the paler outer ones stepping shorter
  },
  spinifex_pigeon: { // a small round cinnamon pigeon: a tall pointed rufous crest, a red mask of bare skin round a dark amber eye edged black above, a white stripe from the chin back under it, a black throat, a grey breast crossed by a white-and-black band, a white belly, fine black bars on the wings
    ...DOVE, bw: 23, bh: 17.5, hr: 11.8, tilt: 16, leg: 5, legC: '#6e5a66', hx: 0.86, hy: 0.66, fit: [0.92, 8],
    body: '#c47a46', marks: [under('#f3eee4', 1.05), // the white belly
      ...[['#f3eee4', 0], [K, 0.19], ['#f3eee4', 0.36]].map(([c, d]) => ({ c, lvl: SPX_LVL, p: [...SPX_BAND(0.24 + d), [-0.36, 1.4, 1], [1.4, 1.4, 1]] })), // across the breast, level and following the body's curve under the wing: a white bar, a black bar as deep, then the white belly; kept near level when it bows
      { c: '#a9a5a6', p: [[1.4, -1.4, 1], [1.4, 0.3, 1], [0.2, 0.3], [0.2, -0.24], [0.6, -1.4, 1]] }, { c: '#a9a5a6', lvl: SPX_LVL, p: [[1.4, -0.1, 1], ...SPX_BAND(0.24).slice(0, 4), [0.2, -0.1]] }], // the grey upper breast, running up into the grey neck, its back edge melting into the cinnamon under the wing; its lower edge kept on the band
    hc: '#c47a46', hm: [{ c: '#a9a5a6', p: [[1.4, 0.3, 1], [0.6, 0.36], [0.0, 0.3], [-0.5, 0.36], [-0.8, 0.7, 1], [-0.4, 1.4, 1], [1.4, 1.4, 1]] }, // the grey sides of the neck below the white stripe
      [K, 0.51, -0.21, 0.46, 0.27, -4], ['#e0362c', 0.53, -0.09, 0.44, 0.25, -4], // an oval of bare red skin from the bill back round the eye, a thin black line along its top edge
      { c: W, p: [[0.66, 0.2, 1], [0.2, 0.18], [-0.26, 0.16, 1], [-0.24, 0.27, 1], [0.2, 0.29], [0.68, 0.31, 1]] }, // a white stripe from the chin straight back under the red, level, never touching the bill
      { c: '#2a2422', p: [[0.98, 0.26, 1], [0.68, 0.3, 1], [0.48, 0.38, 1], [0.7, 0.9, 1], [0.92, 0.6, 1]] }], dark: 0, noBlush: 1, // the small black bib under the bill, pointing down the throat
    merge: { c: '#a9a5a6', y: 0.3, x: -0.6 }, // the grey neck runs on into the grey breast: no head rim across it
    crest: { t: 'point', c: '#b86c3a', len: 1.55, ang: -9, w: 0.14, x: -0.02 }, // one tall, slender rufous spike, tipped a little forward
    eye: { iris: '#9c5a1e', r: 0.17 }, face: { pupil: 0.78 }, // a dark amber eye, not a glowing yellow one
    bill: { L: 0.44, D: 0.2, c: '#2a2426', droop: 0.05 },
    wing: { c: '#c07646', fs: 'pt', marks: [...[0.12, 0.23, 0.34, 0.45, 0.56].flatMap((x, i) => (i % 2 ? [-0.36, 0.26] : [-0.08]).map((y) => SPX_BAR(x + y * 0.1, y, 0.25))), // fine barring: rows of short, thin black bars across the coverts, each bowed a little with its feather's edge, staggered row to row
      { c: '#6a4a8a', p: [[0.3, 0.5, 1], [0.6, 0.42], [0.86, 0.3, 1], [0.84, 0.46], [0.6, 0.62], [0.32, 0.7, 1]] }, { c: '#9a8a48', p: [[0.4, 0.5, 1], [0.62, 0.45], [0.8, 0.36, 1], [0.62, 0.5]] }, // the glossy purple bar along the secondaries, a bronze sheen along it
      ['#8a6048', 0.92, 0.1, 0.22, 0.55]], // browner primaries
      fm: [['#8a6048', 0.88, 0.1, 0.3, 0.5], ...[-0.16, -0.02, 0.12, 0.26].flatMap((y, i) => (i % 2 ? [0.14, 0.3, 0.46] : [0.22, 0.38]).map((x) => ({ c: '#2a1f1a', p: [[x - 0.06, y + 0.01, 1], [x, y - 0.02], [x + 0.06, y + 0.01, 1], [x, y + 0.005]] }))), { c: '#6a4a8a', p: [[0.12, 0.42, 1], [0.46, 0.34], [0.5, 0.48, 1], [0.12, 0.62, 1]] }] }, // flight: fine dark bars along the coverts, the purple speculum on the inner trailing edge, brown primaries
    tail: { c: '#6e4e3a', t: 'fan', n: 5, off: 3, len: 19, w0: 5, w1: 5.6, tip: 0.14, ftip: ['#3e2c22', '#3e2c22'], droop: 2 }, // a dark-tipped tail cut as feathers, so it fans when cocked in display
  },

  crimson_chat: { // a small brown-backed chat: crimson crown, breast and rump, a black mask through a pale eye, a snow-white throat, a thin curved bill, long legs, a dark tail tipped white
    bw: 19, bh: 15, hr: 13, tilt: 24, leg: 13, legW: 1.3, legC: '#2a2624', hx: 0.78, hy: 0.6,
    body: '#77604a', marks: [{ c: '#d81e3c', p: [...CHAT_BREAST.slice(0, 5), [-0.3, 0.4], [-0.44, 0.7], [-0.46, 1.4, 1], [1.4, 1.4, 1]] }, { c: '#efe2d6', p: [[-0.5, 1.4, 1], [-0.52, 0.8], [-0.7, 0.62], [-1.0, 0.5], [-1.4, 0.5, 1], [-1.4, 1.4, 1]] }, ['#d81e3c', -0.9, -0.22, 0.24, 0.36], ['#5e4a38', -0.3, -0.78, 0.26, 0.06, -6], ['#5e4a38', 0.1, -0.84, 0.22, 0.05, -4]], // crimson high up the breast and down over the belly, ending behind the legs; the flank behind brown and the vent and under the tail buff-white, so no red runs under the wing to the rump; the crimson rump; a few darker streaks on the back; brown up behind the throat, so the nape runs on into the back
    hc: '#77604a', dark: 0, noBlush: 1, hm: [{ c: '#d81e3c', p: [[1.3, -1.4, 1], [1.3, -0.12, 1], [0.9, -0.2], [0.5, -0.27], [0.0, -0.28], [-0.45, -0.4], [-0.8, -0.66], [-0.9, -1.2, 1]] }, // the crimson crown from the forehead back over the crown, the nape left brown
      { c: '#fbf7f0', p: [[1.3, 0.02, 1], [0.6, 0.02], [0.2, 0.06], [-0.12, 0.2], [-0.32, 0.5], [-0.44, 0.84], [-0.5, 1.3, 1], [1.3, 1.3, 1]] }, // the snow-white chin and throat and lower face, up to the mask
      { c: '#d81e3c', p: [[1.3, 0.66, 1], [0.8, 0.7], [0.4, 0.76], [0.05, 0.86], [-0.24, 1.0], [-0.4, 1.3, 1], [1.3, 1.3, 1]] }, // the crimson breast meeting it high, just under the throat
      { c: K, p: [[0.93, -0.1, 1], [0.7, -0.3], [0.38, -0.38], [0.0, -0.34], [-0.36, -0.26], [-0.56, -0.18, 1], [-0.5, -0.04], [-0.2, 0.06], [0.1, 0.1], [0.4, 0.1], [0.7, 0.04], [0.93, -0.02, 1]] }], // a bold black mask from the lores through the eye (its pale iris kept) back over the ear coverts, as deep as the eye, kept above the bill
    merge: [{ c: '#d81e3c', y: 0.5, x: -0.46 }, { c: '#77604a', y: -0.7, x: -2, x1: -0.46 }], // no head rim across the body: the crimson breast runs on under the throat, the brown nape into the brown back
    eye: { iris: '#efe6c8', r: 0.18, shutInk: '#f6efe0' }, face: { pupil: 0.55 }, // the pale eye sits on the mask; shut, a cream line across it
    bill: { L: 0.62, D: 0.22, c: '#252224', droop: 0.14 },
    wing: { c: '#6a5442', len: 0.9, w: 0.86, marks: [['#836a52', 0.3, -0.22, 0.32, 0.26], ['#4e3e30', 0.86, 0.1, 0.24, 0.52]] },
    tail: { c: '#3a302a', t: 'fan', fsq: 1, n: 5, off: 2, len: 17, w0: 4, w1: 4.8, tip: 0.08, ftip: [W, '#3a302a'], droop: 6 }, // a dark, slightly fanned tail, thin white crescents on the tips of the outer feathers only
  },
  yellow_throated_miner: { // a pale grey honeyeater: black lores running into a broad rounded black patch below and behind the eye over the ear coverts, a patch of bright yellow skin just behind the eye above the black, a soft yellowish wash on the forehead and on each side of the throat below the cheek, the middle of the throat pale grey, a yellow bill and legs, scalloped grey breast, a white rump, a grey tail tipped white
    bw: 26, bh: 18, hr: 14, tilt: 26, leg: 11, legC: '#e8c43a', legW: 1.8, hx: 0.8, hy: 0.6, fit: [0.9, 4],
    body: '#9a9d9e', marks: [under('#dcdcd8', 1.1), ...[[0.7, 0.2], [0.5, 0.34], [0.78, 0.44], [0.32, 0.5], [0.58, 0.58]].map(([x, y]) => SCALLOP('#b6b6b2', x, y, 0.2)), oval('#f4f2ec', -0.9, -0.04, 0.26, 0.42, 0.5), oval('#f4f2ec', -0.94, -0.02, 0.17, 0.32, 0.9)], // pale below, the breast faintly scalloped; the white rump just above the base of the tail, its edge soft
    hc: '#a2a5a6', dark: 1, noBlush: 1, hm: [
      { c: '#d8d070', o: 0.5, p: [[1.0, -0.56, 1], [0.8, -0.72], [0.54, -0.78], [0.44, -0.6], [0.6, -0.44], [0.98, -0.32, 1]] }, { c: '#d8d070', o: 0.55, p: [[1.0, -0.5, 1], [0.82, -0.62], [0.64, -0.64], [0.6, -0.5], [0.76, -0.4], [0.98, -0.34, 1]] }, // a soft olive-yellow wash on the forehead
      ...MINER_THROAT, // the pale grey middle of the throat, and a soft yellow wedge on the side of the throat below the cheek
      { c: '#232021', p: [[0.97, -0.22, 1], [0.78, -0.29], [0.58, -0.35], [0.38, -0.38], [0.18, -0.35], [0.02, -0.27], [-0.14, -0.14], [-0.28, 0.03], [-0.4, 0.2], [-0.5, 0.36], [-0.48, 0.44], [-0.36, 0.44], [-0.2, 0.36], [-0.04, 0.24], [0.14, 0.14], [0.32, 0.1], [0.52, 0.03], [0.72, -0.04], [0.97, -0.09, 1]] }, // the black mask: one band from the base of the bill back through the eye (the eye inside it, its top edge level with the top of the eye), curving down and back over the ear coverts to a rounded point
      { c: '#f2d02a', p: [[0.15, -0.23], [0.06, -0.24, 1], [-0.04, -0.19], [-0.15, -0.1, 1], [-0.04, -0.07], [0.06, -0.07, 1], [0.15, -0.11]] }], // the small teardrop of bare yellow skin just behind the eye, inside the mask
    hlow: MINER_THROAT, // the throat carried on down the neck in the same shapes, fading out on the breast
    merge: [{ c: '#a2a5a6', y: -0.9, x: -2, x1: -0.3 }, { c: '#a2a5a6', y: 0.2, x: -0.3, x1: 0.6 }, { hl: 1, y: 0.2, x: -0.3 }], // no rim where the grey head meets the body: the nape runs into the back, the throat's own colours run on across the rim
    eye: { ring: '#2a2624', ringW: 1.24 }, // a thin dark rim round the eye, so the yellow skin beside it stays a patch and not a big yellow eye
    bill: { L: 0.66, D: 0.3, c: '#f0c62a', c2: '#e4b820', droop: 0.08 },
    wing: { c: '#8a8d8e', marks: [['#9ea0a0', 0.14, -0.3, 0.3, 0.5], { c: '#c4bf62', o: 0.8, p: [[0.3, 0.66, 1], [0.6, 0.4], [0.96, 0.06, 1], [0.7, 0.5], [0.36, 0.8]] }], fm: [{ c: '#c4bf62', o: 0.55, p: [[0.4, -0.36], [0.98, -0.1, 1], [0.9, 0.0], [0.44, -0.2]] }, { c: '#c4bf62', o: 0.55, p: [[0.3, 0.3], [0.7, 0.14], [0.74, 0.26], [0.34, 0.44]] }] }, // grey, the flight feathers edged olive-yellow
    tail: { c: '#86898a', t: 'fan', n: 3, fsq: 1, grad: 0.1, tip: 0.07, ftip: ['#f4f2ec', '#f4f2ec'], len: 26, w0: 4.2, w1: 6.6, droop: 6 }, // a grey tail, slightly fanned and tapering to the rump, its feathers narrowly tipped white
  },
  spiny_cheeked_honeyeater: { // a streaky grey-brown honeyeater: a long pink bill tipped black, a pale blue eye, a dark line through it, a bristly white cheek, a pinkish-buff throat and upper breast, a cream breast streaked brown, fine dark streaks on the crown and nape and faint ones on the back, a long dark tail tipped white
    bw: 25, bh: 17, hr: 13.5, tilt: 26, leg: 10, legC: '#6a6460', hx: 0.82, hy: 0.58, fit: [0.9, 4],
    body: '#857a6c', marks: [under('#efe6d6', 1.1), ...lstreaks('#6a5a4a', [[0.4, 0.66, 120], [0.2, 0.76, 130], [0.5, 0.86, 116], [0.0, 0.84, 140], [0.28, 0.98, 128], [-0.22, 0.82, 150]], 0.26, 0.08), ...lstreaks('#6a5e50', [[0.3, -0.74, 172], [0.0, -0.8, 176], [-0.32, -0.74, 182], [0.14, -0.6, 174], [-0.18, -0.6, 180], [-0.5, -0.56, 186]], 0.24, 0.05)], // faint streaks on the back
    hc: '#8a7e6e', hm: [...lstreaks('#5a4e42', [[0.6, -0.78, 200], [0.32, -0.88, 190], [0.02, -0.9, 180], [-0.3, -0.86, 168], [-0.58, -0.72, 156], [0.18, -0.72, 188], [-0.14, -0.74, 176], [-0.44, -0.62, 162], [-0.76, -0.5, 146], [-0.66, -0.3, 130]], 0.22, 0.05), // fine dark streaks on the crown and nape
      { c: '#e4c2a6', p: [[0.96, 0.3, 1], [0.6, 0.46], [0.3, 0.56], [0.0, 0.7], [-0.2, 0.9], [-0.3, 1.3, 1], [1.3, 1.3, 1], [1.3, 0.3, 1]] }, // the soft pinkish-buff throat
      { c: '#3a302a', o: 0.45, p: [[0.1, -0.17, 1], [-0.2, -0.12], [-0.56, -0.05, 1], [-0.2, -0.04], [0.1, -0.06, 1]] }, { c: '#3a302a', p: [[0.95, -0.13, 1], [0.7, -0.16], [0.4, -0.18], [0.14, -0.16], [-0.12, -0.11, 1], [0.14, -0.07], [0.4, -0.06], [0.7, -0.06], [0.95, -0.05, 1]] }, // the thin dark line from the bill through the eye, fading out behind it
      { c: '#f6f1e6', p: [[0.93, 0.07, 1], [0.7, 0.07], [0.46, 0.08], [0.2, 0.07], [0.0, 0.06], [-0.3, 0.0], [-0.5, -0.04], [-0.8, 0.02, 1], [-0.56, 0.12], [-0.86, 0.22, 1], [-0.58, 0.28], [-0.8, 0.42, 1], [-0.5, 0.42], [-0.66, 0.58, 1], [-0.36, 0.5], [-0.06, 0.4], [0.24, 0.28], [0.5, 0.2], [0.72, 0.15], [0.93, 0.13, 1]] }, // the white cheek: a wedge from the gape, widening back under the eye-line into a fringe of stiff, spiky feathers
      ...[[-0.1, 0.18, 172], [-0.34, 0.24, 170], [0.14, 0.15, 174]].map(([x, y, a]) => lstreaks('#d8d0c0', [[x, y, a]], 0.26, 0.05)[0])], // a few fine grey shafts in it
    hlow: [{ c: '#e4c2a6', p: [[-0.3, 0.9, 1], [-0.26, 1.08], [-0.14, 1.2], [0.06, 1.24], [0.22, 1.3], [0.4, 1.27], [0.58, 1.33], [0.78, 1.3], [1.5, 1.3, 1], [1.5, 0.3, 1]] }, { c: '#e4c2a6', o: 0.6, p: [[-0.27, 1.04, 1], [-0.18, 1.28], [0.02, 1.4], [0.2, 1.46], [0.38, 1.42], [0.56, 1.5], [0.76, 1.46], [1.5, 1.48, 1], [1.5, 1.2, 1]] }, { c: '#e4c2a6', o: 0.35, p: [[-0.22, 1.16, 1], [-0.1, 1.44], [0.1, 1.58], [0.3, 1.64], [0.48, 1.6], [0.66, 1.68], [0.86, 1.64], [1.5, 1.66, 1], [1.5, 1.3, 1]] }, { c: '#e4c2a6', o: 0.18, p: [[-0.16, 1.3, 1], [0.0, 1.62], [0.24, 1.78], [0.46, 1.76], [0.66, 1.84], [1.5, 1.82, 1], [1.5, 1.4, 1]] }, // the throat colour carried on down over the upper breast in one piece, its lower edge ragged and fading out by steps into the streaked cream...
      ...lstreaks('#6a5a4a', [[0.0, 1.42, 116], [0.32, 1.5, 108], [0.64, 1.52, 102], [0.16, 1.7, 112], [0.5, 1.72, 104]], 0.26, 0.08)], // ...the breast streaks running up across its lower edge
    merge: { c: '#e4c2a6', y: 0.3, x: -0.3 },
    eye: { iris: '#a9c6dc' }, face: { pupil: 0.6 }, noBlush: 1,
    bill: { L: 1.25, D: 0.28, c: '#e8949c', droop: 0.2, arch: 0.03, mu: [{ c: '#2a2422', p: [[1.76, -0.8, 1], [2.4, -0.8, 1], [2.4, 0.8, 1], [1.76, 0.8, 1]] }], ml: [{ c: '#2a2422', p: [[1.76, -0.8, 1], [2.4, -0.8, 1], [2.4, 0.8, 1], [1.76, 0.8, 1]] }] }, // a long, slightly down-curved bill, solid pink on its base two-thirds, the tip third black
    wing: { c: '#6e6458', marks: [['#7e7466', 0.14, -0.3, 0.3, 0.5], ...[[0.2, -0.2], [0.34, -0.36], [0.36, -0.04], [0.5, -0.22], [0.22, 0.14]].map(([x, y]) => SCALLOP('#a89c8a', x, y, 0.16)), { c: '#b8ad9a', p: [[0.3, 0.7, 1], [0.6, 0.5], [0.96, 0.08, 1], [0.66, 0.56], [0.34, 0.78]] }, ['#4e463e', 0.86, 0.3, 0.22, 0.12, 8]], fm: [['#7e7466', 0.18, -0.16, 0.26, 0.34], ...[[0.26, -0.24], [0.4, -0.3], [0.32, 0.02]].map(([x, y]) => SCALLOP('#a89c8a', x, y, 0.14)), { c: '#5c544a', p: [[0.6, -0.6, 1], [0.64, 0.0], [0.56, 0.7, 1], [1.2, 0.7, 1], [1.2, -0.6, 1]] }, STRAP('#9a8e7c', 0.67, -0.38, 0.69, 0.08, 0.026, 0.02), STRAP('#a49884', 0.76, -0.18, 0.8, 0.36, 0.036, 0.03), STRAP('#948876', 0.85, -0.46, 0.86, -0.08, 0.02, 0.01), STRAP('#9a8e7c', 0.93, 0.0, 0.96, 0.3, 0.028, 0.02)] }, // mottled coverts edged paler, the flight feathers edged whitish; in flight the darker primaries edged paler
    tail: { c: '#5c5349', t: 'fan', n: 3, fsq: 1, grad: 0.12, tip: 0.05, ftip: ['#f0ebe0', '#f0ebe0'], len: 30, w0: 4.2, w1: 6.8, droop: 6 }, // a long dark tail, slightly fanned and tapering to the rump, its feathers narrowly tipped white
  },
  mulga_parrot: { // a slim, long-tailed emerald grass parrot: a yellow band across the forehead to over the eye, a red patch on the hindcrown, a yellow patch on the shoulder, the bend of the wing and the outer webs of the flight feathers blue, the upper belly yellow going orange-red on the lower belly, thighs and vent, a red band above the tail, a long graduated tail, dark blue-green in the middle, the outer feathers blue going white at the tips
    ...PARROT, bw: 27.5, bh: 16, hr: 14.5, legC: '#8a8a92', fit: [0.8, 8],
    body: '#2fae58', marks: [oval('#5cc66c', 0.42, 0.8, 1.05, 0.84, 0.55), oval('#5cc66c', 0.5, 0.86, 0.8, 0.62, 0.45), // a paler green breast washed in softly
      oval('#f0cf3a', 0.14, 0.94, 0.6, 0.4, 0.5), oval('#f0cf3a', 0.04, 1.0, 0.46, 0.3, 0.9), // the yellow upper belly...
      oval('#e8542a', -0.38, 0.98, 0.52, 0.34, 0.45), oval('#e0482a', -0.52, 1.0, 0.38, 0.26, 0.85), oval('#e0482a', -0.76, 0.84, 0.26, 0.24, 0.7), // ...going orange-red over the lower belly, the thighs and the vent
      { c: '#d8302a', off: ['perch', 'peck', 'sing', 'fluff', 'sleep'], p: [[-1.3, -0.6, 1], [-0.9, -0.62], [-0.8, -0.3], [-0.9, 0.0], [-1.3, 0.02, 1]] }], // the red band above the tail (hidden under the folded wings)
    hc: '#33b35c', hm: [
      { c: '#f2d62a', o: 0.5, p: [[1.04, -0.2, 1], [0.94, -0.52], [0.78, -0.76], [0.58, -0.92], [0.36, -1.04, 1], [0.38, -0.8], [0.5, -0.64], [0.64, -0.5], [0.76, -0.36], [0.84, -0.18, 1]] }, { c: '#f2d62a', p: [[1.04, -0.2, 1], [0.95, -0.5], [0.8, -0.72], [0.62, -0.88], [0.44, -1.0, 1], [0.46, -0.82], [0.56, -0.68], [0.68, -0.54], [0.8, -0.38], [0.88, -0.2, 1]] }, // the yellow band across the forehead just above the bill, its back edge softened
      { c: '#d8302a', o: 0.45, p: [[-0.14, -1.2, 1], [-0.16, -0.86], [-0.28, -0.56], [-0.52, -0.38], [-0.8, -0.32], [-1.2, -0.32, 1]] }, { c: '#d8302a', p: [[-0.24, -1.2, 1], [-0.26, -0.9], [-0.36, -0.64], [-0.56, -0.48], [-0.82, -0.42], [-1.2, -0.42, 1]] }], // the red patch on the hindcrown, its edge softened into the green
    merge: { y: -0.4 }, // the green head runs on into the green body, no rim between them
    bill: { L: 0.32, D: 0.46, c: '#a8b0ba', c2: '#98a0aa', hook: 0.26, front: 1, uf: 0.62 },
    wing: { c: '#2a9e4c', fs: 'pt', marks: [{ c: '#f2d42a', o: 0.5, p: [[0.0, -0.5], [0.14, -0.78], [0.34, -0.8], [0.5, -0.6], [0.48, -0.3], [0.3, -0.16], [0.1, -0.2]] }, { c: '#f2d42a', p: [[0.06, -0.48], [0.18, -0.7], [0.34, -0.7], [0.44, -0.54], [0.42, -0.34], [0.28, -0.24], [0.12, -0.28]] }, // the yellow shoulder patch
      { c: '#2a5cb0', o: 0.45, p: [[-0.4, -1.1], [0.14, -1.0], [0.2, -0.7], [0.16, -0.36], [0.14, 0.0], [0.16, 0.4], [-0.4, 0.4]] }, { c: '#2a5cb0', o: 0.85, p: [[-0.4, -1.0], [0.07, -0.92], [0.11, -0.66], [0.08, -0.34], [0.07, 0.0], [0.09, 0.32], [-0.4, 0.32]] }, RIBBON('#2a5cb0', [[0.4, 0.8], [0.58, 0.6], [0.76, 0.38], [0.92, 0.16], [1.02, 0.04]], 0.16), // the blue bend of the wing, and the blue outer webs of the flight feathers along the wing's lower edge...
      { c: '#24406a', p: [[0.84, -0.2], [1.1, 0.04, 1], [0.84, 0.3]] }] , // ...to the blackish tip
    fm: [{ c: '#f2d42a', p: [[0.04, -0.34], [0.3, -0.44], [0.4, -0.26], [0.16, -0.14]] }, RIBBON('#2a5cb0', [[0.02, -0.4], [0.3, -0.5], [0.56, -0.46]], 0.12), { c: '#2a5cb0', p: [[0.6, -0.6, 1], [0.64, 0.0], [0.56, 0.7, 1], [1.2, 0.7, 1], [1.2, -0.6, 1]] }, { c: '#24406a', p: [[0.86, -0.4, 1], [0.86, 0.4, 1], [1.2, 0.4, 1], [1.2, -0.4, 1]] }] }, // in flight: the yellow shoulder, the blue leading edge, the blue primaries with blackish tips
    tail: { c: '#2a7a6e', len: 40, w0: 6.4, w1: 3.0, end: 'point', droop: -2, marks: MULGA_TAIL('#4a7ad8', '#24406a', '#3a86b0') }, // a long graduated tail, one tapering wedge broad at the base: the central pair longest, dark blue-green; the outer ones stepping shorter, blue, tipped white
  },




};
// ───────────────────────── plumage variants ─────────────────────────
// birdSVG(id, { variant }) swaps plumage for a second look of the same species: most often the female, sometimes a
// juvenile or a colour morph. Each entry takes the species config and returns overrides (same keys as SPECIES).
const recol = (list, map) => (list || []).map((m) => (Array.isArray(m) ? [map[m[0]] || m[0], ...m.slice(1)] : { ...m, c: map[m.c] || m.c }));
const VARIANTS = {
  northern_cardinal: { f: { label: 'female', o: (b) => ({ body: '#c9a684', hc: '#c9a684', hm: [['#6a5a52', 0.92, 0.25, 0.36, 0.42]], crest: { ...b.crest, c: '#c4644a' }, wing: { c: '#b8584a', marks: [['#a8805e', 0.2, -0.3, 0.45, 0.5]] }, tail: { ...b.tail, c: '#b04a3e' }, marks: [under('#d8bc9c')] }) } },
  american_goldfinch: { f: { label: 'female', o: (b) => ({ body: '#d6c656', hc: '#d6c656', hm: [], marks: [under('#ebe08c'), [W, -0.78, 0.5, 0.4, 0.4]], wing: { ...b.wing, c: '#3a3632', marks: [[W, 0.3, 0.3, 0.04, 0.5, 15], [W, 0.66, 0.62, 0.3, 0.1]] }, tail: { ...b.tail, c: '#3a3632' }, bill: { ...b.bill, c: '#c9a07a' }, face: {} }) } },
  house_finch: { f: { label: 'female', o: (b) => ({ marks: [under('#e6dccb'), ...spots('#8a7460', 0.1, 0.6, 0.75, 0.45, 12, 0.14, 0.035, -10)], hm: [...spots('#86705c', 0.35, 0.55, 0.4, 0.35, 5, 0.12, 0.04)] }) } },
  baltimore_oriole: { f: { label: 'female', o: (b) => ({ body: '#f2ad3e', marks: [['#ad9550', 0.1, -0.9, 1.0, 0.32]], hc: '#d6a142', hm: [cap('#b89a4c', -0.3, -4), ['#f2ad3e', 0.7, 0.8, 0.6, 0.5]], dark: 0, wing: { ...b.wing, c: '#857a6c', marks: [['#e8d8a8', 0.15, -0.02, 0.06, 0.6, 15], [W, 0.36, 0.3, 0.045, 0.5, 15], [W, 0.68, 0.62, 0.3, 0.07]], fm: [[W, 0.3, -0.14, 0.045, 0.46, 8], [W, 0.44, 0.0, 0.045, 0.46, 8], ['#6c6256', 0.86, 0.1, 0.22, 0.6]] }, tail: { ...b.tail, c: '#c8962e', marks: [] } }) } },
  ruby_throated_hummingbird: { f: { label: 'female', o: () => ({ hm: [[W, 0.55, 0.78, 0.78, 0.5, -10], ...spots('#9aa89a', 0.55, 0.75, 0.35, 0.25, 4, 0.05, 0.05), [W, 0.1, -0.1, 0.07, 0.07]] }) } },
  annas_hummingbird: { f: { label: 'female', o: () => ({ hc: '#5aa36a', hm: [['#e6e3da', 0.55, 0.8, 0.6, 0.45], ['#d83f8f', 0.6, 0.78, 0.3, 0.24], [W, 0.1, -0.1, 0.07, 0.07]], hback: [] }) } },
  costas_hummingbird: { f: { label: 'female', o: () => ({ hc: '#5aa37a', hm: [['#eeece4', 0.55, 0.8, 0.6, 0.45], [W, 0.1, -0.1, 0.07, 0.07]], hback: [] }) } },
  western_tanager: { f: { label: 'female', o: (b) => ({ body: '#d6cc5c', marks: [['#9ea05c', -0.1, -0.88, 0.8, 0.3]], hc: '#cfc75a', hm: [['#b8b452', -0.5, -0.5, 0.6, 0.5]], wing: { ...b.wing, c: '#5e5c52', marks: [[W, 0.2, 0.0, 0.05, 0.5, 15], ['#e8e2a0', 0.4, 0.35, 0.035, 0.45, 15]] }, tail: { ...b.tail, c: '#6a685a' }, face: { big: 1.08 } }) } },
  vermilion_flycatcher: { f: { label: 'female', o: (b) => ({ body: '#8a7c72', marks: [under('#f3e6da'), ['#f2a07e', 0.0, 0.95, 0.8, 0.32], ...spots('#8a7a70', 0.55, 0.42, 0.32, 0.34, 14, 0.13, 0.022, 8)], hc: '#8a7c72', hm: [[W, 0.6, 0.8, 0.55, 0.4], ...spots('#9a8a80', 0.5, 0.85, 0.3, 0.12, 3, 0.1, 0.03, 10), { c: '#5c5048', p: [[0.7, -0.1], [0.45, -0.24], [0.1, -0.2], [-0.5, -0.28], [-0.5, -0.12], [0.1, -0.02], [0.45, 0.02]] }], crest: { ...b.crest, c: '#8a7c72' }, dark: 0, face: { brow: [16, '#5c5048', 1.4, -1.45] } }) } },
  common_chaffinch: { f: { label: 'female', o: (b) => ({ body: '#958f74', marks: [under('#cbc4a8'), [W, -0.78, 0.6, 0.4, 0.3]], hc: '#a39c80', hm: [['#8a846a', 0, -1.25, 1.45, 1.0]], crest: { ...b.crest, c: '#8a846a' }, bill: { ...b.bill, c: '#b4aa96' }, face: { big: 1.06 } }) } },
  eurasian_bullfinch: { f: { label: 'female', o: (b) => ({ body: '#958a80', marks: [under('#c8ab92'), ...b.marks.slice(1)], hc: '#b4aaa2', hm: [['#958a80', -0.95, 0.35, 0.4, 0.7], ...b.hm.slice(1)], wing: { ...b.wing, marks: [['#958a80', 0.1, -0.5, 0.3, 0.4], ...b.wing.marks.slice(1)] } }) } },
  splendid_fairywren: { f: { label: 'female', o: () => ({ band: null, body: '#9c8e7c', marks: [under('#ece4d4')], hc: '#a39582', hm: [['#e0703e', 0.66, -0.05, 0.27, 0.15, 6]], eye: { ring: '#e0703e', ringW: 1.5 }, dark: 0, bill: { L: 0.34, D: 0.2, c: '#9a4f36' }, wing: { c: '#8a7c6a' }, tail: { c: '#6f92d6', len: 32, w0: 3.2, w1: 3.5, end: 'round', droop: -64 } }) } }, // her bill is reddish-brown (the eclipse male's stays black)
  zebra_finch: { f: { label: 'female', o: (b) => ({ marks: [under('#ece6da')], hm: b.hm.slice(1, 4), bill: { ...b.bill, c: '#f07a3a' } }) } }, // the tear mark but no orange cheek, barring or chestnut
  resplendent_quetzal: { f: { label: 'female', o: (b) => ({ body: '#2f8e62', marks: [under('#9fa3a2'), ['#c8202c', -0.45, 0.82, 0.48, 0.3, -10], ['#2f8e62', 0.82, -0.1, 0.45, 0.72], ['#6e8a48', 0.86, -0.2, 0.3, 0.55]], hc: '#6a8a44', hm: [['#7a9450', 0.4, -0.5, 0.5, 0.3], ['#9fa3a2', 0.62, 0.95, 0.45, 0.3]], crest: null, tail: { ...b.tail, slen: 22, c: '#4a5a50' }, bill: { ...b.bill, c: '#5a5450' } }) } },
  lesser_goldfinch: { f: { label: 'female', o: (b) => ({ body: '#7f9040', marks: [under('#dccf52')], hc: '#8a9a46', hm: [['#c6c25a', 0.55, 0.7, 0.6, 0.45]], dark: 0, wing: { ...b.wing, c: '#4e4c42', marks: [[W, 0.5, 0.42, 0.12, 0.26], ['#c8c8a0', 0.3, 0.25, 0.03, 0.4, 15]] }, tail: { ...b.tail, c: '#4e4c42' }, face: { big: 1.06 } }) } }, // greener above than an American female, with a white patch at the base of the primaries
  white_necked_jacobin: { f: { label: 'female', o: () => ({ band: null, marks: [under('#e8ede8'), ...scales('#2a8a52', 0.45, 0.55, 0.8, 0.65, 0.23, 1.0, 0.15, 1.35)], hc: '#2f9c5c', hm: [['#e8ede8', 0.55, 0.8, 0.62, 0.46], ...scales('#2a8a52', 0.55, 0.8, 0.64, 0.48, 0.2, 0.8, 0.35, 2.4)], dark: 0, tail: { c: '#2a7a52', t: 'fan', n: 5, off: 3, len: 16, w0: 4.2, w1: 4.8, tip: 0.13, otip: 0.36, ou: 0.2, ftip: ['#f4f6f0', '#1c3a2c'], sub: '#1c3a2c', end: 'square', droop: 0 } }) } }, // otip: broad white tips on every feather but the central pair (ou), each behind a dark band
  dark_eyed_junco: { f: { label: 'female', o: (b) => ({ hc: '#6e625c', marks: [under('#f4efe4'), ['#d9a584', -0.05, 0.5, 0.65, 0.3, -8], ['#6e625c', 0.9, -0.3, 0.45, 0.65]], tail: { ...b.tail, c: '#5e5852' } }) },
    // the grey eastern "Slate-colored" junco (1.31.0, the rare bird chase in England): slate all over above and down the
    // flanks, no brown back or pink sides, a clean white belly cut off sharply by the grey, the pale pink bill and white outer tail
    s: { label: 'slate-colored', o: (b) => ({ body: '#5f6269', hc: '#55585f', marks: [under('#f6f4ee'), ['#5f6269', -0.05, 0.5, 0.7, 0.34, -8], ['#55585f', 0.9, -0.3, 0.45, 0.65]],
      wing: { c: '#575a61', marks: [['#63666d', 0.15, -0.4, 0.45, 0.5]] }, tail: { ...b.tail, c: '#45474d' } }) } },
  australian_magpie: { f: { label: 'female', o: (b) => ({ marks: recol(b.marks.slice(0, 1), { [W]: '#c6cace' }).concat(b.marks.slice(1)), hm: recol(b.hm, { [W]: '#c6cace' }) }) } }, // the nape and back mottled grey, not clean white
  gambels_quail: { f: { label: 'female', o: (b) => ({ marks: [under('#e6d8ba'), ...b.marks.slice(2)], hm: [['#a2abb1', 0.55, 0.55, 0.62, 0.5], ...spots('#7e878e', 0.5, 0.62, 0.4, 0.3, 5, 0.05, 0.04)], crest: { ...b.crest, c: '#6e6258', k: 0.55 } }) } },
  green_honeycreeper: { f: { label: 'female', o: (b) => ({ body: '#5cbf5a', marks: [under('#acd98c')], hc: '#5cbf5a', hm: [], dark: 0, eye: { iris: '#a8462e' }, bill: { ...b.bill, c: '#4a4440', c2: '#c9b04a' }, wing: { c: '#49a64c', marks: [['#3a8a40', 0.85, 0.1, 0.3, 0.5]] }, tail: { ...b.tail, c: '#3f9446' } }) } },
  varied_thrush: { f: { label: 'female', o: (b) => { const m = { '#e8872f': '#efbd84', [K]: '#b0a08a' }; return { body: '#7c6d5c', hc: '#7c6d5c', marks: recol(b.marks, m), hm: recol(b.hm, m), wing: { ...b.wing, c: '#6b5d4e', fm: recol(b.wing.fm, m), marks: recol(b.wing.marks, m) }, tail: { ...b.tail, c: '#6b5d4e' } }; } } },
  european_robin: { juv: { label: 'juvenile', o: (b) => ({ body: '#8f7550', marks: [under('#e8d6b4'), ...spots('#8a6a44', 0.5, 0.35, 0.5, 0.55, 14, 0.07, 0.06)], hc: '#8f7550', hm: [...spots('#e8cf9e', 0.0, -0.2, 0.7, 0.6, 9, 0.08, 0.08), ...spots('#e8d6b4', 0.55, 0.7, 0.4, 0.3, 4, 0.08, 0.08)], wing: { ...b.wing, marks: [...spots('#e2c48e', 0.4, 0.1, 0.4, 0.5, 6, 0.05, 0.05)] } }) } },
  great_spotted_woodpecker: { juv: { label: 'juvenile', o: (b) => ({ hm: [['#d6281e', 0, -1.25, 1.45, 0.88], ...b.hm.slice(2)] }) } },
  eastern_bluebird: { f: { label: 'female', o: (b) => ({ body: '#8f8c8c', hc: '#8f8c8c', marks: [under('#e2aa7e'), [W, -0.25, 0.95, 0.62, 0.3, -6]], hm: [['#e2aa7e', 0.55, 1.0, 0.62, 0.4], ['#ece4d8', 0.62, 0.72, 0.42, 0.26]], eye: { ring: W }, lining: '#7590c8', wing: { c: '#6f90cc', marks: [['#4d6da8', 0.85, 0.1, 0.32, 0.6], ['#8f8c8c', 0.15, -0.45, 0.5, 0.4]], fm: [['#3f6cc4', 0.7, 0.2, 0.42, 0.7], ['#2f5aa8', 0.92, 0.1, 0.22, 0.6]] }, tail: { ...b.tail, c: '#4f7fd2' } }) } },
  black_headed_grosbeak: { f: { label: 'female', o: (b) => ({ body: '#86664a', marks: [under('#e8a35e'), ['#f2e2b8', -0.05, 0.94, 0.55, 0.28], ...spots('#9a7454', -0.25, 0.55, 0.45, 0.18, 6, 0.12, 0.028, -8), ...spots('#5e4430', -0.2, -0.6, 0.5, 0.2, 5, 0.14, 0.035, -4)], hc: '#5e4430', dark: 0, hm: [{ c: '#f3ead8', p: [[-0.95, -0.34, 1], [-0.4, -0.54], [0.2, -0.56], [0.72, -0.4, 1], [0.2, -0.38], [-0.4, -0.36]] }, ['#f3ead8', 0.4, 0.42, 0.55, 0.15, -12], ['#e8a35e', 0.62, 0.95, 0.55, 0.4], ['#8a6a4e', -0.15, -1.05, 0.55, 0.16]], eye: { shut: '#86664a' }, lining: '#5e4634', wing: { ...b.wing, c: '#5e4634' }, tail: { ...b.tail, c: '#5e4634', marks: [] } }) } },
  pyrrhuloxia: { f: { label: 'female', o: (b) => ({ body: '#9a9ca2', hc: '#9a9ca2', marks: [under('#c6c7cb'), ['#e0b8bc', 0.4, 0.62, 0.22, 0.26, -24]], hm: [['#7e8086', 0.92, 0.12, 0.2, 0.26], ['#c2c3c8', 0.62, 0.82, 0.5, 0.36]], crest: { ...b.crest, c: '#9a9ca2', tip: '#d8283c' }, eye: { ring: '#9a9ca2' }, face: {}, bill: { ...b.bill, c: '#f6c81e', c2: '#e6b012', D: 0.8 }, wing: { c: '#86888e', marks: [['#c85a64', 0.55, 0.74, 0.62, 0.13, 4], ['#c85a64', 0.96, 0.35, 0.13, 0.4, 10]], fm: [['#c85a64', 0.6, 0.9, 0.5, 0.11, 4], ['#c85a64', 0.95, 0.3, 0.16, 0.5, 8]] }, tail: { ...b.tail, c: '#807e82', marks: [['#c04a56', 0.62, 1.02, 0.6, 0.22], ['#c04a56', 0.62, -1.02, 0.6, 0.22], ['#b0505a', 1.0, 0, 0.1, 0.6]] } }) } }, // a buff-grey bird: only a blush on the breast, red at the crest tip and the wing and tail edges
  phainopepla: { f: { label: 'female', o: (b) => ({ body: '#77726f', marks: [['#8a8582', 0.45, 0.5, 0.5, 0.32, -20]], hc: '#77726f', hm: [], dark: 0, crest: { ...b.crest, c: '#77726f' }, wing: { c: '#65605e', fm: [{ c: '#cfc9c2', p: [[0.56, -0.3], [0.86, -0.3], [0.94, -0.12], [0.88, 0.06], [0.64, 0.24], [0.54, 0.0]] }], marks: [['#aaa49e', 0.36, 0.3, 0.03, 0.42, 15], ['#aaa49e', 0.56, 0.44, 0.03, 0.38, 15]] }, tail: { ...b.tail, c: '#5e5957' } }) } },
  eurasian_blackbird: { f: { label: 'female', o: (b) => ({ body: '#5f4735', marks: [under('#715640'), ...spots('#45321f', 0.55, 0.55, 0.42, 0.3, 9, 0.07, 0.05)], hc: '#5f4735', hm: [['#9c8064', 0.62, 0.8, 0.5, 0.38], ...spots('#4c3826', 0.62, 0.82, 0.34, 0.24, 5, 0.06, 0.05)], dark: 0, eye: { ring: '#7c624c', r: 0.19 }, bill: { ...b.bill, c: '#a8843a', c2: '#967434' }, wing: { ...b.wing, c: '#4f3b2c', marks: [] }, tail: { ...b.tail, c: '#47352a' } }) } },
  passerinis_tanager: { f: { label: 'female', o: (b) => ({ body: '#7b7a4c', marks: [under('#e8a43a', 1.1), ['#eaa232', -0.74, -0.12, 0.44, 0.72, 8], ['#c9c27a', 0.5, 0.3, 0.3, 0.3]], hc: '#8c8e8c', hm: [['#a2a4a2', 0.62, 0.72, 0.5, 0.36], ['#c99a50', 0.7, 0.98, 0.5, 0.26]], dark: 0, wing: { c: '#5f5e3a', len: 0.7, marks: [['#8a8858', 0.55, 0.36, 0.03, 0.42, 15]] }, tail: { ...b.tail, c: '#55533a', marks: [['#e2962e', 0.04, 0, 0.16, 1.3]] } }) } }, // grey head, olive back, ochre-orange rump and breast
  red_legged_honeycreeper: { f: { label: 'female', o: (b) => ({ body: '#7d8a44', marks: [under('#d6d082'), ...spots('#a2a45a', 0.5, 0.55, 0.4, 0.25, 7, 0.14, 0.03, -10)], hc: '#7d8a44', hm: [['#c8cc8a', 0.3, -0.42, 0.55, 0.09, -6], ['#d6d082', 0.6, 0.72, 0.5, 0.36]], dark: 0, legC: '#f2647e', legW: 2.5, lining: '#d8d27a', wing: { c: '#56602c', marks: [['#8a925a', 0.55, 0.32, 0.03, 0.45, 15]] }, tail: { ...b.tail, c: '#4e5628' } }) } }, // olive-drab, buff-yellow below, faintly streaked, a pale brow, the long black bill and pink-red legs
  red_bellied_woodpecker: { f: { label: 'female', o: (b) => ({ hm: [['#b9b4ac', 0, -1.25, 1.45, 0.78, -6], // grey crown
    { c: '#d6281e', p: [[-0.3, -1.04], [-0.76, -0.78], [-1.04, -0.3], [-1.0, 0.34, 1], [-0.74, 0.2], [-0.6, -0.2], [-0.3, -0.5], [0.0, -0.62, 1]] }, // red nape only
    ['#d6281e', 0.96, -0.2, 0.12, 0.1]] }) } }, // and a small red tuft over the bill
  indigo_bunting: { f: { label: 'female', o: (b) => ({ body: '#9a7a5c', marks: [under('#dcc8a8'), ...spots('#8c6c50', 0.42, 0.6, 0.42, 0.28, 8, 0.13, 0.026, -10)], hc: '#9a7a5c', hm: [['#efe5d2', 0.64, 0.86, 0.48, 0.36], ['#a8896a', 0.0, -0.95, 0.8, 0.3]], dark: 0, noBlush: 0, bill: { ...b.bill, c: '#8a8680', c2: '#b4aea4' }, lining: '#9a7a5c', wing: { c: '#7a5e46', marks: [['#dcc49c', 0.3, 0.3, 0.42, 0.06, 80], ['#dcc49c', 0.48, 0.38, 0.4, 0.055, 80], ['#8a8c96', 0.86, 0.1, 0.08, 0.5]], fm: [['#80828c', 0.75, 0.2, 0.12, 0.6], ['#dcc49c', 0.3, -0.1, 0.05, 0.45, 8], ['#dcc49c', 0.46, 0.0, 0.045, 0.42, 8]] }, tail: { ...b.tail, c: '#7a6c60', marks: [['#7182a8', 0.5, 0.78, 0.6, 0.12], ['#7182a8', 0.5, -0.78, 0.6, 0.12]] } }) } }, // brown, faintly streaked, a pale throat, buff wing bars and a blue wash in the wings and tail
  northern_flicker: { f: { label: 'female', o: (b) => ({ hm: b.hm.slice(0, 2) }) } }, // no red moustache: a plain grey face
  rufous_hummingbird: { f: { label: 'female', o: () => ({ band: null, body: '#5f9e62', marks: [under('#f1ebe0'), ['#e3955a', -0.1, 0.58, 0.62, 0.3, -10], ['#e3955a', 0.5, 0.4, 0.25, 0.25]], hc: '#5f9e62', hm: [['#f2eee4', 0.55, 0.8, 0.6, 0.45], ...spots('#6a9a6a', 0.55, 0.78, 0.36, 0.26, 6, 0.05, 0.05), ['#e0561e', 0.42, 0.8, 0.14, 0.12], [W, 0.1, -0.1, 0.07, 0.07]], hback: [], tail: { c: '#d47a3c', t: 'fan', n: 5, off: 3, len: 14, w0: 4, w1: 4.6, tip: 0.13, otip: 0.2, ou: 0.2, ftip: [W, '#2d4a34'], sub: K, end: 'round', droop: 0 } }) } }, // green back, rufous flanks, a speckled white throat with one orange spot, a rufous tail tipped black and white
  hooded_oriole: { f: { label: 'female', o: (b) => ({ body: '#e2c84c', marks: [under('#ecd458'), ['#a9a26a', 0.05, -0.9, 1.0, 0.36]], hc: '#d9c452', hm: [['#cdbf58', -0.5, -0.95, 0.95, 0.5, -10]], dark: 0, bill: { ...b.bill, L: 1.06, D: 0.23, c: '#4a4a4c' }, wing: { c: '#77746a', marks: [{ c: W, p: [[0.07, -1.15, 1], [0.28, -1.15, 1], [0.24, -0.5], [0.18, -0.06, 1], [0.12, -0.5]] }, [W, 0.5, 0.36, 0.03, 0.42, 20], ['#e8e4d6', 0.68, 0.64, 0.28, 0.06]], fm: [[W, 0.3, -0.18, 0.05, 0.42, 8], [W, 0.46, 0.0, 0.035, 0.44, 8], ['#5e5c54', 0.88, 0.1, 0.2, 0.6]] }, tail: { ...b.tail, c: '#a29a52', len: 33, w1: 4.3, marks: [] } }) } }, // yellow-olive, a faint olive wash on the crown and nape, greyer on the back, two white wing bars, no black at all; a long graduated tail and a long slim bill (not the stubby western tanager)
  gilded_flicker: { f: { label: 'female', o: (b) => ({ hm: b.hm.slice(0, -1), noBlush: 0 }) } }, // no red moustache: a plain grey face
  house_sparrow: { f: { label: 'female', o: (b) => ({ body: '#a08668', marks: [under('#d6cdbc', 1.1), ['#4e3a28', -0.42, -0.72, 0.24, 0.05, -6], ['#4e3a28', -0.05, -0.8, 0.2, 0.045, -4]], hc: '#a08a6e', hm: [cap('#86705a', -0.5, -4), { c: '#e4d6b8', p: [[0.16, -0.3, 1], [-0.2, -0.42], [-0.7, -0.46], [-1.12, -0.42, 1], [-0.8, -0.2], [-0.3, -0.24], [0.1, -0.25]] }, ['#ddd2bc', 0.62, 0.84, 0.5, 0.4]], bill: { ...b.bill, c: '#b49c76', c2: '#cbb894' }, wing: { c: '#8a7052', marks: [['#9c7c5a', 0.1, -0.3, 0.34, 0.38], { c: '#5e4630', p: [[0.31, -0.04, 1], [0.47, -0.16, 1], [0.475, -0.08, 1], [0.315, 0.04, 1]] }, { c: '#ebe1ca', p: [[0.315, 0.02, 1], [0.475, -0.1, 1], [0.485, 0.14, 1], [0.325, 0.26, 1]] }, { c: '#d0b48e', p: [[0.35, 0.4, 1], [0.53, 0.26, 1], [0.535, 0.33, 1], [0.355, 0.47, 1]] }, ['#4e3a28', 0.64, 0.36, 0.3, 0.14, 8], ['#4e3a28', 0.82, 0.54, 0.22, 0.11, 8], ['#cfb48e', 0.66, 0.5, 0.26, 0.04, 8]] }, tail: { ...b.tail, c: '#76624c' } }) } }, // plain brown, a pale buff stripe from just behind the eye widening back to the nape, a streaky back, one pale wing bar, no cap or bib
  cockatiel: { f: { label: 'female', o: (b) => ({ hc: '#a7a7a0', hedge: null, hm: [['#b7b28c', 0.2, 0.3, 0.5, 0.44], oval('#d6c873', 0.78, -0.3, 0.42, 0.36, 0.55), ['#d9925c', 0.06, 0.32, 0.22, 0.2]], crest: { ...b.crest, c: '#9e9b94', base: '#c9bd84' }, wing: { ...b.wing, ffm: [['#8a8886', 0.5, 0.1, 0.8, 1.0], ...[0.55, 0.7, 0.85].flatMap((x) => [-0.06, 0.18].map((y) => ['#efd86a', x, y + (x - 0.55) * 0.4, 0.035, 0.05]))] }, tail: { ...b.tail, c: '#6e6c69', oc: '#8e8b84', um: bars('#dccb6a', 0.3, 0.92, 6, 0, 1.4, 0.06) } }) } }, // a grey face with only a soft yellow wash fading out from the cheek, a duller orange cheek, a greyer crest, the underside of the tail barred soft yellow and grey, yellow spots under the wings in flight
  crimson_chat: { f: { label: 'female', o: (b) => ({ body: '#93795f', marks: [under('#f1e8e2', 1.3), ['#fbf7f0', 0.86, 0.1, 0.3, 0.56, -16], oval('#e9b3bd', 0.36, 0.4, 0.62, 0.48, 0.32), oval('#e9b3bd', 0.3, 0.38, 0.4, 0.3, 0.3), oval('#f7f0e8', 0.82, 0.44, 0.24, 0.42, 0.55), ['#f4ece8', -0.46, 0.86, 0.42, 0.2, -6], { c: '#e3849a', p: [[-1.2, 0.02, 1], [-1.2, -0.45], [-0.9, -0.8, 1], [-0.72, -0.66], [-0.8, -0.42], [-0.86, -0.18], [-0.92, 0.02, 1]] }, ['#7a644e', -0.3, -0.78, 0.26, 0.06, -6], ['#7a644e', 0.1, -0.84, 0.22, 0.05, -4]], hc: '#93795f', hm: [['#a48c72', 0.3, -0.9, 0.7, 0.3], { c: '#fbf7f0', p: [[1.3, 0.1, 1], [0.6, 0.12], [0.2, 0.18], [-0.12, 0.32], [-0.3, 0.6], [-0.2, 1.1], [1.3, 1.3, 1]] }], merge: { c: '#fbf7f0', y: 0.55, x: 0.05 }, eye: { ...b.eye, shutInk: null }, wing: { c: '#7c6450', len: 0.9, w: 0.86, marks: [['#957c62', 0.3, -0.22, 0.32, 0.26], ['#5e4c3c', 0.86, 0.1, 0.24, 0.52]] }, tail: { ...b.tail, c: '#4e4238', ftip: [W, '#4e4238'] } }) } }, // soft brown, the white throat running down onto the upper breast, a soft see-through pink wash over the breast side fading to buff-white at the front and on the belly, a pinkish rump just above the tail; no crimson cap or black mask
  hoffmanns_woodpecker: { f: { label: 'female', o: (b) => ({ hm: [{ c: '#f2ede2', p: [[1.02, -0.24, 1], [0.86, -0.6], [0.6, -0.86], [0.3, -0.98], [-0.1, -0.96], [-0.3, -0.84], [-0.1, -0.7], [0.4, -0.6], [0.7, -0.4]] }, b.hm[3], b.hm[4], b.hm[5]] }) } }, // no red: a whitish crown, the golden nape, the yellowish nasal tufts
  mulga_parrot: { f: { label: 'female', o: (b) => { const m = { '#f2d62a': '#c8b462', '#d8302a': '#b04a3a', '#f2d42a': '#c23a2c', '#2a5cb0': '#4a6a8a', '#24406a': '#3a4a5a' }; return { body: '#7a8a48', marks: [oval('#a2b878', 0.42, 0.8, 1.05, 0.84, 0.6), oval('#b2c88a', 0.5, 0.88, 0.8, 0.6, 0.5), oval('#b8c890', 0.0, 0.98, 0.6, 0.36, 0.5), b.marks[7]], hc: '#86844e', hm: [oval('#9a9c62', 0.4, 0.42, 0.5, 0.36, 0.55), ...recol(b.hm, m).map((x, k) => (k > 1 ? { ...x, o: (x.o || 1) * 0.7 } : x))], wing: { ...b.wing, c: '#6e8a44', marks: recol(b.wing.marks, m), fm: recol(b.wing.fm, m) }, tail: { ...b.tail, c: '#4e6e5a', marks: MULGA_TAIL('#5a7aa8', '#3a4a5a', '#53788a') }, bill: { ...b.bill, c: '#a09888', c2: '#928a7c' } }; } } }, // olive-brown and dull green, a greener cheek, a dull yellowish forehead band, a smaller, duller red patch on the hindcrown, a dull red shoulder patch at the front of the folded wing, a plain pale green belly
  rose_breasted_grosbeak: { f: { label: 'female', o: (b) => ({ body: '#8a6c4e', marks: [BELOW_WING('#f3ebdc'), ['#ecd4aa', 0.62, 0.22, 0.42, 0.36, -16], ...streaks('#6a4c34', [[0.78, 0.12], [0.62, 0.24], [0.84, 0.34], [0.46, 0.36], [0.66, 0.46], [0.3, 0.5], [0.5, 0.6], [0.14, 0.6], [0.34, 0.72], [-0.02, 0.66], [-0.22, 0.6], [0.2, 0.3], [-0.06, 0.34], [-0.3, 0.32], [-0.5, 0.24], [-0.42, 0.5], [-0.66, 0.4]], 0.15, 0.035, -14), ['#4e3a28', -0.42, -0.72, 0.24, 0.05, -6], ['#4e3a28', -0.05, -0.8, 0.2, 0.045, -4]], // the buff-white underparts streaked brown, the streaks running on back along the flank under the wing's edge
    hc: '#7c5e44', dark: 0, neck: { c: '#7c5e44', flat: 1 }, hlow: null, hm: [
      { c: '#4a3626', p: [[0.9, -0.36, 1], [0.66, -0.5], [0.36, -0.58], [0.0, -0.6], [-0.4, -0.56], [-0.72, -0.44], [-1.0, -0.3, 1], [-1.3, -1.3, 1], [1.3, -1.3, 1]] }, // the dark brown crown...
      { c: '#a88a6a', p: [[0.5, -0.82, 1], [0.1, -0.94], [-0.4, -0.9], [-0.8, -0.66, 1], [-0.4, -0.78], [0.1, -0.8]] }, // ...with a pale stripe down its middle
      { c: '#efe2c8', p: [[0.38, 0.06, 1], [0.2, 0.28], [-0.08, 0.42], [-0.4, 0.48], [-0.8, 0.44, 1], [-0.62, 0.58], [-0.3, 0.64], [0.04, 0.6], [0.3, 0.46], [0.5, 0.28, 1]] }, // a thin pale stripe under the cheek, above the dark malar...
      { c: '#54402e', p: [[0.4, -0.34, 1], [0.1, -0.38], [-0.2, -0.4], [-0.5, -0.38], [-0.78, -0.3], [-0.94, -0.1, 1], [-0.82, 0.12], [-0.72, 0.1, 1], [-0.62, 0.28], [-0.5, 0.25, 1], [-0.38, 0.4], [-0.24, 0.35, 1], [-0.1, 0.42], [0.02, 0.32, 1], [0.14, 0.26], [0.22, 0.1, 1], [0.3, -0.06]] }, // ...and the dark brown cheek behind and below the eye, its lower edge ragged
      { c: '#f6efe0', p: [[0.7, -0.4, 1], [0.46, -0.5], [0.16, -0.56], [-0.18, -0.55], [-0.46, -0.46], [-0.62, -0.38, 1], [-0.42, -0.36], [-0.14, -0.38], [0.14, -0.37], [0.4, -0.33], [0.66, -0.3, 1]] }, // the bold white eyebrow from above the front of the eye, ending before the nape
      { c: '#f1e6d0', p: [[0.98, 0.34, 1], [0.72, 0.46], [0.48, 0.6], [0.26, 0.76], [0.12, 0.96], [0.06, 1.3, 1], [1.3, 1.3, 1], [1.3, 0.34, 1]] }, // the pale buff throat, cut back from under the bill on a slant
      { c: '#4e3828', p: [[0.62, 0.5, 1], [0.46, 0.6], [0.28, 0.74], [0.14, 0.92], [0.06, 1.1, 1], [0.1, 0.88], [0.22, 0.7], [0.4, 0.56]] }], // a thin dark stripe down the side of the throat
    merge: [{ c: '#f1e6d0', y: 0.4, x: 0.05 }, { c: '#8a6c4e', y: 0.3, x: -1.2, x1: 0.05 }],
    eye: { shut: '#8a6c50', ring: '#8a6c50', ringW: 1.3 }, lining: '#5a4230', wing: { ...b.wing, c: '#5a4230', ffm: [['#5a4230', 0.5, 0.1, 0.9, 1.0], ['#f0c850', 0.12, 0.05, 0.3, 0.42], GRB_PRIM], marks: [['#6a5038', 0.12, -0.32, 0.3, 0.36], STRAP(W, 0.3, -1.0, 0.31, 0.2, 0.07, 0.03), STRAP('#f4ece0', 0.47, -1.0, 0.47, 0.36, 0.06, 0.035), { c: '#efe4d2', p: [[0.5, 0.44, 1], [0.6, 0.4, 1], [0.62, 0.62, 1], [0.52, 0.66, 1]] }, ['#7a5e44', 0.86, 0.1, 0.25, 0.5], ...[[0.66, -0.42], [0.76, -0.2]].map(([x, y]) => ({ c: '#d8c8b0', p: [[x - 0.05, y + 0.07], [x + 0.06, y + 0.06], [x + 0.12, y + 0.01, 1], [x + 0.07, y + 0.11], [x - 0.05, y + 0.11]] }))] },
    tail: { ...b.tail, c: '#5a4434', um: [] }, bill: { ...b.bill, c: '#cdbda6', c2: '#eadfcb' } }) } }, // streaky brown, a dark crown with a pale centre stripe, a bold white eyebrow over a dark brown cheek, a pale throat edged by a thin dark stripe, a buff breast streaked brown, two white wing bars and the same big pale bill
  red_winged_blackbird: { f: { label: 'female', o: (b) => ({ body: '#5c4636', marks: [under('#e0d4c0', 1.12), oval('#e8c6a2', 0.78, 0.24, 0.3, 0.3, 0.5),
      ...lstreaks('#34261c', [[0.98, 0.0, 96], [0.9, 0.16, 100], [0.96, 0.34, 102], [0.8, 0.28, 104], [0.86, 0.48, 108], [0.7, 0.42, 112], [0.76, 0.64, 116], [0.58, 0.56, 118], [0.64, 0.8, 124], [0.46, 0.72, 128], [0.46, 0.92, 134], [0.28, 0.84, 138], [0.12, 0.94, 146], [0.06, 0.74, 146], [-0.16, 0.86, 154], [-0.36, 0.74, 158], [-0.56, 0.62, 162]], 0.36, 0.11), // heavy dark streaks all down the breast, crowded right up to the throat
      ['#3a2a1e', -0.42, -0.72, 0.26, 0.05, -6], ['#3a2a1e', -0.05, -0.8, 0.22, 0.045, -4], ['#8a6c50', -0.25, -0.78, 0.3, 0.05, -4]],
    hc: '#4e3a2c', dark: 0, hm: [
      { c: '#7c624c', p: [[0.6, 0.02, 1], [0.3, 0.07], [-0.1, 0.05], [-0.48, 0.0], [-0.72, 0.06, 1], [-0.56, 0.36], [-0.1, 0.46], [0.3, 0.46], [0.62, 0.4, 1]] }, // the paler cheek, under the dark line through the eye
      oval('#e8c6a2', 0.5, 0.82, 0.7, 0.42, 0.95), oval('#e8c6a2', 0.3, 0.5, 0.62, 0.3, 0.45), oval('#e8c6a2', 0.12, 0.3, 0.5, 0.2, 0.22), // the peach wash: strongest on the chin and throat, fading up into the cheek with no edge
      { c: '#e8cca6', p: [[0.94, -0.24, 1], [0.7, -0.37], [0.4, -0.47], [0.1, -0.5], [-0.2, -0.47], [-0.42, -0.4], [-0.56, -0.33, 1], [-0.38, -0.3], [-0.14, -0.31], [0.12, -0.33], [0.4, -0.3], [0.66, -0.24], [0.92, -0.15, 1]] }, // the buff eyebrow from the bill back over the eye, tapering off behind it well short of the nape
      { c: '#3a2a1e', p: [[0.56, 0.5, 1], [0.3, 0.6], [0.04, 0.7], [-0.22, 0.82, 1], [0.04, 0.76], [0.3, 0.66]] }, // the thin dark line at the side of the throat
      ...lstreaks('#5a4232', [[0.4, 0.8, 104], [0.6, 0.72, 108], [0.18, 0.88, 100]], 0.24, 0.07)], // fine streaks on the lower throat
    hlow: lstreaks('#34261c', [[-0.12, 1.12, 98], [0.12, 1.08, 100], [0.36, 1.02, 104], [0.6, 0.98, 108]], 0.36, 0.11), // the breast streaks carried right up under the head
    merge: { c: '#e8c6a2', y: 0.4, x: -0.5 },
    eye: { shut: '#4e3a2c' }, lining: '#3e2e24', wing: { c: '#3e2e24', marks: [oval('#a8603a', 0.08, -0.5, 0.34, 0.36, 0.55), oval('#b8683e', 0.06, -0.6, 0.22, 0.22, 0.45), STRAP('#b89a78', 0.3, -1.0, 0.31, 0.22, 0.05, 0.03), STRAP('#c8ae8a', 0.47, -1.0, 0.47, 0.42, 0.05, 0.035),
      ...[[0.66, -0.46], [0.72, -0.26], [0.8, -0.06]].flatMap(([x, y]) => [['#9a7a5a', x, y + 0.03, 0.24, 0.13, 3], ['#2e2219', x - 0.01, y - 0.01, 0.21, 0.08, 3]]), ['#b89a78', 0.7, 0.52, 0.26, 0.035, 8]], fm: [oval('#a8603a', 0.2, -0.3, 0.26, 0.26, 0.55)] },
    tail: { ...b.tail, c: '#3a2c22' }, bill: { ...b.bill, c: '#2e2824', c2: '#7a6a5e' } }) } }, // a big dark streaky sparrow of a bird: brown, heavily streaked below, a pale eyebrow, a dark line through the eye, a peachy-buff throat, buff edges in the wing and a faint rusty shoulder
  townsends_warbler: { f: { label: 'female', o: (b) => ({ marks: [BELOW_WING('#f2d43a'), oval('#f6f3e8', -0.3, 0.9, 0.62, 0.34, 1), oval('#f6f3e8', 0.06, 0.96, 0.5, 0.22, 0.8), ...lstreaks('#5a6a30', TOWN_FLANK, 0.3, 0.08), ...spots('#5a6634', 0.0, -0.84, 0.36, 0.1, 3, 0.05, 0.04)], dark: 0, hm: [b.hm[0], { c: '#66792f', p: TOWN_CROWN }, { c: '#6c8034', p: TOWN_CHEEK }, { c: '#f2d22a', p: TOWN_CRESC }, ...lstreaks('#3e4226', [[0.62, 0.56, 104], [0.44, 0.68, 108], [0.26, 0.8, 112], [0.56, 0.84, 104]], 0.17, 0.075)], hlow: null, merge: { c: '#f2d22a', y: 0.5, x: -0.4 } }) } }, // olive where he is black: an olive crown to the bill and an olive cheek patch still framed in yellow, a yellow throat with a few fine dark flecks, faint olive streaks back along the flanks, a plainer olive back
  budgerigar: { blue: { label: 'blue morph', o: (b) => ({ body: '#5aa6e8', hc: '#f6f4ea', wing: { ...b.wing, c: '#eef0ee' }, tail: { ...b.tail, c: '#2a3a8a' } }) } },
};
// seasonal plumage (v12, js/data/seasons.js SEASON_LOOKS): the engine's lookOf gives these ids in their months
// American goldfinch male in winter: no black cap, a dull olive-brown back, buff-grey below with only the face and throat
// still yellowish, black wings with bold buff wingbars and the male's yellow shoulder, a dark grey bill
VARIANTS.american_goldfinch.w = { label: 'winter', o: (b) => ({ body: '#a49a6e', hc: '#ab9f6c',
  marks: [under('#d9d1b4'), [W, -0.78, 0.5, 0.4, 0.4], ['#bdb084', 0.15, -0.55, 0.8, 0.3]],
  hm: [['#cbbb66', 0.58, 0.8, 0.6, 0.44]],
  wing: { ...b.wing, c: K, marks: [['#f2d02e', 0.1, -0.04, 0.3, 0.6], ['#eadbb4', 0.3, 0.3, 0.06, 0.5, 15], ['#eadbb4', 0.66, 0.62, 0.32, 0.12]] },
  tail: { ...b.tail, c: '#2f2b28' }, bill: { ...b.bill, c: '#8c8580' }, face: {} }) };
// American goldfinch female in winter: the dullest bird at the feeder, brown-grey above and buff-grey below, a faint
// yellow wash on the throat, brown wings (not the male's black) with buffy bars, no yellow shoulder, a dark bill
VARIANTS.american_goldfinch.wf = { label: 'winter female', o: (b) => ({ body: '#9a9178', hc: '#9e9478',
  marks: [under('#d8d0bc'), [W, -0.78, 0.5, 0.4, 0.4]], hm: [['#cfc48e', 0.58, 0.8, 0.5, 0.38]],
  wing: { ...b.wing, c: '#5e5246', marks: [['#dcc496', 0.3, 0.3, 0.06, 0.5, 15], ['#dcc496', 0.66, 0.62, 0.3, 0.12]] },
  tail: { ...b.tail, c: '#3c3732' }, bill: { ...b.bill, c: '#8e8780' }, face: {} }) };
// Common starling in winter: the fresh feathers end in white and buff spots (the "stars"), far more of them than in
// spring, buff edges on the wing feathers, and the bill goes dark
VARIANTS.common_starling = { w: { label: 'winter', o: (b) => ({
  marks: [...b.marks.slice(0, 3), ...spots('#fff4d6', 0.15, 0.25, 0.9, 0.8, 34, 0.1, 0.085), ...spots('#e8d0a0', -0.2, -0.45, 0.7, 0.35, 10, 0.08, 0.07)],
  hm: [...b.hm.slice(0, 3), ...spots('#fff4d6', -0.45, -0.15, 0.4, 0.4, 7, 0.07, 0.07), ...spots('#fff4d6', 0.5, 0.8, 0.35, 0.25, 4, 0.06, 0.06)],
  wing: { ...b.wing, marks: [...b.wing.marks, ...bars('#c8a06a', 0.35, 0.6, 4, 0.2, 0.12, 0.035, 15)] },
  bill: { ...b.bill, c: '#3a3432' } }) } };
// Splendid fairywren male in eclipse (after breeding): brown above and pale below like a female, but a black bill,
// no chestnut mask, blue-washed wings and a deep blue tail
VARIANTS.splendid_fairywren.e = { label: 'eclipse', o: () => ({ band: null, body: '#978a78', marks: [under('#ebe3d3')], hc: '#9e907e',
  hm: [['#d8d0c2', 0.62, -0.05, 0.22, 0.12, 6]], eye: { ring: '#e8e0d0', ringW: 1.2 }, dark: 0,
  wing: { c: '#7486ae', marks: [['#5f74a6', 0.85, 0.1, 0.3, 0.5]] }, tail: { c: '#3360cc', len: 32, w0: 3.2, w1: 3.5, end: 'round', droop: -64 }, bill: { L: 0.34, D: 0.2, c: K } }) };

// ───────────────────────── rare plumages (v12) ─────────────────────────
// birdSVG(id, { morph }) redraws the bird in its rare look, over whatever plumage (male, female, seasonal) it wears:
//   'leucistic' pale all over (the pigment washed out to cream; eyes, bill and legs keep their colour), the pattern a ghost
//   'pied'      splashed with white: a white blaze on the face, patches on the body and wing (partial leucism)
//   'yellow'    xanthochroism: every red or orange feather turned yellow (a yellow cardinal)
//   'blue'      the budgerigar's blue morph (its existing 'blue' variant)
export const BIRD_MORPHS = ['leucistic', 'pied', 'yellow', 'blue'];
const PLUMAGE = ['body', 'marks', 'hc', 'hm', 'hlow', 'hback', 'merge', 'neck', 'ruff', 'crest', 'wing', 'tail', 'lining', 'band', 'face', 'hedge'];
const HEX = /^#(?:[0-9a-f]{3}){1,2}$/i;
function mapColors(v, fn) {
  if (typeof v === 'string') return HEX.test(v) ? fn(v) : v;
  if (Array.isArray(v)) return v.map((x) => mapColors(x, fn));
  if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = mapColors(v[k], fn); return o; }
  return v;
}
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
// leucistic: lift every colour most of the way to warm cream, keeping a little of its own hue and its lightness order
// Leucism takes out melanin only (the blacks, browns and greys); the carotenoid yellows, oranges and reds stay, a little
// softened. So a leucistic oriole is still orange and a leucistic goldfinch still yellow, on a cream ground.
const leucOf = (keepCarotenoid) => (h) => {
  const [hh, s, l] = hsl(h);
  if (keepCarotenoid && s > 0.45 && l > 0.25 && l < 0.85 && (hh <= 62 || hh >= 330)) return fromHsl(hh, s * 0.85, Math.min(0.8, l + 0.08));
  const blue = hh >= 180 && hh <= 280;                     // structural blue needs the melanin under it: it fades nearly to white
  return fromHsl(hh, Math.min(blue ? 0.22 : 0.4, s * (blue ? 0.3 : 0.45)), 0.72 + 0.26 * l);
};
const leuc = leucOf(true);
// birds whose reds and oranges are melanin, not carotenoid: a hummingbird's gorget (iridescence built on melanin), the
// robin's and bluebird's rufous breasts. A leucistic one loses those too, to a faint peach or pink.
// Chestnut and rufous are melanin too (wrens, towhees, the oropendola's body, a quail's flanks, a kookaburra's tail).
const LEUC_MELANIN = new Set(['ruby_throated_hummingbird', 'annas_hummingbird', 'costas_hummingbird', 'rufous_hummingbird', 'american_robin', 'eastern_bluebird',
  'carolina_wren', 'chestnut_backed_chickadee', 'cactus_wren', 'gambels_quail', 'laughing_kookaburra', 'montezuma_oropendola', 'spotted_towhee',
  'black_headed_grosbeak', 'rufous_collared_sparrow', 'eurasian_wren', 'spinifex_pigeon', 'apostlebird', 'house_sparrow', 'aberts_towhee', 'eurasian_nuthatch']);
const LEUC_RUSTY_WING = new Set(['white_throated_sparrow']);   // melanin in the wing only: the yellow spot on its face stays
// a saffron yellow, not mustard: full saturation and lifted, keeping the darker feathers a shade deeper
const xanth = (h) => { const [hh, s, l] = hsl(h); return s > 0.28 && (hh >= 330 || hh <= 38) ? fromHsl(48, Math.max(0.86, Math.min(1, s * 1.05)), Math.min(0.74, 0.36 + l * 0.5)) : h; };
const PIED_W = '#f8f3e8';
function morphCfg(c, morph, id) {
  if (morph === 'leucistic' || morph === 'yellow') {
    const fn = morph === 'leucistic' ? (LEUC_MELANIN.has(id) ? leucOf(false) : leuc) : xanth, o = { ...c };
    for (const k of PLUMAGE) if (o[k] !== undefined) o[k] = mapColors(o[k], fn);
    if (morph === 'leucistic' && LEUC_RUSTY_WING.has(id)) o.wing = mapColors(c.wing, leucOf(false));
    if (morph === 'leucistic') o.dark = 0;                  // a pale head: the eye's light rim is not needed
    return o;
  }
  if (morph === 'pied') {                                  // patches seeded by the species, so a pied bird always looks the same
    const r = rngFrom(id + ':pied'), j = (a) => (r() - 0.5) * a;
    const o = { ...c };
    // a pale bird (the clay-colored thrush) needs bigger, cleaner splashes to read as pied, and a white tail feather or two
    const k = typeof c.body === 'string' && HEX.test(c.body) && hsl(c.body)[2] > 0.35 ? 1.45 : 1;
    o.hm = [...(c.hm || []), [PIED_W, 0.35 + j(0.2), -0.35 + j(0.2), 0.42 * k, 0.3 * k, j(40)], [PIED_W, 0.62, 0.72 + j(0.1), 0.3 * k, 0.24 * k]];
    o.marks = [...(c.marks || []), [PIED_W, 0.1 + j(0.3), 0.35 + j(0.2), 0.42 * k, 0.3 * k, j(50)], [PIED_W, -0.45 + j(0.2), -0.1 + j(0.3), 0.26 * k, 0.22 * k, j(50)]];
    o.wing = { ...(c.wing || {}), marks: [...((c.wing && c.wing.marks) || []), [PIED_W, 0.45 + j(0.2), 0.15 + j(0.2), 0.28 * k, 0.2 * k, j(40)]] };
    if (k > 1 && c.tail) o.tail = { ...c.tail, marks: [...(c.tail.marks || []), [PIED_W, 0.6, 0.3, 0.5, 0.35]] };
    return o;
  }
  return c;
}
/** The extra looks a species can show: [{ id: 'f' | 'juv' | 'blue', label }]. Empty for species with one look. */
export function birdVariants(speciesId) { return Object.entries(VARIANTS[speciesId] || OWL_VARIANTS[speciesId] || {}).map(([id, v]) => ({ id, label: v.label })); }

const UNKNOWN = { body: '#b9a58c', marks: [under('#e9dcc6')], hc: '#b9a58c', wing: { c: '#9a866e' }, tail: { c: '#9a866e' } };

// ───────────────────────── part builders ─────────────────────────
function tailSVG(tc, ax, ay, droop, fan, uid) {
  const t = { ...TAIL_DEF, ...tc };
  const L = t.t === 'racket' ? t.len * 0.5 : t.len;
  const w0 = t.w0, w1 = t.w1 * fan;
  let end;
  switch (t.end) {
    case 'square': end = [[-L, -w1, 1], [-L, w1, 1]]; break;
    case 'round': end = [[-L * 0.94, -w1], [-L * 1.03, 0], [-L * 0.94, w1]]; break;
    case 'fork': end = [[-L, -w1, 1], [-L * 0.68, 0, 1], [-L, w1, 1]]; break;
    case 'point': end = [[-L * 0.7, -w1], [-L, 0, 1], [-L * 0.7, w1]]; break;
    default: end = [[-L, -w1, 1], [-L * 0.88, 0], [-L, w1, 1]];
  }
  // a long, narrow tail (bushtit, thrasher, roadrunner) as a plain band reads as a stick: flare it at the rump so it
  // grows out of the body, pinch it just behind, widen it toward a graduated, feather-tipped end
  const long = t.t !== 'racket' && L > 4.6 * Math.max(w0, w1) && (t.end === 'round' || t.end === 'notch' || !t.end);
  let pts;
  if (long) {
    const wm = Math.max(w0, w1) * 1.08;
    const tip = [[-L * 0.86, -wm], [-L * 0.95, -wm * 0.62], [-L * 0.91, -wm * 0.4, 1], [-L * 1.0, -wm * 0.2], [-L * 1.0, wm * 0.2], [-L * 0.91, wm * 0.4, 1], [-L * 0.95, wm * 0.62], [-L * 0.86, wm]];
    pts = wob([[4, -w0 * 1.5], [-L * 0.16, -w0 * 0.86], [-L * 0.55, -wm * 0.94], ...tip, [-L * 0.55, wm * 0.94], [-L * 0.16, w0 * 0.86], [4, w0 * 1.5]], 0.3);
  } else pts = wob([[3, -w0], [-L * 0.5, -(w0 + w1) / 2], ...end, [-L * 0.5, (w0 + w1) / 2], [3, w0]], 0.3);
  const d = pathD(pts);
  const sp = mkSpace(0, 0, -L, Math.max(w0, w1), 0);
  let s = '';
  if (t.t === 'racket') { // the motmot's two central feathers: a bare shaft, then a blue racket with a black tip
    const sc = shade(t.c, -0.45), xa = -t.len * 0.74, xe = -t.len, D = xa - xe, w = w1 * 1.15;
    s += `<path d="M${f(-L + 1)} 0L${f(xa + 0.5)} 0" stroke="${sc}" stroke-width="1.1" fill="none" stroke-linecap="round"/>`;
    s += piece(pathD(wob([[xa + 0.6, -0.5], [xa - D * 0.3, -w * 0.72], [xa - D * 0.68, -w], [xe + D * 0.08, -w * 0.72], [xe, 0], [xe + D * 0.08, w * 0.72], [xa - D * 0.68, w], [xa - D * 0.3, w * 0.72], [xa + 0.6, 0.5]], 0.15)), t.rc);
    s += `<path d="${pathD([[xa - D * 0.7, -w * 0.97], [xe + D * 0.08, -w * 0.72], [xe + 0.25, 0], [xe + D * 0.08, w * 0.72], [xa - D * 0.7, w * 0.97], [xa - D * 0.6, 0]])}" fill="${K}"/>`;
  }
  if (t.t === 'fan') { // a short tail cut as separate feathers fanned out from the rump (fan > 1 spreads them), each with its own coloured tip
    const n = w1 < t.w1 * 1.3 && !t.nAll ? Math.min(3, t.n || 5) : t.n || 5, tip = t.tip ?? 0.2, [tOut, tIn] = t.ftip || [K, K];
    const th = Math.atan(Math.max(0, w1 - w0 * 0.8) / L) * 1.1, hw = Math.max(w0 * 0.6, ((th * L) / (n - 1)) * 1.6);
    const FEATHER = t.fp ? [[-0.08, -0.3], [0.4, -0.9], [0.74, -0.74], [0.93, -0.34], [1.02, 0, 1], [0.93, 0.34], [0.74, 0.74], [0.4, 0.9], [-0.08, 0.3]] // fp: long feathers tapering to a point (a cockatiel's graduated tail) (default round-tipped)
      : t.fsq ? [[-0.08, -0.3], [0.45, -0.74], [0.88, -0.8], [0.99, -0.52], [1.02, 0], [0.99, 0.52], [0.88, 0.8], [0.45, 0.74], [-0.08, 0.3]] // fsq: straight-sided feathers with a softly rounded end, no club tip (a chat's)
      : [[-0.08, -0.3], [0.45, -0.86], [0.86, -1], [0.99, -0.7], [1.02, 0], [0.99, 0.7], [0.86, 1], [0.45, 0.86], [-0.08, 0.3]];
    // nAll: every feather drawn even with the tail closed (a parrot's long graduated tail) (default: a closed tail shows three)
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(b - (n - 1) / 2) - Math.abs(a - (n - 1) / 2));
    for (const i of order) {
      const u = n === 1 ? 0 : (2 * i) / (n - 1) - 1, Li = t.grad ? L * (1 - t.grad * Math.abs(u)) : L * (0.95 + 0.05 * Math.abs(u)); // grad: graduated, the outer feathers this much shorter than the central pair (default: about even)
      const fsp = mkSpace(2.5 - (t.off || 0), u * w0 * 0.4, -Li, hw, (-u * th) / D2R), id = uid + 't' + i;
      const band = (c, k) => ({ c, p: [[1 - k, -1.4, 1], [1 - k * 0.92, 0], [1 - k, 1.4, 1], [1.3, 1.4, 1], [1.3, -1.4, 1]] });
      const outer = Math.abs(u) > (t.ou ?? 0.5), ot = outer ? t.otip ?? tip : tip; // otip: a longer tip on the outer feathers (default: the same as the rest); ou: how far out a feather must sit to count as outer (default 0.5: only the outermost pair)
      const bands = !ot ? [] : outer && t.sub ? [band(t.sub, ot + tip), band(tOut, ot)] : [band(outer ? tOut : tIn, ot)]; // sub: a dark band inside a pale tip; a tip of 0 draws none
      const fm = [...bands, ...((outer ? t.om : t.im) || []), ...((outer && u > 0 && t.um) || [])]; // om / im: marks on the outer / inner feathers, in feather space (x 0 at the rump to 1 at the tip); um: marks on the lower outer feather only, the underside of the tail (default none)
      const fc = (outer ? t.oc : t.ic) || t.c; // oc / ic: a colour for the outer / inner feathers (default t.c)
      s += piece(pathD(wob(mapPts(fsp, FEATHER), 0.15)), fc, fm.length ? { id } : {}) + (fm.length ? marksSVG(fsp, fm, id) + outline(id) : '');
    }
    return `<g transform="translate(${f(ax)} ${f(ay)}) rotate(${f(-droop)})">${s}</g>`;
  }
  const tm = t.marks && t.marks.length;
  s += piece(d, t.c, tm ? { id: uid + 't' } : {}) + marksSVG(sp, t.marks, uid + 't');
  if (tm) s += outline(uid + 't');
  if (long && !LOD) { const wm = Math.max(w0, w1); s += `<path d="M${f(-L * 0.3)} ${f(-wm * 0.3)}L${f(-L * 0.9)} ${f(-wm * 0.4)}M${f(-L * 0.3)} ${f(wm * 0.3)}L${f(-L * 0.9)} ${f(wm * 0.4)}" stroke="${edge(t.c)}" stroke-opacity=".45" stroke-width=".7" fill="none" stroke-linecap="round"/>`; } // feather edges
  if (t.t === 'streamer') {
    const ribbons = [[t.slen, 0.62, 3.4, 1.5], [t.slen * 0.74, 0.46, 3.0, -1.2]];
    for (const [sl, bend, hw, oy] of ribbons) {
      const top = [], bot = [];
      const N = 7;
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const x = 2 - sl * u, yc = oy - bend * sl * u * u, w = hw * (1 - 0.82 * u) + 0.2;
        top.push([x, yc - w]);
        bot.unshift([x, yc + w]);
      }
      top[N][2] = 1; bot.shift();
      s += piece(pathD(wob([...top, ...bot], 0.25)), t.sc, { shadow: 1 });
    }
  }
  return `<g transform="translate(${f(ax)} ${f(ay)}) rotate(${f(-droop)})">${s}</g>`;
}

const WING_FOLD = [[-0.05, 0.05], [0.05, -0.62], [0.35, -0.78], [0.7, -0.5], [1, 0.05, 1], [0.72, 0.42], [0.42, 0.8], [0.12, 0.75]];
const WING_OPEN = [[-0.02, -0.4], [0.45, -0.58], [0.85, -0.42], [1.02, -0.05, 1], [0.92, 0.26], [0.82, 0.2, 1], [0.7, 0.56], [0.6, 0.5, 1], [0.44, 0.82], [0.32, 0.76, 1], [0.14, 0.92], [-0.02, 0.5]];
function wingSVG(wc, sp, shapePts, uid, tag, groupRot, colourShift = 0, zb = null) {
  const d = pathD(wob(mapPts(sp, shapePts), 0.3));
  const fill = colourShift ? shade(wc.c, colourShift) : wc.c;
  const marks = colourShift ? (wc.marks || []).map((m) => (Array.isArray(m) ? [shade(m[0], colourShift), ...m.slice(1)] : { ...m, c: shade(m.c, colourShift) })) : wc.marks;
  const z = zb && zb[1] && zb[1].length ? `<clipPath id="${uid}${tag}z"><use href="#${uid}${tag}s"/></clipPath><g clip-path="url(#${uid}${tag}z)">${zb[1].map((m) => markSVG(zb[0], m)).join('')}</g>` : ''; // zb [space, marks]: marks laid on the wing in another space (the body's), under the wing's own marks, so a pattern runs on unbroken from the back across the folded wing (default none)
  return piece(d, fill, { shadow: 1, groupRot, id: uid + tag, ...(zb && wc.zbFlat ? { sw: 0 } : {}) }) + z + marksSVG(sp, marks, uid + tag) + (zb && wc.zbFlat ? '' : outline(uid + tag)); // wing.zbFlat: with a body-space pattern on the folded wing, no drawn edge round the wing, so the barred back runs on across it with no loop laid over the bars (default an edge)
}

function topknot(cr, R) {
  const stem = `<path d="M${f(0.3 * R)} ${f(-0.85 * R)}Q${f(0.3 * R)} ${f(-1.5 * R)} ${f(0.78 * R)} ${f(-1.52 * R)}" fill="none" stroke="${cr.c}" stroke-width="${f(0.13 * R)}" stroke-linecap="round"/>`;
  return stem + piece(pathD(blobPts(0.86 * R, -1.38 * R, 0.2 * R, 0.32 * R, 25, 8, 0.03)), cr.c);
}
function crestSVG(cr, R, raise) {
  if (!cr) return '';
  const S = (pts) => pts.map(([x, y, k]) => [x * R, y * R, k]);
  if (cr.t === 'topknot') {
    const sw = (raise - 0.8) * -40; // bobs forward when the head goes down
    const k = cr.k || 1, bx = f(0.3 * R), by = f(-0.85 * R); // k < 1 shrinks the plume about its base (a female quail's stub)
    return `<g transform="rotate(${f(sw)} ${bx} ${by})${k !== 1 ? ` translate(${bx} ${by}) scale(${k}) translate(${-bx} ${-by})` : ''}">` + topknot(cr, R) + '</g>';
  }
  if (cr.t === 'wisp') { // a cockatiel's crest: a bundle of long tapering feathers from the forehead, swept up and back, the tips curling forward; raised it stands near upright, lowered it lies back along the crown
    let s = '';
    const n = cr.n, up = Math.min(1, raise);
    for (let i = n - 1; i >= 0; i--) { // the back feathers first
      const u = n === 1 ? 0 : i / (n - 1), th = (cr.ang + (u - 0.5) * cr.spread + (1 - raise) * 52) * D2R, L = cr.len * (1 - 0.24 * u) * (0.72 + 0.28 * up), w = cr.w * (1 - 0.15 * u);
      const bx = cr.x - u * 0.3, by = -0.76 + u * 0.06, dir = (a, k) => [bx - Math.sin(a) * L * k, by - Math.cos(a) * L * k];
      const P0 = [bx, by], P1 = dir(th + 0.12, 0.45), P2 = dir(th + 0.16, 0.9), P3 = dir(th - 0.22, 1); // bowed back, the tip curling forward
      const at = (t) => { const m = 1 - t; return [0, 1].map((j) => m * m * m * P0[j] + 3 * m * m * t * P1[j] + 3 * m * t * t * P2[j] + t * t * t * P3[j]); };
      const side = (t0, t1, k) => { const L1 = [], R1 = []; for (let j = 0; j <= 8; j++) { const t = t0 + ((t1 - t0) * j) / 8, p = at(t), q = at(Math.min(1, t + 0.02)), r = at(Math.max(0, t - 0.02)), dx = q[0] - r[0], dy = q[1] - r[1], dl = Math.hypot(dx, dy) || 1, ww = w * k * Math.pow(1 - t, 0.75) * (0.6 + 0.4 * Math.min(1, t * 6)); L1.push([p[0] - (dy / dl) * ww, p[1] + (dx / dl) * ww]); R1.unshift([p[0] + (dy / dl) * ww, p[1] - (dx / dl) * ww]); } return S([...L1, ...R1]); };
      const d = side(0, 1, 1); d[8][2] = 1; d[9][2] = 1;
      s += piece(pathD(wob(d, 0.12)), cr.c);
      if (cr.base) s += `<path d="${pathD(side(0, cr.split, 0.9))}" fill="${cr.base}"/>`;
    }
    return s;
  }
  if (cr.t === 'fan') {
    let s = '';
    const n = cr.n;
    const leaf = (ang, len, w) => {
      const a = ang * D2R, dx = -Math.sin(a), dy = -Math.cos(a), px = -dy, py = dx;
      const bx = dx * 0.72, by = dy * 0.72;
      return S([[bx + px * w * 0.5, by + py * w * 0.5], [bx + dx * len * 0.55 + px * w, by + dy * len * 0.55 + py * w], [bx + dx * len, by + dy * len, 1], [bx + dx * len * 0.55 - px * w, by + dy * len * 0.55 - py * w], [bx - px * w * 0.5, by - py * w * 0.5]]);
    };
    const mid = (cr.from + cr.to) / 2, k = 0.28 + 0.72 * raise;
    if (cr.fold && raise < 0.7) { // a cockatoo at rest: the crest lies flat back along the crown, only its white backs showing
      for (let i = n - 1; i >= 0; i--) s += piece(pathD(wob(leaf(58 + (34 * i) / (n - 1), cr.len * (0.62 + 0.1 * Math.sin((i / (n - 1)) * Math.PI)), cr.w * 0.9), 0.2)), cr.c);
      return s;
    }
    for (let i = n - 1; i >= 0; i--) {
      const a0 = cr.from + ((cr.to - cr.from) * i) / (n - 1);
      const ang = mid + (a0 - mid) * k + (1 - raise) * 40;
      const len = cr.len * (0.82 + 0.18 * Math.sin((i / (n - 1)) * Math.PI)) * (0.72 + 0.28 * raise);
      s += piece(pathD(wob(leaf(ang, len, cr.w), 0.2)), cr.c);
      for (const [fr, col] of cr.bands || []) s += `<path d="${pathD(leaf(ang, len * fr, cr.w * (0.55 + fr * 0.4)))}" fill="${col}"/>`;
    }
    return s;
  }
  // swept point crest
  const x = cr.x ?? -0.15, w = cr.w, len = cr.len * (0.7 + 0.3 * raise), ang = (cr.ang + (1 - raise) * 12) * D2R;
  const bx = x, by = -0.78;
  const ax = bx - Math.sin(ang) * len, ay = by - Math.cos(ang) * len;
  const pts = S([[x + w, -0.55], [(x + w + ax) / 2 + 0.1, (-0.6 + ay) / 2 - 0.12], [ax, ay, 1], [(x - w * 1.3 + ax) / 2 - 0.02, (-0.4 + ay) / 2 + 0.1], [x - w * 1.3, -0.35]]);
  let s = '';
  // back: a second, shorter spray of feathers behind the first: a crest, not a cone; a list of them draws several, the last furthest back
  for (const bk of cr.back ? (Array.isArray(cr.back[0]) ? [...cr.back].reverse() : [cr.back]) : []) {
    const a2 = ang + bk[0] * D2R, l2 = len * bk[1], x2 = x - w * 0.5;
    const qx = x2 - Math.sin(a2) * l2, qy = by - Math.cos(a2) * l2;
    s += piece(pathD(wob(S([[x2 + w * 0.8, -0.6], [(x2 + qx) / 2 + 0.06, (-0.6 + qy) / 2 - 0.08], [qx, qy, 1], [(x2 - w * 1.2 + qx) / 2, (-0.4 + qy) / 2 + 0.08], [x2 - w * 1.2, -0.35]]), 0.25)), cr.c);
  }
  s += piece(pathD(wob(pts, 0.25)), cr.c);
  if (cr.tip) { // red-tipped front feathers (pyrrhuloxia): a flame of colour up the leading edge into the tip, inside the one grey crest
    const L = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    const T = pts[2], mid = L(L(pts[0], pts[4], 0.5), T, 0.5);
    s += `<path d="${pathD([[...L(pts[1], T, 0.05)], [T[0], T[1], 1], [...L(pts[3], T, 0.62)], mid])}" fill="${cr.tip}"/>`;
  }
  return s;
}

function billSVG(bc, R, open, uid) {
  const b = { ...BILL_DEF, ...bc };
  const bx = b.x ?? 0.92, by = b.y ?? 0.12, L = b.L, D = b.D, uf = b.uf ?? 0.55, droop = b.droop || 0, arch = b.arch || 0, hook = b.hook || 0;
  const ll = b.ll ?? (hook ? 0.66 : 0.93);
  const S = (x, y, k) => [x * R, y * R, k];
  const up = hook
    ? [S(bx - 0.32, by - D * uf, 1), S(bx + L * 0.45, by - D * uf * 1.05 - arch), S(bx + L * 0.98, by - D * uf * 0.25), S(bx + L * 0.86, by + hook, 1), S(bx + L * 0.6, by + hook * 0.2), S(bx - 0.32, by + 0.02, 1)]
    : [S(bx - 0.32, by - D * uf, 1), S(bx + L * 0.5, by - D * uf * 0.72 - arch + droop * 0.3), S(bx + L, by + droop, 1), S(bx + L * 0.5, by + droop * 0.32 + 0.01), S(bx - 0.32, by + 0.01, 1)];
  const lo = [S(bx - 0.32, by, 1), S(bx + L * ll * 0.5, by + droop * 0.3), S(bx + L * ll, by + droop * ll + (hook ? hook * 0.25 : 0), 1), S(bx + L * ll * 0.5, by + D * (1 - uf) * 0.85 + droop * 0.42), S(bx - 0.32, by + D * (1 - uf), 1)];
  const dU = pathD(up), dL = pathD(lo);
  const c2 = b.c2 || b.c;
  const px = f(bx * R), py = f(by * R);
  const gU = (hook ? 9 : 13) * open, gL = (hook ? 16 : 15) * open;
  let s = '';
  if (open) {
    const a = rot(L * 0.62 * R, 0, -gU), c = rot(L * ll * 0.62 * R, 0, gL);
    s += `<path d="M${f((bx - 0.32) * R)} ${py}L${f(bx * R + a[0])} ${f(by * R + a[1])}L${f(bx * R + c[0])} ${f(by * R + c[1])}Z" fill="${b.gc || '#a8433a'}"/>`; // gc: the colour inside the open bill (default a dark red)
  }
  const part = (d, col, marks, tag, ang) => {
    let p = piece(d, col);
    if (marks && marks.length) p = piece(d, col, { id: uid + tag }) + marksSVG(mkSpace(0, 0, R, R, 0), marks, uid + tag) + outline(uid + tag);
    return ang ? `<g transform="rotate(${f(ang)} ${px} ${py})">${p}</g>` : p;
  };
  s += part(dL, c2, b.ml, 'bl', gL) + part(dU, b.c, b.mu, 'bu', -gU);
  if (b.cere) s += `<ellipse cx="${f((bx + 0.08) * R)}" cy="${f((by - D * uf * 0.75) * R)}" rx="${f(0.2 * R)}" ry="${f(0.13 * R)}" fill="${b.cere}" stroke="${edge(b.cere)}" stroke-width=".6"/>`;
  return s;
}

// face = { brow: [angle, colour, len?, dy?], lid: [fraction, colour], pupil: scale }
// e.shut = a pale patch drawn under a closed / happy / squeezed eye, for faces whose dark eye-line would swallow the lid line
function eyeSVG(e0, R, mode, dark, face = {}) {
  const e = { x: 0.38, y: -0.12, r: 0.2, c: '#231c19', ...e0 };
  const x = e.x * R, y = e.y * R, r = e.r * R;
  if (face.big) e.r *= face.big;
  if (mode === 'happy' || mode === 'closed' || mode === 'squeeze') {
    let s = '';
    const lidC = typeof dark === 'string' ? dark : K;
    if (e.ring && e.shutRing) { s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * (e.ringW || 1.42))}" fill="${e.ring}"/>`; dark = 0; } // shutRing: the bare skin round the eye stays when it shuts (an aracari's red eye-patch), the lid line drawn dark on it (default: only the lid)
    else if (dark) s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 1.45)}" fill="${lidC}"/>`;
    else if (e.shut) s += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 1.5)}" ry="${f(r * 1.38)}" fill="${e.shut}"/>`; // a pale eye patch keeps a shut eye readable on a dark face mark
    const col = dark ? '#f6efe0' : e.shutInk || INK; // shutInk: a pale closed-eye line where the shut patch is a dark mask (scrub-jay) (default ink)
    const up = mode === 'happy';
    if (mode === 'squeeze') return s + `<path d="M${f(x - r * 0.9)} ${f(y - r * 0.85)}L${f(x + r * 0.7)} ${f(y)}L${f(x - r * 0.9)} ${f(y + r * 0.85)}" fill="none" stroke="${col}" stroke-width="${f(Math.max(1.3, 0.11 * R))}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const y0 = y + (up ? 0.35 : -0.15) * r, yq = y + (up ? -1.1 : 1.05) * r;
    s += `<path d="M${f(x - r)} ${f(y0)}Q${f(x)} ${f(yq)} ${f(x + r)} ${f(y0)}" fill="none" stroke="${col}" stroke-width="${f(Math.max(1.3, 0.11 * R))}" stroke-linecap="round"/>`;
    return s;
  }
  let s = '';
  if (face.wide) s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 1.5)}" fill="#fffdf6" stroke="${INK}" stroke-opacity=".5" stroke-width=".6"/>`;
  if (e.ring) s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * (e.ringW || 1.42))}" fill="${e.ring}"/>`; // ringW: a thicker ring (blackbird)
  else if (dark && !e.iris) s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 1.16)}" fill="#6a605a"/>`;
  if (e.iris) {
    s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${e.iris}" stroke="${shade(e.iris, -0.4)}" stroke-width=".5"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 0.66 * (face.pupil || 1))}" fill="${e.c}"/>`;
  } else {
    s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${e.c}"/>`;
  }
  s += `<circle cx="${f(x - r * 0.3)}" cy="${f(y - r * 0.36)}" r="${f(r * 0.36)}" fill="#fff"/><circle cx="${f(x + r * 0.34)}" cy="${f(y + r * 0.3)}" r="${f(r * 0.15)}" fill="#fff" opacity=".75"/>`;
  if (face.lid) {
    const [fr, lc] = face.lid, q = r * (e.ring ? 1.46 : 1.14), yc = y - q + 2 * q * fr, w = Math.sqrt(Math.max(0, q * q - (yc - y) * (yc - y)));
    s += `<path d="M${f(x - w)} ${f(yc)}A${f(q)} ${f(q)} 0 0 1 ${f(x + w)} ${f(yc)}Z" fill="${lc}"/><path d="M${f(x - w)} ${f(yc)}L${f(x + w)} ${f(yc)}" stroke="${lum(lc) < 0.3 ? '#f6efe0' : INK}" stroke-width="${f(Math.max(0.9, 0.07 * R))}" stroke-linecap="round"/>`;
  }
  if (face.squint) { // a pushed-up lower lid: the cheerful look
    const [fr, lc] = face.squint, q = r * (e.ring ? 1.46 : 1.14), yc = y + q - 2 * q * fr, w = Math.sqrt(Math.max(0, q * q - (yc - y) * (yc - y)));
    s += `<path d="M${f(x - w)} ${f(yc)}A${f(q)} ${f(q)} 0 0 0 ${f(x + w)} ${f(yc)}Q${f(x)} ${f(yc - r * 0.55)} ${f(x - w)} ${f(yc)}Z" fill="${lc}"/><path d="M${f(x - w)} ${f(yc)}Q${f(x)} ${f(yc - r * 0.55)} ${f(x + w)} ${f(yc)}" fill="none" stroke="${lum(lc) < 0.3 ? '#f6efe0' : INK}" stroke-width="${f(Math.max(0.9, 0.07 * R))}" stroke-linecap="round"/>`;
  }
  if (face.brow) {
    const [ang, bc, len = 1.7, dy = -1.55] = face.brow;
    const bx = x + r * 0.15, by = y + dy * r, [ux, uy] = rot(len * r * 0.5, 0, ang);
    s += `<path d="M${f(bx - ux)} ${f(by - uy)}L${f(bx + ux)} ${f(by + uy)}" stroke="${bc}" stroke-width="${f(Math.max(1.5, 0.15 * R))}" stroke-linecap="round" fill="none"/>`;
  }
  return s;
}

const NOTE = (x, y, s, col) => `<g transform="translate(${f(x)} ${f(y)}) scale(${s}) rotate(-8)"><ellipse cx="0" cy="0" rx="2.3" ry="1.7" transform="rotate(-20)" fill="${col}"/><path d="M2 -.4V-8.500C3.500 -7.500 5.500 -7 5.200 -4.200" fill="none" stroke="${col}" stroke-width="1.300" stroke-linecap="round"/></g>`;
const ZED = (x, y, s) => `<path transform="translate(${f(x)} ${f(y)}) scale(${s})" d="M0 0H5L0 6H5" fill="none" stroke="${INK}" stroke-opacity=".75" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round"/>`;

// ───────────────────────── signatures: what only this bird would do ─────────────────────────
// Every species keeps the shared six-pose rig, then layers its own behaviour on top:
//   k     relative size (thumb-sized birds are drawn smaller than crow-sized ones)
//   face  resting expression: { brow: [angle, colour, len, dy], lid: [fraction, colour], pupil }
//   call  what the sing pose draws: notes | ramble | aria | coo | ha | buzz | shout | bells | ask | squeak | whistle | kettle | yank | ank | mimic | churr | twice | wicka | thrice | cheep
//   huddle  (inca_dove) the journal's sleep pose is a roosting huddle: two more doves stacked into a little pyramid (see birdSVG)
//   kind  family rig: 'hover' (hummingbirds never just stand there) or 'cling' (woodpeckers on a snag;
//         nuthatches add sig { perch: { down: 1 } } to come down the trunk head first: DOWN_RIG)
//   sig   per-pose overrides of the pose spec (see poseSpec), e.g. { peck: { hold: 'seed' } }
//   best  the pose that shows the bird at its most itself (exported through signaturePose)
const SIZE_K = { s: 0.9, m: 1, l: 1 };
const HOF_BRACE = { press: 6, tailAbs: 82, tailLen: 1.3, legs: 'clingGrip' }; // Hoffmann's woodpecker on its post: belly in to the wood, the stiff tail propped on the bark, the feet clamped to it
const SIG = {
  // eastern_backyard
  black_capped_chickadee: { zz: 'ball', fl: 'flutter', best: 'peck', face: { big: 1.1 }, sig: { peck: { tilt: 26, headRot: -10, hdx: 0, hdy: 0, tailDroop: 0, hold: 'seed', raise: 0.8 }, perch: { headRot: -6 } } },
  mourning_dove: { ff: 'sun', zz: 'loaf', fl: 'down', best: 'perch', call: 'coo', face: { lid: [0.36, '#d6b394'] }, sig: { perch: { mode: 'squat', legs: 'none', tilt: 5, ky: 1.1, sink: 0.12, tailDroop: -4 }, peck: { legs: 'stride' } } },
  american_goldfinch: { face: { squint: [0.3, '#f6d32b'] }, ff: 'bath', fl: 'bound', best: 'peck', call: 'ramble', sig: { peck: { propOnly: 1, on: 'thistle', lift: 12, tilt: 24, headRot: -4, hdx: 0, hdy: 0, tailDroop: 0, hold: 'fluff', eye: 'open' } } }, // peck = up on a thistle head, pulling out the down
  northern_cardinal: { ff: 'shake', fl: 'up', best: 'peck', face: { brow: [22, K, 1.9, -1.5] }, sig: { peck: { tilt: 18, headRot: 12, hdx: 0, hdy: 0, tailDroop: 0, gape: 0.5, hold: 'seed', fx: ['crack'], raise: 1 }, perch: { raise: 1 } } },
  blue_jay: { ff: 'stretch', fl: 'up', best: 'sing', call: 'shout', face: { brow: [14, K, 1.6, -1.6] }, sig: { sing: { tilt: 14, headRot: -6, eye: 'open', raise: 1.15, hdx: 2 }, peck: { hold: 'seed' } } },
  carolina_wren: { face: { big: 1.1 }, ff: 'shake', zz: 'ball', fl: 'flutter', best: 'sing', call: 'kettle', sig: { sing: { tilt: 14, headRot: -42, hdx: -1, gape: 1.3, raise: 1, tailAbs: -98, tailLen: 1.3, fx: [] }, perch: { tilt: 8, headRot: 10, hdx: 1, gape: 0.45, raise: 1.1, tailAbs: -104, tailLen: 1.2, fx: ['tick', 'scold'] }, peck: { tilt: 0, headRot: 26, hdx: 1, hdy: 3, raise: 1, tailAbs: -96, tailLen: 1.2, hold: 'grub' } } }, // perch = the scold: leaning in, bill ajar, tail flicked bolt upright; peck = a caterpillar caught, still tail-up with the eyebrow showing
  baltimore_oriole: { face: { big: 1.06 }, ff: 'preen', fl: 'glide', best: 'peck', call: 'whistle', sig: { peck: { prop: 'orange' } } },
  ruby_throated_hummingbird: { face: { big: 1.18 }, best: 'perch', kind: 'hover', call: 'buzz', k: 0.88, sig: { perch: { headRot: 6 } } },
  pileated_woodpecker: { ff: 'tall', fl: 'swoop', best: 'peck', kind: 'cling', post: 'oak', call: 'shout', lining: W, face: { pupil: 0.72 } },
  tufted_titmouse: { face: { big: 1.18 }, ff: 'shake', zz: 'ball', fl: 'flutter', best: 'sing', call: 'whistle', sig: { sing: { raise: 1.3, headRot: -26 }, perch: { raise: 1.1 } } }, // sing = "peter peter" with the crest bolt upright
  downy_woodpecker: { face: { big: 1.08 }, fl: 'swoop', best: 'peck', kind: 'cling', post: 'maple', call: 'squeak', sig: { peck: { propOnly: 1, headRot: 6, hdx: -1.5, fx: ['suet'], raise: 1 } } }, // peck = in profile, chiselling at a suet cake hung on the trunk
  white_breasted_nuthatch: { face: { big: 1.06 }, fl: 'bound', best: 'perch', kind: 'cling', post: 'oak', call: 'yank', sig: { perch: { down: 1 }, peck: { hold: 'seed', fx: ['chips'] } } }, // perch = head-first down the trunk, head lifted to look about; peck = hacking a wedged seed
  eastern_bluebird: { face: { big: 1.1 }, ff: 'sun', zz: 'ball', fl: 'down', best: 'perch', call: 'whistle', sig: { perch: { headRot: -8, tailDroop: 4 }, peck: { hold: 'grub' } } },
  american_robin: { face: { big: 1.04 }, ff: 'bath', zz: 'loaf', fl: 'down', best: 'peck', call: 'aria', sig: { perch: { tilt: 40, headRot: -14, raise: 1 }, peck: { tilt: 12, headRot: 30, hdx: 3, hdy: 4, hold: 'worm', fx: ['tug'], legs: 'stride', tailDroop: -12 }, fly: { tailFan: 1.45, tailShape: { len: 33, w0: 4.2, w1: 4.6, end: 'notch', marks: [['#3e3836', 0.55, 0, 0.5, 0.06], [W, 0.99, 0.86, 0.045, 0.1], [W, 0.99, -0.86, 0.045, 0.1]] } } } }, // fly: a longer, slimmer tail with a centre shaft line and tiny white corners, not a black mitten // perch = upright on the lawn, bill tilted up; peck = leaning back on a worm
  red_bellied_woodpecker: { fl: 'swoop', best: 'peck', kind: 'cling', post: 'oak', call: 'churr', face: { pupil: 0.9 }, sig: { peck: { hold: 'almond', fx: ['chips'] } } }, // peck = hammering a nut it wedged in the bark
  indigo_bunting: { face: { big: 1.06 }, ff: 'bath', zz: 'ball', fl: 'bound', best: 'sing', call: 'twice', k: 0.86, sig: { sing: { tilt: 34, headRot: -32, raise: 1 }, perch: { fx: ['wag'], headRot: -6 } } }, // sing = every phrase twice, from the top of the hedge; perch = the tail swished side to side
  white_throated_sparrow: { face: { big: 1.06 }, ff: 'bath', zz: 'ball', fl: 'bound', best: 'sing', call: 'whistle', sig: { sing: { tilt: 28, headRot: -16, raise: 1, eye: 'open' }, peck: { legs: 'hop', lift: 5, fx: ['hop', 'kick'], tailDroop: -6 } } }, // sing = "oh sweet canada", head thrown back so the white throat shows; peck = the two-footed backward scratch in the leaves under the feeder
  red_winged_blackbird: { face: { pupil: 0.8 }, ff: 'bath', zz: 'loaf', fl: 'up', best: 'sing', call: 'shout', callInk: '#4a3a55', sig: { sing: { on: 'cattail', lift: 44, onFit: 0.8, tilt: 30, headRot: -14, puff: 1, tailFan: 3.2, tailDroop: 2, gape: 0.8 } } }, // sing = konk-la-ree from the top of a tall cattail, gripping its seed head, shoulders out and tail spread in a clear fan (its shout lines in plain purple, so they don't read as red shards from the open mouth); on the cattail the bird is drawn smaller (onFit) so the long seed head fits under it; peck: the bill stays shut (a seed held in an open bill showed a red tick of mouth at the tip)
  rose_breasted_grosbeak: { ff: 'shake', zz: 'loaf', fl: 'up', best: 'peck', call: 'aria', face: { pupil: 0.9 }, sig: { peck: { tilt: 18, headRot: 12, hdx: 0, hdy: 0, tailDroop: 0, gape: 0.5, hold: 'seed', fx: ['crack'] }, sing: { headRot: -26, tilt: 32 } } }, // peck = a sunflower seed split in that huge bill
  // pacific_coast
  dark_eyed_junco: { face: { big: 1.12 }, zz: 'ball', fl: 'bound', best: 'perch', sig: { perch: { legs: 'hop', lift: 6, tilt: 30, fx: ['hop'] } } },
  house_finch: { face: { lid: [0.24, '#9a826c'] }, ff: 'preen', fl: 'bound', best: 'sing', call: 'ramble' },
  chestnut_backed_chickadee: { face: { big: 1.08, brow: [-14, '#f1ede4', 1.3, -1.5] }, ff: 'shake', zz: 'ball', fl: 'flutter', best: 'peck', sig: { peck: { propOnly: 1, on: 'fir', lift: 8, tilt: 26, headRot: -12, hdx: 0, hdy: 0, tailDroop: 0, hold: 'seed', raise: 0.8, eye: 'open' } } }, // peck = on a conifer twig with a seed out of a cone
  stellers_jay: { ff: 'shake', fl: 'glide', best: 'perch', call: 'shout', face: { brow: [20, '#6fa8e6', 1.7, -1.45], lid: [0.22, '#33363c'] }, sig: { perch: { raise: 1.25, headRot: -4 }, peck: { raise: 0.2, hold: 'suet' }, sing: { raise: 1.3 } } },
  annas_hummingbird: { face: { brow: [18, '#7a1c50', 1.5, -1.4] }, best: 'sing', kind: 'hover', call: 'buzz', k: 0.9, sig: { sing: { mode: 'hover', tilt: 50, wing: 'blur', legs: 'tucked', tailFan: 1.3, headRot: -14, fx: ['sparkle'] } } },
  acorn_woodpecker: { fl: 'swoop', best: 'peck', kind: 'cling', post: 'granary', call: 'ha', face: { pupil: 0.6 }, sig: { peck: { hold: 'acorn', fx: [] } } },
  varied_thrush: { ff: 'bath', zz: 'loaf', fl: 'up', best: 'perch', call: 'whistle', face: { lid: [0.2, K] }, sig: { perch: { tilt: 12, headRot: -8, legs: 'stride' } } },
  western_tanager: { face: { squint: [0.3, '#ea4f25'] }, ff: 'stretch', zz: 'loaf', fl: 'down', best: 'peck', sig: { peck: { prop: 'orange' } } },
  spotted_towhee: { face: { pupil: 0.8 }, ff: 'dust', zz: 'loaf', fl: 'down', best: 'peck', call: 'buzz', sig: { peck: { legs: 'hop', lift: 5, fx: ['hop', 'kick'], tailDroop: -6 }, fluff: { fx: ['dustLite'] } } }, // peck = the two-footed backward kick through the leaf litter
  bushtit: { face: { big: 1.14 }, ff: 'shake', zz: 'ball', fl: 'flutter', best: 'peck', k: 0.8, call: 'squeak', sig: { peck: { mode: 'hang', wire: 'fir', tilt: 26, headRot: -30, hdx: 0, hdy: 0, tailDroop: 4, spin: -8, hold: 'grub' } } },
  red_breasted_nuthatch: { face: { big: 1.06 }, fl: 'bound', best: 'perch', kind: 'cling', post: 'fir', call: 'ank', k: 0.86, sig: { perch: { down: 1 }, peck: { hold: 'seed', fx: ['chips'] } } },
  black_headed_grosbeak: { ff: 'shake', zz: 'loaf', fl: 'up', best: 'sing', call: 'aria', face: { lid: [0.2, K] }, sig: { sing: { headRot: -30, tilt: 34 }, peck: { hold: 'seed', fx: ['crack'] } } },
  northern_flicker: { ff: 'dust', zz: 'loaf', fl: 'swoop', best: 'peck', call: 'wicka', face: { pupil: 0.85 }, sig: { fluff: { wing: 'droop', wingUp: 0.34, bandW: 0.8 }, sleep: { bandW: 0.62 }, peck: { tilt: -24, headRot: 40, hdx: 2, hdy: 4, tailDroop: -6, dx: -8, fx: ['ants'] }, sing: { tilt: 40, headRot: -40, raise: 1 }, fly: { flight: { tilt: 26, tailFan: 1, cap: 1.08, fx: 'dip', near: [0.2, -0.22, -172, 0.86, 0.72], far: [0.16, -0.42, -160, 0.66, 0.85], head: -8 } } } }, // peck = on the lawn, bill in an ant hill
  rufous_hummingbird: { best: 'sing', kind: 'hover', call: 'buzz', k: 0.86, sig: { sing: { mode: 'hover', tilt: 54, wing: 'blur', legs: 'tucked', tailFan: 1.6, tailDroop: -10, headRot: -6, flare: 1.15, eye: 'open', fx: ['speed'] } } }, // sing = the feisty one, gorget flared, tail fanned, chasing everyone off the feeder
  california_scrub_jay: { ff: 'bath', zz: 'loaf', fl: 'glide', best: 'peck', call: 'shout', face: { pupil: 0.85 }, sig: { fluff: { gape: 0 },  peck: { hold: 'acorn', fx: ['dustLite'] }, perch: { tilt: 30, headRot: -10 }, fly: { tailFan: 1.55, tailShape: { marks: [['#24498c', 0.55, 0, 0.52, 0.09]] } } } }, // peck = burying an acorn; fly: the long tail a little fanned, its darker centre feathers down the middle
  golden_crowned_sparrow: { face: { big: 1.04 }, ff: 'bath', zz: 'ball', fl: 'bound', best: 'peck', call: 'whistle', sig: { peck: { hold: 'pansy', tailDroop: -8 }, sing: { headRot: -20, tilt: 30 } } }, // peck = nibbling a pansy from the window box
  band_tailed_pigeon: { face: { pupil: 0.8 }, zz: 'loaf', fl: 'down', best: 'peck', call: 'coo', sig: { peck: { propOnly: 1, tilt: 30, headRot: -10, hdx: 0, hdy: 0, tailDroop: 0, hold: 'berry:#e0562a:w', raise: 0.9, fx: ['berrytwig'], eye: 'open', dx: -10, porch: { legs: 'stride', tailDroop: -3 } }, perch: { tilt: 12, tailDroop: -4 }, sing: { dx: -10, fit: 0.93, callAt: [0.6, 0.1] } } }, // peck = plucking warty madrone berries off the twig (on the porch the tail held out at about 30 degrees, not cocked up); sing = the coo in soft dove colours out in front of the bill; asleep or fluffed, the head sunk into the shoulders hides the nape crescent (hlow is off in those poses)
  townsends_warbler: { face: { big: 1.08 }, ff: 'bath', zz: 'ball', fl: 'up', best: 'peck', call: 'buzz', k: 0.86, sig: { peck: { propOnly: 1, on: 'hemlock', lift: 8, tilt: 26, headRot: -12, hdx: 0, hdy: 0, tailDroop: 0, hold: 'grub', raise: 0.8, eye: 'open', porch: { hold: 'grub' } } } }, // peck = gleaning a caterpillar off a fir twig
  // desert_canyon
  gambels_quail: { face: { wide: 1 }, ff: 'dust', zz: 'loaf', fl: 'down', best: 'perch', sig: { perch: { legs: 'stride', fx: ['bob'], raise: 0.45 }, peck: { fx: ['bob'] } } },
  white_winged_dove: { ff: 'preen', zz: 'loaf', fl: 'up', best: 'sing', call: 'coo', face: { lid: [0.2, '#3f9ee0'] } },
  lesser_goldfinch: { ff: 'bath', zz: 'ball', fl: 'bound', best: 'sing', k: 0.82, call: 'squeak', face: { brow: [16, K, 1.4, -1.2] } },
  cactus_wren: { ff: 'dust', zz: 'ball', fl: 'flutter', best: 'perch', call: 'buzz', face: { brow: [24, '#4a2a1a', 2.3, -1.25] }, sig: { perch: { tilt: 6, headRot: 14, hdx: 2, hdy: 3, tailDroop: -22 } } },
  gila_woodpecker: { face: { lid: [0.18, '#cbb391'] }, fl: 'swoop', best: 'perch', kind: 'cling', post: 'saguaro', call: 'shout' },
  costas_hummingbird: { face: { big: 1.12 }, best: 'sing', kind: 'hover', call: 'buzz', k: 0.86, sig: { sing: { mode: 'hover', tilt: 54, wing: 'blur', legs: 'tucked', tailFan: 1.4, headRot: -10, flare: 1.45, eye: 'open', face: { brow: [24, K, 1.6, -1.4] } } } },
  vermilion_flycatcher: { face: { brow: [16, '#b8251a', 1.5, -1.45] }, ff: 'stretch', fl: 'up', best: 'perch', sig: { perch: { tailDroop: -16, fx: ['pump'], raise: 1.1 }, fly: { hold: 'fly' } } },
  greater_roadrunner: { ff: 'sun', zz: 'loaf', fl: 'glide', best: 'perch', call: 'coo', face: { pupil: 0.62, brow: [8, '#4a3c30', 1.9, -1.55] }, sig: { perch: { legs: 'stride', tilt: 3, tailDroop: 30, hdx: 3, fx: ['speed'], raise: 1.15 }, peck: { raise: 1.2, tailDroop: 40 }, sing: { raise: 1.25 } } },
  curve_billed_thrasher: { ff: 'dust', zz: 'loaf', fl: 'down', best: 'peck', call: 'whistle', face: { pupil: 0.55 }, sig: { peck: { hold: 'grub', fx: ['dustLite'], tailDroop: -14 }, sing: { headRot: -30 } } }, // peck = digging in the dirt with that long curved bill
  verdin: { face: { big: 1.12 }, ff: 'shake', zz: 'ball', fl: 'flutter', best: 'peck', k: 0.8, call: 'squeak', sig: { peck: { propOnly: 1, on: 'thorn', lift: 8, tilt: 16, headRot: 14, hdx: 1, hdy: 1, tailDroop: -8, prop: 'flower', eye: 'open' } } }, // peck = on a mesquite twig, bill in a desert flower
  pyrrhuloxia: { ff: 'shake', fl: 'up', best: 'perch', call: 'whistle', face: { brow: [22, '#b8202e', 1.7, -1.45] }, sig: { perch: { raise: 1.25, headRot: -4 }, peck: { hold: 'seed', fx: ['crack'], raise: 1 }, sing: { raise: 1.3 } } }, // perch = crest bolt upright, red tip showing
  phainopepla: { ff: 'preen', zz: 'loaf', fl: 'up', best: 'fly', call: 'notes', face: { pupil: 0.55 }, sig: { perch: { raise: 1.2, tilt: 44 }, peck: { hold: 'berry:#e0506a', fx: ['berries'] }, sing: { raise: 1.25 } } }, // fly = the white wing windows; perch = bolt upright, crest up
  inca_dove: { face: { pupil: 0.7 }, ff: 'sun', zz: 'loaf', fl: 'down', best: 'sleep', call: 'coo', k: 0.92, huddle: 1, sig: { perch: { tilt: 10, tailDroop: -6 }, peck: { legs: 'stride' }, fluff: { tailFan: 1.4 } } }, // sleep = roosting in a huddle, stacked into a little pyramid of doves (journal; see birdSVG)
  hooded_oriole: { face: { big: 1.04 }, ff: 'preen', zz: 'loaf', fl: 'glide', best: 'peck', call: 'ramble', sig: { peck: { prop: 'nectar' } } }, // peck = leaning over a hummingbird feeder for the sugar water
  gilded_flicker: { ff: 'dust', zz: 'loaf', fl: 'swoop', best: 'peck', kind: 'cling', post: 'saguaro', call: 'wicka', face: { pupil: 0.85 }, sig: { perch: { ground: 1, propOnly: 1, tilt: -18, headRot: 36, hdx: 2, hdy: 4, tailDroop: -8, dx: -8, legs: 'stride', fx: ['ants'] }, fluff: { ground: 1, wing: 'droop', wingUp: 0.34, bandW: 0.8 }, sleep: { bandW: 0.62 }, fly: { flight: { tilt: 26, tailFan: 1, cap: 1.08, fx: 'dip', near: [0.2, -0.22, -172, 0.86, 0.72], far: [0.16, -0.42, -160, 0.66, 0.85], head: -8 } } } }, // peck = on the saguaro, chipping at its nest hole (the cling rig's own chips); perch = down on the desert floor at an ant hill; fluff = a dust bath on the ground
  black_throated_sparrow: { face: { big: 1.06 }, ff: 'dust', zz: 'ball', fl: 'down', best: 'sing', call: 'ramble', sig: { sing: { on: 'creosote', grip: 1, lift: 22, tilt: 30, headRot: -20, raise: 1, eye: 'open', gape: 0.5 }, fluff: { tailFan: 1.12 } } }, // fluff and dust bath: the tail only a little spread (three feathers showing, not a full fan); sing = the tinkling song from the top of a creosote bush, head up so the black bib shows
  aberts_towhee: { face: { pupil: 0.85 }, ff: 'dust', zz: 'loaf', fl: 'down', best: 'peck', call: 'shout', sig: { peck: { legs: 'kick2', lift: 4, tilt: 6, headRot: 14, fx: ['litter', 'kick'], tailDroop: -14, eye: 'open' }, sing: { gape: 0.45, callAt: [0.55, -1.15] }, fluff: { fx: ['dustLite'] } } }, // peck = the two-footed backward scratch-kick through the leaf litter under the bushes, both feet raking back together
  // english_hedgerow
  european_robin: { face: { big: 1.16 }, ff: 'bath', zz: 'ball', fl: 'down', best: 'peck', sig: { perch: { headRot: -12, tilt: 30 }, peck: { tilt: 4, headRot: 20, hdx: 2, hdy: 3, hold: 'worm', tailDroop: -14 } } },
  blue_tit: { face: { big: 1.06 }, ff: 'shake', zz: 'ball', fl: 'flutter', best: 'peck', sig: { peck: { mode: 'hang', wire: 'line', legs: 'one', tilt: 14, headRot: 170, flipHead: 1, hdx: 0, hdy: 0, tailDroop: 10, spin: 10, eye: 'open', porch: { hdx: -2.5, hdy: 3.5, headRot: 34 } } } },
  common_chaffinch: { ff: 'preen', fl: 'bound', best: 'sing', call: 'aria', face: { lid: [0.24, '#d68f70'] }, sig: { perch: { headRot: -14 } } },
  european_goldfinch: { face: { squint: [0.3, '#d2281e'] }, ff: 'stretch', fl: 'up', best: 'sing', call: 'bells' },
  long_tailed_tit: { zz: 'ball', fl: 'down', best: 'fluff', call: 'squeak', sig: { fluff: { rx: 21, ry: 21, sink: 0.5 }, perch: { ky: 1.08 } } },
  great_spotted_woodpecker: { face: { brow: [10, K, 1.5, -1.5] }, fl: 'swoop', best: 'peck', kind: 'cling', post: 'gate', call: 'shout' },
  eurasian_bullfinch: { face: { lid: [0.16, '#3a3436'] }, fl: 'bound', best: 'peck', call: 'whistle', sig: { peck: { propOnly: 1, tilt: 58, headRot: -30, hdx: -3, hdy: -2, tailDroop: -34, legs: 'stretch', hold: 'bud', fx: ['twig'], eye: 'open', wingUp: 0.24 } } }, // peck = stretching up to nip a blossom bud (journal); on the porch it picks up seeds
  bohemian_waxwing: { face: { lid: [0.2, K] }, ff: 'preen', zz: 'loaf', fl: 'glide', best: 'peck', call: 'bells', sig: { peck: { propOnly: 1, tilt: 34, headRot: -6, hdx: 0, hdy: 0, tailDroop: 0, hold: 'berry:#e2502a', raise: 0.9, fx: ['berrytwig'], eye: 'open', porch: { hold: 'berry:#e2502a', raise: 0.7 } }, perch: { raise: 1 } } }, // peck = plucking rowan berries off the twig, one in the bill
  eurasian_blackbird: { ff: 'bath', zz: 'loaf', fl: 'down', best: 'peck', call: 'aria', sig: { perch: { headRot: 14, tailDroop: -10 }, peck: { tilt: 4, headRot: 26, hdx: 2, hdy: 3, hold: 'worm', fx: ['tug'], tailDroop: -14 } } }, // perch = head cocked, listening for worms; peck = the worm, out of the lawn
  great_tit: { face: { big: 1.06 }, ff: 'shake', zz: 'ball', fl: 'flutter', best: 'sing', call: 'squeak', sig: { sing: { tilt: 36, headRot: -16 }, peck: { hold: 'seed' } } }, // sing = "tea-cher", chest out so the tie shows
  common_starling: { ff: 'bath', zz: 'loaf', fl: 'glide', best: 'sing', call: 'mimic', face: { pupil: 0.8 }, sig: { sing: { headRot: -34, tilt: 34, wing: 'droop' }, peck: { hold: 'grub', tailDroop: -10 } } }, // sing = wings drooped, bill up, doing the car alarm
  eurasian_wren: { face: { big: 1.14 }, ff: 'shake', zz: 'ball', fl: 'flutter', best: 'sing', call: 'shout', k: 0.94, sig: { sing: { tilt: 18, headRot: -40, gape: 1.4, raise: 1, tailAbs: -100, tailLen: 1.2, fx: [] }, perch: { tilt: 10, headRot: 6, tailAbs: -100, tailLen: 1.25, fx: ['tick'] }, peck: { tilt: 0, headRot: 30, hdx: 1, hdy: 3, tailAbs: -104, hold: 'grub' }, fluff: { tailAbs: -98 }, sleep: { tailAbs: -92 }, fly: { tailAbs: -40 } } }, // tail cocked bolt upright in every pose (even asleep); sing = far too loud
  house_sparrow: { face: { big: 1.04 }, ff: 'dust', zz: 'ball', fl: 'bound', best: 'fluff', call: 'cheep', sig: { perch: { legs: 'hop', lift: 5, fx: ['hop'], headRot: -6 } } }, // fluff = wriggling in a dust bath
  song_thrush: { face: { big: 1.06 }, ff: 'bath', zz: 'loaf', fl: 'down', best: 'peck', call: 'thrice', sig: { perch: { headRot: 16, tailDroop: -8 }, peck: { hold: 'snail', fx: ['anvil'], dx: -9 } } }, // perch = head cocked, listening for worms; peck = a snail, knocked on its anvil stone
  eurasian_jay: { ff: 'bath', zz: 'loaf', fl: 'up', best: 'fly', call: 'shout', face: { pupil: 0.55 }, sig: { fly: { hold: 'acorn' }, sing: { raise: 1.3 }, perch: { raise: 0.9, headRot: -6 }, peck: { hold: 'acorn', raise: 0.9 } } }, // fly = off over the lawn with an acorn to bury, white rump flashing
  dunnock: { face: { big: 1.04 }, ff: 'bath', zz: 'ball', fl: 'bound', best: 'peck', call: 'ramble', sig: { perch: { bend: 2.6, headRot: -4 }, sing: { bend: 2.2, tilt: 22 }, peck: { propOnly: 1, legs: 'stride', tilt: 2, ky: 0.94, tailDroop: -8, flick: 38, wingSpread: 1.15, headRot: 4, porch: { legs: 'stride', tailDroop: -4 } } } }, // peck = shuffling about under the feeder like a mouse, crouched low, flicking one wing (on the porch, without the flick)
  coal_tit: { face: { big: 1.08 }, ff: 'shake', zz: 'ball', fl: 'flutter', best: 'peck', call: 'squeak', k: 0.8, sig: { peck: { mode: 'hang', wire: 'spruce', grip: 1, hangFlip: 1, hangHead: 172, tilt: 26, headRot: -30, hdx: 0, hdy: 0, tailDroop: 4, spin: -8 } } }, // peck = hanging under the tip of a conifer twig, working the needles for seeds and insects
  eurasian_nuthatch: { face: { big: 1.06 }, fl: 'bound', best: 'perch', kind: 'cling', post: 'beech', call: 'whistle', sig: { perch: { down: 1, splay: 2 }, fluff: { blush: 0 }, peck: { hold: 'seed', fx: ['chips'] } } }, // perch = head first down a beech trunk past its mud-plastered nest hole
  // rainforest_lodge
  rufous_collared_sparrow: { ff: 'dust', fl: 'bound', best: 'perch', sig: { perch: { legs: 'hop', lift: 5, fx: ['hop'], headRot: -6 } } },
  blue_gray_tanager: { face: { big: 1.12 }, ff: 'bath', fl: 'down', best: 'sing', call: 'squeak' },
  clay_colored_thrush: { face: { lid: [0.22, '#a8825a'] }, ff: 'sun', zz: 'loaf', fl: 'glide', best: 'sing', call: 'aria', sig: { sing: { headRot: -38, tilt: 34, hdx: -2 }, fluff: { fx: [] } } }, // sunbathing, without the sun's rays (yellow strokes over that plain head read as a crest)
  green_honeycreeper: { face: { pupil: 0.7 }, ff: 'stretch', fl: 'up', best: 'peck', sig: { perch: { headRot: -10 }, peck: { headRot: 30, tailDroop: -14, hold: 'berry:#7b3fb8', fx: ['berries'] } } },
  white_necked_jacobin: { face: { big: 1.14 }, best: 'sing', kind: 'hover', call: 'buzz', k: 0.92, sig: { sing: { mode: 'hover', tilt: 62, wing: 'blur', legs: 'tucked', tailFan: 1.5, tailDroop: -34, headRot: -8, eye: 'open', fx: ['snap'] }, perch: { tailDroop: -30, tailFan: 1.42 }, peck: { tailDroop: -30, tailFan: 1.42 }, fluff: { tailFan: 1.15, tailDroop: -32 }, sleep: { tailDroop: -34, headRot: 10, hat: [0.72, 0.5] } } }, // the white tail spread as a neat fan behind and below when hovering, closed and short behind the perched bird; asleep, the head sunk into the shoulders with the bill level
  lessons_motmot: { ff: 'preen', zz: 'loaf', fl: 'glide', best: 'perch', call: 'coo', face: { lid: [0.16, K] }, sig: { perch: { tailDroop: -5, tilt: 30 }, sing: { tailDroop: -22 }, fluff: { tailDroop: -16, tilt: 30 } } },
  keel_billed_toucan: { face: { squint: [0.3, '#9ccf5a'] }, ff: 'shake', zz: 'fold', fl: 'glide', best: 'peck', call: 'squeak', sig: { sleep: { tilt: 4, kx: 1.08, ky: 1.08, hat: [0.6, 0.78], headRot: 12, tailAbs: -84, tailLen: 1.5, tailOver: 1, tailShape: { w0: 7.4, w1: 4.2, end: 'round' } }, peck: { tilt: 48, headRot: -34, hdx: -2, hdy: 0, tailDroop: 0, gape: 1, fx: ['toss'], eye: 'open' } } },
  resplendent_quetzal: { face: { big: 1.18 }, ff: 'preen', fl: 'up', best: 'fly', call: 'whistle' },
  passerinis_tanager: { face: { pupil: 0.8 }, ff: 'bath', fl: 'down', best: 'perch', call: 'notes', sig: { perch: { tilt: 30, wing: 'droop', tailDroop: -6, headRot: -4 }, peck: { hold: 'berry:#f2d04a' } } }, // perch = wings held a little apart so the scarlet rump blazes
  great_kiskadee: { ff: 'bath', zz: 'loaf', fl: 'up', best: 'sing', call: 'shout', face: { brow: [10, W, 1.8, -1.7] }, sig: { sing: { tilt: 30, headRot: -28, gape: 1.2, raise: 1 }, peck: { hold: 'fish', tailDroop: -10 } } }, // sing = shouting its own name; peck = a minnow out of the pond
  red_legged_honeycreeper: { face: { pupil: 0.8 }, ff: 'shake', fl: 'up', best: 'peck', k: 0.86, call: 'squeak', sig: { peck: { tilt: 8, headRot: 30, legs: 'stretch', tailDroop: -16, prop: 'flower', hdx: 2 }, perch: { headRot: -8, legs: 'stretch' } } }, // peck = up on tiptoe in red stockings, bill in a flower
  montezuma_oropendola: { ff: 'preen', zz: 'loaf', fl: 'glide', best: 'sing', call: 'gurgle', face: { pupil: 0.8 }, sig: { sing: { tilt: -30, headRot: 30, hdx: 2, hdy: 3, tailDroop: -40, dx: -9, wing: 'droop', gape: 0.7, eye: 'open', blush: 0 }, peck: { hold: 'berry:#f2c41c', fx: ['berries'] } } }, // sing = the bow: tipped right forward, tail up, gurgling
  rufous_tailed_hummingbird: { face: { big: 1.12 }, best: 'peck', kind: 'hover', call: 'buzz', k: 0.88, sig: { peck: { prop: 'heliconia' } } }, // peck = hovering at a red heliconia, bill in one of its little flowers
  bananaquit: { face: { big: 1.06 }, ff: 'bath', zz: 'ball', fl: 'down', best: 'peck', call: 'buzz', k: 0.86, sig: { peck: { prop: 'sugar', rim: 1, lift: 11, tilt: -20, headRot: 50, hdx: -2, propOnly: 1, porch: { tilt: -6, headRot: 34 } } } }, // peck = perched on the rim of the sugar bowl on the breakfast table, helping itself
  collared_aracari: { face: { pupil: 0.6 }, ff: 'shake', zz: 'fold', fl: 'up', best: 'peck', call: 'squeak', sig: { peck: { tilt: 20, headRot: 14, hdx: 0, hdy: 0, tailDroop: -4, hold: 'nutmeg', raise: 1 }, perch: { legs: 'hop', lift: 5, fx: ['hop'], headRot: -6 }, fluff: { bandOff: [0] }, sleep: { tilt: 4, kx: 1.08, ky: 1.08, hat: [0.6, 0.6], headRot: -8, tailAbs: -84, tailLen: 1.1, tailOver: 1 } } }, // peck = a wild nutmeg in its red lace, plucked whole; perch = the springy hop along the branch; fluff: the head sunk into the shoulders hides the collar (drawn there it rings the crown); sleep = tail folded up over the back with the bill laid along it, as they roost
  buff_throated_saltator: { face: { pupil: 0.85 }, ff: 'bath', zz: 'loaf', fl: 'down', best: 'peck', call: 'ask', sig: { fly: { hat: [0.74, 0.5] }, peck: { propOnly: 1, tilt: 24, headRot: -8, hdx: 0, hdy: 0, tailDroop: 0, hold: 'turkscap', raise: 0.8, eye: 'open' } } }, // peck = a red turk's-cap flower plucked off the hedge, to be eaten
  golden_hooded_tanager: { face: { big: 1.06 }, ff: 'bath', fl: 'down', best: 'peck', call: 'cheep', sig: { peck: { propOnly: 1, tilt: 34, headRot: -6, hdx: 0, hdy: 0, tailDroop: 0, hold: 'berry:#3e2652', raise: 0.9, fx: ['berrytwig'], eye: 'open', porch: { hold: 'berry:#3e2652', raise: 0.7 } } } }, // peck = plucking tiny berries off a fruiting stalk and swallowing them whole
  hoffmanns_woodpecker: { fl: 'swoop', best: 'peck', kind: 'cling', post: 'lodge', call: 'churr', face: { pupil: 0.9 }, sig: { peck: { propOnly: 1, headRot: 4, hdx: -1, fx: ['banana'], raise: 1, ...HOF_BRACE }, perch: { propOnly: 1, ...HOF_BRACE }, sing: { propOnly: 1, ...HOF_BRACE }, fluff: { propOnly: 1, ...HOF_BRACE, press: 2, porch: { wing: 'fold', tilt: 46 } }, sleep: { propOnly: 1, ...HOF_BRACE, press: 2 }, fly: { flight: { tilt: 12, tailFan: 1, cap: 1.08, fx: 'dip', near: [0.22, -0.34, -122, 0.84, 0.82], far: [0.14, -0.46, -146, 0.66, 0.85], head: -4 }, tailShape: { marks: [] } } } }, // fly: wings up so the clean white rump shows between the barred back and the plain black tail // peck = clinging to the post at the banana on its nail; on its post in every pose the belly is to the wood, the stiff tail braced against it and the feet clamped to the bark
  // outback_station
  galah: { face: { squint: [0.3, '#e3718c'] }, ff: 'shake', zz: 'oneleg', fl: 'down', best: 'sing', call: 'shout', sig: { sing: { on: 'branch', lift: 6, tilt: 44, headRot: -24, eye: 'happy', raise: 1.2, gape: 0.9, blush: 0 }, perch: { raise: 0.5 } } }, // sing = screeching from a gum branch, crest up
  zebra_finch: { face: { big: 1.08 }, ff: 'dust', zz: 'ball', fl: 'bound', best: 'peck', call: 'squeak', sig: { peck: { headRot: 30, tailDroop: -16, hold: 'straw', fx: ['tug'] } } },
  crested_pigeon: { face: { wide: 1 }, ff: 'sun', zz: 'loaf', fl: 'up', best: 'perch', call: 'coo', sig: { perch: { tailDroop: -52, tilt: 20, fx: ['surprise'] } } },
  budgerigar: { face: { squint: [0.28, '#f8e24e'] }, ff: 'preen', zz: 'oneleg', fl: 'glide', best: 'sing', call: 'ramble', sig: { perch: { headRot: -14 } } },
  australian_magpie: { ff: 'sun', zz: 'oneleg', fl: 'up', best: 'sing', call: 'aria', face: { lid: [0.2, K], pupil: 0.7 }, sig: { perch: { legs: 'stride', tilt: 20 }, sing: { headRot: -62, tilt: 38, hdx: -3 } } },
  laughing_kookaburra: { zz: 'loaf', fl: 'down', best: 'sing', call: 'ha', face: { brow: [4, '#4a3626', 2.2, -1.5] }, sig: { sing: { headRot: -58, tilt: 50, hdx: -3, gape: 1.5, tailDroop: -24 }, perch: { headRot: 4 } } },
  splendid_fairywren: { face: { big: 1.12 }, ff: 'shake', zz: 'ball', fl: 'down', best: 'peck', sig: { peck: { tailDroop: -34, hold: 'grub', raise: 1, headRot: 22, hdx: 1, hdy: -9, bandW: 1.35 }, perch: { legs: 'hop', lift: 5, fx: ['hop'] }, fly: { bandW: 1.8, hdx: -4, hdy: 3, tailLen: 1.4 }, fluff: { bandW: 1.5, bandOff: [1] }, sleep: { bandOff: [1] } } }, // peck = a caterpillar for the nestlings (an insect-eater, not a berry bird); bandW: the black breast band kept broad where the head sits low or forward over it; bandOff: with the head sunk, the nape band is left off so the head reads as in the perch pose; fly: the long cocked tail trailing out full length
  diamond_dove: { face: { big: 1.06 }, ff: 'sun', zz: 'loaf', fl: 'down', best: 'perch', call: 'coo', k: 0.86, sig: { perch: { tilt: 10, tailDroop: -14, fx: ['bob'] }, peck: { legs: 'stride' } } },
  willie_wagtail: { face: { big: 1.08 }, ff: 'stretch', zz: 'ball', fl: 'glide', best: 'perch', call: 'notes', sig: { perch: { tailFan: 1.5, tailDroop: -40, fx: ['wag'], headRot: -6 }, peck: { hold: 'fly', tailFan: 1.4, tailDroop: -34, fx: ['wag'] }, sing: { tailFan: 1.4, tailDroop: -34 }, fluff: { tailFan: 1.5, tailDroop: -32 } } }, // the tail never stops: one fanned, cocked tail caught mid-wag, swish lines either side
  apostlebird: { ff: 'dust', zz: 'loaf', fl: 'glide', best: 'sing', call: 'shout', face: { pupil: 0.8 }, sig: { sing: { fx: ['gang'], headRot: -16, tilt: 26 }, perch: { legs: 'hop', lift: 5, fx: ['hop'], headRot: -6 }, peck: { hold: 'seed' } } }, // sing = never alone: the gang shouts along behind it
  australian_ringneck: { face: { lid: [0.16, '#2a2a2e'] }, ff: 'bath', zz: 'oneleg', fl: 'glide', best: 'perch', call: 'shout', sig: { perch: { headRot: -12, tilt: 40 }, peck: { hold: 'almond', raise: 0.5 } } }, // perch = head turned so the yellow collar shows
  cockatiel: { ff: 'preen', zz: 'oneleg', fl: 'glide', best: 'perch', call: 'whistle', sig: { perch: { raise: 1.3, headRot: -10, tilt: 56, tailDroop: -14 }, sing: { raise: 1.25 }, peck: { raise: 0.5, hold: 'seed' }, sleep: { raise: 0.2 } } }, // perch = crest bolt upright, head up: curious
  spinifex_pigeon: { face: { pupil: 0.78 }, ff: 'dust', zz: 'loaf', fl: 'glide', best: 'sing', call: 'coo', callInk: INK, k: 0.92, sig: { sing: { tilt: -24, headRot: 34, hdx: 2, hdy: 3, tailDroop: -56, tailFan: 2.1, dx: -8, wing: 'droop', gape: 0, eye: 'open', blush: 0, raise: 0.9, callAt: [0.7, -0.6] }, perch: { legs: 'stride', raise: 1, fx: ['speed'] }, peck: { legs: 'stride' } } }, // sing = the bowing display, tail fanned up over the back (its coo drawn in plain ink out in front of the bill, clear of the crest); perch = running, not flying; fluff = rolling in the dust bath (a raised sunning wing read as a sail)
  crimson_chat: { face: { pupil: 0.55 }, ff: 'shake', zz: 'ball', fl: 'bound', best: 'sing', call: 'squeak', k: 0.92, sig: { sing: { on: 'saltbush', lift: 19, tilt: 30, headRot: -24 }, perch: { legs: 'stride', tilt: 18, headRot: -4 }, peck: { legs: 'stride', hold: 'grub' } } }, // sing = from the top of a saltbush; perch = walking, never hopping
  yellow_throated_miner: { face: { pupil: 0.8 }, ff: 'bath', zz: 'loaf', fl: 'glide', best: 'sing', call: 'shout', sig: { sing: { fx: ['mob'], headRot: -24, tilt: 32 } } }, // sing = mobbing: piping its alarm up at a hawk gliding over
  spiny_cheeked_honeyeater: { face: { pupil: 0.6 }, ff: 'bath', zz: 'loaf', fl: 'down', best: 'peck', call: 'gurgle', sig: { peck: { tilt: 8, headRot: 30, tailDroop: -16, prop: 'emubush', hdx: 2, dx: -6 } } }, // peck = probing an emu bush flower for nectar, bill in from the front
  mulga_parrot: { face: { pupil: 0.85 }, ff: 'bath', zz: 'oneleg', fl: 'glide', best: 'peck', call: 'whistle', sig: { peck: { hold: 'seed', raise: 0.5, fx: ['seeds'], dx: -8 } } }, // peck = walking about on the ground under the mulga, picking up seeds
  pink_cockatoo: { face: { lid: [0.2, '#f4ab9c'] }, ff: 'shake', zz: 'oneleg', fl: 'up', best: 'sing', call: 'ask', sig: { perch: { raise: 0.55 }, peck: { raise: 0.25 }, sleep: { raise: 0.12 }, fly: { raise: 0.4 }, sing: { raise: 1.3 }, fluff: { raise: 0.45 } } },
};

/** How far past its bill a perched bird's longest held thing (an acorn, a snail, a worm...) reaches, in box widths;
 *  0 for a seed or nothing. The porch spaces a feeder's birds by it, so an acorn never lands on a neighbour's face. */
const LONG_HELD = { nutmeg: 0.06, acorn: 0.1, snail: 0.08, almond: 0.06, fish: 0.1, worm: 0.08, straw: 0.1, suet: 0.06 };
export function birdHeldReach(speciesId) {
  if (isOwl(speciesId)) return 0; // an owl brings its keepsake in its bill, nothing long
  const sg = SIG[speciesId] && SIG[speciesId].sig;
  let r = 0;
  if (sg) for (const [pose, o] of Object.entries(sg)) if (pose !== 'fly' && o && o.hold && !o.propOnly && o.mode !== 'hang') r = Math.max(r, LONG_HELD[o.hold] || 0);
  return r;
}

/** The pose in which this species does the thing only it would do (use it for hero shots). */
export function signaturePose(speciesId) { if (isOwl(speciesId)) return owlSignaturePose(speciesId); return (SIG[speciesId] && SIG[speciesId].best) || 'perch'; }

// Second idiosyncratic poses. `ff` (fluff) and `zz` (sleep) in SIG pick how this species loafs about:
//   ff: (default) puffball | shake | bath | dust | preen | stretch | sun
//   zz: (default) bill tucked into the back | loaf | oneleg | ball | fold (tail flipped over the back)
const FLUFF = {
  shake: () => ({ eye: 'squeeze', fx: ['down', 'shake'], raise: 1.3 }),
  bath: () => ({ eye: 'happy', fx: ['splash'], gape: 0.35, raise: 0.6 }),
  dust: (c) => ({ mode: 'squat', legs: 'none', rx: c.bw * 1.05, ry: c.bh * 0.98, tilt: 3, sink: 0.14, hat: [0.8, 0.5], headRot: -4, eye: 'squeeze', wing: 'droop', wingRot: -30, wingSpread: 1.3, ruffle: 0.7, blush: 0, tailDroop: c.tail && c.tail.len > 36 ? -38 : -8, tailFan: c.tail && c.tail.len > 36 ? 1 : 1.4, fx: ['dust'], scrape: 1, raise: 0.5 }), // a very long tail (the apostlebird's) cocked up higher, so it stays in the frame // belly-down in a scrape, legs hidden, wings half open and drooped to the ground, flicking dust over its back
  preen: (c) => ({ rx: c.bw * 1.05, ry: c.bh * 1.15, tilt: Math.min(c.tilt, 26), sink: 0, legs: 'stand', flipHead: 1, hat: [0.56, 0.74], headRot: -34, eye: 'happy', ruffle: 0.7, fx: ['down'], raise: 0.5, hold: 'plume' }),
  stretch: (c) => ({ rx: undefined, ry: undefined, tilt: Math.max(c.tilt - 12, 2), sink: 0, legs: 'stretch', wing: 'stretch', ruffle: 0, eye: 'happy', headRot: -10, tailFan: 2.1, tailDroop: 12, fx: [], raise: 1 }),
  // a big long-necked bird fluffs out but keeps its shape: body puffed deeper, wing still folded along the side, head up on the neck
  tall: (c) => ({ rx: c.bw * 1.04, ry: c.bh * 1.42, tilt: Math.max(c.tilt - 12, 34), sink: 0, hat: [c.hx * 0.95, c.hy * 0.8], legs: 'stand', wing: 'fold', ruffle: 0.6, headRot: -8, raise: 0.7 }),
  sun: (c) => ({ mode: 'squat', legs: 'none', rx: c.bw * 1.1, ry: c.bh * 1.02, tilt: 2, sink: 0.08, eye: 'happy', gape: 0.5, wing: 'droop', sun: 1, tailFan: 2.3, tailDroop: 0, ruffle: 0.8, headRot: -16, fx: ['rays'], raise: 0.9 }),
};
const SLEEP = {
  loaf: (c) => ({ kx: 1.06, ky: 1.14, tilt: Math.min(8, c.tilt * 0.3), tuck: 0, hat: [0.6, 0.82], sink: 0.3, headRot: 8, raise: 0.15, tailDroop: 2 }),
  oneleg: (c) => ({ mode: 'stand', kx: 1.04, ky: 1.14, tilt: c.tilt, legs: 'one1', tuck: 0, hat: null, sink: 0.28, headRot: 16, raise: 0.1, ruffle: 0.6, tailDroop: 0 }),
  ball: (c) => { const r = Math.max(c.bh * 1.3, c.bw * 0.92); return { mode: 'stand', rx: Math.max(c.bw, r * 1.04), ry: r, tilt: Math.min(c.tilt * 0.5, 22), sink: 0.42, legs: 'toes', wing: 'droop', ruffle: 1, tuck: 0, hat: null, headRot: 12, raise: 0.2 }; },
  fold: () => ({ tailAbs: -142 }),
};

// head-down on the trunk (pre-mirror numbers: see poseSpec)
const DOWN_RIG = (c) => ({ tilt: 64, hat: [0.78, 0.86], headRot: 160, hdx: c.hr * 0.08, hdy: c.hr * 0.2, legs: 'clingDown', tailAbs: 14, tailLen: 0.8, raise: 1 });

// hanging under a twig or wire (pre-flip numbers: the standing bird is mirrored top to bottom about its feet, see build).
// The head goes over with the body (crown down, like a real tit swinging under a twig), sits out at the breast end on a
// short neck instead of under the belly, and is bent back so the bill looks out and a little up; the tail rides up behind.
const HANG_RIG = (c, P) => ({ tilt: P.hangTilt ?? 44, hat: [1.0, 0.24], hdx: c.hr * 0.22, hdy: 0, headRot: P.hangHead ?? 30, flipHead: P.hangFlip ?? 0, tailDroop: 6 }); // hangFlip: the head twisted right way up while the body hangs, looking out level (with hangHead about 170) (default crown down with the body)

function poseSpec(pose, c) {
  const t0 = c.tilt, R = c.hr;
  const P = { mode: 'stand', kx: 1, ky: 1, tilt: t0, headRot: 0, hdx: 0, hdy: 0, sink: 0, eye: 'open', gape: 0, raise: 0.8, tailDroop: 0, tailFan: 1, legs: 'stand', lift: 0, wing: 'fold', fx: [], fit: 1, dx: 0, dy: 0 };
  switch (pose) {
    case 'peck': Object.assign(P, { tilt: Math.min(t0 - 46, -20), headRot: 28, hdx: R * 0.16, hdy: R * 0.36, raise: 0.6, tailDroop: -10 }); break;
    case 'sing': Object.assign(P, { tilt: t0 + (t0 > 30 ? 2 : 8), headRot: -22, eye: 'happy', gape: 1, raise: 1, hdy: -R * 0.05, call: c.call || 'notes', blush: 1 }); break;
    case 'fluff': { // a proper puffball: nearly round, head sunk in, ruffled edge feathers, only the toes showing
      const r = Math.max(c.bh * 1.3, c.bw * 0.92);
      Object.assign(P, { rx: Math.max(c.bw, r * 1.04), ry: r, tilt: Math.min(t0 * 0.5, 22), sink: 0.36, raise: 0.95, legs: 'toes', wing: 'droop', ruffle: 1, blush: 1, tailDroop: 8, fx: ['down'] });
      break;
    }
    case 'sleep': // squatting on its feet, head turned round and bill tucked into the back feathers
      Object.assign(P, { mode: 'squat', kx: 1.02, ky: 1.2, tilt: Math.max(5, Math.min(18, t0 * 0.35)), legs: 'none', eye: 'closed', raise: 0.2, tuck: 1, hat: [0.5, 0.62], headRot: -24, blush: 1, tailDroop: 4, ruffle: 0.5 });
      break;
    case 'fly': {
      const F = FLIGHT[c.fl] || FLIGHT.up;
      Object.assign(P, { mode: 'fly', flight: F, tilt: F.tilt, legs: 'tucked', wing: F.near ? 'open' : 'fold', hat: [0.92, 0.32], headRot: F.head || 2, raise: 0.45, tailFan: F.tailFan || 1.5, fx: F.fx ? [F.fx] : [] });
      break;
    }
  }
  if (c.kind === 'hover') {
    const H = { mode: 'hover', wing: 'blur', legs: 'tucked', tuck: 0, hat: null };
    if (pose === 'perch') Object.assign(P, H, { tilt: 50, tailFan: 1.35, headRot: -2 });
    else if (pose === 'peck') Object.assign(P, H, { tilt: 60, tailFan: 1.6, headRot: 24, hdx: 0, hdy: 0, tailDroop: -16, prop: 'flower', dx: -7 });
    else if (pose === 'fly') Object.assign(P, H, { tilt: 14, tailFan: 1, headRot: 0, dart: 1, fx: ['speed'] });
    else if (pose === 'sleep') Object.assign(P, { mode: 'stand', legs: 'toes', kx: 1.05, ky: 1.25, tilt: 50, tuck: 0, hat: [0.78, 0.4], headRot: -28, sink: 0.3, ruffle: 0.3, wing: 'fold', tailDroop: -26 }); // torpor: head sunk into the shoulders, bill tipped up
    // a tiny glossy bird fluffs only a little: a deep ruffled edge on that green reads as a lettuce leaf
    else if (pose === 'fluff') Object.assign(P, { rx: c.bw * 1.08, ry: c.bh * 1.16, tilt: Math.max(30, Math.min(t0, 44)), sink: 0.2, ruffle: 0.3, wing: 'fold', tailDroop: -22, fx: [] });
    else if (pose === 'sing') P.tailDroop = -22; // a perched hummer's short tail angles back, not down past its toes
  } else if (c.kind === 'cling' && pose !== 'fly' && !NOPROPS && !(c.sig && c.sig[pose] && c.sig[pose].ground)) { // sig[pose].ground: a clinger that does this pose down on the ground instead (the gilded flicker at an ant hill)
    Object.assign(P, { mode: 'cling', tilt: 72, hat: [1.0, 0.72], legs: 'cling', tailAbs: 50, hdx: 0, hdy: 0, sink: 0, tailDroop: 0 });
    if (c.sig && c.sig[pose] && c.sig[pose].down) { // nuthatch head-first down the trunk. Drawn as the upright cling and then
      // mirrored top to bottom (see DN in birdSVG), so here 'up' is really down: the head sits at the low end, tucked back into
      // the body on the bark side's far edge, and bent back hard (headRot ~180 => upright after the mirror) so the bill juts out
      // level from the trunk. The nape tucks into the back instead of the crown standing off the end of the breast.
      Object.assign(P, DOWN_RIG(c));
    } else if (pose === 'perch') Object.assign(P, { headRot: -26, hdx: -R * 0.3 });
    else if (pose === 'peck') Object.assign(P, { headRot: 3, hdx: R * 0.36, fx: ['chips'], raise: 1.1 });
    else if (pose === 'sing') Object.assign(P, { headRot: 24, hdx: -R * 0.5, flipHead: 1, raise: 1.15, dx: 14 }); // calls back over its shoulder
    else if (pose === 'fluff') Object.assign(P, { rx: c.bw * 1.02, ry: c.bh * 1.3, headRot: -20, hdx: -R * 0.45, sink: 0.12, legs: 'cling', wing: 'droop' });
    else if (pose === 'sleep') Object.assign(P, { kx: 1, ky: 1.12, tuck: 0, headRot: 34, hdx: -R * 0.1, hdy: R * 0.2, raise: 0.15, wing: 'droop' }); // roosts upright, forehead against the wood
  } else {
    // without props (the porch, the cam) a bather only splashes or dusts where there is water or sand under it; anywhere else it just fluffs up dry
    const dry = NOPROPS && (c.ff === 'bath' || c.ff === 'dust') && BATHIN !== (c.ff === 'bath' ? 'water' : 'dust');
    if (pose === 'fluff' && c.ff && FLUFF[c.ff] && !dry) Object.assign(P, FLUFF[c.ff](c));
    if (pose === 'sleep' && c.zz && SLEEP[c.zz]) Object.assign(P, SLEEP[c.zz](c));
  }
  let o = c.sig && c.sig[pose];
  if (o && o.down && P.mode !== 'cling') o = null; // head-down only makes sense on the trunk
  if (o && NOPROPS) { if (o.mode === 'hang' || o.propOnly) o = o.porch || null; else if (o.prop || o.on) o = { ...o, prop: null, on: null, ...(o.on ? { lift: 0 } : {}) }; } // propOnly: the whole move needs its branch; porch: what it becomes without one
  if (NOPROPS) P.prop = null;
  if (o) Object.assign(P, o);
  if (P.on && P.onFit) P.fit = P.onFit; // onFit: the bird drawn smaller when it stands on its journal perch, so a tall perch fits under it (default: no change)
  if (P.mode === 'hang') Object.assign(P, HANG_RIG(c, P));
  return P;
}

// ───────────────────────── affine helpers (so extras can be placed after all the transforms) ─────────────────────────
const mT = (x, y) => [1, 0, 0, 1, x, y];
const mS = (sx, sy, ox = 0, oy = 0) => [sx, 0, 0, sy, ox - sx * ox, oy - sy * oy];
const mR = (deg, ox = 0, oy = 0) => { const a = deg * D2R, c = Math.cos(a), s = Math.sin(a); return [c, s, -s, c, ox - c * ox + s * oy, oy - s * ox - c * oy]; };
const mMul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
const mAp = (M, x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
const mStr = (M) => `matrix(${M.map((v) => Math.round(v * 1000) / 1000).join(' ')})`;

// ───────────────────────── little extras: motion marks, props, things in bills, call marks ─────────────────────────
const MO = `fill="none" stroke="${INK}" stroke-opacity=".55" stroke-width="1.1" stroke-linecap="round"`;
function arcsAt(cx, cy, r, a0, a1, n = 2, dr = 3.2) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const q = r + i * dr, k = 1 - i * 0.22, m = (a0 + a1) / 2, h = ((a1 - a0) / 2) * k;
    const [x0, y0] = rot(q, 0, m - h), [x1, y1] = rot(q, 0, m + h);
    d += `M${f(cx + x0)} ${f(cy + y0)}A${f(q)} ${f(q)} 0 0 ${h > 0 ? 1 : 0} ${f(cx + x1)} ${f(cy + y1)}`;
  }
  return `<path d="${d}" ${MO}/>`;
}
const star4 = (x, y, r, col) => `<path d="M${f(x)} ${f(y - r)}Q${f(x)} ${f(y)} ${f(x + r)} ${f(y)}Q${f(x)} ${f(y)} ${f(x)} ${f(y + r)}Q${f(x)} ${f(y)} ${f(x - r)} ${f(y)}Q${f(x)} ${f(y)} ${f(x)} ${f(y - r)}Z" fill="${col}" stroke="${shade(col, -0.35)}" stroke-width=".5" stroke-linejoin="round"/>`;

// a warty berry (madrone) of radius r at (x, y): a knobbly outline of tiny bumps, a few darker pits and a highlight
function WARTY(x, y, r, col) {
  const n = 11, pts = [];
  for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, k = i % 2 ? 0.86 : 1.04; pts.push(`${f(x + Math.cos(a) * r * k)} ${f(y + Math.sin(a) * r * k)}`); }
  const pits = [[0.35, 0.25], [-0.3, 0.4], [0.1, -0.45], [0.45, -0.25], [-0.05, 0.05], [-0.45, -0.05]].map(([u, v]) => `<circle cx="${f(x + u * r)}" cy="${f(y + v * r)}" r="${f(r * 0.13)}" fill="${shade(col, -0.3)}"/>`).join('');
  return `<path d="M${pts.join('L')}Z" fill="${col}" stroke="${shade(col, -0.4)}" stroke-width=".7" stroke-linejoin="round"/>${pits}<circle cx="${f(x - r * 0.32)}" cy="${f(y - r * 0.34)}" r="${f(r * 0.27)}" fill="#fff" opacity=".7"/>`;
}
// Things carried in the bill, drawn around (0,0) = the bill tip, in head space.
function heldSVG(kind, k) {
  const [t, col, opt] = String(kind).split(':');
  let s;
  switch (t) {
    case 'seed': s = `<path d="M-3.400 0C-2 -2.600 2 -2.600 3.800 0C2 2.600 -2 2.600 -3.400 0Z" fill="#3a3432" stroke="#1f1a18" stroke-width=".6"/><path d="M-2 -.5L2.600 -.3M-2 .8L2.400 .7" stroke="#e9e2d2" stroke-width=".7" stroke-linecap="round"/>`; break;
    case 'berry': s = opt === 'w' ? WARTY(0, 0, 3.3, col) : `<circle r="3.300" fill="${col}" stroke="${shade(col, -0.4)}" stroke-width=".8"/><circle cx="-1" cy="-1.100" r="1" fill="#fff" opacity=".75"/>`; break; // berry:colour:w a warty berry (madrone) (default smooth)
    case 'worm': s = `<path d="M-1 -1C2 1 -1 3.500 1.500 5.500C3.500 7 1 9.500 3 11.500" fill="none" stroke="#b8566a" stroke-width="3.200" stroke-linecap="round"/><path d="M-1 -1C2 1 -1 3.500 1.500 5.500C3.500 7 1 9.500 3 11.500" fill="none" stroke="#f0a0a8" stroke-width="2" stroke-linecap="round"/>`; break;
    case 'grub': s = `<path d="M-.5 0C1 2.500 4.500 3 6 1.200C7.500 -.6 10 -.4 10.800 1.400" fill="none" stroke="#5f7d2a" stroke-width="3.400" stroke-linecap="round"/><path d="M-.5 0C1 2.500 4.500 3 6 1.200C7.500 -.6 10 -.4 10.800 1.400" fill="none" stroke="#a9c95a" stroke-width="2.200" stroke-linecap="round" stroke-dasharray="1.600 .7"/><circle cx="10.900" cy="1.300" r="1.300" fill="#6f8f30"/>`; break;
    case 'petal': s = `<path d="M-1 0C2 -5 9 -5 11 0C9 5 2 5 -1 0Z" fill="${col}" stroke="${shade(col, -0.4)}" stroke-width=".8" transform="rotate(24)"/><path d="M1 0H8" stroke="${shade(col, 0.4)}" stroke-width=".8" stroke-linecap="round" transform="rotate(24)"/>`; break;
    case 'pansy': s = `<g transform="translate(6.500 1.800) rotate(-10) scale(1.2)" stroke-width=".55">${[[-2.1, -2.9, 2.7, 2.4, '#552c84'], [2.1, -2.9, 2.7, 2.4, '#552c84'], [-3.5, 0.5, 2.5, 2.1, '#7448b0'], [3.5, 0.5, 2.5, 2.1, '#7448b0'], [0, 2.9, 3, 2.5, '#8656c2']].map(([x, y, a, b, c]) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}" stroke="${shade(c, -0.45)}"/>`).join('')}<path d="M0 .6L0 3.600M-.8 .4L-2.200 2.600M.8 .4L2.200 2.600M-1 0L-3.800 .3M1 0L3.800 .3" stroke="#2a1838" stroke-width=".55" stroke-linecap="round"/><circle r="1.100" fill="#f2c62c" stroke="#a8801a"/></g>`; break; // a pansy from the window box: two dark upper petals, two side petals and a broad lower one, dark face lines round a yellow eye
    case 'turkscap': s = `<g transform="rotate(58) scale(1.12)"><path d="M-1 0L2.600 .2" stroke="#5a7a3a" stroke-width="1.200" stroke-linecap="round"/>` + // a red turk's-cap flower held by its stalk, hanging down and out at an angle from the bill (in line with the bill it read as a tongue): the green calyx, the furled petals twisted round each other in a spiral, their tips just parting, the stamen column poking out with its yellow pollen
      `<path d="M4 -2.600C7 -3.600 10.500 -3.400 13 -2.400C14 -1.800 14.600 -1.400 15.200 -2C15.400 -.8 15.200 .8 14.800 1.600C14.200 1.200 13.600 1.400 12.800 2.200C10 3.400 6.500 3.500 4 2.600Z" fill="#d8283a" stroke="#7a1420" stroke-width=".7" stroke-linejoin="round"/>` +
      `<path d="M5 2.400C7.500 .5 9.500 -1.600 12.400 -2.600M7.600 2.900C10 1 11.800 -.6 14.400 -1.300" fill="none" stroke="#a81c2c" stroke-width=".55" stroke-linecap="round"/><path d="M6 -1.900C8 -2.500 10 -2.500 12 -2" fill="none" stroke="#f06a72" stroke-width=".7" stroke-linecap="round" opacity=".7"/>` +
      `<path d="M14.800 0L18.600 -.4" stroke="#e8506a" stroke-width=".8" stroke-linecap="round"/><g fill="#f6d23a" stroke="#a8861a" stroke-width=".3"><circle cx="18.900" cy="-.4" r=".75"/><circle cx="18.100" cy="-1.100" r=".6"/><circle cx="18.200" cy=".4" r=".6"/></g>` +
      `<path d="M2.400 -1.400C3.400 -3 4.800 -3.200 5.400 -2.400C4.800 -1.600 4.800 1.600 5.400 2.300C4.800 3.200 3.400 3 2.400 1.400C2 .5 2 -.5 2.400 -1.400Z" fill="#6e9a44" stroke="#3e5e24" stroke-width=".55"/><path d="M3.600 -2.600L5.800 -3.400M3.600 2.600L5.800 3.300" stroke="#4e7a2e" stroke-width=".6" stroke-linecap="round"/></g>`; break;
    case 'bud': s = `<path d="M0 0C1 3 0 5 -1 7" fill="none" stroke="#6f8a4a" stroke-width="1.300" stroke-linecap="round"/><path d="M0 -1C4 -5 9 -3 9 1C7 5 2 4 0 -1Z" fill="#f6c3cf" stroke="#b8607a" stroke-width=".8"/><path d="M0 -1C2 0 3 2 2.500 3.500C1 3 0 1 0 -1Z" fill="#8fb060" stroke="#4f6e2e" stroke-width=".6"/>`; break;
    case 'acorn': s = `<g transform="translate(1.500 -.5) rotate(-12)"><path d="M-4.200 -3C-4.800 1.500 -2.500 6 0 8.400C2.500 6 4.800 1.500 4.200 -3C1.500 -2.200 -1.500 -2.200 -4.200 -3Z" fill="#a8743a" stroke="#5a3a18" stroke-width=".8" stroke-linejoin="round"/><path d="M-2.400 -1C-2.600 1.500 -1.600 3.600 -.6 4.800" fill="none" stroke="#d6a86a" stroke-width=".9" stroke-linecap="round" opacity=".85"/><path d="M-1 7.100L0 9.600L1 7.100Z" fill="#3a2410"/><path d="M-4.800 -3C-5 -7 5 -7 4.800 -3C2 -1.800 -2 -1.800 -4.800 -3Z" fill="#6e4a2a" stroke="#3a2410" stroke-width=".8" stroke-linejoin="round"/><path d="M-3.400 -4.200h6.800M-2.600 -5.500h5.200" stroke="#3a2410" stroke-width=".55" stroke-dasharray="1 .8"/><path d="M0 -6.400v-1.800" stroke="#5a3a18" stroke-width="1.100" stroke-linecap="round"/></g>`; break; // held crosswise in the bill: the scaly cap up, the brown nut and its dark point down (lengthwise it reads as an orange bill tip)
    case 'straw': s = `<path d="M-9 4C-2 1 6 -2 15 -7" fill="none" stroke="#a87a1c" stroke-width="2.200" stroke-linecap="round"/><path d="M-9 4C-2 1 6 -2 15 -7" fill="none" stroke="#f0c84a" stroke-width="1.200" stroke-linecap="round"/><path d="M15 -7l3 -3M15 -7l4 -.5M13 -6l2 -4" stroke="#c99a2e" stroke-width=".9" stroke-linecap="round"/>`; break;
    case 'fluff': s = `<g stroke="#b9b2a4" stroke-width=".6" stroke-linecap="round"><path d="M0 0L5 -6M0 0L7 -3M0 0L8 1M0 0L6 5M0 0L2 -7"/></g><g fill="#fffdf6" stroke="#b9b2a4" stroke-width=".5"><circle cx="5" cy="-6" r="1.400"/><circle cx="7" cy="-3" r="1.400"/><circle cx="8" cy="1" r="1.400"/><circle cx="6" cy="5" r="1.400"/><circle cx="2" cy="-7" r="1.400"/></g>`; break;
    case 'fish': s = `<path d="M-1 0C2 -3 8 -3.500 11 -.8L14.500 -3.200L13.800 1.600L11 .6C8 3.200 2 3 -1 0Z" fill="#c4d2dc" stroke="#5a6a78" stroke-width=".7" stroke-linejoin="round"/><path d="M1 -.6C4 -2.400 8 -2.400 10.500 -.8" fill="none" stroke="#6f8494" stroke-width="1"/><circle cx="1.600" cy="-.4" r=".7" fill="#1f1a18"/>`; break;
    case 'fly': s = `<ellipse cx="3" cy="0" rx="3.200" ry="2.100" fill="#2f5a5a" stroke="#132a2a" stroke-width=".6"/><circle cx="-.4" cy="0" r="1.600" fill="#b8282a"/><path d="M3 -1.500C5 -5.500 9 -5 8.500 -2.500C7.500 -1 5 -1 3 -1.500ZM3 1.500C5 5.500 9 5 8.500 2.500C7.500 1 5 1 3 1.500Z" fill="#eef4f8" fill-opacity=".85" stroke="#7a8a94" stroke-width=".5"/>`; break;
    case 'snail': s = `<path d="M-1 1.500C-1.500 -3.500 2.500 -6.500 6.500 -5C10.500 -3.500 11 2 7.500 4C4.500 5.500 .5 4.500 -1 1.500Z" fill="#e8c46a" stroke="#7a5426" stroke-width=".8" stroke-linejoin="round"/><path d="M1 1C.8 -2.500 4 -4.200 6.500 -3C9 -1.800 8.600 1.600 6.200 2.200C4.400 2.600 3.400 .8 4.600 -.4" fill="none" stroke="#6a3c1c" stroke-width="1.300" stroke-linecap="round"/><path d="M8.500 -1L10 -2.500" stroke="#fff" stroke-opacity=".6" stroke-width=".8" stroke-linecap="round"/>`; break; // a banded garden snail's shell, the brown spiral band round it
    case 'nutmeg': s = `<g transform="translate(-1 4) rotate(-8) scale(1.3)"><ellipse cx="4.600" cy="0" rx="5" ry="3.400" fill="#7a4a2a" stroke="#3a200e" stroke-width=".7"/><path d="M.8 -1.600C2.400 -.6 2.200 1.200 3.600 2.700M1.300 1.500C2.600 .7 3.600 1.300 4.600 .1M3.800 -3C4.500 -1.700 5.600 -1.500 5.300 .2M2.600 -2.200C3.200 -1 2.800 0 3.400 .6" fill="none" stroke="#d8302a" stroke-width=".8" stroke-linecap="round"/><path d="M5.800 -2.300C7.200 -2.400 8.200 -1.600 8.700 -.6" fill="none" stroke="#b27a52" stroke-width=".7" stroke-linecap="round"/></g>`; break; // a glossy brown wild nutmeg seed, its scarlet lace (the aril) clinging round one end in thin branching threads
    case 'almond': s = `<path d="M-1 0C1 -3.500 7 -4.200 10.500 0C7 4.200 1 3.500 -1 0Z" fill="#c99a62" stroke="#7a5428" stroke-width=".7"/><g fill="#9a6e3a"><circle cx="3" cy="-1" r=".5"/><circle cx="5.500" cy=".8" r=".5"/><circle cx="7.500" cy="-.8" r=".5"/></g>`; break;
    case 'suet': s = `<path d="M-2 -4L6 -5L8 2L1 5L-3 1Z" fill="#f3e6c8" stroke="#a89468" stroke-width=".8" stroke-linejoin="round"/><circle cx="2" cy="-1" r=".8" fill="#6b4526"/><circle cx="5" cy="1" r=".7" fill="#c8553d"/>`; break;
    case 'plume': s = `<path d="M0 0C-1 -5 3 -10 9 -12C10 -6 6 -1 0 0Z" fill="${col}" stroke="${shade(col, -0.4)}" stroke-width=".7" stroke-linejoin="round"/><path d="M-1 1L8 -11" stroke="${shade(col, 0.5)}" stroke-width=".7" stroke-linecap="round"/>`; break;
    case 'gift': s = `<g transform="translate(3 2) scale(.3) translate(-32 -32)" filter="none">${col}</g>`; return s;
    default: return '';
  }
  return `<g transform="scale(${f(k)})">${s}</g>`;
}

function postSVG(type, x, w, y0, y1, uid) {
  const d = pathD(wob([[x, y0 + 2, 1], [x + w * 0.5, y0], [x + w, y0 + 2, 1], [x + w + 0.6, (y0 + y1) / 2], [x + w, y1, 1], [x, y1, 1], [x - 0.6, (y0 + y1) / 2]], 0.5));
  const P = { oak: ['#8a6a4c', '#5e4630'], granary: ['#b08a5e', '#7a5a38'], gate: ['#c9bca4', '#8f8168'], saguaro: ['#7fa46a', '#4f7444'], maple: ['#9a9286', '#5e584e'], fir: ['#8a4e34', '#4e2a1a'], beech: ['#a6a29a', '#6e6a62'] }[type] || ['#a08060', '#6a5038'];
  let s = piece(d, P[0], { shadow: 1, id: uid + 'p' }) + `<clipPath id="${uid}p"><use href="#${uid}ps"/></clipPath><g clip-path="url(#${uid}p)">`;
  const H = y1 - y0;
  if (type === 'saguaro') {
    for (const u of [0.25, 0.52, 0.8]) s += `<path d="M${f(x + w * u)} ${f(y0)}V${f(y1)}" stroke="${P[1]}" stroke-width="1.1" opacity=".7"/>`;
    for (let i = 0; i < 7; i++) { const yy = y0 + 6 + (H - 8) * (i / 7); for (const u of [0.25, 0.8]) s += `<path d="M${f(x + w * u - 1.6)} ${f(yy - 1.2)}l3.200 2.400M${f(x + w * u + 1.6)} ${f(yy - 1.2)}l-3.200 2.400" stroke="#f3ecc8" stroke-width=".7" stroke-linecap="round"/>`; }
    s += `<ellipse cx="${f(x + w * 0.5)}" cy="${f(y0 + H * 0.22)}" rx="${f(w * 0.26)}" ry="${f(w * 0.3)}" fill="#33402c"/>`;
  } else if (type === 'beech') { // smooth silver-grey beech bark with lichen dabs, crosswise lenticels and a few fine fissures, and a nest hole plastered round with mud (the nuthatch's work)
    s += `<path d="M${f(x + w * 0.74)} ${f(y0)}V${f(y1)}" stroke="${P[1]}" stroke-width="${f(w * 0.42)}" opacity=".22"/><path d="M${f(x + w * 0.2)} ${f(y0)}V${f(y1)}" stroke="#c4c0b8" stroke-width="${f(w * 0.18)}" opacity=".45"/>`; // rounded: shaded down the far side, a soft light down the near side
    for (const [u, v, r, c] of [[0.64, 0.32, 2.4, '#8f9a78'], [0.7, 0.35, 1.5, '#b4b88a'], [0.24, 0.6, 2, '#8f9a78'], [0.3, 0.63, 1.3, '#b4b88a'], [0.8, 0.78, 2.6, '#8f9a78'], [0.74, 0.82, 1.4, '#b4b88a'], [0.46, 0.47, 1.3, '#8f9a78']]) s += `<ellipse cx="${f(x + w * u)}" cy="${f(y0 + H * v)}" rx="${f(r * 1.2)}" ry="${f(r)}" fill="${c}" opacity=".34"/>`; // grey-green lichen dabs, each a little cluster with a paler spot
    for (let i = 0; i < 9; i++) { const yy = y0 + H * (0.2 + 0.08 * i), xx = x + w * (0.18 + ((i * 0.37) % 0.6)); s += `<path d="M${f(xx)} ${f(yy)}h${f(2.2 + (i % 3))}" stroke="${P[1]}" stroke-width=".7" stroke-linecap="round" opacity=".5"/>`; } // fine crosswise lenticels
    for (const [u, v, l] of [[0.34, 0.42, 7], [0.66, 0.58, 9], [0.42, 0.76, 6], [0.84, 0.36, 5]]) s += `<path d="M${f(x + w * u)} ${f(y0 + H * v)}q.700 ${f(l * 0.5)} -.200 ${f(l)}" fill="none" stroke="${P[1]}" stroke-width=".8" stroke-linecap="round" opacity=".45"/>`; // a few fine vertical fissures in the smooth bark
    const hx_ = x + w * 0.5, hy_ = y0 + H * 0.1, mr = w * 0.36;
    const lip = [[0, 1.0], [30, 0.86], [62, 1.02], [92, 1.36], [120, 1.2], [150, 1.05], [180, 0.94], [212, 0.84], [244, 0.96], [272, 0.86], [304, 0.98], [334, 0.9]].map(([a, k]) => [hx_ + Math.cos(a * D2R) * mr * k, hy_ + 0.8 + Math.sin(a * D2R) * mr * k * 0.92]);
    s += `<path d="${pathD(lip)}" fill="#a8835a" stroke="#6a4c30" stroke-width=".8" stroke-linejoin="round"/>` + // the mud the nuthatch plastered round the hole: a lumpy, uneven lip, smeared further down below it
      [[-0.2, 0.32, 1.2], [0.18, 0.5, 1], [0.26, -0.22, 0.9], [-0.28, -0.06, 0.8]].map(([u, v, r]) => `<ellipse cx="${f(hx_ + u * w)}" cy="${f(hy_ + v * w * 0.5)}" rx="${f(r * 1.3)}" ry="${f(r)}" fill="#8e6a44" opacity=".6"/>`).join('') + // darker dabs of drying mud
      `<path d="M${f(hx_ - w * 0.13)} ${f(hy_ - w * 0.05)}C${f(hx_ - w * 0.14)} ${f(hy_ - w * 0.24)} ${f(hx_ + w * 0.12)} ${f(hy_ - w * 0.25)} ${f(hx_ + w * 0.13)} ${f(hy_ - w * 0.04)}C${f(hx_ + w * 0.14)} ${f(hy_ + w * 0.12)} ${f(hx_ - w * 0.1)} ${f(hy_ + w * 0.15)} ${f(hx_ - w * 0.13)} ${f(hy_ - w * 0.05)}Z" fill="#2a2018"/>`; // the small, slightly uneven entrance, plastered down to nuthatch size
  } else {
    for (let i = 0; i < 6; i++) { const yy = y0 + 4 + (H - 6) * (i / 6) + J(2), xx = x + w * (0.2 + 0.6 * RND()); s += `<path d="M${f(xx)} ${f(yy)}q${f(J(1.5))} 4 0 ${f(7 + J(2))}" fill="none" stroke="${P[1]}" stroke-width="1" stroke-linecap="round" opacity=".75"/>`; }
    if (type === 'granary') for (let i = 0; i < 8; i++) { const yy = y0 + 7 + (H - 12) * (i / 8), xx = x + w * (i % 2 ? 0.7 : 0.34); s += `<circle cx="${f(xx)}" cy="${f(yy)}" r="2.100" fill="#4a3220"/>` + (i % 3 ? `<circle cx="${f(xx)}" cy="${f(yy)}" r="1.400" fill="#d9a04e"/>` : ''); }
    if (type === 'fir') for (const u of [0.3, 0.68]) s += `<path d="M${f(x + w * u)} ${f(y0)}V${f(y1)}" stroke="${P[1]}" stroke-width="1.600" opacity=".55"/>`;
    if (type === 'maple') for (let i = 0; i < 5; i++) { const yy = y0 + 8 + (H - 12) * (i / 5); s += `<path d="M${f(x + 2)} ${f(yy)}h${f(w * 0.4)}M${f(x + w * 0.55)} ${f(yy + 5)}h${f(w * 0.38)}" stroke="#c9c2b4" stroke-width="1" stroke-linecap="round" opacity=".7"/>`; }
    if (type === 'oak') s += `<path d="M${f(x + w * 0.3)} ${f(y0 + H * 0.2)}h${f(w * 0.42)}v${f(H * 0.2)}h${f(-w * 0.42)}Z" fill="#3a2a1c" stroke="#e3c692" stroke-width=".8" stroke-linejoin="round"/>`;
    if (type === 'gate') s += `<path d="M${f(x)} ${f(y0 + H * 0.55)}h${f(w)}M${f(x)} ${f(y0 + H * 0.6)}h${f(w)}" stroke="#6f7378" stroke-width="1.300"/><circle cx="${f(x + w * 0.5)}" cy="${f(y0 + H * 0.575)}" r="1.300" fill="#4a4a4c"/>`;
  }
  s += '</g>';
  // pale cut top
  s += `<ellipse cx="${f(x + w * 0.5)}" cy="${f(y0 + 1.6)}" rx="${f(w * 0.5)}" ry="2.400" fill="${shade(P[0], 0.45)}" stroke="${P[1]}" stroke-width=".7"/>`;
  return s;
}

// What an upright bird stands on in its journal pose (bird coordinates: feet at (x, y), drawn behind the bird).
// a twig with short flat needles in two ranks along the quadratic curve p0-p1-p2: paired, angled forward toward the tip and curving a little, alternating between
// the two greens cA and cB; n needle pairs, k scales them, and none within 5 of x = skipX (where the bird's toes grip)
function needleTwig(p0, p1, p2, n, k, skipX, cA, cB) {
  const st = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const Q = (t, a, b, c) => (1 - t) * (1 - t) * a + 2 * t * (1 - t) * b + t * t * c;
  const g = st(`M${f(p0[0])} ${f(p0[1])}Q${f(p1[0])} ${f(p1[1])} ${f(p2[0])} ${f(p2[1])}`, '#6b4a30', 1.8 * k + 0.4), nd = ['', ''];
  for (let i = 1; i < n; i++) {
    const t = i / n, X = Q(t, p0[0], p1[0], p2[0]), Y = Q(t, p0[1], p1[1], p2[1]);
    if (skipX != null && Math.abs(X - skipX) < 5) continue;
    const dx = Q(t + 0.01, p0[0], p1[0], p2[0]) - X, dy = Q(t + 0.01, p0[1], p1[1], p2[1]) - Y, L = Math.hypot(dx, dy), tx = dx / L, ty = dy / L, nx = ty, ny = -tx;
    const len = (i % 3 === 1 ? 4.6 : 3.6) * k * (1 - t * 0.25);
    for (const sg of [1, -1]) { // a needle each side, angled forward toward the tip and curving a little
      const ex = X + (tx * 0.55 + nx * sg * 0.84) * len, ey = Y + (ty * 0.55 + ny * sg * 0.84) * len, qx = X + (tx * 0.1 + nx * sg * 0.62) * len, qy = Y + (ty * 0.1 + ny * sg * 0.62) * len;
      nd[(i + (sg > 0 ? 0 : 1)) % 2] += `M${f(X)} ${f(Y)}Q${f(qx)} ${f(qy)} ${f(ex)} ${f(ey)}`;
    }
  }
  return st(nd[0], cA, 1.25 * k) + st(nd[1], cB, 1.25 * k) + g;
}
function perchSVG(type, x, y) {
  const st = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (type === 'cattail') { // a cattail at the ditch: a stiff green stalk rising from below the frame to a long brown velvet seed head gripped at its top in the bird's toes, the thin spent spike above it hidden behind the bird; a second cattail behind, its spike standing up clear, and two long strap leaves
    const head = (hx, top, len, w, a = 0) => `<g transform="rotate(${f(a)} ${f(hx)} ${f(top + len)})"><path d="M${f(hx - w)} ${f(top + w * 0.9)}C${f(hx - w)} ${f(top - w * 0.15)} ${f(hx + w)} ${f(top - w * 0.15)} ${f(hx + w)} ${f(top + w * 0.9)}L${f(hx + w)} ${f(top + len - w * 0.9)}C${f(hx + w)} ${f(top + len + w * 0.15)} ${f(hx - w)} ${f(top + len + w * 0.15)} ${f(hx - w)} ${f(top + len - w * 0.9)}Z" fill="#6e4426" stroke="#3a2412" stroke-width=".9" stroke-linejoin="round"/>` +
      st(`M${f(hx - w * 0.45)} ${f(top + w)}L${f(hx - w * 0.45)} ${f(top + len - w)}`, '#94643e', w * 0.5) + '</g>';
    let s = `<path d="M${f(x - 6)} ${f(GROUND + 34)}C${f(x - 14)} ${f(y + 52)} ${f(x - 26)} ${f(y + 36)} ${f(x - 38)} ${f(y + 26)}C${f(x - 26)} ${f(y + 40)} ${f(x - 14)} ${f(y + 58)} ${f(x - 3)} ${f(GROUND + 34)}Z" fill="#8aa060" stroke="#56683a" stroke-width=".8" stroke-linejoin="round"/>`;
    const bx = x + 28, by = y + 18; // the cattail behind
    s += st(`M${f(bx + 2)} ${f(GROUND + 34)}L${f(bx)} ${f(by - 13)}`, '#7f9a56', 1.6) + st(`M${f(bx)} ${f(by - 15)}L${f(bx - 0.4)} ${f(by - 30)}`, '#b89a5a', 1.5) + head(bx, by - 2, 30, 4.2, 2);
    s += st(`M${f(x + 1.5)} ${f(GROUND + 34)}L${f(x + 0.5)} ${f(y + 52)}`, '#6f8a4a', 2.6) + head(x, y + 1, 54, 6.4);
    s += `<path d="M${f(x + 4)} ${f(GROUND + 34)}C${f(x + 12)} ${f(y + 60)} ${f(x + 20)} ${f(y + 44)} ${f(x + 34)} ${f(y + 34)}C${f(x + 22)} ${f(y + 48)} ${f(x + 14)} ${f(y + 62)} ${f(x + 7)} ${f(GROUND + 34)}Z" fill="#9ab06e" stroke="#56683a" stroke-width=".8" stroke-linejoin="round"/>`;
    return s;
  }
  if (type === 'thistle') { // a thistle head under the feet: a spiny green bulb crowned with a purple tuft, on a leafy stem
    const k = 1.35, y0 = y; y = 0; const x0 = x; x = 0;
    let s = st(`M${f(x + 1)} ${f(y + 10)}Q${f(x - 2)} ${f(y + 22)} ${f(x + 2)} ${f(y + 40)}`, '#5f7a3a', 2.6);
    s += `<path d="M${f(x)} ${f(y + 22)}c-6 -4 -12 -2 -16 2c3 -1 5 1 8 0c-2 2 -1 3 1 3c2 -1 4 -3 7 -5Z" fill="#7ea050" stroke="#4f6e2e" stroke-width=".7" stroke-linejoin="round"/>`;
    s += st([-8, -5, -2, 1, 4, 7, 9].map((dx) => `M${f(x + dx * 0.55)} ${f(y + 2.5)}l${f(dx * 0.35)} -4.5`).join(''), '#b56ac0', 1.7);
    s += `<path d="M${f(x - 6.5)} ${f(y + 2)}C${f(x - 7)} ${f(y + 9)} ${f(x - 3)} ${f(y + 12)} ${f(x + 1)} ${f(y + 12)}C${f(x + 5)} ${f(y + 12)} ${f(x + 8)} ${f(y + 9)} ${f(x + 7.5)} ${f(y + 2)}Z" fill="#8fa860" stroke="#4f6e2e" stroke-width=".9"/>`;
    s += st(`M${f(x - 5)} ${f(y + 5)}l4 4M${f(x - 1)} ${f(y + 4)}l4 4M${f(x + 3)} ${f(y + 4)}l3 3M${f(x - 4)} ${f(y + 9)}l3 -3M${f(x)} ${f(y + 9)}l4 -4`, '#4f6e2e', 0.6);
    return `<g transform="translate(${f(x0)} ${f(y0)}) scale(${k})">${s}</g>`;
  }
  if (type === 'fir') { // a conifer twig: the bark-brown branch, rows of short needles, a small cone hanging below
    let s = st(`M${f(x - 44)} ${f(y + 4)}Q${f(x)} ${f(y - 1)} ${f(x + 46)} ${f(y + 2)}`, '#6b4a30', 2.6);
    for (let i = 0; i < 13; i++) { const xx = x - 40 + i * 7, yy = y + 4 - 5 * Math.sin(((xx - x + 44) / 90) * Math.PI) * 0.6; if (Math.abs(xx - x) < 6) continue; s += st(`M${f(xx)} ${f(yy)}l-3 ${i % 2 ? 6 : -5}M${f(xx + 2)} ${f(yy)}l2 ${i % 2 ? 6.5 : -5.5}M${f(xx + 4)} ${f(yy)}l4 ${i % 2 ? -4.5 : 5}`, '#3f7a4a', 1.6); }
    s += st(`M${f(x + 24)} ${f(y + 1)}v4`, '#6b4a30', 1.2) + `<path d="M${f(x + 20.5)} ${f(y + 5)}C${f(x + 20)} ${f(y + 12)} ${f(x + 28)} ${f(y + 12)} ${f(x + 27.5)} ${f(y + 5)}Z" fill="#9a6a3e" stroke="#5e3e22" stroke-width=".8"/>` + st(`M${f(x + 21)} ${f(y + 7.5)}h6M${f(x + 22)} ${f(y + 10)}h4`, '#5e3e22', 0.6);
    return s;
  }
  if (type === 'hemlock') { // a western hemlock twig: a thin brown branch with short flat needles in two ranks (paired, angled forward, slightly curved, in two greens), two side shoots, and a small oval cone with open scales hanging from the tip of one
    const twig = (p0, p1, p2, n, k, skip) => needleTwig(p0, p1, p2, n, k, skip ? x : null, '#46784a', '#6c9a54');
    let s = twig([x + 24, y + 1.6], [x + 30, y + 3], [x + 35, y + 9], 6, 0.8) + twig([x - 44, y + 4], [x, y - 1], [x + 46, y + 2], 26, 1, 1) + twig([x - 20, y + 2.6], [x - 28, y - 5], [x - 34, y - 9], 6, 0.8);
    const cx2 = x + 35.6, cy2 = y + 14;
    s += `<path d="M${f(cx2)} ${f(cy2 - 5)}C${f(cx2 + 3.6)} ${f(cy2 - 4.6)} ${f(cx2 + 3.8)} ${f(cy2 + 3)} ${f(cx2)} ${f(cy2 + 5)}C${f(cx2 - 3.8)} ${f(cy2 + 3)} ${f(cx2 - 3.6)} ${f(cy2 - 4.6)} ${f(cx2)} ${f(cy2 - 5)}Z" fill="#9a6c40" stroke="#5a3a20" stroke-width=".8"/>` +
      [[-1.5, -2.2], [1.5, -2.2], [-2.2, 0.6], [0, 0.4], [2.2, 0.6], [-1.2, 3], [1.2, 3]].map(([dx, dy]) => `<path d="M${f(cx2 + dx - 1.3)} ${f(cy2 + dy - 0.6)}Q${f(cx2 + dx)} ${f(cy2 + dy + 1.6)} ${f(cx2 + dx + 1.3)} ${f(cy2 + dy - 0.6)}" fill="#b88a58" stroke="#5a3a20" stroke-width=".55" stroke-linejoin="round"/>`).join(''); // the open scales, their rounded edges lifted
    return s;
  }
  if (type === 'creosote') { // the top of a creosote bush the bird sings from: slender grey stems fanning up from below the frame, one ending under its toes, tufts of tiny olive leaves at the joints, fuzzy white seed balls and two small yellow flowers
    const stems = [[x + 2, GROUND + 30, x - 3, y + 20, x, y + 1], [x - 3, GROUND + 30, x - 14, y + 26, x - 31, y + 8], [x + 5, GROUND + 30, x + 18, y + 24, x + 33, y + 12], [x - 1, y + 34, x + 6, y + 20, x + 16, y + 3], [x - 2, y + 40, x - 12, y + 24, x - 16, y + 10]];
    let s = '', leaves = '', tips = '';
    stems.forEach(([x0, y0, x1, y1, x2, y2], k) => {
      s += st(`M${f(x0)} ${f(y0)}Q${f(x1)} ${f(y1)} ${f(x2)} ${f(y2)}`, '#5e564c', 2.4 - k * 0.25) + st(`M${f(x0)} ${f(y0)}Q${f(x1)} ${f(y1)} ${f(x2)} ${f(y2)}`, '#a0978a', 0.7);
      [0.36, 0.46, 0.55, 0.64, 0.72, 0.8, 0.88, 0.96].forEach((t, ti) => {
        const X = (1 - t) * (1 - t) * x0 + 2 * t * (1 - t) * x1 + t * t * x2, Y = (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * y1 + t * t * y2;
        if (Math.abs(X - x) < 7 && Math.abs(Y - y) < 7) return;
        for (const [a, l] of [[-60, 3.2], [-15, 2.6], [40, 3]]) { const r = (a + (k % 2 ? 12 : -8) + (ti % 2 ? 16 : 0)) * D2R, ex = X + Math.sin(r) * l, ey = Y - Math.cos(r) * l; leaves += `<path d="M${f(X)} ${f(Y)}Q${f((X + ex) / 2 + Math.cos(r) * 1.3)} ${f((Y + ey) / 2 + Math.sin(r) * 1.3)} ${f(ex)} ${f(ey)}Q${f((X + ex) / 2 - Math.cos(r) * 1.3)} ${f((Y + ey) / 2 - Math.sin(r) * 1.3)} ${f(X)} ${f(Y)}Z" fill="${(k + a) % 2 ? '#76843a' : '#8e9c48'}" stroke="#4a5422" stroke-width=".45"/>`; }
      });
    });
    const fuzz = (cx, cy) => `<circle cx="${f(cx)}" cy="${f(cy)}" r="3.300" fill="none" stroke="#ddd6c8" stroke-width=".9" stroke-dasharray=".5 .7"/><circle cx="${f(cx)}" cy="${f(cy)}" r="2.800" fill="#f6f2e6" stroke="#c4bcac" stroke-width=".5"/><path d="M${f(cx + 2.2)} ${f(cy - 1)}A2.400 2.400 0 0 1 ${f(cx - 1)} ${f(cy + 2.3)}A2.800 2.800 0 0 0 ${f(cx + 2.2)} ${f(cy - 1)}Z" fill="#d8d2c6"/>`; // a plain fuzzy white seed ball, shaded pale grey underneath
    const flower = (cx, cy) => [0, 72, 144, 216, 288].map((a) => { const px = cx + Math.cos(a * D2R) * 1.8, py = cy + Math.sin(a * D2R) * 1.8; return `<ellipse cx="${f(px)}" cy="${f(py)}" rx="1.600" ry="1" transform="rotate(${a} ${f(px)} ${f(py)})" fill="#f4cf32" stroke="#b08a14" stroke-width=".4"/>`; }).join('') + `<circle cx="${f(cx)}" cy="${f(cy)}" r=".8" fill="#c89a1c"/>`;
    s += st(`M${f(x - 8)} ${f(y + 2.6)}Q${f(x - 1)} ${f(y + 0.4)} ${f(x + 8)} ${f(y + 1.8)}`, '#5e564c', 1.9) + st(`M${f(x - 7)} ${f(y + 2.2)}Q${f(x - 1)} ${f(y + 0.2)} ${f(x + 7)} ${f(y + 1.4)}`, '#a0978a', 0.6); // the forked tip it grips, crosswise under both feet
    tips += fuzz(x - 32, y + 6) + fuzz(x + 34, y + 10) + fuzz(x + 17, y + 1) + flower(x - 17, y + 8) + flower(x + 26, y + 20);
    return s + leaves + tips;
  }
  if (type === 'thorn') { // a bare mesquite twig with paired pale thorns
    let s = st(`M${f(x - 42)} ${f(y + 3)}Q${f(x)} ${f(y - 2)} ${f(x + 40)} ${f(y + 4)}`, '#6a4a32', 2.6);
    for (let i = 0; i < 8; i++) { const xx = x - 38 + i * 11; if (Math.abs(xx - x) < 7) continue; s += st(`M${f(xx)} ${f(y + 1.5)}l3 ${i % 2 ? 4.5 : -4.5}M${f(xx + 1)} ${f(y + 1.5)}l-2.5 ${i % 2 ? -4 : 4}`, '#e8dcc0', 1.1); }
    return s;
  }
  if (type === 'saltbush') { // a low saltbush the bird stands on top of: a bumpy dome of small silvery blue-grey leaves sitting on the ground, a few pinkish winged fruits
    let s = '';
    const bumps = [], gy = GROUND + 1, H = gy - y + 2;
    for (let i = 0; i <= 12; i++) { const a = Math.PI * (1 - i / 12), r = (i % 2 ? 1.06 : 0.97); bumps.push([x + Math.cos(a) * 27 * r, gy - Math.sin(a) * H * Math.min(1, r)]); }
    s += `<path d="${pathD([...bumps, [x + 26, gy, 1], [x - 26, gy, 1]])}" fill="#a3b4a9" stroke="#6e8274" stroke-width=".9" stroke-linejoin="round"/>`;
    for (let i = 0; i < 30; i++) { const u = (i * 0.618) % 1, v = ((i * 0.381) % 1), a = Math.PI * (0.06 + 0.88 * u), r = 0.3 + 0.66 * v, lx = x + Math.cos(a) * 24 * r, ly = gy - 1 - Math.sin(a) * (H - 3) * r; s += `<path d="M0 0C-1.600 -1.800 -1.400 -4 0 -5C1.400 -4 1.600 -1.800 0 0Z" transform="translate(${f(lx)} ${f(ly)}) rotate(${f((a / D2R - 90) * -0.8 + (i % 3 - 1) * 20)})" fill="${i % 2 ? '#c6d3ca' : '#b4c4ba'}" stroke="#7a8e80" stroke-width=".45"/>`; }
    for (const [dx, dy] of [[-12, 4], [10, 5], [-2, 1.5]]) s += `<path d="M0 -2.400L2.200 0L0 2.400L-2.200 0Z" transform="translate(${f(x + dx)} ${f(y + dy)})" fill="#e8a0a8" stroke="#a85a68" stroke-width=".5"/>`;
    return s;
  }
  // a plain gum branch, pale bark, a couple of narrow leaves
  return st(`M${f(x - 48)} ${f(y + 5)}Q${f(x)} ${f(y - 1)} ${f(x + 46)} ${f(y + 3)}`, '#8a7660', 3.4) + st(`M${f(x - 48)} ${f(y + 4.3)}Q${f(x)} ${f(y - 1.7)} ${f(x + 46)} ${f(y + 2.3)}`, '#c9b89a', 1) +
    `<path d="M${f(x - 30)} ${f(y + 3)}q-8 6 -16 14q10 -4 16 -14Z" fill="#8fa27a" stroke="#56684a" stroke-width=".7"/><path d="M${f(x + 30)} ${f(y + 2)}q6 7 8 17q-8 -7 -8 -17Z" fill="#8fa27a" stroke="#56684a" stroke-width=".7"/>`;
}

// The thing a hanging bird hangs from, in box coordinates (y = wire height).
function wireSVG(type, y, gx) {
  if (type === 'wire') return `<path d="M4 ${f(y - 2)}Q60 ${f(y + 3.5)} 116 ${f(y - 2)}" fill="none" stroke="#5a5450" stroke-width="2" stroke-linecap="round"/><path d="M4 ${f(y - 2)}Q60 ${f(y + 3.5)} 116 ${f(y - 2)}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".6" transform="translate(0 -.5)"/>`;
  if (type === 'line') { // washing line with a peg
    const px = gx > 60 ? 14 : 106;
    return `<path d="M4 ${f(y - 2)}Q60 ${f(y + 3)} 116 ${f(y - 2)}" fill="none" stroke="#8f8672" stroke-width="2.400" stroke-linecap="round"/><path d="M4 ${f(y - 2)}Q60 ${f(y + 3)} 116 ${f(y - 2)}" fill="none" stroke="#f3ecdc" stroke-width="1.200" stroke-linecap="round"/>` +
      `<g transform="translate(${f(px)} ${f(y - 6)}) rotate(6)"><path d="M-3 0H-.3V15L-2 16Z" fill="#e3c692" stroke="#8a6a3a" stroke-width=".7" stroke-linejoin="round"/><path d="M.3 0H3L2 16L.3 15Z" fill="#d6b67e" stroke="#8a6a3a" stroke-width=".7" stroke-linejoin="round"/><path d="M-3.600 6H3.600" stroke="#7a8088" stroke-width="1.300"/></g>`;
  }
  if (type === 'fir') {
    let s = `<path d="M6 ${f(y - 5)}Q60 ${f(y + 3)} 114 ${f(y - 1)}" fill="none" stroke="#6b4a30" stroke-width="2.600" stroke-linecap="round"/>`;
    for (let i = 0; i < 12; i++) { const x = 10 + i * 9, yy = y - 4.3 + 6.4 * Math.sin((x - 6) / 108 * 2.2); if (Math.abs(x - gx) < 9) continue; s += `<path d="M${x} ${f(yy)}l-3 ${i % 2 ? 7 : -6}M${x + 3} ${f(yy)}l2 ${i % 2 ? 7.500 : -6.500}M${x + 5} ${f(yy)}l4 ${i % 2 ? -5.500 : 6}" fill="none" stroke="#3f7a4a" stroke-width="1.700" stroke-linecap="round"/>`; }
    return s;
  }
  if (type === 'spruce') { // a conifer twig for a coal tit to hang under: soft short needles in pairs, a little blue-green, angled forward along the twig, one side shoot and a small cone hanging off the end
    const cA = '#3f6e5e', cB = '#6a9a86';
    let s = needleTwig([30, y - 2.6], [24, y - 9], [14, y - 13], 6, 0.8, null, cA, cB) + needleTwig([6, y - 5], [60, y + 3], [114, y - 1], 26, 1, gx, cA, cB);
    const cx2 = 100, cy2 = y + 7;
    s += `<path d="M${f(cx2)} ${f(cy2 - 7)}v2" stroke="#6b4a30" stroke-width="1.1" stroke-linecap="round"/><path d="M${f(cx2)} ${f(cy2 - 5)}C${f(cx2 + 3.4)} ${f(cy2 - 4.6)} ${f(cx2 + 3.6)} ${f(cy2 + 3)} ${f(cx2)} ${f(cy2 + 5.6)}C${f(cx2 - 3.6)} ${f(cy2 + 3)} ${f(cx2 - 3.4)} ${f(cy2 - 4.6)} ${f(cx2)} ${f(cy2 - 5)}Z" fill="#9a6c40" stroke="#5a3a20" stroke-width=".8"/>` +
      [[-1.4, -2.2], [1.4, -2.2], [-2, 0.6], [0, 0.4], [2, 0.6], [-1.1, 3], [1.1, 3]].map(([dx, dy]) => `<path d="M${f(cx2 + dx - 1.2)} ${f(cy2 + dy - 0.6)}Q${f(cx2 + dx)} ${f(cy2 + dy + 1.5)} ${f(cx2 + dx + 1.2)} ${f(cy2 + dy - 0.6)}" fill="#b88a58" stroke="#5a3a20" stroke-width=".55" stroke-linejoin="round"/>`).join('');
    return s;
  }
  if (type === 'thorn') { // a bare mesquite twig studded with paired pale thorns
    let s = `<path d="M6 ${f(y - 3)}Q60 ${f(y + 4)} 114 ${f(y - 4)}" fill="none" stroke="#6a4a32" stroke-width="2.600" stroke-linecap="round"/>`;
    for (let i = 0; i < 9; i++) { const x = 12 + i * 12, yy = y - 3 + 7 * Math.sin((x - 6) / 108 * Math.PI) * 0.9 - (x > 60 ? (x - 60) / 54 : 0); if (Math.abs(x - gx) < 8) continue; s += `<path d="M${x} ${f(yy)}l3 ${i % 2 ? 5 : -5}M${x + 1} ${f(yy)}l-2.500 ${i % 2 ? -4.500 : 4.500}" stroke="#e8dcc0" stroke-width="1.100" stroke-linecap="round"/>`; }
    return s + `<path d="M96 ${f(y - 3)}q6 -5 12 -5" fill="none" stroke="#6a4a32" stroke-width="1.600" stroke-linecap="round"/><ellipse cx="109" cy="${f(y - 9)}" rx="3.500" ry="1.800" transform="rotate(-30 109 ${f(y - 9)})" fill="#8fa860" stroke="#4f6e2e" stroke-width=".7"/>`;
  }
  // thistle stem with a seed head
  return `<path d="M10 ${f(y + 6)}Q60 ${f(y - 4)} 98 ${f(y - 1)}" fill="none" stroke="#6f8a4a" stroke-width="2.400" stroke-linecap="round"/><path d="M30 ${f(y + 1)}l-5 -6M48 ${f(y - 1.5)}l3 6M72 ${f(y - 2)}l-3 -6" stroke="#6f8a4a" stroke-width="1.200" stroke-linecap="round"/>` +
    `<path d="M96 ${f(y - 6)}C104 ${f(y - 8)} 109 ${f(y - 4)} 109 ${f(y - 1)}C109 ${f(y + 3)} 103 ${f(y + 5)} 96 ${f(y + 4)}Z" fill="#8fa860" stroke="#4f6e2e" stroke-width=".9"/><path d="M108 ${f(y - 5)}l8 -5M109 ${f(y - 2)}l9 -1M109 ${f(y + 1)}l8 3M107 ${f(y + 4)}l6 6M106 ${f(y - 7)}l5 -7" stroke="#b56ac0" stroke-width="1.600" stroke-linecap="round"/>`;
}

// Call marks for the sing pose, in box coordinates. (x, y) is where the sound leaves the bill, sx = facing (+1/-1).
const GLYPH = {
  H: 'M0 0V7M0 3.500H4M4 0V7', A: 'M0 7L2.500 0L5 7M1 4.700H4', '?': 'M0 1.800C0 -.8 4.500 -.8 4.500 1.800C4.500 3.600 2.200 3.400 2.200 5.400M2.200 7.600v.2', '!': 'M0 0V5M0 7.400v.2',
  2: 'M0 1.600C.4 -.6 4.400 -.6 4.400 1.800C4.400 3.800 1 5 0 7H4.600', 8: 'M2.300 3.400C-.3 3 -.3 -.2 2.300 0C4.900 -.2 4.900 3 2.300 3.400C-.6 3.800 -.6 7.400 2.300 7.200C5.200 7.400 5.200 3.800 2.300 3.400Z',
};
const glyph = (ch, x, y, s, col, r = 0) => `<path transform="translate(${f(x)} ${f(y)}) scale(${s}) rotate(${r})" d="${GLYPH[ch]}" fill="none" stroke="${col}" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round"/>`;
function callSVG(type, x, y, sx, ink) {
  const A = ink || '#4a3a55', B = ink || '#c8553d', X = (d) => Math.max(8, Math.min(110, x + sx * d));
  switch (type) {
    case 'ramble': return NOTE(X(0), y + 2, 0.8, A) + NOTE(X(8), y - 6, 0.7, B) + NOTE(X(15), y + 1, 0.65, A) + NOTE(X(22), y - 9, 0.6, B) + `<path d="M${f(X(-2))} ${f(y + 9)}q${3 * sx} -4 ${6 * sx} 0t${6 * sx} 0t${6 * sx} 0t${6 * sx} 0" ${MO}/>`;
    case 'aria': return NOTE(X(0), y, 1.1, A) + NOTE(X(10), y - 12, 0.9, B) + NOTE(X(19), y - 3, 0.75, A) + star4(X(4), y - 16, 3, '#f6cf3a') + star4(X(22), y - 17, 2.2, '#f6cf3a');
    case 'coo': return `<g fill="none" stroke="${A}" stroke-linecap="round" stroke-width="1.600"><path d="M${f(X(-2))} ${f(y - 3)}q${4 * sx} 4 0 8" opacity=".9"/><path d="M${f(X(3))} ${f(y - 6)}q${6 * sx} 7 0 14" opacity=".65"/><path d="M${f(X(8))} ${f(y - 9)}q${8 * sx} 10 0 20" opacity=".4"/></g>`;
    case 'ha': { const x0 = sx > 0 ? X(-4) : X(16); return glyph('H', x0, y - 6, 1, B, -10) + glyph('A', x0 + 6.5, y - 7.5, 1, B, -10) + glyph('H', x0 + 5, y - 17, 0.8, A, -6) + glyph('A', x0 + 10.5, y - 18, 0.8, A, -6) + glyph('!', x0 + 15, y - 6.5, 1, B, 4); }
    case 'buzz': return `<g fill="none" stroke="${A}" stroke-width="1.300" stroke-linecap="round" stroke-linejoin="round"><path d="M${f(X(-1))} ${f(y - 2)}l${3 * sx} -3l${3 * sx} 3l${3 * sx} -3l${3 * sx} 3l${3 * sx} -3"/><path d="M${f(X(1))} ${f(y + 5)}l${2.5 * sx} -2.500l${2.5 * sx} 2.500l${2.5 * sx} -2.500l${2.5 * sx} 2.500" stroke="${B}"/></g>`;
    case 'shout': return `<g fill="none" stroke="${B}" stroke-width="1.700" stroke-linecap="round"><path d="M${f(X(0))} ${f(y - 4)}l${7 * sx} -6M${f(X(2))} ${f(y + 1)}l${9 * sx} -1M${f(X(0))} ${f(y + 6)}l${7 * sx} 5"/></g>` + glyph('!', X(sx > 0 ? 15 : 18), y - 13, 1.15, A, sx * 12);
    case 'bells': return NOTE(X(0), y, 0.9, A) + star4(X(9), y - 10, 3.4, '#f6cf3a') + star4(X(15), y + 1, 2.4, '#f6cf3a') + star4(X(3), y - 14, 2, '#fffaf0') + NOTE(X(18), y - 12, 0.65, B);
    case 'ask': return NOTE(X(0), y + 1, 0.9, A) + glyph('?', X(sx > 0 ? 8 : 13), y - 15, 1.3, B, sx * 8);
    case 'yank': { // two flat nasal honks in a row, "yank-yank"
      const honk = (dx, dy, col) => `<path d="M${f(X(dx))} ${f(y + dy)}h${6 * sx}" stroke="${col}" stroke-width="3.200" stroke-linecap="round"/><path d="M${f(X(dx + 8.5))} ${f(y + dy - 3.5)}l${2 * sx} -1.5M${f(X(dx + 9))} ${f(y + dy)}h${2.5 * sx}M${f(X(dx + 8.5))} ${f(y + dy + 3.5)}l${2 * sx} 1.5" stroke="${col}" stroke-width="1.200" stroke-linecap="round"/>`;
      return `<g fill="none">${honk(2, -7, B)}${honk(7, -16, A)}</g>`;
    }
    case 'ank': { // a tinny nasal "ank": three short, high toots rising from the bill
      const toot = (dx, dy, w, col) => `<path d="M${f(X(dx))} ${f(y + dy)}h${w * sx}" stroke="${col}" stroke-width="2.600" stroke-linecap="round"/>`;
      return `<g fill="none">${toot(2, -3, 3.5, B)}${toot(5, -10, 3.5, A)}${toot(8, -17, 3.5, B)}</g>`;
    }
    case 'mimic': { // a starling's medley: a note, a click, and a borrowed car alarm (a little ringing bell)
      const bx = X(sx > 0 ? 16 : 20), by = y - 12;
      return NOTE(X(0), y + 2, 0.8, A) + `<path d="M${f(X(7))} ${f(y - 2)}l${2 * sx} -3l${2 * sx} 3l${2 * sx} -3" fill="none" stroke="${B}" stroke-width="1.300" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<g transform="translate(${f(bx)} ${f(by)}) rotate(${sx * 14})"><path d="M-4 3C-4 -1 -3 -4 0 -4C3 -4 4 -1 4 3L5 4.500H-5Z" fill="#f2c62a" stroke="${A}" stroke-width="1" stroke-linejoin="round"/><circle cy="5.600" r="1.200" fill="${A}"/></g>` +
        `<path d="M${f(bx - 8)} ${f(by - 3)}l-2 -2M${f(bx - 8.5)} ${f(by + 2)}h-2.500M${f(bx + 7)} ${f(by - 3)}l2 -2M${f(bx + 7.5)} ${f(by + 2)}h2.500" ${MO}/>`;
    }
    case 'gurgle': // the oropendola's liquid song: a rising gurgle of notes poured up and out over the bowing bird
      return `<path d="M${f(X(-1))} ${f(y - 2)}q${3 * sx} -5 ${6 * sx} -2t${6 * sx} -3t${6 * sx} -3" ${MO} stroke-width="1.500"/>` + NOTE(X(6), y - 12, 0.8, A) + NOTE(X(15), y - 20, 0.95, B);
    case 'churr': // the red-bellied's rolling "kwirr": a looping, rolling line
      return `<path d="M${f(X(-1))} ${f(y)}c${2 * sx} -5 ${6 * sx} -5 ${5 * sx} -1c${-1 * sx} 3 ${-4 * sx} 2 ${-2 * sx} -1c${2 * sx} -4 ${7 * sx} -4 ${6 * sx} 0c${-1 * sx} 3 ${-4 * sx} 2 ${-2 * sx} -1c${2 * sx} -4 ${7 * sx} -4 ${6 * sx} 0" fill="none" stroke="${B}" stroke-width="1.500" stroke-linecap="round"/>` + NOTE(X(12), y - 11, 0.7, A);
    case 'twice': // the indigo bunting sings every phrase twice: notes in matched pairs
      return NOTE(X(0), y + 1, 0.75, A) + NOTE(X(5), y - 1, 0.75, A) + NOTE(X(12), y - 10, 0.7, B) + NOTE(X(17), y - 12, 0.7, B);
    case 'wicka': { // the flicker's "wicka-wicka-wicka": a row of short rising strokes and a ringing shout
      let d = '';
      for (let i = 0; i < 4; i++) d += `M${f(X(i * 5))} ${f(y + 2 - i * 3)}q${2 * sx} -4 ${4 * sx} 0`;
      return `<path d="${d}" fill="none" stroke="${B}" stroke-width="1.600" stroke-linecap="round"/>` + glyph('!', X(sx > 0 ? 21 : 24), y - 16, 1.05, A, sx * 10);
    }
    case 'thrice': // the song thrush sings each phrase over two to four times: notes in threes
      return NOTE(X(0), y + 2, 0.62, A) + NOTE(X(4.5), y + 0.5, 0.62, A) + NOTE(X(9), y - 1, 0.62, A) + NOTE(X(9), y - 13, 0.62, B) + NOTE(X(13.5), y - 14.5, 0.62, B) + NOTE(X(18), y - 16, 0.62, B);
    case 'cheep': { // a sparrow's chirping: short, bright chips tossed out one after another
      let d = '';
      for (const [dx, dy] of [[0, 1], [6, -6], [12, 0], [16, -12]]) d += `M${f(X(dx))} ${f(y + dy)}l${2 * sx} -2.500l${2 * sx} 2.500`;
      return `<path d="${d}" fill="none" stroke="${B}" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round"/>` + NOTE(X(sx > 0 ? 20 : 22), y - 4, 0.62, A);
    }
    case 'squeak': return `<g fill="none" stroke="${A}" stroke-width="1.400" stroke-linecap="round"><path d="M${f(X(0))} ${f(y - 5)}l${4 * sx} -4M${f(X(2))} ${f(y)}h${5.5 * sx}M${f(X(0))} ${f(y + 5)}l${4 * sx} 4"/></g>` + NOTE(X(11), y - 9, 0.7, B);
    case 'kettle': { const x0 = sx > 0 ? 0 : 6; return NOTE(X(x0), y + 3, 0.72, A) + NOTE(X(x0 + 8), y - 4, 0.88, B) + NOTE(X(x0 + 16), y - 12, 1.05, A) + `<path d="M${f(X(x0 - 3))} ${f(y + 10)}l${4 * sx} -3l${4 * sx} 2l${4 * sx} -3l${4 * sx} 2l${4 * sx} -3" ${MO}/>` + glyph('!', X(x0 + 23), y - 6, 1.1, B, sx * 10); }
    case 'whistle': return `<path d="M${f(X(-1))} ${f(y + 2)}q${4 * sx} -5 ${8 * sx} 0t${8 * sx} 0t${8 * sx} 0" fill="none" stroke="${A}" stroke-width="1.500" stroke-linecap="round"/>` + NOTE(X(8), y - 9, 0.85, B);
    default: return NOTE(X(0), y, 1, A) + NOTE(X(9), y - 11, 0.8, B);
  }
}

// ───────────────────────── flight archetypes ─────────────────────────
// How a bird crosses the sky is as much a field mark as its colours, so `fl` in SIG picks one of these:
//   bound    finches & sparrows: wings shut mid-bounce, a dotted bouncing path behind
//   flutter  tits, chickadees, wrens: short round wings whirring above the back
//   down     doves, parrots, heavy birds: mid-stroke, the far wing raised over the back and the near one swept up and back
//   up       jays, magpies, showy wings: both wings raised and spread so the wing pattern is the picture
//   glide    long-winged birds: wings swept back flat, one toward us, one away
//   swoop    woodpeckers: wings half shut on the dip of an undulating path
// Wings are [rootX, rootY (body radii), angle (deg in the body frame, 0 = toward the head, 90 = down), span k, chord k].
const FLIGHT = {
  bound: { tilt: 22, tailFan: 1.25, cap: 1.12, fx: 'bounce', far: null, near: null },
  flutter: { tilt: 18, tailFan: 1.5, fx: 'whirr', near: [0.1, -0.3, -124, 0.66, 0.95], far: [0.3, -0.42, -66, 0.62, 0.9], round: 1 },
  down: { tilt: 8, tailFan: 1.75, near: [0.14, -0.28, -148, 1, 1.02], far: [0.34, -0.46, -78, 0.88, 0.95] }, // mid-stroke: far wing raised over the back, near wing swept up and back
  up: { tilt: 13, tailFan: 1.8, near: [0.02, -0.3, -128, 1.04, 1.05], far: [0.3, -0.42, -62, 0.94, 0.98] },
  glide: { tilt: 3, tailFan: 1.3, near: [0.22, -0.05, 140, 1.08, 0.86], far: [0.2, -0.42, -146, 0.98, 0.8] },
  swoop: { tilt: 26, tailFan: 1, cap: 1.08, fx: 'dip', near: [0.2, -0.05, 152, 0.78, 0.95], far: [0.16, -0.42, -160, 0.66, 0.85], head: -8 },
};
const WING_PG = [[-0.04, -0.32], [0.3, -0.46], [0.7, -0.36], [1.05, 0.0, 1], [0.9, 0.06], [0.95, 0.15, 1], [0.8, 0.18], [0.85, 0.29, 1], [0.69, 0.3], [0.73, 0.43, 1], [0.57, 0.42], [0.44, 0.48], [0.3, 0.6], [0.14, 0.7], [-0.04, 0.5]];
const WING_PT = [[-0.04, -0.3], [0.3, -0.44], [0.72, -0.34], [1.05, 0, 1], [0.84, 0.1], [0.7, 0.24, 1], [0.56, 0.4], [0.44, 0.38, 1], [0.3, 0.6], [0.14, 0.7], [-0.04, 0.5]];

// ───────────────────────── assemble one bird ─────────────────────────
const WING_FLY = [[-0.04, -0.34], [0.3, -0.5], [0.68, -0.42], [0.92, -0.24], [1.03, 0.02, 1], [0.95, 0.2], [0.88, 0.14, 1], [0.8, 0.4], [0.72, 0.33, 1], [0.62, 0.58], [0.53, 0.5, 1], [0.42, 0.72], [0.32, 0.64, 1], [0.18, 0.8], [-0.04, 0.5]];
const WING_HUM = [[0, -0.2], [0.45, -0.34], [0.86, -0.2], [1.02, 0.04, 1], [0.6, 0.3], [0.2, 0.34], [0, 0.22]];
const hhOf = (a, b, t) => Math.hypot(a * Math.sin(t * D2R), b * Math.cos(t * D2R));

// A tiny Santa hat in head space (unit = head radius, +x toward the bill, -y up): set back on the crown at a jaunty
// angle, its red tip flopping down behind the head, a white fur band and pompom. lift: sits a little higher on a crest.
// a tiny Santa hat in head space (unit R, +x toward the bill, -y up), drawn in its own hat space and set on the crown.
// One plain shape, like a chocolate kiss bent over once: a round base that narrows to a point, the point flopped back
// with a pom-pom on it, and a white fur band along the bottom (Monti: "one bent hershey kiss shape with pompom and fur
// lining on the hat"). No lines inside the red. A cream paper edge round it keeps it apart from any plumage; on a red
// bird the cloth goes a deeper crimson. A crested bird wears it pushed forward (opts: { lift, dx, deep })
function santaHatSVG(R, { lift = 0, dx = 0.1, deep = false } = {}) {
  const S = 0.86, cx = dx - 0.12, cy = -0.44;
  const X = (u) => (u * S + cx) * R, Y = (v) => (v * S + cy - lift) * R;
  const P = (u, v) => `${f(X(u))} ${f(Y(v))}`;
  const red = deep ? '#a31d2a' : '#d42f2a', fur = '#fbf6ec', line = '#5a463a', edge = '#fffaf0';
  // the kiss: up the front with a full belly, narrowing into the point, which bends over the top and down the back
  const tip = [-1.02, -1.3];
  const capD = `M${P(0.86, -0.3)}`
    + `C${P(0.98, -0.72)} ${P(0.5, -0.96)} ${P(0.3, -1.3)}`          // the front: round at the base, pinching in
    + `C${P(0.16, -1.5)} ${P(-0.3, -1.68)} ${P(-0.7, -1.55)}`        // over the bend
    + `C${P(-0.84, -1.5)} ${P(-0.96, -1.42)} ${P(...tip)}`           // down to the point
    + `C${P(-0.76, -1.3)} ${P(-0.6, -1.18)} ${P(-0.56, -0.98)}`      // back under the bend, only a little hollow
    + `C${P(-0.54, -0.76)} ${P(-0.9, -0.62)} ${P(-0.86, -0.3)}Z`;    // and the back's belly down to the band
  // the fur band: a soft rounded roll arched over the crown
  const bandD = `M${P(-1.02, -0.34)}C${P(-1.08, -0.6)} ${P(-0.6, -0.66)} ${P(0, -0.66)}C${P(0.6, -0.66)} ${P(1.08, -0.6)} ${P(1.02, -0.34)}`
    + `C${P(1.1, -0.1)} ${P(0.98, 0.02)} ${P(0.84, 0)}C${P(0.4, -0.12)} ${P(-0.4, -0.12)} ${P(-0.84, 0)}C${P(-0.98, 0.02)} ${P(-1.1, -0.1)} ${P(-1.02, -0.34)}Z`;
  const pc = [tip[0] - 0.06, tip[1] + 0.06], pr = 0.3 * S * R;
  const ew = f(Math.max(1.8, R * 0.18)), lw = f(Math.max(0.6, R * 0.055));
  return `<g class="bird-hat" stroke-linejoin="round">`
    + `<g fill="${edge}" stroke="${edge}" stroke-width="${ew}"><path d="${capD}"/><path d="${bandD}"/><circle cx="${f(X(pc[0]))}" cy="${f(Y(pc[1]))}" r="${f(pr)}"/></g>`
    + `<path d="${capD}" fill="${red}" stroke="${line}" stroke-width="${lw}"/>`
    + `<circle cx="${f(X(pc[0]))}" cy="${f(Y(pc[1]))}" r="${f(pr)}" fill="${fur}" stroke="${line}" stroke-width="${lw}"/>`
    + `<path d="${bandD}" fill="${fur}" stroke="${line}" stroke-width="${lw}"/>`
    + `</g>`;
}
// a paper party hat for New Year in head space: a striped cone set a little back on the crown with a paper tuft on the
// point, in one of four party colourings (picked by the species, so every bird of a kind matches) (opts: { lift, dx, id })
const PARTY_COLS = [['#f2b632', '#e8506a'], ['#3f9a9a', '#f2b632'], ['#e8506a', '#fff2d0'], ['#5a6fd0', '#f2b632']];
function partyHatSVG(R, { lift = 0, dx = 0.1, id = '' } = {}) {
  let hsh = 7; for (const ch of String(id)) hsh = (hsh * 31 + ch.charCodeAt(0)) >>> 0;
  const [c1, c2] = PARTY_COLS[hsh % PARTY_COLS.length], line = '#5a463a', edge = '#fffaf0';
  const X = (u) => (u + dx - 0.1) * R, Y = (v) => (v - lift) * R, P = ([u, v]) => `${f(X(u))} ${f(Y(v))}`;
  const bl = [-0.66, -0.74], br = [0.44, -0.84], ap = [-0.32, -1.84];
  const at = (a, t) => [a[0] + (ap[0] - a[0]) * t, a[1] + (ap[1] - a[1]) * t];
  const cone = `M${P(bl)}L${P(ap)}L${P(br)}Q${P([-0.1, -0.68])} ${P(bl)}Z`;
  // two diagonal stripes, each a band between the cone's sides
  let stripes = '';
  for (const [t1, t2] of [[0.18, 0.32], [0.5, 0.64]]) stripes += `<path d="M${P(at(bl, t1))}L${P(at(br, t1 + 0.1))}L${P(at(br, t2 + 0.1))}L${P(at(bl, t2))}Z" fill="${c2}"/>`;
  // the paper tuft on the point: a little fan of cut strips
  let tuft = '';
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.42, l = 0.28; tuft += `<path d="M${P(ap)}L${P([ap[0] + Math.cos(a) * l, ap[1] + Math.sin(a) * l])}" stroke="${i % 2 ? c1 : c2}" stroke-width="${f(R * 0.13)}" stroke-linecap="round"/>`; }
  const ew = f(Math.max(1.8, R * 0.18)), lw = f(Math.max(0.6, R * 0.055));
  return `<g class="bird-hat" stroke-linejoin="round">`
    + `<g fill="${edge}" stroke="${edge}" stroke-width="${ew}"><path d="${cone}"/></g>`
    + tuft
    + `<path d="${cone}" fill="${c1}"/>${stripes}<path d="${cone}" fill="none" stroke="${line}" stroke-width="${lw}"/>`
    + `<path d="M${P(at(bl, 0.08))}L${P(at(bl, 0.86))}" stroke="#ffffff" stroke-width="${f(R * 0.08)}" stroke-linecap="round" opacity=".35"/>`
    + `</g>`;
}
// ── the other holiday hats (Monti, 2026-12-25: "Let's implement the other holidays and hats too please"). Each is one
// clear shape in head space like the two above: a cream paper edge round the whole hat first, then the flat fills,
// then one ink outline per piece and no stray lines inside. Each is drawn in its own little frame (hatFrame): local
// (u, v) about the hat's seat (ox, oy) on the crown, scaled s and turned deg (negative tips it back toward the tail);
// the seat in build() keeps it upright on top of the head in every pose. A pattern inside a piece (stripes, a band) is
// clipped to that piece, so it never spills past the outline (uid: the bird's own id prefix, for the clip ids).
const HAT_INK = '#5a463a', HAT_EDGE = '#fffaf0';
function hatFrame(R, { lift = 0, dx = 0.1 }, ox, oy, s = 1, deg = 0) {
  const a = deg * D2R, ca = Math.cos(a), sa = Math.sin(a);
  const X = (u, v) => ((u * ca - v * sa) * s + ox + dx - 0.1) * R, Y = (u, v) => ((u * sa + v * ca) * s + oy - lift) * R;
  const P = (u, v) => `${f(X(u, v))} ${f(Y(u, v))}`;
  return { X, Y, P, k: s * R };
}
const hatW = (R) => ({ ew: f(Math.max(1.8, R * 0.18)), lw: f(Math.max(0.6, R * 0.055)) });
const hatWrap = (R, edgeD, body) => `<g class="bird-hat" stroke-linejoin="round"><g fill="${HAT_EDGE}" stroke="${HAT_EDGE}" stroke-width="${hatW(R).ew}">${edgeD}</g>${body}</g>`;
// a closed path through local points; a point [u, v, 'c', u1, v1, u2, v2] is reached by a curve with those two handles
const hatPath = (P, pts) => pts.map((p, i) => (i ? (p[2] === 'c' ? `C${P(p[3], p[4])} ${P(p[5], p[6])} ${P(p[0], p[1])}` : `L${P(p[0], p[1])}`) : `M${P(p[0], p[1])}`)).join('') + 'Z';
const hatStar = (P, u, v, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r; d += (i ? 'L' : 'M') + P(u + Math.cos(a) * q, v + Math.sin(a) * q); } return d + 'Z'; };

// Fourth of July: a small star-spangled top hat, tipped back a touch: a flat navy brim with the ends just turned up, a
// tall crown flaring a little to its flat top in red and white stripes, a blue band round the bottom with three white
// stars (opts: { lift, dx, uid })
function topHatSVG(R, o = {}) {
  const { P } = hatFrame(R, o, -0.12, -0.8, 0.74, -8), { lw } = hatW(R), cid = (o.uid || 'pb') + 'tH';
  const crown = hatPath(P, [[-0.42, -0.04], [-0.5, -1.04, 'c', -0.4, -0.4, -0.47, -0.78], [-0.44, -1.1, 'c', -0.51, -1.08, -0.48, -1.1], [0.44, -1.1], [0.5, -1.04, 'c', 0.48, -1.1, 0.51, -1.08], [0.42, -0.04, 'c', 0.47, -0.78, 0.4, -0.4]]);
  const brim = hatPath(P, [[-0.84, -0.14], [0.84, -0.14, 'c', -0.6, -0.04, 0.6, -0.04], [0.52, 0.1, 'c', 0.88, -0.04, 0.72, 0.1], [-0.52, 0.1], [-0.84, -0.14, 'c', -0.72, 0.1, -0.88, -0.04]]);
  const rect = (u0, v0, u1, v1, c) => `<path d="M${P(u0, v0)}L${P(u1, v0)}L${P(u1, v1)}L${P(u0, v1)}Z" fill="${c}"/>`;
  let stripes = '';
  for (const u of [-0.5, -0.1, 0.3]) stripes += rect(u, -0.36, u + 0.2, -1.2, '#d6393a');
  const band = rect(-0.6, -0.36, 0.6, 0, '#2f58b0') + `<path d="M${P(-0.6, -0.36)}L${P(0.6, -0.36)}" stroke="${HAT_INK}" stroke-width="${lw}"/>`;
  const stars = [-0.25, 0, 0.25].map((u) => hatStar(P, u, -0.19, 0.1)).join('');
  return hatWrap(R, `<path d="${crown}"/><path d="${brim}"/>`,
    `<clipPath id="${cid}"><path d="${crown}"/></clipPath>`
    + `<path d="${crown}" fill="#fbf6ec"/><g clip-path="url(#${cid})">${stripes}${band}</g>`
    + `<path d="${stars}" fill="#fffdf6"/>`
    + `<path d="${crown}" fill="none" stroke="${HAT_INK}" stroke-width="${lw}"/>`
    + `<path d="${brim}" fill="#22356e" stroke="${HAT_INK}" stroke-width="${lw}"/>`);
}

// Halloween: a little witch hat, deep purple, a wide brim and a cone whose point bends over backward, an orange band
// with a gold buckle at the front. Cute, not scary (opts: { lift, dx, uid })
function witchHatSVG(R, o = {}) {
  const { P } = hatFrame(R, o, -0.14, -0.84, 0.78, -6), { lw } = hatW(R), cid = (o.uid || 'pb') + 'wH';
  const cone = hatPath(P, [[0.42, -0.06], [0.08, -1.12, 'c', 0.3, -0.45, 0.16, -0.85], [-0.4, -1.34, 'c', 0.02, -1.32, -0.2, -1.42], [-0.72, -1.06, 'c', -0.52, -1.28, -0.64, -1.18], [-0.14, -1.02, 'c', -0.56, -1.14, -0.32, -1.16], [-0.42, -0.06, 'c', -0.2, -0.7, -0.34, -0.36]]);
  const brim = hatPath(P, [[-0.96, 0], [0.96, 0, 'c', -0.66, -0.22, 0.66, -0.22], [-0.96, 0, 'c', 0.66, 0.18, -0.66, 0.18]]);
  const band = `<path d="M${P(-0.6, -0.46)}L${P(0.6, -0.46)}L${P(0.6, 0)}L${P(-0.6, 0)}Z" fill="#f08a24"/><path d="M${P(-0.6, -0.46)}L${P(0.6, -0.46)}" stroke="${HAT_INK}" stroke-width="${lw}"/>`;
  const buckle = `<path d="M${P(0.02, -0.5)}L${P(0.3, -0.5)}L${P(0.3, -0.2)}L${P(0.02, -0.2)}Z" fill="#f6d04d" stroke="${HAT_INK}" stroke-width="${lw}"/><path d="M${P(0.1, -0.41)}L${P(0.22, -0.41)}L${P(0.22, -0.29)}L${P(0.1, -0.29)}Z" fill="#4b3366"/>`;
  return hatWrap(R, `<path d="${cone}"/><path d="${brim}"/>`,
    `<clipPath id="${cid}"><path d="${cone}"/></clipPath>`
    + `<path d="${cone}" fill="#4b3366"/><g clip-path="url(#${cid})">${band}</g>`
    + `<path d="${cone}" fill="none" stroke="${HAT_INK}" stroke-width="${lw}"/>${buckle}`
    + `<path d="${brim}" fill="#3d2a55" stroke="${HAT_INK}" stroke-width="${lw}"/>`);
}

// World Migratory Bird Day at the rainforest lodge: a soft, floppy birdwatcher's hat in faded sage cotton: a rounded
// crown with a dent in the top, a darker band with a small feather tucked in at the back, and a wide brim that droops
// at the front and back, stitched in rings (opts: { lift, dx, uid })
function birderHatSVG(R, o = {}) {
  const { P, k } = hatFrame(R, o, -0.1, -0.8, 0.86, -6), { lw } = hatW(R), cid = (o.uid || 'pb') + 'bH';
  const crown = hatPath(P, [[-0.5, -0.04], [-0.36, -0.6, 'c', -0.56, -0.3, -0.52, -0.52], [0.02, -0.6, 'c', -0.22, -0.68, -0.1, -0.56], [0.4, -0.58, 'c', 0.14, -0.66, 0.32, -0.68], [0.5, -0.04, 'c', 0.52, -0.46, 0.54, -0.26]]);
  const brim = hatPath(P, [[-0.98, 0.32], [0, -0.1, 'c', -0.76, 0.02, -0.4, -0.1], [1.04, 0.36, 'c', 0.42, -0.1, 0.86, 0.06], [0.96, 0.44, 'c', 1.08, 0.4, 1.04, 0.45], [0.1, 0.14, 'c', 0.8, 0.36, 0.46, 0.18], [-0.9, 0.4, 'c', -0.36, 0.12, -0.72, 0.32], [-0.98, 0.32, 'c', -0.98, 0.42, -1.0, 0.36]]);   // soft cotton: the brim droops down all round
  const stitch = hatPath(P, [[-0.84, 0.26], [0, 0, 'c', -0.62, 0.06, -0.32, -0.02], [0.9, 0.3, 'c', 0.36, 0, 0.74, 0.1]]);
  const feather = hatPath(P, [[-0.34, -0.12], [-0.72, -0.48, 'c', -0.48, -0.28, -0.6, -0.4], [-0.38, -0.2, 'c', -0.7, -0.36, -0.54, -0.26]]);
  const quill = `M${P(-0.34, -0.12)}Q${P(-0.54, -0.28)} ${P(-0.7, -0.47)}`;
  return hatWrap(R, `<path d="${crown}"/><path d="${brim}"/><path d="${feather}"/>`,
    `<clipPath id="${cid}"><path d="${crown}"/></clipPath>`
    + `<path d="${feather}" fill="#e9e1cf" stroke="${HAT_INK}" stroke-width="${lw}"/><path d="${quill}" fill="none" stroke="#6b5a44" stroke-width="${f(Math.max(0.4, 0.03 * k))}"/>`
    + `<path d="M${P(-0.6, -0.44)}L${P(-0.72, -0.48)}L${P(-0.64, -0.36)}Z" fill="#4a4036"/>`
    + `<path d="${crown}" fill="#a4a876"/><g clip-path="url(#${cid})"><path d="M${P(-0.7, -0.22)}L${P(0.7, -0.22)}L${P(0.7, 0)}L${P(-0.7, 0)}Z" fill="#5e6040"/><path d="M${P(-0.04, -0.6)}Q${P(0.02, -0.4)} ${P(0.06, -0.24)}" fill="none" stroke="#7e8456" stroke-width="${f(Math.max(0.4, 0.03 * k))}"/></g>`
    + `<path d="${crown}" fill="none" stroke="${HAT_INK}" stroke-width="${lw}"/>`
    + `<path d="${brim}" fill="#94995f" stroke="${HAT_INK}" stroke-width="${lw}"/>`
    + `<path d="${stitch}" fill="none" stroke="#c8c99a" stroke-width="${f(Math.max(0.35, 0.025 * k))}" stroke-dasharray="${f(0.05 * k)} ${f(0.04 * k)}"/>`);
}

// Pride: a small hair bow of rainbow ribbon on top of the head toward the back, tipped a little: two rounded loops and
// a knot, the stripes running along the ribbon, red at the top to violet at the bottom (opts: { lift, dx, uid })
const RAINBOW = ['#e0403a', '#f28c28', '#f6d23a', '#4caf50', '#3f73d6', '#8a4fc4'];
function rainbowBowSVG(R, o = {}) {
  const { P } = hatFrame(R, o, -0.3, -1.0, 1.0, -16), { lw } = hatW(R), cid = (o.uid || 'pb') + 'rB';
  const loop = (m) => hatPath((u, v) => P(u * m, v), [[-0.04, -0.06], [-0.6, -0.26, 'c', -0.22, -0.26, -0.5, -0.42], [-0.54, 0.24, 'c', -0.7, -0.1, -0.66, 0.16], [-0.04, 0.06, 'c', -0.4, 0.3, -0.18, 0.16]]);
  const loops = loop(1) + loop(-1);
  const knot = hatPath(P, [[-0.11, -0.12], [0.11, -0.12], [0.13, 0.12], [-0.13, 0.12]]);
  const bands = (v0, v1) => RAINBOW.map((c, i) => { const a = v0 + ((v1 - v0) * i) / 6, b = v0 + ((v1 - v0) * (i + 1)) / 6 + 0.01; return `<path d="M${P(-0.8, a)}L${P(0.8, a)}L${P(0.8, b)}L${P(-0.8, b)}Z" fill="${c}"/>`; }).join('');
  return hatWrap(R, `<path d="${loops}"/><path d="${knot}"/>`,
    `<clipPath id="${cid}l"><path d="${loops}"/></clipPath><clipPath id="${cid}k"><path d="${knot}"/></clipPath>`
    + `<g clip-path="url(#${cid}l)">${bands(-0.34, 0.28)}</g><path d="${loops}" fill="none" stroke="${HAT_INK}" stroke-width="${lw}"/>`
    + `<g clip-path="url(#${cid}k)">${bands(-0.12, 0.12)}</g><path d="${knot}" fill="none" stroke="${HAT_INK}" stroke-width="${lw}"/>`);
}

// May Day: a crown of real spring flowers round the top of the head, not a hat: a green stem along the crown with
// little leaves, white hawthorn blossom, buttercups and a sprig of bluebells hanging at the back (opts: { lift, dx })
function flowerCrownSVG(R, o = {}) {
  const { P, X, Y, k } = hatFrame(R, o, 0, 0, 1, 0), { ew, lw } = hatW(R);
  const ar = (t, r = 1) => [Math.sin(t * D2R) * 0.9 * r, -Math.cos(t * D2R) * 0.94 * r - 0.04]; // a point on the crown's arc, t degrees from the top
  const vine = (() => { let d = ''; for (let t = -76; t <= 60; t += 4) { const [u, v] = ar(t); d += (d ? 'L' : 'M') + P(u, v); } return d; })();
  const leaf = (t, side) => { const [u, v] = ar(t), a = (t + side * 26) * D2R, L = 0.36, [tu, tv] = [u + Math.sin(a) * L, v - Math.cos(a) * L], nu = Math.cos(a) * 0.17, nv = Math.sin(a) * 0.17, mu = (u + tu) / 2, mv = (v + tv) / 2;
    return `M${P(u, v)}Q${P(mu + nu, mv + nv)} ${P(tu, tv)}Q${P(mu - nu, mv - nv)} ${P(u, v)}Z`; };
  const leaves = [[-72, 1], [-44, -1], [-18, 1], [6, -1], [30, 1], [56, -1]].map(([t, s]) => leaf(t, s)).join('');
  const bloom = (t, r, c, mid) => { const [u, v] = ar(t, 1.02); let petals = ''; for (let i = 0; i < 5; i++) { const a = (i * 72 + t) * D2R; petals += `<circle cx="${f(X(u + Math.sin(a) * r, v - Math.cos(a) * r))}" cy="${f(Y(u + Math.sin(a) * r, v - Math.cos(a) * r))}" r="${f(r * 0.95 * k)}"/>`; }
    return { edge: petals, body: `<g stroke="${HAT_INK}" stroke-width="${lw}">${petals}</g><g fill="${c}">${petals}</g><circle cx="${f(X(u, v))}" cy="${f(Y(u, v))}" r="${f(r * 0.55 * k)}" fill="${mid}"/>` }; };
  const flowers = [bloom(-58, 0.12, '#f6cf2c', '#e39a1c'), bloom(-30, 0.135, '#fffdf6', '#d9748c'), bloom(-6, 0.12, '#f6cf2c', '#e39a1c'), bloom(18, 0.145, '#fffdf6', '#d9748c'), bloom(42, 0.12, '#fffdf6', '#d9748c')];
  // the bluebells: a stem arching up and back off the back of the crown, with two round bells hanging from it
  const [su, sv] = ar(-74), stem = `M${P(su, sv)}Q${P(su - 0.16, sv - 0.24)} ${P(su - 0.36, sv - 0.04)}`;
  const bell = (u, v, s) => `M${P(u - 0.05 * s, v)}C${P(u - 0.13 * s, v + 0.02 * s)} ${P(u - 0.13 * s, v + 0.14 * s)} ${P(u - 0.12 * s, v + 0.2 * s)}Q${P(u - 0.17 * s, v + 0.26 * s)} ${P(u - 0.08 * s, v + 0.25 * s)}Q${P(u, v + 0.2 * s)} ${P(u + 0.08 * s, v + 0.25 * s)}Q${P(u + 0.17 * s, v + 0.26 * s)} ${P(u + 0.12 * s, v + 0.2 * s)}C${P(u + 0.13 * s, v + 0.14 * s)} ${P(u + 0.13 * s, v + 0.02 * s)} ${P(u + 0.05 * s, v)}Z`;
  const bells = bell(su - 0.17, sv - 0.13, 1) + bell(su - 0.36, sv - 0.04, 1.1);
  const green = '#5f8f3c';
  return `<g class="bird-hat" stroke-linejoin="round" stroke-linecap="round">`
    + `<g fill="${HAT_EDGE}" stroke="${HAT_EDGE}" stroke-width="${ew}"><path d="${vine}" fill="none"/><path d="${stem}" fill="none"/><path d="${leaves}"/><path d="${bells}"/>${flowers.map((b) => b.edge).join('')}</g>`
    + `<path d="${vine}${stem}" fill="none" stroke="${green}" stroke-width="${f(Math.max(0.8, 0.08 * k))}"/>`
    + `<path d="${leaves}" fill="#7aab4a" stroke="${HAT_INK}" stroke-width="${lw}"/>`
    + `<path d="${bells}" fill="#5c62c9" stroke="${HAT_INK}" stroke-width="${lw}"/>`
    + flowers.map((b) => b.body).join('')
    + `</g>`;
}
// a body colour that a red hat would vanish into
function reddish(hex) { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return false; const n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return r > 150 && g < 110 && b < 110; }
// every hat a visitor can wear, by id (data/holidays.js hands them out); an id not listed here draws no hat
const HAT_ART = {
  santa: (R, o) => santaHatSVG(R, { lift: o.lift, dx: o.dx, deep: o.deep }),
  party: (R, o) => partyHatSVG(R, { lift: o.lift, dx: o.dx, id: o.id }),
  flower_crown: flowerCrownSVG,
  rainbow_bow: rainbowBowSVG,
  top_hat: topHatSVG,
  birder_hat: birderHatSVG,
  witch_hat: witchHatSVG,
};
function build(id, c0, pose, uid, flip, opts = {}) {
  RND = rngFrom(id);
  CUID = uid; PN = 0;
  NOPROPS = opts.props === false || !!opts.gift;
  BATHIN = opts.bath || null;
  const meta = BIRD_BY_ID[id];
  const V = opts.variant && VARIANTS[id] && VARIANTS[id][opts.variant];
  let c = { ...DEF, ...c0, ...(SIG[id] || {}), ...(V ? V.o(c0) : {}) };
  if (opts.morph) c = morphCfg(c, opts.morph, id);
  const P = poseSpec(pose, c);
  const face = { ...(c.face || {}), ...(P.face || {}) };
  const hc = c.hc || c.body;
  const wc = { c: shade(c.body, -0.15), len: 1, w: 1, span: 1, chord: 1, ...c.wing };
  const bill0 = { ...BILL_DEF, ...c.bill };
  const R = c.hr, t0 = c.tilt;
  const rx = P.rx ?? c.bw * P.kx, ry = P.ry ?? c.bh * P.ky;
  const tilt = P.tilt;
  const mode = P.mode;
  const hh0 = hhOf(c.bw, c.bh, t0), hh = hhOf(rx, ry, tilt);
  const hang = mode === 'hang';
  const down = mode === 'cling' && !!P.down; // nuthatches: the cling rig turned head-down on the trunk
  SH = hang || down ? -1 : 1;
  const leg = hang ? Math.min(c.leg, 6) + 2 : c.leg;
  const sizeK = c.k ?? ((meta && SIZE_K[meta.size]) || 1);
  const fs = ((c.fit && c.fit[0]) || 1) * BASE_SCALE * sizeK, fdx = (c.fit && c.fit[1]) || 0;
  let cx = FEET_X, cy, postX = 0;
  if (mode === 'fly') { cx = 60; cy = 74; }
  else if (mode === 'hover') { cx = P.dart ? 62 : FEET_X + 5; cy = P.dart ? 66 : GROUND - 36; }
  else if (mode === 'squat') cy = GROUND - hh * 0.96;
  else if (mode === 'cling') {
    postX = FEET_X + 9;
    const [hax] = rot(1.0 * c.bw, -0.72 * c.bh, -72);
    cx = postX + 1.5 - hax - (0.92 + bill0.L) * R;
    cy = GROUND - 15 - c.bw * 0.92;
    if (P.press) cx += P.press; // press: the body drawn this much closer in to the trunk, its belly against the bark (default the standard gap)
    if (P.down) { // head-down: belly snug to the bark (the bill points away from the trunk, so it doesn't set the gap)
      const [, by] = rot(0, ry, -tilt), [bx] = rot(rx, 0, -tilt);
      cx = postX - 1 - Math.abs(by) * 0.92 - Math.abs(bx) * 0.15;
    }
  } else if (P.legs === 'toes') cy = GROUND - 2.2 - hh * 0.94;
  else cy = GROUND - leg - (hang ? hh : hh0) * 0.9 - P.lift;

  // head position (global)
  const [hax, hay] = P.hat || [c.hx, c.hy];
  let [ax, ay] = rot(hax * rx, -hay * ry, -tilt);
  ax *= 1 - P.sink; ay *= 1 - P.sink;
  const hx = cx + ax + P.hdx, hy = cy + ay + P.hdy + (P.sink ? R * 0.12 : 0);
  const headRot = P.headRot;
  const tipL = [(0.92 + bill0.L) * R, ((bill0.y ?? 0.12) + (bill0.droop || 0)) * R];
  const tipG = P.tuck ? null : (() => { const [x, y] = rot(P.flipHead ? -tipL[0] : tipL[0], tipL[1], headRot); return [hx + x, hy + y]; })();

  let out = '', back = '', fxS = '';
  const bodyT = `translate(${f(cx)} ${f(cy)}) rotate(${f(-tilt)})`;
  const bsp = mkSpace(0, 0, rx, ry, 0);
  const B2G = (x, y) => { const [X, Y] = rot(x, y, -tilt); return [cx + X, cy + Y]; };

  // -- props behind the bird
  let postS = '';
  if (mode === 'cling') postS = postSVG(c.post, postX, c.post === 'beech' ? 19.5 : 15, down ? GROUND - (GROUND - 5) / (fs * P.fit) : Math.max(GROUND - (GROUND - 5) / (fs * P.fit), hy - R * 1.9), GROUND + 1, uid);
  if (!down) back += postS;
  if (P.on && !NOPROPS) back += perchSVG(P.on, FEET_X, GROUND - P.lift);
  if (P.prop === 'orange' && tipG) {
    const ox_ = Math.min(108, tipG[0] + 3), oy_ = GROUND + 0.5;
    back += `<g transform="translate(${f(ox_)} ${f(oy_)})"><path d="M-10 0C-10 -13 10 -13 10 0Z" fill="#f08a1e" stroke="#a8560e" stroke-width=".9" stroke-linejoin="round"/><path d="M-8.300 -.6C-8 -10.500 8 -10.500 8.300 -.6Z" fill="#fbd9a0"/><path d="M-7 -.8C-6.500 -9 6.500 -9 7 -.8Z" fill="#f6a23a"/><path d="M0 -.8V-7M0 -.8L-4.500 -5.500M0 -.8L4.500 -5.500" stroke="#fbd9a0" stroke-width=".9" stroke-linecap="round"/></g>`;
  }

  // -- layer A: far wing (flight) + tail, behind everything
  let A = '';
  const tail = c.tail || {};
  const baseDroop = tail.droop ?? TAIL_DEF.droop;
  let tailD = P.tailAbs ?? (baseDroop + P.tailDroop);
  if (mode === 'fly') tailD = baseDroop < -20 ? baseDroop * 0.25 : 0;
  if (mode === 'hover' && P.tailAbs == null) tailD = (P.dart ? 0 : -8) + P.tailDroop;
  const sSpan = (rx * 1.5 + 17) * wc.span, sChord = (ry * 0.75 + 9) * wc.chord;
  const lining = c.lining || c.body;
  const flyWc = { ...wc, marks: [...(wc.fm || wc.marks || []), [wc.nl || lining, 0.02, 0.05, 0.3, 0.75], ...(wc.fmTop || [])] }; // wing.fmTop: flight marks laid over the root patch (a pattern that runs right into the body) (default none)
  const farWc = wc.ffm ? { ...wc, marks: [...wc.ffm, [lining, 0.02, 0.05, 0.3, 0.75]] } : flyWc; // wing.ffm: the far, raised wing shows its underside (a flicker's salmon lining) while the near wing shows the barred upperside (fm, its root in nl) (default: both wings alike)
  const F = P.flight;
  const flyShape = F && F.round ? WING_OPEN : wc.fs === 'pt' ? WING_PT : wc.fs === 'pg' ? WING_PG : wc.fs === 'rd' ? WING_OPEN : WING_FLY; // fs 'pg': a pigeon's long wing with a few separate primary tips
  const flySp = (w) => mkSpace(rx * w[0], ry * w[1], sSpan * w[3], sChord * w[4] * (w[2] < 0 ? -1 : 1), w[2]);
  const ext = []; // rough extent of a flying bird (drawing units) so it can be fitted to the box
  const extWing = (sp) => { for (const [u, v] of [[1.05, 0], [0.9, 0.3], [0.45, -0.6], [0.3, 0.85], [0.62, 0.62], [0.85, -0.42]]) { const q = sp.map(u, v); ext.push(B2G(q[0], q[1])); } };
  if (P.wing === 'open') {
    const fsp = flySp(F.far);
    A += wingSVG(farWc, fsp, flyShape, uid, 'wf', -tilt, wc.ffm ? -0.06 : lum(wc.c) < 0.27 ? 0.16 : -0.2);
    extWing(fsp);
    if (F.round) for (const da of [-16, 14]) { const g = flySp([F.far[0], F.far[1], F.far[2] + da, F.far[3] * 0.96, F.far[4]]); A = `<path d="${pathD(mapPts(g, flyShape))}" fill="${wc.c}" opacity=".2"/>` + A; extWing(g); }
  }
  const humWing = (tag, a0, a1, n, len, dark) => {
    let s = '';
    const col = dark ? shade(wc.c, -0.15) : wc.c, lo = LOD && wc.lod; // wing.lod [length, ghost opacity]: on a tiny sprite, a shorter wing with fainter blur so the body and its marks still read (default off)
    if (lo) len *= lo[0];
    for (let i = 0; i < n; i++) {
      const a = a0 + ((a1 - a0) * i) / (n - 1), sp = mkSpace(rx * 0.28, -ry * 0.5, len, len * 0.5, a + tilt);
      const d = pathD(mapPts(sp, WING_HUM));
      const main = i === (dark ? 0 : n - 1);
      s += main ? piece(d, col, { shadow: 1, groupRot: -tilt }) + `<path d="${pathD(mapPts(sp, [[0.25, 0], [0.9, 0.02]]), false)}" stroke="${shade(col, 0.3)}" stroke-width=".8" fill="none" stroke-linecap="round"/>` : `<path d="${d}" fill="${col}" opacity="${f((0.16 + 0.12 * (i / n)) * (lo ? lo[1] : 1))}"/>`;
    }
    return s;
  };
  if (P.sun) { const g = mkSpace(-rx * 0.05, -ry * 0.35, sSpan * 0.8, -sChord * 0.9, -116); A += wingSVG(flyWc, g, flyShape, uid, 'wf', -tilt, lum(wc.c) < 0.27 ? 0.16 : -0.12); }
  const hLen = (rx * 1.35 + 9) * wc.span;
  if (P.wing === 'blur') A += P.dart ? humWing('f', -150, -100, 3, hLen * 0.95, 1) : humWing('f', -70, -112, 3, hLen * 0.9, 1);
  let tl = P.tailLen || down ? { ...tail, len: (tail.len ?? TAIL_DEF.len) * (P.tailLen || 1) } : tail;
  if (P.tailShape) tl = { ...tl, ...P.tailShape }; // a pose that shows the tail from another side (the toucan's, flipped over its back)
  if (down && tl.marks) tl.marks = tl.marks.filter((m) => m[0] !== W); // tail seen edge-on: a white corner spot up there reads as an eye
  const tailS = tailSVG(tl.c ? tl : { ...tl, c: wc.c }, -rx * 0.8, ry * 0.05, tailD, P.tailFan, uid);
  if (!P.tailOver) A += tailS; // tailOver: the tail is flipped right up over the back and lies on top of the bird (a roosting toucan)
  out += `<g transform="${bodyT}">${A}</g>`;
  const tailBase = B2G(-rx * 0.8, ry * 0.05);
  const tailAng = 180 - tilt - tailD; // screen direction of the tail (deg, y down)
  const tailLen = (tl.len ?? TAIL_DEF.len);

  // -- legs
  const lw = c.legW, LS = `stroke="${c.legC}" stroke-linecap="round" stroke-linejoin="round" fill="none"`;
  const toes = (x, y, k = 1) => `<path d="M${f(x)} ${f(y)}l${f((4.6 + lw) * k)} ${f(1.4 * k)}M${f(x)} ${f(y)}l${f((4 + lw) * k)} ${f(-0.9 * k)}M${f(x)} ${f(y)}l${f((-2.6 - lw) * k)} ${f(1.3 * k)}" ${LS} stroke-width="${f(lw * 0.85)}"/>`;
  if (P.legs === 'stand' || P.legs === 'hop' || P.legs === 'one' || P.legs === 'one1' || P.legs === 'stretch') {
    const gy = GROUND - P.lift;
    [-3.4, 3.6].forEach((dx, i) => {
      const x = FEET_X + dx;
      if (P.legs === 'one' && i === 0) { // the spare foot waves about
        const fx_ = x - 7, fy_ = cy + (GROUND - cy) * 0.5;
        out += `<path d="M${f(x - 1)} ${f(cy)}L${f(fx_)} ${f(fy_)}" ${LS} stroke-width="${lw}"/><path d="M${f(fx_)} ${f(fy_)}l-4 2.500M${f(fx_)} ${f(fy_)}l-1.500 4.500M${f(fx_)} ${f(fy_)}l2.500 4" ${LS} stroke-width="${f(lw * 0.85)}"/>`;
        return;
      }
      if (P.legs === 'one1' && i === 0) return; // the other foot is tucked up in the belly feathers
      if (P.legs === 'stretch' && i === 0) { // one leg pushed out behind, toes spread
        const fx_ = x - 13 - rx * 0.25, fy_ = GROUND - 7;
        out += `<path d="M${f(x - 2)} ${f(cy + 2)}L${f(fx_)} ${f(fy_)}" ${LS} stroke-width="${lw}"/><path d="M${f(fx_)} ${f(fy_)}l-4.500 -1.500M${f(fx_)} ${f(fy_)}l-4 2M${f(fx_)} ${f(fy_)}l-1.500 4" ${LS} stroke-width="${f(lw * 0.85)}"/>`;
        return;
      }
      if (P.grip) { // toes curled round a twig (a tit hanging under it): the leg stops on top of the twig, the front toes hook forward and down over it, the hind toe back over the other side
        const ty = gy - 1.5;
        out += `<path d="M${f(x - 1)} ${f(cy)}L${f(x)} ${f(ty)}" ${LS} stroke-width="${lw}"/><path d="M${f(x)} ${f(ty)}c1.600 -.8 3.400 .2 3.200 2.200c0 .9 -.6 1.300 -1.200 1.400M${f(x)} ${f(ty)}c-1.400 -.4 -2.800 .6 -2.600 2.300" ${LS} stroke-width="${f(lw * 0.85)}"/>`;
        return;
      }
      if (P.bend) { const kx = x - P.bend, ky = cy + (gy - cy) * 0.42; out += `<path d="M${f(x - 1)} ${f(cy)}L${f(kx)} ${f(ky)}L${f(x)} ${f(gy)}" ${LS} stroke-width="${lw}"/>` + toes(x, gy); return; } // bend: the legs flexed, the heel pushed back this far (a bird creeping low) (default straight)
      out += `<path d="M${f(x - 1)} ${f(cy)}L${f(x)} ${f(gy)}" ${LS} stroke-width="${lw}"/>` + toes(x, gy);
    });
    if (P.legs === 'hop') fxS += `<ellipse cx="${FEET_X + 1}" cy="${GROUND + 1.5}" rx="${f(rx * 0.55)}" ry="1.600" fill="${SHADOW}" opacity=".16"/>`;
  } else if (P.legs === 'stride') {
    const L = GROUND - cy, st = Math.min(11, 5 + c.leg * 0.4);
    const fxF = FEET_X + st + 2, fxB = FEET_X - st;
    out += `<path d="M${f(FEET_X - 2)} ${f(cy)}L${f(FEET_X - st * 0.25)} ${f(cy + L * 0.6)}L${f(fxB)} ${f(GROUND - 3.5)}" ${LS} stroke-width="${lw}"/><path d="M${f(fxB)} ${f(GROUND - 3.5)}l-1 4.500M${f(fxB)} ${f(GROUND - 3.5)}l-3.500 3M${f(fxB)} ${f(GROUND - 3.5)}l1.500 -3" ${LS} stroke-width="${f(lw * 0.85)}"/>`;
    out += `<path d="M${f(FEET_X + 2)} ${f(cy)}L${f(FEET_X + st * 0.3)} ${f(cy + L * 0.55)}L${f(fxF)} ${GROUND}" ${LS} stroke-width="${lw}"/>` + toes(fxF, GROUND);
  } else if (P.legs === 'kick2') { // both feet kicked back together through the leaf litter (a towhee's double scratch): the legs swept back from the belly, the feet raking the ground behind, toes trailing
    const gy = GROUND - P.lift;
    for (const [dx, bx, oy] of [[-2.5, 12, 0.5], [2, 9, 1.8]]) {
      const x0 = FEET_X + dx, hx_ = x0 - bx * 0.3, hy_ = cy + (gy - cy) * 0.55, fx_ = x0 - bx, fy_ = gy + oy;
      out += `<path d="M${f(x0)} ${f(cy)}L${f(hx_)} ${f(hy_)}L${f(fx_)} ${f(fy_)}" ${LS} stroke-width="${lw}"/><path d="M${f(fx_)} ${f(fy_)}l-4.200 .9M${f(fx_)} ${f(fy_)}l-3.800 -1.200M${f(fx_)} ${f(fy_)}l2.200 1.300" ${LS} stroke-width="${f(lw * 0.85)}"/>`;
    }
  } else if (P.legs === 'toes') {
    for (const dx of [-3.4, 3.6]) out += `<path d="M${f(FEET_X + dx)} ${GROUND - 4}V${GROUND}" ${LS} stroke-width="${lw}"/>` + toes(FEET_X + dx, GROUND);
  } else if (P.legs === 'clingDown' && P.splay === 2) { // splay 2: short grey-brown legs, the toes spread on the bark at the trunk's edge with dark claws gripping it, one foot above the body and one below the breast (a Eurasian nuthatch)
    for (const [u, v, dy, over, out_] of [[-0.3, 0.8, 11, 1, 1.2], [0.36, 0.7, -12, 1, 4.2]]) { // drawn over the body: the upper leg reaching up and back past the belly to a foot gripping beside the tail, the lower one bracing down and out from under the breast to a foot on the bark
      const [x0, y0] = B2G(u * rx, v * ry), x1 = Math.max(postX + 0.4, x0 + out_), y1 = y0 + dy, k = dy > 0 ? 1 : -1;
      const toe = (tx, ty, cx_, cy_) => `M${f(x1)} ${f(y1)}Q${f(x1 + cx_)} ${f(y1 + cy_)} ${f(x1 + tx)} ${f(y1 + ty)}`;
      const lg = `<path d="M${f(x0)} ${f(y0)}Q${f((x0 + x1) / 2 + 1.6)} ${f((y0 + y1) / 2 - k * 1.2)} ${f(x1)} ${f(y1)}" ${LS} stroke-width="${lw}"/><path d="${toe(1.2, -2.4 * k, -0.4, -1.4 * k)}${toe(2.4, -0.4 * k, 1.4, -1.4 * k)}${toe(1, 2.2 * k, -0.3, 1.3 * k)}" ${LS} stroke-width="${f(lw * 0.9)}"/>` +
        `<path d="M${f(x1 + 1.2)} ${f(y1 - 2.4 * k)}l.8 ${f(0.4 * k)}M${f(x1 + 2.4)} ${f(y1 - 0.4 * k)}l.5 ${f(0.8 * k)}M${f(x1 + 1)} ${f(y1 + 2.2 * k)}l.8 ${f(-0.3 * k)}" stroke="#2e2a28" stroke-width="${f(lw * 0.7)}" stroke-linecap="round" fill="none"/>`;
      if (over) fxS += lg; else out += lg;
    }
  } else if (P.legs === 'clingDown') { // head-down (drawn pre-mirror): one foot reaches back up the trunk, one braces below the breast
    for (const [u, v, dy, over] of P.splay ? [[-0.56, 0.62, 13], [0.46, 0.86, -13, 1]] : [[-0.42, 0.7, 9], [0.3, 0.74, -6]]) { // splay: the feet spread wide on the bark, one above the body and one below the breast, that one drawn over the breast where it reaches past it to the bark (default tucked in close)
      const [x0, y0] = B2G(u * rx, v * ry), x1 = postX + 0.6, y1 = y0 + dy, k = dy > 0 ? 1 : -1;
      const lg = `<path d="M${f(x0)} ${f(y0)}Q${f((x0 + x1) / 2)} ${f(y1 - k * 1.5)} ${f(x1)} ${f(y1)}" ${LS} stroke-width="${lw}"/><path d="M${f(x1)} ${f(y1)}l1.500 ${f(-4.5 * k)}M${f(x1)} ${f(y1)}l2.200 ${f(-2.5 * k)}M${f(x1)} ${f(y1)}l1.500 ${f(4 * k)}" ${LS} stroke-width="${f(lw * 0.85)}"/>`;
      if (over) fxS += lg; else out += lg;
    }
  } else if (P.legs === 'clingGrip') { // clingGrip: a woodpecker's short legs bent up under it, the zygodactyl feet clamped to the bark at the trunk's edge, two toes hooked up the bark and two braced down it, dark claws dug in (default cling: straight grey legs out to the trunk)
    for (const [u, v, dy] of [[0.18, 0.82, 1], [-0.24, 0.84, 4]]) {
      const [x0, y0] = B2G(u * rx, v * ry), x1 = postX + 0.4, y1 = y0 + dy, kx = (x0 + x1) / 2 - 0.6, ky = Math.max(y0, y1) + 1.6;
      out += `<path d="M${f(x0)} ${f(y0)}Q${f(kx)} ${f(ky)} ${f(x1)} ${f(y1)}" ${LS} stroke-width="${f(lw * 1.15)}"/>` +
        `<path d="M${f(x1)} ${f(y1)}q.600 -1.800 .200 -3.600M${f(x1)} ${f(y1)}q1.400 -1 1.600 -2.800M${f(x1)} ${f(y1)}q.600 1.800 .200 3.400M${f(x1)} ${f(y1)}q1.400 .800 1.400 2.600" ${LS} stroke-width="${f(lw * 0.8)}"/>` +
        `<path d="M${f(x1 + 0.2)} ${f(y1 - 3.6)}l.700 -.500M${f(x1 + 1.6)} ${f(y1 - 2.8)}l.700 -.300M${f(x1 + 0.2)} ${f(y1 + 3.4)}l.700 .400M${f(x1 + 1.4)} ${f(y1 + 2.6)}l.700 .200" stroke="#2a2422" stroke-width="${f(lw * 0.6)}" stroke-linecap="round"/>`;
    }
  } else if (P.legs === 'cling') {
    for (const [u, v] of [[0.12, 0.8], [-0.28, 0.78]]) {
      const [x0, y0] = B2G(u * rx, v * ry), y1 = y0 + 3;
      out += `<path d="M${f(x0)} ${f(y0)}L${f(postX + 0.6)} ${f(y1)}" ${LS} stroke-width="${lw}"/><path d="M${f(postX + 0.6)} ${f(y1)}l1.500 -4.500M${f(postX + 0.6)} ${f(y1)}l2.200 -2.500M${f(postX + 0.6)} ${f(y1)}l1.500 4" ${LS} stroke-width="${f(lw * 0.85)}"/>`;
    }
  }

  // -- neck (only for long-necked birds)
  if (c.neck && !P.tuck) {
    const [nx, ny] = rot(rx * 0.4, -ry * 0.2, -tilt);
    const bxg = cx + nx, byg = cy + ny;
    const dx = hx - bxg, dy = hy - byg, len = Math.hypot(dx, dy) || 1, px = -dy / len, py = dx / len;
    const w1 = R * 0.78, w2 = Math.min(R * 1.05, ry * 0.72);
    const d = pathD([[hx + px * w1, hy + py * w1], [hx - px * w1, hy - py * w1], [bxg - px * w2, byg - py * w2], [bxg + px * w2, byg + py * w2]]);
    out += c.neck.flat ? `<path d="${d}" fill="${c.neck.c}"/>` : piece(d, c.neck.c); // neck.flat: no cut edge, only the silhouette filled in between head and body (a stocky bird's short neck) (default a cut-paper piece)
    if (c.neck.stripe) out += `<path d="M${f(hx - px * w1 * 0.1)} ${f(hy - py * w1 * 0.1)}L${f(bxg - px * w2 * 0.35)} ${f(byg - py * w2 * 0.35)}" stroke="${c.neck.stripe}" stroke-width="${f(R * 0.3)}" stroke-linecap="round"/>`;
  }

  // -- layer B: body, markings, wing
  let B = '';
  const bodyPts = [];
  const NB = P.ruffle ? 26 : 14;
  for (let i = 0; i < NB; i++) {
    const a = (i / NB) * Math.PI * 2;
    const co = Math.cos(a), si = Math.sin(a);
    const taper = (P.ruffle ? 0.93 : 0.84) + (P.ruffle ? 0.07 : 0.16) * ((co + 1) / 2);
    let k = 1 + J(0.022), sharp;
    if (P.ruffle && !(co > 0.25 && si < 0.35)) { // scalloped feather tips everywhere except under the head
      if (i % 2) k *= 1 + 0.05 * P.ruffle; else { k *= 1 - 0.035 * P.ruffle; sharp = 1; }
    }
    bodyPts.push([co * rx * k, si * ry * taper * k, sharp]);
  }
  const bodyD = pathD(bodyPts);
  const bMarks = c.marks && c.marks.some((m) => m.off) ? c.marks.filter((m) => !(m.off && m.off.includes(pose))) : c.marks; // a cut-shape mark's off: the poses that hide it (a rump covered by the wings at roost) (default none)
  B += piece(bodyD, c.body, { shadow: 1, groupRot: -tilt, id: uid + 'b' }) + (bMarks && bMarks.length ? '' : `<clipPath id="${uid}b"><use href="#${uid}bs"/></clipPath>`) + ((LVL = P.tilt - t0), '') + marksSVG(bsp, bMarks, uid + 'b') + ((LVL = 0), '');
  if (P.ruffle) {
    B += `<g fill="none" stroke="${SHADOW}" stroke-opacity=".3" stroke-width="1" stroke-linecap="round" clip-path="url(#${uid}b)">` +
      [[0.45, 0.4], [0.15, 0.6], [0.6, 0.7], [-0.2, 0.74], [0.3, 0.84], [-0.5, 0.5]].map(([u, v]) => `<path d="M${f(u * rx - 2.6)} ${f(v * ry)}q2.600 2.400 5.200 0"/>`).join('') + '</g>';
  }
  B += outline(uid + 'b');
  if (P.legs === 'tucked') { // feet curled up against the belly
    B = `<path d="M${f(-rx * 0.38)} ${f(ry * 0.74)}q-4 4 -7.500 1.500M${f(-rx * 0.2)} ${f(ry * 0.8)}q-4 4 -7.500 1.500" ${LS} stroke-width="${f(lw * 1.1)}"/>` + B;
  }
  let Wn = '';
  if (P.wing === 'open') {
    const nsp = flySp(F.near);
    Wn = wingSVG(flyWc, nsp, flyShape, uid, 'wn', -tilt);
    extWing(nsp);
    if (F.round) for (const da of [-15, 15]) { const g = flySp([F.near[0], F.near[1], F.near[2] + da, F.near[3] * 0.96, F.near[4]]); Wn = `<path d="${pathD(mapPts(g, flyShape))}" fill="${wc.c}" opacity=".22"/>` + Wn; extWing(g); }
  } else if (P.wing === 'stretch') { // one wing pushed down and back over the fanned tail
    Wn = wingSVG(flyWc, mkSpace(rx * 0.1, -ry * 0.1, sSpan * 0.84, sChord * 0.82, 150), flyShape, uid, 'wn', -tilt);
  } else if (P.wing === 'blur') {
    Wn = P.dart ? humWing('n', -170, -128, 4, hLen, 0) : humWing('n', -186, -132, 4, hLen, 0);
  } else {
    const droop = P.wing === 'droop';
    const WL = rx * (droop ? 1.12 : 1.3) * wc.len, WW = ry * (droop ? 0.56 : 0.62) * wc.w;
    const wsp = mkSpace(rx * (droop ? 0.2 : 0.3), -ry * ((droop ? 0.12 : 0.3) + (P.wingUp || 0) - (wc.dy || 0)), -WL * (1 - (P.wingUp || 0) * 0.4), WW * (1 - (P.wingUp || 0) * 0.5) * (P.wingSpread || 1), droop ? P.wingRot ?? -20 : mode === 'fly' ? -3 : -12 + (P.flick || 0)); // flick: the folded wing lifted off the back this many degrees, its tip raised (a dunnock flicking one wing) (default 0) // wingRot / wingSpread: a drooped wing angled further down and opened wider (a dust bath) (default -20 / 1) // wingUp: the wing laid higher along the back (a stretching bird whose breast must show)
    const wcF = P.wingUp && wc.upOff ? { ...wc, marks: (wc.marks || []).filter((m) => m[0] !== wc.upOff) } : wc; // wing.upOff: a mark colour left off a wing laid high (the flicker's dark primary tips would read as a hole under the lifted wing)
    Wn = wingSVG(wcF, wsp, WING_FOLD, uid, 'w', -tilt, 0, wc.zb ? [bsp, wc.zb] : null); // wing.zb: body-space marks on the folded wing (a zebra back barred straight on across the wing) (default none)
    if (P.flick) { const [px, py] = wsp.map(0, 0), [tx, ty] = wsp.map(1, 0), pg = B2G(px, py), tg = B2G(tx, ty), a = Math.atan2(tg[1] - pg[1], tg[0] - pg[0]) / D2R, r = Math.hypot(tg[0] - pg[0], tg[1] - pg[1]); fxS += arcsAt(pg[0], pg[1], r + 2.5, a + 6, a + 22, 2, 3); } // the flick's motion lines, just above the raised wingtip
    if (P.puff && wc.puff) { // wing.puff [colour, edge colour]: in a pose with P.puff, the shoulder patch fluffed right out past the wing's edge in a smooth swelling (a singing red-winged blackbird's epaulets) (default none)
      const [pc, pe] = wc.puff, k = P.puff, rag = (y0, x0, x1, n) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n, x = x0 + (x1 - x0) * u, top = y0 - Math.sin(Math.PI * u) * 0.22 * k; return [x, top, i === 0 || i === n ? 1 : 0]; }); // one smooth convex top edge (feather tips cut into it read as a sewn-on sticker)
      Wn += piece(pathD(wob(mapPts(wsp, [[0.46, -0.3], [0.36, -0.06], [0.2, 0.06], [0.04, 0.02], [-0.08, -0.12], ...rag(-0.9, -0.1, 0.5, 8)]), 0.2)), pe, { shadow: 1, groupRot: -tilt });
      Wn += `<path d="${pathD(wob(mapPts(wsp, [[0.44, -0.38], [0.34, -0.2], [0.2, -0.1], [0.04, -0.12], [-0.07, -0.22], ...rag(-0.84, -0.08, 0.48, 8)]), 0.15))}" fill="${pc}"/>`;
    }
  }
  B += Wn;
  out += `<g transform="${bodyT}">${B}</g>`;
  if (c.band && !P.tuck) [].concat(c.band).forEach((bd, bi) => { // a breast band cut round just below the head's rim and kept on the body, so the big round head never hides it (splendid fairywren); a list draws several (a nape collar too)
    if (P.bandOff && P.bandOff.includes(bi)) return; // P.bandOff: indices of bands a pose leaves out (a sunk head would ring itself in a second dark collar) (default none)
    const { c: bc, gap = 0, gc = c.body } = bd, a = (P.mode === 'cling' && bd.ca) || bd.a || [40, 140], N = 16, w = (bd.w ?? 3.2) * (P.bandW || 1); // gap: a strip of gc (the throat colour) between the head's rim and the band; ca: the arc used on the cling rig (default a); P.bandW: a pose that hides the band behind a sunk head widens it
    const arc = (r0, r1) => {
      const o = [], inn = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N, ang = (a[0] + (a[1] - a[0]) * u - tilt) * D2R, k = Math.pow(Math.sin(Math.PI * Math.min(0.999, Math.max(0.001, u))), 0.4);
        o.push([hx + Math.cos(ang) * (R + r1 * k), hy + Math.sin(ang) * (R + r1 * k)]);
        inn.unshift([hx + Math.cos(ang) * (R + r0 * k), hy + Math.sin(ang) * (R + r0 * k)]);
      }
      return pathD([...o, ...inn]);
    };
    out += `<clipPath id="${uid}bd${bi || ''}"><use href="#${uid}bs" transform="${bodyT}"/></clipPath><g clip-path="url(#${uid}bd${bi || ''})">` +
      (gap ? `<path d="${arc(-R * 0.2, gap + 0.4)}" fill="${gc}"/>` : '') + `<path d="${arc(gap ? gap : -R * 0.2, gap + w)}" fill="${bc}"/></g>`;
  });

  // -- head group
  let H = '';
  const hsp = mkSpace(0, 0, R, R, 0);
  H += crestSVG(c.crest, R, P.raise);
  const flare = P.flare || 1;
  for (const m of c.hback || []) H += piece(pathD(wob(mapPts(hsp, m.p.map(([x, y, k]) => [x * (flare > 1 ? 1.05 : 1), y * flare, k])), 0.25)), m.c, { shadow: 1, groupRot: headRot });
  let hold = opts.gift && meta && KEEPSAKES[meta.keepsake.id] ? 'gift' : P.hold;
  if (hold === 'plume') hold = 'plume:' + shade(wc.c, lum(wc.c) < 0.3 ? 0.3 : 0.12);
  if (P.tuck) hold = null;
  const gape = Math.max(P.gape, hold ? (bill0.L > 1.5 ? 0.12 : 0.34) : 0);
  let bill = billSVG(c.bill || {}, R, gape, uid);
  let holdG = null; // where the held thing sits (global), for marks drawn round it
  if (hold) {
    const hook = bill0.hook || 0, u = hook ? 0.5 : (bill0.L > 1 ? 0.86 : 0.74);
    const px_ = (0.92 + bill0.L * u) * R, py_ = ((bill0.y ?? 0.12) + (bill0.droop || 0) * u + (hook ? hook * 0.5 : 0.03)) * R;
    { const [gx, gy] = rot(P.flipHead ? -px_ : px_, py_, headRot); holdG = [hx + gx, hy + gy]; }
    const inner = hold === 'gift' ? heldSVG('gift:' + keepsakeBody(meta.keepsake.id, uid + 'k'), 1) : heldSVG(hold, Math.max(0.8, R / 16));
    bill = `<g transform="translate(${f(px_)} ${f(py_)})">${inner}</g>` + bill;
  }
  const front = c.bill && c.bill.front;
  if (!front) H += bill;
  const hk = c.hk || [1, 1];
  const headD = pathD(blobPts(0, 0, R * hk[0], R * 0.97 * hk[1], 0, 12, 0.018));
  const offNp = (m) => NOPROPS && m.off.includes(pose + '/np'); // a mark's off may name a pose as 'pose/np': hidden in that pose only when drawn without props (the porch's head-down peck, not the journal's upright signature peck)
  const hMarks = c.hm && c.hm.some((m) => m.off) ? c.hm.filter((m) => !(m.off && (m.off.includes(pose) || offNp(m)))) : c.hm; // a head mark's off: the poses that hide it, as for body marks (default none)
  H += piece(headD, hc, { shadow: 1, groupRot: headRot, id: uid + 'h' }) + marksSVG(hsp, hMarks, uid + 'h') + outline(uid + 'h');
  if (c.hedge) { const [ec, ex, ey = -2, ew = 3, eh = 4] = c.hedge; H += `<clipPath id="${uid}he"><rect x="${f(ex * R)}" y="${f(ey * R)}" width="${f(ew * R)}" height="${f(eh * R)}"/></clipPath><use href="#${uid}hs" fill="none" stroke="${ec}" stroke-width="${f(LOD ? 1.4 : 1)}" clip-path="url(#${uid}he)"/>`; } // hedge [colour, x, y]: the head's cut edge from x (and y) forward drawn in the face colour's own edge, so a bright face reaches the rim without a grey ring round it (default: one edge all round); w, h: the stretch only that wide and tall (head radii) (a pale nape patch biting into a black head's outline at the back) (default 3, 4)
  const ruffC = c.ruff || (Array.isArray(c.hm && c.hm[0]) && c.hm[0][2] < -0.6 ? c.hm[0][0] : hc); // ruff: the crown colour when the cap is a cut shape
  if (P.ruffle && !c.crest && !c.noTuft && !P.tuck && c.kind !== 'hover') H = `<path d="${pathD(wob([[-0.55 * R, -0.7 * R], [-0.5 * R, -1.08 * R, 1], [-0.3 * R, -0.93 * R], [-0.2 * R, -1.16 * R, 1], [0.02 * R, -0.9 * R]], 0.3))}" fill="${ruffC}" stroke="${c.ruff ? edge(ruffC) : edge(hc)}" stroke-width=".8" stroke-linejoin="round"/>` + H; // not on a hummingbird (kind hover): its crown stays smooth and round, no ear-like tufts; noTuft: a species whose ruffled crown keeps its smooth round outline too (default off)
  if (P.blush && !c.dark && !c.noBlush) H += `<ellipse cx="${f(0.2 * R)}" cy="${f(0.34 * R)}" rx="${f(0.2 * R)}" ry="${f(0.13 * R)}" fill="#f0817a" opacity=".42"/>`; // noBlush: a species whose face patch must stay clean (default off)
  if (front) H += bill;
  H += eyeSVG(c.eye, R, P.eye, c.dark, P.eye === 'open' ? face : {});
  const hatArt = opts.hat && Object.prototype.hasOwnProperty.call(HAT_ART, opts.hat) ? HAT_ART[opts.hat] : null;
  if (hatArt && !P.tuck) {
    // the hat stays upright on top of the head whatever the head does: its seat goes to the point of the crown that is
    // highest in the scene right now (not the head's own top, which slides to the back when a bird throws its head
    // back to sing), and it is turned back level. It answers the pose: tipped forward to peck, squashed in a fluff; a
    // little bigger than life so it reads at porch size
    const m = P.flipHead ? -1 : 1, d = 0.6 * R;
    // a head thrown back (bill up) takes the hat back with it part of the way, tipped back and toward the tail (Monti)
    const tipBack = headRot < 0 ? 0.55 : 0, rest = headRot * (1 - tipBack), th = (rest * Math.PI) / 180;
    const poseLean = pose === 'peck' ? 14 : 0, sq = pose === 'fluff' ? ' scale(1.1 .86)' : '';
    const seat = `translate(${f(-Math.sin(th) * d * m)} ${f(-Math.cos(th) * d)}) rotate(${f(-rest * m + poseLean)})`;
    H += `<g transform="${seat} scale(1.12)${sq} translate(0 ${f(d)})">${hatArt(R, { lift: c.crest ? 0.12 : 0, dx: c.crest ? 0.3 : 0.1, id, uid, deep: reddish(c.body) || reddish(hc) })}</g>`;
  }   // a holiday hat for a visitor (porch only)
  const headT = `translate(${f(hx)} ${f(hy)}) rotate(${f(headRot)})${P.tuck || P.flipHead ? ' scale(-1 1)' : ''}`;
  const headG = `<g transform="${headT}">${H}</g>`;
  if (c.hlow && !P.tuck && !P.sink) out += `<clipPath id="${uid}hl"><use href="#${uid}bs" transform="${bodyT}"/></clipPath><g clip-path="url(#${uid}hl)"><g transform="${headT}">${c.hlow.filter((m) => !(m.off && (m.off.includes(pose) || offNp(m) || (P.flipHead && m.off.includes('flip'))))).map((m) => markSVG(hsp, m)).join('')}</g></g>`; // hlow: head-space marks carried on down over the body under the head (clipped to the body), so a throat patch can hang below the round head with a straight lower edge and move with the head; a mark's off: the poses that hide it, 'flip' also whenever the head is turned round (a nape patch that would land on the throat) (default none)
  out += headG;
  if (c.merge && !LOD) [].concat(c.merge).forEach((mg, mi) => { // a big head that grows out of the body (kookaburra): over the body, the head's lower rim is painted out in its own colour, so no circle sits pasted on the breast; merge.x: only from there forward (the song thrush's pale throat into its pale breast); x1: only up to there (default 4 head radii on from x); a list paints several stretches of the rim, each in its own colour (a white throat into a white breast in front, a brown nape into a brown back behind)
    if (mg.off && (mg.off.includes(pose) || offNp(mg))) return; // off: the poses that leave this stretch unpainted (a throat colour that only shows while the throat patch is drawn) (default none)
    const mid = uid + 'hj' + (mi || ''), y0 = (mg.y ?? 0.12) * R, x0 = (mg.x ?? -2) * R, xw = mg.x1 != null ? (mg.x1 - (mg.x ?? -2)) * R : 4 * R;
    const rect = `<clipPath id="${mid}l"><rect x="${f(x0)}" y="${f(y0)}" width="${f(xw)}" height="${f(mg.y1 != null ? (mg.y1 - (mg.y ?? 0.12)) * R : 3 * R)}"/></clipPath>`;
    if (mg.hl && c.hlow) { // hl: the rim painted out with the hlow marks themselves rather than one colour, so a throat pattern runs across the head's rim unbroken (a dark stripe crossing it on a slant) (default one colour)
      const hl = c.hlow.filter((m) => !(m.off && (m.off.includes(pose) || offNp(m) || (P.flipHead && m.off.includes('flip'))))).map((m) => markSVG(hsp, m)).join('');
      out += `<clipPath id="${mid}"><use href="#${uid}bs" transform="${bodyT}"/></clipPath><g clip-path="url(#${mid})"><g transform="${headT}">${rect}<mask id="${mid}m" maskUnits="userSpaceOnUse" x="${f(-2 * R)}" y="${f(-2 * R)}" width="${f(4 * R)}" height="${f(4 * R)}"><path d="${headD}" fill="none" stroke="#fff" stroke-width="3.2" clip-path="url(#${mid}l)"/></mask><g mask="url(#${mid}m)">${hl}</g></g></g>`;
      return;
    }
    out += `<clipPath id="${mid}"><use href="#${uid}bs" transform="${bodyT}"/></clipPath><g clip-path="url(#${mid})"><g transform="${headT}">${rect}<path d="${headD}" fill="none" stroke="${mg.c || hc}" stroke-width="3.2"${mg.o ? ` stroke-opacity="${mg.o}"` : ''} clip-path="url(#${mid}l)"/></g></g>`;
  });

  if (P.tailOver) out += `<g transform="${bodyT}">${tailS}</g>`;
  if (P.tuck) { // a few back feathers over the bill
    const [tx, ty] = rot(-tipL[0], tipL[1], headRot), bx_ = hx + tx, by_ = hy + ty;
    const [mx, my] = rot(-(0.92 + bill0.L * 0.35) * R, tipL[1], headRot);
    const ang = Math.atan2(ty, tx) / D2R;
    const big = bill0.L > 0.9;
    const col = c.mantle || shade(c.body, -0.08), q = Math.max(5, R * 0.36);
    const fe = (x, y, a, s) => { const sp = mkSpace(x, y, q * s, q * s, a); return piece(pathD(wob(mapPts(sp, [[-1.5, -0.2], [-0.5, -0.75], [0.7, -0.5], [1.2, 0.1, 1], [0.5, 0.6], [-0.6, 0.75], [-1.5, 0.5]]), 0.25)), col, { shadow: 1 }); };
    if (!big) { const [ux, uy] = rot(-(0.92 + bill0.L * 0.75) * R - q * 0.55, tipL[1] + q * 0.35, headRot); out += fe(hx + ux, hy + uy, ang + 12, 1); }
  }

  // -- species / pose effects (bird coordinates, so they mirror with the bird)
  for (const fx of P.fx || []) {
    if (fx === 'tick') fxS += arcsAt(tailBase[0], tailBase[1], tailLen * 0.92, tailAng + 7, tailAng + 20, 2, 3.5) + arcsAt(tailBase[0], tailBase[1], tailLen * 0.92, tailAng - 7, tailAng - 20, 2, 3.5);
    else if (fx === 'pump' || fx === 'surprise') fxS += arcsAt(tailBase[0], tailBase[1], tailLen * 0.8, tailAng + 9, tailAng + 24, 2, 3.5) + (fx === 'surprise' ? arcsAt(tailBase[0], tailBase[1], tailLen * 0.8, tailAng - 9, tailAng - 22, 2, 3.5) : '');
    else if (fx === 'snap') fxS += arcsAt(tailBase[0], tailBase[1], tailLen * 1.5, tailAng + 34, tailAng + 50, 2, 3) + arcsAt(tailBase[0], tailBase[1], tailLen * 1.5, tailAng - 34, tailAng - 50, 2, 3);
    else if (fx === 'bounce' || fx === 'dip') { // the path it has just flown
      const tt = [tailBase[0] + Math.cos(tailAng * D2R) * (tailLen + 5), tailBase[1] + Math.sin(tailAng * D2R) * (tailLen + 5)];
      const d = fx === 'bounce' ? `M${f(tt[0])} ${f(tt[1])}q-5 -11 -11 -1q-5 -9 -10 0` : `M${f(tt[0])} ${f(tt[1])}q-8 11 -24 0`;
      fxS += `<path d="${d}" ${MO} stroke-dasharray="0.1 3.6" stroke-width="1.700"/>`;
      ext.push(fx === 'bounce' ? [tt[0] - 22, tt[1] - 8] : [tt[0] - 25, tt[1] + 7], tt);
    } else if (fx === 'whirr') {
      for (const w of [F.near, F.far]) { const sp = flySp(w), q = sp.map(0, 0), g = B2G(q[0], q[1]), a = w[2] - tilt; fxS += arcsAt(g[0], g[1], sSpan * w[3] * 1.14, a - 30, a - 16, 1) + arcsAt(g[0], g[1], sSpan * w[3] * 1.14, a + 16, a + 30, 1); }
    }
    else if (fx === 'twig' && tipG) { // the blossom twig it is stripping
      const [x, y] = tipG;
      back += `<path d="M${f(x - 10)} ${f(y - 9)}Q${f(x + 6)} ${f(y - 3)} ${f(x + 26)} ${f(y - 12)}" fill="none" stroke="#7a5a3a" stroke-width="2.200" stroke-linecap="round"/>` +
        [[14, -7], [22, -12], [-5, -9]].map(([dx, dy]) => `<circle cx="${f(x + dx)}" cy="${f(y + dy - 2.5)}" r="2.600" fill="#f6c3cf" stroke="#b8607a" stroke-width=".7"/>`).join('');
    } else if (fx === 'berrytwig' && tipG) { // a rowan twig held out in front of the bill: a bunch of berries on it, one already plucked
      const [x, y] = tipG, col = String(P.hold || '').split(':')[1] || '#e2502a';
      back += `<path d="M${f(x + 4)} ${f(y - 24)}Q${f(x + 10)} ${f(y - 12)} ${f(x + 9)} ${f(y - 2)}M${f(x + 7.5)} ${f(y - 13)}q${f(6)} -3 ${f(12)} -2" fill="none" stroke="#7a5a3a" stroke-width="1.6" stroke-linecap="round"/>` +
        `<path d="M${f(x + 6)} ${f(y - 19)}c-6 -3 -9 1 -10 4c4 1 8 0 10 -4Z" fill="#7ea050" stroke="#4f6e2e" stroke-width=".7"/>` +
        [[9, 0], [13, -3], [12.5, 2.5], [16.5, 0.5], [19, -11]].map(([dx, dy]) => (String(P.hold).split(':')[2] === 'w' ? WARTY(x + dx, y + dy, 2.7, col) : `<circle cx="${f(x + dx)}" cy="${f(y + dy)}" r="2.700" fill="${col}" stroke="${shade(col, -0.4)}" stroke-width=".7"/>`)).join('');
    } else if (fx === 'suet' && tipG) { // a suet cake in its wire cage, hung on the trunk where the bill meets it
      const [x, y] = tipG, x0 = x - 1.6, w = 12, h = 13, y0 = y - h * 0.45;
      back += `<rect x="${f(x0)}" y="${f(y0)}" width="${w}" height="${h}" rx="1.2" fill="#f1e3c0" stroke="#a89468" stroke-width=".8"/>` +
        [[3, 3, '#6b4526'], [8, 5, '#c8553d'], [5, 9, '#8a6a3a'], [9.5, 10.5, '#6b4526']].map(([dx, dy, col]) => `<circle cx="${f(x0 + dx)}" cy="${f(y0 + dy)}" r=".9" fill="${col}"/>`).join('') +
        `<path d="M${f(x0)} ${f(y0 + h / 3)}h${w}M${f(x0)} ${f(y0 + (2 * h) / 3)}h${w}M${f(x0 + w / 3)} ${f(y0)}v${h}M${f(x0 + (2 * w) / 3)} ${f(y0)}v${h}" stroke="#5a5a5c" stroke-width=".6" opacity=".8"/><rect x="${f(x0)}" y="${f(y0)}" width="${w}" height="${h}" rx="1.2" fill="none" stroke="#4a4a4c" stroke-width="1"/>` +
        `<path d="M${f(x0 + w / 2)} ${f(y0)}v-4" stroke="#4a4a4c" stroke-width=".9"/>`;
      fxS += [[-3, 6, '#f1e3c0'], [-5, 10, '#f1e3c0'], [-2, 13, '#c8553d']].map(([dx, dy, col]) => `<circle cx="${f(x + dx)}" cy="${f(y + dy)}" r="1" fill="${col}" stroke="#a89468" stroke-width=".4"/>`).join(''); // crumbs falling below the bill
    } else if (fx === 'berries' && tipG) {
      const col = String(P.hold || '').split(':')[1] || '#e2502a';
      for (const [dx, dy] of [[7, 0], [12.5, -1], [10, -4.5]]) back += `<circle cx="${f(Math.min(tipG[0] + dx, 104))}" cy="${f(GROUND - 2.6 + dy * 0.9)}" r="2.900" fill="${col}" stroke="${shade(col, -0.4)}" stroke-width=".7"/>`;
    }
    else if (fx === 'shake') {
      const q = Math.max(rx, ry) + 5;
      fxS += arcsAt(cx, cy, q, 150, 205, 2) + arcsAt(cx, cy, q, 222, 262, 2) + arcsAt(hx, hy, R + 5, -70, -20, 2);
      for (const [dx, dy, r] of [[-q - 9, -ry * 0.9, -50], [-q * 0.4, -q - 12, 20]]) fxS += `<g transform="translate(${f(cx + dx)} ${f(cy + dy)}) rotate(${r})"><path d="M0 0C-2.500 -3 -2 -7 0 -9C2 -7 2.500 -3 0 0Z" fill="${shade(c.body, 0.35)}" stroke="${edge(c.body)}" stroke-width=".6"/></g>`;
    } else if (fx === 'splash') {
      back += `<ellipse cx="${FEET_X + 1}" cy="${GROUND + 0.5}" rx="${f(rx * 1.25)}" ry="3.200" fill="#a9d8ec" stroke="#5a9cc0" stroke-width=".8"/><path d="M${f(FEET_X - rx * 0.7)} ${GROUND + 0.5}h${f(rx * 0.5)}" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".8"/>`;
      for (const [dx, dy, r] of [[-rx - 7, -ry * 0.2, -40], [-rx - 2, -ry - 9, -20], [rx * 0.2, -ry - 15, 8], [rx + 9, ry * 0.5, 50], [-rx - 12, ry * 0.5, -70]]) fxS += `<path d="M0 -3.500C2 -1 2.400 .6 2.400 1.600A2.400 2.400 0 0 1 -2.400 1.600C-2.400 .6 -2 -1 0 -3.500Z" transform="translate(${f(cx + dx)} ${f(cy + dy)}) rotate(${r})" fill="#a9d8ec" stroke="#5a9cc0" stroke-width=".6"/>`;
    } else if (fx === 'dust' || fx === 'dustLite') { // dustLite: just the flung puffs and specks, no mound underfoot
      const puff = (x, y, k) => `<path d="M${f(x - 6 * k)} ${f(y)}c${f(-4 * k)} 0 ${f(-4 * k)} ${f(-5 * k)} 0 ${f(-5 * k)}c0 ${f(-5 * k)} ${f(7 * k)} ${f(-5 * k)} ${f(7 * k)} ${f(-1 * k)}c${f(5 * k)} ${f(-2 * k)} ${f(7 * k)} ${f(6 * k)} ${f(1 * k)} ${f(6 * k)}Z" fill="#e3cfa8" stroke="#a88f62" stroke-width=".7" stroke-linejoin="round"/>`;
      if (fx === 'dust') back += `<ellipse cx="${FEET_X + 1}" cy="${GROUND + 0.5}" rx="${f(rx * 1.3)}" ry="3" fill="#d9c298" stroke="#a88f62" stroke-width=".7"/>` + puff(cx - rx - 6, GROUND - 2, 1.2);
      if (fx === 'dust' && P.scrape) fxS += `<path d="M${f(cx - rx * 1.15)} ${f(GROUND + 1)}C${f(cx - rx * 0.8)} ${f(GROUND - 5)} ${f(cx + rx * 0.7)} ${f(GROUND - 5.5)} ${f(cx + rx * 1.1)} ${f(GROUND + 1)}Z" fill="#dcc59c" stroke="#a88f62" stroke-width=".7" stroke-linejoin="round"/><path d="M${f(cx - rx * 0.6)} ${f(GROUND - 2.4)}q${f(rx * 0.4)} -1.6 ${f(rx * 0.8)} -.4" fill="none" stroke="#f2e4c4" stroke-width="1" stroke-linecap="round"/>`; // P.scrape: the lip of the scrape it lies in, over its belly
      fxS += puff(cx + rx * 0.9, GROUND, 0.9) + (P.scrape ? puff(cx - rx - 6, cy - ry - 4, 0.7) : puff(cx - rx - 12, GROUND - 13, 0.7)) + `<g fill="#a88f62"><circle cx="${f(cx - rx - 3)}" cy="${f(cy - ry * 0.6)}" r=".9"/><circle cx="${f(cx - rx * 0.5)}" cy="${f(cy - ry - 6)}" r=".9"/><circle cx="${f(cx + rx + 5)}" cy="${f(cy + 2)}" r=".9"/><circle cx="${f(cx - rx - 9)}" cy="${f(cy - ry * 1.1)}" r=".7"/></g>`; // belly-down in a scrape (P.scrape), the small flung puff rides up above the tail: down low it sits on the tail like a sticker
    } else if (fx === 'rays') {
      const x = cx - rx * 0.2, y = cy - ry - sChord * 0.9 - 4;
      fxS += `<path d="M${f(x - 20)} ${f(y - 6)}l7 6M${f(x - 8)} ${f(y - 12)}l3 8M${f(x - 26)} ${f(y + 6)}l8 3" fill="none" stroke="#f0b93a" stroke-width="2" stroke-linecap="round"/>`;
    }
    else if (fx === 'scold' && tipG && !LOD) { // the wren's churring scold: short sharp ticks fanned out ahead of the bill
      const [x, y] = tipG;
      fxS += `<path d="M${f(x + 4)} ${f(y - 6)}l4 -4.500M${f(x + 6)} ${f(y)}h6M${f(x + 4)} ${f(y + 6)}l4 4.500" fill="none" stroke="${INK}" stroke-opacity=".7" stroke-width="1.500" stroke-linecap="round"/>`;
    }
    else if (fx === 'wag') { // swish lines either side of the fanned tail
      fxS += arcsAt(tailBase[0], tailBase[1], tailLen * 1.08, tailAng + 30, tailAng + 44, 2, 3.4) + arcsAt(tailBase[0], tailBase[1], tailLen * 1.08, tailAng - 30, tailAng - 44, 2, 3.4);
    } else if (fx === 'gang') { // an apostlebird is never alone: two of the gang behind it, shouting along
      const pal = (x, y, k, op) => `<g transform="translate(${f(x)} ${f(y)}) scale(${k})" opacity="${op}"><path d="M-8 -2L-26 3L-25 8L-7 4Z" fill="#2c2a2c" stroke="#161416" stroke-width=".8" stroke-linejoin="round"/>` +
        `<ellipse cx="0" cy="0" rx="12" ry="8.500" transform="rotate(-14)" fill="${c.body}" stroke="${edge(c.body)}" stroke-width=".9"/><path d="M5 -3C1 -7 -9 -6 -12 1C-6 3 1 2 5 -3Z" fill="#523824" stroke="#2e1e12" stroke-width=".8"/>` +
        `<path d="M14 -12L22 -11.500L14 -7Z" fill="#24201e"/><path d="M14 -9.500L21 -6L14 -7.500Z" fill="#24201e"/><circle cx="9" cy="-10" r="7" fill="${c.body}" stroke="${edge(c.body)}" stroke-width=".9"/><circle cx="11.500" cy="-11" r="1.500" fill="#231c19"/><circle cx="11" cy="-11.500" r=".55" fill="#fff"/>` +
        `<path d="M8 8V15M2 7V15M6 15h4M0 15h4" stroke="#2a2624" stroke-width="1.300" stroke-linecap="round"/>` +
        `<path d="M25 -15l4 -3M26 -10h5M25 -5l4 2" fill="none" stroke="#c8553d" stroke-width="1.400" stroke-linecap="round"/></g>`;
      back = `<g transform="translate(${2 * (FEET_X + 35)} 0) scale(-1 1)">${pal(FEET_X + 35, GROUND - 8.5, 0.56, 1)}</g>` + back; fxS += pal(FEET_X - 37, GROUND - 7.5, 0.5, 1); // one answering back from behind, one shouting along in front
    }
    else if (fx === 'banana' && tipG) { // a half banana pushed onto a nail in the post, peel on, its cut end pecked hollow where the bill goes in (Hoffmann's woodpecker at a lodge's fruit feeder)
      const [x, y] = tipG, x0 = Math.max(x - 1, postX + 1);
      back += `<path d="M${f(x0)} ${f(y + 6)}C${f(x0 + 3)} ${f(y - 4)} ${f(x0 + 3)} ${f(y - 14)} ${f(x0 - 1)} ${f(y - 22)}L${f(x0 + 2)} ${f(y - 23)}C${f(x0 + 9)} ${f(y - 14)} ${f(x0 + 10)} ${f(y - 2)} ${f(x0 + 7)} ${f(y + 6)}Z" fill="#f2d24a" stroke="#9a7a1c" stroke-width=".9" stroke-linejoin="round"/>` +
        `<path d="M${f(x0 + 4)} ${f(y - 18)}C${f(x0 + 6.5)} ${f(y - 10)} ${f(x0 + 6.5)} ${f(y - 2)} ${f(x0 + 5)} ${f(y + 4)}" fill="none" stroke="#c8a22a" stroke-width=".8" stroke-linecap="round"/><path d="M${f(x0 - 0.5)} ${f(y - 22)}l1.5 -3.5l2 .6l-.5 3.6Z" fill="#5a4a2a"/>` +
        `<ellipse cx="${f(x0 + 3.5)}" cy="${f(y + 6)}" rx="3.600" ry="1.600" fill="#f8ecc4" stroke="#9a7a1c" stroke-width=".8"/><ellipse cx="${f(x0 + 3.2)}" cy="${f(y + 5.6)}" rx="1.800" ry=".8" fill="#e2c890"/>` +
        `<circle cx="${f(x0 + 3)}" cy="${f(y - 8)}" r="1" fill="#7a7068" stroke="#4a4440" stroke-width=".5"/>`;
      fxS += [[2, 11, '#f8ecc4'], [-2, 14, '#f8ecc4']].map(([dx, dy, col]) => `<circle cx="${f(x0 + dx)}" cy="${f(y + dy)}" r=".9" fill="${col}" stroke="#b89a50" stroke-width=".4"/>`).join(''); // crumbs of banana falling
    } else if (fx === 'mob' && !NOPROPS) { // what a miner colony mobs: a hawk (a brown falcon) gliding over, small and high in the sky behind it, and the miner piping its alarm up at it
      const hk = '#6a5240', he = '#3e2e22';
      fxS += `<g transform="translate(${FEET_X + 11} ${GROUND - 80}) scale(-.85 .85) rotate(-6)">` + // flying back over the miner's head, into the wind of its alarm calls
        `<path d="M1 -1.200C-.5 -5 -2.500 -9 -4.500 -12.500L-5.200 -11.200L-6.200 -12.400L-6.800 -10.800L-7.800 -11.600L-7.600 -9.600C-6.800 -6.600 -5.600 -3.800 -4 -1.200Z" fill="${shade(hk, -0.12)}" stroke="${he}" stroke-width=".7" stroke-linejoin="round"/>` + // the far wing raised, its fingered tip
        `<path d="M-8 -.8L-15 -2.800L-15.600 .4L-15 3L-8 1.200Z" fill="${hk}" stroke="${he}" stroke-width=".7" stroke-linejoin="round"/>` + // the tail
        `<path d="M-9 0C-8 -2.200 -2 -2.600 4 -2.200C7 -2 9 -1.400 9.600 0C9 1.400 7 2 4 2.200C-2 2.600 -8 2.200 -9 0Z" fill="${hk}" stroke="${he}" stroke-width=".7"/><path d="M-6 1.200C-2 2 3 2 7 1.200" fill="none" stroke="#a88a6a" stroke-width="1" stroke-linecap="round"/>` + // the body, its pale underside
        `<circle cx="8.600" cy="-.6" r="2.300" fill="${hk}" stroke="${he}" stroke-width=".7"/><path d="M10.600 -1.200L12.400 -.4L10.800 .6Z" fill="#c8b48a" stroke="${he}" stroke-width=".5" stroke-linejoin="round"/><circle cx="9.300" cy="-1.100" r=".55" fill="#1e1612"/>` + // the hooked head
        `<path d="M1.500 1C0 4.500 -2.200 8.500 -5 11.600L-5.400 10.200L-6.600 11.200L-6.900 9.500L-8 10L-7.400 8.200C-6.200 5.800 -5.200 3.400 -4.200 1.200Z" fill="${hk}" stroke="${he}" stroke-width=".7" stroke-linejoin="round"/><path d="M-.6 2.200C-1.600 4.200 -2.800 6.200 -4.200 8" fill="none" stroke="#a88a6a" stroke-width=".9" stroke-linecap="round"/></g>`; // the near wing, a pale band on it
    } else if (fx === 'seeds' && tipG && !NOPROPS) { // a few fallen seeds scattered on the bare ground round the bill, and a little tuft of dry grass gone to seed leaning in over them (a parrot feeding on the ground)
      const [x] = tipG, y = GROUND;
      back += `<path d="M${f(x + 6)} ${f(y + 1)}Q${f(x + 5)} ${f(y - 7)} ${f(x + 1)} ${f(y - 13)}M${f(x + 8)} ${f(y + 1)}Q${f(x + 9)} ${f(y - 8)} ${f(x + 11)} ${f(y - 13)}M${f(x + 7)} ${f(y + 1)}Q${f(x + 6.5)} ${f(y - 9)} ${f(x + 6)} ${f(y - 16)}" fill="none" stroke="#c8a860" stroke-width="1" stroke-linecap="round"/>` +
        [[1, -13, -38], [11, -13, 30], [6, -16, -6]].map(([dx, dy, r]) => `<ellipse cx="${f(x + dx)}" cy="${f(y + dy)}" rx="1" ry="2.500" transform="rotate(${r} ${f(x + dx)} ${f(y + dy)})" fill="#d8bc78" stroke="#9a7c3a" stroke-width=".5"/>`).join('');
      fxS += [[-6.5, 0.3, 30, '#a88a4a'], [-3, -0.5, -25, '#c2a05a'], [1.5, 0.6, 70, '#a88a4a'], [-10.5, 1, 10, '#c2a05a'], [-1, 1.4, -60, '#a88a4a'], [-8, -0.8, 50, '#a88a4a']].map(([dx, dy, r, col]) => `<ellipse cx="${f(x + dx)}" cy="${f(y + dy)}" rx="1.100" ry=".6" transform="rotate(${r} ${f(x + dx)} ${f(y + dy)})" fill="${col}"/>`).join('');
    }
    else if (fx === 'tug' && holdG) { // the tug of war: little shake marks either side of what it is pulling (a hanging worm, a straw along the bill)
      const k = Math.max(0.8, R / 16), dn = String(P.hold).startsWith('worm'), a = dn ? 90 : headRot - 24, [ox, oy] = dn ? [0, 5.5 * k] : rot(4 * k, 0, a), r = (dn ? 5.5 : 6) * k, sp = dn ? [28, 62] : [72, 108];
      fxS += arcsAt(holdG[0] + ox, holdG[1] + oy, r, a - sp[1], a - sp[0], 2, 2.6) + arcsAt(holdG[0] + ox, holdG[1] + oy, r, a + sp[0], a + sp[1], 2, 2.6);
    }
    else if (fx === 'kick') { // the towhee's double-footed scratch: leaf litter flung out behind it
      for (const [dx, dy, r, col] of [[-16, -6, -30, '#b07a3a'], [-23, -14, 40, '#8a5a2c'], [-12, -15, 110, '#c99a4e'], [-27, -3, -70, '#9a6a34']]) fxS += `<path d="M0 -3.200C2.600 -2 2.600 2 0 3.200C-2.600 2 -2.600 -2 0 -3.200Z" transform="translate(${f(FEET_X + dx)} ${f(GROUND + dy)}) rotate(${r})" fill="${col}" stroke="${shade(col, -0.45)}" stroke-width=".6"/>`;
      fxS += `<path d="M${FEET_X - 6} ${GROUND - 2}q-5 -2 -8 -7M${FEET_X - 8} ${GROUND}q-7 0 -12 -4" ${MO}/>`;
    }
    else if (fx === 'ants' && tipG) { // a flicker at an ant hill: a little mound of earth under the bill, ants running off it
      const [x] = tipG, y = GROUND;
      back += `<path d="M${f(x - 11)} ${f(y + 0.5)}C${f(x - 7)} ${f(y - 5)} ${f(x + 5)} ${f(y - 6)} ${f(x + 11)} ${f(y + 0.5)}Z" fill="#b8925e" stroke="#7a5a34" stroke-width=".8" stroke-linejoin="round"/>` +
        [[-4, -2.5], [3, -3.2], [-1, -1]].map(([dx, dy]) => `<circle cx="${f(x + dx)}" cy="${f(y + dy)}" r=".7" fill="#7a5a34"/>`).join('');
      fxS += [[14, -1, 20], [18, -4, -10], [-15, -2, 160]].map(([dx, dy, r]) => `<g transform="translate(${f(Math.min(110, x + dx))} ${f(y + dy)}) rotate(${r})" fill="#2a1f1a"><circle cx="-1.6" r=".8"/><circle r=".6"/><circle cx="1.4" r=".9"/></g>`).join('');
    }
    else if (fx === 'anvil' && holdG && !NOPROPS) { // a song thrush's anvil: a flat stone under the snail in its bill, broken shells scattered round it
      const x = Math.min(104, holdG[0] + 3), y = GROUND;
      back += `<path d="M${f(x - 15)} ${f(y + 0.5)}C${f(x - 15)} ${f(y - 6)} ${f(x - 6)} ${f(y - 8.5)} ${f(x + 2)} ${f(y - 8)}C${f(x + 11)} ${f(y - 7.5)} ${f(x + 15)} ${f(y - 4)} ${f(x + 14)} ${f(y + 0.5)}Z" fill="#b7b2aa" stroke="#6f6a64" stroke-width=".9" stroke-linejoin="round"/>` +
        `<path d="M${f(x - 11)} ${f(y - 5)}C${f(x - 6)} ${f(y - 7)} ${f(x + 2)} ${f(y - 7)} ${f(x + 9)} ${f(y - 5.5)}" fill="none" stroke="#e2ded6" stroke-width="1" stroke-linecap="round"/>`;
      fxS += [[-20, -1, 30], [18, -1.5, -40], [-13, 1, 110]].map(([dx, dy, r]) => `<path d="M-2.600 .8C-2.400 -1.800 1.600 -2.400 2.800 .4L.6 -.2Z" transform="translate(${f(Math.max(4, Math.min(116, x + dx)))} ${f(y + dy)}) rotate(${r})" fill="#e8c46a" stroke="#7a5426" stroke-width=".6" stroke-linejoin="round"/>`).join('');
      fxS += `<path d="M${f(x - 4)} ${f(y - 12)}l-2 -3M${f(x + 2)} ${f(y - 13)}v-3.500M${f(x + 7)} ${f(y - 12)}l2 -3" ${MO}/>`; // knock, knock
    }
    else if (fx === 'litter') { // dry leaf litter lying on the ground round its feet, a little scratched-up hollow behind
      back += `<path d="M${FEET_X - 26} ${GROUND + 1.2}q11 -3.500 22 0" fill="none" stroke="#8a6a44" stroke-width="1" stroke-linecap="round" opacity=".6"/>`;
      for (const [dx, dy, r, col] of [[-30, 1, 8, '#b08a52'], [8, 1.5, -12, '#9a7040'], [16, 0.8, 20, '#c4a060'], [-36, 0.4, -18, '#8e6638'], [24, 1.6, 4, '#a87c46']]) back += `<path d="M-3.600 0C-1.800 -1.600 1.800 -1.600 3.600 0C1.800 1.300 -1.800 1.300 -3.600 0Z" transform="translate(${f(FEET_X + dx)} ${f(GROUND + dy)}) rotate(${r})" fill="${col}" stroke="${shade(col, -0.45)}" stroke-width=".55"/>`;
    }
    else if (fx === 'hop') fxS += `<path d="M${FEET_X - 9} ${GROUND - 1}q-2 -4 -6 -3M${FEET_X + 12} ${GROUND - 1}q2 -4 6 -3M${FEET_X - 3} ${GROUND + 3}h8" ${MO}/>`;
    else if (fx === 'speed') { const x0 = cx - rx - (mode === 'hover' ? 18 : 30), y0 = cy - ry * 0.2; fxS += `<path d="M${f(x0)} ${f(y0)}h10M${f(x0 - 4)} ${f(y0 + 7)}h13M${f(x0 + 2)} ${f(y0 + 14)}h8" ${MO}/>`; }
    else if (fx === 'bob' && c.crest) { const [x, y] = rot(0.95 * R, -1.45 * R, headRot); fxS += arcsAt(hx + x * 0.2, hy + y * 0.2, R * 1.55, headRot - 40, headRot - 18, 2, 3); }
    else if (fx === 'chips' && tipG) {
      const [x, y] = tipG;
      fxS += `<path d="M${f(x - 2)} ${f(y - 5)}l-3 -5M${f(x - 5)} ${f(y - 1)}l-6 -2M${f(x - 3)} ${f(y + 5)}l-4 4" ${MO}/>`;
      for (const [dx, dy, r] of [[-7, -11, 20], [-13, -3, -30], [-9, 9, 50], [-16, -12, 10]]) fxS += `<path d="M-2.400 -1L2.200 -1.500L2.600 1L-1.800 1.600Z" transform="translate(${f(x + dx)} ${f(y + dy)}) rotate(${r})" fill="#e3c692" stroke="#8a6a3a" stroke-width=".6" stroke-linejoin="round"/>`;
    } else if (fx === 'crack' && tipG) {
      const [x, y] = tipG;
      for (const [dx, dy, r] of [[1, 7, 30], [6, 3, -40], [-3, 12, 80]]) fxS += `<path d="M-2.200 0C-1 -1.800 1.500 -1.800 2.400 0Z" transform="translate(${f(x + dx)} ${f(y + dy)}) rotate(${r})" fill="#4a4240" stroke="#1f1a18" stroke-width=".5"/>`;
      fxS += `<path d="M${f(x + 3)} ${f(y - 4)}l4 -3M${f(x + 5)} ${f(y + 0.5)}h4.500" ${MO}/>`;
    } else if (fx === 'toss' && tipG) {
      const [dx, dy] = rot(1, 0, headRot), x = tipG[0] + dx * 3 - 2, y = tipG[1] - 15;
      fxS += `<path d="M${f(tipG[0] - dx * 6)} ${f(tipG[1] - 4)}Q${f(x - 5)} ${f(y - 3)} ${f(x - 1)} ${f(y - 3)}" ${MO} stroke-dasharray="1.500 2.600"/><g transform="translate(${f(x + 2)} ${f(y)})"><circle r="4" fill="#f08a2a" stroke="#a8560e" stroke-width=".8"/><circle cx="-1.200" cy="-1.300" r="1.200" fill="#fff" opacity=".7"/><path d="M0 -4q1 -2.500 3 -3" stroke="#4f8a3a" stroke-width="1.100" fill="none" stroke-linecap="round"/></g>`;
    } else if (fx === 'sparkle') {
      const [x, y] = rot(0.9 * R, 1.05 * R, headRot);
      fxS += star4(hx + x + 6, hy + y + 1, 3.4, '#ffd9ec') + star4(hx + x - 4, hy + y + 8, 2.4, '#ffd9ec') + star4(hx + x + 12, hy + y - 9, 2.2, '#fff');
    } else if (fx === 'down') {
      fxS += `<g transform="translate(${f(cx - rx - 5)} ${f(cy - ry * 0.9)}) rotate(-30)"><path d="M0 0C-2.500 -3 -2 -7 0 -9C2 -7 2.500 -3 0 0Z" fill="${shade(c.body, 0.35)}" stroke="${edge(c.body)}" stroke-width=".6"/><path d="M0 1V-8" stroke="${edge(c.body)}" stroke-width=".5"/></g>`;
    } else if (fx === 'rain') {
      for (const [x, y] of [[30, 34], [84, 44], [96, 66], [22, 70]]) fxS += `<path d="M${x} ${y}c-2 3.500 -2.500 5 0 6.500c2.500 -1.500 2 -3 0 -6.500Z" fill="#9fc8e0" stroke="#5a8fb0" stroke-width=".6" transform="rotate(180 ${x} ${y + 3})"/>`;
    }
  }
  if (P.prop === 'flower' && tipG) {
    const [x, y] = tipG;
    back += `<g transform="translate(${f(x + 1)} ${f(y + 1)}) rotate(${f(headRot - 2)})"><path d="M22 -2C16 3 12 12 12 22" fill="none" stroke="#5a7a3a" stroke-width="1.800" stroke-linecap="round" transform="rotate(${f(-headRot)} 12 0)"/><path d="M-1 -2.500L9 -4.500C13 -5 15 -2 15 0C15 2 13 5 9 4.500L-1 2.500Z" fill="#e2507c" stroke="#8a1c40" stroke-width=".9" stroke-linejoin="round"/><path d="M-1 -2.500C-5 -6 -6 -2 -3.500 0C-6 2 -5 6 -1 2.500Z" fill="#f08aa6" stroke="#8a1c40" stroke-width=".8" stroke-linejoin="round"/></g>`;
  }
  if (P.prop === 'emubush' && tipG) { // a sprig of emu bush (Eremophila) under the bill: the bill pushed from the front into the small lobed mouth of a red tube flower, the tube running on away from the bill in nearly a straight line to its green sepals on a twig of narrow grey-green leaves, a bud beside it
    const a = (headRot + 6) * D2R, dx = Math.cos(a), dy = Math.sin(a), Lt = 11, bow = 0.8;
    const mx0 = tipG[0] - dx * 0.3, my = tipG[1] - dy * 0.3, mx = Math.min(mx0, 106 - (Lt + 0.6) * dx);
    const L2G = (u, v) => [mx + u * dx - v * dy, my + u * dy + v * dx], P2 = (pts) => pts.map(([u, v, k]) => [...L2G(u, v), k]);
    const vb = (u) => bow * Math.sin((Math.PI * u) / Lt), hw = (u) => 1.55 - (u / Lt) * 0.55;
    const tube = [...[0.4, 3, 6, 9, Lt].map((u) => [u, vb(u) - hw(u)]), ...[Lt, 9, 6, 3, 0.4].map((u) => [u, vb(u) + hw(u)])];
    const [sx, sy] = L2G(Lt + 0.6, vb(Lt));
    back += `<path d="M${f(sx + 3)} ${f(sy + 2.4)}C${f(sx - 2)} ${f(sy + 3.4)} ${f(sx - 8)} ${f(sy + 3.6)} ${f(sx - 15)} ${f(sy + 2.6)}" fill="none" stroke="#7a6a52" stroke-width="1.500" stroke-linecap="round"/>` + // the twig
      [[-13, 2.8, -170], [-8, 3.6, -30], [-3, 3.5, 40], [1.5, 2.8, -20]].map(([ox, oy, r]) => `<path d="M0 0C2 -1.200 5 -1.200 7.500 0C5 1 2 1 0 0Z" transform="translate(${f(sx + ox)} ${f(sy + oy)}) rotate(${r})" fill="#9aaa86" stroke="#5e6e4a" stroke-width=".55"/>`).join('') + // narrow grey-green leaves
      `<path d="M${f(sx - 10)} ${f(sy + 3.4)}C${f(sx - 11)} ${f(sy + 0)} ${f(sx - 10.5)} ${f(sy - 2.5)} ${f(sx - 9)} ${f(sy - 4.5)}" fill="none" stroke="#c04040" stroke-width="2" stroke-linecap="round"/><path d="M${f(sx - 11.2)} ${f(sy + 3.4)}l1.300 -2.200l1.300 2.100" fill="#7a9a4a" stroke="#4a6428" stroke-width=".5"/>` + // a bud
      `<path d="M${f(sx - 0.5)} ${f(sy)}L${f(sx + 1.6)} ${f(sy + 2.8)}" stroke="#5e6e4a" stroke-width="1" stroke-linecap="round"/>` + // its stalk
      `<path d="${pathD(P2(tube.map((p, k) => (k === 0 || k === tube.length - 1 ? [...p, 1] : p))))}" fill="#d63a3a" stroke="#7a1a1a" stroke-width=".8" stroke-linejoin="round"/>` + // the tube
      `<path d="${pathD(P2([3, 6, 9].map((u) => [u, vb(u) - hw(u) * 0.45])), false)}" fill="none" stroke="#f08a8a" stroke-width=".8" stroke-linecap="round" opacity=".7"/>` +
      `<path d="${pathD(P2([[Lt - 0.6, vb(Lt) - 1.3, 1], [Lt + 2.2, vb(Lt) - 0.9], [Lt + 2.6, vb(Lt)], [Lt + 2.2, vb(Lt) + 0.9], [Lt - 0.6, vb(Lt) + 1.3, 1]]))}" fill="#7a9a4a" stroke="#4a6428" stroke-width=".6"/>`; // its sepals
    fxS += `<path d="${pathD(P2([[0.6, -1.7, 1], [-0.3, -2.9], [-1.3, -2.5], [-1.0, -1.3, 1], [-1.6, -0.6], [-1.5, 0.4], [-1.0, 1.3, 1], [-1.3, 2.5], [-0.3, 2.9], [0.6, 1.7, 1], [0.8, 0.0]]))}" fill="#e04848" stroke="#7a1a1a" stroke-width=".7" stroke-linejoin="round"/>` + // the small lobed mouth of the flower, the bill in it from the front
      [[-0.8, -1.9], [-0.9, 1.9]].map(([u, v]) => { const [px, py] = L2G(u, v); return `<circle cx="${f(px)}" cy="${f(py)}" r=".35" fill="#8a2030"/>`; }).join('');
  }
  if (P.prop === 'nectar' && tipG) { // a hummingbird saucer feeder under the bill: the oriole perches on its rim and leans over for the sugar water
    const x = Math.min(96, tipG[0] + 2), y = Math.max(GROUND - 4, Math.min(GROUND + 2, tipG[1] + 2.5)), w = 24;
    back += `<path d="M${f(x - 3)} ${f(y - 5)}Q${f(x - 30)} ${f(y - 60)} ${f(x - 22)} ${f(y - 96)}" fill="none" stroke="#6a6460" stroke-width="1" stroke-linecap="round"/>` +
      `<path d="M${f(x - w)} ${f(y)}C${f(x - w)} ${f(y + 9)} ${f(x + w * 0.6)} ${f(y + 9)} ${f(x + w * 0.6)} ${f(y)}Z" fill="#d8303a" stroke="#8a1a22" stroke-width=".9" stroke-linejoin="round"/>` +
      `<ellipse cx="${f(x - w * 0.2)}" cy="${f(y)}" rx="${f(w * 0.8)}" ry="3" fill="#e8505a" stroke="#8a1a22" stroke-width=".9"/>` +
      [x - 14, x].map((px) => `<g transform="translate(${f(px)} ${f(y - 0.6)})"><path d="M0 -2.800C1.600 -2.800 1.600 -.8 2.800 -1C2.800 .6 1.200 .6 1.400 2C0 2.800 -1 1.200 -1.600 2C-2.800 1 -1.600 -.2 -2.600 -1C-2.200 -2.600 -.6 -1.600 0 -2.800Z" fill="#f6d33a" stroke="#a8861a" stroke-width=".6"/><circle r=".8" fill="#8a1a22"/></g>`).join('');
  }
  if (P.prop === 'heliconia' && tipG) { // a lobster-claw heliconia under the hovering bill: red boat-shaped bracts edged yellow up a zigzag stalk, a little yellow flower tube poking from the top one into the bill
    const x = Math.min(102, tipG[0] + 3), y = tipG[1] + 3;
    const claw = (bx, by, d, k = 0.78) => `<path d="M${f(bx)} ${f(by)}C${f(bx + 8 * d * k)} ${f(by + 1 * k)} ${f(bx + 13 * d * k)} ${f(by - 4 * k)} ${f(bx + 14 * d * k)} ${f(by - 10 * k)}C${f(bx + 9 * d * k)} ${f(by - 7 * k)} ${f(bx + 4 * d * k)} ${f(by - 4 * k)} ${f(bx)} ${f(by - 3 * k)}Z" fill="#d8283a" stroke="#7a1420" stroke-width=".9" stroke-linejoin="round"/><path d="M${f(bx + 1 * d * k)} ${f(by - 3.2 * k)}C${f(bx + 5 * d * k)} ${f(by - 4.6 * k)} ${f(bx + 10 * d * k)} ${f(by - 7 * k)} ${f(bx + 13.5 * d * k)} ${f(by - 9.6 * k)}" fill="none" stroke="#f6d23a" stroke-width="1.300" stroke-linecap="round"/>`;
    back += `<path d="M${f(x + 1)} ${f(y + 5)}L${f(x - 1)} ${f(y + 12)}L${f(x + 2)} ${f(y + 19)}L${f(x)} ${f(y + 26)}L${f(x + 2)} ${f(GROUND + 2)}" fill="none" stroke="#5a7a3a" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` +
      claw(x + 1, y + 7, 1) + claw(x - 1, y + 14, -1) + claw(x + 2, y + 21, 1) + claw(x, y + 28, -1) +
      `<path d="M${f(x + 2)} ${f(y + 5)}C${f(x)} ${f(y + 1.5)} ${f(x - 2.5)} ${f(y - 0.5)} ${f(x - 4.5)} ${f(y - 1.5)}" fill="none" stroke="#e8d248" stroke-width="2.200" stroke-linecap="round"/>`;
  }
  if (P.prop === 'sugar' && tipG) { // a china sugar bowl from the breakfast table under the bill, a heap of sugar in it
    const w = P.rim ? 15 : 11, x = P.rim ? FEET_X + 11 : Math.min(116 - w, tipG[0] + w * 0.45), y = P.rim ? GROUND - P.lift : Math.max(GROUND - 16, Math.min(GROUND - 10, tipG[1] + 2.5)); // P.rim: the bird perches on the bowl's near rim (lifted to it by P.lift) and leans in
    back += `<path d="M${f(x - 5)} ${f(GROUND - 2.5)}h10v2.800h-10Z" fill="#e8e3d8" stroke="#8a8478" stroke-width=".7"/>` +
      `<path d="M${f(x - w)} ${f(y)}C${f(x - w)} ${f(y + (GROUND - y) * 0.6)} ${f(x - w * 0.6)} ${f(GROUND - 2.5)} ${f(x - 4)} ${f(GROUND - 2.5)}H${f(x + 4)}C${f(x + w * 0.6)} ${f(GROUND - 2.5)} ${f(x + w)} ${f(y + (GROUND - y) * 0.6)} ${f(x + w)} ${f(y)}Z" fill="#f4f1ea" stroke="#8a8478" stroke-width=".9" stroke-linejoin="round"/>` +
      `<path d="M${f(x - w + 2)} ${f(y + 4)}C${f(x - 4)} ${f(y + 6)} ${f(x + 4)} ${f(y + 6)} ${f(x + w - 2)} ${f(y + 4)}" fill="none" stroke="#4a7ab8" stroke-width="1.300" stroke-linecap="round"/>` +
      `<path d="M${f(x - w + 1)} ${f(y)}Q${f(x)} ${f(y - 4.5)} ${f(x + w - 1)} ${f(y)}Z" fill="#fffdf8" stroke="#c8c2b4" stroke-width=".6"/>` +
      `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(w)}" ry="1.800" fill="none" stroke="#8a8478" stroke-width=".9"/>`;
  }
  out = back + out + fxS;
  // head-down: mirror the clinging bird top to bottom about a line that puts the crown just above the foot of the trunk
  const DN = down ? mS(1, -1, 0, (GROUND + 1 + hy - R * 1.15) / 2) : null;
  if (down) out = postS + `<g transform="${mStr(DN)}">${out}</g>`;

  // -- fit into the box (scale about the feet, or the centre when flying), then hang / mirror
  const fly = mode === 'fly';
  let s = fs * P.fit;
  const shift = (fly || P.dart ? 0 : fdx) + P.dx;
  let M;
  if (fly) { // fit the whole flying bird (wings, tail, trail) into the box
    const ex = Math.hypot(rx * Math.cos(tilt * D2R), ry * Math.sin(tilt * D2R));
    ext.push([cx - ex, cy - hh], [cx + ex, cy + hh + 3], [hx - R * 1.05, hy - R * (c.crest ? 1.25 + (c.crest.len || 0.5) * 0.5 : 1.08)], [hx + R * 1.05, hy + R * 1.05]);
    if (tipG) ext.push(tipG);
    const tw = Math.max(tl.w0 ?? TAIL_DEF.w0, (tl.w1 ?? TAIL_DEF.w1) * P.tailFan);
    const T2G = (x, y) => { const q = rot(x, y, -tailD); return B2G(-rx * 0.8 + q[0], ry * 0.05 + q[1]); };
    ext.push(T2G(-tailLen * 1.04, -tw), T2G(-tailLen * 1.04, tw));
    if (tl.t === 'streamer') ext.push(T2G(-tl.slen, -0.62 * tl.slen - 2), T2G(-tl.slen * 0.6, 4));
    const xs = ext.map((q) => q[0]), ys = ext.map((q) => q[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    s = Math.min(s * (F.cap || 0.94), 108 / (x1 - x0), 106 / (y1 - y0));
    M = mMul(mT(60 - s * (x0 + x1) / 2, 60 - s * (y0 + y1) / 2), [s, 0, 0, s, 0, 0]);
  } else M = mMul(mT(shift, P.dy), mS(s, s, FEET_X, GROUND));
  const wireY = 17;
  if (hang) M = mMul(mT(60 - FEET_X - shift * 0.6, wireY - GROUND), mMul(mR(P.spin || 0, FEET_X + shift, GROUND), mMul(mS(1, -1, 0, GROUND), M)));
  if (flip) M = mMul(mS(-1, 1, VB / 2, 0), M);
  let svg = `<g transform="${mStr(M)}">${out}</g>`;
  const toBox = (x, y) => (DN ? mAp(M, ...mAp(DN, x, y)) : mAp(M, x, y));
  if (hang) { const g = toBox(FEET_X, GROUND); svg = wireSVG(P.wire, wireY, g[0]) + svg; }
  SH = 1;

  // -- extras that must not mirror (call marks, Zs)
  const hB = toBox(hx, hy);
  if (P.call && tipG) {
    const tB = toBox(tipG[0], tipG[1]);
    let dx = tB[0] - hB[0], dy = tB[1] - hB[1];
    const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
    // dx is in the box, after the mirror, so a bird facing left has its bill at -x: read it in the bird's own frame
    // (fw) to tell a bill pointing forward from one thrown back, then send the marks the way the bill points on screen
    const fw = flip ? -1 : 1;
    const sx = dx * fw >= -0.2 ? fw : -fw;
    const facing = hang ? (dx >= 0 ? 1 : -1) : sx;
    const off = hang ? 15 : 7;
    let nx = tB[0] + dx * off + facing * (hang ? 6 : 2), ny = tB[1] + dy * off - (hang ? -3 : 5);
    if (hang && P.flipHead) { nx = tB[0] + facing * 4; ny = tB[1] - 13; } // upright head on a hanging bird: shout up and out over the bill
    else if (P.callAt) { nx = tB[0] + facing * P.callAt[0] * R * s; ny = tB[1] + P.callAt[1] * R * s; } // callAt [ahead, down] (head radii from the bill tip): where a bowing crested bird's call goes, clear of its crest (default: over the head when bowing)
    else if (!hang && dy > 0.45) { nx = hB[0] + facing * R * s * 0.3; ny = hB[1] - R * s * 1.5; } // bowing, bill down: the song rises up over the head, not into the face
    // the marks need about 18 units of room ahead of where they start. A bill near the edge of the box leaves none, and
    // pulling the marks straight back laid them over the bird's own face (the blue jay's shout lines across its eyes):
    // lift them by as much as they are pulled back, so they rise up and away above the bill instead
    const nxIn = Math.max(facing > 0 ? 10 : 28, Math.min(facing > 0 ? 92 : 110, nx));
    if (!hang) ny -= Math.abs(nx - nxIn);
    nx = nxIn; ny = Math.max(P.call === 'gurgle' ? 30 : 24, Math.min(104, ny)); // the gurgle's notes climb highest, so it needs the most headroom
    svg += callSVG(P.call, nx, ny, facing, c.callInk); // callInk: the call marks drawn in the plain dark motion-line ink (default the purple-and-red call colours)
  }
  if (pose === 'sleep' && !opts.noZ) {
    const sx = flip ? -1 : 1;
    let nx = hB[0] + sx * R * 0.9 * s, ny = hB[1] - R * 1.25 * s;
    if (P.mode === 'cling' && ny < 22) { // a head roosting high on the trunk leaves no room above it: the Zz drift off the back of the head instead of onto the crown
      nx = hB[0] - sx * R * 1.45 * s; ny = Math.max(22, hB[1] + R * 0.1 * s);
      svg += ZED(Math.max(8, Math.min(108, nx - 2)), ny - 4, 1) + ZED(Math.max(8, Math.min(108, nx - sx * 7)), ny - 14, 0.75);
      return svg;
    }
    nx = Math.max(12, Math.min(104, nx)); ny = Math.max(22, ny);
    svg += ZED(nx - 2, ny - 4, 1) + ZED(Math.max(8, Math.min(108, nx + sx * 7)), ny - 14, 0.75);
  }
  return svg;
}

/** Feet anchor for a species as fractions of the svg box (useful to stand birds on a perch). */
export function birdAnchor(speciesId, { flip = false } = {}) {
  if (isOwl(speciesId)) return owlAnchor(speciesId, { flip });
  const c = SPECIES[speciesId] || {};
  const x = (FEET_X + ((c.fit && c.fit[1]) || 0)) / VB;
  return { x: flip ? 1 - x : x, y: GROUND / VB };
}

const WARNED = new Set();
function warnOnce(kind, id) {
  const key = kind + ':' + id;
  if (WARNED.has(key)) return;
  WARNED.add(key);
  if (typeof console !== 'undefined') console.error(`[bird art] unknown ${kind} id "${id}" — drawing the "?" placeholder (pass {strict:true} to throw instead)`);
}
function unknownId(kind, id, strict) {
  if (strict) throw new Error(`[bird art] unknown ${kind} id "${id}"`);
  warnOnce(kind, id);
}
/** True when `speciesId` has art (use it to validate ids before drawing). */
export function hasBird(speciesId) { return Object.prototype.hasOwnProperty.call(SPECIES, speciesId) || isOwl(speciesId); }
/** True when `keepsakeId` has art. */
export function hasKeepsake(keepsakeId) { return Object.prototype.hasOwnProperty.call(KEEPSAKES, keepsakeId) || Object.prototype.hasOwnProperty.call(OWL_KEEPSAKES, keepsakeId); }
// Unmistakable placeholder for a mistyped id: a dashed pencil outline with a question mark.
function unknownBird(id, size, flip) {
  const d = 'M34 78C22 70 22 48 40 42C40 28 54 20 66 26C74 30 77 38 76 44L90 50L76 54C76 70 62 84 46 82Z';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VB} ${VB}" width="${size}" height="${size}" class="bird-art bird-art--unknown" data-bird="${String(id).replace(/[^\w-]/g, '')}" data-unknown="1" role="img" aria-label="Unknown bird">` +
    `<g${flip ? ` transform="translate(${VB} 0) scale(-1 1)"` : ''}><path d="${d}" fill="#efe6d2" stroke="#8a7f72" stroke-width="2" stroke-dasharray="5 4" stroke-linejoin="round"/><path d="M48 82V${GROUND}M58 80V${GROUND}" stroke="#8a7f72" stroke-width="2" stroke-dasharray="3 3"/></g>` +
    `<path d="M50 50C50 40 66 40 66 50C66 57 58 56 58 64M58 71v.5" fill="none" stroke="#c8553d" stroke-width="4.500" stroke-linecap="round"/></svg>`;
}

/**
 * birdSVG(speciesId, { pose, size, flip, gift }) -> SVG string.
 * `gift: true` (optional, not in the base contract) draws the bird carrying its own keepsake in its bill.
 * `bath: 'water' | 'dust'` (optional, with `props: false`): the porch piece under the bird. A bathing or dust-bathing
 * species fluffs in its puddle or sand only there; elsewhere without props (a feeder, the cam's dishes) it fluffs up dry.
 * An unknown species id warns once on the console and returns a dashed "?" placeholder (data-unknown="1").
 */
export function birdSVG(speciesId, { pose = 'perch', size = 96, flip = false, gift = false, strict = false, edge, variant, props, morph, bath, hat } = {}) {
  if (morph === 'blue') { if (VARIANTS[speciesId] && VARIANTS[speciesId].blue) variant = 'blue'; morph = undefined; }   // the budgie's blue is its own look
  if (morph && !BIRD_MORPHS.includes(morph)) { if (strict) throw new Error(`[bird art] unknown morph "${morph}"`); morph = undefined; }
  if (isOwl(speciesId)) return owlSVG(speciesId, { pose, size, flip, gift, variant, props, morph, edge, strict });
  const cfg = hasBird(speciesId) ? SPECIES[speciesId] : null;
  if (!cfg) { unknownId('species', speciesId, strict); return unknownBird(speciesId, size, !!flip); }
  if (!BIRD_POSES.includes(pose)) { if (strict) throw new Error(`[bird art] unknown pose "${pose}"`); warnOnce('pose', pose); pose = 'perch'; }
  const uid = 'pb' + (++UID).toString(36);
  const name = (BIRD_BY_ID[speciesId] && BIRD_BY_ID[speciesId].name) || 'Bird';
  const px = Number(size) || 96;
  LOD = px <= 56 ? 1 : 0;
  let inner;
  try {
    inner = build(String(speciesId), cfg, pose, uid, !!flip, { gift, variant, props, morph, bath, hat });
    if (pose === 'sleep' && props !== false && !gift && SIG[speciesId] && SIG[speciesId].huddle) {
      // a roosting huddle (Inca dove): one more dove beside it and one sitting on top of the pair, a little pyramid; the
      // three are drawn smaller so the stack fits the box, the front bird keeps its Zs
      const one = (tag, fl) => build(String(speciesId), cfg, pose, uid + tag, fl, { variant, props: false, noZ: 1 });
      const sx = flip ? -1 : 1;
      inner = `<g transform="translate(${FEET_X} ${GROUND}) scale(.94) translate(${-FEET_X} ${-GROUND})">` +
        `<g transform="translate(${f(-22 * sx)} -2)">${one('l', !flip)}</g>` +
        `<g transform="translate(${f(-10 * sx)} -27)">${one('u', !flip)}</g>` +
        `<g transform="translate(${f(12 * sx)} 0)">${inner}</g></g>`;
    }
  } finally { LOD = 0; }
  // Built-in die-cut edge: a cream rim around the whole silhouette, so small sprites stay readable on any ground
  // even when the caller does not wrap them in `.sticker`. On by default up to 64px; `edge: true/false` forces it.
  if (edge ?? px <= 64) {
    const r = Math.max(2.2, Math.min(5, (VB / px) * 1.5));
    inner = `<filter id="${uid}E" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feMorphology in="SourceAlpha" operator="dilate" radius="${f(r)}" result="d"/><feFlood flood-color="#fffaf0"/><feComposite in2="d" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter><g filter="url(#${uid}E)">${inner}</g>`;
  }
  const vn = variant && VARIANTS[speciesId] && VARIANTS[speciesId][variant] ? variant : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VB} ${VB}" width="${size}" height="${size}" class="bird-art bird-art--${pose}" data-bird="${speciesId}" data-pose="${pose}"${vn ? ` data-variant="${vn}"` : ''}${morph ? ` data-morph="${morph}"` : ''} role="img" aria-label="${name}${vn ? ` (${VARIANTS[speciesId][vn].label})` : ''}${morph ? ` (${morph})` : ''}">${inner}</svg>`;
}

// ───────────────────────── keepsakes ─────────────────────────
const o = (fill, st, w = 1.3) => `fill="${fill}" stroke="${st}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const ln = (st, w = 1.2) => `fill="none" stroke="${st}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const shine = (d, w = 1.6, op = 0.7) => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${op}" stroke-width="${w}" stroke-linecap="round"/>`;
// a little feather lying on the diagonal, coloured base -> tip by hard-edged bands
function featherK(u, stops, st, shaft = '#fff7e6') {
  const g = stops.map(([off, col], i) => `<stop offset="${off}" stop-color="${col}"/>` + (stops[i + 1] ? `<stop offset="${stops[i + 1][0]}" stop-color="${col}"/>` : '')).join('');
  return `<linearGradient id="${u}f" gradientUnits="userSpaceOnUse" x1="14" y1="54" x2="50" y2="10">${g}</linearGradient>` +
    `<path d="M17 50C13 36 24 15 49 9C53 27 42 46 21 52L24 45L17 50Z" fill="url(#${u}f)" stroke="${st}" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="M10 58L47 12" ${ln(shaft, 1.5)}/><path d="M26 30l-5 0M33 22l-5-1M30 42l6 1M38 33l6 0" ${ln(st, 1)} opacity=".55"/>`;
}
const petalK = (c1, c2, st) => `<path d="M32 8C46 18 50 38 33 57C15 40 18 18 32 8Z" ${o(c1, st)} transform="rotate(18 32 32)"/><path d="M33 52C30 40 30 28 33 16" ${ln(c2, 1.4)} transform="rotate(18 32 32)"/><path d="M27 44C24 36 25 27 28 20" ${ln('#fff', 1.6)} opacity=".45" transform="rotate(18 32 32)"/>`;

const KEEPSAKES = {
  acorn_cap: () => `<path d="M34 20c-2-6 1-10 5-12" ${ln('#6b4526', 2.6)}/><path d="M11 40C11 20 53 20 53 40C53 47 11 47 11 40Z" ${o('#a9744a', '#6b4526')}/><path d="M18 30l8 8l8-9l8 9l7-8M14 38l6 5M26 38l7 6l8-6l6 5M26 22l8 7l7-7" ${ln('#6b4526', 1)} opacity=".6"/><ellipse cx="32" cy="42" rx="19" ry="4" ${o('#d6ab7c', '#6b4526', 1.1)}/>`,
  smooth_pebble: () => `<path d="M9 36C9 24 22 18 36 19C49 20 57 27 56 37C55 46 44 50 31 49C18 49 9 45 9 36Z" ${o('#a9a7a3', '#6d6a66')}/><path d="M14 40C22 46 42 47 52 40" ${ln('#8a8783', 2)} opacity=".6"/>${shine('M18 29C24 24 32 23 38 24', 2.4, 0.6)}<circle cx="44" cy="27" r="1.6" fill="#fff" opacity=".6"/>`,
  thistle_fluff: () => `<g ${ln('#b9b2a4', 1)}><path d="M32 46L10 22M32 46L16 14M32 46L24 9M32 46L32 7M32 46L40 9M32 46L48 14M32 46L54 22M32 46L7 32M32 46L57 32"/></g><g fill="#fffdf6" stroke="#b9b2a4" stroke-width=".7"><circle cx="10" cy="22" r="2"/><circle cx="16" cy="14" r="2"/><circle cx="24" cy="9" r="2"/><circle cx="32" cy="7" r="2"/><circle cx="40" cy="9" r="2"/><circle cx="48" cy="14" r="2"/><circle cx="54" cy="22" r="2"/><circle cx="7" cy="32" r="2"/><circle cx="57" cy="32" r="2"/></g><path d="M32 44C35 49 35 55 32 59C29 55 29 49 32 44Z" ${o('#8a6a44', '#5a4228', 1.1)}/>`,
  red_button: () => `<circle cx="32" cy="32" r="22" ${o('#cf2f2a', '#7d1c1a', 1.5)}/><circle cx="32" cy="32" r="15" ${ln('#7d1c1a', 1.2)} opacity=".55"/><g fill="#5a1412"><circle cx="27" cy="27" r="2.6"/><circle cx="37" cy="27" r="2.6"/><circle cx="27" cy="37" r="2.6"/><circle cx="37" cy="37" r="2.6"/></g><path d="M27 27L37 37M37 27L27 37M37 37C42 44 46 44 50 50" ${ln('#f3e6c8', 1.3)}/>${shine('M15 26C17 19 22 15 28 13', 2.2, 0.55)}`,
  bottle_cap: () => { let d = ''; for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.2832, r = i % 2 ? 19.500 : 23; d += (i ? 'L' : 'M') + (32 + Math.cos(a) * r).toFixed(1) + ' ' + (32 + Math.sin(a) * r).toFixed(1); } return `<path d="${d}Z" ${o('#c9ccd0', '#6f7378')} transform="rotate(-12 32 32)"/><circle cx="32" cy="32" r="15" ${o('#8a4a22', '#5a3016', 1.1)}/><path d="m32 22 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z" fill="#f2d79a"/>${shine('M19 24C22 19 27 16 33 16', 2, 0.5)}`; },
  orange_ribbon: () => `<path d="M8 20C18 10 26 30 34 22C42 14 46 30 56 24L57 34C47 40 42 25 35 32C27 40 18 21 9 30Z" ${o('#f28c1c', '#a8560e')}/><path d="M12 22C19 17 25 33 34 27C42 20 47 33 55 29" ${ln('#ffc36b', 1.3)} opacity=".8"/><path d="M56 24l5 1M57 28l5 2M57 32l4 3M8 20l-4 2M8 25l-5 1M9 30l-4 3" ${ln('#a8560e', 1.1)}/><path d="M30 36C34 44 30 50 36 56" ${ln('#f28c1c', 1.6)}/>`,
  spider_silk_thimble: () => `<path d="M19 50L23 20C24 10 40 10 41 20L45 50Z" ${o('#c9ccd0', '#6f7378')}/><path d="M16 50h32v5H16z" ${o('#aeb2b7', '#6f7378')}/><g fill="#8d9197"><circle cx="27" cy="22" r="1.2"/><circle cx="33" cy="20" r="1.2"/><circle cx="38" cy="24" r="1.2"/><circle cx="26" cy="29" r="1.2"/><circle cx="32" cy="28" r="1.2"/><circle cx="38" cy="31" r="1.2"/><circle cx="25" cy="37" r="1.2"/><circle cx="31" cy="36" r="1.2"/><circle cx="38" cy="38" r="1.2"/><circle cx="27" cy="44" r="1.2"/><circle cx="35" cy="44" r="1.2"/></g><path d="M30 12C24 4 36 2 40 7C46 2 54 8 48 13C56 14 52 22 46 19" ${ln('#fff', 1.4)}/><path d="M30 12C24 4 36 2 40 7C46 2 54 8 48 13C56 14 52 22 46 19" ${ln('#b9c2cc', 0.5)}/>`,
  fern_pot_twig: (id) => { // a thumb-sized doormat of chunky fern-pot twigs, lashed with three cross sticks, a moss tuft, one barred tail feather and a pair of tiny wet wren footprints
    const tones = ['#9a6436', '#b57d47', '#8a5a30', '#a87444', '#93602f'];
    let w = '';
    for (let k = 0; k < 5; k++) { // each twig is its own cut-paper stick, ends poking past the mat, a knot or two of bark
      const y = 21 + k * 6.2, l = 6 - (k % 2) * 2.5, r = 58 + (k % 3) * 1.5;
      w += `<path d="M${l} ${y}C${20} ${y - 1.4} ${34} ${y + 1.3} ${r} ${y - 0.4}" ${ln('#4f2f16', 5.4)}/><path d="M${l} ${y}C${20} ${y - 1.4} ${34} ${y + 1.3} ${r} ${y - 0.4}" ${ln(tones[k], 3.6)}/>` +
        `<path d="M${l + 3} ${y - 0.8}C${20} ${y - 2} ${32} ${y - 0.4} ${r - 6} ${y - 1.4}" ${ln('#e2b680', 0.9)} opacity=".7"/><circle cx="${18 + k * 7}" cy="${y + 0.2}" r="1" fill="#4f2f16" opacity=".7"/>`;
    }
    w += `<path d="M58 21l4.500-3.500M58.500 20.600l4.600 .6" ${ln('#7a4a24', 1.4)}/>`; // one twig still forks at the tip
    for (const x of [16, 32, 48]) w += `<path d="M${x} 17C${x + 1.5} 28 ${x - 1.5} 38 ${x + 0.5} 50" ${ln('#3e2412', 3.2)}/><path d="M${x} 17C${x + 1.5} 28 ${x - 1.5} 38 ${x + 0.5} 50" ${ln('#6e4424', 1.8)} stroke-dasharray="4.200 8.200" stroke-dashoffset="${x === 32 ? 6 : 0}"/>`;
    const foot = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 0V-5.500M0 0L-3.600 -4.200M0 0L3.600 -4.200M0 0V3" ${ln('#2e170a', 1.7)} opacity=".8"/></g>`;
    return `<g transform="rotate(-8 32 33)">` +
      `<ellipse cx="32" cy="52" rx="25" ry="3.500" fill="#5e3a1e" opacity=".15"/>${w}` +
      foot(24, 40, -14) + foot(36, 33, 10) +
      `<path d="M42 51C40 45 44 41 49 43C51 39 57 40 58 44C62 44 63 49 60 51C61 55 55 56 52 54C48 57 42 55 42 51Z" ${o('#8aa24e', '#4f6a2c', 1.2)}/><path d="M47 50l1-3M51 51l0-4M55 50l1-3" ${ln('#c2d47a', 1.1)}/>` +
      `<g transform="translate(2 -9) scale(1.3) rotate(-165 15 22)"><path d="M3 22C7 18.500 17 18.500 23 22C17 25.500 7 25.500 3 22Z" ${o('#a8582c', '#5b2e19', 1)}/><path d="M7 20.500v3M11 19.700v4.600M15 19.700v4.600M19 20.500v3" ${ln('#4a2716', 1.4)}/><path d="M1 22H22" ${ln('#f2d6a8', 0.8)}/></g></g>`;
  },
  dog_fur_curl: () => { // (id kept) a soft fluffy tuft of pale dog fur, the kind titmice line their nests with: a loose cloud of fine wavy hairs, wisps drifting off every side
    const R2 = rngFrom('fur');
    const strands = (n, r0a, r0b, r1a, r1b) => {
      let d = '';
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + R2() * 0.4, r0 = r0a + R2() * (r0b - r0a), r1 = r1a + R2() * (r1b - r1a), cx = 32, cy = 35;
        const x0 = cx + Math.cos(a) * r0, y0 = cy + Math.sin(a) * r0 * 0.72, x1 = cx + Math.cos(a) * r1, y1 = cy + Math.sin(a) * r1 * 0.72;
        const bend = (R2() - 0.5) * 10, mx = (x0 + x1) / 2 - Math.sin(a) * bend, my = (y0 + y1) / 2 + Math.cos(a) * bend;
        d += `M${x0.toFixed(1)} ${y0.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
      }
      return d;
    };
    const under = strands(46, 2, 8, 14, 20), top = strands(24, 0, 6, 10, 16), wisps = strands(12, 16, 19, 23, 27);
    return `<ellipse cx="32" cy="56" rx="22" ry="3" fill="#2a1f1a" opacity=".13"/><g transform="translate(32 34) scale(1.28) translate(-32 -35)"><ellipse cx="32" cy="35" rx="16" ry="11.500" fill="#dcb679"/><path d="${under}" ${ln('#b8864a', 1.5)}/><path d="${wisps}" ${ln('#b8864a', 0.9)} opacity=".8"/><ellipse cx="32" cy="34" rx="11" ry="7.500" fill="#f3dfb6"/><path d="${top}" ${ln('#e2bd82', 1.8)}/><path d="${top}" ${ln('#fff4dc', 0.7)} opacity=".9"/><path d="M25 33c2-3 5-3 6 0s4 3 6 0M28 39c2-2 4-2 5 0" ${ln('#b88a50', 1)}/></g>`;
  },
  goldenrod_gall: () => { // (id kept) a nibbled corner of a suet cake in its wire cage: pale fat, seeds, and a row of tiny peck dimples
    let seeds = ''; for (const [x, y, r] of [[18, 26, 10], [27, 40, -30], [42, 24, 40], [46, 44, 0], [22, 48, 60], [36, 31, -60], [50, 34, 20]]) seeds += `<ellipse cx="${x}" cy="${y}" rx="2.200" ry="1.300" transform="rotate(${r} ${x} ${y})"/>`;
    return `<ellipse cx="32" cy="58" rx="23" ry="3" fill="#2a1f1a" opacity=".15"/><path d="M10 16H54V54H10Z" ${o('#f2e4c0', '#a8905e', 1.4)}/><path d="M54 16L54 30C49 28 47 32 43 30C40 28 38 22 40 16Z" fill="#d9c69a" stroke="#a8905e" stroke-width="1.100" stroke-linejoin="round"/><g fill="#8a5a2c" stroke="#5a3a1a" stroke-width=".5">${seeds}</g><g fill="#c49a5a"><circle cx="31" cy="20" r="1.300"/><circle cx="14" cy="38" r="1.100"/><circle cx="40" cy="50" r="1.200"/></g><g fill="#b39a68"><ellipse cx="44" cy="20" rx="1.300" ry="1.800"/><ellipse cx="47" cy="24" rx="1.300" ry="1.800"/><ellipse cx="50" cy="20.500" rx="1.200" ry="1.700"/></g><g ${ln('#5f646a', 1.5)}><path d="M7 13H57V57H7Z"/><path d="M7 27H57M7 42H57M20 13V57M33 13V57M46 13V57"/></g>${shine('M13 20V36', 1.8, 0.55)}`;
  },
  railing_seed: () => `<path d="M4 30L60 26L60 46L4 50Z" ${o('#c9a274', '#7a5a38')}/><path d="M8 35C22 33 40 32 56 31M8 44C20 42 30 43 40 41M44 42C50 41 54 40 57 40" ${ln('#a07c50', 1)} opacity=".7"/><path d="M14 40L28 37L46 38" ${ln('#4a3220', 3)}/><g transform="rotate(-28 32 34)"><path d="M18 34C22 26 38 24 44 32C38 40 24 41 18 34Z" ${o('#3a3432', '#1f1a18', 1.2)}/><path d="M22 33L40 31M24 36L38 35" ${ln('#e9e2d2', 1)}/><path d="M40 27C46 25 50 27 50 30C47 32 43 32 40 31Z" ${o('#f1e4c2', '#a89468', 1)}/></g><g ${o('#e9e2d2', '#7a7468', 0.7)}><path d="M49 20l3 -2l1 3z"/><path d="M12 24l3 -1l0 3z"/></g>`,
  blue_eggshell: () => `<ellipse cx="32" cy="58" rx="17" ry="3" fill="#2a1f1a" opacity=".15"/><path d="M32 9C43 9 50 27 50 39C50 50 42 57 32 57C22 57 14 50 14 39C14 27 21 9 32 9Z" ${o('#8fcbe8', '#4a84a8', 1.4)}/><path d="M21 22C18 29 17 38 19 45C21 50 25 53 29 54" fill="none" stroke="#c4e6f6" stroke-width="5" stroke-linecap="round" opacity=".55"/>${shine('M22 25C20 31 20 37 21 42', 2.2, 0.75)}<path d="M36 12L39 14L37 16Z" fill="#2f5a78"/><path d="M38 15L35 20L39 23L35 28L38 31" ${ln('#3d6f92', 1.2)}/><path d="M39 23L44 25" ${ln('#3d6f92', 1)}/><circle cx="26" cy="20" r="1.300" fill="#fff" opacity=".8"/>`,
  kicked_leaf: () => { // (id kept) three loose leaves raked about by the towhee's two-footed scratch, claw lines through two, and the seed it was after
    const lf = (x, y, r, L, Wd, c, st, rib) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M${-L} 0C${-L * 0.4} ${-Wd} ${L * 0.4} ${-Wd} ${L} 0C${L * 0.4} ${Wd} ${-L * 0.4} ${Wd} ${-L} 0Z" ${o(c, st, 1.1)}/><path d="M${-L - 4} 1L${L - 2} 0M${-L * 0.3} 0l${L * 0.25} ${-Wd * 0.6}M${-L * 0.3} 0l${L * 0.25} ${Wd * 0.6}M${L * 0.25} 0l${L * 0.25} ${-Wd * 0.5}M${L * 0.25} 0l${L * 0.25} ${Wd * 0.5}" ${ln(rib, 1)}/></g>`;
    return `<ellipse cx="32" cy="55" rx="25" ry="3.500" fill="#2a1f1a" opacity=".14"/>` +
      lf(22, 40, -24, 15, 8, '#b5813e', '#6a4220', '#e2bc84') + lf(42, 42, 18, 14, 7.5, '#8f6a3a', '#5a3e1e', '#cfae7c') + lf(30, 24, -6, 15, 8.5, '#c9a052', '#7a5428', '#ecd29a') +
      `<g ${ln('#4a2a12', 2)}><path d="M22 18L33 31M27 16L37 28"/><path d="M38 36L46 48M42 35L50 46"/></g><g ${ln('#f3d9a8', 0.8)}><path d="M23 17.400L33.800 30.200M28 15.400L37.800 27.200M39 35.400L46.800 47.200M43 34.400L50.800 45.200"/></g>` +
      `<g transform="rotate(-20 33 44)"><path d="M28 44C29 40 36 40 38 44C36 48 29 48 28 44Z" ${o('#3a3432', '#1f1a18', 1)}/><path d="M30 43.500L36 43" ${ln('#e9e2d2', 0.9)}/></g><g fill="#5a3a22"><circle cx="9" cy="52" r="1.300"/><circle cx="56" cy="52" r="1.200"/><circle cx="14" cy="55" r=".9"/></g>`;
  },
  nest_felt: () => `<path d="M4 8C20 5 42 6 60 10" ${ln('#6a4a2e', 3)}/><path d="M14 7l-3 -4M50 9l3 -5" ${ln('#6a4a2e', 1.4)}/><path d="M24 7C22 14 21 20 22 28C18 36 16 46 20 54C24 61 40 61 44 54C48 46 46 36 42 28C43 20 42 14 40 8C36 10 28 10 24 7Z" ${o('#b9b8a2', '#76745e')}/><path d="M26 12C25 18 25 24 26 28M38 12C39 18 39 24 38 28M24 36C26 44 28 52 32 58M40 36C38 44 36 52 34 58" ${ln('#94927a', 1)} opacity=".8"/><ellipse cx="33" cy="22" rx="3.600" ry="4" fill="#3a3226" stroke="#76745e" stroke-width="1"/><g fill="#9fb48a" stroke="#6a7e5a" stroke-width=".6"><path d="M23 40c2-3 6-2 5 1c-1 2-4 2-5-1z"/><path d="M36 46c3-2 6 0 5 3c-2 2-5 1-5-3z"/><path d="M28 16c2-2 4-1 4 1c-1 2-3 2-4-1z"/></g><g fill="#7a9a4a"><circle cx="30" cy="51" r="1.300"/><circle cx="40" cy="38" r="1.200"/><circle cx="25" cy="30" r="1.100"/></g><path d="M20 40C26 44 38 44 44 40M22 30C28 33 36 33 42 30" ${ln('#fff', 0.7)} opacity=".8"/>${shine('M22 42C22 48 24 52 27 55', 1.6, 0.4)}`,
  fir_pitch_bead: () => `<path d="M4 16C18 18 30 21 40 28" ${ln('#4e2e1a', 5)}/><path d="M4 16C18 18 30 21 40 28" ${ln('#8a5a34', 3)}/><path d="M11 17l-3 -7M17 18l-1 -8M23 19l1 -8M29 21l3 -7M13 18l-2 7M21 20l1 7" ${ln('#3f7a4a', 1.8)}/><path d="M37 26C39 29 40 31 41 34L46 34C45 30 41 28 37 26Z" ${o('#d98a1a', '#8a4e0c', 1)}/><ellipse cx="44" cy="44" rx="12" ry="11.500" ${o('#c86e10', '#7a3e08', 1.4)}/><ellipse cx="45" cy="46" rx="8.500" ry="7.500" fill="#f0a02c"/><ellipse cx="46.500" cy="48.500" rx="5" ry="4" fill="#ffc85a" opacity=".9"/><path d="M36 41C37 36 41 34 45 34" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" opacity=".9"/><circle cx="38.500" cy="44" r="1.500" fill="#fff" opacity=".85"/><path d="M49 53C52 52 54 49 54 46" fill="none" stroke="#fff3c8" stroke-width="1.200" stroke-linecap="round" opacity=".7"/>`,
  cracked_cherry_stone: () => `<path d="M33 6C35 14 34 20 31 26" ${ln('#6f8a4a', 1.8)}/><path d="M33 8C38 4 45 5 48 8C44 11 38 11 33 8Z" ${o('#7fa050', '#46662a', 1)}/><g transform="rotate(-20 20 38)"><ellipse cx="20" cy="38" rx="11" ry="14" ${o('#e3cfa6', '#8a6a3a')}/><ellipse cx="20" cy="38" rx="7" ry="10" fill="#c49a64" stroke="#8a6a3a" stroke-width=".9"/><ellipse cx="20" cy="38" rx="4" ry="7" fill="#efe2c4"/></g><g transform="rotate(20 44 38)"><ellipse cx="44" cy="38" rx="11" ry="14" ${o('#dcc49a', '#8a6a3a')}/><path d="M44 24C42 32 42 44 44 52" ${ln('#a8865a', 1.6)}/><path d="M37 30C36 36 37 44 40 48" ${ln('#fff', 1.4)} opacity=".45"/></g>`,
  thrasher_eggshell: () => { // half a hatched thrasher eggshell: pale blue-green, freckled brown, a jagged broken rim and the paler inside showing
    let sp = ''; for (const [x, y, r] of [[20, 40, 1.1], [27, 46, 0.9], [36, 43, 1.2], [44, 48, 0.9], [24, 52, 1], [33, 52, 0.8], [41, 40, 0.8], [17, 47, 0.7], [30, 38, 0.7], [47, 42, 0.7], [38, 55, 0.9], [22, 35, 0.6]]) sp += `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${(r * 0.8).toFixed(1)}"/>`;
    const rim = 'M11 36L15 31L18 35L22 29L26 34L30 28L34 33L38 27L41 32L45 28L48 33L53 31L53 36';
    return `<ellipse cx="32" cy="59" rx="20" ry="3" fill="#2a1f1a" opacity=".15"/>` +
      `<path d="M11 36C10 48 19 58 32 58C45 58 54 48 53 36C46 30 40 26 32 26C24 26 17 30 11 36Z" fill="#d8eee6" stroke="#5f8f82" stroke-width="1.4" stroke-linejoin="round"/>` + // the far wall, seen from inside
      `<path d="${rim}L53 37C52 49 44 58 32 58C20 58 12 49 11 37Z" fill="#a8d6c8" stroke="#5f8f82" stroke-width="1.4" stroke-linejoin="round"/>` +
      `<g fill="#8a5a36" opacity=".8">${sp}</g><path d="M16 42C17 49 21 54 27 56" ${ln('#e6f6f0', 3)} opacity=".6"/>` +
      `<path d="${rim}" ${ln('#f4fbf8', 1)} opacity=".9"/><g fill="#a8d6c8" stroke="#5f8f82" stroke-width="1"><path d="M47 18l5 -2l1 4l-4 1z"/><path d="M14 22l4 1l-2 4z"/></g>`;
  },
  thorny_ball_nest: (u) => { // a verdin's nest: a round ball of woven twigs in a fork, its round front door on the side
    const R2 = rngFrom('verdin'); let tw = '';
    for (let i = 0; i < 30; i++) {
      const a = R2() * 6.283, r = R2() * 16, x = 32 + Math.cos(a) * r, y = 32 + Math.sin(a) * r * 0.9, t = R2() * 3.14, L = 6 + R2() * 6, dx = Math.cos(t) * L, dy = Math.sin(t) * L;
      tw += `M${(x - dx).toFixed(1)} ${(y - dy).toFixed(1)}L${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}`;
    }
    return `<ellipse cx="32" cy="59" rx="20" ry="3" fill="#2a1f1a" opacity=".15"/><path d="M4 58C20 52 38 50 60 46M30 51L22 60M44 48l8 -8" ${ln('#5a3e28', 3.2)}/><circle cx="32" cy="32" r="19" ${o('#b08a5a', '#5e4026', 1.5)}/>` +
      `<clipPath id="${u}n"><circle cx="32" cy="32" r="18.500"/></clipPath><g clip-path="url(#${u}n)"><path d="${tw}" ${ln('#6e4c2c', 1.6)}/><path d="${tw}" ${ln('#dcc294', 0.55)} opacity=".8"/></g>` +
      `<path d="M22 15l-2 -4M33 13l1 -4M42 16l3 -3" ${ln('#5e4026', 1.4)}/>` +
      `<circle cx="38" cy="35" r="8.500" fill="#d2b482" stroke="#5e4026" stroke-width="1.300"/><circle cx="38.500" cy="35.500" r="6.200" fill="#1e140c"/><path d="M34 32C35 30 37 29.500 39 29.500" ${ln('#4a3220', 1.3)}/>${shine('M18 24C19 20 22 17 26 15', 1.6, 0.4)}`;
  },
  red_tipped_crest_feather: () => { // (id kept from an older draft) a thorny mesquite twig: paired pale thorns, a sprig of tiny leaflets, a long beaded seed pod hanging off it
    let lf = ''; for (let i = 0; i < 6; i++) lf += `<ellipse cx="${(17 + i * 2.6).toFixed(1)}" cy="${(13 - i * 0.4).toFixed(1)}" rx="1.200" ry="2.600" transform="rotate(${-20 + i * 2} ${(17 + i * 2.6).toFixed(1)} ${(13 - i * 0.4).toFixed(1)})" fill="#8aa85a"/><ellipse cx="${(17 + i * 2.6).toFixed(1)}" cy="${(20 - i * 0.4).toFixed(1)}" rx="1.200" ry="2.600" transform="rotate(${20 - i * 2} ${(17 + i * 2.6).toFixed(1)} ${(20 - i * 0.4).toFixed(1)})" fill="#7a9a4a"/>`;
    return `<ellipse cx="32" cy="59" rx="24" ry="3" fill="#2a1f1a" opacity=".14"/><path d="M6 26L20 22L30 28L44 22L58 26" ${ln('#5a3a24', 4)}/><path d="M6 26L20 22L30 28L44 22L58 26" ${ln('#8a6040', 1.2)}/>` +
      `<path d="M20 22l-3 -6M20 22l4 -5M30 28l-4 5M30 28l4 5M44 22l-3 -6M44 22l4 -5M52 24l2 5" ${ln('#f2e6c8', 1.6)}/><path d="M20 22l-3 -6M30 28l4 5M44 22l4 -5" ${ln('#a8987a', 0.6)}/>` +
      `<path d="M14 16.500L31 15" ${ln('#6a8a3a', 0.9)}/>${lf}` +
      (() => { const B = [[34.5, 29.5], [34.6, 35.5], [33.8, 41.5], [32, 47], [29, 52], [25, 55.6]]; let st = '', fl = '', sm = ''; // the pod as a string of plump beans: a scalloped outline with a pinch between each seed
        B.forEach(([x, y], i) => { const r = i === B.length - 1 ? 3.4 : 4; st += `<circle cx="${x}" cy="${y}" r="${r}" fill="#d8b46a" stroke="#7a5a2a" stroke-width="2.600"/>`; fl += `<circle cx="${x}" cy="${y}" r="${r}" fill="#d8b46a"/>`; sm += `<ellipse cx="${x - 0.6}" cy="${y - 0.6}" rx="${r * 0.55}" ry="${r * 0.5}" fill="#ecd08c"/><circle cx="${x + 1}" cy="${y + 1}" r="${(r * 0.32).toFixed(1)}" fill="#b08442" opacity=".7"/>`; });
        let pin = ''; for (let i = 1; i < B.length; i++) { const [x0, y0] = B[i - 1], [x1, y1] = B[i], mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = x1 - x0, dy = y1 - y0, n = Math.hypot(dx, dy), nx = -dy / n * 3.6, ny = dx / n * 3.6; pin += `M${(mx - nx).toFixed(1)} ${(my - ny).toFixed(1)}L${(mx + nx).toFixed(1)} ${(my + ny).toFixed(1)}`; }
        return `<path d="M34 25.500L34.500 22" ${ln('#7a5a2a', 1.6)}/>${st}${fl}${sm}<path d="${pin}" ${ln('#8a6432', 1.1)}/>`; })();
  },
  mistletoe_sprig: () => { // desert mistletoe: leafless jointed olive stems and a cluster of see-through pink-red berries, each showing its seed
    let b = ''; for (const [x, y, r] of [[24, 40, 4.6], [32, 44, 5], [40, 39, 4.6], [28, 51, 4.4], [37, 52, 4.4], [46, 47, 4], [19, 49, 3.8], [33, 34, 4]]) b += `<circle cx="${x}" cy="${y}" r="${r}" fill="#e2506e" fill-opacity=".82" stroke="#8a1c34" stroke-width="1"/><ellipse cx="${x + 0.6}" cy="${y + 0.8}" rx="${(r * 0.38).toFixed(1)}" ry="${(r * 0.28).toFixed(1)}" fill="#8a1c34" opacity=".55"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.38}" r="${(r * 0.26).toFixed(1)}" fill="#fff" opacity=".85"/>`;
    return `<ellipse cx="32" cy="59" rx="18" ry="3" fill="#2a1f1a" opacity=".14"/><g ${ln('#7a8a4a', 2.4)}><path d="M30 6L31 16L29 26M31 16L42 12L50 16M29 26L20 30L14 26M29 26L38 30L46 34M20 30L18 40"/></g><g ${ln('#4f5e2a', 0.9)}><path d="M28.800 15.500h4.400M40.500 10.500l2 3.200M27 25.500h4.200M18.500 29.500l2.400 1.800M36.500 28.500l2 3"/></g>${b}`;
  },
  windfall_apple: () => `<ellipse cx="32" cy="58" rx="21" ry="3.200" fill="#2a1f1a" opacity=".16"/><path d="M32 17C26 12 12 13 10 28C8 42 18 56 32 56C46 56 56 42 54 28C52 13 38 12 32 17Z" ${o('#b8c44a', '#5a6a1e', 1.4)}/><path d="M36 18C46 15 53 22 53 32C53 42 46 52 38 55C44 46 46 36 44 28C43 23 40 20 36 18Z" fill="#d2603a" opacity=".85"/><path d="M14 30C14 40 19 48 26 52" fill="none" stroke="#dfe68a" stroke-width="4" stroke-linecap="round" opacity=".6"/>` +
    `<path d="M32 18C31 13 33 9 36 6" ${ln('#5a3e22', 2.2)}/><path d="M34 10C38 5 46 6 48 9C43 12 38 12 34 10Z" ${o('#7fa050', '#46662a', 1)}/><path d="M22 22c2 -1 4 -1 5 0M46 40c1 3 0 5 -2 7M17 42c1 2 3 3 4 4" ${ln('#7a8a2a', 0.9)} opacity=".7"/>` +
    `<path d="M24 30C28 26 36 27 38 32C40 37 36 43 30 43C24 43 21 35 24 30Z" fill="#f4e6b4" stroke="#8a6a2a" stroke-width="1.200"/><path d="M26 32C29 29 34 30 35 33C36 37 33 40 30 40C27 40 25 36 26 32Z" fill="#e0c47a"/><g fill="#9a6a2a"><path d="M29 33l1.500 -.5l.3 1.400z"/><path d="M32 36l1.500 -.3l0 1.400z"/><path d="M28 38l1.300 -.6l.4 1.300z"/></g><path d="M22 28l-2 -1M23 44l-2 1.500M39 29l2 -1.500M38 42l2 1" ${ln('#8a6a2a', 1)}/>` +
    `<g fill="#f4e6b4" stroke="#8a6a2a" stroke-width=".9" stroke-linejoin="round">${[[44, 30, 20], [46, 38, -10], [18, 36, 160], [40, 47, 40], [16, 44, 200], [30, 49, 80], [43, 22, 10]].map(([x, y, r]) => `<path d="M-2.400 -1.100L2.400 -1.100L0 2.200Z" transform="translate(${x} ${y}) rotate(${r})"/>`).join('')}</g>${shine('M16 26C17 22 19 20 22 19', 1.8, 0.6)}`, // the bill-shaped nicks of earlier pecks dotted round the cave
  beech_mast_husk: (u) => { // (id kept from an older draft) a peanut in its shell: two plump lobes pinched at the waist, a criss-cross net on the papery shell, hammered open at one end
    const pd = 'M14 46C8 40 9 30 17 27C22 25 25 26 28 24C30 20 32 14 38 11C46 7 55 13 54 22C53 29 47 31 44 34C42 38 42 44 36 49C30 54 20 52 14 46Z';
    let net = ''; for (let i = -5; i <= 6; i++) net += `M${8 + i * 6} 58L${36 + i * 6} 4M${8 + i * 6} 4L${36 + i * 6} 58`;
    return `<ellipse cx="32" cy="57" rx="22" ry="3" fill="#2a1f1a" opacity=".15"/><path d="${pd}" ${o('#e0bc80', '#8a6232', 1.4)}/><clipPath id="${u}p"><path d="${pd}"/></clipPath>` +
      `<g clip-path="url(#${u}p)"><path d="${net}" ${ln('#b88e52', 0.8)} opacity=".75"/><path d="M12 44C12 36 16 31 22 30M34 16C38 12 44 11 48 13" ${ln('#f6e2b4', 2.4)} opacity=".8"/><path d="M20 50C28 51 36 46 40 40M46 30C51 28 53 24 53 20" ${ln('#a8783e', 2.4)} opacity=".5"/></g>` +
      `<path d="M27 25C30 29 33 31 40 33" ${ln('#a07444', 1)} opacity=".7"/><path d="M53 17l3 -2" ${ln('#8a6232', 1.6)}/>` +
      `<path d="M36 16L40 13L43 16L47 14L49 18L48 23L45 26L41 25L38 27L35 23L37 20Z" fill="#4a2e16" stroke="#8a6232" stroke-width="1.200" stroke-linejoin="round"/><ellipse cx="42.500" cy="21" rx="5" ry="3.600" transform="rotate(-30 42.500 21)" fill="#d07a5a" stroke="#7a3e26" stroke-width=".8"/><path d="M40 20C41 18.500 43 18 45 18.500" ${ln('#f2b496', 1)} opacity=".9"/>` + // the hammered-open hole: the nut's pink skin showing through
      `<g fill="#e0bc80" stroke="#8a6232" stroke-width=".8"><path d="M52 34l4 -1l-1 4z"/><path d="M8 52l4 1l-3 3z"/><path d="M56 42l3 2l-3 2z"/></g>`; // flakes of shell knocked off
  },
  starling_feather: (u) => featherK(u, [[0, '#2a2630'], [0.22, '#2f6a50'], [0.48, '#5a3a74'], [0.7, '#2f5a6a'], [0.86, '#f3e6c4']], '#16141a', '#c9c2d8') +
    `<path d="M24 44C30 36 38 26 44 18" ${ln('#7ad0a0', 1.4)} opacity=".55"/><path d="M28 46C34 40 40 32 46 24" ${ln('#c49ae0', 1.2)} opacity=".5"/>`,
  wren_farthing: () => `<ellipse cx="32" cy="58" rx="21" ry="3" fill="#2a1f1a" opacity=".15"/><circle cx="32" cy="33" r="23" fill="#8a4e22"/><circle cx="32" cy="31" r="23" ${o('#c6844a', '#6a3a16', 1.4)}/><circle cx="32" cy="31" r="19.500" fill="none" stroke="#9a5a2a" stroke-width="1.200"/>` +
    `<circle cx="32" cy="31" r="21.300" fill="none" stroke="#f0c088" stroke-width="1" stroke-dasharray="1.200 1.600" opacity=".7"/>` +
    `<g transform="translate(32 33)"><path d="M-9 4C-11 -2 -6 -7 0 -7C4 -7 7 -5 8 -2L13 -3L8 0C8 5 3 8 -2 8C-5 8 -8 7 -9 4Z" fill="#a86634" stroke="#6a3a16" stroke-width="1.100" stroke-linejoin="round"/><path d="M-8 1C-11 -3 -12 -9 -11 -13L-7 -12C-7 -7 -6 -3 -5 -1Z" fill="#a86634" stroke="#6a3a16" stroke-width="1.100" stroke-linejoin="round"/><circle cx="3.500" cy="-3.500" r="1.200" fill="#4a2a10"/><path d="M-1 -5C2 -6.500 5 -6 7 -4.500" ${ln('#f0c088', 0.9)}/><path d="M-4 9L-5 13M1 9L1 13" ${ln('#6a3a16', 1.2)}/><path d="M-7 14H8" ${ln('#6a3a16', 1.3)}/></g>` +
    `<g fill="#5a8a6a" opacity=".45"><circle cx="16" cy="40" r="2"/><circle cx="46" cy="18" r="1.500"/></g>${shine('M14 22C16 16 21 12 27 10', 2, 0.55)}`,
  oak_chip: () => `<path d="M8 40L15 21L33 13L55 20L57 36L42 51L20 52Z" ${o('#d9b98a', '#8a6238')}/><path d="M8 40L20 52L42 51L57 36L55 41L41 56L19 57L8 45Z" ${o('#b08a58', '#8a6238', 1.1)}/><path d="M15 34C24 28 38 26 51 28M18 42C28 36 40 35 50 36M21 25C28 21 37 20 45 21M26 47C31 44 37 43 42 44" ${ln('#a87a48', 1.1)}/>`,
  fir_cone_scale: () => `<path d="M32 60C29 52 15 42 12 28C10 15 21 7 32 7C43 7 54 15 52 28C49 42 35 52 32 60Z" ${o('#b07a48', '#5e3b1c')}/><path d="M32 58C30 50 20 41 18 29C17 20 24 13 32 13C40 13 47 20 46 29C44 41 34 50 32 58Z" fill="#c48e58"/><g ${ln('#8a5a2c', 0.9)} opacity=".7"><path d="M32 56V16M32 56L20 24M32 56L44 24M32 56L15 32M32 56L49 32"/></g><path d="M32 48L29.500 24L22 9L29 16L32 2L35 16L42 9L34.500 24Z" ${o('#efdcae', '#8a6a3a', 1.1)}/><path d="M32 46V8" ${ln('#c9a86a', 0.8)}/>${shine('M16 22C18 16 23 12 28 11', 1.6, 0.4)}`,
  twist_tie: () => `<path d="M10 50C18 40 22 32 30 30C40 27 44 16 36 13C28 10 22 20 30 30C36 38 46 40 54 50" ${ln('#7d1c1a', 5.4)}/><path d="M10 50C18 40 22 32 30 30C40 27 44 16 36 13C28 10 22 20 30 30C36 38 46 40 54 50" ${ln('#d93a30', 3.4)}/><path d="M10 50C18 40 22 32 30 30M30 30C36 38 46 40 54 50" ${ln('#f6b0a6', 0.8)}/><path d="M7 53l5-5M57 53l-5-5" ${ln('#b9bcc0', 1.6)}/>`,
  moss_tuft: () => `<path d="M10 46C6 38 12 32 17 34C15 24 25 20 29 27C31 17 43 17 44 27C50 22 58 29 53 37C59 41 56 50 48 50C40 54 20 54 14 50C11 50 10 48 10 46Z" ${o('#6f9a48', '#3f6026')}/><g ${ln('#3f6026', 1.1)}><path d="M20 46l-2-8M26 48l-1-12M32 49l0-14M38 48l2-12M44 46l3-8"/></g><g fill="#a4c86c"><circle cx="18" cy="37" r="1.7"/><circle cx="25" cy="34" r="1.7"/><circle cx="32" cy="33" r="1.7"/><circle cx="40" cy="34" r="1.7"/><circle cx="47" cy="37" r="1.7"/><circle cx="36" cy="26" r="1.7"/><circle cx="24" cy="27" r="1.7"/></g>`,
  blue_sea_glass: () => `<ellipse cx="33" cy="54" rx="22" ry="4" fill="#d9c9a0" opacity=".7"/><path d="M13 40C10 33 14 22 22 18C28 15 34 17 40 14C47 11 55 17 55 26C55 33 50 36 51 42C52 50 44 54 36 52C28 50 22 52 17 48C15 46 14 43 13 40Z" fill="#8fcfc6" fill-opacity=".9" stroke="#3f8f8a" stroke-width="1.300" stroke-linejoin="round"/><path d="M18 40C17 34 20 27 26 24C30 22 36 23 41 20" ${ln('#e6f6f2', 3)} opacity=".55"/><g fill="#fff" opacity=".45"><circle cx="30" cy="34" r="1"/><circle cx="36" cy="40" r=".8"/><circle cx="44" cy="30" r="1.100"/><circle cx="24" cy="44" r=".8"/><circle cx="41" cy="46" r=".9"/><circle cx="48" cy="38" r=".7"/><circle cx="34" cy="28" r=".7"/></g><path d="M40 47C45 46 48 43 49 38" ${ln('#3f8f8a', 1.2)} opacity=".5"/><path d="M8 57c2-2 4-2 6 0M52 58c2-2 4-2 6 0" ${ln('#b9a67a', 1)}/>`,
  fuchsia_blossom: () => `<path d="M32 4v10" ${ln('#5a7a3a', 2)}/><path d="M32 12C36 14 37 20 34 24H30C27 20 28 14 32 12Z" ${o('#d83a6a', '#8a1c40', 1.1)}/><path d="M32 22C20 22 12 28 8 38C18 36 24 32 28 28ZM32 22C44 22 52 28 56 38C46 36 40 32 36 28Z" ${o('#e2507c', '#8a1c40')}/><path d="M24 30C22 40 26 48 32 50C38 48 42 40 40 30C36 26 28 26 24 30Z" ${o('#7b3fb8', '#47206e')}/><path d="M32 32V46M28 34C27 40 28 44 30 47M36 34C37 40 36 44 34 47" ${ln('#47206e', 0.9)} opacity=".6"/><path d="M29 49v8M32 50v11M35 49v7" ${ln('#d83a6a', 1.2)}/><g fill="#f4d4a0"><circle cx="29" cy="57" r="1.4"/><circle cx="32" cy="61" r="1.4"/><circle cx="35" cy="56" r="1.4"/></g>`,
  tucked_acorn: () => `<path d="M8 12L54 8L58 52L12 58Z" ${o('#9a7450', '#5e4026')}/><path d="M14 18C22 22 20 34 16 44M48 14C44 24 50 36 52 46M26 12C28 16 26 20 28 24M38 52C36 48 40 44 38 40" ${ln('#5e4026', 1.1)} opacity=".55"/><ellipse cx="33" cy="33" rx="14" ry="15" fill="#3a2718" stroke="#2a1b10" stroke-width="1.300"/><path d="M24 30C24 46 42 46 42 30Z" ${o('#d9a04e', '#7d5320')}/><path d="M22 31C22 20 44 20 44 31C44 34 22 34 22 31Z" ${o('#8a5a2c', '#4a2f14')}/><path d="M27 27l4 4l4-4l4 4" ${ln('#4a2f14', 0.9)} opacity=".6"/>${shine('M28 37C28 40 30 42 32 43', 1.6, 0.5)}`,
  alder_leaf_skeleton: () => `<path d="M32 6C48 12 56 28 50 42C46 51 38 55 32 56C26 55 18 51 14 42C8 28 16 12 32 6Z" fill="#e9dcc0" fill-opacity=".55" stroke="#a08a62" stroke-width="1.300" stroke-dasharray="3.500 1.600" stroke-linejoin="round"/><g ${ln('#a08a62', 1)}><path d="M32 8V62"/><path d="M32 18L20 13M32 18L44 13M32 26L15 21M32 26L49 21M32 34L13 31M32 34L51 31M32 42L16 42M32 42L48 42M32 49L22 51M32 49L42 51"/></g><g ${ln('#a08a62', 0.6)} opacity=".8"><path d="M24 15l-2 7M40 15l2 7M21 24l-2 8M43 24l2 8M20 33l0 9M44 33l0 9M26 20l0 6M38 20l0 6M26 29l0 6M38 29l0 6M26 37l0 6M38 37l0 6"/></g>`,
  ember_feather: (u) => featherK(u, [[0, '#f5d02c'], [0.55, '#f08a2a'], [0.8, '#e2412a']], '#9a5a16'),
  mesquite_pod: () => `<path d="M8 50C12 34 26 16 54 8C58 8 59 12 56 14C34 22 22 38 16 54C13 58 7 56 8 50Z" ${o('#d9b77c', '#8a6634')}/><g fill="#c49c5c" stroke="#8a6634" stroke-width=".8"><ellipse cx="16" cy="46" rx="4" ry="3.2"/><ellipse cx="22" cy="36" rx="4" ry="3.2"/><ellipse cx="30" cy="27" rx="4" ry="3.2"/><ellipse cx="39" cy="20" rx="4" ry="3.2"/><ellipse cx="49" cy="14" rx="3.6" ry="3"/></g><path d="M55 9l5-4" ${ln('#8a6634', 1.6)}/><path d="M12 44C16 34 24 25 34 19" ${ln('#fff', 1.4)} opacity=".4"/>`,
  saguaro_seed_pinch: () => `<path d="M14 50C12 38 20 31 30 30H36C46 31 52 38 50 50C48 57 16 57 14 50Z" ${o('#f3ead2', '#9a8a68')}/><path d="M27 31L29 22H35L37 31Z" ${o('#ece0c2', '#9a8a68', 1.1)}/><path d="M29 22L21 11L28 15L31 6L35 15L43 11L35 22Z" ${o('#f6efdc', '#9a8a68', 1.1)}/><path d="M28.500 27L35.500 25M28 30L36 28" ${ln('#9a8a68', 0.9)}/><path d="M20 36C22 42 22 48 20 53M44 36C42 42 42 48 44 53" ${ln('#d8c9a4', 1.2)}/><path d="M32 50V38M32 45H28V41M32 43H36V39" ${ln('#5f8a4a', 1.8)}/><g fill="#1f1a18"><ellipse cx="46" cy="58" rx="1.400" ry="1"/><ellipse cx="51" cy="56" rx="1.400" ry="1" transform="rotate(30 51 56)"/><ellipse cx="55" cy="59" rx="1.300" ry=".9"/><ellipse cx="49" cy="60.500" rx="1.200" ry=".9"/><ellipse cx="58" cy="55" rx="1.200" ry=".9" transform="rotate(-20 58 55)"/><ellipse cx="42" cy="60.500" rx="1.200" ry=".9"/><ellipse cx="38" cy="9" rx="1.100" ry=".8"/><ellipse cx="26" cy="8" rx="1.100" ry=".8"/><ellipse cx="32" cy="12" rx="1" ry=".8"/></g>`,
  sunflower_petal: () => petalK('#f2c230', '#b9831a', '#9a6a12'),
  cholla_bead: () => `<path d="M14 18C14 10 50 10 50 18V46C50 54 14 54 14 46Z" ${o('#d6b88a', '#806034')}/><ellipse cx="32" cy="18" rx="18" ry="6.500" ${o('#e6cfa6', '#806034', 1.1)}/><ellipse cx="32" cy="18" rx="7" ry="2.600" fill="#5e4424"/><g fill="#6b4e28" stroke="#4a3418" stroke-width=".7"><ellipse cx="22" cy="31" rx="2.600" ry="4.500"/><ellipse cx="32" cy="34" rx="2.800" ry="4.800"/><ellipse cx="42" cy="31" rx="2.600" ry="4.500"/><ellipse cx="27" cy="45" rx="2.400" ry="3.800"/><ellipse cx="37" cy="45" rx="2.400" ry="3.800"/></g>${shine('M17 26V44', 1.6, 0.4)}`,
  saguaro_boot: () => `<path d="M14 22C14 14 26 10 36 12C46 14 52 20 50 28C49 33 46 35 46 40C46 50 40 58 30 58C20 58 16 50 17 42C18 34 14 30 14 22Z" ${o('#b89468', '#6e5030')}/><path d="M19 21C20 16 28 14 35 15C42 16 47 20 46 25C45 30 37 32 30 31C23 30 18 26 19 21Z" fill="#3a2a18" stroke="#6e5030" stroke-width="1.100"/><path d="M24 26C28 29 38 30 43 27" ${ln('#6e5030', 1)} opacity=".8"/><path d="M22 38C24 44 23 50 27 54M36 36C36 42 38 46 42 44M30 40l2 6" ${ln('#6e5030', 1)} opacity=".6"/><circle cx="37" cy="20" r="5.500" fill="none" stroke="#8a6418" stroke-width="2.400"/><circle cx="37" cy="20" r="5.500" fill="none" stroke="#f0c84a" stroke-width="1.300"/><circle cx="37" cy="26.500" r="2.200" ${o('#7cc6ee', '#2f7fb0', 0.8)}/>${shine('M19 34C19 42 20 48 23 52', 1.8, 0.4)}`,
  ocotillo_bloom: () => `<path d="M30 60C30 50 31 42 32 34" ${ln('#6f8a4a', 3)}/><path d="M30 52l-6-3M31 44l6-3M30 58l6-2" ${ln('#8a7a5a', 1.2)}/><g ${o('#e63a22', '#9a1c10', 1.1)}><path d="M32 36C24 34 16 26 14 16C20 18 28 24 32 32Z"/><path d="M32 36C40 34 48 26 50 16C44 18 36 24 32 32Z"/><path d="M32 36C26 28 26 14 32 5C38 14 38 28 32 36Z"/><path d="M32 36C24 38 14 36 8 30C16 28 26 30 32 34Z"/><path d="M32 36C40 38 50 36 56 30C48 28 38 30 32 34Z"/></g><g fill="#f6cf3a"><circle cx="32" cy="5" r="1.6"/><circle cx="14" cy="16" r="1.6"/><circle cx="50" cy="16" r="1.6"/><circle cx="8" cy="30" r="1.6"/><circle cx="56" cy="30" r="1.6"/></g>`,
  butterfly_wing: () => `<path d="M10 52C8 30 20 10 46 8C56 8 58 16 54 24C48 36 34 46 14 54C12 55 10 54 10 52Z" ${o('#f08a1e', '#2a2220', 2.4)}/><g ${ln('#2a2220', 1.4)}><path d="M11 52C20 38 32 22 48 10M11 52C22 44 38 34 54 22M11 52C16 36 24 20 36 10M11 52C26 48 40 42 50 32"/></g><g fill="#fff"><circle cx="50" cy="12" r="1.5"/><circle cx="54" cy="18" r="1.5"/><circle cx="44" cy="10" r="1.3"/><circle cx="52" cy="26" r="1.3"/><circle cx="16" cy="28" r="1.200"/><circle cx="22" cy="18" r="1.200"/></g>`,
  rattle_segment: () => `<g ${o('#d9c08a', '#806634')}><path d="M52 14C59 15 61 24 56 29C51 33 44 30 44 23C44 18 47 14 52 14Z"/><path d="M43 20C51 22 53 32 47 38C41 43 32 39 32 31C32 25 37 19 43 20Z"/><path d="M32 28C41 30 43 41 36 47C29 52 20 48 20 39C20 32 25 27 32 28Z"/><path d="M21 38C29 40 30 50 24 54C18 58 10 54 10 47C10 41 15 37 21 38Z"/></g><path d="M12 49C8 51 5 55 6 59C10 60 15 58 17 54" ${o('#b89a5e', '#806634')}/><path d="M47 18C51 21 54 25 54 29M35 24C40 28 43 33 43 38M23 32C28 36 31 41 31 46M13 42C17 45 20 49 20 53" ${ln('#806634', 1.1)} opacity=".7"/><path d="M49 17C51 16 53 17 54 18M38 23C40 22 42 23 43 24M27 31C29 30 31 31 32 32M16 41C18 40 20 41 21 42" ${ln('#fff', 1.6)} opacity=".6"/><path d="M57 8l3 -4M61 13l5 -2M50 7l0 -4" ${ln('#806634', 1.2)} opacity=".7"/>`,
  plant_label: () => `<path d="M14 6H40V46L27 60L14 46Z" ${o('#f6f1e2', '#8f8672')} transform="rotate(14 32 32)"/><g transform="rotate(14 32 32)"><circle cx="27" cy="12" r="2" fill="#8f8672"/><path d="M19 20c3-3 5 3 8 0s5 3 8 0M19 27c3-3 5 3 8 0s4 2 6 1M19 34c2-2 4 2 7 0" ${ln('#7a8a9a', 1.1)} opacity=".8"/><path d="M14 42H40" ${ln('#b9a67a', 1)} opacity=".6"/><path d="M18 47L27 57L36 47" ${ln('#8a6a44', 3)} opacity=".35"/></g>`,
  foil_milk_top: () => { let d = ''; for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832, r = i % 2 ? 21 : 23.500; d += (i ? 'L' : 'M') + (32 + Math.cos(a) * r).toFixed(1) + ' ' + (32 + Math.sin(a) * r).toFixed(1); } return `<path d="${d}Z" ${o('#d5d9de', '#7a8088')}/><circle cx="32" cy="32" r="16" ${ln('#9aa0a8', 1)}/><path d="M32 32L14 22M32 32L22 14M32 32L46 13M32 32L52 26M32 32L50 44M32 32L36 54M32 32L18 48" ${ln('#aab0b8', 0.8)}/><path d="M27 27l5-4l6 3l1 7l-5 4l-6-2z" fill="#f6efdc" stroke="#7a8088" stroke-width="1.100" stroke-linejoin="round"/>${shine('M16 26C18 20 23 16 29 14', 2.2, 0.75)}`; },
  lichen_flake: () => { const ros = (cx, cy, r, k, a0) => { let d = ''; for (let i = 0; i <= k; i++) { const a = a0 + (i / k) * 6.2832, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.86; d += i ? `A${(r * 0.36).toFixed(1)} ${(r * 0.36).toFixed(1)} 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}` : `M${x.toFixed(1)} ${y.toFixed(1)}`; } return d + 'Z'; }; return `<path d="M4 50C18 45 46 45 60 51L59 59C44 55 20 55 5 58Z" ${o('#8a6a4c', '#5a4430', 1.1)}/><path d="M10 53C20 51 30 51 40 52M44 53C50 53 54 54 57 55" ${ln('#5a4430', 0.8)} opacity=".6"/><path d="${ros(20, 38, 12, 9, 0.2)}" ${o('#9ea898', '#5f6c58', 1.1)}/><path d="${ros(44, 36, 13, 10, 0.5)}" ${o('#a9b2a2', '#5f6c58', 1.1)}/><path d="${ros(31, 24, 15, 11, 0.1)}" ${o('#bcc4b3', '#5f6c58', 1.2)}/><path d="${ros(31, 25, 8, 8, 0.4)}" ${o('#d2d8c8', '#7c8a76', 0.9)}/><g fill="#e6e9dc" stroke="#5f6c58" stroke-width=".8"><circle cx="18" cy="37" r="2.600"/><circle cx="46" cy="34" r="2.400"/><circle cx="31" cy="25" r="2.200"/></g><g fill="#7f8a78"><circle cx="18" cy="37" r="1.100"/><circle cx="46" cy="34" r="1"/><circle cx="31" cy="25" r=".9"/></g>`; },
  teasel_head: () => `<path d="M32 62V44" ${ln('#8a7448', 2.6)}/><path d="M32 46C22 46 12 40 8 28M32 46C42 46 52 40 56 28M32 46C26 42 20 34 20 22M32 46C38 42 44 34 44 22" ${ln('#8a7448', 1.6)}/><path d="M32 6C42 10 44 30 40 40C38 46 26 46 24 40C20 30 22 10 32 6Z" ${o('#b89a62', '#6e5630')}/><g ${ln('#6e5630', 1)}><path d="M26 16l-5-3M38 16l5-3M25 23l-6-2M39 23l6-2M24 30l-6 0M40 30l6 0M25 37l-5 2M39 37l5 2M32 8V2M28 10l-3-5M36 10l3-5"/><path d="M27 18l10 6M37 18l-10 6M26 27l12 6M38 27l-12 6M28 36l8 4M36 36l-8 4" opacity=".55"/></g>`,
  feather_bundle: () => `<g ${o('#fbf7ee', '#a59f92', 1.1)}><path d="M30 38C14 34 8 20 12 8C24 12 32 24 32 36Z"/><path d="M34 38C50 34 56 20 52 8C40 12 32 24 32 36Z"/><path d="M32 40C22 30 24 12 32 4C40 12 42 30 32 40Z"/></g><path d="M32 40V8M30 38L14 12M34 38L50 12" ${ln('#c9c2b4', 1)}/><path d="M32 38C30 46 34 52 30 60M32 38C36 46 32 52 37 58" ${ln('#a59f92', 1.4)}/><path d="M26 38h12v5H26z" ${o('#c8553d', '#7d2f20', 1)}/>`,
  wedged_hazelnut: () => `<path d="M8 30C8 46 20 56 32 56C44 56 56 46 56 30C50 34 44 26 38 31C32 25 26 34 20 29C16 32 12 28 8 30Z" ${o('#b97c42', '#6e4320')}/><path d="M12 33C16 32 18 34 21 33C26 37 32 30 38 35C44 31 48 37 52 35C50 46 42 51 32 51C22 51 14 46 12 33Z" fill="#6e4320"/><path d="M18 40C22 46 28 48 34 48" ${ln('#8f5a2c', 1.5)}/>${shine('M14 44C17 49 22 52 27 53', 1.6, 0.4)}`,
  blossom_bud: () => `<path d="M30 62C30 54 31 50 32 46" ${ln('#6f8a4a', 2.6)}/><path d="M31 54C24 54 18 50 16 44C24 44 29 48 31 54Z" ${o('#8fb060', '#4f6e2e', 1.1)}/><path d="M32 8C44 12 48 28 42 40C38 46 26 46 22 40C16 28 20 12 32 8Z" ${o('#f6c3cf', '#b8607a')}/><path d="M32 8C26 18 26 34 32 44M32 8C38 18 38 34 32 44" ${ln('#e08aa2', 1.2)}/><path d="M32 46C24 46 18 40 18 32C24 34 30 40 32 46ZM32 46C40 46 46 40 46 32C40 34 34 40 32 46Z" ${o('#8fb060', '#4f6e2e', 1.1)}/>${shine('M25 18C23 24 23 30 25 34', 1.8, 0.6)}`,
  rowan_sprig: () => `<path d="M30 6C30 14 31 18 32 24M32 24L20 32M32 24L44 30M32 24V34" ${ln('#7a5a3a', 1.8)}/><path d="M30 8C40 2 52 6 56 14C46 18 36 16 30 8Z" ${o('#7fa050', '#46662a', 1.1)}/><path d="M32 9C40 9 48 11 54 14" ${ln('#46662a', 0.9)}/><g ${o('#e2502a', '#8a2410', 1.1)}><circle cx="18" cy="38" r="7"/><circle cx="46" cy="36" r="7"/><circle cx="32" cy="42" r="7.500"/><circle cx="23" cy="51" r="6.500"/><circle cx="41" cy="51" r="6.500"/></g><g fill="#5a1a0c"><circle cx="18" cy="42" r="1.100"/><circle cx="46" cy="40" r="1.100"/><circle cx="32" cy="46.500" r="1.100"/><circle cx="23" cy="54.500" r="1.100"/><circle cx="41" cy="54.500" r="1.100"/></g><g fill="#fff" opacity=".7"><circle cx="15.500" cy="35" r="1.600"/><circle cx="43.500" cy="33" r="1.600"/><circle cx="29.500" cy="39" r="1.800"/><circle cx="21" cy="48.500" r="1.400"/><circle cx="39" cy="48.500" r="1.400"/></g>`,
  coffee_cherry: () => `<path d="M30 5C28 12 24 17 20 22M30 5C33 11 36 15 40 18" ${ln('#6a5a3a', 1.8)}/><path d="M30 5C40 -1 52 3 56 11C46 15 36 13 30 5Z" ${o('#3f7a3a', '#2a5a2c', 1.1)}/><path d="M32 6C40 6 48 8 54 11" ${ln('#9fd08a', 1)}/><ellipse cx="19" cy="34" rx="10.500" ry="12" ${o('#d6282c', '#7d1216')}/><ellipse cx="40" cy="29" rx="9.500" ry="11" ${o('#c21f2a', '#7d1216')}/><path d="M17 23l2 2l2 -2M38 19l2 2l2 -2" ${ln('#5a0e12', 1.2)}/>${shine('M12 31C12 36 14 40 16 42', 1.8, 0.55)}${shine('M34 26C34 30 35 34 37 36', 1.6, 0.5)}<g transform="rotate(-14 44 51)"><path d="M30 51C30 43 58 43 58 51C58 59 30 59 30 51Z" ${o('#c21f2a', '#7d1216')}/><ellipse cx="37.500" cy="51" rx="5.800" ry="4.600" ${o('#e9dfb4', '#8a7a48', 0.9)}/><ellipse cx="50.500" cy="51" rx="5.800" ry="4.600" ${o('#e9dfb4', '#8a7a48', 0.9)}/><path d="M33.500 51C36 49.500 39 52.500 41.500 51M46.500 51C49 49.500 52 52.500 54.500 51" ${ln('#8a7a48', 1)}/></g>`,
  blue_bead: () => `<path d="M4 44C12 36 18 34 24 34M40 34C48 34 54 38 60 46" ${ln('#c8553d', 1.6)}/><path d="M60 46l-3 6M60 46l2 6" ${ln('#c8553d', 1.4)}/><ellipse cx="32" cy="34" rx="16" ry="14" ${o('#5ab4ec', '#1f6fa8', 1.5)}/><path d="M20 40C24 47 40 48 45 40" ${ln('#2f8fd0', 3)} opacity=".6"/><ellipse cx="32" cy="34" rx="4.500" ry="5.500" fill="#174a6e" stroke="#1f6fa8" stroke-width="1"/><path d="M27.500 34H36.500" ${ln('#c8553d', 1.6)}/>${shine('M20 30C21 25 24 22 28 21', 2.4, 0.85)}<circle cx="41" cy="26" r="1.600" fill="#fff" opacity=".7"/><g fill="#5ab4ec" stroke="#1f6fa8" stroke-width=".8"><circle cx="10" cy="54" r="2.200"/><circle cx="16" cy="57" r="1.600"/></g>`,
  clay_marble: () => `<ellipse cx="34" cy="54" rx="19" ry="3.600" fill="#2a1f1a" opacity=".22"/><circle cx="32" cy="32" r="20" ${o('#c8744a', '#7d3f20', 1.5)}/><path d="M15 39C19 48 30 53 41 50C47 48 51 43 52 37C46 44 36 47 26 45C21 44 17 42 15 39Z" fill="#a85a34" opacity=".75"/><g ${ln('#7d3f20', 1)} opacity=".8"><path d="M33 24C36 23 39 25 39 28C39 32 34 34 31 32C27 30 27 24 31 21C36 18 43 21 44 28C45 35 38 40 31 38"/><path d="M14 28l5 2l2 5M46 14l-2 5l3 3"/></g><g fill="#7d3f20" opacity=".55"><circle cx="22" cy="22" r="1"/><circle cx="45" cy="40" r="1.200"/><circle cx="26" cy="45" r="1"/></g><path d="M17 28C18 22 22 17 28 15" ${ln('#f0b890', 2.4)} opacity=".7"/><path d="M52 50l5 2l-1 4l-5 -1Z" ${o('#c8744a', '#7d3f20', 0.9)}/><circle cx="9" cy="52" r="1.800" ${o('#b8683e', '#7d3f20', 0.8)}/>`,
  heliconia_bract: () => `<path d="M30 4C30 20 31 44 32 60" ${ln('#4f8a3a', 2.6)}/><g ${o('#e2302a', '#8a1410')}><path d="M30 14C40 8 52 10 58 18C48 22 38 22 31 20Z"/><path d="M31 28C20 22 10 24 4 32C14 36 24 36 31 34Z"/><path d="M31 42C42 36 52 38 58 46C48 50 38 50 32 48Z"/></g><path d="M32 18C40 20 50 20 58 18M30 32C22 34 12 34 4 32M32 46C40 48 50 48 58 46" ${ln('#f6cf3a', 2.2)}/><path d="M36 14C42 12 48 12 52 14M26 28C20 26 14 27 10 29M37 42C43 40 48 40 52 42" ${ln('#fff', 1.2)} opacity=".4"/>`,
  orchid_petal: () => petalK('#fbf7f0', '#e9a9c0', '#b9a9b0') + `<ellipse cx="33" cy="46" rx="5" ry="8" fill="#f2a9c6" opacity=".5" transform="rotate(18 32 32)"/>`,
  pendulum_feather: () => `<path d="M12 60L44 18" ${ln('#4a4038', 1.5)}/><path d="M18 52l-4 0M22 47l3 2M26 42l-4-1" ${ln('#3f9a8a', 1.3)}/><path d="M40 24C36 14 42 4 54 4C58 14 54 24 44 28C42 27 41 26 40 24Z" ${o('#2fa0d8', '#1c5f86')}/><path d="M47 9C52 6 54 5 54 4C58 12 55 19 50 23C50 18 49 13 47 9Z" fill="#2a2220"/><path d="M42 25L53 7" ${ln('#d6f0fa', 1)}/>`,
  papaya_seed_string: () => `<path d="M6 20C14 44 26 52 34 44C40 38 44 22 58 24" ${ln('#c9a878', 1.5)}/><path d="M58 24c3-2 4 2 2 4" ${ln('#c9a878', 1.5)}/><g ${o('#2a2422', '#000', 0.6)}><ellipse cx="9" cy="27" rx="3.600" ry="4.600" transform="rotate(-20 9 27)"/><ellipse cx="14" cy="37" rx="3.600" ry="4.600" transform="rotate(-30 14 37)"/><ellipse cx="21" cy="45" rx="3.600" ry="4.600" transform="rotate(-50 21 45)"/><ellipse cx="30" cy="47" rx="3.600" ry="4.600" transform="rotate(-100 30 47)"/><ellipse cx="37" cy="40" rx="3.600" ry="4.600" transform="rotate(30 37 40)"/><ellipse cx="42" cy="31" rx="3.600" ry="4.600" transform="rotate(25 42 31)"/><ellipse cx="50" cy="25" rx="3.600" ry="4.600" transform="rotate(60 50 25)"/></g><g fill="#fff" opacity=".55"><circle cx="8" cy="25.500" r="1"/><circle cx="13" cy="35.500" r="1"/><circle cx="20" cy="43.500" r="1"/><circle cx="29" cy="45.500" r="1"/><circle cx="36" cy="38.500" r="1"/><circle cx="41" cy="29.500" r="1"/><circle cx="49" cy="23.500" r="1"/></g>`,
  wild_avocado_stone: () => `<path d="M32 7C46 10 54 26 52 40C50 52 42 58 32 58C22 58 14 52 12 40C10 26 18 10 32 7Z" ${o('#8a5a36', '#4f3018', 1.5)}/><path d="M32 8C28 22 30 44 33 57" ${ln('#4f3018', 1.3)}/><path d="M22 20C18 30 18 42 22 50" ${ln('#b88456', 2.4)} opacity=".7"/><path d="M40 16C45 24 47 36 44 48" ${ln('#6e4424', 1.6)} opacity=".6"/>`,
  gum_nut: () => `<path d="M32 4V14" ${ln('#6e5030', 2.6)}/><path d="M20 16C24 12 40 12 44 16C52 28 52 44 46 54H18C12 44 12 28 20 16Z" ${o('#a8805a', '#5e4226')}/><path d="M16 52C22 48 42 48 48 52C50 56 46 60 32 60C18 60 14 56 16 52Z" ${o('#8a6644', '#5e4226', 1.1)}/><path d="M26 54L32 57L38 54M32 51V57" ${ln('#3a2816', 1.3)}/><path d="M22 26l5 4M40 24l-4 5M24 40l5-3M42 38l-5 2" ${ln('#5e4226', 1.4)}/>${shine('M19 24C17 32 17 40 20 46', 1.8, 0.35)}`,
  spinifex_stem: () => `<path d="M10 60C22 44 34 28 50 8" ${ln('#c99a2e', 2)}/><g ${o('#f0c84a', '#a87a1c', 0.9)}><path d="M50 8C52 3 57 3 58 6C56 10 53 10 50 8Z"/><path d="M46 13C50 9 55 11 55 14C52 17 48 16 46 13Z"/><path d="M45 14C40 11 37 14 38 17C41 19 44 17 45 14Z"/><path d="M41 19C45 16 50 18 50 21C47 24 43 23 41 19Z"/><path d="M40 21C35 18 32 21 33 24C36 26 39 24 40 21Z"/><path d="M36 26C40 23 45 25 45 28C42 31 38 30 36 26Z"/><path d="M35 28C30 25 27 28 28 31C31 33 34 31 35 28Z"/></g><path d="M22 44C14 44 8 40 6 34M27 37C30 30 30 24 28 20" ${ln('#c99a2e', 1.6)}/>`,
  windmill_washer: () => `<ellipse cx="33" cy="46" rx="25" ry="8" fill="#2a1f1a" opacity=".2"/><g transform="rotate(-10 32 34)"><path d="M7 37C7 24 57 24 57 37V42C57 55 7 55 7 42Z" ${o('#6a3a20', '#3f2010', 1.3)}/><path d="M7 37C7 24 57 24 57 37C57 50 7 50 7 37ZM21 36C21 30 43 30 43 36C43 42 21 42 21 36Z" fill-rule="evenodd" ${o('#9aa0a6', '#4a4e54', 1.3)}/><path d="M21 36C21 30 43 30 43 36C43 38 41 39.500 39 40.500C39 36 25 36 25 40.500C23 39.500 21 38 21 36Z" fill="#5a5e64"/><path d="M12 33C16 28 26 26 34 26.500" ${ln('#fff', 1.8)} opacity=".65"/><g fill="#b0623a"><path d="M46 30c4 0 7 3 7 6c-3 1 -6 0 -8 -2Z"/><circle cx="15" cy="40" r="2.200"/><circle cx="30" cy="45.500" r="1.600"/><circle cx="48" cy="42" r="1.400"/></g><path d="M9 43C14 50 28 52 40 51" ${ln('#b0623a', 1.4)} opacity=".8"/></g>`,
  tiny_brass_bell: () => `<circle cx="32" cy="10" r="4.500" ${ln('#8a6418', 2.2)}/><path d="M32 14C44 14 46 28 47 40L52 47H12L17 40C18 28 20 14 32 14Z" ${o('#e3b63a', '#8a6418', 1.5)}/><path d="M12 47H52" ${ln('#8a6418', 2.6)}/><circle cx="32" cy="52" r="4.500" ${o('#b98a1e', '#6e4e10')}/><path d="M22 34C22 26 24 21 28 18" ${ln('#fff', 2.2)} opacity=".6"/><path d="M20 41H44" ${ln('#b98a1e', 1.3)}/>`,
  wooden_clothes_peg: () => `<g transform="rotate(24 32 32)"><path d="M24 4H31V58L26 60L24 44Z" ${o('#e3c692', '#8a6a3a')}/><path d="M33 4H40L40 44L38 60L33 58Z" ${o('#d6b67e', '#8a6a3a')}/><path d="M22 22H42M22 27H42" ${ln('#7a8088', 2.2)}/><circle cx="32" cy="24.500" r="3.600" fill="none" stroke="#9aa0a8" stroke-width="1.800"/><path d="M26 8V40M38 8V40" ${ln('#b89a62', 0.9)} opacity=".7"/></g>`,
  shed_lizard_tail: () => { const C = [], N = 16; for (let i = 0; i <= N; i++) { const u = i / N; C.push([9 + 46 * u, 34 + 16 * Math.sin(u * 5.2 - 0.6) * (1 - 0.35 * u), 7 * Math.pow(1 - u, 0.9) + 0.4]); } const L = [], R = []; for (let i = 0; i <= N; i++) { const p = C[i], q = C[Math.min(N, i + 1)], r0 = C[Math.max(0, i - 1)], dx = q[0] - r0[0], dy = q[1] - r0[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l; L.push([p[0] + nx * p[2], p[1] + ny * p[2]]); R.unshift([p[0] - nx * p[2], p[1] - ny * p[2]]); } const P = (a) => a.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(''); const body = `${P(L)}L${P(R).slice(1)}Z`; let bands = ''; for (let i = 2; i < N; i += 2) { const a = L[i], b = R[N - i]; bands += `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`; } return `<path d="${body}" ${o('#9a7442', '#3a2a16', 1.3)}/><path d="${P(L.slice(8))}L${P(R.slice(0, N - 7)).slice(1)}Z" fill="#3f8fd0"/><path d="${P(C.slice(0, 9).map((q) => [q[0], q[1]]))}" ${ln('#ecd896', 1.4)} opacity=".85"/><path d="${bands}" ${ln('#3a2a16', 0.8)} opacity=".45"/><path d="${body}" fill="none" stroke="#3a2a16" stroke-width="1.300" stroke-linejoin="round"/><ellipse cx="${C[0][0].toFixed(1)}" cy="${C[0][1].toFixed(1)}" rx="2.600" ry="6.800" ${o('#f2b8a8', '#8a4a3a', 1)} transform="rotate(-20 ${C[0][0].toFixed(1)} ${C[0][1].toFixed(1)})"/><circle cx="${C[0][0].toFixed(1)}" cy="${C[0][1].toFixed(1)}" r="1.100" fill="#e9e2d2"/><path d="M58 30q3 3 1 7M61 40q2 4 -1 7M30 56q4 3 8 1" ${ln('#3b2f2a', 1.1)} opacity=".5"/>`; },
  purple_petal: () => petalK('#8a4fd0', '#5a2a9a', '#4a2380'),
  sunset_crest_feather: (u) => featherK(u, [[0, '#f6c9bd'], [0.25, '#e0412e'], [0.5, '#f6cf3a'], [0.68, '#e0412e'], [0.84, '#fffaf0']], '#a85a4a'),
  pecked_banana_end: () => `<ellipse cx="32" cy="57" rx="23" ry="3" fill="#2a1f1a" opacity=".15"/>` + // the stalk end of a banana, peel on, cut across and pecked hollow from the cut
    `<path d="M8 15L13 12L17 19L13 22Z" fill="#6a5a2a" stroke="#3e3216" stroke-width="1.200" stroke-linejoin="round"/><path d="M8 15L13 12" ${ln('#3e3216', 2.4)}/>` +
    `<path d="M14 18C22 20 30 24 38 30L52 40C48 50 42 54 36 52C28 44 20 34 12 24Z" ${o('#f6d23a', '#a8801a', 1.4)}/>` +
    `<path d="M14 21C22 27 30 36 37 48M14 18C24 22 36 30 46 38" ${ln('#d8aa22', 1.1)}/>` +
    `<g fill="#7a5420"><ellipse cx="24" cy="27" rx="1.300" ry=".8"/><ellipse cx="31" cy="36" rx="1" ry=".7"/><ellipse cx="38" cy="35" rx="1.200" ry=".8"/><ellipse cx="20" cy="31" rx=".8" ry=".6"/></g>` +
    `<ellipse cx="45" cy="46" rx="8.500" ry="10.500" transform="rotate(42 45 46)" ${o('#f8eecb', '#a8801a', 1.3)}/><ellipse cx="45" cy="46" rx="5.200" ry="7" transform="rotate(42 45 46)" fill="#d9b678" stroke="#9a7438" stroke-width=".9"/><ellipse cx="45.500" cy="46.500" rx="3" ry="4.400" transform="rotate(42 45 46)" fill="#8a6430"/>` +
    `<path d="M40 41l2 1.500M49 49l-1.500 -2M44 51l.5 -2" ${ln('#7a5420', 1)}/>${shine('M19 22C25 26 31 31 36 37', 1.8, 0.55)}`,
  kiskadee_minnow: () => `<ellipse cx="32" cy="50" rx="24" ry="3" fill="#2a1f1a" opacity=".15"/><g transform="rotate(-10 32 32)">` + // a little silver fish: dark back, silver flank, a forked tail
    `<path d="M47 32L58 22L56 32L58 42Z" ${o('#8aa0b0', '#4a5c6a', 1.3)}/><path d="M50 30L56 25M50 34L56 39" ${ln('#5f7584', 0.9)}/>` +
    `<path d="M30 24L36 18L40 25Z" ${o('#8aa0b0', '#4a5c6a', 1.1)}/><path d="M33 40L37 45L39 39Z" ${o('#8aa0b0', '#4a5c6a', 1)}/>` +
    `<path d="M6 32C10 24 22 21 34 23C42 24 46 28 49 32C46 36 42 40 34 41C22 43 10 40 6 32Z" ${o('#d9e4ea', '#4a5c6a', 1.5)}/>` +
    `<path d="M7 31C12 25 22 23 34 24C42 25 46 29 48.500 32C40 30 22 29 7 31Z" fill="#6f8a9a"/><path d="M12 33C22 33.500 36 33.500 47 33" ${ln('#c79a5a', 1.4)} opacity=".8"/>` +
    `<path d="M17 25C16 29 16 35 18 39" ${ln('#4a5c6a', 1.1)}/><circle cx="12" cy="30.500" r="2.600" fill="#fff" stroke="#4a5c6a" stroke-width=".8"/><circle cx="12.300" cy="30.700" r="1.500" fill="#1f1a18"/><path d="M6.500 33.500L9.500 34" ${ln('#4a5c6a', 1)}/>` +
    `${shine('M20 37C27 38.500 35 38.500 42 36.500', 1.6, 0.8)}</g>`,
  feeder_flower_port: () => { // the yellow plastic flower off a hummingbird feeder's red port: five petals and a hole in the middle
    let p = ''; for (let i = 0; i < 5; i++) { const a = -90 + i * 72; p += `<ellipse cx="32" cy="15" rx="7.500" ry="11" transform="rotate(${a + 90} 32 26) translate(0 0)" ${o('#f6d42c', '#a8861a', 1.2)}/>`; }
    return `<ellipse cx="32" cy="57" rx="16" ry="3" fill="#2a1f1a" opacity=".15"/><path d="M24 34V48C24 53 40 53 40 48V34Z" ${o('#d8352c', '#7a1a14', 1.4)}/><path d="M24 48C24 53 40 53 40 48" ${ln('#7a1a14', 1.2)}/><path d="M27 37V48" ${ln('#f07a6a', 1.6)} opacity=".7"/>` +
      `<g transform="translate(32 28) scale(1 .78) translate(-32 -26)">${p}<circle cx="32" cy="26" r="7.500" fill="#fbe47a" stroke="#a8861a" stroke-width="1"/><circle cx="32" cy="26" r="3.600" fill="#3a2a1a"/><circle cx="32" cy="26" r="5" fill="none" stroke="#e0b62a" stroke-width="1"/></g>` +
      `${shine('M20 21C21 17 24 15 27 14', 1.6, 0.7)}<circle cx="44" cy="20" r="1.100" fill="#fff" opacity=".8"/>`;
  },
  woven_fibre_loop: (u) => { // a whole oropendola nest: a long woven pendulum of palm fibre hung from the tip of a palm frond, the door at the top
    const sack = 'M24 12C22 20 22 28 25 35C21 42 20 52 26 58C31 62 41 62 45 56C49 49 46 40 40 34C35 27 32 19 31 12Z';
    let weave = ''; for (let y = 14; y < 62; y += 3.2) weave += `M14 ${y.toFixed(1)}q18 ${(3 + (y - 14) * 0.05).toFixed(1)} 40 0`;
    let hatch = ''; for (let x = -30; x < 60; x += 4.5) hatch += `M${x} 10l26 52M${x + 26} 10l-26 52`;
    return `<clipPath id="${u}n"><path d="${sack}"/></clipPath><ellipse cx="36" cy="61" rx="13" ry="2.200" fill="#2a1f1a" opacity=".15"/>` +
      `<path d="M3 10C16 5 36 4 58 8" ${ln('#4e6a2a', 2.6)}/>` +
      `<g fill="#6fa040" stroke="#3e5e22" stroke-width=".9" stroke-linejoin="round">${[[6, 8, -18], [14, 6, -24], [40, 5, -12], [47, 5.5, -8], [54, 7, -4]].map(([x, y, r]) => `<path d="M${x} ${y}C${x - 2} ${y + 6} ${x - 4} ${y + 11} ${x - 7} ${y + 15}C${x - 3} ${y + 11} ${x + 1} ${y + 6} ${x + 2} ${y}Z" transform="rotate(${r} ${x} ${y})"/>`).join('')}</g>` +
      `<path d="M25 7C24 9 24 11 24.500 13M30 6C31 8 31 10 30.500 13M27.500 6V13" ${ln('#8a6a2c', 1.6)}/>` +
      `<path d="${sack}" ${o('#c9a35a', '#6a4e1e', 1.5)}/>` +
      `<g clip-path="url(#${u}n)"><path d="${hatch}" ${ln('#9a7634', 0.9)} opacity=".75"/><path d="${weave}" ${ln('#e2c482', 1.1)} opacity=".8"/><path d="M38 36C44 44 44 54 38 60L50 60V36Z" fill="#6a4e1e" opacity=".25"/></g>` +
      `<path d="${sack}" fill="none" stroke="#6a4e1e" stroke-width="1.500" stroke-linejoin="round"/>` +
      `<ellipse cx="28" cy="19" rx="2.600" ry="4" fill="#2e2012" stroke="#6a4e1e" stroke-width=".9"/>` +
      `<path d="M27 58l-2 4M33 61l-1 3M42 59l2 3" ${ln('#9a7634', 1.1)}/>${shine('M24.500 40C23.500 46 24 52 27 56', 1.6, 0.45)}`;
  },
  grass_seed_head: () => `<ellipse cx="32" cy="58" rx="20" ry="3" fill="#2a1f1a" opacity=".15"/>` + // a tiny grass seed head, nibbled half bare: a thin bent stem, a leaf blade, a loose spray of seeds
    `<path d="M14 58C20 46 26 34 30 22C31 18 32 13 33 8" ${ln('#7a6a32', 2.6)}/><path d="M14 58C20 46 26 34 30 22C31 18 32 13 33 8" ${ln('#c8b45a', 1.2)}/>` +
    `<path d="M19 50C10 44 6 36 6 28C12 34 18 40 21 47Z" ${o('#b0a050', '#6a5a24', 1.1)}/>` +
    `<path d="M30 22L40 16M31 18L22 12M32 14L41 9M29 27L38 25M30 22L23 19" ${ln('#8a7a3a', 1)}/>` +
    `<g fill="#e8d07a" stroke="#7a6424" stroke-width=".9">${[[33, 7, -6], [41, 9, 30], [22, 12, -40], [40, 16, 40], [23, 19, -50], [38, 25, 60], [42, 13, 20], [27, 9, -20]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="1.900" ry="3.300" transform="rotate(${r} ${x} ${y})"/>`).join('')}</g>` +
    `<g fill="#e8d07a" stroke="#7a6424" stroke-width=".8"><ellipse cx="46" cy="52" rx="1.700" ry="2.800" transform="rotate(70 46 52)"/><ellipse cx="51" cy="55" rx="1.700" ry="2.800" transform="rotate(20 51 55)"/></g>` +
    `${shine('M28 30C30 24 31 18 32 12', 1, 0.6)}`,
  web_silk_tuft: () => `<ellipse cx="32" cy="56" rx="17" ry="3" fill="#2a1f1a" opacity=".14"/>` + // a little wad of spider-web silk pulled off for the nest: a soft grey-white tuft trailing fine threads
    `<path d="M14 38C10 30 16 22 24 22C28 16 38 16 42 22C50 22 54 30 50 38C52 46 44 52 36 50C30 54 20 52 18 46C12 46 11 41 14 38Z" fill="#f4f2f6" stroke="#8c8a9c" stroke-width="1.300" stroke-linejoin="round"/>` +
    `<path d="M18 34C24 30 30 38 36 32C40 28 46 34 48 32M20 42C26 38 32 46 38 40C42 37 46 42 48 40M24 28C28 26 34 30 40 26" fill="none" stroke="#a8a6b8" stroke-width=".9" stroke-linecap="round"/>` +
    `<path d="M26 36C30 34 34 40 40 36" fill="none" stroke="#c8c6d6" stroke-width="2.400" stroke-linecap="round" opacity=".8"/>` +
    `<path d="M50 36C55 34 58 30 61 24M48 44C54 46 57 50 60 56M14 40C9 42 6 46 4 52M22 22C20 16 22 10 18 5M40 18C42 12 46 9 49 6" fill="none" stroke="#9896aa" stroke-width=".8" stroke-linecap="round"/>` +
    `<circle cx="61" cy="24" r="1" fill="#c6d6f0"/><circle cx="4" cy="52" r="1" fill="#c6d6f0"/><circle cx="18" cy="5" r=".9" fill="#c6d6f0"/>` +
    `<g fill="#8a6a4e"><path d="M33 44l3 -1l.6 2l-3 .8Z"/><circle cx="27" cy="31" r=".9"/></g>` +
    `${shine('M20 30C22 26 26 24 30 24', 1.6, 0.9)}`,
  mud_pellet: () => `<ellipse cx="32" cy="55" rx="20" ry="3.200" fill="#2a1f1a" opacity=".16"/>` + // a beakful of nest mud dropped on the way: a lumpy pellet, bill-pinched at one end, a few grass stems stuck in it
    `<path d="M12 40C10 30 16 22 26 21C34 18 44 20 50 27C56 33 55 44 48 49C40 54 26 54 18 50C14 48 12 44 12 40Z" ${o('#9a6a42', '#5a3a1e', 1.5)}/>` +
    `<path d="M14 44C24 50 40 50 50 45C46 51 38 53 30 53C22 53 16 49 14 44Z" fill="#7a5030"/>` +
    `<path d="M44 24C48 22 52 24 52 28M47 30C50 28 52 30 51 33" ${ln('#5a3a1e', 1.2)}/>` +
    `<g fill="#6e4628"><circle cx="24" cy="32" r="1.600"/><circle cx="34" cy="38" r="1.300"/><circle cx="40" cy="31" r="1.100"/><circle cx="21" cy="42" r="1.200"/><circle cx="30" cy="27" r=".9"/></g>` +
    `<g fill="#c49a6a"><circle cx="27" cy="36" r=".9"/><circle cx="37" cy="44" r=".8"/><circle cx="44" cy="38" r=".9"/></g>` +
    `<path d="M20 26L10 14M26 22L24 10M38 44L50 58M17 36L5 40" ${ln('#d8b860', 1.6)}/>` +
    `${shine('M17 33C19 28 23 25 28 24', 1.8, 0.4)}`,
  cracked_almond: () => `<ellipse cx="32" cy="56" rx="22" ry="3" fill="#2a1f1a" opacity=".15"/>` + // an almond in its pitted shell, split down the seam with the brown kernel showing
    `<g transform="rotate(-24 22 34)"><path d="M22 8C32 16 34 30 32 42C30 52 24 56 20 56C14 52 10 42 11 30C12 20 16 12 22 8Z" ${o('#d9b07a', '#8a6232', 1.4)}/>` +
    `<g fill="#a87a44">${[[18, 20], [22, 26], [16, 32], [24, 36], [19, 42], [26, 46], [15, 26], [27, 22], [21, 50], [28, 30]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.100" ry=".8"/>`).join('')}</g><path d="M22 8C25 20 26 40 20 56" ${ln('#8a6232', 1.3)}/></g>` +
    `<g transform="rotate(22 44 34)"><path d="M44 10C53 16 55 30 53 42C51 51 47 55 44 55C38 52 35 42 36 30C37 20 39 14 44 10Z" ${o('#e6c48e', '#8a6232', 1.4)}/>` +
    `<path d="M44 14C50 20 51 32 49 42C47 49 45 51 44 51C40 48 39 40 40 30C41 22 42 17 44 14Z" ${o('#9a5e30', '#5a3416', 1.1)}/><path d="M44 17C46 26 46 38 44 48M41 24C41 32 42 40 43 46" ${ln('#7a4622', 0.9)}/>` +
    `${shine('M42 22C41 28 41 34 42 40', 1.4, 0.45)}</g>`,
  mud_nest_cup: () => { // a broken piece of a robin's nest cup: dry grass outside, a packed mud wall, fine grass lining the inside
    let straws = ''; for (const [x0, y0, x1, y1] of [[6, 30, 16, 52], [10, 24, 24, 56], [52, 20, 44, 50], [58, 30, 46, 54], [14, 40, 36, 58], [30, 56, 54, 42], [4, 38, 14, 34], [60, 24, 56, 18]]) straws += `M${x0} ${y0}Q${(x0 + x1) / 2 + 4} ${(y0 + y1) / 2 - 3} ${x1} ${y1}`;
    return `<ellipse cx="32" cy="58" rx="23" ry="3" fill="#2a1f1a" opacity=".15"/>` +
      `<path d="M7 26C7 44 18 56 32 56C46 56 57 44 57 26C50 30 42 31 32 31C22 31 14 30 7 26Z" ${o('#d8bc7a', '#8a6a34', 1.4)}/>` +
      `<path d="${straws}" ${ln('#b8984e', 1.3)}/><path d="M9 34C14 46 22 52 32 52M44 50C50 46 54 40 55 32" ${ln('#f0dca0', 1.1)} opacity=".8"/>` +
      `<path d="M13 28C14 40 22 48 32 48C42 48 50 40 51 28C45 31 39 32 32 32C25 32 19 31 13 28Z" ${o('#7a5434', '#4e3420', 1.2)}/>` + // the mud wall
      `<g fill="#5e3e24"><circle cx="22" cy="38" r="1.300"/><circle cx="36" cy="42" r="1.100"/><circle cx="44" cy="36" r="1.200"/><circle cx="29" cy="36" r=".8"/></g>` +
      `<path d="M17 30C19 38 25 43 32 43C39 43 45 38 47 30C42 32 37 33 32 33C27 33 22 32 17 30Z" fill="#e8d6a0" stroke="#a8884a" stroke-width=".9"/>` + // the soft grass lining
      `<path d="M20 33C24 38 28 40 34 40M28 34C33 37 38 37 43 33M22 35C26 36 30 36 34 35" ${ln('#b8984e', 0.8)}/>` +
      `<path d="M7 26C14 30 22 31 32 31C42 31 50 30 57 26" ${ln('#8a6a34', 1.2)}/>`;
  },
  barred_back_feather: (u) => { // a red-bellied woodpecker's back feather: black and white in neat bars across the vane
    const pd = 'M17 50C13 36 24 15 49 9C53 27 42 46 21 52L24 45L17 50Z';
    let bars = ''; for (let i = 0; i < 9; i++) { const t = 0.08 + i * 0.1, x = 14 + 36 * t, y = 54 - 44 * t; bars += `M${(x - 14).toFixed(1)} ${(y - 12).toFixed(1)}L${(x + 14).toFixed(1)} ${(y + 12).toFixed(1)}`; }
    return `<ellipse cx="32" cy="58" rx="21" ry="3" fill="#2a1f1a" opacity=".13"/><path d="${pd}" fill="${W}"/><clipPath id="${u}c"><path d="${pd}"/></clipPath><g clip-path="url(#${u}c)"><path d="${bars}" ${ln('#2d2826', 3.2)}/></g>` +
      `<path d="${pd}" fill="none" stroke="#3a3430" stroke-width="1.300" stroke-linejoin="round"/><path d="M10 58L47 12" ${ln('#e8e2d6', 1.5)}/>`;
  },
  brown_blue_feather: (u) => { // a bunting feather: blue where the light hits it, plain brown-black where the window shines through
    const pd = 'M17 50C13 36 24 15 49 9C53 27 42 46 21 52L24 45L17 50Z';
    return `<ellipse cx="32" cy="58" rx="21" ry="3" fill="#2a1f1a" opacity=".13"/><path d="${pd}" fill="#2f62d2"/><clipPath id="${u}c"><path d="${pd}"/></clipPath>` +
      `<g clip-path="url(#${u}c)"><path d="M10 58L47 12L60 24L60 64Z" fill="#4a3a30"/><path d="M47 12L60 24" fill="none"/><path d="M14 40C22 30 30 22 42 14" ${ln('#6a98ee', 2)} opacity=".7"/><path d="M30 46C36 40 42 32 48 22" ${ln('#6a5446', 1.6)} opacity=".7"/></g>` +
      `<path d="${pd}" fill="none" stroke="#1f2f6a" stroke-width="1.300" stroke-linejoin="round"/><path d="M10 58L47 12" ${ln('#d8dce6', 1.5)}/>` +
      `<path d="M26 30l-5 0M33 22l-5-1M30 42l6 1M38 33l6 0" ${ln('#1f2f6a', 1)} opacity=".45"/>`;
  },
  red_shafted_feather: (u) => featherK(u, [[0, '#7a5e50'], [0.14, '#e88a70'], [0.78, '#ec9a80'], [0.9, '#5a4640']], '#9a4a36', '#d8402a') + // salmon underneath with a red shaft and a dusky tip
    `<path d="M22 44C28 36 36 26 44 16" ${ln('#f6c4b0', 1.3)} opacity=".6"/>`,
  currant_sprig: () => { // red-flowering currant: a drooping spray of small pink-red tubular flowers and one lobed leaf
    let fl = '';
    for (const [x, y, r] of [[30, 18, 10], [34, 25, 20], [37, 32, 26], [39, 39, 30], [40, 46, 34], [40, 53, 40], [24, 24, -10], [27, 31, 0]]) fl += `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-2.400 -1C-2.600 2 -2 4.500 0 5.500C2 4.500 2.600 2 2.400 -1Z" ${o('#d8386a', '#8a1a3e', 0.8)}/><path d="M-3.600 5.400L0 4L3.600 5.400L1.800 7.400H-1.800Z" fill="#f6b4c8" stroke="#8a1a3e" stroke-width=".6" stroke-linejoin="round"/></g>`;
    return `<ellipse cx="32" cy="59" rx="20" ry="3" fill="#2a1f1a" opacity=".13"/>` +
      `<path d="M8 10C18 8 28 12 32 18C36 26 40 38 40 54M30 18C27 22 25 26 24 30" ${ln('#6a4a32', 1.8)}/>` +
      `<path d="M12 12C6 14 4 22 8 28C10 24 14 24 14 28C18 26 20 22 18 18C22 18 22 12 18 10C16 8 14 10 12 12Z" ${o('#7ea050', '#4f6e2e', 1.1)}/><path d="M10 26L14 16M14 16L18 13M14 16L17 21" ${ln('#4f6e2e', 0.8)}/>` + fl;
  },
  potted_acorn: () => // the rim of a terracotta geranium pot, an acorn pushed into the soil and a leaf laid over it
    `<ellipse cx="32" cy="59" rx="24" ry="3" fill="#2a1f1a" opacity=".15"/>` +
    `<path d="M8 30L14 58H50L56 30Z" ${o('#c8714a', '#7a3a20', 1.4)}/><path d="M5 24H59V33H5Z" ${o('#d6845a', '#7a3a20', 1.3)}/><path d="M9 28H55" ${ln('#e8a27a', 1.2)} opacity=".7"/>` +
    `<ellipse cx="32" cy="25" rx="24" ry="4.500" fill="#4a3424" stroke="#2e2014" stroke-width="1"/><g fill="#6e5038"><circle cx="18" cy="25" r="1"/><circle cx="46" cy="24" r="1.100"/><circle cx="38" cy="27" r=".8"/></g>` +
    `<g transform="translate(-6 0)"><path d="M23 27C22 16 27 8 33 8C39 8 44 16 42 26C41 31 25 32 23 27Z" ${o('#d9a04e', '#7d5320', 1.2)}/><path d="M18 26C24 24 30 27 35 25C40 24 44 26 48 26C46 29 22 30 18 26Z" fill="#4a3424"/><path d="M21 16C22 7 43 6 45 15C41 18 26 19 21 16Z" ${o('#8a5a2c', '#4a2f14', 1.1)}/><path d="M33 7V2.500" ${ln('#4a2f14', 1.6)}/><path d="M25 13l3 2.500l3-2.500l3 2.500l3-2.500l3 2.500" ${ln('#4a2f14', 0.8)} opacity=".6"/>${shine('M27 22C27 19 28 17 30 16', 1.5, 0.6)}</g>` +
    `<path d="M40 25C44 19 52 16 59 17C57 23 50 27 42 27Z" ${o('#a8b46a', '#5e6a30', 1.1)}/><path d="M41 26C46 23 52 20 57 18" ${ln('#5e6a30', 0.9)}/>`,
  rusty_dove_feather: (u) => { // an Inca dove's flight feather: rusty chestnut on its inner vane, grey-brown on the outer, a dusky tip
    const pd = 'M17 50C13 36 24 15 49 9C53 27 42 46 21 52L24 45L17 50Z';
    return `<ellipse cx="32" cy="58" rx="21" ry="3" fill="#2a1f1a" opacity=".13"/><path d="${pd}" fill="#b5582e"/><clipPath id="${u}c"><path d="${pd}"/></clipPath>` +
      `<g clip-path="url(#${u}c)"><path d="M4 50L47 12L20 4L0 30Z" fill="#9a8b7b"/><path d="M36 2C46 10 52 20 60 26L60 0Z" fill="#4e4038"/><path d="M30 46C36 40 42 32 48 22" ${ln('#d47a4a', 1.6)} opacity=".7"/><path d="M18 34C24 26 30 20 38 14" ${ln('#b4a696', 1.4)} opacity=".7"/></g>` +
      `<path d="${pd}" fill="none" stroke="#6a3a1c" stroke-width="1.300" stroke-linejoin="round"/><path d="M10 58L47 12" ${ln('#efe2cc', 1.5)}/>`;
  },
  palm_fiber_strand: () => // a strip of palm leaf with stitch holes along its edge and a wiry fibre threaded in and out of them, its loose end curling away
    `<ellipse cx="32" cy="58" rx="24" ry="3" fill="#2a1f1a" opacity=".13"/>` +
    `<path d="M6 46C18 36 34 24 58 12L60 18C38 30 22 42 9 52Z" ${o('#c2b86e', '#6e6a2e', 1.2)}/><path d="M8 49C22 38 38 26 59 15" ${ln('#8f8a44', 1)}/>` +
    [[14, 44.5], [22, 38.5], [30, 32.8], [38, 27.4], [46, 22.4]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.300" ry=".9" transform="rotate(-30 ${x} ${y})" fill="#4e4a22"/>`).join('') +
    `<path d="M10 47C12 41 15 41 14 44.500C16 48 20 43 22 38.500C24 34 28 34 30 32.800C32 36 37 31 38 27.400C40 24 44 25 46 22.400C49 18 52 24 54 30C56 36 50 42 54 46C57 49 60 46 58 42" ${ln('#d9b47a', 1.6)}/>` +
    `<path d="M10 47C12 41 15 41 14 44.500C16 48 20 43 22 38.500C24 34 28 34 30 32.800C32 36 37 31 38 27.400C40 24 44 25 46 22.400C49 18 52 24 54 30C56 36 50 42 54 46C57 49 60 46 58 42" ${ln('#8a6a3a', 0.5)} opacity=".6"/>`,
  gilded_feather: (u) => featherK(u, [[0, '#e0ad30'], [0.22, '#c49a44'], [0.34, '#8a7258'], [0.78, '#9a8064'], [0.9, '#54463a']], '#5e4a34', '#f2c23a') + // plain brown on top with the vane's base washed gold, and one straight gold shaft up the middle (no gold rim round the edge: it reads as a wire outline)
    `<path d="M10 58L47 12" ${ln('#f6c935', 2)}/>`,
  toast_crust: (u) => { // the corner of a slice of toast: a golden-brown crust along two sides, the pale crumb inside toasted golden toward the crust, nibbled into scallops along a diagonal edge
    let bite = 'M10 18L46 16.500L46.500 52';
    for (let i = 0; i < 7; i++) { const t0 = i / 7, t1 = (i + 1) / 7, x0 = 46.5 - 36.5 * t0, y0 = 52 - 34 * t0, x1 = 46.5 - 36.5 * t1, y1 = 52 - 34 * t1; bite += `Q${f((x0 + x1) / 2 - (i % 2 ? 4 : 5))} ${f((y0 + y1) / 2 + (i % 2 ? 4 : 5))} ${f(x1)} ${f(y1)}`; }
    bite += 'Z';
    return `<g transform="rotate(8 32 32)"><ellipse cx="32" cy="57" rx="22" ry="3" fill="#2a1f1a" opacity=".14"/>` +
      `<radialGradient id="${u}c" gradientUnits="userSpaceOnUse" cx="48" cy="14" r="42"><stop offset=".12" stop-color="#e0a85a"/><stop offset=".42" stop-color="#f0cf8e"/><stop offset=".8" stop-color="#f8ebc8"/></radialGradient>` +
      `<path d="${bite}" fill="url(#${u}c)" stroke="#a8823e" stroke-width="1.1" stroke-linejoin="round"/>` +
      `<g fill="#d9b06a" opacity=".8"><ellipse cx="38" cy="26" rx="1.300" ry=".8"/><ellipse cx="30" cy="23" rx="1" ry=".6"/><ellipse cx="41" cy="38" rx="1" ry=".7"/><ellipse cx="35" cy="31" rx=".8" ry=".6"/><ellipse cx="22" cy="21.500" rx=".9" ry=".6"/><ellipse cx="42" cy="46" rx=".8" ry=".6"/></g>` +
      `<path d="M8 13L51 10.500L53.500 53L46.500 53L46 16.500L8.500 19Z" ${o('#b8742e', '#6e3e14', 1.3)}/>` +
      `<path d="M12 15L49 13M50.500 16L51.500 50" ${ln('#d89a50', 1.1)} opacity=".8"/>` +
      `<g fill="#f0dcae" stroke="#a8823e" stroke-width=".5"><circle cx="16" cy="40" r="1.400"/><circle cx="23" cy="49" r="1"/><circle cx="11" cy="50" r="1.200"/></g></g>`;
  },
  anvil_snail_shell: () => // a banded garden-snail shell, cracked open on one side, on the thrush's flat anvil stone with a few shell shards
    `<ellipse cx="32" cy="58" rx="25" ry="3" fill="#2a1f1a" opacity=".15"/>` +
    `<path d="M6 56C6 47 16 43 32 43C48 43 58 47 58 56Z" ${o('#b7b2aa', '#6f6a64', 1.2)}/><path d="M12 49C20 46 42 45 52 48" ${ln('#e2ded6', 1.2)}/>` +
    `<path d="M14 40C12 26 22 14 35 15C48 16 53 28 49 37C46 44 36 46 27 45C20 44 15 43 14 40Z" ${o('#e8c46a', '#7a5426', 1.3)}/>` +
    `<path d="M20 38C17 28 24 19 34 20C43 21 46 29 43 34C40 39 33 39 31 35C29 31 32 27 36 28" ${ln('#6a3c1c', 2.6)}/><path d="M17 42C15 30 22 18 33 17" ${ln('#6a3c1c', 1.3)} opacity=".6"/>` +
    `<path d="M40 17L44 22L40 25L45 29L50 27C51 22 47 18 40 17Z" fill="#4a3018" stroke="#7a5426" stroke-width="1" stroke-linejoin="round"/>` + // the broken-out hole
    `<path d="M14 40C15 43 21 45 27 45C21 46 15 45 14 40Z" fill="#f4e2b0"/>${shine('M22 22C25 19 29 18 32 18', 1.6, 0.55)}` +
    `<g fill="#e8c46a" stroke="#7a5426" stroke-width=".7" stroke-linejoin="round"><path d="M50 46L55 44L54 48Z"/><path d="M8 47L12 45L12 49Z"/><path d="M44 52L48 51L46 54Z"/></g>`,
  blue_covert_feather: (u) => { // a jay's wing covert: electric blue finely barred black, with pale blue between the bars, grey-white down at the base
    const pd = 'M20 50C15 38 24 20 46 12C51 28 42 44 24 51L26 45L20 50Z';
    let bars = ''; for (let i = 0; i < 7; i++) { const t = 0.3 + i * 0.1, x = 14 + 36 * t, y = 54 - 44 * t; bars += `M${(x - 14).toFixed(1)} ${(y - 12).toFixed(1)}L${(x + 14).toFixed(1)} ${(y + 12).toFixed(1)}`; }
    return `<ellipse cx="32" cy="58" rx="20" ry="3" fill="#2a1f1a" opacity=".13"/><path d="${pd}" fill="#3f8ce6"/><clipPath id="${u}c"><path d="${pd}"/></clipPath>` +
      `<g clip-path="url(#${u}c)"><path d="M0 62L34 30L4 30Z" fill="#d6dce4"/><path d="M0 62L34 30L40 64Z" fill="#c4cad4"/><path d="${bars}" ${ln('#16264e', 2.2)}/><path d="${bars}" ${ln('#bfe0ff', 0.7)} transform="translate(2.200 -2.600)"/></g>` +
      `<path d="${pd}" fill="none" stroke="#1f3a6a" stroke-width="1.300" stroke-linejoin="round"/><path d="M12 58L45 14" ${ln('#eef0f4', 1.4)}/>`;
  },
  lichen_nest_cup: () => // a hummingbird's nest cup, half a walnut shell in size: felted pale plant down inside, grey-green lichen flakes stuck all over the outside with spider silk, a stub of the twig it hung from
    `<ellipse cx="32" cy="57" rx="21" ry="3" fill="#2a1f1a" opacity=".14"/><path d="M6 20C18 24 40 22 58 14" ${ln('#6a4a32', 2.6)}/>` +
    `<path d="M14 26C14 42 22 54 32 54C42 54 50 42 50 26C44 30 38 31 32 31C26 31 20 30 14 26Z" ${o('#c8b896', '#7a6a4a', 1.3)}/>` +
    [[20, 34, 3.2, '#9cb08a'], [28, 42, 3.6, '#b4c0a0'], [38, 38, 3.4, '#8fa47e'], [44, 31, 2.8, '#a8b894'], [24, 47, 2.8, '#8fa47e'], [36, 48, 3, '#a8b894'], [31, 35, 2.4, '#c4ccb0'], [43, 44, 2.4, '#9cb08a']].map(([x, y, r, c]) => `<path d="M${x - r} ${y}C${x - r} ${y - r * 1.2} ${x + r * 0.4} ${y - r * 1.1} ${x + r} ${y - r * 0.3}C${x + r * 1.1} ${y + r * 0.8} ${x - r * 0.2} ${y + r} ${x - r} ${y}Z" ${o(c, '#5e6e50', 0.6)}/>`).join('') +
    `<ellipse cx="32" cy="27.500" rx="18" ry="4.600" ${o('#f6efe0', '#a89878', 1.1)}/><path d="M19 28C25 30 39 30 45 27" ${ln('#d8ccb0', 1.1)}/>` +
    `<path d="M14 26C11 30 12 36 15 40M50 26C53 30 52 36 49 40" ${ln('#e8e4dc', 0.6)} opacity=".8"/>`,
  sugar_packet: () => // a paper sugar sachet from the breakfast table, torn open at one corner and picked clean, a few grains spilt
    `<g transform="rotate(-14 32 32)"><ellipse cx="32" cy="56" rx="22" ry="3" fill="#2a1f1a" opacity=".13"/>` +
    `<path d="M10 18H48L54 12L51 20L54 25L54 50H10Z" ${o('#fbf8f0', '#9a9284', 1.3)}/>` +
    `<path d="M10 24H52M10 44H54" ${ln('#d8cfbe', 1)}/><path d="M10 27H54V35H10Z" fill="#4a7ab8"/><path d="M10 37H54V39H10Z" fill="#e2a83a"/>` +
    `<g fill="#fbf8f0"><circle cx="20" cy="31" r="1.600"/><circle cx="26" cy="31" r="1.600"/><circle cx="32" cy="31" r="1.600"/></g>` +
    `<path d="M48 18L54 12" ${ln('#9a9284', 1.1)}/><path d="M46 20C47 21 49 21 50 20" ${ln('#c8bfae', 0.9)}/></g>` +
    `<g fill="#fffdf8" stroke="#c8c2b4" stroke-width=".5"><rect x="52" y="44" width="2.400" height="2.400"/><rect x="56" y="49" width="2" height="2"/><rect x="49" y="52" width="2" height="2"/></g>`,
  wild_nutmeg: () => // a glossy brown wild-nutmeg seed half wrapped in its scarlet lace (the aril)
    `<ellipse cx="32" cy="57" rx="19" ry="3" fill="#2a1f1a" opacity=".15"/>` +
    `<path d="M14 34C14 20 24 12 34 12C46 12 52 22 51 34C50 46 41 54 31 53C21 52 14 46 14 34Z" ${o('#6e4126', '#3a200e', 1.4)}/>` +
    `<path d="M20 26C22 20 27 16 33 15" ${ln('#9a6a44', 2)} opacity=".8"/>` +
    `<path d="M16 40C20 30 18 24 24 18M22 48C27 38 25 28 31 20C34 16 37 15 40 16M30 52C34 44 32 34 38 28C42 24 46 24 49 27M40 50C43 44 42 38 47 34" ${ln('#7a1410', 4.400)}/>` +
    `<path d="M16 40C20 30 18 24 24 18M22 48C27 38 25 28 31 20C34 16 37 15 40 16M30 52C34 44 32 34 38 28C42 24 46 24 49 27M40 50C43 44 42 38 47 34" ${ln('#e2342a', 2.800)}/>` +
    `<path d="M18 34C24 32 30 34 36 32C40 31 45 32 50 34M20 44C26 42 32 44 38 42C42 41 45 42 48 43" ${ln('#e2342a', 1.6)}/>${shine('M38 20C42 21 45 23 47 26', 1.6, 0.6)}`,
  curled_crest_feather: (u) => // a long thin crest feather, lemon-yellow at the base fading to grey at the tip, the tip curled over like a question mark
    `<ellipse cx="32" cy="58" rx="20" ry="3" fill="#2a1f1a" opacity=".13"/>` +
    `<linearGradient id="${u}g" gradientUnits="userSpaceOnUse" x1="16" y1="56" x2="40" y2="8"><stop offset=".1" stop-color="#f2d43c"/><stop offset=".5" stop-color="#e2cc5a"/><stop offset=".78" stop-color="#a6a39a"/></linearGradient>` +
    `<path d="M15 56C18 44 22 32 26 22C29 14 34 8 41 7C48 6 52 12 49 17C47 21 41 20 42 16C43 13 46 13 46 15C44 11 37 12 34 18C30 26 27 38 22 55Z" fill="url(#${u}g)" stroke="#8a8250" stroke-width="1.200" stroke-linejoin="round"/>` +
    `<path d="M18 56C21 44 25 32 29 22C32 15 37 11 42 11" ${ln('#fffbe0', 1.2)} opacity=".75"/>` +
    `<path d="M20 46l-4 -3M22 40l-4 -3M24 34l-4 -2M27 40l4 1M29 33l4 1M31 26l4 0" ${ln('#b8a648', 0.9)} opacity=".6"/>`,
  spinifex_tuft: () => // the tip of a spinifex tussock: stiff needle-sharp leaves, straw-gold and blue-green, rising from a lump of amber resin
    `<ellipse cx="32" cy="57" rx="22" ry="3" fill="#2a1f1a" opacity=".14"/>` +
    [[-36, '#b8b06a'], [-24, '#8aa48a'], [-12, '#c8bc72'], [0, '#7e9a80'], [12, '#c2b46a'], [24, '#8aa48a'], [36, '#b8a862'], [-6, '#d2c682'], [6, '#94ac90']].map(([a, c]) => `<path d="M32 50L${f(32 + Math.sin(a * D2R) * 44)} ${f(50 - Math.cos(a * D2R) * 44)}" ${ln('#4e5a3a', 3.4)} transform="rotate(${a * 0.1} 32 50)"/><path d="M32 50L${f(32 + Math.sin(a * D2R) * 43)} ${f(50 - Math.cos(a * D2R) * 43)}" ${ln(c, 2)} transform="rotate(${a * 0.1} 32 50)"/>`).join('') +
    `<path d="M20 52C20 44 26 41 32 41C38 41 44 44 44 52C40 55 24 55 20 52Z" ${o('#d89a3a', '#8a5418', 1.2)}/>${shine('M25 46C27 44 30 43 33 43', 1.4, 0.65)}`,
  saltbush_sprig: () => // a sprig of old-man saltbush: small silvery blue-grey leaves up a pale twig, a cluster of pinkish winged fruits at the top
    `<ellipse cx="32" cy="58" rx="20" ry="3" fill="#2a1f1a" opacity=".13"/><path d="M22 56C26 44 30 32 38 14M28 40C24 36 20 34 15 34M33 28C38 26 43 26 48 28" ${ln('#8a7a62', 1.8)}/>` +
    [[20, 50, -60], [27, 46, 60], [22, 40, -70], [31, 36, 50], [16, 34, -100], [26, 33, -40], [35, 30, 70], [45, 27, 100], [31, 24, -40], [38, 22, 50]].map(([x, y, r]) => `<path d="M0 0C-3.400 -3 -3 -8 0 -10C3 -8 3.400 -3 0 0Z" transform="translate(${x} ${y}) rotate(${r})" ${o('#b4c4ba', '#6e8274', 0.9)}/>`).join('') +
    [[38, 12], [42, 16], [34, 10], [40, 8], [45, 11]].map(([x, y]) => `<path d="M${x} ${y - 3.400}L${x + 3} ${y}L${x} ${y + 3.400}L${x - 3} ${y}Z" ${o('#eaa0aa', '#a85a68', 0.8)}/>`).join(''),
  split_sunflower_shell: () => // a black-and-grey striped sunflower seed shell split clean along its seam into two little canoes, the kernel gone
    `<ellipse cx="32" cy="54" rx="24" ry="3" fill="#2a1f1a" opacity=".13"/>` +
    [[20, 30, -28], [42, 36, 22]].map(([x, y, r], i) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-15 0C-12 -7 6 -8 15 -1C8 6 -10 7 -15 0Z" ${o('#2e2a28', '#161312', 1.2)}/>` +
      `<path d="M-12 ${i ? -1 : 1}C-6 ${i ? -4.5 : -3.5} 4 ${i ? -4.5 : -4} 12 -1C4 ${i ? 1.5 : 2.5} -6 ${i ? 2 : 3} -12 ${i ? -1 : 1}Z" fill="#d9cfbc"/>` +
      `<path d="M-13 -2.5C-6 -6 5 -6.5 13 -2.5M-11 3.4C-4 5 5 4.5 12 1.6" ${ln('#e8e2d4', 1.1)} opacity=".85"/></g>`).join(''),
  cattail_head: () => // a brown cattail off the ditch on its stiff stalk, its velvet head burst open down one side into a puff of fluff
    `<ellipse cx="32" cy="58" rx="18" ry="2.6" fill="#2a1f1a" opacity=".13"/><path d="M30 58L33 4" ${ln('#6f8a4a', 2.4)}/>` +
    `<path d="M26 18C26 12 38 12 38 18L38.500 44C38.500 50 25.500 50 25.500 44Z" ${o('#7a4e2c', '#3e2614', 1.2)}/><path d="M29 19L29 43" ${ln('#a07048', 1.4)} opacity=".8"/>` +
    `<path d="M38 22C46 20 53 24 52 31C57 33 56 41 50 42C50 48 42 49 38 44Z" fill="#f3ead8" stroke="#c8b89a" stroke-width="1"/>` +
    `<g ${ln('#c8b89a', 0.8)}><path d="M42 28l6 -3M43 34l8 0M42 40l6 3"/></g><g fill="#fffaf0" stroke="#c8b89a" stroke-width=".6"><circle cx="54" cy="22" r="1.6"/><circle cx="58" cy="30" r="1.3"/><circle cx="57" cy="40" r="1.4"/></g>` +
    `<path d="M54 22l-4 3M58 30l-5 1M57 40l-5 -1" ${ln('#c8b89a', 0.6)}/>`,
  rose_hip: () => // a shrivelled red rose hip from the hedge rose, its dried sepals still crowning the top, pecked open down one side to the pale seeds
    `<ellipse cx="32" cy="57" rx="16" ry="2.6" fill="#2a1f1a" opacity=".13"/><path d="M33 52C36 56 40 58 46 58" ${ln('#6a5a3a', 2)}/>` +
    `<path d="M32 12C42 12 48 22 47 33C46 44 40 52 32 52C24 52 18 44 18 33C18 22 22 12 32 12Z" ${o('#c8342c', '#6e1a14', 1.3)}/>` +
    `<path d="M36 22C42 26 43 38 38 46C34 44 32 34 36 22Z" fill="#f2dcb0" stroke="#8a4a2a" stroke-width=".9" stroke-linejoin="round"/>` +
    `<g fill="#e8c27a" stroke="#8a5a2a" stroke-width=".5"><ellipse cx="37" cy="30" rx="1.4" ry="2"/><ellipse cx="38.500" cy="36" rx="1.300" ry="1.900"/><ellipse cx="37" cy="41" rx="1.200" ry="1.700"/></g>` +
    `<path d="M32 13L26 4M32 13L30 3M32 13L36 3M32 13L40 6M32 13L23 9" ${ln('#4a3a24', 1.6)}/>${shine('M23 26C23 22 25 19 28 17', 1.8, 0.55)}`,
  nibbled_pansy: () => // a pansy from the window box, its two purple upper petals and three yellow lower ones nibbled round the edges into lace
    `<ellipse cx="32" cy="57" rx="18" ry="2.6" fill="#2a1f1a" opacity=".13"/><path d="M32 40C30 48 26 53 22 57" ${ln('#5a7a3a', 2)}/>` +
    `<path d="M32 30C26 16 14 8 10 18C8 24 12 26 11 29C14 31 22 33 32 30Z" ${o('#6a3a9a', '#34184e', 1.1)}/>` +
    `<path d="M32 30C38 16 50 8 54 18C56 24 52 26 53 29C50 31 42 33 32 30Z" ${o('#6a3a9a', '#34184e', 1.1)}/>` +
    `<path d="M32 30C22 28 10 30 11 38C12 44 18 42 20 45C25 44 30 38 32 30Z" ${o('#f2c42c', '#8a6a14', 1.1)}/>` +
    `<path d="M32 30C42 28 54 30 53 38C52 44 46 42 44 45C39 44 34 38 32 30Z" ${o('#f2c42c', '#8a6a14', 1.1)}/>` +
    `<path d="M32 30C40 34 41 44 37 50C35 47 33 49 32 51C30 48 28 48 27 50C23 44 24 34 32 30Z" ${o('#f6cc34', '#8a6a14', 1.1)}/>` +
    `<path d="M32 31L32 44M32 31L26 40M32 31L38 40M32 31L21 35M32 31L43 35" ${ln('#4a2a5a', 1.1)} opacity=".75"/><circle cx="32" cy="31" r="2" fill="#f8f0d8" stroke="#8a6a14" stroke-width=".6"/>`,
  madrone_berries: () => // a little bunch of warty orange-red madrone berries on their stalks, with one leathery leaf
    `<ellipse cx="32" cy="57" rx="20" ry="2.6" fill="#2a1f1a" opacity=".13"/><path d="M12 40C24 30 36 22 50 18C44 30 30 40 12 40Z" ${o('#5e8a4a', '#32502a', 1.1)}/><path d="M14 39C26 32 38 25 48 20" ${ln('#a8c48a', 1)} opacity=".8"/>` +
    `<path d="M38 14L38 24M38 24L28 34M38 24L36 38M38 24L46 34M38 24L44 44M38 24L24 44" ${ln('#8a5a3a', 1.3)}/>` +
    [[28, 36, 5], [36, 40, 5.2], [46, 36, 4.8], [44, 46, 5], [24, 46, 4.8], [34, 50, 5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" ${o('#e0562a', '#8a2a12', 1)}/><g fill="#f6a06a"><circle cx="${x - 1.6}" cy="${y - 1}" r=".7"/><circle cx="${x + 1.4}" cy="${y + 0.6}" r=".7"/><circle cx="${x - 0.2}" cy="${y + 2}" r=".6"/><circle cx="${x + 0.8}" cy="${y - 2.2}" r=".6"/></g>`).join(''),
  hemlock_cone: () => // a tiny western hemlock cone with its scales open, still on a scrap of twig with short flat needles
    `<ellipse cx="32" cy="57" rx="20" ry="2.6" fill="#2a1f1a" opacity=".13"/><path d="M6 20C22 18 40 20 58 26" ${ln('#6b4a30', 2.4)}/>` +
    [10, 16, 22, 28, 40, 46, 52].map((x, i) => { const y = 20 + (x - 6) * 0.12; return `<path d="M${x} ${f(y)}l-3 ${i % 2 ? 6 : -6}M${x + 2} ${f(y)}l2 ${i % 2 ? -6 : 6}" ${ln('#4e7a42', 2)}/>`; }).join('') +
    `<path d="M33 23V28" ${ln('#6b4a30', 1.6)}/><path d="M26 34C26 27 40 27 40 34C42 44 37 52 33 53C29 52 24 44 26 34Z" ${o('#9a6a3e', '#5e3e22', 1.1)}/>` +
    [[29, 34], [37, 34], [33, 38], [28, 42], [38, 42], [33, 46], [30, 50], [36, 50]].map(([x, y]) => `<path d="M${x - 3.6} ${y}Q${x} ${y + 4.4} ${x + 3.6} ${y}" fill="#b88454" stroke="#5e3e22" stroke-width=".8"/>`).join(''),
  creosote_sprig: () => // a sprig off the creosote bush: a thin grey zigzag twig, tiny varnished olive leaves in pairs at its joints, three fuzzy white seed balls (plain white fuzz, shaded pale grey) and one small yellow flower
    `<ellipse cx="32" cy="57" rx="20" ry="2.6" fill="#2a1f1a" opacity=".13"/><path d="M14 56L22 44L20 34L30 24L30 14M22 44L34 40L42 30L50 26M30 24L40 18" ${ln('#5e564c', 2.4)}/><path d="M14 56L22 44L20 34L30 24L30 14M22 44L34 40L42 30" ${ln('#a0978a', 0.8)}/>` +
    [[22, 44, -40], [22, 44, 30], [20, 34, -60], [20, 34, 20], [30, 24, -30], [30, 24, 50], [34, 40, -10], [34, 40, 70], [42, 30, -20], [42, 30, 60], [30, 14, -40], [30, 14, 30], [40, 18, 10]].map(([x, y, a]) => `<path d="M0 0C-2.400 -2 -2.200 -6 0 -7.500C2.200 -6 2.400 -2 0 0Z" transform="translate(${x} ${y}) rotate(${a})" ${o(a % 20 ? '#7c8a3c' : '#94a24a', '#4a5422', 0.8)}/>`).join('') +
    [[50, 24], [41, 15], [28, 10]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="none" stroke="#d8d0c0" stroke-width="1.200" stroke-dasharray=".7 .9"/><circle cx="${x}" cy="${y}" r="4.200" ${o('#f6f2e6', '#a8a090', 1)}/><path d="M${x + 3.300} ${y - 1.500}A3.600 3.600 0 0 1 ${x - 1.500} ${y + 3.400}A4.200 4.200 0 0 0 ${x + 3.300} ${y - 1.500}Z" fill="#d8d2c6"/>`).join('') +
    [0, 72, 144, 216, 288].map((a) => `<ellipse cx="${f(13 + Math.cos(a * D2R) * 3.2)}" cy="${f(34 + Math.sin(a * D2R) * 3.2)}" rx="2.800" ry="1.800" transform="rotate(${a} ${f(13 + Math.cos(a * D2R) * 3.2)} ${f(34 + Math.sin(a * D2R) * 3.2)})" ${o('#f4cf32', '#a8820e', 0.7)}/>`).join('') + `<circle cx="13" cy="34" r="1.500" fill="#c08a14"/><path d="M13 37L19 39" ${ln('#5e564c', 1)}/>`,
  cottonwood_leaf: () => // a yellow Fremont cottonwood leaf, a broad triangle with a flat, faintly heart-shaped base, a pointed tip and a toothed edge, on its flat stalk, scuffed from the leaf litter
    `<ellipse cx="32" cy="58" rx="20" ry="2.6" fill="#2a1f1a" opacity=".13"/><path d="M32 44L31 59" ${ln('#a88a3a', 2.4)}/>` +
    `<path d="M32 7C38 15 47 24 53 34C56 39 53 45 46 44C41 43 36 42 32 45C28 42 23 43 18 44C11 45 8 39 11 34C17 24 26 15 32 7Z" ${o('#e6b82e', '#8a6414')}/>` +
    `<g ${ln('#8a6414', 1)}>${[[36.5, 13, 1], [41, 18.5, 1], [45.5, 24, 1], [50, 29.5, 1], [54, 36, 1], [27.5, 13, -1], [23, 18.5, -1], [18.5, 24, -1], [14, 29.5, -1], [10, 36, -1]].map(([x, y, d]) => `<path d="M${x} ${y}l${d * 1.8} -.6"/>`).join('')}</g>` +
    `<path d="M32 44L32 11M32 36L17 38M32 36L47 38M32 28L20 28M32 28L44 28M32 20L25 19M32 20L39 19" ${ln('#b8881a', 1.1)} opacity=".85"/>` +
    `<path d="M41 32C45 34 48 37 49 41M37 36C40 38 41 40 41 42" ${ln('#a86c1c', 1.2)} opacity=".6"/><circle cx="22" cy="34" r="2" fill="#b8861c" opacity=".45"/>${shine('M24 20C26 17 28 15 30 13', 1.6, 0.5)}`,
  beech_hedge_leaf: () => // a clipping off the beech hedge: a thin twig with three dry copper-brown leaves still hanging on in winter, each oval with straight parallel veins and a wavy edge, and a long pointed bud
    `<ellipse cx="32" cy="57" rx="20" ry="2.6" fill="#2a1f1a" opacity=".13"/><path d="M10 54C22 44 34 32 50 14" ${ln('#6a5040', 2.2)}/><path d="M50 14C52 11 55 8 58 6" ${ln('#c89a62', 2.6)}/>` +
    [[26, 38, 200, 0.75], [34, 30, -24, 0.85], [44, 20, 186, 0.72]].map(([x, y, a, k]) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})"><path d="M0 0C4 -6 14 -9 22 -6C27 -4 29 0 30 2C26 4 22 7 14 7C7 7 2 4 0 0Z" ${o(a > 100 ? '#b8743a' : '#c8864a', '#6e3e1a', 1.1)}/>` +
      `<path d="M0 0L29 1.500M7 0.400L9 -6M13 0.700L15 -7M19 1L21 -6M7 0.400L10 5.500M13 0.700L16 6.500M19 1L22 5.500" ${ln('#8a5226', 0.8)} opacity=".8"/></g>`).join(''),
  cached_seed: () => // a sunflower heart wedged deep into a crack in a weathered fence post, half hidden under a scrap of moss, as a coal tit hides one
    `<ellipse cx="32" cy="57" rx="20" ry="2.6" fill="#2a1f1a" opacity=".13"/><path d="M15 10L22 7L30 10L38 6L47 9L52 14L50 30L53 44L49 56L36 54L24 56L13 53L15 38L11 24Z" ${o('#9e8f7a', '#5e5246', 1.3)}/>` +
    `<path d="M19 14C18 26 22 36 19 50M45 13C47 24 43 36 47 50M24 10C25 14 24 18 25 20M39 9C40 14 38 18 39 20" ${ln('#6e6254', 1.4)} opacity=".8"/><path d="M15 38C18 40 20 44 19 48M50 30C47 32 46 36 47 40" ${ln('#c4b6a0', 1)} opacity=".7"/>` +
    `<path d="M33 22C31 30 35 38 32 48C30 50 28 49 28 46C30 38 27 30 29 22C30 19 33 19 33 22Z" fill="#3a2e24" stroke="#2a1f18" stroke-width=".8"/>` +
    `<path d="M30.500 27C33 30 33 36 31 40C29.500 38 29 32 30.500 27Z" ${o('#efe2c4', '#9a8660', 0.9)}/><path d="M31 30L31.600 37" ${ln('#d4c4a0', 0.8)}/>` +
    `<path d="M26 40C28 36 34 36 37 39C39 41 38 45 35 45C33 47 28 47 26 45C24 44 24 41 26 40Z" ${o('#7a9a4a', '#4a6428', 1)}/><path d="M28 41l1 -2M31 40l.5 -2M34 41l1 -2M29 44l-1 1.500M33 44l1 1.500" ${ln('#a8c46a', 0.9)}/>`,
  mud_collar: () => // a curved piece of dried mud, the collar a nuthatch plastered round its nest-box hole: a thick lumpy crescent, smooth and rounded on its inner edge where it framed the hole, cracked, with a strand of grass and a bark flake set in it
    `<ellipse cx="32" cy="56" rx="22" ry="3" fill="#2a1f1a" opacity=".13"/>` +
    `<path d="M10 40C8 24 20 10 36 11C48 12 56 22 55 34C54 38 50 40 47 37C48 28 42 21 34 21C25 21 19 30 21 40C21 45 12 46 10 40Z" ${o('#a8835a', '#5e4228', 1.4)}/>` +
    `<path d="M47 37C48 28 42 21 34 21C25 21 19 30 21 40" ${ln('#7a5a3a', 2.2)}/><path d="M45 34C45 28 40 24 34 24C28 24 24 29 24 36" ${ln('#c9a678', 1)} opacity=".6"/>` +
    `<path d="M16 30L22 26M40 13L38 18M50 22L46 25" ${ln('#6a4c30', 1)}/><path d="M14 22C22 16 30 13 40 14" ${ln('#c9b47a', 1.2)}/>` +
    `<path d="M44 15L50 17L47 21Z" ${o('#8a8478', '#4e4a44', 0.8)}/>` + [[15, 36], [30, 16], [51, 30], [24, 19]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.100" fill="#8a6640"/>`).join('') + shine('M14 34C14 26 18 20 24 16', 1.6, 0.45),
  turks_cap_flower: () => // a red turk's-cap flower (Malvaviscus) that never opens: the petals furled round each other in a loose spiral twist, the tube a little wider at the top where the petal tips curl out and just part, the long stamen column poking well out of them with its yellow pollen and red stigma knobs; pointed green sepals and a short stalk at the base; a ragged notch bitten out of one side, the darker inner petals showing in it
    `<ellipse cx="32" cy="58" rx="18" ry="2.600" fill="#2a1f1a" opacity=".13"/><path d="M31 56C31 52 31.500 49 32 46" ${ln('#5a7a3a', 2.2)}/>` +
    `<path d="M40.800 22.600C39.600 24 38.600 25.600 38.400 27.200C38.200 29 39 31 41 32.600Z" ${o('#9a1626', '#6a1018', 1)}/>` + // the inner petals, deep in the bite
    `<path d="M25.500 45C24 40 23.400 33 23.600 26C23.800 21.500 24.400 18 25 15.500C27 14.200 29.200 13.400 32 13.200C35 13.200 37.600 14 39.600 15.400C40.400 18 40.800 20.400 40.900 22.600L39.300 23.400L39.900 24.500L38.500 25.400L39.200 26.700L37.900 27.800L38.900 29L38.200 30.300L39.700 31.200L41 32.600C40.800 37 40 41 38.800 45C34.500 47.600 29.500 47.600 25.500 45Z" ${o('#d8283a', '#7a1420')}/>` + // the furled petals, a ragged notch bitten out of the side
    `<path d="M26.400 41C29 36 31 29 33 22C34 18.500 34.600 16 34.600 13.800M30.800 45.800C33.200 41 34.800 36 35.800 31M37 16C37.400 17.600 37.800 19.400 38 21.400M35.400 46.200C37 42.600 38.200 38.400 38.900 34.400" ${ln('#a81c2c', 1.1)}/>` + // ...twisted round each other, each petal's edge a spiral
    `<path d="M26.600 37C27.600 30.500 29.200 24.600 31.400 19.600" ${ln('#f06a72', 1.5)} opacity=".6"/>` + // a shine
    `<path d="M24.600 16.400C25.200 12.800 27.800 10.600 31.400 10.200C30.200 11.800 29.600 13.300 29.800 14.800C28 14.800 26.200 15.400 24.600 16.400ZM29.400 14.600C30.800 11.600 33.800 9.600 37.400 10.200C36 11.400 35.200 12.800 35.200 14.400C33.200 14 31.200 14 29.400 14.600ZM34.800 14.400C36.400 12.400 38.800 11.600 41.400 12.600C40.600 13.600 40.200 14.800 40.300 16.200C38.700 15.200 36.800 14.600 34.800 14.400Z" ${o('#e03a48', '#7a1420', 1)}/>` + // the petal tips curling out and just parting
    `<path d="M32.400 12C33 8.600 34 6.200 35.600 4.400" ${ln('#e8506a', 1.7)}/><g fill="#f6d23a" stroke="#a8861a" stroke-width=".45">${[[33.200, 8.200], [34.400, 6.800], [32.500, 9.800], [35.200, 5.600]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.050"/>`).join('')}</g><g fill="#c41e34" stroke="#7a1420" stroke-width=".4">${[[35.900, 3.500], [37, 4.400], [35, 3.100]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".85"/>`).join('')}</g>` + // the stamen column with its pollen, the red stigma knobs at the tip
    `<path d="M23.400 43.500C24.800 45 26 46.500 27 50C28.600 47.800 30 47.400 32 51C33.800 47.400 35.400 47.800 37 50C38 46.500 39.200 45 40.600 43.500C35 46 29 46 23.400 43.500Z" ${o('#6e9a44', '#3e5e24', 1)}/>`, // pointed sepals
  berry_stalk: () => // a little branched fruit stalk off the berry tree, every tiny berry plucked but one: thin green-brown twigs ending in pale scars, one dark purple berry left on the tip
    `<ellipse cx="32" cy="57" rx="20" ry="2.600" fill="#2a1f1a" opacity=".13"/><path d="M16 54C22 44 28 36 32 26C34 20 38 14 44 10M28 38C24 32 18 28 14 26M32 26C38 26 44 28 50 32M36 18C34 14 30 10 26 9M24 32L20 34M44 29L46 24" ${ln('#7a6a3a', 2)}/>` +
    [[14, 26], [50, 32], [26, 9], [20, 34], [46, 24], [44, 10]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.700" ${o('#c8b47a', '#7a6a3a', 0.8)}/>`).join('') +
    `<path d="M44 10C46 8 48 7 49 8" ${ln('#7a6a3a', 1.6)}/><circle cx="51" cy="11" r="4.200" ${o('#3e2652', '#1e1028', 1.1)}/><circle cx="49.600" cy="9.600" r="1.100" fill="#fff" opacity=".7"/>` +
    `<path d="M17 46C14 45 12 42 12 38C16 39 18 42 17 46Z" ${o('#7ea050', '#4f6e2e', 0.9)}/>`,
  golden_nape_feather: () => // a short, soft nape feather, gently curved: a pale shaft running its length, a tuft of loose fluffy grey barbs at the base, the vane firming up into a golden-yellow tip with a few barb lines
    `<ellipse cx="32" cy="57" rx="16" ry="2.400" fill="#2a1f1a" opacity=".13"/>` +
    `<path d="M27.500 46C22.500 40 21.500 31 25 23C28 16 33.500 11 39 8.500C41.600 13 41.800 20 40 27C38.400 34 35 41 30.500 47Z" ${o('#f2c230', '#9a7a14', 1.2)}/>` + // the vane
    `<path d="M27.500 46C25.400 43.500 24 40.400 23.400 37.200C28 37.600 33.400 36.400 38.200 33.600C36.800 38.400 34 43 30.500 47Z" fill="#b4b0a8"/>` + // greying toward the base
    `<g ${ln('#aaa69e', 1.2)}>${[[24.500, 40.500, 17.500, 41], [25, 43.500, 18.500, 47], [27, 46, 22.500, 51], [31, 46.500, 33.500, 52.500], [34, 43, 39.500, 46.500], [36.500, 38.500, 42.500, 40]].map(([a, b, c2, d]) => `<path d="M${a} ${b}Q${f((a + c2) / 2 + 1.2)} ${f((b + d) / 2 - 2)} ${c2} ${d}"/>`).join('')}</g>` + // loose fluffy barbs at the base
    `<g ${ln('#c8c4ba', 0.9)}>${[[23, 42.500, 18, 44.500], [29, 47.500, 27.500, 53.500], [35.500, 41, 41, 43]].map(([a, b, c2, d]) => `<path d="M${a} ${b}Q${f((a + c2) / 2)} ${f((b + d) / 2 - 1.5)} ${c2} ${d}"/>`).join('')}</g>` +
    `<path d="M29 54C29.500 46 31 36 33.500 26C35.200 19.500 37 13.500 39 8.500" ${ln('#f2e8cc', 1.3)}/><path d="M34.600 22L28.400 19.500M35.800 17.400L40.200 15M33.200 28L26 26.600M34.200 25.600L40.400 23.400" ${ln('#c89a20', 0.8)} opacity=".7"/>${shine('M26.500 27C27.500 22 30 17.500 33.500 14', 1.4, 0.5)}`,
  gum_blossom: () => // a eucalyptus flower fallen off the coolabah: a small green cup (its cap shed) crowned with a pom-pom of creamy stamens, on a short stalk
    `<ellipse cx="32" cy="58" rx="19" ry="2.600" fill="#2a1f1a" opacity=".13"/><path d="M32 56C32 52 31 49 31 46" ${ln('#6a7a4a', 2.2)}/>` +
    Array.from({ length: 26 }, (_, i) => { const a = (-170 + (160 * i) / 25) * D2R, r = 17 + (i % 3) * 3, x = 32 + Math.cos(a) * r, y = 30 + Math.sin(a) * r * 0.9; return `<path d="M32 30L${f(x)} ${f(y)}" ${ln(i % 2 ? '#efe4b8' : '#e2d494', 1.1)}/><circle cx="${f(x)}" cy="${f(y)}" r="1.300" fill="${i % 3 ? '#f2dc78' : '#e8c858'}"/>`; }).join('') +
    `<path d="M20 30C21 40 26 46 32 46C38 46 43 40 44 30C38 33 26 33 20 30Z" ${o('#8aa05a', '#4f6430')}/><ellipse cx="32" cy="30" rx="12" ry="3" ${o('#c8b870', '#6a6034', 1)}/>${shine('M24 36C25 40 27 42 29 43', 1.4, 0.45)}`,
  emu_bush_flower: () => // an emu bush (Eremophila) flower: a slender red tube on a short stalk from green sepals, gently curved and flaring steadily wider toward its mouth, which opens into lips: four short rounded lobes curling back above and one longer lobe turned down below, the inside of the throat and the lower lobe dotted with small dark red spots; the stamens just poking out
    `<ellipse cx="32" cy="57" rx="20" ry="2.600" fill="#2a1f1a" opacity=".13"/><path d="M11 53C13 51.500 15 50.500 17.500 49.800" ${ln('#6a7a4a', 2)}/>` +
    `<path d="M18 48.400C20.500 42 25 35.500 30.500 29.500C34.500 25 38.500 21.300 42 18.600L49.200 25.600C45 27.800 40.400 30.800 36 34.600C30.600 39.200 26 44.400 22.600 50.400C21 51.600 18.600 50.600 18 48.400Z" ${o('#d63a3a', '#7a1a1a')}/>` + // the curved tube, flaring toward the mouth
    `<path d="M41.600 19C40.400 16.600 40.600 14 42.400 12.800C43.800 11 46.400 10.600 48 11.800C50 11 52.400 12 52.800 14C54.600 14.800 55.200 17 54.200 18.600C53.400 20.400 51 21 49.400 20.200C47 20.600 44 20.400 41.600 19Z" ${o('#e04848', '#7a1a1a')}/>` + // the four short lobes of the upper lip, curling back
    `<path d="M46.600 23C47.600 25.400 49.400 27.800 52 28.800C54.400 29.600 56.400 28.400 56 26.400C55.400 24 53 22.400 50.400 21.600Z" ${o('#e04848', '#7a1a1a')}/>` + // the longer lobe of the lower lip, turned down
    `<path d="M42.400 19.400C45 20.600 48.200 21 51 21C50.200 22.800 48.800 24.200 46.800 24.800C45.200 23.400 43.600 21.600 42.400 19.400Z" fill="#a82430" stroke="#7a1a1a" stroke-width=".7" stroke-linejoin="round"/>${[[45.200, 21.600], [47.400, 22.600], [49.200, 22.200], [50.200, 25.400], [52.400, 26.600], [53.800, 25.200]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".6" fill="#7a1220"/>`).join('')}` + // the throat of the flower, and the small dark red spots inside it and on the lower lobe
    `<path d="M47.400 21.400C49 19.400 50.600 17.800 52.600 16.800M46.400 21C47.600 18.800 48.800 17.200 50.400 16" ${ln('#e8d0b0', .7)}/><circle cx="52.800" cy="16.600" r=".8" fill="#d8a840"/><circle cx="50.600" cy="15.800" r=".8" fill="#d8a840"/>` + // the stamens just poking out
    `<path d="M22.600 43.400C26 38 30.600 32.600 36.400 27.600" ${ln('#f08a8a', 1.3)} opacity=".55"/>` + // a shine along the tube
    `<path d="M15 50C14 46 17 44 20 46C21 43 25 44 24 48C26 50 24 53 20 52C17 54 14 53 15 50Z" ${o('#7a9a4a', '#4a6428', 1)}/>`, // the green sepals
  mulga_pod: () => // a mulga seed pod: a thin, flat, papery pale brown pod, gently curved, split open down one edge so its two halves gape apart, the empty seed hollows showing pale inside, its stalk at one end
    `<ellipse cx="32" cy="57" rx="22" ry="2.600" fill="#2a1f1a" opacity=".13"/><path d="M8 51L13 47" ${ln('#7a6448', 1.8)}/>` +
    `<path d="M13 47C22 40 31 30 40 21C45 16 50 12 55 11C55 14 52 18 48 22C38 32 27 42 17 50C15 51.500 13 49.500 13 47Z" ${o('#b8966a', '#7a5e3a')}/>` + // the back half
    `<path d="M15 47C24 39.500 33 30 42 21.500C46 17.500 50.500 14 54 12.500" fill="none" stroke="#e8d8b4" stroke-width="3.400" stroke-linecap="round"/>` + // its pale inside, where the seeds lay
    [[20, 42.500], [26, 37], [32, 31.200], [38, 25.500], [44, 20]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.200" ry="1.100" transform="rotate(-42 ${x} ${y})" fill="#cdb488" stroke="#a8885a" stroke-width=".6"/>`).join('') + // the empty seed hollows
    `<path d="M13 47C21 41.500 29 34 37 26C42 21 47 16 54 11.500C53 15.500 49 20 44 24.500C36 31.500 27 39 19 45.600C17 47 14.500 48.500 13 47Z" transform="rotate(11 13 47)" ${o('#c8a878', '#7a5e3a')}/>` + // the front half, joined to the back half at the stalk and swung down and away along the split
    `<path d="M15 47C23 41 31 34 39 27C44 22.500 49 18 54 13.500" transform="rotate(11 13 47)" ${ln('#e8d4a8', 1.1)}/>`,
};

function keepsakeBody(id, u) { const b = KEEPSAKES[id]; return typeof b === 'function' ? b(u) : b || ''; }

export function keepsakeSVG(keepsakeId, { size = 64, strict = false } = {}) {
  let body = hasKeepsake(keepsakeId) ? KEEPSAKES[keepsakeId] || OWL_KEEPSAKES[keepsakeId] : null, unk = '';
  if (!body) { unknownId('keepsake', keepsakeId, strict); unk = ' data-unknown="1"'; body = '<path d="M12 14H52V52H12Z" fill="#efe6d2" stroke="#8a7f72" stroke-width="2" stroke-dasharray="5 4" stroke-linejoin="round"/><path d="M25 27C25 18 40 18 40 27C40 33 32 32 32 39M32 45v.5" fill="none" stroke="#c8553d" stroke-width="4" stroke-linecap="round"/>'; }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}" class="keepsake-art" data-keepsake="${String(keepsakeId).replace(/[^\w-]/g, '')}"${unk} role="img" aria-label="keepsake">${typeof body === 'function' ? body('pk' + (++UID).toString(36)) : body}</svg>`;
}

/**
 * Contract self-check for the art module (run by demo/birds.html and usable from any test):
 * every species in BIRDS x every pose x flip x small/large size x every variant, plus every keepsake,
 * must give a well-formed self-contained SVG with no NaN/undefined and ids that cannot collide across calls.
 * Returns { ok, checked, problems: [string] }.
 */
export function checkBirdArt(birds = Object.values(BIRD_BY_ID)) {
  const problems = [];
  let checked = 0;
  const seenIds = new Set();
  const look = (what, svg) => {
    checked++;
    if (typeof svg !== 'string' || !svg.startsWith('<svg') || !svg.endsWith('</svg>')) problems.push(`${what}: not an svg string`);
    else if (/NaN|undefined|Infinity/.test(svg)) problems.push(`${what}: NaN/undefined in output`);
    else if (/data-unknown/.test(svg)) problems.push(`${what}: drew the unknown placeholder`);
    for (const m of String(svg).matchAll(/\sid="([^"]+)"/g)) { if (seenIds.has(m[1])) problems.push(`${what}: id "${m[1]}" repeats across calls`); seenIds.add(m[1]); }
  };
  const keepIds = new Set();
  for (const b of birds) {
    if (!hasBird(b.id)) { problems.push(`${b.id}: no species art`); continue; }
    const looks = [undefined, ...birdVariants(b.id).map((v) => v.id)];
    for (const pose of BIRD_POSES) for (const flip of [false, true]) for (const size of [40, 160]) for (const variant of looks) {
      try { look(`${b.id}/${pose}/${flip ? 'flip' : 'right'}/${size}${variant ? '/' + variant : ''}`, birdSVG(b.id, { pose, flip, size, variant, strict: true })); } catch (e) { problems.push(`${b.id}/${pose}: threw ${e.message}`); }
    }
    try { look(`${b.id}/gift`, birdSVG(b.id, { gift: true, strict: true })); } catch (e) { problems.push(`${b.id}/gift: threw ${e.message}`); }
    const k = b.keepsake && b.keepsake.id;
    if (!k || !hasKeepsake(k)) problems.push(`${b.id}: no keepsake art for "${k}"`);
    else { if (keepIds.has(k)) problems.push(`keepsake "${k}" used twice`); keepIds.add(k); look(`keepsake ${k}`, keepsakeSVG(k, { strict: true })); }
  }
  let threw = 0;
  try { birdSVG('__nope__', { strict: true }); } catch { threw++; }
  try { keepsakeSVG('__nope__', { strict: true }); } catch { threw++; }
  if (threw !== 2) problems.push('strict mode does not throw on an unknown id');
  if (!/data-unknown="1"/.test(unknownBird('__nope__', 40, false))) problems.push('unknown ids are not flagged with data-unknown');
  return { ok: problems.length === 0, checked, problems };
}
