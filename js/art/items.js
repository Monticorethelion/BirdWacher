// Porchlight Birds — item illustrations (feeders, seed, furniture, toys, camera gear).
// Cut-paper scrapbook collage, same family as the bird stickers: stacks of flat paper shapes with
// slightly wobbly scissor-cut edges, a soft offset shadow under every layer, the odd piece of
// patterned paper (gingham, dots, stripes), stitched and pencil details, hand-lettered labels.
//
//   itemSVG(itemId, { size = 96, timeOfDay, placed, outline, shadow, warm, lit, occupant, pose, variant, tier })
//       -> SVG string (transparent background, 120x120 viewBox). With only { size } it is the plain
//          daylight icon for shops and lists (wrap it in `.sticker` from base.css for the die-cut rim).
//          For an item PLACED IN THE PORCH SCENE pass { placed: true, timeOfDay } and do NOT add
//          `.sticker`: the die-cut rim is then drawn inside the SVG so that the rim and the paper are
//          stained to the same dawn / dusk / night palette as the backdrop, and the item gets a soft
//          contact shadow where it stands on the boards (hanging items get none).
//            timeOfDay  'dawn' | 'day' | 'dusk' | 'night' (default 'day')
//            placed     shorthand for outline + shadow
//            outline    die-cut paper rim drawn in the SVG (replaces `.sticker`)
//            shadow     contact shadow on the floor under standing items
//            warm       0..1, how much lamplight falls on the item at dusk / night (near a lantern)
//            lit        light sources (the lantern) glow; default: on at dusk and night. A lit lantern
//                       throws a warm paper halo and a pool of light on the boards around itself.
//            occupant   owl_box only: an owl id (OWL_BOX_OWLS in owl.js) whose face fills the round door;
//                       pose 'sleep' (eyes shut, dozing by day; default) or 'perch' (awake, looking out);
//                       variant e.g. 'r' for the red Eastern Screech-Owl. OWL_BOX_DOOR = the door { x, y, r }
//                       as fractions of the box (for a tap target).
//            tier       furniture and toys only: the fix-up level 0..3 (Spruced up, Hand-painted, Heirloom), drawn
//                       into the piece itself in small steps (see TIER); other items ignore it
//   ITEM_IDS            -> every id this module can draw
//   ITEM_MOUNT[itemId]  -> 'hang' (hangs from a hook: all feeders, chime, swing, hanging toys) or
//                          'floor' (stands on the boards); undefined for seed and camera gear
//   ITEM_ANCHOR[itemId] -> { x, y } fractions of the box that must sit exactly on the hook point
//                          ('hang': the hanging ring) or on the floor point ('floor': bottom-centre
//                          of the base). See porchPlacement() in scenery.js.
//   ITEM_PERCH[itemId]  -> { x, y } fractions of the box where a small bird's feet can rest
//   ITEM_PERCH2[itemId] -> { x, y } the second seat of a two-seat piece
//                          (feeders, furniture, toys), or undefined (seed, camera gear)
//   ITEM_HANGS[itemId]  -> true when ITEM_MOUNT is 'hang' (kept for older callers)
//
// Wobble is seeded by the item id, so an item always looks the same. Ids inside the SVG are unique
// per call.

import { owlDoorwaySVG } from './owl.js';

const VB = 120;
let UID = 0;
const FONT = `Caveat, 'Segoe Print', 'Bradley Hand', cursive`;

const C = {
  W: '#fbf6ea', ink: '#3b2f2a', black: '#2d2826',
  wood: '#c0905f', woodD: '#94683f', woodL: '#dcb688',
  red: '#c8553d', redD: '#a23f2c', pink: '#eba59c', pinkD: '#d67f78',
  moss: '#6f8f5b', mossD: '#4f6d42', leaf: '#8fb36a',
  sky: '#9ec4de', skyD: '#6d9cbd', glass: '#dcecee', teal: '#5f9ea0', tealD: '#427b7d',
  sun: '#f2c14e', gold: '#e0a526', orange: '#ee9440', orangeL: '#f9c46b',
  plum: '#7d5a7a', plumD: '#5d4160', kraft: '#c9a878', kraftD: '#a9865a',
  metal: '#b9c0bd', metalD: '#7f8a8a', iron: '#4a4f55', stone: '#c9c5b8', stoneD: '#a5a091',
  terra: '#c9744a', terraL: '#dd9068', sand: '#e6cf9a', seed: '#dab765', cream: '#f4e7c8',
};

// ───────────────────────── helpers ─────────────────────────
const f = (n) => String(Math.round(n * 10) / 10);
function rngFrom(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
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
const lum = (h) => { const [r, g, b] = hex2rgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };

// Smooth path through points; a point [x, y, 1] is a sharp scissor corner.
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

// The drawing kit handed to every item painter.
function kit(id, lit = false) {
  const rnd = rngFrom(id);
  const uid = `pbi${++UID}`;
  const defs = [];
  const under = [], over = [];
  let o = [];
  const patBase = {};
  let np = 0;
  const J = (a) => (rnd() - 0.5) * 2 * a;
  const edgeOf = (fill) => {
    const c = patBase[fill] || fill;
    if (c[0] !== '#') return C.ink;
    return lum(c) < 0.27 ? shade(c, 0.2) : shade(c, -0.32);
  };
  function emit(d, fill, opt = {}) {
    const st = opt.st === 0 ? '' : ` stroke="${opt.st || edgeOf(fill)}" stroke-width="${opt.sw || 0.7}" stroke-linejoin="round"`;
    const tf = opt.tf ? ` transform="${opt.tf}"` : '';
    let s = '';
    if (opt.sh !== false) s += `<path d="${d}" transform="translate(${opt.sx ?? 0.9} ${opt.sy ?? 1.4})" fill="#2a1f1a" opacity=".2"/>`;
    s += `<path d="${d}" fill="${fill}"${st}${opt.o ? ` opacity="${opt.o}"` : ''}/>`;
    o.push(tf ? `<g${tf}>${s}</g>` : s);
  }
  const k = {
    rnd, J, uid, lit,
    /** untinted light drawn behind (under) or in front of (over) the stained paper */
    light(s, where = 'over') { (where === 'under' ? under : over).push(s); },
    def(s) { defs.push(s); },
    /** scissor-cut polygon: straight edges, each with a slightly off midpoint */
    P(pts, fill, opt) {
      const out = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        out.push([a[0] + J(0.35), a[1] + J(0.35)]);
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len > 14) out.push([(a[0] + b[0]) / 2 + J(0.5), (a[1] + b[1]) / 2 + J(0.5)]);
      }
      emit('M' + out.map((p) => `${f(p[0])} ${f(p[1])}`).join('L') + 'Z', fill, opt);
    },
    /** shape through points, smooth unless a point is flagged sharp */
    S(pts, fill, opt) { emit(pathD(pts.map((p) => [p[0] + J(0.35), p[1] + J(0.35), p[2]])), fill, opt); },
    /** hand-cut ellipse */
    E(cx, cy, rx, ry, fill, opt = {}) {
      const n = Math.max(rx, ry) < 5 ? 6 : 11, pts = [], off = rnd() * 6.28, r = (opt.rot || 0) * Math.PI / 180;
      for (let i = 0; i < n; i++) {
        const a = off + (i / n) * Math.PI * 2, q = 1 + J(Math.max(rx, ry) < 5 ? 0.04 : 0.025);
        const x = Math.cos(a) * rx * q, y = Math.sin(a) * ry * q;
        pts.push([cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)]);
      }
      emit(pathD(pts), fill, opt);
    },
    /** rectangle (optionally rounded by r) */
    R(x, y, w, h, fill, opt = {}) {
      const r = Math.min(opt.r || 0, w / 2, h / 2);
      if (!r) return k.P([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill, opt);
      const j = () => J(0.3);
      const d = `M${f(x + r + j())} ${f(y + j())}L${f(x + w - r + j())} ${f(y + j())}Q${f(x + w)} ${f(y)} ${f(x + w + j())} ${f(y + r)}`
        + `L${f(x + w + j())} ${f(y + h - r)}Q${f(x + w)} ${f(y + h)} ${f(x + w - r)} ${f(y + h + j())}`
        + `L${f(x + r)} ${f(y + h + j())}Q${f(x)} ${f(y + h)} ${f(x + j())} ${f(y + h - r)}L${f(x + j())} ${f(y + r)}Q${f(x)} ${f(y)} ${f(x + r)} ${f(y)}Z`;
      emit(d, fill, opt);
    },
    /** stroked line / curve (strips of paper, cord, pencil, stitches) */
    L(pts, stroke, w = 1.2, opt = {}) {
      const d = opt.smooth === false
        ? 'M' + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join('L')
        : pathD(pts, false);
      const a = ` fill="none" stroke-linecap="${opt.cap || 'round'}" stroke-linejoin="round"`;
      let s = '';
      if (opt.sh) s += `<path d="${d}" transform="translate(.9 1.4)" stroke="#2a1f1a" stroke-width="${w}" opacity=".2"${a}/>`;
      if (opt.edge) s += `<path d="${d}" stroke="${shade(stroke, -0.32)}" stroke-width="${w + 1.3}"${a}/>`;
      s += `<path d="${d}" stroke="${stroke}" stroke-width="${w}"${opt.dash ? ` stroke-dasharray="${opt.dash}"` : ''}${opt.o ? ` opacity="${opt.o}"` : ''}${a}/>`;
      o.push(s);
    },
    /** stitched line (dashed thread) */
    stitch(pts, col = C.W, w = 0.9) { k.L(pts, col, w, { dash: '2.4 2', smooth: false }); },
    /** hand-lettered text */
    T(x, y, str, size, fill = C.ink, opt = {}) {
      o.push(`<text x="${x}" y="${y}" font-family="${FONT}" font-weight="700" font-size="${size}" text-anchor="middle" fill="${fill}"${opt.rot ? ` transform="rotate(${opt.rot} ${x} ${y})"` : ''}${opt.ls ? ` letter-spacing="${opt.ls}"` : ''}>${str}</text>`);
    },
    /** scatter of small dots (seeds, speckles) inside a box */
    dots(x, y, w, h, n, cols, r = 1) {
      let s = '';
      for (let i = 0; i < n; i++) s += `<circle cx="${f(x + rnd() * w)}" cy="${f(y + rnd() * h)}" r="${f(r * (0.7 + rnd() * 0.6))}" fill="${cols[i % cols.length]}"/>`;
      o.push(s);
    },
    dot(x, y, r, fill, opt = {}) { o.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${opt.o ? ` opacity="${opt.o}"` : ''}${opt.st ? ` stroke="${opt.st}" stroke-width="${opt.sw || 0.7}"` : ''}/>`); },
    raw(s) { o.push(s); },
    /** group with a transform */
    G(tf, fn) { const prev = o; o = []; fn(); const inner = o.join(''); o = prev; o.push(`<g transform="${tf}">${inner}</g>`); },
    /** patterned paper; returns a fill reference */
    pat(kind, c1, c2, s = 6, ang = 0) {
      const pid = `${uid}p${np++}`;
      let body = `<rect width="${s}" height="${s}" fill="${c1}"/>`;
      if (kind === 'gingham') body += `<rect width="${s / 2}" height="${s}" fill="${c2}" opacity=".5"/><rect width="${s}" height="${s / 2}" fill="${c2}" opacity=".5"/>`;
      else if (kind === 'dots') body += `<circle cx="${s / 2}" cy="${s / 2}" r="${f(s * 0.2)}" fill="${c2}"/>`;
      else body += `<rect width="${s / 2}" height="${s}" fill="${c2}"/>`;
      defs.push(`<pattern id="${pid}" width="${s}" height="${s}" patternUnits="userSpaceOnUse"${ang ? ` patternTransform="rotate(${ang})"` : ''}>${body}</pattern>`);
      const ref = `url(#${pid})`;
      patBase[ref] = c1;
      return ref;
    },
    /** hanging loop + cord from the top of the box down to y */
    hang(x, y, col = C.kraftD) {
      k.L([[x, 9], [x + J(0.6), y]], col, 1.5, { edge: false });
      o.push(`<circle cx="${x}" cy="6.5" r="3.6" fill="none" stroke="${C.iron}" stroke-width="1.8"/>`);
    },
    out: () => ({ defs: defs.join(''), body: o.join(''), under: under.join(''), over: over.join('') }),
  };
  return k;
}

// little shared motifs
function flower(k, x, y, r, petal, centre = C.sun, n = 5) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    k.E(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.48, r * 0.48, petal, { sh: i === 0 ? undefined : false, sw: 0.5 });
  }
  k.E(x, y, r * 0.36, r * 0.36, centre, { sh: false, sw: 0.5 });
}
function leaf(k, x, y, len, ang, fill = C.moss) {
  const a = ang * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), w = len * 0.3;
  k.S([[x, y, 1], [x + c * len * 0.5 - s * w, y + s * len * 0.5 + c * w], [x + c * len, y + s * len, 1], [x + c * len * 0.5 + s * w, y + s * len * 0.5 - c * w]], fill, { sw: 0.5 });
}
function orangeHalf(k, x, y, r) {
  k.E(x, y, r, r, C.orange);
  k.E(x, y, r * 0.84, r * 0.84, C.W, { sh: false, st: 0 });
  k.E(x, y, r * 0.74, r * 0.74, C.orangeL, { sh: false, st: 0 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI + 0.3;
    k.L([[x - Math.cos(a) * r * 0.72, y - Math.sin(a) * r * 0.72], [x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72]], C.W, 1.1, { smooth: false });
  }
  k.dot(x, y, r * 0.12, C.W);
}
// tiny bird silhouette for screens and labels
function tinyBird(k, x, y, s, col = C.red) {
  k.S([[x - 7 * s, y - 1 * s, 1], [x - 2 * s, y - 4 * s], [x + 3 * s, y - 5 * s], [x + 6 * s, y - 2 * s], [x + 4 * s, y + 3 * s], [x - 2 * s, y + 4 * s]], col, { sh: false, st: 0 });
  k.S([[x + 5 * s, y - 4 * s, 1], [x + 9 * s, y - 3 * s, 1], [x + 5.5 * s, y - 1.5 * s, 1]], C.sun, { sh: false, st: 0 });
  k.dot(x + 3.6 * s, y - 3 * s, 0.8 * s, C.black);
}

// ───────────────────────── feeders ─────────────────────────
const DRAW = {};

DRAW.tray_feeder = (k) => {
  k.hang(60, 12);
  k.L([[60, 11], [20, 72]], C.kraftD, 1.5, { smooth: false });
  k.L([[60, 11], [100, 72]], C.kraftD, 1.5, { smooth: false });
  k.P([[18, 70], [102, 70], [98, 78], [22, 78]], C.woodD);
  k.S([[24, 78, 1], [34, 66], [50, 60], [68, 61], [86, 66], [96, 78, 1]], C.seed);
  k.dots(32, 63, 56, 12, 26, [C.black, C.woodD, C.W, C.orange], 1.25);
  k.P([[12, 74], [108, 74], [101, 94], [19, 94]], C.wood);
  k.R(9, 71, 102, 6.5, C.woodL, { r: 2 });
  k.stitch([[21, 89], [99, 89]], C.woodL);
  k.L([[40, 82], [56, 83]], C.woodD, 0.7, { o: 0.6 }); k.L([[66, 85], [84, 84]], C.woodD, 0.7, { o: 0.6 });
};

DRAW.tube_feeder = (k) => {
  k.hang(60, 16);
  k.L([[26, 80], [94, 80]], C.wood, 3.4, { sh: true, edge: true });
  k.L([[32, 56], [88, 56]], C.wood, 3.4, { sh: true, edge: true });
  k.R(45, 24, 30, 68, C.glass, { r: 2 });
  k.S([[46.5, 39, 1], [54, 36], [66, 40], [73.5, 37, 1], [73.5, 91, 1], [46.5, 91, 1]], C.seed, { sh: false, st: 0 });
  k.dots(47.5, 40, 25, 50, 44, [C.black, C.woodD, C.W, C.orange], 1.1);
  k.R(48.5, 27, 4, 62, '#ffffff', { sh: false, st: 0, o: 0.5 });
  k.E(56, 76, 4, 4.6, C.black, { sh: false, st: C.tealD, sw: 1.6 });
  k.E(65, 52, 4, 4.6, C.black, { sh: false, st: C.tealD, sw: 1.6 });
  k.S([[41, 26, 1], [44, 17], [60, 12.5], [76, 17], [79, 26, 1]], C.teal);
  k.R(39, 90, 42, 9, C.teal, { r: 3 });
  k.P([[36, 99], [84, 99], [78, 105], [42, 105]], C.tealD);
};

DRAW.hopper_feeder = (k) => {
  k.hang(60, 14);
  k.P([[37, 44], [83, 44], [79, 84], [41, 84]], C.glass);
  k.S([[41, 58, 1], [52, 55], [68, 59], [79.5, 56, 1], [78.5, 84, 1], [41.5, 84, 1]], C.seed, { sh: false, st: 0 });
  k.dots(43, 59, 34, 23, 26, [C.black, C.woodD, C.W, C.orange], 1.15);
  k.P([[32, 42], [39, 42], [42, 86], [36, 86]], C.woodD);
  k.P([[81, 42], [88, 42], [84, 86], [78, 86]], C.woodD);
  k.S([[26, 86, 1], [40, 79], [60, 82], [80, 79], [94, 86, 1]], C.seed);
  k.dots(32, 80, 56, 5, 12, [C.black, C.woodD, C.W], 1.1);
  k.P([[12, 85], [108, 85], [102, 100], [18, 100]], C.wood);
  k.R(9, 82.5, 102, 6, C.woodL, { r: 2 });
  k.stitch([[22, 95.5], [98, 95.5]], C.woodL);
  const roof = k.pat('gingham', C.red, C.W, 9);
  k.P([[60, 11], [110, 44], [104, 51], [16, 51], [10, 44]], roof, { st: C.redD });
  k.P([[60, 11], [110, 44], [104, 51], [60, 20], [16, 51], [10, 44]], C.red, { sh: false });
  k.dot(60, 34, 3.2, C.W, { st: C.redD });
};

DRAW.suet_cage = (k) => {
  k.hang(60, 12);
  k.L([[60, 12], [60, 28]], C.metalD, 2, { dash: '2.6 1.6', cap: 'butt', smooth: false });
  k.L([[24, 96], [96, 96]], C.wood, 3.6, { sh: true, edge: true });
  k.R(33, 31, 54, 58, C.cream, { r: 3 });
  k.dots(36, 34, 48, 52, 30, [C.red, C.seed, C.woodD, C.black, C.orange], 1.5);
  const g = C.mossD;
  for (const x of [45.5, 60, 74.5]) k.L([[x, 29], [x, 91]], g, 1.9, { smooth: false });
  for (const y of [45.5, 60, 74.5]) k.L([[31, y], [89, y]], g, 1.9, { smooth: false });
  k.raw(`<rect x="31" y="29" width="58" height="62" rx="4" fill="none" stroke="${g}" stroke-width="3.4"/>`);
  k.R(52, 24.5, 16, 6, C.mossD, { r: 2 });
};

DRAW.nectar_feeder = (k) => {
  k.hang(60, 14);
  k.L([[14, 82], [26, 98], [60, 104], [94, 98], [106, 82]], C.metalD, 2.2, { sh: true });
  k.S([[50, 20, 1], [70, 20, 1], [72, 31], [83, 44], [85, 62], [79, 76, 1], [41, 76, 1], [35, 62], [37, 44], [48, 31]], '#dc5d4c');
  k.S([[39, 50, 1], [60, 47], [81, 50, 1], [84, 62], [78.5, 75, 1], [41.5, 75, 1], [36, 62]], '#b83a33', { sh: false, st: 0, o: 0.55 });
  k.L([[45, 42], [43, 62]], '#ffffff', 3.2, { o: 0.45 });
  k.R(49, 13, 22, 8, C.redD, { r: 2 });
  k.S([[22, 76, 1], [98, 76, 1], [93, 90], [60, 96], [27, 90]], C.redD);
  k.R(20, 73, 80, 6, C.red, { r: 3 });
  flower(k, 36, 85, 6, C.sun, C.W); flower(k, 60, 88, 6, C.sun, C.W); flower(k, 84, 85, 6, C.sun, C.W);
};

DRAW.fruit_spike = (k) => {
  k.hang(60, 14);
  k.R(54, 12, 12, 76, C.wood, { r: 3 });
  k.L([[60, 18], [60, 80]], C.woodD, 0.7, { o: 0.5, dash: '5 3' });
  k.L([[12, 86], [108, 86]], C.woodL, 3.6, { sh: true, edge: true });
  orangeHalf(k, 37, 42, 19);
  orangeHalf(k, 84, 56, 17);
  const dish = k.pat('dots', C.teal, C.W, 7);
  k.S([[26, 86, 1], [94, 86, 1], [87, 100], [60, 105], [33, 100]], dish, { st: C.tealD });
  k.R(23, 83.5, 74, 5.5, C.tealD, { r: 2.5 });
  leaf(k, 60, 13, 13, -25, C.leaf);
};

// ───────────────────────── seed & food ─────────────────────────
DRAW.mixed_seed = (k) => {
  // a kraft sack with a gingham band; the mark is a big golden wheat ear on a white tag
  k.P([[26, 32], [94, 32], [100, 108], [20, 108]], C.kraft);
  k.L([[30, 40], [26, 104]], C.kraftD, 0.8, { o: 0.5 }); k.L([[90, 40], [94, 104]], C.kraftD, 0.8, { o: 0.5 });
  k.P([[27, 34], [93, 34], [90, 16], [30, 14]], C.kraftD);
  k.stitch([[32, 28], [88, 28]], C.W, 1.1);
  const g = k.pat('gingham', C.red, C.W, 7);
  k.P([[25, 38], [95, 38], [96, 49], [24, 49]], g, { st: C.redD });
  k.R(31, 53, 58, 48, C.W, { r: 4, tf: 'rotate(-3 60 77)' });
  k.G('rotate(-3 60 77)', () => {
    // wheat ear: a stalk with fat kernels in pairs, plus two long awns
    k.L([[60, 97], [60, 60]], C.gold, 3, { edge: true });
    for (let i = 0; i < 4; i++) {
      const y = 86 - i * 8.5, s = 1 - i * 0.08;
      k.E(54.5, y, 5.2 * s, 3.4 * s, C.sun, { rot: -35 });
      k.E(65.5, y, 5.2 * s, 3.4 * s, C.sun, { rot: 35 });
    }
    k.E(60, 57, 3.6, 5, C.sun);
    k.L([[54, 60], [48, 52]], C.gold, 1); k.L([[66, 60], [72, 52]], C.gold, 1);
    // a black seed and a red millet tucked beside it
    k.E(42, 90, 4.4, 2.6, C.black, { rot: -30 }); k.dot(79, 90, 3, C.red, { st: C.redD });
  });
  // spilled seed: one solid little heap tucked against the bag
  k.S([[82, 109, 1], [88, 101], [98, 98], [108, 102], [113, 109, 1]], C.seed);
  k.dots(88, 101, 19, 6, 9, [C.black, C.woodD, C.W, C.orange], 1.2);
};

DRAW.sunflower = (k) => {
  const st = k.pat('stripes', C.sun, '#f6d27a', 8, 0);
  k.P([[27, 16], [91, 13], [94, 108], [26, 106]], st, { st: C.gold });
  // pinked top edge
  const z = []; for (let i = 0; i <= 8; i++) z.push([27 + i * 8, i % 2 ? 11 : 17]);
  k.P([...z, [91, 24], [27, 26]].map((p) => p), C.W);
  k.stitch([[30, 22], [89, 20.5]], C.gold, 1);
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * 360;
    k.E(60 + Math.cos(a * Math.PI / 180) * 21, 60 + Math.sin(a * Math.PI / 180) * 21, 9, 4.8, i % 2 ? C.orange : '#f7a83a', { rot: a, sh: i === 0 ? undefined : false, sw: 0.5 });
  }
  k.E(60, 60, 14.5, 14.5, '#5b3d2a');
  k.dots(50, 50, 20, 20, 18, ['#8a6242', C.black], 1);
  // a big striped black seed on the face: the mark that reads at shop size
  k.G('rotate(-30 60 60)', () => { k.E(60, 60, 9.5, 5.4, C.black, { st: C.W, sw: 1.2 }); k.L([[53, 60], [67, 60]], C.W, 1.3, { smooth: false }); });
  k.R(32, 88, 54, 15, C.W, { tf: 'rotate(1.5 59 95)' });
  k.T(59, 99.5, 'sunflower', 13.5, C.ink, { rot: 1.5 });
  // two fat seeds leaning on the packet's corner, clear of the label
  for (const [x, y, r] of [[101, 101, 62], [106, 109, 10]]) {
    k.E(x, y, 6.4, 3.7, C.black, { rot: r }); k.L([[x - 3.6 * Math.cos(r * Math.PI / 180), y - 3.6 * Math.sin(r * Math.PI / 180)], [x + 3.6 * Math.cos(r * Math.PI / 180), y + 3.6 * Math.sin(r * Math.PI / 180)]], C.W, 0.9, { o: 0.85, smooth: false });
  }
};

DRAW.nyjer = (k) => {
  const d = k.pat('dots', C.plum, '#a9879f', 7);
  k.S([[42, 36, 1], [78, 36, 1], [92, 58], [95, 94], [86, 109, 1], [34, 109, 1], [25, 94], [28, 58]], d, { st: C.plumD });
  k.S([[40, 18, 1], [50, 22], [60, 17], [70, 22], [80, 18, 1], [78, 36, 1], [42, 36, 1]], C.plumD);
  k.L([[40, 37], [80, 36]], C.sand, 2.6, { sh: true });
  k.S([[60, 37, 1], [50, 30], [45, 40], [52, 44]], C.sand, { sw: 0.5 }); k.S([[60, 37, 1], [71, 31], [76, 41], [68, 44]], C.sand, { sw: 0.5 });
  // the mark: a thistle flower (where nyjer's finches feed) on a white oval
  k.E(60, 75, 25, 25, C.W, { rot: -4 });
  k.L([[60, 98], [60, 80]], C.mossD, 2.4);
  leaf(k, 60, 93, 13, -30, C.moss); leaf(k, 60, 93, 13, -150, C.moss);
  k.S([[49, 78, 1], [52, 70], [60, 66], [68, 70], [71, 78, 1], [60, 84]], C.moss);
  for (let i = 0; i < 4; i++) k.L([[51 + i * 6, 79 - (i % 3) * 1.5], [54 + i * 5, 72]], C.mossD, 0.8);
  const tuftC = ['#b05aa6', '#c97bc0', '#9a4790'];
  for (let i = 0; i < 9; i++) { const x = 49 + i * 2.75; k.L([[x + (x - 60) * 0.1, 68], [x + (x - 60) * 0.45, 53 + Math.abs(x - 60) * 0.45]], tuftC[i % 3], 3, { cap: 'round' }); }
  // a little drift of spilled nyjer, tucked under the sack
  k.S([[78, 110, 1], [84, 103], [96, 100], [106, 104], [111, 110, 1]], '#4a3a33');
  k.dots(85, 103, 20, 5, 8, ['#8a7468', '#2d2826'], 0.9);
};

DRAW.suet_cake = (k) => {
  // a chunky suet block in a red wire tray: big peanuts and berries pressed in, read as a shape
  k.P([[16, 50], [104, 50], [100, 104], [20, 104]], C.cream);
  k.P([[16, 50], [104, 50], [92, 32], [28, 32]], '#fbf1d8');
  // big peanut halves and berries
  const nut = (x, y, r) => k.G(`rotate(${r} ${x} ${y})`, () => { k.S([[x - 8, y, 1], [x - 5, y - 4.4], [x, y - 3], [x + 5, y - 4.4], [x + 8, y, 1], [x + 5, y + 4.4], [x, y + 3], [x - 5, y + 4.4]], C.woodL, { sw: 0.7 }); k.L([[x - 4, y], [x + 4, y]], C.woodD, 0.7, { o: 0.6 }); });
  nut(36, 64, -20); nut(70, 78, 25); nut(44, 92, 10); nut(86, 62, -8); nut(60, 40, 6);
  for (const [x, y, r] of [[56, 62, 4.6], [84, 92, 4.2], [28, 82, 3.6], [42, 38, 3.4], [78, 40, 3.4]]) { k.E(x, y, r, r, C.red); k.dot(x - r * 0.3, y - r * 0.35, r * 0.28, '#ffffff', { o: 0.6 }); }
  k.dots(22, 54, 76, 46, 16, [C.seed, C.black, C.orange], 1.4);
  // red wire cage strips over the block
  for (const x of [32, 60, 88]) k.L([[x, 50], [x - (x - 60) * 0.05, 104]], C.red, 2.2, { smooth: false, sh: true });
  k.L([[17, 77], [103, 77]], C.red, 2.2, { smooth: false, sh: true });
  k.L([[16, 50], [104, 50]], C.redD, 2.4, { smooth: false });
};

