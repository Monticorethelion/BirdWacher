// Porch views for eastern_backyard: an eastern hardwood forest with a creek and an old stone wall, and an Atlantic
// salt marsh with a tidal creek, an osprey platform, a shingled cottage, dunes and the bay beyond.
export default function views(h) {
  const { W, mix, bumps, fir, rock, part, at, snowCol, along, snowOn, snowFir, litter, tuft, windowGlow, fireflies } = h;
  const r1 = (n) => Math.round(n * 10) / 10;
  // many short strokes of one colour as a single path (marsh stems, twigs): light on the SVG
  function strokes(k, segs, col, w = 1, o = 1) {
    if (!segs.length) return;
    const d = segs.map(([a, b]) => `M${r1(a[0])} ${r1(a[1])}L${r1(b[0])} ${r1(b[1])}`).join('');
    k.raw(`<path d="${d}" fill="none" stroke="${k.T(col)}" stroke-width="${w}" stroke-linecap="round"${o < 1 ? ` opacity="${o}"` : ''}/>`);
  }
  // a fan of grass blades cut as one piece of paper
  function grassFan(k, x, y, s, col, n = 7, spread = 70, opt = {}) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (-spread / 2 + spread * i / (n - 1) + k.J(6)) * Math.PI / 180, L = (16 + k.rnd() * 8) * s;
      pts.push([x - 2 * s + i * 4 * s / n, y, 1], [x + Math.sin(a) * L, y - Math.cos(a) * L, 1], [x - 2 * s + (i + 0.6) * 4 * s / n, y, 1]);
    }
    k.poly(pts, col, { jit: 0.2, sh: false, ...opt });
  }
  // a band of water (or anything) of growing width along a centre line
  function ribbon(k, pts, w0, w1, col, opt = {}) {
    const n = pts.length, L = [], Rr = [];
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      const w = (w0 + (w1 - w0) * i / (n - 1)) / 2;
      L.push([p[0] - dy * w, p[1] + dx * w]); Rr.unshift([p[0] + dy * w, p[1] - dx * w]);
    }
    k.cut([...L, ...Rr], col, opt);
  }
  // one edge of such a band, as a list of points (for banks, ice and mud lines)
  function edge(pts, w0, w1, side) {
    const n = pts.length;
    return pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      const w = (w0 + (w1 - w0) * i / (n - 1)) / 2 * side;
      return [p[0] - dy * w, p[1] + dx * w];
    });
  }

  // ───────────── hardwood woods ─────────────
  const RIDGE = '#a2b4bc', RIDGE2 = '#96aab0';
  const FAR = '#8db07e', FARD = '#7ea271', GLADE = '#a9c88a';
  const MAPLE = '#6a9a58', MAPLE_L = '#82b06a', RMAPLE = '#76a35e', RMAPLE_L = '#8db872', OAK = '#5d8650', OAK_L = '#6f9860';
  const POPLAR = '#7fae62', POPLAR_L = '#98c27a', ZONE = '#7fa66e', ZONE_L = '#8cb07a';
  const NEAR = '#557d4a', NEAR_L = '#6a9258', UNDER = '#668c55', UNDER_L = '#7aa064';
  const SHADE = '#4e7046', FLOOR = '#5f8150', LAWN = '#86a865', LAWN_D = '#779a5a', BANK = '#6a9656', MOSS = '#7f9e4c';
  const LITTER = '#9e8a5c', LITTER_D = '#857048';
  const FERN = '#5a9450', FERN_L = '#6fa860', LAUREL = '#3f6446', LAUREL_L = '#57795a', MAYAP = '#74b05a';
  const HEM = '#3e5d4c', PINE = '#46685a', PINE_L = '#5a7e68';
  const POP_T = '#a39d92', OAK_T = '#6f6158', MAP_T = '#857a70', BIG_T = '#5f544c', LOG = '#7a6450';
  const WATER = '#8ab4c2', WATER_L = '#c6dfe4';
  const STONES = ['#b9b4a6', '#a5a091', '#c9c5b8', '#9a968b'];
  const DOG = '#6e9e5c', DOG_L = '#86b26e', BUD = '#78a862', BUD_L = '#8cba72';
  const TYPES = { m: [MAPLE, MAPLE_L], r: [RMAPLE, RMAPLE_L], o: [OAK, OAK_L], p: [POPLAR, POPLAR_L], z: [ZONE, ZONE_L] };

  // the far canopy's top edge, lower in the middle where the creek's hollow runs back into the hills
  const canTop = (hz, x) => hz - 26 + 16 * Math.exp(-(((x - 160) / 40) ** 2)) + bumps(x, 16, 5, 3) + Math.sin(x / 50) * 2.4;
  // the stand, back to front: x, trunk width, bark, crown kind, lean, crown centre y, crown size, foot of the trunk.
  // Heights, girths and spacing all differ: a thin maple here, an old oak there, a tulip poplar towering over the rest.
  // Behind the feeder only a few thin, pale trees stand in a sunlit opening.
  const TREES = [
    [140, 2.6, POP_T, 'm', 0.8, 176, 12, 248], [90, 3, MAP_T, 'r', 1.4, 166, 15, 250], [262, 2.4, MAP_T, 'z', 0.6, 172, 19, 248],
    [330, 2.6, MAP_T, 'z', 1, 166, 21, 248], [300, 3.2, OAK_T, 'z', -0.6, 180, 15, 250], [196, 2.6, MAP_T, 'm', -1.4, 166, 15, 250],
    [54, 6, MAP_T, 'm', 0.6, 160, 21, 256], [234, 4.4, MAP_T, 'r', 0.4, 160, 16, 256],
    [118, 12, OAK_T, 'o', -0.6, 160, 31, 262], [216, 9, POP_T, 'p', 0.4, 132, 30, 262], [378, 14, OAK_T, 'o', -1.2, 140, 33, 264],
  ];
  let TREE = TREES[0];
  // many lumpy blobs of one colour as a single path (far lighter than a path each), with one shared shadow
  function blobs(k, list, col, { sh = false, so = 0.13, o = 0 } = {}) {
    if (!list.length) return;
    let d = '';
    for (const [cx, cy, rx, ry, n = 8, lump = 0.16] of list) {
      // tiny ones (flowers, berries, buds) as plain ellipses
      if ((rx < 2.6 && ry < 2.6) || !n) { const a = r1(rx), b = r1(ry); d += `M${r1(cx - rx)} ${r1(cy)}a${a} ${b} 0 1 0 ${r1(2 * rx)} 0a${a} ${b} 0 1 0 ${r1(-2 * rx)} 0Z`; continue; }
      const off = k.rnd() * 6.28, P = [], R = rx >= 4 && ry >= 4 ? Math.round : r1;
      for (let i = 0; i < n; i++) { const a = off + i / n * 6.283, q = 1 + k.J(lump); P.push([cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q]); }
      const M = (i) => { const a = P[i % n], b = P[(i + 1) % n]; return `${R((a[0] + b[0]) / 2)} ${R((a[1] + b[1]) / 2)}`; };
      d += `M${M(n - 1)}`;
      for (let i = 0; i < n; i++) d += `Q${R(P[i][0])} ${R(P[i][1])} ${M(i)}`;
      d += 'Z';
    }
    if (sh) k.raw(`<path d="${d}" transform="translate(1.4 2.2)" fill="#1f1820" opacity="${so}"/>`);
    k.raw(`<path d="${d}" fill="${k.T(col)}"${o ? ` opacity="${o}"` : ''}/>`);
  }
  function crownCut(k, x, y, r, t) {
    const [c, l] = TYPES[t], J = () => 1 + k.J(0.08);
    if (t === 'z') { k.blob(x, y, r * 1.1 * J(), r * 0.74 * J(), c, { lump: 0.18, n: 11, so: 0.08 }); blobs(k, [[x - r * 0.3, y - r * 0.3, r * 0.5, r * 0.26]], l); return; }
    if (t === 'o') {
      // white/red oak: broad, flat-topped and uneven, built of several lumps
      k.blob(x - r * 0.74, y + r * 0.18, r * 0.62 * J(), r * 0.42, c, { lump: 0.22, n: 9, sh: false });
      k.blob(x + r * 0.8, y + r * 0.06, r * 0.6 * J(), r * 0.46, c, { lump: 0.22, n: 9, sh: false });
      k.blob(x + r * 0.1, y - r * 0.08, r * 1.16 * J(), r * 0.62, c, { lump: 0.22, n: 12, so: 0.12 });
      blobs(k, [[x - r * 0.42, y - r * 0.38, r * 0.5, r * 0.28], [x + r * 0.5, y - r * 0.34, r * 0.4, r * 0.24], [x + r * 0.9, y - r * 0.08, r * 0.3, r * 0.2]], l);
      return;
    }
    if (t === 'p') {
      // tulip poplar: tall and high-crowned, the crown broken into a top mass and two lower clusters on short limbs,
      // with sky between them
      strokes(k, [[[x, y + r * 0.6], [x - r * 0.5, y + r * 0.3]], [[x, y + r * 0.35], [x + r * 0.42, y + r * 0.1]], [[x, y + r * 0.1], [x - r * 0.2, y - r * 0.3]]], '#8a8276', 1.3);
      clumpCrown(k, x + r * 0.05, y - r * 0.38, r * 0.54, r * 0.66, c, l, 6, 0.4);
      blobs(k, [[x - r * 0.5, y + r * 0.28, r * 0.34, r * 0.22, 9, 0.26], [x - r * 0.32, y + r * 0.2, r * 0.22, r * 0.18, 8, 0.24], [x + r * 0.44, y + r * 0.06, r * 0.3, r * 0.22, 9, 0.26]], c, { sh: true, so: 0.12 });
      blobs(k, [[x - r * 0.56, y + r * 0.2, r * 0.16, r * 0.09, 7, 0.2], [x + r * 0.4, y - r * 0.02, r * 0.14, r * 0.08, 7, 0.2]], l);
      return;
    }
    if (t === 'r') {
      // red maple: upright, uneven
      clumpCrown(k, x, y - r * 0.1, r * 0.84, r * 0.94, c, l, 6, 0.3);
      return;
    }
    // sugar maple: broad and dense, lumpy at the edge
    clumpCrown(k, x, y, r * 0.98, r * 0.82, c, l, 7, 0.2);
  }
  // a crown as a cluster of leaf clumps of uneven size around a core (one cut of paper), lit clumps up on the left.
  // Its own hash for the jitter, so the base drawing's random stream is untouched
  const hr = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
  function clumpCrown(k, x, y, rx, ry, c, l, n, skew) {
    const L = [[x, y + ry * 0.06, rx * 0.74, ry * 0.72, 11, 0.2]], Lt = [];
    for (let i = 0; i < n; i++) {
      const u = hr(x * 3.1 + i * 7.7), v = hr(y * 1.7 + i * 5.3);
      const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * Math.PI * 1.5 + (u - 0.5) * 0.5 + skew * 0.3, d = 0.5 + v * 0.22;
      const cx = x + Math.cos(a) * rx * d, cy = y + Math.sin(a) * ry * d, q = 0.3 + u * 0.2;
      L.push([cx, cy, rx * q * 1.1, ry * q * 0.8, 9, 0.22]);
      if (Math.cos(a) < 0.35 && Math.sin(a) < 0.2 && i % 2 === 0) Lt.push([cx - rx * q * 0.18, cy - ry * q * 0.25, rx * q * 0.62, ry * q * 0.42, 8, 0.25]);
    }
    // a clump hanging low on one side so no two crowns sit like balls
    L.push([x + (skew > 0.25 ? -1 : 1) * rx * 0.55, y + ry * 0.5, rx * 0.34, ry * 0.24, 8, 0.24]);
    blobs(k, L, c, { sh: true, so: 0.12 }); blobs(k, Lt, l);
  }
  // a trunk: flared at the foot, shaded right and lit left; the old ones get ridged bark and a fork into the crown
  function trunk(k, x, w, c, lean, top, b, calm) {
    k.cut([[x - w * 0.4 + lean, top, 1], [x + w * 0.4 + lean, top, 1], [x + w * 0.5, b - 8], [x + w * 0.9, b, 1], [x - w * 0.9, b, 1], [x - w * 0.5, b - 8]], c, { smooth: false, jit: 0.3, so: calm ? 0.06 : 0.12 });
    if (w > 3.5 && !calm) {
      k.line([[x + w * 0.22 + lean, top + 4], [x + w * 0.3, b - 3]], mix(c, '#2e2a26', 0.3), w * 0.26, { o: 0.7 });
      k.line([[x - w * 0.2 + lean, top + 4], [x - w * 0.24, b - 4]], mix(c, '#fffaf0', 0.3), w * 0.2, { o: 0.7 });
    }
    if (w > 8) {
      const seg = [];
      for (let i = 0; i < w * 1.6; i++) { const u = k.J(0.34), y0 = top + 6 + k.rnd() * (b - top - 20), L = 8 + k.rnd() * 14, t = (y0 - top) / (b - top); seg.push([[x + u * w + lean * (1 - t), y0], [x + u * w * 1.05 + lean * (1 - t) + k.J(0.6), y0 + L]]); }
      strokes(k, seg, mix(c, '#2a2420', 0.42), 0.9, 0.6);
    }
  }
  // a leafless crown as a few strokes, in the shape of its kind: o = spreading oak, p = tall narrow poplar, m/r = maple vase.
  // Fine twigs at the tips and a faint haze of them behind, snow along the flatter limbs
  const BARE = { o: [0.62, 0.3, 0.72, 0.3], p: [0.2, 0.14, 0.8, 0.5], m: [0.4, 0.2, 0.74, 0.34], r: [0.32, 0.18, 0.76, 0.38], z: [0.4, 0.22, 0.74, 0.34] };
  function bareCrown(k, x, base, ht, w, col, snow = false, t = 'm', depth = 4, ang0 = -Math.PI / 2) {
    const [spr, sj, dec, trunkF] = BARE[t] || BARE.m;
    const B = [[], [], [], []], S = [];
    const grow = (x0, y0, ang, len, wd, d) => {
      const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
      B[wd > 1.8 ? 0 : wd > 1 ? 1 : 2].push([[x0, y0], [x1, y1]]);
      if (snow && wd > 0.9 && Math.abs(x1 - x0) > Math.abs(y1 - y0) * 0.5) S.push([[x0, y0 - wd * 0.55], [x1, y1 - wd * 0.55]]);
      if (d > 0) {
        grow(x1, y1, ang - spr - k.rnd() * sj + k.J(0.12), len * (dec + k.J(0.06)), wd * 0.62, d - 1);
        grow(x1, y1, ang + spr * 0.9 + k.rnd() * sj + k.J(0.12), len * (dec - 0.03 + k.J(0.06)), wd * 0.62, d - 1);
        if (t === 'o' && d === depth) grow(x1, y1, ang + k.J(0.2), len * 0.6, wd * 0.5, d - 2);
      } else for (let i = 0; i < 2; i++) { const a = ang + k.J(0.7), l = len * 0.5; B[3].push([[x1, y1], [x1 + Math.cos(a) * l, y1 + Math.sin(a) * l]]); }
    };
    const hw = t === 'p' ? ht * 0.24 : t === 'o' ? ht * 0.56 : ht * 0.42;
    if (ang0 === -Math.PI / 2) k.blob(x, base - ht * 0.62, hw, ht * 0.34, col, { lump: 0.25, n: 10, sh: false, o: 0.07 });
    grow(x, base, ang0 + k.J(0.06), ht * trunkF, w, depth);
    strokes(k, B[0], col, Math.max(2, w * 0.8)); strokes(k, B[1], col, 1.3); strokes(k, B[2], col, 0.8); strokes(k, B[3], col, 0.5, 0.75);
    if (snow) strokes(k, S, snowCol(k), 1.2);
  }
  // the hemlock over the hollow: soft drooping tiers of flat sprays, wider and heavier on one side, the leader nodding
  // at the top as hemlocks do. [down from the top, reach left, reach right, droop at the tips, tier depth]
  const PINE_AT = [168, 258, 118];
  const PINE_TIERS = [[5, 4, 6, 3, 8], [14, 9, 12, 5, 10], [24, 14, 9, 7, 11], [34, 12, 18, 8, 12], [45, 20, 14, 9, 13], [56, 15, 23, 10, 13], [68, 25, 19, 11, 14], [81, 20, 28, 12, 14], [94, 28, 22, 12, 13]];
  // each tier's outline: up-arched from the trunk, drooping out to soft tips, a ragged lower fringe
  const tierPts = (x, top, [dy, L, Rr, d, th], i) => {
    const ty = top + dy, P = [[x, ty - 1.5]];
    P.push([x + Rr * 0.4, ty + d * 0.15], [x + Rr * 0.82, ty + d * 0.6], [x + Rr, ty + d + 1, 1], [x + Rr * 0.8, ty + d + th * 0.3], [x + Rr * 0.55, ty + th * 0.75 + (i % 2) * 1.5], [x + Rr * 0.28, ty + th * 0.95]);
    P.push([x, ty + th * 0.8], [x - L * 0.28, ty + th * 0.95], [x - L * 0.55, ty + th * 0.72 + ((i + 1) % 2) * 1.5], [x - L * 0.8, ty + d + th * 0.3], [x - L, ty + d + 1, 1], [x - L * 0.82, ty + d * 0.6], [x - L * 0.4, ty + d * 0.15]);
    return P;
  };
  function whitePine(k, x, base, ht) {
    const top = base - ht;
    k.line([[x, base], [x + 1, base - ht * 0.5], [x, top + 6]], '#5b4a3e', 3, { sh: true, smooth: true });
    // the nodding leader
    k.line([[x, top + 8], [x + 0.5, top + 2], [x + 2.2, top - 0.6]], PINE, 1.6, { smooth: true });
    PINE_TIERS.forEach((T, i) => k.cut(tierPts(x, top, T, i), i % 2 ? PINE : HEM, { jit: 0.5, so: 0.14 }));
    // soft light along the top of each tier
    blobs(k, PINE_TIERS.flatMap(([dy, L, Rr, d]) => [[x - L * 0.45, top + dy + d * 0.3, L * 0.32, 1.5, 7, 0.3], [x + Rr * 0.45, top + dy + d * 0.3, Rr * 0.32, 1.5, 7, 0.3]]), PINE_L);
  }
  function dogwood(k, x, base, cols, { flowers = null, berries = false, s = 1 } = {}) {
    k.line([[x, base], [x - 1, base - 16 * s]], '#6b5444', 2.2 * s, { sh: true });
    const tw = [];
    for (const [dy, w] of [[-14, 1], [-22, 0.86], [-30, 0.6]]) { tw.push([[x - 1, base + (dy + 4) * s], [x - 16 * w * s, base + dy * s]], [[x - 1, base + (dy + 4) * s], [x + 16 * w * s, base + (dy - 1) * s]]); }
    strokes(k, tw, '#6b5444', 1);
    const F = [], C = [];
    [[-14, 22, -3], [-22, 17, 4], [-30, 11, -1]].forEach(([dy, r, ox], i) => {
      const cx = x + ox * s, cy = base + dy * s; r *= s;
      k.blob(cx, cy, r, 4.6 * s, cols[0], { lump: 0.24, n: 10, so: 0.14 });
      blobs(k, [[cx - 2, cy - 2 * s, r * 0.7, 2.4 * s]], cols[1]);
      if (flowers) for (let j = 0; j < 9 - i; j++) { const fx = cx - r * 0.9 + (j + 0.5) * (r * 1.8 / (9 - i)) + k.J(1.4), fy = cy - 1.6 * s + k.J(2); F.push([fx, fy, 2.4 * s, 2 * s, 6, 0.2]); C.push([fx, fy, 0.6, 0.6, 5, 0]); }
      if (berries) for (let j = 0; j < 4; j++) k.dot(cx - r * 0.6 + j * r * 0.4 + k.J(1), cy - 3 + k.J(1), 1.1, '#d0302a');
    });
    if (flowers) { blobs(k, F, flowers, { sh: true, so: 0.1 }); blobs(k, C, '#b8b060'); }
  }
  function redbud(k, x, base, cols, { bloom = false, s = 1 } = {}) {
    k.line([[x, base], [x + 1, base - 14 * s]], '#5b4a3e', 2.4 * s, { sh: true });
    strokes(k, [[-14, -30], [12, -32], [0, -38], [-7, -26], [18, -24]].map(([dx, dy]) => [[x + 1, base - 14 * s], [x + dx * s, base + dy * s]]), '#5b4a3e', 1.2);
    if (bloom) {
      // the magenta flowers come along the bare twigs before the leaves
      const A = [], B = [];
      for (let i = 0; i < 60; i++) { const a = k.rnd() * 6.28, d = Math.sqrt(k.rnd()), r = (1.2 + k.rnd() * 0.9) * Math.sqrt(s); (i % 3 ? A : B).push([x + Math.cos(a) * d * 19 * s, base - 29 * s + Math.sin(a) * d * 12 * s, r, r, 5, 0.1]); }
      blobs(k, A, cols[0], { sh: true, so: 0.1 }); blobs(k, B, cols[1]);
      return;
    }
    for (const [dx, dy, r] of [[-8, -26, 11], [9, -27, 11], [0, -34, 10]]) k.blob(x + dx * s, base + dy * s, r * s, r * 0.74 * s, cols[0], { lump: 0.14, n: 9, so: 0.13 });
    blobs(k, [[x - 4 * s, base - 33 * s, 7 * s, 4 * s]], cols[1]);
  }
  // fern clumps and their colours as one path per colour
  function fernBed(k, list, col, colL, ang = [-164, -134, -104, -76, -46, -16], droop = 0.3, sh = true) {
    const R0 = Math.round;
    const one = (x, y, len, a) => {
      const rr = a * Math.PI / 180, c = Math.cos(rr), sn = Math.sin(rr), L = [], R = [], n = 5;
      for (let i = 0; i <= n; i++) {
        const t = i / n, px = x + c * len * t, py = y + sn * len * t + droop * len * t * t, lw = len * 0.22 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.08));
        L.push(`${R0(px - sn * lw + c * lw * 0.5)} ${R0(py + c * lw + sn * lw * 0.5)}L${R0(px)} ${R0(py)}`);
        R.unshift(`${R0(px + sn * lw + c * lw * 0.5)} ${R0(py - c * lw + sn * lw * 0.5)}L${R0(px)} ${R0(py)}`);
      }
      return 'M' + [...L, ...R].join('L') + 'Z';
    };
    let d1 = '', d2 = '';
    for (const [x, y, s] of list) (s < 0.9 ? ang.filter((_, i) => i % 3 !== 2) : ang).forEach((a, i) => { const p = one(x + k.J(1), y, 30 * s * (0.85 + k.rnd() * 0.3), a + k.J(8)); if (i % 2) d2 += p; else d1 += p; });
    if (sh) k.raw(`<path d="${d1}${d2}" transform="translate(1.2 1.8)" fill="#1f1820" opacity="0.12"/>`);
    k.raw(`<path d="${d1}" fill="${k.T(col)}"/><path d="${d2}" fill="${k.T(colL)}"/>`);
  }
  // the creek: across the yard from side to side at mid-depth
  const CREEK = [[-14, 304], [20, 300], [56, 303], [92, 311], [128, 314], [162, 308], [198, 301], [236, 304], [272, 312], [310, 317], [348, 313], [404, 306]];
  const CW = [12, 15];
  const UNDERS = [[86, 240, 12], [150, 236, 14], [196, 242, 14], [272, 242, 12], [322, 244, 12]];
  const STEPS = [[96, 300, 10], [102, 310, 11], [108, 321, 12]];
  const FERNS_FAR = [[196, 294, 0.42], [232, 296, 0.48], [282, 297, 0.4], [62, 292, 0.42]];
  const FERNS_NEAR = [[74, 338, 0.8], [184, 342, 0.7], [326, 344, 0.8], [252, 342, 0.6], [10, 410, 1.3], [262, 420, 1.2], [376, 396, 1.3], [80, 520, 1.4]];
  const MAYAPPLES = [[112, 334], [126, 338], [138, 331], [150, 336], [120, 345], [140, 344], [160, 341], [102, 342]];
  const LAUREL_AT = [[346, 290, 20], [374, 286, 18], [396, 292, 16], [328, 296, 12]];
  const LOGAT = [[216, 337], [310, 329]];
  // the big old tree close by on the left: a full trunk with ridged bark and roots, forking into two limbs under its crown
  const NEAR_LEAF = [[-6, 174, 28, 19], [34, 168, 27, 16], [72, 172, 21, 12], [6, 196, 22, 11], [52, 192, 18, 10], [92, 174, 12, 7], [18, 156, 17, 8]];
  function nearTree(k) {
    k.cut([[-8, 346, 1], [2, 336], [12, 322], [16, 290], [18, 250], [19, 226, 1], [41, 226, 1], [42, 262], [44, 300], [48, 326], [58, 336], [74, 345, 1]], BIG_T, { jit: 0.5, so: 0.2 });
    ribbon(k, [[25, 234], [14, 212], [2, 192], [-8, 176], [-18, 164]], 15, 8, BIG_T, { jit: 0.4, so: 0.18 });
    ribbon(k, [[34, 234], [44, 214], [56, 196], [70, 182], [88, 172]], 11, 3.5, BIG_T, { jit: 0.4, so: 0.18 });
    ribbon(k, [[48, 206], [64, 200], [82, 198]], 4, 1.4, BIG_T, { sh: false, jit: 0.3 });
    k.line([[36, 234], [38, 280], [40, 320], [52, 338]], '#463e38', 6, { o: 0.6, smooth: true });
    k.line([[22, 234], [20, 280], [16, 320], [8, 336]], '#857868', 4, { o: 0.55, smooth: true });
    const seg = [];
    for (let i = 0; i < 26; i++) { const u = 17 + k.rnd() * 24, y0 = 222 + k.rnd() * 100, L = 10 + k.rnd() * 16; seg.push([[u, y0], [u + k.J(1), y0 + L]]); }
    strokes(k, seg, '#433a34', 1.1, 0.7);
    blobs(k, [[30, 332, 12, 3], [62, 340, 8, 2], [4, 340, 7, 2]], MOSS);
  }

  const woods = {
    R: { hz: 186, sky: ['#8fbfe0', '#aed3ea', '#c9e3f0', '#e3f1f2'], skyMix: null, clouds: 2, sunX: 286, sunY: 76, dawnX: 168, duskX: 188 },
    scene(k, R) {
      const hz = R.hz;
      // a hazy wooded ridge far off, seen over the dip in the trees
      k.torn((x) => hz - 30 + Math.sin(x / 110 + 0.6) * 5 + bumps(x, 9, 2.4, 5), RIDGE, { jag: 0.9, so: 0.04, step: 5 });
      k.torn((x) => hz - 22 + Math.sin(x / 80 + 2.2) * 4 + bumps(x, 11, 2, 7), RIDGE2, { jag: 0.9, so: 0.05, step: 5 });
      if (k.lit) for (const [x, y] of [[150, hz - 16], [170, hz - 19], [182, hz - 15]]) { k.glow(x, y, 7, k.m.glow, 0.7); k.dot(x, y, 0.9, '#ffe9a8', { raw: true }); }
      k.torn((x) => canTop(hz, x), FAR, { jag: 1, so: 0.08 });
      at(k, 'farCanopy');
      k.torn((x) => canTop(hz, x) + 14 + bumps(x, 22, 5, 9), FARD, { jag: 1, so: 0.1 });
      // the woods' shady inside, a sunlit opening deeper in behind the feeder, the floor
      k.torn((x) => hz + 2 + Math.sin(x / 60) * 2, SHADE, { jag: 1, so: 0.1, rimW: 1, step: 9 });
      // the opening: far crowns standing in the sun, a few slim trunks under them, all pale and low in contrast
      blobs(k, [[256, hz + 20, 16, 10], [276, hz + 12, 20, 12], [300, hz + 17, 22, 11], [324, hz + 13, 17, 10], [340, hz + 24, 14, 9], [266, hz + 34, 17, 8], [292, hz + 36, 24, 9], [318, hz + 38, 18, 8], [286, hz + 25, 14, 9]].map((p) => [...p, 9, 0.3]), GLADE, { o: 0.34 });
      for (const [x, w, y0] of [[263, 1.6, 26], [281, 2.2, 30], [296, 1.4, 34], [309, 2, 30], [331, 1.6, 28]]) k.rect(x, hz + y0, w, 58 - y0, '#b6ae9e', { sh: false, jit: 0.2, o: 0.4 });
      blobs(k, [[272, hz + 9, 12, 6], [298, hz + 12, 14, 6], [322, hz + 9, 10, 5], [288, hz + 30, 12, 4]].map((p) => [...p, 8, 0.3]), GLADE, { o: 0.3 });
      k.torn((x) => hz + 64 + Math.sin(x / 70 + 1) * 2.4, FLOOR, { jag: 1.2 });
      // a pale row of trunks deep in the woods, unevenly spaced (only a couple behind the feeder)
      const back = [];
      for (let x = 2 + k.rnd() * 6; x < W; x += 9 + k.rnd() * 22) {
        const w = 1.4 + k.rnd() * 3, top = hz - 4 + k.rnd() * 8;
        if (x > 240 && x < 350 && k.rnd() < 0.7) continue;
        back.push([x, top, w]);
      }
      for (const [x, top, w] of back) { const calm = x > 236 && x < 350; k.rect(x, top, w, hz + 60 - top, calm ? '#8a9a84' : (x * 7) % 2 > 1 ? '#7e7a70' : '#8c887c', { sh: false, jit: 0.3, o: calm ? 0.5 : 0.78 }); }
      part(k, 'under', () => {
        blobs(k, UNDERS.map(([x, y, r]) => [x, y, r, r * 0.5, 10, 0.22]), UNDER, { sh: true, so: 0.1 });
        blobs(k, UNDERS.filter(([x]) => x < 236 || x > 350).map(([x, y, r]) => [x - r * 0.3, y - r * 0.2, r * 0.5, r * 0.22]), UNDER_L);
      });
      // the stand: each trunk, then its crown
      for (const T of TREES) {
        const [x, w, c0, t, lean, cy, cr, b] = T, calm = x > 236 && x < 350, c = calm ? mix(c0, '#8a9a84', 0.5) : c0;
        TREE = T;
        trunk(k, x, w, c, lean, cy + cr * 0.3, b + k.J(2), calm);
        part(k, 'crowns', () => crownCut(k, x + lean, cy, cr, t));
      }
      // a young spruce-shaped hemlock in the left woods and an old hemlock over the hollow, both evergreen
      fir(k, 84, hz + 72, 92, 18, HEM, 6);
      at(k, 'hemlock');
      whitePine(k, ...PINE_AT);
      at(k, 'pine');
      at(k, 'trunks');
      // understory at the woods' edge: a redbud and a flowering dogwood
      part(k, 'redbud', () => redbud(k, 82, hz + 80, [BUD, BUD_L], { s: 1.2 }));
      part(k, 'dogwood', () => dogwood(k, 132, hz + 82, [DOG, DOG_L], { s: 1.15 }));
      // the old fieldstone wall, a tumbled gap in it
      const wy = hz + 86;
      k.torn((x) => wy + 2 + Math.sin(x / 90) * 1.4, BANK, { jag: 1, bottom: wy + 16 });
      for (const [a, b] of [[-10, 126], [174, W + 10]]) k.poly([[a, wy + 13], [b, wy + 13], [b, wy - 4], [a, wy - 4]], '#6f6a60', { sh: false, jit: 0.6 });
      const SL = [[], [], [], []];
      for (let row = 0; row < 3; row++) for (let x = -6 + row * 9; x < W + 8; x += 17 + ((x * 7) % 9)) {
        if (x > 122 && x < 178) continue;
        SL[(Math.round(x / 7) + row) & 3].push([x + k.J(1.5), wy + 8 - row * 7, 9 - row * 0.8 + k.J(1.5), 4.4 + k.J(0.4), 6, 0.16]);
      }
      for (const [x, y, r] of [[128, wy + 10, 7], [136, wy + 16, 5], [172, wy + 12, 6], [166, wy + 4, 6]]) SL[0].push([x, y, r, r * 0.55, 7, 0.2]);
      SL.forEach((L, i) => blobs(k, L, STONES[i], { sh: true, so: 0.14 }));
      blobs(k, [26, 58, 214, 262, 330].map((x) => [x, wy - 9.6, 6, 1.6, 7]), MOSS);
      at(k, 'wall');
      // the yard at the wood's edge: shade, moss and last year's leaves on the ground
      k.torn((x) => wy + 16 + Math.sin(x / 110 + 2) * 3, LAWN, { jag: 1.2 });
      blobs(k, [[40, 360, 48, 9], [250, 352, 60, 8], [330, 392, 50, 10], [60, 430, 70, 12], [270, 470, 80, 14], [40, 520, 60, 12], [320, 540, 70, 12], [210, 410, 34, 7], [180, 296, 40, 4]].map((p) => [...p, 11, 0.3]), LAWN_D, { o: 0.6 });
      blobs(k, [[214, 294, 30, 3], [300, 296, 34, 3.4], [40, 294, 26, 3], [190, 330, 34, 5], [300, 340, 40, 5], [100, 376, 40, 7], [300, 400, 46, 8], [180, 480, 60, 10], [360, 470, 30, 7], [80, 470, 40, 8]].map((p) => [...p, 11, 0.32]), LITTER, { o: 0.5 });
      const lf = [];
      for (let i = 0; i < 46; i++) { const x = k.rnd() * W, y = 290 + k.rnd() * 260, a = k.rnd() * 3.14, l = 2 + (y - 280) / 80; lf.push([[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l * 0.5]]); }
      strokes(k, lf, LITTER_D, 1.6, 0.6);
      at(k, 'floor');
      // the far bank: ferns along the wall's foot, mountain laurel on the right
      part(k, 'ferns', () => fernBed(k, FERNS_FAR, FERN, FERN_L, undefined, 0.3, false));
      part(k, 'laurel', () => {
        blobs(k, LAUREL_AT.map(([x, y, r]) => [x, y, r, r * 0.62, 11, 0.2]), LAUREL, { sh: true });
        blobs(k, LAUREL_AT.map(([x, y, r]) => [x - r * 0.25, y - r * 0.3, r * 0.55, r * 0.26, 8, 0.25]), LAUREL_L);
      });
      // mountain laurel in bloom (June): clusters of pale pink cups
      part(k, 'laurelBloom', () => {
        const A = [], B = [];
        for (const [x, y, r] of LAUREL_AT) for (let i = 0; i < 6; i++) { const a = k.rnd() * 6.28, d = Math.sqrt(k.rnd()) * 0.8, cx = x + Math.cos(a) * d * r, cy = y - 2 + Math.sin(a) * d * r * 0.5; A.push([cx, cy, 2.8, 2.2, 7, 0.2]); B.push([cx + 0.6, cy - 0.6, 1.2, 1, 5, 0]); }
        blobs(k, A, '#f2d2dc'); blobs(k, B, '#fbf2f4');
      });
      // the creek across the yard
      ribbon(k, CREEK.map(([x, y]) => [x, y + 0.6]), CW[0] + 8, CW[1] + 9, BANK, { sh: false, jit: 0.6 });
      ribbon(k, CREEK, CW[0], CW[1], WATER, { sh: false, jit: 0.5 });
      strokes(k, [2, 4, 6, 8, 10].map((i) => { const [x, y] = CREEK[i]; return [[x - 9, y - 1.5], [x + 7, y - 1]]; }), WATER_L, 1, 0.8);
      at(k, 'creek');
      // stepping stones across
      blobs(k, STEPS.map(([x, y, w]) => [x, y, w / 2, 3, 8, 0.1]), '#a5a091', { sh: true, so: 0.2 });
      blobs(k, STEPS.map(([x, y, w]) => [x - 1, y - 1, w * 0.32, 1.4, 7]), '#c9c5b8');
      // the near bank: mayapples, ferns, a mossy fallen log with bracket fungus, a glacial boulder
      part(k, 'mayapple', () => {
        strokes(k, MAYAPPLES.map(([x, y]) => [[x, y + 9], [x, y]]), '#6a8a48', 1);
        blobs(k, MAYAPPLES.map(([x, y]) => [x, y, 8.4, 3, 9, 0.12]), MAYAP, { sh: true, so: 0.14 });
        strokes(k, MAYAPPLES.flatMap(([x, y]) => [[[x - 7, y + 0.6], [x, y - 1.6]], [[x, y - 1.6], [x + 7, y + 0.6]]]), '#5f9a48', 0.6, 0.7);
      });
      const [[la, lb], [lc, ld]] = LOGAT;
      k.cut([[la, lb + 4, 1], [la + 2, lb - 4], [lc - 2, ld - 6], [lc + 3, ld - 3], [lc + 2, ld + 2], [la + 4, lb + 6]], LOG, { jit: 0.5, so: 0.18 });
      k.blob(lc + 1.4, ld - 2, 3, 4, '#a08a70', { n: 7, sh: false }); k.dot(lc + 1.4, ld - 2, 1.2, '#7a6450');
      strokes(k, [[[la + 10, lb - 1], [la + 40, lb - 4]], [[la + 50, lb - 3.4], [lc - 10, ld - 3]]], '#5e4c3e', 0.8, 0.6);
      blobs(k, [[la + 30, lb - 4.6, 18, 2, 9], [lc - 20, ld - 5.2, 12, 1.6, 8]], MOSS);
      blobs(k, [[la + 60, lb - 1, 4, 1.8, 7], [la + 66, lb + 1.4, 3.2, 1.4, 7]], '#c8a070', { sh: true });
      rock(k, 360, 330, 26, 13, '#9a968d'); blobs(k, [[356, 318, 8, 2]], MOSS);
      part(k, 'fernsNear', () => fernBed(k, FERNS_NEAR, FERN, FERN_L));
      const tf = [];
      for (let i = 0; i < 22; i++) {
        const x = 8 + k.rnd() * 374, y = 324 + k.rnd() * (i < 12 ? 20 : 220), sc = 0.7 + (y - 300) / 400;
        for (const a of [-50, -20, 8, 36]) tf.push([[x, y], [x + Math.sin(a * Math.PI / 180) * 7 * sc, y - Math.cos(a * Math.PI / 180) * 8 * sc]]);
      }
      strokes(k, tf, BANK, 1.2);
      nearTree(k);
      part(k, 'bough', () => { blobs(k, NEAR_LEAF.map(([x, y, rx, ry]) => [x, y, rx, ry, 11, 0.24]), NEAR, { sh: true, so: 0.14 }); blobs(k, NEAR_LEAF.map(([x, y, rx, ry]) => [x + rx * 0.1, y - ry * 0.4, rx * 0.6, ry * 0.4, 8, 0.26]), NEAR_L); });
      at(k, 'near');
      part(k, 'fireflies', () => fireflies(k, 9));
    },
    seasons: {
      winter: {
        map: {
          [FAR]: '#ab9fa4', [FARD]: '#9d9196', [SHADE]: '#c4cad6', [FLOOR]: '#e2e8f0', [GLADE]: '#e4eaf2', [HEM]: '#2f4a3d', [PINE]: '#38574a', [PINE_L]: '#48685a',
          [WATER]: '#6f8c9a', [WATER_L]: '#e8f0f6', [BUD]: '#8a7a6a', [UNDER]: '#a89ca0', [UNDER_L]: '#b8aeb0', [LAWN_D]: '#d4dce8', [RIDGE]: '#aab4c4', [RIDGE2]: '#9eaabc',
          [LITTER]: '#d0d8e4', [LITTER_D]: '#a89a88', [LAUREL]: '#365a40', [LAUREL_L]: '#4a6e52', [LOG]: '#6e5a4a',
        },
        rules: [{ h: [60, 170], to: '#e4ebf4', t: 0.86 }],
        hide: ['crowns', 'redbud', 'dogwood', 'ferns', 'fernsNear', 'fireflies', 'bough', 'under', 'mayapple', 'laurelBloom'],
        at: {
          // the canopy bare: a purple-grey haze of twigs, lighter and darker in patches, fine twig tips along its top
          farCanopy(k, hz) {
            blobs(k, Array.from({ length: 9 }, () => { const x = k.rnd() * W; return [x, canTop(hz, x) + 9, 18 + k.rnd() * 16, 4, 9, 0.3]; }), '#a89ca2', { o: 0.5 });
            const tw = [], tw2 = [];
            for (let i = 0; i < 110; i++) { const x = k.rnd() * W, y = canTop(hz, x) + 3 + k.rnd() * 8, a = -Math.PI / 2 + k.J(0.5), l = 3 + k.rnd() * 6; (i % 3 ? tw : tw2).push([[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]]); }
            strokes(k, tw, '#857476', 0.6, 0.6); strokes(k, tw2, '#9a8c90', 0.8, 0.5);
          },
          // each tree bare in the shape of its kind; the pale ones behind the feeder only a faint haze of twigs
          crowns(k) {
            const [x, w, , t, lean, cy, cr] = TREE, z = t === 'z';
            bareCrown(k, x + lean, cy + cr * 0.5, cr * { z: 1.3, p: 1.15, o: 2.2, m: 1.7, r: 1.5 }[t], z ? 1.6 : w * 0.72, z ? '#a89c98' : '#6e5e58', !z, t, z ? 3 : 4);
            if (t === 'o') blobs(k, Array.from({ length: 6 }, () => [x + k.J(cr * 0.5), cy - cr * 0.1 + k.J(8), 2.4, 1.6, 6]), '#a07e5c');
          },
          // spicebush and saplings in the understory: just a scribble of grey twigs now
          under(k) { const tw = []; for (const [x, y, r] of UNDERS) for (let i = 0; i < 7; i++) { const x0 = x + k.J(r * 0.7), a = -Math.PI / 2 + k.J(0.6), l = r * (0.5 + k.rnd() * 0.5); tw.push([[x0, y + r * 0.4], [x0 + Math.cos(a) * l, y + r * 0.4 + Math.sin(a) * l]]); } strokes(k, tw, '#8a7c78', 0.7, 0.7); },
          hemlock(k, hz) { snowFir(k, 84, hz + 72, 92, 18, '#2f4a3d'); },
          // soft caps of snow along each tier, not one sheet
          pine(k) { const [x, base, ht] = PINE_AT, top = base - ht; blobs(k, PINE_TIERS.flatMap(([dy, L, Rr, d], i) => [[x - L * 0.42, top + dy + d * 0.25 - 0.8, L * (0.3 + (i % 3) * 0.05), 1.6, 7, 0.35], [x + Rr * 0.42, top + dy + d * 0.25 - 0.8, Rr * (0.3 + ((i + 1) % 3) * 0.05), 1.6, 7, 0.35]]), snowCol(k), { o: 0.92 }); },
          redbud(k, hz) { bareCrown(k, 82, hz + 80, 46, 2.2, '#5b4a3e', true, 'm'); },
          dogwood(k, hz) { bareCrown(k, 132, hz + 82, 40, 2.2, '#6b5444', true, 'o'); for (let i = 0; i < 6; i++) k.dot(120 + k.rnd() * 24, hz + 52 + k.rnd() * 12, 1, '#c03028'); },
          wall(k, hz) { const wy = hz + 86; snowOn(k, along(-6, 122, 9, () => wy - 8), 3.4); snowOn(k, along(178, W + 6, 9, () => wy - 8), 3.4); },
          // shelf ice along both banks, snow on the stepping stones; the water stays open in the middle
          creek(k) {
            for (const s of [-1, 1]) ribbon(k, edge(CREEK, CW[0], CW[1], s), 3, 4, '#eef3f8', { sh: false, jit: 0.4 });
            blobs(k, STEPS.map(([x, y, w]) => [x, y - 3, w * 0.44, 1.8, 7]), snowCol(k));
          },
          // Christmas ferns stay green through the winter, poking out of the snow; laurel keeps its leaves under a cap of snow
          ferns(k) { fernBed(k, [[226, 298, 0.5], [62, 292, 0.5]], '#4a7048', '#557a50', [-150, -118, -62, -30], 0.2); },
          fernsNear(k) { fernBed(k, [[72, 336, 0.7], [318, 340, 0.7], [250, 430, 1.1]], '#4a7048', '#557a50', [-150, -118, -62, -30], 0.2); },
          laurel(k) { blobs(k, LAUREL_AT.map(([x, y, r]) => [x + k.J(2), y - r * 0.5, r * 0.7, r * 0.18, 9, 0.3]), snowCol(k)); },
          // the big tree's two limbs bare, twigs reaching up from them, snow along their tops
          near(k) {
            bareCrown(k, -14, 164, 40, 3.2, BIG_T, true, 'o', 4, -Math.PI / 2 - 0.3);
            bareCrown(k, 86, 170, 32, 2.4, BIG_T, true, 'm', 3, -Math.PI / 2 + 0.6);
            bareCrown(k, 54, 194, 28, 2, BIG_T, true, 'm', 3, -Math.PI / 2 + 0.2);
            bareCrown(k, 80, 198, 20, 1.4, BIG_T, true, 'm', 3, -Math.PI / 2 + 0.9);
            snowOn(k, [[-18, 158], [-6, 170], [6, 186], [16, 206]], 2, { so: 0.05, under: 0.6 });
            snowOn(k, [[42, 208], [56, 190], [70, 177], [88, 168]], 1.8, { so: 0.05, under: 0.6 });
            blobs(k, [[30, 330, 14, 2.4, 8]], snowCol(k));
          },
        },
      },
      spring: {
        map: {
          [FAR]: '#b6cc98', [FARD]: '#a8c28a', [MAPLE]: '#a8c46e', [MAPLE_L]: '#bcd47e', [RMAPLE]: '#bc705e', [RMAPLE_L]: '#cc8a72',
          [OAK]: '#b4be7c', [OAK_L]: '#c6cc8c', [POPLAR]: '#a6d07e', [POPLAR_L]: '#bee08e', [ZONE]: '#bcd29e', [ZONE_L]: '#c4d8a4', [GLADE]: '#d2e4ae',
          [SHADE]: '#6e8e58', [FLOOR]: '#7e9e62', [PINE]: '#40624f', [PINE_L]: '#557a60', [HEM]: '#3a5a48', [NEAR]: '#9cba68', [NEAR_L]: '#b2cc7c', [UNDER]: '#a4c47e', [UNDER_L]: '#d8d27a',
          [LAUREL]: '#3f6446', [LAUREL_L]: '#57795a', [LITTER]: '#a08858',
        },
        rules: [{ h: [60, 170], to: '#c3e38f', t: 0.3 }],
        hide: ['redbud', 'dogwood', 'ferns', 'fernsNear', 'fireflies', 'mayapple', 'laurelBloom'],
        at: {
          // flowering dogwoods (white) and shadbush through the woods, in tiers of bloom under the new leaves
          trunks(k, hz) {
            const F = [];
            for (const [x, y, s] of [[146, hz + 40, 1], [196, hz + 34, 0.9], [44, hz + 36, 1.1], [364, hz + 40, 1.1], [254, hz + 44, 0.7]]) for (const [dy, r] of [[0, 14], [-7, 10], [-13, 6]]) for (let i = 0; i < r / 2.2; i++) F.push([x + k.J(r * s), y + dy * s + k.J(1.6), 2.2, 1.7, 6, 0.2]);
            blobs(k, F, '#fbf8f0', { sh: true, so: 0.08 });
          },
          redbud(k, hz) { redbud(k, 82, hz + 80, ['#c8509a', '#e07fba'], { bloom: true, s: 1.6 }); },
          dogwood(k, hz) { dogwood(k, 132, hz + 82, ['#a8cc84', '#bcd894'], { flowers: '#fdfaf2', s: 1.4 }); },
          // spring ephemerals: white trillium, Virginia bluebells, trout lilies and spring beauties on the banks
          floor(k) {
            const tri = [], blue = [], lily = [], beauty = [], leaf = [];
            for (const [x, y, n] of [[40, 290, 5], [200, 292, 5], [260, 296, 4], [70, 330, 6], [180, 338, 6], [300, 336, 5], [30, 400, 6], [200, 420, 7], [340, 440, 6], [100, 500, 7], [280, 520, 7]]) {
              const s = 0.8 + (y - 290) / 220;
              for (let i = 0; i < n; i++) {
                const fx = x + k.J(26 * s), fy = y + k.J(5 * s), kind = (i + x) % 4;
                leaf.push([fx, fy + 1.5 * s, 3.4 * s, 1.2 * s, 0]);
                if (kind === 0) for (let p = 0; p < 3; p++) { const a = p * 2.09 - 1.57; tri.push([fx + Math.cos(a) * 1.8 * s, fy - 2 * s + Math.sin(a) * 1.8 * s, 1.6 * s, 1.6 * s, 6, 0.1]); }
                else if (kind === 1) for (let p = 0; p < 3; p++) blue.push([fx - 1.6 * s + p * 1.6 * s, fy - 2.4 * s + (p % 2) * 1.2, 1.2 * s, 1.5 * s, 6, 0.1]);
                else if (kind === 2) lily.push([fx, fy - 2 * s, 1.5 * s, 1.8 * s, 6, 0.1]);
                else beauty.push([fx, fy - 1.6 * s, 1.3 * s, 1.3 * s, 6, 0.1]);
              }
            }
            blobs(k, leaf, '#5f9a48'); blobs(k, tri, '#fdfbf4', { sh: true, so: 0.1 }); blobs(k, blue, '#7a9ee0', { sh: true, so: 0.1 }); blobs(k, lily, '#f0cc40', { sh: true, so: 0.1 }); blobs(k, beauty, '#f6d0e2');
          },
          // mayapple umbrellas just opened, each with its nodding white flower
          mayapple(k) {
            strokes(k, MAYAPPLES.map(([x, y]) => [[x, y + 7], [x, y]]), '#6a8a48', 1);
            blobs(k, MAYAPPLES.map(([x, y]) => [x, y, 7, 3, 9, 0.12]), '#8cc464', { sh: true, so: 0.14 });
            blobs(k, MAYAPPLES.map(([x, y]) => [x + 1, y + 4, 2.2, 1.8, 6]), '#fbf8f0');
          },
          // fiddleheads unrolling
          ferns(k) { fiddle(k, FERNS_FAR); },
          fernsNear(k) { fiddle(k, FERNS_NEAR); },
        },
      },
      summer: {
        at: {
          // a few shafts of sun on the creek and the ground under the trees
          creek(k) { if (k.tod === 'day') blobs(k, [[120, 314, 9], [60, 304, 13], [292, 316, 18], [210, 300, 14]].map(([x, y, r]) => [x, y, r, r * 0.3, 9]), '#f8f2c8', { o: 0.3 }); },
        },
      },
      fall: {
        map: {
          [FAR]: '#c49a5e', [FARD]: '#b88a52', [MAPLE]: '#cc4a30', [MAPLE_L]: '#e06a40', [RMAPLE]: '#e08a30', [RMAPLE_L]: '#f0aa50',
          [OAK]: '#94603a', [OAK_L]: '#a8743e', [POPLAR]: '#e0b43a', [POPLAR_L]: '#f0cc5a', [ZONE]: '#c49c70', [ZONE_L]: '#cca678', [GLADE]: '#dcc896',
          [SHADE]: '#5e5038', [FLOOR]: '#8a7448', [PINE]: '#3c5c4c', [PINE_L]: '#4e705c', [HEM]: '#36523f', [FERN]: '#b08a4a', [FERN_L]: '#c49e5a', [NEAR]: '#b8522e', [NEAR_L]: '#d0743a',
          [UNDER]: '#c8a03a', [UNDER_L]: '#dcb84c', [LAUREL]: '#3f6446', [LAUREL_L]: '#57795a', [LITTER]: '#b8864a', [LITTER_D]: '#a0602e',
        },
        rules: [{ h: [60, 170], to: '#b4b06a', t: 0.28 }],
        hide: ['redbud', 'dogwood', 'fireflies', 'laurelBloom', 'mayapple'],
        at: {
          redbud(k, hz) { redbud(k, 82, hz + 80, ['#d8b448', '#e8c860'], { s: 1.2 }); },
          dogwood(k, hz) { dogwood(k, 132, hz + 82, ['#9a2f3a', '#b8484a'], { berries: true, s: 1.15 }); },
          creek(k) { leaves(k, [[30, 302], [70, 306], [118, 314], [170, 306], [222, 302], [262, 310], [330, 316], [376, 310]].map(([x, y]) => [x + k.J(6), y + k.J(3), 1])); },
          floor(k, hz) {
            const L = [];
            for (let i = 0; i < 80; i++) { const x = 4 + k.rnd() * 382, y = hz + 102 + k.rnd() * (i < 30 ? 30 : 270); if (Math.abs(y - 310) < 12) continue; L.push([x, y, 0.9 + Math.max(0, y - 300) / 260]); }
            leaves(k, L);
          },
        },
      },
    },
    fx: {
      winter: { kind: 'snow', n: 30 },
      spring: { kind: 'petal', n: 12, cols: ['#fbf8f0', '#f3c6d6', '#e07fba'] },
      fall: { kind: 'leaf', n: 22, cols: ['#cc4a30', '#e08a30', '#e0b43a', '#94603a'] },
    },
  };
  // fallen leaves in five autumn colours, one path per colour
  function leaves(k, list) {
    const cols = ['#cc4a30', '#e08a30', '#e0b43a', '#94603a', '#b8452f'], G = cols.map(() => []);
    list.forEach(([x, y, s], i) => G[i % 5].push([x, y, 2.8 * s, 1.5 * s, 6, 0.25]));
    G.forEach((L, i) => blobs(k, L, cols[i]));
  }
  // fern fiddleheads: short stems with curled tips
  function fiddle(k, list) {
    const st = [], tip = [];
    for (const [x, y, s] of list) for (const dx of [-4, 0, 4]) { const x0 = x + dx * s, h0 = 10 * s; st.push([[x0, y], [x0 + 0.6, y - h0]]); tip.push([x0 + 2, y - h0, 2.2 * s, 2.2 * s, 7]); }
    strokes(k, st, '#6fa850', 1.4); blobs(k, tip, '#7fb85a');
  }

  // ───────────── salt marsh shore ─────────────
  const FARSHORE = '#8fa898', FARSHORE_D = '#7e9888', FARSHORE2 = '#a2b6ac';
  const BAY = '#7fa9c0', BAY_L = '#acccda', BAY_D = '#6c98b0';
  const MARSH_HI = '#9fb862', MARSH_LO = '#7da650', MARSH_T = '#6a9446', MARSH_TL = '#b4c878', MUD = '#8a7a60';
  const UPLAND = '#98a86c', BAYBERRY = '#5e7a4e', BGRASS = '#8a9c4a', BGRASS_D = '#6e823e';
  const SAND = '#e6d6ac', SAND_D = '#dccb9c', SAND_L = '#f0e4c6', RIPPLE = '#c8b486', WRACK = '#8a7a5c';
  const SHINGLE = '#a9a297', SHINGLE_D = '#857e74', SHINGLE_L = '#bdb6aa', ROOF = '#6f6862', TRIM = '#f4f0e6', DOOR = '#3f6a7a', BRICK = '#a65a46';
  const DOCK = '#a8977c', POST = '#6e6050', POLE = '#7a6a5a', NEST = '#8a7458';
  const ROSE = '#4f7a44', ROSE_L = '#63904e', PLUM = '#5f8a4e', PLUM_L = '#74a05c';
  const SHZ = 200;
  // the tidal creek comes in from the right below the feeder, running level, and only starts to wind left of the boardwalk
  const CHANNEL = [[404, 272], [366, 265], [326, 271], [288, 266], [250, 271], [208, 265], [170, 262], [126, 272], [84, 284], [34, 292], [-14, 297]];
  const ROSES = [[100, 336, 15], [132, 343, 13], [258, 340, 15], [288, 333, 13]];
  const PLUMS = [[176, 314, 13], [318, 318, 13]];
  // the osprey platform: a tall pole out on the marsh behind the boardwalk, the nest up against the sky
  const OSP = [196, 146];
  const sandTop = (x) => 306 + bumps(x, 74, 10, 20) + Math.sin(x / 33) * 1.6;
  // the cottage: a weathered-shingle Cape with a lower wing, central chimney and white trim
  const CS = 1.3, CX = 30, CY = SHZ + 2;
  const cp = (x, y) => [CX + x * CS, CY + y * CS];
  const cpoly = (k, pts, col, opt) => k.poly(pts.map(([x, y]) => cp(x, y)), col, opt);
  const crect = (k, x, y, w, h, col, opt) => cpoly(k, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], col, opt);

  function sailboat(k, x, y, s = 1) {
    k.line([[x + 1, y], [x + 1, y - 30 * s]], '#6e6050', 1);
    k.cut([[x + 2, y - 3 * s, 1], [x + 2, y - 29 * s, 1], [x + 15 * s, y - 3 * s, 1]], '#fbf8ee', { smooth: false, jit: 0.3, so: 0.12 });
    k.cut([[x, y - 4 * s, 1], [x, y - 24 * s, 1], [x - 9 * s, y - 4 * s, 1]], '#f2ede0', { smooth: false, jit: 0.3, so: 0.1 });
    k.cut([[x - 12 * s, y - 2 * s, 1], [x + 17 * s, y - 2 * s, 1], [x + 13 * s, y + 2 * s, 1], [x - 9 * s, y + 2 * s, 1]], '#f4f0e6', { smooth: false, jit: 0.3, so: 0.16 });
    k.line([[x - 11 * s, y - 0.6], [x + 16 * s, y - 0.6]], DOOR, 0.9);
    k.line([[x - 10 * s, y + 3 * s], [x + 14 * s, y + 3.2 * s]], BAY_D, 0.9, { o: 0.6 });
    if (k.lit) { k.glow(x + 1, y - 30 * s, 9, '#fff3c8', 0.8); k.dot(x + 1, y - 30 * s, 1, '#fff6d8', { raw: true }); }
  }
  // a perched osprey facing left: white breast and head, dark-brown back and long folded wings, a dark stripe
  // through the eye to the nape, a small hooked bill
  function osprey(k, x, y, s = 1) {
    const P = (pts) => pts.map(([a, b, c]) => [x + a * s, y + b * s, c]);
    k.blob(x - 1.6 * s, y + 0.6 * s, 3.4 * s, 6.6 * s, '#f6f2ea', { n: 9, lump: 0.06, so: 0.14 });
    k.cut(P([[-0.6, -8, 1], [3.6, -6.6], [5.2, -1], [4.6, 6], [7.4, 13.6, 1], [2.6, 10.4], [-1.4, 4.6], [-1, -2]]), '#5a4636', { jit: 0.2, so: 0.16 });
    k.line(P([[1.6, -4], [3.4, 4], [5.6, 11]]), '#47372b', 0.7 * s, { smooth: true, o: 0.8 });
    k.blob(x - 1.4 * s, y - 9.4 * s, 3.4 * s, 2.9 * s, '#f6f2ea', { n: 9, lump: 0.05, sh: false });
    k.line(P([[-3.6, -10], [-1.2, -9.4], [2, -8.2]]), '#3b2f2a', 1.1 * s, { smooth: true });
    k.dot(x - 2.8 * s, y - 10.1 * s, 0.6 * s, '#f2c14e');
    k.cut(P([[-4.4, -10.6, 1], [-6.6, -10, 1], [-6.4, -8.4, 1], [-5.4, -9.2, 1], [-4.4, -9, 1]]), '#2f2a28', { smooth: false, jit: 0.05, sh: false });
    k.line(P([[-1.6, 7], [-1.6, 9.6]]), '#c8c0b0', 0.9 * s);
  }
  function rugosa(k, x, y, r, mode) {
    if (mode === 'bare') {
      for (const dx of [-0.8, -0.4, 0, 0.4, 0.8]) k.line([[x + dx * r * 0.4, y + 6], [x + dx * r, y - r * 0.7 + Math.abs(dx) * 3]], '#7a5a48', 1.2);
      for (let i = 0; i < 3; i++) k.blob(x - r * 0.5 + i * r * 0.5, y - r * 0.4 + k.J(2), 1.8, 2, '#b83a22', { n: 6, sh: false });
      return;
    }
    const leaf = mode === 'hips' ? ['#a89a3c', '#c4a83e'] : mode === 'buds' ? ['#5f8a48', '#7aa65a'] : [ROSE, ROSE_L];
    k.blob(x, y, r, r * 0.66, leaf[0], { lump: 0.18, n: 10, so: 0.16 });
    k.blob(x - r * 0.3, y - r * 0.3, r * 0.6, r * 0.34, leaf[1], { lump: 0.2, n: 8, sh: false });
    const spots = [[-0.6, -0.3], [0.1, -0.55], [0.6, -0.2], [-0.1, 0.05], [0.45, 0.25], [-0.4, 0.3]];
    spots.forEach(([dx, dy], i) => {
      const fx = x + dx * r, fy = y + dy * r;
      if (mode === 'bloom') { k.blob(fx, fy, 3.2, 3, i % 3 === 2 ? '#fbf3f3' : '#d6457e', { n: 6, so: 0.14 }); k.dot(fx, fy, 1, '#f2c14e'); }
      else if (mode === 'buds') { if (i % 2 === 0) k.blob(fx, fy, 1.3, 2, '#d86a96', { n: 6, sh: false }); }
      else if (mode === 'hips') { k.blob(fx, fy, 2.8, 2.6, '#e0502a', { n: 7, so: 0.18 }); k.dot(fx - 0.7, fy - 0.7, 0.6, '#f6a070'); }
    });
  }
  function beachPlum(k, x, y, r, mode) {
    if (mode === 'bare' || mode === 'bloom') {
      for (const dx of [-0.9, -0.45, 0, 0.45, 0.9]) k.line([[x + dx * r * 0.3, y + 4], [x + dx * r, y - r * 0.6 + Math.abs(dx) * 2]], '#5b4a44', 1);
      if (mode === 'bloom') for (let i = 0; i < 30; i++) { const a = k.rnd() * 6.28, d = Math.sqrt(k.rnd()); k.dot(x + Math.cos(a) * d * r, y - r * 0.3 + Math.sin(a) * d * r * 0.5, 1.3 + k.rnd() * 0.7, '#fbf8f2'); }
      return;
    }
    // a low, twiggy dune shrub: a few stems showing at the foot, an uneven mound of small leafy clumps, taller in the middle
    const leaf = mode === 'fruit' ? ['#9a6a4a', '#b07a50'] : [PLUM, PLUM_L];
    for (const dx of [-0.6, -0.2, 0.25, 0.6]) k.line([[x + dx * r * 0.4, y + r * 0.34], [x + dx * r, y - r * 0.1]], '#5b4a44', 1);
    const C = [[-0.72, 0.06, 0.34, 0.3], [-0.38, -0.2, 0.4, 0.38], [0.05, -0.34, 0.42, 0.42], [0.44, -0.14, 0.38, 0.34], [0.76, 0.1, 0.28, 0.26], [-0.1, 0.1, 0.5, 0.3]];
    C.forEach(([dx, dy, rx, ry]) => k.blob(x + dx * r, y + dy * r, rx * r, ry * r, leaf[0], { lump: 0.26, n: 8, so: 0.12, sh: dx > 0.3 }));
    C.slice(1, 4).forEach(([dx, dy, rx, ry]) => k.blob(x + dx * r - r * 0.06, y + dy * r - ry * r * 0.35, rx * r * 0.55, ry * r * 0.38, leaf[1], { lump: 0.24, n: 7, sh: false }));
    if (mode === 'fruit') for (let i = 0; i < 8; i++) k.dot(x - r * 0.7 + i * r * 0.2, y - r * 0.24 + (i % 3) * 2.4 - Math.abs(i - 3.5) * -0.4, 1.5, '#5a2a5a');
  }
  const grassClump = (k, x, y, s, col, colD) => { s *= 1.45; grassFan(k, x - 4 * s, y + 1, s * 0.85, colD, 8, 84); grassFan(k, x + 3 * s, y, s, col, 9, 66); };
  const GRASS = [[10, 318, 1], [42, 322, 0.9], [76, 314, 1.1], [124, 320, 1], [206, 316, 0.9], [276, 314, 1], [350, 320, 1.1], [384, 322, 0.9]];
  const NEAR_GRASS = [[20, 340, 1.3], [62, 334, 1.2], [160, 342, 1.1], [226, 344, 1], [316, 340, 1.3], [366, 336, 1.2]];
  const LOW_GRASS = [[104, 400, 1.2], [20, 448, 1.5], [350, 412, 1.3], [380, 500, 1.6], [130, 520, 1.5], [300, 536, 1.4]];

  const shore = {
    R: { hz: SHZ, sky: ['#94c2e2', '#b2d5ea', '#cde4ef', '#e6f1ef'], skyMix: null, clouds: 2, sunX: 300, sunY: 76, dawnX: 300, duskX: 204 },
    scene(k, R) {
      const hz = R.hz;
      // the far shore across the bay: a pale wooded line far off on the right, a nearer wooded neck on the left
      // with pitch pines and oaks along its back, white houses at its tip, a pale strip of beach under it
      k.cut([[236, hz + 2, 1], [250, hz - 4], [290, hz - 7], [330, hz - 6], [366, hz - 9], [400, hz - 8], [400, hz + 2, 1]], FARSHORE2, { jit: 0.4, so: 0.04 });
      blobs(k, [[262, hz - 5, 10, 2.4], [298, hz - 7, 12, 2.6], [338, hz - 7, 12, 2.6], [376, hz - 9, 14, 3]].map((p) => [...p, 9, 0.2]), mix(FARSHORE2, FARSHORE, 0.3));
      k.cut([[-10, hz + 2, 1], [-10, hz - 14], [20, hz - 17], [60, hz - 15], [100, hz - 12], [136, hz - 9], [166, hz - 5], [186, hz - 1], [192, hz + 2, 1]], FARSHORE, { jit: 0.5, so: 0.06 });
      const ft = [];
      for (let x = -6; x < 180; x += 7 + k.rnd() * 6) { const top = hz - 15 + (x > 60 ? (x - 60) * 0.09 : 0); ft.push([x, top - 2 - k.rnd() * 3, 5 + k.rnd() * 4, 3 + k.rnd() * 2, 8, 0.25]); }
      blobs(k, ft, FARSHORE_D, { sh: true, so: 0.06 });
      k.line([[-10, hz + 0.6], [190, hz + 1]], SAND_L, 1.4, { o: 0.7 });
      for (const x of [142, 164]) { k.rect(x, hz - 9, 5, 4, '#e8e4da', { sh: false, jit: 0.2 }); k.poly([[x - 0.6, hz - 9], [x + 2.5, hz - 11.4], [x + 5.6, hz - 9]], '#8a8480', { sh: false, jit: 0.2 }); }
      at(k, 'farShore');
      if (k.lit) for (const [x, y] of [[144, hz - 7], [166, hz - 7], [20, hz - 6], [330, hz - 3]]) { k.glow(x, y, 6, k.m.glow, 0.7); k.dot(x, y, 0.8, '#ffe9a8', { raw: true }); }
      // the bay
      k.torn((x) => hz + Math.sin(x / 90) * 0.6, BAY, { jag: 0.4, rimW: 1, so: 0.05 });
      for (const [x, y, w] of [[20, hz + 5, 40], [180, hz + 4, 30], [260, hz + 8, 50], [90, hz + 11, 36], [330, hz + 12, 40], [200, hz + 14, 44]]) k.line([[x, y], [x + w, y + 0.4]], BAY_L, 1, { o: 0.7 });
      k.line([[-8, hz + 16], [W + 8, hz + 16.6]], BAY_D, 1.4, { o: 0.4 });
      at(k, 'bay');
      part(k, 'boat', () => sailboat(k, 150, hz + 13, 1.2));
      // the marsh: salt hay on the high marsh, taller cordgrass along the winding tidal creek
      const mTop = (x) => hz + 18 + Math.sin(x / 70 + 1) * 2.2;
      k.torn(mTop, MARSH_HI, { jag: 1.6, step: 4 });
      for (const [x, y, rx, ry] of [[40, hz + 40, 60, 9], [340, hz + 52, 70, 12], [190, hz + 74, 60, 8]]) k.blob(x, y, rx, ry, MARSH_LO, { lump: 0.2, n: 12, sh: false, o: 0.5 });
      ribbon(k, CHANNEL, 14, 34, MARSH_LO, { sh: false, jit: 0.8 });
      at(k, 'marsh');
      const tk = [[], []];
      for (let i = 0; i < 160; i++) { const x = k.rnd() * W, y = mTop(x) + 4 + k.rnd() * 84, l = 2.4 + (y - hz) * 0.05 + k.rnd() * 2.4; tk[i % 3 ? 0 : 1].push([[x, y], [x + k.J(0.8), y - l]]); }
      strokes(k, tk[0], MARSH_T, 0.9, 0.75); strokes(k, tk[1], MARSH_TL, 0.9, 0.75);
      for (const s of [-1, 1]) k.line(edge(CHANNEL, 7, 19, s), MUD, 1.6, { smooth: true, o: 0.8 });
      ribbon(k, CHANNEL, 5, 16, BAY, { sh: false, jit: 0.4 });
      for (const i of [2, 5, 7]) { const [x, y] = CHANNEL[i]; k.line([[x - 7, y], [x + 5, y - 0.4]], BAY_L, 0.9, { o: 0.8 }); }
      at(k, 'creek');
      // the osprey platform: a tall pole with braces under a square of planks, the big stick nest on top
      const [ox, oy] = OSP;
      k.line([[ox, hz + 48], [ox + 0.6, oy + 6]], POLE, 3.4, { sh: true });
      strokes(k, [[[ox, oy + 20], [ox - 13, oy + 5]], [[ox, oy + 20], [ox + 13, oy + 5]]], POLE, 1.4);
      k.rect(ox - 2.2, hz + 18, 4.4, 9, '#c4c8cc', { sh: false, jit: 0.2 });
      k.rect(ox - 16, oy + 3, 32, 3.4, POST, { jit: 0.3, so: 0.16 });
      k.blob(ox, oy - 1, 19, 6.4, NEST, { lump: 0.22, n: 12, so: 0.18 });
      strokes(k, Array.from({ length: 13 }, (_, i) => { const x = ox - 19 + i * 3; return [[x, oy + 2 + k.J(1.4)], [x + 6 + k.J(3), oy - 5 + k.J(2)]]; }), '#6e5a44', 0.9);
      part(k, 'ospreys', () => {
        // high summer: one parent standing guard, two well-grown young peering over the rim
        for (const dx of [-11, -5]) { k.blob(ox + dx, oy - 7, 2.6, 2.2, '#efe8dc', { n: 7, so: 0.12 }); k.line([[ox + dx - 1.8, oy - 7.4], [ox + dx + 2, oy - 6.4]], '#3b2f2a', 0.8); }
        osprey(k, ox + 5, oy - 17, 1.15);
      });
      // the cottage: a weathered cedar-shake Cape, white trim gone grey at the edges, bayberry and grass round its foot
      const shakes = (x0, y0, w, h) => {
        const seg = [], lt = [];
        for (let r = 0, y = y0 + 3.4; y < y0 + h + 0.1; r++, y += 3.4) {
          if (y < y0 + h - 0.5) seg.push([cp(x0 + 0.4, y), cp(x0 + w - 0.4, y)]);
          for (let x = x0 + (r % 2 ? 1.8 : 0.6); x < x0 + w - 0.8; x += 2.4 + k.rnd() * 1.4) {
            seg.push([cp(x, y - 3.1), cp(x, y - 0.4)]);
            if (k.rnd() < 0.2) { const [a, b] = cp(x + 0.2, y - 3.3); lt.push(`M${r1(a)} ${r1(b)}h${r1(2 * CS)}v${r1(3 * CS)}h${r1(-2 * CS)}Z`); }
          }
        }
        if (lt.length) k.raw(`<path d="${lt.join('')}" fill="${k.T(SHINGLE_L)}" opacity="0.8"/>`);
        strokes(k, seg, SHINGLE_D, 0.55, 0.75);
      };
      crect(k, 46, 8, 22, 18, SHINGLE, { jit: 0.4 });
      shakes(47, 8, 21, 18);
      cpoly(k, [[44, 9], [49, -1], [66, -1], [70, 9]], ROOF, { jit: 0.4 });
      crect(k, 0, 0, 48, 26, SHINGLE, { jit: 0.4 });
      shakes(0, 0, 48, 26);
      cpoly(k, [[-4, 1], [8, -17], [40, -17], [52, 1]], ROOF, { jit: 0.4 });
      strokes(k, [-2.5, -6.5, -10.5, -14].map((y) => { const t = (1 - y) / 18 * 12; return [cp(-4 + t + 0.6, y), cp(52 - t - 0.6, y)]; }).concat([[cp(46.6, 5.5), cp(68, 5.5)], [cp(48.2, 2), cp(66.8, 2)]]), mix(ROOF, '#2a2624', 0.3), 0.6, 0.7);
      crect(k, 20, -24, 7, 10, BRICK, { jit: 0.3 });
      at(k, 'cottage');
      k.line([cp(-4, 1.2), cp(52, 1.2)], TRIM, 1.3); k.line([cp(44, 9.2), cp(70, 9.2)], TRIM, 1.1);
      for (const x of [0.4, 46.6, 67.6]) k.line([cp(x, x > 60 ? 9 : 1.4), cp(x, 26)], TRIM, 1.4);
      for (const [x, y, w, hh] of [[6, 9, 8, 9], [34, 9, 8, 9], [52, 12, 6, 7]]) crect(k, x - 1, y - 1, w + 2, hh + 2, TRIM, { sh: false, jit: 0.15 });
      crect(k, 19, 10, 10, 16, TRIM, { sh: false, jit: 0.15 });
      crect(k, 20, 11, 8, 15, DOOR, { sh: false, jit: 0.2 });
      for (const [x, y, w, hh] of [[6, 9, 8, 9], [34, 9, 8, 9], [52, 12, 6, 7]]) windowGlow(k, ...cp(x, y), w * CS, hh * CS, TRIM);
      if (k.tod !== 'night') k.blob(...cp(26, -32), 5, 3.2, '#f4f2ec', { o: 0.6, sh: false, n: 7 });
      blobs(k, [[22, hz + 37, 12, 5], [44, hz + 38, 10, 4], [76, hz + 39, 14, 4.4], [104, hz + 38, 10, 4], [126, hz + 36, 12, 5.4], [8, hz + 34, 8, 4.4]].map((p) => [...p, 10, 0.25]), BAYBERRY, { sh: true, so: 0.12 });
      blobs(k, [[18, hz + 35, 6, 2.4], [74, hz + 37, 7, 2.4], [124, hz + 34, 6, 2.6]].map((p) => [...p, 8, 0.25]), mix(BAYBERRY, '#c8d8a0', 0.25));
      strokes(k, Array.from({ length: 40 }, () => { const x = 6 + k.rnd() * 136, y = hz + 40 + k.rnd() * 3; return [[x, y], [x + k.J(1.4), y - 3 - k.rnd() * 4]]; }), MARSH_TL, 0.8, 0.85);
      // the boardwalk down to the creek, a skiff tied up there
      const bw = (t) => [[206 + 26 * t, hz + 46 + 66 * t], [216 + 50 * t, hz + 46 + 66 * t]];
      k.poly([bw(0)[0], bw(0)[1], bw(1)[1], bw(1)[0]], DOCK, { jit: 0.4, so: 0.2 });
      for (let i = 1; i < 14; i++) { const t = i / 14, [a, b] = bw(t); k.line([a, b], '#8a7a62', 0.6 + t * 0.6, { o: 0.7 }); }
      for (const t of [0.25, 0.5, 0.75, 0.95]) { const [a, b] = bw(t); k.line([a, [a[0], a[1] + 3 + t * 5]], POST, 1.3); k.line([b, [b[0], b[1] + 3 + t * 5]], POST, 1.3); }
      k.cut([[262, 272, 1], [294, 271, 1], [289, 278], [266, 278]], '#5f8a8a', { jit: 0.3, so: 0.16 });
      k.line([[265, 272.8], [290, 272.2]], TRIM, 0.9);
      k.line([[263, 272], [248, 276]], '#8a7a62', 0.6);
      if (k.lit) { k.line([[218, hz + 44], [218, hz + 32]], POST, 1.2); k.glow(218, hz + 31, 14, k.m.glow, 0.6); k.dot(218, hz + 31, 1.6, '#ffe39a', { raw: true }); }
      // low dunes with a slatted sand fence and beach grass
      k.torn(sandTop, SAND, { jag: 1.2 });
      at(k, 'dunes');
      const fence = (x0, x1) => {
        for (let x = x0; x <= x1; x += 5) { const b = sandTop(x) + 16, lean = Math.sin(x / 40) * 1.4; k.poly([[x, b], [x + 2.4, b], [x + 2.4 + lean, b - 15], [x + lean, b - 15.6]], '#a8906a', { sh: false, jit: 0.3 }); }
        for (const dy of [4, 12]) k.line(along(x0, x1 + 2, 10, (x) => sandTop(x) + 16 - dy + Math.sin(x / 40) * 0.4), '#6e6660', 0.7, { smooth: true, o: 0.8 });
      };
      fence(-6, 150); fence(296, 396);
      at(k, 'fence');
      part(k, 'plum', () => { for (const [x, y, r] of PLUMS) beachPlum(k, x, y, r, 'leaf'); });
      for (const [x, y, s] of GRASS) grassClump(k, x, y, s, BGRASS, BGRASS_D);
      // nearer dunes either side of the sandy path to the boardwalk
      k.cut([[-10, 560, 1], [-10, 326], [30, 318], [90, 322], [150, 332], [190, 560, 1]], SAND_D, { jit: 0.8, so: 0.1 });
      k.cut([[230, 560, 1], [250, 330], [300, 320], [360, 316], [400, 322], [400, 560, 1]], SAND_D, { jit: 0.8, so: 0.1 });
      k.cut([[228, 314, 1], [254, 314, 1], [300, 430], [310, 570, 1], [160, 570, 1], [184, 430]], SAND_L, { sh: false, jit: 1 });
      // wind ripples on the sand, a dark drift of dried eelgrass and marsh straw left by a storm tide, shells in it
      const rip = [];
      for (let i = 0; i < 46; i++) {
        const y = 338 + k.rnd() * 220, x = -10 + k.rnd() * 400, L = 18 + k.rnd() * 30 + (y - 330) * 0.12;
        const pts = along(x, x + L, 6, (xx) => y + Math.sin((xx - x) / L * 3.1) * 1.6);
        for (let j = 1; j < pts.length; j++) rip.push([pts[j - 1], pts[j]]);
      }
      strokes(k, rip, RIPPLE, 0.9, 0.55);
      const wrack = (x0, x1, y0, tilt) => {
        const segs = [];
        for (let x = x0; x < x1; x += 1.4 + k.rnd() * 2.4) {
          if (Math.sin(x / 9 + x0) > 0.55) continue;
          const y = y0 + (x - x0) * tilt + Math.sin(x / 23) * 4 + k.J(2.4), a = k.J(0.9), l = 2 + k.rnd() * 4;
          segs.push([[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]]);
        }
        strokes(k, segs, WRACK, 0.9, 0.5);
        for (let i = 0; i < (x1 - x0) / 14; i++) { const x = x0 + k.rnd() * (x1 - x0), y = y0 + (x - x0) * tilt + Math.sin(x / 23) * 4 + k.J(2); k.blob(x, y, 1.6, 1.1, i % 3 ? '#f4ece0' : '#d8b8a8', { n: 6, sh: false }); }
      };
      wrack(-10, 96, 392, 0.08); wrack(318, 400, 384, -0.05); wrack(4, 84, 500, 0.12);
      for (const [x, y, rx] of [[70, 420, 50], [330, 440, 56], [40, 530, 60], [350, 540, 50]]) k.blob(x, y, rx, rx * 0.12, SAND_D, { lump: 0.3, n: 10, sh: false, o: 0.7 });
      at(k, 'near');
      for (const [x, y, s] of LOW_GRASS) grassClump(k, x, y, s, BGRASS, BGRASS_D);
      for (const [x, y, s] of NEAR_GRASS) grassClump(k, x, y, s, BGRASS, BGRASS_D);
      // rugosa roses along the sandy edge of the yard
      part(k, 'roses', () => { for (const [x, y, r] of ROSES) rugosa(k, x, y, r, 'bloom'); });
    },
    seasons: {
      winter: {
        map: {
          [FARSHORE]: '#a49a98', [FARSHORE_D]: '#8e8484', [FARSHORE2]: '#aaa4a4', [BAY]: '#7896a6', [BAY_L]: '#b8c8d0', [BAY_D]: '#62808e',
          [MARSH_HI]: '#c4a878', [MARSH_LO]: '#ae8a5a', [MARSH_T]: '#8a6c4a', [MARSH_TL]: '#d8c49a', [UPLAND]: '#b0a07c', [BAYBERRY]: '#5e6a52',
          [BGRASS]: '#cdb88c', [BGRASS_D]: '#b09a70', [SAND]: '#cbbfa6', [SAND_L]: '#d8cfbc', [SAND_D]: '#bfb399', [RIPPLE]: '#a89c84', [WRACK]: '#6e6452',
        },
        hide: ['ospreys', 'boat', 'roses', 'plum'],
        at: {
          // a raft of wintering buffleheads on the bay
          bay(k, hz) { for (const [x, y] of [[136, hz + 9], [146, hz + 11], [158, hz + 8], [168, hz + 12], [214, hz + 8], [224, hz + 10]]) { k.blob(x, y, 2.6, 1.4, '#2f2a30', { n: 6, sh: false }); k.blob(x + 0.6, y - 0.2, 1.4, 0.9, '#f6f4ee', { n: 6, sh: false }); k.dot(x - 1.8, y - 1.4, 1.1, '#2f2a30'); k.dot(x - 1.4, y - 1.6, 0.5, '#f6f4ee'); } },
          // snow lying in the hollows of the marsh, ice along the creek
          marsh(k, hz) { for (const [x, y, rx] of [[30, hz + 48, 30], [120, hz + 62, 26], [320, hz + 70, 34], [200, hz + 84, 24], [360, hz + 34, 20], [100, hz + 30, 18]]) k.blob(x, y, rx, rx * 0.14, snowCol(k), { n: 10, sh: false, o: 0.85 }); },
          creek(k) { for (const s of [-1, 1]) k.line(edge(CHANNEL, 5, 16, s), '#eef4f8', 1.8, { smooth: true }); for (const i of [3, 6]) { const [x, y] = CHANNEL[i]; k.blob(x, y, 9, 1.8, '#e4eef4', { n: 8, sh: false }); } },
          cottage(k) {
            k.cut([cp(-3, -0.4).concat(1), cp(8.6, -17.6).concat(1), cp(39.4, -17.6).concat(1), cp(51, -0.4).concat(1), cp(40, -4), cp(24, -2), cp(10, -4)], snowCol(k), { jit: 0.4, so: 0.1 });
            k.cut([cp(45, 7).concat(1), cp(49.6, -1.6).concat(1), cp(65.4, -1.6).concat(1), cp(69, 7).concat(1), cp(57, 4)], snowCol(k), { jit: 0.3, so: 0.08 });
            if (k.tod !== 'night') for (const [dy, dx, r] of [[-36, 2, 4.4], [-44, 7, 5.4], [-51, 14, 6]]) k.blob(...cp(24 + dx, dy), r, r * 0.6, '#eef0f0', { n: 8, sh: false, o: 0.6 });
          },
          dunes(k) { snowOn(k, along(-8, W + 8, 12, (x) => sandTop(x) + 1), 3, { under: 2 }); for (let i = 0; i < 8; i++) { const x = k.rnd() * W; k.blob(x, sandTop(x) + 8 + k.rnd() * 10, 8 + k.rnd() * 10, 1.8, snowCol(k), { n: 8, sh: false }); } },
          near(k) { for (const [x, y, rx] of [[40, 330, 30], [120, 340, 22], [310, 328, 34], [370, 334, 18]]) k.blob(x, y, rx, 2.4, snowCol(k), { n: 9, sh: false }); },
          roses(k) { for (const [x, y, r] of ROSES) rugosa(k, x, y, r, 'bare'); },
          plum(k) { for (const [x, y, r] of PLUMS) beachPlum(k, x, y, r, 'bare'); },
        },
      },
      spring: {
        map: {
          [FARSHORE]: '#a2bc98', [FARSHORE_D]: '#94b08a', [MARSH_HI]: '#bea47a', [MARSH_LO]: '#ad946a', [MARSH_T]: '#8e7652', [MARSH_TL]: '#d2bf94',
          [UPLAND]: '#b4a87c', [BGRASS]: '#b8a676', [BGRASS_D]: '#9a8a5e',
        },
        hide: ['ospreys', 'boat', 'roses', 'plum'],
        at: {
          // new cordgrass greening at the roots of last year's tawny stems
          marsh(k, hz) {
            const sh = [[], []]; for (let i = 0; i < 240; i++) { const x = k.rnd() * W, y = hz + 22 + k.rnd() * 84, l = 2 + (y - hz) * 0.03 + k.rnd() * 2.4; sh[i % 2].push([[x, y], [x + k.J(0.6), y - l]]); } strokes(k, sh[0], '#7cbc4e', 1.2, 0.9); strokes(k, sh[1], '#98d060', 1.2, 0.9);
          },
          // the ospreys are back: one on the nest, the other circling in with a stick
          ospreys(k) {
            const [ox, oy] = OSP;
            // the pair are back and rebuilding: both on the nest, a fresh stick laid across it
            osprey(k, ox - 7, oy - 16, 1.05);
            osprey(k, ox + 7, oy - 17, 1.15);
            k.line([[ox - 18, oy - 4], [ox + 8, oy - 6.4]], '#9a8262', 1.3);
          },
          // beach plum foaming white on the dunes in May; the roses leafing out, in bud
          plum(k) { for (const [x, y, r] of PLUMS) beachPlum(k, x, y, r, 'bloom'); },
          roses(k) { for (const [x, y, r] of ROSES) rugosa(k, x, y, r, 'buds'); },
        },
      },
      summer: {
        at: {
          // high summer: a second sail out on the bay, sea lavender in the marsh
          bay(k, hz) { if (k.tod === 'night') return; const x = 370; k.line([[x, hz + 8], [x, hz - 6]], '#6e6050', 0.7); k.cut([[x + 1, hz + 6, 1], [x + 1, hz - 6, 1], [x + 8, hz + 6, 1]], '#fbf8ee', { smooth: false, jit: 0.2, so: 0.1 }); k.line([[x - 6, hz + 7.6], [x + 10, hz + 7.6]], '#f4f0e6', 1.6); },
          marsh(k, hz) { for (let i = 0; i < 16; i++) { const x = 10 + k.rnd() * 370, y = hz + 30 + k.rnd() * 60; k.blob(x, y, 3.4, 1.3, '#b8a8d8', { n: 6, sh: false, o: 0.85 }); } },
        },
      },
      fall: {
        map: {
          [FARSHORE]: '#b49a6c', [FARSHORE_D]: '#a87a4e', [FARSHORE2]: '#b8aa8c', [MARSH_HI]: '#cdb066', [MARSH_LO]: '#c4923e', [MARSH_T]: '#a06e36', [MARSH_TL]: '#e0c474',
          [UPLAND]: '#b8a46a', [BAYBERRY]: '#6a7a50', [BGRASS]: '#c8aa64', [BGRASS_D]: '#a88a50',
        },
        hide: ['ospreys', 'roses', 'plum'],
        at: {
          // swamp maples and tupelos gone red on the far neck
          farShore(k, hz) { blobs(k, [[6, hz - 15], [130, hz - 9], [150, hz - 7], [176, hz - 4], [22, hz - 16]].map(([x, y]) => [x, y, 5, 2.8, 8]), '#c8503a'); },
          // seaside goldenrod plumes along the dunes
          dunes(k) {
            for (const x of [22, 58, 104, 140, 204, 262, 300, 352, 378]) { const y = sandTop(x) + 10; k.line([[x, y + 8], [x + 1, y - 7]], '#7a7a3a', 1.2); for (let i = 0; i < 5; i++) k.blob(x + 1 + (i % 2 ? 1.8 : -1.8), y - 7 + i * 2.4, 2.4 - i * 0.2, 1.5, i % 2 ? '#e8c22e' : '#f2d23e', { n: 6, sh: false }); }
          },
          roses(k) { for (const [x, y, r] of ROSES) rugosa(k, x, y, r, 'hips'); },
          plum(k) { for (const [x, y, r] of PLUMS) beachPlum(k, x, y, r, 'fruit'); },
        },
      },
    },
    fx: {
      winter: { kind: 'snow', n: 20 },
      spring: { kind: 'petal', n: 8, cols: ['#fbf8f2', '#ffffff', '#f6eef0'] },
      fall: null,
    },
  };

  return { eastern_woods: woods, eastern_shore: shore };
}
