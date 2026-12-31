// Porchlight Birds — the art of "Signs in the snow" (js/data/fieldsigns.js), the Hokkaido expedition's tracking round.
//
// Torn-paper scrapbook drawings in the language of js/art/wilderness.js and js/art/expedition.js (the same Hokkaido
// palette: snow #f4f6f8, snow shade #d7e0ea, river #6f97b4, the fish owl's browns, the Ural owl's pale grey-browns).
// Everything is seen from above, lying on the snow, so a print is a hollow pressed into the snow (no halo: the upper
// inside wall in shadow, a deeper grey-blue floor, the lower wall lit, a thin bright lip on the lower rim; a foot's toes
// and pad are pressed as one hollow), and a feather, pellet or fish is a cut-paper piece with a soft shadow under it. Drawn to be read by a birder:
//   owl_prints      Blakiston's fish owl: big, bare, thick toes, two forward and two back (the X of an owl) running into
//                   a small uneven central pad, talon dents
//   crane_prints    red-crowned crane: three long thin toes forward, the hind toe only a dot (it is raised)
//   fox_tracks      red fox: a straight single line of compact oval prints: two leading toes side by side, two outer toes
//                   behind them, a chevron heel pad, claw slits on the leading toes only
//   hare_tracks     mountain hare: two long hind prints side by side landing ahead of two small fore prints, one behind
//                   the other; furred feet, so soft ragged edges
//   eagle_scraps    Steller's sea eagle: a print with three toes forward and one back, big talons, and torn fish
//   barred_feather  fish owl flight feather: big, dark warm brown, broad dark bars, a stiff crisp edge (no fringe)
//   ural_feather    Ural owl flight feather: clearly smaller, pale grey-brown, fine bars, a visibly fringed soft edge
//   swan_feather    whooper swan body feather: white and soft, a downy base
//   trout_scales    small silvery scales clustered round a small blood smear, some tilted and glinting
//   fish_pellet     a lumpy grey pellet, tapering to uneven ends, packed with fish bones (vertebrae, ribs, a jaw)
//   vole_pellet     a small grey felted pellet of fur with a vole's skull (orange incisors)
//   holed_char      a white-spotted char (pale orange lower fins, white leading edges) dropped on the ice, four talon
//                   holes across its back
//
//   signSVG(signId, { size = 100 })   -> the sign in a 100x100 box, transparent background. Unknown ids: an empty svg.
//   bankSVG(expeditionId, { timeOfDay = 'day', w = 360, h = 330 }) -> the stream bank the signs lie on (viewBox 360x330:
//       the steaming stream along the top, shelf ice, then open snow). Unknown places: an empty svg.
//   BANK_SLOTS[expeditionId] -> where each of a round's six signs lies on the bank: [{x, y, s, r}] in the bank's
//       viewBox (x, y the centre, s the box size, r a small turn in degrees, far: the far row, drawn a little softer),
//       near row first, left to right.
//   bankMarkSVG(expeditionId, { timeOfDay }) -> a full-box svg for the porch's wilderness (viewBox 390x560, like
//       wildSignSVG): a short trail of five fresh fish owl prints in the clear snow of the near bank, shrinking towards
//       the water, pressed in darker than on the sheet, dimmed to the hour's light.
//   BANK_MARK[expeditionId] = { x, y, w, h } -> the prints' centre and size, as fractions of the porch's design box
//       (the porch lays its see-through "walk the bank" button there).
//
// The same id always draws the same picture (each drawing's wobble is seeded by its id); ids inside an SVG are unique
// per call. Never throws.

import { SIGN_BY_ID } from '../data/fieldsigns.js';

let UID = 0;
const f = n => String(Math.round(n * 10) / 10);
function rngFrom(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function hex2rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(x => x + x).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
/** lighter (a > 0) or darker (a < 0), towards paper white or ink brown */
function shade(h, a) {
  const rgb = hex2rgb(h), t = a < 0 ? [42, 31, 26] : [255, 252, 244], k = Math.abs(a);
  return '#' + rgb.map((v, i) => Math.round(v + (t[i] - v) * k).toString(16).padStart(2, '0')).join('');
}
// a smooth path through points; [x, y, 1] is a sharp (scissor-cut) corner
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
const ln = (st, w = 1.2, op) => `fill="none" stroke="${st}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${op != null ? ` opacity="${op}"` : ''}`;
const ROT = (pts, cx, cy, deg, s = 1) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a); return pts.map(([x, y, k]) => [cx + (x * c - y * sn) * s, cy + (x * sn + y * c) * s, k]); };

// ───────────────────────── the drawing kit ─────────────────────────
// Snow-hollow colours: the wall in shadow, the floor, and the bright lip the light catches.
const SNOW = { wall: '#8d9fb9', floor: '#c0ccdb', lit: '#e6edf5', lip: '#ffffff', deep: '#7d8faa', pebble: '#a9b8cb' };
function kit(seed) {
  const R = rngFrom(seed), u = 'sg' + (++UID).toString(36);
  let n = 0;
  const J = a => (R() - 0.5) * 2 * a;
  const k = {
    R, J, u, id: () => u + (n++).toString(36), snow: SNOW,
    wob: (pts, a = 0.35) => pts.map(p => [p[0] + J(a), p[1] + J(a), p[2]]),
    /** an ellipse as points, for wobbly cut shapes */
    oval(cx, cy, rx, ry, rot = 0, m = 12) {
      const pts = [];
      for (let i = 0; i < m; i++) { const t = (i / m) * Math.PI * 2; pts.push([Math.cos(t) * rx * (1 + J(0.05)), Math.sin(t) * ry * (1 + J(0.05))]); }
      return ROT(pts, cx, cy, rot);
    },
    /**
     * A hollow pressed into the snow. `parts`: one outline, or a list of outlines that make one hollow together (a
     * foot's toes and pad: their union is pressed in as one). The light comes from the top left, so inside the hollow
     * the upper wall is in shadow, the floor a deeper grey-blue than the snow, the lower wall catches the light, and a
     * thin bright lip of pushed-up snow runs round the lower rim outside. No halo: the snow round it stays the snow.
     */
    hollow(parts, { depth = 1.3, j = 0.3 } = {}) {
      const list = Array.isArray(parts[0][0]) ? parts : [parts];
      const W = list.map(p => k.wob(p, j));
      const D = (dx = 0, dy = 0) => W.map(p => pathD(tr(p, dx, dy))).join('');
      const d = D(), cid = k.id(), mid = k.id(), a = depth * 0.75, b = depth, SNOW = k.snow;
      return `<path d="${D(depth * 0.3, depth * 0.45)}" fill="none" stroke="${SNOW.lip}" stroke-width="${f(0.5 + depth * 0.45)}" stroke-linejoin="round"/>` +
        `<clipPath id="${cid}"><path d="${d}"/></clipPath><g clip-path="url(#${cid})"><path d="${d}" fill="${SNOW.wall}"/>` +
        `<path d="${D(a, b)}" fill="${SNOW.floor}"/>` +
        `<mask id="${mid}" maskUnits="userSpaceOnUse" x="-2000" y="-2000" width="5000" height="5000"><rect x="-2000" y="-2000" width="5000" height="5000" fill="#fff"/><path d="${D(-a * 0.55, -b * 0.55)}" fill="#000"/></mask>` +
        `<path d="${d}" fill="${SNOW.lit}" mask="url(#${mid})"/></g>`;
    },
    /** a cut-paper piece lying on the snow: a soft blue shadow under it, a darker cut edge */
    piece(d, fill, { edge = shade(fill, -0.3), w = 0.8, sh = 0.22, dx = 1.1, dy = 1.6 } = {}) {
      const p = typeof d === 'string' ? d : pathD(k.wob(d, 0.25));
      return `<path d="${p}" fill="#5d6f8a" opacity="${sh}" transform="translate(${dx} ${dy})"/><path d="${p}" fill="${fill}" stroke="${edge}" stroke-width="${w}" stroke-linejoin="round"/>`;
    },
    /** a soft patch of trodden or brushed snow under a sign, so it sits in the bank rather than floating on it */
    patch(cx, cy, rx, ry, rot = 0, op = 0.5) {
      return `<path d="${pathD(k.wob(k.oval(cx, cy, rx, ry, rot, 14), 1.2))}" fill="${SNOW.floor}" opacity="${op}"/>`;
    },
  };
  return k;
}
/** A toe as a capsule from (0,0) out along `deg` (screen degrees, 0 = right, -90 = up), with `pads` knuckle bulges. */
function toePts(len, w0, w1, deg, pads = 3, lump = 0.18) {
  const L = [], Rr = [], n = 10;
  for (let i = 0; i <= n; i++) {
    const t = i / n, w = (w0 + (w1 - w0) * t) * (1 + lump * Math.abs(Math.sin(t * pads * Math.PI)));
    L.push([len * t, -w / 2]); Rr.unshift([len * t, w / 2]);
  }
  const tip = [[len + w1 * 0.45, 0]];
  return ROT([...L, ...tip, ...Rr], 0, 0, deg);
}
const tr = (pts, x, y) => pts.map(([a, b, c]) => [a + x, b + y, c]);
/** a talon's prick at the end of a toe: a small dark slit */
const prick = (x, y, deg, l = 2.6, w = 1.5, col = SNOW.deep) => {
  const a = (deg * Math.PI) / 180, ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l;
  return `<path d="M${f(x)} ${f(y)}L${f(ex)} ${f(ey)}" ${ln(col, w)}/>`;
};