DRAW.nectar = (k) => {
  k.S([[42, 44, 1], [78, 44, 1], [89, 56], [90, 100], [83, 109, 1], [37, 109, 1], [30, 100], [31, 56]], C.glass);
  k.S([[31.5, 62, 1], [45, 59], [60, 63], [75, 59], [88.5, 62, 1], [89, 100], [82.5, 108, 1], [37.5, 108, 1], [31, 100]], '#e8768a', { sh: false, st: 0 });
  k.R(47, 28, 26, 17, C.glass, { r: 2 });
  k.R(44.5, 25, 31, 6, C.metal, { r: 2.5 });
  k.R(50, 13, 20, 13, C.kraft, { r: 2 });
  k.L([[37, 58], [36, 96]], '#ffffff', 3, { o: 0.5 });
  // the mark: a big trumpet flower on a white round label
  k.E(61, 84, 20, 20, C.W);
  k.G('rotate(-25 61 84)', () => {
    k.S([[61, 98, 1], [57, 86], [50, 76], [54, 72], [61, 75], [68, 72], [72, 76], [65, 86]], C.red, { sw: 0.7 });
    k.S([[61, 75, 1], [55, 70], [61, 67], [67, 70]], '#e05a6a', { sw: 0.5 });
    k.L([[61, 75], [61, 64]], C.sun, 1.2);
    leaf(k, 61, 98, 10, -40, C.moss);
  });
  k.L([[60, 40], [86, 36], [98, 50]], C.kraftD, 1, {});
  k.G('rotate(14 100 60)', () => { k.P([[92, 50], [108, 50], [108, 70], [92, 70]], C.sun); flower(k, 100, 60, 5.5, C.red, C.W); });
};

DRAW.mealworms = (k) => {
  // lid leaning behind
  k.E(88, 46, 20, 20, C.metalD, { rot: 0 }); k.E(88, 46, 15, 15, C.metal, { sh: false });
  k.R(22, 52, 76, 54, C.teal, { r: 5 });
  k.E(60, 52, 38, 10, C.tealD);
  k.E(60, 51, 33, 7.5, '#6b4a33', { sh: false, st: 0 });
  const worm = (pts, w = 4.4) => { k.L(pts, '#e5b574', w, { edge: true }); k.L(pts, '#c98d4a', w, { dash: '0.8 2.6', cap: 'butt' }); };
  worm([[34, 50], [42, 43], [52, 47], [58, 41]]);
  worm([[50, 53], [60, 46], [72, 50], [80, 44]]);
  worm([[62, 42], [70, 34], [80, 37]]);
  worm([[38, 56], [48, 52], [56, 57]]);
  worm([[68, 55], [78, 52], [86, 56]]);
  // the mark: one big wriggly worm across a white band
  const g = k.pat('gingham', C.W, C.teal, 6);
  k.R(22, 68, 76, 28, C.W, { st: C.tealD });
  worm([[30, 86], [40, 76], [52, 86], [64, 76], [76, 86], [86, 78]], 7.4);
  k.dot(87, 77.6, 1.2, C.ink);
  k.R(22, 96, 76, 4, g, { sh: false, st: 0 });
};

DRAW.orange_halves = (k) => {
  k.E(40, 46, 21, 20, C.orange);
  k.dots(28, 36, 22, 20, 8, ['#d87f2c'], 0.7);
  leaf(k, 42, 27, 15, -30, C.moss);
  orangeHalf(k, 76, 48, 22);
  k.P([[14, 62], [106, 62], [99, 108], [21, 108]], C.wood);
  k.L([[17, 77], [103, 77]], C.woodD, 1, { smooth: false }); k.L([[19, 93], [101, 93]], C.woodD, 1, { smooth: false });
  k.R(11, 58, 98, 8, C.woodL, { r: 2 });
  k.R(26, 72, 68, 27, C.W, { tf: 'rotate(2 60 85)' });
  k.T(60, 92, 'oranges', 19, '#b8601c', { rot: 2 });
};

// ───────────────────────── furniture ─────────────────────────
DRAW.rocking_chair = (k) => {
  const P = '#7fa9a3', PD = '#5c8983', PL = '#a3c6bf'; // painted sage-teal
  // far rocker + far legs
  k.L([[26, 101], [50, 107], [84, 105], [112, 93]], PD, 4, { sh: true, edge: true });
  k.P([[40, 60], [46, 60], [46, 104], [41, 104]], PD);
  k.P([[94, 62], [100, 62], [100, 100], [95, 100]], PD);
  // back: posts, slats, top rail
  k.P([[22, 22], [29, 21], [36, 72], [29, 73]], P);
  k.P([[56, 16], [63, 16], [66, 68], [59, 68]], P);
  for (const x of [33, 41.5, 50]) k.P([[x, 24], [x + 4.5, 23], [x + 8, 66], [x + 3.5, 67]], PL);
  k.S([[18, 26, 1], [24, 14], [42, 8], [60, 9], [66, 20, 1], [44, 19], [24, 30, 1]], P);
  // seat + gingham cushion
  k.P([[28, 68], [88, 62], [98, 73], [34, 81]], P);
  const g = k.pat('gingham', C.red, C.W, 7, -6);
  k.S([[33, 66, 1], [60, 61], [86, 60, 1], [94, 70, 1], [64, 75], [37, 77, 1]], g, { st: C.redD });
  // arm + front legs
  k.P([[27, 48], [92, 43], [95, 49], [28, 55]], PL);
  k.P([[86, 49], [92, 49], [93, 66], [87, 66]], P);
  k.P([[31, 78], [38, 78], [37, 106], [31, 106]], P);
  k.P([[88, 72], [95, 71], [96, 102], [90, 102]], P);
  // near rocker
  k.L([[10, 103], [38, 111], [76, 109], [106, 96]], P, 4.6, { sh: true, edge: true });
};

DRAW.porch_swing = (k) => {
  const W1 = '#f1d489', WD = '#d2a955', WK = '#a8823c'; // buttercup paint
  k.R(6, 3, 108, 8, C.woodD, { r: 2 });
  k.raw(`<circle cx="60" cy="3.6" r="3.2" fill="none" stroke="${C.iron}" stroke-width="1.8"/>`);
  for (const x of [18, 102]) {
    k.L([[x, 11], [x, 76]], C.metalD, 2.6, { dash: '3 1.8', cap: 'butt', smooth: false, edge: true });
    k.dot(x, 11, 2.6, C.iron);
  }
  // back rest: dark gap behind the slats so it reads as slats, not a box
  k.R(16, 42, 88, 30, WK, { r: 2 });
  for (let x = 19; x <= 93; x += 12.4) k.R(x, 46, 8.6, 24, W1, { sh: false });
  k.R(13, 38, 94, 9, W1, { r: 3 });
  // seat
  k.P([[8, 76], [112, 76], [108, 90], [12, 90]], W1);
  k.P([[12, 90], [108, 90], [107, 96], [13, 96]], WD, { sh: true });
  const g = k.pat('gingham', C.sky, C.W, 7);
  k.S([[18, 69, 1], [60, 66], [102, 69, 1], [104, 80, 1], [60, 82], [16, 80, 1]], g, { st: C.skyD });
  const d = k.pat('dots', C.red, C.W, 6);
  k.S([[26, 50, 1], [38, 48], [50, 51, 1], [51, 69, 1], [38, 71], [25, 69, 1]], d, { st: C.redD, tf: 'rotate(-7 38 60)' });
  // arms
  k.R(5, 57, 16, 6.5, WD, { r: 2 }); k.R(99, 57, 16, 6.5, WD, { r: 2 });
  k.R(9, 63.5, 6, 14, WD, { sh: false }); k.R(105, 63.5, 6, 14, WD, { sh: false });
};

DRAW.flower_box = (k) => {
  // stems & leaves
  const stems = [[26, 44], [44, 28], [62, 40], [80, 24], [96, 44]];
  for (const [x, y] of stems) k.L([[x + (60 - x) * 0.25, 76], [x + (60 - x) * 0.08, 58], [x, y]], C.mossD, 1.8);
  leaf(k, 30, 70, 16, -150, C.moss); leaf(k, 46, 66, 16, -40, C.leaf); leaf(k, 58, 70, 15, -130, C.moss);
  leaf(k, 72, 64, 16, -50, C.leaf); leaf(k, 86, 68, 15, -140, C.moss); leaf(k, 94, 70, 14, -30, C.leaf);
  // blooms: tulips and daisies
  const tulip = (x, y, c) => k.S([[x - 8, y - 9, 1], [x - 3, y - 3], [x, y - 11, 1], [x + 3, y - 3], [x + 8, y - 9, 1], [x + 7, y + 5], [x, y + 9], [x - 7, y + 5]], c);
  flower(k, 26, 44, 10, C.W, C.sun, 7);
  tulip(44, 26, C.red);
  flower(k, 62, 40, 10, C.pink, C.sun, 6);
  tulip(80, 22, C.sun);
  flower(k, 96, 44, 9.5, C.W, C.sun, 7);
  // box
  k.E(60, 73, 44, 5, '#5b3d2a', { st: 0 });
  k.P([[10, 73], [110, 73], [104, 107], [16, 107]], C.sky);
  k.L([[14, 90], [106, 90]], C.skyD, 0.9, { smooth: false });
  k.R(7, 69, 106, 8, '#b9d6e8', { r: 2 });
  // scalloped trim + heart
  for (let x = 22; x <= 98; x += 12.6) k.E(x, 80.5, 5.6, 4.6, C.W, { sh: false, sw: 0.5 });
  k.S([[60, 104, 1], [51, 95], [55, 90], [60, 94, 1], [65, 90], [69, 95]], C.red, { sw: 0.5 });
};

DRAW.bird_bath = (k) => {
  k.R(32, 100, 56, 9, C.stoneD, { r: 3 });
  k.S([[49, 58, 1], [71, 58, 1], [68, 78], [75, 101, 1], [45, 101, 1], [52, 78]], C.stone);
  k.R(46, 72, 28, 6, C.stoneD, { r: 3, sh: false });
  k.S([[10, 42, 1], [110, 42, 1], [96, 58], [60, 65], [24, 58]], C.stone);
  k.dots(24, 48, 72, 10, 16, [C.stoneD, '#e2dfd4'], 1.1);
  k.E(60, 41, 52, 10, '#deDAcd'.toLowerCase());
  k.E(60, 41, 44, 7, C.sky, { sh: false, st: C.skyD });
  k.L([[36, 41], [52, 39.5]], C.W, 1.2, { o: 0.9 }); k.L([[62, 43.5], [84, 42]], C.W, 1.2, { o: 0.9 });
  k.L([[48, 44.5], [56, 44]], C.W, 1, { o: 0.8 });
  // splash drops
  for (const [x, y] of [[80, 24], [88, 30], [72, 28]]) k.S([[x, y - 4, 1], [x + 2.6, y + 1], [x, y + 3.4], [x - 2.6, y + 1]], C.sky, { sw: 0.5 });
  // moss
  k.E(40, 103, 9, 3.4, C.moss, { sh: false, sw: 0.5 }); k.E(79, 105, 7, 3, C.leaf, { sh: false, sw: 0.5 });
};

DRAW.lantern = (k) => {
  const pane = () => `<rect x="43.5" y="36" width="33" height="48" fill="#ffe9a6"/><circle cx="60" cy="62" r="15" fill="#fff8d8" opacity=".9"/>`
    + `<rect x="54.5" y="69" width="11" height="15" fill="#fbf6ea"/>`
    + `<path d="M60 49C66 58 66.5 64 60 69.5C53.5 64 54 58 60 49Z" fill="#f59a3a"/><path d="M60 57C63 62 63 65 60 68C57 65 57 62 60 57Z" fill="#ffe27a"/>`;
  k.L([[45, 24], [46, 8], [60, 3], [74, 8], [75, 24]], C.iron, 2.6, { sh: true });
  k.R(39, 32, 42, 56, C.iron, { r: 2 });
  k.R(43.5, 36, 33, 48, '#fbe6a6', { sh: false, st: 0 });
  k.dot(60, 64, 13, '#fff6cf', { o: 0.8 });
  k.R(54.5, 68, 11, 16, C.W, { sh: false, sw: 0.5 });
  k.S([[60, 50, 1], [65.5, 61], [60, 68.5], [54.5, 61]], C.orange, { sh: false, sw: 0.5 });
  k.S([[60, 57, 1], [62.6, 63], [60, 67], [57.4, 63]], C.sun, { sh: false, st: 0 });
  k.L([[60, 33], [60, 87]], C.iron, 2.2, { smooth: false });
  k.L([[40, 60], [80, 60]], C.iron, 1.6, { smooth: false });
  k.S([[34, 33, 1], [44, 21], [60, 16], [76, 21], [86, 33, 1]], C.iron);
  k.R(33, 86, 54, 8, C.iron, { r: 3 });
  k.R(38, 94, 6, 6, C.iron, { sh: false }); k.R(76, 94, 6, 6, C.iron, { sh: false });
  k.dot(60, 18, 2.2, C.sun);
  if (k.lit) {
    // lamplight: a pool on the boards and a paper halo behind, then the bright panes on top
    const g1 = `${k.uid}h`, g2 = `${k.uid}f`;
    k.def(`<radialGradient id="${g1}"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".62"/><stop offset=".45" stop-color="#ffd27a" stop-opacity=".3"/><stop offset="1" stop-color="#ffc56e" stop-opacity="0"/></radialGradient>`
      + `<radialGradient id="${g2}"><stop offset="0" stop-color="#ffe39a" stop-opacity=".6"/><stop offset=".6" stop-color="#ffcf7a" stop-opacity=".26"/><stop offset="1" stop-color="#ffc56e" stop-opacity="0"/></radialGradient>`);
    k.light(`<ellipse cx="60" cy="103" rx="150" ry="34" fill="url(#${g2})"/><ellipse cx="60" cy="102" rx="74" ry="15" fill="#ffe9a8" opacity=".2"/><circle cx="60" cy="60" r="96" fill="url(#${g1})"/>`, 'under');
    k.light(pane() + `<path d="M60 36V84M43.5 60H76.5" stroke="#2a2d38" stroke-width="2" fill="none"/><circle cx="60" cy="60" r="34" fill="url(#${g1})" opacity=".55"/>`);
  }
};

DRAW.wind_chime = (k) => {
  k.hang(60, 16);
  const tubes = [[35, 46, C.metal], [47, 62, '#d9a066'], [73, 54, C.metal], [85, 40, '#d9a066']];
  for (const [x, len] of tubes) k.L([[x, 22], [x, 32]], C.kraftD, 1, { smooth: false });
  k.L([[60, 22], [60, 92]], C.kraftD, 1, { smooth: false });
  for (const [x, len, c] of tubes) {
    k.R(x - 4, 31, 8, len, c, { r: 2 });
    k.L([[x - 1.6, 35], [x - 1.6, 27 + len]], '#ffffff', 1.4, { o: 0.5, smooth: false });
  }
  k.E(60, 20, 31, 6.5, C.wood);
  k.L([[38, 19], [82, 19]], C.woodL, 1, { o: 0.8 });
  k.E(60, 60, 7.5, 7.5, C.woodL);
  const d = k.pat('dots', C.teal, C.W, 6);
  k.S([[60, 88, 1], [72, 101], [60, 115, 1], [48, 101]], d, { st: C.tealD });
};

DRAW.rain_barrel = (k) => {
  k.L([[10, 0], [10, 10], [30, 20]], C.metalD, 7, { sh: true, edge: true });
  k.S([[24, 26, 1], [96, 26, 1], [104, 64], [96, 106, 1], [24, 106, 1], [16, 64]], C.wood);
  for (const [x, b] of [[38, -5], [52, -2], [68, 2], [82, 5]]) k.L([[x, 30], [x + b, 66], [x, 104]], C.woodD, 0.9, { o: 0.7 });
  k.S([[18, 44, 1], [60, 48], [102, 44, 1], [103, 52, 1], [60, 56], [17, 52, 1]], C.iron);
  k.S([[17.5, 82, 1], [60, 86], [102.5, 82, 1], [101, 90, 1], [60, 94], [19, 90, 1]], C.iron);
  k.dot(30, 49.5, 1.3, C.metal); k.dot(90, 49.5, 1.3, C.metal); k.dot(30, 87.5, 1.3, C.metal); k.dot(90, 87.5, 1.3, C.metal);
  k.E(60, 26, 37, 9, C.woodD);
  k.E(60, 26, 31, 6.4, C.skyD, { sh: false, st: 0 });
  k.L([[42, 25], [56, 24]], C.W, 1.2, { o: 0.85 }); k.L([[62, 28], [78, 27]], C.W, 1.2, { o: 0.85 });
  // brass tap
  k.R(55, 68, 10, 6, C.gold, { r: 2 }); k.R(58, 73, 5, 7, C.gold, { sh: false });
  k.L([[56, 66], [64, 66]], C.red, 2.4);
  k.S([[60.5, 83, 1], [63, 88], [60.5, 91], [58, 88]], C.sky, { sw: 0.5 });
};

DRAW.potted_fern = (k) => {
  const frond = (ang, len, bend, col) => {
    const a = ang * Math.PI / 180, n = 19, L = [], Rr = [], mid = [];
    let x = 60, y = 66;
    for (let i = 0; i <= n; i++) {
      const t = i / n, aa = a + bend * t * t;
      if (i) { x += Math.cos(aa) * len / n; y += Math.sin(aa) * len / n; }
      const nx = -Math.sin(aa), ny = Math.cos(aa);
      const w = (i % 2 ? 8 : 3) * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12)) + 0.5;
      L.push([x + nx * w + Math.cos(aa) * (i % 2 ? 2.5 : 0), y + ny * w + Math.sin(aa) * (i % 2 ? 2.5 : 0), 1]);
      Rr.unshift([x - nx * w + Math.cos(aa) * (i % 2 ? 2.5 : 0), y - ny * w + Math.sin(aa) * (i % 2 ? 2.5 : 0), 1]);
      if (i % 3 === 0 || i === n) mid.push([x, y]);
    }
    k.S([...L, ...Rr], col, { sw: 0.5 });
    k.L(mid, C.mossD, 0.8, { o: 0.6 });
  };
  frond(-158, 58, -1.25, C.mossD); frond(-22, 58, 1.25, C.mossD);
  frond(-132, 62, -0.95, C.moss); frond(-48, 62, 0.95, C.moss);
  frond(-108, 60, -0.6, C.leaf); frond(-72, 60, 0.6, C.leaf);
  frond(-90, 52, 0.12, C.moss);
  k.P([[36, 72], [84, 72], [78, 108], [42, 108]], C.terra);
  const d = k.pat('dots', C.W, C.terra, 6);
  k.P([[37.5, 82], [82.5, 82], [81, 92], [39, 92]], d, { sh: false, st: C.redD });
  k.R(31, 63, 58, 11, C.terraL, { r: 3 });
};

DRAW.trellis = (k) => {
  const W1 = '#8fb7a4', WD = '#5f8f7c'; // garden-green painted lattice
  for (const x of [34, 60, 86]) k.R(x - 2.6, 26, 5.2, 84, WD, { sh: x === 34 ? undefined : false });
  for (const y of [40, 62, 84, 104]) k.R(18, y - 2.6, 84, 5.2, W1, { sh: false });
  k.L([[21, 58], [60, 26]], WD, 3.4, { smooth: false, edge: true }); k.L([[99, 58], [60, 26]], WD, 3.4, { smooth: false, edge: true });
  k.R(15, 22, 7, 91, W1); k.R(98, 22, 7, 91, W1);
  k.S([[12, 29, 1], [29, 12], [60, 4], [91, 12], [108, 29, 1], [100, 32, 1], [88, 20], [60, 13], [32, 20], [20, 32, 1]], W1);
  // one bold climbing rose
  k.L([[26, 112], [30, 92], [48, 84], [44, 66], [62, 56], [58, 40], [80, 32], [88, 18]], C.mossD, 2.8, { sh: true });
  k.L([[48, 84], [70, 88], [84, 76]], C.mossD, 2.2);
  for (const [x, y, a] of [[30, 94, 200], [42, 86, -60], [45, 68, 190], [57, 60, -50], [59, 42, 180], [72, 36, -70], [68, 88, 60], [30, 104, -20]]) leaf(k, x, y, 13, a, a % 3 ? C.mossD : C.moss);
  flower(k, 48, 76, 9.5, C.red, C.sun, 6); flower(k, 68, 47, 9.5, C.pink, C.sun, 6); flower(k, 88, 76, 8.5, C.W, C.sun, 6); flower(k, 84, 24, 8.5, C.red, C.sun, 6); flower(k, 33, 50, 7, C.W, C.sun, 6);
};

DRAW.welcome_mat = (k) => {
  // fringe
  for (let i = 0; i < 9; i++) {
    const y = 56 + i * 5.2, xl = 16 - (y - 52) * 0.29, xr = 104 + (y - 52) * 0.29;
    k.L([[xl, y], [xl - 6, y + 1.5]], C.kraft, 1.6, { smooth: false }); k.L([[xr, y], [xr + 6, y + 1.5]], C.kraft, 1.6, { smooth: false });
  }
  k.P([[18, 52], [102, 52], [115, 100], [5, 100]], '#b98a5e');
  const s = k.pat('stripes', C.red, C.W, 6, 45);
  k.P([[22, 56], [98, 56], [109, 96], [11, 96]], s, { sh: false, st: C.redD });
  k.P([[27, 61], [93, 61], [101.5, 91], [18.5, 91]], '#d6b183', { sh: false, st: C.kraftD });
  k.T(60, 84, 'hello', 26, C.ink, { ls: 1 });
  // little bird tracks wandering across
  const track = (x, y, r) => k.raw(`<g transform="translate(${x} ${y}) rotate(${r})" stroke="${C.redD}" stroke-width="1" stroke-linecap="round"><path d="M0 0V-4.6M0 -1.4L-2.4 -4M0 -1.4L2.4 -4M0 0L0 2"/></g>`);
  track(30, 70, 20); track(36, 80, 35); track(85, 68, -25); track(91, 78, -10);
  k.dots(20, 97, 80, 2, 10, [C.kraftD], 0.5);
};

// ───────────────────────── toys ─────────────────────────
DRAW.mirror_bell = (k) => {
  k.hang(60, 14);
  k.L([[42, 58], [36, 74]], C.kraftD, 1.3, { smooth: false }); k.L([[78, 58], [84, 74]], C.kraftD, 1.3, { smooth: false });
  const g = k.pat('stripes', C.sun, C.W, 6, 45);
  k.E(60, 40, 27, 27, g, { st: C.gold });
  k.E(60, 40, 20, 20, '#cfe6ee', { sh: false, st: C.skyD });
  k.L([[49, 36], [58, 27]], '#ffffff', 2.6, { o: 0.9 }); k.L([[55, 41], [60, 36]], '#ffffff', 1.6, { o: 0.9 });
  tinyBird(k, 64, 47, 0.9, '#9fc3d6');
  k.L([[20, 76], [100, 76]], C.wood, 4.4, { sh: true, edge: true });
  k.dot(20, 76, 3.6, C.red, { st: C.redD }); k.dot(100, 76, 3.6, C.red, { st: C.redD });
  k.L([[60, 78], [60, 88]], C.kraftD, 1.3, { smooth: false });
  k.S([[47, 106, 1], [50, 93], [60, 86], [70, 93], [73, 106, 1]], C.gold);
  k.L([[53, 97], [56, 91]], C.W, 1.4, { o: 0.7 });
  k.dot(60, 108.5, 3.2, C.woodD);
};

DRAW.rope_perch = (k) => {
  // hangs from one ring: a little dowel carries both ends of the rope
  k.hang(60, 10);
  const pts = [[20, 14], [21, 44], [36, 74], [60, 84], [84, 74], [99, 44], [100, 14]];
  k.L(pts, '#ecdcb4', 8.5, { sh: true, edge: true });
  k.L(pts, C.kraftD, 8.5, { dash: '1.2 4.2', cap: 'butt', o: 0.75 });
  k.R(10, 9.5, 100, 6.5, C.wood, { r: 3 });
  k.E(20.5, 24, 7, 6, C.red); k.E(99.5, 24, 7, 6, C.teal);
  k.E(21, 36, 6.5, 5.5, C.sun); k.E(99, 36, 6.5, 5.5, C.sun);
  k.E(60, 88, 7, 6, C.red);
  for (const dx of [-5, -1.6, 1.6, 5]) k.L([[60 + dx * 0.5, 93], [60 + dx, 110 + k.J(2)]], '#ecdcb4', 2.2, { smooth: false, edge: true });
};

DRAW.pinecone_puzzle = (k) => {
  k.hang(60, 20);
  k.L([[16, 82], [104, 82]], C.wood, 3.8, { sh: true, edge: true });
  k.S([[60, 18, 1], [80, 30], [88, 54], [80, 82], [60, 104], [40, 82], [32, 54], [40, 30]], '#6e4b33');
  const rows = [[28, 2], [38, 3], [49, 4], [60, 5], [71, 4], [81, 3], [91, 2]];
  rows.forEach(([y, n], ri) => {
    const w = n * 11.5;
    for (let i = 0; i < n; i++) {
      const x = 60 - w / 2 + 5.75 + i * 11.5;
      k.S([[x - 6.4, y - 3, 1], [x, y - 5], [x + 6.4, y - 3, 1], [x + 4, y + 5], [x, y + 7.5], [x - 4, y + 5]], (i + ri) % 2 ? '#a8794f' : '#bb8b5c', { sw: 0.6, sy: 1.6 });
    }
  });
  // seeds and a dab of peanut butter tucked in
  for (const [x, y] of [[49, 43.5], [66, 54.5], [43, 66], [71, 76.5], [60, 33], [55, 87]]) k.E(x, y, 3.3, 2.3, C.sun, { sh: false, sw: 0.5, rot: 20 });
  k.dot(16, 82, 3, C.woodD); k.dot(104, 82, 3, C.woodD);
  k.S([[60, 18, 1], [52, 13], [56, 22]], C.moss, { sw: 0.5 }); k.S([[60, 18, 1], [69, 14], [64, 23]], C.moss, { sw: 0.5 });
};

DRAW.mini_swing = (k) => {
  k.hang(60, 10);
  const a = [[60, 11], [22, 86]], b = [[60, 11], [98, 86]];
  k.L(a, C.kraftD, 1.6, { smooth: false }); k.L(b, C.kraftD, 1.6, { smooth: false });
  const cols = [C.red, C.sun, C.teal, C.pink, C.sky];
  for (let i = 1; i <= 5; i++) {
    const t = i / 6.4 + 0.08;
    k.E(60 - 38 * t, 11 + 75 * t, 5.2, 5.2, cols[i - 1]);
    k.E(60 + 38 * t, 11 + 75 * t, 5.2, 5.2, cols[(i + 1) % 5]);
  }
  k.R(12, 83, 96, 8.5, C.woodL, { r: 4 });
  k.L([[24, 87], [50, 87.5]], C.woodD, 0.7, { o: 0.5 }); k.L([[64, 88], [92, 87]], C.woodD, 0.7, { o: 0.5 });
  k.L([[60, 92], [60, 98]], C.kraftD, 1.2, { smooth: false });
  k.S([[52, 110, 1], [54, 101], [60, 97], [66, 101], [68, 110, 1]], C.gold);
  k.dot(60, 112, 2.4, C.woodD);
};

DRAW.pinwheel = (k, opt = {}) => {
  const st = k.pat('stripes', C.W, C.red, 7, 0);
  k.P([[57, 50], [63, 50], [65, 114], [59, 114]], st, { st: C.redD, tf: 'rotate(3 60 80)' });
  const d = k.pat('dots', C.sky, C.W, 6);
  const fills = [C.red, C.sun, d, C.teal];
  const blades = () => {
    for (let i = 0; i < 4; i++) {
      k.G(`rotate(${i * 90 + 8} 60 44)`, () => {
        k.S([[60, 44, 1], [60, 6, 1], [86, 22, 1]], shade(i === 2 ? C.sky : fills[i], -0.18), { sx: 0, sy: 0.1, sh: false });
        k.S([[60, 44, 1], [61, 22], [60, 6, 1], [76, 12], [86, 20, 1], [72, 30]], fills[i], { st: i === 2 ? C.skyD : undefined });
      });
    }
    k.E(60, 44, 5.5, 5.5, C.W);
    k.dot(60, 44, 2, C.iron);
  };
  // a fixed-up pinwheel has a slightly bigger head (its brass pin, painted edges and streamers are in TIER.pinwheel)
  if (opt.tier) k.G(`translate(60 44) scale(${PINWHEEL_SCALE[opt.tier]}) translate(-60 -44)`, blades); else blades();
};

