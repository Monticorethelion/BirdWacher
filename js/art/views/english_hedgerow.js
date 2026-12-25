// Porch views for english_hedgerow: a village green (duck pond, church spire, a row of cottages and the pub), and a
// chalk-cliff seaside village (a little harbour with fishing boats, a row of beach huts on the shingle).
export default function views(h) {
  const { W, mix, part, at, snowCol, along, snowOn, bareTree, litter, windowGlow, tuftTall, breaker, flowerSpike, frond } = h;
  const r1 = (n) => Math.round(n * 10) / 10;
  // many small strokes (or dots: a one-point list) of one colour drawn as a single path, so texture stays light
  const strokes = (k, segs, col, w, o = 1) => { if (segs.length) k.raw(`<path d="${segs.map((P) => 'M' + P.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L') + (P.length === 1 ? 'h0' : '')).join('')}" fill="none" stroke="${k.T(col)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o < 1 ? ` opacity="${o}"` : ''}/>`); };
  const dots = (k, pts, col, d, o = 1) => strokes(k, pts.map((p) => [p]), col, d, o);
  const tuftSeg = (x, y, s) => { const P = []; for (const a of [-50, -20, 8, 36]) { const r = a * Math.PI / 180; P.push([x + Math.sin(r) * 7 * s, y - Math.cos(r) * 8 * s], [x, y]); } P.pop(); return P; };
  const tufts = (k, n, x0, x1, y0, y1, s, col, o = 1) => strokes(k, Array.from({ length: n }, () => { const y = y0 + k.rnd() * (y1 - y0); return tuftSeg(x0 + k.rnd() * (x1 - x0), y, s * (0.7 + (y - y0) / Math.max(1, y1 - y0) * 0.6) * (0.85 + k.rnd() * 0.3)); }), col, 1.1, o);
  const scatter = (k, n, x0, x1, y0, y1) => Array.from({ length: n }, () => [x0 + k.rnd() * (x1 - x0), y0 + k.rnd() * (y1 - y0)]);
  const lit = (k) => k.lit;
  // the backdrop lays a flat night veil from hz + 40 down; ramp up to it so it leaves no hard line across the scene
  const nightRamp = (k, hz) => {
    if (k.tod !== 'night') return;
    const id = `${k.uid}nr`, y0 = hz - 4, y1 = hz + 40;
    k.def(`<linearGradient id="${id}" x1="0" y1="${y0}" x2="0" y2="${y1}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#0f1530" stop-opacity="0"/><stop offset="1" stop-color="#0f1530" stop-opacity=".1"/></linearGradient>`);
    k.raw(`<rect x="-8" y="${y0}" width="${W + 16}" height="${y1 - y0}" fill="url(#${id})"/>`);
  };
  // a pointed (gothic) church window: lit gold at dusk and night
  const archWin = (k, x, y, w, hh) => {
    if (lit(k)) k.glow(x + w / 2, y + hh / 2, hh * 1.6, k.m.glow, k.tod === 'night' ? 0.5 : 0.3);
    k.poly([[x, y + hh], [x, y + w * 0.6], [x + w / 2, y], [x + w, y + w * 0.6], [x + w, y + hh]], lit(k) ? '#ffe39a' : '#5d6670', { sh: false, jit: 0.15, raw: lit(k) });
  };

  // ───────────── village green ─────────────
  const VH = 206;
  const FAR = '#b9d0a6', FAR_T = '#a4c292', BACK_T = '#7fa874', BACK_TD = '#6c9a63', FAR_G = '#a4c68a';
  const GRASS = '#8fbd6e', GRASS_D = '#7aab5c', GRASS_L = '#a6cc84', GRASS_N = '#86b866', TUFT = '#6a9a50';
  const HC = '#4e7a46', HC_L = '#68955a', HC_D = '#3f6a3c';
  const YEW = '#3c5640', LANE = '#b9b2a2', KERB = '#d8d2c2', PATH = '#c9bd98';
  const POND = '#86aebd', POND_L = '#bcd8e0', POND_D = '#6c96a8', BANKP = '#6f8f52', REED = '#7a9a4e';
  const FLINT = '#b9b3a6', STONE = '#cbc3b0', STONE_D = '#a9a08c', SPIRE = '#8d8c92', SPIRE_D = '#6f6e76', SLATE = '#6f6c74', TILE = '#a65e48';
  // the cottage row, far to near: it runs down the lane from the pub by the church to the near left corner, each one
  // bigger as it comes closer. x / by: the wall's left foot on the page, s: its scale; w, h, rh: wall and roof (unscaled)
  const COTS = [
    { x: 118, by: 247, s: 1.0, w: 46, h: 38, rh: 14, wall: '#f3ecdc', roof: '#5f5c64', door: '#3a3436', chim: [6, 40], pub: true },
    { x: 89, by: 253, s: 1.1, w: 26, h: 27, rh: 12, wall: '#e8c6bc', roof: TILE, door: '#d8a83a', chim: [19] },
    // the near end of the row: a brick cottage turning its gable end to us
    { x: 54, by: 267, s: 1.3, w: 25, h: 26, rh: 17, wall: '#b5654c', roof: TILE, door: '#2f5a7a', chim: [], brick: true, gable: true },
  ];
  const laneTop = (x) => (x < 160 ? 300 - (x + 10) * 0.31 : 247.4 + (x - 160) * 0.01);
  const HCX = 402, HCY = 246;             // the horse chestnut on the green (right edge, behind the corner post, clear of the feeder)
  // its crown lobes [dx, dy, r, shade]: the top kept right of x 350, the low boughs reaching left below the feeder's zone
  const HC_LOBES = [[-16, -16, 22, 0], [12, -22, 24, 1], [-30, 8, 18, 1], [-46, 38, 20, 0], [-20, 40, 24, 1], [14, 36, 24, 0], [-6, 12, 24, 2], [-34, 28, 14, 2]];
  const PCX = 286, PCY = 306;             // the duck pond
  const HOLLY = [58, 326];
  const DUCKS = [[252, 305, 1], [263, 309, 0], [298, 303, 1], [308, 308, 0], [328, 305, 1]];
  const inCot = (k, c, fn) => { k.raw(`<g transform="translate(${c.x} ${c.by}) scale(${c.s})">`); fn(); k.raw('</g>'); };

  // a cottage seen from the front, drawn with its wall's left foot at 0,0: chimney stacks with pots on the ridge, a roof
  // going back from the eaves, sash windows up and down, a front door with a step
  function gableCot(k, c) {
    const { w, rh } = c, top = -c.h, rc = mix(c.roof, '#1f1820', 0.12);
    // the long roof running back from the gable, its far chimney stack on the ridge
    k.poly([[w / 2, top - rh], [w + 1.6, top + 1], [w + 13, top - 3], [w / 2 + 12, top - rh - 4]], rc, { jit: 0.3, so: 0.14 });
    strokes(k, [0.35, 0.7].map((t) => [[w / 2 + (w / 2 + 1.6) * t, top - rh + (rh + 1) * t], [w / 2 + 12 + (0.5 + 1) * t * 0.6, top - rh - 4 + (rh + 2) * t]]), mix(c.roof, '#1f1820', 0.3), 0.5, 0.6);
    k.rect(w / 2 + 8, top - rh - 9, 5.4, 9, '#9a5a44', { jit: 0.2 });
    for (const dx of [0.4, 3]) k.rect(w / 2 + 8 + dx, top - rh - 11.4, 2, 3, '#c27a5a', { sh: false, jit: 0.1 });
    // the gable wall, brick courses, a slate verge along the two edges
    k.poly([[0, 0], [0, top], [w / 2, top - rh + 1], [w, top], [w, 0]], c.wall, { jit: 0.3 });
    strokes(k, [6, 12, 18, 24, 30].map((dy) => { const y = top + 2 - dy + 24, hw = y < top ? (y - (top - rh)) / rh * w / 2 : w / 2; return [[w / 2 - hw + 1, y], [w / 2 + hw - 1, y]]; }), '#9a5240', 0.5, 0.5);
    k.line([[-1.6, top + 1.4], [w / 2, top - rh - 0.6], [w + 1.6, top + 1.4]], c.roof, 2.2);
    windowGlow(k, w / 2 - 2.6, top - rh * 0.45, 5.2, 5.2, '#f4efe4');
    windowGlow(k, 3.2, top + 5, 6, 6, '#f4efe4'); windowGlow(k, w - 9.2, top + 5, 6, 6, '#f4efe4');
    windowGlow(k, w - 9.2, top + 15, 6, 6, '#f4efe4');
    k.rect(4, -11, 6, 11, c.door, { sh: false, jit: 0.15 });
    k.poly([[2.6, -11], [7, -14], [11.4, -11]], c.roof, { sh: false, jit: 0.1 });
    k.rect(3, -0.6, 8, 1.6, '#d8d2c2', { sh: false, jit: 0.1 });
  }
  function cottage(k, c) {
    if (c.gable) return gableCot(k, c);
    const { w, rh } = c, wh = c.h, top = -wh;
    for (const cx of c.chim) {
      k.rect(cx - 3.4, top - rh - 9, 6.8, 11, '#9a5a44', { jit: 0.2 });
      for (const dx of [-2.6, 0.6]) k.rect(cx + dx, top - rh - 12, 2, 3.4, '#c27a5a', { sh: false, jit: 0.1 });
    }
    k.rect(0, top, w, wh, c.wall, { jit: 0.3 });
    if (c.flint) dots(k, scatter(k, 30, 1.5, w - 1.5, top + 2, -1), '#8a8478', 1.3, 0.7);
    if (c.brick) strokes(k, [6, 12, 18, 24].map((dy) => [[1, top + dy], [w - 1, top + dy]]), '#9a5240', 0.5, 0.5);
    k.poly([[-1.6, top + 1], [2.4, top - rh], [w - 2.4, top - rh], [w + 1.6, top + 1]], c.roof, { jit: 0.3 });
    strokes(k, [0.3, 0.6].map((t) => [[-1 + t * 3.6, top - rh * t + 0.6], [w + 1 - t * 3.6, top - rh * t + 0.6]]), mix(c.roof, '#1f1820', 0.25), 0.6, 0.6);
    const n = Math.max(1, Math.round(w / 15)), ww = c.pub ? 7 : 5.6;
    const dx = c.pub ? w * 0.5 - 3.5 : w * (n === 1 ? 0.7 : 0.5) - 3;
    for (let i = 0; i < n; i++) {
      const wx = (i + 0.5) * w / n - ww / 2;
      windowGlow(k, wx, top + 4, ww, ww, '#f4efe4');
      if (Math.abs(wx + ww / 2 - (dx + 3)) > 6) windowGlow(k, wx, top + wh * 0.56, ww, ww * (c.pub ? 0.9 : 1), '#f4efe4');
    }
    if (n === 1) windowGlow(k, 3.4, top + wh * 0.56, ww, ww, '#f4efe4');
    k.rect(dx, -11, 6, 11, c.door, { sh: false, jit: 0.15 });
    k.rect(dx - 1, -0.6, 8, 1.6, '#d8d2c2', { sh: false, jit: 0.1 });
    if (c.pub) {
      // the pub: a dark fascia board with gilt lettering, and its sign hanging from an iron bracket
      k.rect(2, top + 14.6, w - 4, 4.4, '#2f3a36', { jit: 0.2, so: 0.12 });
      strokes(k, [[[7, top + 16.8], [17, top + 16.8]], [[20, top + 16.8], [26, top + 16.8]], [[29, top + 16.8], [39, top + 16.8]]], '#d8b25a', 1.1);
      const sx = w;
      k.line([[sx, top + 8], [sx + 13, top + 8]], '#2f2a2a', 1.2);
      k.line([[sx, top + 12], [sx + 6, top + 8]], '#2f2a2a', 0.8);
      k.line([[sx + 5, top + 8], [sx + 5, top + 10]], '#2f2a2a', 0.6); k.line([[sx + 12, top + 8], [sx + 12, top + 10]], '#2f2a2a', 0.6);
      k.rect(sx + 3.4, top + 10, 10.4, 12, '#e8dcc0', { jit: 0.15, so: 0.2 });
      k.rect(sx + 4.4, top + 11, 8.4, 10, '#2f5a44', { sh: false, jit: 0.1 });
      // a gilt oak tree painted on it
      k.line([[sx + 8.6, top + 19.6], [sx + 8.6, top + 16]], '#d8b25a', 1);
      k.blob(sx + 8.6, top + 14.6, 3, 2.4, '#d8b25a', { n: 7, sh: false });
      if (lit(k)) k.glow(sx + 8.6, top + 16, 12, k.m.glow, 0.35);
    }
  }
  const roofSnow = (k, c) => inCot(k, c, () => {
    const { w, rh } = c, top = -c.h;
    if (c.gable) {
      k.poly([[w / 2, top - rh - 1], [w + 1.6, top + 0.4], [w + 13, top - 3.6], [w / 2 + 12, top - rh - 4.8], [w / 2 + 9, top - rh - 2], [w * 0.8, top - rh * 0.5]], snowCol(k), { jit: 0.3, so: 0.08 });
      k.line([[-1.4, top + 0.6], [w / 2, top - rh - 1.4], [w + 1.4, top + 0.6]], snowCol(k), 1.6);
      k.rect(w / 2 + 7.8, top - rh - 9.6, 5.8, 1.6, snowCol(k), { sh: false, jit: 0.1 });
      return;
    }
    k.poly([[-1, top - rh * 0.25], [2.4, top - rh - 0.8], [w - 2.4, top - rh - 0.8], [w + 1, top - rh * 0.25], [w * 0.7, top - rh * 0.18], [w * 0.4, top - rh * 0.3], [w * 0.15, top - rh * 0.2]], snowCol(k), { jit: 0.3, so: 0.08 });
    for (const cx of c.chim) k.rect(cx - 3.6, top - rh - 10, 7.2, 1.8, snowCol(k), { sh: false, jit: 0.1 });
  });
  const smoke = (k, x, y, s = 1) => { if (k.tod === 'night') return; for (let i = 0; i < 3; i++) k.blob(x + (2 + i * 3.4) * s, y - (5 + i * 6) * s, (2.6 + i * 1.3) * s, (1.8 + i * 0.7) * s, '#eef0ee', { n: 7, sh: false, o: 0.62 - i * 0.12 }); };
  const chimneyTops = () => COTS.flatMap((c) => (c.gable ? [c.w / 2 + 10] : c.chim).map((cx) => [c.x + cx * c.s, c.by - (c.h + c.rh + (c.gable ? 15 : 12)) * c.s, c.s]));

  // the horse chestnut: a great domed crown of heavy lobes
  const chestnut = (k, cols) => {
    k.cut([[HCX - 7, 336, 1], [HCX - 5, HCY + 50], [HCX - 16, HCY + 34], [HCX - 4, HCY + 40], [HCX + 2, HCY + 16], [HCX + 4, HCY + 46], [HCX + 9, 336, 1]], '#5f4a3a', { jit: 0.4 });
    for (const [dx, dy, r, c] of HC_LOBES) k.blob(HCX + dx, HCY + dy, r, r * 0.82, cols[c], { lump: 0.14, n: 10, so: 0.13, sh: c !== 2 });
    for (const [dx, dy] of [[-40, 44], [-16, 48], [12, 44], [-12, -8], [-26, 14]]) k.blob(HCX + dx, HCY + dy, 6, 2.4, mix(cols[0], '#1f2a1c', 0.35), { n: 7, sh: false, o: 0.5 });
  };
  // a mallard on the water: drakes grey with a green head, ducks mottled brown
  const duck = (k, x, y, drake, s = 0.7) => {
    k.blob(x, y, 5 * s, 2.3 * s, drake ? '#9a8e80' : '#8a6a4a', { n: 7, sh: false });
    k.cut([[x + 3.6 * s, y - 0.6 * s, 1], [x + 6.6 * s, y - 2.6 * s, 1], [x + 5.4 * s, y + 0.4 * s, 1]], drake ? '#3b3530' : '#7a5a3e', { sh: false, smooth: false, jit: 0.05 });
    k.dot(x - 4 * s, y - 2.6 * s, 1.8 * s, drake ? '#2f6a4a' : '#8a6a4a');
    k.line([[x - 5.4 * s, y - 2.4 * s], [x - 7.4 * s, y - 1.9 * s]], '#d8a83a', 0.8);
    k.line([[x - 5 * s, y + 2.8 * s], [x + 4 * s, y + 3 * s]], POND_L, 0.6, { o: 0.8 });
  };

  const village = {
    R: { hz: VH, sky: ['#93bfdd', '#b3d3e6', '#cfe3ec', '#e9f1ea'], skyMix: null, clouds: 3, sunX: 312, sunY: 72, dawnX: 280, duskX: 290 },
    scene(k, R) {
      const hz = R.hz;
      // low downs far off, a soft line of trees behind the village
      k.torn((x) => hz - 14 + Math.sin(x / 90 + 1) * 6 + Math.sin(x / 31) * 1.6, FAR, { jag: 1, so: 0.05 });
      part(k, 'backTrees', () => {
        for (const [x, y, r] of [[20, hz - 6, 14], [56, hz - 12, 16], [92, hz - 8, 14], [130, hz - 12, 16], [158, hz - 6, 12], [244, hz - 4, 14], [276, hz, 11], [312, hz + 2, 12], [350, hz, 10]]) k.blob(x, y, r, r * 0.8, x > 230 ? FAR_T : (x % 3 ? BACK_T : BACK_TD), { lump: 0.14, n: 9, so: 0.08, sh: x < 230 });
      });
      k.torn((x) => hz + 6 + Math.sin(x / 70) * 1.6, FAR_G, { jag: 0.8, so: 0.06 });
      // a field hedge running back from the end of the row, a hedgerow oak in it
      part(k, 'fieldHedge', () => {
        for (let x = -12; x < 62; x += 7) k.blob(x, 238 - (x + 12) * 0.12 + k.J(0.8), 6.4, 4.2, x % 2 ? BACK_TD : BACK_T, { lump: 0.2, n: 8, so: 0.08, sh: false });
        k.line([[24, 236], [24, 222]], '#5f4a3a', 2.2);
        for (const [dx, dy, r] of [[-6, -20, 9], [6, -22, 9], [0, -28, 9]]) k.blob(24 + dx, 236 + dy, r, r * 0.82, dx ? BACK_TD : BACK_T, { lump: 0.14, n: 9, so: 0.1 });
      });
      // the church: a flint nave, a stone tower with louvred belfry and a clock, and a tall lead spire with a vane
      const tx = 204, tw = 20, ttop = 172, nave = [162, 204], cb = 242;
      k.poly([[nave[0] - 2, 218], [nave[0] + 3, 208], [nave[1], 208], [nave[1], 218]], SLATE, { jit: 0.3 });
      k.rect(nave[0], 218, nave[1] - nave[0], cb - 218, FLINT, { jit: 0.3 });
      dots(k, scatter(k, 26, nave[0] + 1, nave[1] - 1, 220, cb - 1), '#8a8478', 1.2, 0.6);
      for (const x of [175, 186, 196]) archWin(k, x, 222, 5, 11);
      k.rect(tx, ttop, tw, cb - ttop, STONE, { jit: 0.3 });
      k.rect(tx + tw * 0.62, ttop + 1, tw * 0.38, cb - 1 - ttop, STONE_D, { sh: false, jit: 0.2, o: 0.55 });
      strokes(k, [184, 196, 208, 220, 232].map((y) => [[tx + 0.6, y], [tx + tw - 0.6, y]]), STONE_D, 0.5, 0.5);
      for (const x of [tx + 4, tx + 11]) k.poly([[x, ttop + 13], [x, ttop + 6], [x + 2.6, ttop + 3.4], [x + 5.2, ttop + 6], [x + 5.2, ttop + 13]], '#4a4a50', { sh: false, jit: 0.1 });
      k.dot(tx + tw / 2, ttop + 21, 3.6, '#f4efe2'); k.line([[tx + tw / 2, ttop + 21], [tx + tw / 2, ttop + 18.6]], '#2f2a2a', 0.6); k.line([[tx + tw / 2, ttop + 21], [tx + tw / 2 + 1.8, ttop + 21.6]], '#2f2a2a', 0.6);
      archWin(k, tx + 7, ttop + 36, 6, 14);
      k.rect(tx + 6.6, cb - 12, 6.8, 12, '#5a4232', { sh: false, jit: 0.1 });
      const sx = tx + tw / 2, stip = 124;
      k.poly([[tx + 0.6, ttop + 0.4], [sx, stip], [sx, ttop + 0.4]], SPIRE, { jit: 0.2 });
      k.poly([[sx, stip], [tx + tw - 0.6, ttop + 0.4], [sx, ttop + 0.4]], SPIRE_D, { jit: 0.2, sh: false });
      k.poly([[tx - 1, ttop + 1.4], [tx + tw + 1, ttop + 1.4], [tx + tw + 1, ttop - 1], [tx - 1, ttop - 1]], STONE_D, { sh: false, jit: 0.1 });
      k.line([[sx, stip], [sx, stip - 7]], '#3b3530', 0.8); k.line([[sx - 2.6, stip - 5], [sx + 2.6, stip - 5]], '#3b3530', 0.8); k.cut([[sx, stip - 7.4, 1], [sx + 4, stip - 6.6, 1], [sx, stip - 5.8, 1]], '#c8a24a', { sh: false, smooth: false, jit: 0 });
      at(k, 'church');
      // the churchyard yew and a low flint wall
      k.blob(236, 230, 11, 13, YEW, { lump: 0.12, n: 9, so: 0.14 });
      k.blob(231, 236, 8, 8, mix(YEW, '#5a7a50', 0.3), { lump: 0.14, n: 8, sh: false });
      k.rect(156, cb - 3, 100, 4, FLINT, { jit: 0.3, so: 0.14 });
      // the cottage row and the pub, far to near
      for (const c of COTS) inCot(k, c, () => cottage(k, c));
      at(k, 'cottages');
      part(k, 'baskets', () => inCot(k, COTS[0], () => {
        const top = -COTS[0].h;
        for (const x of [9, 37]) { k.line([[x, top + 19], [x, top + 22]], '#3b3530', 0.5); k.blob(x, top + 24, 3.6, 2.8, '#5f8a48', { n: 8, so: 0.15 }); dots(k, [[x - 2, top + 23.4], [x + 1.6, top + 24.4], [x - 0.4, top + 25.6], [x + 2.6, top + 22.8]], '#e0506a', 1.6); dots(k, [[x + 0.6, top + 22.6], [x - 2.6, top + 25.4]], '#f4efe2', 1.4); }
      }));
      // hollyhocks against the cottage walls
      part(k, 'hollyhocks', () => {
        for (const [x, hh, col] of [[86, 22, '#e0607a'], [90, 19, '#f0a0b4'], [48, 28, '#c8385a'], [52, 25, '#f4e0e4'], [112, 20, '#f0a0b4']]) flowerSpike(k, x, laneTop(x) + 1, hh, col, 6);
      });
      // the lane down past the row and along the churchyard, a kerb on the green side
      const lt = along(-10, W + 10, 10, laneTop);
      k.cut([...lt.map(([x, y]) => [x, y - 0.4, 1]), ...lt.slice().reverse().map(([x, y]) => [x, y + 9 + (x < 160 ? (160 - x) * 0.06 : 0), 1])], LANE, { smooth: false, jit: 0.3, so: 0.12 });
      at(k, 'lane');
      // the green, a worn path across it to the bench
      k.torn((x) => laneTop(x) + 9 + (x < 160 ? (160 - x) * 0.06 : 0), GRASS, { jag: 0.9, rimW: 1.4 });
      k.line(along(-10, W + 10, 10, (x) => laneTop(x) + 9.4 + (x < 160 ? (160 - x) * 0.06 : 0)), KERB, 1.6, { o: 0.9 });
      for (const [x, y, rx, ry, c] of [[140, 290, 70, 10, GRASS_L], [330, 340, 110, 12, GRASS_D], [150, 350, 120, 12, GRASS_L], [30, 390, 80, 14, GRASS_D], [300, 410, 100, 16, GRASS_L], [190, 480, 140, 18, GRASS_D]]) k.blob(x, y, rx, ry, c, { lump: 0.2, n: 12, sh: false, o: 0.55 });
      k.cut([[178, 258, 1], [188, 258], [184, 280], [166, 306], [148, 340], [120, 400], [84, 470], [56, 570, 1], [22, 570, 1], [72, 470], [108, 400], [136, 340], [154, 304], [172, 278]], PATH, { sh: false, jit: 0.8, o: 0.75 });
      // the mower's stripes, broad bands fanning out from the church end of the green
      part(k, 'mow', () => {
        for (let i = 0; i < 7; i++) {
          const a0 = -0.95 + i * 0.3, a1 = a0 + 0.15, X = (a, y) => 200 + Math.tan(a) * (y - 238) * 1.1;
          k.poly([[X(a0, 272), 272], [X(a1, 272), 272], [X(a1, 570), 570], [X(a0, 570), 570]], GRASS_L, { sh: false, jit: 0.6, o: 0.2 });
        }
      });
      at(k, 'green');
      // the duck pond: a muddy rim, reeds at either end, the sky in the water
      k.blob(PCX, PCY + 1.6, 74, 17, BANKP, { lump: 0.06, n: 16, so: 0.12 });
      k.blob(PCX, PCY, 70, 14.6, POND, { lump: 0.05, n: 16, sh: false });
      k.blob(PCX + 10, PCY + 5, 48, 7, POND_D, { lump: 0.1, n: 12, sh: false, o: 0.45 });
      strokes(k, [[[232, PCY - 7], [258, PCY - 7.4]], [[278, PCY - 4], [330, PCY - 4.2]], [[246, PCY + 4], [270, PCY + 4]], [[300, PCY + 8], [332, PCY + 7.6]]], POND_L, 1, 0.8);
      at(k, 'pond');
      part(k, 'ducks', () => { for (const [x, y, d] of DUCKS) duck(k, x, y, d); });
      for (const [x, y, s] of [[218, PCY + 2, 1], [225, PCY + 7, 0.8], [350, PCY + 4, 0.9], [356, PCY - 2, 0.7]]) tuftTall(k, x, y, s, REED);
      part(k, 'iris', () => { for (const [x, y] of [[220, PCY - 12], [226, PCY - 7], [352, PCY - 10]]) k.blob(x, y, 2, 1.5, '#f2c83e', { n: 6, sh: false }); });
      // the horse chestnut
      part(k, 'chestnut', () => chestnut(k, [HC, HC_L, HC_D]));
      // the phone box and the pillar box by the pub, an old lamp post down the lane, and the bench
      const pb = [170, 266];
      if (lit(k)) k.glow(pb[0] + 5, pb[1] - 12, 22, '#fff2c0', 0.5);
      k.rect(pb[0], pb[1] - 24, 10, 24, '#c8322a', { jit: 0.15, so: 0.2 });
      k.cut([[pb[0] - 0.6, pb[1] - 24, 1], [pb[0] + 5, pb[1] - 27.4, 1], [pb[0] + 10.6, pb[1] - 24, 1]], '#b02a24', { sh: false, jit: 0.1 });
      k.rect(pb[0] + 1.6, pb[1] - 21, 6.8, 1.8, '#f4efe2', { sh: false, jit: 0 });
      k.rect(pb[0] + 1.8, pb[1] - 18, 6.4, 13.4, lit(k) ? '#ffe8a8' : '#3f4a50', { sh: false, jit: 0.1, raw: lit(k) });
      strokes(k, [[[pb[0] + 1.8, pb[1] - 13.6], [pb[0] + 8.2, pb[1] - 13.6]], [[pb[0] + 1.8, pb[1] - 9.2], [pb[0] + 8.2, pb[1] - 9.2]], [[pb[0] + 5, pb[1] - 18], [pb[0] + 5, pb[1] - 4.6]]], '#c8322a', lit(k) ? 0.6 : 0.9);
      k.rect(156, 262, 5, 10, '#c8322a', { jit: 0.1, so: 0.2 }); k.blob(158.5, 262, 3, 1.6, '#2f2a2a', { n: 6, sh: false });
      const lp = [97, 320];
      k.line([[lp[0], lp[1]], [lp[0], lp[1] - 40]], '#2f3236', 2, { sh: true });
      k.line([[lp[0] - 2, lp[1]], [lp[0] + 2, lp[1]]], '#2f3236', 3);
      if (lit(k)) k.glow(lp[0], lp[1] - 45, 30, k.m.glow, 0.6);
      k.poly([[lp[0] - 3.6, lp[1] - 40], [lp[0] - 4.4, lp[1] - 48], [lp[0] + 4.4, lp[1] - 48], [lp[0] + 3.6, lp[1] - 40]], lit(k) ? '#ffe8a8' : '#cfd6d8', { sh: false, jit: 0.1, raw: lit(k) });
      k.poly([[lp[0] - 5.4, lp[1] - 48], [lp[0], lp[1] - 52], [lp[0] + 5.4, lp[1] - 48]], '#2f3236', { sh: false, jit: 0.1 });
      const bx = 106, byy = 328;
      k.rect(bx, byy - 16, 44, 4, '#8a6a48', { jit: 0.2, so: 0.18 }); k.rect(bx, byy - 9, 44, 4, '#9a7a54', { jit: 0.2, so: 0.18 });
      for (const x of [bx + 3, bx + 41]) k.line([[x, byy - 16], [x, byy + 1.4]], '#5a4232', 2.2);
      at(k, 'bench');
      // the near green: tufts, clover and daisies; the grass carries on under the porch
      tufts(k, 50, -6, W + 6, 268, 344, 0.8, TUFT, 0.7);
      tufts(k, 40, -6, W + 6, 344, 560, 1.3, TUFT, 0.6);
      dots(k, scatter(k, 50, 0, W, 300, 560), GRASS_N, 3.2, 0.8);
      part(k, 'daisies', () => { const P = scatter(k, 36, 0, W, 316, 560); dots(k, P, '#fbf8ee', 2.4); dots(k, P.map(([x, y]) => [x + 0.2, y]), '#f2c14e', 0.9); });
      at(k, 'near');
      nightRamp(k, hz);
    },
    seasons: {
      winter: {
        map: {
          [FAR]: '#cdd6d2', [FAR_T]: '#b9b4b4', [BACK_T]: '#9a8e8e', [BACK_TD]: '#8a7e80', [FAR_G]: '#c4ccc4', [GRASS]: '#b4c0a8', [GRASS_D]: '#a2ae9a', [GRASS_L]: '#cdd6c8',
          [GRASS_N]: '#a0ac98', [TUFT]: '#8e9884', [POND]: '#94adb8', [POND_D]: '#7e98a4', [BANKP]: '#8a8a70', [REED]: '#a89a6a', [PATH]: '#cfc6b0',
        },
        hide: ['baskets', 'hollyhocks', 'chestnut', 'daisies', 'iris', 'backTrees', 'mow', 'fieldHedge'],
        at: {
          // the field hedge cut back to brown twigs, the oak in it bare
          fieldHedge(k) {
            for (let x = -12; x < 62; x += 7) k.blob(x, 239 - (x + 12) * 0.12, 6.4, 3.4, x % 2 ? '#7e6e66' : '#8a7a70', { lump: 0.3, n: 8, sh: false, o: 0.9 });
            bareTree(k, 24, 237, 30, 1.8, '#5e4e4a');
          },
          // the woods behind stand bare and brown against a pale sky
          backTrees(k, hz) { for (const [x, hh, w] of [[22, 30, 1.8], [56, 34, 2], [92, 26, 1.6], [130, 36, 2.1], [158, 24, 1.5], [246, 24, 1.4], [278, 18, 1.2], [314, 20, 1.2]]) bareTree(k, x, hz + 4, hh, w, '#5e4e4a'); },
          church(k) { k.poly([[160.4, 214], [165, 207.2], [204, 207.2], [204, 214], [192, 212.6], [178, 214.4]], snowCol(k), { jit: 0.3, so: 0.08 }); },
          cottages(k) { for (const c of COTS) roofSnow(k, c); for (const [x, y, s] of chimneyTops()) smoke(k, x, y, s); },
          // ice skinning the pond, the ducks on the open water in the middle
          pond(k) { k.blob(PCX - 40, PCY + 1, 28, 9, '#e4eef2', { n: 10, sh: false, o: 0.85 }); k.blob(PCX + 50, PCY + 2, 20, 8, '#e4eef2', { n: 10, sh: false, o: 0.85 }); },
          chestnut(k) { bareTree(k, HCX + 6, 336, 100, 6, '#5a4a3e'); },
          // a holly by the bench, its berries red all winter; a holly wreath on the pub door
          bench(k) {
            const [x, y] = HOLLY;
            for (const [dx, dy, r, c] of [[-9, -8, 9, '#2f5236'], [8, -9, 10, '#2a4a32'], [0, -17, 10, '#35593c'], [-2, -6, 11, '#2f5236']]) k.blob(x + dx, y + dy, r, r * 0.9, c, { lump: 0.24, n: 11, so: 0.14 });
            strokes(k, Array.from({ length: 12 }, () => { const a = x + k.J(14), b = y - 4 - k.rnd() * 18; return [[a - 1.6, b + 0.6], [a + 1.6, b - 0.6]]; }), '#5f8a5e', 0.9, 0.7);
            dots(k, Array.from({ length: 16 }, () => [x + k.J(13), y - 3 - k.rnd() * 20]), '#c8202a', 2);
            snowOn(k, [[x - 12, y - 18], [x - 4, y - 25], [x + 4, y - 26], [x + 13, y - 17]], 1.4, { under: 2, o: 0.85 });
            const c = COTS[0];
            inCot(k, c, () => { const dx = c.w * 0.5 - 0.5, yy = -8; k.raw(`<circle cx="${dx}" cy="${yy}" r="2.2" fill="none" stroke="${k.T('#2f5a3a')}" stroke-width="1.5"/>`); k.dot(dx, yy - 2, 0.9, '#c8202a'); });
          },
          // hoar frost silvering the grass, a thin snow lying in the hollows
          near(k) {
            // molehills thrown up across the green
            // molehills under a cap of snow, only a dark rim showing at the foot
            for (const [x, y, s] of [[228, 336, 1], [40, 384, 1.3], [210, 404, 1.4], [340, 474, 1.6]]) { k.blob(x, y - 1.6 * s, 6.4 * s, 3.4 * s, '#8a7a6c', { lump: 0.2, n: 9, so: 0.12 }); k.blob(x - 0.4 * s, y - 2.6 * s, 5.6 * s, 2.9 * s, snowCol(k), { lump: 0.2, n: 9, sh: false }); }
            dots(k, scatter(k, 160, -6, W + 6, 262, 560), snowCol(k), 1.6, 0.7);
            strokes(k, Array.from({ length: 50 }, () => { const x = k.rnd() * W, y = 270 + k.rnd() * 290; return tuftSeg(x, y, 0.8 + (y - 270) / 300); }), snowCol(k), 0.9, 0.55);
          },
        },
      },
      spring: {
        map: { [GRASS]: '#94c868', [GRASS_L]: '#acd67e', [GRASS_D]: '#80b856', [HC]: '#5a8a44', [HC_L]: '#7cae58', [HC_D]: '#4a7a3c', [BACK_T]: '#9cc47a', [BACK_TD]: '#88b46a', [FAR]: '#c4dcaa', [FAR_G]: '#acd08a' },
        hide: ['baskets', 'hollyhocks', 'iris', 'daisies'],
        at: {
          // the horse chestnut holding up its white candles
          // small upright creamy cones, each leaning out from the middle of its bough, flecked pink
          chestnut(k) {
            const pinks = [];
            for (const [dx, dy, r] of HC_LOBES) for (let i = 0; i < 3; i++) {
              const a = k.rnd() * 6.28, d = Math.sqrt(k.rnd()) * r * 0.75, x = HCX + dx + Math.cos(a) * d, y = HCY + dy + Math.sin(a) * d * 0.8 - 2;
              const t = Math.max(-0.7, Math.min(0.7, (x - HCX + 8) / 40)), ux = Math.sin(t), uy = -Math.cos(t), L = 4.2, b = 1.3;
              k.blob(x + ux * L * 0.4, y + uy * L * 0.4, b * 1.2, L * 0.55, '#f6efd6', { n: 7, sh: false, lump: 0.1 });
              pinks.push([x + ux * L * 0.4, y + uy * L * 0.4 + 0.6]);
            }
            dots(k, pinks, '#e48aa0', 1.1);
          },
          // a pink flowering cherry on the green, ducklings on the pond
          bench(k) { k.line([[62, 326], [63, 300]], "#5a4232", 3); for (const [dx, dy, r] of [[-11, -34, 13], [9, -36, 14], [-1, -46, 13], [13, -24, 10], [-13, -22, 10]]) h.crown(k, 63 + dx, 326 + dy, r, '#f0b4c8', '#fbe0ea', 5); },
          pond(k) { for (const [x, y] of [[274, PCY + 7], [280, PCY + 8.6], [286, PCY + 7.6], [292, PCY + 9]]) k.blob(x, y, 1.9, 1.2, '#7a6a3a', { n: 6, sh: false }); },
          // daffodils along the verge and round the tree, crocuses in the grass
          green(k) {
            const clump = (x, y, n, s = 1) => { for (let i = 0; i < n; i++) { const fx = x + k.J(7 * s), fy = y + k.J(2.4 * s); k.line([[fx, fy + 4 * s], [fx, fy]], '#5f8a48', 0.9 * s); k.dot(fx, fy, 1.9 * s, '#f6d83a'); k.dot(fx + 0.3, fy, 0.8 * s, '#e8962a'); } };
            for (const [x, y, s] of [[10, 310, 1.4], [60, 296, 1.3], [110, 282, 1.2], [150, 272, 1.1], [206, 266, 1], [254, 266, 1], [300, 268, 1], [346, 330, 1.3], [374, 336, 1.3], [326, 322, 1.2], [96, 310, 1.3], [200, 296, 1.1]]) clump(x, y, 5, s);
            dots(k, scatter(k, 40, 0, 220, 320, 380), '#a07ad0', 2.4);
            dots(k, scatter(k, 14, 0, 220, 320, 380), '#fbf8ee', 2.2);
          },
        },
      },
      summer: {
        at: {
          // bunting strung down the row for the village fete
          cottages(k) {
            const P = (t) => [62 + t * 104, 222 - t * 22 + Math.sin(t * Math.PI) * 5 + Math.sin(t * Math.PI * 3) * 1.2];
            k.line(Array.from({ length: 13 }, (_, i) => P(i / 12)), '#5a5048', 0.5, { smooth: true });
            for (let i = 0; i < 15; i++) { const t = (i + 0.5) / 15, [x, y] = P(t), s = 1.3 - t * 0.35; k.poly([[x - 2.2 * s, y], [x + 2.2 * s, y + 0.2], [x, y + 4.4 * s]], ['#c8322a', '#f4efe2', '#3f6aa8', '#f2c14e'][i % 4], { sh: false, jit: 0.1 }); }
          },
        },
      },
      fall: {
        map: { [HC]: '#c07a32', [HC_L]: '#d89a3e', [HC_D]: '#a0582c', [BACK_T]: '#b0904c', [BACK_TD]: '#a07a40', [GRASS]: '#94b466', [GRASS_L]: '#a8c07a', [GRASS_D]: '#84a45a', [FAR_T]: '#b8b080', [REED]: '#a89050', [FAR_G]: '#aab878' },
        hide: ['baskets', 'hollyhocks', 'iris', 'daisies'],
        at: {
          cottages(k) {
            // pumpkins by the cream cottage's door, a fire lit in the pub
            const c = COTS[2];
            inCot(k, c, () => { for (const [x, s] of [[19, 1], [24.4, 0.8], [11, 0.9]]) { k.blob(x, -2.2 * s, 3.2 * s, 2.4 * s, '#e0782a', { n: 8, so: 0.2 }); k.line([[x, -4.4 * s], [x + 0.6, -5.6 * s]], '#5a6a3a', 0.8); } });
            const [x, y, s] = chimneyTops()[0]; smoke(k, x, y, s);
          },
          // conkers and a drift of fallen leaves on the green
          near(k) {
            const P = scatter(k, 50, 236, W + 6, 320, 420);
            P.forEach(([x, y], i) => litter(k, x, y, ['#c07a32', '#d89a3e', '#a0582c', '#8a5a2a'][i % 4], 0.8 + (y - 320) / 160));
            for (const [x, y] of scatter(k, 24, 0, 236, 330, 560)) litter(k, x, y, ['#c07a32', '#d89a3e', '#a0582c'][Math.floor(x) % 3], 1.1);
            for (const [x, y] of [[332, 342], [350, 338], [312, 350], [366, 346]]) { k.blob(x, y, 2.6, 2.2, '#7a3e22', { n: 7, sh: false }); k.dot(x - 0.6, y - 0.6, 0.6, '#c89a6a'); }
          },
        },
      },
    },
    fx: {
      winter: { kind: 'snow', n: 14 },
      spring: { kind: 'petal', n: 12, cols: ['#f6c6d6', '#fbe4ec', '#f0b4c8'] },
      fall: { kind: 'leaf', n: 14, cols: ['#c07a32', '#d89a3e', '#a0582c', '#8a5a2a'] },
    },
  };

  // ───────────── seaside ─────────────
  // the whole shore is drawn in its own frame (horizon at SH) and lifted DY on the page, so the hut row sits well above
  // the railing where birds perch; the bank below the huts is drawn on the page itself (from BANK_Y down)
  const SH = 200, SHORE = 288, HUT_BASE = 336, DY = 36, BANK_Y = HUT_BASE + 10 - DY, CL = 24;
  const SEA = '#6fa3bc', SEA_L = '#b2d4de', SEA_D = '#5a8ca8', SEA_F = '#8fb9cc';
  const CHALK = '#f8f6ef', CHALK_S = '#dcd8cc', CHALK_D = '#b8b2a4', FLINTB = '#9c978c', CHALK_F = '#e2e2da', CHALK_FT = '#b4ccaa';
  const TURF = '#8dbb68', TURF_D = '#76a656', DOWN = '#9cc27a', DOWN_D = '#86b066', GORSE = '#4f7a44', GORSE_L = '#5f8a4e';
  const SHINGLE = '#cfc4ae', SHINGLE_D = '#b3a78f', SHINGLE_W = '#a89c86', PEB = '#9a8e7c', PEB_L = '#e6dfd0', PEB_M = '#bcae98';
  const BANK = '#a9c172', BANK_D = '#98b062', BTUFT = '#7a9449', PROM = '#d8d2c4', WALLC = '#b5ad9c', WALL_T = '#cdc6b4', WALL_D = '#8f8878', TIMBER = '#6e5a46';
  // the huts: three, two and three, with gaps between the groups (x, width, paint)
  const HUTS = [[92, 21, '#e2574a'], [115, 19, '#f4efe2'], [136, 22, '#5fa8c8'], [178, 20, '#f2c14e'], [200, 21, '#7cbf9a'], [244, 19, '#e99ab0'], [265, 22, '#3f6a9a'], [289, 20, '#f4efe2']];
  const cliffTop = (x) => CL + (x < 20 ? 156 + x * 0.1 : x < 70 ? 158 + (x - 20) * 0.24 : x < 104 ? 170 + (x - 70) * 0.5 : 187 + (x - 104) * 0.95);
  const groyne = (xn) => (y) => 195 + (xn - 195) * (y - SH) / (HUT_BASE - SH);
  const COVE = [[146, 236, 15, 11, '#f4efe2'], [164, 242, 13, 10, '#a9c8d8'], [124, 248, 17, 12, '#f2dca0'], [144, 254, 16, 12, '#e9c0c0'], [176, 254, 14, 11, '#f4efe2'], [114, 266, 15, 13, '#f4efe2'], [132, 268, 16, 12, '#bcd4c0'], [156, 264, 15, 11, '#f2dca0']];

  function hut(k, x, w, col, open) {
    const b = HUT_BASE, ht = 21, top = b - ht, roof = col === '#f4efe2' ? '#3f6a9a' : mix(col, '#2a2226', 0.25);
    for (const dx of [2, w - 2]) k.line([[x + dx, b], [x + dx, b + 3]], '#5a4a3e', 1.2);
    k.rect(x, top, w, ht, col, { jit: 0.2, so: 0.18 });
    strokes(k, [0.2, 0.8].map((t) => [[x + w * t, top + 1], [x + w * t, b - 1]]), mix(col, '#2a2226', 0.18), 0.5, 0.6);
    k.poly([[x - 1.6, top + 0.6], [x + w / 2, top - w * 0.4], [x + w + 1.6, top + 0.6]], roof, { jit: 0.2, so: 0.16 });
    k.line([[x + w / 2 - 2, top - 2], [x + w / 2 + 2, top - 2]], '#f4efe2', 0.8);
    const dw = w * 0.56, dx = x + (w - dw) / 2;
    if (open) {
      k.rect(dx, top + 4, dw, ht - 4, '#3f3430', { sh: false, jit: 0.1 });
      k.line([[dx + 1.4, top + 11], [dx + dw - 1.4, top + 11]], '#8a6a48', 0.8);
      k.dot(dx + 3, top + 9.6, 1.2, '#e0b84a'); k.rect(dx + dw - 4, top + 8.4, 2.4, 2.6, '#c8553d', { sh: false, jit: 0 });
      k.poly([[dx + dw, top + 4], [dx + dw + dw * 0.42, top + 5.6], [dx + dw + dw * 0.42, b - 0.6], [dx + dw, b]], mix(col, '#fffaf0', 0.2), { sh: false, jit: 0.1 });
    } else {
      k.rect(dx, top + 4, dw, ht - 4, mix(col, '#2a2226', 0.1), { sh: false, jit: 0.1 });
      k.line([[x + w / 2, top + 4], [x + w / 2, b]], mix(col, '#2a2226', 0.35), 0.6);
      k.dot(x + w / 2 + 1.4, top + 12, 0.6, '#3b3530');
    }
  }
  const deckchair = (k, x, y, c1, c2) => {
    k.line([[x, y], [x + 4, y - 10]], '#8a6a48', 0.9); k.line([[x + 9, y], [x + 5, y - 4]], '#8a6a48', 0.9);
    k.poly([[x + 0.8, y - 3], [x + 4.6, y - 11], [x + 8.6, y - 11], [x + 6.4, y - 3]], c1, { sh: false, jit: 0.1 });
    k.poly([[x + 2.6, y - 7], [x + 4.6, y - 11], [x + 6.6, y - 11], [x + 4.6, y - 7]], c2, { sh: false, jit: 0.05, o: 0.9 });
  };
  // tiny holidaymakers: standing (a body and a head) or sitting on the shingle
  const person = (k, x, y, col, sit, s = 1) => {
    if (sit) { k.line([[x, y - 0.6], [x + 3 * s, y - 0.6]], '#d8a888', 1.4 * s); k.line([[x, y - 1], [x, y - 4.4 * s]], col, 2.6 * s); k.dot(x, y - 5.8 * s, 1.1 * s, '#e2b494'); return; }
    k.line([[x - 0.6 * s, y], [x - 0.6 * s, y - 2.6 * s]], '#3f4a5a', 1 * s); k.line([[x + 0.6 * s, y], [x + 0.6 * s, y - 2.6 * s]], '#3f4a5a', 1 * s);
    k.line([[x, y - 2.8 * s], [x, y - 6 * s]], col, 2.6 * s); k.dot(x, y - 7.4 * s, 1.15 * s, '#e2b494');
  };
  const parasol = (k, x, y, c1, c2) => {
    k.line([[x, y], [x + 0.8, y - 13]], '#7a6a5a', 0.8);
    k.cut([[x - 8.4, y - 10.6, 1], [x - 4, y - 14.4], [x + 0.8, y - 15.4], [x + 5.6, y - 14.4], [x + 10, y - 10.6, 1]], c1, { jit: 0.1, so: 0.16 });
    k.poly([[x - 2.4, y - 10.8], [x - 1.4, y - 14.8], [x + 2.6, y - 14.9], [x + 3.6, y - 10.8]], c2, { sh: false, jit: 0.05 });
  };
  const windbreak = (k, x0, x1, y, c1, c2) => {
    k.poly([[x0, y + 0.6], [x0, y - 6], [x1, y - 6.6], [x1, y + 0.4]], k.pat('stripes', c1, c2, 4), { sh: true, jit: 0.2 });
    strokes(k, [x0, (x0 + x1) / 2, x1].map((x) => [[x, y + 1.6], [x, y - 7]]), '#8a6a48', 0.8);
  };
  // an inshore fishing boat: a wheelhouse forward of a short mast, a white sheer line
  function boat(k, x, y, s, hull, house) {
    k.line([[x - 3 * s, y - 2], [x - 3 * s, y - 20 * s]], '#5a4a3e', 0.9);
    k.rect(x - 1 * s, y - 9 * s, 7 * s, 6.4 * s, house, { jit: 0.15, so: 0.14 });
    k.rect(x + 0.4 * s, y - 7.6 * s, 4 * s, 2.2 * s, lit(k) ? '#ffe39a' : '#5d6e78', { sh: false, jit: 0, raw: lit(k) });
    k.cut([[x - 13 * s, y - 3 * s, 1], [x + 13 * s, y - 4 * s, 1], [x + 10 * s, y + 2 * s, 1], [x - 10 * s, y + 2 * s, 1]], hull, { smooth: false, jit: 0.2, so: 0.16 });
    k.line([[x - 12.4 * s, y - 2.2 * s], [x + 12.4 * s, y - 2.8 * s]], '#f4efe2', 0.9);
    k.line([[x - 10 * s, y + 3.4 * s], [x + 10 * s, y + 3.4 * s]], SEA_L, 0.8, { o: 0.7 });
    if (lit(k)) { k.glow(x - 3 * s, y - 20 * s, 9, '#fff3c8', 0.8); k.dot(x - 3 * s, y - 20 * s, 0.9, '#fff6d8', { raw: true }); }
  }
  // a fat cushion of sea thrift, pink in late spring
  const thrift = (k, x, y, s, flower) => { k.blob(x, y, 4 * s, 2.2 * s, '#6f8a4e', { n: 7, sh: false }); if (flower) dots(k, [[x - 2 * s, y - 2 * s], [x + 0.4 * s, y - 2.8 * s], [x + 2.4 * s, y - 1.8 * s], [x - 0.8 * s, y - 1 * s]], '#e88aa8', 2.4 * s); };
  const gorse = (k, x, y, r, bloom) => { k.blob(x, y, r, r * 0.62, GORSE, { lump: 0.2, n: 10, so: 0.14 }); k.blob(x - r * 0.2, y - r * 0.2, r * 0.6, r * 0.3, GORSE_L, { lump: 0.2, n: 8, sh: false }); if (bloom) dots(k, Array.from({ length: Math.round(r * bloom) }, () => [x + k.J(r * 0.8), y - r * 0.1 + k.J(r * 0.4)]), '#f2c832', 1.8); };
  // autumn bracken lying down: a low, soft russet drift tinting the turf, a few fine fronds arching over it
  const brackenDrift = (k, spots, cols) => spots.forEach(([x, y, s], i) => {
    for (const [dx, dy, rx, ry, c, o] of [[0, 0, 26, 4.2, 2, 0.45], [-5, -1, 18, 3, 0, 0.5], [7, 0.6, 12, 2.4, 1, 0.45]]) k.blob(x + dx * s, y + dy * s, rx * s, ry * s, cols[c], { lump: 0.35, n: 12, sh: false, o });
    const arcs = [], pin = [];
    [[-20, 0.6, 15, 4], [-8, -0.6, 14, 5.4], [2, 0.4, -13, 4.6], [12, 0.8, -12, 3.6], [-14, 1.4, -10, 3]].slice(0, 3 + (i % 3)).forEach(([dx, dy, L, H]) => {
      const P = [];
      for (let q = 0; q <= 6; q++) { const t = q / 6; P.push([x + (dx + L * t) * s, y + dy * s - H * s * Math.sin(Math.PI * (0.08 + t * 0.8))]); }
      arcs.push(P);
      for (let q = 1; q < 6; q++) { const [px, py] = P[q], l = 1.6 * s * (1 - q / 7); pin.push([[px - l * 0.5, py + l * 0.3], [px, py], [px + l * 0.5, py + l * 0.3]]); }
    });
    const path = (L, c, w, o) => k.raw(`<path d="${L.map((P) => 'M' + P.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join('L')).join('')}" fill="none" stroke="${k.T(c)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"/>`);
    path(arcs, mix(cols[1], '#d8a060', 0.3), (1.4 * s).toFixed(2), 0.9); path(pin, cols[1], (0.8 * s).toFixed(2), 0.8);
  });
  const GORSES = [[30, 164 + CL, 8], [60, 168 + CL, 6], [98, 182 + CL, 7], [386, 226, 6], [20, 398, 16], [352, 384, 18], [80, 520, 20], [330, 512, 22]];
  const THRIFT = [[8, 160 + CL], [44, 163 + CL], [80, 172 + CL], [112, 192 + CL], [16, 372], [64, 362], [120, 380], [290, 366], [330, 356], [380, 360], [200, 372], [250, 392], [150, 360], [36, 440], [356, 450]];

  const seaside = {
    R: { hz: SH - DY, sky: ['#8fbbe0', '#aed0e8', '#cce2ee', '#e6f0f0'], skyMix: null, clouds: 2, sunX: 316, sunY: 76, dawnX: 300, duskX: 286 },
    scene(k, R) {
      const hz = SH;
      k.raw(`<g transform="translate(0 ${-DY})">`);
      // the sea, darkening toward the shore, with a soft haze on the horizon
      k.torn((x) => hz + Math.sin(x / 90) * 0.4, SEA_F, { jag: 0.3, rimW: 0.8, so: 0.04 });
      k.torn((x) => hz + 18 + Math.sin(x / 70 + 1) * 1, SEA, { jag: 0.5, rimW: 0.8, so: 0.04, rim: false });
      k.torn((x) => hz + 50 + Math.sin(x / 60 + 2) * 1.4, SEA_D, { jag: 0.6, rimW: 0.8, so: 0.04, rim: false, o: 0.6 });
      // a far chalk headland on the right, small and pale with distance
      k.cut([[350, hz + 3, 1], [356, hz - 4], [372, hz - 7], [388, hz - 8], [W + 10, hz - 8, 1], [W + 10, hz + 3, 1]], CHALK_F, { jit: 0.3, so: 0.04 });
      k.cut([[355, hz - 3.6], [372, hz - 7], [388, hz - 8], [W + 10, hz - 8], [W + 10, hz - 6], [376, hz - 5]], CHALK_FT, { jit: 0.2, sh: false });
      part(k, 'swell', () => {
        const S = [];
        for (let i = 0; i < 40; i++) { const y = hz + 6 + Math.pow(k.rnd(), 1.3) * (SHORE - hz - 12), l = 6 + (y - hz) * 0.32 * (0.6 + k.rnd() * 0.6), x = k.rnd() * (W + 20) - 10; S.push([[x, y], [x + l * 0.5, y - 0.6], [x + l, y]]); }
        strokes(k, S, SEA_L, 1, 0.7);
      });
      at(k, 'sea');
      const hzId = `${k.uid}shz`, hc = k.T(R.sky[3]);
      k.def(`<linearGradient id="${hzId}" x1="0" y1="${hz - 8}" x2="0" y2="${hz + 12}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${hc}" stop-opacity="0"/><stop offset=".45" stop-color="${hc}" stop-opacity=".55"/><stop offset="1" stop-color="${hc}" stop-opacity="0"/></linearGradient>`);
      k.raw(`<rect x="-8" y="${hz - 8}" width="${W + 16}" height="20" fill="url(#${hzId})"/>`);
      // the downs folding down into the gap where the village sits
      k.cut([[60, SHORE + 2, 1], [78, 202], [110, 192], [146, 206], [178, 226], [198, 248], [208, 260, 1], [184, 264], [160, 268], [146, SHORE + 2, 1]], DOWN, { jit: 0.6, so: 0.08 });
      k.line([[146, 270], [160, 268.6], [184, 264.6], [207, 260.6]], '#e0d2ae', 1.8, { o: 0.9 });
      k.cut([[120, 212], [150, 208], [178, 230], [194, 260], [160, 248]], DOWN_D, { jit: 0.5, sh: false, o: 0.6 });
      at(k, 'downs');
      // the village climbing the gap: colour-washed cottages, slate roofs
      for (const [x, y, w, hh, col] of COVE) {
        k.rect(x, y - hh, w, hh, col, { jit: 0.2, so: 0.14 });
        k.poly([[x - 1, y - hh + 0.6], [x + 1.6, y - hh - 5], [x + w - 1.6, y - hh - 5], [x + w + 1, y - hh + 0.6]], '#6a6670', { jit: 0.2, sh: false });
        k.rect(x + w - 4.4, y - hh - 8.4, 2.6, 3.8, '#9a6a54', { sh: false, jit: 0.1 });
        windowGlow(k, x + 2, y - hh + 2.6, 3.4, 3.4, mix(col, '#3b3530', 0.4)); windowGlow(k, x + w - 5.4, y - hh + 2.6, 3.4, 3.4, mix(col, '#3b3530', 0.4));
        if (hh > 11) k.rect(x + w / 2 - 1.6, y - 5, 3.2, 5, mix(col, '#3b3530', 0.5), { sh: false, jit: 0.1 });
      }
      at(k, 'village');
      // the near chalk cliff: white face streaked grey, flint bands, a cap of turf; it falls away into the gap
      const ct = along(-10, 132, 6, cliffTop);
      k.cut([[-10, SHORE + 4, 1], ...ct.map(([x, y]) => [x, y, 1]), [148, SHORE + 4, 1]], CHALK, { smooth: false, jit: 0.5, so: 0.1 });
      // lit white by the sun; the shadow where the headland turns away on the left, soft buttress shadows, two flint bands
      k.poly([[-10, cliffTop(-10) + 2], [14, cliffTop(14) + 3], [8, SHORE + 2], [-10, SHORE + 2]], CHALK_S, { sh: false, jit: 0.5, o: 0.7 });
      for (const [x0, x1] of [[40, 47], [84, 92], [116, 122]]) k.poly([[x0, cliffTop(x0) + 8], [x1, cliffTop(x1) + 8], [x1 + 6, SHORE + 2], [x0 - 2, SHORE + 2]], CHALK_S, { sh: false, jit: 0.6, o: 0.32 });
      k.cut([[-10, SHORE + 2, 1], [-10, SHORE - 26], [50, SHORE - 22], [100, SHORE - 16], [146, SHORE + 2, 1]], CHALK_S, { sh: false, jit: 0.6, o: 0.32 });
      k.line(along(-10, 92, 12, (x) => 214 + x * 0.04 + Math.sin(x / 23) * 0.8), FLINTB, 1, { o: 0.3, dash: '2.6 3.4' });
      k.line(along(-10, 124, 12, (x) => 244 + x * 0.05 + Math.sin(x / 19) * 0.8), FLINTB, 1, { o: 0.28, dash: '2 3.8' });
      strokes(k, Array.from({ length: 14 }, () => { const x = k.rnd() * 136, y0 = cliffTop(x) + 10 + k.rnd() * 40; return [[x, y0], [x + k.J(1.2), y0 + 8 + k.rnd() * 22]]; }), CHALK_D, 0.7, 0.3);
      // fallen chalk and a skirt of scree at the cliff foot
      k.cut([[-10, SHORE + 3, 1], [-10, SHORE - 10], [30, SHORE - 14], [70, SHORE - 9], [110, SHORE - 6], [150, SHORE + 3, 1]], CHALK_S, { jit: 0.6, so: 0.08 });
      dots(k, scatter(k, 30, -6, 140, SHORE - 10, SHORE), CHALK_D, 1.6, 0.6);
      k.cut([...ct.map(([x, y]) => [x, y - 1.6]), ...ct.slice().reverse().map(([x, y]) => [x + 1, y + 4 + Math.sin(x / 9) * 1.6])], TURF, { jit: 0.3, so: 0.12 });
      // the coast path winding down the cliff top to the village
      k.line([[18, cliffTop(18) + 1], [54, cliffTop(54) + 1.6], [92, cliffTop(92) + 1.6], [118, cliffTop(118) + 3], [130, cliffTop(130) + 8]], '#d8c8a0', 1.4, { smooth: true, o: 0.9 });
      part(k, 'cliffGorse', () => { for (const [x, y, r] of GORSES.slice(0, 4)) gorse(k, x, y, r, 0.8); });
      part(k, 'cliffThrift', () => { for (const [x, y] of THRIFT.slice(0, 4)) thrift(k, x, y, 0.8, true); });
      at(k, 'cliff');
      // the harbour: two fishing boats in the lee of a stone arm with a light on its end
      boat(k, 172, 278, 1.05, '#3f6a8a', '#f4efe2');
      boat(k, 210, 268, 0.9, '#b5483a', '#f4efe2');
      // high season: a yacht in on a visitor's mooring, a dinghy tied up, a sail out beyond the harbour
      part(k, 'summerBoats', () => {
        const x = 192, y = 282; k.line([[x, y - 2], [x, y - 22]], '#6e6050', 0.8);
        k.cut([[x - 9, y - 2.6, 1], [x + 9, y - 3.2, 1], [x + 6.6, y + 1.6, 1], [x - 7, y + 1.6, 1]], '#f4efe2', { smooth: false, jit: 0.15, so: 0.16 });
        k.line([[x - 7, y + 2.8], [x + 7, y + 2.8]], SEA_L, 0.7, { o: 0.7 });
        k.cut([[155, 286, 1], [168, 285.6, 1], [166, 289, 1], [157, 289, 1]], '#f2c14e', { smooth: false, jit: 0.1, so: 0.14 });
        if (k.tod === 'night') return;
        const sx = 206, sy = SH + 10; k.line([[sx, sy], [sx, sy - 8]], '#6e6050', 0.5);
        k.cut([[sx + 0.4, sy - 0.8, 1], [sx + 0.4, sy - 8, 1], [sx + 5, sy - 0.8, 1]], '#fbf8ee', { smooth: false, jit: 0.1, sh: false }); k.line([[sx - 3, sy + 0.4], [sx + 5, sy + 0.4]], '#f4f0e6', 1.1);
      });
      at(k, 'boats');
      k.cut([[146, SHORE + 4, 1], [180, 284], [214, 274], [242, 266], [246, 260, 1], [240, 258, 1], [214, 267], [180, 277], [144, SHORE - 4, 1]], WALLC, { jit: 0.3, so: 0.16 });
      k.line([[144, SHORE - 3.4], [180, 277.4], [214, 267.4], [242, 258.6]], WALL_T, 2, { smooth: true });
      strokes(k, [[[158, SHORE + 1], [158, SHORE - 2.4]], [[176, 283], [176, 280]], [[196, 278], [196, 274]], [[222, 270], [222, 266]]], WALL_D, 0.6, 0.6);
      k.line([[244, 258], [244, 246]], '#4a4a50', 1.3);
      if (lit(k)) { k.glow(244, 245, 14, '#ffb0a0', 0.7); k.dot(244, 245, 1.3, '#ffc8b8', { raw: true }); } else k.dot(244, 245, 1.6, '#c8322a');
      part(k, 'bunting', () => {
        const P = (t) => [244 - t * 70, 246 + t * 24 + Math.sin(t * Math.PI) * 4];
        k.line(Array.from({ length: 9 }, (_, i) => P(i / 8)), '#5a5048', 0.4, { smooth: true });
        for (let i = 0; i < 15; i++) { const [x, y] = P((i + 0.5) / 15); k.poly([[x - 1.6, y], [x + 1.6, y], [x, y + 3.2]], ['#c8322a', '#f4efe2', '#3f6aa8', '#f2c14e'][i % 4], { sh: false, jit: 0 }); }
      });
      at(k, 'harbour');
      // the near green bank on the right edge, gorse on it (mostly behind the corner post)
      // the near headland on the right: a chalk face toward the cove under a cap of turf
      k.cut([[346, SHORE + 4, 1], [352, 264], [360, 244], [370, 230], [383, 222], [W + 10, 220, 1], [W + 10, SHORE + 4, 1]], CHALK_S, { smooth: false, jit: 0.5, so: 0.1 });
      k.poly([[372, 232], [384, 226], [W + 10, 224], [W + 10, SHORE + 2], [380, SHORE + 2], [374, 262]], CHALK, { sh: false, jit: 0.6, o: 0.75 });
      k.line([[352, 258], [368, 256], [W + 8, 255]], FLINTB, 1, { o: 0.3, dash: '2.4 3.4' });
      k.line([[348, 276], [372, 273], [W + 8, 275]], FLINTB, 1, { o: 0.28, dash: '2 3.6' });
      strokes(k, [[356, 250], [364, 240], [376, 232]].map(([x, y]) => [[x, y + 6], [x + 0.6, y + 18]]), CHALK_D, 0.7, 0.4);
      k.cut([[357, 248], [362, 238], [372, 228], [384, 220], [W + 10, 217], [W + 10, 229], [388, 230], [376, 235], [366, 244], [360, 254]], TURF_D, { jit: 0.4, so: 0.12 });
      strokes(k, [[364, 241], [370, 234], [376, 229], [382, 226], [388, 224], [394, 222]].map(([x, y]) => [[x, y], [x + 1.4, y - 2.6]]), BTUFT, 1, 0.8);
      k.cut([[344, SHORE + 4, 1], [346, SHORE - 5], [358, SHORE - 8], [W + 10, SHORE - 6], [W + 10, SHORE + 4, 1]], CHALK_S, { jit: 0.5, so: 0.08 });
      part(k, 'bankGorse', () => gorse(k, 386, 226, 6, 0.8));
      // the shingle beach: a wet band at the water's edge, surf, storm ridges, groynes running down into the sea
      k.torn((x) => SHORE + Math.sin(x / 40) * 1.2, SHINGLE_W, { jag: 0.8, rimW: 1 });
      k.torn((x) => SHORE + 8 + Math.sin(x / 50 + 1) * 1.6, SHINGLE, { jag: 1, rimW: 1.4 });
      part(k, 'surf', () => {
        strokes(k, [[[248, SHORE - 1.2], [290, SHORE - 2], [338, SHORE - 1]]], '#f4f8f6', 1.6, 0.9);
        strokes(k, [[[256, SHORE - 6], [290, SHORE - 6.6]], [[302, SHORE - 5.6], [334, SHORE - 6]]], SEA_L, 0.9, 0.8);
      });
      for (const [y0, a] of [[SHORE + 14, 2], [SHORE + 26, 2.6], [SHORE + 38, 1.8]]) k.line(along(-10, W + 10, 16, (x) => y0 + Math.sin(x / 47 + y0) * a), SHINGLE_D, 1.2, { smooth: true, o: 0.55 });
      dots(k, scatter(k, 50, -6, W + 6, SHORE + 2, SHORE + 12), SHINGLE_D, 1.6, 0.8);
      dots(k, scatter(k, 110, -6, W + 6, SHORE + 8, HUT_BASE), PEB, 1.7, 0.7);
      dots(k, scatter(k, 80, -6, W + 6, SHORE + 8, HUT_BASE), PEB_L, 2, 0.85);
      dots(k, scatter(k, 40, -6, W + 6, SHORE + 16, HUT_BASE), PEB_M, 2.8, 0.9);
      for (const xn of [-30, 352]) {
        const gx = groyne(xn), y0 = SHORE - 8, y1 = HUT_BASE, x0 = gx(y0), x1 = gx(y1);
        k.poly([[x0 - 0.8, y0], [x0 + 0.8, y0], [x1 + 3, y1], [x1 - 3, y1]], TIMBER, { jit: 0.2, so: 0.2 });
        k.line([[x0, y0 - 1.2], [x1, y1 - 4]], mix(TIMBER, '#f4e8d0', 0.25), 0.7, { o: 0.8 });
        const posts = []; for (let t = 0.06; t < 1; t += 0.13 + t * 0.05) { const y = y0 + (y1 - y0) * t, x = gx(y), hh = 2.4 + t * 6; posts.push([[x, y + 0.5], [x, y - hh]]); }
        strokes(k, posts, mix(TIMBER, '#2a2226', 0.3), 1.4);
      }
      // fallen chalk boulders, a pulled-up rowing boat, the wrack line
      for (const [x, y, w, hh] of [[14, 300, 16, 8], [40, 296, 10, 6], [70, 302, 14, 7], [104, 296, 9, 5]]) h.rock(k, x, y, w, hh, '#e6e2d6');
      k.cut([[30, 324, 1], [34, 315], [58, 313], [76, 317, 1], [72, 324, 1]], '#3f7a8a', { jit: 0.3, so: 0.2 });
      k.line([[33, 317], [74, 316]], '#f4efe2', 1); k.line([[40, 315], [64, 322]], '#a8906a', 1.2);
      const wr = []; for (let x = -8; x < W + 8; x += 2 + k.rnd() * 3) { if (Math.sin(x / 13) > 0.6) continue; const y = SHORE + 20 + Math.sin(x / 47) * 3 + k.J(1.6), a = k.J(0.8), l = 2 + k.rnd() * 3; wr.push([[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]]); }
      strokes(k, wr, '#6a6448', 1, 0.6);
      at(k, 'beach');
      // between the hut groups and down by the water: windbreaks, parasols, towels, a few people
      part(k, 'beachLife', () => {
        windbreak(k, 160, 175, 312, '#3f6aa8', '#f4efe2'); windbreak(k, 226, 240, 309, '#7cbf9a', '#f4efe2');
        k.poly([[316, 308], [329, 307.4], [330, 310.6], [317, 311.2]], '#e99ab0', { sh: false, jit: 0.1 });
        if (k.tod === 'night') return;
        parasol(k, 170, 309, '#e2574a', '#f4efe2'); parasol(k, 334, 306, '#f2c14e', '#3f6aa8');
        person(k, 166, 309, '#3f6aa8', true, 0.85); person(k, 233, 305, '#e2574a', false, 0.8); person(k, 237, 305.4, '#f2c14e', false, 0.6);
        person(k, 330, 306, '#7cbf9a', true, 0.85); person(k, 262, 299, '#f4efe2', false, 0.75); person(k, 214, 293, '#c8553d', false, 0.7); person(k, 290, 292, '#3f6aa8', false, 0.65);
      });
      // the promenade and the row of huts, some open with deckchairs out front
      k.poly([[-10, HUT_BASE + 1], [W + 10, HUT_BASE + 1], [W + 10, HUT_BASE + 8], [-10, HUT_BASE + 9]], PROM, { jit: 0.3, so: 0.14 });
      for (const [x, w, col] of HUTS) hut(k, x, w, col, false);
      part(k, 'open', () => {
        for (const i of [0, 2, 3, 6]) { const [x, w, col] = HUTS[i]; hut(k, x, w, col, true); }
        deckchair(k, 160, HUT_BASE + 6, '#e2574a', '#f4efe2'); deckchair(k, 224, HUT_BASE + 6, '#3f6aa8', '#f4efe2'); deckchair(k, 233, HUT_BASE + 7, '#f2c14e', '#e2574a');
        k.poly([[316, HUT_BASE + 7], [316, HUT_BASE - 6], [332, HUT_BASE - 5], [332, HUT_BASE + 7]], k.pat('stripes', '#e2574a', '#f4efe2', 4), { sh: true, jit: 0.2 });
      });
      for (const [x, y] of [[64, HUT_BASE], [72, HUT_BASE + 1], [68, HUT_BASE - 5]]) { k.blob(x, y - 2.4, 4, 3, '#6e5a46', { n: 8, so: 0.16 }); strokes(k, [[[x - 3, y - 2.4], [x + 3, y - 2.4]], [[x, y - 5.2], [x, y]]], '#c8b890', 0.5, 0.8); }
      at(k, 'huts');
      k.raw('</g>');
      // the grassy bank up to the porch: thrift and gorse, a sandy path
      k.torn((x) => BANK_Y + Math.sin(x / 60) * 2, BANK, { jag: 1.2 });
      for (const [x, y, rx] of [[80, 340, 90], [300, 372, 100], [180, 450, 120], [40, 510, 70]]) k.blob(x, y, rx, rx * 0.12, BANK_D, { lump: 0.25, n: 10, sh: false, o: 0.6 });
      k.cut([[186, BANK_Y - 1, 1], [210, BANK_Y - 1, 1], [226, 400], [256, 570, 1], [148, 570, 1], [174, 400]], '#e0d2ae', { sh: false, jit: 0.8, o: 0.85 });
      const wb = (x) => BANK_Y + 8 + Math.sin(x / 37) * 0.8;
      k.cut([[-10, BANK_Y - 3, 1], [W + 10, BANK_Y - 3, 1], ...along(W + 10, -10, 20, wb).map(([x, y]) => [x, y, 1])], WALLC, { smooth: false, jit: 0.3, so: 0.16 });
      k.line([[-10, BANK_Y - 2.4], [W + 10, BANK_Y - 2.4]], WALL_T, 1.6);
      { const J = []; let x = -4; for (let r = 0; x < W + 8; r++) { x += 11 + k.rnd() * 13; if (x > 180 && x < 216) continue; J.push([[x, BANK_Y - 1 + (r % 2) * 4.6], [x, BANK_Y + 3 + (r % 2) * 4.2]]); } strokes(k, J, WALL_D, 0.6, 0.55);
        k.line(along(-10, W + 10, 30, (x) => BANK_Y + 3), WALL_D, 0.5, { o: 0.4 }); }
      // the steps down from the promenade where the path begins
      for (let i = 0; i < 4; i++) { const y = BANK_Y - 2 + i * 2.6, hw = 11 + i * 1.2; k.rect(198 - hw, y, hw * 2, 2.8, i % 2 ? WALL_T : PROM, { sh: false, jit: 0.1 }); k.line([[198 - hw, y + 2.7], [198 + hw, y + 2.7]], WALL_D, 0.6, { o: 0.6 }); }
      part(k, 'marram', () => strokes(k, along(-6, W + 6, 9, wb).filter(([x]) => x < 180 || x > 218).flatMap(([x, y]) => { const xx = x + k.J(3); return [-24, -8, 10, 26].map((a) => { const r = a * Math.PI / 180, l = 7 + k.rnd() * 4; return [[xx, y + 2], [xx + Math.sin(r) * l * 0.5, y + 2 - l * 0.6], [xx + Math.sin(r) * l, y + 2 - l * Math.cos(r) * 0.9]]; }); }), '#a8ae70', 1, 0.85));
      strokes(k, Array.from({ length: 64 }, () => { const x = k.rnd() * W, y = BANK_Y + 4 + k.rnd() * 246, s = 0.8 + (y - BANK_Y) / 170; return [[x, y], [x + k.J(2) * s, y - (5 + k.rnd() * 6) * s]]; }), BTUFT, 1.1, 0.75);
      tufts(k, 44, -6, W + 6, BANK_Y + 4, 560, 1.4, BTUFT, 0.7);
      part(k, 'campion', () => dots(k, scatter(k, 44, 0, W, BANK_Y + 6, 560), '#fbf8ee', 2.4, 0.9));
      part(k, 'bankGorseNear', () => { for (const [x, y, r] of GORSES.slice(4)) gorse(k, x, y, r, 0.6); });
      part(k, 'bankThrift', () => { THRIFT.slice(4).forEach(([x, y], i) => thrift(k, x, y, 1.4, i % 4 === 0)); });
      at(k, 'bank');
      nightRamp(k, R.hz);
    },
    seasons: {
      winter: {
        map: {
          [SEA]: '#6f8c88', [SEA_F]: '#8ea4a2', [SEA_D]: '#566e6c', [SEA_L]: '#c4d0cc', [TURF]: '#8f9c84', [TURF_D]: '#84907a', [DOWN]: '#b4bca6', [DOWN_D]: '#a2aa94',
          [BANK]: '#a8b29a', [BANK_D]: '#98a28a', [BTUFT]: '#8a947c', [CHALK_F]: '#d8dcd8', [CHALK_FT]: '#c4cac0',
          [CHALK]: '#f6f4ee', [CHALK_S]: '#bfc3c4', [CHALK_D]: '#9aa0a2', [FLINTB]: '#7e8486',
        },
        hide: ['open', 'swell', 'bunting', 'cliffThrift', 'bankThrift', 'campion', 'beachLife', 'summerBoats'],
        at: {
          // the roughest sea of the year under a north-easterly: dark swell lines, whitecaps as thin broken strokes
          sea(k) {
            for (const [y, a] of [[SH + 12, 1], [SH + 24, 1.4], [SH + 38, 1.8], [SH + 54, 2.2], [SH + 72, 2.6]]) k.line(along(-10, W + 10, 26, (x) => y + Math.sin(x / 28 + y) * a), '#3e5654', 0.8 + a * 0.5, { smooth: true, o: 0.45 });
            const caps = (n, t0, t1, w, o) => strokes(k, Array.from({ length: n }, () => {
              const t = t0 + k.rnd() * (t1 - t0), y = SH + 4 + t * (SHORE - SH - 12), l = 3 + t * 11 * (0.6 + k.rnd() * 0.7), x = k.rnd() * (W + 20) - 10;
              return [[x, y + 0.3], [x + l * 0.35, y - 0.4 - t * 0.6], [x + l * 0.6, y - 0.2], [x + l, y + 0.4]];
            }), '#f2f5f3', w, o);
            caps(26, 0, 0.45, 0.7, 0.8); caps(22, 0.45, 1, 1.2, 0.9);
          },
          // the waves dumping on the shingle: a heavy line of foam at the water's edge, spray off it
          surf(k) {
            strokes(k, [[[248, SHORE - 2], [276, SHORE - 3.4], [306, SHORE - 2.4], [338, SHORE - 3]]], '#f4f6f4', 3, 0.9);
            strokes(k, [[[252, SHORE - 8], [272, SHORE - 9]], [[284, SHORE - 7.6], [304, SHORE - 8.4]], [[314, SHORE - 9], [334, SHORE - 8.2]]], '#f4f6f4', 1.4, 0.85);
            dots(k, Array.from({ length: 16 }, () => [250 + k.rnd() * 86, SHORE - 5 - k.rnd() * 7]), '#f4f6f4', 1.1, 0.7);
          },
          // hoar frost on the turf, the shingle and the bank
          cliff(k) { snowOn(k, along(-10, 128, 8, (x) => cliffTop(x) - 0.6), 1.2, { under: 1.6, o: 0.7 }); },
          bank(k) { dots(k, scatter(k, 120, -6, W + 6, BANK_Y, 560), snowCol(k), 1.8, 0.7); },
          beach(k) { dots(k, scatter(k, 50, -6, W + 6, SHORE + 12, HUT_BASE), snowCol(k), 1.4, 0.6); },
          // gorse keeps a few flowers all winter
          bankGorseNear(k) { for (const [x, y, r] of GORSES.slice(4)) dots(k, [[x - r * 0.4, y - r * 0.3], [x + r * 0.3, y - r * 0.2]], '#f2c832', 1.8); },
        },
      },
      spring: {
        map: { [TURF]: '#94c868', [TURF_D]: '#80b456', [DOWN]: '#a6d07c', [DOWN_D]: '#90be68', [BANK]: '#a2cc74', [BANK_D]: '#8cbc62', [BTUFT]: '#6f9a4e', [SEA]: '#6aa4b4', [SEA_F]: '#8cbcc8' },
        hide: ['open', 'bunting', 'cliffThrift', 'bankThrift', 'cliffGorse', 'bankGorseNear', 'bankGorse', 'campion', 'beachLife', 'summerBoats'],
        at: {
          // May: the cliff top pink with thrift, the gorse a blaze of yellow
          cliff(k) {
            for (const [x, y, r] of GORSES.slice(0, 4)) gorse(k, x, y, r, 2.4);
            for (let i = 0; i < 24; i++) { const x = -6 + k.rnd() * 130; thrift(k, x, cliffTop(x) + 1.6 + k.rnd() * 2, 0.7, true); }
          },
          bankGorse(k) { gorse(k, 386, 226, 6, 2.4); },
          bank(k) {
            for (const [x, y, r] of GORSES.slice(4)) gorse(k, x, y, r, 2.2);
            for (const [x, y] of THRIFT.slice(4)) thrift(k, x, y, 1.6, true);
            for (const [x, y] of scatter(k, 22, 0, W, BANK_Y + 6, 560)) thrift(k, x, y, 1.2 + (y - BANK_Y) / 200, true);
          },
          // one hut opened up for the first warm weekend
          huts(k) { const [x, w, col] = HUTS[3]; hut(k, x, w, col, true); },
        },
      },
      summer: {
        at: {
          // high summer: a little sailing dinghy out on a blue sea
          sea(k) { if (k.tod === 'night') return; const x = 224, y = SH + 30; k.line([[x, y], [x, y - 13]], '#6e6050', 0.7); k.cut([[x + 0.6, y - 1, 1], [x + 0.6, y - 13, 1], [x + 8, y - 1, 1]], '#fbf8ee', { smooth: false, jit: 0.2, so: 0.1 }); k.cut([[x - 4, y - 1, 1], [x - 0.4, y - 9, 1], [x - 0.4, y - 1, 1]], '#e2574a', { smooth: false, jit: 0.1, sh: false }); k.line([[x - 5, y + 0.6], [x + 8, y + 0.6]], '#f4f0e6', 1.6); },
        },
      },
      fall: {
        map: { [TURF]: '#a8a05a', [TURF_D]: '#98904e', [DOWN]: '#b0aa66', [DOWN_D]: '#9c8e52', [BANK]: '#a6a464', [BANK_D]: '#968e52', [BTUFT]: '#8a8040', [SEA]: '#5f8aa0', [SEA_F]: '#86a8b8', [SEA_D]: '#4e7890' },
        hide: ['open', 'bunting', 'cliffThrift', 'bankThrift', 'swell', 'campion', 'beachLife', 'summerBoats'],
        at: {
          // a long, orderly autumn swell rolling in: lines of waves, small rollers breaking just off the shingle
          sea(k) {
            for (const [y, a] of [[SH + 12, 0.7], [SH + 24, 0.9], [SH + 40, 1.2], [SH + 58, 1.5], [SH + 76, 1.8]]) {
              k.line(along(-10, W + 10, 30, (x) => y + Math.sin(x / 40 + y) * a), '#d6e4e8', 0.6 + a * 0.4, { smooth: true, o: 0.65, dash: `${40 + a * 20} ${8 + a * 3} ${16 + a * 6} ${12}` });
              k.line(along(-10, W + 10, 30, (x) => y + 2 + a + Math.sin(x / 40 + y) * a), '#3e6276', 0.6 + a * 0.4, { smooth: true, o: 0.3 });
            }
          },
          surf(k) {
            for (const [x, w] of [[250, 40], [296, 42]]) {
              const y = SHORE - 7;
              k.line([[x, y + 1.6], [x + w * 0.4, y - 0.4], [x + w * 0.7, y - 0.8], [x + w, y + 1.6]], '#3e6276', 1.6, { smooth: true, o: 0.4 });
              k.line([[x, y], [x + w * 0.4, y - 2.2], [x + w * 0.66, y - 2.6], [x + w * 0.8, y - 1.6]], '#f6f8f6', 1.3, { smooth: true, o: 0.95 });
            }
            strokes(k, [[[250, SHORE - 1.6], [292, SHORE - 2.6], [338, SHORE - 1.6]]], '#f6f8f6', 1.8, 0.85);
          },
          // the bracken gone russet on the cliff top and the bank
          bank(k) { brackenDrift(k, [[28, 336], [122, 333], [302, 338], [60, 424], [334, 432], [30, 524], [128, 504], [366, 538]].map(([x, y]) => [x, y, 0.9 + (y - BANK_Y) / 300]), ['#a8703e', '#b47c46', '#98643a']); },
        },
      },
    },
    fx: { winter: null, spring: null, summer: null, fall: null },
  };

  return { hedgerow_village: village, hedgerow_seaside: seaside };
}