// ───────────────────────── prints ─────────────────────────
/**
 * One fish owl foot: a round heel pad, two long thick toes forward, two back (the outer toe turned back, longer; the
 * inner hind toe short), each knuckled, a dark talon dent at each tip. `left` mirrors it (the inner side swaps).
 */
function owlFoot(k, x, y, rot, s = 1, left = false) {
  // [angle (screen degrees, -90 = forward), length, base width, tip width] for a right foot; the inner side is the left
  const R = [[-113, 22.6, 7, 6.2], [-67, 21.6, 7, 6.2], [38, 16.6, 6.8, 5.8], [152, 11, 6.6, 5.8]];
  const toes = left ? R.map(([d, ...r]) => [-180 - d, ...r]) : R;
  const parts = [];
  let dents = '';
  for (const [deg, len, w0, w1] of toes) {
    const d = deg + rot, a = (d * Math.PI) / 180, r0 = 2.6 * s;
    parts.push(tr(toePts(len * s, w0 * s, w1 * s, d, 3, 0.22), x + Math.cos(a) * r0, y + Math.sin(a) * r0));
    // the talon: a dark dent driven into the snow just past the toe's tip
    const rr = r0 + len * s + w1 * s * 0.35, tx = x + Math.cos(a) * rr, ty = y + Math.sin(a) * rr;
    dents += `<ellipse cx="${f(tx)}" cy="${f(ty)}" rx="${f(2.3 * s)}" ry="${f(1.3 * s)}" transform="rotate(${f(d)} ${f(tx)} ${f(ty)})" fill="${SNOW.deep}" opacity=".9"/>` +
      `<ellipse cx="${f(tx + 0.4)}" cy="${f(ty + 0.5)}" rx="${f(1.5 * s)}" ry="${f(0.7 * s)}" transform="rotate(${f(d)} ${f(tx)} ${f(ty)})" fill="#5d6c86"/>`;
  }
  // the small central pad where the toes meet: an uneven, knobbly little cushion, not a disc
  parts.push(ROT([[0, -4.2], [2.6, -3.4], [4.6, -1.2], [3.8, 1.8], [4.4, 3.6], [1.2, 4.2], [-1.8, 3.6], [-4.4, 2.4], [-3.6, -0.6], [-4.2, -2.8], [-2, -3.2]].map(([px, py]) => [px * (left ? -1 : 1), py])[left ? 'reverse' : 'slice'](), x, y, rot, s));
  // the pad pressed a touch deeper than the toes: a small, uneven darker cushion in the middle
  const o = k.hollow(parts, { depth: 1.6 }) + `<path d="${pathD(k.wob(ROT([[0, -2.6], [2.4, -1.6], [2.8, 1.2], [0.8, 2.8], [-2, 2.2], [-2.8, -0.4]], x + 0.5 * s, y + 0.6 * s, rot, s), 0.3))}" fill="${SNOW.wall}" opacity=".35"/>`;
  // the fish owl's soles are covered in sharp spicules for holding a slippery fish: a pebbled floor in each toe
  let pb = '';
  for (const [deg, len] of toes) for (let t = 0.3; t < 0.95; t += 0.2) { const a = ((deg + rot) * Math.PI) / 180, rr = (2.6 + len * t) * s; pb += `<circle cx="${f(x + Math.cos(a) * rr + k.J(0.6))}" cy="${f(y + Math.sin(a) * rr + k.J(0.6))}" r="${f(0.55 * s)}"/>`; }
  return o + `<g fill="${SNOW.pebble}" opacity=".9">${pb}</g>` + dents;
}
/** One crane foot: three long thin toes forward (the middle longest), knobbly joints, a dot where the raised hind toe touched. */
function craneFoot(k, x, y, rot, s = 1, hind = true) {
  const parts = [];
  let pr = '';
  for (const [deg, len] of [[-90 - 40, 19], [-90, 24], [-90 + 40, 19]]) {
    const d = deg + rot, a = (d * Math.PI) / 180;
    parts.push(tr(toePts(len * s, 3.6 * s, 2.1 * s, d, 3, 0.3), x, y));
    pr += prick(x + Math.cos(a) * (len + 1.2) * s, y + Math.sin(a) * (len + 1.2) * s, d, 1.6 * s, 1.1 * s);
  }
  parts.push(k.oval(x, y + 0.6 * s, 3.4 * s, 3 * s, rot, 9));
  let o = k.hollow(parts, { depth: 1 });
  if (hind) { const a = ((90 + rot) * Math.PI) / 180; o += k.hollow(k.oval(x + Math.cos(a) * 6 * s, y + Math.sin(a) * 6 * s, 1.2 * s, 1.5 * s, rot, 7), { depth: 0.7 }); }
  return o + pr;
}
/**
 * One fox print: a compact oval, the two leading toes side by side well forward, the two outer toes behind them and
 * out to the sides, a chevron (a wide, shallow V) of a heel pad, and a claw slit ahead of each leading toe only.
 */
function foxPrint(k, x, y, rot, s = 1) {
  const P = (px, py) => ROT([[px, py]], x, y, rot, s)[0];
  // the furred foot presses a shallow oval; the pads press deeper inside it
  const shell = k.oval(...P(0, -2).slice(0, 2), 5 * s, 7 * s, rot, 14);
  let o = `<g opacity=".38">${k.hollow(shell, { depth: 0.4, j: 0.15 })}</g>`;
  const heel = [[-3.5, 2.3, 1], [-1.3, 0.5], [0, -0.1, 1], [1.3, 0.5], [3.5, 2.3, 1], [3.1, 3.8, 1], [1.2, 2.6], [0, 2.1, 1], [-1.2, 2.6], [-3.1, 3.8, 1]];
  const pads = [ROT(heel, x, y, rot, s)];
  for (const [px, py, rx, ry] of [[-1.5, -6.7, 1.45, 1.95], [1.5, -6.7, 1.45, 1.95], [-3.8, -3.3, 1.25, 1.6], [3.8, -3.3, 1.25, 1.6]]) pads.push(k.oval(...P(px, py).slice(0, 2), rx * s, ry * s, rot, 9));
  o += k.hollow(pads, { depth: 0.7, j: 0.06 });
  // claw slits only ahead of the two leading toes (the outer toes' claws rarely show)
  for (const px of [-1.4, 1.4]) { const [ax, ay] = P(px, -9), [bx, by] = P(px * 1.05, -10.6); o += `<path d="M${f(ax)} ${f(ay)}L${f(bx)} ${f(by)}" ${ln(SNOW.deep, 0.75 * s)}/>`; }
  return o;
}
/**
 * A hare's print: a long hind print (narrow at the heel, broad and blunt at the splayed toes), or a small roundish fore
 * print. The feet are thickly furred, so no pads show and every edge is soft and ragged (the art wraps them in fur()).
 */