DRAW.dust_bath = (k) => {
  // a shallow clay dish heaped with fine sand, a hand-lettered tag tied on its front, a feather where a bird rolled,
  // and two soft puffs of dust rising off the ends of the heap. Nothing stands up out of the sand: a bather sits anywhere along
  // the dish (two seats), so a stake there would run up into its belly or peek out behind its back. Nothing floats free
  // over the dish either: on the porch the die-cut rim turns a loose grain into a white square, and a bird flutters there.
  k.S([[8, 78, 1], [112, 78, 1], [100, 100], [60, 107], [20, 100]], C.terra);
  k.stitch([[24, 93], [44, 99], [60, 100.5], [76, 99], [96, 93]], C.terraL, 1);
  // the dust puffs: two low, flat, soft clouds of fine sand rising off the ends of the heap, half behind the rim
  const puff = (x, y, s) => `<path d="M${x - 9 * s} ${y + 3 * s}c${-3 * s} 0 ${-4 * s} ${-4 * s} ${-0.5 * s} ${-5 * s}c${0.5 * s} ${-4 * s} ${6 * s} ${-5 * s} ${8 * s} ${-2 * s}c${2 * s} ${-4 * s} ${9 * s} ${-3 * s} ${8.5 * s} ${1 * s}c${4 * s} ${-0.5 * s} ${5 * s} ${5 * s} ${1 * s} ${6 * s}Z" fill="#eedfbd" stroke="#cdb47e" stroke-width=".7" stroke-linejoin="round" opacity=".9"/>`;
  k.raw(puff(25, 68, 1.05) + puff(96, 67, 0.95));
  k.E(60, 77, 54, 10, C.terraL);
  k.E(60, 76.5, 46, 7, C.sand, { sh: false, st: '#c9ad6d' });
  k.S([[26, 76, 1], [42, 64], [60, 60], [80, 65], [94, 76, 1], [60, 80]], C.sand, { st: '#c9ad6d', sh: false });
  k.dots(34, 64, 52, 12, 22, ['#c9ad6d', C.W, '#b39558'], 0.9);
  // the hand-lettered tag, tied on the front of the dish below the sand
  k.L([[45, 84], [40, 80.5]], C.kraftD, 1.1); k.L([[75, 83], [80, 80]], C.kraftD, 1.1);
  k.R(43, 83, 34, 13, C.kraft, { r: 2, tf: 'rotate(-4 60 89.5)' });
  k.T(60, 93.6, 'dust', 11, C.ink, { rot: -4 });
  // a dropped feather, lying on the flat sand at the left end, clear of where a bather's bill comes down
  k.S([[17, 77, 1], [26, 72], [39, 70], [30, 75.5]], C.W, { st: C.stoneD, sw: 0.6, sh: false, tf: 'rotate(-6 28 74)' });
  k.L([[15, 78], [37, 71]], C.stoneD, 0.8, { smooth: false });
};

DRAW.nest_box = (k) => {
  k.R(54, 96, 12, 18, C.woodD);
  k.P([[32, 48], [60, 24], [88, 48], [86, 102], [34, 102]], C.sky);
  k.L([[35, 66], [85, 66]], C.skyD, 0.8, { smooth: false, o: 0.7 }); k.L([[35, 84], [85, 84]], C.skyD, 0.8, { smooth: false, o: 0.7 });
  const st = k.pat('stripes', C.red, '#d86f55', 7, 0);
  k.P([[60, 10], [108, 46], [100, 55], [60, 25], [20, 55], [12, 46]], st, { st: C.redD });
  k.E(60, 62, 12.5, 12.5, C.W, { sh: false, st: C.skyD });
  k.E(60, 62, 9.4, 9.4, C.black, { sh: false, st: 0 });
  k.L([[60, 84], [60, 84.2]], C.woodL, 6, { sh: true, edge: true });
  k.stitch([[38, 97], [82, 97]], C.W);
  k.S([[76, 92, 1], [71.5, 87], [73.5, 84], [76, 86.5, 1], [78.5, 84], [80.5, 87]], C.W, { sh: false, sw: 0.5 });
  // a wisp of nesting straw poking out
  k.L([[56, 68], [48, 74], [45, 72]], C.sun, 1.1); k.L([[58, 70], [53, 77]], C.sun, 1.1);
};

DRAW.wool_ball = (k) => {
  // a fat ball of pink yarn on a cord, wound two ways, with a loose end for a beak to tug
  k.hang(60, 30);
  const cx = 60, cy = 64, r = 33;
  k.E(cx, cy, r, r, C.pink, { st: C.pinkD, sw: 1.2 });
  k.E(cx - 9, cy - 10, r * 0.55, r * 0.5, '#f4c2ba', { sh: false, st: 0 });
  // wound strands: two crossing families of bowed chords, kept inside the ball
  const chords = (rot, offs, bow, col, w) => {
    const a = rot * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
    for (const d of offs) {
      const half = Math.sqrt(Math.max(0, r * r - d * d)) * 0.93;
      const p = (t) => [cx + nx * d + ux * half * t + nx * bow * (1 - t * t), cy + ny * d + uy * half * t + ny * bow * (1 - t * t)];
      k.L([p(-1), p(-0.5), p(0), p(0.5), p(1)], col, w);
    }
  };
  chords(-38, [-22, -11, 0, 11, 22], 5, C.pinkD, 1.7);
  chords(52, [-18, -6, 6, 18], -4, '#f7d3cc', 1.6);
  chords(52, [-12, 0, 12], -4, C.pinkD, 1.1);
  // the loose end trailing down, with a little curl
  k.L([[cx + 22, cy + 24], [cx + 30, cy + 38], [cx + 20, cy + 46], [cx + 26, cy + 54]], C.pink, 3.2, { edge: true, sh: true });
  k.L([[cx + 26, cy + 54], [cx + 31, cy + 52], [cx + 30, cy + 47]], C.pink, 2.6, { edge: true });
};

// ───────────────────────── the owl box ─────────────────────────
// A deep cedar box on a short post, a round door high on the front, a slanted shed roof, a bed of wood shavings.
// itemSVG('owl_box', { occupant: '<owl id>', pose: 'sleep' | 'perch', variant }) puts that owl's face in the door
// (eyes shut, dozing by day; or awake, looking out). The door: OWL_BOX_DOOR, as fractions of the box.
const DOOR = { x: 55, y: 55, r: 13 };
export const OWL_BOX_DOOR = { x: DOOR.x / VB, y: DOOR.y / VB, r: DOOR.r / VB };
DRAW.owl_box = (k, opt = {}) => {
  const cedar = '#b9764a', cedarD = '#8e5434', cedarL = '#d39a6c', side = '#97593a';
  // the post, its foot block on the boards
  k.R(53.5, 92, 13, 20, cedarD);
  k.L([[57, 95], [57.6, 110]], shade(cedarD, -0.25), 0.7, { o: 0.6 });
  k.R(48, 108.5, 24, 5.4, side, { r: 1.2 });
  // the box: the front, the shaded right side going back
  k.P([[86, 31.5], [96, 25], [96, 89], [86, 96.5]], side);
  k.P([[26, 39], [86, 30.5], [86, 96.5], [26, 96.5]], cedar);
  // cedar boards and grain on the front
  k.L([[45.5, 37], [45.5, 96]], cedarD, 0.8, { smooth: false, o: 0.75 });
  k.L([[66, 34], [66, 96]], cedarD, 0.8, { smooth: false, o: 0.75 });
  for (const [x, y, w] of [[30, 76, 10], [70, 82, 11], [33, 88, 8], [72, 46, 9], [49, 86, 11]]) k.L([[x, y], [x + w * 0.5, y - 1.4], [x + w, y]], cedarD, 0.6, { o: 0.55 });
  k.L([[89, 36], [89.4, 88]], shade(side, -0.25), 0.7, { o: 0.6 }); k.L([[92.6, 33], [93, 86]], shade(side, -0.25), 0.7, { o: 0.6 });
  // a hinge and a hook on the side (the clean-out door), a stitched seam round the front
  k.R(87.5, 44, 3.4, 7, C.iron, { sh: false, r: 0.8 }); k.R(87.5, 74, 3.4, 7, C.iron, { sh: false, r: 0.8 });
  k.stitch([[29, 93], [83, 93]], C.cream, 0.8);
  // a painted crescent moon and a star on the front, low down
  k.S([[39, 74, 1], [35.6, 78.6], [36.8, 84], [41.6, 86, 1], [38.4, 82.6], [38, 77.8]], C.cream, { sh: false, sw: 0.5 });
  k.S([[76, 76, 1], [77.2, 79], [80.4, 79.2, 1], [77.9, 81.1], [78.8, 84.2, 1], [76, 82.4], [73.2, 84.2, 1], [74.1, 81.1], [71.6, 79.2, 1], [74.8, 79]], C.sun, { sh: false, sw: 0.5 });
  // the door: dark inside, the shavings or an owl's face, a worn pale rim and the box's thickness at the top
  const { x, y, r } = DOOR;
  k.E(x, y, r + 1.6, r + 1.6, cedarL, { sh: false, st: cedarD });
  k.raw(`<circle cx="${x}" cy="${y}" r="${r}" fill="#2a1a12"/>`);
  const owl = opt.occupant && { pose: opt.pose === 'perch' ? 'perch' : 'sleep', variant: opt.variant, r, cx: x, cy: y, px: opt.px ?? 24 };
  if (owl) k.raw(owlDoorwaySVG(opt.occupant, owl));
  else { // a bed of pale shavings curling up at the sill
    const sy = y + r * 0.42;
    k.raw(`<path d="M${x - r} ${sy}L${x - r * 0.7} ${sy - 1.2}L${x - r * 0.45} ${sy - 0.2}L${x - r * 0.2} ${sy - 1.8}L${x + r * 0.1} ${sy - 0.6}L${x + r * 0.38} ${sy - 1.5}L${x + r * 0.7} ${sy - 0.3}L${x + r} ${sy}A${r} ${r} 0 0 1 ${x - r} ${sy}Z" fill="#d9b680"/>`);
    for (const [dx, dy, s2] of [[-8, 2.4, 1], [-2.4, 3.6, -1], [3.4, 1.8, 1], [7.6, 4, -1], [0.6, 7, 1]]) k.L([[x + dx, sy + dy], [x + dx + 1.4 * s2, sy + dy - 1.3], [x + dx + 2.6 * s2, sy + dy - 0.2]], '#f3dcae', 0.9, { o: 0.9 });
  }
  k.raw(`<path d="M${x - r} ${y}A${r} ${r} 0 0 1 ${x + r} ${y}A${r} ${r * 0.72} 0 0 0 ${x - r} ${y}Z" fill="#1a100b" opacity=".45"/>`); // the top of the hole in shadow
  k.raw(`<circle cx="${x}" cy="${y}" r="${r + 0.2}" fill="none" stroke="${cedarD}" stroke-width="1"/>`);
  // at dusk and night (the owl hour) the owl's eyes are laid over unstained: awake they shine out of the dark door,
  // asleep the shut eyes stay crisp
  if (owl && k.lit) k.light(owlDoorwaySVG(opt.occupant, { ...owl, layer: 'eyes' }));
  // the slanted roof: a cedar slab overhanging the front and the door side
  k.P([[17, 36.5], [91, 23.5], [104, 15.5], [31, 27.5]], '#a7643e');
  k.P([[17, 36.5], [91, 23.5], [91, 29], [17, 42]], cedarD);
  k.P([[91, 23.5], [104, 15.5], [104, 21], [91, 29]], shade(cedarD, -0.2));
  k.L([[24, 33.5], [96, 20.5]], cedarL, 0.8, { smooth: false, o: 0.7 });
};

// ───────────────────────── camera gear ─────────────────────────
DRAW.phone_cam = (k) => {
  k.G('rotate(-7 60 60)', () => {
    k.R(33, 8, 54, 104, '#3d4450', { r: 9 });
    k.R(37, 13, 46, 94, C.sky, { r: 5, sh: false, st: 0 });
    k.S([[37, 78, 1], [50, 72], [66, 76], [83, 70, 1], [83, 102, 1], [78, 107, 1], [42, 107, 1], [37, 102, 1]], C.leaf, { sh: false, st: 0 });
    k.dot(72, 30, 7, C.sun, { o: 0.95 });
    k.L([[42, 72], [80, 66]], C.woodD, 2.6, { smooth: false });
    tinyBird(k, 58, 58, 1.7, C.red);
    k.L([[56, 64], [56, 70]], C.ink, 1, { smooth: false }); k.L([[60, 64], [60, 69.5]], C.ink, 1, { smooth: false });
    // viewfinder corners + record dot + shutter
    k.raw(`<path d="M42 26V20H48M78 20H72M42 48V54H48" fill="none" stroke="#fff" stroke-width="1.2" opacity=".9"/>`);
    k.dot(60, 96, 6.5, C.W, { st: '#3d4450', sw: 1 }); k.dot(60, 96, 4.2, C.red);
    k.R(53, 10.2, 14, 3.4, '#22262d', { r: 1.7, sh: false, st: 0 });
  });
};

DRAW.point_shoot = (k) => {
  k.L([[20, 44], [6, 60], [10, 86], [22, 96]], C.kraftD, 2.6, { sh: true, edge: true });
  k.R(74, 30, 18, 10, C.red, { r: 2 });
  k.R(30, 32, 22, 9, C.metalD, { r: 2 });
  k.R(14, 38, 94, 60, C.teal, { r: 8 });
  k.R(14, 38, 94, 13, C.metal, { r: 5, sh: false });
  const d = k.pat('dots', C.tealD, C.teal, 4);
  k.R(15, 84, 92, 13, d, { r: 5, sh: false, st: 0 });
  k.R(22, 54, 18, 10, C.W, { r: 2, sh: false }); k.L([[25, 59], [37, 59]], C.sun, 2.4, { smooth: false });
  k.E(64, 70, 25, 25, C.metal);
  k.E(64, 70, 20, 20, '#3d4450', { sh: false });
  k.E(64, 70, 13, 13, '#27405a', { sh: false, st: '#1c2530' });
  k.dot(59, 65, 4, '#ffffff', { o: 0.75 }); k.dot(68, 75, 1.8, '#ffffff', { o: 0.5 });
  k.dot(98, 58, 3, C.red, { st: C.redD });
};

DRAW.zoom_lens = (k) => {
  // flat side elevation, cut from five papers
  k.G('translate(57 61) scale(.86) rotate(-14) translate(-60 -62)', () => {
    k.R(50, 78, 18, 14, '#3d4450', { r: 2 });                 // tripod foot
    k.R(4, 46, 9, 32, C.metal, { r: 2 });                     // mount
    k.R(11, 41, 24, 42, '#3d4450', { r: 2 });
    k.stitch([[15, 49], [31, 49]], C.sun, 1);
    k.R(33, 37, 44, 50, '#efe8d6', { r: 2 });
    const s = k.pat('stripes', '#3d4450', '#5a6370', 4, 0);
    k.R(41, 35, 20, 54, s, { r: 2, st: '#22262d' });           // ribbed grip ring
    k.R(66, 37, 4.4, 50, C.red, { sh: false, st: 0 });
    k.P([[77, 35], [116, 24], [116, 100], [77, 89]], '#3d4450'); // hood
    k.P([[84, 37], [108, 30], [108, 94], [84, 87]], '#565f6c', { sh: false, st: 0 });
    const gp = k.pat('dots', '#27405a', '#6f9cbd', 5);
    k.R(108, 30, 6.5, 64, gp, { sh: false, st: '#1c2530' });
  });
};

DRAW.tripod = (k) => {
  const D = '#4a4f55', DD = '#33373c';
  k.P([[57, 46], [63, 46], [62.5, 106], [57.5, 106]], DD);
  k.L([[62, 20], [94, 36]], D, 2.6, { sh: true, smooth: false }); k.dot(95, 36.5, 3.6, C.red, { st: C.redD });
  k.R(56.5, 20, 7, 28, C.metal);
  k.P([[54, 46], [61, 50], [22, 110], [14, 108]], D);
  k.P([[66, 46], [59, 50], [98, 110], [106, 108]], D);
  for (const s of [-1, 1]) {
    k.P([[60 + s * 16, 68], [60 + s * 23, 66], [60 + s * 26.5, 72], [60 + s * 19, 74.5]], C.sun, { sh: false });
    k.P([[60 + s * 30, 89], [60 + s * 37, 87], [60 + s * 40.5, 93], [60 + s * 33, 95.5]], C.sun, { sh: false });
    k.E(60 + s * 42, 110, 6, 3.4, DD);
  }
  k.E(60, 108, 4.4, 3, DD);
  k.E(60, 47, 10, 6.5, DD);
  k.R(44, 10, 32, 11, D, { r: 3 });
  k.R(48, 6, 24, 5, C.metal, { r: 2 });
  k.dot(60, 15.5, 2.2, C.sun);
};

DRAW.trail_cam = (k) => k.G('translate(60 61) scale(.82) translate(-60 -60)', () => {
  // strapped to a rough tree trunk with a leafy branch: a mossy case, one big lens, a flash window
  k.S([[22, 2, 1], [40, -2], [62, 3], [82, -1], [98, 2, 1], [96, 40], [102, 84], [108, 120, 1], [12, 120, 1], [20, 80], [18, 36]], '#9a7655', { st: '#6e4f37' });
  for (const [x, y, l] of [[30, 6, 18], [88, 10, 14], [26, 92, 16], [92, 96, 14], [60, 104, 12], [58, 2, 10]]) k.L([[x, y], [x + 1.5, y + l], [x - 0.5, y + l * 1.6]], '#6e4f37', 1.1, { o: 0.75 });
  k.L([[94, 30], [108, 18], [118, 8]], '#8a6747', 4.4, { sh: true, edge: true });
  leaf(k, 106, 18, 14, -150, C.leaf); leaf(k, 112, 12, 13, -60, C.moss); leaf(k, 116, 8, 11, -110, C.leaf);
  // strap: only its ends show, wrapping round the trunk
  k.R(17, 55, 14, 8, '#3d4450', { r: 1 }); k.R(89, 55, 15, 8, '#3d4450', { r: 1 });
  k.R(30, 32, 60, 56, C.moss, { r: 8 });
  for (const [x, y, rx, ry, c] of [[40, 40, 8, 4.4, C.mossD], [80, 82, 9, 4.4, C.mossD], [38, 80, 7, 5, '#8aa56f']]) k.E(x, y, rx, ry, c, { sh: false, st: 0 });
  // the lens, off to the left
  k.E(51, 60, 15, 15, '#2d3138');
  k.E(51, 60, 10.5, 10.5, '#27405a', { sh: false, st: '#1c2530' });
  k.E(51, 60, 4.6, 4.6, '#3a5a7a', { sh: false, st: 0 });
  k.dot(47.5, 56, 2.8, '#ffffff', { o: 0.75 });
  // flash window + red record light
  k.R(70, 38, 15, 10, '#e8eef0', { r: 2, st: '#2d3138', sw: 1.3 });
  k.dot(78, 76, 3, C.red, { st: C.redD });
});

DRAW.streaming_kit = (k) => {
  // broadcast waves
  for (const d of [1, -1]) {
    k.L([[60 + d * 16, 22], [60 + d * 22, 14], [60 + d * 21, 5]], C.sun, 3.6, { sh: true, edge: true });
    k.L([[60 + d * 26, 22], [60 + d * 34, 12], [60 + d * 32, 1]], C.gold, 3.6, { sh: true, edge: true });
  }
  k.R(52, 14, 16, 12, '#3d4450', { r: 4 }); k.dot(60, 20, 3.2, '#27405a', { st: '#9ec4de', sw: 1 });
  k.R(18, 25, 84, 58, '#3d4450', { r: 5 });
  k.R(23, 30, 74, 48, C.sky, { r: 2, sh: false, st: 0 });
  k.S([[23, 64, 1], [44, 60], [70, 65], [97, 60, 1], [97, 78, 1], [23, 78, 1]], C.leaf, { sh: false, st: 0 });
  k.L([[30, 62], [76, 58]], C.woodD, 2.4, { smooth: false });
  tinyBird(k, 52, 50, 1.7, C.red);
  k.L([[50, 56], [50, 60.5]], C.ink, 1, { smooth: false }); k.L([[54, 56], [54, 60]], C.ink, 1, { smooth: false });
  k.R(69, 33, 25, 12, C.red, { r: 3, sh: false, st: C.redD });
  k.T(81.5, 42.6, 'LIVE', 10.5, C.W, { ls: 0.4 });
  k.S([[84, 56, 1], [80, 51.5], [82, 49], [84, 51, 1], [86, 49], [88, 51.5]], C.W, { sh: false, st: 0 });
  k.S([[90, 68, 1], [86.5, 64], [88.2, 62], [90, 63.8, 1], [91.8, 62], [93.5, 64]], C.pink, { sh: false, st: 0 });
  k.P([[12, 84], [108, 84], [114, 100], [6, 100]], C.metal);
  for (let r = 0; r < 2; r++) k.L([[22 - r * 2, 88.5 + r * 4.5], [98 + r * 2, 88.5 + r * 4.5]], C.metalD, 2, { dash: '4.4 1.8', cap: 'butt', smooth: false });
  k.R(6, 99, 108, 5, C.metalD, { r: 2 });
};

DRAW.parabolic_mic = (k) => {
  // a listening dish seen from the front, the mic at its centre, a red pistol grip, sound arriving
  k.P([[46, 86], [62, 86], [70, 114], [52, 116]], C.red);
  k.stitch([[54, 92], [60, 110]], C.W, 1);
  k.E(54, 50, 43, 43, '#a9cfdb', { st: C.tealD, sw: 1.6 });
  k.E(54, 51, 35, 35, '#cfe6ec', { sh: false, st: 0 });
  k.E(54, 52, 24, 24, '#e6f3f5', { sh: false, st: 0 });
  k.raw(`<circle cx="54" cy="50" r="39" fill="none" stroke="${C.W}" stroke-width="1.1" stroke-dasharray="2.4 2"/>`);
  k.L([[54, 88], [54, 58]], C.metalD, 3, { smooth: false, sh: true });
  k.E(54, 51, 9, 9, '#3d4450');
  k.dots(49, 46, 10, 10, 8, ['#7c8592'], 0.8);
  k.dot(51, 48, 1.8, '#ffffff', { o: 0.6 });
  // sound arriving: fat paper arcs
  k.L([[100, 34], [106, 50], [100, 66]], C.sun, 4.4, { sh: true, edge: true });
  k.L([[110, 24], [118, 50], [110, 76]], C.gold, 4.4, { sh: true, edge: true });
};

// ───────────────────────── fix-up levels: the upgrade shows in the piece itself ─────────────────────────
// A furniture piece or toy that has been fixed up with trinkets (tier 1 'Spruced up', 2 'Hand-painted', 3 'Heirloom')
// wears it in its own art: small touches that add up, never a badge. Each level keeps the ones before it. They are
// drawn after the piece (so the plain piece is byte-identical at tier 0) and stay clear of where birds stand
// (ITEM_PERCH / ITEM_PERCH2) and inside the 120 box, so the piece keeps its size and place on the porch.
const RIB = ['#c8553d', '#f2c14e', '#5f9ea0', '#eba59c', '#9ec4de'];
/** a small tied bow: two loops, a knot and two short tails */
function bow(k, x, y, s = 1, col = C.red) {
  const d = shade(col, -0.3);
  k.L([[x - 0.6 * s, y + 1], [x - 2.4 * s, y + 6.5 * s], [x - 1.4 * s, y + 9 * s]], col, 1.8 * s, { edge: true });
  k.L([[x + 0.6 * s, y + 1], [x + 2.6 * s, y + 6 * s], [x + 3.6 * s, y + 8.5 * s]], col, 1.8 * s, { edge: true });
  k.S([[x, y, 1], [x - 5 * s, y - 3.6 * s], [x - 6 * s, y + 1.4 * s], [x - 1.5 * s, y + 1, 1]], col, { st: d, sw: 0.6 });
  k.S([[x, y, 1], [x + 5 * s, y - 3.6 * s], [x + 6 * s, y + 1.4 * s], [x + 1.5 * s, y + 1, 1]], col, { st: d, sw: 0.6 });
  k.E(x, y, 1.6 * s, 1.5 * s, shade(col, -0.12), { sh: false, st: d, sw: 0.5 });
}
/** a ribbon streamer from (x, y), waving down and to one side */
function streamer(k, x, y, len, dir, col, w = 2.4) {
  const pts = [];
  for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push([x + dir * len * 0.42 * t + Math.sin(t * 5.2) * 2.6 * dir, y + len * t]); }
  k.L(pts, col, w, { edge: true, sh: true });
  const [ex, ey] = pts[5];
  k.S([[ex - w * 0.9, ey - 1, 1], [ex + w * 0.9, ey - 1, 1], [ex + w * 0.7, ey + 2.6, 1], [ex, ey + 1.2, 1], [ex - w * 0.7, ey + 2.6, 1]], col, { sh: false, sw: 0.5 });
}
/** a sprig of ivy along points, leaves alternating */
function ivy(k, pts, n = 5, s = 1) {
  k.L(pts, C.mossD, 1.2 * s);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, j = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1))), u = t * (pts.length - 1) - j;
    const x = pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u, y = pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u;
    const a = Math.atan2(pts[j + 1][1] - pts[j][1], pts[j + 1][0] - pts[j][0]) * 180 / Math.PI + (i % 2 ? 70 : -70);
    leaf(k, x, y, 7.5 * s, a, i % 2 ? C.moss : C.leaf);
  }
}
/** a tiny painted five-dot flower (paint, not paper: no shadow, no rim) */
function dab(k, x, y, r, petal = C.W, centre = C.sun) {
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; k.dot(f(x + Math.cos(a) * r), f(y + Math.sin(a) * r), f(r * 0.62), petal); }
  k.dot(f(x), f(y), f(r * 0.5), centre);
}
function star5(k, x, y, r, fill = C.sun) {
  const pts = [];
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr, 1]); }
  k.S(pts, fill, { sh: false, sw: 0.4 });
}

const TIER = {};
TIER.pinwheel = (k, t) => {
  // the head itself grows a little at each level (drawn in DRAW.pinwheel); here: a brass pin and stitched edges,
  // then painted dots, then streamers
  const s = PINWHEEL_SCALE[t];
  if (t >= 3) { streamer(k, 61, 45, 50, 1.25, C.red, 2.6); streamer(k, 61, 45, 42, 1.6, C.sun, 2.4); streamer(k, 61, 45, 56, 0.8, C.teal, 2.2); }
  k.G(`translate(60 44) scale(${s}) translate(-60 -44)`, () => {
    for (let i = 0; i < 4; i++) k.G(`rotate(${i * 90 + 8} 60 44)`, () => {
      k.stitch([[61, 23], [60.5, 8], [74, 13.5], [83, 20]], C.W, 0.9);
      if (t >= 2) { k.dot(68, 20, 2.2, C.W, { o: 0.95 }); k.dot(64.5, 13, 1.5, C.W, { o: 0.95 }); }
    });
  });
  k.E(60, 44, 6.4 * s, 6.4 * s, C.gold, { st: '#8a5a12' }); k.dot(60, 44, 2.2, '#fbe29a'); k.dot(59, 43, 0.9, '#ffffff');
};
const PINWHEEL_SCALE = [1, 1.06, 1.12, 1.15];

