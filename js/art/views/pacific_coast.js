// Porch views for pacific_coast: a coast redwood grove in the fog, and a Cascade volcano over a still mountain lake.
export default function views(h) {
  const { W, mix, fir, rock, leafCut, part, at, snowCol, along, snowOn, bareTree, flowerSpike, daisy, litter, windowGlow } = h;
  // many small strokes (or dots: a one-point list) of one colour drawn as a single path, so ground texture stays light
  const r1 = (n) => Math.round(n * 10) / 10;
  const strokes = (k, segs, col, w, o = 1) => { if (segs.length) k.raw(`<path d="${segs.map((P) => 'M' + P.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L') + (P.length === 1 ? 'h0' : '')).join('')}" fill="none" stroke="${k.T(col)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o < 1 ? ` opacity="${o}"` : ''}/>`); };
  // a grass tuft as one zigzag stroke
  const tuftSeg = (x, y, s) => { const P = []; for (const a of [-50, -20, 8, 36]) { const r = a * Math.PI / 180; P.push([x + Math.sin(r) * 7 * s, y - Math.cos(r) * 8 * s], [x, y]); } P.pop(); return P; };
  // fallen leaves as short fat dabs, one path per colour
  const dabs = (k, n, x0, x1, y0, y1, cols, s = 1) => { const L = cols.map(() => []); for (let i = 0; i < n; i++) { const x = x0 + k.rnd() * (x1 - x0), y = y0 + k.rnd() * (y1 - y0), a = k.rnd() * Math.PI, l = 2.2 * s; L[i % cols.length].push([[x - Math.cos(a) * l, y - Math.sin(a) * l * 0.5], [x + Math.cos(a) * l, y + Math.sin(a) * l * 0.5]]); } cols.forEach((c, j) => strokes(k, L[j], c, 2.6 * s)); };
  const tufts = (k, n, x0, x1, y0, y1, s, col) => strokes(k, Array.from({ length: n }, () => tuftSeg(x0 + k.rnd() * (x1 - x0), y0 + k.rnd() * (y1 - y0), s * (0.85 + k.rnd() * 0.3))), col, 1.2);

  // ───────────── redwood grove ─────────────
  // FAR_B is the bark of the trunks back in the fog: browner and greyer, so fog turns it to a soft taupe, not pink or birch-white
  const BARK = '#8a4a34', BARK_D = '#6e3a2b', FAR_B = '#6e5850', FOG = '#dfe7de';
  const NEEDLE = '#3c5a42', NEEDLE_L = '#56765a';
  const BIGLEAF = '#93b25c', BIGLEAF_L = '#a8c46c', VINE = '#7fa95a', VINE_L = '#94bb68', RHODO = '#3f5f45';
  const DUFF = '#9a7458', DUFF_N = '#7c5a44', DUFF_D = '#6a4a38', SORREL = '#6f9a4e', SORREL_N = '#55783e';
  // a redwood trunk running up out of the frame: a slight taper, a flared foot (with buttress roots on the near ones),
  // furrowed bark lit on the left
  function trunk(k, x, base, w, col, { fog = 0, flare = 0.6, lean = 0, scar = false, flutes = 5, moss = false, top = -12, roots = false } = {}) {
    const c = mix(col, FOG, fog), L = [], Rr = [], ht = base - top, fl = Math.min(roots ? 46 : 34, ht * 0.2);
    const ys = [top, top + ht * 0.4, base - fl * 1.6, base - fl, base - fl * 0.55, base - fl * 0.2, base], n = ys.length - 1;
    const hw = (y) => { let v = w / 2 * (0.86 + 0.14 * (y - top) / ht); const d = y - (base - fl); if (d > 0) v *= 1 + flare * (d / fl) ** 2; return v; };
    const cx = (y) => x + lean * (base - y) / ht;
    if (roots) for (const s of [-1, 1]) {
      const bx = cx(base), hb = hw(base);
      k.cut([[bx + s * hb * 0.55, base - fl * 0.9], [bx + s * hb * 1.05, base - fl * 0.3], [bx + s * hb * 1.4, base + 1, 1], [bx + s * hb * 1.1, base + 4], [bx + s * hb * 0.6, base + 3]], mix(c, '#2a1a18', 0.12), { jit: 0.4, so: 0.14 });
    }
    for (const y of ys) { L.push([cx(y) - hw(y) + k.J(0.6), y]); Rr.unshift([cx(y) + hw(y) + k.J(0.6), y]); }
    const foot = []; for (let i = 1; i < 6; i++) { const t = i / 6; foot.push([cx(base) - hw(base) + 2 * hw(base) * t, base + (i % 2 ? 2.4 : -1.2) * (w / 40)]); }
    k.cut([...L, ...foot, ...Rr], c, { smooth: false, jit: 0.4, so: 0.16 - fog * 0.12, sh: fog < 0.6 });
    const strip = (a, b, colr, o) => { const P = []; for (const y of ys) P.push([cx(y) - hw(y) + 2 * hw(y) * a, y]); for (let i = n; i >= 0; i--) P.push([cx(ys[i]) - hw(ys[i]) + 2 * hw(ys[i]) * b, ys[i]]); k.poly(P, colr, { sh: false, jit: 0.3, o }); };
    if (fog < 0.7) { strip(0.06, 0.3, mix(c, '#f3d9c2', 0.2), 0.9); strip(0.7, 0.98, mix(c, '#2a1a18', 0.22), 0.8); }
    // deep furrows: a dark groove with a lit ridge beside it, wandering a little, closer together on the flare
    for (let f = 0; f < flutes; f++) {
      const a = (f + 0.5 + k.J(0.2)) / flutes, P = [];
      for (let i = 0; i <= 6; i++) { const y = top + ht * i / 6 * 0.985; P.push([cx(y) - hw(y) + 2 * hw(y) * a + Math.sin(i * 1.3 + f) * w * 0.012, y]); }
      k.line(P, mix(c, '#24161a', 0.42), Math.max(0.7, w / (roots ? 24 : 44)), { smooth: true, o: roots ? 0.75 : 0.5 });
      if (roots && fog < 0.3 && w > 60) k.line(P.map(([px, py]) => [px + w * 0.028, py]), mix(c, '#f3d9c2', 0.3), Math.max(0.6, w / 70), { smooth: true, o: 0.5 });
    }
    if (moss) for (const [a, dy, r] of [[0.1, -8, 7], [0.85, -4, 6], [0.3, -2, 5]]) k.blob(cx(base) - hw(base) + 2 * hw(base) * a, base + dy, r * w / 60 + 2, r * 0.6, '#6f8a46', { sh: false, n: 7, o: 0.85 });
    if (scar) {
      const sx = cx(base) + w * 0.06, sw = w * 0.22, sh = w * 0.62;
      k.cut([[sx - sw, base, 1], [sx - sw * 0.8, base - sh * 0.6], [sx - sw * 0.2, base - sh], [sx + sw * 0.3, base - sh * 0.85], [sx + sw * 0.9, base - sh * 0.4], [sx + sw, base, 1]], '#2a1c1e', { so: 0.1, jit: 0.5 });
      k.line([[sx - sw * 0.9, base - sh * 0.4], [sx - sw * 0.2, base - sh * 0.95], [sx + sw * 0.5, base - sh * 0.7]], '#4a2e28', 1.4, { smooth: true, o: 0.8 });
    }
  }
  // a flat spray of redwood needles hanging off a branch: a drooping fan with a fringe of needle tips underneath
  const spray = (k, x, y, len, dir, col, { droop = 0.24, branch = true, light = true, sh = true } = {}) => {
    const top = [], bot = [], n = len > 40 ? 6 : 4, P = (t) => [x + dir * len * t, y - len * 0.05 * Math.sin(Math.PI * t) + len * droop * t * t];
    for (let i = 0; i <= n; i++) {
      const t = i / n, [px, py] = P(t), th = len * 0.13 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.84));
      top.push([px, py - th * 0.5]); bot.push([px, py + th]);
      if (i < n) { const [qx, qy] = P(t + 0.5 / n); bot.push([qx + dir * 1.2, qy + th * 1.45]); }
    }
    if (branch) k.line([[x - dir * 3, y + 1], P(0.35), P(0.8)], mix(col, '#3a2420', 0.5), Math.max(0.8, len / 40), { smooth: true });
    k.poly([...top, ...bot.reverse()], col, { jit: 0.4, so: 0.1, sh });
    if (light) k.poly(top.slice(1, -1).map(([px, py], i) => [px, py + 0.6]).concat(top.slice(1, -1).reverse().map(([px, py], i) => [px, py + len * 0.07])), mix(col, '#b8d08a', 0.28), { sh: false, jit: 0.3, o: 0.8 });
  };
  // a limb off a trunk: a drooping branch hung with a curtain of flat sprays, as redwoods carry their foliage
  const limb = (k, x, y, len, dir, col, { light = true, sh = true } = {}) => {
    const B = (t) => [x + dir * len * t, y - len * 0.1 * Math.sin(Math.PI * t * 0.8) + len * 0.18 * t * t];
    k.line([B(0), B(0.4), B(0.75), B(1)], mix(col, '#3a2420', 0.55), Math.max(0.9, len / 34), { smooth: true });
    for (let i = 0; i < 4; i++) {
      const t = 0.24 + i * 0.22 + k.J(0.03), [bx, by] = B(Math.min(1, t)), l = len * (0.52 - i * 0.06) * (0.85 + k.rnd() * 0.3);
      spray(k, bx, by - 1, l, dir, i % 2 ? col : mix(col, '#1e2c24', 0.12), { droop: 0.38 + k.rnd() * 0.2, branch: false, light: false, sh: sh && i % 2 === 0 });
    }
    spray(k, x + dir * len * 0.3, y - len * 0.06, len * 0.6, dir, mix(col, '#b8d08a', light ? 0.18 : 0.06), { droop: 0.3, branch: false, light: false, sh });
  };
  // a drifting bank of fog: a torn top edge that fades away below (never a hard bottom edge)
  const FB = new WeakMap();
  const fogBand = (k, y, amp, o, depth, ph = 0, soft = false) => {
    const n = (FB.get(k) || 0) + 1; FB.set(k, n);
    const id = `${k.uid}fb${n}`, c = k.T(FOG);
    k.def(`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity="${soft ? 0 : (o * 0.7).toFixed(2)}"/><stop offset=".3" stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>`);
    k.torn((x) => y + Math.sin(x / 70 + ph) * amp + Math.sin(x / 23 + ph) * 2, `url(#${id})`, { raw: true, rim: false, sh: false, jag: 2, bottom: y + depth });
  };
  // a sword fern: a fountain of long, narrow, arching fronds with toothed edges (cheaper than the kit's frond)
  const swordFrond = (k, x, y, len, ang, col, sh = false) => {
    const r = ang * Math.PI / 180, ca = Math.cos(r), sa = Math.sin(r), L = [], Rr = [], n = 5;
    const P = (t) => [x + ca * len * t, y + sa * len * t + len * 0.32 * t * t];
    for (let i = 0; i <= n; i++) {
      const t = i / n, [px, py] = P(t), w = len * 0.11 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95)), nx = -sa, ny = ca;
      L.push([px + nx * w, py + ny * w]); Rr.unshift([px - nx * w, py - ny * w]);
      if (i < n) { const [qx, qy] = P(t + 0.5 / n); L.push([qx + nx * w * 0.45, qy + ny * w * 0.45]); Rr.unshift([qx - nx * w * 0.45, qy - ny * w * 0.45]); }
    }
    k.poly([[x, y], ...L.slice(1), ...Rr.slice(0, -1)], col, { jit: 0.3, so: 0.14, sh });
    if (len > 36) k.line([[x, y], P(0.5), P(1)], mix(col, '#1f1820', 0.3), 0.8, { o: 0.6 });
  };
  const swordFern = (k, x, y, s, col = '#3f6a3e') => { for (const a of [-150, -122, -90, -58, -32]) swordFrond(k, x, y, (40 + (a % 3) * 3) * s, a, a === -122 || a === -58 ? mix(col, '#8fb06a', 0.25) : col, a === -150 || a === -32); };
  // redwood sorrel: three round leaflets (dots), gathered in two colours and drawn as one path each
  const sorrelPts = (x, y, s) => [0, 1, 2].map((i) => { const a = -Math.PI / 2 + i * 2.1; return [[x + Math.cos(a) * 2 * s, y + Math.sin(a) * 1.3 * s]]; });
  const sorrels = (k, spots, s, cols) => cols.forEach((c, j) => strokes(k, spots.filter((_, i) => i % cols.length === j).flatMap(([x, y]) => sorrelPts(x, y, s)), c, 3.8 * s));
  // a fallen twig of redwood needles, and a little cone
  const twigSeg = (x, y, len, ang) => { const r = ang * Math.PI / 180, ex = x + Math.cos(r) * len, ey = y + Math.sin(r) * len * 0.4, P = []; for (let i = 0; i <= 8; i++) { const t = i / 8; P.push([x + (ex - x) * t, y + (ey - y) * t - (i % 2 ? 2 : 0)]); } return P; };
  const twigs = (k, n, x0, x1, y0, y1, len, col) => strokes(k, Array.from({ length: n }, () => twigSeg(x0 + k.rnd() * (x1 - x0), y0 + k.rnd() * (y1 - y0), len * (0.8 + k.rnd() * 0.5), k.J(35))), col, 1);
  const pineCone = (k, x, y, s = 1) => { k.blob(x, y, 2.6 * s, 2 * s, '#7a4e34', { n: 6, sh: false }); k.line([[x - 1.6 * s, y - 0.4 * s], [x + 1.6 * s, y + 0.4 * s]], '#4e3024', 0.6); };
  const mushroom = (k, x, y, s, cap, stem = '#efe4cc') => { k.line([[x, y + 1], [x, y - 3 * s]], stem, 1.5 * s); k.blob(x, y - 3.4 * s, 4 * s, 2.2 * s, cap, { n: 7, so: 0.18, sh: s > 1.05 }); k.line([[x - 3 * s, y - 2.6 * s], [x + 3 * s, y - 2.6 * s]], mix(cap, '#2a1a18', 0.3), 0.5 * s, { o: 0.6 }); };
  // a banana slug: long, bright yellow, two pairs of feelers up
  const slug = (k, x, y, s = 1) => {
    k.cut([[x - 11 * s, y + 1.4 * s, 1], [x - 6 * s, y - 1.2 * s], [x + 4 * s, y - 2.6 * s], [x + 9 * s, y - 2.2 * s], [x + 11 * s, y - 0.4 * s], [x + 10 * s, y + 1.6 * s, 1]], '#e8c83a', { jit: 0.2, so: 0.2 });
    k.blob(x + 3 * s, y - 1.6 * s, 4 * s, 1.2 * s, '#d4ac2a', { n: 7, sh: false, o: 0.8 });
    for (const [dx, dy] of [[1, -4.6], [3.4, -4.2]]) k.line([[x + 9 * s, y - 1.4 * s], [x + (9 + dx) * s, y + dy * s]], '#c8a42a', 0.7 * s);
    for (const [dx, dy] of [[1, -4.6], [3.4, -4.2]]) k.dot(x + (9 + dx) * s, y + dy * s, 0.6 * s, '#3a2a18');
  };
  const RW = {
    // fixed spots, so seasonal layers can find things
    log: [[176, 312], [334, 294]], creek: [[234, 262, 2], [214, 265, 3.4], [196, 270, 5], [208, 277, 7], [176, 284, 9], [120, 291, 12], [70, 303, 15], [20, 317, 18], [-14, 329, 20]],
    rhodo: [[312, 284], [336, 282]], vine: [262, 280], maple: [74, 210],
  };
  // the creek: narrow in the distance, widening as it winds down to the front left
  const creekPath = (k, f, col, o) => {
    const P = RW.creek, top = P.map(([x, y, w]) => [x, y - w * f * 0.45, 0]), bot = P.map(([x, y, w]) => [x + w * f * 0.4, y + w * f * 0.55, 0]).reverse();
    k.cut([...top, ...bot], col, { sh: false, jit: 0.4, o });
  };
  // fog patches (gradients in user space): over the high trunks and canopy, and a soft pool behind the feeder
  const fogVeil = (k, y0, y1, stops, id) => {
    const g = `${k.uid}${id}`, c = k.T(FOG);
    k.def(`<linearGradient id="${g}" x1="0" y1="${y0}" x2="0" y2="${y1}" gradientUnits="userSpaceOnUse">${stops.map(([t, o]) => `<stop offset="${t}" stop-color="${c}" stop-opacity="${o}"/>`).join('')}</linearGradient>`);
    k.raw(`<rect x="-8" y="${y0}" width="${W + 16}" height="${y1 - y0}" fill="url(#${g})"/>`);
  };
  const fogPool = (k, x, y, rx, ry, o, id) => {
    const g = `${k.uid}${id}`, c = k.T(FOG);
    k.def(`<radialGradient id="${g}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset=".6" stop-color="${c}" stop-opacity="${(o * 0.6).toFixed(2)}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`);
    k.raw(`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${g})"/>`);
  };
  const redwoods = {
    R: { hz: 248, sky: ['#a9bfba', '#bdcec7', '#d0ddd4', '#e2eadf'], skyMix: ['#c4d0c8', 0.2], clouds: 0, softSun: true, sunX: 236, sunY: 60, dawnX: 120, duskX: 250 },
    scene(k, R) {
      const hz = R.hz;
      // the high canopy, lost in the fog: big soft sprays across the top
      for (const [x, y, len, dir] of [[10, 40, 70, 1], [150, 52, 58, 1], [262, 70, 56, -1], [300, 34, 66, 1], [390, 28, 64, -1], [60, 74, 50, 1]]) spray(k, x, y, len, dir, mix(NEEDLE, FOG, 0.74), { branch: false, light: false, sh: false });
      // far trunks, ghostly in the fog, unevenly spaced, a few branches with sprays
      for (const [x, w] of [[22, 12], [50, 16], [104, 11], [190, 14], [258, 12], [292, 18], [330, 11], [356, 15], [384, 12]]) trunk(k, x, hz + 4, w, FAR_B, { fog: 0.72, flutes: 0, flare: 0.3 });
      for (const [x, y, len, dir] of [[50, 120, 34, -1], [104, 150, 26, 1], [190, 110, 30, -1], [258, 104, 28, 1], [356, 132, 30, -1], [384, 96, 26, -1]]) spray(k, x, y, len, dir, mix(NEEDLE, FOG, 0.66), { light: false, sh: false, droop: 0.4 });
      fogBand(k, hz - 104, 6, 0.42, 140, 1);
      at(k, 'farFog');
      // the far forest floor
      k.torn((x) => hz + Math.sin(x / 60) * 2, mix('#8a7a5e', FOG, 0.5), { jag: 1, so: 0.05 });
      // middle trunks with side branches hanging sprays; the gap behind the feeder is left to fog and light
      trunk(k, 214, hz + 20, 30, FAR_B, { fog: 0.42, flutes: 3 });
      trunk(k, 78, hz + 22, 28, FAR_B, { fog: 0.4, flutes: 3, lean: -2 });
      for (const [x, y, len, dir] of [[68, 146, 44, -1], [88, 164, 44, 1], [204, 144, 34, -1], [204, 186, 26, -1]]) limb(k, x, y, len, dir, mix(NEEDLE, FOG, 0.3), { light: false, sh: false });
      // a bigleaf maple reaching for the light between the trunks (it turns in the fall)
      part(k, 'maple', () => {
        const [mx, my] = RW.maple;
        k.line([[mx + 6, hz + 26], [mx + 2, my + 30], [mx - 6, my + 4]], '#6e5a48', 3.4, { smooth: true, sh: true });
        k.line([[mx + 2, my + 30], [mx + 22, my + 6]], '#6e5a48', 2.2, { smooth: true });
        k.line([[mx - 2, my + 16], [mx - 26, my + 2]], '#6e5a48', 1.8, { smooth: true });
        for (const [dx, dy, r, c] of [[-28, 4, 13, 0], [22, 2, 14, 1], [-6, -8, 16, 0], [-32, -10, 10, 1], [28, -12, 11, 0], [6, 8, 12, 1], [-16, 12, 10, 1]]) k.blob(mx + dx, my + dy, r, r * 0.7, c ? BIGLEAF : BIGLEAF_L, { lump: 0.2, n: 9, so: 0.12, sh: r > 13 });
        for (let i = 0; i < 8; i++) leafCut(k, mx - 38 + k.rnd() * 76, my - 18 + k.rnd() * 32, 6.4, k.rnd() * 360, i % 2 ? BIGLEAF_L : BIGLEAF, null, 0.7, { sh: false });
      });
      fogBand(k, hz - 44, 4, 0.36, 70, 3);
      // light coming down through the canopy, falling into the gap behind the feeder
      part(k, 'shafts', () => {
        const o = k.tod === 'night' ? 0.06 : 0.16, col = k.tod === 'night' ? '#c8d4f0' : k.tod === 'dusk' ? '#ffd8a0' : '#fff6dc';
        for (const [x0, w0, x1, w1] of [[226, 14, 196, 34], [258, 9, 250, 26], [282, 6, 300, 18]]) k.raw(`<path d="M${x0} 20L${x0 + w0} 20L${x1 + w1} ${hz + 40}L${x1} ${hz + 40}Z" fill="${col}" opacity="${o}"/>`);
      });
      // a vine maple, low and spreading
      part(k, 'vine', () => {
        const [vx, vy] = RW.vine;
        for (const a of [-120, -96, -70, -50]) { const r = a * Math.PI / 180; k.line([[vx, vy], [vx + Math.cos(r) * 26, vy + Math.sin(r) * 22]], '#6e5a48', 1.4); }
        for (const [dx, dy, r] of [[-14, -18, 9], [6, -22, 10], [18, -12, 8], [-4, -10, 8]]) k.blob(vx + dx, vy + dy, r, r * 0.6, dx > 0 ? VINE : VINE_L, { lump: 0.2, n: 8, so: 0.1, sh: dx > 10 });
      });
      // a soft pool of fog behind the feeder, so birds there read against an even ground
      fogPool(k, 290, 196, 96, 96, 0.5, 'rwpool');
      // the giants: one on the left with an old fire scar, one at the right edge, one cut off at the far left
      for (const [x, y, rx] of [[150, hz + 50, 80], [384, hz + 56, 56], [6, hz + 68, 52]]) k.blob(x, y, rx, 7, '#3a2a22', { sh: false, n: 10, o: 0.24 });
      trunk(k, 2, hz + 66, 50, BARK, { flutes: 4, moss: true, roots: true, flare: 0.7 });
      trunk(k, 150, hz + 48, 70, BARK, { flutes: 7, scar: true, moss: true, lean: 3, roots: true, flare: 0.75 });
      trunk(k, 380, hz + 54, 56, BARK, { flutes: 6, moss: true, roots: true, flare: 0.7 });
      at(k, 'trunks');
      // the high trunks and canopy fade up into the fog, strongest under the porch roof
      fogVeil(k, 0, hz - 6, [[0, 0.7], [0.2, 0.56], [0.5, 0.38], [0.78, 0.1], [1, 0]], 'rwveil');
      fogPool(k, 90, 92, 150, 90, 0.5, 'rwtl');
      at(k, 'fog');
      // near canopy: the right-hand giant's lower limbs, hanging sprays over the top right (the top left stays clear)
      part(k, 'canopy', () => {
        // the canopy ceiling, high up under the roof: a dark band hanging ragged needle sprays
        const ceil = (y0, col, ph) => { const P = []; for (let x = -8, i = 0; x <= W + 8; x += 5, i++) { const b = y0 + Math.sin(x / 47 + ph) * 9 + Math.sin(x / 13 + ph) * 3; P.push([x, b + (i % 2 ? 2 + k.rnd() * (k.rnd() < 0.3 ? 14 : 6) : k.J(1.5))]); } k.poly([[-8, -12], ...P, [W + 8, -12]], col, { jit: 0.3, so: 0.08 }); };
        ceil(26, mix(NEEDLE, FOG, 0.55), 1);
        ceil(10, mix(NEEDLE, FOG, 0.25), 3);
        // the right-hand giant's lower limbs, in layered flat sprays
        limb(k, 360, 40, 80, -1, mix(NEEDLE, FOG, 0.25), { light: false, sh: false });
        for (const [x, y, len] of [[356, 64, 72], [354, 104, 56], [360, 134, 34]]) limb(k, x, y, len, -1, NEEDLE);
      });
      // the forest floor: red-brown redwood duff, patched with redwood sorrel
      k.torn((x) => hz + 30 + Math.sin(x / 80 + 1) * 4, DUFF, { jag: 1.2 });
      for (const [x, y, rx] of [[60, hz + 50, 50], [210, hz + 46, 40], [330, hz + 54, 56], [130, hz + 64, 44], [270, hz + 72, 40]]) k.blob(x, y, rx, 7, SORREL, { n: 10, lump: 0.25, sh: false });
      twigs(k, 8, 10, 380, hz + 40, hz + 84, 10, '#8a5a3e');
      // the creek winding up from the front left, low in summer, stones showing
      part(k, 'creek', () => {
        creekPath(k, 1, '#7f9e9a', 0.95);
        creekPath(k, 0.45, '#b4ccc6', 0.7);
        for (const [x, y, w] of [[188, 280, 8], [134, 292, 10], [92, 304, 12], [48, 314, 10], [104, 296, 7]]) rock(k, x, y, w, w * 0.5, '#8a8f84');
      });
      at(k, 'creek');
      // Pacific rhododendron under the big trees
      part(k, 'rhodo', () => {
        for (const [x, y] of RW.rhodo) for (let i = 0; i < 6; i++) leafCut(k, x, y, 12 + k.rnd() * 3, -165 + i * 30 + k.J(6), i % 2 ? RHODO : mix(RHODO, '#7f9a6a', 0.3), null, 0.34, { so: 0.12, sh: i % 3 === 0 });
      });
      at(k, 'rhodo');
      // the nurse log, mossy, with seedlings growing out of it
      part(k, 'log', () => {
        const [[x1, y1], [x2, y2]] = RW.log;
        k.line([[x1, y1], [x2, y2]], '#7a5544', 18, { sh: true, cap: 'butt' });
        k.line([[x1 + 4, y1 - 5], [x2 - 2, y2 - 5]], '#6f8a46', 7, { o: 0.95 });
        k.line([[x1 + 10, y1 - 8], [x2 - 12, y2 - 8]], '#86a256', 3, { o: 0.9 });
        k.blob(x1, y1, 6, 9, '#c69a74', { n: 9 }); k.blob(x1, y1, 3, 5, '#a87a58', { n: 7, sh: false });
        for (const [t, hh] of [[0.3, 16], [0.55, 11], [0.75, 14]]) { const sx = x1 + (x2 - x1) * t, sy = y1 + (y2 - y1) * t - 8; fir(k, sx, sy, hh, 4.6, '#3f6a4a', 4); }
      });
      at(k, 'log');
      for (const [x, y, s] of [[40, hz + 70, 1.15], [250, hz + 86, 1], [108, hz + 54, 0.8], [350, hz + 84, 1.1], [292, hz + 52, 0.7]]) swordFern(k, x, y, s);
      part(k, 'sorrel', () => sorrels(k, Array.from({ length: 22 }, () => [k.rnd() * W, hz + 44 + k.rnd() * 50]), 1.1, ['#86b25e', '#86b25e', '#9cc46a']));
      at(k, 'floor');
      // the near floor, behind and below the railing: darker duff, a carpet of sorrel, needles and cones, ferns spilling over
      k.torn((x) => hz + 90 + Math.sin(x / 90 + 2) * 5 + Math.sin(x / 31) * 2, DUFF_N, { jag: 1.6 });
      const needles = Array.from({ length: 70 }, () => { const x = k.rnd() * W, y = hz + 98 + k.rnd() * 220, l = 4 + k.rnd() * 6; return [[x, y], [x + l, y + k.J(1.2)]]; });
      strokes(k, needles.filter((_, i) => i % 3), '#916a50', 1, 0.7); strokes(k, needles.filter((_, i) => !(i % 3)), '#664836', 1, 0.7);
      const near = [];
      for (const [x, y, rx, ry] of [[70, hz + 122, 40, 9], [250, hz + 114, 34, 7], [372, hz + 132, 36, 10], [170, hz + 168, 44, 10], [26, hz + 204, 36, 9], [300, hz + 196, 42, 11], [140, hz + 256, 50, 11], [352, hz + 274, 36, 10]]) {
        k.blob(x, y, rx, ry, SORREL_N, { n: 12, lump: 0.32, sh: false });
        k.blob(x + rx * 0.3, y - ry * 0.2, rx * 0.5, ry * 0.6, SORREL, { n: 10, lump: 0.3, sh: false, o: 0.6 });
        for (let i = 0; i < 6; i++) { const a = k.rnd() * 6.28; near.push([x + Math.cos(a) * rx * (0.6 + k.rnd() * 0.5), y + Math.sin(a) * ry * (0.6 + k.rnd() * 0.5)]); }
      }
      sorrels(k, near, 1.4, ['#6f9e4e', '#80ac58']);
      for (const [x, y, rx] of [[150, hz + 104, 40], [330, hz + 150, 50], [60, hz + 160, 36], [230, hz + 220, 60], [80, hz + 290, 50]]) k.blob(x, y, rx, rx * 0.16, DUFF_D, { n: 10, lump: 0.3, sh: false, o: 0.7 });
      twigs(k, 14, 0, W, hz + 100, hz + 300, 13, '#9a6444');
      for (let i = 0; i < 6; i++) pineCone(k, 10 + k.rnd() * 370, hz + 104 + k.rnd() * 190, 1 + k.rnd() * 0.4);
      k.line([[200, hz + 142], [252, hz + 134], [300, hz + 138]], '#5e3e2e', 4, { sh: true, smooth: true });
      for (const [x, y, s] of [[96, hz + 96, 1.2], [318, hz + 100, 1.3], [12, hz + 104, 1]]) swordFern(k, x, y, s, '#3a6238');
      at(k, 'near');
    },
    seasons: {
      // winter rain: dark wet bark, deep fog, the creek running full, mushrooms on the log, the maples bare
      winter: {
        map: { [BARK]: '#5a3024', [BARK_D]: '#4a2820', [FAR_B]: '#4e3e3a', [DUFF]: '#6e5040', [DUFF_N]: '#5a4032', [DUFF_D]: '#4a3428', '#7a5544': '#5a3c30', '#6f8a46': '#5f8a3e', '#86a256': '#74a04a', [SORREL]: '#5f8e44', [SORREL_N]: '#55803e' },
        hide: ['shafts', 'maple', 'vine'],
        at: {
          farFog(k, hz) { fogBand(k, hz - 120, 6, 0.4, 150, 2); },
          maple(k, hz) { bareTree(k, RW.maple[0], hz + 24, 74, 3.4, '#5e5448'); for (const [x, y] of [[70, 222], [84, 206]]) k.blob(x, y, 4, 2.4, '#6f8a46', { sh: false, n: 6 }); },
          vine(k) { const [vx, vy] = RW.vine; for (const a of [-120, -96, -70, -50]) { const r = a * Math.PI / 180; k.line([[vx, vy], [vx + Math.cos(r) * 26, vy + Math.sin(r) * 22]], '#5e5448', 1.3); k.line([[vx + Math.cos(r) * 16, vy + Math.sin(r) * 14], [vx + Math.cos(r + 0.4) * 24, vy + Math.sin(r + 0.4) * 22]], '#5e5448', 0.9); } },
          trunks(k) {
            // rain running down the wet bark: darker streaks
            for (const [x, w] of [[150, 70], [380, 56], [2, 50]]) for (let i = 0; i < 4; i++) { const sx = x - w * 0.35 + k.rnd() * w * 0.7; k.line([[sx, 90 + k.rnd() * 60], [sx + k.J(1), 250 + k.rnd() * 40]], '#2a1814', 2 + k.rnd() * 2, { o: 0.25 }); }
          },
          creek(k) {
            creekPath(k, 1.6, '#6f8c8a', 0.95);
            creekPath(k, 0.7, '#9cb8b6', 0.6);
            for (const [x, y, w] of [[176, 284, 6], [130, 292, 8], [84, 304, 10], [40, 316, 12]]) k.line([[x - w, y], [x - w * 0.2, y - 1.6], [x + w, y]], '#eef2ee', 1.2, { smooth: true, o: 0.85 });
          },
          log(k) {
            const [[x1, y1], [x2, y2]] = RW.log;
            for (const [t, s] of [[0.15, 1], [0.22, 0.7], [0.48, 0.9], [0.62, 1.2], [0.68, 0.8]]) { const x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t - 7; k.line([[x, y + 4], [x, y - 2 * s]], '#efe4cc', 1.6 * s); k.blob(x, y - 3 * s, 4.4 * s, 2.4 * s, t > 0.5 ? '#c8702e' : '#e8a040', { n: 8, so: 0.18 }); }
            for (let i = 0; i < 4; i++) k.blob(x1 + 30 + i * 22, y1 - 2 - i * 3, 3, 1.6, '#e8dcc0', { n: 6, sh: false });
          },
          near(k, hz) { for (const [x, y, w] of [[120, hz + 130, 30], [290, hz + 120, 24], [60, hz + 230, 34], [260, hz + 250, 28]]) { k.blob(x, y, w, w * 0.18, '#7a8e92', { n: 10, sh: false, o: 0.85 }); k.line([[x - w * 0.5, y - 1], [x + w * 0.3, y - 1.4]], '#c8d4d6', 0.9, { o: 0.8 }); } },
          fog(k, hz) { fogBand(k, 120, 10, 0.3, 90, 1); fogBand(k, hz - 10, 6, 0.32, 40, 4); },
        },
      },
      // spring: the rhododendrons in pink bloom, western trillium white on the floor, the maples in fresh leaf
      spring: {
        map: { [BIGLEAF]: '#a8cc62', [BIGLEAF_L]: '#bcd878', [VINE]: '#94c460', [VINE_L]: '#aad470', [DUFF]: '#8a6a50', [SORREL]: '#7aa852', [SORREL_N]: '#6c9a48', [NEEDLE_L]: '#7a9e5c' },
        hide: ['shafts'],
        at: {
          maple(k) { const [mx, my] = RW.maple; for (let i = 0; i < 12; i++) { const x = mx - 26 + k.rnd() * 52, y = my - 10 + k.rnd() * 18; k.line([[x, y], [x + 0.4, y + 5]], '#dade7a', 1.8); } },
          rhodo(k) {
            for (const [x, y] of [[310, 274], [328, 278], [346, 286], [322, 292], [300, 288]]) { k.blob(x, y, 6.4, 5.2, '#d86aa0', { n: 9, lump: 0.2, so: 0.14 }); for (let i = 0; i < 5; i++) { const a = i * 1.26 + k.rnd(); k.dot(x + Math.cos(a) * 3.4, y + Math.sin(a) * 2.6, 2.2, '#eea4c8'); } k.dot(x, y, 1.4, '#f8d8e8'); }
          },
          floor(k, hz) {
            trilliums(k, [[24, hz + 56], [70, hz + 82], [128, hz + 72], [222, hz + 76], [286, hz + 70], [370, hz + 64], [176, hz + 88], [330, hz + 92]], 1);
          },
          near(k, hz) { trilliums(k, [[60, hz + 126], [180, hz + 118], [280, hz + 150], [360, hz + 124], [120, hz + 190], [230, hz + 200]], 1.4); },
        },
      },
      // summer: the marine layer rolls in low and thick under the canopy; the duff dry and brown
      summer: {
        map: { [DUFF]: '#a57c5a', [DUFF_N]: '#86624a' },
        at: {
          farFog(k, hz) { fogBand(k, hz - 70, 5, 0.5, 90, 4); },
          floor(k, hz) { dabs(k, 18, 8, 382, hz + 46, hz + 92, ['#b0784e', '#9a6a44'], 0.8); },
          trunks(k, hz) { fogBand(k, hz - 90, 7, 0.66, 130, 2, true); fogBand(k, hz - 40, 5, 0.55, 80, 5, true); },
          near(k, hz) { fogBand(k, hz + 60, 6, 0.42, 70, 1, true); },
        },
      },
      // fall: bigleaf maple gold and vine maple scarlet among the evergreens, leaves down, the first rains' mushrooms, a banana slug
      fall: {
        map: { [BIGLEAF]: '#e0b43a', [BIGLEAF_L]: '#ecc858', [VINE]: '#d0502e', [VINE_L]: '#e2763a', [DUFF]: '#9a6a4c', [DUFF_N]: '#7e5840' },
        at: {
          floor(k, hz) {
            const cols = ['#e0b43a', '#ecc858', '#d0502e', '#c88a30'];
            dabs(k, 34, 6, 384, hz + 44, hz + 96, cols, 1);
            for (const [x, y, s, c] of [[30, hz + 62, 1, '#b07a48'], [200, hz + 60, 0.9, '#c89048'], [270, hz + 82, 1.1, '#e0a03a'], [378, hz + 74, 1, '#b07a48'], [120, hz + 84, 0.8, '#c89048']]) { mushroom(k, x, y, s, c); mushroom(k, x + 5, y + 1, s * 0.7, c); }
          },
          log(k) {
            const [[x1, y1], [x2, y2]] = RW.log;
            for (let i = 0; i < 6; i++) { const t = k.rnd(); litter(k, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t - 9, i % 2 ? '#e0b43a' : '#d0502e', 0.9); }
            for (const t of [0.2, 0.42, 0.46]) mushroom(k, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t - 7, 0.9, '#c8702e');
            slug(k, x1 + (x2 - x1) * 0.7, y1 + (y2 - y1) * 0.7 - 6, 1.1);
          },
          near(k, hz) {
            const cols = ['#e0b43a', '#ecc858', '#d0502e', '#c88a30'];
            dabs(k, 44, 0, W, hz + 96, hz + 300, cols, 1.4);
            for (const [x, y] of [[160, hz + 128], [340, hz + 170], [40, hz + 150]]) { mushroom(k, x, y, 1.4, '#b8783e'); mushroom(k, x + 7, y + 2, 1, '#c89048'); }
            slug(k, 250, hz + 160, 1.4);
          },
        },
      },
    },
    fx: { winter: { kind: 'rain', n: 30 }, summer: null },
  };
  // western trillium: three broad leaves and three white petals with a yellow eye (one path per colour for the lot)
  function trilliums(k, spots, s) {
    const leaves = [], petals = [], eyes = [];
    for (const [x, y] of spots) {
      for (let i = 0; i < 3; i++) { const a = (120 + i * 120) * Math.PI / 180; leaves.push([[x + Math.cos(a) * 1.4 * s, y + 2 * s + Math.sin(a) * 0.8 * s], [x + Math.cos(a) * 5 * s, y + 2 * s + Math.sin(a) * 2.6 * s]]); }
      for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2.094; petals.push([[x + Math.cos(a) * 2.4 * s, y - 2 * s + Math.sin(a) * 2 * s]]); }
      eyes.push([[x, y - 2 * s]]);
    }
    strokes(k, leaves, '#4f7e40', 3.6 * s); strokes(k, petals, '#fbf8f0', 4.8 * s); strokes(k, eyes, '#f2d36a', 1.8 * s);
  }

  // ───────────── mountain lake ─────────────
  const MH = 222, PX = 206, PY = 116;
  const ROCK = '#8590a6', ROCK_D = '#6a7590';
  const MEADOW = '#8fb46a', MEADOW_D = '#78a05a', MEADOW_N = '#6c9450', LARCH = '#86a066', LARCH_D = '#76925a', TUFT = '#5f8446', SHRUB = '#567c44', SHRUB_L = '#6e9058', SHRUB_D = '#466a38', WATER = '#6a9cba', FIR = '#3a5a50', FIR_L = '#47685c';
  // the volcano's outline: concave flanks, a small summit notch and a shoulder on the left
  const cone = (x) => {
    const base = MH - 4, d = x - PX, half = d < 0 ? 186 : 200, t = Math.min(1, Math.abs(d) / half);
    let y = base - (base - PY) * (1 - t) ** 1.7;
    y += Math.exp(-(((x - 130) / 16) ** 2)) * -7;
    if (Math.abs(d) < 7) y += 2.2 * (1 - Math.abs(d) / 7);
    return y + Math.sin(x / 9) * 0.6;
  };
  // snow on the cone above `line`, with glaciers running down the gullies (fingers scales how far); the west face in shade
  const GLACIERS = [[124, 5, 10], [146, 9, 24], [166, 4, 14], [184, 7, 36], [205, 4, 16], [222, 8, 30], [246, 6, 18], [266, 7, 10]];
  const snowCap = (k, line, col, fingers = 1, shade = true, { tf = (p) => p, o: oo = 1, shadeCol = '#c9d3e4', shadeO = 0.55 } = {}) => {
    const run = (x0, x1, c, o = 1, ridge) => {
      const top = [], bot = [];
      for (let x = x0; x <= x1; x += 3) {
        const y = cone(x);
        let lv = line + Math.sin(x / 5) * 1.4;
        for (const [gx, gw, gl] of GLACIERS) lv += fingers * gl * Math.exp(-(((x - gx) / gw) ** 2)) * (line - PY) / 50;
        // the shaded west face ends along a ridge running down to the left from the summit
        if (ridge) lv = Math.min(lv, PY + 1 + (PX - x) * 1.9);
        if (y < lv - 1) { top.push([x, y - 0.3]); bot.unshift([x, lv]); }
      }
      if (top.length > 2) k.poly([...top, ...bot].map(tf), c, { sh: false, jit: 0.3, o: o * oo });
    };
    run(20, 392, col);
    if (shade) run(20, PX + 2, shadeCol, shadeO, true);
  };
  // the mountain upside down in the lake, squashed, darker and bluer
  const mirror = ([x, y]) => [x, MH + 3 + (MH - y) * 0.48];
  const reflSnow = (k, line, fingers) => snowCap(k, line, mix('#f3f5f8', WATER, 0.42), fingers, true, { tf: mirror, o: 0.8, shadeCol: mix('#c9d3e4', WATER, 0.5) });
  // bare rock that holds no snow: headwalls under the summit and the steep ribs, so a white mountain still has faces
  const rockFaces = (k, col) => {
    // long tapering ribs of rock between the glacier gullies, running down the fall line, plus the dark summit crags
    for (const [x, len, w] of [[135, 22, 2.6], [156, 34, 3.2], [175, 44, 3.6], [194, 40, 3.4], [214, 46, 3.6], [234, 40, 3.2], [256, 30, 3], [276, 18, 2.4]]) {
      const y = cone(x) + 2, dx = (x - PX) * 0.28, P = [];
      for (let i = 0; i <= 4; i++) { const t = i / 4, ww = w * (1 - t * 0.75); P.push([x + dx * t - ww / 2 + Math.sin(t * 5 + x) * 1.2, y + len * t]); }
      for (let i = 4; i >= 0; i--) { const t = i / 4, ww = w * (1 - t * 0.75); P.push([x + dx * t + ww / 2 + Math.sin(t * 5 + x) * 1.2, y + len * t]); }
      k.poly(P, col, { sh: false, jit: 0.4, o: 0.85 });
    }
    for (const [x, w] of [[PX - 6, 5], [PX + 8, 6]]) { const y = cone(x); k.cut([[x - w, y + 1.5, 1], [x, y + 0.5], [x + w, y + 2, 1], [x + w * 0.3, y + 7]], col, { sh: false, jit: 0.3, o: 0.9 }); }
  };
  const SHORE_FIRS = [[8, 26, 7], [24, 18, 5], [38, 30, 7], [54, 20, 5], [70, 16, 4], [92, 22, 5], [278, 18, 5], [296, 24, 6], [316, 16, 4], [334, 28, 7], [352, 20, 5], [370, 30, 7], [386, 22, 6]];
  const LARCHES = [[106, 22, 6], [120, 30, 7], [136, 24, 6], [150, 18, 5], [258, 24, 6], [270, 18, 5]];
  const TALL = [[372, 300, 160, 20], [390, 304, 120, 16], [14, 302, 132, 18]];
  const CAB = [40, 302];
  const mountain = {
    R: { hz: MH, sky: ['#7fb0d8', '#9fc6e4', '#c2dcee', '#e4eff0'], skyMix: null, clouds: 1, sunX: 330, sunY: 70, dawnX: 100, duskX: 300 },
    scene(k, R) {
      const hz = R.hz;
      // far blue ridges either side of the mountain's foot
      k.torn((x) => hz - 22 + Math.sin(x / 40) * 6 + Math.sin(x / 13 + 2) * 2, '#a9b8cc', { jag: 1.2, so: 0.05, bottom: hz + 6 });
      // the volcano: rock, a shaded west flank, snow and glaciers, dark ribs of rock in the snow
      const prof = along(-8, W + 8, 4, cone);
      k.poly([...prof, [W + 8, hz + 4], [-8, hz + 4]], ROCK, { jit: 0.3, so: 0.08 });
      const shade = []; for (let x = 0; x <= PX; x += 4) shade.push([x, cone(x)]);
      k.poly([...shade, [PX + 10, hz - 2], [0, hz - 2]], ROCK_D, { sh: false, jit: 0.3, o: 0.55 });
      part(k, 'peakSnow', () => snowCap(k, 164, '#f3f5f8'));
      at(k, 'peak');
      // dark rock ribs between the glaciers
      for (const [x0, x1, y1] of [[PX - 5, 180, 158], [PX - 14, 160, 166], [PX + 5, 204, 150], [PX + 9, 226, 156]]) k.poly([[x0 - 1.4, cone(x0) + 5], [x0 + 1.4, cone(x0) + 5], [x1 + 2, y1], [x1 - 1, y1 + 3]], ROCK_D, { sh: false, jit: 0.3, o: 0.85 });
      // forest climbing the mountain's lower slopes, then the far shore
      k.torn((x) => hz - 16 + Math.sin(x / 26 + 1) * 3 + Math.sin(x / 9) * 1.4 + (Math.abs(x - PX) < 60 ? 4 : 0), '#617f74', { jag: 1.6, so: 0.05, bottom: hz + 4 });
      k.torn((x) => hz - 6 + Math.sin(x / 60 + 1) * 3, '#56786a', { jag: 1, so: 0.08, bottom: hz + 4 });
      for (const [x, hh, w] of SHORE_FIRS) fir(k, x, hz + 2, hh, w, x % 3 ? FIR : FIR_L, 4);
      part(k, 'larches', () => { for (const [x, hh, w] of LARCHES) fir(k, x, hz + 2, hh, w, x % 2 ? LARCH : LARCH_D, 4); });
      at(k, 'shore');
      // the lake: still water, the mountain reflected soft and upside down
      k.torn((x) => hz + 2 + Math.sin(x / 90) * 0.4, '#6a9cba', { jag: 0.4, rimW: 1, so: 0.06 });
      k.poly([[-8, hz + 3], ...along(-8, W + 8, 4, (x) => mirror([x, cone(x)])[1]), [W + 8, hz + 3]], mix(ROCK_D, WATER, 0.35), { sh: false, jit: 0.2, o: 0.85 });
      k.poly([[-8, hz + 3], ...along(-8, PX, 4, (x) => mirror([x, cone(x)])[1]), [PX + 10, hz + 3]], mix(ROCK_D, '#2e3e58', 0.3), { sh: false, jit: 0.2, o: 0.4 });
      part(k, 'peakRefl', () => reflSnow(k, 164, 1));
      at(k, 'refl');
      k.poly([[-8, hz + 3], ...along(-8, W + 8, 8, (x) => hz + 9 + Math.sin(x / 11) * 1.4), [W + 8, hz + 3]], mix(FIR, WATER, 0.35), { sh: false, o: 0.75 });
      // ripples breaking the reflection up: bands of plain water and a few bright glints
      for (let i = 0; i < 11; i++) { const y = hz + 12 + i * 4.4 + k.J(0.8); k.line([[-8, y], [W + 8, y + k.J(0.6)]], WATER, 0.9 + i * 0.12, { o: 0.75, dash: `${26 + k.rnd() * 40} ${8 + k.rnd() * 16}` }); }
      for (const [x, y, w] of [[30, hz + 26, 60], [150, hz + 34, 80], [250, hz + 44, 50], [90, hz + 50, 70], [300, hz + 30, 40], [200, hz + 18, 30]]) k.line([[x, y], [x + w, y]], '#dbe8f0', 0.9, { o: 0.6 });
      at(k, 'lake');
      // the near shore: a meadow running down to the water
      k.torn((x) => hz + 62 + Math.sin(x / 70 + 2) * 4 + (x < 120 ? -6 : 0), MEADOW, { jag: 1.2 });
      // a little dock and a red canoe tied up beside it
      part(k, 'dock', () => {
        for (const [x, y] of [[241, hz + 54], [254, hz + 54], [236, hz + 62], [253, hz + 62]]) k.line([[x, y], [x, y + 5]], '#5e4a3a', 1.6);
        k.poly([[226, hz + 70], [250, hz + 70], [256, hz + 54], [240, hz + 54]], '#a8896a', { jit: 0.3, so: 0.18 });
        for (let i = 1; i < 5; i++) { const t = i / 5; k.line([[226 + 14 * t, hz + 70 - 16 * t], [250 + 6 * t, hz + 70 - 16 * t]], '#86684e', 0.7, { o: 0.7 }); }
      });
      at(k, 'dock');
      part(k, 'canoe', () => {
        k.cut([[258, hz + 56, 1], [272, hz + 60], [302, hz + 60], [314, hz + 54, 1], [300, hz + 56], [272, hz + 57]], '#c8553d', { jit: 0.3, so: 0.14 });
        k.line([[262, hz + 56.4], [310, hz + 54.6]], '#f2e6cc', 1, { o: 0.9 });
        k.line([[255, hz + 56], [262, hz + 56]], '#d9c8a4', 0.6);
        k.poly([[260, hz + 62], [312, hz + 60], [306, hz + 64], [266, hz + 65]], mix('#c8553d', '#6a9cba', 0.6), { sh: false, o: 0.5 });
      });
      // the log cabin on the left shore, with a stone chimney
      const [cx, cy] = CAB;
      k.rect(cx + 44, cy - 50, 9, 30, '#9a958a', { jit: 0.4 });
      k.rect(cx, cy - 30, 56, 30, '#9a6a48', { jit: 0.4 });
      for (let i = 1; i < 6; i++) k.line([[cx + 1, cy - 30 + i * 5], [cx + 55, cy - 30 + i * 5]], '#6e4a34', 0.9, { o: 0.8 });
      for (const ex of [cx - 1.6, cx + 57.6]) for (let i = 0; i < 6; i++) k.dot(ex, cy - 27.6 + i * 5, 1.6, '#c69a74');
      windowGlow(k, cx + 8, cy - 22, 11, 9, '#4a3428');
      k.rect(cx + 34, cy - 20, 9, 20, '#5e4030', { sh: false, jit: 0.3 });
      k.poly([[cx - 6, cy - 28], [cx + 28, cy - 48], [cx + 62, cy - 28]], '#4f5f52', { jit: 0.4 });
      k.line([[cx - 6, cy - 28], [cx + 62, cy - 28]], '#3a463c', 1.2);
      at(k, 'cabin');
      // subalpine firs: tall dark spires at the edges
      for (const [x, b, hh, w] of TALL) fir(k, x, b, hh, w, FIR, 8);
      at(k, 'firs');
      // the meadow in flower: lupine and paintbrush
      k.torn((x) => hz + 84 + Math.sin(x / 60 + 4) * 4, MEADOW_D, { jag: 1.3 });
      part(k, 'flowers', () => {
        for (let i = 0; i < 26; i++) { const x = 100 + (i * 13.7) % 270 + k.J(4), y = hz + 74 + k.rnd() * 28; if (i % 3) flowerSpike(k, x, y, 9 + k.rnd() * 4, i % 2 ? '#6a5cc8' : '#8474dc', 4); else flowerSpike(k, x, y, 7 + k.rnd() * 3, '#e0442e', 3); }
        for (let i = 0; i < 10; i++) daisy(k, 20 + k.rnd() * 360, hz + 96 + k.rnd() * 20, 1.8, '#fbf6ea', '#f2c14e');
      });
      at(k, 'meadow');
      k.torn((x) => hz + 110 + Math.sin(x / 90 + 1) * 4, MEADOW_N, { jag: 1.3 });
      // the near meadow: low huckleberry and heather mounds, grass tufts, stones, so the band under the railing has a texture
      for (const [x, y, r] of [[30, hz + 132, 18], [120, hz + 146, 22], [236, hz + 136, 16], [330, hz + 150, 24], [80, hz + 196, 26], [270, hz + 206, 22], [170, hz + 250, 28], [370, hz + 240, 20], [20, hz + 270, 22]]) {
        k.blob(x, y, r, r * 0.38, SHRUB, { n: 11, lump: 0.25, so: 0.1 });
        k.blob(x - r * 0.2, y - r * 0.12, r * 0.6, r * 0.2, SHRUB_L, { n: 9, sh: false, o: 0.8 });
        for (let i = 0; i < 5; i++) k.dot(x - r * 0.8 + k.rnd() * r * 1.6, y - r * 0.3 + k.rnd() * r * 0.5, 1.4, i % 2 ? SHRUB_L : SHRUB_D);
      }
      tufts(k, 30, 6, 384, hz + 122, hz + 312, 1.1, TUFT);
      tufts(k, 14, 10, 380, hz + 88, hz + 108, 0.7, TUFT);
      for (const [x, y] of [[180, hz + 116], [60, hz + 120], [320, hz + 118]]) rock(k, x, y, 20, 10, '#8a8a86');
      for (const [x, y, w] of [[214, hz + 168, 12], [40, hz + 230, 16], [310, hz + 280, 14], [130, hz + 300, 10]]) rock(k, x, y, w, w * 0.5, '#8a8a86');
      at(k, 'near');
    },
    seasons: {
      // deep winter: the mountain white to its foot, the lake frozen over, snow on every fir, smoke from the cabin
      winter: {
        sky: ['#c8d8e8', 0.42], stain: ['#c4d0e0', 0.1],
        map: { [MEADOW]: '#eef2f6', [MEADOW_D]: '#e4eaf2', [MEADOW_N]: '#dde4ee', '#56786a': '#6c8078', '#a9b8cc': '#b8c4d4', [SHRUB]: '#e8edf4', [SHRUB_L]: '#f8fafc', [SHRUB_D]: '#d8e0ea', [TUFT]: '#a08e70' },
        hide: ['flowers', 'canoe', 'larches', 'peakSnow', 'peakRefl'],
        at: {
          peak(k) { snowCap(k, MH - 2, snowCol(k), 0, true, { shadeCol: '#a8b6cc', shadeO: 0.85 }); rockFaces(k, ROCK_D); },
          shore(k, hz) {
            for (const [x, hh, w] of SHORE_FIRS) snowOn(k, [[x - w * 0.6, hz - hh * 0.3], [x, hz - hh + 1], [x + w * 0.6, hz - hh * 0.3]], 1.4, { so: 0.04 });
            for (const [x, hh] of LARCHES) { k.line([[x, hz + 2], [x, hz + 2 - hh]], '#8a7a6a', 1.4); for (let i = 1; i < 5; i++) { const y = hz + 2 - hh * i / 5; k.line([[x - 4 + i * 0.6, y + 2], [x, y], [x + 4 - i * 0.6, y + 2]], '#8a7a6a', 0.7); } }
          },
          lake(k, hz) {
            // the lake frozen: blue-grey ice, a dull ghost of the mountain in it, drifts blown across, cracks
            k.torn((x) => hz + 2.6, '#9fb4c6', { jag: 0.3, rimW: 0.8, so: 0.04, bottom: hz + 66 });
            k.poly([[-8, hz + 3], ...along(-8, W + 8, 6, (x) => mirror([x, cone(x)])[1]), [W + 8, hz + 3]], '#b4c4d2', { sh: false, jit: 0.2, o: 0.5 });
            for (const [x, y, w] of [[60, hz + 16, 60], [200, hz + 12, 44], [320, hz + 20, 70], [130, hz + 34, 80], [270, hz + 44, 56], [30, hz + 46, 40]]) k.cut([[x - w / 2, y, 1], [x - w * 0.1, y - 2.2], [x + w * 0.3, y - 1.4], [x + w / 2, y + 0.4, 1], [x, y + 1.2]], '#e8eef4', { jit: 0.4, sh: false, o: 0.85 });
            k.torn((x) => hz + 2 + Math.sin(x / 17) * 1.4 + (Math.sin(x / 41) > 0.3 ? 2.6 : 0), snowCol(k), { jag: 0.6, rimW: 0.6, so: 0.04, bottom: hz + 6 });
            for (const P of [[[20, hz + 24], [60, hz + 28], [84, hz + 26], [120, hz + 31]], [[160, hz + 20], [188, hz + 26], [214, hz + 24], [236, hz + 30], [262, hz + 28]], [[290, hz + 36], [322, hz + 33], [350, hz + 40], [392, hz + 38]], [[90, hz + 44], [118, hz + 52], [150, hz + 48]], [[188, hz + 26], [196, hz + 38], [190, hz + 50]]]) k.line(P, '#6f889e', 0.8, { o: 0.8 });
            for (const [x, y] of [[150, hz + 40], [330, hz + 26]]) { k.dot(x, y, 1.6, '#3b3f45'); }
          },
          dock(k, hz) {
            k.poly([[229, hz + 67.6], [248.6, hz + 67.6], [254.4, hz + 54.4], [241, hz + 54.4]], snowCol(k), { jit: 0.2, sh: false, o: 0.92 });
            k.line([[226, hz + 70], [250, hz + 70]], '#86684e', 2.2);
            for (const [x, y] of [[236, hz + 62], [253, hz + 62]]) k.blob(x, y - 0.6, 1.8, 1.1, snowCol(k), { n: 6, sh: false });
          },
          canoe(k, hz) { k.blob(286, hz + 70, 18, 4, snowCol(k), { n: 10, so: 0.12 }); k.line([[272, hz + 72], [300, hz + 72]], '#c8553d', 1.6, { o: 0.8 }); },
          cabin(k) {
            const [cx, cy] = CAB;
            snowOn(k, [[cx - 7, cy - 27], [cx + 28, cy - 48], [cx + 63, cy - 27]], 5, { under: 2 });
            snowOn(k, along(cx - 6, cx + 64, 10, () => cy + 1), 6);
            k.blob(cx + 48.5, cy - 52, 5.6, 2.4, snowCol(k), { sh: false, n: 7 });
            if (k.tod !== 'night') for (let i = 0; i < 4; i++) k.blob(cx + 50 + i * 6, cy - 60 - i * 9, 4 + i * 1.6, 3 + i, '#eef0f2', { sh: false, o: 0.7 - i * 0.12, n: 8 });
          },
          firs(k) {
            for (const [x, b, hh, w] of TALL) for (let i = 1; i <= 8; i++) { const t = i / 8, y = b - hh + hh * t * 0.94, wo = w * (0.22 + 0.78 * t), wi = w * (0.1 + 0.5 * t); snowOn(k, [[x - wo + 1, y - 0.6], [x - wi * 0.6, y - hh * 0.035], [x + wi * 0.6, y - hh * 0.035], [x + wo - 1, y - 0.6]], 2.2, { so: 0.06, under: 0.8 }); }
          },
          meadow(k, hz) { for (const [x, y, r] of [[120, hz + 96, 30], [260, hz + 100, 40], [360, hz + 92, 26]]) k.blob(x, y, r, r * 0.14, '#ffffff', { sh: false, n: 10, o: 0.6 }); },
        },
      },
      // spring: snow still deep on the mountain, the lake ice breaking up, avalanche lilies along the melting snowbanks
      spring: {
        map: { [MEADOW]: '#a8b878', [MEADOW_D]: '#96a868', [MEADOW_N]: '#869a5a', [LARCH]: '#a8c47a', [LARCH_D]: '#98b46c', [SHRUB]: '#7a8a50', [SHRUB_L]: '#8e9e62', [SHRUB_D]: '#64743e', [TUFT]: '#86a05a' },
        hide: ['flowers', 'peakSnow', 'peakRefl'],
        at: {
          peak(k) { snowCap(k, 188, '#f3f5f8', 0.8); },
          refl(k) { reflSnow(k, 188, 0.8); },
          shore(k, hz) { for (const [x, w] of [[16, 30], [86, 22], [300, 26], [360, 34]]) k.blob(x, hz - 1, w, 3, '#eef2f4', { sh: false, n: 9, o: 0.9 }); },
          lake(k, hz) {
            const floes = [[20, hz + 8, 46, 4], [86, hz + 10, 30, 3], [140, hz + 7, 60, 4], [222, hz + 9, 40, 3.4], [280, hz + 7, 64, 4], [360, hz + 10, 40, 3.6], [60, hz + 22, 24, 2.4], [190, hz + 24, 30, 2.6], [320, hz + 22, 22, 2.2], [112, hz + 36, 16, 1.8]];
            for (const [x, y, w, hh] of floes) k.cut([[x - w / 2, y, 1], [x - w * 0.3, y - hh * 0.6], [x + w * 0.2, y - hh * 0.5], [x + w / 2, y, 1], [x + w * 0.2, y + hh * 0.6], [x - w * 0.3, y + hh * 0.5]], '#e8f0f4', { jit: 0.6, so: 0.08 });
          },
          meadow(k, hz) {
            for (const [x, y, w] of [[150, hz + 80, 40], [300, hz + 86, 50], [40, hz + 104, 36], [230, hz + 104, 30]]) {
              k.blob(x, y, w, 3.6, '#f2f5f8', { n: 14, lump: 0.3, so: 0.08 });
              for (let i = 0; i < 6; i++) { const fx = x - w + 4 + i * (w * 2 - 8) / 5 + k.J(3), fy = y + 7 + k.rnd() * 4; k.line([[fx, fy + 4], [fx, fy - 2]], '#6f8a4a', 0.8); for (const a of [-2.4, -1.6, -0.8]) k.line([[fx, fy - 2], [fx + Math.cos(a) * 3, fy - 2 + Math.sin(a) * -2]], '#fbf8f0', 1.3); k.dot(fx, fy - 1.6, 0.7, '#f2c14e'); }
            }
          },
        },
      },
      // summer: lupine and paintbrush, the snow pulled back to the summit glaciers
      summer: {
        at: {
          meadow(k, hz) { for (let i = 0; i < 8; i++) flowerSpike(k, 20 + k.rnd() * 90, hz + 90 + k.rnd() * 16, 8, i % 2 ? '#e0442e' : '#6a5cc8', 3); },
        },
      },
      // fall: huckleberry meadows gone red, golden larches, a first dusting high on the mountain
      fall: {
        sky: ['#c4d6e4', 0.12],
        map: { [MEADOW]: '#b8683e', [MEADOW_D]: '#a85a3c', [MEADOW_N]: '#94764a', [LARCH]: '#e8b836', [LARCH_D]: '#d8a02a', [SHRUB]: '#b8442c', [SHRUB_L]: '#d0603a', [SHRUB_D]: '#3a3260', [TUFT]: '#c4a462' },
        hide: ['flowers', 'peakSnow', 'peakRefl'],
        at: {
          peak(k) { snowCap(k, 156, '#f3f5f8', 0.8); snowCap(k, 136, '#fbfcfe', 0, false); },
          refl(k) { reflSnow(k, 156, 0.8); },
          near(k, hz) {
            for (let i = 0; i < 18; i++) k.blob(10 + k.rnd() * 370, hz + 124 + k.rnd() * 180, 5 + k.rnd() * 5, 2.4, i % 3 ? '#d04a2c' : '#e07a36', { n: 8, lump: 0.25, sh: false });
            tufts(k, 16, 6, 384, hz + 130, hz + 310, 1.1, '#d8b86a');
          },
          meadow(k, hz) {
            for (let i = 0; i < 16; i++) { const x = 10 + k.rnd() * 370, y = hz + 76 + k.rnd() * 30; k.blob(x, y, 7 + k.rnd() * 5, 3, i % 3 ? '#d8402a' : '#e8803a', { n: 8, lump: 0.25, sh: false }); }
            for (let i = 0; i < 10; i++) k.dot(20 + k.rnd() * 360, hz + 80 + k.rnd() * 28, 1.2, '#3a3260');
          },
        },
      },
    },
    fx: { winter: { kind: 'snow', n: 28 }, spring: null, summer: null, fall: { kind: 'leaf', n: 6, cols: ['#e8b836', '#d8a02a', '#d8402a'] } },
  };

  return { pacific_redwoods: redwoods, pacific_mountain: mountain };
}