function harePrint(k, x, y, rot, long, s = 1) {
  const pts = long ? [[0, -11.6], [2.8, -10.8], [4.4, -7.6], [4.2, -2.6], [3.2, 2.6], [2.2, 7.4], [0.6, 9.6], [-1, 9.4], [-2.4, 7.2], [-3.4, 2.4], [-4.4, -2.8], [-4.6, -7.6], [-3, -10.8]]
    : [[0, -4.4], [2.6, -3.6], [3.4, -0.6], [2.8, 2.8], [0.6, 4.2], [-1.8, 3.8], [-3.2, 1.2], [-3, -2.6]];
  let o = k.hollow(ROT(pts, x, y, rot, s), { depth: long ? 1.1 : 0.9, j: 0.5 });
  // a soft smudge where the furred toes splay at the front of a hind print
  if (long) for (const dx of [-2.2, 0, 2.2]) { const [cx, cy] = ROT([[dx, -8.6]], x, y, rot, s)[0]; o += `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(1.2 * s)}" ry="${f(1.8 * s)}" fill="${SNOW.wall}" opacity=".28"/>`; }
  return o;
}
/** Fur: ragged, soft edges for a furred foot's prints (a little turbulence and a little blur). */
function fur(k, body) {
  const id = k.id();
  return `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="3" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="2" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation=".3"/></filter><g filter="url(#${id})">${body}</g>`;
}
/** One sea eagle foot: three thick toes forward and a thick hind toe back, a dark talon dent at each tip (the hind one biggest). */
function eagleFoot(k, x, y, rot, s = 1) {
  const parts = [];
  let dents = '';
  for (const [deg, len, w, tl] of [[-90 - 34, 17, 6, 1], [-90, 19, 6.2, 1], [-90 + 34, 16, 5.8, 1], [90, 16, 7, 1.3]]) {
    const d = deg + rot, a = (d * Math.PI) / 180, r0 = 3.6 * s;
    parts.push(tr(toePts(len * s, w * s, w * 0.82 * s, d, 3, 0.2), x + Math.cos(a) * r0, y + Math.sin(a) * r0));
    const rr = r0 + len * s + w * 0.42 * s, tx = x + Math.cos(a) * rr, ty = y + Math.sin(a) * rr;
    dents += `<ellipse cx="${f(tx)}" cy="${f(ty)}" rx="${f(2.6 * s * tl)}" ry="${f(1.4 * s * tl)}" transform="rotate(${f(d)} ${f(tx)} ${f(ty)})" fill="${SNOW.deep}" opacity=".9"/>` +
      `<ellipse cx="${f(tx + 0.4)}" cy="${f(ty + 0.5)}" rx="${f(1.7 * s * tl)}" ry="${f(0.75 * s * tl)}" transform="rotate(${f(d)} ${f(tx)} ${f(ty)})" fill="#5d6c86"/>`;
  }
  parts.push(k.oval(x, y, 4.8 * s, 4.6 * s, rot, 10));
  return k.hollow(parts, { depth: 1.4 }) + dents;
}

// ───────────────────────── feathers ─────────────────────────
/**
 * A flight feather lying on the snow, from base B to tip T: the bare quill, a narrow outer vane on one side and a broad
 * inner vane on the other, a rounded tip. `bars`: how many dark bands; `fringe`: a soft hairy edge (an owl built for
 * silent flight) instead of a clean one.
 */
function flightFeather(k, B, T, { outer = 5, inner = 12, base, bar, pale, quill, edge, edgeW = 0.8, bars = 6, barW = 0.5, fringe = false, comb = false, soft = false }) {
  const dx = T[0] - B[0], dy = T[1] - B[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
  const P = (t, w) => [B[0] + dx * t + nx * w, B[1] + dy * t + ny * w];
  const q0 = 0.13;   // the bare quill below the vanes
  const prof = t => Math.pow(Math.sin(Math.min(1, (t - q0) / (1 - q0)) * Math.PI * 0.5 + 0.02), 0.5) * (t > 0.82 ? Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.82) / 0.19, 2))) : 1);
  const outerPts = [], innerPts = [];
  for (let i = 0; i <= 22; i++) {
    const t = q0 + ((1.005 - q0) * i) / 22, p = prof(t);
    outerPts.push([...P(t, outer * p * (t < 0.3 ? 0.7 + t : 1)), 0]);
    innerPts.unshift([...P(t, -inner * p * (t < 0.24 ? 0.6 + t * 1.6 : 1)), 0]);
  }
  const vane = pathD([P(q0, 0.6), ...outerPts, P(1.01, 0), ...innerPts, P(q0, -0.6)]);
  const cid = k.id();
  let s = `<path d="${vane}" fill="#5d6f8a" opacity=".22" transform="translate(1.2 1.8)"/>`;
  s += `<clipPath id="${cid}"><path d="${vane}"/></clipPath><path d="${vane}" fill="${base}"/>`;
  let marks = '';
  // pale bands and dark bars across the vane, slanting towards the tip as a feather's barbs do
  for (let i = 0; i < bars; i++) {
    const t = q0 + 0.06 + ((0.92 - q0) * (i + 0.5)) / bars, w = ((0.92 - q0) / bars) * barW;
    const a = P(t - w / 2 - 0.04, inner + 3), b = P(t + w / 2 - 0.04, inner + 3), c = P(t + w / 2 + 0.05, -inner - 3), d = P(t - w / 2 + 0.05, -inner - 3);
    marks += `<path d="M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}L${f(c[0])} ${f(c[1])}L${f(d[0])} ${f(d[1])}Z" fill="${bar}"${soft ? ` opacity=".92" stroke="${bar}" stroke-width="1.6" stroke-opacity=".35" stroke-linejoin="round"` : ''}/>`;
    const e = P(t + w / 2 + 0.01, inner + 3), g = P(t + w / 2 + 0.035, inner + 3), hh = P(t + w / 2 + 0.115, -inner - 3), ii = P(t + w / 2 + 0.09, -inner - 3);
    marks += `<path d="M${f(e[0])} ${f(e[1])}L${f(g[0])} ${f(g[1])}L${f(hh[0])} ${f(hh[1])}L${f(ii[0])} ${f(ii[1])}Z" fill="${pale}" opacity="${soft ? '.45' : '.85'}"/>`;
  }
  // fine barb lines on the inner vane
  for (let t = q0 + 0.05; t < 0.96; t += 0.035) { const a = P(t, -0.8), b = P(t + 0.07, -inner * prof(t + 0.07) * 0.96); marks += `<path d="M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}" ${ln(shade(base, -0.25), 0.35, 0.5)}/>`; }
  for (let t = q0 + 0.05; t < 0.96; t += 0.05) { const a = P(t, 0.6), b = P(t + 0.05, outer * prof(t + 0.05) * 0.95); marks += `<path d="M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}" ${ln(shade(base, -0.25), 0.35, 0.5)}/>`; }
  s += `<g clip-path="url(#${cid})">${marks}</g>`;
  if (fringe) {
    // soft, hair-like barb tips standing off the whole trailing edge, and the comb of tiny hooks along the leading edge
    let fr = '';
    for (let i = 2; i < innerPts.length - 1; i += 0.5) {
      const p0 = innerPts[Math.floor(i)], p1 = innerPts[Math.ceil(i)], q = i % 1, x = p0[0] + (p1[0] - p0[0]) * q - nx * 0.6, y = p0[1] + (p1[1] - p0[1]) * q - ny * 0.6;
      const a = Math.atan2(-ny, -nx) + k.J(0.4) + 0.5, l = 2 + k.R() * 2.2;
      fr += `M${f(x)} ${f(y)}q${f(Math.cos(a) * l * 0.6)} ${f(Math.sin(a) * l * 0.6)} ${f(Math.cos(a + 0.3) * l)} ${f(Math.sin(a + 0.3) * l)}`;
    }
    for (let t = 0.84; t < 1.01; t += 0.025) { const p = P(t, (t < 0.95 ? -1 : 1) * 0.0 + (t < 0.95 ? -inner * prof(t) : outer * prof(t))), a = Math.atan2(dy, dx) + k.J(0.5); fr += `M${f(p[0])} ${f(p[1])}l${f(Math.cos(a) * 1.8)} ${f(Math.sin(a) * 1.8)}`; }
    s += `<path d="${fr}" ${ln(shade(base, -0.32), 0.75, 0.85)}/><path d="${fr}" ${ln(pale, 0.35, 0.9)}/>`;
  }
  if (comb) {
    let cb = '';
    outerPts.forEach(([x, y], i) => { if (i > 3 && i < 18) { const a = Math.atan2(ny, nx) + 0.7; cb += `M${f(x)} ${f(y)}l${f(Math.cos(a) * 1.4)} ${f(Math.sin(a) * 1.4)}`; } });
    s += `<path d="${cb}" ${ln(pale, 0.6)}/>`;
  }
  s += `<path d="${vane}" fill="none" stroke="${edge}" stroke-width="${fringe ? 0.4 : edgeW}" stroke-linejoin="round"${fringe ? ' opacity=".45"' : ''}/>`;
  // the quill: bare and pale at the base, running on to the tip
  const q1 = P(0, 0), q2 = P(0.98, 0);
  s += `<path d="M${f(q1[0])} ${f(q1[1])}L${f(q2[0])} ${f(q2[1])}" ${ln(shade(quill, -0.35), 1.9)}/><path d="M${f(q1[0])} ${f(q1[1])}L${f(q2[0])} ${f(q2[1])}" ${ln(quill, 1.1)}/>`;
  return s;
}

