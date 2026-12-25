// Porch views for pacific_coast: a coast redwood grove in the fog, and a Cascade volcano over a still mountain lake.
export default function views(h) {
  const { W, mix, fir, rock, leafCut, part, at, snowCol, along, snowOn, bareTree, flowerSpike, daisy, litter, windowGlow } = h;

  // ───────────── redwood grove ─────────────
  const BARK = '#8e4f3a', BARK_D = '#6e3a2b', FOG = '#dfe7de';
  const BIGLEAF = '#93b25c', BIGLEAF_L = '#a8c46c', VINE = '#7fa95a', VINE_L = '#94bb68', RHODO = '#3f5f45';
  // a redwood trunk running up out of the frame: a slight taper, a flared foot, fluted bark lit on the left
  function trunk(k, x, base, w, col, { fog = 0, flare = 0.6, lean = 0, scar = false, flutes = 5, moss = false, top = -12 } = {}) {
    const c = mix(col, FOG, fog), L = [], Rr = [], ht = base - top, fl = Math.min(34, ht * 0.18);
    // a few heights are enough: straight up the bole, closer together where the foot flares
    const ys = [top, top + ht * 0.4, base - fl * 1.6, base - fl, base - fl * 0.55, base - fl * 0.2, base], n = ys.length - 1;
    const hw = (y) => { let v = w / 2 * (0.86 + 0.14 * (y - top) / ht); const d = y - (base - fl); if (d > 0) v *= 1 + flare * (d / fl) ** 2; return v; };
    const cx = (y) => x + lean * (base - y) / ht;
    for (const y of ys) { L.push([cx(y) - hw(y) + k.J(0.6), y]); Rr.unshift([cx(y) + hw(y) + k.J(0.6), y]); }
    const foot = []; for (let i = 1; i < 6; i++) { const t = i / 6; foot.push([cx(base) - hw(base) + 2 * hw(base) * t, base + (i % 2 ? 2.4 : -1.2) * (w / 40)]); }
    k.cut([...L, ...foot, ...Rr], c, { smooth: false, jit: 0.4, so: 0.16 - fog * 0.12 });
    const strip = (a, b, colr, o) => { const P = []; for (const y of ys) P.push([cx(y) - hw(y) + 2 * hw(y) * a, y]); for (let i = n; i >= 0; i--) P.push([cx(ys[i]) - hw(ys[i]) + 2 * hw(ys[i]) * b, ys[i]]); k.poly(P, colr, { sh: false, jit: 0.3, o }); };
    if (fog < 0.7) { strip(0.06, 0.3, mix(c, '#f3d9c2', 0.2), 0.9); strip(0.7, 0.98, mix(c, '#2a1a18', 0.22), 0.8); }
    for (let f = 0; f < flutes; f++) {
      const a = (f + 0.5 + k.J(0.2)) / flutes, P = [];
      for (let i = 0; i <= 5; i++) { const y = top + ht * i / 5 * 0.97; P.push([cx(y) - hw(y) + 2 * hw(y) * a + Math.sin(i * 1.3 + f) * w * 0.012, y]); }
      k.line(P, mix(c, '#2a1a18', 0.3), Math.max(0.6, w / 50), { smooth: true, o: 0.5 });
    }
    if (moss) for (const [a, dy, r] of [[0.1, -8, 7], [0.85, -4, 6], [0.3, -2, 5]]) k.blob(cx(base) - hw(base) + 2 * hw(base) * a, base + dy, r * w / 60 + 2, r * 0.6, '#6f8a46', { sh: false, n: 7, o: 0.85 });
    if (scar) {
      const sx = cx(base) + w * 0.06, sw = w * 0.22, sh = w * 0.62;
      k.cut([[sx - sw, base, 1], [sx - sw * 0.8, base - sh * 0.6], [sx - sw * 0.2, base - sh], [sx + sw * 0.3, base - sh * 0.85], [sx + sw * 0.9, base - sh * 0.4], [sx + sw, base, 1]], '#2a1c1e', { so: 0.1, jit: 0.5 });
      k.line([[sx - sw * 0.9, base - sh * 0.4], [sx - sw * 0.2, base - sh * 0.95], [sx + sw * 0.5, base - sh * 0.7]], '#4a2e28', 1.4, { smooth: true, o: 0.8 });
    }
  }
  // a drifting bank of fog: a torn top edge that fades away below (never a hard bottom edge)
  const FB = new WeakMap();
  const fogBand = (k, y, amp, o, depth, ph = 0) => {
    const n = (FB.get(k) || 0) + 1; FB.set(k, n);
    const id = `${k.uid}fb${n}`, c = k.T(FOG);
    k.def(`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity="${(o * 0.7).toFixed(2)}"/><stop offset=".3" stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>`);
    k.torn((x) => y + Math.sin(x / 70 + ph) * amp + Math.sin(x / 23 + ph) * 2, `url(#${id})`, { raw: true, rim: false, sh: false, jag: 2, bottom: y + depth });
  };
  // a sword fern: a fountain of long, narrow, arching fronds with toothed edges (cheaper than the kit's frond)
  const swordFrond = (k, x, y, len, ang, col) => {
    const r = ang * Math.PI / 180, ca = Math.cos(r), sa = Math.sin(r), L = [], Rr = [], n = 7;
    const P = (t) => [x + ca * len * t, y + sa * len * t + len * 0.32 * t * t];
    for (let i = 0; i <= n; i++) {
      const t = i / n, [px, py] = P(t), w = len * 0.11 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95)), nx = -sa, ny = ca;
      L.push([px + nx * w, py + ny * w]); Rr.unshift([px - nx * w, py - ny * w]);
      if (i < n) { const [qx, qy] = P(t + 0.5 / n); L.push([qx + nx * w * 0.45, qy + ny * w * 0.45]); Rr.unshift([qx - nx * w * 0.45, qy - ny * w * 0.45]); }
    }
    k.poly([[x, y], ...L.slice(1), ...Rr.slice(0, -1)], col, { jit: 0.3, so: 0.12 });
    k.line([[x, y], P(0.5), P(1)], mix(col, '#1f1820', 0.3), 0.8, { o: 0.6 });
  };
  const swordFern = (k, x, y, s, col = '#3f6a3e') => { for (const a of [-150, -128, -106, -76, -54, -32]) swordFrond(k, x, y, (40 + (a % 3) * 3) * s, a, a === -112 || a === -46 ? mix(col, '#8fb06a', 0.25) : col); };
  const sorrel = (k, x, y, s, col) => { for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2.1; k.dot(x + Math.cos(a) * 2 * s, y + Math.sin(a) * 1.3 * s, 1.9 * s, col); } };
  const RW = {
    // fixed spots, so seasonal layers can find things
    log: [[176, 312], [334, 294]], creek: [[234, 262, 2], [214, 265, 3.4], [196, 270, 5], [208, 277, 7], [176, 284, 9], [120, 291, 12], [70, 303, 15], [20, 317, 18], [-14, 329, 20]],
    rhodo: [[312, 284], [336, 282]], vine: [262, 280], maple: [74, 202],
  };
  // the creek: narrow in the distance, widening as it winds down to the front left
  const creekPath = (k, f, col, o) => {
    const P = RW.creek, top = P.map(([x, y, w]) => [x, y - w * f * 0.45, 0]), bot = P.map(([x, y, w]) => [x + w * f * 0.4, y + w * f * 0.55, 0]).reverse();
    k.cut([...top, ...bot], col, { sh: false, jit: 0.4, o });
  };
  const redwoods = {
    R: { hz: 248, sky: ['#a9bfba', '#bdcec7', '#d0ddd4', '#e2eadf'], skyMix: ['#c4d0c8', 0.2], clouds: 0, sunX: 236, sunY: 66, dawnX: 230, duskX: 230 },
    scene(k, R) {
      const hz = R.hz;
      // far trunks, ghostly in the fog
      for (const [x, w] of [[22, 12], [58, 16], [104, 11], [196, 14], [262, 12], [286, 18], [318, 13], [352, 15], [380, 12]]) trunk(k, x, hz + 4, w, BARK, { fog: 0.8, flutes: 0, flare: 0.3 });
      fogBand(k, hz - 104, 6, 0.42, 140, 1);
      at(k, 'farFog');
      // the far forest floor
      k.torn((x) => hz + Math.sin(x / 60) * 2, mix('#8a7a5e', FOG, 0.5), { jag: 1, so: 0.05 });
      // middle trunks; the one behind the feeder stays soft
      trunk(k, 300, hz + 16, 22, BARK, { fog: 0.64, flutes: 2, flare: 0.4 });
      trunk(k, 232, hz + 20, 32, BARK, { fog: 0.48, flutes: 3 });
      trunk(k, 76, hz + 22, 28, BARK, { fog: 0.46, flutes: 3, lean: -2 });
      // a bigleaf maple reaching for the light between the trunks (it turns in the fall)
      part(k, 'maple', () => {
        const [mx, my] = RW.maple;
        k.line([[mx + 6, hz + 26], [mx + 2, my + 30], [mx - 6, my + 4]], '#6e5a48', 3.4, { smooth: true, sh: true });
        k.line([[mx + 2, my + 30], [mx + 22, my + 6]], '#6e5a48', 2.2, { smooth: true });
        k.line([[mx - 2, my + 16], [mx - 26, my + 2]], '#6e5a48', 1.8, { smooth: true });
        for (const [dx, dy, r, c] of [[-28, 4, 13, 0], [22, 2, 14, 1], [-6, -8, 16, 0], [-32, -10, 10, 1], [28, -12, 11, 0], [6, 8, 12, 1], [-16, 12, 10, 1]]) k.blob(mx + dx, my + dy, r, r * 0.7, c ? BIGLEAF : BIGLEAF_L, { lump: 0.2, n: 10, so: 0.12 });
        for (let i = 0; i < 8; i++) leafCut(k, mx - 38 + k.rnd() * 76, my - 18 + k.rnd() * 32, 6.4, k.rnd() * 360, i % 2 ? BIGLEAF_L : BIGLEAF, null, 0.7, { sh: false });
      });
      fogBand(k, hz - 44, 4, 0.36, 70, 3);
      // light coming down through the canopy
      part(k, 'shafts', () => {
        const o = k.tod === 'night' ? 0.07 : 0.2, col = k.tod === 'night' ? '#c8d4f0' : '#fff6dc';
        for (const [x0, w0, x1, w1] of [[206, 12, 168, 30], [234, 9, 212, 24], [256, 6, 252, 16]]) k.raw(`<path d="M${x0} 30L${x0 + w0} 30L${x1 + w1} ${hz + 40}L${x1} ${hz + 40}Z" fill="${col}" opacity="${o}"/>`);
      });
      // a vine maple, low and spreading
      part(k, 'vine', () => {
        const [vx, vy] = RW.vine;
        for (const a of [-120, -96, -70, -50]) { const r = a * Math.PI / 180; k.line([[vx, vy], [vx + Math.cos(r) * 26, vy + Math.sin(r) * 22]], '#6e5a48', 1.4); }
        for (const [dx, dy, r] of [[-14, -18, 9], [6, -22, 10], [18, -12, 8], [-4, -10, 8]]) k.blob(vx + dx, vy + dy, r, r * 0.6, dx > 0 ? VINE : VINE_L, { lump: 0.2, n: 9, so: 0.1 });
      });
      // the giants: one on the left with an old fire scar, one at the right edge, one cut off at the far left
      for (const [x, y, rx] of [[150, hz + 50, 62], [380, hz + 56, 44], [6, hz + 68, 40]]) k.blob(x, y, rx, 6, '#3a2a22', { sh: false, n: 10, o: 0.22 });
      trunk(k, 4, hz + 66, 50, BARK_D, { flutes: 4, moss: true });
      trunk(k, 150, hz + 48, 72, BARK, { flutes: 8, scar: true, moss: true, lean: 3 });
      trunk(k, 378, hz + 54, 58, BARK, { flutes: 6, moss: true });
      at(k, 'trunks');
      // the forest floor: red-brown redwood duff, patched with redwood sorrel
      k.torn((x) => hz + 30 + Math.sin(x / 80 + 1) * 4, '#9a7458', { jag: 1.2 });
      for (const [x, y, rx] of [[60, hz + 50, 50], [210, hz + 46, 40], [330, hz + 54, 56], [130, hz + 64, 44], [270, hz + 72, 40]]) k.blob(x, y, rx, 7, '#6f9a4e', { n: 11, lump: 0.25, so: 0.06 });
      // the creek winding up from the front left, low in summer, stones showing
      part(k, 'creek', () => {
        creekPath(k, 1, '#7f9e9a', 0.95);
        creekPath(k, 0.45, '#b4ccc6', 0.7);
        for (const [x, y, w] of [[188, 280, 8], [134, 292, 10], [92, 304, 12], [48, 314, 10], [104, 296, 7]]) rock(k, x, y, w, w * 0.5, '#8a8f84');
      });
      at(k, 'creek');
      // Pacific rhododendron under the big trees
      part(k, 'rhodo', () => {
        for (const [x, y] of RW.rhodo) for (let i = 0; i < 6; i++) leafCut(k, x, y, 12 + k.rnd() * 3, -165 + i * 30 + k.J(6), i % 2 ? RHODO : mix(RHODO, '#7f9a6a', 0.3), null, 0.34, { so: 0.12 });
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
      part(k, 'sorrel', () => { for (let i = 0; i < 24; i++) sorrel(k, k.rnd() * W, hz + 44 + k.rnd() * 50, 0.9 + k.rnd() * 0.5, i % 3 ? '#86b25e' : '#9cc46a'); });
      at(k, 'floor');
      k.torn((x) => hz + 92 + Math.sin(x / 90 + 2) * 4, '#6a8a48', { jag: 1.4 });
      for (let i = 0; i < 12; i++) sorrel(k, 10 + i * 33 + k.J(8), hz + 98 + k.rnd() * 20, 1.4, '#7fac58');
      // fog over the tops of the trunks, so the canopy stays soft under the porch roof
      fogBand(k, 128, 8, 0.24, 80, 5);
      at(k, 'fog');
      const g = `${k.uid}rwfog`;
      k.def(`<linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${k.T(FOG)}" stop-opacity=".7"/><stop offset=".5" stop-color="${k.T(FOG)}" stop-opacity=".3"/><stop offset="1" stop-color="${k.T(FOG)}" stop-opacity="0"/></linearGradient>`);
      k.raw(`<rect x="-8" y="0" width="${W + 16}" height="200" fill="url(#${g})"/>`);
    },
    seasons: {
      // winter rain: dark wet bark, deep fog, the creek running full, mushrooms on the log, the maples bare
      winter: {
        map: { [BARK]: '#5e3428', [BARK_D]: '#4a2820', '#9a7458': '#6e5040', '#7a5544': '#5a3c30', '#6f8a46': '#5f8a3e', '#86a256': '#74a04a' },
        hide: ['shafts', 'maple', 'vine'],
        at: {
          farFog(k, hz) { fogBand(k, hz - 120, 6, 0.4, 150, 2); },
          maple(k, hz) { bareTree(k, RW.maple[0], hz + 24, 74, 3.4, '#5e5448'); for (const [x, y] of [[70, 222], [84, 206]]) k.blob(x, y, 4, 2.4, '#6f8a46', { sh: false, n: 6 }); },
          vine(k) { const [vx, vy] = RW.vine; for (const a of [-120, -96, -70, -50]) { const r = a * Math.PI / 180; k.line([[vx, vy], [vx + Math.cos(r) * 26, vy + Math.sin(r) * 22]], '#5e5448', 1.3); k.line([[vx + Math.cos(r) * 16, vy + Math.sin(r) * 14], [vx + Math.cos(r + 0.4) * 24, vy + Math.sin(r + 0.4) * 22]], '#5e5448', 0.9); } },
          creek(k) {
            creekPath(k, 1.5, '#6f8c8a', 0.95);
            for (const [x, y, w] of [[176, 284, 6], [130, 292, 8], [84, 304, 10], [40, 316, 12]]) k.line([[x - w, y], [x - w * 0.2, y - 1.6], [x + w, y]], '#eef2ee', 1.2, { smooth: true, o: 0.85 });
          },
          log(k) {
            const [[x1, y1], [x2, y2]] = RW.log;
            for (const [t, s] of [[0.15, 1], [0.22, 0.7], [0.48, 0.9], [0.62, 1.2], [0.68, 0.8]]) { const x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t - 7; k.line([[x, y + 4], [x, y - 2 * s]], '#efe4cc', 1.6 * s); k.blob(x, y - 3 * s, 4.4 * s, 2.4 * s, t > 0.5 ? '#c8702e' : '#e8a040', { n: 8, so: 0.18 }); }
            for (let i = 0; i < 4; i++) k.blob(x1 + 30 + i * 22, y1 - 2 - i * 3, 3, 1.6, '#e8dcc0', { n: 6, sh: false });
          },
          fog(k, hz) { fogBand(k, 120, 10, 0.3, 90, 1); fogBand(k, hz - 10, 6, 0.32, 40, 4); },
        },
      },
      // spring: the rhododendrons in pink bloom, western trillium white on the floor, the maples in fresh leaf
      spring: {
        map: { [BIGLEAF]: '#a8cc62', [BIGLEAF_L]: '#bcd878', [VINE]: '#94c460', [VINE_L]: '#aad470', '#9a7458': '#8a6a50' },
        hide: ['shafts'],
        at: {
          maple(k) { const [mx, my] = RW.maple; for (let i = 0; i < 12; i++) { const x = mx - 26 + k.rnd() * 52, y = my - 10 + k.rnd() * 18; k.line([[x, y], [x + 0.4, y + 5]], '#dade7a', 1.8); } },
          rhodo(k) {
            for (const [x, y] of [[310, 274], [328, 278], [346, 286], [322, 292], [300, 288]]) { k.blob(x, y, 6.4, 5.2, '#d86aa0', { n: 9, lump: 0.2, so: 0.14 }); for (let i = 0; i < 5; i++) { const a = i * 1.26 + k.rnd(); k.dot(x + Math.cos(a) * 3.4, y + Math.sin(a) * 2.6, 2.2, '#eea4c8'); } k.dot(x, y, 1.4, '#f8d8e8'); }
          },
          floor(k, hz) {
            for (const [x, y] of [[24, hz + 56], [70, hz + 82], [128, hz + 72], [222, hz + 76], [286, hz + 70], [370, hz + 64], [176, hz + 88], [330, hz + 92]]) {
              k.blob(x, y + 3, 7, 2.6, '#5f8a44', { n: 7, sh: false });
              for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2.094; k.dot(x + Math.cos(a) * 2.4, y - 2 + Math.sin(a) * 2, 2.4, '#fbf8f0'); }
              k.dot(x, y - 2, 0.9, '#f2d36a');
            }
          },
        },
      },
      // summer: fog drifting in and lit in shafts; the duff dry and brown
      summer: {
        map: { '#9a7458': '#a57c5a' },
        at: {
          farFog(k, hz) { fogBand(k, hz - 60, 5, 0.22, 50, 4); },
          floor(k, hz) { for (let i = 0; i < 14; i++) litter(k, 8 + k.rnd() * 374, hz + 46 + k.rnd() * 46, '#b0784e', 0.8); },
        },
      },
      // fall: bigleaf maple gold and vine maple scarlet among the evergreens, leaves down on the floor
      fall: {
        map: { [BIGLEAF]: '#e0b43a', [BIGLEAF_L]: '#ecc858', [VINE]: '#d0502e', [VINE_L]: '#e2763a', '#9a7458': '#9a6a4c' },
        at: {
          floor(k, hz) { const cols = ['#e0b43a', '#ecc858', '#d0502e', '#c88a30']; for (let i = 0; i < 26; i++) litter(k, 6 + k.rnd() * 378, hz + 44 + k.rnd() * 52, cols[i % 4], 1); },
          log(k) { const [[x1, y1], [x2, y2]] = RW.log; for (let i = 0; i < 6; i++) { const t = k.rnd(); litter(k, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t - 9, i % 2 ? '#e0b43a' : '#d0502e', 0.9); } },
        },
      },
    },
    fx: { summer: null },
  };

  // ───────────── mountain lake ─────────────
  const MH = 222, PX = 206, PY = 116;
  const ROCK = '#8590a6', ROCK_D = '#6a7590';
  const MEADOW = '#8fb46a', MEADOW_D = '#78a05a', MEADOW_N = '#6c9450', LARCH = '#a6c46e', LARCH_D = '#94b45e', FIR = '#3a5a50', FIR_L = '#47685c';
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
  const snowCap = (k, line, col, fingers = 1, shade = true) => {
    const run = (x0, x1, c, o, ridge) => {
      const top = [], bot = [];
      for (let x = x0; x <= x1; x += 3) {
        const y = cone(x);
        let lv = line + Math.sin(x / 5) * 1.4;
        for (const [gx, gw, gl] of GLACIERS) lv += fingers * gl * Math.exp(-(((x - gx) / gw) ** 2)) * (line - PY) / 50;
        // the shaded west face ends along a ridge running down to the left from the summit
        if (ridge) lv = Math.min(lv, PY + 1 + (PX - x) * 1.9);
        if (y < lv - 1) { top.push([x, y - 0.3]); bot.unshift([x, lv]); }
      }
      if (top.length > 2) k.poly([...top, ...bot], c, { sh: false, jit: 0.3, o });
    };
    run(20, 392, col);
    if (shade) run(20, PX + 2, '#c9d3e4', 0.55, true);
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
      const refl = along(-8, W + 8, 4, (x) => hz + 3 + (hz - cone(x)) * 0.48);
      k.poly([[-8, hz + 3], ...refl, [W + 8, hz + 3]], mix(ROCK, '#6a9cba', 0.45), { sh: false, jit: 0.2, o: 0.55 });
      part(k, 'peakRefl', () => { const t = []; for (let x = 120; x <= 300; x += 4) { const y = cone(x); if (y < 166) t.push([x, hz + 3 + (hz - y) * 0.48]); } if (t.length > 2) k.poly([...t, ...t.map(([x]) => [x, hz + 3 + (hz - 166) * 0.48]).reverse()], mix('#f3f5f8', '#6a9cba', 0.4), { sh: false, jit: 0.2, o: 0.6 }); });
      k.poly([[-8, hz + 3], ...along(-8, W + 8, 8, (x) => hz + 9 + Math.sin(x / 11) * 1.4), [W + 8, hz + 3]], mix(FIR, '#6a9cba', 0.35), { sh: false, o: 0.7 });
      for (const [x, y, w] of [[30, hz + 26, 60], [150, hz + 34, 80], [250, hz + 44, 50], [90, hz + 50, 70], [300, hz + 30, 40]]) k.line([[x, y], [x + w, y]], '#dbe8f0', 0.9, { o: 0.55 });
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
      for (const [x, y] of [[180, hz + 116], [60, hz + 120], [320, hz + 118]]) rock(k, x, y, 20, 10, '#8a8a86');
    },
    seasons: {
      // deep winter: the mountain white to its foot, the lake frozen over, snow on every fir, smoke from the cabin
      winter: {
        sky: ['#c8d8e8', 0.42], stain: ['#c4d0e0', 0.1],
        map: { [MEADOW]: '#eef2f6', [MEADOW_D]: '#e4eaf2', [MEADOW_N]: '#dde4ee', '#56786a': '#6c8078', '#a9b8cc': '#c4cedc', [ROCK]: '#b8bccc' },
        hide: ['flowers', 'canoe', 'larches', 'peakSnow', 'peakRefl'],
        at: {
          peak(k) { snowCap(k, MH - 2, snowCol(k), 0); },
          shore(k, hz) {
            for (const [x, hh, w] of SHORE_FIRS) snowOn(k, [[x - w * 0.6, hz - hh * 0.3], [x, hz - hh + 1], [x + w * 0.6, hz - hh * 0.3]], 1.4, { so: 0.04 });
            for (const [x, hh] of LARCHES) { k.line([[x, hz + 2], [x, hz + 2 - hh]], '#8a7a6a', 1.4); for (let i = 1; i < 5; i++) { const y = hz + 2 - hh * i / 5; k.line([[x - 4 + i * 0.6, y + 2], [x, y], [x + 4 - i * 0.6, y + 2]], '#8a7a6a', 0.7); } }
          },
          lake(k, hz) {
            k.torn((x) => hz + 2.6, '#e2ebf2', { jag: 0.3, rimW: 0.8, so: 0.04, bottom: hz + 66 });
            for (const [x, y, w] of [[40, hz + 20, 70], [180, hz + 30, 90], [270, hz + 42, 60], [110, hz + 48, 50]]) k.line([[x, y], [x + w * 0.4, y + 1.2], [x + w, y - 0.6]], '#b8c8d8', 0.8, { o: 0.7 });
            for (const [x, y] of [[150, hz + 40], [330, hz + 26]]) { k.dot(x, y, 1.6, '#3b3f45'); }
          },
          dock(k, hz) { k.poly([[228, hz + 68], [248, hz + 68], [254, hz + 55], [241, hz + 55]], snowCol(k), { jit: 0.2, sh: false, o: 0.9 }); },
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
        map: { [MEADOW]: '#a8b878', [MEADOW_D]: '#96a868', [MEADOW_N]: '#869a5a', [LARCH]: '#c2dc84', [LARCH_D]: '#b0d074' },
        hide: ['flowers', 'peakSnow', 'peakRefl'],
        at: {
          peak(k) { snowCap(k, 188, '#f3f5f8', 0.8); },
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
        map: { [MEADOW]: '#b8683e', [MEADOW_D]: '#a85a3c', [MEADOW_N]: '#7e6a44', [LARCH]: '#e8b836', [LARCH_D]: '#d8a02a' },
        hide: ['flowers', 'peakSnow'],
        at: {
          peak(k) { snowCap(k, 156, '#f3f5f8', 0.8); snowCap(k, 136, '#fbfcfe', 0, false); },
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