TIER.rocking_chair = (k, t) => {
  if (t >= 1) { // a knitted throw folded over the arm
    const st = k.pat('stripes', '#e9c46a', '#f4e7c8', 4, 90);
    k.S([[68, 44, 1], [84, 42.6, 1], [85.5, 50], [84, 70, 1], [69, 71.5, 1], [67, 56]], st, { st: '#b58b2e', sw: 0.6 });
    k.L([[68, 47], [84.6, 45.5]], '#b58b2e', 0.8, { o: 0.7 });
    for (let x = 70; x <= 83; x += 2.6) k.L([[x, 71.2 - (x - 69) * 0.1], [x - 0.3, 74.8 - (x - 69) * 0.1]], '#e9c46a', 1.1, { smooth: false });
  }
  if (t >= 2) { // painted flowers along the crest rail, below where a bird stands on it, and a painted line on the rocker
    dab(k, 31, 19, 2.2, C.W, C.red); dab(k, 41, 15.4, 2.4, '#f4c2ba', C.sun); dab(k, 51, 14.2, 2.2, C.W, C.red);
    k.L([[24, 25], [31, 21], [36, 18.5]], C.W, 0.7, { o: 0.75 }); k.L([[45, 15], [49, 14.5]], C.W, 0.7, { o: 0.75 });
    k.L([[14, 105], [36, 111.5], [62, 111]], C.W, 0.8, { o: 0.7, dash: '3 2.5' });
  }
  if (t >= 3) { // heirloom: the crest rail and the rocker tips gilded
    k.L([[19, 25.4], [24.6, 14.6], [42, 8.8], [59.6, 9.8], [65, 19.4]], C.gold, 2.4);
    k.L([[24.6, 14.6], [42, 8.8], [59.6, 9.8]], '#fbe29a', 0.8, { o: 0.9 });
    for (const [x, y] of [[10, 103], [106, 96], [26, 101], [112, 93]]) k.dot(x, y, 2.8, C.gold, { st: '#8a5a12', sw: 0.6 });
  }
};
TIER.porch_swing = (k, t) => {
  if (t >= 1) { // a third little cushion, sage stripes
    const st = k.pat('stripes', '#a7c4a0', C.W, 5, 80);
    k.S([[74, 52, 1], [86, 50], [96, 53, 1], [96, 69, 1], [85, 71], [73, 68, 1]], st, { st: C.mossD, tf: 'rotate(6 85 60)' });
  }
  if (t >= 2) { // a painted vine along the seat's front
    k.L([[16, 93], [36, 91.6], [60, 93.6], [84, 91.6], [104, 93]], '#6f8f5b', 0.9);
    for (const x of [24, 48, 72, 96]) dab(k, x, 92.6, 1.4, C.W, C.red);
    k.L([[17, 42.6], [103, 42.6]], '#6f8f5b', 0.9);
    for (let i = 0; i < 8; i++) dab(k, 20 + i * 11.4, 42.6, 2.2, i % 2 ? C.W : '#f4c2ba', i % 2 ? C.red : C.sun);
    for (const x of [36, 60, 84]) k.dot(x, 92.4, 1.1, C.moss);
  }
  if (t >= 3) { // flowers wound up both chains
    for (const x of [18, 102]) for (let i = 0; i < 4; i++) {
      const y = 22 + i * 13;
      leaf(k, x, y + 5, 7.5, x < 60 ? -150 + i * 10 : -30 - i * 10, C.moss);
      flower(k, x + (i % 2 ? 1.8 : -1.8), y, 4.2, [C.W, C.pink, C.sun, C.W][i], i === 2 ? C.red : C.sun, 5);
    }
  }
};
TIER.flower_box = (k, t) => {
  if (t >= 1) { // a fresh coat of butter-yellow on the rim and two more blooms
    k.P([[10, 77], [110, 77], [104, 107], [16, 107]], '#a9d3b5', { sh: false }); k.L([[14, 90], [106, 90]], '#7fb08e', 0.9, { smooth: false });
    for (let x = 22; x <= 98; x += 12.6) k.E(x, 80.5, 5.6, 4.6, C.W, { sh: false, sw: 0.5 });
    k.S([[60, 104, 1], [51, 95], [55, 90], [60, 94, 1], [65, 90], [69, 95]], C.red, { sw: 0.5 });
    k.R(7, 69, 106, 8, '#f3d27a', { r: 2 }); k.L([[12, 71.4], [108, 71.4]], '#fbe9b5', 1, { o: 0.9 });
    flower(k, 36, 54, 6.5, C.sky, C.sun, 6); flower(k, 72, 52, 6.5, C.W, C.sun, 7);
  }
  if (t >= 2) { for (const x of [24, 38, 82, 96]) dab(k, x, 97.5, 2.4, C.W, C.sun); k.L([[18, 86], [102, 86]], C.W, 0.8, { o: 0.7, dash: '2 2' }); }
  if (t >= 3) { // ivy spilling over both ends of the box
    ivy(k, [[16, 74], [11, 84], [13, 96], [9, 106]], 4, 1.05);
    ivy(k, [[100, 75], [106, 86], [104, 98]], 3, 1.05);
  }
};
TIER.bird_bath = (k, t) => {
  if (t >= 1) { // a row of glossy blue tiles round the bowl and petals floating in the clean water
    for (let i = 0; i < 9; i++) { const x = 22 + i * 9.5, y = 51 + Math.sin((i / 8) * Math.PI) * 4.6; k.R(x - 3, y - 2.6, 6, 5.2, i % 2 ? C.teal : C.sky, { sh: false, sw: 0.5, r: 1 }); }
    k.E(48, 41.5, 4.4, 2.2, C.pink, { sh: false, sw: 0.5, rot: -20 }); k.E(74, 40, 4, 2, C.W, { sh: false, sw: 0.5, rot: 25 });
  }
  if (t >= 2) { // a carved band of leaves round the pedestal
    for (const [x, y, a] of [[53, 85, -60], [60, 83, -90], [67, 85, -120], [55, 92, -70], [65, 92, -110]]) leaf(k, x, y, 6.5, a, '#8f8a7a');
    for (const x of [26, 94]) k.dot(x, 47.6, 2, C.gold, { st: '#8a5a12', sw: 0.5 });
  }
  if (t >= 3) { // a water lily in the bowl and ivy up the pedestal
    k.E(64, 41.5, 7.5, 2.8, C.moss, { sh: false, sw: 0.5 }); k.L([[64, 41.5], [70, 40.6]], C.mossD, 0.6);
    flower(k, 62, 39.2, 3.6, '#f6c9d8', C.sun, 6);
    ivy(k, [[50, 100], [54, 90], [64, 82], [66, 72]], 4, 0.95);
  }
};
TIER.lantern = (k, t) => {
  if (t >= 1) bow(k, 46, 15, 1, C.red);
  if (t >= 2) { k.L([[35, 89.6], [85, 89.6]], C.gold, 2.6, { smooth: false }); k.L([[37, 31], [60, 22], [83, 31]], C.gold, 2.2); for (const x of [36, 84]) k.dot(x, 33, 2.2, C.gold); }
  if (t >= 3) { // a sprig of greenery and little white flowers tucked on the cap
    for (const [x, y, a] of [[60, 18, 195], [60, 18, -15], [61, 17, -55], [59, 17, 235], [60, 18, 160], [60, 18, 20]]) leaf(k, x, y, 10.5, a, a % 40 ? C.leaf : C.moss);
    flower(k, 56, 17, 2.8, C.W, C.sun, 5); flower(k, 64.4, 17.6, 2.8, C.W, C.sun, 5); flower(k, 60, 14, 2.6, C.W, C.sun, 5);
  }
};
TIER.wind_chime = (k, t) => {
  if (t >= 1) { // the top disc painted teal, brass caps on the tubes
    k.E(60, 20, 31, 6.5, C.teal); k.L([[38, 19], [82, 19]], '#8cc4c4', 1, { o: 0.9 });
    for (const x of [35, 47, 73, 85]) k.R(x - 4.8, 29.6, 9.6, 4.6, C.gold, { r: 1.2, sw: 0.6, st: '#8a5a12' });
  }
  if (t >= 2) { for (const [x, c] of [[37, C.red], [48.5, C.sun], [71.5, C.sun], [83, C.red]]) dab(k, x, 20.6, 2, C.W, c); dab(k, 60, 60, 3.4, C.W, C.red); }
  if (t >= 3) for (const [x, n] of [[29.5, 5], [90.5, 4]]) { // strings of glass beads off the ends
    k.L([[x, 21], [x, 23 + n * 5.4]], C.kraftD, 0.8, { smooth: false });
    for (let i = 0; i < n; i++) k.E(x, 25 + i * 5.4, 2.2, 2.4, [C.sky, C.pink, C.sun, C.teal, '#cfe6ee'][i], { sw: 0.5 });
  }
};
TIER.rain_barrel = (k, t) => {
  if (t >= 1) { k.S([[18, 44, 1], [60, 48], [102, 44, 1], [103, 52, 1], [60, 56], [17, 52, 1]], '#b8733d', { sh: false }); k.S([[17.5, 82, 1], [60, 86], [102.5, 82, 1], [101, 90, 1], [60, 94], [19, 90, 1]], '#b8733d', { sh: false }); k.L([[22, 46.4], [60, 50], [98, 46.4]], '#e0a874', 0.9, { o: 0.9 }); k.L([[22, 84.4], [60, 88], [98, 84.4]], '#e0a874', 0.9, { o: 0.9 });
    k.E(70, 27, 7.4, 2.8, C.moss, { sh: false, sw: 0.5 }); k.L([[70, 27], [76.6, 25.8]], C.mossD, 0.7); for (const [x, y] of [[30, 49.5], [90, 49.5], [30, 87.5], [90, 87.5], [60, 52], [60, 90]]) k.dot(x, y, 2, C.gold, { st: '#8a5a12', sw: 0.5 }); }
  if (t >= 2) { dab(k, 34, 68, 3, C.W, C.red); dab(k, 86, 68, 3, C.W, C.red); dab(k, 42, 74, 2, C.sun, C.red); dab(k, 78, 74, 2, C.sun, C.red); }
  if (t >= 3) { // a morning glory rooted at the foot, climbing the barrel and over the hoops
    ivy(k, [[29, 106], [25, 96], [22.5, 84], [21.6, 70], [23, 56], [27.6, 44], [33, 36]], 6, 0.85);
    flower(k, 22.6, 72, 3.4, '#7da7d9', C.W, 5); flower(k, 26, 50, 3.2, '#7da7d9', C.W, 5); flower(k, 24, 92, 3, '#b48ad0', C.W, 5);
  }
};
TIER.potted_fern = (k, t) => {
  if (t >= 1) { k.R(31, 63, 58, 11, '#8fbfcf', { r: 3 }); k.L([[35, 65.6], [85, 65.6]], '#cfe6ee', 1.1, { o: 0.9 }); } // the rim glazed sky blue
  if (t >= 2) { for (const x of [48, 60, 72]) dab(k, x, 99, 2.6, C.W, C.sun); k.L([[42, 105], [78, 105]], C.W, 0.8, { o: 0.7, dash: '2 2' }); }
  if (t >= 3) { // a matching blue saucer and a little clay snail on the rim
    k.E(60, 108.5, 27, 3.6, '#6fa3b8', { sh: false }); k.L([[36, 107.6], [84, 107.6]], '#cfe6ee', 1, { o: 0.9 });
    k.S([[29, 64, 1], [36, 63.6], [39, 62, 1], [38, 64.6, 1], [29.6, 65.4, 1]], '#d9c3a0', { sw: 0.5 });
    k.E(34, 60, 4.2, 4, '#e8857a', { sw: 0.5 }); k.L([[34, 60], [35, 59], [35.6, 60.4]], '#a23f2c', 0.6);
    k.L([[38.6, 62], [39.6, 59]], '#a99070', 0.5);
  }
};
TIER.trellis = (k, t) => {
  if (t >= 1) { // the arch repainted cream, the top rose put back over it, and two more blooms
    k.S([[12, 29, 1], [29, 12], [60, 4], [91, 12], [108, 29, 1], [100, 32, 1], [88, 20], [60, 13], [32, 20], [20, 32, 1]], C.cream, { st: C.kraftD });
    k.L([[80, 32], [84, 25], [88, 18]], C.mossD, 2.8);
    flower(k, 84, 24, 8.5, C.red, C.sun, 6);
    flower(k, 26, 82, 6.5, C.pink, C.sun, 6); flower(k, 76, 62, 7, C.W, C.sun, 6);
  }
  if (t >= 2) { // a heart painted where the lattice crosses, and painted dots on the posts
    k.S([[60, 105.6, 1], [53.6, 99], [56, 95.2], [60, 98.4, 1], [64, 95.2], [66.4, 99]], C.red, { sh: false, sw: 0.5, st: C.redD });
    for (const y of [50, 72, 94]) { k.dot(18.5, y, 1.8, C.W); k.dot(101.5, y, 1.8, C.W); }
  }
  if (t >= 3) { // a brass finial on the arch, and the sign's heart gilded
    k.R(57.6, 1, 4.8, 4, C.cream, { st: C.kraftD, sw: 0.6 });
    k.E(60, -1.8, 4, 4, C.gold, { st: '#8a5a12', sw: 0.6 }); k.dot(58.8, -3, 1.1, '#fbe29a');
    for (const x of [15, 98]) k.R(x, 20, 7, 3.4, C.gold, { sh: false, sw: 0.5 });
    k.S([[60, 105.6, 1], [53.6, 99], [56, 95.2], [60, 98.4, 1], [64, 95.2], [66.4, 99]], C.gold, { sh: false, sw: 0.6, st: '#8a5a12' });
  }
};
TIER.welcome_mat = (k, t) => {
  if (t >= 1) { // a gold border painted round the lettering panel
    k.raw(`<path d="M27.6 61.8H92.4L100.6 90.2H19.4Z" fill="none" stroke="${C.gold}" stroke-width="4" stroke-linejoin="round"/><path d="M27.6 61.8H92.4L100.6 90.2H19.4Z" fill="none" stroke="#8a5a12" stroke-width=".5" stroke-linejoin="round" stroke-dasharray="2 2"/>`);
  }
  if (t >= 2) for (const [x, y, c] of [[20.5, 59.5, C.sun], [99.5, 59.5, C.sun], [15, 92.6, C.sky], [105, 92.6, C.sky]]) flower(k, x, y, 6, c, C.red, 5);
  if (t >= 3) // gold lettering, inked round the edge
    k.raw(`<text x="60" y="84" font-family="${FONT}" font-weight="700" font-size="26" text-anchor="middle" letter-spacing="1" fill="${C.gold}" stroke="${C.ink}" stroke-width=".9" paint-order="stroke">hello</text>`);
};
TIER.mirror_bell = (k, t) => {
  if (t >= 1) { k.L([[22, 76], [98, 76]], C.teal, 4.4, { edge: true }); k.dot(20, 76, 4, C.gold, { st: '#8a5a12' }); k.dot(100, 76, 4, C.gold, { st: '#8a5a12' }); }
  if (t >= 2) for (const [x, y, c] of [[38, 24, C.W], [82, 24, C.W], [38, 56, C.pink], [82, 56, C.pink]]) dab(k, x, y, 2.6, c, C.red);
  if (t >= 3) { // the frame gilded all round (the painted flowers stay on it)
    k.raw(`<circle cx="60" cy="40" r="23.6" fill="none" stroke="${C.gold}" stroke-width="7"/><circle cx="60" cy="40" r="23.6" fill="none" stroke="#fbe29a" stroke-width="1.2" stroke-dasharray="2.4 3"/><circle cx="60" cy="40" r="27.1" fill="none" stroke="#8a5a12" stroke-width=".8"/><circle cx="60" cy="40" r="20.1" fill="none" stroke="#8a5a12" stroke-width=".8"/>`);
    for (const [x, y, c] of [[38, 24, C.W], [82, 24, C.W], [38, 56, C.pink], [82, 56, C.pink]]) dab(k, x, y, 2.6, c, C.red);
  }
};
TIER.rope_perch = (k, t) => {
  if (t >= 1) { // coloured yarn wrapped round the rope, and two more beads
    for (const [x, y, a, c] of [[20.6, 50, 0, C.teal], [99.4, 50, 0, C.red], [27, 64, -28, C.sun], [93, 64, 28, C.sun]]) k.G(`rotate(${a} ${x} ${y})`, () => { k.R(x - 5.4, y - 3.4, 10.8, 6.8, c, { r: 1.5, sw: 0.6 }); k.L([[x - 5, y - 1], [x + 5, y - 1]], shade(c, -0.25), 0.7, { o: 0.8 }); k.L([[x - 5, y + 1.4], [x + 5, y + 1.4]], shade(c, -0.25), 0.7, { o: 0.8 }); });
    k.E(36.6, 72, 5, 4.4, C.pink); k.E(83.4, 72, 5, 4.4, C.sky);
  }
  if (t >= 2) { for (let x = 16; x <= 104; x += 8) k.R(x, 9.6, 3.6, 6.3, C.red, { sh: false, st: 0 }); }
  if (t >= 3) { streamer(k, 13, 15, 24, -0.4, C.teal, 2.2); streamer(k, 107, 15, 24, 0.4, C.pink, 2.2); }
};
TIER.pinecone_puzzle = (k, t) => {
  if (t >= 1) { k.L([[60, 9], [60, 19]], C.red, 3, { edge: true, smooth: false }); bow(k, 60, 19, 1, C.red); k.dot(16, 82, 4, C.gold, { st: '#8a5a12', sw: 0.6 }); k.dot(104, 82, 4, C.gold, { st: '#8a5a12', sw: 0.6 }); } // hung on a red ribbon, brass knobs on the bar
  if (t >= 2) { for (let x = 22; x <= 98; x += 7) if (x < 34 || x > 86) k.R(x - 1.6, 80.2, 3.2, 3.6, C.red, { sh: false, st: 0 }); }
  if (t >= 2) for (const [x, y] of [[54.3, 28], [65.7, 28], [48.5, 38], [71.5, 38], [43, 49], [77, 49], [37.5, 60], [82.5, 60], [43, 71], [77, 71], [48.5, 81], [71.5, 81], [54.3, 91], [65.7, 91]]) k.dot(x, y + 5.6, 1.7, C.gold, { st: '#8a5a12', sw: 0.4 });
  if (t >= 3) { // holly at the top and a red tassel under the tip
    for (const [x, y, a] of [[52, 24, 200], [68, 24, -20]]) leaf(k, x, y, 10, a, C.mossD);
    for (const [x, y] of [[50, 26.6], [53.4, 28], [70, 26.6]]) k.dot(x, y, 2, C.red, { st: C.redD, sw: 0.5 });
    k.E(60, 104.6, 3, 2.4, C.gold, { sw: 0.5 });
    k.S([[57.4, 106, 1], [62.6, 106, 1], [64.4, 117, 1], [55.6, 117, 1]], C.red, { sw: 0.5 });
    k.L([[58.6, 108], [57.6, 116]], C.redD, 0.5, { smooth: false }); k.L([[61.4, 108], [62.4, 116]], C.redD, 0.5, { smooth: false });
  }
};
TIER.mini_swing = (k, t) => {
  if (t >= 1) { // the seat painted teal, bows where the strings tie on
    k.R(12, 83, 96, 8.5, C.teal, { r: 4 }); k.L([[18, 85], [102, 85]], '#8cc4c4', 1, { o: 0.9 });
    if (t < 3) { bow(k, 22, 81, 0.8, C.red); bow(k, 98, 81, 0.8, C.red); }
  }
  if (t >= 2) for (let x = 17; x <= 99; x += 8) k.raw(`<path d="M${x} 89.4l2 -3.4l2 3.4l2 -3.4" fill="none" stroke="${x % 16 === 1 ? C.W : C.sun}" stroke-width="1.6" stroke-linejoin="round"/>`);
  if (t >= 3) for (const [x, c] of [[22, C.sun], [98, C.pink]]) { // bigger bows with long ribbon tails where the strings meet the seat
    const dir = x < 60 ? -1 : 1;
    k.L([[x - 0.6, 82], [x - 2 - dir, 92], [x - dir * 2, 101]], c, 2, { edge: true, sh: true });
    k.L([[x + 0.6, 82], [x + 2 - dir, 91], [x + 2.6 - dir * 2, 98]], c, 2, { edge: true, sh: true });
    bow(k, x, 81, 1.05, c);
  }
};
TIER.dust_bath = (k, t) => {
  if (t >= 1) { // a cream band painted round the dish, raked lines in the sand; the tag tied back on over the band
    k.L([[12, 84], [28, 92.6], [60, 96.4], [92, 92.6], [108, 84]], C.cream, 5, { o: 0.95 });
    for (const [x, y] of [[46, 72.6], [62, 70.6], [76, 72.6]]) k.L([[x - 7, y + 1.2], [x, y - 0.8], [x + 7, y + 1.2]], '#a98b4c', 1.1, { o: 0.9 });
  }
  if (t >= 2) for (const [x, y] of [[18, 87.6], [26, 91.4], [34, 93.8], [86, 93.8], [94, 91.4], [102, 87.6]]) dab(k, x, y, 1.7, C.teal, C.red);
  if (t >= 3) for (const [x, y] of [[26, 84], [94, 84]]) { // smooth river pebbles set in the rim
    k.E(x - 3.4, y + 0.6, 4.2, 3, '#c9c5b8', { sw: 0.5 }); k.E(x + 3, y - 0.4, 3.6, 2.6, '#8f9a9a', { sw: 0.5 }); k.E(x, y + 3, 3, 2.2, '#f1ece0', { sw: 0.5 });
    k.dot(x - 4.6, y - 0.4, 0.9, '#ffffff', { o: 0.7 }); k.dot(x + 2, y - 1.4, 0.8, '#ffffff', { o: 0.7 });
  }
  if (t >= 1) {
    k.L([[45, 84], [40, 80.5]], C.kraftD, 1.1); k.L([[75, 83], [80, 80]], C.kraftD, 1.1);
    k.R(43, 83, 34, 13, t >= 3 ? '#f1d489' : C.kraft, { r: 2, tf: 'rotate(-4 60 89.5)', st: t >= 3 ? '#8a5a12' : undefined });
    k.T(60, 93.6, 'dust', 11, C.ink, { rot: -4 });
  }
};
TIER.nest_box = (k, t) => {
  if (t >= 1) ivy(k, [[56, 113], [52, 104], [56, 96], [52, 90]], 4, 0.85);
  if (t >= 2) { dab(k, 42, 58, 2.6, C.W, C.sun); dab(k, 78, 58, 2.6, C.W, C.sun); dab(k, 44, 76, 2, C.pink, C.sun); for (let x = 30; x <= 90; x += 6) if (Math.abs(x - 60) > 4) k.dot(x, 50 + Math.abs(x - 60) * 0.12, 1, C.W, { o: 0.9 }); }
  if (t >= 3) {
    k.raw(`<circle cx="60" cy="62" r="11.4" fill="none" stroke="${C.gold}" stroke-width="2"/><circle cx="60" cy="62" r="11.4" fill="none" stroke="#8a5a12" stroke-width=".5" opacity=".7"/>`);
    for (const [x, y, c] of [[22, 48, C.W], [32, 40.6, C.pink], [88, 40.6, C.W], [98, 48, C.pink]]) flower(k, x, y, 3.2, c, C.sun, 5);
  }
};
TIER.wool_ball = (k, t) => {
  if (t >= 1) { const a = -0.35; k.L([[60 - 31 * Math.cos(a), 64 + 6], [60, 64 + 14], [60 + 31 * Math.cos(a), 64 - 2]], C.teal, 2.4); k.L([[33, 54], [56, 42], [84, 44]], C.teal, 1.8); }
  if (t >= 2) { // knitting needles stuck in the top
    for (const [x1, y1, x2, y2] of [[66, 50, 92, 24], [72, 54, 98, 34]]) { k.L([[x1, y1], [x2, y2]], '#c9a878', 2, { edge: true, smooth: false, sh: true }); k.E(x2, y2, 3, 3, x1 === 66 ? C.red : C.sun, { sw: 0.5 }); }
  }
  if (t >= 3) { // a pompom where the cord ties on, and one finishing the loose end
    for (const [x, y, r, c] of [[60, 33, 5, C.sun], [86, 117, 3.8, C.teal]]) { k.E(x, y, r, r, c, { sw: 0.5 }); k.dots(x - r * 0.7, y - r * 0.7, r * 1.4, r * 1.4, 6, [shade(c, -0.2), shade(c, 0.3)], 0.6); }
  }
};
TIER.owl_box = (k, t) => {
  if (t >= 1) { // a sprig of pine and a cone tucked on the roof's front edge
    for (const [x, y, a] of [[22, 38.6, 160], [24, 38, -150], [26, 37.6, 200]]) { k.L([[x, y], [x + Math.cos(a * Math.PI / 180) * 9, y + Math.sin(a * Math.PI / 180) * 9]], C.mossD, 2.4); }
    k.E(29.6, 41, 2.6, 3.6, '#6e4b33', { sw: 0.5 });
  }
  if (t >= 2) { star5(k, 72, 64, 3.4, C.cream); star5(k, 34, 62, 2.6, C.cream); star5(k, 60, 82, 2.4, C.sun); for (const [x, y] of [[44, 70], [66, 74], [81, 70], [48, 85], [30, 70]]) k.dot(x, y, 1.1, C.cream); }
  if (t >= 3) { // a little lantern hung close under the roof's front corner
    k.L([[21, 39.6], [21, 42.6]], C.iron, 1, { smooth: false });
    k.R(17.4, 42.6, 7.2, 1.8, C.iron, { r: 0.8 }); k.R(18.2, 44.4, 5.6, 7.4, '#fbe6a6', { st: C.iron, sw: 0.9 }); k.R(17.4, 51.8, 7.2, 1.8, C.iron, { r: 0.8 });
    k.S([[21, 46, 1], [22.1, 48.4], [21, 50.4], [19.9, 48.4]], C.orange, { sh: false, sw: 0.4 });
    if (k.lit) k.light(`<circle cx="21" cy="48" r="10" fill="#ffd98a" opacity=".28"/><rect x="18.2" y="44.4" width="5.6" height="7.4" fill="#fff1bf" opacity=".9"/><path d="M21 46L22.1 48.4L21 50.4L19.9 48.4Z" fill="#f59a3a"/>`);
  }
};

// ───────────────────────── public API ─────────────────────────
export const ITEM_IDS = Object.keys(DRAW);

/** Where a small bird can stand on the item, as fractions of the box. */
export const ITEM_PERCH = Object.fromEntries(Object.entries({
  tray_feeder: [30, 72], tube_feeder: [31, 79], hopper_feeder: [22, 83], suet_cage: [30, 95], nectar_feeder: [20, 96], fruit_spike: [18, 85],
  rocking_chair: [42, 9], porch_swing: [52, 38], flower_box: [104, 70], bird_bath: [20, 37], lantern: [60, 3], wind_chime: [62, 57],
  rain_barrel: [86, 21], potted_fern: [86, 63], trellis: [36, 13], welcome_mat: [40, 72],
  mirror_bell: [34, 74], rope_perch: [44, 76], pinecone_puzzle: [24, 80], mini_swing: [60, 83], pinwheel: [60, 6], dust_bath: [60, 68],
  nest_box: [60, 10], wool_ball: [60, 52], owl_box: [62, 26],
}).map(([id, [x, y]]) => [id, { x: x / VB, y: y / VB }]));

/** Two-seat pieces: where the second bird stands (same box fractions), facing the first one. */
export const ITEM_PERCH2 = Object.fromEntries(Object.entries({
  trellis: [84, 13], bird_bath: [100, 37], welcome_mat: [86, 72], dust_bath: [96, 70], porch_swing: [96, 38],
}).map(([id, [x, y]]) => [id, { x: x / VB, y: y / VB }]));

/** 'hang' = hangs from a hook, 'floor' = stands on the porch boards. */
export const ITEM_MOUNT = Object.fromEntries([
  ...['tray_feeder', 'tube_feeder', 'hopper_feeder', 'suet_cage', 'nectar_feeder', 'fruit_spike',
    'wind_chime', 'porch_swing', 'mirror_bell', 'rope_perch', 'pinecone_puzzle', 'mini_swing', 'wool_ball'].map((id) => [id, 'hang']),
  ...['rocking_chair', 'flower_box', 'bird_bath', 'lantern', 'rain_barrel', 'potted_fern', 'trellis', 'welcome_mat',
    'pinwheel', 'dust_bath', 'nest_box', 'owl_box'].map((id) => [id, 'floor']),
]);

// floor items: [centre x, base y, half-width of the footprint] in box units
const FOOT = {
  rocking_chair: [58, 109, 52], flower_box: [60, 107, 50], bird_bath: [60, 108.5, 34], lantern: [60, 99.5, 30], rain_barrel: [60, 105.5, 42],
  potted_fern: [60, 107.5, 24], trellis: [60, 112, 46], welcome_mat: [60, 99, 58], pinwheel: [62, 114, 9], dust_bath: [60, 104, 46], nest_box: [60, 113.5, 13], owl_box: [60, 113.9, 14],
};
const RING_Y = { porch_swing: 3.6 };

/** The point of the box (fractions) that sits on the hook ('hang') or on the floor point ('floor'). */
export const ITEM_ANCHOR = Object.fromEntries(Object.entries(ITEM_MOUNT).map(([id, m]) => [id,
  m === 'hang' ? { x: 0.5, y: (RING_Y[id] ?? 6.5) / VB } : { x: FOOT[id][0] / VB, y: FOOT[id][1] / VB }]));

/** Items that hang from a hook (see ITEM_MOUNT). */
export const ITEM_HANGS = Object.fromEntries(Object.entries(ITEM_MOUNT).filter(([, m]) => m === 'hang').map(([id]) => [id, true]));

function unknownItem(k) {
  k.R(24, 30, 72, 66, C.kraft, { r: 4 });
  k.L([[24, 52], [96, 52]], C.kraftD, 1, { smooth: false });
  k.T(60, 84, '?', 34, C.ink);
}

// How each time of day stains paper. Same hues as the backdrop's MOOD in scenery.js, but a little
// lighter: placed items sit under the porch light, so they stay readable on a dusk or night porch.
// The die-cut rim takes only half the stain, so even thin wire-and-string pieces keep a pale outline.
export const ITEM_TIMES = ['dawn', 'day', 'dusk', 'night'];
const STAIN = {
  dawn: ['#f6b9a4', 0.14, '#8a86c4', 0.06],
  dusk: ['#e0805a', 0.16, '#4a3a6a', 0.1],
  night: ['#1b2550', 0.34, '#0f1530', 0.12],
};
const LAMP = '#ffc978';
function stainParts(tod, warm, k = 1) {
  const st = STAIN[tod];
  if (!st) return null;
  const w = Math.max(0, Math.min(1, warm || 0));
  const A = hex2rgb(st[0]), B = hex2rgb(st[2]), L = hex2rgb(LAMP);
  const a1 = st[1] * k * (1 - 0.6 * w), a2 = st[3] * k * (1 - 0.6 * w), g = 0.2 * w;
  const sc = (1 - a1) * (1 - a2) * (1 - g);
  const off = [0, 1, 2].map((i) => ((A[i] * a1 * (1 - a2) + B[i] * a2) * (1 - g) + L[i] * g) / 255);
  return { sc, off };
}
function stainMatrix(tod, warm) {
  const p = stainParts(tod, warm);
  if (!p) return null;
  const r = (n) => String(Math.round(n * 1000) / 1000);
  return `${r(p.sc)} 0 0 0 ${r(p.off[0])} 0 ${r(p.sc)} 0 0 ${r(p.off[1])} 0 0 ${r(p.sc)} 0 ${r(p.off[2])} 0 0 0 1 0`;
}
function rimColour(tod, warm) {
  const base = hex2rgb('#fffaf0'), p = stainParts(tod, warm, 0.5);
  if (!p) return '#fffaf0';
  return '#' + base.map((v, i) => Math.round(Math.min(255, v * p.sc + p.off[i] * 255)).toString(16).padStart(2, '0')).join('');
}

