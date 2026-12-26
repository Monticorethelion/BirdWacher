// Porch views for pacific_coast: a coast redwood grove in the fog, and a Cascade volcano over a still mountain lake.
export default function views(h) {
  const { W, mix, fir, rock, leafCut, part, at, snowCol, along, snowOn, bareTree, litter, windowGlow } = h;
  // many small strokes (or dots: a one-point list) of one colour drawn as a single path, so ground texture stays light
  const r1 = (n) => Math.round(n * 10) / 10;
  const strokes = (k, segs, col, w, o = 1) => { if (segs.length) k.raw(`<path d="${segs.map((P) => 'M' + P.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L') + (P.length === 1 ? 'h0' : '')).join('')}" fill="none" stroke="${k.T(col)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o < 1 ? ` opacity="${o}"` : ''}/>`); };
  // a grass tuft as one zigzag stroke
  const tuftSeg = (x, y, s) => { const P = []; for (const a of [-50, -20, 8, 36]) { const r = a * Math.PI / 180; P.push([x + Math.sin(r) * 7 * s, y - Math.cos(r) * 8 * s], [x, y]); } P.pop(); return P; };
  const tufts = (k, n, x0, x1, y0, y1, s, col) => strokes(k, Array.from({ length: n }, () => tuftSeg(x0 + k.rnd() * (x1 - x0), y0 + k.rnd() * (y1 - y0), s * (0.85 + k.rnd() * 0.3))), col, 1.2);

  // ───────────── redwood grove ─────────────
  // FAR_B is the bark of the trunks back in the fog: browner and greyer, so fog turns it to a soft taupe, not pink or birch-white
  const BARK = '#8a4a34', BARK_D = '#6e3a2b', FAR_B = '#6e5850', FOG = '#d4ddd3';
  const NEEDLE = '#3c5a42', NEEDLE_L = '#56765a';
  const BIGLEAF = '#93b25c', BIGLEAF_L = '#a8c46c', VINE = '#7fa95a', VINE_L = '#94bb68', RHODO = '#3f5f45';
  const DUFF = '#7c5a44', DUFF_N = '#5e4234', SORREL = '#6f9a4e';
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
      k.line(P.filter((_, i) => i % 2 === 0), mix(c, '#24161a', 0.42), Math.max(0.7, w / (roots ? 24 : 44)), { o: roots ? 0.75 : 0.5 });
      if (roots && fog < 0.3 && w > 60) k.line(P.filter((_, i) => i % 2 === 0).map(([px, py]) => [px + w * 0.028, py]), mix(c, '#f3d9c2', 0.3), Math.max(0.6, w / 70), { o: 0.5 });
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
  const fogC = (k) => (k.tod === 'dawn' ? '#f2e2b8' : k.tod === 'dusk' ? '#b0968a' : FOG);
  const fogBand = (k, y, amp, o, depth, ph = 0, soft = false) => {
    const n = (FB.get(k) || 0) + 1; FB.set(k, n);
    const id = `${k.uid}fb${n}`, c = k.T(fogC(k));
    k.def(`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity="${soft ? 0 : (o * 0.7).toFixed(2)}"/><stop offset=".3" stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>`);
    k.torn((x) => y + Math.sin(x / 70 + ph) * amp + Math.sin(x / 23 + ph) * 2, `url(#${id})`, { raw: true, rim: false, sh: false, jag: 2, bottom: y + depth });
  };
  // a sword fern: a fountain of long, narrow, arching fronds with toothed edges (cheaper than the kit's frond)
  const swordFrond = (k, x, y, len, ang, col, sh = false) => {
    const r = ang * Math.PI / 180, ca = Math.cos(r), sa = Math.sin(r), L = [], Rr = [], n = len > 60 ? 5 : 4;
    const P = (t) => [x + ca * len * t, y + sa * len * t + len * 0.46 * t * t];
    for (let i = 0; i <= n; i++) {
      const t = i / n, [px, py] = P(t), w = len * 0.085 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95)), nx = -sa, ny = ca;
      L.push([px + nx * w, py + ny * w]); Rr.unshift([px - nx * w, py - ny * w]);
      if (i < n) { const [qx, qy] = P(t + 0.5 / n); L.push([qx + nx * w * 0.45, qy + ny * w * 0.45]); Rr.unshift([qx - nx * w * 0.45, qy - ny * w * 0.45]); }
    }
    k.poly([[x, y], ...L.slice(1), ...Rr.slice(0, -1)], col, { jit: 0.3, so: 0.14, sh });
  };
  const swordFern = (k, x, y, s, col = '#3f6a3e') => { [-160, -136, -112, -90, -68, -44, -20].forEach((a, i) => swordFrond(k, x, y, (46 - Math.abs(a + 90) * 0.08 + (i % 3) * 3) * s, a, i % 3 === 1 ? mix(col, '#8fb06a', 0.25) : col, i === 0 || i === 6)); };
  // redwood sorrel: three round leaflets (dots), gathered in two colours and drawn as one path each
  const sorrelPts = (x, y, s) => [0, 1, 2].map((i) => { const a = -Math.PI / 2 + i * 2.1; return [[x + Math.cos(a) * 2 * s, y + Math.sin(a) * 1.3 * s]]; });
  const sorrels = (k, spots, s, cols) => cols.forEach((c, j) => strokes(k, spots.filter((_, i) => i % cols.length === j).flatMap(([x, y]) => sorrelPts(x, y, s)), c, 3.8 * s));
  // a fallen twig of redwood needles, and a little cone
  const twigSeg = (x, y, len, ang) => { const r = ang * Math.PI / 180, ex = x + Math.cos(r) * len, ey = y + Math.sin(r) * len * 0.4, P = []; for (let i = 0; i <= 8; i++) { const t = i / 8; P.push([x + (ex - x) * t, y + (ey - y) * t - (i % 2 ? 2 : 0)]); } return P; };
  const twigs = (k, n, x0, x1, y0, y1, len, col) => strokes(k, Array.from({ length: n }, () => twigSeg(x0 + k.rnd() * (x1 - x0), y0 + k.rnd() * (y1 - y0), len * (0.8 + k.rnd() * 0.5), k.J(35))), col, 1);
  const litterPat = (k, y0, y1, sc, cols, o) => {
    const id = `${k.uid}nl${Math.round(y0)}`, tw = 52 * sc, th = 34 * sc, segs = cols.map(() => []);
    for (let i = 0; i < 18; i++) { const x = k.rnd() * tw, y = k.rnd() * th, l = (4 + k.rnd() * 6) * sc, a = k.J(0.6); segs[i % cols.length].push(`M${r1(x)} ${r1(y)}l${r1(l * Math.cos(a))} ${r1(l * Math.sin(a))}`); }
    k.def(`<pattern id="${id}" width="${r1(tw)}" height="${r1(th)}" patternUnits="userSpaceOnUse">${cols.map((c, j) => `<path d="${segs[j].join('')}" stroke="${k.T(c)}" stroke-width="${r1(sc)}" stroke-linecap="round" fill="none"/>`).join('')}</pattern>`);
    k.raw(`<rect x="-8" y="${y0}" width="${W + 16}" height="${y1 - y0}" fill="url(#${id})" opacity="${o}"/>`);
  };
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
    log: [[176, 312], [334, 294]], creek: [[226, 264, 0.4], [212, 266, 3], [196, 270, 5], [208, 277, 7], [176, 284, 9], [120, 291, 12], [70, 303, 15], [20, 317, 18], [-14, 329, 20]],
    rhodo: [[312, 284], [336, 282]], vine: [262, 280], maple: [74, 210],
  };
  // the creek: narrow in the distance, widening as it winds down to the front left
  // the line is filled in between its points and the two edges wander in and out on their own, so the water swells into
  // little pools and pinches between stones instead of running like a gutter
  const creekPts = () => {
    const P = RW.creek, out = [];
    for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < 3; j++) { const t = j / 3, a = P[i], b = P[i + 1]; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); }
    out.push(P[P.length - 1]);
    return out;
  };
  const creekPath = (k, f, col, o) => {
    const P = creekPts(), top = P.map(([x, y, w], i) => [x, y - w * f * 0.45 * (1 + 0.28 * Math.sin(i * 1.9 + 1)), 0]), bot = P.map(([x, y, w], i) => [x + w * f * 0.4, y + w * f * 0.55 * (1 + 0.3 * Math.sin(i * 1.3 + 2.4)), 0]).reverse();
    k.cut([...top, ...bot], col, { sh: false, jit: 0.4, o });
  };
  // the creek's banks: dark wet soil just above the water with a fringe of moss, a muddy lip below
  const creekBanks = (k, f) => {
    const P = RW.creek;
    k.cut([...P.map(([x, y, w]) => [x, y - w * f * 0.45 - w * 0.22, 0]), ...P.map(([x, y, w]) => [x + w * f * 0.4 + w * 0.12, y + w * f * 0.55 + w * 0.2, 0]).reverse()], '#5a4232', { sh: false, jit: 0.5, o: 0.85 });
    P.slice(2, -1).forEach(([x, y, w], i) => { if (i % 2 === 0) k.blob(x - 3, y - w * f * 0.45 - w * 0.2, 2 + w * 0.4, 1.4, '#5f7e40', { lump: 0.3, n: 7, sh: false, o: 0.9 }); });
  };
  // light on the water: a pale sheen down the middle and short bright ripple lines below the stones
  const creekLight = (k, f) => {
    const segs = [];
    RW.creek.forEach(([x, y, w], i) => { if (i < 3) return; const l = 3 + w * 0.7; segs.push([[x - l * 0.6, y + w * f * 0.05], [x + l * 0.4, y + w * f * 0.05 - 0.4]]); if (w > 6) segs.push([[x + 2, y + w * f * 0.3], [x + 2 + l * 0.5, y + w * f * 0.3 + 0.3]]); });
    strokes(k, segs, '#e4eeea', 1, 0.75);
  };
  // stones in and along the creek: a wet dark foot in the water, lit grey tops, moss on some
  const creekStones = (k, list) => list.forEach(([x, y, w], i) => {
    k.blob(x + 0.5, y + w * 0.3, w * 1.05, w * 0.22, '#3e5658', { n: 8, sh: false, o: 0.5 });
    rock(k, x, y, w, w * 0.5, i % 2 ? '#8a8f84' : '#7d8478');
    k.blob(x - w * 0.25, y - w * 0.28, w * 0.45, w * 0.12, '#c4c8bc', { n: 7, sh: false, o: 0.8 });
    if (i % 3 === 0) k.blob(x + w * 0.2, y - w * 0.34, w * 0.4, w * 0.12, '#6f8a46', { n: 7, sh: false });
  });
  // fog patches (gradients in user space): over the high trunks and canopy, and a soft pool behind the feeder
  const fogVeil = (k, y0, y1, stops, id) => {
    const g = `${k.uid}${id}`, c = k.T(fogC(k));
    k.def(`<linearGradient id="${g}" x1="0" y1="${y0}" x2="0" y2="${y1}" gradientUnits="userSpaceOnUse">${stops.map(([t, o]) => `<stop offset="${t}" stop-color="${c}" stop-opacity="${o}"/>`).join('')}</linearGradient>`);
    k.raw(`<rect x="-8" y="${y0}" width="${W + 16}" height="${y1 - y0}" fill="url(#${g})"/>`);
  };
  const fogPool = (k, x, y, rx, ry, o, id) => {
    const g = `${k.uid}${id}`, c = k.T(fogC(k));
    k.def(`<radialGradient id="${g}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset=".6" stop-color="${c}" stop-opacity="${(o * 0.6).toFixed(2)}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`);
    k.raw(`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${g})"/>`);
  };
  // a bigleaf maple leaf, fallen: five pointed lobes (one cut shape)
  const mapleLeaf = (k, x, y, r, rot, col) => {
    const P = [];
    for (let i = 0; i < 5; i++) {
      const a = (rot - 90 + (i - 2) * 58) * Math.PI / 180, l = r * (i === 2 ? 1 : i % 2 ? 0.92 : 0.7);
      P.push([x + Math.cos(a - 0.5) * l * 0.42, y + Math.sin(a - 0.5) * l * 0.42 * 0.6], [x + Math.cos(a) * l, y + Math.sin(a) * l * 0.6]);
    }
    const a = (rot + 90) * Math.PI / 180;
    P.push([x + Math.cos(a - 0.5) * r * 0.3, y + Math.sin(a - 0.5) * r * 0.18], [x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.3], [x + Math.cos(a + 0.5) * r * 0.3, y + Math.sin(a + 0.5) * r * 0.18]);
    k.poly(P, col, { jit: 0.3, so: 0.12, sh: r > 10 });
  };
  const leafDrift = (k, spots, r, cols) => spots.forEach(([x, y], i) => mapleLeaf(k, x, y, r * (0.8 + k.rnd() * 0.4), k.J(60), cols[i % cols.length]));
  // moss along the top of a log: uneven cushions of two greens with gaps of bare bark, a few tufts hanging down the side
  // (a fixed hash for the jitter, so the base drawing's random stream is untouched)
  const hr = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
  const mossTop = (k, x1, y1, x2, y2, w, cols = ['#5f7e40', '#7a9a4e', '#93b25e']) => {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = dy / L, ny = -dx / L, n = Math.round(L / 9);
    const A = [], B = [], Cc = [];
    for (let i = 0; i < n; i++) {
      const u = hr(x1 + i * 3.7), v = hr(y1 + i * 5.1), t = (i + 0.5) / n;
      if (u < 0.22) continue;
      const cx = x1 + dx * t + nx * w * 0.38, cy = y1 + dy * t + ny * w * 0.38, rx = 4 + u * 6, ry = w * (0.14 + v * 0.12);
      A.push([cx, cy, rx, ry]);
      if (v > 0.35) B.push([cx - 1, cy - ry * 0.4, rx * 0.6, ry * 0.5]);
      if (u > 0.7) Cc.push([cx + rx * 0.3, cy + ry * 1.4, 1.8, ry * 0.9]);
    }
    A.forEach(([x, y, rx, ry]) => k.blob(x, y, rx, ry, cols[0], { lump: 0.3, n: 8, sh: false }));
    Cc.forEach(([x, y, rx, ry]) => k.blob(x, y, rx, ry, cols[0], { lump: 0.3, n: 6, sh: false, o: 0.85 }));
    B.forEach(([x, y, rx, ry]) => k.blob(x, y, rx, ry, cols[1], { lump: 0.3, n: 7, sh: false }));
    B.filter((_, i) => i % 3 === 0).forEach(([x, y, rx, ry]) => k.blob(x - 1, y - ry * 0.3, rx * 0.4, ry * 0.4, cols[2], { lump: 0.2, n: 6, sh: false }));
  };
  // a fallen redwood: a long round log, furrowed bark, moss along the top, the sawn-looking broken end showing pale rings
  const bigLog = (k, x1, y1, x2, y2, w) => {
    k.blob((x1 + x2) / 2, (y1 + y2) / 2 + w * 0.5, Math.abs(x2 - x1) / 2 + 8, 5, '#2a1a16', { sh: false, n: 10, o: 0.3 });
    k.line([[x1, y1], [x2, y2]], '#74473a', w, { sh: true, cap: 'butt' });
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
    for (const [o, c, ww, oo] of [[-0.3, '#9a6250', 0.16, 0.8], [0.12, '#4e2e26', 0.08, 0.6], [0.32, '#4e2e26', 0.1, 0.7]]) k.line([[x1 + nx * w * o + dx * 0.04, y1 + ny * w * o + dy * 0.04], [x2 + nx * w * o, y2 + ny * w * o]], c, w * ww, { o: oo, cap: 'butt' });
    mossTop(k, x1 + dx * 0.08, y1 + dy * 0.08, x2, y2, w);
    k.blob(x1, y1, w * 0.3, w * 0.52, '#c69a74', { n: 10 });
    k.blob(x1, y1, w * 0.18, w * 0.32, '#a87a58', { n: 8, sh: false });
    k.blob(x1, y1, w * 0.06, w * 0.1, '#7a5440', { n: 6, sh: false });
  };
  const redwoods = {
    R: { hz: 248, sky: ['#93aaa2', '#a6baaf', '#b9c9bc', '#cbd7c9'], skyMix: ['#b8c4bc', 0.2], clouds: 0, softSun: true, sunX: 236, sunY: 60, dawnX: 40, duskX: 360 },
    scene(k, R) {
      const hz = R.hz, tod = k.tod;
      // the high canopy, lost in the fog: big soft sprays across the top
      for (const [x, y, len, dir] of [[10, 40, 70, 1], [150, 52, 58, 1], [262, 70, 56, -1], [300, 34, 66, 1], [390, 28, 64, -1], [60, 74, 50, 1]]) spray(k, x, y, len, dir, mix(NEEDLE, FOG, 0.7), { branch: false, light: false, sh: false });
      // far trunks, ghostly in the fog, unevenly spaced, a few branches with sprays
      for (const [x, w] of [[22, 12], [50, 16], [104, 11], [190, 14], [258, 12], [292, 18], [330, 11], [356, 15], [384, 12]]) trunk(k, x, hz + 4, w, FAR_B, { fog: 0.66, flutes: 0, flare: 0.3 });
      for (const [x, y, len, dir] of [[50, 120, 34, -1], [104, 150, 26, 1], [190, 110, 30, -1], [258, 104, 28, 1], [356, 132, 30, -1], [384, 96, 26, -1]]) spray(k, x, y, len, dir, mix(NEEDLE, FOG, 0.6), { light: false, sh: false, droop: 0.4 });
      fogBand(k, hz - 104, 6, 0.4, 140, 1);
      at(k, 'farFog');
      // the far forest floor
      k.torn((x) => hz + Math.sin(x / 60) * 2, mix('#7a6a50', FOG, 0.45), { jag: 1, so: 0.05 });
      // middle trunks with side branches hanging sprays; the gap behind the feeder is left to fog and light
      trunk(k, 214, hz + 20, 30, FAR_B, { fog: 0.36, flutes: 3 });
      trunk(k, 78, hz + 22, 28, FAR_B, { fog: 0.34, flutes: 3, lean: -2 });
      for (const [x, y, len, dir] of [[68, 146, 44, -1], [88, 164, 44, 1], [204, 144, 34, -1], [204, 186, 26, -1]]) limb(k, x, y, len, dir, mix(NEEDLE, FOG, 0.28), { light: false, sh: false });
      // a bigleaf maple reaching for the light between the trunks (it turns in the fall)
      part(k, 'maple', () => {
        const [mx, my] = RW.maple;
        k.line([[mx + 6, hz + 26], [mx + 2, my + 30], [mx - 6, my + 4]], '#6e5a48', 3.4, { smooth: true, sh: true });
        k.line([[mx + 2, my + 30], [mx + 22, my + 6]], '#6e5a48', 2.2, { smooth: true });
        k.line([[mx - 2, my + 16], [mx - 26, my + 2]], '#6e5a48', 1.8, { smooth: true });
        for (const [dx, dy, r, c] of [[-28, 4, 13, 0], [22, 2, 14, 1], [-6, -8, 16, 0], [-32, -10, 10, 1], [28, -12, 11, 0], [6, 8, 12, 1], [-16, 12, 10, 1]]) k.blob(mx + dx, my + dy, r, r * 0.7, c ? BIGLEAF : BIGLEAF_L, { lump: 0.2, n: 9, so: 0.12, sh: r > 13 });
        for (let i = 0; i < 8; i++) leafCut(k, mx - 38 + k.rnd() * 76, my - 18 + k.rnd() * 32, 6.4, k.rnd() * 360, i % 2 ? BIGLEAF_L : BIGLEAF, null, 0.7, { sh: false });
      });
      fogBand(k, hz - 44, 4, 0.32, 70, 3);
      // a vine maple, low and spreading
      part(k, 'vine', () => {
        const [vx, vy] = RW.vine;
        for (const a of [-120, -96, -70, -50]) { const r = a * Math.PI / 180; k.line([[vx, vy], [vx + Math.cos(r) * 26, vy + Math.sin(r) * 22]], '#6e5a48', 1.4); }
        for (const [dx, dy, r] of [[-14, -18, 9], [6, -22, 10], [18, -12, 8], [-4, -10, 8]]) k.blob(vx + dx, vy + dy, r, r * 0.6, dx > 0 ? VINE : VINE_L, { lump: 0.2, n: 8, so: 0.1, sh: dx > 10 });
      });
      // the fog sits in the back of the grove: over the high trunks and canopy, and a soft pool behind the feeder
      // so birds there read against an even ground; the giants in front stay clear and deep red
      fogPool(k, 290, 196, 96, 96, 0.22, 'rwpool');
      fogVeil(k, 0, hz - 6, [[0, 0.6], [0.25, 0.46], [0.55, 0.3], [0.8, 0.08], [1, 0]], 'rwveil');
      fogPool(k, 90, 92, 150, 90, 0.42, 'rwtl');
      at(k, 'midFog');
      // the giants: one on the left with an old fire scar, one at the right edge, one cut off at the far left
      for (const [x, y, rx] of [[150, hz + 50, 80], [384, hz + 56, 56], [6, hz + 68, 52]]) k.blob(x, y, rx, 7, '#3a2a22', { sh: false, n: 10, o: 0.24 });
      trunk(k, 2, hz + 66, 50, BARK, { flutes: 4, moss: true, roots: true, flare: 0.7 });
      trunk(k, 150, hz + 48, 70, BARK, { flutes: 7, scar: true, moss: true, lean: 3, roots: true, flare: 0.75 });
      trunk(k, 380, hz + 54, 56, BARK, { flutes: 6, moss: true, roots: true, flare: 0.7 });
      at(k, 'trunks');
      // only high up do the giants fade into the fog (keeps the toy corner under the roof quiet)
      fogVeil(k, 0, 150, [[0, 0.5], [0.45, 0.24], [1, 0]], 'rwhi');
      at(k, 'fog');
      // the light, by time of day: soft shafts into the gap by day, low gold shafts slanting in from the left at dawn,
      // a dark orange light from the right at dusk, and one patch of moonlight through a gap in the canopy at night
      part(k, 'shafts', () => {
        const shaft = (x0, w0, x1, w1, y1, col, o) => {
          const g = `${k.uid}sh${Math.round(x0)}`;
          k.def(`<linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity="${o}"/><stop offset=".75" stop-color="${col}" stop-opacity="${(o * 0.7).toFixed(2)}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient>`);
          k.raw(`<path d="M${x0} 16L${x0 + w0} 16L${x1 + w1} ${y1}L${x1} ${y1}Z" fill="url(#${g})"/>`);
        };
        if (tod === 'dawn') {
          k.glow(20, 110, 190, '#ffd27a', 0.34);
          for (const [x0, w0, x1, w1, o] of [[30, 16, 190, 40, 0.3], [70, 10, 262, 30, 0.24], [-10, 12, 104, 34, 0.2], [112, 8, 330, 26, 0.16]]) shaft(x0, w0, x1, w1, hz + 50, '#ffe08a', o);
        } else if (tod === 'dusk') {
          k.glow(392, 150, 210, '#ff8a3a', 0.34);
          for (const [x0, w0, x1, w1, o] of [[352, 14, 214, 36, 0.24], [330, 9, 120, 30, 0.18], [372, 8, 300, 24, 0.16]]) shaft(x0, w0, x1, w1, hz + 46, '#ff9a4a', o);
        } else if (tod === 'night') {
          k.glow(218, 30, 46, '#dfe6ff', 0.4);
          shaft(204, 22, 176, 64, hz + 64, '#d4defa', 0.2);
          k.glow(208, hz + 58, 60, '#d4defa', 0.3);
        } else for (const [x0, w0, x1, w1] of [[226, 14, 196, 34], [258, 9, 250, 26], [282, 6, 300, 18]]) shaft(x0, w0, x1, w1, hz + 40, '#fff6dc', 0.18);
      });
      // near canopy: a ceiling of needles high under the roof, and the right-hand giant's top limbs (clear of the feeder)
      part(k, 'canopy', () => {
        const ceil = (y0, col, ph) => { const P = []; for (let x = -8, i = 0; x <= W + 8; x += 5, i++) { const b = y0 + Math.sin(x / 47 + ph) * 9 + Math.sin(x / 13 + ph) * 3; P.push([x, b + (i % 2 ? 2 + k.rnd() * (k.rnd() < 0.3 ? 14 : 6) : k.J(1.5))]); } k.poly([[-8, -12], ...P, [W + 8, -12]], col, { jit: 0.3, so: 0.08 }); };
        ceil(26, mix(NEEDLE, FOG, 0.5), 1);
        ceil(10, mix(NEEDLE, FOG, 0.2), 3);
        limb(k, 360, 40, 80, -1, mix(NEEDLE, FOG, 0.2), { light: false, sh: false });
        limb(k, 356, 62, 66, -1, NEEDLE);
      });
      // the forest floor: dark red-brown duff of fallen needles, carpets of redwood sorrel in the hollows
      k.torn((x) => hz + 30 + Math.sin(x / 80 + 1) * 4, DUFF, { jag: 1.2 });
      litterPat(k, hz + 36, hz + 96, 0.7, ['#94684c', '#4e3428', '#a8785a'], 0.75);
      const carpet = (cx, cy, rx, ry, n) => Array.from({ length: n }, () => { const a = k.rnd() * 6.28, r = Math.sqrt(k.rnd()); return [cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]; });
      part(k, 'sorrel', () => sorrels(k, [...carpet(56, hz + 50, 46, 7, 18), ...carpet(214, hz + 46, 34, 5, 12), ...carpet(334, hz + 56, 50, 7, 16), ...carpet(126, hz + 66, 30, 5, 9)], 1.1, ['#6f9a4e', '#86b25e', '#9cc46a']));
      twigs(k, 8, 10, 380, hz + 40, hz + 84, 10, '#8a5a3e');
      // the creek winding up from the front left, low in summer, stones showing
      part(k, 'creek', () => {
        creekBanks(k, 1);
        creekPath(k, 1, '#6e9294', 0.95);
        creekPath(k, 0.55, '#8fb0ac', 0.8);
        creekLight(k, 1);
        creekStones(k, [[188, 280, 8], [134, 292, 10], [92, 304, 12], [48, 314, 10], [104, 296, 7], [160, 288, 5], [66, 309, 6], [22, 322, 9], [150, 282, 7], [116, 302, 8], [74, 299, 7], [34, 328, 11], [-2, 318, 9], [170, 294, 6]]);
        // the far head of the creek goes soft into the fog
        fogPool(k, 222, 264, 30, 10, 0.8, 'rwck');
      });
      // Pacific rhododendron under the big trees
      part(k, 'rhodo', () => {
        for (const [x, y] of RW.rhodo) for (let i = 0; i < 6; i++) leafCut(k, x, y, 12 + k.rnd() * 3, -165 + i * 30 + k.J(6), i % 2 ? RHODO : mix(RHODO, '#7f9a6a', 0.3), null, 0.34, { so: 0.12, sh: i % 3 === 0 });
      });
      // the nurse log, mossy, with seedlings growing out of it
      part(k, 'log', () => {
        const [[x1, y1], [x2, y2]] = RW.log;
        k.line([[x1, y1], [x2, y2]], '#7a5544', 18, { sh: true, cap: 'butt' });
        // bark furrows along it, then cushions of moss and a little sorrel on top
        k.line([[x1 + 8, y1 + 3], [x2 - 4, y2 + 3]], '#5a3c30', 1.2, { o: 0.6 });
        k.line([[x1 + 14, y1 - 1], [x2 - 10, y2 - 1]], '#9a6e58', 1, { o: 0.6 });
        mossTop(k, x1 + 6, y1, x2 - 2, y2, 18);
        k.blob(x1, y1, 6, 9, '#c69a74', { n: 9 }); k.blob(x1, y1, 3, 5, '#a87a58', { n: 7, sh: false });
        for (const [t, hh] of [[0.3, 16], [0.55, 11], [0.75, 14]]) { const sx = x1 + (x2 - x1) * t, sy = y1 + (y2 - y1) * t - 8; fir(k, sx, sy, hh, 4.6, '#3f6a4a', 4); }
      });
      for (const [x, y, s] of [[40, hz + 70, 1.15], [250, hz + 86, 1], [108, hz + 54, 0.8], [350, hz + 84, 1.1], [292, hz + 52, 0.7]]) swordFern(k, x, y, s);
      at(k, 'floor');
      // the near floor, behind and below the railing: deep needle duff, sorrel carpets, a fallen giant, sword ferns
      // overlapping toward the front
      k.torn((x) => hz + 90 + Math.sin(x / 90 + 2) * 5 + Math.sin(x / 31) * 2, DUFF_N, { jag: 1.6 });
      litterPat(k, hz + 102, 600, 1.2, ['#8a6048', '#3a281e', '#a2725a'], 0.8);
      sorrels(k, [...carpet(70, hz + 124, 44, 10, 18), ...carpet(170, hz + 172, 40, 10, 14), ...carpet(26, hz + 206, 34, 9, 12), ...carpet(150, hz + 262, 50, 12, 16)], 1.5, ['#5e8c44', '#76a452', '#8cba5e']);
      twigs(k, 14, 0, W, hz + 100, hz + 300, 13, '#9a6444');
      for (let i = 0; i < 6; i++) pineCone(k, 10 + k.rnd() * 370, hz + 104 + k.rnd() * 190, 1 + k.rnd() * 0.4);
      for (const [x, y, s] of [[96, hz + 96, 1.2], [318, hz + 100, 1.3], [12, hz + 104, 1]]) swordFern(k, x, y, s, '#3a6238');
      part(k, 'bigLog', () => bigLog(k, 206, hz + 150, 402, hz + 124, 24));
      at(k, 'near');
      for (const [x, y, s, c] of [[392, hz + 150, 1.9, '#355c36'], [-4, hz + 176, 2.1, '#3a6238'], [256, hz + 196, 1.7, '#3f6a3e'], [88, hz + 226, 2.2, '#355c36'], [352, hz + 246, 2.3, '#3a6238'], [190, hz + 292, 2, '#3f6a3e'], [-8, hz + 304, 2.2, '#3a6238'], [396, hz + 320, 2, '#355c36']]) swordFern(k, x, y, s, c);
      at(k, 'front');
      // dusk: the grove darkens from the left as the light goes out on the right
      if (tod === 'dusk') {
        const g = `${k.uid}duskv`;
        k.def(`<linearGradient id="${g}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a1830" stop-opacity=".34"/><stop offset=".7" stop-color="#2a1830" stop-opacity=".1"/><stop offset="1" stop-color="#2a1830" stop-opacity="0"/></linearGradient>`);
        k.raw(`<rect x="-8" y="0" width="${W + 16}" height="600" fill="url(#${g})"/>`);
      }
    },
    seasons: {
      // winter rain: dark wet bark, deep fog, the creek running full, mushrooms on the log, the maples bare
      winter: {
        map: { [BARK]: '#5a3024', [BARK_D]: '#4a2820', [FAR_B]: '#4e3e3a', [DUFF]: '#5e4436', [DUFF_N]: '#4a3428', '#7a5544': '#5a3c30', '#74473a': '#4e2e26', '#6f8a46': '#5f8a3e', '#86a256': '#74a04a', '#7a9a4e': '#6a9a44', '#93b25e': '#84b052', [SORREL]: '#5f8e44' },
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
            creekBanks(k, 1.6);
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
          midFog(k, hz) { fogBand(k, 120, 10, 0.3, 90, 1); fogBand(k, hz - 10, 6, 0.36, 40, 4); },
        },
      },
      // spring: the rhododendrons in pink bloom, western trillium white on the floor, the maples in fresh leaf
      spring: {
        map: { [BIGLEAF]: '#a8cc62', [BIGLEAF_L]: '#bcd878', [VINE]: '#94c460', [VINE_L]: '#aad470', [DUFF]: '#74563f', [SORREL]: '#7aa852', [NEEDLE_L]: '#7a9e5c' },
        at: {
          maple(k) { const [mx, my] = RW.maple; for (let i = 0; i < 12; i++) { const x = mx - 26 + k.rnd() * 52, y = my - 10 + k.rnd() * 18; k.line([[x, y], [x + 0.4, y + 5]], '#dade7a', 1.8); } },
          rhodo(k) {
            for (const [x, y] of [[310, 274], [328, 278], [346, 286], [322, 292], [300, 288]]) { k.blob(x, y, 6.4, 5.2, '#d86aa0', { n: 9, lump: 0.2, so: 0.14 }); for (let i = 0; i < 5; i++) { const a = i * 1.26 + k.rnd(); k.dot(x + Math.cos(a) * 3.4, y + Math.sin(a) * 2.6, 2.2, '#eea4c8'); } k.dot(x, y, 1.4, '#f8d8e8'); }
          },
          // fresh lime tips of new growth on the redwood sprays (the near limbs up right; the far ones go in midFog)
          midFog(k) { limeTips(k, [[68, 146, 44, -1], [88, 164, 44, 1], [204, 144, 34, -1], [204, 186, 26, -1]], 0.5); },
          floor(k, hz) {
            limeTips(k, [[360, 40, 80, -1], [356, 62, 66, -1]], 0);
            trilliums(k, [[24, hz + 56], [70, hz + 82], [128, hz + 72], [222, hz + 76], [286, hz + 70], [370, hz + 64], [176, hz + 88], [330, hz + 92], [48, hz + 66], [250, hz + 60], [352, hz + 80]], 1);
            sorrelFlowers(k, [[56, hz + 50, 46, 7, 22], [214, hz + 46, 34, 5, 12], [334, hz + 56, 50, 7, 20], [126, hz + 66, 30, 5, 10]], 1);
          },
          near(k, hz) {
            trilliums(k, [[60, hz + 126], [180, hz + 118], [280, hz + 150], [360, hz + 124], [120, hz + 190], [230, hz + 200], [20, hz + 160], [300, hz + 230], [160, hz + 250]], 1.4);
            sorrelFlowers(k, [[70, hz + 124, 44, 10, 18], [170, hz + 172, 40, 10, 14], [26, hz + 206, 34, 9, 12], [150, hz + 262, 50, 12, 16]], 1.5);
          },
        },
      },
      // summer: the marine layer rolls in low and thick under the canopy; the duff dry and brown
      summer: {
        map: { [DUFF]: '#8a6448', [DUFF_N]: '#6c4c3a' },
        at: {
          farFog(k, hz) { fogBand(k, hz - 70, 5, 0.5, 90, 4); },
          midFog(k, hz) { fogBand(k, hz - 96, 7, 0.62, 130, 2, true); fogBand(k, hz - 40, 5, 0.5, 80, 5, true); },
          near(k, hz) { fogBand(k, hz + 70, 6, 0.26, 60, 1, true); },
        },
      },
      // fall: bigleaf maple gold and vine maple scarlet among the evergreens, leaves down, the first rains' mushrooms, a banana slug
      fall: {
        map: { [BIGLEAF]: '#e0b43a', [BIGLEAF_L]: '#ecc858', [VINE]: '#d0502e', [VINE_L]: '#e2763a', [DUFF]: '#845a42', [DUFF_N]: '#664634' },
        at: {
          floor(k, hz) {
            // big yellow maple leaves drifted under the maple and caught along the creek; vine maple red under the vine
            leafDrift(k, [[22, hz + 30], [48, hz + 36], [76, hz + 29], [104, hz + 34], [130, hz + 30], [60, hz + 46], [30, hz + 44]], 9, ['#e0b43a', '#ecc858', '#d4a030']);
            leafDrift(k, [[184, 285], [128, 293], [96, 300], [62, 308], [30, 316]], 8, ['#ecc858', '#e0b43a']);
            leafDrift(k, [[250, 284], [268, 288], [240, 291]], 6.4, ['#d0502e', '#e2763a']);
            for (const [x, y, s, c] of [[200, hz + 60, 0.9, '#c89048'], [270, hz + 82, 1.1, '#e0a03a'], [378, hz + 74, 1, '#b07a48']]) { mushroom(k, x, y, s, c); mushroom(k, x + 5, y + 1, s * 0.7, c); }
          },
          log(k) {
            const [[x1, y1], [x2, y2]] = RW.log;
            for (let i = 0; i < 6; i++) { const t = k.rnd(); litter(k, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t - 9, i % 2 ? '#e0b43a' : '#d0502e', 0.9); }
            for (const t of [0.2, 0.42, 0.46]) mushroom(k, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t - 7, 0.9, '#c8702e');
          },
          near(k, hz) {
            leafDrift(k, [[20, hz + 110], [50, hz + 118], [84, hz + 108], [30, hz + 136], [104, hz + 126], [62, hz + 146], [10, hz + 160]], 14, ['#e0b43a', '#ecc858', '#d4a030']);
            for (const [x, y] of [[160, hz + 128], [40, hz + 190], [300, hz + 210]]) { mushroom(k, x, y, 1.4, '#b8783e'); mushroom(k, x + 7, y + 2, 1, '#c89048'); }
            for (const [x, y] of [[236, hz + 140], [330, hz + 128]]) mushroom(k, x, y, 1.2, '#c8702e');
            slug(k, 290, hz + 128, 1.4);
          },
        },
      },
    },
    fx: { winter: { kind: 'rain', n: 30 }, summer: null },
  };
  // spring's new growth on a limb's hanging sprays: the outer ends of the sprays flushed fresh lime
  const limeTips = (k, limbs, fog) => {
    for (const [x, y, len, dir] of limbs) for (const t of [0.24, 0.46, 0.68, 0.9]) {
      const bx = x + dir * len * t, by = y - len * 0.1 * Math.sin(Math.PI * t * 0.8) + len * 0.18 * t * t, l = len * (0.52 - (t - 0.24) / 0.22 * 0.06);
      const u = 0.42 + k.rnd() * 0.08, d = 0.45;
      spray(k, bx + dir * l * u, by + l * d * u * u, l * (0.5 + k.rnd() * 0.1), dir, mix(t > 0.5 ? '#b4d468' : '#a2c45c', FOG, fog), { droop: 0.36, branch: false, light: false, sh: false });
    }
  };
  // redwood sorrel in flower: tiny pale pink-white cups over the carpets
  const sorrelFlowers = (k, carpets, s) => {
    const A = [], B = [];
    for (const [cx, cy, rx, ry, n] of carpets) for (let i = 0; i < n; i++) { const a = k.rnd() * 6.28, r = Math.sqrt(k.rnd()); (i % 3 ? A : B).push([[cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r - 2 * s]]); }
    strokes(k, A, '#f6e4ec', 2.2 * s); strokes(k, B, '#e8b8cc', 2.2 * s);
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
  const MH = 222, PX = 176, PY = 116;
  const ROCK = '#8590a6', ROCK_D = '#6a7590';
  const MEADOW = '#8fb46a', MEADOW_D = '#78a05a', MEADOW_N = '#6c9450', LARCH = '#86a066', LARCH_D = '#76925a', TUFT = '#5f8446', SHRUB = '#567c44', SHRUB_L = '#6e9058', SHRUB_D = '#466a38', WATER = '#6a9cba', FIR = '#3a5a50', FIR_L = '#47685c';
  // the volcano's outline: concave flanks, a small summit notch and a shoulder on the left
  const cone = (x) => {
    const base = MH - 4, d = x - PX, half = d < 0 ? 186 : 200, t = Math.min(1, Math.abs(d) / half);
    let y = base - (base - PY) * (1 - t) ** 1.7;
    y += Math.exp(-(((x - 100) / 16) ** 2)) * -7;
    if (Math.abs(d) < 7) y += 2.2 * (1 - Math.abs(d) / 7);
    return y + Math.sin(x / 9) * 0.6;
  };
  // snow on the cone above a ragged `line` (lower on the shaded west side), and tongues of snow and ice running down the
  // gullies along the fall line, slanting out from the summit, of uneven width and length (fingers scales how far: the
  // glaciers stay long when the snowfield itself has shrunk to the summit in late summer)
  const GLACIERS = [[95, 7, 16], [116, 9, 30], [135, 7, 24], [154, 10, 42], [172, 6, 20], [194, 11, 46], [212, 8, 30], [232, 7, 18], [80, 6, 14]];
  const snowCap = (k, line, col, fingers = 1, shade = true, { tf = (p) => p, o: oo = 1, shadeCol = '#c9d3e4', shadeO = 0.55 } = {}) => {
    const lvAt = (x) => line + (PX - x) * 0.07 + Math.sin(x / 23 + 2) * 4 + Math.sin(x / 9.7 + 1) * 2.4 + Math.sin(x / 4.3) * 1.4 + Math.sin(x / 2.1) * 0.8;
    const run = (x0, x1, c, o = 1, ridge) => {
      const top = [], bot = [];
      for (let x = x0; x <= x1; x += 2) {
        const y = cone(x);
        let lv = lvAt(x);
        // the shaded west face ends along a ridge running down to the left from the summit
        if (ridge) lv = Math.min(lv, PY + 1 + (PX - x) * 1.9);
        if (y < lv - 1) { top.push([x, y - 0.3]); bot.unshift([x, lv]); }
      }
      if (top.length > 2) k.poly([...top, ...bot].map(tf), c, { sh: false, jit: 0.3, o: o * oo });
    };
    run(20, 392, col);
    if (fingers > 0) for (const [gx, gw, gl] of GLACIERS) {
      const y0 = Math.max(cone(gx) + 1, lvAt(gx) - 3), len = gl * fingers, sl = (gx - PX) / 90, L = [], Rr = [];
      if (y0 - lvAt(gx) > 24 || y0 > MH - 10) continue;
      for (let i = 0; i <= 5; i++) {
        const t = i / 5, y = Math.min(y0 + len * t, MH - 6), cx = gx + sl * (y - y0) + Math.sin(t * 4 + gx) * 1.4, ww = gw * (1 - t * 0.86) * (1 + 0.25 * Math.sin(t * 7 + gx));
        L.push([cx - ww / 2, y]); Rr.unshift([cx + ww / 2, y]);
      }
      k.poly([...L, ...Rr].map(tf), shade && gx < PX - 4 ? mix(col, shadeCol, shadeO * 0.8) : col, { sh: false, jit: 0.3, o: oo });
    }
    if (shade) run(20, PX + 2, shadeCol, shadeO, true);
  };
  // the mountain upside down in the lake, squashed, darker and bluer
  const mirror = ([x, y]) => [x, MH + 3 + (MH - y) * 0.48];
  // only the snowfield, no glacier fingers (upside down they read as claws), darker and bluer than the real snow, and cut
  // into horizontal strips by the ripples: broader strips near the shore, thinner and more broken further out
  const reflSnow = (k, line) => {
    const id = `${k.uid}rfl`;
    let r = '';
    for (let y = MH + 3, i = 0; y < MH + 70; i++) {
      const hh = Math.max(1.2, 3.6 - i * 0.22) + Math.sin(i * 2.3) * 0.5;
      for (let x = -8 - 30 * hr(i * 4.1 + 0.3), j = 0; x < W + 8; j++) { const w = 10 + 70 * hr(i * 7.3 + j * 3.9) ** 1.4, dy = (hr(i * 2.9 + j * 5.7) - 0.5) * 1.2; r += `<rect x="${r1(x)}" y="${r1(y + dy)}" width="${r1(w)}" height="${r1(hh)}" rx="${r1(hh / 2)}"/>`; x += w + 2 + 12 * hr(i * 5.1 + j * 1.7) ** 2; }
      y += hh + 1.1 + i * 0.08;
    }
    k.def(`<clipPath id="${id}">${r}</clipPath>`);
    k.raw(`<g clip-path="url(#${id})">`);
    snowCap(k, line, mix('#f3f5f8', WATER, 0.6), 0, true, { tf: mirror, o: 0.45, shadeCol: mix('#c9d3e4', WATER, 0.66) });
    k.raw('</g>');
  };
  // bare rock that holds no snow: headwalls under the summit and the steep ribs, so a white mountain still has faces
  const rockFaces = (k, col) => {
    // long tapering ribs of rock between the glacier gullies, running down the fall line, plus the dark summit crags
    for (const [x, len, w] of [[105, 22, 2.6], [126, 34, 3.2], [145, 44, 3.6], [164, 40, 3.4], [184, 46, 3.6], [204, 40, 3.2], [226, 30, 3], [246, 18, 2.4]]) {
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
  const BOULDERS = [[56, 150, 50, 24], [342, 206, 58, 28], [196, 292, 44, 20], [298, 132, 22, 11], [180, 116, 20, 10], [60, 120, 20, 10]];
  // a low leafy shrub mound (huckleberry, heather): a scalloped top, its leaves as short strokes gathered for one path
  const mound = (k, x, y, r, col, leaves) => {
    const P = [[x - r, y + 1, 1]];
    for (let i = 1; i < 13; i++) { const a = Math.PI * i / 13; P.push([x - r * Math.cos(a), y - r * 0.62 * Math.sin(a) ** 0.7 * (i % 2 ? 1.08 : 0.84 + k.rnd() * 0.06)]); }
    P.push([x + r, y + 1, 1]);
    k.cut(P, col, { jit: 0.5, so: 0.14 });
    // leaves in little upturned pairs, lighter on top, darker low down
    for (let i = 0; i < r * 1.1; i++) { const a = Math.PI * (0.08 + k.rnd() * 0.84), d = 0.25 + k.rnd() * 0.7, px = x - r * Math.cos(a) * d, py = y - r * 0.56 * Math.sin(a) ** 0.7 * d, low = d < 0.6 && i % 3 === 0; leaves[low ? 1 : 0].push([[px - 2, py - 1.4], [px, py], [px + 2, py - 1.4]]); }
  };
  // lupine and paintbrush far off across the meadow: little spires and dabs, one path per colour
  const farFlowers = (k, n, x0, x1, y0, y1) => {
    const lu = [[], []], pb = [], st = [];
    for (let i = 0; i < n; i++) {
      const x = x0 + (i * 13.7) % (x1 - x0) + k.J(4), y = y0 + k.rnd() * (y1 - y0), h = 8 + k.rnd() * 4;
      st.push([[x, y], [x, y - h * 0.4]]);
      if (i % 3) lu[i % 2].push([[x, y - h * 0.4], [x + 0.3, y - h]]); else pb.push([[x, y - h * 0.7]]);
    }
    strokes(k, st, '#5f7a4a', 1); strokes(k, lu[0], '#6a5cc8', 3.2); strokes(k, lu[1], '#8474dc', 3.2); strokes(k, pb, '#e0442e', 3.8);
  };
  // a clump of broadleaf lupine (tapering spires of blue-violet pea flowers over palmate leaves) with red paintbrush
  const flowerClump = (k, x, y, s, n) => {
    const lf = [], st = [], hl = [];
    k.blob(x, y - 1, (n * 3.4 + 4) * s, 3.2 * s, '#5f8a48', { n: 9, lump: 0.3, sh: false, o: 0.9 });
    for (let i = 0; i < n; i++) {
      const fx = x + (i - (n - 1) / 2) * 6 * s + k.J(2), fy = y + k.J(2) * s, paint = i % 3 === 2, hh = (paint ? 11 : 15 + k.rnd() * 6) * s;
      st.push([[fx, fy], [fx + k.J(1), fy - hh * (paint ? 0.3 : 0.42)]]);
      if (paint) { k.blob(fx, fy - hh * 0.62, 2.6 * s, 4 * s, '#e0442e', { n: 7, so: 0.12, sh: false }); k.blob(fx, fy - hh * 0.72, 1.6 * s, 2 * s, '#f07a4a', { n: 6, sh: false }); continue; }
      const top = fy - hh, b0 = fy - hh * 0.42, w = 2.4 * s, L = [], Rr = [];
      for (let j = 0; j <= 5; j++) { const t = j / 5, yy = top + (b0 - top) * t, ww = w * (0.3 + 0.7 * t) * (j % 2 ? 1.18 : 0.92); L.push([fx - ww, yy]); Rr.unshift([fx + ww, yy]); }
      k.poly([[fx, top - 1.4], ...L, ...Rr], i % 2 ? '#6a5cc8' : '#7f6cd8', { jit: 0.3, so: 0.1, sh: false });
      hl.push([[fx, top + 2 * s], [fx, b0 - 2 * s]]);
      for (const a of [-2.6, -2, -1.4, -0.8, -0.3]) lf.push([[fx, fy - 2 * s], [fx + Math.cos(a) * 4.4 * s, fy - 2 * s + Math.sin(a) * 2.6 * s]]);
    }
    strokes(k, st, '#5f7a4a', 1.1 * s); strokes(k, lf, '#4f7a40', 1.6 * s); strokes(k, hl, '#b4a8ee', 0.9 * s, 0.7);
  };
  const mountain = {
    R: { hz: MH, sky: ['#7fb0d8', '#9fc6e4', '#c2dcee', '#e4eff0'], skyMix: null, clouds: 1, sunX: 330, sunY: 70, dawnX: 372, duskX: 74 },
    scene(k, R) {
      const hz = R.hz;
      // far blue ridges either side of the mountain's foot
      k.torn((x) => hz - 22 + Math.sin(x / 40) * 6 + Math.sin(x / 13 + 2) * 2, '#a9b8cc', { jag: 1.2, so: 0.05, bottom: hz + 6 });
      // the volcano: rock, a shaded west flank, snow and glaciers, dark ribs of rock in the snow
      const prof = along(-8, W + 8, 4, cone);
      k.poly([...prof, [W + 8, hz + 4], [-8, hz + 4]], ROCK, { jit: 0.3, so: 0.08 });
      const shade = []; for (let x = 0; x <= PX; x += 4) shade.push([x, cone(x)]);
      k.poly([...shade, [PX + 10, hz - 2], [0, hz - 2]], ROCK_D, { sh: false, jit: 0.3, o: 0.55 });
      part(k, 'peakSnow', () => snowCap(k, 150, '#f3f5f8', 1.2));
      at(k, 'peak');
      // dark rock ribs between the glaciers
      rockFaces(k, ROCK_D);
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
      part(k, 'peakRefl', () => reflSnow(k, 150));
      at(k, 'refl');
      k.poly([[-8, hz + 3], ...along(-8, W + 8, 8, (x) => hz + 9 + Math.sin(x / 11) * 1.4), [W + 8, hz + 3]], mix(FIR, WATER, 0.35), { sh: false, o: 0.75 });
      // ripples breaking the reflection up: bands of plain water and a few bright glints
      for (let i = 0; i < 11; i++) { const y = hz + 12 + i * 4.4 + k.J(0.8); k.line([[-8, y], [W + 8, y + k.J(0.6)]], WATER, 0.9 + i * 0.12, { o: 0.75, dash: `${26 + k.rnd() * 40} ${8 + k.rnd() * 16}` }); }
      for (const [x, y, w] of [[30, hz + 26, 60], [150, hz + 34, 80], [250, hz + 44, 50], [90, hz + 50, 70], [300, hz + 30, 40], [200, hz + 18, 30]]) k.line([[x, y], [x + w, y]], '#dbe8f0', 0.9, { o: 0.6 });
      if (k.tod === 'dusk') {
        const sx = 74, segs = [];
        for (let i = 0; i < 12; i++) { const y = hz + 5 + i * 4.6, w = 10 + i * 4 + k.rnd() * 10, x = sx + k.J(4 + i); segs.push(`M${r1(x - w)} ${r1(y)}h${r1(w * 0.7)}m${r1(w * 0.3)} 0h${r1(w)}`); }
        k.raw(`<path d="${segs.join('')}" stroke="#ffb45a" stroke-width="1.8" stroke-linecap="round" opacity=".75" fill="none"/>`);
        k.glow(sx, hz + 18, 70, '#ff9a4a', 0.28);
      }
      at(k, 'lake');
      // the near shore: a meadow running down to the water
      k.torn((x) => hz + 62 + Math.sin(x / 70 + 2) * 4 + (x < 120 ? -6 : 0), MEADOW, { jag: 1.2 });
      // a little dock and a red canoe tied up beside it
      part(k, 'dock', () => {
        for (const [x, y] of [[241, hz + 54], [254, hz + 54], [236, hz + 62], [253, hz + 62]]) k.line([[x, y], [x, y + 5]], '#5e4a3a', 1.6);
        k.poly([[226, hz + 70], [250, hz + 70], [256, hz + 54], [240, hz + 54]], '#a8896a', { jit: 0.3, so: 0.18 });
        for (let i = 1; i < 5; i++) { const t = i / 5; k.line([[226 + 14 * t, hz + 70 - 16 * t], [250 + 6 * t, hz + 70 - 16 * t]], '#86684e', 0.7, { o: 0.7 }); }
      });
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
        farFlowers(k, 34, 96, 376, hz + 74, hz + 102);
        const ds = Array.from({ length: 10 }, () => [[20 + k.rnd() * 360, hz + 96 + k.rnd() * 20]]);
        strokes(k, ds, '#fbf6ea', 3.6); strokes(k, ds, '#f2c14e', 1.4);
      });
      at(k, 'meadow');
      k.torn((x) => hz + 110 + Math.sin(x / 90 + 1) * 4, MEADOW_N, { jag: 1.3 });
      // the near meadow: granite boulders, low leafy mounds of huckleberry and heather, grass tufts, and big clumps of
      // lupine and paintbrush coming right down to the porch
      for (const [x, y, w, hh] of BOULDERS.map(([x, y, w, hh]) => [x, hz + y, w, hh])) { rock(k, x, y, w, hh, '#8e8c88'); k.line([[x - w * 0.42, y - hh * 0.5], [x - w * 0.1, y - hh * 0.92], [x + w * 0.2, y - hh * 0.86]], '#b4b2ac', 1.4, { o: 0.7 }); }
      const leaves = [[], []];
      for (const [x, y, r] of [[22, hz + 124, 20], [128, hz + 142, 26], [232, hz + 132, 18], [100, hz + 198, 30], [262, hz + 216, 26], [28, hz + 252, 26], [380, hz + 262, 24], [300, hz + 312, 28]]) mound(k, x, y, r, SHRUB, leaves);
      strokes(k, leaves[0], SHRUB_L, 2.2); strokes(k, leaves[1], SHRUB_D, 2);
      tufts(k, 24, 6, 384, hz + 122, hz + 312, 1.2, TUFT);
      tufts(k, 14, 10, 380, hz + 88, hz + 108, 0.7, TUFT);
      part(k, 'nearFlowers', () => {
        for (const [x, y, s, n] of [[160, hz + 124, 1.1, 5], [264, hz + 120, 1, 4], [354, hz + 136, 1.3, 6], [200, hz + 180, 1.5, 6], [36, hz + 190, 1.6, 5], [160, hz + 214, 1.6, 4], [326, hz + 254, 1.9, 6], [120, hz + 262, 1.8, 6], [246, hz + 296, 1.9, 5], [54, hz + 318, 2.1, 6], [370, hz + 324, 2, 4]]) flowerClump(k, x, y, s, n);
      });
      at(k, 'near');
    },
    seasons: {
      // deep winter: the mountain white to its foot, the lake frozen over, snow on every fir, smoke from the cabin
      winter: {
        sky: ['#c8d8e8', 0.42], stain: ['#c4d0e0', 0.1],
        map: { [MEADOW]: '#eef2f6', [MEADOW_D]: '#e4eaf2', [MEADOW_N]: '#dde4ee', '#56786a': '#6c8078', '#a9b8cc': '#b8c4d4', [SHRUB]: '#e8edf4', [SHRUB_L]: '#f8fafc', [SHRUB_D]: '#d8e0ea', [TUFT]: '#a08e70' },
        hide: ['flowers', 'nearFlowers', 'canoe', 'larches', 'peakSnow', 'peakRefl'],
        at: {
          peak(k) { snowCap(k, MH - 2, snowCol(k), 0, true, { shadeCol: '#a8b6cc', shadeO: 0.85 }); },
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
          near(k, hz) { for (const [x, y, w, hh] of BOULDERS) k.blob(x - w * 0.06, hz + y - hh * 0.8, w * 0.38, hh * 0.3, snowCol(k), { n: 9, lump: 0.2, so: 0.08 }); },
        },
      },
      // spring: snow still deep on the mountain, the lake ice breaking up, avalanche lilies along the melting snowbanks
      spring: {
        map: { [MEADOW]: '#a8b878', [MEADOW_D]: '#96a868', [MEADOW_N]: '#869a5a', [LARCH]: '#a8c47a', [LARCH_D]: '#98b46c', [SHRUB]: '#7a8a50', [SHRUB_L]: '#8e9e62', [SHRUB_D]: '#64743e', [TUFT]: '#86a05a' },
        hide: ['flowers', 'nearFlowers', 'peakSnow', 'peakRefl'],
        at: {
          peak(k) { snowCap(k, 212, '#f3f5f8', 1); },
          refl(k) { reflSnow(k, 212); },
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
          near(k, hz) {
            // the last snowbanks melting out in the near meadow, glacier lilies nodding yellow at their edges
            for (const [x, y, w] of [[250, hz + 150, 44], [120, hz + 236, 52], [360, hz + 300, 40]]) k.blob(x, y, w, 5, '#f2f5f8', { n: 14, lump: 0.3, so: 0.08 });
            const lil = [], st = [];
            for (const [x, y, n] of [[218, hz + 160, 5], [290, hz + 158, 4], [80, hz + 248, 6], [170, hz + 246, 4], [330, hz + 308, 5], [30, hz + 180, 4], [190, hz + 200, 5]]) for (let i = 0; i < n; i++) { const fx = x + k.J(14), fy = y + k.J(5); st.push([[fx, fy + 3], [fx, fy - 4], [fx + 2, fy - 6]]); lil.push([[fx + 1.4, fy - 6], [fx + 3.6, fy - 3.4]], [[fx + 2.6, fy - 6], [fx + 0.4, fy - 3.2]]); }
            strokes(k, st, '#5f8a48', 1.2); strokes(k, lil, '#f2c94a', 2.4);
          },
        },
      },
      // summer: lupine and paintbrush, the snow pulled back to the summit glaciers
      summer: {
        at: {
          meadow(k, hz) { farFlowers(k, 10, 20, 110, hz + 90, hz + 106); },
        },
      },
      // fall: the huckleberry gone scarlet in low leafy mounds over tawny grass, golden larches, the snow shrunk to the
      // summit and the glaciers
      fall: {
        sky: ['#c4d6e4', 0.12],
        map: { [MEADOW]: '#aa9a5c', [MEADOW_D]: '#a08a52', [MEADOW_N]: '#94804c', [LARCH]: '#e8b836', [LARCH_D]: '#d8a02a', [SHRUB]: '#b8402c', [SHRUB_L]: '#d8643a', [SHRUB_D]: '#8a2a26', [TUFT]: '#c8ac64' },
        hide: ['flowers', 'nearFlowers', 'peakSnow', 'peakRefl'],
        at: {
          peak(k) { snowCap(k, 132, '#e8ecf0', 1.35); },
          refl(k) { reflSnow(k, 132); },
          meadow(k, hz) {
            const leaves = [[], []];
            for (const [x, y, r] of [[118, hz + 84, 14], [176, hz + 92, 18], [262, hz + 86, 13], [330, hz + 96, 17], [40, hz + 104, 15], [222, hz + 104, 12], [372, hz + 82, 11]]) mound(k, x, y, r, '#b8402c', leaves);
            strokes(k, leaves[0], '#d8643a', 2); strokes(k, leaves[1], '#8a2a26', 1.8);
          },
          near(k, hz) {
            const leaves = [[], []];
            for (const [x, y, r] of [[176, hz + 140, 22], [330, hz + 148, 20], [196, hz + 216, 24], [60, hz + 300, 26], [250, hz + 268, 22]]) mound(k, x, y, r, '#c4482e', leaves);
            strokes(k, leaves[0], '#e07a40', 2.2); strokes(k, leaves[1], '#8a2a26', 2);
          },
        },
      },
    },
    fx: { winter: { kind: 'snow', n: 28 }, spring: null, summer: null, fall: { kind: 'leaf', n: 6, cols: ['#e8b836', '#d8a02a', '#d8402a'] } },
  };

  return { pacific_redwoods: redwoods, pacific_mountain: mountain };
}
