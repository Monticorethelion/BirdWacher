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
  // a leafless crown drawn as a few strokes (much lighter than a line per twig), snow along the flatter limbs
  function bareCrown(k, x, base, ht, w, col, snow = false) {
    const B = [[], [], []], S = [];
    const grow = (x0, y0, ang, len, wd, d) => {
      const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
      B[wd > 1.8 ? 0 : wd > 1 ? 1 : 2].push([[x0, y0], [x1, y1]]);
      if (snow && wd > 0.9 && Math.abs(x1 - x0) > Math.abs(y1 - y0) * 0.5) S.push([[x0, y0 - wd * 0.55], [x1, y1 - wd * 0.55]]);
      if (d > 0) { grow(x1, y1, ang - 0.36 - k.rnd() * 0.28, len * 0.74, wd * 0.62, d - 1); grow(x1, y1, ang + 0.32 + k.rnd() * 0.28, len * 0.7, wd * 0.62, d - 1); }
    };
    grow(x, base, -Math.PI / 2 + k.J(0.05), ht * 0.4, w, 4);
    strokes(k, B[0], col, Math.max(2, w * 0.8)); strokes(k, B[1], col, 1.4); strokes(k, B[2], col, 0.8);
    if (snow) strokes(k, S, snowCol(k), 1.2);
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
  // a fern frond: a tapering zigzag of leaflets along a curved rib, as one cut shape
  function fern(k, x, y, len, ang, col, droop = 0.3) {
    const r = ang * Math.PI / 180, c = Math.cos(r), sn = Math.sin(r), L = [], Rr = [], n = 6;
    for (let i = 0; i <= n; i++) {
      const t = i / n, px = x + c * len * t, py = y + sn * len * t + droop * len * t * t, lw = len * 0.22 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.08));
      L.push([px - sn * lw + c * lw * 0.5, py + c * lw + sn * lw * 0.5, 1], [px, py, 1]);
      Rr.unshift([px + sn * lw + c * lw * 0.5, py - c * lw + sn * lw * 0.5, 1], [px, py, 1]);
    }
    k.poly([...L, ...Rr], col, { jit: 0.3, sh: false });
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
  const RIDGE = '#a6b8cd', RIDGE2 = '#95abc0';
  const FAR = '#8db07e', FARD = '#7ea271';
  const MAPLE = '#6a9a58', MAPLE_L = '#82b06a', RMAPLE = '#76a35e', RMAPLE_L = '#8db872', OAK = '#5d8650', OAK_L = '#6f9860';
  const POPLAR = '#7fae62', POPLAR_L = '#98c27a', ZONE = '#719c62', ZONE_L = '#7ea76c';
  const SHADE = '#4e7046', FLOOR = '#5f8150', LAWN = '#8ab46c', BANK = '#6a9656', MOSS = '#7f9e4c';
  const FERN = '#5a9450', FERN_L = '#6fa860';
  const HEM = '#3e5d4c', PINE = '#46685a', PINE_L = '#5a7e68';
  const POP_T = '#a39d92', OAK_T = '#6f6158', MAP_T = '#857a70';
  const WATER = '#8ab4c2', WATER_L = '#c6dfe4';
  const STONES = ['#b9b4a6', '#a5a091', '#c9c5b8', '#9a968b'];
  const DOG = '#6e9e5c', DOG_L = '#86b26e', BUD = '#78a862', BUD_L = '#8cba72';
  const TYPES = { m: [MAPLE, MAPLE_L], r: [RMAPLE, RMAPLE_L], o: [OAK, OAK_L], p: [POPLAR, POPLAR_L], z: [ZONE, ZONE_L] };

  // where the woods' trunks stand: x, width, bark, type of crown above
  const TRUNKS = [[6, 7, POP_T, 'p'], [30, 4, OAK_T, 'o'], [60, 8, POP_T, 'p'], [86, 3, MAP_T, 'm'], [116, 6, OAK_T, 'o'], [138, 3, MAP_T, 'r'],
    [178, 5, POP_T, 'p'], [196, 3, MAP_T, 'm'], [246, 3, MAP_T, 'z'], [272, 5, OAK_T, 'z'], [300, 3, MAP_T, 'z'], [326, 4, POP_T, 'z'], [356, 7, POP_T, 'p'], [382, 4, OAK_T, 'o']];
  // the lower edge of the canopy: crowns over the trunks
  const CROWNS = [[-6, 178, 22, 'm'], [22, 182, 20, 'o'], [50, 176, 24, 'p'], [82, 182, 20, 'r'], [108, 176, 22, 'm'], [134, 186, 18, 'o'], [186, 184, 18, 'r'],
    [252, 180, 22, 'z'], [282, 184, 20, 'z'], [312, 180, 22, 'z'], [340, 184, 20, 'z'], [372, 178, 24, 'm'], [398, 182, 20, 'o']];
  // the creek: from the woods, through the gap in the wall and down past the porch
  const CREEK_UP = [[150, 238], [146, 254], [152, 270], [160, 288]];
  const CREEK = [[160, 280], [166, 290], [150, 304], [118, 316], [100, 330], [108, 346], [130, 364], [150, 400], [160, 440]];
  // the white pine: its tufts of needles, in tiers
  const pineTufts = (x, base, ht) => {
    const out = [];
    for (let i = 0; i < 8; i++) {
      const t = i / 7, y = base - ht + 10 + t * ht * 0.72, reach = (8 + t * 26) * (1 + 0.3 * Math.sin(i * 2.3));
      for (const s of [-1, 1]) if ((i * 2 + (s > 0 ? 1 : 0)) % 5 !== 3) out.push([x + s * reach * 0.62 + (i % 2 ? 3 : -3), y + (s > 0 ? 3 : 0), reach * 0.6, 3.8 + t * 2.8, s]);
    }
    return out;
  };
  const PINE_AT = [214, 258, 146];
  function whitePine(k, x, base, ht) {
    k.line([[x, base], [x + 1, base - ht]], '#5b4a3e', 3, { sh: true });
    for (const [tx, ty, rx, ry, s] of pineTufts(x, base, ht)) {
      k.line([[x, ty + 2], [tx + s * rx * 0.6, ty]], '#5b4a3e', 1.1);
      k.blob(tx, ty, rx, ry, PINE, { lump: 0.3, n: 11, so: 0.14 });
      k.blob(tx + s * rx * 0.8, ty - ry * 0.5, rx * 0.42, ry * 0.8, PINE, { lump: 0.3, n: 7, sh: false });
      if (ry > 5) k.blob(tx - s * 2, ty - ry * 0.5, rx * 0.6, ry * 0.45, PINE_L, { lump: 0.25, n: 7, sh: false });
    }
    k.blob(x + 1, base - ht + 3, 3.4, 6, PINE, { n: 7 });
  }
  function dogwood(k, x, base, cols, { flowers = null, berries = false } = {}) {
    k.line([[x, base], [x - 1, base - 16]], '#6b5444', 2.2, { sh: true });
    for (const [dy, w] of [[-14, 1], [-22, 0.86], [-30, 0.6]]) { k.line([[x - 1, base + dy + 4], [x - 16 * w, base + dy]], '#6b5444', 1); k.line([[x - 1, base + dy + 4], [x + 16 * w, base + dy - 1]], '#6b5444', 1); }
    [[-14, 22, -3], [-22, 17, 4], [-30, 11, -1]].forEach(([dy, r, ox], i) => {
      const x0 = x; x += ox;
      k.blob(x, base + dy, r, 4.6, cols[0], { lump: 0.24, n: 10, so: 0.14 });
      k.blob(x - 2, base + dy - 2, r * 0.7, 2.4, cols[1], { lump: 0.24, n: 8, sh: false });
      if (flowers) for (let j = 0; j < 7 - i; j++) { const fx = x - r * 0.85 + (j + 0.5) * (r * 1.7 / (7 - i)) + k.J(1.4), fy = base + dy - 1.4 + k.J(1.6); k.blob(fx, fy, 2.2, 1.8, flowers, { n: 6, sh: false }); k.dot(fx, fy, 0.6, '#b8b060'); }
      if (berries) for (let j = 0; j < 4; j++) k.dot(x - r * 0.6 + j * r * 0.4 + k.J(1), base + dy - 3 + k.J(1), 1.1, '#d0302a');
      x = x0;
    });
  }
  function redbud(k, x, base, cols, { bloom = false } = {}) {
    k.line([[x, base], [x + 1, base - 14]], '#5b4a3e', 2.2, { sh: true });
    for (const [dx, dy] of [[-12, -30], [10, -32], [0, -36], [-6, -26]]) k.line([[x + 1, base - 14], [x + dx, base + dy]], '#5b4a3e', 1.1);
    if (bloom) {
      // the magenta flowers come along the bare twigs before the leaves
      for (let i = 0; i < 46; i++) { const a = k.rnd() * 6.28, d = Math.sqrt(k.rnd()); k.dot(x + Math.cos(a) * d * 17, base - 28 + Math.sin(a) * d * 11, 1.2 + k.rnd() * 0.9, i % 3 ? cols[0] : cols[1]); }
      return;
    }
    for (const [dx, dy, r] of [[-7, -26, 11], [8, -27, 11], [0, -33, 10]]) k.blob(x + dx, base + dy, r, r * 0.74, cols[0], { lump: 0.14, n: 9, so: 0.13 });
    k.blob(x - 4, base - 32, 7, 4, cols[1], { lump: 0.2, n: 8, sh: false });
  }
  const fernClump = (k, x, y, s, col, colL) => { k.blob(x, y + 1, 10 * s, 2.4 * s, '#3f5a38', { sh: false, n: 7, o: 0.35 }); for (const a of [-158, -120, -78, -34]) fern(k, x, y, 20 * s, a, a % 3 ? col : colL, 0.32); };
  const FERNS = [[72, 310, 0.9], [186, 308, 0.8], [48, 340, 1.1], [200, 340, 1], [252, 334, 1], [330, 340, 1.1], [304, 312, 0.8], [18, 304, 0.8]];

  const woods = {
    R: { hz: 186, sky: ['#8fbfe0', '#aed3ea', '#c9e3f0', '#e3f1f2'], skyMix: null, clouds: 2, sunX: 286, sunY: 76, dawnX: 168, duskX: 188 },
    scene(k, R) {
      const hz = R.hz;
      // a hazy blue ridge glimpsed over the dip in the trees
      k.torn((x) => hz - 34 + Math.sin(x / 110 + 0.6) * 7 + Math.sin(x / 41 + 2) * 2.4, RIDGE, { jag: 0.9, so: 0.05, step: 9 });
      k.torn((x) => hz - 22 + Math.sin(x / 80 + 2.2) * 5, RIDGE2, { jag: 0.9, so: 0.06, step: 9 });
      if (k.lit) for (const [x, y] of [[156, hz - 13], [182, hz - 16], [194, hz - 12]]) { k.glow(x, y, 7, k.m.glow, 0.7); k.dot(x, y, 0.9, '#ffe9a8', { raw: true }); }
      // the far canopy, lower in the middle where the creek's hollow runs back into the hills
      const dip = (x) => 30 * Math.exp(-(((x - 172) / 46) ** 2));
      const canTop = (x) => hz - 32 + dip(x) + bumps(x, 16, 6, 3) + Math.sin(x / 50) * 2.4;
      k.torn(canTop, FAR, { jag: 1, so: 0.08 });
      at(k, 'farCanopy');
      k.torn((x) => canTop(x) + 14 + bumps(x, 22, 5, 9), FARD, { jag: 1, so: 0.1 });
      // the woods' shady inside, its floor, and the trunks standing in it
      k.torn((x) => hz + 2 + Math.sin(x / 60) * 2, SHADE, { jag: 1, so: 0.1, rimW: 1, step: 9 });
      k.torn((x) => hz + 64 + Math.sin(x / 70 + 1) * 2.4, FLOOR, { jag: 1.2 });
      // fainter trunks further in, then the near ones
      for (let i = 0; i < 16; i++) { const x = 4 + i * 25 + k.J(8), w = 2 + k.rnd() * 2.4; k.rect(x, hz - 4, w, 60, i % 2 ? '#6c7266' : '#626a5e', { sh: false, jit: 0.3, o: 0.8 }); }
      for (const [x, w, c0] of TRUNKS) {
        const b = hz + 68 + k.J(3), lean = k.J(1.4), c = x > 236 && x < 344 ? mix(c0, '#6c7266', 0.4) : c0;
        k.cut([[x - w * 0.4 + lean, hz - 10, 1], [x + w * 0.4 + lean, hz - 10, 1], [x + w * 0.5, b - 8], [x + w * 0.8, b, 1], [x - w * 0.8, b, 1], [x - w * 0.5, b - 8]], c, { smooth: false, jit: 0.3, so: 0.12 });
        if (w > 4) k.line([[x - w * 0.18 + lean, hz - 6], [x - w * 0.22, b - 4]], mix(c, '#fffaf0', 0.3), w * 0.22, { o: 0.7 });
      }
      at(k, 'trunks');
      part(k, 'crowns', () => {
        for (const [x, y, r, t] of CROWNS) {
          const [c, l] = TYPES[t];
          k.blob(x, y, r * 1.12, r * 0.78, c, { lump: 0.16, n: 11, so: 0.12 });
          if (t !== 'z') k.blob(x - r * 0.25, y - r * 0.26, r * 0.6, r * 0.36, l, { lump: 0.2, n: 9, sh: false });
        }
      });
      // a hemlock at the left edge and a tall white pine over the hollow, both evergreen
      fir(k, 14, hz + 72, 112, 20, HEM, 7);
      at(k, 'hemlock');
      whitePine(k, ...PINE_AT);
      at(k, 'pine');
      // the creek comes out of the trees
      ribbon(k, CREEK_UP, 4, 12, WATER, { sh: false, jit: 0.4 });
      // understory: a redbud and a flowering dogwood at the woods' edge
      part(k, 'redbud', () => redbud(k, 46, hz + 80, [BUD, BUD_L]));
      part(k, 'dogwood', () => dogwood(k, 102, hz + 82, [DOG, DOG_L]));
      // the old fieldstone wall, open where the creek runs through
      const wy = hz + 86;
      k.torn((x) => wy + 2 + Math.sin(x / 90) * 1.4, BANK, { jag: 1, bottom: wy + 16 });
      for (const [a, b] of [[-10, 126], [174, W + 10]]) k.poly([[a, wy + 13], [b, wy + 13], [b, wy - 4], [a, wy - 4]], '#6f6a60', { sh: false, jit: 0.6 });
      for (let row = 0; row < 3; row++) for (let x = -6 + row * 9; x < W + 8; x += 19) {
        if (x > 122 && x < 178) continue;
        k.blob(x + k.J(1.5), wy + 8 - row * 7, 10 - row * 0.8, 4.6, STONES[(x / 7 + row) & 3], { n: 6, lump: 0.14, sh: row === 2, so: 0.14 });
      }
      for (const x of [16, 58, 214, 262, 330]) k.blob(x, wy - 9.6, 6, 1.6, MOSS, { n: 7, sh: false });
      at(k, 'wall');
      // the yard running down to the porch, the creek winding across it
      k.torn((x) => wy + 16 + Math.sin(x / 110 + 2) * 3, LAWN, { jag: 1.2 });
      ribbon(k, CREEK.map(([x, y]) => [x, y + 0.5]), 18, 58, BANK, { sh: false, jit: 0.6 });
      ribbon(k, CREEK, 12, 50, WATER, { sh: false, jit: 0.5 });
      for (const [i, w] of [[2, 0.5], [4, 0.6], [6, 0.7]]) { const [x, y] = CREEK[i]; k.line([[x - 10 * w, y - 1], [x + 8 * w, y]], WATER_L, 1, { o: 0.8 }); }
      at(k, 'creek');
      // stepping stones across
      for (const [x, y, w] of [[94, 326, 12], [110, 321, 11], [126, 324, 12], [142, 319, 10]]) { k.blob(x, y, w / 2, 3, '#a5a091', { n: 8, lump: 0.1, so: 0.2 }); k.blob(x - 1, y - 1, w * 0.32, 1.4, '#c9c5b8', { n: 7, sh: false }); }
      // a mossy fallen log on the far bank, a glacial boulder or two
      k.cut([[256, 310, 1], [258, 304], [316, 301], [320, 304], [318, 308], [260, 312]], '#7a6450', { jit: 0.5, so: 0.18 });
      k.blob(318, 304.6, 2.4, 3.2, '#a08a70', { n: 7, sh: false });
      k.blob(284, 302.4, 16, 1.8, MOSS, { n: 9, sh: false });
      rock(k, 36, 324, 34, 18, '#a39f96'); k.blob(32, 308.6, 9, 2, MOSS, { n: 8, sh: false });
      rock(k, 362, 320, 26, 13, '#9a968d');
      at(k, 'floor');
      part(k, 'ferns', () => { for (const [x, y, s] of FERNS) fernClump(k, x, y, s, FERN, FERN_L); });
      for (let i = 0; i < 16; i++) { const x = 8 + k.rnd() * 374, y = wy + 24 + k.rnd() * 40; if (Math.abs(x - 130) < 40) continue; tuft(k, x, y, 0.7, BANK); }
      part(k, 'fireflies', () => fireflies(k, 9));
    },
    seasons: {
      winter: {
        map: {
          [FAR]: '#ab9fa4', [FARD]: '#9d9196', [SHADE]: '#c4cad6', [FLOOR]: '#e2e8f0', [HEM]: '#2f4a3d', [PINE]: '#38574a', [PINE_L]: '#48685a',
          [WATER]: '#6f8c9a', [WATER_L]: '#e8f0f6', [BUD]: '#8a7a6a',
        },
        rules: [{ h: [60, 170], to: '#e4ebf4', t: 0.86 }],
        hide: ['crowns', 'redbud', 'dogwood', 'ferns', 'fireflies'],
        at: {
          // the canopy bare: a haze of grey twigs over grey trunks, oaks still holding a few brown leaves
          farCanopy(k, hz) {
            const tw = []; for (let i = 0; i < 30; i++) { const x = k.rnd() * W, y = hz - 18 + k.J(4); tw.push([[x, y], [x + k.J(1), hz + 2]]); } strokes(k, tw, '#7d6c6a', 0.8, 0.5);
          },
          crowns(k, hz) {
            for (const [x, , , t] of TRUNKS) {
              const z = t === 'z';
              bareCrown(k, x, hz - 2, z ? 34 : 44, z ? 2 : 2.8, z ? '#9a8c88' : '#6e5e58', !z);
              if (t === 'o') for (let i = 0; i < 6; i++) k.blob(x + k.J(12), hz - 22 + k.J(8), 2.4, 1.6, '#a07e5c', { n: 6, sh: false });
            }
          },
          hemlock(k, hz) { snowFir(k, 14, hz + 72, 112, 20, '#2f4a3d'); },
          pine(k) { const [x, base, ht] = PINE_AT; for (const [tx, ty, rx, ry] of pineTufts(x, base, ht)) snowOn(k, along(tx - rx * 0.8, tx + rx * 0.8, rx * 0.4, (xx) => ty - ry * 0.7 * Math.sqrt(Math.max(0, 1 - ((xx - tx) / rx) ** 2))), 2, { so: 0.05, under: 0.8 }); },
          redbud(k, hz) { bareCrown(k, 46, hz + 80, 40, 2, '#5b4a3e', true); },
          dogwood(k, hz) { bareCrown(k, 102, hz + 82, 38, 2, '#6b5444', true); for (let i = 0; i < 6; i++) k.dot(92 + k.rnd() * 20, hz + 58 + k.rnd() * 10, 1, '#c03028'); },
          wall(k, hz) { const wy = hz + 86; snowOn(k, along(-6, 122, 9, () => wy - 8), 3.4); snowOn(k, along(178, W + 6, 9, () => wy - 8), 3.4); },
          // shelf ice along both banks, snow on the stepping stones
          creek(k) {
            for (const s of [-1, 1]) ribbon(k, edge(CREEK, 12, 50, s), 3, 9, '#eef3f8', { sh: false, jit: 0.4 });
            for (const [x, y, w] of [[94, 324, 12], [110, 319, 11], [126, 322, 12], [142, 317, 10]]) k.blob(x, y, w * 0.44, 1.8, snowCol(k), { n: 7, sh: false });
          },
          // Christmas ferns stay green through the winter, poking out of the snow
          ferns(k) { for (const [x, y, s] of [[70, 300, 0.6], [196, 336, 0.7], [326, 334, 0.7]]) for (const a of [-150, -120, -60, -30]) fern(k, x, y, 14 * s, a, '#4a7048', 0.2); },
        },
      },
      spring: {
        map: {
          [FAR]: '#b6cc98', [FARD]: '#a8c28a', [MAPLE]: '#a8c46e', [MAPLE_L]: '#bcd47e', [RMAPLE]: '#b8806a', [RMAPLE_L]: '#c89a7a',
          [OAK]: '#b4be7c', [OAK_L]: '#c6cc8c', [POPLAR]: '#a6d07e', [POPLAR_L]: '#bee08e', [ZONE]: '#b0c890', [ZONE_L]: '#b8cc96',
          [SHADE]: '#6e8e58', [FLOOR]: '#7e9e62',
        },
        rules: [{ h: [60, 170], to: '#c3e38f', t: 0.3 }],
        hide: ['redbud', 'dogwood', 'ferns', 'fireflies'],
        at: {
          // flowering dogwoods (white) dotted through the woods
          trunks(k, hz) { for (const [x, y] of [[26, hz + 30], [150, hz + 34], [232, hz + 32], [338, hz + 34]]) { for (let i = 0; i < 9; i++) k.dot(x + k.J(9), y + k.J(4), 1.5, '#fbf8f0'); } },
          redbud(k, hz) { redbud(k, 46, hz + 80, ['#c8509a', '#e07fba'], { bloom: true }); },
          dogwood(k, hz) { dogwood(k, 102, hz + 82, ['#a8cc84', '#bcd894'], { flowers: '#fdfaf2' }); },
          // mayapple umbrellas with their nodding white flowers, spring beauties, unrolling fiddleheads
          floor(k, hz) {
            for (const [x, y] of [[70, hz + 108], [84, hz + 112], [196, hz + 106], [212, hz + 112], [232, hz + 108], [330, hz + 112], [346, hz + 108]]) {
              k.line([[x, y + 8], [x, y]], '#6a8a48', 1); k.blob(x, y, 6, 2.2, '#7cb85a', { n: 8, so: 0.14 }); k.line([[x - 5, y], [x + 5, y]], '#5f9a48', 0.6, { o: 0.7 }); k.dot(x + 1, y + 3, 1.2, '#fbf8f0');
            }
            for (let i = 0; i < 20; i++) { const x = 6 + k.rnd() * 378; if (Math.abs(x - 130) < 44) continue; k.dot(x, hz + 116 + k.rnd() * 36, 1, i % 2 ? '#fbf0f4' : '#f0c8dc'); }
          },
          ferns(k) { for (const [x, y, s] of FERNS) for (const dx of [-4, 0, 4]) { const x0 = x + dx * s, h0 = 10 * s; k.line([[x0, y], [x0 + 0.6, y - h0]], '#6fa850', 1.4); k.blob(x0 + 2, y - h0, 2.2 * s, 2.2 * s, '#7fb85a', { n: 7, sh: false }); } },
        },
      },
      summer: {
        at: {
          // a few shafts of sun on the creek and the lawn under the trees
          creek(k) { if (k.tod === 'day') for (const [x, y, r] of [[114, 314, 10], [140, 372, 14], [300, 328, 18]]) k.blob(x, y, r, r * 0.34, '#f8f2c8', { n: 9, sh: false, o: 0.28 }); },
        },
      },
      fall: {
        map: {
          [FAR]: '#c49a5e', [FARD]: '#b88a52', [MAPLE]: '#cc4a30', [MAPLE_L]: '#e06a40', [RMAPLE]: '#e08a30', [RMAPLE_L]: '#f0aa50',
          [OAK]: '#94603a', [OAK_L]: '#a8743e', [POPLAR]: '#e0b43a', [POPLAR_L]: '#f0cc5a', [ZONE]: '#b89064', [ZONE_L]: '#c09a6c',
          [SHADE]: '#5e5038', [FLOOR]: '#8a7448', [FERN]: '#b08a4a', [FERN_L]: '#c49e5a',
        },
        rules: [{ h: [60, 170], to: '#b4b06a', t: 0.28 }],
        hide: ['redbud', 'dogwood', 'fireflies'],
        at: {
          redbud(k, hz) { redbud(k, 46, hz + 80, ['#d8b448', '#e8c860']); },
          dogwood(k, hz) { dogwood(k, 102, hz + 82, ['#9a2f3a', '#b8484a'], { berries: true }); },
          creek(k) { for (const [x, y, c] of [[150, 302, '#cc4a30'], [116, 336, '#e0b43a'], [128, 378, '#e08a30'], [146, 410, '#cc4a30'], [106, 350, '#94603a']]) litter(k, x, y, c, 0.9); },
          floor(k, hz) {
            const cols = ['#cc4a30', '#e08a30', '#e0b43a', '#94603a', '#b8452f'];
            for (let i = 0; i < 30; i++) { const x = 4 + k.rnd() * 382, y = hz + 106 + k.rnd() * 54; if (x > 90 && x < 176 && y > hz + 118) continue; litter(k, x, y, cols[i % 5], 0.9); }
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

  // ───────────── salt marsh shore ─────────────
  const FARSHORE = '#8fa898', FARSHORE_D = '#7e9888', FARSHORE2 = '#a2b6ac';
  const BAY = '#7fa9c0', BAY_L = '#acccda', BAY_D = '#6c98b0';
  const MARSH_HI = '#9fb862', MARSH_LO = '#7da650', MARSH_T = '#6a9446', MARSH_TL = '#b4c878', MUD = '#8a7a60';
  const UPLAND = '#98a86c', BAYBERRY = '#5e7a4e', BGRASS = '#8a9c4a', BGRASS_D = '#6e823e';
  const SAND = '#e6d6ac', SAND_D = '#dccb9c', SAND_L = '#f0e4c6';
  const SHINGLE = '#a39f98', SHINGLE_D = '#8f8b84', ROOF = '#6f6862', TRIM = '#f4f0e6', DOOR = '#3f6a7a', BRICK = '#a65a46';
  const DOCK = '#a8977c', POST = '#6e6050', POLE = '#7a6a5a', NEST = '#8a7458';
  const ROSE = '#4f7a44', ROSE_L = '#63904e', PLUM = '#5f8a4e', PLUM_L = '#74a05c';
  const SHZ = 200;
  const CHANNEL = [[318, 221], [286, 232], [300, 246], [268, 258], [220, 267], [170, 263], [124, 273], [80, 286], [30, 294], [-14, 298]];
  const ROSES = [[100, 336, 15], [132, 343, 13], [258, 340, 15], [288, 333, 13]];
  const PLUMS = [[176, 314, 13], [318, 318, 13]];
  const OSP = [58, SHZ - 50];
  const sandTop = (x) => 306 + bumps(x, 74, 10, 20) + Math.sin(x / 33) * 1.6;
  // the cottage: a weathered-shingle Cape with a lower wing, central chimney and white trim
  const CS = 1.3, CX = 148, CY = SHZ + 2;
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
  function osprey(k, x, y, s = 1) {
    k.blob(x, y, 2.8 * s, 5 * s, '#5a4636', { n: 8, so: 0.16 });
    k.blob(x + 0.8 * s, y + 0.6 * s, 1.6 * s, 3.4 * s, '#f4f0e6', { n: 7, sh: false });
    k.dot(x + 0.4 * s, y - 5.4 * s, 2.2 * s, '#f6f2ea');
    k.line([[x - 1.6 * s, y - 5.6 * s], [x + 1.6 * s, y - 5 * s]], '#3b2f2a', 0.8 * s);
    k.line([[x + 2.4 * s, y - 5.4 * s], [x + 3.6 * s, y - 4.6 * s]], '#3b2f2a', 0.9 * s);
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
    const leaf = mode === 'fruit' ? ['#9a6a4a', '#b07a50'] : [PLUM, PLUM_L];
    k.blob(x, y, r, r * 0.6, leaf[0], { lump: 0.2, n: 10, so: 0.14 });
    k.blob(x + r * 0.2, y - r * 0.26, r * 0.6, r * 0.3, leaf[1], { lump: 0.2, n: 8, sh: false });
    if (mode === 'fruit') for (let i = 0; i < 7; i++) k.dot(x - r * 0.7 + i * r * 0.24, y - r * 0.1 + (i % 2) * 2, 1.5, '#5a2a5a');
  }
  const grassClump = (k, x, y, s, col, colD) => { s *= 1.45; grassFan(k, x - 4 * s, y + 1, s * 0.85, colD, 8, 84); grassFan(k, x + 3 * s, y, s, col, 9, 66); };
  const GRASS = [[10, 318, 1], [42, 322, 0.9], [76, 314, 1.1], [124, 320, 1], [206, 316, 0.9], [276, 314, 1], [350, 320, 1.1], [384, 322, 0.9]];
  const NEAR_GRASS = [[20, 340, 1.3], [62, 334, 1.2], [160, 342, 1.1], [226, 344, 1], [316, 340, 1.3], [366, 336, 1.2]];

  const shore = {
    R: { hz: SHZ, sky: ['#94c2e2', '#b2d5ea', '#cde4ef', '#e6f1ef'], skyMix: null, clouds: 2, sunX: 300, sunY: 76, dawnX: 300, duskX: 204 },
    scene(k, R) {
      const hz = R.hz;
      // the far shore across the bay: a low wooded neck with a white house or two
      k.cut([[-10, hz + 2, 1], [-10, hz - 9], [24, hz - 10], [64, hz - 9], [104, hz - 7], [140, hz - 5], [168, hz - 2], [176, hz + 2, 1]], FARSHORE, { jit: 0.5, so: 0.06 });
      for (let i = 0; i < 10; i++) k.blob(2 + i * 16, hz - 8.4 + i * 0.6, 7, 2.8, FARSHORE_D, { sh: false, n: 7 });
      k.cut([[248, hz + 2, 1], [262, hz - 1.6], [330, hz - 2.6], [400, hz - 3.4], [400, hz + 2, 1]], FARSHORE2, { jit: 0.4, so: 0.04 });
      for (const x of [26, 82]) { k.rect(x, hz - 11, 5, 4, '#e8e4da', { sh: false, jit: 0.2 }); k.poly([[x - 0.6, hz - 11], [x + 2.5, hz - 13.4], [x + 5.6, hz - 11]], '#8a8480', { sh: false, jit: 0.2 }); }
      at(k, 'farShore');
      if (k.lit) for (const [x, y] of [[28, hz - 9], [84, hz - 9], [130, hz - 6], [320, hz - 1]]) { k.glow(x, y, 6, k.m.glow, 0.7); k.dot(x, y, 0.8, '#ffe9a8', { raw: true }); }
      // the bay
      k.torn((x) => hz + Math.sin(x / 90) * 0.6, BAY, { jag: 0.4, rimW: 1, so: 0.05 });
      for (const [x, y, w] of [[20, hz + 5, 40], [180, hz + 4, 30], [260, hz + 8, 50], [90, hz + 11, 36], [330, hz + 12, 40], [200, hz + 14, 44]]) k.line([[x, y], [x + w, y + 0.4]], BAY_L, 1, { o: 0.7 });
      k.line([[-8, hz + 16], [W + 8, hz + 16.6]], BAY_D, 1.4, { o: 0.4 });
      at(k, 'bay');
      part(k, 'boat', () => sailboat(k, 106, hz + 13, 1.25));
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
      // the osprey platform out in the marsh, a big stick nest on top
      const [ox, oy] = OSP;
      k.line([[ox, hz + 92], [ox, oy + 6]], POLE, 3.8, { sh: true });
      k.rect(ox - 2.4, hz + 40, 4.8, 10, '#c4c8cc', { sh: false, jit: 0.2 });
      k.rect(ox - 15, oy + 4, 30, 3.4, POST, { jit: 0.3, so: 0.16 });
      k.blob(ox, oy, 18, 6.6, NEST, { lump: 0.2, n: 12, so: 0.18 });
      for (let i = 0; i < 11; i++) { const x = ox - 17 + i * 3.3; k.line([[x, oy + 2 + k.J(1.4)], [x + 6 + k.J(2), oy - 4 + k.J(2)]], '#6e5a44', 0.9); }
      part(k, 'ospreys', () => {
        osprey(k, ox + 8, oy - 11, 1.4);
        for (const dx of [-8, -3]) { k.dot(ox + dx, oy - 5.6, 2, '#e8e0d2'); k.line([[ox + dx - 1.4, oy - 5.8], [ox + dx + 1.4, oy - 5.2]], '#3b2f2a', 0.6); }
      });
      // the cottage on its knoll of bayberry
      k.cut([[112, hz + 48, 1], [126, hz + 38], [150, hz + 32], [230, hz + 31], [252, hz + 38], [264, hz + 48, 1]], UPLAND, { jit: 0.8, so: 0.12 });
      for (const [x, y, r] of [[128, hz + 40, 10], [144, hz + 36, 8], [238, hz + 36, 8], [254, hz + 42, 6]]) k.blob(x, y, r, r * 0.6, BAYBERRY, { lump: 0.2, n: 9, so: 0.12 });
      crect(k, 46, 8, 22, 18, SHINGLE, { jit: 0.4 });
      cpoly(k, [[44, 9], [49, -1], [66, -1], [70, 9]], ROOF, { jit: 0.4 });
      crect(k, 0, 0, 48, 26, SHINGLE, { jit: 0.4 });
      for (let i = 1; i < 6; i++) k.line([cp(1, i * 4.4), cp(47, i * 4.4)], SHINGLE_D, 0.6, { o: 0.6 });
      for (let i = 1; i < 4; i++) k.line([cp(47, 8 + i * 4.4), cp(67, 8 + i * 4.4)], SHINGLE_D, 0.6, { o: 0.6 });
      cpoly(k, [[-4, 1], [8, -17], [40, -17], [52, 1]], ROOF, { jit: 0.4 });
      crect(k, 20, -24, 7, 10, BRICK, { jit: 0.3 });
      at(k, 'cottage');
      for (const x of [0, 47]) k.line([cp(x, 1), cp(x, 26)], TRIM, 1.4);
      crect(k, 20, 11, 8, 15, DOOR, { sh: false, jit: 0.2 });
      for (const [x, y, w, hh] of [[6, 9, 8, 9], [34, 9, 8, 9], [52, 12, 6, 7]]) windowGlow(k, ...cp(x, y), w * CS, hh * CS, TRIM);
      if (k.tod !== 'night') k.blob(...cp(26, -32), 5, 3.2, '#f4f2ec', { o: 0.6, sh: false, n: 7 });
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
      at(k, 'near');
      for (const [x, y, s] of NEAR_GRASS) grassClump(k, x, y, s, BGRASS, BGRASS_D);
      // rugosa roses along the sandy edge of the yard
      part(k, 'roses', () => { for (const [x, y, r] of ROSES) rugosa(k, x, y, r, 'bloom'); });
    },
    seasons: {
      winter: {
        map: {
          [FARSHORE]: '#a49a98', [FARSHORE_D]: '#8e8484', [FARSHORE2]: '#aaa4a4', [BAY]: '#7896a6', [BAY_L]: '#b8c8d0', [BAY_D]: '#62808e',
          [MARSH_HI]: '#c4a878', [MARSH_LO]: '#ae8a5a', [MARSH_T]: '#8a6c4a', [MARSH_TL]: '#d8c49a', [UPLAND]: '#b0a07c', [BAYBERRY]: '#5e6a52',
          [BGRASS]: '#cdb88c', [BGRASS_D]: '#b09a70', [SAND]: '#e4dccc', [SAND_L]: '#eee8dc', [SAND_D]: '#d8d0bc',
        },
        hide: ['ospreys', 'boat', 'roses', 'plum'],
        at: {
          // a raft of wintering buffleheads on the bay
          bay(k, hz) { for (const [x, y] of [[22, hz + 9], [32, hz + 11], [44, hz + 8], [54, hz + 12], [160, hz + 8], [170, hz + 10]]) { k.blob(x, y, 2.6, 1.4, '#2f2a30', { n: 6, sh: false }); k.blob(x + 0.6, y - 0.2, 1.4, 0.9, '#f6f4ee', { n: 6, sh: false }); k.dot(x - 1.8, y - 1.4, 1.1, '#2f2a30'); k.dot(x - 1.4, y - 1.6, 0.5, '#f6f4ee'); } },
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
          [FARSHORE]: '#a2bc98', [FARSHORE_D]: '#94b08a', [MARSH_HI]: '#b2ac74', [MARSH_LO]: '#a4a462', [MARSH_T]: '#8a8a4a', [MARSH_TL]: '#c8c08a',
          [UPLAND]: '#a8b47a', [BGRASS]: '#a6b46a', [BGRASS_D]: '#8a9a52',
        },
        hide: ['ospreys', 'boat', 'roses', 'plum'],
        at: {
          // new cordgrass greening at the roots of last year's tawny stems
          marsh(k, hz) {
            const sh = [[], []]; for (let i = 0; i < 120; i++) { const x = k.rnd() * W, y = hz + 26 + k.rnd() * 76; sh[i % 2].push([[x, y], [x + k.J(0.6), y - 2 - k.rnd() * 2.4]]); } strokes(k, sh[0], '#7cbc4e', 1.1, 0.9); strokes(k, sh[1], '#94cc5c', 1.1, 0.9);
          },
          // the ospreys are back: one on the nest, the other circling in with a stick
          ospreys(k) {
            const [ox, oy] = OSP;
            osprey(k, ox + 8, oy - 11, 1.4);
            const x = 120, y = 150;
            k.line([[x - 16, y - 2], [x - 8, y - 6], [x, y], [x + 8, y - 6], [x + 16, y - 2]], '#4a3a30', 2.2, { smooth: true });
            k.line([[x - 7, y - 4], [x, y + 0.6], [x + 7, y - 4]], '#f4f0e6', 1, { smooth: true });
            k.line([[x - 3, y + 2.6], [x + 5, y + 3.2]], '#6e5a44', 1);
          },
          // beach plum foaming white on the dunes in May; the roses leafing out, in bud
          plum(k) { for (const [x, y, r] of PLUMS) beachPlum(k, x, y, r, 'bloom'); },
          roses(k) { for (const [x, y, r] of ROSES) rugosa(k, x, y, r, 'buds'); },
        },
      },
      summer: {
        at: {
          // high summer: a second sail out on the bay, sea lavender in the marsh
          bay(k, hz) { if (k.tod === 'night') return; k.line([[30, hz + 8], [30, hz - 6]], '#6e6050', 0.7); k.cut([[31, hz + 6, 1], [31, hz - 6, 1], [38, hz + 6, 1]], '#fbf8ee', { smooth: false, jit: 0.2, so: 0.1 }); k.line([[24, hz + 7.6], [40, hz + 7.6]], '#f4f0e6', 1.6); },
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
          farShore(k, hz) { for (const x of [18, 60, 100, 150]) k.blob(x, hz - 8, 5, 2.4, '#c8503a', { n: 7, sh: false }); },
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