export function itemSVG(itemId, { size = 96, timeOfDay = 'day', placed = false, outline = placed, shadow = placed, warm = 0, lit, occupant, pose, variant, tier = 0 } = {}) {
  const id = String(itemId);
  const tod = ITEM_TIMES.includes(timeOfDay) ? timeOfDay : 'day';
  const dark = tod === 'dusk' || tod === 'night';
  const k = kit(id, lit ?? dark);
  const lvl = TIER[id] ? Math.max(0, Math.min(3, Math.floor(+tier) || 0)) : 0;
  (DRAW[itemId] || unknownItem)(k, { occupant, pose, variant, px: size * DOOR.r * 2 / VB, tier: lvl });
  if (lvl) TIER[id](k, lvl);
  const { defs, body, under, over } = k.out();
  const mat = stainMatrix(tod, warm);
  let extra = '', pre = '', inner = body;
  if (outline || mat) {
    // one filter: die-cut rim (grown, smoothed silhouette) -> time-of-day stain -> soft drop shadow
    const fid = `${k.uid}s`;
    let fl = `<filter id="${fid}" x="-12%" y="-12%" width="124%" height="128%" color-interpolation-filters="sRGB">`;
    if (outline) {
      fl += `<feMorphology in="SourceAlpha" operator="dilate" radius="1.9"/><feGaussianBlur stdDeviation="0.9"/>`
        + `<feComponentTransfer result="grow"><feFuncA type="linear" slope="9" intercept="-3.4"/></feComponentTransfer>`
        + `<feFlood flood-color="${rimColour(tod, warm)}"/><feComposite in2="grow" operator="in" result="rim"/>`;
    }
    if (mat) fl += `<feColorMatrix in="SourceGraphic" type="matrix" values="${mat}" result="paper"/>`;
    if (outline) {
      fl += `<feMerge result="cut"><feMergeNode in="rim"/><feMergeNode in="${mat ? 'paper' : 'SourceGraphic'}"/></feMerge>`
        + `<feGaussianBlur in="grow" stdDeviation="1.3"/><feOffset dx="0.6" dy="2.2"/>`
        + `<feComponentTransfer result="drop"><feFuncA type="linear" slope="${dark ? 0.42 : 0.3}"/></feComponentTransfer>`
        + `<feFlood flood-color="#1f1820"/><feComposite in2="drop" operator="in" result="dropc"/>`
        + `<feMerge><feMergeNode in="dropc"/><feMergeNode in="cut"/></feMerge>`;
    }
    fl += '</filter>';
    extra += fl;
    inner = `<g filter="url(#${fid})">${body}</g>`;
  }
  const foot = FOOT[id];
  if (shadow && foot) {
    const gid = `${k.uid}c`, flat = id === 'welcome_mat';
    extra += `<radialGradient id="${gid}"><stop offset="0" stop-color="#1f1820" stop-opacity="${dark ? 0.5 : 0.36}"/><stop offset=".6" stop-color="#1f1820" stop-opacity="${dark ? 0.32 : 0.2}"/><stop offset="1" stop-color="#1f1820" stop-opacity="0"/></radialGradient>`;
    pre = `<ellipse cx="${foot[0] + 3}" cy="${foot[1] + (flat ? -18 : 1.5)}" rx="${f(foot[2] * 1.22)}" ry="${flat ? 30 : f(Math.max(5, foot[2] * 0.24))}" fill="url(#${gid})"/>`;
  }
  const allDefs = defs + extra;
  return `<svg xmlns="http://www.w3.org/2000/svg" class="item-art" data-item="${id.replace(/[^a-z0-9_]/gi, '')}" data-mount="${ITEM_MOUNT[id] || ''}" viewBox="0 0 ${VB} ${VB}" width="${size}" height="${size}" role="img" aria-hidden="true" style="overflow:visible">${allDefs ? `<defs>${allDefs}</defs>` : ''}${pre}${under}${inner}${over}</svg>`;
}

// ───────────────────────── stream stage: seed piles and treats ─────────────────────────
// seedPileSVG(seedId, { fill = 1, size = 64 }) -> a dish with a pile of that food, shrinking with `fill` (0..1).
// treatSVG(treatId, { fill = 1, size = 64 })    -> a stream treat (seed bell, fruit wreath, grub log), eaten down with `fill`.
// Both: 100x80 viewBox, transparent background, flat cut-paper style with a soft offset shadow. Cheap enough to
// redraw whenever a pile shrinks a step (callers should bucket `fill`, e.g. to eighths).
const PILE = {
  mixed_seed: { dish: C.terra, rim: C.terraL, base: '#d9b26b', dots: ['#a23f2c', '#f4e7c8', '#6b4a2e', '#e0a526'] },
  sunflower: { dish: C.woodD, rim: C.wood, base: '#4a4440', dots: ['#2d2826', '#efe6d5', '#2d2826'] },
  nyjer: { dish: C.metalD, rim: C.metal, base: '#3a3330', dots: ['#1f1a18', '#5a4f48'] },
  suet_cake: { dish: C.woodD, rim: C.woodL, base: '#efe0bb', dots: ['#b9873f', '#8a5a2b', '#d6b46a'] },
  nectar: { dish: '#b8463a', rim: '#e47b6e', base: '#f28a7e', dots: [] },
  orange_halves: { dish: C.stoneD, rim: C.stone, base: C.orange, dots: [] },
  mealworms: { dish: '#d8d2c4', rim: C.W, base: '#c9a868', dots: ['#a37e3f'] },
};
function dishSVG(p, inner, size, label) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 80" width="${size}" height="${Math.round(size * 0.8)}" role="img" aria-label="${label}">
<ellipse cx="52" cy="66" rx="40" ry="9" fill="#3b2f2a" opacity=".18"/>
<path d="M10 58 Q12 70 50 71 Q88 70 90 58 Z" fill="${p.dish}" stroke="${C.ink}" stroke-width="1.6" stroke-linejoin="round"/>
<ellipse cx="50" cy="58" rx="40" ry="8" fill="${p.rim}" stroke="${C.ink}" stroke-width="1.6"/>
${inner}</svg>`;
}
export function seedPileSVG(seedId, { fill = 1, size = 64 } = {}) {
  const p = PILE[seedId] || PILE.mixed_seed;
  const fl = Math.max(0, Math.min(1, fill));
  const r = rngFrom('pile' + seedId);
  let inner = '';
  if (fl <= 0.001) inner = `<ellipse cx="50" cy="58" rx="33" ry="5.5" fill="${shade(p.rim, -0.12)}"/>`
    + [0, 1, 2, 3, 4].map(i => `<circle cx="${f(30 + r() * 40)}" cy="${f(56 + r() * 4)}" r="1" fill="${p.dots[0] || p.base}"/>`).join('');
  else if (seedId === 'nectar') {
    const ry = 3 + 4.5 * fl;
    inner = `<ellipse cx="50" cy="58" rx="${f(18 + 16 * fl)}" ry="${f(ry)}" fill="${p.base}" stroke="#a23f2c" stroke-width="1"/>
<ellipse cx="44" cy="${f(57 - ry * 0.3)}" rx="${f(6 + 5 * fl)}" ry="1.4" fill="#fff" opacity=".55"/>
<g transform="translate(74 44)"><path d="M0 14 Q2 6 0 0" stroke="${C.moss}" stroke-width="2" fill="none"/>${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-4" rx="2.6" ry="4.2" fill="#e8574a" stroke="${C.ink}" stroke-width=".8" transform="rotate(${a})"/>`).join('')}<circle r="2" fill="${C.sun}"/></g>`;
  } else if (seedId === 'orange_halves') {
    const n = Math.max(1, Math.ceil(fl * 3));
    const xs = [34, 64, 49].slice(0, n);
    inner = xs.map((x, i) => `<g transform="translate(${x} ${i === 2 ? 49 : 54})"><ellipse rx="13" ry="7.5" fill="${C.orange}" stroke="${C.ink}" stroke-width="1.4"/><ellipse cy="-1.2" rx="10.5" ry="5.4" fill="${C.orangeL}"/>${[0, 45, 90, 135].map(a => `<line x1="0" y1="0" x2="${f(9.5 * Math.cos(a * Math.PI / 180))}" y2="${f(-1.2 + 4.8 * Math.sin(a * Math.PI / 180))}" stroke="#f6dfa8" stroke-width=".9"/>`).join('')}<line x1="-9.5" y1="-1.2" x2="9.5" y2="-1.2" stroke="#f6dfa8" stroke-width=".9"/></g>`).join('');
  } else if (seedId === 'suet_cake') {
    const h = 6 + 20 * fl;
    inner = `<rect x="32" y="${f(57 - h)}" width="36" height="${f(h)}" rx="3" fill="${p.base}" stroke="${C.ink}" stroke-width="1.5"/>
<rect x="32" y="${f(57 - h)}" width="36" height="4" rx="2" fill="#fbf2d8"/>`
      + Array.from({ length: Math.round(4 + 10 * fl) }, () => `<circle cx="${f(35 + r() * 30)}" cy="${f(58 - h + 5 + r() * (h - 7))}" r="${f(0.9 + r() * 0.9)}" fill="${p.dots[Math.floor(r() * p.dots.length)]}"/>`).join('');
  } else if (seedId === 'mealworms') {
    const n = Math.max(1, Math.round(9 * fl));
    inner = `<ellipse cx="50" cy="57" rx="${f(20 + 12 * fl)}" ry="${f(3 + 3 * fl)}" fill="#e9e2d0"/>`
      + Array.from({ length: n }, (_, i) => { const x = 32 + r() * 34, y = 52 + r() * 7 - fl * 4 * (i % 3 === 0 ? 1 : 0), a = r() * 40 - 20;
        return `<path d="M${f(x)} ${f(y)} q3 -3 6 0 t6 0" transform="rotate(${f(a)} ${f(x + 6)} ${f(y)})" stroke="${p.dots[0]}" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M${f(x)} ${f(y)} q3 -3 6 0 t6 0" transform="rotate(${f(a)} ${f(x + 6)} ${f(y)})" stroke="${p.base}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`; }).join('');
  } else {
    const h = 4 + 24 * fl, w = 20 + 14 * fl;
    inner = `<path d="M${f(50 - w)} 58 Q${f(50 - w * 0.55)} ${f(58 - h)} 50 ${f(58 - h)} Q${f(50 + w * 0.55)} ${f(58 - h)} ${f(50 + w)} 58 Z" fill="${p.base}" stroke="${C.ink}" stroke-width="1.4" stroke-linejoin="round"/>`;
    const n = seedId === 'nyjer' ? Math.round(10 + 40 * fl) : Math.round(6 + 22 * fl);
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1, v = r();
      const x = 50 + u * w * 0.85 * (1 - v * 0.7), y = 57 - v * h * (1 - Math.abs(u) * 0.6);
      const col = p.dots[Math.floor(r() * p.dots.length)];
      if (seedId === 'sunflower') inner += `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(r() * 180)})"><ellipse rx="2.6" ry="1.3" fill="#2d2826"/><line x1="-2" x2="2" y1="0" y2="0" stroke="#efe6d5" stroke-width=".5"/></g>`;
      else if (seedId === 'nyjer') inner += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="1.3" ry=".55" transform="rotate(${f(r() * 180)} ${f(x)} ${f(y)})" fill="${col}"/>`;
      else inner += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(1 + r() * 1.1)}" fill="${col}"/>`;
    }
  }
  return dishSVG(p, inner, size, ITEM_LABEL[seedId] || 'seed');
}
const ITEM_LABEL = { mixed_seed: 'mixed seed', sunflower: 'sunflower seed', nyjer: 'nyjer seed', suet_cake: 'suet', nectar: 'nectar', orange_halves: 'orange halves', mealworms: 'mealworms' };
export function treatSVG(treatId, { fill = 1, size = 64 } = {}) {
  const fl = Math.max(0, Math.min(1, fill));
  const r = rngFrom('treat' + treatId);
  const sh = `<ellipse cx="52" cy="70" rx="34" ry="7" fill="#3b2f2a" opacity=".18"/>`;
  let body = '';
  if (treatId === 'seed_bell') {
    const s = 0.45 + 0.55 * fl;
    body = `<path d="M50 4 L50 ${f(68 - 52 * s)}" stroke="${C.kraftD}" stroke-width="1.6"/>
<g transform="translate(50 68) scale(${f(s)})"><path d="M-26 0 Q-26 -30 -14 -42 Q0 -56 14 -42 Q26 -30 26 0 Z" fill="${C.seed}" stroke="${C.ink}" stroke-width="${f(1.6 / s)}"/>
<path d="M-26 0 Q0 6 26 0" fill="none" stroke="${C.kraftD}" stroke-width="${f(3 / s)}"/>
${Array.from({ length: 26 }, () => { const a = r() * 2 - 1, b = r(); return `<circle cx="${f(a * 22 * (0.5 + b * 0.5))}" cy="${f(-4 - b * 40)}" r="1.5" fill="${['#6b4a2e', '#2d2826', '#f4e7c8', '#a23f2c'][Math.floor(r() * 4)]}"/>`; }).join('')}
<path d="M-18 -10 Q0 -14 18 -10" stroke="${C.red}" stroke-width="${f(2.2 / s)}" fill="none"/></g>`;
  } else if (treatId === 'peanut_wreath') {
    const n = Math.max(2, Math.round(9 * fl));
    body = `<circle cx="50" cy="40" r="23" fill="none" stroke="${C.kraftD}" stroke-width="5"/><circle cx="50" cy="40" r="23" fill="none" stroke="${C.kraft}" stroke-width="2" stroke-dasharray="6 4"/>`
      + Array.from({ length: n }, (_, i) => { const a = i / 9 * Math.PI * 2 - Math.PI / 2, x = 50 + 23 * Math.cos(a), y = 40 + 23 * Math.sin(a), rot = a * 180 / Math.PI + 90;
        return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><path d="M-3.6 -7 Q-6 -3.5 -3.4 0 Q-6 3.5 -3.6 7 Q0 10 3.6 7 Q6 3.5 3.4 0 Q6 -3.5 3.6 -7 Q0 -10 -3.6 -7 Z" fill="#d9b277" stroke="${C.ink}" stroke-width="1"/><path d="M-2 -4 h4 M-2 3 h4" stroke="#a8844c" stroke-width=".8"/></g>`; }).join('')
      + `<path d="M50 6 L50 17" stroke="${C.kraftD}" stroke-width="1.6"/><path d="M44 15 Q50 21 56 15" fill="${C.moss}" stroke="${C.ink}" stroke-width="1"/>`;
  } else if (treatId === 'fruit_wreath') {
    const n = Math.max(2, Math.round(10 * fl));
    body = `<circle cx="50" cy="40" r="24" fill="none" stroke="${C.mossD}" stroke-width="7"/><circle cx="50" cy="40" r="24" fill="none" stroke="${C.leaf}" stroke-width="3" stroke-dasharray="4 5"/>`
      + Array.from({ length: n }, (_, i) => { const a = i / 10 * Math.PI * 2 - Math.PI / 2, x = 50 + 24 * Math.cos(a), y = 40 + 24 * Math.sin(a);
        return i % 2 ? `<circle cx="${f(x)}" cy="${f(y)}" r="4" fill="#8e2f4f" stroke="${C.ink}" stroke-width="1"/>`
          : `<g transform="translate(${f(x)} ${f(y)})"><circle r="6.5" fill="${C.orange}" stroke="${C.ink}" stroke-width="1.2"/><circle r="4.6" fill="${C.orangeL}"/><path d="M-4.6 0H4.6M0 -4.6V4.6" stroke="#f6dfa8" stroke-width=".8"/></g>`; }).join('')
      + `<path d="M50 6 L50 16" stroke="${C.kraftD}" stroke-width="1.6"/><path d="M44 14 Q50 20 56 14" fill="${C.red}" stroke="${C.ink}" stroke-width="1"/>`;
  } else {
    const holes = 6, full = Math.round(holes * fl);
    body = `<rect x="14" y="34" width="72" height="30" rx="14" fill="#efe6d5" stroke="${C.ink}" stroke-width="1.6"/>
${[0, 1, 2, 3].map(i => `<path d="M${22 + i * 16} 38 q4 2 0 6" stroke="#2d2826" stroke-width="1.4" fill="none" opacity=".7"/>`).join('')}
<ellipse cx="84" cy="49" rx="6" ry="14.5" fill="${C.woodL}" stroke="${C.ink}" stroke-width="1.4"/><ellipse cx="84" cy="49" rx="3" ry="8" fill="none" stroke="${C.woodD}" stroke-width="1"/>`
      + Array.from({ length: holes }, (_, i) => { const x = 24 + (i % 3) * 18 + (i > 2 ? 9 : 0), y = i > 2 ? 56 : 43;
        return `<ellipse cx="${x}" cy="${y}" rx="4.6" ry="3.6" fill="#5b3a22"/>${i < full ? `<ellipse cx="${x}" cy="${f(y - 0.6)}" rx="3.6" ry="2.6" fill="${C.cream}"/><path d="M${x - 2} ${y - 1} q2 -2 4 0" stroke="#a37e3f" stroke-width="1.2" fill="none"/>` : ''}`; }).join('')
      + `<path d="M30 34 q-6 -10 2 -14" stroke="${C.moss}" stroke-width="2" fill="none"/><ellipse cx="33" cy="20" rx="5" ry="3" fill="${C.leaf}" stroke="${C.ink}" stroke-width=".8"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 80" width="${size}" height="${Math.round(size * 0.8)}" role="img" aria-label="${treatId.replace('_', ' ')}">${sh}${body}</svg>`;
}

// ───────────────────────── feeder cam: vessels, foods, supports, decor, critters ─────────────────────────
// The live cam is an eye-level shot built from three depth layers (see studio.js): a blurred location backdrop
// (scenery.js camBackdropSVG), the BACK layer (a shelf or branch, vessels at CAM.back.s scale) and the FRONT layer
// (vessels on a step, log, stumps or plank). Both editable layers come from camLayerSVG() in one 400x300 viewBox.
//
//   CAM                                        -> {W, H, top}: the 400x300 scene; the cam frame crops its top `top` units
//   camSlotPos(stage, k) / camSlotBox(stage, k) -> where slot k is drawn {x, y, s, layer} / its tap box {x, y, w, h}
//   camDecorPos(stage, k)                      -> where decor spot k is drawn {x, y, s, layer}
//   camBirdW(size, s)                          -> how wide a bird ('s' | 'm' | 'l') is drawn on a layer of scale s
//   Every setup has its own close, eye-level framing (VIEW below): one vessel fills the frame on the Porch Step, and
//   each tier stands on its own dominant support (porch step, fallen mossy log, two stumps, a plank, a giant log).
//   camFoodSVG(cell, { fill, size })           -> a standalone icon of a nook of that food (setup chips)
//   camFoodG(cell, fill, w, seed)              -> <g> of a food pile, base centred on (0,0), w wide (scene use)
//   vesselSVG(vesselId, { size, nooks, foods, roof }) -> a standalone vessel card icon (foods: [{cell, fill}] per nook)
//   vesselNooks(vesselId, nooks)               -> [{x, y, w}] nook points in the vessel's own coords (base centre at 0,0)
//   camLayerSVG({ stage, layer, vessels, foods, roofs, decor, sign, tod, select }) -> the layer's <svg> (piles in <g data-pile="spot">)
//   camSpotPoint(stage, vessels, spot)         -> {x, y, s, layer}: where a bird stands on that nook, in scene coords
//   camFoodInner(cell, fill, w, seed)          -> the inside of a <g data-pile> (for redrawing a pile as it is eaten)
//   decorSVG(decorId, { size, sign })          -> a standalone decor icon
//   critterSVG(kind, { size, pose, flip })     -> a squirrel or chipmunk sticker ('sit' | 'nibble' | 'leap'), 120x120 box, feet at (60,104)
//   roofBirdSVG(birdSvgString | null)          -> nothing; pass a bird's birdSVG(..., {pose:'fly'}) as `roofs[k]` and it is carved onto the hopper
export const CAM = { W: 400, H: 300, top: 50, front: { y: 272, s: 1 }, back: { y: 166, s: 0.62 } };   // front/back: legacy defaults; see camSlotPos
const INKC = '#3b2f2a';
const ink = (w = 1.4) => `stroke="${INKC}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
let CUID = 0;

// ---- food in a nook ----
const FOOD_TINT = { mixed_seed: '#d9b26b', sunflower: '#45403c', nyjer: '#2a2722', suet_cake: '#f1e3bf', nectar: '#e8574a', orange_halves: C.orange, mealworms: '#d6ab5e' };
/** A food pile, base centred at (0,0), `w` wide, shrinking with fill 0..1. Each food has its own shape and colour. */
export function camFoodG(cell, fill = 1, w = 34, seed = 'x') {
  return `<g>${camFoodInner(cell, fill, w, seed)}</g>`;
}
export function camFoodInner(cell, fill = 1, w = 34, seed = 'x') {
  if (!cell) return '';
  const fl = Math.max(0, Math.min(1, fill));
  const r = rngFrom('nook' + seed + (cell.treatId || cell.seedId));
  const hw = w / 2;
  if (cell.treatId) {
    if (fl <= 0.01) return `<ellipse cx="0" cy="-1" rx="${f(hw * 0.6)}" ry="2" fill="#6b4a2e" opacity=".5"/>`;
    // the shop's treat art, scaled into the nook (it is drawn standing on y=70 of a 100x80 box)
    const tw = w * 1.6, th = tw * 0.8;
    return `<svg x="${f(-tw / 2)}" y="${f(-th * 0.86)}" width="${f(tw)}" height="${f(th)}" viewBox="0 0 100 80" overflow="visible">${treatSVG(cell.treatId, { fill: fl, size: 100 }).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</svg>`;
  }
  const id = cell.seedId;
  if (fl <= 0.01) {
    let o = '';
    for (let i = 0; i < 5; i++) o += `<circle cx="${f((r() * 2 - 1) * hw * 0.7)}" cy="${f(-1 - r() * 2)}" r="${f(w / 30)}" fill="${FOOD_TINT[id] || '#6b4a2e'}" opacity=".8"/>`;
    return o;
  }
  // A heap is the eye candy of a feeder cam: it stands proud of the rim and spills over it, and every food has its own
  // silhouette, colour and grain so the piles are told apart at a glance (1 heap: a low pile, 3 heaps: a tall mound).
  const s = w / 34;
  const h = w * (0.2 + 0.4 * fl), ww = hw * (0.9 + 0.46 * fl);   // low, wide and generous: a heap, never a cone a bird would vanish behind
  const mound = (col, hh = h, wq = ww, peak = 0.7) => `<path d="M${f(-wq)} 0 Q${f(-wq * peak)} ${f(-hh)} 0 ${f(-hh)} Q${f(wq * peak)} ${f(-hh)} ${f(wq)} 0 Z" fill="${col}" ${ink(1.1)}/>`;
  // points spread over the visible face of a mound, biggest near the top so the grain reads
  const inMound = (n, fn, hh = h, wq = ww) => { let o = ''; for (let i = 0; i < n; i++) { const u = r() * 2 - 1, v = r(); o += fn(u * wq * 0.86 * (1 - v * 0.5), -v * hh * (1 - Math.abs(u) * 0.5) * 0.92 - 1.2 * s, v); } return o; };
  const spillAt = (n, fn) => { let o = ''; if (fl < 0.55) return o; for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1; o += fn(side * ww * (0.92 + r() * 0.42), -r() * 2.2 * s); } return o; };
  const seedTear = (x, y, len, col, stripe, rot) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"><path d="M${f(-len / 2)} 0 Q${f(-len * 0.05)} ${f(-len * 0.46)} ${f(len / 2)} 0 Q${f(-len * 0.05)} ${f(len * 0.46)} ${f(-len / 2)} 0 Z" fill="${col}"/>`
    + (stripe ? `<path d="M${f(-len * 0.3)} ${f(-len * 0.12)} Q${f(len * 0.05)} ${f(-len * 0.12)} ${f(len * 0.36)} ${f(-len * 0.02)} M${f(-len * 0.3)} ${f(len * 0.12)} Q${f(len * 0.05)} ${f(len * 0.12)} ${f(len * 0.36)} ${f(len * 0.02)}" stroke="${stripe}" stroke-width="${f(0.42 * s)}" fill="none" opacity=".8"/>` : '') + '</g>';
  if (id === 'mixed_seed') {
    // a golden mound of millet with red milo, black sunflower and yellow cracked corn in it
    const millet = (x, y) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(1.25 * s)}" fill="#f3e2b0" stroke="#b8924f" stroke-width="${f(0.35 * s)}"/>`;
    let o = mound('#e1bd72');
    o += inMound(Math.round(16 + 22 * fl), millet);
    o += inMound(Math.round(4 + 6 * fl), (x, y) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(1.5 * s)}" fill="#a2402a" stroke="#6e2a1b" stroke-width="${f(0.35 * s)}"/>`);
    o += inMound(Math.round(3 + 5 * fl), (x, y) => `<path d="M${f(x - 1.6 * s)} ${f(y + 1 * s)} l${f(1.4 * s)} ${f(-2.4 * s)} l${f(1.9 * s)} ${f(1.2 * s)} Z" fill="#f2b52c"/>`);
    o += inMound(Math.round(3 + 4 * fl), (x, y) => seedTear(x, y, 5 * s, '#25201d', '#e9e2d2', r() * 180));
    return o + spillAt(8, (x, y) => (r() < 0.5 ? millet(x, y) : `<circle cx="${f(x)}" cy="${f(y)}" r="${f(1.4 * s)}" fill="#a2402a"/>`));
  }
  if (id === 'sunflower') {
    // a rounded heap of big striped black-and-white seeds, shell bits at the foot
    let o = mound('#4a4441');
    o += inMound(Math.round(14 + 20 * fl), (x, y) => seedTear(x, y, (6.2 + r() * 1.6) * s, r() < 0.82 ? '#1d1917' : '#5d5650', '#bdb5a6', r() * 180));
    return o + spillAt(8, (x, y) => (r() < 0.6 ? seedTear(x, y, 5.4 * s, '#1d1917', '#f1ece0', r() * 180) : `<path d="M${f(x)} ${f(y)} l${f(2.4 * s)} ${f(-1 * s)} l${f(0.4 * s)} ${f(1.4 * s)} Z" fill="#cfc7b6"/>`));
  }
  if (id === 'nyjer') {
    // fine black seed poured into a soft dune, like sand, with olive glints and a glossy sheen
    const hh = h * 0.95, wq = ww * 0.96;
    let o = `<path d="M${f(-wq)} 0 Q${f(-wq * 0.55)} ${f(-hh * 0.9)} 0 ${f(-hh)} Q${f(wq * 0.55)} ${f(-hh * 0.9)} ${f(wq)} 0 Z" fill="#221e1a" ${ink(1.1)}/>`;
    o += `<path d="M${f(-wq * 0.14)} ${f(-hh * 0.86)} Q${f(-wq * 0.34)} ${f(-hh * 0.42)} ${f(-wq * 0.62)} ${f(-hh * 0.12)}" stroke="#9a9567" stroke-width="${f(1.4 * s)}" fill="none" opacity=".75" stroke-linecap="round"/>`;
    for (let i = 0; i < Math.round(30 + 40 * fl); i++) { const v = r(), u = (r() * 2 - 1) * (1 - v) * 0.9; o += `<rect x="${f(u * wq)}" y="${f(-v * hh * 0.95 - 0.6 * s)}" width="${f(1.3 * s)}" height="${f(0.55 * s)}" rx="${f(0.25 * s)}" fill="${r() < 0.35 ? '#b4ab72' : '#0f0d0b'}"/>`; }
    return o + spillAt(12, (x, y) => `<rect x="${f(x)}" y="${f(y)}" width="${f(1.3 * s)}" height="${f(0.55 * s)}" fill="#14110f"/>`);
  }
  if (id === 'suet_cake') {
    // crumbly suet nuggets heaped in the nook: pale rounded lumps studded with seed and berry bits
    const n = fl > 0.66 ? 6 : fl > 0.33 ? 4 : 2, lumps = [[-0.42, 0, 1], [0.4, 0, 0.95], [0, 0, 1.05], [-0.2, -0.55, 0.9], [0.24, -0.5, 0.88], [0.02, -1, 0.8]].slice(0, n).sort((p, q) => q[1] - p[1]);
    const u = w * 0.2;
    let o = '';
    for (const [x, y, k] of lumps) {
      const cx = x * hw * 1.05, cy = y * u * 1.15 - u * 0.62 * k, rx = u * 0.82 * k, ry = u * 0.62 * k;
      o += `<path d="M${f(cx - rx)} ${f(cy + ry * 0.2)} Q${f(cx - rx)} ${f(cy - ry)} ${f(cx)} ${f(cy - ry)} Q${f(cx + rx * 1.05)} ${f(cy - ry * 0.9)} ${f(cx + rx)} ${f(cy + ry * 0.3)} Q${f(cx)} ${f(cy + ry * 1.05)} ${f(cx - rx)} ${f(cy + ry * 0.2)} Z" fill="#f1e3bf" ${ink(1)}/>`
        + `<path d="M${f(cx - rx * 0.6)} ${f(cy - ry * 0.55)} q${f(rx * 0.5)} ${f(-ry * 0.3)} ${f(rx * 0.9)} 0" stroke="#fff8e4" stroke-width="${f(1.4 * s)}" fill="none"/>`;
      for (let i = 0; i < 3; i++) { const c = ['#b9873f', '#8a5a2b', '#a23f2c', '#e0a526'][Math.floor(r() * 4)]; o += `<ellipse cx="${f(cx + (r() - 0.5) * rx * 1.2)}" cy="${f(cy + (r() - 0.6) * ry)}" rx="${f(s * 1.1)}" ry="${f(s * 0.8)}" fill="${c}"/>`; }
    }
    return o + spillAt(4, (x, y) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(1.3 * s)}" fill="#efe0b8" stroke="#c9b38a" stroke-width="${f(0.4 * s)}"/>`);
  }
  if (id === 'nectar') {
    // sugar water in a little clay saucer, with a paper flower stuck beside it
    const lr = hw * 0.95;
    return `<path d="M${f(-lr)} ${f(-5 * s)} Q${f(-lr * 0.8)} 0 0 0 Q${f(lr * 0.8)} 0 ${f(lr)} ${f(-5 * s)} Z" fill="${C.terra}" ${ink(1.1)}/>`
      + `<ellipse cx="0" cy="${f(-5 * s)}" rx="${f(lr)}" ry="${f(3.6 * s)}" fill="${C.terraL}" ${ink(1)}/>`
      + `<ellipse cx="0" cy="${f(-5.3 * s)}" rx="${f(lr * (0.45 + 0.45 * fl))}" ry="${f(2.6 * s * (0.5 + 0.5 * fl))}" fill="#ef4f45"/>`
      + `<ellipse cx="${f(-lr * 0.25)}" cy="${f(-6 * s)}" rx="${f(lr * 0.25 * fl + 1)}" ry="${f(0.7 * s)}" fill="#fff" opacity=".8"/>`
      + `<g transform="translate(${f(lr * 0.8)} ${f(-12 * s)}) scale(${f(s * 1.1)})"><path d="M0 8 Q1 3 0 0" stroke="${C.moss}" stroke-width="1.6" fill="none"/>${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-3.4" rx="2.3" ry="3.6" fill="#e8574a" stroke="${INKC}" stroke-width=".6" transform="rotate(${a})"/>`).join('')}<circle r="1.7" fill="${C.sun}"/></g>`;
  }
  if (id === 'orange_halves') {
    // big juicy halves tipped toward the lens: rind, pith ring, segments
    const n = fl > 0.6 ? 2 : 1, rr = hw * (n === 2 ? 0.72 : 0.86);
    let o = '';
    for (let i = 0; i < n; i++) {
      const x = n === 2 ? (i ? rr * 0.78 : -rr * 0.78) : 0, y = n === 2 && i ? -1.5 * s : 0, tilt = n === 2 ? (i ? 8 : -8) : 0;
      let seg = '';
      for (let a = 0; a < 8; a++) { const t = a * Math.PI / 4; seg += `<line x1="0" y1="0" x2="${f(Math.cos(t) * rr * 0.78)}" y2="${f(Math.sin(t) * rr * 0.62)}" stroke="#fbe3b0" stroke-width="${f(0.9 * s)}"/>`; }
      o += `<g transform="translate(${f(x)} ${f(y)}) rotate(${tilt})"><path d="M${f(-rr)} ${f(-rr * 0.75)} Q${f(-rr)} ${f(rr * 0.05)} 0 ${f(rr * 0.05)} Q${f(rr)} ${f(rr * 0.05)} ${f(rr)} ${f(-rr * 0.75)} Z" fill="#e8781f" ${ink(1.1)}/>`
        + `<g transform="translate(0 ${f(-rr * 0.75)})"><ellipse rx="${f(rr)}" ry="${f(rr * 0.78)}" fill="#fff3d6" ${ink(1)}/><ellipse rx="${f(rr * 0.86)}" ry="${f(rr * 0.66)}" fill="${C.orange}"/>${seg}<ellipse rx="${f(rr * 0.12)}" ry="${f(rr * 0.1)}" fill="#fff3d6"/>`
        + `<ellipse cx="${f(-rr * 0.35)}" cy="${f(-rr * 0.3)}" rx="${f(rr * 0.22)}" ry="${f(rr * 0.1)}" fill="#fff" opacity=".45"/></g></g>`;
    }
    return o;
  }
  if (id === 'mealworms') {
    // a wriggly golden tangle on a bed of bran, a couple escaping over the rim
    let o = mound('#c99a5c', h * 0.62, ww);
    const worm = (x, y, a, len) => {
      const d = `M${f(-len / 2)} 0 q${f(len / 4)} ${f(-len * 0.28)} ${f(len / 2)} 0 t${f(len / 2)} 0`;
      let seg = '';
      for (let k = 1; k < 5; k++) seg += `<circle cx="${f(-len / 2 + len * k / 5)}" cy="${f(k % 2 ? -len * 0.14 : len * 0.12)}" r="${f(0.45 * s)}" fill="#8a5a24"/>`;
      return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(a)})"><path d="${d}" stroke="#7a4f22" stroke-width="${f(3.6 * s)}" fill="none" stroke-linecap="round"/><path d="${d}" stroke="#e9bf6c" stroke-width="${f(2.3 * s)}" fill="none" stroke-linecap="round"/>${seg}</g>`;
    };
    o += inMound(Math.round(6 + 10 * fl), (x, y) => worm(x, y, r() * 90 - 45, (8 + r() * 3) * s), h * 0.8);
    return o + spillAt(3, (x, y) => worm(x, y - 1.5 * s, r() * 40 - 20, 8 * s));
  }
  return mound('#d9b26b');
}
/** A standalone icon of a nook of food (for the food chips). */
export function camFoodSVG(cell, { fill = 1, size = 40 } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-24 -30 48 36" width="${size}" height="${Math.round(size * 0.75)}" aria-hidden="true" style="overflow:visible"><ellipse cx="0" cy="1" rx="19" ry="3.5" fill="#3b2f2a" opacity=".15"/>${camFoodInner(cell, fill, 34, 'chip')}</svg>`;
}

