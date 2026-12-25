// Porch views for outback_station: a sandy gum creek under a red range in the centre (river red gums, a waterhole in the
// bend, spinifex and mulga on the banks), and a bush coast on the east (a eucalypt headland, a long beach, banksias and
// grass trees on the heath by the porch). Southern seasons with the shared ids: summer = Dec-Feb, winter = Jun-Aug.
export default function views(h) {
  const { W, mix, part, at, rock, tuft } = h;
  const r1 = (n) => Math.round(n * 10) / 10;
  const g = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
  // many small strokes (or dots: a one-point list) of one colour drawn as a single path, so texture stays light
  const strokes = (k, segs, col, w, o = 1, raw = false) => { const rr = w >= 2 ? Math.round : r1; if (segs.length) k.raw(`<path d="${segs.map((P) => 'M' + P.map(([x, y]) => `${rr(x)} ${rr(y)}`).join('L') + (P.length === 1 ? 'h0' : '')).join('')}" fill="none" stroke="${raw ? col : k.T(col)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o < 1 ? ` opacity="${o}"` : ''}/>`); };
  const scatter = (k, n, x0, x1, y0, y1) => Array.from({ length: n }, () => [[x0 + k.rnd() * (x1 - x0), y0 + k.rnd() * (y1 - y0)]]);
  const dots = (k, P, col, w, o = 1, raw = false) => strokes(k, P.map((p) => (Array.isArray(p[0]) ? p : [p])), col, w, o, raw);
  // a fixed hash, so a shape is the same in every season
  const hr = (i) => { const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
  const lerpPts = (P, x) => { if (x <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (P[i][0] >= x) { const [x0, y0] = P[i - 1], [x1, y1] = P[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); } return P[P.length - 1][1]; };

  // ── bush pieces shared by both views
  // a spinifex hummock: a low dome of spiky grass, the spikes fanning out of it in two tones; old ones die out in the middle
  const SPIN = '#cdb868', SPIN_D = '#a8984a', SPIN_L = '#e4d48e';
  const hummocks = (k, list, col = SPIN, dark = SPIN_D, light = SPIN_L) => {
    for (const [x, y, s] of list) k.blob(x, y - 3.4 * s, 11 * s, 4.6 * s, col, { n: 8, lump: 0.16, so: 0.12, sh: s > 0.9 });
    const spikes = (cl, n, off) => strokes(k, list.flatMap(([x, y, s], j) => Array.from({ length: n }, (_, i) => { const a = -Math.PI * (0.06 + 0.88 * ((i + off) / n)) + (hr(j * 31 + i) - 0.5) * 0.2, l = (7 + hr(j * 17 + i) * 6) * s, bx = x + Math.cos(a) * 6 * s, by = y - 2.4 * s + Math.sin(a) * 2.4 * s; return [[bx, by], [bx + Math.cos(a) * l, by + Math.sin(a) * l * 0.8]]; })), cl, 0.9);
    spikes(dark, 9, 0.2); spikes(light, 8, 0.7);
    strokes(k, list.map(([x, y, s]) => [[x - 9 * s, y - 0.4], [x + 9 * s, y - 0.4]]), '#8a5a38', 1.6 * Math.max(0.6, list[0]?.[2] || 1), 0.35);
  };
  // mulga: an upright vase of thin dark stems, grey-green needle foliage in tufts at the top
  const MULGA = '#86906e', MULGA_L = '#9ea684';
  const mulga = (k, x, y, s, v = 0) => {
    const n = 4 + Math.floor(hr(v) * 2), stems = [];
    for (let i = 0; i < n; i++) { const u = i / (n - 1) - 0.5; stems.push([[x + u * 3 * s, y], [x + u * 10 * s, y - 14 * s], [x + u * 22 * s + (hr(v + i) - 0.5) * 4 * s, y - (28 + hr(v * 3 + i) * 6) * s]]); }
    strokes(k, stems, '#4e4038', 1.2 * s);
    stems.forEach((P, i) => { const [tx, ty] = P[2]; k.blob(tx, ty - 2 * s, (7 + hr(v * 5 + i) * 3) * s, (5 + hr(v * 7 + i) * 2) * s, i % 2 ? MULGA_L : MULGA, { n: 8, lump: 0.22, so: 0.1, sh: i === 1 }); });
    strokes(k, stems.map((P) => { const [tx, ty] = P[2]; return [[tx - 2 * s, ty - 3 * s]]; }), mix(MULGA_L, '#e8ecd0', 0.3), 1.6 * s, 0.7);
  };
  // gum leaves, bark strips and twigs littering red sand
  const litterBits = (k, n, x0, x1, y0, y1, cols) => cols.forEach((c, j) => strokes(k, Array.from({ length: Math.round(n / cols.length) }, () => { const x = x0 + k.rnd() * (x1 - x0), y = y0 + k.rnd() * (y1 - y0), a = k.rnd() * Math.PI, l = 2 + k.rnd() * 3; return [[x - Math.cos(a) * l, y - Math.sin(a) * l * 0.5], [x + Math.cos(a) * l, y + Math.sin(a) * l * 0.5]]; }), c, 1.4 + j * 0.3, 0.8));
  // paper daisies (everlastings): pink, white and yellow dots with a gold eye
  const everlastings = (k, spots, r, cols) => { cols.forEach((c, j) => dots(k, spots.filter((_, i) => i % cols.length === j), c, Math.max(2, r * 2))); if (r > 1.6) dots(k, spots.filter((_, i) => i % 2), '#c8901e', r * 0.7); };
  // Sturt's desert pea: a mat of grey leaves, and blood-red pea flowers in rings, each with a glossy black boss
  const desertPea = (k, x, y, s) => {
    k.blob(x, y, 12 * s, 3.2 * s, '#8c9878', { n: 8, lump: 0.25, sh: false });
    const F = Array.from({ length: 5 }, (_, i) => [x + (i - 2) * 4.4 * s + (hr(i + x) - 0.5) * 2 * s, y - 3 * s - (i % 2) * 2.4 * s]);
    strokes(k, F.map(([fx, fy]) => [[fx, y - 1], [fx, fy + 1]]), '#7a8a68', 0.8 * s);
    strokes(k, F.map(([fx, fy]) => [[fx + 0.6 * s, fy - 4 * s], [fx - 0.6 * s, fy + 2 * s]]), '#d02a22', 2.8 * s);
    strokes(k, F.map(([fx, fy]) => [[fx + 1.4 * s, fy - 5 * s], [fx + 2 * s, fy - 5.8 * s]]), '#d02a22', 2 * s);
    dots(k, F.map(([fx, fy]) => [fx - 0.6 * s, fy - 0.2 * s]), '#1c1418', 3 * s);
  };

  // ───────────── gum creek ─────────────
  const C_HZ = 236;
  const FARR = '#c49aa8', RANGE = '#c46a40', RANGE_D = '#9c4e36', RANGE_L = '#da8c5e', FOOT = '#cf9462', PLAIN = '#d0864f', PLAIN_N = '#c7744a';
  const BED = '#ecd8b2', BED_D = '#d8bf96', BED_W = '#c9b08a', POOL = '#7aa2ac', POOL_L = '#bcd8de', POOL_D = '#5d7e78';
  const GUM = '#ece6da', GUM_G = '#b9b6ac', GUM_T = '#d8c4a2', CROWN = '#8c9c80', CROWN_L = '#a3b08f', CROWN_D = '#788a6e';
  const GRASSB = '#c8ad62';
  // the red range: a long ridge of tilted rock bands, highest centre-left, a gap where the creek comes through, kept
  // low behind the feeder
  const rng = (x) => C_HZ - 8 - 50 * g(x, 112, 74) - 18 * g(x, 30, 34) - 14 * g(x, 320, 70) - 8 * g(x, 384, 20)
    + 26 * g(x, 236, 16) - Math.abs(((x / 15) % 2) - 1) * 4 * (1 - g(x, 236, 30)) + Math.sin(x / 7) * 0.8;
  const farR = (x) => C_HZ - 22 - 40 * g(x, 170, 70) - 22 * g(x, 300, 60) + Math.sin(x / 11) * 1.4;
  // the creek's centre line and half-width: out of the gap, sweeping left to a bend under the big gum, then away across
  // the foreground under the right edge (across-width squashed where it runs sideways)
  const CK = [[236, 242, 1.6], [218, 248, 3.4], [186, 256, 6], [146, 266, 10], [112, 278, 16], [100, 292, 21], [140, 306, 22], [216, 316, 27], [300, 324, 30], [410, 332, 32]];
  const SQ = 0.55;
  const ckN = CK.map((p, i) => { const a = CK[Math.max(0, i - 1)], b = CK[Math.min(CK.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); return [-dy / L, dx / L]; });
  const ribbon = (k, f, col, o, sh = 0, raw = false) => {
    const side = (s) => CK.map(([x, y, w], i) => { const [nx, ny] = ckN[i], d = w * (sh + s * f); return [x + nx * d, y + ny * d * SQ]; });
    const a = side(1), b = side(-1).reverse();
    a[0][2] = 1; b[b.length - 1][2] = 1;
    k.cut([...a, ...b], col, { sh: false, jit: 0.3, o, raw });
  };
  const ckPt = (t) => { const u = t * (CK.length - 1), i = Math.min(CK.length - 2, Math.floor(u)), v = u - i, [x0, y0, w0] = CK[i], [x1, y1, w1] = CK[i + 1]; return [x0 + (x1 - x0) * v, y0 + (y1 - y0) * v, w0 + (w1 - w0) * v, Math.atan2(y1 - y0, x1 - x0)]; };
  // the near edge of the bed (the bank in front of it) as a y for every x
  const NEAR = [[-10, 303], [60, 302], [88, 306], [118, 318], [160, 326], [216, 334], [300, 343], [400, 351]];
  const nearBank = (x) => lerpPts(NEAR, x) + Math.sin(x / 17) * 1.4;
  // the waterhole in the bend, under the big gum
  const PL = { x: 116, y: 294, rx: 36, ry: 7.4 };
  const pool = (k, lvl, col = POOL) => {
    const { x, y, rx, ry } = PL;
    k.blob(x - 2, y + 0.6, rx * (0.4 + lvl * 0.7) + 5, ry * (0.4 + lvl * 0.6) + 2.4, BED_W, { n: 12, lump: 0.08, sh: false });
    k.blob(x, y, rx * (0.4 + lvl * 0.7), ry * (0.4 + lvl * 0.6), col, { n: 12, lump: 0.06, sh: false });
    // the gum mirrored in it, and the sky
    strokes(k, [[x - 22 * lvl, y - 2], [x - 10 * lvl, y - 1], [x + 6 * lvl, y + 1.6]].map(([px, py], i) => [[px, py - 1], [px + 0.6, py + 2.6 + i]]), POOL_D, 3, 0.45);
    k.line([[x - rx * lvl * 0.5, y - ry * 0.3], [x + rx * lvl * 0.3, y - ry * 0.4]], POOL_L, 1.1, { o: 0.85 });
    k.line([[x - rx * lvl * 0.2, y + ry * 0.25], [x + rx * lvl * 0.5, y + ry * 0.2]], POOL_L, 0.8, { o: 0.6 });
    if (k.tod === 'night') { k.blob(x, y, rx * (0.4 + lvl * 0.7) * 0.8, ry * 0.5, '#8e9cc4', { n: 10, sh: false, o: 0.5, raw: true }); k.line([[x - 8, y - 1], [x + 10, y - 1.4]], '#f2eed0', 1.2, { raw: true, o: 0.8 }); }
    else if (k.tod === 'dusk') k.line([[x - 12, y - 0.6], [x + 14, y - 1]], '#ffc890', 1.4, { o: 0.8 });
  };
  // a river red gum: a huge pale trunk mottled grey and tan, thick twisting limbs, drooping grey-green crown clumps
  // with leaves hanging in curtains under them. T: { x, base, s, limbs: [[x1,y1, x2,y2, w]], crown: [[x, y, r]] }
  const BIG = {
    x: 44, base: 322, s: 1,
    trunk: [[16, 324, 1], [22, 300], [30, 274], [26, 250], [20, 232], [30, 228], [44, 244], [54, 236], [64, 222], [76, 224], [66, 244], [62, 272], [66, 300], [76, 324, 1]],
    limbs: [[[60, 230], [92, 204], [128, 192], [160, 184], 9], [[66, 226], [84, 196], [92, 172], 6], [[26, 236], [12, 208], [-6, 192], 7], [[100, 200], [118, 214], [138, 214], 3.4], [[128, 192], [146, 170], 3], [[40, 238], [40, 206], [52, 180], 4.4]],
    crown: [[156, 178, 17], [176, 190, 13], [132, 172, 15], [108, 182, 14], [92, 162, 15], [62, 166, 16], [36, 176, 15], [10, 184, 15], [-6, 196, 12], [126, 198, 11], [146, 206, 10], [74, 186, 11], [116, 156, 10], [70, 150, 10]],
  };
  const FARGUM = {
    x: 212, base: 262, s: 0.5,
    trunk: [[204, 263, 1], [207, 250], [206, 238], [203, 228], [208, 226], [212, 234], [216, 224], [221, 226], [217, 240], [218, 252], [222, 263, 1]],
    limbs: [[[216, 226], [226, 212], [234, 206], 2.4], [[205, 228], [196, 214], [188, 208], 2.2], [[212, 232], [212, 210], 1.8]],
    crown: [[232, 204, 9], [222, 196, 10], [208, 196, 10], [194, 204, 9], [186, 212, 7], [216, 210, 8], [200, 214, 7], [236, 214, 6]],
  };
  const EDGEGUM = {
    x: 378, base: 272, s: 0.62,
    trunk: [[368, 273, 1], [371, 256], [370, 240], [366, 228], [372, 226], [377, 238], [382, 226], [388, 228], [382, 244], [384, 258], [388, 273, 1]],
    limbs: [[[382, 228], [394, 210], 2.6], [[367, 230], [358, 214], [354, 206], 2.4]],
    crown: [[356, 206, 9], [368, 198, 10], [384, 200, 11], [398, 210, 9], [370, 212, 7], [390, 218, 6]],
  };
  const gumTrunk = (k, T) => {
    for (const [P0, ...rest] of T.limbs) { const w = rest.pop(); k.line([P0, ...rest], GUM, w, { smooth: true, sh: w > 3 }); }
    k.cut(T.trunk, GUM, { jit: 0.3, so: 0.2 });
    const xs = T.trunk.map((p) => p[0]), ys = T.trunk.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    // mottled bark: grey and tan patches where the old bark is shedding, a shaded side
    const inT = (px, py) => { let c = false; const P = T.trunk; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > py) !== (P[j][1] > py) && px < (P[j][0] - P[i][0]) * (py - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
    const sp = []; for (let i = 0; sp.length < 11 * T.s + 3 && i < 400; i++) { const px = x0 + hr(i * 3 + x0) * (x1 - x0), py = y0 + hr(i * 7 + y0) * (y1 - y0); if (inT(px, py) && inT(px + 2, py) && inT(px - 2, py)) sp.push([px, py, i]); }
    for (const [px, py, i] of sp) k.blob(px, py, (2.4 + hr(i) * 3.4) * T.s + 0.6, (1.6 + hr(i + 1) * 2.8) * T.s + 0.5, i % 3 ? GUM_G : GUM_T, { n: 6, lump: 0.35, sh: false, o: 0.42 });
    k.cut([[x1 - (x1 - x0) * 0.22, y1 + 1, 1], ...T.trunk.filter((p) => p[0] > (x0 + x1) / 2 && p[1] > y0 + (y1 - y0) * 0.25), [x1, y1 + 1, 1]], '#8a8478', { sh: false, jit: 0.3, o: 0.2 });
    // the buttressed foot spreading into the sand
    if (T.s >= 1) { k.cut([[x0 - 10, y1 + 1, 1], [x0 + 2, y1 - 10], [x0 + 8, y1 - 2], [x1 - 6, y1 - 3], [x1 - 2, y1 - 12], [x1 + 12, y1 + 1, 1]], GUM, { jit: 0.4, so: 0.14 }); strokes(k, [[[x0 + 3, y1 - 6], [x0 + 4, y1]], [[x1 - 4, y1 - 8], [x1 - 1, y1]]], GUM_G, 1.4, 0.6); }
  };
  const gumCrown = (k, T, cols = [CROWN, CROWN_L, CROWN_D], hang = CROWN_D) => {
    T.crown.forEach(([x, y, r], i) => k.blob(x, y, r * 1.1, r * 0.62, cols[i % cols.length], { n: 9, lump: 0.32, so: 0.12, sh: r > 12 }));
    // leaves hanging in curtains under each clump
    strokes(k, T.crown.flatMap(([x, y, r], j) => Array.from({ length: Math.round(r / 1.6) }, (_, i) => { const px = x - r * 0.9 + (i + hr(j * 13 + i)) * (r * 1.8 / Math.round(r / 1.6)), py = y + r * 0.3 + hr(j * 7 + i) * r * 0.2; return [[px, py], [px + 0.4, py + r * (0.2 + hr(j + i * 3) * 0.25)]]; })), mix(hang, cols[0], 0.3), Math.max(0.9, 1.4 * T.s), 0.75);
    strokes(k, T.crown.map(([x, y, r]) => [[x - r * 0.4, y - r * 0.3]]), mix(CROWN_L, '#eef0d8', 0.35), 2.6 * T.s + 0.4, 0.7);
  };
  const SPINS_FAR = [[262, 276, 0.6], [298, 272, 0.55], [336, 280, 0.65], [250, 290, 0.7], [312, 292, 0.72], [190, 276, 0.5], [160, 284, 0.55], [372, 292, 0.7]];
  const SPINS_NEAR = [[26, 350, 1.2], [160, 346, 1.5], [270, 352, 1.1], [96, 338, 0.8], [338, 364, 1.7], [192, 378, 1.2], [52, 404, 2.1], [282, 418, 1.6], [150, 468, 2.6], [362, 486, 2], [16, 506, 2.2], [246, 534, 2.8], [210, 350, 0.7], [116, 360, 0.9]];
  const MULGAS = [[282, 284, 0.62, 1], [352, 288, 0.7, 2], [176, 272, 0.45, 3]];
  // a building summer storm out beyond the range (they mostly rumble and don't rain)
  const thunderhead = (k, hz, cx, b) => {
    if (k.tod === 'night') {
      for (const [dx, dy, r] of [[-30, -10, 26], [34, -8, 24], [0, -26, 28]]) k.blob(cx + dx, b + dy, r * 1.3, r * 0.8, '#3a4470', { lump: 0.1, n: 11, sh: false, o: 0.85 });
      k.glow(cx + 20, b + 6, 50, '#e8e4ff', 0.32);
      k.line([[cx + 18, b - 2], [cx + 12, b + 10], [cx + 20, b + 14], [cx + 14, b + 28]], '#fbf6d8', 1.4, { raw: true });
      return;
    }
    k.cut([[cx - 66, b - 98, 1], [cx - 36, b - 108], [cx + 6, b - 112], [cx + 40, b - 108], [cx + 58, b - 98, 1], [cx + 28, b - 92], [cx + 4, b - 88], [cx - 30, b - 91]], '#ece6e4', { jit: 0.8, so: 0.08 });
    for (const [dx, dy, r] of [[-30, -10, 19], [0, -8, 21], [30, -10, 19], [-24, -32, 18], [4, -34, 20], [28, -32, 16], [-14, -54, 17], [14, -58, 17], [-4, -76, 16], [12, -84, 13]]) k.blob(cx + dx * 1.2, b + dy, r * 1.15, r * 0.84, dx < -10 ? '#faf6f0' : '#eee8e6', { lump: 0.1, n: 11, so: 0.07 });
    k.blob(cx, b + 2, 50, 7, '#b8b0ba', { lump: 0.1, n: 10, sh: false });
  };
  // heat shimmer over the far plain
  const shimmer = (k, hz) => { if (k.tod === 'day') for (const [y, x0, x1] of [[hz - 2, 240, W + 8], [hz + 6, -8, 120], [hz + 12, 150, 300], [hz + 20, 260, W + 8]]) k.line(h.along(x0, x1, 9, (x) => y + Math.sin(x / 6) * 1.2), '#fff6e6', 1.2, { smooth: true, o: 0.4, raw: true }); };
  // a campfire on the far bank under the gum (lit at dusk and night)
  const campfire = (k) => {
    const x = 236, y = 268;
    k.blob(x, y, 5, 1.4, '#6a5a4a', { n: 7, sh: false });
    if (k.lit) { k.glow(x, y - 3, 30, '#ffb060', k.tod === 'night' ? 0.6 : 0.4); k.cut([[x - 2.6, y, 1], [x - 1, y - 5], [x, y - 7.4, 1], [x + 1.4, y - 4.6], [x + 2.6, y, 1]], '#ffc860', { raw: true, sh: false, jit: 0.2 }); k.dot(x, y - 1.6, 1.2, '#fff0b0', { raw: true }); }
    else { strokes(k, [[[x - 1, y - 2], [x - 2, y - 8], [x + 1, y - 14], [x - 1, y - 22]]], '#e8e4e0', 1.6, 0.4); }
    strokes(k, [[[x + 6, y], [x + 10, y - 9]]], '#6a5a4a', 0.8);
    k.rect(x + 7, y - 4, 7, 4, '#6a7a8a', { sh: false, jit: 0.2 }); // a swag rolled out by the fire
  };

  const creek = {
    R: { hz: C_HZ, sky: ['#6aaedd', '#94c8e6', '#c4dfe6', '#f2e0c4'], skyMix: ['#f2b68a', 0.06], clouds: 1, sunX: 312, sunY: 78, dawnX: 96, duskX: 300 },
    scene(k, R) {
      const hz = R.hz;
      // the far range in haze, then the red range with its tilted rock bands and shaded gullies
      const fp = []; for (let x = -8; x <= W + 8; x += 5) fp.push([x, farR(x)]);
      k.poly([...fp, [W + 8, hz + 6], [-8, hz + 6]], FARR, { jit: 0.3, so: 0.04 });
      const rp = []; for (let x = -8; x <= W + 8; x += 3) rp.push([x, rng(x)]);
      k.poly([...rp, [W + 8, hz + 8], [-8, hz + 8]], RANGE, { jit: 0.2, so: 0.06 });
      // the sunlit faces and the strata dipping steeply down to the left
      const bands = [];
      for (let x = -4; x < W; x += 9) { const y0 = rng(x) + 2; if (y0 > hz - 6) continue; bands.push([[x, y0], [x - 6, y0 + (hz - y0) * 0.5], [x - 12, hz - 1]]); }
      strokes(k, bands.filter((_, i) => i % 2), RANGE_D, 1.3, 0.55);
      strokes(k, bands.filter((_, i) => !(i % 2)), RANGE_L, 1.6, 0.5);
      for (const [x0, x1] of [[50, 92], [120, 166], [-8, 24]]) { const P = []; for (let x = x0; x <= x1; x += 4) P.push([x, rng(x) + 1]); P.push([x1 - 8, hz - 2], [x0 + 6, hz - 2]); k.poly(P, RANGE_D, { sh: false, jit: 0.3, o: 0.32 }); }
      // the gap the creek comes through, in shade
      k.poly([[222, rng(222) + 2], [236, rng(236) + 1], [250, rng(250) + 2], [244, hz], [226, hz]], RANGE_D, { sh: false, jit: 0.3, o: 0.4 });
      // scrub dotted up the foot of the range
      dots(k, scatter(k, 40, 0, W, hz - 26, hz - 2).filter(([[x, y]]) => y > rng(x) + 8), '#8a7a50', 2.2, 0.55);
      at(k, 'range');
      // the plain at the range's foot: red sand, a scatter of spinifex, the creek's line of gums winding out of the gap
      k.torn((x) => hz + Math.sin(x / 80 + 1) * 1.4, FOOT, { jag: 1, so: 0.06 });
      for (const [x, y, rx] of [[60, hz + 8, 50], [330, hz + 10, 60], [160, hz + 12, 30]]) k.blob(x, y, rx, rx * 0.1, GRASSB, { n: 10, lump: 0.25, sh: false, o: 0.55 });
      dots(k, scatter(k, 50, 0, W, hz + 3, hz + 22), SPIN_D, 2.4, 0.7);
      part(k, 'farGums', () => { for (const [x, y, r] of [[230, hz + 2, 5], [222, hz + 5, 6], [248, hz + 4, 5], [204, hz + 10, 7], [176, hz + 14, 6], [256, hz + 8, 4]]) k.blob(x, y - r * 0.5, r * 1.2, r * 0.7, x % 2 ? CROWN : CROWN_L, { n: 9, lump: 0.18, so: 0.08 }); });
      at(k, 'farGums');
      // the far bank: a redder band of sand, spinifex hummocks and mulga, the far gum
      k.torn((x) => hz + 16 + Math.sin(x / 60) * 1.6, PLAIN, { jag: 1.2, so: 0.08 });
      dots(k, scatter(k, 40, 0, W, hz + 20, hz + 64), '#b06a40', 2.2, 0.5);
      dots(k, scatter(k, 26, 0, W, hz + 20, hz + 64), '#e8b088', 1.8, 0.6);
      part(k, 'farSpin', () => hummocks(k, SPINS_FAR));
      at(k, 'farSpin');
      for (const [x, y, s, v] of MULGAS) mulga(k, x, y, s, v);
      gumTrunk(k, FARGUM); gumTrunk(k, EDGEGUM);
      part(k, 'farCrowns', () => { gumCrown(k, FARGUM); gumCrown(k, EDGEGUM); });
      at(k, 'farCrowns');
      // the creek bed: wide pale sand, a damper line down the middle, ripples left by the last flow, river stones
      part(k, 'bed', () => {
        ribbon(k, 1.2, BED, 1);
        ribbon(k, 0.5, BED_D, 0.55, 0.15);
        strokes(k, Array.from({ length: 26 }, () => { const [x, y, w, a] = ckPt(0.25 + k.rnd() * 0.74), d = k.J(w * 0.9), l = w * 0.25; return [[x - Math.sin(a) * d - Math.cos(a) * l, y + Math.cos(a) * d * SQ - Math.sin(a) * l], [x - Math.sin(a) * d, y + Math.cos(a) * d * SQ - 1], [x - Math.sin(a) * d + Math.cos(a) * l, y + Math.cos(a) * d * SQ + Math.sin(a) * l]]; }), BED_W, 0.9, 0.6);
        const st = Array.from({ length: 30 }, () => { const [x, y, w, a] = ckPt(0.2 + k.rnd() * 0.8), d = k.J(w * 1.05); return [x - Math.sin(a) * d, y + Math.cos(a) * d * SQ]; });
        dots(k, st.filter((_, i) => i % 2), '#b8a890', 2.8); dots(k, st.filter((_, i) => !(i % 2)), '#f8eedc', 2);
      });
      at(k, 'bed');
      part(k, 'pool', () => pool(k, 0.62));
      at(k, 'pool');
      // the near bank: red sand cut by the last flood, spinifex, gum litter and bark, a fallen limb
      k.torn(nearBank, PLAIN_N, { jag: 1.4 });
      k.line(h.along(-8, W + 8, 8, (x) => nearBank(x) + 2.4), '#a85a38', 1.6, { smooth: true, o: 0.35 });
      for (const [x, y, rx, c, o] of [[300, 390, 80, '#d8925e', 0.6], [70, 460, 70, '#d8925e', 0.5], [220, 520, 90, '#b8683e', 0.4], [340, 520, 60, GRASSB, 0.35], [120, 360, 60, '#b8683e', 0.35], [30, 380, 40, GRASSB, 0.4]]) k.blob(x, y, rx, rx * 0.2, c, { n: 10, lump: 0.25, sh: false, o });
      dots(k, scatter(k, 60, 0, W, 330, 560), '#a85e3a', 2.6, 0.55);
      dots(k, scatter(k, 50, 0, W, 330, 560), '#eab48a', 2, 0.6);
      // wind ripples in the red sand, the big gum's shade pooled under it
      strokes(k, Array.from({ length: 40 }, () => { const x = k.rnd() * W, y = 340 + k.rnd() * 220, l = 5 + k.rnd() * 9; return [[x - l, y + 0.6], [x - l * 0.4, y - 0.8], [x + l * 0.3, y + 0.4], [x + l, y - 0.6]]; }), '#e2a070', 1.1, 0.55);
      k.blob(60, 326, 90, 9, '#7a3a28', { n: 12, lump: 0.2, sh: false, o: 0.2 });
      litterBits(k, 70, 0, W, 336, 560, ['#9a8c6a', '#b0a27a', '#8a5a3a']);
      // bark shed by the gum in long curling strips around its foot
      strokes(k, Array.from({ length: 9 }, (_, i) => { const x = 10 + hr(i * 3) * 110, y = 324 + hr(i * 5) * 22, l = 6 + hr(i) * 8; return [[x, y], [x + l * 0.5, y - 1.6], [x + l, y + 0.4]]; }), '#d8ccb4', 2, 0.9);
      // old man saltbush and a few low grey shrubs on the bank
      for (const [x, y, rx] of [[232, 356, 11], [12, 336, 9], [318, 378, 9], [128, 384, 10]]) { k.blob(x, y - rx * 0.4, rx, rx * 0.55, '#9aa494', { n: 9, lump: 0.22, so: 0.12 }); dots(k, Array.from({ length: 5 }, () => [x + k.J(rx * 0.7), y - rx * 0.5 + k.J(rx * 0.3)]), '#b8c0b0', 2.2, 0.8); }
      strokes(k, Array.from({ length: 12 }, () => { const x = 10 + k.rnd() * 370, y = 360 + k.rnd() * 190, l = 10 + k.rnd() * 14; return [[x - l, y], [x - l * 0.3, y - 1.4], [x + l * 0.4, y], [x + l, y - 1]]; }), '#a85a38', 1, 0.5);
      // a red gum limb brought down by a flood, bleached grey on the bank
      k.line([[176, 394], [226, 386], [278, 392]], '#cfc8bc', 6.4, { smooth: true, sh: true });
      k.line([[226, 386], [240, 372], [250, 366]], '#cfc8bc', 3, { smooth: true }); k.line([[262, 390], [276, 378]], '#cfc8bc', 2.2);
      strokes(k, [[[182, 393], [268, 390]]], '#a8a094', 1.2, 0.7);
      for (const [x, y, w] of [[118, 330, 12], [312, 340, 10], [24, 448, 18], [330, 470, 16]]) rock(k, x, y, w, w * 0.5, '#9a5a3a');
      part(k, 'nearSpin', () => hummocks(k, SPINS_NEAR));
      at(k, 'nearSpin');
      mulga(k, 372, 350, 1.2, 5);
      // the big river red gum on the bend, leaning out over the waterhole
      gumTrunk(k, BIG);
      part(k, 'crown', () => gumCrown(k, BIG));
      at(k, 'crown');
      at(k, 'near');
    },
    seasons: {
      // winter (June-August): dry and cold-clear; bleached grass, the bed dry, the waterhole shrinking in a ring of cracked mud
      winter: {
        map: { [SPIN]: '#dccc98', [SPIN_D]: '#b8a676', [SPIN_L]: '#ece0b4', [GRASSB]: '#e8dcb2', [FOOT]: '#d8a47c', [PLAIN]: '#d49470', [PLAIN_N]: '#c8865e', [CROWN]: '#94a08a', [CROWN_L]: '#a8b29a', [CROWN_D]: '#808e78', [MULGA]: '#8e9478', [MULGA_L]: '#a4a88c', [RANGE]: '#bc6c48', [BED]: '#f0e0c2' },
        hide: ['pool'],
        at: {
          range(k, hz) { k.torn((x) => hz - 4 + Math.sin(x / 40) * 2, '#e8e8ee', { o: 0.12, rim: false, jag: 1.4, bottom: hz + 6 }); },
          pool(k) {
            const { x, y } = PL;
            k.blob(x, y + 0.4, 26, 6, '#b8a07c', { n: 12, lump: 0.08, sh: false });
            strokes(k, Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 6.28, r0 = 14 + (i % 3) * 2; return [[x + Math.cos(a) * r0, y + Math.sin(a) * 4], [x + Math.cos(a + 0.2) * (r0 + 6), y + Math.sin(a + 0.2) * 5.4]]; }), '#8a7458', 0.7, 0.8);
            pool(k, 0.32, '#6f9aa8');
          },
          farGums(k, hz) { if (k.tod !== 'night') k.torn((x) => hz + 4 + Math.sin(x / 50) * 2, '#f0e4d2', { o: 0.18, rim: false, jag: 1.2, bottom: hz + 18 }); },
          near(k, hz) {
            if (k.tod === 'dawn' || k.tod === 'day') k.torn((x) => hz + 56 + Math.sin(x / 90) * 3, '#eef2f8', { o: k.tod === 'dawn' ? 0.26 : 0.08, rim: false, jag: 1.2, bottom: hz + 110 });
            if (k.tod === 'dawn') dots(k, scatter(k, 50, 0, W, 300, 420), '#f4f8fc', 1.2, 0.8);
          },
          farCrowns(k) { campfire(k); },
        },
      },
      // spring (September-November): everlastings carpeting the banks in pink, white and yellow, Sturt's desert pea,
      // the mulga in yellow flower, the waterhole still holding
      spring: {
        map: { [SPIN]: '#c8c070', [SPIN_D]: '#a0a048', [GRASSB]: '#b8b45e', [CROWN]: '#8aa07a', [CROWN_L]: '#a0b688' },
        at: {
          farSpin(k, hz) { for (const [cx, cy, rx, ry, n] of [[70, hz + 24, 60, 5, 22], [320, hz + 30, 60, 6, 22], [170, hz + 40, 30, 4, 10]]) { k.blob(cx, cy, rx, ry, '#e8d0b8', { lump: 0.2, n: 12, sh: false, o: 0.45 }); everlastings(k, Array.from({ length: n }, () => { const a = k.rnd() * 6.28, d = Math.sqrt(k.rnd()); return [cx + Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry]; }), 1.2, ['#f09ac0', '#fbf6ea', '#f6d034', '#f09ac0']); } },
          farCrowns(k) { campfire(k); dots(k, MULGAS.flatMap(([x, y, s]) => Array.from({ length: 6 }, () => [x + k.J(18 * s), y - 30 * s + k.J(6 * s)])), '#f2d23a', 2.2); },
          nearSpin(k) {
            const C = [[40, 332, 50, 9, 26], [186, 340, 50, 7, 20], [300, 350, 70, 10, 30], [110, 412, 70, 14, 30], [260, 470, 80, 16, 30], [60, 520, 60, 14, 24]];
            for (const [cx, cy, rx, ry, n] of C) everlastings(k, Array.from({ length: n }, () => { const a = k.rnd() * 6.28, d = Math.pow(k.rnd(), 0.8); return [cx + Math.cos(a) * d * rx * 1.4, cy + Math.sin(a) * d * ry * 1.6]; }), 1.6 + cy / 340, ['#f09ac0', '#fbf6ea', '#f6d034', '#e878a8', '#fbf6ea']);
            everlastings(k, Array.from({ length: 50 }, () => { const x = k.rnd() * W; return [x, nearBank(x) + 6 + k.rnd() * (560 - nearBank(x))]; }), 1.8, ['#f09ac0', '#fbf6ea', '#f6d034']);
            for (const [x, y, s] of [[226, 352, 1.1], [92, 366, 1.2], [330, 400, 1.6], [180, 500, 1.9]]) desertPea(k, x, y, s);
          },
        },
      },
      // summer (December-February): heat haze, a storm building over the range, the creek a dry sand bed with only the
      // waterhole left, low and green
      summer: {
        map: { [POOL]: '#6f9a8c' },
        hide: ['pool'],
        at: {
          back(k, hz) { if (k.tod !== 'dawn') thunderhead(k, hz, 186, hz - 44); },
          farGums(k, hz) { shimmer(k, hz); },
          pool(k) { pool(k, 0.45, '#6f9a8c'); },
        },
      },
      // autumn (March-May): after the summer rains: the creek running shallow down the bed, pools lying, a green flush
      // through the grass and the spinifex, soft low light
      fall: {
        map: { [SPIN]: '#a8b45c', [SPIN_D]: '#7c9440', [SPIN_L]: '#c4cc7a', [GRASSB]: '#94ac56', [FOOT]: '#c89a66', [PLAIN]: '#c48a56', [PLAIN_N]: '#bc7a50', [CROWN]: '#7e9a74', [CROWN_L]: '#94ae84', [CROWN_D]: '#6c8664', [MULGA]: '#7a9064', [MULGA_L]: '#90a476', [BED]: '#e0caa2' },
        hide: ['pool'],
        at: {
          farGums(k, hz) { for (const [x, y, rx] of [[60, hz + 8, 60], [320, hz + 10, 70], [160, hz + 14, 40]]) k.blob(x, y, rx, rx * 0.1, '#93b25a', { lump: 0.22, n: 12, sh: false, o: 0.65 }); },
          farSpin(k, hz) { for (const [x, y, rx] of [[300, hz + 40, 80], [80, hz + 30, 70], [180, hz + 44, 30]]) k.blob(x, y, rx, rx * 0.1, '#8aaa50', { lump: 0.22, n: 12, sh: false, o: 0.6 }); },
          farCrowns(k) { campfire(k); },
          bed(k) {
            // shallow water running down the middle of the bed, the sky in it, riffles over the stones
            const night = k.tod === 'night';
            ribbon(k, 0.62, night ? '#7a88b0' : '#88aebc', 0.95, 0.1, night);
            ribbon(k, 0.28, night ? '#a8b4d8' : '#c4dce2', 0.55, 0.05, night);
            strokes(k, Array.from({ length: 16 }, () => { const [x, y, w, a] = ckPt(0.15 + k.rnd() * 0.84), d = k.J(w * 0.4), l = Math.min(7, w * 0.4); return [[x - Math.sin(a) * d - Math.cos(a) * l, y + Math.cos(a) * d * SQ - 0.6], [x - Math.sin(a) * d, y + Math.cos(a) * d * SQ - 1.4], [x - Math.sin(a) * d + Math.cos(a) * l, y + Math.cos(a) * d * SQ - 0.6]]; }), night ? '#e8ecf8' : '#f6faf8', 1, 0.85, night);
            for (const t of [0.4, 0.62, 0.82]) { const [x, y, w] = ckPt(t); k.blob(x + k.J(w * 0.4), y + w * 0.3 * SQ, w * 0.36, w * 0.08 + 1, '#e8d4ae', { n: 9, sh: false }); }
            if (k.tod === 'dusk') strokes(k, Array.from({ length: 8 }, () => { const [x, y, w] = ckPt(0.3 + k.rnd() * 0.7); return [[x - 4, y], [x + 4, y]]; }), '#ffc890', 1.2, 0.8);
          },
          pool(k) { pool(k, 1); },
          nearSpin(k) { dots(k, Array.from({ length: 70 }, () => { const x = k.rnd() * W; return [x, nearBank(x) + 6 + k.rnd() * (560 - nearBank(x))]; }), '#7ea44a', 3, 0.7); strokes(k, Array.from({ length: 30 }, () => { const x = k.rnd() * W, y = 330 + k.rnd() * 220, s = 0.8 + k.rnd() * 0.6; return [-50, -20, 8, 36].map((a) => [[x, y], [x + Math.sin(a * Math.PI / 180) * 7 * s, y - Math.cos(a * Math.PI / 180) * 8 * s]]); }).flat(), '#6f9a3a', 1.2); },
        },
      },
    },
    fx: { spring: { kind: 'petal', n: 8, cols: ['#f09ac0', '#fbf6ea', '#f6d034'] }, summer: null, winter: null, fall: null },
  };

  return { outback_creek: creek, outback_coast: coastView() };

  function coastView() {
    const S_HZ = 200;
    const SEA_F = '#86b6cc', SEA = '#5f9fbc', SEA_D = '#4f8cab', SEA_T = '#5ec0c0', SEA_L = '#c4e2e8', FOAM = '#f8fbfa';
    const SAND = '#f0e2c2', SAND_W = '#d8c6a0', SAND_D = '#e2d0aa';
    const CAN = '#6c8668', CAN_D = '#587258', CAN_L = '#86a07a', CAN_FAR = '#9cb0a4';
    const SST = '#d2ae88', SST_D = '#a8845e', SST_L = '#e6caa4', PLAT = '#8a7a6c';
    const DUNE = '#e2d2a8', DUNE_G = '#8e9c60', DUNE_GL = '#b2b880', HEATH = '#a2a06e', HEATH_D = '#6c7e50', TEA = '#7c8c5c', TRACK = '#ecdcb8';
    const WAT = '#7a8e62', WAT_L = '#8a9e70', BANK_L = '#6a7e50', BANK_U = '#98a486', GT = '#8a9c50', GT_D = '#6e7e3c', GT_DEAD = '#a08a5a';
    // the headland's canopy line, from the top left down to the point where it meets the sea
    const HP = [[-10, 148], [30, 144], [60, 148], [90, 158], [115, 172], [135, 190], [150, 204], [162, 212], [174, 218], [178, 222]];
    const headY = (x) => lerpPts(HP, x) + Math.sin(x / 11) * 1.2;
    // the waterline and the foot of the dunes
    const WL = [[-10, 250], [120, 249], [172, 250], [230, 254], [300, 261], [400, 271]];
    const DF = [[-10, 280], [100, 281], [180, 287], [260, 295], [330, 301], [400, 306]];
    const wl = (x) => lerpPts(WL, x), df = (x) => lerpPts(DF, x);
    const HE = (x) => 320 + Math.sin(x / 40) * 4 + Math.sin(x / 13 + 1) * 1.6;
    // the track through the dunes down to the beach
    const TR = [[234, 292], [222, 304], [214, 322], [222, 346], [214, 380], [186, 430], [166, 490], [160, 566]];
    const trW = (y) => 4 + (y - 292) * 0.16;
    const BANKSIA = { x: 312, base: 410 };
    const BK_TIPS = [[270, 312], [286, 296], [306, 288], [328, 292], [348, 304], [292, 322], [336, 322], [260, 332], [316, 306], [358, 326]];
    const GTREE = { x: 66, base: 404, top: 358 };
    const WATTLES = [[112, 330, 20], [150, 318, 14], [386, 322, 18], [24, 316, 14], [254, 320, 12]];
    const lighthouse = (k) => {
      const x = 106, b = 172;
      k.rect(x - 3, b - 18, 6, 18, '#f6f2e8', { jit: 0.2, so: 0.18 });
      k.rect(x - 4.4, b - 21, 8.8, 3, '#f6f2e8', { jit: 0.1, sh: false });
      k.rect(x - 2.6, b - 25.6, 5.2, 4.6, k.lit ? '#ffe9a0' : '#9ab0b8', { jit: 0.1, sh: false, raw: k.lit });
      k.poly([[x - 3.6, b - 25.4], [x, b - 30], [x + 3.6, b - 25.4]], '#c8553d', { jit: 0.1, sh: false });
      k.rect(x + 4, b - 6, 10, 6, '#f2ece0', { jit: 0.2, so: 0.14 }); k.poly([[x + 3, b - 6], [x + 9, b - 10], [x + 15, b - 6]], '#c8553d', { jit: 0.1, sh: false });
      if (k.lit) {
        k.glow(x, b - 23, 26, '#fff2c0', k.tod === 'night' ? 0.8 : 0.55);
        const id = `${k.uid}lb`;
        k.def(`<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff4c8" stop-opacity=".45"/><stop offset="1" stop-color="#fff4c8" stop-opacity="0"/></linearGradient>`);
        k.raw(`<path d="M${x + 2} ${b - 24}L${x + 96} ${b - 34}L${x + 96} ${b - 12}Z" fill="url(#${id})"/>`);
        k.rect(x + 6, b - 4.4, 3, 2.6, '#ffe39a', { raw: true, sh: false, jit: 0 }); k.glow(x + 7.5, b - 3, 8, k.m.glow, 0.5);
      }
    };
    // a banksia branch tip: a whorl of stiff, saw-edged leaves
    const bkLeaves = (k, tips, col, under) => {
      // stiff narrow leaves in whorls at the branch tips (dark above, silvery below), each a tapering stroke
      tips.forEach(([x, y], j) => k.blob(x, y - 1, 12, 8, j % 2 ? mix(col, '#2a3a20', 0.2) : col, { n: 8, lump: 0.3, so: 0.12 }));
      const L = tips.flatMap(([x, y], j) => Array.from({ length: 9 }, (_, i) => { const a = (-200 + i * 38 + (hr(x * 3 + i * 7) - 0.5) * 44) * Math.PI / 180, l = 10 + hr(y + i * 5) * 7; return [[x + Math.cos(a) * 2, y + Math.sin(a) * 2], [x + Math.cos(a) * l * 0.55, y + Math.sin(a) * l * 0.55], [x + Math.cos(a) * l, y + Math.sin(a) * l]]; }));
      strokes(k, L.map((P) => P.map(([x, y]) => [x + 1.2, y + 1.8])), '#1f1820', 3.2, 0.12, true);
      strokes(k, L.filter((_, i) => i % 3), col, 3.2); strokes(k, L.filter((_, i) => !(i % 3)), under, 2.8);
      strokes(k, L.map((P) => P.slice(1)), mix(col, '#1f1820', 0.25), 0.6, 0.6);
    };
    // banksia cones: grey woody cones with open follicles (old) or upright flower candles (fresh)
    const cones = (k, list, col, pip) => { for (const [x, y, l] of list) { k.cut([[x - 3, y, 1], [x - 3.2, y - l * 0.6], [x, y - l * 1.1], [x + 3.2, y - l * 0.6], [x + 3, y, 1]], col, { jit: 0.15, so: 0.16 }); dots(k, [0.25, 0.5, 0.75].flatMap((t) => [[x - 1, y - l * t], [x + 1.2, y - l * t - 1.4]]), pip, 1.1, 0.9); } };
    const CONES = [[284, 304, 9], [326, 300, 8], [300, 326, 8], [352, 316, 8], [266, 330, 7]];
    const CANDLES = [[278, 300, 10], [314, 298, 11], [342, 308, 10], [296, 320, 9], [330, 326, 9], [262, 324, 8], [356, 330, 8]];
    const grassTree = (k, spike, T = GTREE) => {
      const { x, base, top } = T, sc = T.s || 1;
      // the black trunk, a dead brown skirt, then the green mop of fine leaves bursting out of the top
      if (base - top > 10) { k.cut([[x - 7, base, 1], [x - 5, top + 24], [x - 6, top + 10], [x - 4, top + 2], [x + 4.4, top + 2], [x + 6, top + 12], [x + 5, top + 26], [x + 7.4, base, 1]], '#3a3230', { jit: 0.5, so: 0.2 }); strokes(k, [0.2, 0.45, 0.7].map((t) => [[x - 5, top + (base - top) * t], [x + 5, top + (base - top) * t + 1.4]]), '#56483e', 1.2, 0.7); }
      if (base - top > 10) strokes(k, [[[x - 2, base - 6], [x - 1.6, top + 10]], [[x + 2, base - 10], [x + 2.4, top + 14]]], '#5a4c44', 1, 0.7);
      // a dead skirt hanging round the trunk, then a fountain of fine leaves arching up and out and over
      strokes(k, Array.from({ length: 26 }, (_, i) => { const u = i / 25 - 0.5, l = (18 + hr(i * 3) * 8) * sc; return [[x + u * 6 * sc, top + 2], [x + u * 18 * sc, top + l * 0.6], [x + u * 20 * sc, top + l]]; }), GT_DEAD, 1.1);
      const fan = (n, l0, col, w, a0, a1, off) => strokes(k, Array.from({ length: n }, (_, i) => { const a = a0 + (a1 - a0) * (i + off) / n + (hr(i * 7 + off * 10) - 0.5) * 0.1, l = l0 * (0.75 + hr(i * 5 + off * 3) * 0.4), c = Math.cos(a), sn = Math.sin(a), dr = l * 0.5 * Math.abs(c); return [[x, top], [x + c * l * 0.6, top + sn * l * 0.6], [x + c * l, top + sn * l * 0.75 + dr]]; }), col, w);
      fan(30, 34 * sc, GT_D, 1.2, -Math.PI - 0.5, 0.5, 0);
      fan(30, 30 * sc, GT, 1.1, -Math.PI - 0.3, 0.3, 0.5);
      fan(18, 22 * sc, mix(GT, '#e0e6a0', 0.3), 1, -Math.PI + 0.2, -0.2, 0.3);
      if (spike === 'old') { k.line([[x, top - 2], [x + 1, top - 30]], '#5a4a38', 1.8); k.line([[x + 1, top - 28], [x + 1.6, top - 58]], '#4a3a2c', 3.2); }
      else if (spike) {
        k.line([[x, top - 2], [x + 1, top - 30]], '#6a5a40', 2);
        k.cut([[x - 2.4, top - 28, 1], [x - 2.8, top - 60], [x + 1.6, top - 84, 1], [x + 3.6, top - 60], [x + 3, top - 28, 1]], '#c8b47a', { jit: 0.2, so: 0.16 });
        dots(k, Array.from({ length: 30 }, (_, i) => [x + 0.2 + (hr(i) - 0.5) * 5, top - 30 - hr(i + 40) * 52]), '#f6efd2', 1.6);
      }
    };
    const wattle = (k, bloom) => { for (const [x, y, r] of WATTLES) { for (const [dx, dy, q, c] of [[-0.5, -0.3, 0.6, WAT], [0.45, -0.32, 0.62, WAT], [0, -0.5, 0.7, WAT_L]]) k.blob(x + dx * r, y + dy * r, r * q, r * q * 0.62, c, { n: 8, lump: 0.3, so: 0.12, sh: q > 0.65 }); strokes(k, Array.from({ length: Math.round(r) }, (_, i) => { const a = -Math.PI * (0.1 + 0.8 * hr(x + i)), d = r * (0.5 + hr(y + i) * 0.4), px = x + Math.cos(a) * d, py = y - r * 0.3 + Math.sin(a) * d * 0.55; return [[px, py], [px + Math.cos(a) * 3, py + Math.sin(a) * 2]]; }), mix(WAT, '#3a4a2a', 0.3), 1, 0.6); if (bloom) dots(k, Array.from({ length: Math.round(r * 1.6) }, () => [x + k.J(r * 0.9), y - r * 0.4 + k.J(r * 0.45)]), bloom, 2.4); } };
    // the summer beach: tiny umbrellas, towels and swimmers between the flags
    const parasol = (k, x, y, c1, c2) => { k.line([[x, y], [x + 0.6, y - 8]], '#7a6a5a', 0.7); k.cut([[x - 5, y - 6.4, 1], [x - 2.4, y - 9], [x + 0.6, y - 9.6], [x + 3.6, y - 9], [x + 6, y - 6.4, 1]], c1, { jit: 0.1, so: 0.14 }); k.poly([[x - 1.2, y - 6.6], [x - 0.6, y - 9.2], [x + 1.8, y - 9.3], [x + 2.4, y - 6.6]], c2, { sh: false, jit: 0.05 }); };
    const beachDay = (k) => {
      if (k.tod === 'night') return;
      for (const [x, c1, c2] of [[176, '#e2574a', '#f4efe2'], [258, '#f2c14e', '#e2574a'], [272, '#3f8fb0', '#f4efe2'], [312, '#e99ab0', '#f4efe2'], [150, '#5fb08a', '#f4efe2']]) parasol(k, x, df(x) - 6 - (x % 7) * 0.4, c1, c2);
      for (const [x, c] of [[182, '#f2c14e'], [264, '#e2574a'], [318, '#3f6a9a'], [156, '#f4efe2']]) k.rect(x, df(x) - 6 - (x % 7) * 0.4, 6, 2, c, { sh: false, jit: 0.1 });
      // swimmers: heads and shoulders in the shallows between the flags
      dots(k, [[204, wl(204) - 3], [212, wl(212) - 5], [222, wl(222) - 2.6], [228, wl(228) - 6]], '#8a5a44', 2);
      dots(k, [[206, wl(206) - 2], [216, wl(216) - 1]], '#f8fbfa', 2.4, 0.8);
    };
    const flags = (k) => {
      for (const x of [198, 236]) {
        const y = wl(x) + 8;
        k.line([[x, y], [x, y - 15]], '#7a6a5a', 0.8);
        k.poly([[x, y - 15], [x + 6, y - 14.4], [x + 6, y - 12], [x, y - 12.4]], '#d63a2a', { sh: false, jit: 0.05 });
        k.poly([[x, y - 12.4], [x + 6, y - 12], [x + 6, y - 9.6], [x, y - 10]], '#f2c81e', { sh: false, jit: 0.05 });
      }
    };
    // surf: lines of white water parallel to the shore, breaking harder in winter
    const surf = (k, n, o) => {
      for (let j = 0; j < n; j++) {
        const off = 4 + j * 6 + j * j * 1.4;
        const segs = []; for (let x = 150 + j * 6; x < W + 10; x += 18 + (j * 7) % 11) { const l = 10 + hr(x + j) * 14; segs.push(h.along(x, x + l, 4, (xx) => wl(xx) - off + Math.sin(xx / 8) * 0.6)); }
        strokes(k, segs, FOAM, 1.6 - j * 0.3, o * (1 - j * 0.18));
      }
      strokes(k, [h.along(150, W + 8, 6, (x) => wl(x) - 1 + Math.sin(x / 9) * 0.8)], FOAM, 2.2, o);
    };
    return {
      R: { hz: S_HZ, sky: ['#7fbbe2', '#a4d0ea', '#c8e4f0', '#e6f2f0'], skyMix: null, clouds: 2, sunX: 318, sunY: 80, dawnX: 300, duskX: 120 },
      scene(k, R) {
        const hz = R.hz;
        // the sea, deeper blue out to the horizon, a soft haze on the line
        k.torn((x) => hz + Math.sin(x / 90) * 0.4, SEA_F, { jag: 0.3, rimW: 0.8, so: 0.04 });
        k.torn((x) => hz + 12 + Math.sin(x / 70 + 1) * 1, SEA, { jag: 0.5, rimW: 0.8, so: 0.04, rim: false });
        k.torn((x) => hz + 30 + Math.sin(x / 60 + 2) * 1.4, SEA_D, { jag: 0.6, rimW: 0.8, so: 0.04, rim: false, o: 0.5 });
        // a far headland down the coast, pale with distance
        k.cut([[352, hz + 2, 1], [362, hz - 4], [380, hz - 7], [W + 10, hz - 8, 1], [W + 10, hz + 2, 1]], CAN_FAR, { jit: 0.3, so: 0.04 });
        part(k, 'swell', () => {
          const L = [];
          for (let i = 0; i < 30; i++) { const y = hz + 6 + Math.pow(k.rnd(), 1.2) * 38, l = 6 + (y - hz) * 0.3 * (0.6 + k.rnd() * 0.6), x = 140 + k.rnd() * 260; L.push([[x, y], [x + l * 0.5, y - 0.6], [x + l, y]]); }
          strokes(k, L, SEA_L, 1, 0.55);
        });
        // the moon's path laid across the water at night
        if (k.tod === 'night') { k.glow(306, 228, 40, '#dfe6ff', 0.28); strokes(k, [[292, 208, 8], [304, 214, 12], [298, 222, 16], [312, 230, 14], [300, 238, 20], [316, 244, 12]].map(([x, y, l]) => [[x - l / 2, y], [x + l / 2, y]]), '#f4eed0', 1.2, 0.6, true); }
        at(k, 'sea');
        const hzId = `${k.uid}chz`, hc = k.T(R.sky[3]);
        k.def(`<linearGradient id="${hzId}" x1="0" y1="${hz - 8}" x2="0" y2="${hz + 12}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${hc}" stop-opacity="0"/><stop offset=".45" stop-color="${hc}" stop-opacity=".55"/><stop offset="1" stop-color="${hc}" stop-opacity="0"/></linearGradient>`);
        k.raw(`<rect x="-8" y="${hz - 8}" width="${W + 16}" height="20" fill="url(#${hzId})"/>`);
        // the shallows going turquoise over the sand
        k.cut([[150, wl(150) + 2, 1], ...h.along(150, W + 10, 12, (x) => wl(x) - 16 - (x - 150) * 0.03), [W + 10, wl(W + 10) + 2, 1]], SEA_T, { sh: false, jit: 0.4, o: 0.7 });
        // the headland: eucalypt forest over the top, sandstone cliffs on its seaward end, a rock platform at its foot
        const hp = h.along(-10, 176, 4, headY);
        k.poly([...hp, [178, 246], [-10, 262]], CAN_D, { jit: 0.2, so: 0.1 });
        // the forest canopy: rounded crowns in rows, lit on top, shading down the slope; emergent crowns on the skyline
        const cr = [];
        for (let y = 152, row = 0; y < 262; y += 11, row++) for (let x = -10 + (row % 2) * 8; x < 172; x += 15) { const jx = x + (hr(x * 3 + y) - 0.5) * 6, jy = y + (hr(x + y * 7) - 0.5) * 4; if (jy > headY(jx) + 5 && (jx < 118 || jy < Math.max(headY(jx) + 12, 216))) cr.push([jx, jy, 7.4 + hr(x + y) * 3.4, row]); }
        const crCol = (i, row) => (i % 3 === 0 ? CAN : row < 3 && i % 3 === 1 ? CAN_L : mix(CAN, CAN_D, 0.5 + (i % 2) * 0.3));
        cr.forEach(([x, y, r, row], i) => { if (i % 2 === 0 || row < 2) k.blob(x, y, r * 1.1, r * 0.75, crCol(i, row), { n: 7, lump: 0.22, sh: false }); });
        for (const c of [CAN, mix(CAN, CAN_D, 0.5), mix(CAN, CAN_D, 0.8)]) dots(k, cr.filter(([, , , row], i) => i % 2 && row >= 2 && crCol(i, row) === c).map(([x, y]) => [x, y]), c, 13);
        dots(k, cr.filter((_, i) => i % 2 === 0).map(([x, y, r]) => [x + r * 0.5, y + r * 0.4]), CAN_D, 4.4, 0.6);
        h.along(-8, 166, 10, headY).forEach(([x, y], i) => k.blob(x + (hr(i) - 0.5) * 4, y + 4, 8 + hr(i * 3) * 3, 5.6 + hr(i * 5) * 2, i % 2 ? CAN_L : CAN, { n: 8, lump: 0.22, so: 0.08 }));
        dots(k, cr.filter((_, i) => i % 2).map(([x, y, r]) => [x - r * 0.3, y - r * 0.4]), mix(CAN_L, '#e0e6c0', 0.3), 2.2, 0.6);
        // the cliffs: honey sandstone in level beds, darker overhangs, a skirt of fallen blocks
        const cl = h.along(116, 176, 4, (x) => Math.max(headY(x) + 6, 216 + (x - 116) * 0.06));
        k.poly([...cl, [179, 247], [110, 247]], SST, { jit: 0.4, so: 0.12 });
        strokes(k, [0, 1, 2].map((j) => h.along(116, 176, 5, (x) => 226 + j * 7 + Math.sin(x / 7 + j) * 0.7).filter(([x, y]) => y > Math.max(headY(x) + 8, 219))), SST_D, 1.1, 0.55);
        k.poly([[166, 221], [176, 220], [179, 246], [168, 246]], SST_D, { sh: false, jit: 0.3, o: 0.4 });
        k.poly([[118, 236], [150, 238], [166, 240], [176, 242], [178, 247], [112, 247]], SST_D, { sh: false, jit: 0.3, o: 0.3 });
        dots(k, scatter(k, 12, 118, 170, 222, 240), SST_L, 2.4, 0.7);
        h.along(112, 172, 8, (x) => Math.max(headY(x) + 6, 217 + (x - 116) * 0.06)).forEach(([x, y], i) => k.blob(x, y, 5, 3, i % 2 ? CAN : CAN_D, { n: 7, lump: 0.2, sh: false }));
        part(k, 'lighthouse', () => lighthouse(k));
        // the rock platform: a dark flat shelf with rock pools, the swell washing white over its edge
        k.cut([[90, 251, 1], [104, 245], [140, 245], [176, 245], [194, 247], [206, 251, 1]], PLAT, { jit: 0.4, so: 0.12 });
        k.line([[104, 245], [196, 248]], '#a8988a', 1, { o: 0.7 });
        for (const [x, y, rx] of [[136, 247, 7], [162, 246, 5], [116, 248, 4]]) k.blob(x, y, rx, 1.3, SEA_L, { n: 7, sh: false, o: 0.85 });
        part(k, 'platformWash', () => { strokes(k, [h.along(172, 204, 4, (x) => 246 + (x - 172) * 0.1 + Math.sin(x / 3) * 0.8)], FOAM, 2.2, 0.85); dots(k, Array.from({ length: 12 }, () => [176 + k.rnd() * 28, 239 + k.rnd() * 7]), FOAM, 1.6, 0.8); });
        at(k, 'headland');
        // the beach: a long pale curve of sand, wet and darker at the water's edge
        k.torn((x) => wl(x), SAND, { jag: 0.5, rimW: 1.2, so: 0.06 });
        k.cut([[-10, wl(-10) + 0.6, 1], ...h.along(-10, W + 10, 10, (x) => wl(x) + 0.6), [W + 10, wl(W + 10) + 6, 1], ...h.along(-10, W + 10, 10, (x) => wl(x) + 5 + (x - 150) * 0.012).reverse()], SAND_W, { sh: false, jit: 0.3, o: 0.7 });
        part(k, 'surf', () => surf(k, 3, 0.85));
        at(k, 'surf');
        dots(k, scatter(k, 30, 0, W, 250, 300).filter(([[x, y]]) => y > wl(x) + 6 && y < df(x) - 2), SAND_D, 1.8, 0.8);
        part(k, 'flags', () => flags(k));
        at(k, 'beach');
        // the foredune: pale sand held by spinifex grass and pigface, runners spilling down onto the beach
        k.torn(df, DUNE, { jag: 1.2, so: 0.08 });
        const tufts = (n, y0, y1, s0) => Array.from({ length: n }, () => { const x = k.rnd() * W, y = df(x) + y0 + k.rnd() * (y1 - y0), s = s0 * (0.7 + k.rnd() * 0.6); return [-40, -14, 10, 34].map((a) => [[x, y], [x + Math.sin(a * Math.PI / 180) * 7 * s, y - Math.cos(a * Math.PI / 180) * 7 * s]]); }).flat();
        strokes(k, tufts(40, 2, 30, 0.8), DUNE_G, 1.2, 0.9);
        strokes(k, tufts(30, 4, 30, 0.7), DUNE_GL, 1, 0.9);
        strokes(k, Array.from({ length: 10 }, () => { const x = k.rnd() * W, y = df(x) - 1; return [[x, y], [x + 8, y + 3], [x + 16, y + 4]]; }), DUNE_G, 0.9, 0.7);
        dots(k, Array.from({ length: 18 }, () => { const x = k.rnd() * W; return [x, df(x) + 4 + k.rnd() * 20]; }), '#7a8a52', 3.2, 0.75);
        // the hind dune heath: low scrub with sand showing through, the track running down through it to the beach
        k.torn(HE, HEATH, { jag: 1.4 });
        for (const [x, y, rx, c, o] of [[60, 470, 70, HEATH_D, 0.3], [300, 500, 80, HEATH_D, 0.3], [340, 372, 50, DUNE, 0.55], [26, 350, 40, DUNE, 0.5], [250, 450, 50, DUNE, 0.45], [110, 500, 60, DUNE, 0.4], [320, 430, 40, TEA, 0.4]]) k.blob(x, y, rx, rx * 0.2, c, { n: 10, lump: 0.25, sh: false, o });
        const trL = TR.map(([x, y]) => [x - trW(y), y]), trR = TR.map(([x, y]) => [x + trW(y), y]).reverse();
        trL[0][2] = 1;
        k.cut([...trL, ...trR], TRACK, { sh: false, jit: 0.6 });
        strokes(k, Array.from({ length: 16 }, () => { const t = k.rnd(), i = Math.min(TR.length - 2, Math.floor(t * (TR.length - 1))), u = t * (TR.length - 1) - i, x = TR[i][0] + (TR[i + 1][0] - TR[i][0]) * u, y = TR[i][1] + (TR[i + 1][1] - TR[i][1]) * u; return [[x + k.J(trW(y) * 0.7) - 2, y], [x + k.J(trW(y) * 0.7) + 2, y + 0.6]]; }), SAND_W, 1.2, 0.7);
        // a rope-and-post edge along the track where it climbs the dune
        const posts = [[220, 306], [212, 326], [218, 350], [210, 380]].map(([x, y]) => [x - trW(y) - 3, y]);
        strokes(k, posts.map(([x, y]) => [[x, y], [x, y - 6]]), '#8a7458', 1.6);
        strokes(k, [posts.map(([x, y]) => [x, y - 4.4])], '#b8a07a', 0.8, 0.9);
        // heath shrubs, sedges and litter over the near ground
        strokes(k, Array.from({ length: 60 }, () => { const x = k.rnd() * W, y = HE(x) + 4 + k.rnd() * (560 - HE(x)); return [[x, y], [x + k.J(2.4), y - 5 - k.rnd() * 5]]; }), HEATH_D, 1.1, 0.75);
        for (const [x, y, rx] of [[20, 346, 14], [100, 362, 10], [256, 352, 11], [372, 390, 14], [128, 436, 18], [30, 480, 20], [276, 476, 22], [360, 534, 22], [84, 546, 20], [236, 342, 8], [152, 338, 9]]) { for (const [dx, q] of [[-0.4, 0.62], [0.2, 0.82]]) k.blob(x + dx * rx, y - rx * 0.36 * q, rx * q, rx * 0.42 * q, (x | 0) % 2 ? HEATH_D : TEA, { n: 8, lump: 0.3, so: 0.1, sh: q > 0.7 }); dots(k, Array.from({ length: 6 }, () => [x + k.J(rx * 0.7), y - rx * 0.6 + k.J(rx * 0.3)]), mix(HEATH, '#d8dcb0', 0.25), 2.4, 0.8); }
        litterBits(k, 40, 0, W, 330, 560, ['#a08a64', '#8a7a5a']);
        // low heath: tufts of sedge and small cushion shrubs, sand blown into hollows between them
        strokes(k, Array.from({ length: 26 }, () => { const x = k.rnd() * W, y = 330 + k.rnd() * 230, s = 0.8 + (y - 330) / 160; return [-30, -10, 10, 30].map((a) => [[x, y], [x + Math.sin(a * Math.PI / 180) * 6 * s, y - Math.cos(a * Math.PI / 180) * 7 * s]]); }).flat(), '#7c8a52', 1.1, 0.8);
        for (let i = 0; i < 12; i++) { const x = 8 + hr(i * 11) * 374, y = 336 + hr(i * 13) * 210, r = 3 + (y - 330) / 40; k.blob(x, y - r * 0.4, r * 1.2, r * 0.6, i % 3 ? '#8a9a62' : '#94946a', { n: 7, lump: 0.3, so: 0.1 }); }
        strokes(k, Array.from({ length: 18 }, () => { const x = k.rnd() * W, y = 340 + k.rnd() * 210, l = 8 + k.rnd() * 12; return [[x - l, y], [x - l * 0.3, y - 1.2], [x + l * 0.4, y], [x + l, y - 0.8]]; }), '#c8b88e', 1.2, 0.6);
        at(k, 'heath');
        part(k, 'wattle', () => wattle(k, null));
        at(k, 'wattle');
        // an old banksia by the porch: a gnarled grey trunk, stiff saw-edged leaves, cones
        const { x: bx, base: bb } = BANKSIA;
        k.cut([[bx - 7, bb, 1], [bx - 6, bb - 40], [bx - 14, bb - 66], [bx - 30, bb - 82, 1], [bx - 24, bb - 84], [bx - 8, bb - 70], [bx + 2, bb - 84], [bx + 18, bb - 100, 1], [bx + 22, bb - 96], [bx + 8, bb - 70], [bx + 6, bb - 40], [bx + 8, bb, 1]], '#7e7468', { jit: 0.4, so: 0.2 });
        strokes(k, [[[bx - 2, bb - 6], [bx - 1, bb - 46]], [[bx + 2, bb - 20], [bx + 3, bb - 60]], [[bx - 10, bb - 64], [bx - 20, bb - 76]]], '#5e564c', 1, 0.7);
        for (const [tx, ty] of BK_TIPS) k.line([[bx + (tx - bx) * 0.3, bb - 80], [tx, ty]], '#7e7468', 1.6, { smooth: true });
        part(k, 'banksia', () => { bkLeaves(k, BK_TIPS, BANK_L, BANK_U); cones(k, CONES, '#8a8070', '#5a5048'); });
        at(k, 'banksia');
        part(k, 'gtree', () => grassTree(k, 'old'));
        grassTree(k, null, { x: 150, base: 346, top: 338, s: 0.62 });
        at(k, 'near');
      },
      seasons: {
        // winter (June-August): the humpbacks heading north, spouting out past the point; a grey-green sea and a
        // bigger swell, the beach empty, cool clear light
        winter: {
          map: { [SEA_F]: '#8aa8b0', [SEA]: '#6a8e98', [SEA_D]: '#587e88', [SEA_T]: '#7aa6a2', [SEA_L]: '#d0dede', [SAND]: '#e8dcc4', [SAND_W]: '#cec0a2', [DUNE]: '#ddd2b6', [DUNE_G]: '#86926a', [HEATH]: '#94947a', [TEA]: '#70806a', [CAN]: '#647c64', [CAN_L]: '#7c947a' },
          hide: ['flags', 'surf'],
          at: {
            sea(k, hz) {
              if (k.tod === 'night') return;
              // two spouts, a breaching whale throwing up white water, and a tail going down
              for (const [x, y, s] of [[192, hz + 10, 1], [222, hz + 7, 0.7]]) { strokes(k, [-0.5, 0, 0.5].map((d) => [[x, y], [x + d * 2 * s, y - 6 * s], [x + d * 4 * s, y - 9 * s]]), '#f4f8f8', 1 * s, 0.7); k.blob(x, y - 10 * s, 4.4 * s, 2.6 * s, '#f4f8f8', { n: 8, sh: false, o: 0.55 }); k.blob(x + 1, y - 11 * s, 2.6 * s, 1.6 * s, '#ffffff', { n: 7, sh: false, o: 0.6 }); k.cut([[x - 4 * s, y + 1, 1], [x - 1, y - 1.4 * s], [x + 4 * s, y + 1, 1]], '#3a4a50', { sh: false, jit: 0.1 }); }
              const bx = 168, by = hz + 22;
              k.cut([[bx - 3, by + 1, 1], [bx - 4, by - 6], [bx - 1, by - 13], [bx + 2.4, by - 15], [bx + 3, by - 9], [bx + 2, by + 1, 1]], '#34444c', { jit: 0.1, so: 0.1 });
              k.line([[bx - 3.4, by - 7], [bx - 6.4, by - 4]], '#34444c', 1.6); k.line([[bx - 2.6, by - 5], [bx - 1.4, by - 2.8]], '#e8eef0', 1, { o: 0.8 });
              for (let i = 0; i < 10; i++) k.blob(bx + k.J(7), by + 0.4 - k.rnd() * 3, 1.4 + k.rnd(), 1 + k.rnd() * 0.6, '#f4f8f8', { n: 6, sh: false, o: 0.85 });
              // a humpback's back and dorsal fin rolling at the surface
              k.cut([[236, hz + 17, 1], [242, hz + 14.4], [248, hz + 13.6], [250, hz + 12], [252, hz + 14.6], [258, hz + 17, 1]], '#34444c', { jit: 0.1, so: 0.1 });
              k.line([[234, hz + 18], [260, hz + 18]], '#f4f8f8', 0.8, { o: 0.7 });
            },
            surf(k) { surf(k, 4, 0.95); strokes(k, [h.along(150, W + 8, 5, (x) => wl(x) - 3 + Math.sin(x / 6) * 0.8)], FOAM, 3.4, 0.75); },
            near(k, hz) { if (k.tod === 'dawn') dots(k, scatter(k, 30, 0, W, 320, 440), '#eef3fa', 1.1, 0.7); },
          },
        },
        // spring (September-November): coastal wattle a mass of gold, the heath in flower (pink, white, purple),
        // the grass tree sending up its flower spike, fresh banksia candles opening
        spring: {
          map: { [DUNE_G]: '#86a058', [HEATH]: '#9aa468', [TEA]: '#7a9458', [WAT]: '#86986a' },
          hide: ['gtree'],
          at: {
            heath(k) { const P = []; for (let i = 0; i < 90; i++) { const x = k.rnd() * W; P.push([x, HE(x) + 4 + k.rnd() * (560 - HE(x))]); } [['#e88ab4', 0], ['#fbf6ea', 1], ['#9a7ac8', 2], ['#f6d034', 3]].forEach(([c, j]) => dots(k, P.filter((_, i) => i % 4 === j), c, 2.4 + (j === 1 ? 0.4 : 0))); },
            wattle(k) { dots(k, WATTLES.flatMap(([x, y, r]) => Array.from({ length: Math.round(r * 1.6) }, () => [x + k.J(r * 0.9), y - r * 0.4 + k.J(r * 0.45)])), '#f2c81e', 2.6); dots(k, WATTLES.flatMap(([x, y, r]) => Array.from({ length: Math.round(r) }, () => [x + k.J(r * 0.8), y - r * 0.5 + k.J(r * 0.4)])), '#f8e070', 1.8); },
            banksia(k) { cones(k, CANDLES.slice(0, 4), '#e4d48a', '#f6eebc'); },
            near(k) { grassTree(k, true); },
          },
        },
        // summer (December-February): bright turquoise water, umbrellas on the sand, swimmers between the flags, a
        // strong sun haze over the sea
        summer: {
          map: { [SEA_T]: '#4ecdc4', [SEA]: '#4c9cc0' },
          at: {
            back(k, hz) { if (k.tod === 'day') k.torn((x) => hz - 30 + Math.sin(x / 50) * 3, '#fff8e8', { o: 0.3, rim: false, jag: 1.4, bottom: hz + 4 }); },
            beach(k) { beachDay(k); },
          },
        },
        // autumn (March-May): a calm, glassy sea with the sky mirrored in it, the swell down to a lazy line of foam,
        // softer gold light, banksias in flower among last year's grey cones
        fall: {
          sky: ['#f2d4a0', 0.3], skyTop: false, stain: ['#f0c88a', 0.06],
          map: { [SEA_F]: '#a4c4d0', [SEA]: '#7eb0c4', [SEA_D]: '#6aa0b8', [SEA_T]: '#82c4c0', [DUNE]: '#e6d4a8', [HEATH]: '#ae9c64', [HEATH_D]: '#7a7a4c', [TEA]: '#88865a', [DUNE_G]: '#a89c5a', [DUNE_GL]: '#c8b878' },
          hide: ['swell', 'surf', 'platformWash'],
          at: {
            sea(k, hz) {
              // long glassy bands of reflected sky, smooth and unbroken
              strokes(k, [[hz + 8, 150, W + 8], [hz + 16, 180, 330], [hz + 26, 160, 380], [hz + 38, 200, W + 8]].map(([y, x0, x1]) => [[x0, y], [x1, y + 0.6]]), k.tod === 'night' ? '#b0bcdc' : '#e4f2f4', 1.4, 0.6, k.tod === 'night');
              if (k.tod === 'dusk') strokes(k, [[110, hz + 6], [100, hz + 14], [116, hz + 22]].map(([x, y]) => [[x + 60, y], [x + 120, y]]), '#ffc890', 1.6, 0.7);
            },
            surf(k) { strokes(k, [h.along(150, W + 8, 6, (x) => wl(x) - 1 + Math.sin(x / 9) * 0.6)], FOAM, 1.6, 0.8); strokes(k, [h.along(170, W + 8, 8, (x) => wl(x) - 6)], FOAM, 0.9, 0.45); },
            banksia(k) { cones(k, CANDLES, '#e8c860', '#f6e4a0'); },
            // the autumn salmon run: a fisherman out on the rock platform, another on the beach with a rod in a holder
            beach(k) {
              if (k.tod === 'night') return;
              for (const [x, y, s] of [[148, 244, 0.9], [292, 262, 1]]) { k.line([[x - 0.6 * s, y], [x - 0.6 * s, y - 2.8 * s]], '#3f4a5a', 1 * s); k.line([[x + 0.6 * s, y], [x + 0.6 * s, y - 2.8 * s]], '#3f4a5a', 1 * s); k.line([[x, y - 2.8 * s], [x, y - 6 * s]], '#c8553d', 2.6 * s); k.dot(x, y - 7.4 * s, 1.1 * s, '#e2b494'); k.line([[x + 1, y - 5 * s], [x + 9 * s, y - 15 * s]], '#4a4038', 0.6); k.line([[x + 9 * s, y - 15 * s], [x + 16 * s, y - 2 * s]], '#f4efe2', 0.4, { o: 0.6 }); }
              k.line([[310, 264], [316, 250]], '#4a4038', 0.6); k.rect(306, 262, 5, 3, '#e8e4dc', { sh: false, jit: 0.1 });
            },
          },
        },
      },
      fx: { spring: { kind: 'petal', n: 10, cols: ['#f2c81e', '#f6dc5a', '#f8e070'] }, summer: null, winter: null, fall: null },
    };
  }
}