// ───────────────────────── the signs ─────────────────────────
const SIGNS = {
  // two big fish owl prints, a left and a right, as a heavy bird walking down to the water
  owl_prints: k => owlFoot(k, 31, 72, -8, 1.1, true) + owlFoot(k, 66, 35, 6, 1.1),

  // three crane prints in a walking line: long thin toes, the outer two spread wide, the hind toe a dot
  crane_prints: k => craneFoot(k, 33, 92, -12, 0.95) + craneFoot(k, 60, 62, 10, 0.95, false) + craneFoot(k, 40, 33, -12, 0.95),

  // a fox's neat, straight single line of oval four-toed prints, each set in front of the last
  fox_tracks: k => {
    let o = '';
    for (let i = 0; i < 4; i++) { const t = i / 3, x = 37 + t * 28 + (i % 2 ? 0.5 : -0.5), y = 85 - t * 68; o += foxPrint(k, x, y, 22 + k.J(2), 1.3); }
    return o;
  },

  // a hare bounding up the bank: the two long hind feet land side by side AHEAD of (beyond) the two small fore feet,
  // which land one behind the other; twice. Soft, furry edges
  hare_tracks: k => {
    let o = '';
    for (const [x, y] of [[44, 78], [56, 30.5]]) {
      o += harePrint(k, x - 5.6, y - 14, -7, true, 0.95) + harePrint(k, x + 5.6, y - 14.6, 7, true, 0.95);
      o += harePrint(k, x + 1.6, y + 4.6, 4, false) + harePrint(k, x - 1.8, y + 15, -4, false);
    }
    return fur(k, o);
  },

  // a sea eagle's print (three forward, one back, big talons) beside the torn tail end of a fish
  eagle_scraps: k => {
    let o = eagleFoot(k, 34, 66, -8, 1.08);
    // the torn tail end of a fish: a ragged pink tear where the eagle pulled it apart, the white backbone sticking out
    // of it, a silver-grey body tapering to the tail fin
    const body = [[54, 22, 1], [58, 25.6, 1], [55.6, 28.4, 1], [59, 31.4, 1], [55.4, 34.4, 1], [58.6, 38.6, 1], [66, 36.4], [74, 33.2], [79, 31, 1], [88, 37, 1], [86, 27.6], [89, 17.6, 1], [79.4, 23.4, 1], [73, 21.6], [64, 21]];
    o += `<path d="M56 30.4L47.6 29.4" ${ln('#7e8a8c', 2.4)}/><path d="M56 30.4L47.6 29.4" ${ln('#f2ece0', 1.4)}/><path d="M50 29.6l-1 -2.4M52.6 29.9l-.8 -2.4M50.2 29.8l-.6 2.4M52.8 30l-.4 2.4" ${ln('#f2ece0', 0.8)}/>`;   // the backbone
    o += k.piece(body, '#aab3b4', { edge: '#5f6a6e' });
    o += `<path d="${pathD(k.wob([[54.4, 22.6, 1], [58, 25.6, 1], [55.6, 28.4, 1], [59, 31.4, 1], [55.4, 34.4, 1], [58.4, 38, 1], [61.6, 37.4], [62.4, 30], [60.6, 22.4]], 0.2))}" fill="#d89a90"/><path d="M58 25.6l1.6 .4M59 31.4l1.8 -.2M58.4 38l1.6 -1" ${ln('#b5615c', 0.8)}/>`;   // the torn flesh
    o += `<path d="M62 24.6q10 -1 18 1.4" ${ln('#7e8a8c', 1.4, 0.7)}/><path d="M63 34q8 -1 14 -3" ${ln('#e3e6e0', 1.2, 0.8)}/><path d="M62 29.6q10 0 18 -.4" ${ln('#5f6a6e', 0.5, 0.6)}/>`;
    o += `<path d="M80 24.4l6 -4.6M80.6 30.6l6 4M81 27.4h6" ${ln('#7e8a8c', 0.6, 0.8)}/>`;   // fin rays in the tail
    // torn scraps of the same fish flicked onto the snow: ragged bits of silvery skin, pink flesh along the torn edge
    const scrap = (skin, flesh, lines) => {
      const d = pathD(k.wob(skin, 0.2)), d2 = pathD(k.wob(flesh, 0.2));
      return `<path d="${d}" fill="#5d6f8a" opacity=".18" transform="translate(.8 1.2)"/><path d="${d}" fill="#b3bcbe" stroke="#5f6a6e" stroke-width=".5" stroke-linejoin="round"/>` +
        `<path d="${d2}" fill="#df9f95" stroke="#b5615c" stroke-width=".4" stroke-linejoin="round"/><path d="${lines}" ${ln('#e3e6e0', 0.7, 0.9)}/>`;
    };
    o += scrap([[15, 22], [21, 18.6], [27, 19.4], [31, 22.6, 1], [29.4, 23.8, 1], [30.6, 25.6, 1], [27.6, 26.4, 1], [27.8, 28.6, 1], [24.4, 27.6, 1], [21, 28.4, 1], [19.6, 26.4, 1], [16.4, 26]],
      [[31, 22.6, 1], [29.4, 23.8, 1], [30.6, 25.6, 1], [27.6, 26.4, 1], [27.8, 28.6, 1], [24.4, 27.6, 1], [21, 28.4, 1], [19.6, 26.4, 1], [22.4, 25.4], [27, 24.4]],
      'M17.4 22.4q4 -2 9 -1.4');
    o += scrap([[63, 47], [67.4, 44.6], [71.6, 46, 1], [70, 47.4, 1], [71.2, 49.4, 1], [68, 50, 1], [65.6, 51.2, 1], [64, 49.4]],
      [[71.6, 46, 1], [70, 47.4, 1], [71.2, 49.4, 1], [68, 50, 1], [65.6, 51.2, 1], [67.4, 48.4]],
      'M64.4 47.2q2 -1.2 4.4 -1.2');
    return o;
  },

  // a fish owl flight feather: big, dark warm brown, broad dark bars, a narrow leading vane, a stiff crisp edge
  barred_feather: k => flightFeather(k, [13, 92], [88, 9], { outer: 3.6, inner: 14, base: '#a77d4f', bar: '#4a301c', pale: '#c9a675', quill: '#efe4cf', edge: '#36251a', edgeW: 1.1, bars: 5, barW: 0.38 }),

  // a Ural owl flight feather: clearly smaller, pale grey-brown, fine bars, a soft, visibly fringed trailing edge and a
  // combed leading edge (an owl built for silent flight)
  ural_feather: k => flightFeather(k, [35, 71], [65, 33], { outer: 3.2, inner: 7.4, base: '#ddd6c8', bar: '#a99d8a', pale: '#f3eee4', quill: '#f6f1e6', edge: '#a39886', bars: 7, barW: 0.26, fringe: true, comb: true }),

  // a whooper swan's body feather: white, soft and curved, a rounded tip, the lower third loose and downy, a pale quill
  swan_feather: k => {
    const B = [26, 84], T = [72, 22], dx = T[0] - B[0], dy = T[1] - B[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
    const bend = t => Math.sin(t * Math.PI) * 6;   // the shaft curves
    const P = (t, w) => [B[0] + dx * t + nx * (w + bend(t)), B[1] + dy * t + ny * (w + bend(t))];
    const vane = pathD([P(0.34, 9), P(0.5, 13), P(0.7, 13.6), P(0.86, 11), P(0.97, 5), P(1.01, -1), P(0.95, -7.6), P(0.8, -11.6), P(0.6, -12.6), P(0.42, -10.6), P(0.34, -8.6), P(0.36, -4), P(0.33, 0), P(0.36, 4)]);
    let o = `<path d="${vane}" fill="#4f6182" opacity=".3" transform="translate(1.6 2.3)"/>`;
    // the downy lower part: long loose barbs that never knit into a vane, fanning off both sides of the quill
    let fluff = '';
    for (let i = 0; i < 26; i++) {
      const t = 0.1 + (i / 26) * 0.3 + k.J(0.01), side = i % 2 ? 1 : -1, a = P(t, 0), len = 7 + (t - 0.1) * 22 + k.R() * 3;
      const b = P(t + 0.05 + k.R() * 0.04, side * len), c = P(t + 0.015, side * len * 0.55 + k.J(1.5));
      fluff += `M${f(a[0])} ${f(a[1])}Q${f(c[0])} ${f(c[1])} ${f(b[0])} ${f(b[1])}`;
    }
    o += `<path d="${fluff}" ${ln('#7f8ea4', 2, 0.5)}/><path d="${fluff}" ${ln('#fbfaf6', 1.1)}/>`;
    o += `<path d="${vane}" fill="#fbfaf6" stroke="#8494ab" stroke-width=".9" stroke-linejoin="round"/>`;
    // soft grey-blue shading where the vane curls, and a couple of splits between its barbs
    const cid = k.id();
    o += `<clipPath id="${cid}"><path d="${vane}"/></clipPath><g clip-path="url(#${cid})">`;
    const sh = [P(0.3, -13), P(0.65, -14), P(1, -9)];
    o += `<path d="M${f(sh[0][0])} ${f(sh[0][1])}Q${f(sh[1][0])} ${f(sh[1][1])} ${f(sh[2][0])} ${f(sh[2][1])}" ${ln('#d9e0e8', 8, 0.9)}/>`;
    for (let t = 0.36; t < 0.95; t += 0.11) for (const side of [1, -1]) { const a = P(t, 0), b = P(t + 0.1, side * 12); o += `<path d="M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}" ${ln('#e1e6ec', 0.6)}/>`; }
    o += `</g>`;
    for (const [t0, w0, t1, w1] of [[0.66, 13.4, 0.6, 9], [0.84, -11, 0.79, -7.4]]) { const a = P(t0, w0), b = P(t1, w1); o += `<path d="M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}" ${ln('#9aa6b4', 0.7)}/>`; }
    let q = '';
    for (let i = 0; i <= 10; i++) { const p = P(0.02 + i * 0.095, 0); q += `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`; }
    o += `<path d="${q}" ${ln('#a59d8e', 1.6)}/><path d="${q}" ${ln('#f1ece0', 0.7)}/>`;
    return o;
  },

  // trout scales flicked onto the snow where the owl ate: a loose cluster of small, flat, see-through silvery discs
  // round one small blood smear; some lie tilted (so they read as thin ellipses) and catch a glint
  trout_scales: k => {
    let o = '';
    const scale = (x, y, r, rot, tilt, tint, glint) => {
      const g = `transform="rotate(${f(rot)} ${f(x)} ${f(y)})"`, rx = r, ry = r * tilt;
      let s = `<g ${g}><ellipse cx="${f(x + 0.3)}" cy="${f(y + 0.45)}" rx="${f(rx)}" ry="${f(ry)}" fill="#5d6f8a" opacity=".12"/>`;
      s += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${tint}" opacity=".9" stroke="#7a8da2" stroke-width=".45"/>`;
      if (tilt > 0.6) for (const t of [0.6, 0.32]) s += `<ellipse cx="${f(x - rx * (1 - t) * 0.5)}" cy="${f(y)}" rx="${f(rx * t)}" ry="${f(ry * t)}" ${ln('#a3b3c0', 0.22, 0.8)}/>`;
      if (glint) s += `<path d="M${f(x - rx * 0.5)} ${f(y - ry * 0.3)}L${f(x + rx * 0.4)} ${f(y - ry * 0.3)}" ${ln('#ffffff', Math.max(0.5, ry * 0.5))}/><circle cx="${f(x + rx * 0.3)}" cy="${f(y - ry * 0.3)}" r=".55" fill="#ffffff"/>`;
      return s + '</g>';
    };
    // the blood smear: a small dragged streak, dark at its head, fading out
    o += `<path d="${pathD(k.wob([[45.6, 50.4], [49, 49.2], [53.6, 49.6], [56.4, 51], [53.2, 51.8], [48.6, 52], [45.8, 51.6]], 0.25))}" fill="#c9675f" opacity=".55"/><path d="${pathD(k.wob([[45.4, 50.4], [48, 49.6], [49.6, 50.6], [48, 51.8], [45.6, 51.6]], 0.15))}" fill="#a3423d" opacity=".8"/><circle cx="58.6" cy="52.6" r=".5" fill="#b4524b" opacity=".7"/>`;
    const tints = ['#e4ecf1', '#e9eef0', '#e6e4ee', '#e1eaee', '#ecefef'];
    for (let i = 0; i < 22; i++) {
      // clustered round the smear: most close in, a few flicked further out
      const a = k.R() * Math.PI * 2, d = 5 + Math.pow(k.R(), 1.3) * (i < 16 ? 17 : 30), x = 51 + Math.cos(a) * d * 1.25, y = 51 + Math.sin(a) * d;
      const tilt = i % 3 === 0 ? 0.32 + k.R() * 0.15 : 0.8 + k.R() * 0.1;
      o += scale(x, y, 2.1 + k.R() * 1.1, k.R() * 360, tilt, tints[i % tints.length], tilt < 0.6 || i % 4 === 1);
    }
    return o;
  },

  // a fish owl pellet: grey matted felt, packed with fish bones (hourglass vertebrae, fine curved ribs, a gill cover,
  // a bit of jaw); only one rib pokes out. Not a tidy capsule: lumpy, tapering to uneven ends, the left end blunter
  fish_pellet: k => {
    const cx = 50, cy = 52, rot = -32, len = 23, wd = 8.4, N = 14;
    const top = [], bot = [];
    for (let i = 0; i <= N; i++) {
      const t = -1 + (2 * i) / N, x = t * len * (1 + (t < 0 ? 0.04 : 0));
      const taper = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), t < 0 ? 2.6 : 1.9)), 0.48), hw = Math.max(1.1, wd * taper * (t < 0 ? 1.06 : 0.94));
      top.push([x + k.J(0.5), -hw * (1 + k.J(0.12)) + (i === 5 || i === 10 ? 0.9 : 0)]);
      bot.unshift([x + k.J(0.5), hw * (1 + k.J(0.12)) - (i === 7 ? 0.8 : 0)]);
    }
    const pts = [...top, [len + 1.6 + k.J(0.4), k.J(0.6)], ...bot, [-len - 1.2, 0.8 + k.J(0.4)]];
    const body = pathD(ROT(pts, cx, cy, rot));
    const cid = k.id();
    const P = (x, y) => ROT([[x, y]], cx, cy, rot)[0];
    const BONE = '#efe8da', BONE_E = '#8a8072';
    // one vertebra from the side: an hourglass spool (wide ends, a pinched waist)
    const vert = (x, y, a, sc = 1) => {
      const [px, py] = P(x, y);
      return `<g transform="translate(${f(px)} ${f(py)}) rotate(${f(rot + a)}) scale(${f(sc)})"><path d="M-1.5 -2.3L1.5 -2.3Q.55 0 1.5 2.3L-1.5 2.3Q-.55 0 -1.5 -2.3Z" fill="${BONE}" stroke="${BONE_E}" stroke-width=".5" stroke-linejoin="round"/></g>`;
    };
    const ring = (x, y, sc = 1) => { const [px, py] = P(x, y); return `<circle cx="${f(px)}" cy="${f(py)}" r="${f(1.5 * sc)}" fill="${BONE}" stroke="${BONE_E}" stroke-width=".45"/><circle cx="${f(px)}" cy="${f(py)}" r="${f(0.5 * sc)}" fill="#a39b8e"/>`; };
    const rib = (x0, y0, x1, y1, bend, w = 0.55) => { const a = P(x0, y0), b = P(x1, y1), c = P((x0 + x1) / 2, (y0 + y1) / 2 + bend); const d = `M${f(a[0])} ${f(a[1])}Q${f(c[0])} ${f(c[1])} ${f(b[0])} ${f(b[1])}`; return `<path d="${d}" ${ln(BONE_E, w + 0.5, 0.8)}/><path d="${d}" ${ln(BONE, w)}/>`; };
    let o = `<path d="${body}" fill="#5d6f8a" opacity=".22" transform="translate(1 1.5)"/>`;
    o += rib(15, -2.4, 25, -7.4, -1.6, 0.6);   // the one rib poking out of the far end
    o += `<path d="${body}" fill="#a6a199" stroke="#5f5a53" stroke-width=".8" stroke-linejoin="round"/>`;
    o += `<clipPath id="${cid}"><path d="${body}"/></clipPath><g clip-path="url(#${cid})">`;
    o += `<path d="${pathD(ROT([[-30, 2.6], [30, 1.6], [30, 10], [-30, 10]], cx, cy, rot))}" fill="#76716a" opacity=".45"/>`;
    // matted felt: short fine strokes running every way, darker and lighter greys
    let mat = '', mat2 = '';
    for (let i = 0; i < 80; i++) { const [px, py] = P(-24 + k.R() * 48, -7 + k.R() * 14), a = k.R() * Math.PI, l = 1 + k.R() * 1.4; const d = `M${f(px)} ${f(py)}q${f(Math.cos(a) * l * 0.5 + 0.4)} ${f(Math.sin(a) * l * 0.5 - 0.4)} ${f(Math.cos(a) * l)} ${f(Math.sin(a) * l)}`; if (i % 2) mat += d; else mat2 += d; }
    o += `<path d="${mat}" ${ln('#6e6961', 0.35, 0.8)}/><path d="${mat2}" ${ln('#bcb7ae', 0.35, 0.8)}/>`;
    // fine curved ribs, a short run of backbone, loose vertebrae
    o += rib(-15, -3, -8, 3, -1.4) + rib(5, -4.4, 10, 2.4, 1.4) + rib(-3, 2.4, 4, 4.6, 1, 0.45);
    for (let i = 0; i < 3; i++) o += vert(-4 + i * 3, -0.8 + i * 0.2, 0, 0.8);
    o += vert(-15.6, 1.4, 25, 0.75) + vert(14.6, -1, -30, 0.75) + ring(5, -3.6, 0.75) + ring(-19, -1.6, 0.7);
    // the gill cover: a thin fan of bone with growth lines
    const [gx, gy] = P(-11, -3);
    o += `<g transform="translate(${f(gx)} ${f(gy)}) rotate(${f(rot + 200)}) scale(.75)"><path d="M0 0Q4.6 -1.4 5.6 1.8Q4.8 5 1 5.2Q-.6 2.6 0 0Z" fill="${BONE}" opacity=".95" stroke="${BONE_E}" stroke-width=".5"/><path d="M.6 .8Q3.4 0 4.2 2.2" ${ln('#b9ae9c', 0.4)}/></g>`;
    // a bit of fish jaw with tiny teeth
    const [jx, jy] = P(11, 3.4);
    o += `<g transform="translate(${f(jx)} ${f(jy)}) rotate(${f(rot - 12)}) scale(.7)"><path d="M-5.4 0Q0 -2.4 5.4 -.6L5 1.2Q0 -.4 -5 1.4Z" fill="${BONE}" stroke="${BONE_E}" stroke-width=".55"/><path d="M-3.6 -.6l.25 -1M-1.8 -1.1l.25 -1M0 -1.4l.25 -1M1.8 -1.3l.25 -1M3.6 -1l.25 -.9" ${ln(BONE_E, 0.5)}/></g>`;
    o += `</g>`;
    // a few loose fibres standing off the felt
    let fz = '';
    for (let i = 0; i < 18; i++) { const q = pts[Math.floor(k.R() * pts.length)], [px, py] = P(q[0], q[1]), a = k.R() * Math.PI * 2; fz += `M${f(px)} ${f(py)}l${f(Math.cos(a) * 1.3)} ${f(Math.sin(a) * 1.3)}`; }
    o += `<path d="${fz}" ${ln('#8d877e', 0.45, 0.8)}/>`;
    return o;
  },

  // a small vole pellet: a grey, felted plug of fur, a vole's skull with its orange incisors poking out of one end
  vole_pellet: k => {
    const cx = 52, cy = 54, rot = -18, len = 17, wd = 7.6;
    const pts = [];
    for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), r = 1 + k.J(0.1); pts.push([Math.sign(c) * Math.pow(Math.abs(c), 0.8) * len * r, Math.sign(sn) * Math.pow(Math.abs(sn), 0.85) * wd * r * (1 - c * 0.1)]); }
    const P = (x, y) => ROT([[x, y]], cx, cy, rot)[0];
    const body = pathD(ROT(pts, cx, cy, rot));
    let o = `<path d="${body}" fill="#5d6f8a" opacity=".22" transform="translate(1 1.5)"/>`;
    // a thin leg bone sticking out of the far end
    const b1 = P(14, -3), b2 = P(24, -7);
    o += `<path d="M${f(b1[0])} ${f(b1[1])}L${f(b2[0])} ${f(b2[1])}" ${ln('#7d7366', 2.2)}/><path d="M${f(b1[0])} ${f(b1[1])}L${f(b2[0])} ${f(b2[1])}" ${ln('#f2ece0', 1.2)}/><circle cx="${f(b2[0])}" cy="${f(b2[1])}" r="1.2" fill="#f2ece0" stroke="#7d7366" stroke-width=".5"/>`;
    // a soft fuzz round the outline: it is felted fur
    let fuzz = '';
    for (let i = 0; i < 46; i++) { const a = (i / 46) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a); const [px, py] = P(Math.sign(c) * Math.pow(Math.abs(c), 0.8) * len, Math.sign(sn) * Math.pow(Math.abs(sn), 0.85) * wd); const aa = Math.atan2(py - cy, px - cx) + k.J(0.9), l = 0.5 + k.R() * 0.7; fuzz += `M${f(px)} ${f(py)}q${f(Math.cos(aa + 0.6) * l)} ${f(Math.sin(aa + 0.6) * l)} ${f(Math.cos(aa) * l * 1.4)} ${f(Math.sin(aa) * l * 1.4)}`; }
    o += `<path d="${fuzz}" ${ln('#a39b90', 0.5)}/>`;
    o += `<path d="${body}" fill="#8f877c" stroke="#6a6258" stroke-width=".7" stroke-linejoin="round"/>`;
    const cid = k.id();
    o += `<clipPath id="${cid}"><path d="${body}"/></clipPath><g clip-path="url(#${cid})"><path d="${pathD(ROT([[-20, 3], [20, 2], [20, 10], [-20, 10]], cx, cy, rot))}" fill="#6f675d" opacity=".5"/>`;
    let fur = '';
    for (let i = 0; i < 34; i++) { const [px, py] = P(-15 + k.R() * 30, -6 + k.R() * 12), a = k.R() * 3; fur += `M${f(px)} ${f(py)}q${f(Math.cos(a) * 1.3)} ${f(-0.6 - k.R() * 0.6)} ${f(Math.cos(a) * 2.6)} 0`; }
    o += `<path d="${fur}" ${ln('#736a5f', 0.55)}/><path d="${fur}" ${ln('#b3aa9c', 0.35)} transform="translate(.5 -.5)"/>`;
    // the vole's skull half sunk in the felt: a pale bone wedge, a ragged socket, two curved orange incisors at the end
    const [sx, sy] = P(-9, -1.5);
    o += `<g transform="translate(${f(sx)} ${f(sy)}) rotate(${f(rot + 172)})"><path d="M-5 -2.6Q-1 -3.8 3.4 -2Q5.4 -.8 5.6 .6Q3 2.2 -1 2.4Q-4 2.4 -5.6 1Z" fill="#ece5d6" stroke="#8a8072" stroke-width=".5"/><path d="M-.6 -1.6q1.6 -.6 2.4 .4q-.4 1.2 -1.8 1.2q-1 -.6 -.6 -1.6Z" fill="#7a7266"/><path d="M-4 1.4q2 -.6 4 .2" ${ln('#b8ae9e', 0.5)}/></g>`;
    o += `</g>`;
    const [ix, iy] = P(-17.4, -0.6);
    o += `<g transform="translate(${f(ix)} ${f(iy)}) rotate(${f(rot)})"><path d="M2.6 -1.2Q0 -1.6 -1.4 .4M2.6 .4Q.4 .2 -.8 2" ${ln('#8a5a2a', 1.4)}/><path d="M2.6 -1.2Q0 -1.6 -1.4 .4M2.6 .4Q.4 .2 -.8 2" ${ln('#e08a2e', 0.8)}/></g>`;
    // a tiny jaw and a rib loose beside it
    o += `<path d="M30 70q4 -2 8 0" ${ln('#7d7366', 1.6)}/><path d="M30 70q4 -2 8 0" ${ln('#f2ece0', 0.8)}/>`;
    return o;
  },

  // a white-spotted char dropped on a slab of shelf ice, four talon holes across its back (two toes each side)
  holed_char: k => {
    let o = k.piece([[6, 70, 1], [12, 50], [30, 40, 1], [58, 36], [86, 42, 1], [95, 58], [90, 80, 1], [62, 88], [34, 90, 1], [12, 84]], '#e3edf5', { edge: '#9fb6c8', sh: 0.2 });
    o += `<path d="M24 52l10 9l-2 10M70 46l-6 10l10 8M50 84l4 -9" ${ln('#b6cadb', 0.8)}/><path d="M18 74q20 4 40 2" ${ln('#ffffff', 1.2, 0.9)}/>`;
    // the fish, head to the left, lying on its side
    const body = [[14, 62], [18, 56.4], [28, 52.6], [42, 51], [56, 51.6], [68, 54], [76, 57.2, 1], [86, 50.6, 1], [84, 61], [87, 70.4, 1], [76, 64.4, 1], [66, 67.6], [52, 69.6], [38, 69.4], [26, 67.4], [18, 65.4]];
    const cid = k.id();
    const bd = pathD(k.wob(body, 0.2));
    o += `<path d="${bd}" fill="#5d6f8a" opacity=".25" transform="translate(1.2 1.8)"/><path d="${bd}" fill="#dcd6c8" stroke="#55594f" stroke-width=".8" stroke-linejoin="round"/>`;
    o += `<clipPath id="${cid}"><path d="${bd}"/></clipPath><g clip-path="url(#${cid})">`;
    o += `<path d="M10 40H90V58.6Q62 60 42 59Q24 58.6 10 61Z" fill="#6c7363"/><path d="M10 58.6Q40 62.6 90 57.6V61Q40 65 10 61.6Z" fill="#a9ad9c" opacity=".8"/>`;   // olive-grey back, silver flank, pale belly
    for (let i = 0; i < 34; i++) { const x = 24 + k.R() * 54, y = 52.6 + k.R() * 9 * (1 - Math.abs(x - 50) / 70); o += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(0.45 + k.R() * 0.35)}" fill="#ece6d4" opacity=".9"/>`; }   // the char's own small pale spots (soft, round, no rim: unlike the holes)
    o += `<path d="M28 64q18 3 38 0" ${ln('#f4f1ea', 1.4, 0.8)}/><path d="M24 59.6q24 1.6 46 -.6" ${ln('#55594f', 0.5, 0.5)}/>`;   // the lateral line
    o += `</g>`;
    // fins: the dorsal and the adipose on top (olive); pectoral, pelvic, anal below, pale orange with white leading edges
    o += k.piece([[44.6, 51.8, 1], [47.6, 46.6], [50.4, 46.2, 1], [55.6, 50.6], [56.6, 52, 1]], '#7c8270', { edge: '#55594f', w: 0.6, sh: 0.15 }) + `<path d="M47.6 51.4l.8 -4M50 51.4l.8 -4.4M52.6 51.6l.6 -3" ${ln('#55594f', 0.4, 0.7)}/>`;
    o += k.piece([[67, 54.4], [69, 51.4], [72, 52.4], [71.6, 55.6]], '#7c8270', { edge: '#55594f', w: 0.5, sh: 0.1 });
    for (const [b1, t, c, b2] of [[[26.6, 64.8], [31, 72.6], [32.8, 69.2], [32.2, 66]], [[48, 68.8], [51.4, 75.2], [53.6, 71.8], [54.2, 68.9]], [[60, 67.9], [63.4, 74], [65.8, 70.8], [67, 67]]]) {
      const fin = pathD(k.wob([[...b1, 1], [...t, 1], [c[0] - 0.4, c[1] + 1.2], [...c], [...b2, 1]], 0.15));
      const m = [(b1[0] + b2[0]) / 2, (b1[1] + b2[1]) / 2];
      let rays = ''; for (const q of [0.35, 0.65]) { const e = [t[0] + (c[0] - t[0]) * q, t[1] + (c[1] - t[1]) * q]; rays += `M${f(m[0])} ${f(m[1])}L${f(e[0])} ${f(e[1])}`; }
      o += `<path d="${fin}" fill="#f0b483" stroke="#c47f4a" stroke-width=".45" stroke-linejoin="round"/><path d="${rays}" ${ln('#c98a58', 0.35, 0.8)}/><path d="M${f(b1[0] + 0.3)} ${f(b1[1])}L${f(t[0])} ${f(t[1])}" ${ln('#ffffff', 1.3)}/>`;   // pale orange fins, swept back, each with a bright white leading edge
    }
    o += `<path d="M77 57.6l8 -5.4M77.4 61.4h7.6M77 64.6l8 4.8" ${ln('#55594f', 0.5, 0.8)}/>`;   // rays in the tail
    // the head: a gill cover, a mouth, a dull eye
    o += `<path d="M27 54q-3 6 0 12" ${ln('#4a4e45', 0.8)}/><path d="M14.6 62.4l4 .2" ${ln('#3e4139', 0.8)}/>`;
    o += `<circle cx="20.4" cy="59" r="2.2" fill="#e9e2c8" stroke="#55594f" stroke-width=".5"/><circle cx="20.4" cy="59" r="1.1" fill="#1d1a18"/>`;
    // four talon holes across the back: two in front, two behind, set as an owl's foot grips (two toes forward, two back)
    // small dark punctures with a thin red rim, no highlight: two forward and two back, as one foot gripped it
    for (const [x, y, r] of [[38.4, 54.4, -35], [42.2, 59.6, -20], [57.4, 54.2, 35], [61.2, 59.4, 20]]) o += `<g transform="rotate(${r} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="1.75" ry="1.3" fill="#b4443c" opacity=".85"/><ellipse cx="${x}" cy="${y}" rx="1.25" ry=".9" fill="#1e1210"/><path d="M${x} ${y + 1.2}q.2 1 -.1 1.9" ${ln('#a33a33', 0.5, 0.7)}/></g>`;
    return o;
  },
};
export const SIGN_ART_IDS = Object.keys(SIGNS);