// ---- vessels (local coords: base centre at 0,0, up is negative y) ----
const BIG_STEP = n => (n >= 4 ? 30 : 38);
const bigW = n => (n >= 4 ? 154 : 136);
function nookXs(n) { const st = BIG_STEP(n); return Array.from({ length: n }, (_, j) => (j - (n - 1) / 2) * st); }
// each draw returns { back, front, nooks: [{x, y, w}] }: back is drawn behind the food, front over the food's foot
const VESSEL_DRAW = {
  bark_canoe(n) {
    const W = bigW(n), a = W / 2;
    const xs = nookXs(n);
    let marks = '';
    const r = rngFrom('canoe' + n);
    for (let i = 0; i < 9; i++) { const x = -a + 20 + r() * (W - 40), y = -7 - r() * 7; marks += `<path d="M${f(x)} ${f(y)} h${f(4 + r() * 6)}" stroke="#2d2826" stroke-width="1.6" stroke-linecap="round"/>`; }
    return {
      back: `<path d="M${f(-a - 8)} -32 Q${f(-a + 2)} -6 ${f(-a + 24)} -2 L${f(a - 24)} -2 Q${f(a - 2)} -6 ${f(a + 8)} -32 Q${f(a - 6)} -22 ${f(a - 20)} -22 L${f(-a + 20)} -22 Q${f(-a + 6)} -22 ${f(-a - 8)} -32 Z" fill="#f4efe2" ${ink()}/>`
        + `<ellipse cx="0" cy="-22" rx="${f(a - 18)}" ry="6" fill="#7a5434" ${ink(1.1)}/>`
        + `<path d="M${f(-a - 8)} -32 q6 -6 10 2" fill="none" ${ink(1.2)}/><path d="M${f(a + 8)} -32 q-6 -6 -10 2" fill="none" ${ink(1.2)}/>`,
      front: `<path d="M${f(-a + 16)} -22 Q0 -14 ${f(a - 16)} -22 L${f(a - 20)} -15 Q0 -4 ${f(-a + 20)} -15 Z" fill="#f4efe2" ${ink(1.1)}/>${marks}`
        + `<path d="M${f(-a + 30)} -4 Q0 2 ${f(a - 30)} -4" stroke="#c9bfa8" stroke-width="2" fill="none"/>`,
      nooks: xs.map(x => ({ x, y: -19, w: 30 })),
    };
  },
  river_dish(n) {
    const W = bigW(n) + 6, a = W / 2, xs = nookXs(n);
    return {
      back: `<path d="M${f(-a)} -6 Q${f(-a - 4)} -24 ${f(-a + 22)} -26 L${f(a - 22)} -26 Q${f(a + 4)} -24 ${f(a)} -6 Q${f(a - 10)} 2 0 1 Q${f(-a + 10)} 2 ${f(-a)} -6 Z" fill="#b6b1a3" ${ink()}/>`
        + `<ellipse cx="0" cy="-17" rx="${f(a - 12)}" ry="6.5" fill="#8e887b"/>`
        + `<path d="M${f(-a + 14)} -22 q8 -3 16 -1" stroke="#d4d0c4" stroke-width="2" fill="none"/>`,
      front: `<path d="M${f(-a + 8)} -16 Q0 -7 ${f(a - 8)} -16 L${f(a - 4)} -9 Q0 1 ${f(-a + 4)} -9 Z" fill="#b6b1a3" ${ink(1.1)}/>`
        + `<ellipse cx="${f(-a + 20)}" cy="-6" rx="7" ry="2.6" fill="${C.moss}" opacity=".85"/><ellipse cx="${f(a - 34)}" cy="-5" rx="5" ry="2" fill="${C.leaf}" opacity=".8"/>`,
      nooks: xs.map(x => ({ x, y: -15, w: 30 })),
    };
  },
  fox_trough(n) {
    const W = bigW(n), a = W / 2, xs = nookXs(n).map(x => x + 6);
    const fox = '#d9773f', foxD = '#b85a2a';
    return {
      back: `<path d="M${f(-a + 4)} -8 Q${f(-a + 2)} -40 ${f(-a + 30)} -40 L${f(a - 20)} -40 Q${f(a + 2)} -38 ${f(a)} -14 Q${f(a - 4)} 0 ${f(a - 26)} 0 L${f(-a + 18)} 0 Q${f(-a + 4)} 0 ${f(-a + 4)} -8 Z" fill="${fox}" ${ink()}/>`
        + `<ellipse cx="6" cy="-36" rx="${f(a - 22)}" ry="6" fill="#6b3f22" ${ink(1)}/>`
        // head resting on the left end
        + `<g transform="translate(${f(-a + 6)} -26)"><path d="M-6 -12 L-2 -26 L6 -13 Z" fill="${fox}" ${ink(1.1)}/><path d="M8 -12 L14 -25 L18 -10 Z" fill="${fox}" ${ink(1.1)}/><path d="M-2 -15 L-1 -21 L3 -15 Z" fill="#3b2f2a"/>`
        + `<path d="M-16 4 Q-18 -14 4 -14 Q20 -13 20 2 Q20 14 2 14 Q-12 14 -16 4 Z" fill="${fox}" ${ink(1.2)}/><path d="M-17 4 Q-10 12 2 12 Q-2 6 -6 2 Z" fill="${C.W}"/>`
        + `<circle cx="-17" cy="3" r="2.4" fill="#2d2826"/><path d="M-6 -3 q3 2 6 0" stroke="#2d2826" stroke-width="1.4" fill="none"/><path d="M8 -4 q3 2 6 0" stroke="#2d2826" stroke-width="1.4" fill="none"/></g>`,
      front: `<path d="M${f(-a + 22)} -36 Q6 -28 ${f(a - 14)} -36 L${f(a - 14)} -30 Q6 -22 ${f(-a + 22)} -30 Z" fill="${fox}" ${ink(1)}/>`
        // the tail curled round the front with a white tip
        + `<path d="M${f(a - 6)} -8 Q${f(a + 14)} -4 ${f(a - 4)} 4 Q${f(a - 40)} 10 ${f(a - 60)} 2 Q${f(a - 40)} 0 ${f(a - 14)} -4 Z" fill="${foxD}" ${ink(1.1)}/><path d="M${f(a - 60)} 2 Q${f(a - 52)} -2 ${f(a - 44)} 0 Q${f(a - 50)} 6 ${f(a - 60)} 2 Z" fill="${C.W}" ${ink(0.9)}/>`
        + `<path d="M${f(-a + 30)} -14 q10 -3 20 0" stroke="${foxD}" stroke-width="1.6" fill="none"/>`,
      nooks: xs.map(x => ({ x, y: -33, w: 30 })),
    };
  },
  walnut_row(n) {
    const W = bigW(n), a = W / 2, xs = nookXs(n);
    const sw = n >= 4 ? 13.5 : 16;
    let back = `<path d="M${f(-a - 6)} -6 Q0 -2 ${f(a + 6)} -7" stroke="#6b4a2e" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M${f(a - 4)} -7 l10 -8 m-6 4 l8 2" stroke="#6b4a2e" stroke-width="2.4" fill="none" stroke-linecap="round"/><ellipse cx="${f(a + 12)}" cy="-16" rx="5" ry="2.6" fill="${C.leaf}" ${ink(0.8)}/>`;
    let front = '';
    for (const x of xs) {
      back += `<path d="M${f(x - sw)} -16 Q${f(x - sw)} 0 ${f(x)} 0 Q${f(x + sw)} 0 ${f(x + sw)} -16 Z" fill="#a0703f" ${ink(1.2)}/><ellipse cx="${f(x)}" cy="-16" rx="${f(sw)}" ry="4.2" fill="#5a3a22" ${ink(1)}/>`;
      front += `<path d="M${f(x - sw)} -16 Q${f(x)} -10 ${f(x + sw)} -16 L${f(x + sw - 1)} -12 Q${f(x)} -5 ${f(x - sw + 1)} -12 Z" fill="#a0703f" ${ink(1)}/>`
        + `<path d="M${f(x - sw * 0.6)} -7 q3 3 6 0 m3 -1 q3 3 6 0" stroke="#7a522b" stroke-width="1.1" fill="none"/>`;
    }
    return { back, front, nooks: xs.map(x => ({ x, y: -14, w: sw * 1.7 })) };
  },
  hedgehog_log(n) {
    const W = bigW(n), a = W / 2, xs = nookXs(n).map(x => x + 6);
    const top = x => -46 + Math.pow(Math.abs(x - 6) / a, 2) * 20;
    const r = rngFrom('hog' + n);
    let scales = '';
    for (let row = 0; row < 4; row++) for (let i = 0; i < 9; i++) {
      const x = -a + 22 + i * (W - 34) / 8 + (row % 2) * 6, yb = top(x) + 8 + row * 9;
      if (yb > -6) continue;
      scales += `<path d="M${f(x - 6)} ${f(yb)} Q${f(x)} ${f(yb - 9 - r() * 2)} ${f(x + 6)} ${f(yb)}" fill="${row % 2 ? '#a5784c' : '#8e6340'}" ${ink(0.9)}/>`;
    }
    return {
      back: `<path d="M${f(-a + 12)} 0 Q${f(-a + 4)} -44 ${f(6)} -48 Q${f(a + 4)} -44 ${f(a)} 0 Z" fill="#7a5638" ${ink()}/>${scales}`
        + `<g transform="translate(${f(-a + 10)} -14)"><path d="M6 -14 Q-12 -10 -22 2 Q-10 10 8 8 Z" fill="#c9a072" ${ink(1.1)}/><circle cx="-22" cy="1" r="3" fill="#2d2826"/><circle cx="-4" cy="-4" r="2.1" fill="#2d2826"/><circle cx="-3.4" cy="-4.6" r=".7" fill="#fff"/></g>`
        + `<ellipse cx="${f(-a + 30)}" cy="0" rx="7" ry="3" fill="#6b4a2e" ${ink(0.9)}/><ellipse cx="${f(a - 16)}" cy="0" rx="7" ry="3" fill="#6b4a2e" ${ink(0.9)}/>`,
      front: xs.map(x => `<path d="M${f(x - 15)} ${f(top(x) + 6)} Q${f(x - 9)} ${f(top(x) - 1)} ${f(x - 3)} ${f(top(x) + 6)} Q${f(x + 3)} ${f(top(x) - 1)} ${f(x + 9)} ${f(top(x) + 6)} Q${f(x + 13)} ${f(top(x) + 1)} ${f(x + 16)} ${f(top(x) + 6)}" fill="#a5784c" ${ink(0.9)}/>`).join(''),
      nooks: xs.map(x => ({ x, y: top(x) + 4, w: 28 })),
    };
  },
  turtle_basin(n) {
    const W = bigW(n), a = W / 2, xs = nookXs(n).map(x => x - 4);
    let hex = '';
    for (let i = 0; i < 7; i++) { const x = -a + 26 + i * (W - 56) / 6; hex += `<path d="M${f(x - 7)} -10 l4 -6 h7 l4 6 l-4 6 h-7 Z" fill="#848b74" ${ink(0.8)}/>`; }
    return {
      back: `<g transform="translate(${f(a - 4)} -14)"><path d="M-6 -6 Q8 -18 18 -8 Q22 2 8 6 Q-2 6 -6 -6 Z" fill="#a3a98f" ${ink(1.1)}/><path d="M6 -8 q3 2 6 0" stroke="#2d2826" stroke-width="1.3" fill="none"/><path d="M10 0 q3 2 5 -1" stroke="#2d2826" stroke-width="1" fill="none"/></g>`
        + `<ellipse cx="${f(-a + 22)}" cy="-1" rx="10" ry="4" fill="#a3a98f" ${ink(1)}/><ellipse cx="${f(a - 30)}" cy="-1" rx="10" ry="4" fill="#a3a98f" ${ink(1)}/>`
        + `<path d="M${f(-a + 8)} -6 Q${f(-a + 6)} -32 0 -34 Q${f(a - 6)} -32 ${f(a - 8)} -6 Q0 2 ${f(-a + 8)} -6 Z" fill="#9aa18a" ${ink()}/>`
        + `<ellipse cx="0" cy="-27" rx="${f(a - 20)}" ry="6" fill="#6c725f" ${ink(1)}/>`,
      front: `<path d="M${f(-a + 14)} -27 Q0 -19 ${f(a - 14)} -27 L${f(a - 10)} -18 Q0 -8 ${f(-a + 10)} -18 Z" fill="#9aa18a" ${ink(1)}/>${hex}`
        + `<ellipse cx="${f(-a + 34)}" cy="-30" rx="6" ry="2.2" fill="${C.moss}" opacity=".9"/>`,
      nooks: xs.map(x => ({ x, y: -24, w: 30 })),
    };
  },
  // small, one nook
  clay_pot() {
    return {
      back: `<path d="M-26 -8 L-22 -34 L14 -40 L18 -2 Z" fill="${C.terra}" ${ink()}/><path d="M-22 -33 L14 -39" stroke="${C.terraL}" stroke-width="2.4"/>`
        + `<ellipse cx="17" cy="-21" rx="7" ry="20" fill="#9a5434" ${ink(1.2)}/><ellipse cx="18" cy="-21" rx="4.6" ry="16" fill="#6b3a22"/>`,
      front: `<path d="M17 -41 Q26 -21 17 -1" stroke="${C.terraL}" stroke-width="4" fill="none"/><path d="M17 -41 Q26 -21 17 -1" fill="none" ${ink(1)}/>`
        + `<path d="M-14 -16 q6 -3 12 -1" stroke="#a65d3b" stroke-width="1.4" fill="none"/>`,
      nooks: [{ x: 10, y: -2, w: 34 }],
    };
  },
  roof_hopper() {
    // a little plank hopper house: a seed window in its front, a tray lip at its foot where the seed spills out, a
    // steep roof of overlapping bark shingles, and up on the ridge a small carved, hand-painted wooden bird on a peg
    // bark shingles in three staggered rows, clipped to the roof's triangle
    let shingles = '';
    for (let row = 0; row < 3; row++) {
      const y = -59 + row * 6.5, half = 6 + row * 9;
      for (let x0 = -half - (row % 2) * 4; x0 < half; x0 += 9) shingles += `<path d="M${x0} ${y} q4.5 4 9 0 l0 6.5 q-4.5 3.5 -9 0 Z" fill="${(row + Math.round(x0)) % 2 ? '#7a5434' : '#8a6542'}" stroke="#4f3a26" stroke-width=".8"/>`;
    }
    return {
      back: `<clipPath id="hopRoof"><path d="M-28 -43 L0 -63.5 L28 -43 L28 -39 L-28 -39 Z"/></clipPath><rect x="-17" y="-46" width="34" height="40" fill="#d8b384" ${ink(1.2)}/><path d="M-6 -46 v40 M6 -46 v40" stroke="#b78f5e" stroke-width="1.1"/>`
        + `<rect x="-10" y="-38" width="20" height="18" rx="2" fill="#5c3b22" ${ink(1)}/><rect x="-8.5" y="-36.5" width="17" height="15" rx="1.5" fill="#e3c58b"/>`
        + `<path d="M-8 -26 q3 -3 6 0 t6 0 t5 0" stroke="#a8823e" stroke-width="2" fill="none"/><path d="M-8 -31 q4 -2 8 0 t8 0" stroke="#c7a15a" stroke-width="1.6" fill="none"/>`
        + `<path d="M-30 -44 L0 -66 L30 -44 L26 -42 L0 -61 L-26 -42 Z" fill="#6b4a2e" ${ink(1.2)}/>`
        + `<path d="M-28 -44 L0 -64 L28 -44 L28 -39 L-28 -39 Z" fill="#8a6542" ${ink(1.1)}/><g clip-path="url(#hopRoof)">${shingles}</g>`
        + `<path d="M-30 -44 L0 -66 L30 -44" fill="none" ${ink(1.4)}/><path d="M-3 -66 h6" stroke="#4f3a26" stroke-width="3" stroke-linecap="round"/>`
        + `<path d="M0 -66 v-6" stroke="#6b4a2e" stroke-width="2.6" stroke-linecap="round"/>`,
      front: `<path d="M-24 -9 L24 -9 L22 -1 Q0 3 -22 -1 Z" fill="#a8784a" ${ink(1.1)}/><path d="M-24 -9 L24 -9" stroke="#cfa06a" stroke-width="2"/>`
        + `<path d="M-15 -4 h8 m6 0 h10" stroke="#7d5a3c" stroke-width="1"/>`,
      nooks: [{ x: 0, y: -8, w: 26 }],
      roof: { x: 0, y: -71 },
    };
  },
  coconut_cup() {
    return {
      back: `<path d="M-14 0 L-4 -22 M14 0 L4 -22 M0 2 L0 -20" stroke="#6b4a2e" stroke-width="3" stroke-linecap="round"/>`
        + `<path d="M-22 -30 Q-20 -8 0 -8 Q20 -8 22 -30 Z" fill="#6e4a2e" ${ink()}/><ellipse cx="0" cy="-30" rx="22" ry="6" fill="#f3ecdc" ${ink(1.1)}/><ellipse cx="0" cy="-30" rx="18" ry="4.4" fill="#5c3b22"/>`,
      front: `<path d="M-22 -30 Q0 -22 22 -30 L20 -26 Q0 -17 -20 -26 Z" fill="#f3ecdc" ${ink(1)}/>`
        + `<path d="M-14 -18 l3 2 m4 -1 l2 3 m5 -3 l2 2 m4 -3 l3 2" stroke="#4a301c" stroke-width="1" fill="none"/>`,
      nooks: [{ x: 0, y: -27, w: 30 }],
    };
  },
  seashell_dish() {
    let ridges = '';
    for (let i = -4; i <= 4; i++) ridges += `<path d="M${i * 1.4} 2 L${i * 6.2} -16" stroke="#d9a891" stroke-width="1.3"/>`;
    return {
      back: `<path d="M-30 -10 Q-28 -24 0 -26 Q28 -24 30 -10 Q20 2 0 3 Q-20 2 -30 -10 Z" fill="#f6dccb" ${ink()}/>${ridges}<path d="M-6 2 L0 8 L6 2 Z" fill="#e8bda6" ${ink(1)}/>`,
      front: `<path d="M-26 -10 Q0 -2 26 -10 L24 -6 Q0 4 -24 -6 Z" fill="#f6dccb" ${ink(1)}/>`,
      nooks: [{ x: 0, y: -9, w: 34 }],
    };
  },
  owl_basket() {
    let weave = '';
    for (let y = -50; y < -2; y += 6) weave += `<path d="M-20 ${y} Q0 ${y + 3} 20 ${y}" stroke="#a5824e" stroke-width="1.2" fill="none"/>`;
    return {
      back: `<path d="M-22 0 Q-28 -30 -16 -50 L-15 -57 L-7 -52 Q0 -54 7 -52 L15 -57 L16 -50 Q28 -30 22 0 Z" fill="#cfa76b" ${ink()}/><path d="M-8 -30 q8 4 16 0" stroke="#a5824e" stroke-width="1.2" fill="none"/>${weave}`
        + `<circle cx="-8" cy="-42" r="7" fill="#f3e6c8" ${ink(1)}/><circle cx="8" cy="-42" r="7" fill="#f3e6c8" ${ink(1)}/><circle cx="-7" cy="-42" r="3" fill="#2d2826"/><circle cx="7" cy="-42" r="3" fill="#2d2826"/>`
        + `<path d="M-3 -35 L0 -30 L3 -35 Z" fill="${C.orange}" ${ink(0.8)}/><ellipse cx="0" cy="-17" rx="13" ry="9" fill="#4a3018" ${ink(1.1)}/>`,
      front: `<path d="M-14 -16 Q0 -8 14 -16 L14 -10 Q0 -3 -14 -10 Z" fill="#cfa76b" ${ink(1)}/>`,
      nooks: [{ x: 0, y: -13, w: 24 }],
    };
  },
  frog_bowl() {
    const g = '#7f9a62', gD = '#5f7a48';
    return {
      back: `<path d="M-28 0 Q-32 -24 -18 -30 Q-16 -42 -8 -40 Q0 -36 8 -40 Q16 -42 18 -30 Q32 -24 28 0 Z" fill="${g}" ${ink()}/>`
        + `<circle cx="-12" cy="-36" r="6" fill="#f3efdc" ${ink(1)}/><circle cx="12" cy="-36" r="6" fill="#f3efdc" ${ink(1)}/><circle cx="-11" cy="-36" r="2.8" fill="#2d2826"/><circle cx="13" cy="-36" r="2.8" fill="#2d2826"/>`
        + `<ellipse cx="0" cy="-17" rx="18" ry="8.5" fill="#8e3b33" ${ink(1.1)}/>`,
      front: `<path d="M-19 -16 Q0 -6 19 -16 L18 -10 Q0 0 -18 -10 Z" fill="${g}" ${ink(1)}/><ellipse cx="-20" cy="-4" rx="6" ry="2.4" fill="${gD}"/><ellipse cx="18" cy="-3" rx="5" ry="2" fill="${gD}"/><ellipse cx="-6" cy="-26" rx="5" ry="2" fill="#9cb67a" opacity=".8"/>`,
      nooks: [{ x: 0, y: -14, w: 28 }],
    };
  },
  gourd_lantern() {
    return {
      back: `<path d="M0 -70 q2 -6 6 -8" stroke="#6b4a2e" stroke-width="2.4" fill="none" stroke-linecap="round"/><ellipse cx="0" cy="-56" rx="11" ry="13" fill="#d9b877" ${ink(1.1)}/>`
        + `<circle cx="0" cy="-22" r="22" fill="#d9b877" ${ink()}/><path d="M-14 -38 q-8 16 0 34" stroke="#c19c5a" stroke-width="1.4" fill="none"/>`
        + `<circle cx="0" cy="-24" r="10" fill="#4a3018" ${ink(1.1)}/>`,
      front: `<path d="M-16 -14 L16 -14" stroke="#6b4a2e" stroke-width="3" stroke-linecap="round"/><path d="M-10 -17 Q0 -11 10 -17 L9 -14 Q0 -9 -9 -14 Z" fill="#d9b877" ${ink(0.9)}/>`,
      nooks: [{ x: 0, y: -17, w: 22 }],
    };
  },
};
/** Nook points of a vessel in its own coords (base centre at 0,0). */
export function vesselNooks(vesselId, nooks = 1) { return (VESSEL_DRAW[vesselId] || VESSEL_DRAW.clay_pot)(nooks).nooks; }
/** A plain carved wooden bird on the ridge peg, for a hopper with no bird chosen yet (raw wood, a few knife marks). */
function carvedRoof() {
  return `<g><ellipse cx="0" cy="0" rx="7" ry="2.2" fill="#6b4a2e" ${ink(0.9)}/><path d="M-11 -3 Q-13 -13 -1 -14 Q9 -15 11 -7 Q11 -1 2 -1 Z" fill="#c79a63" ${ink(1.1)}/><path d="M-10 -6 L-20 -11 L-18 -4 Z" fill="#b48452" ${ink(1)}/>`
    + `<circle cx="8" cy="-16" r="5.5" fill="#c79a63" ${ink(1.1)}/><path d="M13 -17 l5 1.3 l-5 1.3 Z" fill="#946b40" ${ink(0.8)}/><circle cx="9.3" cy="-17.2" r="1.1" fill="#2d2826"/>`
    + `<path d="M-7 -8 q5 -3 10 0 M-5 -5 l2 -2 M0 -5 l2 -2" stroke="#946b40" stroke-width="1" fill="none"/></g>`;
}
function roofG(roof, at, uid) {
  // the chosen species, carved and hand-painted: its own colours, but flat and matt like paint on wood (desaturated,
  // warmed, wood grain over it), smaller than a real bird and standing on a turned wooden base on the ridge peg, so it
  // never reads as a guest
  if (!roof) return `<g transform="translate(${at.x} ${f(at.y + 1)})">${carvedRoof()}</g>`;
  const sz = 34, fid = 'pw' + uid;
  const defs = `<filter id="${fid}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">`
    + `<feColorMatrix type="saturate" values=".62"/><feColorMatrix type="matrix" values=".66 0 0 0 .25  0 .63 0 0 .16  0 0 .58 0 .07  0 0 0 1 0" result="p"/>`
    + `<feTurbulence type="fractalNoise" baseFrequency=".015 .35" numOctaves="1" seed="4" result="g"/><feColorMatrix in="g" type="matrix" values="0 0 0 0 .3  0 0 0 0 .18  0 0 0 0 .08  0 0 0 .9 -.25" result="gr"/>`
    + `<feComposite in="gr" in2="p" operator="in" result="gi"/><feMerge><feMergeNode in="p"/><feMergeNode in="gi"/></feMerge></filter>`;
  const bird = roof.replace(/^<svg[^>]*?viewBox="([^"]*)"[^>]*>/, (m, vb) => `<svg x="${f(at.x - sz * 0.47)}" y="${f(at.y - 3 - sz * 0.83)}" width="${sz}" height="${sz}" viewBox="${vb}" overflow="visible" data-roof="${uid}">`);
  return `<defs>${defs}</defs><ellipse cx="${at.x}" cy="${f(at.y - 1)}" rx="9" ry="2.6" fill="#6b4a2e" ${ink(0.9)}/><rect x="${at.x - 6}" y="${f(at.y - 4)}" width="12" height="3.4" rx="1.5" fill="#8a6542" ${ink(0.8)}/><g filter="url(#${fid})">${bird}</g>`;
}
/** A standalone vessel icon for the vessel drawer: { size, nooks, foods: [{cell, fill}], roof (a bird SVG string) }. */
export function vesselSVG(vesselId, { size = 72, nooks, foods = [], roof = null } = {}) {
  const big = VESSEL_BY_SIZE[vesselId] === 'big';
  const n = nooks || (big ? 3 : 1);
  const d = (VESSEL_DRAW[vesselId] || VESSEL_DRAW.clay_pot)(n);
  const uid = 'v' + (++CUID);
  const piles = d.nooks.map((nk, j) => (foods[j] && foods[j].cell ? `<g transform="translate(${f(nk.x)} ${f(nk.y)})">${camFoodInner(foods[j].cell, foods[j].fill ?? 1, nk.w, vesselId + j)}</g>` : '')).join('');
  const roofPart = d.roof ? roofG(roof, d.roof, uid) : '';
  const vb = big ? `${-bigW(n) / 2 - 22} -70 ${bigW(n) + 44} 80` : '-44 -100 88 110';
  const h = big ? Math.round(size * 80 / (bigW(n) + 44)) : Math.round(size * 110 / 88);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${size}" height="${h}" aria-hidden="true" style="overflow:visible"><ellipse cx="0" cy="1" rx="${big ? f(bigW(n) / 2) : 26}" ry="4" fill="#3b2f2a" opacity=".16"/>${d.back}${piles}${d.front}${roofPart}</svg>`;
}
const VESSEL_BY_SIZE = { bark_canoe: 'big', river_dish: 'big', fox_trough: 'big', walnut_row: 'big', hedgehog_log: 'big', turtle_basin: 'big' };

