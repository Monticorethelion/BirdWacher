// Porchlight Birds — item illustrations (feeders, seed, furniture, toys, camera gear).
// Cut-paper scrapbook collage, same family as the bird stickers: stacks of flat paper shapes with
// slightly wobbly scissor-cut edges, a soft offset shadow under every layer, the odd piece of
// patterned paper (gingham, dots, stripes), stitched and pencil details, hand-lettered labels.
//
//   itemSVG(itemId, { size = 96, timeOfDay, placed, outline, shadow, warm, lit })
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

DRAW.pinwheel = (k) => {
  const st = k.pat('stripes', C.W, C.red, 7, 0);
  k.P([[57, 50], [63, 50], [65, 114], [59, 114]], st, { st: C.redD, tf: 'rotate(3 60 80)' });
  const d = k.pat('dots', C.sky, C.W, 6);
  const fills = [C.red, C.sun, d, C.teal];
  for (let i = 0; i < 4; i++) {
    k.G(`rotate(${i * 90 + 8} 60 44)`, () => {
      k.S([[60, 44, 1], [60, 6, 1], [86, 22, 1]], shade(i === 2 ? C.sky : fills[i], -0.18), { sx: 0, sy: 0.1, sh: false });
      k.S([[60, 44, 1], [61, 22], [60, 6, 1], [76, 12], [86, 20, 1], [72, 30]], fills[i], { st: i === 2 ? C.skyD : undefined });
    });
  }
  k.E(60, 44, 5.5, 5.5, C.W);
  k.dot(60, 44, 2, C.iron);
};

DRAW.dust_bath = (k) => {
  // a shallow clay dish heaped with fine sand, a hand-lettered stake, a feather where a bird rolled,
  // and a spray of sand grains kicked up over the rim
  for (const [x, y, r] of [[30, 58, 1.8], [24, 50, 1.4], [36, 48, 1.2], [20, 42, 1], [86, 56, 1.8], [94, 48, 1.4], [82, 46, 1.2], [100, 40, 1], [62, 50, 1.3], [56, 44, 1]]) k.dot(x, y, r, '#c9ad6d');
  k.S([[8, 78, 1], [112, 78, 1], [100, 100], [60, 107], [20, 100]], C.terra);
  k.stitch([[24, 93], [44, 99], [60, 100.5], [76, 99], [96, 93]], C.terraL, 1);
  k.E(60, 77, 54, 10, C.terraL);
  k.E(60, 76.5, 46, 7, C.sand, { sh: false, st: '#c9ad6d' });
  k.S([[26, 76, 1], [42, 64], [60, 60], [80, 65], [94, 76, 1], [60, 80]], C.sand, { st: '#c9ad6d', sh: false });
  k.dots(34, 64, 52, 12, 22, ['#c9ad6d', C.W, '#b39558'], 0.9);
  // the stake sign
  k.R(41, 40, 3.4, 30, C.woodD, { sh: true });
  k.R(26, 24, 34, 19, C.kraft, { r: 2, tf: 'rotate(-6 43 33)' });
  k.T(43, 38, 'dust', 14, C.ink, { rot: -6 });
  // a dropped feather
  k.S([[66, 70, 1], [76, 64], [90, 63], [80, 69]], C.W, { st: C.stoneD, sw: 0.6, sh: false, tf: 'rotate(-8 78 66)' });
  k.L([[64, 71], [88, 64]], C.stoneD, 0.8, { smooth: false });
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

// ───────────────────────── public API ─────────────────────────
export const ITEM_IDS = Object.keys(DRAW);

/** Where a small bird can stand on the item, as fractions of the box. */
export const ITEM_PERCH = Object.fromEntries(Object.entries({
  tray_feeder: [30, 72], tube_feeder: [31, 79], hopper_feeder: [22, 83], suet_cage: [30, 95], nectar_feeder: [20, 96], fruit_spike: [18, 85],
  rocking_chair: [42, 9], porch_swing: [52, 38], flower_box: [104, 70], bird_bath: [20, 37], lantern: [60, 3], wind_chime: [62, 57],
  rain_barrel: [86, 21], potted_fern: [86, 63], trellis: [36, 13], welcome_mat: [40, 72],
  mirror_bell: [34, 74], rope_perch: [44, 76], pinecone_puzzle: [24, 80], mini_swing: [60, 83], pinwheel: [60, 6], dust_bath: [60, 68],
  nest_box: [60, 10], wool_ball: [60, 52],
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
    'pinwheel', 'dust_bath', 'nest_box'].map((id) => [id, 'floor']),
]);

// floor items: [centre x, base y, half-width of the footprint] in box units
const FOOT = {
  rocking_chair: [58, 109, 52], flower_box: [60, 107, 50], bird_bath: [60, 108.5, 34], lantern: [60, 99.5, 30], rain_barrel: [60, 105.5, 42],
  potted_fern: [60, 107.5, 24], trellis: [60, 112, 46], welcome_mat: [60, 99, 58], pinwheel: [62, 114, 9], dust_bath: [60, 104, 46], nest_box: [60, 113.5, 13],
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

export function itemSVG(itemId, { size = 96, timeOfDay = 'day', placed = false, outline = placed, shadow = placed, warm = 0, lit } = {}) {
  const id = String(itemId);
  const tod = ITEM_TIMES.includes(timeOfDay) ? timeOfDay : 'day';
  const dark = tod === 'dusk' || tod === 'night';
  const k = kit(id, lit ?? dark);
  (DRAW[itemId] || unknownItem)(k);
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