/** The sign in a 100x100 box (see the header). Unknown ids draw an empty svg, never throw. */
export function signSVG(signId, { size = 100 } = {}) {
  const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}" class="sg-art" aria-hidden="true"`;
  const draw = Object.prototype.hasOwnProperty.call(SIGNS, signId) ? SIGNS[signId] : null;
  if (!draw || !SIGN_BY_ID[signId]) return `${open}></svg>`;
  let body = '';
  try { body = draw(kit('sign:' + signId)); } catch { body = ''; }
  return `${open} data-sign="${signId}">${body}</svg>`;
}

// ───────────────────────── the bank ─────────────────────────
const BW = 360, BH = 330;
/** Where a round's six signs lie (bank viewBox units): the near row (bigger) first, then the far row by the water
 * (smaller, and `far`: the sheet draws those a little softer, for depth). */
export const BANK_SLOTS = {
  hokkaido_marsh: [
    { x: 64, y: 256, s: 112, r: -6 }, { x: 182, y: 266, s: 112, r: 5 }, { x: 298, y: 252, s: 112, r: -3 },
    { x: 66, y: 134, s: 96, r: 8, far: true }, { x: 182, y: 124, s: 96, r: -7, far: true }, { x: 296, y: 136, s: 96, r: 4, far: true },
  ],
};
const BANK_SKY = { dawn: '#f6dfd0', day: '#eef2f6', dusk: '#cdb6c0', night: '#9aa6bf' };
/** The stream bank (see the header). Unknown places: an empty svg. */
export function bankSVG(expeditionId, { timeOfDay = 'day', w = BW, h = BH } = {}) {
  const tod = ['dawn', 'day', 'dusk', 'night'].includes(timeOfDay) ? timeOfDay : 'day';
  const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BW} ${BH}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" class="sg-bank" aria-hidden="true"`;
  if (expeditionId !== 'hokkaido_marsh') return `${open}></svg>`;
  const k = kit('bank:' + expeditionId), { R, J, u } = k;
  const night = tod === 'night';
  const P = { snow: '#f4f6f8', rim: '#ffffff', shade: '#d7e0ea', river: '#6f97b4', glint: '#d9e9f4', reed: '#b49358', plume: '#d8bf8a', far: '#c9d3de', alder: '#6a5a58', ice: '#e6eef6' };
  let o = '';
  const torn = (yFn, fill, { rimC, so = 0.12, jag = 1.4, step = 6, rim = 2, bottom = BH + 4 } = {}) => {
    const top = [], rp = [];
    for (let x = -8; x <= BW + 8; x += step) { const y = yFn(x) + J(jag); top.push([x + J(1), y]); rp.push([x + J(1.2), y - rim * (0.3 + R() * 0.9)]); }
    const close = pts => 'M' + pts.map(p => `${f(p[0])} ${f(p[1])}`).join('L') + `L${BW + 8} ${bottom}L-8 ${bottom}Z`;
    let s = '';
    if (so) s += `<path d="${close(rp)}" transform="translate(1.4 -2.6)" fill="#1f1820" opacity="${so}"/>`;
    if (rimC) s += `<path d="${close(rp)}" fill="${rimC}"/>`;
    return s + `<path d="${close(top)}" fill="${fill}"/>`;
  };
  // the far bank: snow, a line of bare alders and reeds, steam off the water
  o += `<rect x="-4" y="-4" width="${BW + 8}" height="${BH + 8}" fill="${BANK_SKY[tod]}"/>`;
  o += torn(x => 10 + Math.sin(x / 40) * 2, P.far, { rimC: P.rim, so: 0.05, rim: 1.4 });
  // bare alder scrub on the far bank: a few stems to a clump, each forking once or twice, of uneven heights
  for (let i = 0; i < 11; i++) {
    const x0 = 10 + i * 33 + J(10);
    for (let j = 0; j < 2 + Math.floor(R() * 3); j++) {
      const x = x0 + J(7), hgt = 7 + R() * 17, lean = J(3), tx = x + lean, ty = 19 - hgt, fy = 19 - hgt * (0.45 + R() * 0.25), fx = x + lean * (19 - fy) / hgt;
      let d = `M${f(x)} 19L${f(tx)} ${f(ty)}M${f(fx)} ${f(fy)}l${f((R() < 0.5 ? -1 : 1) * (2 + R() * 4))} ${f(-3 - R() * 5)}`;
      if (R() < 0.5) { const gy = 19 - hgt * (0.7 + R() * 0.15), gx = x + lean * (19 - gy) / hgt; d += `M${f(gx)} ${f(gy)}l${f(J(4))} ${f(-2 - R() * 3)}`; }
      o += `<path d="${d}" ${ln(P.alder, 0.6 + R() * 0.6, f(0.35 + R() * 0.25))}/>`;
    }
  }
  for (let i = 0; i < 40; i++) { const x = R() * BW, b = 22 + J(1.5), hh = 5 + R() * 6; o += `<path d="M${f(x)} ${f(b)}q${f(J(1.5))} ${f(-hh * 0.6)} ${f(J(2))} ${f(-hh)}" ${ln(P.reed, 0.8, 0.75)}/>`; }
  o += torn(x => 22 + Math.sin(x / 50 + 1) * 1.5, P.snow, { rimC: P.rim, so: 0.06, rim: 1.2, jag: 0.6 });
  // the stream that never freezes, steaming in the cold
  const rT = x => 30 + 2.5 * Math.sin(x / 60), rB = x => 62 + 3 * Math.sin(x / 45 + 1);
  const top = [], bot = [];
  for (let x = -8; x <= BW + 8; x += 8) { top.push([x, rT(x) + J(0.4)]); bot.unshift([x, rB(x) + J(0.4)]); }
  o += `<path d="M${[...top, ...bot].map(p => `${f(p[0])} ${f(p[1])}`).join('L')}Z" fill="${P.river}"/>`;
  for (let i = 0; i < 26; i++) { const x = R() * BW, y = rT(x) + 4 + R() * (rB(x) - rT(x) - 8), l = 8 + R() * 22; o += `<path d="M${f(x)} ${f(y)}h${f(l)}" ${ln(P.glint, 1.1, f(0.35 + R() * 0.45))}/>`; }
  o += `<defs><filter id="${u}st" x="-10%" y="-80%" width="120%" height="260%"><feGaussianBlur stdDeviation="2.6"/></filter></defs>`;
  o += `<g filter="url(#${u}st)" opacity=".75" fill="#fbf8f3">${[[-10, 130, 38, 4], [110, 250, 44, 4.6], [220, 380, 36, 4]].map(([a, b, y, t]) => `<ellipse cx="${(a + b) / 2}" cy="${y}" rx="${(b - a) / 2}" ry="${t}"/>`).join('')}</g>`;
  // shelf ice along the near edge, then the bank: open snow with soft drifts
  o += torn(x => rB(x) - 4, P.ice, { rimC: '#b9cddd', so: 0.14, rim: 1.6, jag: 1.8, step: 9 });
  o += `<path d="M14 64l8 3M96 62l-5 4M170 66l9 2M250 62l-4 5M318 65l8 2" ${ln('#b6cadb', 0.8)}/>`;
  o += torn(x => rB(x) + 6 + Math.sin(x / 26) * 1.6, P.snow, { rimC: P.rim, so: 0.14, rim: 2.2, jag: 1.2 });
  // drift lines: kept low and pale so the signs read on top,
  // only in the open gaps (between the far and near rows, and along the foot), so no line runs through a sign
  o += `<path d="M-4 194q40 -3 80 0M126 196q50 -3 96 0M268 193q50 -3 96 0M20 327q70 -3 150 0M210 328q70 -3 150 0" ${ln(P.shade, 2, 0.7)}/>`;
  // a few tufts of dry reed and grass poking up through the snow at the water's edge, above the signs
  for (const [x0, n] of [[12, 6], [104, 4], [226, 5], [338, 6]]) {
    const base = rB(x0) + 9 + J(1);
    for (let i = 0; i < n; i++) {
      const x = x0 + (i - n / 2) * 1.8 + J(0.8), hh = 8 + R() * 8, lean = (i - n / 2) * 0.9 + J(1.2);
      o += `<path d="M${f(x)} ${f(base)}Q${f(x + lean * 0.3)} ${f(base - hh * 0.6)} ${f(x + lean)} ${f(base - hh)}" ${ln(P.reed, 0.9, 0.9)}/>`;
      if (i === 1 || i === n - 2) o += `<ellipse cx="${f(x + lean)}" cy="${f(base - hh - 1.6)}" rx="1" ry="2.4" transform="rotate(${f(lean * 4)} ${f(x + lean)} ${f(base - hh - 1.6)})" fill="${P.plume}"/>`;
    }
    o += `<path d="M${f(x0 - n * 1.4)} ${f(base + 0.6)}q${f(n * 1.4)} -1.6 ${f(n * 2.8)} 0" ${ln(P.rim, 1.6)}/>`;   // snow heaped at the tuft's foot
  }
  // a faint cold haze over the far half of the bank, fading out towards the near row: a touch of depth
  o += `<defs><linearGradient id="${u}hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eaf0f6" stop-opacity=".4"/><stop offset="1" stop-color="#e9eef5" stop-opacity="0"/></linearGradient></defs><rect x="0" y="68" width="${BW}" height="130" fill="url(#${u}hz)"/>`;
  // snow sparkle
  for (let i = 0; i < 40; i++) o += `<circle cx="${f(R() * BW)}" cy="${f(70 + R() * 260)}" r="${f(0.6 + R() * 0.8)}" fill="#ffffff" opacity="${f(0.6 + R() * 0.4)}"/>`;
  // the light of the hour: a warm morning wash, a dusky one, or a cold blue night
  if (tod === 'dawn') o += `<rect width="${BW}" height="${BH}" fill="#ffb98a" opacity=".1"/>`;
  if (tod === 'dusk') o += `<rect width="${BW}" height="${BH}" fill="#6a3f62" opacity=".14"/>`;
  if (night) o += `<rect width="${BW}" height="${BH}" fill="#1d2a4a" opacity=".38"/>`;
  // paper grain
  o += `<filter id="${u}g" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="7" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .2  0 0 0 0 .15  0 0 0 0 .12  0 0 0 .8 -.34"/></filter><rect width="${BW}" height="${BH}" filter="url(#${u}g)" opacity=".14"/>`;
  return `${open} data-expedition="${expeditionId}" data-time="${tod}">${o}</svg>`;
}

