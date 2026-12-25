// Porch views for rainforest_lodge (Costa Rica's Caribbean slope): a wide brown lowland river with a dugout pulled
// in at the bank and a ceiba on the far bank, and a cone volcano over a lake with forest-edge cattle pasture in front.
// Seasons: 'dry' (Feb-Apr and Sep-Oct spells) and 'green' (the rains). The no-season drawing is the green look.
export default function views(h) {
  const { W, mix, leafCut, rock, part, at, windowGlow, fireflies, rngFrom } = h;
  const r1 = (n) => Math.round(n * 10) / 10;
  const g = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
  const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  // many small strokes (or dots: a one-point list) of one colour drawn as a single path, so texture stays light
  const strokes = (k, segs, col, w, o = 1) => { if (segs.length) k.raw(`<path d="${segs.map((P) => 'M' + P.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L') + (P.length === 1 ? 'h0' : '')).join('')}" fill="none" stroke="${k.T(col)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o < 1 ? ` opacity="${o}"` : ''}/>`); };
  const tuftSeg = (x, y, s) => { const P = []; for (const a of [-50, -20, 8, 36]) { const r = a * Math.PI / 180; P.push([x + Math.sin(r) * 7 * s, y - Math.cos(r) * 8 * s], [x, y]); } P.pop(); return P; };
  const tufts = (k, n, x0, x1, y0, y1, s, col, w = 1.2) => strokes(k, Array.from({ length: n }, () => tuftSeg(x0 + k.rnd() * (x1 - x0), y0 + k.rnd() * (y1 - y0), s * (0.8 + k.rnd() * 0.4))), col, w);
  const scatter = (k, n, x0, x1, y0, y1) => Array.from({ length: n }, () => [[x0 + k.rnd() * (x1 - x0), y0 + k.rnd() * (y1 - y0)]]);
  // fallen leaves as short fat strokes, one path per colour
  const leafLitter = (k, n, x0, x1, y0, y1, cols, l) => cols.forEach((c) => strokes(k, Array.from({ length: Math.round(n / cols.length) }, () => { const x = x0 + k.rnd() * (x1 - x0), y = y0 + k.rnd() * (y1 - y0), a = k.rnd() * Math.PI; return [[x - Math.cos(a) * l, y - Math.sin(a) * l * 0.5], [x + Math.cos(a) * l, y + Math.sin(a) * l * 0.5]]; }), c, l * 0.9));

  // mist and fog: a torn top edge that fades away below (never a hard bottom edge); colour follows the light
  const FB = new WeakMap();
  const fogC = (k, c = '#e6ece4') => (k.tod === 'dawn' ? '#f4dcc0' : k.tod === 'dusk' ? '#c9a0a0' : k.tod === 'night' ? '#8a98c0' : c);
  const fogBand = (k, y, amp, o, depth, ph = 0, col) => {
    const n = (FB.get(k) || 0) + 1; FB.set(k, n);
    const id = `${k.uid}fb${n}`, c = k.T(fogC(k, col));
    k.def(`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity="${r1(o * 0.6)}"/><stop offset=".35" stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>`);
    k.torn((x) => y + Math.sin(x / 70 + ph) * amp + Math.sin(x / 23 + ph) * 2, `url(#${id})`, { step: 8, raw: true, rim: false, sh: false, jag: 2, bottom: y + depth });
  };
  // a soft plume of mist rising out of the canopy (a vertical gradient blob)
  const plume = (k, x, y, w, hh, o, col) => {
    const n = (FB.get(k) || 0) + 1; FB.set(k, n);
    const id = `${k.uid}pl${n}`, c = k.T(fogC(k, col));
    k.def(`<radialGradient id="${id}" cx=".5" cy=".7" r=".6"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset=".6" stop-color="${c}" stop-opacity="${r1(o * 0.5)}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`);
    k.raw(`<ellipse cx="${r1(x)}" cy="${r1(y - hh / 2)}" rx="${r1(w)}" ry="${r1(hh / 2)}" fill="url(#${id})"/>`);
  };
  // many little ellipses of one colour as a single path (highlights, leaf clumps, flowers)
  const ells = (k, list, col, o = 1) => { if (list.length) k.raw(`<path d="${list.map(([x, y, rx, ry]) => `M${r1(x - rx)} ${r1(y)}a${r1(rx)} ${r1(ry)} 0 1 0 ${r1(rx * 2)} 0a${r1(rx)} ${r1(ry)} 0 1 0 ${r1(-rx * 2)} 0`).join('')}" fill="${k.T(col)}"${o < 1 ? ` opacity="${o}"` : ''}/>`); };
  const group = () => { const m = new Map(); return { add: (c, e) => { if (!m.has(c)) m.set(c, []); m.get(c).push(e); }, draw: (k, o) => { for (const [c, l] of m) ells(k, l, c, o); } }; };
  // a crowned skyline: a torn strip whose top is a run of rounded crowns (cheap, for far forest)
  const crownLine = (k, base, amp, p1, p2, col, opt = {}) => k.torn((x) => base(x) - Math.abs(Math.sin(x / p1 * Math.PI)) * amp - Math.abs(Math.sin(x / p2 * Math.PI + 1)) * amp * 0.5, col, { step: 5, jag: 0.4, so: 0.05, rim: false, ...opt });
  // a row of rainforest crowns along a line: cauliflower lumps of uneven size, never evenly spaced
  const canopy = (k, yFn, x0, x1, r0, r1_, cols, { light = null, sh = false, step = 0.85, flat = 0.62 } = {}) => {
    let x = x0 + k.rnd() * r0;
    const hi = group();
    while (x < x1) {
      const r = r0 + k.rnd() * (r1_ - r0), c = typeof cols === 'function' ? cols(x) : cols[Math.floor(k.rnd() * cols.length)];
      const y = yFn(x) + k.J(r * 0.3);
      k.blob(x, y, r, r * (flat + k.rnd() * 0.18), c, { lump: 0.2, n: 8, sh, so: 0.1 });
      if (light) hi.add(typeof light === 'function' ? light(x) : light, [x - r * 0.18 + k.J(r * 0.1), y - r * 0.28, r * (0.4 + k.rnd() * 0.2), r * 0.22]);
      x += r * (step + k.rnd() * 0.7);
    }
    hi.draw(k, 0.8);
  };
  // a frond (palm, fern): a zigzag of leaflets either side of a drooping rib, one cut shape; returns the rib
  const fr = (k, x, y, len, ang, col, droop = 0.3, { sh = false, n = 5, w = 0.2 } = {}) => {
    const r = ang * Math.PI / 180, ca = Math.cos(r), sa = Math.sin(r), rib = [[x, y]], L = [], Rr = [];
    for (let i = 1; i <= n; i++) {
      const t = i / n, px = x + ca * len * t, py = y + sa * len * t + droop * len * t * t;
      const a = Math.atan2(sa + 2 * droop * t, ca), lw = len * w * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.04)), nx = -Math.sin(a), ny = Math.cos(a), fx = Math.cos(a) * lw * 0.6, fy = Math.sin(a) * lw * 0.6;
      rib.push([px, py]);
      L.push([px - fx * 0.2 + nx * lw * 0.15, py - fy * 0.2 + ny * lw * 0.15], [px + nx * lw + fx, py + ny * lw + fy]);
      Rr.unshift([px - nx * lw + fx, py - ny * lw + fy], [px - fx * 0.2 - nx * lw * 0.15, py - fy * 0.2 - ny * lw * 0.15]);
    }
    k.poly([[x, y], ...L, ...Rr], col, { jit: 0.25, so: 0.13, sh });
    return rib;
  };
  // a palm: a slightly curved grey trunk and a head of drooping fronds
  const palm = (k, x, base, ht, s, col, lean = 0, trunk = '#8a7f6c', frs = [-172, -146, -122, -98, -70, -44, -14]) => {
    const tx = x + lean, ty = base - ht;
    k.line([[x, base], [x + lean * 0.3, base - ht * 0.5], [tx, ty]], trunk, Math.max(1, 3 * s), { smooth: true, sh: s > 0.7 });
    if (s > 0.7) strokes(k, [0.2, 0.36, 0.52, 0.68, 0.84].map((t) => { const yy = base - ht * t, xx = x + lean * t * t; return [[xx - 1.4 * s, yy], [xx + 1.4 * s, yy - 0.6]]; }), mix(trunk, '#3a3028', 0.4), 0.8, 0.6);
    if (s < 0.6) { strokes(k, frs.map((a) => { const r = a * Math.PI / 180, l = 36 * s; return [[tx, ty], [tx + Math.cos(r) * l * 0.5, ty + Math.sin(r) * l * 0.5 + l * 0.06], [tx + Math.cos(r) * l, ty + Math.sin(r) * l + l * 0.4]]; }), col, 3.4 * s + 0.6); return; }
    const ribs = frs.map((a, i) => fr(k, tx, ty, 36 * s * (0.86 + ((i * 37) % 10) / 30), a, i % 2 ? col : mix(col, '#1e3a28', 0.18), 0.5, { sh: s > 1 && i % 2 === 0, n: s > 1 ? 6 : 5 }));
    strokes(k, ribs, mix(col, '#1e3a28', 0.3), 0.9, 0.7);
    k.dot(tx, ty + 1, 2 * s, mix(col, '#3a3028', 0.4));
  };
  // heliconia: tall paddle leaves on long stalks, and an upright zigzag of red and yellow bracts
  const heliconia = (k, x, base, s, bract = '#e2482e', tip = '#f2c440') => {
    const stalks = [], ribs = [];
    for (const [dx, a, len] of [[-6, -118, 44], [4, -64, 48], [-2, -96, 40], [8, -40, 34], [-10, -146, 32]]) {
      const r = a * Math.PI / 180, sx = x + dx * s, sy = base, ex = sx + Math.cos(r) * len * 0.5 * s, ey = sy + Math.sin(r) * len * 0.62 * s, la = (a + (a < -90 ? -14 : 14)) * Math.PI / 180, ll = len * 0.62 * s;
      stalks.push([[sx, sy], [ex, ey]]); ribs.push([[ex, ey], [ex + Math.cos(la) * ll * 0.95, ey + Math.sin(la) * ll * 0.95]]);
      leafCut(k, ex, ey, ll, a + (a < -90 ? -14 : 14), dx % 4 ? '#4f9a5e' : '#3f8a52', null, 0.24, { so: 0.12, sh: s > 1.2 });
    }
    strokes(k, stalks, '#3d7a4a', 1.4 * s); strokes(k, ribs, mix('#4f9a5e', '#1e3a28', 0.35), 0.8 * s, 0.9);
    const stalkTop = base - 46 * s;
    k.line([[x, base], [x - 1, stalkTop]], '#3d7a4a', 1.8 * s);
    for (let i = 0; i < 5; i++) { const y = stalkTop + 4 * s + i * 7 * s, sd = i % 2 ? 1 : -1; k.cut([[x - 1, y + 3 * s, 1], [x - 1 + sd * 9 * s, y - 2 * s], [x - 1 + sd * 11 * s, y - 6 * s, 1], [x - 1 + sd * 3 * s, y - 2 * s]], bract, { sh: false, jit: 0.3 }); k.line([[x - 1 + sd * 9 * s, y - 3 * s], [x - 1 + sd * 11 * s, y - 6 * s]], tip, 1.4 * s); }
  };
  // a banana plant: a fat pseudostem, big arching paddle leaves torn into strips by the wind, a hanging bunch
  const banana = (k, x, base, s, { bunch = true, dryTips = false } = {}) => {
    k.poly([[x - 4.4 * s, base], [x - 3 * s, base - 46 * s], [x + 3 * s, base - 46 * s], [x + 4.6 * s, base]], '#7fa05a', { jit: 0.4, so: 0.16 });
    k.line([[x - 1.6 * s, base - 4 * s], [x - 1 * s, base - 42 * s]], '#a8b87a', 1.2 * s, { o: 0.7 });
    k.line([[x + 2.6 * s, base - 2 * s], [x + 2 * s, base - 40 * s]], '#5e7f44', 1 * s, { o: 0.6 });
    const top = base - 46 * s, stalk = [], ribs = [], tears = [[], []];
    [[-158, 62, 0.3], [-128, 70, 0.28], [-100, 58, 0.22], [-72, 66, 0.26], [-40, 64, 0.3], [-16, 52, 0.36]].forEach(([a, len, dr], i) => {
      const L = len * s, r = a * Math.PI / 180, c = Math.cos(r), sn = Math.sin(r);
      const P = (t, u) => { const yy = top + sn * L * t + dr * L * t * t * 1.6, xx = x + c * L * t; return [xx - sn * u * L * 0.13, yy + c * u * L * 0.13]; };
      const col = i % 2 ? '#5fa25a' : '#4f944e', top_ = [], bot = [];
      for (let j = 0; j <= 5; j++) { const t = j / 5, w = Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.95)); top_.push(P(t, w)); bot.unshift(P(t, -w * 0.9)); }
      stalk.push([[x, top], P(0.12, 0)]);
      k.poly([...top_, ...bot], col, { jit: 0.4, so: 0.14, sh: i % 2 === 0 });
      ribs.push([P(0.05, 0), P(0.5, 0), P(0.98, 0)]);
      // wind tears: pale slits from the edge to the rib
      for (const t of [0.35, 0.55, 0.72, 0.86].slice(0, 2 + (i % 3))) { const u = i % 2 ? 1 : -0.9; tears[i % 2].push([P(t, u * 0.95), P(t + 0.04, u * 0.15)]); }
      if (dryTips && i % 2 === 0) k.poly([P(0.82, 0.8), P(1, 0), P(0.82, -0.7)], '#b8a060', { sh: false, jit: 0.3 });
    });
    strokes(k, stalk, '#6f9450', 1.6 * s); strokes(k, ribs, '#a8c47a', 0.9 * s, 0.8);
    strokes(k, tears[0], mix('#4f944e', '#e8f0c8', 0.45), 0.8 * s, 0.8); strokes(k, tears[1], mix('#5fa25a', '#e8f0c8', 0.45), 0.8 * s, 0.8);
    if (bunch) {
      const bx = x + 10 * s, by = top + 4 * s;
      k.line([[x + 2 * s, top + 2 * s], [bx, by], [bx + 3 * s, by + 18 * s]], '#6f8a48', 1.4 * s, { smooth: true });
      const G = group(); for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) G.add(j % 2 ? '#8fb84e' : '#7fa844', [bx - 3 * s + i * 3 * s + (j % 2) * 1.4 * s, by + 3 * s + j * 3.4 * s, 1.6 * s, 2.8 * s]); G.draw(k);
      k.blob(bx + 3 * s, by + 22 * s, 2.6 * s, 4 * s, '#7a3050', { n: 7, so: 0.18 });
    }
  };
  // a taro / elephant-ear clump: big heart-shaped leaves on long stalks
  const taro = (k, x, base, s) => {
    const st = [], vn = [];
    for (const [a, len, c] of [[-128, 30, '#4f9a5a'], [-60, 34, '#5aa662'], [-96, 38, '#468e52'], [-150, 24, '#5aa662'], [-30, 26, '#468e52']]) {
      const r = a * Math.PI / 180, ex = x + Math.cos(r) * len * 0.7 * s, ey = base + Math.sin(r) * len * s;
      st.push([[x, base], [ex, ey]]);
      const lr = (a + (a < -90 ? -40 : 40)) * Math.PI / 180, L = 20 * s, cx = ex + Math.cos(lr) * L * 0.5, cy = ey + Math.sin(lr) * L * 0.5 + 4 * s;
      k.cut([[ex, ey, 1], [ex - 8 * s, ey + 2 * s], [cx - 9 * s, cy], [cx, cy + 9 * s, 1], [cx + 9 * s, cy], [ex + 8 * s, ey + 2 * s]], c, { jit: 0.4, so: 0.14, sh: len > 29 });
      vn.push([[ex, ey + 1], [cx, cy + 7 * s]]);
    }
    strokes(k, st, '#5e8a4a', 1.4 * s); strokes(k, vn, '#a8cc98', 0.8 * s, 0.8);
  };
  // a cecropia: a pale, ringed trunk, candelabra branches, umbrellas of big silvery hand-shaped leaves at the tips
  const cecropia = (k, x, base, ht, s, col = '#8fb39a', lite = '#b8cfbd') => {
    const top = base - ht;
    k.line([[x, base], [x + 1, top + 14 * s]], '#d4d0c0', 2.6 * s, { sh: true });
    strokes(k, [0.2, 0.36, 0.5, 0.64, 0.78].map((t) => [[x - 1.2 * s, base - ht * t], [x + 1.6 * s, base - ht * t]]), '#a8a494', 0.7, 0.7);
    const tips = [[x - 18 * s, top + 4 * s], [x + 1, top - 4 * s], [x + 17 * s, top + 6 * s]];
    for (const [tx, ty] of tips) k.line([[x + 1, top + 16 * s], [(x + tx) / 2, top + 6 * s], [tx, ty]], '#d4d0c0', 1.6 * s, { smooth: true });
    tips.forEach(([tx, ty], j) => { for (let i = 0; i < 7; i++) { const a = (200 + i * 24 + j * 7) * Math.PI / 180, l = 12 * s, ca = Math.cos(a), sa = Math.sin(a), w = l * 0.3; k.poly([[tx, ty], [tx + ca * l * 0.5 - sa * w, ty + sa * l * 0.5 + ca * w], [tx + ca * l, ty + sa * l], [tx + ca * l * 0.5 + sa * w, ty + sa * l * 0.5 - ca * w]], i % 2 ? col : lite, { sh: i === 3, jit: 0.3 }); } k.dot(tx, ty, 1.4 * s, '#d4d0c0'); });
  };
  const LEAF_D = '#2f5e3e';
  // strong flower colours keep too much of their colour under the night stain: dull them first, as the eye would
  const bloom = (k, c) => (k.tod === 'night' ? mix(c, '#4a5470', 0.5) : k.tod === 'dusk' ? mix(c, '#7a6070', 0.18) : c);

  // ───────────── the jungle river ─────────────
  const RH = 196;
  // the far bank's waterline (slowly rising to the right, where the river runs off into the distance) and the near
  // bank (a low point jutting out on the right, where the dock is)
  const farBank = (x) => RH + 46 - x * 0.032 + Math.sin(x / 47) * 2;
  const nearBank = (x) => 337 - 52 * smooth((x - 226) / 160) + Math.sin(x / 29) * 1.6;
  const WATER = '#8a7a58', WATER_L = '#c2b694', WATER_D = '#665a40';
  const CAN1 = '#5f9a6c', CAN2 = '#4f8c62', CAN3 = '#6aa673', CAN_L = '#8cc08a', BANK = '#3f7c54', BANK_D = '#356c4a';
  const GRASS = '#5c9a5a', GRASS_D = '#4b8850', GRASS_N = '#437c4a', PATH = '#b87c50', MUD = '#6a5038';
  const HAZE = '#c4d8cc';
  const CEIBA = [166, farBank(166) + 1];
  // where the dugout is pulled in: its bow nosed onto the bank by a mooring stake, a lantern on the grass beside it
  const LAND = { x: 318, stake: [304, 312], lamp: [316, 305] };
  const river = {
    R: { hz: RH, sky: ['#98c6c2', '#b5d7cd', '#d0e6d4', '#e8f0d8'], skyMix: ['#c9dccb', 0.12], clouds: 2, sunX: 300, sunY: 70, dawnX: 360, duskX: 56 },
    scene(k, R) {
      const tod = k.tod;
      // the foothills of the cordillera far off to the left, in humid haze; then the low forest across the plain
      k.torn((x) => RH - 12 - 30 * g(x, 60, 100) - 12 * g(x, 190, 60) + Math.sin(x / 23) * 1.6, '#b4cec4', { jag: 1.2, so: 0.04, bottom: RH + 20 });
      k.torn((x) => RH - 2 + Math.sin(x / 41 + 1) * 3 + Math.sin(x / 13) * 1.2, '#a3c4b4', { jag: 1.2, so: 0.05, bottom: RH + 24 });
      crownLine(k, (x) => RH + 6 + Math.sin(x / 41 + 1) * 2, 5, 13, 7.4, '#9cc0ac', { bottom: RH + 30 });
      // far emergent palms poking out of the plain (none behind the feeder)
      for (const [x, hh, s] of [[38, 24, 0.42], [70, 18, 0.36], [226, 22, 0.4], [372, 20, 0.38]]) palm(k, x, RH + 8, hh, s, '#8fb6a0', 0, '#a4b8ac');
      part(k, 'mist', () => fogBand(k, RH - 10, 4, 0.5, 34, 1));
      // the far bank's forest wall: big crowns, the ceiba standing out of it on the left
      const far = (x) => farBank(x) - 30 - 8 * g(x, 30, 40) + Math.sin(x / 31) * 3;
      k.torn((x) => far(x) + 6, mix(CAN2, HAZE, 0.25), { jag: 1.4, so: 0.06 });
      // the ceiba: a tall pale column, plank buttresses, horizontal limbs and a wide, flat, layered crown
      part(k, 'ceiba', () => {
        const [cx, cb] = CEIBA, top = 186, bark = '#b4ae9c', barkD = '#8e887a';
        for (const [x, y, rx, ry] of [[cx - 46, top - 2, 26, 7], [cx + 38, top - 6, 26, 7]]) k.blob(x, y, rx, ry, mix(CAN2, HAZE, 0.2), { lump: 0.15, n: 9, sh: false });
        k.poly([[cx - 5, cb - 30], [cx - 4, top], [cx + 4, top], [cx + 5.4, cb - 30]], bark, { jit: 0.3, so: 0.12 });
        k.poly([[cx + 1.6, cb - 30], [cx + 1.4, top], [cx + 4, top], [cx + 5.4, cb - 30]], barkD, { sh: false, jit: 0.2, o: 0.7 });
        for (const [lx, ly, ex, ey, w] of [[cx, top + 4, cx - 52, top - 12, 2.6], [cx, top + 2, cx + 44, top - 15, 2.6], [cx - 1, top + 16, cx - 30, top + 6, 1.8], [cx + 1, top + 12, cx + 36, top + 2, 1.8], [cx, top, cx + 6, top - 22, 2]]) k.line([[lx, ly], [(lx + ex) / 2, (ly + ey) / 2 - 3], [ex, ey]], bark, w, { smooth: true });
        // the crown: wide flat pads of leaves stacked like a parasol
        for (const [dx, dy, rx, ry, c] of [[2, -14, 40, 11, CAN2], [-6, -4, 26, 6, CAN2], [-50, -16, 26, 8, CAN2], [40, -19, 26, 9, CAN2], [-24, -26, 30, 9, CAN1], [18, -30, 34, 9, CAN1], [-4, -36, 26, 8, CAN3], [-34, 6, 16, 5, CAN1], [32, 2, 16, 5, CAN3]]) {
          k.blob(cx + dx, top + dy, rx, ry, c, { lump: 0.16, n: 11, so: 0.12 });
          k.blob(cx + dx - rx * 0.2, top + dy - ry * 0.4, rx * 0.6, ry * 0.4, CAN_L, { lump: 0.2, n: 8, sh: false, o: 0.7 });
        }
        // bromeliads and hanging lianas on the limbs
        strokes(k, [[cx - 40, top - 8], [cx + 30, top - 10], [cx - 18, top + 8]].map((p) => [p]), '#c85a3a', 3);
        strokes(k, [[[cx - 44, top - 10], [cx - 46, top + 20], [cx - 43, top + 40]], [[cx + 38, top - 12], [cx + 40, top + 14]]], '#4f7a4e', 0.9, 0.8);
      });
      canopy(k, far, -8, W + 8, 11, 19, (x) => (x > 236 ? mix([CAN1, CAN2, CAN3][Math.floor(k.rnd() * 3)], HAZE, 0.32) : [CAN1, CAN2, CAN3][Math.floor(k.rnd() * 3)]), { light: (x) => (x > 236 ? mix(CAN_L, HAZE, 0.3) : CAN_L), step: 0.8 });
      at(k, 'canopy');
      // a cecropia leaning over the water, silvery against the dark forest
      part(k, 'cecropia', () => cecropia(k, 56, farBank(56) - 4, 60, 1));
      // the bank itself: low dark shrubs overhanging the water, little palms, a strangler fig's lattice of roots
      k.torn((x) => farBank(x) - 10 + Math.sin(x / 17) * 2, BANK, { jag: 1.6, so: 0.08, bottom: farBank(0) + 12 });
      canopy(k, (x) => farBank(x) - 8, -8, 64, 7, 12, [BANK, BANK_D, '#4a8a5c'], { light: '#5f9a6a', flat: 0.7 });
      canopy(k, (x) => farBank(x) - 8, 122, W + 8, 7, 12, (x) => (x > 236 ? mix(BANK, HAZE, 0.22) : [BANK, BANK_D, '#4a8a5c'][Math.floor(k.rnd() * 3)]), { light: (x) => (x > 236 ? mix('#5f9a6a', HAZE, 0.2) : '#5f9a6a'), flat: 0.7, step: 1 });
      for (const [x, hh, s] of [[18, 34, 0.55], [232, 28, 0.46], [124, 22, 0.42]]) palm(k, x, farBank(x) - 4, hh, s, '#4f9064', -3, '#8a8070');
      part(k, 'buttress', () => {
        const [cx, cb] = CEIBA, bark = '#b4ae9c', barkD = '#8e887a';
        k.poly([[cx - 5, cb - 26], [cx - 5, cb - 40], [cx + 5, cb - 40], [cx + 5.4, cb - 26]], bark, { sh: false, jit: 0.2 });
        // the ceiba's buttresses: thin plank fins flaring out to the waterline
        // one solid flared foot, the flanges shown by shadowed hollows between them
        k.poly([[cx - 28, cb + 1], [cx - 17, cb - 4], [cx - 10, cb - 14], [cx - 6, cb - 30], [cx - 5, cb - 40], [cx + 5, cb - 40], [cx + 6.4, cb - 30], [cx + 11, cb - 14], [cx + 18, cb - 5], [cx + 27, cb + 1]], bark, { jit: 0.4, so: 0.16 });
        for (const [gx, hh, w] of [[-19, 18, 3.4], [-8, 30, 3], [5, 32, 3], [15, 20, 3.4]]) k.poly([[cx + gx * 0.22, cb - hh], [cx + gx - w, cb + 0.6], [cx + gx + w, cb + 0.6]], barkD, { sh: false, jit: 0.3, o: 0.9 });
        k.poly([[cx + 1.6, cb - 40], [cx + 5, cb - 40], [cx + 6.4, cb - 30], [cx + 11, cb - 14], [cx + 18, cb - 5], [cx + 27, cb + 1], [cx + 16, cb + 1], [cx + 8, cb - 8]], barkD, { sh: false, jit: 0.3, o: 0.45 });
        strokes(k, [[[cx - 26, cb], [cx - 16, cb - 5], [cx - 9.5, cb - 15], [cx - 5.6, cb - 32]], [[cx - 13, cb], [cx - 3, cb - 24]]], mix(bark, '#fffaf0', 0.35), 0.8, 0.8);
      });
      // a strangler fig: its lattice of grey roots wrapped round a host trunk, a dark dense crown
      { const fx = 104, fb = farBank(104);
        k.line([[fx, fb - 1], [fx + 0.6, fb - 32]], '#6e5e4e', 3);
        strokes(k, [[[fx - 4, fb], [fx + 2, fb - 12], [fx - 2, fb - 24], [fx + 1, fb - 32]], [[fx + 4, fb], [fx - 2, fb - 9], [fx + 3, fb - 20], [fx - 1, fb - 30]]], '#aaa08a', 1.1);
        k.blob(fx, fb - 36, 13, 8, '#3f7c54', { lump: 0.2, n: 9, so: 0.1 }); }
      // in the rains the river is up in the trees: drowned shrubs and trunks standing in the water
      part(k, 'flood', () => {
        strokes(k, [12, 46, 128, 160, 182, 214, 230, 262, 300, 340, 372].map((x) => [[x, farBank(x) - 6], [x + 0.6, farBank(x) + 3]]), '#5e5444', 1.2, 0.8);
        for (const x of [36, 112, 176, 250, 330]) k.blob(x, farBank(x) + 0.5, 9, 2.4, mix(WATER, '#3f6a4a', 0.4), { n: 8, sh: false, o: 0.8 });
      });
      // the river: wide, slow, brown; the dark forest mirrored under the far bank, a pale band of sky across the
      // middle, the near water darker again
      k.torn((x) => farBank(x), WATER, { step: 9, jag: 0.5, rim: false, so: 0.06 });
      {
        const id = `${k.uid}wg`, c1 = k.T(mix(WATER, '#dcd8c0', 0.4)), c2 = k.T(WATER_D);
        k.def(`<linearGradient id="${id}" x1="0" y1="${RH + 32}" x2="0" y2="345" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${c1}" stop-opacity=".3"/><stop offset=".4" stop-color="${c1}" stop-opacity=".1"/><stop offset=".62" stop-color="${c2}" stop-opacity=".1"/><stop offset="1" stop-color="${c2}" stop-opacity=".6"/></linearGradient>`);
        k.torn((x) => farBank(x), `url(#${id})`, { step: 10, raw: true, rim: false, sh: false, jag: 0.5, bottom: 345 });
        // the mirror of the forest wall: deep green at the bank, fading out into the brown, deeper under the ceiba
        const mid = `${k.uid}wm`, m1 = k.T(mix(BANK_D, '#24402e', 0.35)), m2 = k.T(mix(BANK, WATER, 0.5));
        k.def(`<linearGradient id="${mid}" x1="0" y1="228" x2="0" y2="282" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${m1}" stop-opacity=".92"/><stop offset=".35" stop-color="${m2}" stop-opacity=".7"/><stop offset="1" stop-color="${m2}" stop-opacity="0"/></linearGradient>`);
        const depth = (x) => 22 + Math.abs(Math.sin(x / 19)) * 5 + Math.abs(Math.sin(x / 7.3)) * 3 + 14 * g(x, CEIBA[0], 46) + 6 * g(x, 56, 16);
        k.raw(`<path d="M-8 ${r1(farBank(-8))}${along2(-8, W + 8, 6, (x) => farBank(x) + 0.5).map(([x, y]) => `L${r1(x)} ${r1(y)}`).join('')}${along2(-8, W + 8, 4, (x) => farBank(x) + depth(x)).reverse().map(([x, y]) => `L${r1(x)} ${r1(y)}`).join('')}Z" fill="url(#${mid})"/>`);
        // the sheen: a soft pale band of reflected sky across the middle of the river, and a thinner one nearer
        const sid = `${k.uid}ws`, sc = k.T(mix(R.sky[2], '#f4f0e0', 0.3));
        k.def(`<linearGradient id="${sid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sc}" stop-opacity="0"/><stop offset=".5" stop-color="${sc}" stop-opacity=".62"/><stop offset="1" stop-color="${sc}" stop-opacity="0"/></linearGradient>`);
        for (const [y0, hh, ph] of [[260, 20, 0], [299, 10, 2]]) {
          const top = along2(-8, W + 8, 8, (x) => y0 - (x > 200 ? (x - 200) * 0.05 : 0) + Math.sin(x / 37 + ph) * 2);
          const bot = along2(-8, W + 8, 8, (x) => y0 + hh - (x > 200 ? (x - 200) * 0.05 : 0) + Math.sin(x / 29 + ph) * 2.4).reverse();
          k.raw(`<path d="M${[...top, ...bot].map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L')}Z" fill="url(#${sid})"/>`);
        }
      }
      // ripples cutting across the mirror, and the ceiba's pale trunk shivering in it
      strokes(k, Array.from({ length: 14 }, (_, i) => { const x = -8 + i * 29 + k.J(8), y = farBank(x) + 8 + k.rnd() * 18; return [[x, y], [x + 12 + k.rnd() * 18, y]]; }), mix(WATER_L, '#dfe6da', 0.3), 1, 0.55);
      k.line([[CEIBA[0] - 1, farBank(CEIBA[0]) + 2], [CEIBA[0] - 0.4, farBank(CEIBA[0]) + 30]], mix(WATER, '#e8e2d0', 0.45), 3.4, { o: 0.55, dash: '5 3 8 3' });
      // current lines and sky glints, farther apart toward the viewer (perspective)
      const bands = [], glints = [], dark = [];
      for (let i = 0; i < 13; i++) {
        const t = i / 12, y = farBank(200) + 30 + t * t * 66 + t * 4, len = 18 + t * 50;
        for (let j = 0; j < 3; j++) {
          const x = -8 + k.rnd() * (W + 16), yy = y + (x > 200 ? -(x - 200) * 0.03 : 0) + k.J(1);
          if (yy > nearBank(x) - 3 || yy > nearBank(x + len) - 3) continue;
          (j === 2 ? dark : bands).push([[x, yy], [x + len * (0.6 + k.rnd() * 0.6), yy + k.J(0.6)]]);
        }
        if (i % 3 === 1) { const x = 20 + k.rnd() * 340; glints.push([[x, y], [x + 6 + t * 10, y]]); }
      }
      strokes(k, bands, WATER_L, 1.1, 0.6); strokes(k, dark, WATER_D, 1, 0.5); strokes(k, glints, '#f2ead2', 1.1, 0.85);
      // the current runs right to left: little V wakes trailing off snags and drift, opening downstream
      const vee = (x, y, l) => [[x - l, y - l * 0.08], [x - l * 0.4, y - l * 0.03], [x, y], [x - l * 0.45, y + l * 0.05], [x - l, y + l * 0.11]];
      strokes(k, [[86, 262, 22], [318, 254, 18], [226, 292, 28], [70, 318, 30]].map(([x, y, l]) => vee(x, y, l)), '#e2dcc4', 0.9, 0.5);
      // a floating log with a turtle sunning on it
      part(k, 'log', () => {
        k.line([[118, 290], [166, 286]], '#5e4a38', 4.4, { sh: true });
        k.line([[120, 289], [164, 285]], '#8a7058', 1.2, { o: 0.8 });
        k.blob(118, 290, 2.4, 2.6, '#b89a78', { n: 7, sh: false });
        strokes(k, [[[112, 293], [172, 290]]], WATER_L, 1, 0.7);
        k.blob(148, 284, 4, 2.4, '#4a4a38', { n: 8, so: 0.15 }); k.dot(153, 284.6, 1.1, '#5a5a44');
      });
      // water lettuce and water hyacinth drifting along the edges
      part(k, 'hyacinth', () => {
        for (const [x, y, n] of [[14, 326, 6], [60, 330, 4], [148, 320, 3], [312, 298, 3], [190, 252, 3]]) for (let i = 0; i < n; i++) { const px = x + i * 6 + k.J(2), py = y + k.J(1.4); k.blob(px, py, 3.4, 1.8, i % 2 ? '#7fb862' : '#6aa858', { n: 7, sh: false }); if (i % 3 === 1 && y > 300) k.dot(px, py - 2, 1.3, '#b49ad8'); }
      });
      at(k, 'river');
      // the near bank: a wet mud lip, then grass up to the porch
      k.torn((x) => nearBank(x) - 3, MUD, { jag: 1, rimW: 1.2, so: 0.08 });
      k.torn((x) => nearBank(x) + 1, GRASS, { jag: 1.2 });
      at(k, 'bank');
      // the dugout: one long tapered hull of dark wood, bow nosed onto the bank and roped to a stake, a paddle across it
      part(k, 'canoe', () => {
        const xa = 190, ya = 328, xb = 300, yb = 311;
        const P = (t, dy) => [xa + (xb - xa) * t, ya + (yb - ya) * t + dy];
        // its shadow and reflection in the water
        k.poly([P(0.02, 2), P(0.5, 3.4), P(0.9, 2.4), P(0.86, 6), P(0.5, 7.4), P(0.08, 5)], mix(WATER_D, '#2a2018', 0.3), { sh: false, jit: 0.3, o: 0.55 });
        // the hull: gunwale rising to both ends, the bow a little higher, a rounded belly
        k.cut([[...P(0, -4.6), 1], P(0.1, -2.6), P(0.5, -2), P(0.9, -2.8), [...P(1, -5.4), 1], P(0.94, 0.6), P(0.5, 3), P(0.06, 1.4)], '#5a3a28', { jit: 0.25, so: 0.18 });
        // the inside, seen from above: a dark hollow inside the rim, a little seat plank
        k.cut([[...P(0.07, -3), 1], P(0.5, -1.2), [...P(0.93, -3.4), 1], P(0.5, -2.6)], '#2e1e16', { sh: false, jit: 0.15 });
        k.line([P(0.62, -2.9), P(0.64, -1.1)], '#8a6448', 1.4);
        k.line([P(0.02, -4.2), P(0.5, -2.2), P(0.98, -5)], '#9a7254', 0.8, { smooth: true, o: 0.9 });
        k.line([P(0.08, 1), P(0.5, 2.4), P(0.92, 0.4)], '#3e281c', 0.8, { smooth: true, o: 0.7 });
        // the paddle laid across: a long shaft and a leaf-shaped blade over the side
        const [px, py] = P(0.34, -2), bx = px + 22, by = py + 9;
        k.line([[px - 14, py - 4], [bx, by]], '#b48e62', 1.3);
        k.cut([[bx - 1, by - 1, 1], [bx + 6, by + 1], [bx + 14, by + 5, 1], [bx + 5, by + 4.4]], '#b48e62', { jit: 0.2, so: 0.14 });
        // a mooring stake on the bank and the rope to the bow, sagging
        const [sx, sy] = LAND.stake, [tx, ty] = P(1, -4.6);
        k.line([[sx, sy + 1], [sx - 0.6, sy - 13]], '#5e4a38', 2.2, { sh: true });
        k.line([[tx, ty], [(tx + sx) / 2, sy - 2], [sx - 0.4, sy - 9]], '#d8c8a4', 0.7, { smooth: true });
        // ripples at the stern
        strokes(k, [[P(-0.14, 3.6), P(-0.02, 3.4)], [P(-0.22, 6.4), P(-0.06, 6.2)]], WATER_L, 0.9, 0.8);
      });
      // a hurricane lantern left on the grass by the stake
      part(k, 'lamp', () => {
        const [lx, ly] = LAND.lamp;
        k.rect(lx - 2.4, ly - 6, 4.8, 6, k.lit ? '#ffe39a' : '#d8ccb0', { raw: k.lit, sh: false, jit: 0.1 });
        k.line([[lx - 3, ly - 6.4], [lx + 3, ly - 6.4]], '#4a3a30', 1.4); k.line([[lx - 3, ly], [lx + 3, ly]], '#4a3a30', 1.4);
        k.line([[lx - 2, ly - 6.6], [lx, ly - 9.4], [lx + 2, ly - 6.6]], '#4a3a30', 0.7);
      });
      if (k.lit) {
        const [lx, ly] = LAND.lamp;
        k.glow(lx, ly - 3, 30, '#ffd27a', tod === 'night' ? 0.6 : 0.4);
        strokes(k, Array.from({ length: 4 }, (_, i) => [[lx - 34 - i * 4, ly + 8 + i * 3.4], [lx - 20 - i * 2, ly + 8 + i * 3.4]]), '#ffd27a', 1.3, 0.55);
      }
      // a red-earth path from the porch steps down to the landing; reeds and arrowroot along the bank
      const X = LAND.x, pathC = [[X - 4, nearBank(X) + 2, 5], [X + 10, 330, 7], [X + 2, 352, 10], [X - 22, 380, 13], [X - 20, 420, 17], [X + 6, 466, 22], [X + 2, 520, 28], [X - 20, 570, 34]];
      const pathPoly = () => [...pathC.map(([x, y, w]) => [x - w, y]), ...[...pathC].reverse().map(([x, y, w]) => [x + w, y])];
      strokes(k, [[0, 70], [182, 230], [332, 390]].flatMap(([a, b]) => Array.from({ length: 6 }, () => { const x = a + k.rnd() * (b - a), y = nearBank(x) + 2; return [[x, y], [x + k.J(3), y - 10 - k.rnd() * 8]]; })), '#6a9a52', 1.3);
      // the near ground (behind and below the railing): grass in two tones, tufts, fallen leaves, a few stones
      k.torn((x) => 374 + Math.sin(x / 70 + 2) * 9 + Math.sin(x / 23) * 3, GRASS_D, { step: 9, jag: 1.4 });
      k.torn((x) => 462 + Math.sin(x / 90 + 1) * 10 + Math.sin(x / 31) * 3, GRASS_N, { step: 10, jag: 1.4 });
      k.cut(pathPoly(), PATH, { sh: false, jit: 0.8 });
      strokes(k, pathC.slice(1).map(([x, y, w]) => [[x - w * 0.5, y + 4], [x + w * 0.3, y + 8]]), '#9a5a36', 1.4, 0.7);
      strokes(k, pathC.slice(2).flatMap(([x, y, w]) => [[[x - w * 0.6, y + 14]], [[x + w * 0.4, y + 20]], [[x, y - 6]]]), '#dca474', 2.2, 0.8);
      tufts(k, 15, 0, W, 342, 372, 0.9, '#7aac62');
      tufts(k, 10, 0, W, 378, 460, 1.2, '#629a56');
      tufts(k, 8, 0, W, 466, 556, 1.5, '#5a9050', 1.4);
      leafLitter(k, 28, 0, W, 344, 556, ['#b8904a', '#8a6a3a', '#c8a85a', '#6f8a46'], 2.6);
      for (const [x, y, w] of [[190, 400, 18], [42, 492, 22], [250, 516, 16]]) rock(k, x, y, w, w * 0.5, '#7f8478');
      // ferns, a fallen palm frond gone brown, little white and yellow weeds in the grass
      for (const [x, y, s] of [[86, 414, 1], [222, 392, 0.85], [370, 444, 1.15], [130, 506, 1.3]]) strokes(k, [-156, -124, -92, -60, -28].map((a, i) => fr(k, x, y, 24 * s, a, i % 2 ? '#4f9a5a' : '#3f8a4e', 0.3, { n: 4 })), '#2f6a3e', 0.7, 0.7);
      strokes(k, [fr(k, 168, 452, 64, 14, '#a8925e', 0.06, { n: 7, w: 0.16 }), fr(k, 330, 506, 54, 170, '#9a8456', 0.05, { n: 6, w: 0.16 })], '#7a6440', 1.2);
      strokes(k, scatter(k, 26, 0, W, 350, 556), '#f2efe0', 2.4, 0.9); strokes(k, scatter(k, 14, 0, W, 350, 556), '#f2d050', 2.4, 0.9);
      at(k, 'near');
      // the near side: a tall palm framing the left, taro and heliconia at the foot of the porch
      heliconia(k, 46, 352, 1.05);
      taro(k, 134, 356, 1.1);
      heliconia(k, 376, 344, 0.9, '#d63a3a', '#f2d040');
      heliconia(k, 150, 540, 1.5, '#e2482e', '#f2c440');
      at(k, 'front');
      fireflies(k, 7, '#d8f6a0');
    },
    seasons: {
      // the dry spells: the river down, a sandbar and mud banks showing, roble de sabana and cortez amarillo in
      // flower across the water, no mist
      dry: {
        map: { [WATER]: '#8e8660', [WATER_L]: '#b4ac84', [GRASS]: '#6ca05a', [GRASS_D]: '#5c9250', [GRASS_N]: '#558a4c' },
        hide: ['mist', 'flood', 'hyacinth'],
        at: {
          canopy(k, hz) {
            // pink Tabebuia rosea and golden Handroanthus standing out of the forest wall (none behind the feeder)
            for (const [x, y, r, c0, l0] of [[94, 214, 14, '#e47aae', '#f6b8d4'], [26, 210, 13, '#f2c81e', '#f8e478'], [214, 218, 10, '#f2c81e', '#f8e478'], [378, 206, 13, '#e47aae', '#f6b8d4'], [134, 222, 8, '#e88ab8', '#f8c4dc']]) {
              const c = bloom(k, c0), l = bloom(k, l0);
              k.line([[x, y + r * 0.4], [x - 1, y + r * 1.6]], '#7a6a58', 1.4);
              [[-r * 0.5, r * 0.15, 0.6], [r * 0.5, r * 0.1, 0.62], [0, -r * 0.18, 0.7]].forEach(([dx, dy, q], i) => k.blob(x + dx, y + dy, r * q, r * q * 0.72, c, { lump: 0.2, n: 7, so: 0.12, sh: i === 2 }));
              strokes(k, Array.from({ length: 10 }, () => { const a = k.rnd() * 6.28, d = Math.sqrt(k.rnd()) * r * 0.8; return [[x + Math.cos(a) * d, y + Math.sin(a) * d * 0.5]]; }), l, 2.2);
            }
          },
          river(k) {
            // the far bank's mud showing below the roots, the pale line of the high-water mark above
            k.poly([...along2(-8, W + 8, 8, (x) => farBank(x) - 1), ...along2(-8, W + 8, 8, (x) => farBank(x) + 4 + Math.sin(x / 11) * 1.2).reverse()], '#8a7254', { sh: false, jit: 0.3 });
            strokes(k, [8, 22, 61, 70, 118, 139, 150, 205, 271, 284, 337, 366].map((x, i) => { const l = 3 + (i * 7) % 5; return [[x, farBank(x) - 1], [x + 1 + (i % 3), farBank(x) + l * 0.7], [x + 2.6 + (i % 2) * 2, farBank(x) + l]]; }), '#5e4a38', 0.9, 0.75);
            k.line(along2(-8, W + 8, 10, (x) => farBank(x) - 7), '#c8b896', 1, { o: 0.5, dash: '14 6' });
            // the flowering trees' colour smeared in the water under them
            for (const [x, c] of [[94, '#e47aae'], [26, '#f2c81e'], [214, '#f2c81e'], [378, '#e47aae']]) { k.blob(x, farBank(x) + 9, 7, 3.6, bloom(k, c), { n: 8, sh: false, o: 0.3 }); k.line([[x - 9, farBank(x) + 10], [x + 7, farBank(x) + 10.4]], WATER_L, 0.8, { o: 0.6 }); }
            // a long sandbar mid-river, a stranded log on it
            const sb = [[38, 288, 1], [70, 280], [130, 276], [190, 278], [222, 284, 1], [176, 290], [96, 292]];
            k.cut(sb.map(([x, y, s]) => [x, y + 2, s]), '#c4a87a', { sh: false, jit: 0.5, o: 0.9 });
            k.cut(sb, '#dcc49a', { jit: 0.6, so: 0.12 });
            k.cut([[60, 284, 1], [110, 279], [176, 280], [206, 284, 1], [150, 286], [90, 287]], '#ead6ae', { sh: false, jit: 0.4 });
            strokes(k, scatter(k, 10, 70, 190, 280, 288), '#b8a07a', 1.4, 0.8);
            k.line([[120, 280], [162, 284]], '#7a6248', 3.6, { sh: true });
            k.line([[156, 283], [168, 278]], '#7a6248', 1.6);
            strokes(k, [[[30, 292], [80, 294]], [[176, 292], [236, 288]]], '#c8b890', 1, 0.8);
            // the near bank: a wide shelf of wet mud with footprints of the morning's caiman? just ripples and drift
            k.torn((x) => nearBank(x) - 10 + Math.sin(x / 19) * 1.4, '#9a7e5c', { step: 8, jag: 1, rimW: 1, so: 0.08, bottom: 600 });
            strokes(k, Array.from({ length: 12 }, () => { const x = k.rnd() * 300, y = nearBank(x) - 6 + k.rnd() * 6; return [[x, y], [x + 8 + k.rnd() * 10, y + k.J(0.5)]]; }), '#7a6246', 0.9, 0.8);
          },
          canoe(k) { k.poly([[200, 333], [296, 318], [300, 322], [206, 337]], '#6e5a42', { sh: false, jit: 0.4, o: 0.5 }); },
        },
      },
      // the rains: river high and brown up into the shrubs, cloud low on the hills, mist smoking off the canopy,
      // rain rings on the water
      green: {
        rules: [{ h: [70, 170], to: '#2c9050', t: 0.14 }],
        map: { [WATER]: '#a08058', [GRASS]: '#4f9a58', [GRASS_D]: '#3f8a4e', [GRASS_N]: '#387e46' },
        at: {
          back(k, hz) {
            for (const [x, y, rx, ry, c] of [[300, 70, 80, 32, '#cdd5d3'], [230, 92, 60, 14, '#d9e0de'], [40, 108, 70, 16, '#cfd8d4'], [330, 120, 60, 12, '#d6dedb'], [200, 150, 90, 10, '#dfe6e2']]) k.blob(x, y, rx, ry, k.tod === 'night' && rx === 80 ? k.m.cloud : c, { lump: 0.1, n: 12, so: 0.05, o: k.tod === 'night' ? (rx === 80 ? 1 : 0.4) : 0.85, raw: k.tod === 'night' && rx === 80 });
          },
          mist(k, hz) {
            fogBand(k, hz - 22, 6, 0.55, 30, 3);
            for (const [x, w, hh] of [[40, 26, 50], [120, 18, 40], [214, 22, 44], [300, 30, 36], [362, 20, 46]]) plume(k, x, hz + 30, w, hh, 0.55);
          },
          canopy(k, hz) { fogBand(k, farBank(200) - 18, 3, 0.34, 18, 2); },
          river(k) {
            const rings = [];
            for (let i = 0; i < 26; i++) { const x = 6 + k.rnd() * 378, y = 250 + k.rnd() * 76; if (y > nearBank(x) - 4) continue; const rx = 2 + (y - 240) / 30; rings.push(`<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(rx * 0.3)}"/>`); }
            k.raw(`<g fill="none" stroke="${k.T('#d8ccb0')}" stroke-width=".7" opacity=".7">${rings.join('')}</g>`);
            // drift coming down on the flood: a branch with leaves still on it
            k.line([[262, 262], [300, 258]], '#5e4a38', 2.2); k.line([[284, 259], [292, 252]], '#5e4a38', 1.2);
            for (const [x, y] of [[268, 260], [278, 258], [292, 252], [296, 256]]) k.blob(x, y - 1, 3.6, 1.8, '#5a8a52', { n: 6, sh: false });
          },
          bank(k) { for (const [x, rx] of [[96, 22], [190, 16], [366, 14]]) { const y = nearBank(x) + 8; k.blob(x, y, rx, rx * 0.16, '#8e8a72', { n: 10, sh: false, o: 0.85 }); k.line([[x - rx * 0.5, y - 0.6], [x + rx * 0.2, y - 1]], '#e0e6dc', 0.8, { o: 0.8 }); } },
        },
      },
    },
    fx: { dry: null, green: { kind: 'rain', n: 32 } },
  };
  function along2(x0, x1, step, fn) { const p = []; for (let x = x0; x <= x1 + 0.01; x += step) p.push([x, fn(x)]); return p; }

  // ───────────── the volcano over the lake ─────────────
  const VH = 238, PX = 170, PY = 124, RC = 226;
  const cone = (x) => { const d = Math.abs(x - PX); if (d < 8) return PY + d * 0.22; return PY + 1.8 + (VH - PY - 1.8) * (1 - (1 - Math.min(1, (d - 8) / RC)) ** 1.85); };
  const TREELINE = (x) => 174 + Math.sin(x / 9) * 3 + Math.sin(x / 23 + 1) * 4 + (x < PX ? 6 : 0);
  const ASH = '#8e857a', ASH_D = '#6e665e', ASH_L = '#aaa196';
  const SLOPE = '#5f8f62', SLOPE_D = '#4c7a54', SHORE = '#4a7a56', LAKE = '#86a0ac', LAKE_L = '#b4c6cc';
  const PAST = '#86b45e', PAST_D = '#7aa856', PAST_N = '#6c9c4e', PAST_F = '#619248', GUAN = '#4c7c44', GUAN_L = '#699a52';
  const HOUSE = [244, 302];
  // the living fences: posts set at uneven gaps, some sprouted into leafy poró / madero negro tops (fixed, so the
  // dry season's flowers land on the same posts)
  const fenceA = (() => { const rnd = rngFrom('rv-volcano-fenceA'), P = []; for (let x = -4; x < W + 10; x += 16 + rnd() * 16) { const y = 316 - x * 0.04; P.push([x, y, 11 + rnd() * 6, rnd() < 0.5, rnd()]); } return P; })();
  const fenceB = (() => { const rnd = rngFrom('rv-volcano-fenceB'), P = []; let t = 0; while (t < 1) { const x = 200 - t * 196, y = 288 + t * 58, s = 0.7 + t * 1.2; P.push([x, y, (12 + rnd() * 5) * s, rnd() < 0.55, rnd(), s]); t += 0.07 + rnd() * 0.06; } return P; })();
  const post = (k, x, y, hh, sprout, s = 1, col = '#7a6650') => {
    k.line([[x, y], [x + 0.4, y - hh]], col, 1.6 * s, { sh: s > 1.2 });
    if (sprout) strokes(k, [[[x + 0.4, y - hh], [x - 4 * s, y - hh - 5 * s]], [[x + 0.4, y - hh], [x + 4 * s, y - hh - 6 * s]], [[x + 0.4, y - hh], [x + 0.6, y - hh - 7 * s]]], col, 0.9 * s);
  };
  const sproutTop = (k, x, y, hh, s, cols, n = 5, G = null) => { const own = !G; G = G || group(); for (let i = 0; i < n; i++) G.add(cols[i % cols.length], [x + (i - (n - 1) / 2) * 2.6 * s + k.J(1), y - hh - 4 * s - (i % 2) * 2.4 * s + k.J(1), 3 * s, 2.2 * s]); if (own) G.draw(k); };
  // a white Brahman (Nelore) cow: the shoulder hump, the dewlap and drooping ears of tropical cattle, a grey forehand
  const cow = (k, x, y, s, dir = 1, grazing = true) => {
    const X = (dx) => x + dx * s * dir, Y = (dy) => y + dy * s;
    const leg = '#7a746a', body = '#eeeae0', grey = '#c4c0b6', dark = '#4a4440';
    strokes(k, [[-7, 0.4], [-4.6, 0], [4, 0.4], [6.2, 0]].map(([dx, dz]) => [[X(dx), Y(-3 + dz)], [X(dx + 0.3), Y(4.2)]]), leg, 1.5 * s);
    strokes(k, [[-7, 4.2], [-4.3, 4.2], [4.3, 4.2], [6.2, 4.2]].map(([dx]) => [[X(dx - 0.3), Y(4.4)], [X(dx + 0.8), Y(4.4)]]), dark, 1.2 * s);
    // the tail hanging off the rump
    k.line([[X(-9.4), Y(-6)], [X(-10.6), Y(-1)], [X(-10.2), Y(2.4)]], grey, 0.8 * s, { smooth: true });
    // body, hump and neck in one cut silhouette
    const head = grazing ? [[10.4, -3.6], [12.6, 1.6], [11.6, 3.4], [9.8, 2.6]] : [[10.6, -9], [13.6, -6.4], [13, -4.6], [10.6, -4.8]];
    k.cut([[X(-9.6), Y(-4)], [X(-9), Y(-7.6)], [X(-4), Y(-8.4)], [X(1.6), Y(-8.6)], [X(3), Y(-12.4)], [X(5.6), Y(-12)], [X(7), Y(-9)], ...head.map(([a, b]) => [X(a), Y(b)]), [X(7.4), Y(-1.2)], [X(5.4), Y(-1.6)], [X(0), Y(-2.2)], [X(-8), Y(-2.6)]], body, { jit: 0.15, so: 0.22 });
    // the grey of the hump, neck and forequarters, and the shade under the belly
    k.cut([[X(1.8), Y(-8.4)], [X(3.2), Y(-12)], [X(5.4), Y(-11.6)], [X(7), Y(-8.6)], [X(7.4), Y(-2)], [X(4.6), Y(-2.2)], [X(3.4), Y(-6)]], grey, { sh: false, jit: 0.15 });
    k.cut([[X(-8.4), Y(-3.6)], [X(0), Y(-3.6)], [X(5.4), Y(-3)], [X(5.4), Y(-1.8)], [X(0), Y(-2.4)], [X(-8), Y(-2.8)]], '#bdb8ac', { sh: false, jit: 0.1, o: 0.8 });
    // head: dark muzzle, a long drooping ear, short horns
    const [mx, my] = grazing ? [12.2, 2.6] : [13.3, -5.4], [ex, ey] = grazing ? [10, -3] : [10.4, -8];
    k.dot(X(mx), Y(my), 1.1 * s, dark);
    k.line([[X(ex), Y(ey)], [X(ex - 1.6), Y(ey + 3.6)]], grey, 1.3 * s);
    k.line([[X(ex + 0.8), Y(ey - 0.6)], [X(ex + 1.6), Y(ey - 2.6)]], '#8a8070', 0.8 * s);
  };
  const volcano = {
    R: { hz: VH, sky: ['#8cc4dc', '#a8d4e2', '#c8e4e2', '#e6f0dc'], skyMix: ['#c4dccc', 0.1], clouds: 1, sunX: 330, sunY: 72, dawnX: 360, duskX: 44 },
    scene(k, R) {
      const tod = k.tod;
      // the Tilarán hills far off either side, blue with distance
      k.torn((x) => VH - 24 + Math.sin(x / 52) * 6 + Math.sin(x / 17 + 2) * 2 - 10 * g(x, 20, 50), '#a8c0c4', { jag: 1.2, so: 0.04, bottom: VH + 4 });
      // the cone: forest on the lower slopes, bare grey-brown ash and old lava above, gullies running off the crater
      const prof = along2(-8, W + 8, 5, cone);
      k.poly([...prof, [W + 8, VH + 4], [-8, VH + 4]], SLOPE, { jit: 0.3, so: 0.08 });
      const bareTop = prof.filter(([x]) => cone(x) < TREELINE(x));
      const bx0 = bareTop[0][0], bx1 = bareTop[bareTop.length - 1][0];
      k.poly([...bareTop, ...along2(bx0, bx1, 4, TREELINE).reverse()], ASH, { jit: 0.3, sh: false });
      // the flank away from the sun in shade (west by day and at dawn, east at dusk); at dawn and dusk the shade is
      // deeper and the sunny flank catches warm light, so the cone keeps its shape in the low light
      const tw = tod === 'dawn' || tod === 'dusk', westShade = tod !== 'dusk';
      const flank = (west) => [...prof.filter(([x]) => (west ? x <= PX : x >= PX)), west ? [PX + 4, VH + 2] : [W + 8, VH + 2], west ? [-8, VH + 2] : [PX - 4, VH + 2]];
      k.poly(flank(westShade), '#2e3e48', { sh: false, jit: 0.2, o: tw ? 0.3 : 0.18 });
      if (tw) k.poly(flank(!westShade), tod === 'dawn' ? '#ffe0b0' : '#ffb070', { raw: true, sh: false, jit: 0.2, o: 0.14 });
      // a darker edge along the skyline so the cone keeps its outline in haze and low light
      k.line(prof.filter(([x]) => x > -8 && x < W + 8 && cone(x) < VH - 6), mix(SLOPE_D, '#2a3a38', 0.4), 1.4, { o: 0.45 });
      // gullies and ribs radiating down from the crater; an old lava flow, half grown over, down the west side
      const gul = [], rib = [];
      const dT = (y) => { let d = 0; while (d < RC && cone(PX + d) < y) d += 1; return d; };
      [-0.9, -0.74, -0.55, -0.4, -0.22, -0.08, 0.1, 0.26, 0.44, 0.6, 0.78, 0.92].forEach((f, i) => {
        const ex = PX + f * dT(TREELINE(PX + f * 50) + 2), ey = TREELINE(ex) + 3, sx = PX + f * 7, sy = cone(sx) + 1.5;
        (i % 2 ? rib : gul).push([[sx, sy], [sx + (ex - sx) * 0.5 + k.J(1.2), sy + (ey - sy) * 0.5], [ex, ey]]);
      });
      strokes(k, gul, ASH_D, 1.3, 0.75); strokes(k, rib, ASH_L, 1, 0.6);
      // the old lava flow: a dark tongue down the west flank, and below the treeline the paler green of young forest on it
      const lv = (t, u) => { const y = PY + 6 + t * 96, d = dT(y) * 0.36; return [PX - d + u * (2 + t * 7), y]; };
      const tongue = (ts, col, o) => k.poly([...ts.map((t) => lv(t, -1)), ...[...ts].reverse().map((t) => lv(t, 1))], col, { sh: false, jit: 0.4, o });
      tongue([0.4, 0.6, 0.8, 1], '#6c9868', 0.7);
      tongue([0, 0.15, 0.3, 0.47], '#625c56', 0.85);
      // the forest on the slopes: a ragged treeline, fingers of forest climbing the ravines, darker ravines below
      { const G = group(); for (let x = PX - dT(176) - 6; x < PX + dT(176) + 6; x += 4 + k.rnd() * 4) G.add(mix(SLOPE, x > PX ? '#a8c8b0' : SLOPE_D, 0.2 + Math.round(k.rnd()) * 0.2), [x, TREELINE(x) + 3 + k.J(1.5), 3 + k.rnd() * 2, 2.2 + k.rnd()]); G.draw(k); }
      strokes(k, [[[PX - 74, 196], [PX - 96, 230]], [[PX - 32, 190], [PX - 40, 230]], [[PX + 46, 192], [PX + 62, 228]]], SLOPE_D, 3, 0.5);
      // the forest's texture on the lower flanks: soft crowns, fainter on the side behind the feeder
      const crowns = [[], [], []];
      for (let y = 186; y < VH - 4; y += 7) { const d = dT(y) - 6; for (let i = 0; i < 4 + (y - 180) / 7; i++) { const x = PX - d + k.rnd() * d * 2; crowns[x > 236 ? 2 : i % 2].push([[x, y + k.J(2)]]); } }
      strokes(k, crowns[0], mix(SLOPE, SLOPE_D, 0.5), 4.4, 0.32); strokes(k, crowns[1], mix(SLOPE, '#9cc490', 0.3), 3.6, 0.32); strokes(k, crowns[2], mix(SLOPE, '#9cc490', 0.2), 3.6, 0.2);
      part(k, 'cloudcap', () => {
        // the summit lost in its own cloud: a soft cap and a collar streaming off to the west
        const c = tod === 'night' ? '#b8c0d8' : '#eef1ee';
        for (const [x, y, rx, ry, cc, o] of [[PX - 54, 152, 50, 9, '#e4e9e6', 0.85], [PX + 6, 136, 52, 18, c, 0.96], [PX - 26, 142, 40, 13, '#e6ebe8', 0.95], [PX + 36, 144, 34, 11, '#e2e8e6', 0.9], [PX - 4, 124, 30, 12, c, 0.95], [PX - 90, 158, 34, 6, '#dfe5e2', 0.7]]) k.blob(x, y, rx, ry, cc, { lump: 0.12, n: 12, so: 0.04, o });
      });
      at(k, 'peak');
      // forested foothills: a ridge closing the lake off on the right, the far shore along the volcano's foot
      k.torn((x) => VH - 4 - 30 * g(x, 372, 64) + Math.sin(x / 11) * 1.4, '#6f9a7a', { jag: 1.4, so: 0.06, rim: false, bottom: VH + 6 });
      crownLine(k, (x) => VH + 2 - 30 * g(x, 372, 64), 4, 14, 9, '#719c7c', { bottom: VH + 8 });
      k.torn((x) => VH - 3 + Math.sin(x / 31) * 1.4, SHORE, { jag: 1.2, so: 0.06, rim: false, bottom: VH + 6 });
      crownLine(k, (x) => VH + 2, 3.4, 9, 6.2, '#4f805a', { bottom: VH + 8 });
      // the lake: the cone reflected, broken by ripples
      k.torn((x) => VH + 3, LAKE, { step: 10, jag: 0.4, rim: false, so: 0.06 });
      k.poly([[-8, VH + 3], ...along2(-8, W + 8, 8, (x) => 2 * (VH + 3) - cone(x)), [W + 8, VH + 3]], mix(SLOPE, LAKE, 0.5), { sh: false, jit: 0.2, o: 0.6 });
      k.poly([[bx0, VH + 3], ...along2(bx0, bx1, 6, (x) => 2 * (VH + 3) - Math.min(cone(x), TREELINE(x))), [bx1, VH + 3]], mix(ASH, LAKE, 0.45), { sh: false, jit: 0.2, o: 0.6 });
      k.poly([[-8, VH + 3], ...along2(-8, W + 8, 9, (x) => VH + 8 + Math.sin(x / 9) * 1.4), [W + 8, VH + 3]], mix(SHORE, LAKE, 0.4), { sh: false, o: 0.8 });
      const rip = [];
      for (let i = 0; i < 8; i++) { const y = VH + 10 + i * 2.8; for (let j = 0; j < 3; j++) { const x = k.rnd() * W; rip.push([[x, y], [x + 30 + k.rnd() * 50, y]]); } }
      strokes(k, rip, LAKE_L, 0.9, 0.7);
      at(k, 'lake');
      if (tod === 'dusk') k.glow(44, VH + 12, 60, '#ff9a4a', 0.25);
      // the near shore: a strip of riverside trees, then the pasture rolling down toward the porch
      k.torn((x) => VH + 30 + Math.sin(x / 70 + 2) * 3, PAST, { jag: 1.2 });
      canopy(k, (x) => VH + 30, -8, 120, 4, 7, [SHORE, '#568a60'], { flat: 0.6 });
      canopy(k, (x) => VH + 30, 190, 260, 4, 6, [SHORE, '#568a60'], { flat: 0.6 });
      // a forest remnant behind the farmhouse and a fruit tree beside it
      canopy(k, (x) => 270 + Math.sin(x / 20) * 2, 270, W + 8, 7, 11, [SLOPE_D, SLOPE, '#558a5a'], { light: '#7aaa6e', flat: 0.6 });
      k.torn((x) => 282 + Math.sin(x / 80) * 4 - 6 * g(x, 240, 60), PAST_D, { jag: 1.2 });
      tufts(k, 16, 0, W, 272, 290, 0.6, '#9ac470');
      // a lone palm in the pasture
      palm(k, 206, 288, 44, 0.55, '#4f9064', 2, '#8a8070');
      // the guanacaste: a short trunk and a huge spreading crown of fine leaves, its shade pooled on the grass
      part(k, 'guanacaste', () => {
        const gx = 86, gb = 304;
        k.blob(gx + 8, gb + 1, 52, 5, '#3a5a30', { sh: false, n: 12, o: 0.35 });
        k.poly([[gx - 5, gb], [gx - 3, gb - 18], [gx + 4, gb - 18], [gx + 6, gb]], '#6e5a48', { jit: 0.3, so: 0.16 });
        strokes(k, [[[gx - 2, gb - 16], [gx - 26, gb - 32]], [[gx + 2, gb - 16], [gx + 30, gb - 34]], [[gx, gb - 18], [gx + 2, gb - 38]]], '#6e5a48', 2.4);
        for (const [dx, dy, rx, ry, c] of [[-40, -34, 26, 10, GUAN], [40, -34, 28, 10, GUAN], [-14, -40, 32, 12, GUAN], [20, -42, 30, 12, GUAN_L], [0, -48, 28, 9, GUAN_L], [-54, -28, 14, 6, GUAN], [58, -28, 14, 6, GUAN]]) k.blob(gx + dx, gb + dy, rx, ry, c, { lump: 0.14, n: 12, so: 0.12 });
        strokes(k, Array.from({ length: 30 }, () => { const a = Math.PI * (1 + k.rnd()), d = Math.sqrt(k.rnd()); return [[gx + Math.cos(a) * 58 * d, gb - 38 + Math.sin(a) * 14 * d]]; }), '#86b064', 2, 0.8);
        strokes(k, Array.from({ length: 18 }, () => [[gx - 60 + k.rnd() * 120, gb - 30 + k.rnd() * 6]]), '#3a6634', 2.2, 0.7);
      });
      at(k, 'guanacaste');
      // the farmhouse: cream walls, turquoise trim, a red tin roof and a deep veranda
      part(k, 'house', () => {
        const [hx, hy] = HOUSE, w = 54;
        k.blob(hx + w * 0.5, hy + 1, w * 0.62, 3, '#3a5a30', { sh: false, n: 10, o: 0.3 });
        k.rect(hx, hy - 15, w, 15, '#efe4c6', { jit: 0.3 });
        k.rect(hx, hy - 3, w, 3, '#5aa8a0', { sh: false, jit: 0.2 });
        windowGlow(k, hx + 6, hy - 12, 7, 6, '#3f8a84');
        windowGlow(k, hx + 40, hy - 12, 7, 6, '#3f8a84');
        k.rect(hx + 24, hy - 12, 6, 12, '#4f9a92', { sh: false, jit: 0.2 });
        k.poly([[hx - 7, hy - 14], [hx + 6, hy - 27], [hx + w - 6, hy - 27], [hx + w + 7, hy - 14]], '#c0452e', { jit: 0.3, so: 0.18 });
        strokes(k, [0.1, 0.22, 0.34, 0.46, 0.58, 0.7, 0.82, 0.92].map((t) => [[hx - 7 + (w + 14) * t, hy - 14], [hx + 6 + (w - 12) * t, hy - 27]]), '#9a3424', 0.6, 0.7);
        k.line([[hx - 7, hy - 14], [hx + w + 7, hy - 14]], '#8a3020', 1);
        strokes(k, [hx + 1, hx + 18, hx + 36, hx + w - 1].map((x) => [[x, hy - 13], [x, hy]]), '#f6efe0', 1);
        k.line([[hx + 44, hy - 27], [hx + 44, hy - 33]], '#8a8478', 2);
        if (k.lit) k.glow(hx + 27, hy - 4, 26, '#ffd890', tod === 'night' ? 0.4 : 0.28);
      });
      at(k, 'house');
      canopy(k, (x) => 292, 300, 330, 7, 10, ['#4f8a4e', '#5a9656'], { light: '#7aaa66', sh: true, flat: 0.7 });
      k.line([[314, 304], [314, 296]], '#6e5a48', 2);
      // cattle grazing
      part(k, 'cattle', () => { cow(k, 140, 302, 1.35, 1); cow(k, 182, 309, 1.3, -1, false); });
      // fence line A across the middle distance, three strands of wire
      for (const dy of [-4, -8, -12]) k.line(fenceA.map(([x, y]) => [x, y + dy]), '#6a6460', 0.5, { o: 0.75 });
      for (const [x, y, hh, sp] of fenceA) post(k, x, y, hh, sp);
      part(k, 'fenceLeaves', () => { const G = group(); for (const [x, y, hh, sp] of fenceA) if (sp) sproutTop(k, x, y, hh, 1, ['#5f9a52', '#4f8a4a', '#6aa85a'], 5, G); G.draw(k); });
      at(k, 'fenceA');
      k.torn((x) => 322 + Math.sin(x / 90 + 1) * 4, PAST_N, { step: 8, jag: 1.3 });
      // the cattle track worn into the grass, tufts and darker patches of grass
      k.line([[388, 330], [300, 342], [220, 338], [150, 350], [90, 346], [-8, 360]], '#a8a060', 3, { smooth: true, o: 0.6 });
      for (const [x, y, rx] of [[60, 334, 30], [200, 330, 26], [300, 336, 22]]) k.blob(x, y, rx, 3, PAST_F, { n: 10, sh: false, o: 0.7 });
      tufts(k, 26, 0, W, 296, 340, 0.8, '#5a8a44');
      // a cow grazing this side of the fence
      cow(k, 296, 336, 1.7, -1);
      // fence line B running toward the porch, posts growing as they come closer
      for (const dy of [-0.3, -0.6, -0.85]) k.line(fenceB.map(([x, y, hh]) => [x, y + dy * hh]), '#6a6460', 0.6, { o: 0.75 });
      for (const [x, y, hh, sp, , s] of fenceB) post(k, x, y, hh, sp, s);
      part(k, 'fenceLeavesB', () => { const G = group(); for (const [x, y, hh, sp, , s] of fenceB) if (sp) sproutTop(k, x, y, hh, s, ['#5f9a52', '#4f8a4a', '#6aa85a'], 6, G); G.draw(k); });
      at(k, 'fenceB');
      // the near pasture below the railing: grass in bands, tufts, a few cow-pats and stones, a puddle of a path
      k.torn((x) => 384 + Math.sin(x / 70 + 2) * 9 + Math.sin(x / 23) * 3, PAST_F, { step: 9, jag: 1.4 });
      k.torn((x) => 474 + Math.sin(x / 90 + 1) * 10 + Math.sin(x / 31) * 3, '#5a8a44', { step: 10, jag: 1.4 });
      tufts(k, 18, 0, W, 346, 380, 1, '#7aaa58');
      tufts(k, 11, 0, W, 384, 470, 1.3, '#6a9c50');
      tufts(k, 8, 0, W, 474, 556, 1.6, '#5f9248', 1.4);
      strokes(k, scatter(k, 16, 0, W, 350, 556), '#a8c070', 2.2, 0.7);
      for (const [x, y, w] of [[120, 410, 18], [300, 498, 22], [40, 520, 16]]) rock(k, x, y, w, w * 0.5, '#8a8a7c');
      // low guava and lantana bushes, cow-pats, little yellow and purple weeds in the grass
      for (const [x, y, r] of [[250, 400, 14], [40, 446, 18], [200, 500, 16], [360, 470, 12]]) { k.blob(x, y - r * 0.4, r, r * 0.6, '#4f8644', { lump: 0.2, n: 9, so: 0.14 }); k.blob(x - r * 0.3, y - r * 0.7, r * 0.5, r * 0.3, '#6a9e52', { lump: 0.2, n: 7, sh: false }); strokes(k, Array.from({ length: 5 }, () => [[x - r * 0.7 + k.rnd() * r * 1.4, y - r * 0.2 - k.rnd() * r * 0.7]]), '#f08a3a', 2.2); }
      strokes(k, scatter(k, 8, 0, W, 360, 540), '#7a6a48', 4, 0.6);
      strokes(k, scatter(k, 18, 0, W, 350, 556), '#f2d050', 2.4, 0.9); strokes(k, scatter(k, 11, 0, W, 350, 556), '#b68ad8', 2.2, 0.9);
      // dawn and dusk: the near pasture already in shadow, so the lit distance stands out
      if (tw) k.torn((x) => 338 + Math.sin(x / 60) * 4, '#24402c', { o: 0.2, rim: false, sh: false, step: 10, jag: 1.4 });
      at(k, 'near');
      // banana plants by the porch, and a red ginger
      banana(k, 376, 352, 1.25);
      banana(k, 14, 356, 0.95, { bunch: false });
      heliconia(k, 330, 540, 1.5, '#d8342e', '#f2d040');
      at(k, 'front');
      fireflies(k, 5, '#d8f6a0');
    },
    seasons: {
      // dry: the cone clear against a blue sky with only a faint wisp of steam (quiet since 2010), poró flowering orange in the living fences,
      // a pink roble de sabana and a golden cortez in the pasture; the Caribbean side never really browns, so the grass
      // stays green, only a shade lighter, and the lake turns blue
      dry: {
        map: { [PAST]: '#8cb85e', [PAST_D]: '#80ac58', [PAST_N]: '#74a250', [PAST_F]: '#6a9849', [LAKE]: '#6c9cc0', [LAKE_L]: '#c4dcea' },
        hide: ['cloudcap', 'fenceLeaves', 'fenceLeavesB'],
        at: {
          peak(k) {
            const c = k.tod === 'night' ? '#aab4cc' : '#f4f6f2';
            for (const [dx, dy, rx, ry, o] of [[1, -4, 3, 2.6, 0.4], [4, -9, 4, 2.8, 0.32], [9, -13, 6, 3, 0.24], [17, -16, 8, 2.8, 0.16], [27, -17, 9, 2.4, 0.09]]) k.blob(PX + dx, PY + dy, rx, ry, c, { lump: 0.15, n: 9, sh: false, o });
          },
          lake(k) { strokes(k, [[[20, VH + 9], [80, VH + 9]], [[150, VH + 14], [230, VH + 14]], [[270, VH + 20], [330, VH + 20]]], '#e6f0f6', 1, 0.8); },
          guanacaste(k) { strokes(k, Array.from({ length: 10 }, () => [[30 + k.rnd() * 110, 262 + k.rnd() * 14]]), '#a89060', 2, 0.7); },
          house(k) {
            // a pink roble de sabana flowering in the fence line, a golden cortez on the far rise
            for (const [x, b, r, c0, l0] of [[178, 316, 16, '#e47aae', '#f6b8d4'], [356, 298, 12, '#f2c81e', '#f8e478'], [28, 296, 11, '#e88ab8', '#f8c4dc']]) {
              const c = bloom(k, c0), l = bloom(k, l0);
              k.line([[x, b], [x - 1, b - r * 1.4]], '#6e5a48', 2);
              [[-r * 0.5, r * 0.15, 0.62], [r * 0.5, r * 0.1, 0.62], [0, -r * 0.18, 0.72]].forEach(([dx, dy, q], i) => k.blob(x + dx, b - r * 1.6 + dy, r * q, r * q * 0.72, c, { lump: 0.2, n: 7, so: 0.12, sh: i === 2 }));
              strokes(k, Array.from({ length: 10 }, () => { const a = k.rnd() * 6.28, d = Math.sqrt(k.rnd()) * r * 0.8; return [[x + Math.cos(a) * d, b - r * 1.6 + Math.sin(a) * d * 0.5]]; }), l, 2.2);
              strokes(k, Array.from({ length: 6 }, () => [[x - r + k.rnd() * r * 2, b + k.rnd() * 3]]), l, 1.8, 0.8);
            }
          },
          // poró in flower: the sprouted posts bare of most leaves and crowned with orange
          fenceA(k) { const G = group(); for (const [x, y, hh, sp] of fenceA) if (sp) { sproutTop(k, x, y, hh, 1, ['#6a9a52'], 2, G); sproutTop(k, x, y + 1.6, hh, 1, ['#f06a2a', '#e8502a', '#f4904a'].map((c) => bloom(k, c)), 4, G); } G.draw(k); },
          fenceB(k) { const G = group(); for (const [x, y, hh, sp, , s] of fenceB) if (sp) { sproutTop(k, x, y, hh, s, ['#6a9a52'], 2, G); sproutTop(k, x, y + 1.6 * s, hh, s, ['#f06a2a', '#e8502a', '#f4904a'].map((c) => bloom(k, c)), 5, G); } G.draw(k); },
        },
      },
      // the rains: the summit wrapped in cloud, showers drifting across the hills, the lake grey, the pasture deep green
      green: {
        rules: [{ h: [70, 168], to: '#2c8a4c', t: 0.16 }],
        map: { [PAST]: '#6cac56', [PAST_D]: '#60a050', [PAST_N]: '#56944a', [PAST_F]: '#4c8a44', [LAKE]: '#94a0a2', [LAKE_L]: '#b8c0c0' },
        at: {
          back(k, hz) {
            for (const [x, y, rx, ry, c] of [[330, 72, 80, 32, '#cdd5d3'], [264, 96, 60, 14, '#d9e0de'], [60, 110, 70, 14, '#d6dcda'], [250, 160, 70, 10, '#dfe5e2']]) k.blob(x, y, rx, ry, k.tod === 'night' && rx === 80 ? k.m.cloud : c, { lump: 0.1, n: 12, so: 0.05, o: k.tod === 'night' ? (rx === 80 ? 1 : 0.45) : k.tod === 'day' ? 0.9 : 0.55, raw: k.tod === 'night' && rx === 80 });
          },
          peak(k) {
            // the cloud thickens and comes lower; rain showers hang under it in grey veils
            const c = k.tod === 'night' ? '#aab2c8' : '#e4e8e6', tw = k.tod === 'dawn' || k.tod === 'dusk' ? 0.6 : 1;
            for (const [x, y, rx, ry, o] of [[PX - 70, 164, 46, 8, 0.8], [PX + 24, 154, 50, 10, 0.8], [PX - 10, 146, 50, 11, 0.9]]) k.blob(x, y, rx, ry, c, { lump: 0.12, n: 12, so: 0.05, o: r1(o * tw * 100) / 100 });
            const vc = k.tod === 'night' ? '#7a84a4' : '#97a3a8';
            for (const [x0, w, top, o] of [[10, 70, 150, 1], [362, 56, 146, 0.8]]) {
              const id = `${k.uid}vl${x0}`, cc = k.T(vc);
              k.def(`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cc}" stop-opacity="${r1(0.22 * o * tw * 100) / 100}"/><stop offset=".6" stop-color="${cc}" stop-opacity="${r1(0.13 * o * tw * 100) / 100}"/><stop offset="1" stop-color="${cc}" stop-opacity="0"/></linearGradient>`);
              // three overlapping slanted sheets of rain: soft edges, denser in the middle
              for (const q of [1, 0.72, 0.44]) { const m = x0 + w / 2, hw = w * q / 2; k.raw(`<path d="M${r1(m - hw)} ${top}L${r1(m + hw)} ${top}L${r1(m + hw - 20)} ${VH + 8}L${r1(m - hw - 20)} ${VH + 8}Z" fill="url(#${id})"/>`); }
              strokes(k, Array.from({ length: 6 }, (_, i) => { const x = x0 + 8 + (i * 0.15 + k.rnd() * 0.06) * w, y = top + 10 + k.rnd() * 20; return [[x, y], [x - 9, y + 40 + k.rnd() * 20]]; }), vc, 0.7, 0.3 * tw);
              k.blob(x0 + w / 2, top, w * 0.62, 9, c, { lump: 0.12, n: 10, sh: false, o: r1(0.85 * tw * 100) / 100 });
            }
          },
          near(k) { for (const [x, y, rx] of [[150, 360, 22], [260, 352, 16], [60, 400, 18]]) { k.blob(x, y, rx, rx * 0.16, '#8a9a8a', { n: 10, sh: false, o: 0.85 }); k.line([[x - rx * 0.5, y - 0.6], [x + rx * 0.2, y - 1]], '#e8f0ec', 0.8, { o: 0.8 }); } },
        },
      },
    },
    fx: { dry: null, green: { kind: 'rain', n: 30 } },
  };
  return { rainforest_river: river, rainforest_volcano: volcano };
}