// ---- framing: each setup is shot close, at eye level, with its own lens framing ----
// The engine's slot x (STREAM_STAGES) is only the logical left-to-right order; the art places every slot with its own
// render x, and each layer has its own baseline y and scale per setup, so a one-vessel porch step fills the frame and
// the forest banquet pulls back just enough to keep every nook in view. Top CAM.top units are cropped by the cam frame.
const VIEW = {
  tray: { front: { y: 276, s: 1.45 }, back: { y: 196, s: 1.02 }, x: [318, 184], decor: [[24, 0], [378, 0], [170, 0]], sup: ['step', 'bracket'], perch: [['back', 384, -4], ['front', 330, -16]] },
  log_table: { front: { y: 262, s: 1.34 }, back: { y: 180, s: 0.98 }, x: [104, 302, 200], decor: [[22, 8], [380, 8], [204, 0]], sup: ['log', 'branch'], perch: [['back', 26, 0], ['front', 354, -6], ['back', 376, 0]] },
  stump_spread: { front: { y: 248, s: 1.14 }, back: { y: 170, s: 0.98 }, x: [204, 104, 296], decor: [[200, 30], [84, 0], [322, 0]], sup: ['stumps', 'branch'], perch: [['back', 30, 0], ['back', 376, 0], ['back', 140, 0]] },
  garden_buffet: { front: { y: 254, s: 1.08 }, back: { y: 180, s: 0.86 }, x: [146, 308, 116, 294], decor: [[200, 22], [14, 8], [372, 0]], sup: ['plank', 'shelf'], perch: [['back', 30, -2], ['back', 236, -2], ['front', 384, -12]] },
  grand_banquet: { front: { y: 264, s: 1.12 }, back: { y: 188, s: 0.84 }, x: [64, 200, 336, 104, 296], decor: [[200, 26], [390, 10], [126, 0], [274, 0]], sup: ['biglog', 'twigs'], perch: [['back', 382, -2], ['back', 18, -2], ['back', 130, -2]] },
};
function viewOf(stage) { return VIEW[stage.id] || VIEW.tray; }
/** Where slot k of a setup is drawn: {x, y, s, layer}. */
export function camSlotPos(stage, k) {
  const v = viewOf(stage), sl = stage.slots[k], L = v[sl.layer];
  return { x: v.x[k] ?? sl.x, y: L.y, s: L.s, layer: sl.layer };
}
/** The tap box of slot k in scene units, centred: {x, y, w, h}. */
export function camSlotBox(stage, k) {
  const p = camSlotPos(stage, k), big = stage.slots[k].size === 'big';
  const w = (big ? bigW(stage.slots[k].nooks) + 16 : 60) * p.s, h = (big ? 52 : 70) * p.s;
  return { x: p.x, y: p.y - h / 2, w, h };
}
/** Waiting perches on the setup's stand (a rail end, the log between two vessels): where a guest who has no room at
 *  the food stands in the open for a while, so a busy buffet shows its crowd without birds piling onto one heap. */
export function camPerchPoints(stage) {
  const v = viewOf(stage);
  return (v.perch || []).map(([layer, x, dy]) => ({ x, y: v[layer].y + dy * v[layer].s, s: v[layer].s, layer, w: 30 * v[layer].s }));
}
/** Where decor spot k sits: {x, y, s, layer}. */
export function camDecorPos(stage, k) {
  const v = viewOf(stage), d = stage.decor[k], L = v[d.layer], o = v.decor[k] || [d.x, 0];
  return { x: o[0], y: L.y + o[1], s: Math.min(1.5, L.s) * 1.1, layer: d.layer };
}
// Real sizes on the cam: every species is drawn by its real length (bill to tail, cm), on a straight line (no
// squeezing toward a middle size), against vessels of a real size: the 4-heap bark canoe is about 38 cm long, so a
// cardinal is a bit over half of it, a goldfinch or wren about a third, a dove three quarters. ART_FILL corrects for how
// much of its 120-unit box each species' art fills, so the drawn bird (not its box) has the real length.
const BIRD_CM = {
  black_capped_chickadee: 13, mourning_dove: 30, american_goldfinch: 12, northern_cardinal: 22, blue_jay: 28, carolina_wren: 13, baltimore_oriole: 20,
  ruby_throated_hummingbird: 8, pileated_woodpecker: 45, dark_eyed_junco: 15, house_finch: 14, chestnut_backed_chickadee: 12, stellers_jay: 31,
  annas_hummingbird: 10, acorn_woodpecker: 22, varied_thrush: 23, western_tanager: 18, gambels_quail: 26, white_winged_dove: 29, lesser_goldfinch: 11,
  cactus_wren: 20, gila_woodpecker: 23, costas_hummingbird: 8, vermilion_flycatcher: 14, greater_roadrunner: 54, european_robin: 14, blue_tit: 12,
  common_chaffinch: 15, european_goldfinch: 13, long_tailed_tit: 14, great_spotted_woodpecker: 23, eurasian_bullfinch: 16, bohemian_waxwing: 20,
  rufous_collared_sparrow: 15, blue_gray_tanager: 17, clay_colored_thrush: 24, green_honeycreeper: 13, white_necked_jacobin: 12, lessons_motmot: 40,
  keel_billed_toucan: 48, resplendent_quetzal: 38, galah: 36, zebra_finch: 10, crested_pigeon: 33, budgerigar: 18, australian_magpie: 40,
  laughing_kookaburra: 44, splendid_fairywren: 14, pink_cockatoo: 37,
  tufted_titmouse: 15, downy_woodpecker: 16, white_breasted_nuthatch: 14, eastern_bluebird: 18, spotted_towhee: 20, bushtit: 11,
  red_breasted_nuthatch: 11, black_headed_grosbeak: 19,
  curve_billed_thrasher: 27, verdin: 11, pyrrhuloxia: 21, phainopepla: 20, eurasian_blackbird: 25, great_tit: 14, common_starling: 21, eurasian_wren: 10,
  passerinis_tanager: 16, great_kiskadee: 23, red_legged_honeycreeper: 12, montezuma_oropendola: 48, diamond_dove: 20, willie_wagtail: 20, apostlebird: 31, australian_ringneck: 36,
  american_robin: 25, red_bellied_woodpecker: 24, indigo_bunting: 13, northern_flicker: 30, rufous_hummingbird: 8, california_scrub_jay: 29,
  inca_dove: 20, hooded_oriole: 19, gilded_flicker: 28, house_sparrow: 15, song_thrush: 23, eurasian_jay: 34,
  rufous_tailed_hummingbird: 10, bananaquit: 11, collared_aracari: 40, cockatiel: 32, spinifex_pigeon: 21, crimson_chat: 12,
  white_throated_sparrow: 17, red_winged_blackbird: 22, rose_breasted_grosbeak: 20, golden_crowned_sparrow: 18, band_tailed_pigeon: 37, townsends_warbler: 12,
  eastern_screech_owl: 21, western_screech_owl: 22, elf_owl: 14, tawny_owl: 38, black_and_white_owl: 38, australian_boobook: 30,
  black_throated_sparrow: 13, aberts_towhee: 22, dunnock: 14, coal_tit: 11, eurasian_nuthatch: 14,
  buff_throated_saltator: 20, golden_hooded_tanager: 13, hoffmanns_woodpecker: 18, yellow_throated_miner: 26, spiny_cheeked_honeyeater: 24, mulga_parrot: 28,
};
const ART_FILL = {
  black_capped_chickadee: 0.72, mourning_dove: 0.91, american_goldfinch: 0.62, northern_cardinal: 0.86, blue_jay: 0.98, carolina_wren: 0.68, baltimore_oriole: 0.84,
  ruby_throated_hummingbird: 0.75, pileated_woodpecker: 0.77, dark_eyed_junco: 0.77, house_finch: 0.78, chestnut_backed_chickadee: 0.77, stellers_jay: 0.9,
  annas_hummingbird: 0.78, acorn_woodpecker: 0.76, varied_thrush: 0.85, western_tanager: 0.82, gambels_quail: 0.87, white_winged_dove: 0.89, lesser_goldfinch: 0.68,
  cactus_wren: 0.96, gila_woodpecker: 0.71, costas_hummingbird: 0.69, vermilion_flycatcher: 0.66, greater_roadrunner: 0.9, european_robin: 0.65, blue_tit: 0.72,
  common_chaffinch: 0.91, european_goldfinch: 0.71, long_tailed_tit: 0.74, great_spotted_woodpecker: 0.84, eurasian_bullfinch: 0.82, bohemian_waxwing: 0.87,
  rufous_collared_sparrow: 0.66, blue_gray_tanager: 0.79, clay_colored_thrush: 0.86, green_honeycreeper: 0.74, white_necked_jacobin: 0.81, lessons_motmot: 0.9,
  keel_billed_toucan: 0.71, resplendent_quetzal: 0.86, galah: 0.88, zebra_finch: 0.7, crested_pigeon: 0.88, budgerigar: 0.61, australian_magpie: 0.85,
  laughing_kookaburra: 0.75, splendid_fairywren: 0.56, pink_cockatoo: 0.69,
  tufted_titmouse: 0.77, downy_woodpecker: 0.65, white_breasted_nuthatch: 0.72, eastern_bluebird: 0.8, spotted_towhee: 0.86, bushtit: 0.68,
  red_breasted_nuthatch: 0.6, black_headed_grosbeak: 0.82,
  curve_billed_thrasher: 0.97, verdin: 0.58, pyrrhuloxia: 0.83, phainopepla: 0.67, eurasian_blackbird: 0.86, great_tit: 0.68, common_starling: 0.85, eurasian_wren: 0.57,
  passerinis_tanager: 0.72, great_kiskadee: 0.85, red_legged_honeycreeper: 0.62, montezuma_oropendola: 0.9, diamond_dove: 0.77, willie_wagtail: 0.8, apostlebird: 0.87, australian_ringneck: 0.86,
  american_robin: 0.89, red_bellied_woodpecker: 0.66, indigo_bunting: 0.6, northern_flicker: 0.97, rufous_hummingbird: 0.74, california_scrub_jay: 0.82,
  inca_dove: 0.91, hooded_oriole: 0.78, gilded_flicker: 0.8, house_sparrow: 0.7, song_thrush: 0.78, eurasian_jay: 0.88,
  rufous_tailed_hummingbird: 0.82, bananaquit: 0.56, collared_aracari: 0.83, cockatiel: 0.85, spinifex_pigeon: 0.8, crimson_chat: 0.62,
  white_throated_sparrow: 0.74, red_winged_blackbird: 0.79, rose_breasted_grosbeak: 0.74, golden_crowned_sparrow: 0.76, band_tailed_pigeon: 0.96, townsends_warbler: 0.6,
  // owls stand upright, so their length is their height (crown to tail tip, ear tufts left out), measured from js/art/owl.js
  eastern_screech_owl: 0.63, western_screech_owl: 0.64, elf_owl: 0.56, tawny_owl: 0.79, black_and_white_owl: 0.82, australian_boobook: 0.83,
  black_throated_sparrow: 0.7, aberts_towhee: 0.88, dunnock: 0.72, coal_tit: 0.6, eurasian_nuthatch: 0.72,
  buff_throated_saltator: 0.89, golden_hooded_tanager: 0.53, hoffmanns_woodpecker: 0.65, yellow_throated_miner: 0.87, spiny_cheeked_honeyeater: 0.9, mulga_parrot: 0.91,
};
const SIZE_CM = { s: 13, m: 24, l: 40 };
/** Scene units per real cm on a layer of scale 1 (the 4-heap canoe, 154 units, is about 38 cm: a cosy, bird-sized vessel). */
export const CAM_UNITS_PER_CM = 4;
/** Above a dove's length the giants (woodpeckers, kookaburras, the long-tailed roadrunner and the toucan) grow more
 *  gently, so they still stand on a vessel instead of dwarfing it; the order of sizes is kept. */
const CM_KNEE = 30, CM_SOFT = 0.3;
const camCmDrawn = cm => (cm <= CM_KNEE ? cm : CM_KNEE + (cm - CM_KNEE) * CM_SOFT);
/** A bird's real length in cm (a species id, or a size letter 's' | 'm' | 'l'). */
export function camBirdCm(id) { return BIRD_CM[id] || SIZE_CM[id] || 20; }
/** How long the bird itself is drawn on a layer of scale s (scene units): straight from its real length. */
export function camBirdLen(id, s) { return camCmDrawn(camBirdCm(id)) * CAM_UNITS_PER_CM * s; }
/**
 * How wide a bird's 120-unit art box is drawn on a layer of scale s (scene units), so that the bird inside it has
 * its real length: a goldfinch about half a cardinal, a dove bigger, a hummingbird a third of a dove.
 */
export function camBirdW(id, s) {
  return camBirdLen(id, s) / Math.max(0.55, ART_FILL[id] || 0.78);
}
// Buffet crashers by their real size, nose to tail tip (the curled-up tail counts a little less, as it stands up, not out):
// a chipmunk a bit shorter than a dove, a squirrel a quarter longer than one and much bulkier.
const CRITTER_CM = { chipmunk: 24, red_squirrel: 31, grey_squirrel: 37 };
const CRITTER_FILL = 0.68;   // the critter art (tail included) fills about this much of its 120-unit box
/** A critter's real length in cm. */
export function camCritterCm(kind) { return CRITTER_CM[kind] || 40; }
/** How wide a critter's 120-unit art box is drawn on a layer of scale s (scene units). */
export function camCritterW(kind, s) { return camCritterCm(kind) * CAM_UNITS_PER_CM * s / CRITTER_FILL; }