// ───────────────────────── the porch's marker ─────────────────────────
// a short trail of fresh, big fish owl prints across the near bank of the porch's Hokkaido scene, in the scene's own
// coordinates (wilderness.js: 390x560, the near bank between the river (y ~418) and the hide's sill (y 462)). They lie in
// the clear snow between the two right-hand reed clumps (x ~255-300), walking away from the hide down to the water, so
// they shrink with distance; pressed in darker than the signs on the bank sheet, so they read across the scene. Clear of
// every bird's spot (the swan's and the sea eagle's boxes end above them). Dimmed to the hour's light. The porch lays a
// see-through button over them (BANK_MARK, its centre and size).
export const BANK_MARK = { hokkaido_marsh: { x: 277 / 390, y: 447 / 560, w: 56 / 390, h: 44 / 560 } };
const MARK_LIGHT = {   // a colour matrix per hour, so the prints sit in the scene's own light
  dawn: '1 0 0 0 0  0 .96 0 0 0  0 0 .94 0 .02  0 0 0 1 0',
  day: null,
  dusk: '.86 0 0 0 0  0 .82 0 0 0  0 0 .9 0 .02  0 0 0 1 0',
  night: '.66 0 0 0 0  0 .68 0 0 0  0 0 .72 0 .02  0 0 0 .85 0',
};
export function bankMarkSVG(expeditionId, { timeOfDay = 'day' } = {}) {
  if (expeditionId !== 'hokkaido_marsh') return '';
  const tod = Object.prototype.hasOwnProperty.call(MARK_LIGHT, timeOfDay) ? timeOfDay : 'day';
  const k = kit('mark:' + expeditionId);
  k.snow = { ...SNOW, wall: '#6d7f9c', floor: '#9fafc4', lit: '#d3ddea' };   // pressed in deeper: darker, to read at porch size
  let g = '';
  // five prints, left and right in turn, from the hide's sill down to the water: nearest (biggest) first
  [[259, 457, 0.42, false], [275, 447, 0.36, true], [281, 436, 0.31, false], [294, 429.5, 0.27, true], [297, 422.5, 0.23, false]].forEach(([x, y, sc, left]) => {
    g += `<g transform="translate(${x} ${y}) scale(1 .7) translate(${-x} ${-y})">${owlFoot(k, x, y, 38 + k.J(4), sc, left)}</g>`;
  });
  const m = MARK_LIGHT[tod];
  const fid = k.u + 'lt';
  const filt = m ? `<filter id="${fid}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${m}"/></filter>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 560" preserveAspectRatio="xMidYMax slice" class="sg-mark-scene" aria-hidden="true" data-time="${tod}">${filt}<g${m ? ` filter="url(#${fid})"` : ''}>${g}</g></svg>`;
}
