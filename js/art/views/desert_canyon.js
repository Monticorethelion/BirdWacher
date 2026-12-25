// Porch views for desert_canyon: the edge of a small Sonoran adobe town under a rocky range, and a cottonwood creek
// winding out of a sky-island range (a desert riparian corridor).
export default function views(h) {
  const { W, mix, part, at, snowCol, capPeaks, saguaro, rock, windowGlow, leafCut } = h;
  const r1 = (n) => Math.round(n * 10) / 10;
  const g = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
  // many small strokes (or dots: a one-point list) of one colour drawn as a single path, so ground texture stays light
  const strokes = (k, segs, col, w, o = 1, raw = false) => { const rr = w >= 2 ? Math.round : r1; if (segs.length) k.raw(`<path d="${segs.map((P) => 'M' + P.map(([x, y]) => `${rr(x)} ${rr(y)}`).join('L') + (P.length === 1 ? 'h0' : '')).join('')}" fill="none" stroke="${raw ? col : k.T(col)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o < 1 ? ` opacity="${o}"` : ''}/>`); };
  const tuftSeg = (x, y, s) => { const P = []; for (const a of [-50, -20, 8, 36]) { const r = a * Math.PI / 180; P.push([x + Math.sin(r) * 7 * s, y - Math.cos(r) * 8 * s], [x, y]); } P.pop(); return P; };
  const tufts = (k, n, x0, x1, y0, y1, s, col) => strokes(k, Array.from({ length: n }, () => tuftSeg(x0 + k.rnd() * (x1 - x0), y0 + k.rnd() * (y1 - y0), s * (0.85 + k.rnd() * 0.3))), col, 1.2);
  const scatter = (k, n, x0, x1, y0, y1) => Array.from({ length: n }, () => [[x0 + k.rnd() * (x1 - x0), y0 + k.rnd() * (y1 - y0)]]);
  // gravel: pebbles in two tones and a few shadowed stones
  const gravel = (k, n, x0, x1, y0, y1, cols, w = 2) => cols.forEach((c, i) => strokes(k, scatter(k, Math.round(n / cols.length), x0, x1, y0, y1), c, w * (1 - i * 0.2)));

  // a leafless tree as the kit's bareTree grows it, but drawn as a few paths (one per branch width)
  const bare = (k, x, base, hh, w, col, depth = 4) => {
    const B = new Map();
    const grow = (x0, y0, ang, len, wd, d) => {
      const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len, key = Math.max(0.7, Math.round(wd * 2) / 2);
      if (!B.has(key)) B.set(key, []);
      B.get(key).push([[x0, y0], [x1, y1]]);
      if (d > 0) { grow(x1, y1, ang - 0.36 - k.rnd() * 0.28, len * 0.74, wd * 0.62, d - 1); grow(x1, y1, ang + 0.32 + k.rnd() * 0.28, len * 0.7, wd * 0.62, d - 1); }
    };
    grow(x, base, -Math.PI / 2 + k.J(0.05), hh * 0.4, w, depth);
    for (const [wd, segs] of B) strokes(k, segs, col, wd);
  };
  // fallen leaves as short fat strokes, one path per colour: spots [x, y], each leaf its own angle
  const leaves = (k, spots, cols, l) => cols.forEach((c, j) => strokes(k, spots.filter((_, i) => i % cols.length === j).map(([x, y]) => { const a = k.rnd() * Math.PI; return [[x - Math.cos(a) * l, y - Math.sin(a) * l * 0.6], [x + Math.cos(a) * l, y + Math.sin(a) * l * 0.6]]; }), c, l * 1.1));
  // flowers as dots: a petal colour and an eye, one path each for the lot
  const dotFlowers = (k, spots, r, cols, eye) => { cols.forEach((c, j) => strokes(k, spots.filter((_, i) => i % cols.length === j).map(([x, y]) => [[x, y]]), c, r * 2)); if (eye) strokes(k, spots.map(([x, y]) => [[x, y]]), eye, r * 0.7); };
  // lupine spikes: a stem and a stack of violet dots
  const lupines = (k, spots, hh) => {
    strokes(k, spots.map(([x, y]) => [[x, y], [x + 0.5, y - hh]]), '#5f7a4a', 1);
    strokes(k, spots.flatMap(([x, y]) => [0, 1, 2, 3].map((i) => [[x + (i % 2 ? 0.8 : -0.8), y - hh * 0.35 - i * hh * 0.17]])), '#7a5cc0', 3.6);
    strokes(k, spots.map(([x, y]) => [[x + 0.4, y - hh * 0.95]]), '#9a84d8', 2.4);
  };
  // ── desert plants shared by both views
  // prickly pear: a clump of flat oval pads, spines as pale dots
  const PP = '#7c9c62', PP_L = '#93ae70';
  const PADS = [[0, -8, 7, 9, 0], [-9, -15, 6, 8, -24], [8, -17, 6, 8, 22], [-1, -25, 5.4, 7, -6], [15, -9, 5, 6.4, 40]];
  const pear = (k, x, y, s) => {
    PADS.forEach(([dx, dy, rx, ry], i) => k.blob(x + dx * s, y + dy * s, rx * s, ry * s, i % 2 ? PP_L : PP, { n: 7, lump: 0.06, so: 0.16, sh: i === 0 || s > 1.2 }));
    strokes(k, PADS.flatMap(([dx, dy, rx, ry]) => [[[x + dx * s - rx * s * 0.4, y + dy * s]], [[x + dx * s + rx * s * 0.3, y + dy * s - ry * s * 0.4]], [[x + dx * s, y + dy * s + ry * s * 0.45]]]), '#e6e2b8', 1.1 * s, 0.8);
  };
  const padTops = (x, y, s) => PADS.map(([dx, dy, rx, ry]) => [x + dx * s, y + dy * s - ry * s * 0.9]);
  // agave: a rosette of stiff pointed blue-green leaves
  const AG = '#87a898', AG_D = '#6f9282';
  const agave = (k, x, y, s) => {
    [-168, -150, -128, -104, -76, -52, -30, -12, -140, -40, -90].forEach((a, i) => {
      const r = a * Math.PI / 180, len = (i > 7 ? 15 : 19 - Math.abs(a + 90) * 0.05) * s, w = 2.6 * s, nx = -Math.sin(r), ny = Math.cos(r);
      k.poly([[x + nx * w, y + ny * w * 0.4], [x + Math.cos(r) * len * 0.55 + nx * w * 0.9, y + Math.sin(r) * len * 0.55 + ny * w * 0.6], [x + Math.cos(r) * len, y + Math.sin(r) * len], [x + Math.cos(r) * len * 0.55 - nx * w * 0.9, y + Math.sin(r) * len * 0.55 - ny * w * 0.6], [x - nx * w, y - ny * w * 0.4]], i > 7 ? AG : i % 2 ? AG : AG_D, { jit: 0.2, so: 0.12, sh: i < 2 || i === 7 });
    });
  };
  // a rounded desert shrub of fine twigs (chamisa, seep willow, creosote)
  const shrub = (k, x, y, rx, ry, col, light) => {
    k.blob(x, y - ry, rx, ry, col, { n: 9, lump: 0.16, so: 0.13 });
    strokes(k, Array.from({ length: 7 }, () => { const a = -Math.PI * (0.15 + k.rnd() * 0.7), d = 0.5 + k.rnd() * 0.4; return [[x + Math.cos(a) * rx * d, y - ry + Math.sin(a) * ry * d]]; }), light, 2.4);
    strokes(k, [-0.5, -0.1, 0.3].map((t) => [[x + t * rx * 0.6, y], [x + t * rx * 1.1, y - ry * 0.7]]), mix(col, '#3a2a20', 0.45), 0.8, 0.7);
  };
  // a fixed hash, so a shape is the same in every season
  const hr = (i) => { const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
  // a velvet mesquite: a few dark crooked trunks from one base, an open lumpy crown wider than tall; v picks its shape
  const MESQ = '#7a8862', MESQ_L = '#8e9a72';
  const mesquite = (k, x, y, s, v) => {
    const n = 2 + Math.floor(hr(v * 7) * 3), wd = (16 + hr(v * 7 + 1) * 14) * s, ht = (12 + hr(v * 7 + 2) * 9) * s, ln = (hr(v * 5) - 0.5) * 14 * s;
    strokes(k, Array.from({ length: n }, (_, i) => { const u = i / (n - 1) - 0.5; return [[x + u * 4 * s, y], [x + u * wd * 0.35 + ln * 0.4, y - ht * 0.3], [x + u * wd * 1.1 + ln, y - ht * (0.55 + hr(v * 7 + 3 + i) * 0.25)]]; }), '#5e4c3c', 1.3 * s);
    const C = Array.from({ length: n + 2 }, (_, i) => { const u = i / (n + 1) - 0.5; return [x + ln + u * wd * 1.5 + (hr(v * 11 + i) - 0.5) * 8 * s, y - ht * (0.72 + (0.5 - Math.abs(u)) * (0.3 + hr(v * 3) * 0.6)) + (hr(v * 13 + i) - 0.5) * 7 * s, (6 + hr(v * 17 + i) * 5.5) * s]; });
    C.forEach(([cx, cy, r], i) => k.blob(cx, cy, r * 1.2, r * 0.62, i % 2 ? MESQ_L : MESQ, { n: 7, lump: 0.32, so: 0.1, sh: i === 1 }));
    strokes(k, C.map(([cx, cy, r]) => [[cx - r * 0.4, cy - r * 0.3]]), mix(MESQ_L, '#e4e6c0', 0.3), 1.8, 0.7);
  };
  const ristra = (k, x, y, len, col) => {
    k.line([[x, y - 3], [x, y + 1]], '#8a7a5a', 0.7);
    const A = [], B = [];
    for (let i = 0; i < len; i++) { const yy = y + i * 2.4, sw = Math.sin(i * 1.7) * 1.1; (i % 2 ? A : B).push([[x - 1.6 + sw, yy - 0.6], [x - 1 + sw, yy + 1.2]]); (i % 2 ? B : A).push([[x + 1.6 - sw, yy + 0.4], [x + 1.1 - sw, yy + 2]]); }
    k.line([[x + 0.8, y + 1], [x + 0.8, y + len * 2.4 + 1]], '#2a1418', 3.4, { o: 0.15 });
    strokes(k, A, col, 2.8); strokes(k, B, mix(col, '#5a1010', 0.25), 2.8);
  };

  // ───────────── adobe town ─────────────
  const T_HZ = 236;
  const RANGE = '#a99fbe', RANGE_D = '#9488ae', FOOT = '#c8b496', GROUND_F = '#e0c59c', GROUND_M = '#dcbb8e', GROUND_N = '#d5ad7f', LANE = '#e6cea6';
  const PV = '#a9bd6c', PV_L = '#c0cd86', PV_BARK = '#8fb060';
  const COT = '#87a45e', COT_L = '#9ab46c', CHAM = '#a9b28c', CHAM_L = '#c2c8a2', TUFT_T = '#b8a25a';
  const range = (x) => T_HZ - 14 - 46 * g(x, 96, 56) - 30 * g(x, 170, 30) - 24 * g(x, 252, 48) - 12 * g(x, 352, 40)
    + Math.sin(x / 7.3) * 1.4 + Math.sin(x / 17 + 1) * 2.6 - Math.abs(((x / 19) % 2) - 1) * 5;
  // an adobe or stuccoed house seen from the front: soft rounded parapet, viga ends, a canale, a deep-set door and windows
  const house = (k, x, base, w, hh, col, { door, wins = [], vigas = true, canale, side = 0, trim = '#5b4a44' } = {}) => {
    const top = base - hh, sw = side;
    if (sw) k.poly([[x + w - 1, base], [x + w - 1, top + 2], [x + w + sw, top + 4], [x + w + sw, base - 1]], mix(col, '#5a3a2a', 0.25), { jit: 0.3, so: 0.12 });
    k.cut([[x, base, 1], [x, top + 3], [x + 2.4, top], [x + w * 0.5, top - 0.6], [x + w - 2.4, top], [x + w, top + 3], [x + w, base, 1]], col, { jit: 0.4, so: 0.15 });
    k.line([[x + 2, top + 1.6], [x + w - 2, top + 1.6]], mix(col, '#fffaf0', 0.35), 1, { o: 0.7 });
    if (vigas && hh > 14) strokes(k, Array.from({ length: Math.max(2, Math.floor((w - 6) / 11)) }, (_, i) => [[x + 6 + i * 11, top + Math.min(7, hh * 0.24)]]), '#6a4a30', 2.6);
    if (canale) k.line([[x + canale, top + 2], [x + canale - 4, top + 3.4]], '#7a5a3a', 1.8, { cap: 'butt' });
    for (const [dx, dy, ww, wh] of wins) windowGlow(k, x + dx, top + dy, ww, wh, trim);
    if (door) { const [dx, dw, dc] = door; k.rect(x + dx, base - Math.min(hh * 0.7, 20), dw, Math.min(hh * 0.7, 20), dc, { sh: false, jit: 0.3 }); k.line([[x + dx + dw - 2, base - Math.min(hh * 0.7, 20) * 0.5], [x + dx + dw - 2.6, base - Math.min(hh * 0.7, 20) * 0.5]], '#e8d8a0', 1); }
  };
  // the far edge of town: a few flat-roofed adobes of different heights, [x, width, height, colour, kind]
  // kind 0: plain parapet; 1: stepped parapet; 2: two storeys, the upper one set back. The ones behind the feeder
  // (x 250-350) stay low and close to the ground's colour.
  const TOWN_FAR = [[-8, 30, 18, '#d6ab82', 1], [24, 24, 13, '#e6ceb0', 0], [58, 30, 19, '#dcb690', 2], [92, 22, 12, '#e8d2b4', 0], [258, 36, 11, '#dcc29e', 0], [300, 26, 15, '#d8b48e', 1], [332, 30, 10, '#e2cba8', 0], [364, 32, 20, '#d6ab82', 2]];
  const farTown = (k, base) => {
    const vig = [], win = [];
    for (const [x, w, hh, col, kind] of TOWN_FAR) {
      const top = base - hh, sd = mix(col, '#6a4a3a', 0.22);
      k.poly([[x + w - 1, base], [x + w - 1, top + 2], [x + w + 3, top + 4], [x + w + 3, base]], sd, { jit: 0.3, sh: false });
      if (kind === 2) { k.poly([[x + 3, top + 1], [x + 3, top - 9], [x + w * 0.55, top - 9], [x + w * 0.55, top + 1]], mix(col, '#fffaf0', 0.14), { jit: 0.3, so: 0.12 }); win.push([x + w * 0.3, top - 5]); }
      k.poly(kind === 1 ? [[x, base], [x, top + 3], [x + w * 0.3, top + 3], [x + w * 0.3, top - 1], [x + w * 0.72, top - 1], [x + w * 0.72, top + 3], [x + w, top + 3], [x + w, base]] : [[x, base], [x, top], [x + w, top], [x + w, base]], col, { jit: 0.3, so: 0.14 });
      for (let vx = x + 4; vx < x + w - 2; vx += 7 + (x % 3)) vig.push([[vx, top + 2.6]]);
      if (hh > 12) win.push([x + w * 0.28, top + hh * 0.5]);
      if (w > 26) win.push([x + w * 0.72, top + hh * 0.55]);
    }
    strokes(k, vig, '#8a6a4c', 2, 0.8);
    if (k.lit) { for (const [x, y] of win) k.glow(x, y, 7, k.m.glow, 0.6); strokes(k, win.map(([x, y]) => [[x, y - 1.4], [x, y + 1.4]]), '#ffe39a', 2.6, 1, true); }
    else strokes(k, win.map(([x, y]) => [[x, y - 1.2], [x, y + 1.2]]), '#8a7468', 2.4, 0.8);
  };
  // the winter luminarias (farolitos): paper bags of sand with a candle, set along the roofs, the wall and the walk
  // to the church; unlit by day, warm and uneven at night. [x, y] on the page, or inside the mission's group
  const bag = (k, x, y, i) => {
    const s = 0.85 + hr(i * 3.7) * 0.35, w = 3.4 * s, hh = 4.2 * s;
    if (k.lit) { k.glow(x, y - 2, 8 * s, '#ffac58', k.tod === 'night' ? 0.75 : 0.5); k.rect(x - w / 2, y - hh, w, hh, '#ffd48a', { raw: true, sh: false, jit: 0.15 }); }
    else { k.rect(x - w / 2, y - hh, w, hh, '#dcc6a0', { sh: false, jit: 0.15 }); k.line([[x - w / 2, y - hh + 0.6], [x + w / 2, y - hh + 0.6]], '#b8a07a', 0.7); }
  };
  const CH = { tx: 134, tw: 28, base: T_HZ + 38, s: 1.05, dx: 28 };
  const FXO = 190 + CH.dx; // the church door's x on the page
  // the mission is drawn at its own scale around the foot of its gable front
  const chOpen = (k) => k.raw(`<g transform="translate(${190 + CH.dx} ${CH.base}) scale(${CH.s}) translate(-190 -${CH.base})">`);
  const NEAR = { x: 296, base: 338, w: 100, hh: 40 }, PINK = 120;
  const GABLE = [[0, 42], [8, 44], [14, 50], [18, 60], [28, 66], [38, 60], [42, 50], [48, 44], [56, 42]];
  const gableY = (dx) => { for (let i = 1; i < GABLE.length; i++) if (GABLE[i][0] >= dx) { const [x0, y0] = GABLE[i - 1], [x1, y1] = GABLE[i]; return y0 + (y1 - y0) * (dx - x0) / (x1 - x0); } return 42; };
  // a short green trunk that forks low into five spreading limbs (palo verdes are wider than tall)
  const PALO = [[46, 338], [[36, 312, 2, 284], [42, 308, 24, 266], [50, 308, 70, 268], [54, 314, 104, 290], [46, 306, 50, 258]]];
  // the palo verde's airy crown: green twigs forking off each limb, the tiny leaves a haze of dots along the outer
  // twigs, with sky showing through (a fixed hash, so every season grows the same tree)
  const PV_TWIGS = new Map(), PV_LEAF = [];
  {
    let n = 0;
    const grow = (x0, y0, ang, len, wd, d) => {
      const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len, key = Math.max(0.6, Math.round(wd * 4) / 4);
      if (!PV_TWIGS.has(key)) PV_TWIGS.set(key, []);
      PV_TWIGS.get(key).push([[x0, y0], [x1, y1]]);
      if (d <= 1) for (let j = 0; j < 4; j++) { const t = 0.3 + hr(n++) * 0.8, sp = 3 + hr(n++) * 4; PV_LEAF.push([x0 + (x1 - x0) * t + (hr(n++) - 0.5) * sp * 2, y0 + (y1 - y0) * t + (hr(n++) - 0.5) * sp * 1.4]); }
      if (d > 0) {
        const up = (a) => a + (-Math.PI / 2 - a) * 0.12;
        grow(x1, y1, up(ang - 0.38 - hr(n++) * 0.3), len * 0.72, wd * 0.62, d - 1);
        grow(x1, y1, up(ang + 0.34 + hr(n++) * 0.3), len * 0.7, wd * 0.62, d - 1);
        if (hr(n++) > 0.55) grow(x1, y1, up(ang + (hr(n++) - 0.5) * 0.3), len * 0.6, wd * 0.5, d - 1);
      }
    };
    for (const [mx, my, ex, ey] of PALO[1]) {
      const a = Math.atan2(ey - my, ex - mx);
      grow(ex, ey, a, 16, 1.8, 3);
      grow((mx + ex) / 2, (my + ey) / 2, a - 0.7, 12, 1.4, 2);
      grow(mx + (ex - mx) * 0.75, my + (ey - my) * 0.75, a + 0.6, 11, 1.3, 2);
    }
  }
  const YARD = { barrels: [[300, 470, 11], [46, 452, 13], [336, 396, 8], [260, 530, 12]], pears: [[112, 334, 1.1], [20, 352, 1.5]], agaves: [[238, 340, 1.1], [362, 352, 1.3]], cham: [[214, 338, 12, 7], [292, 344, 15, 9], [92, 312, 10, 6], [72, 352, 18, 10]] };
  const SAG = { x: 106, base: T_HZ + 44, s: 0.42 };
  const sagTips = (x, base, s) => [[x + 1 * s, base - 110 * s], [x - 26 * s, base - 82 * s], [x + 24 * s, base - 96 * s]];
  const FARSAG = [[232, 0.13], [304, 0.16], [358, 0.12], [272, 0.1]];
  // the monsoon thunderhead: a towering white cumulus, a grey base, a rain shaft (lightning only at night)
  const stormCloud = (k, hz, cx, b) => {
    if (k.tod === 'night') {
      for (const [dx, dy, r] of [[-40, -14, 24], [30, -10, 26], [0, -30, 28]]) k.blob(cx + dx, b + dy, r * 1.3, r * 0.8, '#3a4470', { lump: 0.1, n: 11, sh: false, o: 0.85 });
      const P = [[cx + 6, b + 4], [cx - 2, b + 18], [cx + 6, b + 22], [cx - 4, b + 40]];
      k.glow(cx + 2, b + 20, 46, '#e8e4ff', 0.3);
      k.line(P, '#fbf6d8', 1.6, { raw: true }); k.line([[cx + 6, b + 22], [cx + 14, b + 32]], '#fbf6d8', 0.9, { raw: true });
      return;
    }
    // the rain shaft under the cloud base, slanting a little in the wind
    const id = `${k.uid}rs`, rc = k.T('#7c86a4');
    k.def(`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${rc}" stop-opacity=".7"/><stop offset="1" stop-color="${rc}" stop-opacity=".15"/></linearGradient>`);
    k.raw(`<path d="M${cx - 46} ${b}L${cx - 12} ${b}L${cx - 20} ${hz - 14}L${cx - 58} ${hz - 14}Z" fill="url(#${id})" opacity=".75"/>`);
    strokes(k, Array.from({ length: 7 }, (_, i) => [[cx - 44 + i * 4.6, b + 2], [cx - 56 + i * 4.6, hz - 16]]), '#6c7694', 0.8, 0.45);
    for (const [dx, dy, r] of [[-48, -4, 22], [44, -6, 24], [0, -6, 28]]) k.blob(cx + dx, b + dy, r * 1.3, r * 0.6, '#a8a8c0', { lump: 0.1, n: 11, so: 0.05 });
    for (const [dx, dy, r] of [[-38, -24, 22], [34, -22, 24], [-12, -46, 26], [16, -66, 22], [-2, -88, 18], [-30, -64, 16], [40, -46, 18], [6, -104, 13]]) k.blob(cx + dx, b + dy, r * 1.1, r * 0.9, '#f8f4ec', { lump: 0.1, n: 9, so: 0.06 });
    for (const [dx, dy, r] of [[-30, -14, 16], [26, -12, 18]]) k.blob(cx + dx, b + dy, r * 1.2, r * 0.5, '#cfcadb', { lump: 0.1, n: 10, sh: false, o: 0.85 });
  
  };
  const town = {
    R: { hz: T_HZ, sky: ['#7db8da', '#a3cfe3', '#d0e3dc', '#f4e2c2'], skyMix: ['#f0b98a', 0.08], clouds: 1, sunX: 322, sunY: 76, dawnX: 300, duskX: 70 },
    scene(k, R) {
      const hz = R.hz;
      // the rocky range behind the town: hazy violet, shaded gullies, a few ribs
      const prof = []; for (let x = -8; x <= W + 8; x += 4) prof.push([x, range(x)]);
      k.poly([...prof, [W + 8, hz + 8], [-8, hz + 8]], RANGE, { jit: 0.3, so: 0.06 });
      for (const [px, dir, len] of [[96, -1, 34], [96, 1, 30], [70, 1, 20], [170, -1, 18], [170, 1, 22], [252, -1, 20], [252, 1, 24], [132, 1, 16], [216, 1, 14], [340, -1, 14]]) {
        const y0 = range(px) + 2, P = [];
        for (let i = 0; i <= 4; i++) { const t = i / 4; P.push([px + dir * len * t * 1.2 + Math.sin(t * 5 + px) * 1.4, y0 + len * t]); }
        k.line(P, RANGE_D, 1.6, { o: 0.75 });
      }
      for (const [x0, x1] of [[40, 96], [140, 170], [206, 252]]) { const P = []; for (let x = x0; x <= x1; x += 4) P.push([x, range(x) + 1]); P.push([x1, hz - 4], [x0 + 10, hz - 4]); k.poly(P, RANGE_D, { sh: false, jit: 0.3, o: 0.35 }); }
      at(k, 'range');
      // the bajada below the range: tan and sage, little saguaros dotted up it
      const foot = (x) => hz - 8 + Math.sin(x / 50 + 1) * 4 + Math.sin(x / 13) * 1.2;
      k.torn(foot, FOOT, { jag: 1.1, so: 0.06, bottom: hz + 20 });
      strokes(k, scatter(k, 30, 0, W, hz - 6, hz + 10), '#a8a47e', 2.4, 0.8);
      for (const [x, s] of FARSAG) saguaro(k, x, foot(x) + 4, s, '#6f9a6a');
      // the cottonwoods along the far arroyo
      part(k, 'cottons', () => {
        for (const [x, r] of [[192, 8], [206, 10], [222, 9], [236, 7], [318, 9], [332, 11], [348, 8], [376, 10], [392, 8], [-2, 9], [14, 10], [30, 8]]) k.blob(x, hz + 4 - r * 0.6, r, r * 0.8, x % 3 ? COT : COT_L, { n: 9, lump: 0.14, so: 0.08 });
      });
      at(k, 'cottons');
      // the town ground and the far row of flat roofs
      k.torn((x) => hz + 10 + Math.sin(x / 70) * 1.6, GROUND_F, { jag: 1, so: 0.08 });
      farTown(k, hz + 18);
      // the mission: a white bell tower with arched belfry, dome and cross; a curving gable front; the convento beside it
      const { tx, tw, base } = CH, W1 = '#f4f0e6', W2 = '#e2d9c8', DARK = '#5e4c48';
      chOpen(k);
      k.poly([[218, base], [218, base - 30], [254, base - 30], [254, base]], '#ece5d6', { jit: 0.4, so: 0.14 });
      for (const ax of [224, 236, 248]) { k.cut([[ax - 3.6, base, 1], [ax - 3.6, base - 9], [ax, base - 13], [ax + 3.6, base - 9], [ax + 3.6, base, 1]], '#a8988a', { sh: false, jit: 0.2 }); }
      k.line([[219, base - 29], [253, base - 29]], '#fffaf0', 1, { o: 0.7 });
      k.cut([[tw + tx, base, 1], [tw + tx, base - 42], [tx + tw + 8, base - 44], [tx + tw + 14, base - 50], [tx + tw + 18, base - 60, 1], [tx + tw + 28, base - 66], [tx + tw + 38, base - 60, 1], [tx + tw + 42, base - 50], [tx + tw + 48, base - 44], [tx + tw + 56, base - 42], [tx + tw + 56, base, 1]], W1, { jit: 0.4, so: 0.16 });
      k.poly([[tx + tw + 50, base], [tx + tw + 50, base - 42], [tx + tw + 56, base - 42], [tx + tw + 56, base]], W2, { sh: false, jit: 0.2, o: 0.8 });
      const fx = tx + tw + 28;
      k.cut([[fx - 7, base, 1], [fx - 7, base - 15], [fx, base - 21], [fx + 7, base - 15], [fx + 7, base, 1]], '#7a5a3e', { jit: 0.2, so: 0.12 });
      k.line([[fx, base - 20], [fx, base]], '#5e4430', 0.7);
      k.cut([[fx - 3, base - 50, 1], [fx - 3, base - 55], [fx, base - 58], [fx + 3, base - 55], [fx + 3, base - 50, 1]], DARK, { sh: false, jit: 0.1 });
      if (k.lit) { k.glow(fx, base - 34, 14, k.m.glow, 0.6); k.dot(fx, base - 34, 3.2, '#ffe39a', { raw: true }); } else k.dot(fx, base - 34, 3.2, '#8a8494');
      // tower
      k.poly([[tx, base], [tx, base - 66], [tx + tw, base - 66], [tx + tw, base]], W1, { jit: 0.4, so: 0.18 });
      k.poly([[tx + tw - 7, base], [tx + tw - 7, base - 66], [tx + tw, base - 66], [tx + tw, base]], W2, { sh: false, jit: 0.2 });
      k.rect(tx - 3, base - 70, tw + 6, 4, '#ece6d8', { jit: 0.2, so: 0.14 });
      k.poly([[tx + 3, base - 70], [tx + 3, base - 90], [tx + tw - 3, base - 90], [tx + tw - 3, base - 70]], W1, { jit: 0.3, so: 0.14 });
      k.cut([[tx + 8, base - 70, 1], [tx + 8, base - 82], [tx + tw / 2, base - 87], [tx + tw - 8, base - 82], [tx + tw - 8, base - 70, 1]], DARK, { sh: false, jit: 0.1 });
      if (k.lit) k.glow(tx + tw / 2, base - 78, 13, k.m.glow, 0.7);
      k.blob(tx + tw / 2, base - 77, 3, 3.4, k.lit ? '#e8b450' : '#a8823e', { n: 7, sh: false, raw: k.lit });
      k.rect(tx + 1, base - 93, tw - 2, 3.4, '#ece6d8', { jit: 0.2, so: 0.12 });
      k.cut([[tx + 5, base - 93, 1], [tx + 6, base - 100], [tx + tw / 2, base - 105], [tx + tw - 6, base - 100], [tx + tw - 5, base - 93, 1]], W1, { jit: 0.2, so: 0.12 });
      k.line([[tx + tw / 2, base - 104], [tx + tw / 2, base - 115]], '#5e5050', 1.3);
      k.line([[tx + tw / 2 - 3.4, base - 111.5], [tx + tw / 2 + 3.4, base - 111.5]], '#5e5050', 1.2);
      k.cut([[tx + 9, base - 32, 1], [tx + 9, base - 40], [tx + tw / 2 - 2, base - 43], [tx + tw / 2 - 2, base - 32, 1]], DARK, { sh: false, jit: 0.1, o: 0.7 });
      k.raw('</g>');
      at(k, 'church');
      // the churchyard wall, a gate in it
      k.cut([[142, base + 12, 1], [142, base + 4], [146, base + 2], [FXO - 10, base + 2], [FXO - 8, base + 5], [FXO - 8, base + 12, 1]], '#efe8da', { jit: 0.3, so: 0.14 });
      k.cut([[FXO + 8, base + 12, 1], [FXO + 8, base + 5], [FXO + 10, base + 2], [292, base + 2], [296, base + 4], [296, base + 12, 1]], '#efe8da', { jit: 0.3, so: 0.14 });
      at(k, 'wall');
      // a young saguaro on the slope beside the church
      saguaro(k, SAG.x, SAG.base, SAG.s, '#5f9163');
      at(k, 'saguaro');
      // the middle row: neighbours' houses, one stuccoed pink with a turquoise door
      k.torn((x) => hz + 50 + Math.sin(x / 60 + 2) * 2, GROUND_M, { jag: 1.2 });
      gravel(k, 40, 0, W, hz + 56, hz + 84, ['#c8a478', '#ead4ae']);
      house(k, -12, hz + 54, 76, 36, '#c99a72', { wins: [[18, 12, 8, 9], [44, 12, 8, 9]], canale: 60, side: 0 });
      house(k, PINK, hz + 54, 52, 28, '#e6b0a0', { door: [32, 9, '#3f8a92'], wins: [[10, 10, 8, 8]], canale: 8, side: 4, trim: '#3f6a72' });
      house(k, 252, hz + 56, 52, 22, '#cf9e6e', { wins: [[12, 8, 7, 7], [34, 8, 7, 7]], side: 3 });
      at(k, 'mid');
      // the near ground: the dirt lane running up to the church gate, ruts and pebbles, tufts of grass
      k.torn((x) => hz + 82 + Math.sin(x / 80 + 4) * 3, GROUND_N, { jag: 1.3 });
      const lane = [[FXO - 7, base + 12], [FXO + 7, base + 12], [230, 300], [220, 322], [196, 346], [172, 380], [176, 430], [210, 500], [240, 566, 1], [104, 566, 1], [92, 500], [90, 430], [114, 372], [150, 338], [186, 314], [207, 300]];
      k.cut(lane, LANE, { sh: false, jit: 0.6 });
      for (const d of [-0.28, 0.28]) { const L = lane.length, P = []; for (let i = 1; i <= 8; i++) { const a = lane[i], b = lane[L - i]; P.push([(a[0] + b[0]) / 2 + (a[0] - b[0]) * d, (a[1] + b[1]) / 2]); } k.line(P, '#d4b88e', 2.2, { smooth: true, o: 0.7 }); }
      gravel(k, 50, 100, 230, 300, 560, ['#cdb48c', '#f6e8cc'], 2.2);
      gravel(k, 70, 0, W, hz + 92, 560, ['#bd9468', '#e8cba0', '#a87e58'], 2.4);
      tufts(k, 22, 0, W, hz + 94, hz + 330, 1.1, TUFT_T);
      // at night the town's lamps warm the ground a little
      if (k.tod === 'night') { k.glow(196, 330, 270, '#ffb878', 0.2); k.glow(NEAR.x + 36, NEAR.base + 4, 44, '#ffc070', 0.3); }
      for (const [x, y, w, hh, c] of [[136, 318, 12, 6, '#b8885e'], [258, 352, 16, 8, '#a87a54'], [44, 390, 20, 10, '#b8885e'], [330, 420, 22, 10, '#a87a54'], [190, 470, 18, 8, '#c4966a']]) rock(k, x, y, w, hh, c);
      // the palo verde in the near yard: green bark, a lacy crown of tiny leaves
      part(k, 'paloverde', () => {
        const [[bx, by], limbs] = PALO;
        k.line([[bx, by], [bx - 1, by - 22]], PV_BARK, 6.4, { sh: true });
        for (const [mx, my, ex, ey] of limbs) { k.line([[bx, by - 18], [mx, my]], PV_BARK, 4.6, { sh: true }); k.line([[mx, my], [(mx + ex) / 2 + (my - ey) * 0.06, (my + ey) / 2], [ex, ey]], PV_BARK, 2.8, { smooth: true }); }
        k.line([[bx - 3, by], [bx - 2, by - 26]], mix(PV_BARK, '#fffaf0', 0.3), 1.2, { o: 0.7 });
        for (const [wd, segs] of PV_TWIGS) strokes(k, segs, PV_BARK, wd);
        // a faint veil of leaf behind the twigs, broken up so the sky shows through
        for (let i = 0; i < PV_LEAF.length; i += 40) { const [x, y] = PV_LEAF[i]; k.blob(x, y, 10, 6, PV, { n: 7, lump: 0.35, sh: false, o: 0.3 }); }
        strokes(k, PV_LEAF.filter((_, i) => i % 3 !== 0).map((P) => [P]), PV, 2.6);
        strokes(k, PV_LEAF.filter((_, i) => i % 3 === 0).map((P) => [P]), PV_L, 2.2);
      });
      at(k, 'paloverde');
      // the neighbour's adobe across the lane: viga ends, a turquoise door, a chile ristra, a lantern
      const N = NEAR;
      k.cut([[240, 342, 1], [240, 330], [243, 327], [N.x, 327], [N.x, 342, 1]], '#cf9a68', { jit: 0.4, so: 0.14 });
      house(k, N.x, N.base, N.w, N.hh, '#c98d5e', { wins: [[48, 11, 9, 10], [76, 11, 9, 10]], canale: 6, trim: '#3f6a72' });
      k.rect(N.x + 14, N.base - 27, 14, 27, '#3f8a92', { jit: 0.3, so: 0.14 });
      k.line([[N.x + 21, N.base - 26], [N.x + 21, N.base - 1]], '#2f6a72', 0.8);
      k.line([[N.x + 25, N.base - 13], [N.x + 24, N.base - 13]], '#e8d8a0', 1.4);
      k.rect(N.x + 12, N.base - 30, 18, 3, '#7a5a3e', { jit: 0.2, so: 0.12 });
      if (k.lit) { k.glow(N.x + 35, N.base - 24, 22, k.m.glow, 0.6); k.dot(N.x + 35, N.base - 24, 2.2, '#ffe39a', { raw: true }); }
      k.rect(N.x + 33.4, N.base - 27, 3.4, 5, k.lit ? '#ffe39a' : '#3b3f45', { raw: k.lit, sh: false, jit: 0.1 });
      at(k, 'near');
      // a velvet mesquite by the lane, then yard plants: prickly pear, agave, chamisa
      part(k, 'mesq', () => mesquite(k, 226, 318, 0.8, 9));
      part(k, 'chamisa', () => { for (const [x, y, rx, ry] of YARD.cham) shrub(k, x, y, rx, ry, CHAM, CHAM_L); });
      at(k, 'chamisa');
      for (const [x, y, s] of YARD.agaves) agave(k, x, y, s);
      for (const [x, y, s] of YARD.pears) pear(k, x, y, s);
      // fishhook barrel cactus: ribbed, leaning south, a crown of yellow fruit
      for (const [x, y, r] of YARD.barrels) {
        k.blob(x, y - r, r, r * 1.15, '#6f9a68', { n: 10, lump: 0.04, so: 0.16 });
        strokes(k, [-2, -1, 0, 1, 2].map((i) => [[x + i * r * 0.34, y - r * 2.1], [x + i * r * 0.44, y - r], [x + i * r * 0.36, y]]), '#4f7a4a', 0.8);
        strokes(k, [[[x - r * 0.3, y - r * 2.1]], [[x, y - r * 2.25]], [[x + r * 0.3, y - r * 2.1]]], '#f0c43a', r * 0.32);
      }
      at(k, 'yard');
      at(k, 'farolitos');
    },
    seasons: {
      // winter: snow on the high peaks, the cottonwoods and the mesquite bare, the grass gone to straw, the ground cool;
      // farolitos set out along the roofs, the churchyard wall and the walk (lit at dusk and night)
      winter: {
        map: { [COT]: '#bcae98', [COT_L]: '#c8bca8', [PV]: '#a2b082', [PV_L]: '#b4c098', [CHAM]: '#a8a890', [CHAM_L]: '#bcbca6', [TUFT_T]: '#d8c286', [FOOT]: '#c4b49c',
          [GROUND_F]: '#dfcaa8', [GROUND_M]: '#d9c09c', [GROUND_N]: '#d3b792', [LANE]: '#e8d8bc' },
        hide: ['mesq'],
        at: {
          range(k, hz) { capPeaks(k, range, -8, W + 8, hz - 46); capPeaks(k, range, 150, 270, hz - 40, { o: 0.85 }); },
          mesq(k) { bare(k, 226, 318, 34, 1.5, '#6a5646'); },
          church(k) {
            const { tx, tw, base } = CH;
            chOpen(k);
            for (const [i, dx] of [2, 10, 17, 28, 39, 46, 54].entries()) bag(k, tx + tw + dx, base - gableY(dx), i);
            for (const [i, x] of [tx + 2, tx + 12, tx + 25, 222, 235, 250].entries()) bag(k, x, base - (x > 200 ? 30 : 70), i + 7);
            k.raw('</g>');
          },
          wall(k) { for (const [i, x] of [149, 166, 183, 199, 238, 256, 273, 291].entries()) bag(k, x, CH.base + 2, i + 20); },
          mid(k, hz) { for (const [i, dx] of [4, 18, 34, 47].entries()) bag(k, PINK + dx, hz + 26, i + 30); },
          // the walk up to the church gate, three on each side
          paloverde(k) { for (const [i, [x, y]] of [[203, 304], [184, 318], [160, 336], [229, 304], [221, 320], [205, 340]].entries()) bag(k, x, y, i + 40); },
          near(k) { for (const [i, dx] of [4, 21, 33, 55, 68, 86].entries()) bag(k, NEAR.x + dx, NEAR.base - NEAR.hh, i + 50); },
        },
      },
      // spring: the palo verde a cloud of gold, the prickly pear in yellow flower, Mexican gold poppies and lupine
      spring: {
        map: { [MESQ]: '#86a85a', [MESQ_L]: '#9cba6a', [PV]: '#f0cc32', [PV_L]: '#f6dc62', [PV_BARK]: '#98b464', [COT]: '#a8c862', [COT_L]: '#b8d474', [TUFT_T]: '#9aaa52', [CHAM]: '#a4b28a', [GROUND_N]: '#d7b282' },
        at: {
          paloverde(k) { strokes(k, PV_LEAF.filter((_, i) => i % 2).map(([x, y]) => [[x + k.J(3), y + k.J(2)]]), '#fbe88a', 2.8); strokes(k, scatter(k, 26, -8, 130, 330, 344), '#f2cc32', 2.2); },
          yard(k, hz) {
            for (const [x, y, s] of YARD.pears) for (const [px, py] of padTops(x, y, s).slice(0, 4)) { k.blob(px, py - 1, 2.4 * s, 2 * s, '#f6d23a', { n: 7, so: 0.14 }); k.dot(px, py - 1, 0.8 * s, '#c8a01e'); }
            const pops = [];
            for (const [cx, cy, n, sp] of [[94, 352, 7, 18], [226, 314, 5, 10], [90, 326, 6, 14], [300, 350, 6, 14], [30, 372, 8, 22], [228, 380, 6, 16], [60, 420, 8, 20], [330, 400, 6, 16], [250, 300, 4, 8], [290, 460, 7, 18]]) for (let i = 0; i < n; i++) pops.push([cx + k.J(sp), cy + k.J(4)]);
            dotFlowers(k, pops, 2.3, ['#f2a024', '#f6bc3a', '#f2a024'], '#c87818');
            lupines(k, [[124, 338], [236, 318], [80, 330], [312, 352], [44, 378], [216, 392], [70, 434], [344, 404], [40, 470], [280, 450], [128, 342], [240, 320], [84, 333], [316, 355], [48, 381], [220, 395]], 12);
            strokes(k, scatter(k, 26, 0, W, hz + 2, hz + 12), '#f0b030', 2.4, 0.9);
          },
        },
      },
      // summer: the monsoon: a thunderhead over the range, a rain shaft falling far off, red saguaro fruit, ripening tunas
      summer: {
        map: { [TUFT_T]: '#8fa050', [CHAM]: '#9cae84' },
        at: {
          back(k, hz) {
            if (k.tod === 'dawn') return; // monsoon storms build in the afternoon
            // a far storm building over the range on the left, clear of the tower and the feeder
            const cx = 80, b = hz - 50;
            k.raw(`<g transform="translate(${cx} ${b}) scale(.68) translate(${-cx} ${-b})">`);
            stormCloud(k, hz, cx, b);
            k.raw('</g>');
          },
          saguaro(k) { for (const [tx, ty] of sagTips(SAG.x, SAG.base, SAG.s)) for (const dx of [-1.6, 0.4, 2]) { k.blob(tx + dx, ty - 1 - Math.abs(dx) * 0.3, 1.6, 1.3, '#c8302a', { n: 6, sh: false }); } k.dot(SAG.x + 3, SAG.base - 46, 1.2, '#d84a3a'); },
          yard(k) { for (const [x, y, s] of YARD.pears) for (const [px, py] of padTops(x, y, s).slice(0, 4)) { k.blob(px - 2 * s, py, 1.8 * s, 2.4 * s, '#a8285a', { n: 7, so: 0.14 }); k.blob(px + 2 * s, py + 0.6, 1.6 * s, 2.2 * s, '#c83a5a', { n: 7, sh: false }); } },
        },
      },
      // fall: the chamisa in yellow bloom, the far cottonwoods turning gold, fresh red ristras drying on the walls
      fall: {
        map: { [CHAM]: '#d8b032', [CHAM_L]: '#f0d050', [COT]: '#e0b03a', [COT_L]: '#ecc450', [TUFT_T]: '#c8a85a', [PV]: '#a6b670', [MESQ]: '#a4a05a', [MESQ_L]: '#b4ae66' },
        hide: ['chamisa'],
        at: {
          // the chile harvest: fresh ristras on the neighbours' walls, a tarp of chiles drying on the low wall
          near(k, hz) {
            ristra(k, PINK + 18, hz + 28, 9, '#d0342a'); ristra(k, PINK + 44, hz + 28, 8, '#c42e26');
            ristra(k, 266, hz + 36, 7, '#d0342a'); ristra(k, 30, hz + 20, 8, '#c42e26');
            k.rect(244, 322, 46, 5, '#c8b48a', { jit: 0.3, so: 0.12 });
            for (let i = 0; i < 9; i++) k.blob(247 + i * 5, 322.6, 2.8, 1.5, i % 2 ? '#c8302a' : '#d84a30', { n: 6, so: 0.14 });
          },
          // chamisa (rabbitbrush) in full gold bloom, the shrubs bigger and brighter than any other month
          chamisa(k) {
            for (const [x, y, rx, ry] of YARD.cham) shrub(k, x, y, rx * 1.4, ry * 1.55, '#d4ac30', '#f2d456');
            for (const [x, y, rx] of [[170, 318, 10], [112, 348, 11], [330, 362, 12], [10, 332, 11], [256, 306, 8]]) shrub(k, x, y, rx, rx * 0.7, '#d8b032', '#f0d050');
          },
        },
      },
    },
    fx: { spring: { kind: 'petal', n: 12, cols: ['#f2cc32', '#f6dc62', '#e8b820'] }, summer: null, winter: null, fall: { kind: 'leaf', n: 5, cols: ['#e0b03a', '#ecc450', '#d8a028'] } },
  };

  // ───────────── cottonwood creek ─────────────
  const C_HZ = 236;
  const SKYI = '#a3a2be', SKYI_D = '#8e8cae', OAKB = '#8c9486', PINEB = '#72847c', HILL = '#aeae88', HILL_L = '#c2c09c', HILL_D = '#76825e';
  const SLOPE = '#cdb088', FLOOD = '#cfb484', BANK = '#dabf90', SAND = '#ead6aa', SAGE = '#aeb08a', SAGE_D = '#959a76', BED = '#f0e4c4';
  // the foothill's ridge line, and its height at x
  const HP = [[-10, 199], [12, 193], [34, 195], [56, 202], [78, 211], [98, 221], [114, 231], [130, C_HZ + 4]];
  const hillY = (x) => { for (let i = 1; i < HP.length; i++) if (HP[i][0] >= x) { const [x0, y0] = HP[i - 1], [x1, y1] = HP[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); } return C_HZ + 20; };
  const COTC = '#6f9a4a', COTC_L = '#88b05a', COTC_D = '#5a8440', SYC = '#8cb064', SYC_L = '#a2c272';
  const WATER = '#7ea8b6', WATER_L = '#b8d4d8', REFL = '#4e6a50', DW = '#7a9a52', GRASS = '#9aa266', GRASS_L = '#b4b47a', FGRASS = '#9a9c72';
  const skyI = (x) => C_HZ - 14 - 46 * g(x, 60, 44) - 56 * g(x, 128, 30) - 34 * g(x, 196, 30) - 20 * g(x, 296, 70) - 8 * g(x, 372, 30)
    - 10 * g(x, 36, 9) - 8 * g(x, 150, 8) - 6 * g(x, 92, 7) + Math.sin(x / 9) * 1.6 + Math.sin(x / 21 + 1) * 2.6 - Math.abs(((x / 13) % 2) - 1) * 7;
  // the gullies down the range's face: [x, direction, length]
  const GULLY = [[60, -1, 30], [60, 1, 34], [36, 1, 22], [128, -1, 36], [128, 1, 30], [104, 1, 18], [196, -1, 24], [196, 1, 26], [150, 1, 18], [296, -1, 22], [296, 1, 20]];
  const gullyPts = (gx, dir, len) => { const y0 = skyI(gx) + 3, P = []; for (let i = 0; i <= 4; i++) { const t = i / 4; P.push([gx + dir * len * t * 0.9 + Math.sin(t * 4 + gx) * 1.6, y0 + len * t]); } return P; };
  // a band of forest (or snow) from the ridge down to a ragged lower edge, wherever the ridge rises above it
  const band = (k, lvl, col, o) => {
    let seg = [];
    const flush = () => { if (seg.length > 2) k.cut([...seg, ...seg.map(([x]) => [x, lvl(x)]).reverse()], col, { jit: 0.3, sh: false, o }); seg = []; };
    for (let x = -8; x <= W + 8; x += 3) { const y = skyI(x); if (y < lvl(x) - 1) seg.push([x, y - 0.3]); else flush(); }
    flush();
  };
  const OAK_LV = (x) => C_HZ - 44 + Math.sin(x / 19) * 5 + Math.sin(x / 7 + 1) * 3 + Math.max(0, Math.sin(x / 11 + 2)) ** 3 * 9;
  const PINE_LV = (x) => C_HZ - 70 + Math.sin(x / 15 + 1) * 5 + Math.sin(x / 6) * 3 + Math.max(0, Math.sin(x / 9)) ** 4 * 10;
  // snow lying along the ridge and down the gullies: thin on the crest, thicker in the hollows, none on the lower slopes
  const snowRidge = (k, top, gl = 1, o) => {
    band(k, (x) => Math.min(top + 4, skyI(x) + 2 + (top - skyI(x)) * 0.32 + Math.sin(x / 5) * 1.2 + Math.max(0, Math.sin(x / 8 + 1)) ** 3 * 4), snowCol(k), o);
    for (const [gx, dir, len] of GULLY) {
      if (skyI(gx) > top - 4) continue;
      const P = gullyPts(gx, dir, len * gl * 0.8), wd = (t) => 3.2 * (1 - t) + 0.4;
      k.cut([...P.map(([x, y], i) => [x - wd(i / 4), y]), ...P.slice().reverse().map(([x, y], i) => [x + wd(1 - i / 4), y])], snowCol(k), { jit: 0.2, sh: false, o: (o || 1) * 0.92 });
    }
  };
  // the creek's centre line and half-width: out from behind the trees, down to the left, then across in front of the
  // bosque and away under the right edge (a ground ribbon: its across-width is squashed where it runs sideways)
  const CK = [[205, 245, 0.5], [186, 252, 3.4], [160, 261, 5.4], [128, 272, 7.6], [116, 284, 11], [140, 295, 13], [196, 302, 18], [262, 308, 15], [330, 317, 22], [410, 328, 26]];
  const ckN = CK.map((p, i) => { const a = CK[Math.max(0, i - 1)], b = CK[Math.min(CK.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); return [-dy / L, dx / L]; });
  // f: width factor; sh: shift across the stream (negative toward the far bank)
  const ribbon = (k, f, col, o, sh = 0, raw = false) => {
    const side = (s) => CK.map(([x, y, w], i) => { const [nx, ny] = ckN[i], d = w * (sh + s * f); return [x + nx * d, y + ny * d * SQ]; });
    const far = side(1), near = side(-1).reverse();
    far[0][2] = 1; near[near.length - 1][2] = 1;
    k.cut([...far, ...near], col, { sh: false, jit: 0.3, o, raw });
  };
  const SQ = 0.7;
  // which side of the ribbon is the far bank (up the picture) along the sideways run
  const FAR = (() => { const [x, y, w] = CK[7], [nx, ny] = ckN[7]; return ny * w > 0 ? -1 : 1; })();
  const edge = (s, f = 1) => CK.map(([x, y, w], i) => { const [nx, ny] = ckN[i]; return [x + nx * w * f * s, y + ny * w * f * s * SQ]; });
  const ckPt = (t) => { const u = t * (CK.length - 1), i = Math.min(CK.length - 2, Math.floor(u)), v = u - i, [x0, y0, w0] = CK[i], [x1, y1, w1] = CK[i + 1]; return [x0 + (x1 - x0) * v, y0 + (y1 - y0) * v, w0 + (w1 - w0) * v, Math.atan2(y1 - y0, x1 - x0)]; };
  // glints and riffles: short curved ripples bowing downstream along the flow
  const glints = (k, n, col, o, spread = 0.7, len = 1, w = 1, raw = false, t0 = 0.08, t1 = 0.98) => strokes(k, Array.from({ length: n }, () => {
    const [x, y, ww, a] = ckPt(t0 + k.rnd() * (t1 - t0)), off = k.J(ww * spread), l = Math.min(7, ww * len * (0.4 + k.rnd() * 0.5)), ca = Math.cos(a), sa = Math.sin(a), b = l * 0.32;
    return [-1, -0.5, 0, 0.5, 1].map((u) => { const d = off - b * (1 - u * u); return [x + ca * l * u - sa * d, y + sa * l * u + ca * d * SQ]; });
  }), col, w, o, raw);
  // the far bank's trees mirrored in the water: short dark streaks hanging down from the far edge
  const mirrorStreaks = (k, col, o) => { const segs = [[], []]; for (let i = 0; i < 30; i++) { const t = 0.4 + k.rnd() * 0.58, [x, y, w] = ckPt(t), [nx, ny] = ckN[Math.round(t * (CK.length - 1))]; if (x > 222 && x < 246) continue; const fx = x + nx * w * FAR * 0.8, fy = y + ny * w * FAR * 0.8 * SQ, l = w * (0.2 + k.rnd() * 0.5) * SQ; segs[i % 2].push([[fx, fy], [fx + k.J(0.8), fy + l]]); } strokes(k, segs[0], col, 2.8, o); strokes(k, segs[1], col, 1.6, o * 0.8); };
  const NB = CK.slice(4).map(([x, y, w], j) => { const [nx, ny] = ckN[j + 4]; return [x + nx * w * 1.2 * -FAR, y + ny * w * 1.2 * -FAR * SQ]; });
  // the water: a ribbon, sandy point bars on the inside of the bends, patches of sky sheen drifting along the flow,
  // the far bank mirrored in streaks
  const SHEEN = [[0.12, 0.1, 0.9], [0.3, -0.3, 1.1], [0.47, 0.25, 1.4], [0.6, -0.2, 1.2], [0.74, 0.3, 1.6], [0.88, -0.1, 1.3], [0.97, 0.2, 1.1]];
  const sheens = (k, f, col, o, sc = 1) => { for (const [t, off, l] of SHEEN) { const [x, y, w, a] = ckPt(t), ca = Math.cos(a), sa = Math.sin(a), ox = -sa * w * off * f, oy = ca * w * off * f * SQ, L = l * sc; k.cut([[x + ox - ca * w * L, y + oy - sa * w * L, 1], [x + ox, y + oy - w * 0.16 * sc, 0], [x + ox + ca * w * L, y + oy + sa * w * L, 1], [x + ox, y + oy + w * 0.12 * sc, 0]], col, { sh: false, jit: 0.3, o }); } };
  const water = (k, f, col, sheen, refl) => {
    for (const [x, y, rx, ry] of [[134, 278, 13, 4], [190, 258, 9, 2.6], [96, 290, 8, 3], [236, 312, 16, 3.4]]) k.blob(x, y, rx, ry, SAND, { n: 9, sh: false, lump: 0.2 });
    ribbon(k, f, col, 1);
    sheens(k, f, sheen, 0.55);
    mirrorStreaks(k, refl, 0.4);
  };
  // a running creek (winter, spring, fall): the water, its far bank line, glints, moonlight at night, sunset at dusk
  const wet = (k, f, col, sheen, refl, n, gl) => {
    water(k, f, col, sheen, refl);
    k.line(edge(FAR, 1.02 * f).slice(2), '#6e6448', 1.3, { smooth: true, o: 0.55 });
    glints(k, n, gl, 0.8, 0.6 * f, 0.5, 1.15);
    if (k.tod === 'night') {
      ribbon(k, 0.9 * f, '#7a88b0', 0.4, 0, true);
      glints(k, 12, '#c8d2f0', 0.55, 0.6, 0.9, 1.1, true);
      k.glow(318, 316, 34, '#dfe6ff', 0.35);
      strokes(k, [[296, 312, 10], [306, 316, 14], [318, 320, 18], [330, 314, 9], [342, 322, 12], [322, 326, 8]].map(([x, y, l]) => [[x - l / 2, y], [x, y - 0.8], [x + l / 2, y]]), '#f4eed0', 1.5, 0.9, true);
    } else if (k.tod === 'dusk') glints(k, 12, '#ffc890', 0.7, 0.5, 1.2, 1.4);
  };
  const creekRocks = (k) => { for (const t of [0.42, 0.58, 0.7, 0.82]) { const [x, y, w] = ckPt(t); rock(k, x + k.J(w * 0.4), y + 1, w * 0.36, w * 0.18, '#9a948a'); k.line([[x - w * 0.34, y + 2], [x, y + 0.8], [x + w * 0.34, y + 2]], '#f6faf8', 1, { o: 0.9, smooth: true }); } };
  // the summer bed between monsoon storms: pale sand wider than the water ever runs, the far bank's cut face in shade,
  // river cobbles, a damp darker middle and a thin silty trickle left by the last storm
  const dryBed = (k) => {
    ribbon(k, 1.25, BED, 1);
    k.line(edge(FAR, 1.2).slice(1), '#a8906c', 2.4, { smooth: true, o: 0.5 });
    ribbon(k, 0.5, '#dcc8a0', 0.6, 0.1);
    const cob = Array.from({ length: 40 }, () => { const [x, y, w, a] = ckPt(0.1 + k.rnd() * 0.88), d = k.J(w * 1.05); return [[x - Math.sin(a) * d, y + Math.cos(a) * d * SQ]]; });
    strokes(k, cob.filter((_, i) => i % 2), '#b6ab98', 3.4); strokes(k, cob.filter((_, i) => !(i % 2)), '#9c9282', 2.4);
    // a narrow silty trickle down the middle, catching the sky
    const night = k.tod === 'night';
    ribbon(k, 0.26, night ? '#8e96b4' : '#8fa2a4', 0.95, 0.12, night);
    sheens(k, 0.3, night ? '#c8d2f0' : '#dfe4de', 0.7, 0.3);
    glints(k, 6, k.tod === 'dusk' ? '#ffc890' : '#f6f2e6', 0.85, 0.1, 0.5, 0.9, night, 0.4);
  };
  const nearBank = (x) => { if (x <= NB[0][0]) return NB[0][1] + 2 + Math.sin(x / 17) * 2; for (let i = 1; i < NB.length; i++) if (NB[i][0] >= x) { const [x0, y0] = NB[i - 1], [x1, y1] = NB[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0) + 1 + Math.sin(x / 17) * 1.6; } return NB[NB.length - 1][1]; };
  const GALLERY = {
    syc: { x: 102, base: C_HZ + 32, crown: [[74, 196, 13], [96, 186, 15], [120, 192, 13], [86, 210, 11], [112, 206, 12], [136, 204, 9], [62, 208, 9]] },
    cot: { x: 172, base: C_HZ + 26, crown: [[132, 204, 17], [150, 184, 19], [176, 172, 20], [202, 182, 18], [216, 202, 15], [140, 222, 13], [166, 202, 17], [194, 206, 16], [120, 216, 11], [186, 160, 13], [160, 164, 12], [222, 218, 10], [208, 168, 11]] },
    cot2: { x: 230, base: C_HZ + 18, crown: [[218, 214, 11], [234, 204, 12], [248, 216, 10], [228, 224, 9]] },
  };
  // the bosque on the far bank, kept low (crowns below y 262, under the feeder): [x, base, size, shape]
  const MESQS = [[252, 290, 0.62, 1], [284, 292, 0.9, 2], [322, 296, 0.74, 3], [356, 291, 1.02, 4], [386, 299, 0.7, 5]];
  const DWT = { x: 46, base: 340 };
  const FAR_SAG = [[262, 0.15], [306, 0.19], [366, 0.16]];
  const slope = (x) => C_HZ - 10 + Math.sin(x / 40) * 3 - 8 * g(x, 330, 50) + Math.sin(x / 11) * 1;
  // a big tree's crown cut in clumps, a few lighter glints
  const clumps = (k, spots, cols, glint) => {
    spots.forEach(([x, y, r], i) => k.blob(x, y, r, r * 0.72, cols[i % cols.length], { n: 9, lump: 0.22, so: 0.12, sh: r > 16 }));
    strokes(k, spots.flatMap(([x, y, r]) => [[[x - r * 0.4, y - r * 0.3]], [[x + r * 0.2, y - r * 0.42]], [[x + r * 0.5, y - r * 0.05]], [[x - r * 0.1, y + r * 0.1]]]), glint, 2.4, 0.85);
  };
  // a Fremont cottonwood: a short furrowed grey trunk forking into a few long spreading limbs
  const cotTrunk = (k, T, sc, col) => {
    const { x, base } = T, s = sc;
    k.cut([[x - 6 * s, base + 1, 1], [x - 4 * s, base - 16 * s], [x - 10 * s, base - 34 * s], [x - 22 * s, base - 52 * s, 1], [x - 15 * s, base - 52 * s], [x - 2 * s, base - 34 * s], [x + 3 * s, base - 46 * s], [x + 18 * s, base - 64 * s, 1], [x + 23 * s, base - 62 * s], [x + 7 * s, base - 36 * s], [x + 5 * s, base - 16 * s], [x + 8 * s, base + 1, 1]], col, { jit: 0.3, so: 0.18 });
    strokes(k, [[[x - 2 * s, base - 3], [x - 1 * s, base - 28 * s]], [[x + 2.4 * s, base - 2], [x + 2 * s, base - 22 * s]]], mix(col, '#2a1e18', 0.35), 0.9, 0.7);
    k.line([[x - 18 * s, base - 50 * s], [x - 34 * s, base - 70 * s], [x - 42 * s, base - 74 * s]], col, 2.2 * s, { smooth: true });
    k.line([[x + 20 * s, base - 62 * s], [x + 34 * s, base - 80 * s], [x + 44 * s, base - 84 * s]], col, 2 * s, { smooth: true });
    k.line([[x, base - 40 * s], [x + 4 * s, base - 84 * s]], col, 2 * s, { smooth: true });
  };
  // an Arizona sycamore: a white, mottled trunk leaning and forking
  const sycTrunk = (k) => {
    const { x, base } = GALLERY.syc, B = '#efebe0';
    k.cut([[x - 3, base + 1, 1], [x - 5, base - 14], [x - 12, base - 30], [x - 22, base - 42, 1], [x - 18, base - 44], [x - 8, base - 33], [x - 1, base - 27], [x + 6, base - 40], [x + 14, base - 52, 1], [x + 17, base - 50], [x + 4, base - 22], [x + 4, base - 12], [x + 5, base + 1, 1]], B, { jit: 0.3, so: 0.2 });
    strokes(k, [[[x - 2, base - 8]], [[x - 9, base - 28]], [[x + 6, base - 34]], [[x + 1, base - 18]], [[x - 15, base - 38]]], '#aab296', 2.8, 0.9);
    strokes(k, [[[x - 13, base - 34]], [[x + 2, base - 4]], [[x + 10, base - 44]]], '#d0c4a2', 2, 0.9);
    k.line([[x - 20, base - 42], [x - 30, base - 54]], B, 1.6); k.line([[x + 14, base - 51], [x + 22, base - 60]], B, 1.4); k.line([[x - 6, base - 33], [x - 2, base - 58]], B, 1.6);
  };
  const desertWillow = (k) => {
    const { x, base } = DWT;
    for (const [ex, ey] of [[-26, -40], [-6, -56], [14, -50], [34, -36]]) k.line([[x, base], [x + ex * 0.4, base + ey * 0.5], [x + ex, base + ey]], '#6e5a48', 2, { smooth: true, sh: true });
    for (let i = 0; i < 20; i++) { const a = -Math.PI * (0.06 + k.rnd() * 0.88), d = 14 + k.rnd() * 28; leafCut(k, x + Math.cos(a) * d * 1.2, base - 32 + Math.sin(a) * d * 0.72, 13 + k.rnd() * 3, -125 + k.rnd() * 70, i % 2 ? DW : mix(DW, '#c8d08a', 0.25), null, 0.15, { sh: i % 6 === 0, so: 0.1 }); }
  };
  const dwBlooms = (k, col, n) => { const { x, base } = DWT, P = Array.from({ length: n }, () => { const a = -Math.PI * (0.1 + k.rnd() * 0.8), d = 14 + k.rnd() * 26; return [x + Math.cos(a) * d * 1.2, base - 32 + Math.sin(a) * d * 0.72]; }); strokes(k, P.map(([bx, by]) => [[bx - 0.8, by], [bx + 0.8, by]]), col, 3.8); strokes(k, P.map(([bx, by]) => [[bx + 0.7, by]]), '#f6e0a0', 1.4); };
  // deer grass clumps, all drawn as two paths (dark blades, light blades)
  const grassClumps = (k, list, col, light) => {
    const blade = (x, y, a, l) => { const r = a * Math.PI / 180; return [[x, y], [x + Math.sin(r) * l * 0.55, y - Math.cos(r) * l * 0.75], [x + Math.sin(r) * l * 1.05, y - Math.cos(r) * l * 0.82 + l * 0.18]]; };
    strokes(k, list.flatMap(([x, y, s]) => [-64, -40, -18, 4, 26, 48, 68].map((a) => blade(x, y, a, (20 - Math.abs(a) * 0.1) * s))), col, 1.5);
    strokes(k, list.flatMap(([x, y, s]) => [-52, -28, -6, 14, 38, 58].map((a) => blade(x, y, a, (18 - Math.abs(a) * 0.1) * s))), light, 1.15);
  };
  // creosote bush: an open fan of thin grey stems, small dark olive leaf clusters at the tips
  const CREO = '#6f7a3c', CREO_L = '#8e9a4c';
  const CREOS = [[24, 334, 0.9], [262, 340, 0.8], [104, 478, 1.3], [334, 474, 1.3], [16, 452, 1.1], [222, 536, 1.2], [372, 548, 1]];
  const creoTips = (x, y, s) => [-38, -22, -8, 6, 20, 34].map((a, i) => { const r = a * Math.PI / 180, l = (16 + (i % 3) * 4) * s; return [x + Math.sin(r) * l, y - Math.cos(r) * l]; });
  const creosote = (k) => {
    strokes(k, CREOS.flatMap(([x, y, s]) => creoTips(x, y, s).map(([tx, ty]) => [[x, y], [tx, ty]])), '#7c7262', 0.9);
    const L = CREOS.flatMap(([x, y, s]) => creoTips(x, y, s).flatMap(([tx, ty]) => [[[tx, ty]], [[x + (tx - x) * 0.66 + 1.5 * s, y + (ty - y) * 0.66]], [[x + (tx - x) * 0.82 - 1.6 * s, y + (ty - y) * 0.85]]]));
    strokes(k, L.filter((_, i) => i % 3), CREO, 4.4); strokes(k, L.filter((_, i) => !(i % 3)), CREO_L, 3.4);
  };
  const GRASSES = [[96, 312, 0.8], [176, 322, 0.9], [276, 330, 0.9], [10, 318, 1], [236, 344, 1.1], [28, 400, 1.5], [300, 390, 1.5], [366, 452, 1.7], [64, 488, 1.8], [252, 520, 1.6], [170, 430, 1.4]];
  const COBBLES = [[150, 318, 9], [220, 330, 11], [300, 340, 10], [74, 352, 10], [120, 440, 16], [214, 456, 18], [60, 540, 18], [310, 500, 20]];
  const creekView = {
    R: { hz: C_HZ, sky: ['#7cb6da', '#a0cde4', '#cfe2df', '#eee6cc'], skyMix: ['#f0b98a', 0.06], clouds: 1, sunX: 312, sunY: 74, dawnX: 320, duskX: 70 },
    scene(k, R) {
      const hz = R.hz;
      // the sky island: desert on its foot, oak woodland higher up, a dark cap of pine forest on the summit ridge
      const prof = []; for (let x = -8; x <= W + 8; x += 4) prof.push([x, skyI(x)]);
      k.poly([...prof, [W + 8, hz + 8], [-8, hz + 8]], SKYI, { jit: 0.3, so: 0.06 });
      for (const [px, dir, len] of GULLY) { const P = gullyPts(px, dir, len); k.poly([...P, ...P.slice().reverse().map(([x, y], i) => [x + dir * (6 - i * 1.2), y + 2])], SKYI_D, { sh: false, jit: 0.3, o: 0.6 }); }
      part(k, 'woods', () => {
        band(k, OAK_LV, OAKB, 0.9);
        strokes(k, scatter(k, 50, 0, W, hz - 96, hz - 34).filter(([[x, y]]) => y > skyI(x) + 3 && y < OAK_LV(x) - 1), mix(OAKB, '#4a5a4a', 0.3), 2.4, 0.7);
        band(k, PINE_LV, PINEB);
        strokes(k, scatter(k, 50, 0, W, hz - 110, hz - 60).filter(([[x, y]]) => y > skyI(x) + 3 && y < PINE_LV(x) - 1), mix(PINEB, '#2e3e3a', 0.35), 2.2, 0.6);
      });
      at(k, 'range');
      // the desert slope on the right, saguaros standing on it
      k.cut([[200, hz + 12], ...Array.from({ length: 26 }, (_, i) => { const x = 200 + i * 8; return [x, slope(x)]; }), [W + 8, hz + 12]], SLOPE, { jit: 0.4, so: 0.06 });
      strokes(k, scatter(k, 24, 210, W, hz - 12, hz + 4), '#9c9c72', 2.6, 0.8);
      for (const [x, s] of FAR_SAG) saguaro(k, x, slope(x) + 5, s, '#6f9a6a');
      // a rounded grey-green foothill on the left: oak and juniper dotted over it, a lit shoulder, pale granite boulders
      k.cut([[-10, hz + 22, 1], ...HP, [136, hz + 22, 1]], HILL, { jit: 0.5, so: 0.12 });
      k.cut([...HP.slice(0, 4), [60, 207], [34, 203], [10, 206], [-10, 212]], HILL_L, { sh: false, jit: 0.4, o: 0.7 });
      const hd = scatter(k, 70, -8, 128, 194, hz + 14).filter(([[x, y]]) => y > hillY(x) + 3);
      strokes(k, hd.filter((_, i) => i % 3), HILL_D, 4, 0.8);
      strokes(k, hd.filter((_, i) => !(i % 3)), mix(HILL_D, HILL, 0.4), 3, 0.9);
      for (const [x, y, rx] of [[30, 218, 6], [98, 238, 4.4]]) k.blob(x, y, rx, rx * 0.5, '#c4c0ac', { n: 7, sh: false, lump: 0.2 });
      at(k, 'wall');
      // the floodplain, far cottonwoods along the water upstream
      k.torn((x) => hz + 6 + Math.sin(x / 70) * 1.6, FLOOD, { jag: 1, so: 0.08 });
      for (const [x, y, rx] of [[150, hz + 22, 30], [20, hz + 30, 26], [236, hz + 16, 24], [92, hz + 34, 20], [350, hz + 14, 30]]) k.blob(x, y, rx, rx * 0.2, SAGE, { n: 9, lump: 0.25, sh: false, o: 0.55 });
      strokes(k, scatter(k, 34, 0, W, hz + 10, hz + 40), SAGE_D, 2.6, 0.7);
      for (const [x, y, w, hh] of [[118, hz + 12, 12, 6], [6, hz + 16, 10, 5], [40, hz + 14, 8, 4]]) rock(k, x, y, w, hh, '#ab9d86');
      part(k, 'farTrees', () => { for (const [x, r] of [[196, 8], [208, 10], [250, 8], [264, 10], [280, 8], [300, 9]]) k.blob(x, hz + 6 - r * 0.6, r, r * 0.8, x % 3 ? COTC : COTC_L, { n: 9, lump: 0.14, so: 0.08 }); });
      at(k, 'farTrees');
      // the mesquite bosque on the far bank: low velvet mesquites, many-trunked and spreading
      part(k, 'bosque', () => { for (const [x, y, s, v] of MESQS) mesquite(k, x, y, s, v); });
      at(k, 'bosque');
      // the gallery forest along the creek: an Arizona sycamore against the red rock, two Fremont cottonwoods
      sycTrunk(k);
      part(k, 'sycamore', () => clumps(k, GALLERY.syc.crown, [SYC, SYC_L], mix(SYC_L, '#f0f0c0', 0.3)));
      at(k, 'sycamore');
      cotTrunk(k, GALLERY.cot2, 0.62, '#8e8270');
      cotTrunk(k, GALLERY.cot, 1, '#8a7e6c');
      part(k, 'cottonwood', () => { clumps(k, GALLERY.cot2.crown, [COTC_L, COTC], mix(COTC_L, '#e8f0a0', 0.3)); clumps(k, GALLERY.cot.crown, [COTC, COTC_L, COTC_D], mix(COTC_L, '#e8f0a0', 0.3)); });
      at(k, 'cottonwood');
      // the creek: a sandy margin, the water with the far bank's trees mirrored dark in it and the sky in its middle
      part(k, 'creek', () => dryBed(k));
      at(k, 'creek');
      // seep willow where the creek comes out from under the cottonwoods
      shrub(k, 212, 251, 12, 6.4, '#7f9a5a', '#98b06a'); shrub(k, 194, 254, 7, 4, '#88a262', '#9cb46e');
      // the near bank: sand and river cobbles, deer grass, seep willow, a desert willow leaning in from the left
      k.torn(nearBank, BANK, { jag: 1.4 });
      for (const [x, y, rx, c] of [[70, 470, 70, SAND], [300, 520, 80, SAND], [200, 336, 60, SAND], [330, 440, 60, '#c9a676'], [40, 540, 50, '#c9a676'], [150, 500, 46, SAGE], [60, 330, 44, '#c9a676']]) k.blob(x, y, rx, rx * 0.22, c, { n: 10, lump: 0.25, sh: false, o: c === SAND ? 0.7 : 0.45 });
      strokes(k, Array.from({ length: 34 }, () => { const x = k.rnd() * W, y = nearBank(x) + 3 + k.rnd() * 4; return [[x, y]]; }), '#9a8e7a', 4.4, 0.9);
      strokes(k, Array.from({ length: 30 }, () => { const x = k.rnd() * W, y = nearBank(x) + 3 + k.rnd() * 5; return [[x, y]]; }), '#c8bca4', 3.4);
      gravel(k, 90, 0, W, 310, 560, ['#a89a80', '#ece2c4', '#8a8270'], 2.6);
      // the last flood's wrack line: a drift of twigs and dry leaves along the bank, and ripples left in the sand
      strokes(k, Array.from({ length: 30 }, (_, i) => { const x = 4 + k.rnd() * 386, y = nearBank(x) + 11 + k.rnd() * 9, a = k.J(1.2), l = 2 + k.rnd() * 5; return [[x - Math.cos(a) * l, y - Math.sin(a) * l], [x + Math.cos(a) * l, y + Math.sin(a) * l]]; }), '#8a7458', 1.1, 0.65);
      strokes(k, Array.from({ length: 16 }, (_, i) => { const x = 10 + k.rnd() * 370, y = 360 + k.rnd() * 190, l = 10 + k.rnd() * 14; return [[x - l, y], [x - l * 0.3, y - 1.4], [x + l * 0.4, y], [x + l, y - 1]]; }), mix(BANK, '#5a4a30', 0.22), 1, 0.6);
      tufts(k, 26, 0, W, 314, 560, 1.2, FGRASS);
      for (const [x, y, w] of COBBLES) { rock(k, x, y, w, w * 0.52, (x | 0) % 3 ? '#a49a8c' : '#b8ac98'); k.line([[x - w * 0.3, y - w * 0.36], [x + w * 0.1, y - w * 0.46]], '#e8e2d4', 1, { o: 0.7 }); }
      for (const [x, y, rx, ry] of [[372, 340, 18, 13], [214, 322, 12, 8], [146, 336, 9, 6]]) shrub(k, x, y, rx, ry, '#7f9a5a', '#98b06a');
      creosote(k);
      at(k, 'creosote');
      pear(k, 318, 340, 0.75);
      // a sycamore limb brought down by a flood, bleached on the cobble bar
      k.line([[150, 478], [196, 468], [252, 474]], '#d8d0c0', 6, { smooth: true, sh: true });
      k.line([[196, 468], [214, 452], [222, 446]], '#d8d0c0', 3, { smooth: true }); k.line([[236, 472], [250, 460]], '#d8d0c0', 2.2);
      k.line([[156, 476], [240, 472]], '#b8ae9c', 1.2, { o: 0.7 });
      part(k, 'willow', () => desertWillow(k));
      at(k, 'willow');
      part(k, 'grass', () => grassClumps(k, [...GRASSES, ...[128, 170, 236, 300, 356].map((x) => [x, nearBank(x) + 3, 0.8])], GRASS, GRASS_L));
      at(k, 'near');
    },
    seasons: {
      // winter: the sycamore stark white and bare, the cottonwoods bare grey, snow on the high peaks, the creek clear
      winter: {
        map: { [MESQ]: '#868a6c', [MESQ_L]: '#949678', [GRASS]: '#b8a46a', [GRASS_L]: '#c8b47a', [FGRASS]: '#a8966a', [FLOOD]: '#d0bc96', [BANK]: '#dac6a0', [WATER]: '#78aac0', [WATER_L]: '#c0dce6', [DW]: '#9a8a6a', [OAKB]: '#848e88' },
        hide: ['cottonwood', 'sycamore', 'farTrees', 'willow', 'creek'],
        at: {
          range(k, hz) { snowRidge(k, hz - 60); },
          creek(k) { wet(k, 1, WATER, WATER_L, REFL, 10, '#f2f6f4'); creekRocks(k); },
          farTrees(k, hz) { for (const [x, hh] of [[196, 16], [208, 20], [250, 16], [264, 20], [280, 14], [300, 18]]) bare(k, x, hz + 6, hh, 1.4, '#b0a492', 3); },
          sycamore(k) { const { x, base } = GALLERY.syc; bare(k, x - 22, base - 42, 34, 2, '#efebe0'); bare(k, x + 14, base - 50, 30, 1.8, '#e6e2d4'); bare(k, x - 4, base - 54, 26, 1.6, '#efebe0'); for (const [bx, by] of [[84, 192], [112, 188], [98, 178]]) k.dot(bx, by, 1.7, '#8a7a5a'); },
          cottonwood(k) {
            for (const [T, s] of [[GALLERY.cot2, 0.62], [GALLERY.cot, 1]]) { const { x, base } = T; bare(k, x - 22 * s, base - 52 * s, 46 * s, 2.2 * s, '#9e927e'); bare(k, x + 20 * s, base - 62 * s, 40 * s, 2 * s, '#9e927e'); bare(k, x + 2 * s, base - 40 * s, 50 * s, 2.2 * s, '#a49884'); }
          },
          willow(k) { const { x, base } = DWT; for (const [ex, ey] of [[-26, -40], [-6, -56], [14, -50], [34, -36]]) { k.line([[x, base], [x + ex * 0.4, base + ey * 0.5], [x + ex, base + ey]], '#6e5a48', 1.8, { smooth: true }); for (const t of [0.6, 0.9]) k.line([[x + ex * t, base + ey * t], [x + ex * t + 3, base + ey * t - 7]], '#7a6450', 0.8); } for (let i = 0; i < 7; i++) k.line([[x - 22 + i * 7, base - 46 + (i % 2) * 6], [x - 21 + i * 7, base - 34 + (i % 2) * 6]], '#8a7050', 0.9); },
          near(k) { leaves(k, [[60, 322], [150, 332], [290, 338], [40, 420], [250, 470], [330, 400], [110, 500]].flatMap(([x, y]) => [0, 1, 2].map(() => [x + k.J(10), y + k.J(4)])), ['#8a7048', '#a88a5a'], 2.6); },
        },
      },
      // spring: fresh lime leaves, the creek running full and white with snowmelt, desert willow coming into flower
      spring: {
        map: { [COTC]: '#9cc85a', [COTC_L]: '#b4d870', [COTC_D]: '#86b44c', [SYC]: '#a6cc66', [SYC_L]: '#bcda7e', [MESQ]: '#86a05a', [MESQ_L]: '#98b266', [GRASS]: '#9ab25a', [GRASS_L]: '#b0c46c', [FGRASS]: '#92a85a', [FLOOD]: '#c6bc8e', [DW]: '#8aae5a', [WATER]: '#76a6ba' },
        hide: ['creek'],
        at: {
          range(k, hz) { snowRidge(k, hz - 84, 0.6, 0.9); }, // the last snow on the summits and in the high gullies
          creek(k) { wet(k, 1.38, '#76a6ba', '#c4dee4', '#4e6a50', 22, '#fbfdfc'); },
          willow(k) { dwBlooms(k, '#e48ab4', 10); },
          creosote(k) { strokes(k, CREOS.flatMap(([x, y, s]) => creoTips(x, y, s).map(([tx, ty]) => [[tx + 1.6 * s, ty - 0.8]])), '#f2d23a', 2.6); },
          near(k) { const P = []; for (const [x, y, n] of [[300, 350, 5], [130, 330, 4], [250, 340, 4], [340, 420, 6], [80, 470, 5], [200, 400, 5]]) for (let i = 0; i < n; i++) P.push([x + k.J(14), y + k.J(4)]); dotFlowers(k, P, 2, ['#f2a42a', '#f6bc3a'], '#c87818'); },
        },
      },
      // summer: the monsoon: a thunderhead boiling up over the range, everything lush, the creek a sandy bed with a silty trickle
      summer: {
        map: { [COTC]: '#5e9040', [GRASS]: '#8aa456', [GRASS_L]: '#a2b866', [FGRASS]: '#8e9e62', [FLOOD]: '#c4b88c' },
        at: {
          back(k, hz) {
            if (k.tod === 'dawn') return; // monsoon storms build in the afternoon
            const cx = 196, b = hz - 72;
            if (k.tod === 'night') {
              for (const [dx, dy, r] of [[-30, -10, 26], [34, -8, 24], [0, -26, 28]]) k.blob(cx + dx, b + dy, r * 1.3, r * 0.8, '#3a4470', { lump: 0.1, n: 11, sh: false, o: 0.85 });
              k.glow(cx + 24, b + 10, 50, '#e8e4ff', 0.3);
              k.line([[cx + 20, b + 2], [cx + 14, b + 14], [cx + 22, b + 18], [cx + 16, b + 32]], '#fbf6d8', 1.5, { raw: true });
              return;
            }
            for (const [dx, dy, r] of [[-50, -2, 22], [42, -4, 24], [0, -4, 26]]) k.blob(cx + dx, b + dy, r * 1.3, r * 0.6, '#aeaec4', { lump: 0.1, n: 11, so: 0.05 });
            for (const [dx, dy, r] of [[-40, -20, 22], [32, -20, 22], [-10, -42, 25], [14, -60, 20], [-2, -80, 16], [-28, -58, 15], [38, -40, 16]]) k.blob(cx + dx, b + dy, r * 1.1, r * 0.9, '#f8f4ec', { lump: 0.1, n: 9, so: 0.06 });
            for (const [dx, dy, r] of [[-30, -10, 16], [24, -10, 18]]) k.blob(cx + dx, b + dy, r * 1.2, r * 0.5, '#d4cfdc', { lump: 0.1, n: 10, sh: false, o: 0.85 });
          },
          willow(k) { dwBlooms(k, '#d878a8', 16); },
        },
      },
      // late fall: the cottonwoods gold, the sycamore tan, leaves drifting in the low, clear creek
      fall: {
        map: { [COTC]: '#e0b03a', [COTC_L]: '#f0c850', [COTC_D]: '#c89428', [SYC]: '#c8a462', [SYC_L]: '#d8b878', [MESQ]: '#8a9058', [MESQ_L]: '#9a9c64', [GRASS]: '#c4a45e', [GRASS_L]: '#d4b872', [FGRASS]: '#b49a5a', [FLOOD]: '#d0b98c', [DW]: '#b0a050', [WATER]: '#84acb4' },
        hide: ['creek'],
        at: {
          creek(k) {
            wet(k, 1, WATER, WATER_L, REFL, 10, '#f2f6f4'); creekRocks(k);
            for (const t of [0.3, 0.5, 0.66, 0.86]) { const [x, y, w] = ckPt(t); k.blob(x + k.J(w * 0.3), y + w * 0.12, w * 0.55, w * 0.12 + 1.2, SAND, { n: 10, sh: false, o: 0.95 }); }
            strokes(k, Array.from({ length: 18 }, () => { const [x, y, w] = ckPt(0.2 + k.rnd() * 0.78); return [[x + k.J(w * 0.8), y + k.J(w * 0.25)]]; }), '#e8b83a', 2.6);
          },
          near(k) { leaves(k, [[50, 320], [150, 330], [290, 336], [40, 400], [250, 440], [330, 380], [100, 480], [200, 530], [360, 500]].flatMap(([x, y]) => [0, 1, 2, 3].map(() => [x + k.J(12), y + k.J(5)])), ['#e0b03a', '#c8a462', '#d89a30'], 3); },
        },
      },
    },
    fx: { spring: { kind: 'petal', n: 12, cols: ['#fbfaf4', '#f2efe4', '#ffffff'] }, summer: null, winter: null, fall: { kind: 'leaf', n: 12, cols: ['#e0b03a', '#f0c850', '#c8a462', '#d89a30'] } },
  };

  return { desert_town: town, desert_creek: creekView };
}