function fern(x, y, sc, flip, col = C.moss) {
  let o = `<g transform="translate(${f(x)} ${f(y)}) scale(${flip ? -sc : sc} ${sc})"><path d="M0 0 Q10 -30 34 -46" stroke="${C.mossD}" stroke-width="2" fill="none"/>`;
  for (let i = 1; i < 8; i++) { const t = i / 8, px = 10 * t * 3.4 * (1 - t * 0.2), py = -46 * t * t * 0.4 - 30 * t * 0.6; o += `<path d="M${f(px)} ${f(py)} q${f(-12 + i)} ${f(-4 - i)} ${f(-14 + i * 1.2)} ${f(-12 + i * 0.6)} M${f(px)} ${f(py)} q${f(10 - i)} ${f(2)} ${f(14 - i)} ${f(-2)}" stroke="${col}" stroke-width="${f(4.2 - i * 0.35)}" fill="none" stroke-linecap="round"/>`; }
  return o + '</g>';
}
function fungus(x, y, sc) {
  return `<g transform="translate(${f(x)} ${f(y)}) scale(${sc})"><path d="M-22 0 Q-24 -10 0 -12 Q24 -10 22 0 Q0 6 -22 0 Z" fill="#c99a63" ${ink(1.1)}/><path d="M-18 -2 Q0 2 18 -2" stroke="#e8c98f" stroke-width="2" fill="none"/><path d="M-20 -5 Q0 -9 20 -5" stroke="#a37845" stroke-width="1.1" fill="none"/>`
    + `<path d="M-12 -10 Q-10 -18 4 -18 Q16 -17 14 -10 Q2 -7 -12 -10 Z" fill="#b5844f" ${ink(1)}/></g>`;
}
function supportFront(kind, xs, y, s, stage) {
  const W = CAM.W, B = CAM.H + 10;
  if (kind === 'step') {
    // the porch step: a wide painted board seen at eye level, its top face receding to the porch behind
    return `<path d="M-10 ${y - 18} L${W + 10} ${y - 20} L${W + 10} ${y + 2} L-10 ${y + 4} Z" fill="#d6ab76" ${ink(1.3)}/>`
      + `<path d="M-10 ${y - 9} L${W + 10} ${y - 11}" stroke="#bf925c" stroke-width="1.2"/><path d="M60 ${y - 14} q30 -1 60 0 M240 ${y - 6} q40 -1 70 0" stroke="#c49a66" stroke-width="1" fill="none"/>`
      + `<path d="M-10 ${y + 4} L${W + 10} ${y + 2} L${W + 10} ${B} L-10 ${B} Z" fill="#a8784a" ${ink(1.4)}/><path d="M-10 ${y + 4} L${W + 10} ${y + 2} L${W + 10} ${y + 8} L-10 ${y + 10} Z" fill="#8c6038"/>`
      + `<circle cx="36" cy="${y + 15}" r="1.8" fill="#5b3d22"/><circle cx="${W - 36}" cy="${y + 14}" r="1.8" fill="#5b3d22"/>`;
  }
  if (kind === 'log' || kind === 'biglog') {
    // a fallen mossy log right in front of the lens: the setup sits on its back, its cut end runs out of frame
    const big = kind === 'biglog', top = y - 4, r = rngFrom('log' + kind);
    let o = `<path d="M-20 ${top + 8} Q${W * 0.25} ${top - 3} ${W / 2} ${top} Q${W * 0.75} ${top + 3} ${W + 20} ${top + 6} L${W + 20} ${B} L-20 ${B} Z" fill="#6e5136" ${ink(1.5)}/>`;
    // bark fissures along the log
    for (let i = 0; i < (big ? 14 : 11); i++) { const x = r() * W, yy = top + 18 + r() * (B - top - 24), l = 30 + r() * 60; o += `<path d="M${f(x)} ${f(yy)} q${f(l / 2)} ${f(-2 + r() * 4)} ${f(l)} 0" stroke="#4f3a26" stroke-width="${f(1.4 + r() * 1.4)}" fill="none" stroke-linecap="round"/>`; }
    o += `<path d="M-20 ${top + 26} Q${W / 2} ${top + 18} ${W + 20} ${top + 26}" stroke="#86664a" stroke-width="3" fill="none" opacity=".7"/>`;
    // the cut end with its rings, half out of frame on the right
    const ex = W - 14, ey = top + (B - top) / 2 + 2, ry = (B - top) / 2 + 2;
    o += `<ellipse cx="${ex}" cy="${f(ey)}" rx="${f(ry * 0.46)}" ry="${f(ry)}" fill="#d8b685" ${ink(1.4)}/>` + [0.7, 0.45, 0.2].map(k => `<ellipse cx="${ex + 2}" cy="${f(ey)}" rx="${f(ry * 0.46 * k)}" ry="${f(ry * k)}" fill="none" stroke="#b78f5e" stroke-width="1.3"/>`).join('');
    // moss blanket over the top with drips down the side
    let moss = `M-20 ${top + 14}`;
    for (let x = -20; x <= W + 20; x += 20) moss += ` Q${x + 10} ${f(top + 16 + r() * 12)} ${x + 20} ${f(top + 12 + r() * 6)}`;
    moss += ` L${W + 20} ${top - 2} Q${W / 2} ${top - 10} -20 ${top - 2} Z`;
    o += `<path d="${moss}" fill="${C.moss}" ${ink(1.1)}/>`;
    for (let i = 0; i < 26; i++) o += `<circle cx="${f(r() * W)}" cy="${f(top - 2 + r() * 14)}" r="${f(1.5 + r() * 2.6)}" fill="${r() < 0.5 ? C.leaf : '#5e7d4b'}"/>`;
    o += fungus(big ? 66 : 84, top + 30, big ? 1.2 : 1.3) + fungus(big ? 300 : 286, top + 24, 0.9);
    o += fern(-6, B - 6, big ? 1.5 : 1.7, false) + fern(W - 40, B - 2, 1.2, true, C.leaf);
    return o;
  }
  if (kind === 'stumps') {
    let o = `<rect x="-10" y="${y + 10}" width="${W + 20}" height="${B}" fill="#5f6e43"/><path d="M-10 ${y + 14} q40 -8 80 0 t80 0 t80 0 t80 0 t100 0 L${W + 10} ${B} L-10 ${B} Z" fill="${C.mossD}"/>`;
    for (const x of xs) {
      const rx = 100 * s * 0.95;
      o += `<path d="M${f(x - rx)} ${y - 2} Q${f(x - rx - 2)} ${f(y + 30)} ${f(x - rx - 22)} ${B} L${f(x + rx + 22)} ${B} Q${f(x + rx + 2)} ${f(y + 30)} ${f(x + rx)} ${y - 2} Z" fill="#8a6542" ${ink(1.4)}/>`
        + [-0.6, -0.15, 0.35, 0.75].map(k => `<path d="M${f(x + rx * k)} ${y + 10} Q${f(x + rx * k * 1.1)} ${f(y + 30)} ${f(x + rx * k * 1.25)} ${B}" stroke="#6e4f33" stroke-width="2" fill="none"/>`).join('')
        + `<ellipse cx="${f(x)}" cy="${y - 2}" rx="${f(rx)}" ry="12" fill="#dcbb8a" ${ink(1.3)}/>` + [0.66, 0.36].map(k => `<ellipse cx="${f(x)}" cy="${y - 2}" rx="${f(rx * k)}" ry="${f(12 * k)}" fill="none" stroke="#b78f5e" stroke-width="1.3"/>`).join('')
        + `<path d="M${f(x - rx)} ${y + 4} q12 8 26 2 q10 10 22 4" fill="${C.moss}" ${ink(0.9)}/>`;
    }
    o += fern(200, B - 2, 1.3, false) + fern(206, B, 1.1, true, C.leaf);
    return o;
  }
  if (kind === 'plank') {
    // a thick plank laid over two stumps, its end grain showing, crumbs everywhere
    let o = `<rect x="-10" y="${y + 20}" width="${W + 20}" height="${B}" fill="#5f6e43"/>`;
    for (const x of [86, 314]) o += `<path d="M${x - 46} ${y + 14} L${x - 54} ${B} L${x + 54} ${B} L${x + 46} ${y + 14} Z" fill="#7d5a3c" ${ink(1.3)}/><path d="M${x - 20} ${y + 30} v40 M${x + 14} ${y + 26} v44" stroke="#5c4229" stroke-width="1.6"/>`;
    o += `<path d="M-10 ${y - 12} L${W + 10} ${y - 14} L${W + 10} ${y + 2} L-10 ${y + 4} Z" fill="#cfa06a" ${ink(1.3)}/>`
      + `<path d="M-10 ${y + 4} L${W + 10} ${y + 2} L${W + 10} ${y + 20} L-10 ${y + 22} Z" fill="#a9784a" ${ink(1.3)}/>`
      + `<path d="M20 ${y + 10} q80 3 160 0 M210 ${y + 14} q90 -2 180 1" stroke="#8a5f37" stroke-width="1.2" fill="none"/><path d="M40 ${y - 6} q60 -2 120 0 M240 ${y - 9} q60 -1 120 0" stroke="#b98a55" stroke-width="1" fill="none"/>`;
    const r = rngFrom('crumbs');
    for (let i = 0; i < 18; i++) o += `<circle cx="${f(r() * W)}" cy="${f(y - 10 + r() * 10)}" r="${f(1 + r() * 1.3)}" fill="${['#6b4a2e', '#e0a526', '#2d2826', '#f4e7c8'][i % 4]}"/>`;
    o += fern(-4, B, 1.3, false) + fern(W + 4, B, 1.3, true, C.leaf);
    return o;
  }
  return '';
}
// ---- each place dresses the stand its own way ----
// The setup decides the SHAPE of the stand (a porch step, a mossy log, two stumps, a plank, a giant log); the place
// decides its MATERIAL and what grows around it, so moving the cam reads as a new place even with the same vessels:
// the Back Garden is warm honey wood, a painted shelf with a geranium pot; the Woodland Edge is sun-bleached silvery
// wood, a split-rail fence behind and tall grass with poppies and cornflowers growing up in front; the Deep Forest is
// dark damp wood under a thick moss blanket, a fallen mossy branch behind with bracket fungus and hanging lichen.
const PLACE_TONE = {
  woodland_edge: { sat: 0.42, mix: '#d4ccb6', k: 0.3 },
  deep_forest: { sat: 0.85, mix: '#25301f', k: 0.36 },
};
function toneHex(h, t) {
  const [r, g, b] = hex2rgb(h), l = 0.299 * r + 0.587 * g + 0.114 * b;
  const [mr, mg, mb] = hex2rgb(t.mix);
  const c = [r, g, b].map((v, i) => { const d = l + (v - l) * t.sat; return Math.max(0, Math.min(255, Math.round(d + ([mr, mg, mb][i] - d) * t.k))); });
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
}
const toneSVG = (svg, loc) => (PLACE_TONE[loc] ? svg.replace(/#[0-9a-fA-F]{6}\b/g, h => toneHex(h, PLACE_TONE[loc])) : svg);
// the top of each front stand relative to the layer baseline (what pots and grass stand on)
const SUP_TOP = { step: -18, log: -8, biglog: -8, stumps: 12, plank: -12 };
function geraniumPot(x, y, sc, col = '#d9453a') {
  let o = `<g transform="translate(${f(x)} ${f(y)}) scale(${f(sc)})"><path d="M-17 -30 L17 -30 L13 0 L-13 0 Z" fill="${C.terra}" ${ink(1.2)}/><rect x="-19" y="-34" width="38" height="7" rx="2" fill="${C.terraL}" ${ink(1.1)}/>`;
  for (const [lx, ly, a] of [[-14, -38, -30], [12, -40, 30], [-4, -46, -8], [6, -36, 60], [-20, -34, -70]]) o += `<ellipse cx="${lx}" cy="${ly}" rx="9" ry="6.5" fill="${C.moss}" transform="rotate(${a} ${lx} ${ly})" ${ink(0.9)}/>`;
  for (const [fx, fy] of [[-6, -58], [8, -54], [0, -64]]) { o += `<path d="M${fx} ${fy + 4} L${fx / 2} -40" stroke="${C.mossD}" stroke-width="1.6"/>`; for (let a = 0; a < 6; a++) o += `<circle cx="${f(fx + Math.cos(a) * 3.6)}" cy="${f(fy + Math.sin(a) * 3.6)}" r="3" fill="${col}"/>`; o += `<circle cx="${fx}" cy="${fy}" r="2" fill="#f6c5b8"/>`; }
  return o + '</g>';
}
function grassTuft(x, y, sc, r, cols = ['#b9a24a', '#a7a65a', '#cdb766']) {
  let o = '';
  for (let i = 0; i < 9; i++) { const h = (34 + r() * 40) * sc, lean = (r() - 0.5) * 30 * sc, bx = x + (r() - 0.5) * 18 * sc; o += `<path d="M${f(bx)} ${f(y)} q${f(lean * 0.3)} ${f(-h * 0.6)} ${f(lean)} ${f(-h)}" stroke="${cols[i % cols.length]}" stroke-width="${f((2.4 + r() * 1.6) * sc)}" fill="none" stroke-linecap="round"/>`; }
  return o;
}
function meadowFlower(x, y, sc, col, h = 40) {
  return `<path d="M${f(x)} ${f(y)} q${f(-3 * sc)} ${f(-h * sc * 0.5)} ${f(1 * sc)} ${f(-h * sc)}" stroke="#6f8a4a" stroke-width="${f(1.8 * sc)}" fill="none"/>`
    + [0, 72, 144, 216, 288].map(a => `<ellipse cx="${f(x + sc)}" cy="${f(y - h * sc - 3.6 * sc)}" rx="${f(3 * sc)}" ry="${f(4.2 * sc)}" fill="${col}" stroke="${INKC}" stroke-width=".6" transform="rotate(${a} ${f(x + sc)} ${f(y - h * sc)})"/>`).join('')
    + `<circle cx="${f(x + sc)}" cy="${f(y - h * sc)}" r="${f(2.2 * sc)}" fill="${col === '#fbf6ea' ? C.gold : '#2d2826'}"/>`;
}
function hangingMoss(x, y, len, r) {
  let o = '';
  for (let i = 0; i < 4; i++) { const dx = (r() - 0.5) * 14, l = len * (0.5 + r() * 0.6); o += `<path d="M${f(x + dx)} ${f(y)} q${f(-3 + r() * 6)} ${f(l / 2)} ${f(-2 + r() * 4)} ${f(l)}" stroke="#9fb27a" stroke-width="${f(1.6 + r() * 1.4)}" fill="none" stroke-linecap="round" opacity=".9"/>`; }
  return o;
}
/** What grows around a front stand at a place, drawn just after the stand (behind the vessels). */
function placeDressFront(loc, kind, y, s, stage) {
  const W = CAM.W, B = CAM.H + 10, top = y + (SUP_TOP[kind] ?? -8), r = rngFrom('dress' + loc + kind);
  if (loc === 'woodland_edge') {
    // tall grass with poppies, cornflowers and oxeye daisies growing up in front of the stand's face, a bramble at the side
    let o = '';
    for (const x of [-4, 64, 150, 250, 336, 404]) o += grassTuft(x, B, 1.15, r);
    for (const [x, c, h] of [[22, '#d9452f', 70], [118, '#5b7fd1', 56], [196, '#fbf6ea', 50], [292, '#d9452f', 64], [372, '#5b7fd1', 76]]) o += meadowFlower(x, B, 1, c, h);
    o += `<path d="M-6 ${f(top + 4)} q30 -24 52 -6" stroke="#6b3d3a" stroke-width="2.4" fill="none"/>` + [[18, top - 10], [30, top - 13], [40, top - 9]].map(([x, yy]) => `<circle cx="${x}" cy="${f(yy)}" r="3.4" fill="#5b2a4a" ${ink(0.7)}/>`).join('');
    return o;
  }
  if (loc === 'deep_forest') {
    // a heavy moss blanket along the stand's top edge with drips, bracket fungus on its face, lichen, tiny toadstools at its foot
    let moss = `M-20 ${f(top + 10)}`;
    for (let x = -20; x <= W + 20; x += 18) moss += ` Q${x + 9} ${f(top + 12 + r() * 14)} ${x + 18} ${f(top + 8 + r() * 6)}`;
    moss += ` L${W + 20} ${f(top - 3)} Q${W / 2} ${f(top - 9)} -20 ${f(top - 3)} Z`;
    let o = kind === 'log' || kind === 'biglog' ? '' : `<path d="${moss}" fill="#4f7a3e" ${ink(1)}/>`;
    for (let i = 0; i < 18; i++) o += `<circle cx="${f(r() * W)}" cy="${f(top - 1 + r() * 8)}" r="${f(1.4 + r() * 2)}" fill="${r() < 0.5 ? '#8fb36a' : '#5e8a4b'}"/>`;
    o += fungus(36, top + 34, 1.1) + fungus(W - 46, top + 28, 0.95) + fungus(W - 30, top + 46, 0.7);
    for (const x of [80, 168, 300]) o += hangingMoss(x, top + 10, 18, r);
    o += `<g transform="translate(118 ${B - 18})"><rect x="-2" y="-9" width="3" height="9" fill="#f4ecd8"/><path d="M-7 -8 Q0 -16 7 -8 Z" fill="#c98a3c" ${ink(0.8)}/></g><g transform="translate(130 ${B - 14}) scale(.7)"><rect x="-2" y="-9" width="3" height="9" fill="#f4ecd8"/><path d="M-7 -8 Q0 -16 7 -8 Z" fill="#c98a3c" ${ink(0.8)}/></g>`;
    o += fern(-14, B - 4, 1.6, false, '#4f7a3e') + fern(W + 14, B - 4, 1.5, true, '#5e8a4b');
    return o;
  }
  // the Back Garden: a geranium pot standing on the stand at each side, a clover lawn edge
  let o = `<path d="M-10 ${B - 16} q40 -8 80 0 t80 0 t80 0 t80 0 t100 0 L${W + 10} ${B} L-10 ${B} Z" fill="#7fa468" opacity=".85"/>`;
  for (let i = 0; i < 12; i++) o += `<circle cx="${f(r() * W)}" cy="${f(B - 10 + r() * 6)}" r="${f(2 + r() * 1.5)}" fill="${i % 3 ? '#fbf6ea' : '#e99ab0'}"/>`;
  o += geraniumPot(-8, top + 2, 0.95 * Math.min(1.3, s)) + geraniumPot(W + 6, top + 2, 0.85 * Math.min(1.3, s), '#e86a8c');
  return o;
}
/** The stand behind (the back layer) at a place: a painted garden shelf, a split-rail fence, a fallen mossy branch.
 *  The setup only decides how far it runs (a short bracket on the porch step, the whole width otherwise). */
function placeStandBack(loc, kind, y, s) {
  const W = CAM.W, x0 = kind === 'bracket' ? 112 : -14, x1 = W + 14, r = rngFrom('stand' + loc + kind);
  if (loc === 'woodland_edge') {
    // a split-rail fence: a rough silver rail with a flat top, a lower rail, cleft posts, grass and a cornflower at their feet
    const t = 11 * s, posts = kind === 'bracket' ? [W - 26] : [28, W - 28];
    let o = '';
    for (const px of posts) o += `<path d="M${px - 8 * s} ${f(y - 14 * s)} L${px - 9 * s} ${CAM.H} L${px + 9 * s} ${CAM.H} L${px + 8 * s} ${f(y - 14 * s)} Q${px} ${f(y - 20 * s)} ${px - 8 * s} ${f(y - 14 * s)} Z" fill="#a39b88" ${ink(1.1)}/><path d="M${px - 2} ${f(y - 8 * s)} V${CAM.H}" stroke="#7d7563" stroke-width="1.4"/>`;
    o += `<path d="M${x0} ${f(y + 46 * s)} L${x1} ${f(y + 42 * s)}" stroke="#958d79" stroke-width="${f(t * 0.9)}" stroke-linecap="round"/>`;
    o += `<path d="M${x0} ${f(y - 1)} L${x1} ${f(y - 3)} L${x1} ${f(y + t)} Q${(x0 + x1) / 2} ${f(y + t + 3)} ${x0} ${f(y + t)} Z" fill="#b3ab97" ${ink(1.2)}/><path d="M${x0 + 6} ${f(y + t * 0.5)} q60 -3 120 1 t130 -1" stroke="#857d6b" stroke-width="1.2" fill="none"/><path d="M${x0} ${f(y - 1)} L${x1} ${f(y - 3)}" stroke="#d6cfbd" stroke-width="2"/>`;
    for (const px of posts) o += grassTuft(px, CAM.H, 1.2 * s, r, ['#c9b25a', '#a7a65a']) + meadowFlower(px + 14, CAM.H, 0.9, '#5b7fd1', 70);
    return o;
  }
  if (loc === 'deep_forest') {
    // a fallen branch, thick and dark, under a moss blanket that drips over its face; bracket fungus and lichen strands
    const t = 16 * s;
    let o = `<path d="M${x0} ${f(y - 2)} Q${(x0 + x1) * 0.35} ${f(y - 6)} ${(x0 + x1) / 2} ${f(y - 2)} T${x1} ${f(y - 3)} L${x1} ${f(y + t)} Q${(x0 + x1) / 2} ${f(y + t + 4)} ${x0} ${f(y + t)} Z" fill="#4a3826" ${ink(1.3)}/>`;
    for (let i = 0; i < 6; i++) { const x = x0 + 20 + r() * (x1 - x0 - 40); o += `<path d="M${f(x)} ${f(y + t * 0.55)} h${f(16 + r() * 26)}" stroke="#35281b" stroke-width="1.6" stroke-linecap="round"/>`; }
    let moss = `M${x0} ${f(y + 5)}`;
    for (let x = x0; x <= x1; x += 16) moss += ` Q${x + 8} ${f(y + 6 + r() * 9)} ${x + 16} ${f(y + 3 + r() * 4)}`;
    moss += ` L${x1} ${f(y - 6)} Q${(x0 + x1) / 2} ${f(y - 9)} ${x0} ${f(y - 5)} Z`;
    o += `<path d="${moss}" fill="#5e8a4b" ${ink(1)}/>`;
    for (let i = 0; i < 14; i++) o += `<circle cx="${f(x0 + r() * (x1 - x0))}" cy="${f(y - 4 + r() * 6)}" r="${f(1.3 + r() * 1.8)}" fill="${r() < 0.5 ? '#8fb36a' : '#47703a'}"/>`;
    o += fungus(kind === 'bracket' ? 170 : 96, y + t * 0.8, 0.75 * s + 0.2) + fungus(W - 70, y + t * 0.7, 0.6 * s + 0.15);
    for (const x of (kind === 'bracket' ? [240, 340] : [40, 200, 330])) o += hangingMoss(x, y + t, 22 * s, r);
    return o;
  }
  // the Back Garden: a cream-painted shelf with a scalloped edge on two carved brackets, a pot of lavender at one end
  const t = 9 * s, br = kind === 'bracket' ? [x0 + 34, W - 30] : [40, W / 2, W - 40];
  let o = '';
  for (const px of br) o += `<path d="M${px - 4 * s} ${f(y + t)} L${px - 4 * s} ${f(y + t + 30 * s)} Q${px} ${f(y + t + 34 * s)} ${px + 4 * s} ${f(y + t + 24 * s)} Q${px + 18 * s} ${f(y + t + 4 * s)} ${px + 22 * s} ${f(y + t)} Z" fill="#d9cdb4" ${ink(1)}/>`;
  o += `<rect x="${x0}" y="${f(y - 2)}" width="${x1 - x0}" height="${f(t)}" rx="2" fill="#efe6d2" ${ink(1.2)}/><path d="M${x0} ${f(y - 1)} h${x1 - x0}" stroke="#fffaf0" stroke-width="2"/>`;
  let sc = `M${x0} ${f(y - 2 + t)}`;
  for (let x = x0; x < x1; x += 14) sc += ` q7 ${f(6 * s)} 14 0`;
  o += `<path d="${sc}" fill="#e3d6bb" ${ink(0.9)}/>`;
  const lx = kind === 'bracket' ? x0 + 14 : 8;
  o += `<g transform="translate(${lx} ${f(y - 2)}) scale(${f(0.7 * s)})"><path d="M-12 -22 L12 -22 L9 0 L-9 0 Z" fill="${C.terra}" ${ink(1)}/>` + [-8, -3, 2, 7].map((dx, i) => `<path d="M${dx} -22 q${i - 2} -18 ${i * 2 - 3} -32" stroke="#7d8f5b" stroke-width="1.6" fill="none"/><ellipse cx="${i * 2 - 3 + dx}" cy="-52" rx="2.4" ry="7" fill="#9b84c9" transform="rotate(${(i - 1.5) * 8} ${i * 2 - 3 + dx} -52)"/>`).join('') + '</g>';
  return o;
}

// ---- decor (purely for looks) ----
const DECOR_DRAW = {
  moss_tuft: () => `<path d="M-16 0 Q-14 -12 -4 -12 Q0 -18 6 -12 Q16 -12 16 0 Z" fill="${C.moss}" ${ink(1.1)}/><path d="M-10 -6 q2 -3 4 0 m4 -3 q2 -3 4 0 m2 4 q2 -3 4 0" stroke="${C.leaf}" stroke-width="1.4" fill="none"/>`,
  pinecones: () => [[-8, 0, 1], [7, 0, 0.9], [0, -6, 0.8]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="-7" rx="6" ry="8" fill="#8a5a34" ${ink(1)}/><path d="M-5 -9 q5 3 10 0 M-5 -4 q5 3 10 0 M-4 -13 q4 3 8 0" stroke="#5d3a1e" stroke-width="1" fill="none"/></g>`).join(''),
  acorns: () => [[-7, 0], [6, 0], [0, -5]].map(([x, y]) => `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="-5" rx="4.5" ry="5.5" fill="#b07a3f" ${ink(1)}/><path d="M-5 -8 Q0 -14 5 -8 Z" fill="#6b4a2e" ${ink(0.9)}/><path d="M0 -12 v-3" stroke="#6b4a2e" stroke-width="1.4"/></g>`).join(''),
  pebble_stack: () => `<ellipse cx="0" cy="-4" rx="13" ry="5" fill="#a8a294" ${ink(1)}/><ellipse cx="1" cy="-11" rx="10" ry="4" fill="#c4bfb1" ${ink(1)}/><ellipse cx="-1" cy="-17" rx="7.5" ry="3.4" fill="#9a9486" ${ink(1)}/><ellipse cx="0" cy="-22" rx="5" ry="2.6" fill="#d2cec2" ${ink(1)}/><ellipse cx="1" cy="-26" rx="3" ry="1.8" fill="#b1ab9d" ${ink(0.9)}/>`,
  birch_curl: () => `<path d="M-16 0 Q-18 -14 -6 -16 Q8 -18 10 -8 Q11 0 2 -2 Q-4 -3 -2 -8" fill="#f4efe2" ${ink(1.1)}/><path d="M-12 -10 h4 M2 -14 h5" stroke="#2d2826" stroke-width="1.3"/>`,
  wildflowers: () => `<path d="M-6 0 Q-8 -14 -10 -26 M0 0 Q0 -16 2 -30 M6 0 Q8 -12 12 -22" stroke="${C.moss}" stroke-width="1.6" fill="none"/>`
    + [[-10, -26, '#fbf6ea'], [2, -30, '#f2c14e'], [12, -22, '#eba59c']].map(([x, y, c]) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-3.2" rx="2.2" ry="3.4" fill="${c}" stroke="${INKC}" stroke-width=".6" transform="rotate(${a})"/>`).join('')}<circle r="1.6" fill="#e0a526"/></g>`).join('')
    + `<path d="M-4 0 l8 0" stroke="#c9a878" stroke-width="3"/>`,
  mushrooms: () => `<rect x="-9" y="-12" width="5" height="12" rx="2" fill="#f4ecd8" ${ink(0.9)}/><path d="M-16 -11 Q-7 -24 2 -11 Z" fill="${C.red}" ${ink(1)}/><circle cx="-10" cy="-16" r="1.6" fill="#fff"/><circle cx="-5" cy="-14" r="1.2" fill="#fff"/>`
    + `<rect x="5" y="-8" width="4" height="8" rx="2" fill="#f4ecd8" ${ink(0.9)}/><path d="M0 -7 Q7 -17 14 -7 Z" fill="${C.red}" ${ink(1)}/><circle cx="7" cy="-11" r="1.2" fill="#fff"/>`,
  wood_sign: (sign) => `<rect x="-2" y="-24" width="4" height="24" fill="#8a6542" ${ink(1)}/><path d="M-26 -38 L26 -38 L28 -22 L-28 -22 Z" fill="#c99a63" ${ink(1.2)}/>`
    + `<text x="0" y="-27" text-anchor="middle" font-family="${FONT}" font-size="${sign && sign.length > 12 ? 7 : 9}" font-weight="700" fill="#4a301c">${escXml(sign || 'Free seeds!')}</text>`,
  water_dip: () => `<path d="M-18 -2 Q-20 -12 0 -13 Q20 -12 18 -2 Q0 4 -18 -2 Z" fill="#a8a294" ${ink(1.1)}/><ellipse cx="0" cy="-10" rx="14" ry="3.4" fill="#8fc0d6"/><path d="M-8 -11 h6" stroke="#fff" stroke-width="1.2" opacity=".8"/>`,
  jay_feather: () => `<path d="M0 0 Q-2 -14 4 -30" stroke="#6b4a2e" stroke-width="1.2" fill="none"/><path d="M0 -6 Q-8 -16 2 -30 Q8 -20 1 -6 Z" fill="#5f8fc9" ${ink(0.9)}/><path d="M-3 -12 l5 -1 M-3 -17 l6 -1 M-1 -22 l5 -1" stroke="#2d2826" stroke-width="1.3"/><ellipse cx="-2" cy="-1" rx="6" ry="2" fill="${C.moss}"/>`,
};
const escXml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function decorSVG(decorId, { size = 40, sign = '' } = {}) {
  const d = DECOR_DRAW[decorId];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-30 -42 60 46" width="${size}" height="${Math.round(size * 46 / 60)}" aria-hidden="true" style="overflow:visible">${d ? d(sign) : ''}</svg>`;
}

// ---- the layer composer ----
/** Where a bird stands on a nook, in scene coords: {x, y, s (layer scale), layer, w (nook width)}. */
export function camSpotPoint(stage, vessels, spot) {
  const k = stage.spotSlot[spot], sl = stage.slots[k], p = camSlotPos(stage, k);
  const nk = vesselNooks(vessels[k] || (sl.size === 'big' ? 'bark_canoe' : 'clay_pot'), sl.nooks)[stage.spotNook[spot]] || { x: 0, y: 0, w: 30 };
  return { x: p.x + nk.x * p.s, y: p.y + nk.y * p.s, s: p.s, layer: sl.layer, w: nk.w * p.s };
}
/**
 * One editable layer of the cam scene as an <svg> (400x300, transparent): its support, the vessels in its slots,
 * a pile of food in every filled nook (<g data-pile="spot">, redraw its inside with camFoodInner), the decor.
 * { stage, layer: 'front' | 'back', vessels: [per slot], foods: [{cell, fill} | null per spot], roofs: [bird SVG string | null per slot],
 *   decor: [decorId | null per decor spot], sign, select: slot index to outline (setup), ghosts: true to draw empty slots as dashed outlines,
 *   place: the location id, which dresses the stand (material, the stand behind, what grows around it) }
 */
export function camLayerSVG({ stage, layer, vessels = [], foods = [], roofs = [], decor = [], sign = '', select = -1, ghosts = false, place = 'backyard' }) {
  const V = viewOf(stage), L = V[layer], uid = 'c' + (++CUID);
  const xs = stage.slots.map((sl, k) => (sl.layer === 'front' && sl.size === 'big' ? camSlotPos(stage, k).x : null)).filter(x => x !== null);
  let o = layer === 'front' ? toneSVG(supportFront(V.sup[0], xs.length ? xs : [200], L.y, L.s, stage), place) + placeDressFront(place, V.sup[0], L.y, L.s, stage) : placeStandBack(place, V.sup[1], L.y, L.s);
  // decor behind the vessels (back half of the spots) and in front (the rest): it is just for looks
  const deco = (front) => stage.decor.map((d, k) => {
    if (d.layer !== layer || !decor[k] || !DECOR_DRAW[decor[k]]) return '';
    const inFront = layer === 'front' ? (k % 2 === 0) : false;
    if (inFront !== front) return '';
    const p = camDecorPos(stage, k);
    return `<g transform="translate(${f(p.x)} ${f(p.y)}) scale(${f(p.s)})" data-decor="${k}">${DECOR_DRAW[decor[k]](sign)}</g>`;
  }).join('');
  o += deco(false);
  // draw the small vessels first so a long vessel next to them overlaps them, like a crowded table
  const order = stage.slots.map((sl, k) => k).filter(k => stage.slots[k].layer === layer).sort((a, b) => (stage.slots[a].size === 'big') - (stage.slots[b].size === 'big'));
  for (const k of order) {
    const sl = stage.slots[k], p = camSlotPos(stage, k);
    const v = vessels[k];
    const sel = k === select;
    if (!v) {
      if (ghosts) o += `<g transform="translate(${f(p.x)} ${L.y}) scale(${L.s})" opacity=".8"><rect x="${sl.size === 'big' ? -70 : -28}" y="-40" width="${sl.size === 'big' ? 140 : 56}" height="40" rx="8" fill="#fbf6ea" fill-opacity=".35" stroke="${sel ? '#c8553d' : '#fbf6ea'}" stroke-width="2.4" stroke-dasharray="6 5"/><text x="0" y="-14" text-anchor="middle" font-family="${FONT}" font-size="18" fill="#fbf6ea">+</text></g>`;
      continue;
    }
    const d = (VESSEL_DRAW[v] || VESSEL_DRAW.clay_pot)(sl.nooks);
    const piles = stage.slotSpots[k].map((spot, j) => {
      const nk = d.nooks[j] || d.nooks[0], fd = foods[spot];
      return `<g data-pile="${spot}" data-w="${f(nk.w)}" transform="translate(${f(nk.x)} ${f(nk.y)})">${fd && fd.cell ? camFoodInner(fd.cell, fd.fill ?? 1, nk.w, String(spot)) : ''}</g>`;
    }).join('');
    const shadow = `<ellipse cx="0" cy="1" rx="${sl.size === 'big' ? f(bigW(sl.nooks) / 2 + 6) : 28}" ry="${layer === 'front' ? 5 : 4}" fill="#1f1820" opacity=".25"/>`;
    const glow = sel ? `<ellipse cx="0" cy="-16" rx="${sl.size === 'big' ? f(bigW(sl.nooks) / 2 + 16) : 38}" ry="${sl.size === 'big' ? 40 : 50}" fill="#fff6c8" opacity=".35" stroke="#f2c14e" stroke-width="3" stroke-dasharray="7 5"/>` : '';
    o += `<g transform="translate(${f(p.x)} ${L.y}) scale(${L.s})" data-slot="${k}">${glow}${shadow}${d.back}${piles}${d.front}${d.roof ? roofG(roofs[k], d.roof, uid + k) : ''}</g>`;
  }
  o += deco(true);
  return `<svg xmlns="http://www.w3.org/2000/svg" class="cam-layer cam-${layer}" viewBox="0 0 ${CAM.W} ${CAM.H}" preserveAspectRatio="xMidYMax meet" aria-hidden="true" style="overflow:visible">${o}</svg>`;
}

// ---- critters that crash the buffet ----
const CRIT_COL = {
  grey_squirrel: { body: '#9a9590', dark: '#6e6964', belly: '#efe8dc', tail: '#b2aca5' },
  red_squirrel: { body: '#c4682f', dark: '#97461b', belly: '#f6e6cc', tail: '#d07a3c' },
  chipmunk: { body: '#b5814c', dark: '#5c3b22', belly: '#f3e2c4', tail: '#8f6338' },
};
/** A squirrel or chipmunk, 120x120 box, feet at (60, 104). pose: 'sit' (cheeks full, paws up) | 'nibble' | 'leap'. */
export function critterSVG(kind, { size = 96, pose = 'sit', flip = false } = {}) {
  const c = CRIT_COL[kind] || CRIT_COL.grey_squirrel, chip = kind === 'chipmunk';
  const tail = chip ? `<path d="M74 98 Q100 92 98 70 Q96 56 88 60 Q92 74 80 86 Z" fill="${c.tail}" ${ink(1.4)}/>`
    : `<path d="M70 100 Q108 100 104 62 Q100 30 80 34 Q70 38 78 48 Q92 50 90 70 Q88 88 66 92 Z" fill="${c.tail}" ${ink(1.5)}/><path d="M86 44 q8 10 6 26" stroke="${c.body}" stroke-width="2" fill="none"/>`;
  const leap = pose === 'leap';
  const body = `<path d="M40 104 Q30 84 40 66 Q50 52 64 56 Q78 62 76 84 Q74 102 60 104 Z" fill="${c.body}" ${ink(1.5)}/><path d="M48 100 Q44 84 52 72 Q62 70 64 84 Q64 98 56 102 Z" fill="${c.belly}"/>`
    + (chip ? `<path d="M50 62 Q62 76 72 94" stroke="${c.dark}" stroke-width="3" fill="none"/><path d="M46 66 Q56 80 64 98" stroke="${c.belly}" stroke-width="2" fill="none"/>` : '');
  const head = `<g transform="translate(${leap ? 6 : 0} ${pose === 'nibble' ? 6 : 0})"><path d="M30 54 Q26 38 42 34 Q56 32 60 44 Q62 56 50 62 Q36 64 30 54 Z" fill="${c.body}" ${ink(1.5)}/>`
    + `<path d="M40 36 L42 24 L48 34 Z" fill="${c.body}" ${ink(1.2)}/>${chip ? '' : `<path d="M42 25 l-1 -5 m3 6 l2 -5" stroke="${c.dark}" stroke-width="1.4"/>`}<path d="M50 36 L56 26 L58 38 Z" fill="${c.body}" ${ink(1.2)}/>`
    + `<ellipse cx="38" cy="54" rx="${pose === 'sit' ? 9 : 6}" ry="${pose === 'sit' ? 7 : 5}" fill="${c.belly}"/><circle cx="31" cy="49" r="2.2" fill="#2d2826"/><circle cx="43" cy="44" r="3.2" fill="#2d2826"/><circle cx="44" cy="43" r="1" fill="#fff"/>`
    + (chip ? `<path d="M38 40 q8 -2 16 4" stroke="${c.dark}" stroke-width="2" fill="none"/><path d="M38 47 q8 0 14 4" stroke="${c.belly}" stroke-width="1.6" fill="none"/>` : '') + `</g>`;
  const paws = pose === 'leap' ? `<path d="M36 76 l-10 6 M40 82 l-8 10" stroke="${c.dark}" stroke-width="3" stroke-linecap="round"/>`
    : `<g transform="translate(0 ${pose === 'nibble' ? 6 : 0})"><ellipse cx="38" cy="68" rx="5" ry="3.4" fill="${c.dark}"/><ellipse cx="34" cy="64" rx="5.5" ry="4.5" fill="#a0703f" ${ink(1)}/><path d="M32 62 q2 -2 4 0" stroke="#6b4a2e" stroke-width="1" fill="none"/></g>`;
  const feet = `<ellipse cx="46" cy="104" rx="8" ry="3" fill="${c.dark}"/><ellipse cx="64" cy="104" rx="7" ry="3" fill="${c.dark}"/>`;
  const g = `${tail}${body}${feet}${paws}${head}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}" aria-hidden="true" style="overflow:visible"><ellipse cx="58" cy="106" rx="26" ry="4" fill="#1f1820" opacity=".2"/><g ${flip ? 'transform="translate(120 0) scale(-1 1)"' : ''}>${g}</g></svg>`;
}

// ---- place moments on the cam (purely for the show) ----
/** camMomentSVG('deer' | 'butterfly' | 'butterfly_blue') -> a small sticker for a cam moment, 100x100 box. */
export function camMomentSVG(kind) {
  let o = '';
  if (kind === 'deer') {
    // a roe deer walking to the right, seen side on: slim legs, a raised head, big ears, a pale rump
    o = `<path d="M24 52 Q22 40 36 38 L62 37 Q72 36 76 28 L80 18 Q82 14 86 16 L90 20 Q92 24 88 26 L82 30 Q78 44 70 50 Q60 56 40 56 Q28 58 24 52 Z" fill="#a8744a" ${ink(1.2)}/>`
      + `<path d="M80 18 L78 9 L83 15 M86 16 L88 7 L90 16" fill="#8a5a34" ${ink(1)}/><circle cx="87" cy="21" r="1.2" fill="#2d2826"/><path d="M91 23 l2 1" stroke="#2d2826" stroke-width="1.6"/>`
      + `<ellipse cx="27" cy="47" rx="5" ry="6" fill="#f1e3c8"/>`
      + `<path d="M32 54 L30 80 M38 55 L40 80 M62 52 L60 80 M68 50 L72 80" stroke="#7a5134" stroke-width="3.2" stroke-linecap="round"/>`
      + `<path d="M40 44 q12 -3 24 0" stroke="#c49166" stroke-width="2" fill="none"/>`;
  } else {
    const blue = kind === 'butterfly_blue', a = blue ? '#7fa6e0' : '#f2a04a', b = blue ? '#4f74b8' : '#d9692e';
    o = `<g transform="translate(50 50)"><path d="M0 0 Q-30 -34 -36 -8 Q-34 6 0 2 Z" fill="${a}" ${ink(1.2)}/><path d="M0 0 Q30 -34 36 -8 Q34 6 0 2 Z" fill="${a}" ${ink(1.2)}/>`
      + `<path d="M0 2 Q-24 8 -22 24 Q-8 26 0 6 Z" fill="${b}" ${ink(1.1)}/><path d="M0 2 Q24 8 22 24 Q8 26 0 6 Z" fill="${b}" ${ink(1.1)}/>`
      + `<circle cx="-22" cy="-12" r="4" fill="#fbf6ea"/><circle cx="22" cy="-12" r="4" fill="#fbf6ea"/><ellipse cx="0" cy="4" rx="2.4" ry="12" fill="#3b2f2a"/>`
      + `<path d="M-1 -8 q-4 -8 -8 -10 M1 -8 q4 -8 8 -10" stroke="#3b2f2a" stroke-width="1.2" fill="none"/></g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true">${o}</svg>`;
}
