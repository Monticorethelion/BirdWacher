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
    for (const [x, y, s] of list) k.blob(x, y - 3.4 * s, 11 * s, 4.6 * s, col, { n: 7, lump: 0.16, so: 0.12, sh: s > 0.9 });
    const spikes = (cl, n, off) => strokes(k, list.flatMap(([x, y, s], j) => Array.from({ length: n }, (_, i) => { const a = -Math.PI * (0.06 + 0.88 * ((i + off) / n)) + (hr(j * 31 + i) - 0.5) * 0.2, l = (7 + hr(j * 17 + i) * 6) * s, bx = x + Math.cos(a) * 6 * s, by = y - 2.4 * s + Math.sin(a) * 2.4 * s; return [[bx, by], [bx + Math.cos(a) * l, by + Math.sin(a) * l * 0.8]]; })), cl, 0.9);
    spikes(dark, 7, 0.2); spikes(light, 6, 0.7);
    strokes(k, list.map(([x, y, s]) => [[x - 9 * s, y - 0.4], [x + 9 * s, y - 0.4]]), '#8a5a38', 1.6 * Math.max(0.6, list[0]?.[2] || 1), 0.35);
  };
  // frost on the hummocks (winter dawn and night): silver spike tips and a white cap
  const frost = (k, list) => {
    const nt = k.tod === 'night', c = nt ? '#e4e8f8' : '#f6f8fc';
    strokes(k, list.map(([x, y, s]) => h.along(x - 9 * s, x + 9 * s, 4, (xx) => y - 3.4 * s - 4.4 * s * Math.sqrt(Math.max(0, 1 - ((xx - x) / (10 * s)) ** 2)))), c, 1.6, nt ? 0.6 : 0.75, nt);
    dots(k, list.flatMap(([x, y, s], j) => [0, 1, 2, 3].map((i) => [x + (hr(j * 9 + i) - 0.5) * 18 * s, y - 6 * s - hr(j * 5 + i) * 6 * s])), c, 1.6, 0.8, nt);
  };
  // moonlight catching the tops of the hummocks (every night)
  const moonRims = (k, list) => strokes(k, list.map(([x, y, s]) => h.along(x - 8 * s, x + 6 * s, 4, (xx) => y - 3.6 * s - 4.4 * s * Math.sqrt(Math.max(0, 1 - ((xx - x) / (10 * s)) ** 2)))), '#c4c4dc', 1.4, 0.55, true);
  // mulga: an upright vase of thin dark stems, grey-green needle foliage in tufts at the top
  const MULGA = '#86906e', MULGA_L = '#9ea684';
  const mulga = (k, x, y, s, v = 0) => {
    const n = 4 + Math.floor(hr(v) * 2), stems = [];
    for (let i = 0; i < n; i++) { const u = i / (n - 1) - 0.5; stems.push([[x + u * 3 * s, y], [x + u * 10 * s, y - 14 * s], [x + u * 22 * s + (hr(v + i) - 0.5) * 4 * s, y - (28 + hr(v * 3 + i) * 6) * s]]); }
    strokes(k, stems, '#4e4038', 1.2 * s);
    stems.forEach((P, i) => { const [tx, ty] = P[2]; k.blob(tx, ty - 2 * s, (7 + hr(v * 5 + i) * 3) * s, (5 + hr(v * 7 + i) * 2) * s, i % 2 ? MULGA_L : MULGA, { n: 6, lump: 0.22, so: 0.1, sh: i === 1 }); });
    strokes(k, stems.map((P) => { const [tx, ty] = P[2]; return [[tx - 2 * s, ty - 3 * s]]; }), mix(MULGA_L, '#e8ecd0', 0.3), 1.6 * s, 0.7);
  };
  // gum leaves, bark strips and twigs littering red sand
  const litterBits = (k, n, x0, x1, y0, y1, cols) => cols.forEach((c, j) => strokes(k, Array.from({ length: Math.round(n / cols.length) }, () => { const x = x0 + k.rnd() * (x1 - x0), y = y0 + k.rnd() * (y1 - y0), a = k.rnd() * Math.PI, l = 2 + k.rnd() * 3; return [[x - Math.cos(a) * l, y - Math.sin(a) * l * 0.5], [x + Math.cos(a) * l, y + Math.sin(a) * l * 0.5]]; }), c, 1.4 + j * 0.3, 0.8));
  // a drift of everlastings: one colour to a patch, as they really come up, thick in the middle and thinning out, on a
  // faint wash of their colour over the sand
  const daisyDrift = (k, cx, cy, rx, ry, n, col, r, wash = 0.16) => {
    k.blob(cx, cy, rx * 0.95, ry * 0.9, col, { lump: 0.3, n: 12, sh: false, o: wash });
    k.blob(cx + k.J(rx * 0.1), cy, rx * 0.55, ry * 0.5, col, { lump: 0.3, n: 10, sh: false, o: wash });
    const P = [], Q = [];
    for (let i = 0; i < n; i++) { const a = k.rnd() * 6.28, d = Math.pow(k.rnd(), 0.7); (i % 3 ? P : Q).push([cx + Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry]); }
    dots(k, P, col, Math.max(1.6, r * 1.6)); dots(k, Q, mix(col, '#ffffff', 0.25), Math.max(2, r * 2.1));
    if (r > 2) dots(k, Q.filter((_, i) => i % 2 === 0), '#c8901e', 1.4);
  };
  // a single paper daisy seen close: a ring of papery petals round a gold eye
  const paperDaisy = (k, x, y, r, col) => {
    strokes(k, [[[x, y + r * 0.4], [x + 0.6, y + r * 3.2]]], '#7a8a5a', 0.9);
    strokes(k, Array.from({ length: 9 }, (_, i) => { const a = i / 9 * 6.28 + 0.2; return [[x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.25], [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7]]; }), col, Math.max(1.4, r * 0.42));
    k.dot(x, y, r * 0.38, '#d89a1e');
  };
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
  const rng = (x) => C_HZ - 8 - 50 * g(x, 112, 74) - 18 * g(x, 30, 34) - 9 * g(x, 330, 60) - 8 * g(x, 384, 20)
    + 26 * g(x, 236, 16) - Math.abs(((x / 15) % 2) - 1) * 4 * (1 - g(x, 236, 30)) + Math.sin(x / 7) * 0.8;
  const farR = (x) => C_HZ - 22 - 40 * g(x, 170, 70) - 22 * g(x, 300, 60) + Math.sin(x / 11) * 1.4;
  // the creek's centre line and half-width: out of the gap, sweeping left to a bend under the big gum, then away across
  // the foreground under the right edge (across-width squashed where it runs sideways)
  const CK = [[236, 242, 1.6], [218, 248, 3.4], [186, 256, 6.4], [146, 266, 11], [110, 277, 18], [96, 292, 25], [136, 307, 24], [216, 316, 25], [300, 324, 34], [410, 332, 29]];
  const SQ = 0.55;
  const ckN = CK.map((p, i) => { const a = CK[Math.max(0, i - 1)], b = CK[Math.min(CK.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); return [-dy / L, dx / L]; });
  const ribbon = (k, f, col, o, sh = 0, raw = false) => {
    const side = (s) => CK.map(([x, y, w], i) => { const [nx, ny] = ckN[i], d = w * (sh + s * f); return [x + nx * d, y + ny * d * SQ]; });
    const a = side(1), b = side(-1).reverse();
    a[0][2] = 1; b[b.length - 1][2] = 1;
    k.cut([...a, ...b], col, { sh: false, jit: 0.3, o, raw });
  };
  const ckPt = (t) => { const u = t * (CK.length - 1), i = Math.min(CK.length - 2, Math.floor(u)), v = u - i, [x0, y0, w0] = CK[i], [x1, y1, w1] = CK[i + 1]; return [x0 + (x1 - x0) * v, y0 + (y1 - y0) * v, w0 + (w1 - w0) * v, Math.atan2(y1 - y0, x1 - x0)]; };
  const ckEdge = (t, f, sd) => { const [x, y, w, a] = ckPt(t); return [x - Math.sin(a) * w * f * sd, y + Math.cos(a) * w * f * sd * SQ, w]; };
  // a meandering band inside the bed (offset and half-width as fractions of the bed's half-width)
  const channel = (k, col, hw, o, ph = 0, raw = false) => {
    const L = [], Rr = [];
    for (let i = 0; i <= 24; i++) { const t = 0.04 + 0.96 * i / 24, c = Math.sin(t * 13 + ph) * 0.42 - 0.1, q = hw * (0.7 + 0.5 * Math.sin(t * 23 + ph * 2) ** 2); L.push(ckEdge(t, c + q, 1)); Rr.push(ckEdge(t, c - q, 1)); }
    k.cut([...L, ...Rr.reverse()].map(([x, y]) => [x, y]), col, { sh: false, jit: 0.4, o, raw });
  };
  const BANK = '#a85a3a', BANK_D = '#8a4632', BED_M = '#d2b088', ROOT = '#d4cab6';
  // the cut banks: a steep face of red earth where floods have bitten into the far side of the bed and the outside of
  // the bend, gum roots hanging out of it and flood wrack caught along its foot
  const bankFace = (k, sd, t0, t1) => {
    const bot = [], top = [];
    for (let i = 0; i <= 16; i++) { const t = t0 + (t1 - t0) * i / 16, [x, y, w] = ckEdge(t, 1.0, sd), fh = (2.4 + w * 0.26) * Math.min(1, i / 3 + 0.15, (16 - i) / 5 + 0.05), [tx, ty] = ckEdge(t, 1.0 + fh / w, sd); bot.push([x, y]); top.push([tx + (hr(i + t0 * 50) - 0.5) * 1.6, ty - fh * 0.5 + (hr(i * 3 + t0 * 40) - 0.5) * 1.8]); }
    k.cut([...top, ...bot.reverse()], BANK, { sh: false, jit: 0.3 });
    const bt = bot.reverse();
    // darker gullies running down the face, a pale lip of grass roots along its top
    strokes(k, top.filter((_, i) => i % 2).map(([x, y], i) => { const [bx, by] = bt[i * 2 + 1]; return [[x, y + 1], [bx + 0.6, by - 0.6]]; }), BANK_D, 1.6, 0.6);
    strokes(k, [top], mix(PLAIN, '#f0c8a0', 0.4), 1.2, 0.8);
  };
  // the near edge of the bed (the bank in front of it) as a y for every x
  const NEAR = [[-10, 303], [60, 302], [88, 306], [118, 318], [160, 326], [216, 334], [300, 343], [400, 351]];
  const nearBank = (x) => lerpPts(NEAR, x) + Math.sin(x / 17) * 1.4;
  // the waterhole in the bend, under the big gum
  const PL = { x: 108, y: 294, rx: 44, ry: 10 };
  const pool = (k, lvl, col = POOL) => {
    const { x, y, rx, ry } = PL;
    const qx = rx * (0.45 + lvl * 0.55), qy = ry * (0.45 + lvl * 0.55);
    // a ring of wet dark sand, the water, a cut bank shading its far side
    k.blob(x - 2, y + 0.8, qx + 6, qy + 3, BED_W, { n: 12, lump: 0.08, sh: false });
    k.blob(x, y, qx, qy, col, { n: 12, lump: 0.06, sh: false });
    k.blob(x - qx * 0.1, y - qy * 0.55, qx * 0.8, qy * 0.32, POOL_D, { n: 10, lump: 0.1, sh: false, o: 0.5 });
    // the gum mirrored in it, and the sky
    strokes(k, [[x - qx * 0.6, y - 2], [x - qx * 0.3, y - 1], [x + qx * 0.1, y + 1]].map(([px, py], i) => [[px, py - 1], [px + 0.6, py + 3 + i * 1.4]]), '#e4e0d6', 3.4, 0.4);
    k.line([[x - qx * 0.5, y + qy * 0.05], [x + qx * 0.3, y - qy * 0.05]], POOL_L, 1.3, { o: 0.85 });
    k.line([[x - qx * 0.2, y + qy * 0.45], [x + qx * 0.55, y + qy * 0.4]], POOL_L, 0.9, { o: 0.6 });
    if (k.tod === 'night') { k.blob(x, y + qy * 0.1, qx * 0.85, qy * 0.6, '#a4b0d8', { n: 10, sh: false, o: 0.6, raw: true }); k.line([[x - 14, y], [x + 16, y - 0.4]], '#f6f2d8', 1.6, { raw: true, o: 0.9 }); k.line([[x - 6, y + qy * 0.4], [x + 10, y + qy * 0.36]], '#f6f2d8', 1, { raw: true, o: 0.6 }); }
    else if (k.tod === 'dusk') k.line([[x - 12, y - 0.6], [x + 14, y - 1]], '#ffc890', 1.4, { o: 0.8 });
  };
  // a river red gum: a huge pale trunk mottled grey and tan, thick twisting limbs, drooping grey-green crown clumps
  // with leaves hanging in curtains under them. T: { x, base, s, limbs: [[x1,y1, x2,y2, w]], crown: [[x, y, r]] }
  const BIG = {
    x: 44, base: 322, s: 1,
    trunk: [[16, 324, 1], [22, 300], [30, 274], [26, 250], [20, 232], [30, 228], [44, 244], [54, 236], [64, 222], [76, 224], [66, 244], [62, 272], [66, 300], [76, 324, 1]],
    limbs: [[[60, 230], [92, 204], [128, 192], [160, 184], 9], [[66, 226], [84, 196], [92, 172], 6], [[26, 236], [12, 208], [-6, 192], 7], [[100, 200], [118, 214], [138, 214], 3.4], [[128, 192], [146, 170], 3], [[40, 238], [40, 206], [52, 180], 4.4]],
    crown: [[152, 190, 15], [172, 200, 11], [128, 184, 14], [104, 190, 13], [86, 178, 13], [60, 180, 14], [34, 188, 13], [8, 196, 13], [-8, 206, 10], [122, 204, 10], [144, 208, 9], [70, 198, 10], [44, 202, 9]],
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
  // a copy of a tree moved and scaled (a young gum grown up in the bed)
  const moveT = (T, x, base, q) => { const m = ([px, py, f]) => [x + (px - T.x) * q, base + (py - T.base) * q, f]; return { x, base, s: T.s * q, trunk: T.trunk.map(m), limbs: T.limbs.map((L) => [...L.slice(0, -1).map(m), L[L.length - 1] * q]), crown: T.crown.map(([cx, cy, r]) => [...m([cx, cy]).slice(0, 2), r * q]) }; };
  const YOUNG = moveT(FARGUM, 262, 314, 0.78);
  const EDGE = moveT(EDGEGUM, 392, 284, 0.82);
  const gumTrunk = (k, T) => {
    // the white bark keeps its glow in moonlight: raw pale colours at night instead of the night stain
    const nt = k.tod === 'night', bark = nt ? (T.s >= 1 ? '#c6cadc' : '#a4aac2') : GUM, raw = nt;
    for (const [P0, ...rest] of T.limbs) { const w = rest.pop(); k.line([P0, ...rest], bark, w, { smooth: true, sh: w > 3, raw }); }
    k.cut(T.trunk, bark, { jit: 0.3, so: 0.2, raw });
    const xs = T.trunk.map((p) => p[0]), ys = T.trunk.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    // mottled bark: grey and tan patches where the old bark is shedding, a shaded side
    const inT = (px, py) => { let c = false; const P = T.trunk; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > py) !== (P[j][1] > py) && px < (P[j][0] - P[i][0]) * (py - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
    const sp = []; for (let i = 0; sp.length < 5 * T.s + 2 && i < 400; i++) { const px = x0 + hr(i * 3 + x0) * (x1 - x0), py = y0 + hr(i * 7 + y0) * (y1 - y0); if (inT(px, py) && inT(px + 2, py) && inT(px - 2, py)) sp.push([px, py, i]); }
    for (const [px, py, i] of sp) k.blob(px, py, (2.4 + hr(i) * 3.4) * T.s + 0.6, (1.6 + hr(i + 1) * 2.8) * T.s + 0.5, nt ? '#8e94ac' : i % 3 ? GUM_G : GUM_T, { n: 6, lump: 0.35, sh: false, o: 0.42, raw });
    k.cut([[x1 - (x1 - x0) * 0.22, y1 + 1, 1], ...T.trunk.filter((p) => p[0] > (x0 + x1) / 2 && p[1] > y0 + (y1 - y0) * 0.25), [x1, y1 + 1, 1]], nt ? '#3a4060' : '#8a8478', { sh: false, jit: 0.3, o: 0.2, raw });
    // the buttressed foot spreading into the sand, and roots snaking out over the bank to the creek
    if (T.s >= 1) {
      strokes(k, [[[x1 + 4, y1 - 1], [x1 + 18, y1 - 6], [x1 + 30, y1 - 10], [x1 + 38, y1 - 16]], [[x1 + 8, y1], [x1 + 22, y1 + 2], [x1 + 34, y1 - 2]], [[x0 - 4, y1], [x0 - 14, y1 + 3]]], nt ? '#9ea4bc' : ROOT, 2.6, 1, raw);
      k.cut([[x0 - 10, y1 + 1, 1], [x0 + 2, y1 - 10], [x0 + 8, y1 - 2], [x1 - 6, y1 - 3], [x1 - 2, y1 - 12], [x1 + 12, y1 + 1, 1]], bark, { jit: 0.4, so: 0.14, raw });
      strokes(k, [[[x0 + 3, y1 - 6], [x0 + 4, y1]], [[x1 - 4, y1 - 8], [x1 - 1, y1]]], nt ? '#8e94ac' : GUM_G, 1.4, 0.6, raw);
    }
  };
  // the crown as one broken mass: overlapping clumps cut in the shade colour so they merge, lit lobes on their upper
  // sides, light on the leaf tips and a short ragged fringe of hanging leaves (river red gums droop, but in tufts)
  const gumCrown = (k, T, cols = [CROWN, CROWN_L, CROWN_D]) => {
    const [c, cl, cd] = cols;
    // a body joining the clumps (top and bottom outlines through them), then the clumps' lumpy edges in the same shade
    const C = [...T.crown].sort((a, b) => a[0] - b[0]);
    const body = [...C.map(([x, y, r]) => [x, y - r * 0.3]), ...C.map(([x, y, r]) => [x, y + r * 0.25]).reverse()];
    if (T.s >= 1) k.cut(body.map(([x, y]) => [x + 2, y + 4]), '#3a2a20', { sh: false, o: 0.1 });
    k.cut(body, cd, { sh: false, jit: 0.4 });
    if (T.s < 1) {
      // small, far trees: one lumpy clump each over the joined body, lit or shaded in turn
      T.crown.forEach(([x, y, r], i) => k.blob(x, y - r * 0.1, r * 1.12, r * 0.62, i % 3 === 1 ? cl : i % 3 ? c : cd, { n: 7, lump: 0.32, sh: false }));
      dots(k, T.crown.map(([x, y, r]) => [x - r * 0.45, y - r * 0.4]), mix(cl, '#eef0d8', 0.35), 2.6 * T.s + 0.4, 0.7);
      return;
    }
    T.crown.forEach(([x, y, r]) => k.blob(x, y, r * 1.18, r * 0.66, cd, { n: 7, lump: 0.3, sh: false }));
    // sunlit leaf masses: irregular patches over the top of the crown, not one cap per clump
    T.crown.forEach(([x, y, r], i) => { const ox = (hr(i * 5) - 0.6) * r * 0.6, oy = -r * (0.22 + hr(i * 3) * 0.16); k.blob(x + ox, y + oy, r * (0.55 + hr(i) * 0.3), r * 0.36, i % 3 === 1 ? cl : c, { n: 7, lump: 0.4, sh: false }); if (i % 3 === 0) k.blob(x + ox + r * 0.5, y + oy + r * 0.12, r * 0.4, r * 0.24, c, { n: 7, lump: 0.4, sh: false }); });
    strokes(k, T.crown.flatMap(([x, y, r], j) => Array.from({ length: Math.max(2, Math.round(r / 4)) }, (_, i) => { const px = x - r * 0.8 + (i + hr(j * 13 + i)) * (r * 1.6 / Math.max(2, Math.round(r / 4))), py = y + r * 0.42 + hr(j * 7 + i) * r * 0.12; return [[px - 1, py], [px, py + r * (0.12 + hr(j + i * 3) * 0.12)]]; })), cd, Math.max(1, 1.8 * T.s), 0.9);
    dots(k, T.crown.map(([x, y, r]) => [x - r * 0.45, y - r * 0.34]), mix(cl, '#eef0d8', 0.35), 2.6 * T.s + 0.4, 0.7);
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
    for (const [dx, dy, r] of [[-30, -10, 19], [0, -8, 21], [30, -10, 19], [-24, -32, 18], [4, -34, 20], [28, -32, 16], [-14, -54, 17], [14, -58, 17], [-4, -76, 16], [12, -84, 13]]) k.blob(cx + dx * 1.2, b + dy, r * 1.15, r * 0.84, dx < -10 ? '#faf6f0' : '#eee8e6', { lump: 0.1, n: 9, sh: false });
    k.blob(cx, b + 2, 50, 7, '#b8b0ba', { lump: 0.1, n: 10, sh: false });
  };
  // heat shimmer over the far plain
  const shimmer = (k, hz) => { if (k.tod === 'day') for (const [y, x0, x1] of [[hz - 2, 240, W + 8], [hz + 6, -8, 120], [hz + 12, 150, 300], [hz + 20, 260, W + 8]]) k.line(h.along(x0, x1, 14, (x) => y + Math.sin(x / 6) * 1.2), '#fff6e6', 1.2, { smooth: true, o: 0.4, raw: true }); };
  // a camp on the tongue of land inside the bend: a ring of stones, a billy hanging from a tripod of sticks, a swag
  // rolled out beside it; the fire lit at dusk and night
  const campfire = (k) => {
    const x = 170, y = 282;
    k.blob(x, y, 6.4, 1.8, '#6a5a4a', { n: 8, sh: false });
    dots(k, [-6, -3.4, 0, 3.4, 6].map((d, i) => [x + d, y + (i % 2 ? 1.2 : 0.2)]), '#9a948a', 2.2);
    strokes(k, [[[x - 5, y + 0.6], [x, y - 12]], [[x + 5, y + 0.6], [x, y - 12]], [[x + 0.4, y + 1.4], [x, y - 12]]], '#5a4838', 0.9);
    strokes(k, [[[x, y - 12], [x, y - 7]]], '#3a3430', 0.5);
    k.rect(x - 1.8, y - 7.4, 3.6, 3.4, '#9aa0a4', { sh: false, jit: 0.1 });
    if (k.lit) { k.glow(x, y - 3, 34, '#ffb060', k.tod === 'night' ? 0.62 : 0.42); k.cut([[x - 3, y, 1], [x - 1.2, y - 5], [x, y - 8, 1], [x + 1.6, y - 5], [x + 3, y, 1]], '#ffc860', { raw: true, sh: false, jit: 0.2 }); k.dot(x, y - 1.6, 1.3, '#fff0b0', { raw: true }); }
    else strokes(k, [[[x - 1, y - 8], [x - 3, y - 16], [x + 1, y - 22], [x - 1, y - 32]]], '#f0ece8', 2, 0.45);
    // the swag: a canvas roll with a dark strap, half unrolled
    k.cut([[x + 9, y + 1, 1], [x + 9, y - 3], [x + 22, y - 3.4], [x + 24, y - 1], [x + 22, y + 1.4, 1]], '#6e7e58', { jit: 0.2, so: 0.16 });
    k.blob(x + 10, y - 1, 2.6, 2.6, '#5a6a48', { n: 7, sh: false });
    strokes(k, [[[x + 16, y - 3.2], [x + 16, y + 1.2]]], '#3a3028', 0.8);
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
      // the range glowing red as the sun goes down on it (and a softer flush at dawn)
      if (k.tod === 'dusk' || k.tod === 'dawn') { const du = k.tod === 'dusk'; k.poly([...rp, [W + 8, hz + 8], [-8, hz + 8]], du ? '#ec5a32' : '#f08a5a', { raw: true, sh: false, jit: 0, o: du ? 0.42 : 0.22 }); strokes(k, bands.filter((_, i) => !(i % 2)), du ? '#ffa070' : '#ffc0a0', 1.6, du ? 0.45 : 0.3, true); }
      // scrub dotted up the foot of the range
      dots(k, scatter(k, 40, 0, W, hz - 26, hz - 2).filter(([[x, y]]) => y > rng(x) + 8), '#8a7a50', 2.2, 0.55);
      at(k, 'range');
      // the plain at the range's foot: red sand, a scatter of spinifex, the creek's line of gums winding out of the gap
      k.torn((x) => hz + Math.sin(x / 80 + 1) * 1.4, FOOT, { step: 10, jag: 1, sh: false });
      for (const [x, y, rx] of [[60, hz + 8, 50], [330, hz + 10, 60], [160, hz + 12, 30]]) k.blob(x, y, rx, rx * 0.1, GRASSB, { n: 10, lump: 0.25, sh: false, o: 0.55 });
      dots(k, scatter(k, 50, 0, W, hz + 3, hz + 22), SPIN_D, 2.4, 0.7);
      part(k, 'farGums', () => { for (const [x, y, r] of [[230, hz + 2, 5], [222, hz + 5, 6], [248, hz + 4, 5], [204, hz + 10, 7], [176, hz + 14, 6], [256, hz + 8, 4]]) k.blob(x, y - r * 0.5, r * 1.2, r * 0.7, x % 2 ? CROWN : CROWN_L, { n: 9, lump: 0.18, so: 0.08 }); });
      // the far bank: a redder band of sand, spinifex hummocks and mulga, the far gum
      k.torn((x) => hz + 16 + Math.sin(x / 60) * 1.6, PLAIN, { step: 9, jag: 1.2, so: 0.08 });
      dots(k, scatter(k, 40, 0, W, hz + 20, hz + 64), '#b06a40', 2.2, 0.5);
      dots(k, scatter(k, 26, 0, W, hz + 20, hz + 64), '#e8b088', 1.8, 0.6);
      part(k, 'farSpin', () => hummocks(k, SPINS_FAR));
      if (k.tod === 'night') moonRims(k, SPINS_FAR);
      for (const [x, y, s, v] of MULGAS) mulga(k, x, y, s, v);
      gumTrunk(k, FARGUM); gumTrunk(k, EDGE);
      part(k, 'farCrowns', () => { gumCrown(k, FARGUM); gumCrown(k, EDGE); });
      // the creek bed: wide pale sand, a damper line down the middle, ripples left by the last flow, river stones
      part(k, 'bed', () => {
        bankFace(k, 1, 0.1, 0.6); bankFace(k, -1, 0.62, 0.9);
        ribbon(k, 1.2, BED, 1);
        // the damp sand where the last flow ran, hugging the outside of each bend, a darker thread down its middle
        channel(k, BED_D, 0.4, 0.9);
        channel(k, BED_M, 0.16, 0.85);
        // sand spilling in fans over the edges, so they don't run as clean as a road's
        for (let i = 0; i < 8; i++) { const t = 0.2 + hr(i * 7) * 0.8, sd = i % 2 ? 1 : -1, [x, y, w] = ckEdge(t, 1.1, sd); k.blob(x, y, w * 0.4 + 2, w * 0.1 + 1.4, i % 3 ? BED : BED_D, { n: 8, lump: 0.3, sh: false }); }
        strokes(k, Array.from({ length: 26 }, () => { const [x, y, w, a] = ckPt(0.25 + k.rnd() * 0.74), d = k.J(w * 0.9), l = w * 0.25; return [[x - Math.sin(a) * d - Math.cos(a) * l, y + Math.cos(a) * d * SQ - Math.sin(a) * l], [x - Math.sin(a) * d, y + Math.cos(a) * d * SQ - 1], [x - Math.sin(a) * d + Math.cos(a) * l, y + Math.cos(a) * d * SQ + Math.sin(a) * l]]; }), BED_W, 0.9, 0.6);
        // river stones in beds and bars, washed round, grey, pink and rust
        const st = [];
        for (const [t, f, n] of [[0.36, -0.7, 5], [0.5, 0.9, 6], [0.7, -0.8, 7], [0.84, 0.75, 8], [0.95, -0.5, 9], [0.62, 0.2, 4]]) { const [x, y, w] = ckEdge(t, f, 1); for (let i = 0; i < n; i++) st.push([x + k.J(w * 0.4), y + k.J(w * 0.1), (1.8 + k.rnd() * 2.4) * (0.5 + w / 40), i]); }
        ['#b4a89a', '#c49a86', '#9a8c80', '#c8b8a2'].forEach((c, j) => [0, 1].forEach((big) => { const P = st.filter(([, , r, i]) => i % 4 === j && (r > 3) === !!big); if (P.length) k.raw(`<path d="${P.map(([x, y, r]) => `M${r1(x - r * 0.4)} ${r1(y)}h${r1(r * 0.8)}`).join('')}" stroke="${k.T(c)}" stroke-width="${big ? 4.4 : 2.8}" stroke-linecap="round"/>`); }));
        dots(k, st.map(([x, y, r]) => [x - r * 0.3, y - r * 0.25]), '#f4ecdc', 1.2, 0.8);
        // a grassy sand bar in the middle of the bed, flood wrack (twigs and bark) caught along the foot of the far bank
        { const [x, y, w] = ckEdge(0.8, 0.15, 1); k.blob(x, y, w * 0.7, w * 0.12, BED_D, { n: 9, lump: 0.2, sh: false }); strokes(k, Array.from({ length: 7 }, (_, i) => { const px = x - w * 0.5 + i * w * 0.16, py = y + k.J(1.4); return [-30, -8, 14, 34].map((a) => [[px, py], [px + Math.sin(a * Math.PI / 180) * 6, py - Math.cos(a * Math.PI / 180) * 7]]); }).flat(), GRASSB, 1.1); }
        // tussocks of grass along both edges of the bed
        strokes(k, Array.from({ length: 18 }, (_, i) => { const t = 0.15 + hr(i * 11 + 3) * 0.85, [x, y, w] = ckEdge(t, 1.12 + hr(i) * 0.1, i % 2 ? 1 : -1), q = 0.5 + w / 40; return [-36, -14, 6, 28].map((a) => [[x, y], [x + Math.sin(a * Math.PI / 180) * 7 * q, y - Math.cos(a * Math.PI / 180) * 8 * q]]); }).flat(), GRASSB, 1.1, 0.9);
        strokes(k, [0.66, 0.74, 0.9, 0.3, 0.2].flatMap((t) => { const [x, y] = ckEdge(t, t > 0.6 ? -1.08 : 1.08, 1); return [[[x - 7, y + 0.6], [x + 6, y - 0.4]], [[x - 3, y - 0.6], [x + 9, y + 0.8]]]; }), '#8a7a62', 1.1, 0.8);
      });
      if (k.tod === 'night') {
        strokes(k, [1, -1].map((sd) => Array.from({ length: 22 }, (_, i) => ckEdge(0.12 + 0.88 * i / 21, 1.05, sd).slice(0, 2))), '#c8c4dc', 1.3, 0.5, true);
        ribbon(k, 0.5, '#a8a8c8', 0.22, 0, true);
      }
      gumTrunk(k, YOUNG);
      part(k, 'youngCrown', () => gumCrown(k, YOUNG));
      part(k, 'pool', () => pool(k, 0.62));
      // the near bank: red sand cut by the last flood, spinifex, gum litter and bark, a fallen limb
      k.torn(nearBank, PLAIN_N, { step: 8, jag: 1.4 });
      k.line(h.along(-8, 250, 8, (x) => nearBank(x) + 2.4), '#a85a38', 1.6, { smooth: true, o: 0.35 });
      k.line(h.along(250, 320, 8, (x) => nearBank(x) + 2.4), '#a85a38', 1, { smooth: true, o: 0.18 });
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
      for (const [x, y, rx] of [[232, 356, 11], [12, 336, 9], [318, 378, 9], [128, 384, 10]]) { k.blob(x, y - rx * 0.4, rx, rx * 0.55, '#9aa494', { n: 8, lump: 0.22, sh: false }); dots(k, Array.from({ length: 5 }, () => [x + k.J(rx * 0.7), y - rx * 0.5 + k.J(rx * 0.3)]), '#b8c0b0', 2.2, 0.8); }
      strokes(k, Array.from({ length: 12 }, () => { const x = 10 + k.rnd() * 370, y = 360 + k.rnd() * 190, l = 10 + k.rnd() * 14; return [[x - l, y], [x - l * 0.3, y - 1.4], [x + l * 0.4, y], [x + l, y - 1]]; }), '#a85a38', 1, 0.5);
      // a red gum limb brought down by a flood, bleached grey on the bank
      { const lc = k.tod === 'night' ? '#aeb0c8' : '#cfc8bc', raw = k.tod === 'night';
        k.line([[176, 394], [226, 386], [278, 392]], lc, 6.4, { smooth: true, sh: true, raw });
        k.line([[226, 386], [240, 372], [250, 366]], lc, 3, { smooth: true, raw }); k.line([[262, 390], [276, 378]], lc, 2.2, { raw }); }
      strokes(k, [[[182, 393], [268, 390]]], '#a8a094', 1.2, 0.7);
      for (const [x, y, w] of [[118, 330, 12], [312, 340, 10], [24, 448, 18], [330, 470, 16]]) rock(k, x, y, w, w * 0.5, '#9a5a3a');
      part(k, 'nearSpin', () => hummocks(k, SPINS_NEAR));
      if (k.tod === 'night') {
        moonRims(k, SPINS_NEAR);
        // moonlight on the open sand of the near bank, and the wind ripples catching it
        for (const [x, y, rx] of [[250, 436, 120], [70, 520, 100], [310, 524, 80]]) k.blob(x, y, rx, rx * 0.16, '#a49cbc', { n: 12, lump: 0.35, sh: false, o: 0.12, raw: true });
        strokes(k, Array.from({ length: 16 }, (_, i) => { const x = hr(i * 7 + 1) * W, y = 350 + hr(i * 11 + 2) * 200, l = 6 + hr(i) * 8; return [[x - l, y], [x, y - 0.8], [x + l, y - 0.2]]; }), '#b4acc8', 1, 0.5, true);
      }
      mulga(k, 372, 350, 1.2, 5);
      // the big river red gum on the bend, leaning out over the waterhole
      gumTrunk(k, BIG);
      part(k, 'crown', () => gumCrown(k, BIG));
      at(k, 'near');
    },
    seasons: {
      // winter (June-August): dry and cold-clear; bleached grass, the bed dry, the waterhole shrinking in a ring of cracked mud
      winter: {
        // the spinifex dried to pale gold and the grass to straw; the red earth stays red (frost only at dawn and night)
        map: { [SPIN]: '#d8c47a', [SPIN_D]: '#b09c58', [SPIN_L]: '#ece0a4', [GRASSB]: '#dcc488', [CROWN]: '#8e9e8e', [CROWN_L]: '#a4b0a2', [CROWN_D]: '#7a8a7e', [MULGA]: '#8a9480', [MULGA_L]: '#a2aa96', [BED]: '#f0e2c8' },
        hide: ['pool'],
        at: {
          range(k, hz) { k.torn((x) => hz - 4 + Math.sin(x / 40) * 2, '#e8e8ee', { step: 12, o: 0.12, rim: false, jag: 1.4, bottom: hz + 6 }); },
          pool(k) {
            const { x, y } = PL;
            k.blob(x, y + 0.4, 40, 9, '#c4ac88', { n: 12, lump: 0.08, sh: false });
            strokes(k, Array.from({ length: 16 }, (_, i) => { const a = i / 16 * 6.28, r0 = 28 + (i % 3) * 2; return [[x + Math.cos(a) * r0, y + Math.sin(a) * 6.4], [x + Math.cos(a + 0.16) * (r0 + 8), y + Math.sin(a + 0.16) * 8.4], [x + Math.cos(a + 0.1) * (r0 + 11), y + Math.sin(a + 0.1) * 9]]; }), '#8a7458', 0.8, 0.8);
            pool(k, 0.32, '#6f9aa8');
          },
          farGums(k, hz) { if (k.tod !== 'night') k.torn((x) => hz + 4 + Math.sin(x / 50) * 2, '#f0e4d2', { step: 12, o: 0.18, rim: false, jag: 1.2, bottom: hz + 18 }); },
          // dry grass gone to straw-coloured seed heads all over the near bank, frost silvering it at dawn
          nearSpin(k) {
            const P = Array.from({ length: 30 }, () => { const x = k.rnd() * W; return [x, nearBank(x) + 8 + k.rnd() * (556 - nearBank(x))]; });
            const stems = P.flatMap(([x, y]) => { const q = 0.6 + (y - 330) / 200; return [-20, -6, 8, 22].map((a) => [[x, y], [x + Math.sin(a * Math.PI / 180) * 10 * q, y - Math.cos(a * Math.PI / 180) * 13 * q]]); });
            strokes(k, stems, '#c8a868', 0.9, 0.75);
            strokes(k, stems.map(([, [x, y]], i) => [[x, y], [x + (i % 2 ? 1 : -1), y - 4 - (i % 3)]]), '#e6cc8a', 2.2);
            if (k.tod === 'dawn' || k.tod === 'night') frost(k, SPINS_NEAR);
          },
          near(k, hz) {
            if (k.tod === 'dawn') { k.torn((x) => hz + 92 + Math.sin(x / 90) * 3, '#eef2f8', { step: 12, o: 0.3, rim: false, jag: 1.2 }); dots(k, scatter(k, 60, 0, W, 330, 520), '#f4f8fc', 1.3, 0.85); }
            if (k.tod === 'night') dots(k, scatter(k, 50, 0, W, 330, 540), '#d8def4', 1.2, 0.7, true);
          },
          farSpin(k) { if (k.tod === 'dawn' || k.tod === 'night') frost(k, SPINS_FAR); },
          farCrowns(k) { campfire(k); },
        },
      },
      // spring (September-November): everlastings carpeting the banks in pink, white and yellow, Sturt's desert pea,
      // the mulga in yellow flower, the waterhole still holding
      spring: {
        map: { [SPIN]: '#c8c070', [SPIN_D]: '#a0a048', [GRASSB]: '#b8b45e', [CROWN]: '#8aa07a', [CROWN_L]: '#a0b688' },
        at: {
          farSpin(k, hz) { for (const [cx, cy, rx, ry, n, c] of [[46, hz + 24, 36, 4, 16, '#f09ac0'], [104, hz + 26, 26, 3.4, 10, '#fbf6ea'], [300, hz + 30, 34, 5, 16, '#f6d034'], [350, hz + 28, 24, 4, 10, '#f09ac0'], [170, hz + 40, 26, 3.6, 10, '#fbf6ea']]) daisyDrift(k, cx, cy, rx, ry, n, c, 1.1, 0.24); },
          farCrowns(k) { campfire(k); dots(k, MULGAS.flatMap(([x, y, s]) => Array.from({ length: 6 }, () => [x + k.J(18 * s), y - 30 * s + k.J(6 * s)])), '#f2d23a', 2.2); },
          nearSpin(k) {
            // drifts of one colour each (pink, white, yellow), bigger and looser toward the porch
            for (const [cx, cy, rx, ry, n, c, r] of [[46, 326, 44, 7, 34, '#f09ac0', 1.6], [150, 318, 30, 5, 20, '#fbf6ea', 1.4], [210, 338, 40, 7, 26, '#f6d034', 1.6], [318, 342, 50, 8, 34, '#fbf6ea', 1.7], [368, 316, 26, 5, 16, '#f09ac0', 1.4],
              [96, 392, 60, 12, 40, '#e878a8', 2], [270, 410, 60, 12, 38, '#f6d034', 2], [40, 470, 50, 14, 30, '#fbf6ea', 2.3], [220, 480, 70, 16, 40, '#f09ac0', 2.4], [350, 520, 46, 14, 26, '#f6d034', 2.4], [110, 536, 50, 12, 26, '#fbf6ea', 2.5]]) daisyDrift(k, cx, cy, rx, ry, n, c, r);
            for (const [x, y, s] of [[226, 352, 1.1], [92, 366, 1.2], [330, 400, 1.6], [180, 500, 1.9]]) desertPea(k, x, y, s);
            // a few clear everlastings in front
            for (const [x, y, r, c] of [[34, 338, 3.4, '#f09ac0'], [56, 342, 3, '#f6b8d4'], [262, 340, 3.2, '#fbf6ea'], [290, 344, 3.6, '#fbf6ea'], [372, 334, 3, '#f09ac0'], [150, 446, 4.4, '#f6d034'], [300, 470, 4.6, '#fbf6ea'], [60, 506, 5, '#f09ac0']]) paperDaisy(k, x, y, r, c);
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
          // a sage-green flush of new grass in patches on the plain, not a band
          farGums(k, hz) { for (const [x, y, rx] of [[34, hz + 7, 22], [92, hz + 10, 16], [146, hz + 13, 12], [290, hz + 8, 18], [352, hz + 11, 24]]) k.blob(x, y, rx, rx * 0.14, '#a8b27e', { lump: 0.3, n: 9, sh: false, o: 0.5 }); },
          farSpin(k, hz) { for (const [x, y, rx] of [[300, hz + 40, 34], [356, hz + 46, 22], [70, hz + 30, 30], [130, hz + 38, 18], [180, hz + 44, 16]]) k.blob(x, y, rx, rx * 0.14, '#9aac6e', { lump: 0.3, n: 9, sh: false, o: 0.5 }); },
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
    const SEA_F = '#86b6cc', SEA = '#4c9cc0', SEA_D = '#4f8cab', SEA_T = '#4ecdc4', SEA_L = '#c4e2e8', FOAM = '#f8fbfa';
    const SAND = '#f0e2c2', SAND_W = '#d8c6a0', SAND_D = '#e2d0aa';
    const CAN = '#6c8668', CAN_D = '#587258', CAN_L = '#86a07a', CAN_FAR = '#9cb0a4';
    const SST = '#d2ae88', SST_D = '#a8845e', SST_L = '#e6caa4', PLAT = '#8a7a6c';
    const DUNE = '#e2d2a8', DUNE_G = '#84a45a', DUNE_GL = '#a6c07a', HEATH = '#88a45e', HEATH_D = '#56744a', TEA = '#6c8e54', TRACK = '#ecdcb8';
    const WAT = '#7a8e62', WAT_L = '#8a9e70', BANK_L = '#6a7e50', BANK_U = '#98a486', GT = '#8a9c50', GT_D = '#6e7e3c', GT_DEAD = '#a08a5a';
    // the headland's canopy line, from the top left down to the point where it meets the sea
    const HP = [[-10, 160], [30, 156], [60, 160], [90, 168], [115, 180], [135, 194], [150, 205], [162, 212], [174, 218], [178, 222]];
    const headY = (x) => lerpPts(HP, x) + Math.sin(x / 11) * 1.2;
    // the waterline and the foot of the dunes
    const WL = [[-10, 250], [120, 249], [172, 250], [230, 254], [300, 261], [400, 271]];
    const DF = [[-10, 280], [100, 281], [180, 287], [260, 295], [330, 301], [400, 306]];
    const wl = (x) => lerpPts(WL, x), df = (x) => lerpPts(DF, x);
    const HE = (x) => 320 + Math.sin(x / 40) * 4 + Math.sin(x / 13 + 1) * 1.6;
    // the track through the dunes down to the beach
    const TR = [[234, 292], [222, 304], [214, 322], [222, 346], [214, 380], [186, 430], [166, 490], [160, 566]];
    const trW = (y) => 4 + (y - 292) * 0.16;
    // a small old banksia off to the right, its trunk behind the corner post, the crown spilling either side of it
    const BANKSIA = { x: 362, base: 384 };
    const BK_TIPS = [[332, 316], [342, 302], [356, 292], [372, 290], [388, 298], [398, 312], [346, 320], [380, 306], [362, 304], [392, 326]];
    const GTREE = { x: 54, base: 404, top: 358 };
    // heath banksias in the low scrub [x, base, scale]
    const HB = [[34, 340, 0.9], [118, 356, 1], [262, 344, 0.85], [306, 380, 1.2], [96, 424, 1.4], [228, 452, 1.5], [334, 468, 1.6], [44, 498, 1.8], [290, 538, 2], [168, 368, 1]];
    const WATTLES = [[112, 330, 20], [150, 318, 14], [386, 322, 18], [24, 316, 14], [254, 320, 12]];
    // the lights of a little town on the far headland down the coast, at dusk and night
    const farLights = (k, hz) => {
      if (!k.lit) return;
      k.glow(378, hz - 3, 22, '#ffd890', k.tod === 'night' ? 0.4 : 0.25);
      for (const [x, y] of [[364, hz - 3], [370, hz - 4.6], [376, hz - 3.6], [383, hz - 5.4], [388, hz - 4], [372, hz - 1.6]]) k.dot(x, y, 0.9, '#ffe7a0', { raw: true });
    };
    // a banksia branch tip: a whorl of stiff, saw-edged leaves
    const bkLeaves = (k, tips, col, under) => {
      // a dense dark crown, then clusters of stiff narrow saw-edged leaves fanned up and out at the branch tips (each
      // leaf a fine zigzag, so its toothed edge shows), some turned to show their pale undersides
      tips.forEach(([x, y], j) => k.blob(x, y + 3, 11, 7, j % 2 ? mix(col, '#2a3a20', 0.22) : col, { n: 9, lump: 0.28, sh: false }));
      const L = tips.flatMap(([x, y], j) => Array.from({ length: 5 }, (_, i) => {
        const a = (-164 + i * 37 + (hr(x * 3 + i * 7) - 0.5) * 22) * Math.PI / 180, l = 8 + hr(y + i * 5) * 5, c = Math.cos(a), sn = Math.sin(a);
        return Array.from({ length: 5 }, (_, m) => { const t = m / 4, z = m && m < 4 ? (m % 2 ? 1 : -1) * 1.1 * (1 - t * 0.5) : 0; return [x + c * l * t - sn * z, y + 1 + sn * l * t * 0.9 + c * z]; });
      }));
      strokes(k, L.filter((_, i) => i % 3), mix(col, '#a8c088', 0.25), 1.3); strokes(k, L.filter((_, i) => !(i % 3)), under, 1.2);
    };
    // banksia cones: grey woody cones with open follicles (old) or upright flower candles (fresh)
    // each an upright cylinder (a fat round-ended stroke), lit down one side; old cones pitted with dark follicle
    // lips, flower spikes finely ribbed with styles
    const cones = (k, list, col, pip, flower = false) => {
      for (const big of [0, 1]) { const P = list.filter(([, , , s = 1]) => (s > 1.25) === !!big); if (!P.length) continue; const w = big ? 5.2 : 3.8;
        strokes(k, P.map(([x, y, l]) => [[x, y], [x + 0.3, y - l]]), col, w);
        strokes(k, P.map(([x, y, l]) => [[x - w * 0.18, y - 0.6], [x - w * 0.18 + 0.3, y - l + 0.6]]), mix(col, '#fff8e0', 0.35), w * 0.3, 0.8);
        k.raw(`<path d="${P.map(([x, y, l]) => `M${r1(x + 0.15)} ${r1(y - 0.4)}V${r1(y - l + 0.4)}`).join('')}" stroke="${k.T(pip)}" stroke-width="${r1(w * (flower ? 1 : 0.7))}" stroke-dasharray="${flower ? '0.7 1.1' : '0.6 1.5'}" opacity="${flower ? 0.7 : 0.55}" fill="none"/>`); }
    };
    const CONES = [[344, 308, 8], [384, 300, 8], [338, 324, 7], [394, 318, 7]];
    const CANDLES = [[336, 306, 11], [352, 296, 12], [376, 292, 12], [390, 306, 11], [344, 322, 10], [368, 304, 10], [398, 320, 10]];
    const grassTree = (k, spike, T = GTREE) => {
      const { x, base, top } = T, sc = T.s || 1, nq = Math.min(1, 0.35 + sc * 0.6);
      // the black trunk, a dead brown skirt, then the green mop of fine leaves bursting out of the top
      if (base - top > 10) { k.cut([[x - 7, base, 1], [x - 5, top + 24], [x - 6, top + 10], [x - 4, top + 2], [x + 4.4, top + 2], [x + 6, top + 12], [x + 5, top + 26], [x + 7.4, base, 1]], '#3a3230', { jit: 0.5, so: 0.2 }); strokes(k, [0.2, 0.45, 0.7].map((t) => [[x - 5, top + (base - top) * t], [x + 5, top + (base - top) * t + 1.4]]), '#56483e', 1.2, 0.7); }
      if (base - top > 10) strokes(k, [[[x - 2, base - 6], [x - 1.6, top + 10]], [[x + 2, base - 10], [x + 2.4, top + 14]]], '#5a4c44', 1, 0.7);
      // a dead skirt hanging round the trunk, then a fountain of fine leaves arching up and out and over
      const nsk = Math.round(18 * nq); strokes(k, Array.from({ length: nsk }, (_, i) => { const u = i / (nsk - 1) - 0.5, l = (18 + hr(i * 3) * 8) * sc; return [[x + u * 6 * sc, top + 2], [x + u * 18 * sc, top + l * 0.6], [x + u * 20 * sc, top + l]]; }), GT_DEAD, 1.1);
      const fan = (n, l0, col, w, a0, a1, off) => strokes(k, Array.from({ length: Math.round(n * nq) }, (_, i) => { const a = a0 + (a1 - a0) * (i + off) / Math.round(n * nq) + (hr(i * 7 + off * 10) - 0.5) * 0.1, l = l0 * (0.75 + hr(i * 5 + off * 3) * 0.4), c = Math.cos(a), sn = Math.sin(a), dr = l * 0.5 * Math.abs(c); return [[x, top], [x + c * l * 0.6, top + sn * l * 0.6], [x + c * l, top + sn * l * 0.75 + dr]]; }), col, w);
      fan(24, 34 * sc, GT_D, 1.3, -Math.PI - 0.5, 0.5, 0);
      fan(22, 30 * sc, GT, 1.2, -Math.PI - 0.3, 0.3, 0.5);
      fan(12, 22 * sc, mix(GT, '#e0e6a0', 0.3), 1.1, -Math.PI + 0.2, -0.2, 0.3);
      if (spike === 'old') { k.line([[x, top - 2], [x - 1.4, top - 16]], '#9a8462', 1.6); k.cut([[x - 3, top - 14, 1], [x - 4.4, top - 26], [x - 5.6, top - 38, 1], [x - 2.6, top - 26], [x - 0.4, top - 14, 1]], '#b49c70', { jit: 0.15, so: 0.12 }); strokes(k, [[[x - 2.2, top - 17], [x - 3.6, top - 30]]], '#8a7656', 0.8, 0.7); }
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
        k.torn((x) => hz + Math.sin(x / 90) * 0.4, SEA_F, { step: 13, jag: 0.3, rimW: 0.8, so: 0.04 });
        k.torn((x) => hz + 12 + Math.sin(x / 70 + 1) * 1, SEA, { step: 13, jag: 0.5, rimW: 0.8, so: 0.04, rim: false });
        k.torn((x) => hz + 30 + Math.sin(x / 60 + 2) * 1.4, SEA_D, { step: 13, jag: 0.6, rimW: 0.8, so: 0.04, rim: false, o: 0.5 });
        // a far headland down the coast, pale with distance
        k.cut([[352, hz + 2, 1], [362, hz - 4], [380, hz - 7], [W + 10, hz - 8, 1], [W + 10, hz + 2, 1]], CAN_FAR, { jit: 0.3, so: 0.04 });
        farLights(k, hz);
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
        // the canopy: crowns of very different sizes (a few big old trees, many middling, small fill), drawn back to
        // front so they overlap into one forest, each with a sunlit top on the sea side
        const CL = [];
        for (let i = 0; i < 40; i++) { const x = -12 + hr(i * 13 + 2) * 186, top = headY(x) + 4, y = top + Math.pow(hr(i * 17 + 5), 0.9) * (256 - top); if (x > 112 && y > 204) continue; CL.push([x, y, 4 + Math.pow(hr(i * 3 + 1), 2.2) * 15, i]); }
        // emergent gums breaking the skyline, unevenly spaced
        for (const [x, r, i] of [[-2, 12, 91], [26, 8, 92], [40, 14, 93], [70, 9, 94], [96, 12, 95], [118, 7, 96], [140, 9, 97]]) CL.push([x, headY(x) + r * 0.2, r, i]);
        CL.sort((a, b) => a[1] - b[1]);
        const clCol = (y, i) => (i % 4 === 0 ? CAN_L : i % 4 === 1 ? mix(CAN, CAN_D, 0.6) : i % 4 === 2 ? CAN : mix(CAN, CAN_L, 0.4));
        for (const [x, y, r, i] of CL) {
          k.blob(x, y, r * 1.15, r * 0.74, clCol(y, i), { n: r > 10 ? 9 : 7, lump: 0.28, sh: false });
          if (r > 9) k.blob(x - r * 0.2, y - r * 0.4, r * 0.62, r * 0.24, mix(clCol(y, i), CAN_L, 0.45), { n: 7, lump: 0.3, sh: false });
        }
        // the cliffs: honey sandstone, the face stepping out and back in ragged ledges of different lengths, each with
        // a dark undercut; iron stains running down; a sea cave and fallen blocks at the foot; scrub over the top
        const CB = 247, ctop = (x) => Math.max(headY(x) + 5, 206 + (x - 132) * 0.2, 206 + (132 - x) * 1.4) + (hr(Math.round(x / 3) + 9) - 0.5) * 3.4;
        const top = h.along(106, 178, 3, ctop);
        k.poly([[103, CB], ...top, [181, 216], [178, 221], [185, 225], [183, 231], [189, 235], [186, 240], [193, CB]], SST, { jit: 0.4, so: 0.12 });
        // light on the upper, sun-facing rock; shade low on the seaward end
        k.poly([[110, ctop(110) + 2], [150, ctop(150) + 1], [172, ctop(172) + 2], [160, 224], [128, 228], [112, 232]], SST_L, { sh: false, jit: 0.8, o: 0.45 });
        k.poly([[166, 234], [186, 226], [190, 246], [160, 246]], SST_D, { sh: false, jit: 0.8, o: 0.3 });
        const LEDGE = [[112, 148, 214, 0.06], [138, 177, 219, -0.04], [105, 130, 226, 0.03], [150, 188, 230, 0.05], [120, 165, 237, -0.03], [168, 192, 241, 0.02], [104, 121, 241, 0]];
        for (const [x0, x1, y, t] of LEDGE) {
          const yy = (x) => Math.max(y + (x - x0) * t + (hr(Math.round(x) + y) - 0.5) * 1.2, ctop(x) + 1);
          const P = h.along(x0, x1, 8, yy);
          k.poly([[x0, yy(x0) + 0.4], ...P, [x1, yy(x1) + 0.6], ...P.slice(1, -1).reverse().map(([x, yv]) => [x, yv + 2.2])], SST_L, { sh: false, jit: 0.3 });
          strokes(k, [h.along(x0 + 3, x1 - 2, 8, (x) => yy(x) + 2.6)], mix(SST_D, '#3a2a20', 0.4), 1.6, 0.7);
        }
        k.poly([[124, ctop(124) + 3], [128, ctop(128) + 3], [127, 238], [124, 240]], SST_D, { sh: false, jit: 0.3, o: 0.28 });
        k.poly([[160, 222], [165, 221], [163, 244], [159, 244]], SST_D, { sh: false, jit: 0.3, o: 0.24 });
        strokes(k, [[[140, 222], [141, 229]], [[176, 232], [177, 238]], [[114, 230], [114.6, 236]]], SST_D, 1, 0.6);
        k.cut([[147, CB, 1], [148, 243], [152.6, 240.6], [157, 243], [158, CB, 1]], '#5a4a40', { sh: false, jit: 0.2, o: 0.65 });
        for (const [x, y, w] of [[108, 247, 7], [121, 248, 4], [171, 248, 7], [187, 248, 4.4], [179, 249.4, 3]]) rock(k, x, y, w, w * 0.6, SST_D);
        top.filter((_, i) => i % 2).forEach(([x, y], i) => k.blob(x, y + 0.6, 3 + hr(i * 3) * 4, 2 + hr(i) * 1.4, i % 2 ? CAN : CAN_D, { n: 7, lump: 0.3, sh: false }));
        // the rock platform: a dark flat shelf with rock pools, the swell washing white over its edge
        k.cut([[90, 251, 1], [104, 245], [140, 245], [176, 245], [194, 247], [206, 251, 1]], PLAT, { jit: 0.4, so: 0.12 });
        k.line([[104, 245], [196, 248]], '#a8988a', 1, { o: 0.7 });
        for (const [x, y, rx] of [[136, 247, 7], [162, 246, 5], [116, 248, 4]]) k.blob(x, y, rx, 1.3, SEA_L, { n: 7, sh: false, o: 0.85 });
        part(k, 'platformWash', () => { strokes(k, [h.along(172, 204, 4, (x) => 246 + (x - 172) * 0.1 + Math.sin(x / 3) * 0.8)], FOAM, 2.2, 0.85); dots(k, Array.from({ length: 12 }, () => [176 + k.rnd() * 28, 239 + k.rnd() * 7]), FOAM, 1.6, 0.8); });
        at(k, 'headland');
        // the beach: a long pale curve of sand, wet and darker at the water's edge
        k.torn((x) => wl(x), SAND, { step: 10, jag: 0.5, rimW: 1.2, so: 0.06 });
        k.cut([[-10, wl(-10) + 0.6, 1], ...h.along(-10, W + 10, 10, (x) => wl(x) + 0.6), [W + 10, wl(W + 10) + 6, 1], ...h.along(-10, W + 10, 10, (x) => wl(x) + 5 + (x - 150) * 0.012).reverse()], SAND_W, { sh: false, jit: 0.3, o: 0.7 });
        part(k, 'surf', () => surf(k, 3, 0.85));
        dots(k, scatter(k, 30, 0, W, 250, 300).filter(([[x, y]]) => y > wl(x) + 6 && y < df(x) - 2), SAND_D, 1.8, 0.8);
        part(k, 'flags', () => flags(k));
        at(k, 'beach');
        // the foredune: pale sand held by spinifex grass and pigface, runners spilling down onto the beach
        k.torn(df, DUNE, { step: 9, jag: 1.2, so: 0.08 });
        const tufts = (n, y0, y1, s0) => Array.from({ length: n }, () => { const x = k.rnd() * W, y = df(x) + y0 + k.rnd() * (y1 - y0), s = s0 * (0.7 + k.rnd() * 0.6); return [-40, -14, 10, 34].map((a) => [[x, y], [x + Math.sin(a * Math.PI / 180) * 7 * s, y - Math.cos(a * Math.PI / 180) * 7 * s]]); }).flat();
        strokes(k, tufts(30, 2, 30, 0.85), DUNE_G, 1.2, 0.9);
        strokes(k, tufts(20, 4, 30, 0.75), DUNE_GL, 1, 0.9);
        strokes(k, Array.from({ length: 10 }, () => { const x = k.rnd() * W, y = df(x) - 1; return [[x, y], [x + 8, y + 3], [x + 16, y + 4]]; }), DUNE_G, 0.9, 0.7);
        dots(k, Array.from({ length: 18 }, () => { const x = k.rnd() * W; return [x, df(x) + 4 + k.rnd() * 20]; }), '#7a8a52', 3.2, 0.75);
        // the hind dune heath in layers going back: rows of rounded shrubs of every size, each row a torn strip with a
        // lumpy top, sunlit on the dome tops, sand showing in the hollows between the rows
        // rows going back: [ground line, shrub spacing, shrub size, colours]
        const ROWS = [
          [(x) => HE(x) + 2, 22, 11, [HEATH, TEA, HEATH_D]],
          [(x) => 358 + Math.sin(x / 50 + 1) * 5, 25, 14, [TEA, HEATH, mix(HEATH_D, TEA, 0.5)]],
          [(x) => 412 + Math.sin(x / 70 + 3) * 7, 34, 19, [mix(HEATH_D, HEATH, 0.45), HEATH, TEA]],
          [(x) => 476 + Math.sin(x / 80) * 8, 44, 25, [HEATH, TEA, mix(HEATH_D, HEATH, 0.3)]],
          [(x) => 542 + Math.sin(x / 60 + 2) * 5, 56, 31, [TEA, HEATH, HEATH_D]],
        ];
        ROWS.forEach(([f, p, sz, cols], j) => {
          // the ground of the row: sand and low sedge, with sand patches showing in the gaps
          k.torn(f, j % 2 ? mix(HEATH_D, TEA, 0.4) : mix(HEATH_D, HEATH, 0.35), { jag: 0.8, step: 10, rimW: 1.4, so: 0.08 });
          // low sedge and young shrubs in the shaded undergrowth between the domes
          strokes(k, Array.from({ length: 16 + j * 2 }, (_, i) => { const x = hr(i * 3 + j * 41) * W, y = f(x) + 4 + hr(i * 5 + j) * (14 + j * 12), q = 0.8 + j * 0.35, d = hr(i + j * 9) > 0.5 ? 1 : -1; return [[x - 3 * q * d, y - 4.4 * q], [x, y], [x + 0.6 * q * d, y - 6.4 * q]]; }), mix(TEA, HEATH, 0.5), 1 + j * 0.15, 0.75);
          for (let i = 0; i < 2; i++) { const x = hr(j * 17 + i * 5) * W; k.blob(x, f(x) + 4 + j * 2, 12 + hr(i + j) * 14 + j * 4, 2.4 + j, DUNE, { n: 8, lump: 0.3, sh: false, o: 0.7 }); }
          // the shrubs: rounded domes of every size, unevenly spaced, half sunk in the row, lit on top
          const S0 = []; for (let x = -10 + hr(j * 5) * p * 0.6, i = 0; x < W + 12; x += p * (0.6 + 0.7 * hr(i * 7 + j * 31)), i++) { const r = sz * (0.45 + 0.65 * hr(i * 13 + j * 7)); S0.push([x, f(x) + r * 0.3, r, i]); }
          for (const [x, y, r, i] of S0) k.blob(x, y - r * 0.32, r, r * 0.64, cols[i % 3], { n: 7, lump: 0.24, sh: false });
          strokes(k, S0.map(([x, y, r]) => [[x - r * 0.62, y - r * 0.62], [x - r * 0.3, y - r * 0.86], [x + r * 0.1, y - r * 0.9]]), mix(HEATH, '#eef0c8', 0.35), 1 + sz * 0.1, 0.6);
          strokes(k, S0.flatMap(([x, y, r], i) => [-0.4, 0.3].map((u, m) => { const px = x + u * r, py = y - r * (0.1 + 0.3 * hr(i * 3 + m)); return [[px, py], [px + u * 2, py - 2 - r * 0.1]]; })), mix(HEATH_D, '#203018', 0.3), 0.9 + j * 0.12, 0.6);
        });
        const trL = TR.map(([x, y]) => [x - trW(y), y]), trR = TR.map(([x, y]) => [x + trW(y), y]).reverse();
        trL[0][2] = 1;
        k.cut([...trL, ...trR], TRACK, { sh: false, jit: 0.6 });
        strokes(k, Array.from({ length: 14 }, () => { const t = k.rnd(), i = Math.min(TR.length - 2, Math.floor(t * (TR.length - 1))), u = t * (TR.length - 1) - i, x = TR[i][0] + (TR[i + 1][0] - TR[i][0]) * u, y = TR[i][1] + (TR[i + 1][1] - TR[i][1]) * u; return [[x + k.J(trW(y) * 0.7) - 2, y], [x + k.J(trW(y) * 0.7) + 2, y + 0.6]]; }), SAND_W, 1.2, 0.7);
        // heath spilling over the track's edges
        for (const [y, sd, r, c] of [[336, 1, 5, TEA], [362, -1, 7, HEATH], [404, 1, 9, HEATH], [430, -1, 10, TEA], [480, 1, 12, TEA], [520, -1, 14, HEATH]]) { const x = lerpPts(TR.map(([a, b]) => [b, a]), y) + sd * (trW(y) + r * 0.2); k.blob(x, y - r * 0.3, r, r * 0.5, c, { n: 7, lump: 0.3, sh: false }); }
        // a rope-and-post edge along the track where it climbs the dune
        const posts = [[220, 306], [212, 326], [218, 350], [210, 380]].map(([x, y]) => [x - trW(y) - 3, y]);
        strokes(k, posts.map(([x, y]) => [[x, y], [x, y - 6]]), '#8a7458', 1.6);
        strokes(k, [posts.map(([x, y]) => [x, y - 4.4])], '#b8a07a', 0.8, 0.9);
        // heath banksias: dark shrubs of stiff narrow leaves, last year's grey cones standing up out of them
        for (const [x, y, s] of HB) { k.blob(x, y - 5 * s, 13 * s, 6.4 * s, '#4e6a44', { n: 8, lump: 0.3, sh: s > 1.3, so: 0.14 }); k.blob(x - 3 * s, y - 8 * s, 7 * s, 3.4 * s, '#628050', { n: 7, lump: 0.3, sh: false }); }
        strokes(k, HB.flatMap(([x, y, s]) => [-64, -40, -16, 8, 32, 56].map((a) => [[x, y - 4 * s], [x + Math.sin(a * Math.PI / 180) * 12 * s, y - 4 * s - Math.cos(a * Math.PI / 180) * 9 * s]])), '#3e5838', 1);
        part(k, 'heathCones', () => cones(k, HB.flatMap(([x, y, s], i) => (i % 2 ? [[x + 3 * s, y - 9 * s, 4.6 * s, s]] : [[x - 5 * s, y - 8 * s, 4.2 * s, s], [x + 5 * s, y - 10 * s, 4.8 * s, s]])), '#7a6a58', '#3e3430'));
        at(k, 'heath');
        part(k, 'wattle', () => wattle(k, null));
        // an old banksia off to the right: a short gnarled grey trunk, stiff saw-edged leaves, cones
        const { x: bx, base: bb } = BANKSIA;
        k.cut([[bx - 5, bb, 1], [bx - 4, bb - 30], [bx - 10, bb - 48], [bx - 22, bb - 60, 1], [bx - 17, bb - 62], [bx - 6, bb - 52], [bx + 1, bb - 62], [bx + 13, bb - 74, 1], [bx + 16, bb - 70], [bx + 6, bb - 52], [bx + 4, bb - 30], [bx + 6, bb, 1]], '#7e7468', { jit: 0.4, so: 0.2 });
        strokes(k, [[[bx - 1.4, bb - 6], [bx - 0.6, bb - 34]], [[bx - 7, bb - 46], [bx - 14, bb - 55]]], '#5e564c', 1, 0.7);
        strokes(k, BK_TIPS.map(([tx, ty]) => [[bx + (tx - bx) * 0.3, bb - 58], [bx + (tx - bx) * 0.7, (bb - 58 + ty) / 2 - 3], [tx, ty]]), '#7e7468', 1.4);
        part(k, 'banksia', () => { bkLeaves(k, BK_TIPS, BANK_L, BANK_U); cones(k, CONES, '#8a8070', '#5a5048'); });
        part(k, 'gtree', () => grassTree(k, 'old'));
        grassTree(k, null, { x: 150, base: 346, top: 338, s: 0.62 });
        grassTree(k, null, { x: 290, base: 366, top: 354, s: 0.7 });
        grassTree(k, null, { x: 250, base: 512, top: 480, s: 1.2 });
        at(k, 'near');
      },
      seasons: {
        // winter (June-August): the humpbacks heading north, spouting out past the point; a grey-green sea and a
        // bigger swell, the beach empty, cool clear light
        winter: {
          // the driest, coolest months here: a touch of grey-olive through the heath and dune grass; a clear, deep blue
          // sea under a hard winter sky
          map: { [SEA_F]: '#6e9ec4', [SEA]: '#3f7eae', [SEA_D]: '#336c9a', [SEA_T]: '#58a6b2', [SEA_L]: '#d4e6ee', [SAND]: '#eee2c6', [DUNE]: '#e0d4b0', [DUNE_G]: '#9ea06a', [DUNE_GL]: '#bab88a', [HEATH]: '#9ea474', [HEATH_D]: '#6a7052', [TEA]: '#868a64', [WAT]: '#7a8a62', [WAT_L]: '#8a9a6e', [CAN]: '#66806a', [CAN_L]: '#7e967a' },
          hide: ['flags', 'surf'],
          at: {
            sea(k, hz) {
              if (k.tod === 'night') return;
              // two spouts, a breaching whale throwing up white water, and a tail going down
              for (const [x, y, s] of [[186, hz + 9, 1], [226, hz + 6, 0.7]]) { strokes(k, [-0.5, 0, 0.5].map((d) => [[x, y], [x + d * 2 * s, y - 6 * s], [x + d * 4 * s, y - 9 * s]]), '#f4f8f8', 1 * s, 0.7); k.blob(x, y - 10 * s, 4.4 * s, 2.6 * s, '#f4f8f8', { n: 8, sh: false, o: 0.55 }); k.blob(x + 1, y - 11 * s, 2.6 * s, 1.6 * s, '#ffffff', { n: 7, sh: false, o: 0.6 }); k.cut([[x - 4 * s, y + 1, 1], [x - 1, y - 1.4 * s], [x + 4 * s, y + 1, 1]], '#3a4a50', { sh: false, jit: 0.1 }); }
              const bx = 204, by = hz + 22;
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
          // fresh growth after the dry: a yellow-green flush through the heath
          map: { [DUNE_G]: '#8ca85a', [DUNE_GL]: '#b0c47a', [HEATH]: '#96ac62', [TEA]: '#7a9658', [WAT]: '#7e9666' },
          hide: ['gtree'],
          at: {
            heath(k) { const P = []; for (let i = 0; i < 90; i++) { const x = k.rnd() * W; P.push([x, HE(x) + 4 + k.rnd() * (560 - HE(x))]); } [['#e88ab4', 0], ['#fbf6ea', 1], ['#9a7ac8', 2], ['#f6d034', 3]].forEach(([c, j]) => dots(k, P.filter((_, i) => i % 4 === j), c, 2.4 + (j === 1 ? 0.4 : 0))); },
            wattle(k) { dots(k, WATTLES.flatMap(([x, y, r]) => Array.from({ length: Math.round(r * 1.6) }, () => [x + k.J(r * 0.9), y - r * 0.4 + k.J(r * 0.45)])), '#f2c81e', 2.6); dots(k, WATTLES.flatMap(([x, y, r]) => Array.from({ length: Math.round(r) }, () => [x + k.J(r * 0.8), y - r * 0.5 + k.J(r * 0.4)])), '#f8e070', 1.8); },
            near(k) { grassTree(k, true); },
          },
        },
        // summer (December-February): bright turquoise water, umbrellas on the sand, swimmers between the flags, a
        // strong sun haze over the sea
        summer: {
          // warm, humid and wet: the heath and dune grass lush and green, the sea at its most turquoise
          map: { [SEA_T]: '#4ad0c6', [HEATH]: '#86a65c', [DUNE_GL]: '#a8c47a' },
          at: {
            back(k, hz) { if (k.tod === 'day') k.torn((x) => hz - 30 + Math.sin(x / 50) * 3, '#fff8e8', { step: 12, o: 0.3, rim: false, jag: 1.4, bottom: hz + 4 }); },
            beach(k) { beachDay(k); },
          },
        },
        // autumn (March-May): a calm, glassy sea with the sky mirrored in it, the swell down to a lazy line of foam,
        // softer gold light, banksias in flower among last year's grey cones
        fall: {
          sky: ['#f2d4a0', 0.3], skyTop: false, stain: ['#f0c88a', 0.06],
          // the first autumn rain greening the heath again; the banksias' season: the old tree in flower and the low heath
          // banksias holding up orange candles
          map: { [SEA_F]: '#a4c4d0', [SEA]: '#7eb0c4', [SEA_D]: '#6aa0b8', [SEA_T]: '#82c4c0', [HEATH]: '#82a060', [TEA]: '#688a56', [HEATH_D]: '#526e46', [DUNE_G]: '#80a05c', [DUNE_GL]: '#a2bc7c' },
          hide: ['swell', 'surf', 'platformWash', 'heathCones'],
          at: {
            sea(k, hz) {
              // long glassy bands of reflected sky, smooth and unbroken
              strokes(k, [[hz + 8, 150, W + 8], [hz + 16, 180, 330], [hz + 26, 160, 380], [hz + 38, 200, W + 8]].map(([y, x0, x1]) => [[x0, y], [x1, y + 0.6]]), k.tod === 'night' ? '#b0bcdc' : '#e4f2f4', 1.4, 0.6, k.tod === 'night');
              if (k.tod === 'dusk') strokes(k, [[110, hz + 6], [100, hz + 14], [116, hz + 22]].map(([x, y]) => [[x + 60, y], [x + 120, y]]), '#ffc890', 1.6, 0.7);
            },
            surf(k) { strokes(k, [h.along(150, W + 8, 6, (x) => wl(x) - 1 + Math.sin(x / 9) * 0.6)], FOAM, 1.6, 0.8); strokes(k, [h.along(170, W + 8, 8, (x) => wl(x) - 6)], FOAM, 0.9, 0.45); },
            banksia(k) { cones(k, CANDLES, '#e2cc72', '#f6e8b0', true); },
            // the heath banksias in flower: orange candles standing up in place of the old grey cones
            heathCones(k) { cones(k, HB.flatMap(([x, y, s]) => [[x - 5 * s, y - 6 * s, 8 * s, s], [x + 4 * s, y - 8 * s, 9 * s, s], [x + 8 * s, y - 4 * s, 6 * s, s]]), '#e2862a', '#f6c870', true); },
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
