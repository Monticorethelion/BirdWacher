// Porchlight Birds — the wilderness on the porch screen (v14 expeditions). Owned by the porch part.
//
// On an expedition your things stay home (Monti: "i think the 'porch' should change for those but you don't get your
// items and it's a bit more of a Wilderness trip"), so the porch screen becomes the place itself, seen from a hide, a
// mossy log or a bush track, in the torn-paper language of js/art/expedition.js's postcard bands (the same palettes) but
// drawn at porch size (the 390x560 design box) and WITHOUT any birds: the birds found so far are laid over it by the
// porch screen (expeditionBirdSVG), so a first find can stay a silhouette until the field notes.
//
//   wildernessSVG(expeditionId, { timeOfDay = 'day', layer = 'back' | 'front' })
//       'back': the sky and the land behind the birds; 'front': the near frame (the hide's window, mud steps, a boardwalk, ferns) drawn in
//       front of them. Both fill the design box (viewBox 0 0 390 560, xMidYMax slice, like backdropSVG).
//   WILD_SPOTS[expeditionId][speciesId] = { x, y, w, flip? }
//       where each bird of the place stands: x the middle of its 100x100 art box, y the box's bottom (its feet and its
//       own little prop), w the box width, all as fractions of the design box. Each spot sits on a matching piece of the
//       scene (the elm's limb, the river, the drift ice, the farm's trail, the pōhutukawa's branch...).
//   WILD_Q[expeditionId] = { x, y }: where the little "?" for the legend's sign goes before it is named; the sign itself is
//       wildSignSVG (drawn in the scene) where the place has one, else a small sign the porch screen draws by the "?".
//
// Unknown ids draw nothing (an empty svg), never throw. The same id and time always draw the same picture.

const W = 390, H = 560;
const f = n => String(Math.round(n * 10) / 10);
let UID = 0;

function rngFrom(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function hex2rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(x => x + x).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
/** lighter (a > 0) or darker (a < 0), towards paper white or ink brown */
function shade(h, a) {
  const rgb = hex2rgb(h), t = a < 0 ? [42, 31, 26] : [255, 252, 244], k = Math.abs(a);
  return '#' + rgb.map((v, i) => Math.round(v + (t[i] - v) * k).toString(16).padStart(2, '0')).join('');
}
// a smooth path through points; [x, y, 1] is a sharp (scissor-cut) corner
function pathD(pts, closed = true) {
  const n = pts.length, g = i => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
    const c1 = p1[2] ? p1 : [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = p2[2] ? p2 : [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + (closed ? 'Z' : '');
}
const dot = (x, y, r, col, op) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${col}"${op != null ? ` opacity="${op}"` : ''}/>`;

/** The paper kit: torn strips with a pale ripped rim and a soft shadow, cut shapes, pencil lines. */
function kit(seed, u) {
  const rnd = rngFrom(seed), o = [], defs = [];
  const Jr = a => (rnd() - 0.5) * 2 * a;
  const k = {
    rnd, Jr, defs, u,
    raw(x) { o.push(x); },
    /** paper filling everything below yFn(x), a pale ripped rim along its top edge */
    torn(yFn, fill, { rimC, so = 0.12, jag = 1.6, step = 6, rim = 2.2, bottom = H + 4, op, x0 = -8, x1 = W + 8 } = {}) {
      const top = [], rp = [];
      for (let x = x0; x <= x1; x += step) { const y = yFn(x) + Jr(jag); top.push([x + Jr(1), y]); rp.push([x + Jr(1.2), y - rim * (0.3 + rnd() * 0.9 + (rnd() < 0.1 ? 1 : 0))]); }
      const close = pts => 'M' + pts.map(p => `${f(p[0])} ${f(p[1])}`).join('L') + `L${x1} ${bottom}L${x0} ${bottom}Z`;
      const a = op != null ? ` opacity="${op}"` : '';
      if (so) o.push(`<path d="${close(rp)}" transform="translate(1.4 -2.8)" fill="#1f1820" opacity="${so}"/>`);
      if (rimC) o.push(`<path d="${close(rp)}" fill="${rimC}"${a}/>`);
      o.push(`<path d="${close(top)}" fill="${fill}"${a}/>`);
    },
    /** a cut shape with a soft shadow; [x, y, 1] corners stay sharp */
    cut(pts, fill, { sh = 0.15, j = 0.6, op, smooth = true, sx = 1.4, sy = 2 } = {}) {
      const q = pts.map(p => [p[0] + Jr(j), p[1] + Jr(j), p[2]]);
      const d = smooth ? pathD(q) : 'M' + q.map(p => `${f(p[0])} ${f(p[1])}`).join('L') + 'Z';
      if (sh) o.push(`<path d="${d}" transform="translate(${sx} ${sy})" fill="#1f1820" opacity="${sh}"/>`);
      o.push(`<path d="${d}" fill="${fill}"${op != null ? ` opacity="${op}"` : ''}/>`);
    },
    line(d, col, w, op, extra = '') { o.push(`<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${op != null ? ` opacity="${op}"` : ''}${extra}/>`); },
    out: () => ({ defs: defs.join(''), body: o.join('') }),
  };
  return k;
}

/** A sky: a gradient, the sun or the moon, stars at night, a few paper clouds by day. */
function sky(k, P, tod, { sun = [292, 96], clouds = [], bottom = 340 } = {}) {
  const { rnd, u } = k, night = tod === 'night';
  k.defs.push(`<linearGradient id="${u}sky" x1="0" y1="0" x2="0" y2="1">${P.sky.map((c, i) => `<stop offset="${i / (P.sky.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>` +
    `<radialGradient id="${u}glow"><stop offset="0" stop-color="${P.glow}" stop-opacity="${night ? 0.4 : 0.75}"/><stop offset="1" stop-color="${P.glow}" stop-opacity="0"/></radialGradient>`);
  k.raw(`<rect x="-4" y="-4" width="${W + 8}" height="${bottom + 4}" fill="url(#${u}sky)"/>`);
  const [sx, sy0] = sun, sy = tod === 'dawn' || tod === 'dusk' ? sy0 + 52 : sy0;
  if (night) {
    for (let i = 0; i < 70; i++) { const x = rnd() * W, y = 6 + rnd() * (bottom * 0.55), r = 0.5 + rnd() * 1; k.raw(dot(x, y, r, '#fdf6dc', f(0.45 + rnd() * 0.55))); }
    k.raw(`<circle cx="${sx}" cy="${sy}" r="58" fill="url(#${u}glow)"/>`);
    const moon = `M${sx + 2} ${sy - 17}A18 18 0 1 0 ${sx + 16} ${sy + 9}A14 14 0 1 1 ${sx + 2} ${sy - 17}Z`;
    k.raw(`<path d="${moon}" transform="translate(1.4 2)" fill="#0a0f26" opacity=".35"/><path d="${moon}" fill="#fbf1cf"/>`);
  } else {
    k.raw(`<circle cx="${sx}" cy="${sy}" r="${tod === 'day' ? 64 : 80}" fill="url(#${u}glow)"/>`);
    k.cut([[sx - 15, sy], [sx, sy - 15], [sx + 15, sy], [sx, sy + 15]], P.sun, { sh: 0, j: 0.4 });
    for (const [cx, cy, w] of clouds) k.cut([[cx - w, cy + 4, 1], [cx - w * 0.6, cy - 3], [cx - w * 0.2, cy - 8], [cx + w * 0.3, cy - 5], [cx + w * 0.7, cy - 1], [cx + w, cy + 4, 1]], P.cloud, { sh: 0.06, op: 0.85, j: 0.8 });
  }
}
/** dawn and dusk: a warm wash over the whole picture (the palettes are the day's) */
function wash(k, tod, front = false) {
  if (tod === 'dawn') k.raw(`<rect width="${W}" height="${H}" fill="#ffb98a" opacity="${front ? 0.07 : 0.1}"/>`);
  if (tod === 'dusk') k.raw(`<rect width="${W}" height="${H}" fill="#6a3f62" opacity="${front ? 0.16 : 0.14}"/><rect width="${W}" height="${H * 0.6}" fill="#ff9a62" opacity="${front ? 0 : 0.08}"/>`);
}
const SKIES = {
  hokkaido_marsh: { dawn: ['#9fb0cf', '#e9c9c3', '#fbe2c4'], day: ['#c4d4e5', '#dfe6ec', '#f4efe4'], dusk: ['#5e6a96', '#c79aa6', '#f2c49a'], night: ['#17203a', '#2a395c', '#4a5b80'] },
  andes_antpitta_farm: { dawn: ['#b9c6c4', '#efd8c2', '#f6e8cf'], day: ['#c9dbd2', '#e2ebdf', '#f1f1e2'], dusk: ['#5f6f86', '#c49a92', '#ebc39a'], night: ['#121b26', '#1d2a33', '#2c3b40'] },
  nz_sanctuary_island: { dawn: ['#9cb5d6', '#f0cdbf', '#fbe6c9'], day: ['#9ec7e6', '#c9e1ef', '#eef4f2'], dusk: ['#4f5f94', '#c48ea4', '#f3b98e'], night: ['#0f1530', '#1b2546', '#2b375a'] },
};

// ───────────────────────── Hokkaido Winter Marsh: from the hide ─────────────────────────
// Looking out of the plank hide's long window over the snowfield and the river that never freezes, steaming in the
// cold: the snowy volcano far off, dark firs, the big riverside elm on the left, birches on the right, drift ice.
function hokkaidoBack(k, tod) {
  const night = tod === 'night';
  const P = night
    ? { far: '#3a4866', cap: '#8c99b6', fir: '#26314a', bare: '#352f45', snow: '#c3cde0', snowRim: '#dfe6f2', shade: '#a9b6cf', river: '#1f2c46', glint: '#e8e4c8', reed: '#5c5866', plume: '#7d7787', elm: '#231f2a', birch: '#c9cdd8', mark: '#1d1b24', ice: '#aebbd2', rock: '#2c2a36', glow: '#dfe6ff' }
    : { far: '#a9b9cc', cap: '#f1f5f9', fir: '#7d8d9f', bare: '#94848a', snow: '#f4f6f8', snowRim: '#ffffff', shade: '#d7e0ea', river: '#6f97b4', glint: '#d9e9f4', reed: '#b49358', plume: '#d8bf8a', elm: '#5a4b45', birch: '#f1eee6', mark: '#3a3330', ice: '#e6eef6', rock: '#6a625e', glow: '#fff6dc', sun: '#fdf1cc', cloud: '#fbfbf8' };
  P.sky = SKIES.hokkaido_marsh[tod];
  const { rnd, Jr } = k;
  sky(k, P, tod, { sun: [300, 92], clouds: [[262, 48, 44], [128, 76, 30]], bottom: 250 });
  // far mountains: the snowy volcano and its ridges
  const peaks = [[246, 124, 0.95], [130, 160, 0.6], [30, 168, 0.62], [372, 166, 0.62]];
  const mY = x => Math.min(210, ...peaks.map(([px, py, s]) => py + s * (Math.sqrt((x - px) ** 2 + 30) - 5.5)));
  k.torn(mY, P.far, { rimC: shade(P.far, 0.25), so: 0.06, jag: 0.6, step: 5, rim: 1.4 });
  for (const [px, py, s, dep] of [[246, 124, 0.95, 26], [130, 160, 0.6, 12], [30, 168, 0.62, 10], [372, 166, 0.62, 9]]) {
    const w = dep / s, top = [], bot = [];
    for (let x = px - w; x <= px + w + 0.01; x += w / 7) top.push([x, mY(x) - 0.2]);
    for (let i = 1; i < 12; i++) { const x = px + w - (2 * w * i) / 12; bot.push([x, Math.max(mY(x) + 0.5, py + dep * (0.5 + 0.5 * (i % 2) * (0.5 + rnd())) + Jr(1))]); }
    k.cut([...top, ...bot], P.cap, { sh: 0, smooth: false, j: 0.3 });
  }
  k.defs.push(`<filter id="${k.u}pl" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="1.6"/></filter>`);
  k.raw(`<path d="M246 121q-1 -8 -9 -13t-20 -7t-24 -6" fill="none" stroke="${night ? '#8c99b6' : '#ffffff'}" stroke-width="4.4" stroke-linecap="round" opacity="${night ? 0.25 : 0.6}" filter="url(#${k.u}pl)"/>`);
  // the far woods: dark firs, then a band of bare purple-brown birch and larch
  const wood = (y0, fill, fir) => {
    const pts = [[-10, 330]]; let x = -10;
    while (x < W + 10) {
      if (fir) { const h = 6 + rnd() * 12, w = 2.6 + rnd() * 3; pts.push([x, y0 + Jr(1)], [x + w, y0 - h], [x + 2 * w, y0 + Jr(1)]); x += 2 * w + rnd() * 4; }
      else { const h = 5 + rnd() * 8, w = 12 + rnd() * 14; for (let i = 0; i <= 5; i++) pts.push([x + (w * i) / 5, y0 - Math.sin((i / 5) * Math.PI) * h + Jr(1)]); x += w * 0.75; }
    }
    pts.push([W + 10, 330]);
    const d = `M${pts.map(p => `${f(p[0])} ${f(p[1])}`).join('L')}Z`;
    k.raw(`<path d="${d}" transform="translate(1.4 2)" fill="#1f1820" opacity=".1"/><path d="${d}" fill="${fill}"/>`);
  };
  wood(206, P.fir, true);
  wood(214, P.bare, false);
  // the snowfield, with soft drifts
  k.torn(x => 218 + Math.sin(x / 60) * 2.4, P.snow, { rimC: P.snowRim, so: 0.1, rim: 2 });
  k.line('M14 262q60 -4 130 0M196 254q70 -4 150 0M40 300q50 -3 100 0M240 292q60 -4 130 1M120 336q50 -3 110 0', P.shade, 2, 0.8);
  for (const [x0, n] of [[24, 5], [206, 4], [318, 6]]) for (let i = 0; i < n; i++) { const x = x0 + i * 4 + Jr(2), b = 240 + Jr(2), h = 8 + rnd() * 8; k.line(`M${f(x)} ${f(b)}q${f(Jr(2))} ${f(-h * 0.6)} ${f(1 + Jr(2))} ${f(-h)}`, P.reed, 0.9, 0.85); }   // far reed clumps on the snow
  // the river that never freezes, steaming in the cold
  const rT = x => 372 + 6 * Math.sin(x / 70 + 0.6) + x * 0.02, rB = x => rT(x) + 44 + 5 * Math.sin(x / 52 + 1.4);
  k.torn(x => rT(x) - 3, P.snowRim, { so: 0.12, rim: 0, jag: 0.6 });
  const top = [], bot = [];
  for (let x = -10; x <= W + 10; x += 8) { top.push([x, rT(x) + Jr(0.5)]); bot.unshift([x, rB(x) + Jr(0.5)]); }
  k.raw(`<path d="M${[...top, ...bot].map(p => `${f(p[0])} ${f(p[1])}`).join('L')}Z" fill="${P.river}"/>`);
  for (let i = 0; i < 40; i++) { const x = rnd() * W, y = rT(x) + 4 + rnd() * (rB(x) - rT(x) - 8), l = 6 + rnd() * 18; k.line(`M${f(x)} ${f(y)}h${f(l)}`, P.glint, 1, f(0.35 + rnd() * 0.4)); }
  if (night) k.line('M276 386h26M282 394h18M286 402h12', P.glint, 1.6, 0.75);   // the moon on the water
  // a slab of drift ice on the water, right (the sea eagle's)
  k.cut([[262, 418, 1], [270, 405], [300, 400], [352, 402], [380, 410], [376, 421, 1]], P.ice, { sh: 0.16, j: 0.6 });
  k.line('M276 410q30 -4 64 -3', '#ffffff', 1.2, night ? 0.35 : 0.85);
  // a snowy rock at the left edge of the stream (the fish owl's)
  k.cut([[34, 444, 1], [42, 426], [70, 418], [110, 422], [134, 436], [138, 446, 1]], P.rock, { sh: 0.18, j: 0.8 });
  k.cut([[40, 428], [62, 418], [96, 418], [122, 428], [108, 431], [80, 425], [56, 431]], P.snowRim, { sh: 0, j: 0.5 });
  // frost smoke lying on the water
  const fog = night ? '#cfd8ea' : '#fbf8f3';
  k.defs.push(`<filter id="${k.u}st" x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation="2.6"/></filter>`);
  let st = '';
  for (const [x0, x1, dy, th] of [[-12, 160, 6, 5], [130, 300, 12, 4.4], [240, 412, 5, 5.4], [60, 200, 26, 3]]) {
    const T = [], B = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12, x = x0 + (x1 - x0) * t, hw = th * Math.pow(Math.sin(t * Math.PI), 0.6); T.push([x, rT(x) + dy - hw]); B.unshift([x, rT(x) + dy + hw * 0.7]); }
    st += `<path d="${pathD([...T, ...B])}" fill="${fog}"/>`;
  }
  k.raw(`<g filter="url(#${k.u}st)" opacity="${night ? 0.3 : 0.75}">${st}</g>`);
  // the near bank
  k.torn(x => rB(x) + 1, P.snow, { rimC: P.snowRim, so: 0.14, rim: 2, jag: 1 });
  // the big riverside elm on the left: its trunk, a long limb out over the snow (the Ural owl's) and fine frosted twigs
  k.line('M30 470L36 380L44 300L52 200L58 110', '#1f1820', 13, 0.12, ' transform="translate(2 2.4)"');
  k.line('M30 470L36 380L44 300L52 200L58 110', P.elm, 12.5);
  const limbs = [[48, 252, 70, 214, 112, 208, 5], [52, 214, 30, 180, 8, 160, 4], [54, 176, 84, 140, 120, 128, 4.2], [57, 130, 52, 86, 40, 50, 3.4], [58, 118, 74, 76, 96, 54, 2.8], [42, 316, 72, 300, 104, 304, 3.4], [56, 150, 32, 120, 14, 108, 2.4], [112, 208, 136, 198, 156, 202, 2]];
  for (const [x0, y0, cx, cy, x1, y1, w] of limbs) {
    const d = `M${x0} ${y0}Q${cx} ${cy} ${x1} ${y1}`;
    k.line(d, P.elm, w);
    if (w > 2.6) k.line(d, P.snowRim, 1.2, 0.95, ` transform="translate(0 ${f(-w / 2)})"`);
    const a0 = Math.atan2(y1 - cy, x1 - cx);
    for (let i = 0; i < 4; i++) {
      const a = a0 + (i - 1.5) * 0.42 + Jr(0.12) - 0.25, l = 8 + rnd() * 9;
      const tw = `M${x1} ${y1}q${f(Math.cos(a) * l * 0.5)} ${f(Math.sin(a) * l * 0.5 - 1)} ${f(Math.cos(a) * l)} ${f(Math.sin(a) * l - 3)}`;
      k.line(tw, P.elm, 1, 0.85);
      k.line(tw, P.snowRim, 0.7, night ? 0.4 : 0.85, ' transform="translate(0 -.6)" stroke-dasharray="2 1.4"');
    }
  }
  // white birches at the right edge and the low birch branch out over the water (the kingfisher's)
  for (const [x, wd, top2] of [[334, 6.4, 160], [352, 8, 130]]) {   // clear of the window's right post (x 374 on)
    k.cut([[x - wd / 2, 430, 1], [x - wd * 0.4, top2, 1], [x + wd * 0.4, top2, 1], [x + wd / 2, 430, 1]], P.birch, { smooth: false, j: 0.3, sh: 0.18 });
    for (let y = top2 + 8; y < 424; y += 9 + rnd() * 10) k.line(`M${f(x - wd * 0.45 + rnd())} ${f(y)}h${f(wd * (0.3 + rnd() * 0.5))}`, P.mark, 1.3 + rnd() * 0.8, 0.85);
    for (let i = 0; i < 6; i++) { const y0 = top2 + 6 + i * 9, s2 = i % 2 ? 1 : -1; k.line(`M${x} ${f(y0)}q${f(s2 * 8)} -5 ${f(s2 * (12 + rnd() * 8))} -${f(9 + rnd() * 8)}`, night ? '#3a3346' : '#7d6a6e', 1, 0.85); }
  }
  k.line('M352 300Q330 296 300 298Q288 299 280 296', P.birch, 3.4);
  k.line('M352 300Q330 296 300 298Q288 299 280 296', P.mark, 0.8, 0.6, ' stroke-dasharray="3 7"');
  k.line('M300 298q-6 -8 -14 -12M318 297q2 -9 -3 -16', P.birch, 1.4, 0.9);
  // reeds along the near bank
  for (const [x0, x1, n] of [[-4, 30, 7], [150, 250, 12], [300, 400, 12]]) for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / n + Jr(4), base = 458 + rnd() * 8, h = 26 + rnd() * 30, lean = Jr(7) + 2, tx = x + lean, ty = base - h;
    k.line(`M${f(x)} ${f(base)}Q${f(x + lean * 0.2)} ${f(base - h * 0.6)} ${f(tx)} ${f(ty)}`, P.reed, 1.3 + rnd() * 0.6);
    if (rnd() < 0.7) k.raw(`<ellipse cx="${f(tx + lean * 0.12)}" cy="${f(ty - 4)}" rx="2" ry="5.4" transform="rotate(${f(lean * 5 + 10)} ${f(tx)} ${f(ty)})" fill="${P.plume}"/>`);
  }
  k.torn(x => 462 + Math.sin(x / 33) * 2.4, P.snow, { rimC: P.snowRim, so: 0.12, rim: 2 });
  for (let i = 0; i < 46; i++) k.raw(dot(rnd() * W, rnd() * 450, 0.8 + rnd() * 1.4, '#fff', f((0.5 + rnd() * 0.5) * (night ? 0.7 : 0.9))));   // snow in the air
}
function hokkaidoFront(k, tod) {
  const night = tod === 'night';
  const wood = night ? '#3a2f2c' : '#7c5f45', dark = shade(wood, -0.35), lite = shade(wood, 0.18), snow = night ? '#c3cde0' : '#f6f8fa';
  const { rnd, Jr } = k;
  const planks = (x, y, w, h, vertical) => {
    k.cut([[x, y, 1], [x + w, y, 1], [x + w, y + h, 1], [x, y + h, 1]], wood, { smooth: false, j: 0.4, sh: 0.22, sx: 2, sy: 2.4 });
    const n = vertical ? Math.max(1, Math.round(w / 15)) : Math.max(1, Math.round(h / 15));
    for (let i = 1; i < n; i++) k.line(vertical ? `M${f(x + (w * i) / n + Jr(0.6))} ${y + 2}V${y + h - 2}` : `M${x + 2} ${f(y + (h * i) / n + Jr(0.6))}H${x + w - 2}`, dark, 1.2, 0.7);
    for (let i = 0; i < 6; i++) { const gx = x + 4 + rnd() * (w - 8), gy = y + 4 + rnd() * (h - 8); k.line(vertical ? `M${f(gx)} ${f(gy)}q1.4 6 0 12` : `M${f(gx)} ${f(gy)}q6 1.4 12 0`, lite, 0.8, 0.5); }   // wood grain
  };
  // the window: a lintel overhead, posts at the sides, the sill and the shelf below
  planks(-6, -6, W + 12, 30, false);
  k.line(`M0 23H${W}`, dark, 2, 0.5);
  for (const x of [34, 96, 174, 246, 318, 360]) { const l = 6 + rnd() * 10; k.cut([[x - 2.4, 22, 1], [x + 2.4, 22, 1], [x + 0.3, 22 + l, 1]], night ? '#cfdaf0' : '#eaf4fb', { sh: 0.08, smooth: false, j: 0.2 }); }   // icicles off the eave
  planks(-6, 0, 22, H + 4, true);
  planks(W - 16, 0, 22, H + 4, true);
  // the outer sill, snow banked on it
  k.cut([[-6, 470, 1], [W + 6, 470, 1], [W + 6, 486, 1], [-6, 486, 1]], dark, { smooth: false, sh: 0.2 });
  k.cut([[-6, 472], [30, 462], [80, 466], [140, 460], [210, 466], [270, 461], [330, 466], [W + 6, 462], [W + 6, 474, 1], [-6, 474, 1]], snow, { sh: 0.1, j: 0.8 });
  // the inner shelf
  planks(-6, 486, W + 12, H - 486 + 6, false);
  k.line(`M0 488H${W}`, lite, 1.6, 0.6);
  // on the shelf: a field notebook and pencil, a thermos cup steaming
  k.cut([[64, 538, 1], [72, 506, 1], [150, 510, 1], [146, 542, 1]], night ? '#b9ae96' : '#efe4c8', { smooth: false, sh: 0.25, j: 0.3 });
  k.line('M108 509L106 541', '#a03c32', 1.4, 0.7);
  for (let i = 0; i < 4; i++) k.line(`M${78 + i} ${516 + i * 6}h${22 - i * 2}M${114 + i * 0.5} ${517 + i * 6}h${24 - i * 3}`, '#6b6a78', 0.8, 0.55);
  k.line('M140 548L172 526', '#d9a441', 3.4); k.line('M170 527.4L175 524', '#3b2f2a', 2.2);
  k.cut([[300, 540, 1], [302, 506, 1], [326, 506, 1], [328, 540, 1]], night ? '#6d4a40' : '#b5533f', { smooth: false, sh: 0.25, j: 0.2 });
  k.cut([[298, 508, 1], [330, 508, 1], [330, 501, 1], [298, 501, 1]], '#8c8a86', { smooth: false, sh: 0, j: 0.2 });
  k.line('M306 497q-4 -8 2 -14t0 -14M318 496q4 -8 -2 -14', night ? '#cfd8ea' : '#ffffff', 2.2, 0.55);
  if (night) {   // a little lantern on the shelf
    k.defs.push(`<radialGradient id="${k.u}lamp"><stop offset="0" stop-color="#ffd98a" stop-opacity=".5"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>`);
    k.raw(`<circle cx="232" cy="512" r="70" fill="url(#${k.u}lamp)"/>`);
    k.cut([[222, 540, 1], [224, 508, 1], [240, 508, 1], [242, 540, 1]], '#3b3430', { smooth: false, sh: 0.2, j: 0.2 });
    k.cut([[226, 534, 1], [227, 512, 1], [237, 512, 1], [238, 534, 1]], '#ffd27a', { smooth: false, sh: 0, j: 0.2 });
  }
  void Jr;
}

// ───────────────────────── Andean Antpitta Farm: by the feeding station ─────────────────────────
// The cloud forest at the Paz farm: misty ridges one behind another, tree ferns, a big mossy tree on the left, a second
// tree on the right with a passionflower vine, bamboo, the old pasture fence, and the muddy trail to the stump where the
// antpittas come out for worms, the farmer's bench and worm tin beside it. In front, mud steps cut into the bank.
function treeFern(k, x, y0, y1, s, trunk, frond, op = 1) {
  const { rnd, Jr } = k;
  let g = `<path d="M${f(x)} ${f(y0)}Q${f(x + Jr(3))} ${f((y0 + y1) / 2)} ${f(x)} ${f(y1)}" fill="none" stroke="${trunk}" stroke-width="${f(4.4 * s)}" stroke-linecap="round"/>`;
  for (const a of [-188, -170, -152, -134, -116, -100, -80, -64, -46, -28, -10, 8]) {
    const r = ((a + Jr(5)) * Math.PI) / 180, c = Math.cos(r), sn = Math.sin(r), l = (22 + rnd() * 6) * s;
    const p1 = [x + c * l * 0.5, y1 + sn * l * 0.5 - 3 * s], p2 = [x + c * l, y1 + sn * l * 0.3 + l * 0.22];
    let lf = '';
    for (let t = 0.12; t < 0.97; t += 0.07) {
      const px = (1 - t) ** 2 * x + 2 * t * (1 - t) * p1[0] + t * t * p2[0], py = (1 - t) ** 2 * y1 + 2 * t * (1 - t) * p1[1] + t * t * p2[1];
      const ll = 4.2 * s * Math.sin(Math.PI * (0.1 + t * 0.86)) ** 0.7;
      lf += `M${f(px)} ${f(py - ll)}L${f(px)} ${f(py + ll * 0.6)}`;
    }
    g += `<path d="M${f(x)} ${f(y1)}Q${f(p1[0])} ${f(p1[1])} ${f(p2[0])} ${f(p2[1])}" fill="none" stroke="${frond}" stroke-width="${f(1.1 * s)}" stroke-linecap="round"/><path d="${lf}" fill="none" stroke="${frond}" stroke-width="${f(1.6 * s)}" stroke-linecap="round"/>`;
  }
  k.raw(`<g opacity="${op}">${g}</g>`);
}
function bromeliad(k, x, y, s, leaf, red) {
  const { rnd } = k;
  let g = '';
  for (const a of [-160, -136, -114, -90, -66, -44, -20]) {
    const r = ((a + (rnd() - 0.5) * 10) * Math.PI) / 180, l = (a === -90 ? 11 : 9 + rnd() * 2.6) * s, c = Math.cos(r), sn = Math.sin(r), w = 1.8 * s;
    const tip = [x + c * l + (c > 0 ? 1 : -1) * s * 2, y + sn * l + s * 2.4];
    g += `<path d="M${f(x - sn * w)} ${f(y + c * w)}Q${f(x + c * l * 0.6 - sn * w)} ${f(y + sn * l * 0.62 + c * w)} ${f(tip[0])} ${f(tip[1])}Q${f(x + c * l * 0.6 + sn * w)} ${f(y + sn * l * 0.62 - c * w)} ${f(x + sn * w)} ${f(y - c * w)}Z" fill="${a % 4 ? leaf : shade(leaf, -0.15)}"/>`;
  }
  if (red) g += `<path d="M${f(x - 1.6 * s)} ${f(y)}L${f(x + 0.6 * s)} ${f(y - 9 * s)}L${f(x + 2 * s)} ${f(y)}Z" fill="${red}"/>`;
  k.raw(g);
}
function andesBack(k, tod) {
  const night = tod === 'night';
  const P = night
    ? { ridge: ['#26333f', '#22303a', '#1f2c33', '#1b282c'], mist: '#8a9aa6', fern: '#16231f', fernT: '#2a2620', trunk: '#231e1c', moss: '#25362a', leaf: '#1d2f24', ground: '#1d2a20', mud: '#2c2620', trail: '#3a3128', bamboo: '#2f3a26', vine: '#26382a', flower: '#8a5a7a', glow: '#cfe0ff' }
    : { ridge: ['#a8c2b8', '#8fb3a0', '#76a184', '#5d8f69'], mist: '#ffffff', fern: '#3f7a4c', fernT: '#6b5440', trunk: '#6b5646', moss: '#6f9a4a', leaf: '#4f8a46', ground: '#79a55a', mud: '#8a6a48', trail: '#a7865c', bamboo: '#9fb25a', vine: '#4f8040', flower: '#e85aa6', glow: '#fff6dc', sun: '#fbf0cf', cloud: '#f6f8f4' };
  P.sky = SKIES.andes_antpitta_farm[tod];
  const { rnd, Jr } = k;
  sky(k, P, tod, { sun: [290, 100], clouds: [[300, 56, 40]], bottom: 300 });
  // ridge after ridge of cloud forest, mist lying between them
  k.defs.push(`<filter id="${k.u}mi" x="-10%" y="-80%" width="120%" height="260%"><feGaussianBlur stdDeviation="5"/></filter>`);
  const ridges = [[150, 40, 0.012], [196, 34, 0.017], [238, 26, 0.022], [276, 20, 0.03]];
  ridges.forEach(([y0, amp, fr], i) => {
    k.torn(x => y0 - amp * Math.abs(Math.sin(x * fr + i * 1.7)) - 6 * Math.sin(x * fr * 3.1 + i), P.ridge[i], { rimC: shade(P.ridge[i], 0.2), so: 0.06, jag: 1.2, step: 5, rim: 1.4 });
    if (i < 3) {   // little treetops along the ridge
      for (let x = -6; x < W + 6; x += 7 + rnd() * 6) { const y = y0 - amp * Math.abs(Math.sin(x * fr + i * 1.7)) - 6 * Math.sin(x * fr * 3.1 + i); k.raw(dot(x, y + 2, 3 + rnd() * 3, shade(P.ridge[i], -0.08), 0.9)); }
    }
    k.raw(`<rect x="-20" y="${y0 + 4}" width="${W + 40}" height="${16 + i * 3}" fill="${P.mist}" opacity="${night ? 0.12 : 0.55}" filter="url(#${k.u}mi)"/>`);
  });
  // tree ferns in the middle distance
  for (const [x, y0, y1, s] of [[172, 302, 262, 0.8], [236, 304, 228, 1.05], [288, 300, 248, 0.8], [80, 306, 254, 0.75]]) treeFern(k, x, y0, y1, s, P.fernT, P.fern, night ? 0.9 : 0.8);
  k.raw(`<rect x="-20" y="266" width="${W + 40}" height="30" fill="${P.mist}" opacity="${night ? 0.12 : 0.5}" filter="url(#${k.u}mi)"/>`);
  // the clearing, and a short muddy track from our log up to the feeding stump (the antpittas' worm spot)
  k.torn(x => 300 + Math.sin(x / 50) * 3, P.ground, { rimC: shade(P.ground, 0.2), so: 0.1 });
  // the farm: an old split-rail pasture fence along the back of the clearing, grey with weather, running off behind the
  // trees (this was a dairy farm before it was a reserve)
  const rail = night ? '#3a3a34' : '#9a8f7c', railD = shade(rail, -0.3), fy = x => 336 - x * 0.03;
  for (const [x0, x1, dy] of [[-6, 300, -9], [-6, 300, 1]]) {
    k.line(`M${x0} ${f(fy(x0) + dy + 1.6)}L${x1} ${f(fy(x1) + dy + 1.6)}`, '#1f1820', 3.6, 0.1);
    k.line(`M${x0} ${f(fy(x0) + dy)}Q${f((x0 + x1) / 2)} ${f(fy((x0 + x1) / 2) + dy + 1.4)} ${x1} ${f(fy(x1) + dy)}`, rail, 3.2);
    k.line(`M${x0 + 4} ${f(fy(x0) + dy - 0.6)}L${x1 - 6} ${f(fy(x1) + dy - 0.6)}`, shade(rail, 0.25), 0.8, 0.7);
  }
  for (const x of [8, 66, 124, 182, 240, 296]) k.cut([[x - 2.6, fy(x) + 9, 1], [x - 2.2, fy(x) - 16, 1], [x + 2.4, fy(x) - 17, 1], [x + 2.8, fy(x) + 9, 1]], railD, { smooth: false, sh: 0.12, j: 0.3 });
  k.cut([[128, 474, 1], [150, 462], [146, 448], [160, 436], [206, 428], [254, 434], [270, 446], [264, 462], [290, 474, 1]], P.trail, { sh: 0.1, j: 0.8 });
  k.cut([[150, 452], [168, 440], [206, 434], [246, 438], [262, 450], [236, 458], [180, 458]], P.mud, { sh: 0.06, j: 1 });   // trodden bare round the stump
  // the feeding stump: low and wide, its cut top pale, a few worms set out on it
  const stump = night ? '#3a2e26' : '#7a5a40', stumpTop = night ? '#4e4234' : '#c9a77a';
  k.cut([[170, 470, 1], [172, 452], [176, 444], [236, 444], [240, 452], [242, 470, 1]], stump, { sh: 0.2, j: 0.6 });
  k.line('M184 448v20M198 447v22M214 447v22M228 448v20', shade(stump, -0.3), 1.2, 0.7);
  k.raw(`<ellipse cx="206" cy="444" rx="35" ry="6.4" fill="${stumpTop}"/><ellipse cx="206" cy="444" rx="22" ry="3.8" fill="none" stroke="${shade(stumpTop, -0.22)}" stroke-width=".9"/><ellipse cx="206" cy="444" rx="10" ry="1.8" fill="none" stroke="${shade(stumpTop, -0.22)}" stroke-width=".8"/>`);
  for (const d of ['M180 443q3 -2 6 0t6 0', 'M226 445q2 -2.4 5 -.6t4 -1', 'M214 441q3 1.6 6 0', 'M166 466q3 -2 6 0t5 1', 'M246 464q3 -2 5 0']) k.line(d, night ? '#7a4a4c' : '#d27c78', 1.8, 0.95);
  for (let i = 0; i < 30; i++) { const x = rnd() * W, y = 312 + rnd() * 150; k.line(`M${f(x)} ${f(y)}l-2 -6M${f(x)} ${f(y)}l1 -8M${f(x)} ${f(y)}l3 -5`, shade(P.ground, -0.2), 1, 0.7); }   // grass tufts
  // the farmer's little plank bench beside the stump, the worm tin left on it (he calls the antpittas in to worms each morning)
  const bench = night ? '#3e342c' : '#8c6a4a', tin = night ? '#5a5e66' : '#a9afb6';
  k.raw('<g transform="translate(152 0)">');   // (right of the stump: the log's fern hides the left)
  for (const [x, y] of [[100, 452], [108, 449], [140, 449], [148, 452]]) k.line(`M${x} ${y}l${x < 120 ? -1.4 : 1.4} 18`, shade(bench, -0.3), 2.4);
  k.cut([[95, 446, 1], [153, 443, 1], [154, 450, 1], [96, 453, 1]], bench, { smooth: false, sh: 0.2, j: 0.3 });
  k.line('M98 447.6L151 444.8', shade(bench, 0.25), 0.9, 0.8);
  k.cut([[131, 446, 1], [131.6, 433, 1], [145.4, 433, 1], [146, 446, 1]], tin, { smooth: false, sh: 0.2, j: 0.2 });
  k.raw(`<ellipse cx="138.5" cy="433" rx="7" ry="2" fill="${shade(tin, -0.25)}"/>`);
  k.line('M133 438.6h12M133 442h12', shade(tin, -0.2), 0.7, 0.7);
  k.cut([[129, 433.6, 1], [136, 427.4, 1], [150, 428.6, 1], [146.6, 431.8, 1]], shade(tin, 0.15), { smooth: false, sh: 0.12, j: 0.2 });   // the lid, propped open
  k.line('M134 433q-1 5 -4.4 6.4q-2.4 1 -2 4', night ? '#7a4a4c' : '#d27c78', 1.6, 0.95);   // a worm over the rim
  k.raw('</g>');
  // the bamboo thicket at the right (Chusquea, the Jocotoco's)
  for (let i = 0; i < 9; i++) {
    const x = 300 + i * 10 + Jr(4), top = 250 + rnd() * 40, lean = Jr(10);
    k.line(`M${f(x)} 460Q${f(x + lean * 0.3)} ${f((460 + top) / 2)} ${f(x + lean)} ${f(top)}`, P.bamboo, 2.6);
    for (let y = top + 16; y < 450; y += 18 + rnd() * 6) { const t = (460 - y) / (460 - top); k.line(`M${f(x + lean * t * t - 2)} ${f(y)}h4`, shade(P.bamboo, -0.3), 1.2, 0.8); k.line(`M${f(x + lean * t * t)} ${f(y)}q${f(8 + rnd() * 6)} -4 ${f(16 + rnd() * 6)} ${f(2 + rnd() * 3)}`, P.leaf, 1.8, 0.9); }
  }
  // the right-hand tree: a high limb (the mountain-toucan's) and a passionflower vine hanging off it (the swordbill's)
  k.line('M362 470L364 300L360 150L366 40', '#1f1820', 16, 0.12, ' transform="translate(2 2.4)"');
  k.line('M362 470L364 300L360 150L366 40', P.trunk, 15);
  k.line('M362 170Q330 162 296 168Q270 172 246 164', P.trunk, 6);
  k.line('M362 170Q330 162 296 168Q270 172 246 164', P.moss, 2.6, 0.9, ' transform="translate(0 -3)"');
  k.line('M362 92Q384 70 396 64', P.trunk, 5);
  k.line('M250 166Q246 196 254 224Q260 246 252 262', P.vine, 1.6);
  for (const [x, y] of [[248, 182], [254, 204], [256, 228], [254, 250]]) k.cut([[x, y], [x + 7, y - 3], [x + 10, y + 3], [x + 3, y + 6]], P.leaf, { sh: 0.08, j: 0.4 });
  for (const [x, y] of [[246, 214], [258, 240]]) k.raw(`<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-3.6" rx="1.8" ry="3.6" transform="rotate(${a})" fill="${P.flower}"/>`).join('')}${dot(0, 0, 1.6, '#f6e7a8')}</g>`);
  bromeliad(k, 330, 164, 1, P.leaf, night ? '#7a3a3a' : '#d8443a');
  // the big mossy tree on the left and its long limb (the cock-of-the-rock's)
  k.line('M22 470L28 340L22 200L30 60L26 -10', '#1f1820', 22, 0.12, ' transform="translate(2.4 2.4)"');
  k.line('M22 470L28 340L22 200L30 60L26 -10', P.trunk, 21);
  for (let y = 40; y < 460; y += 30 + rnd() * 20) k.cut([[18 + Jr(3), y], [34 + Jr(3), y + 4], [36, y + 14 + rnd() * 10], [20, y + 18]], P.moss, { sh: 0.06, j: 1, op: 0.9 });
  k.line('M28 250Q80 244 130 234Q170 226 204 220', P.trunk, 7);
  k.line('M28 250Q80 244 130 234Q170 226 204 220', P.moss, 3, 0.95, ' transform="translate(0 -3.4)"');
  k.line('M30 150Q62 128 92 120', P.trunk, 5);
  for (let i = 0; i < 9; i++) { const x = 40 + i * 18 + Jr(4), y = 248 - i * 3 + Jr(2); k.line(`M${f(x)} ${f(y)}q${f(Jr(2))} ${f(10 + rnd() * 18)} ${f(Jr(3))} ${f(18 + rnd() * 22)}`, P.moss, 1.2, 0.8); }   // moss hanging off the limb
  bromeliad(k, 74, 242, 1.1, P.leaf, night ? '#7a3a3a' : '#d8443a');
  // misty light over everything
  k.raw(`<rect x="-20" y="320" width="${W + 40}" height="26" fill="${P.mist}" opacity="${night ? 0.08 : 0.3}" filter="url(#${k.u}mi)"/>`);
  if (night) for (let i = 0; i < 9; i++) k.raw(dot(60 + rnd() * 280, 260 + rnd() * 180, 1.4, '#e8f59a', f(0.5 + rnd() * 0.4)));   // fireflies
}
function andesFront(k, tod) {
  const night = tod === 'night';
  const log = night ? '#2e2622' : '#6e5440', moss = night ? '#26372a' : '#7aa64e', leaf = night ? '#1e3026' : '#4c8644', fern = night ? '#1a2a22' : '#3e7b48';
  const { rnd, Jr } = k;
  // the near bank, mossy, and the mud steps cut down through it towards us, each held by a round log (the farm's trail)
  const bank = night ? '#1f2c20' : '#5a7f3c', mud = night ? '#2e251e' : '#7e5c3e', mudL = shade(mud, 0.2), mudD = shade(mud, -0.32);
  k.cut([[-10, 486, 1], [40, 474], [120, 470], [220, 476], [300, 472], [400, 480, 1], [400, 566, 1], [-10, 566, 1]], bank, { sh: 0.24, j: 1.2, sx: 2, sy: -2 });
  for (let i = 0; i < 3; i++) {
    const y0 = 476 + i * 29, y1 = y0 + 29, xL = 132 - i * 24, xR = 282 + i * 24;
    k.cut([[xL, y0, 1], [xR, y0 - 1, 1], [xR + 10, y1, 1], [xL - 10, y1, 1]], mud, { smooth: false, sh: 0.14, j: 0.6 });
    k.line(`M${xL + 8} ${y0 + 5}Q${f((xL + xR) / 2)} ${y0 + 3} ${xR - 6} ${y0 + 4}`, mudL, 1.6, 0.6);
    for (let j = 0; j < 5; j++) k.raw(dot(xL + 14 + rnd() * (xR - xL - 28), y0 + 9 + rnd() * 12, 1 + rnd() * 1.2, rnd() < 0.5 ? mudD : mudL, 0.8));   // pebbles and boot-trodden lumps
    if (i === 1) k.raw(`<ellipse cx="${xR - 34}" cy="${y0 + 16}" rx="16" ry="3.4" fill="${night ? '#3a4650' : '#9fb4b0'}" opacity=".75"/><path d="M${xR - 44} ${y0 + 15}h12" stroke="#fff" stroke-width=".9" opacity="${night ? 0.25 : 0.6}"/>`);   // a puddle
  }
  for (let i = 0; i < 3; i++) {   // (after all the treads, so the next tread down doesn't cover the log)
    const y1 = 505 + i * 29, xL = 132 - i * 24, xR = 282 + i * 24;
    // the log that holds the step's edge, its cut ends showing
    const lg = shade(log, -0.2);
    k.line(`M${xL - 12} ${y1 + 1}L${xR + 12} ${y1 + 1}`, '#1f1820', 10, 0.2, ' transform="translate(1 2)"');
    k.line(`M${xL - 12} ${y1}L${xR + 12} ${y1}`, lg, 9.4);
    k.line(`M${xL - 8} ${y1 - 2.6}L${xR + 8} ${y1 - 2.6}`, shade(lg, 0.3), 1.4, 0.75);
    for (let j = 0; j < 4; j++) { const x = xL + rnd() * (xR - xL - 30); k.line(`M${f(x)} ${y1 + 1}h${f(14 + rnd() * 20)}`, shade(lg, -0.3), 0.9, 0.7); }   // bark
    for (const x of [xL - 12, xR + 12]) k.raw(`<ellipse cx="${x}" cy="${y1}" rx="4" ry="4.8" fill="${shade(log, 0.35)}"/><ellipse cx="${x}" cy="${y1}" rx="2" ry="2.4" fill="none" stroke="${shade(log, -0.15)}" stroke-width=".7"/>`);
  }
  k.cut([[-10, 486], [30, 474], [100, 468], [130, 474], [128, 480], [100, 476], [60, 488], [-10, 494]], moss, { sh: 0.08, j: 1.2 });
  k.cut([[284, 472], [300, 470], [400, 478], [400, 490], [330, 482], [288, 478]], moss, { sh: 0.08, j: 1.2 });
  // ferns and bromeliads on the log's ends
  for (const [x, y, s, dir] of [[18, 478, 1.3, 1], [350, 478, 1.1, -1], [120, 474, 0.7, 1]]) {
    for (let i = 0; i < 6; i++) {
      const a = (-150 + i * 22 + Jr(6)) * Math.PI / 180 * (dir > 0 ? 1 : 1), l = (40 + rnd() * 20) * s, ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l * 0.8;
      let lf = '';
      for (let t = 0.15; t < 0.96; t += 0.08) { const px = x + (ex - x) * t, py = y + (ey - y) * t - Math.sin(t * Math.PI) * 10 * s, ll = 6 * s * Math.sin(Math.PI * (0.1 + t * 0.8)); lf += `M${f(px)} ${f(py - ll)}L${f(px)} ${f(py + ll * 0.5)}`; }
      k.line(`M${x} ${y}Q${f((x + ex) / 2)} ${f((y + ey) / 2 - 10 * s)} ${f(ex)} ${f(ey)}`, fern, 1.4);
      k.line(lf, fern, 2.2);
    }
  }
  bromeliad(k, 70, 478, 1.4, leaf, night ? '#7a3a3a' : '#d8443a');
  bromeliad(k, 300, 476, 1.2, leaf, null);
  for (const [x, y] of [[200, 478], [214, 476], [252, 474]]) k.raw(dot(x, y, 2.6, night ? '#5a5050' : '#f4ead0') + dot(x, y, 1, night ? '#6a4a4a' : '#d86a7a'));   // tiny orchids on the moss
  // a few strands of moss hanging from the top edge, right of the middle (the top left stays clear)
  for (let i = 0; i < 9; i++) { const x = 220 + i * 18 + Jr(5), l = 22 + rnd() * 38; k.line(`M${f(x)} -4q${f(Jr(4))} ${f(l * 0.5)} ${f(Jr(5))} ${f(l)}`, moss, 2.2, 0.85); }
  k.cut([[200, -6, 1], [400, -6, 1], [400, 10], [330, 6], [270, 12], [210, 4]], log, { sh: 0.2, j: 0.8 });
  k.cut([[206, 2], [270, 8], [330, 2], [400, 6], [400, 0], [206, -2]], moss, { sh: 0, j: 0.6 });
}

// ───────────────────────── New Zealand Sanctuary Island: on the bush track ─────────────────────────
// The open sanctuary: the sea and a far island past a green headland with its white lighthouse, an old pōhutukawa
// leaning out on the left in crimson flower, a grassy clearing with flax, the sugar-water feeder on its post, the
// track. In front, the boardwalk and the fronds of a tree fern (a ponga).
function nzBack(k, tod) {
  const night = tod === 'night';
  const P = night
    ? { sea: '#1d2a4a', seaL: '#3a4a70', island: '#1f2a3c', head: '#1e2e26', grass: '#1f3324', grassD: '#18291d', bush: '#152218', trunk: '#2a2224', poh: '#16241c', pohL: '#1c2e22', red: '#5a2a30', flax: '#1e3020', track: '#3a342a', light: '#d6d8dc', post: '#2e2a26', rock: '#2c3036', glow: '#dfe6ff' }
    : { sea: '#4f8fb4', seaL: '#a9d2e6', island: '#7f97a8', head: '#7fb05a', grass: '#8cbf5e', grassD: '#6fa04a', bush: '#3f7a44', trunk: '#6a5248', poh: '#2f6a3e', pohL: '#3f8250', red: '#d62a3a', flax: '#4d7a3e', track: '#c4a274', light: '#ffffff', post: '#7a6450', rock: '#8a8a84', glow: '#fff6dc', sun: '#fdf2cc', cloud: '#ffffff' };
  P.sky = SKIES.nz_sanctuary_island[tod];
  const { rnd, Jr } = k;
  sky(k, P, tod, { sun: [262, 84], clouds: [[300, 54, 46], [190, 112, 30]], bottom: 230 });
  // the sea, a far island, the headland with its lighthouse
  k.raw(`<rect x="-4" y="196" width="${W + 8}" height="80" fill="${P.sea}"/>`);
  k.torn(x => 196 - 22 * Math.max(0, 1 - Math.abs(x - 120) / 90) ** 1.6 - 6 * Math.max(0, 1 - Math.abs(x - 60) / 50), P.island, { so: 0.05, jag: 0.6, rim: 1, bottom: 198, x0: 10, x1: 220 });
  for (let i = 0; i < 26; i++) { const x = rnd() * W, y = 202 + rnd() * 60; k.line(`M${f(x)} ${f(y)}h${f(6 + rnd() * 14)}`, P.seaL, 1, f(0.3 + rnd() * 0.4)); }
  if (night) k.line('M240 210h24M246 218h14M250 226h8', '#e8e4c8', 1.6, 0.6);
  k.torn(x => (x < 230 ? 260 : 238 - 46 * Math.sin(Math.min(1, (x - 230) / 120) * Math.PI / 2) + 4 * Math.sin(x / 9)), P.head, { rimC: shade(P.head, 0.2), so: 0.08, rim: 1.6 });
  k.cut([[316, 196, 1], [318, 150, 1], [330, 150, 1], [332, 196, 1]], P.light, { smooth: false, sh: 0.14, j: 0.2 });
  k.cut([[314, 152, 1], [324, 140, 1], [334, 152, 1]], night ? '#4a2a2a' : '#c0392b', { smooth: false, sh: 0, j: 0.2 });
  k.raw(`<rect x="318" y="152" width="12" height="7" fill="${night ? '#ffe28a' : '#3a4048'}"/>`);
  if (night) { k.defs.push(`<radialGradient id="${k.u}lh"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".55"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>`); k.raw(`<circle cx="324" cy="155" r="40" fill="url(#${k.u}lh)"/>`); }
  // the bush closing round the clearing: a dark wall of canopy right across, the track going in through a gap, with
  // ponga (tree ferns) standing up out of it, so this reads as an island bush track and not a coastal meadow
  const bushD = shade(P.bush, -0.18), bushL = shade(P.bush, 0.12);
  for (let x = -14; x < W + 14; x += 12 + rnd() * 8) { if (x > 250 && x < 292) continue; k.raw(dot(x, 252 + Jr(5) - (x < 120 || x > 330 ? 14 : 0), 18 + rnd() * 10, bushD)); }
  for (const [x, y1, sc] of [[196, 214, 0.9], [318, 224, 0.8], [372, 206, 1]]) treeFern(k, x, 262, y1, sc, night ? '#2a2420' : '#5a4636', night ? '#16261a' : '#2f6a3a', 1);
  for (let x = -10; x < W + 10; x += 14 + rnd() * 10) { if (x > 256 && x < 288) continue; k.raw(dot(x, 264 + Jr(4), 12 + rnd() * 8, rnd() < 0.5 ? P.bush : bushL)); }
  // the clearing
  k.torn(x => 270 + Math.sin(x / 40) * 3, P.grass, { rimC: shade(P.grass, 0.2), so: 0.1 });
  k.torn(x => 380 + Math.sin(x / 30 + 1) * 4, P.grassD, { so: 0.08, rim: 1.4, op: 0.6 });
  for (let i = 0; i < 40; i++) { const x = rnd() * W, y = 290 + rnd() * 180; k.line(`M${f(x)} ${f(y)}l-2 -7M${f(x)} ${f(y)}l1 -9M${f(x)} ${f(y)}l3 -6`, shade(P.grass, -0.25), 1, 0.7); }
  // the track winding through
  k.cut([[110, 480, 1], [150, 430], [196, 392], [240, 340], [262, 300], [276, 292], [282, 300], [262, 344], [226, 396], [190, 436], [176, 480, 1]], P.track, { sh: 0.08, j: 1 });
  // the sugar-water feeder's post (the hihi's) on the right
  k.cut([[340, 410, 1], [342, 300, 1], [348, 300, 1], [350, 410, 1]], P.post, { smooth: false, sh: 0.18, j: 0.3 });
  k.cut([[318, 302, 1], [372, 302, 1], [372, 296, 1], [318, 296, 1]], P.post, { smooth: false, sh: 0.18, j: 0.3 });
  // a rock in the grass (the kea's) and leaf litter under the bush (the kiwi's, the kākāpō's)
  k.cut([[252, 456, 1], [258, 440], [290, 432], [334, 436], [352, 450], [354, 458, 1]], P.rock, { sh: 0.18, j: 0.8 });
  for (let i = 0; i < 26; i++) { const x = 20 + rnd() * 200, y = 430 + rnd() * 36; k.raw(`<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(2.6 + rnd() * 2)}" ry="${f(1.2 + rnd())}" transform="rotate(${f(Jr(40))} ${f(x)} ${f(y)})" fill="${night ? '#3a3024' : ['#a8804e', '#c49a5c', '#8a6a40'][i % 3]}" opacity=".85"/>`); }
  // harakeke (flax) clumps
  for (const [x, y, s] of [[40, 300, 0.8], [372, 440, 1.2], [140, 330, 0.6]]) for (let i = 0; i < 7; i++) { const a = (-150 + i * 20 + Jr(5)) * Math.PI / 180, l = (34 + rnd() * 16) * s; k.line(`M${x} ${y}Q${f(x + Math.cos(a) * l * 0.4)} ${f(y + Math.sin(a) * l * 0.7)} ${f(x + Math.cos(a) * l)} ${f(y + Math.sin(a) * l * 0.9)}`, P.flax, 3.4 * s); }
  // the old pōhutukawa leaning out on the left: its gnarled trunk, a long branch (the kākā's), the crimson-flowered crown
  k.line('M14 470L22 400L30 330L52 260L80 200', '#1f1820', 16, 0.12, ' transform="translate(2 2.4)"');
  k.line('M14 470L22 400L30 330L52 260L80 200', P.trunk, 15);
  k.line('M40 290Q70 262 110 256Q150 252 176 236', P.trunk, 7);
  k.line('M70 214Q60 170 40 140', P.trunk, 6);
  k.line('M80 200Q110 160 150 140', P.trunk, 5);
  const crown = [[20, 120, 30], [60, 96, 34], [110, 104, 30], [150, 126, 26], [36, 160, 26], [96, 146, 30], [170, 210, 20], [140, 176, 22], [180, 236, 14]];
  for (const [x, y, r] of crown) {
    k.cut(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2, rr = r * (0.82 + rnd() * 0.3); return [x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8]; }), rnd() < 0.5 ? P.poh : P.pohL, { sh: 0.14, j: 1 });
    // the crimson flowers: little brushes of fine stamens fanned out of each cluster, not round berries
    if (!night) for (let i = 0; i < 6; i++) {
      const a = rnd() * Math.PI * 2, rr = rnd() * r * 0.8, cx = x + Math.cos(a) * rr, cy = y + Math.sin(a) * rr * 0.7, L = 3.6 + rnd() * 1.6;
      let st = '';
      for (let j = 0; j < 11; j++) { const t = (-200 + j * 22 + Jr(6)) * Math.PI / 180; st += `M${f(cx)} ${f(cy)}l${f(Math.cos(t) * L)} ${f(Math.sin(t) * L)}`; }
      k.line(st, P.red, 1, 0.95);
      k.raw(dot(cx, cy, 1.3, shade(P.red, -0.3)));
    }
  }
}
function nzFront(k, tod) {
  const night = tod === 'night';
  const moss = night ? '#22322a' : '#6f9a4a', frond = night ? '#16261c' : '#2f6a3c', frondL = night ? '#1c2e22' : '#4a8a4e';
  const { rnd, Jr } = k;
  // the bush floor along the front, and the sanctuary's boardwalk carrying the track on towards us: weathered planks laid
  // crosswise, wire mesh stapled over them for grip in the wet, an edge board each side on little posts
  const floor = night ? '#1c2418' : '#4f5f34', wood = night ? '#3c342c' : '#a78a66', woodD = shade(wood, -0.3), woodL = shade(wood, 0.2);
  k.cut([[-10, 490, 1], [60, 484], [180, 488], [300, 482], [400, 490, 1], [400, 566, 1], [-10, 566, 1]], floor, { sh: 0.24, j: 1.2, sx: 2, sy: -2 });
  for (let i = 0; i < 22; i++) { const x = rnd() * W, y = 494 + rnd() * 64; k.raw(`<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(2.6 + rnd() * 2)}" ry="${f(1.2 + rnd())}" transform="rotate(${f(Jr(40))} ${f(x)} ${f(y)})" fill="${night ? '#2e2a20' : ['#8a6a40', '#a8804e', '#6e5434'][i % 3]}" opacity=".8"/>`); }   // leaf litter
  const bx = y => { const t = (y - 486) / 80; return [104 - t * 70, 196 + t * 104]; };   // the boardwalk's left and right edges at y
  const [a0, b0] = bx(486), [a1, b1] = bx(566);
  k.cut([[a0, 486, 1], [b0, 486, 1], [b1, 566, 1], [a1, 566, 1]], wood, { smooth: false, sh: 0.2, j: 0.4 });
  for (let y = 490, g = 6; y < 566; y += g, g *= 1.12) { const [l, r] = bx(y); k.line(`M${f(l + 1)} ${f(y)}L${f(r - 1)} ${f(y)}`, woodD, 1.1, 0.75); k.line(`M${f(l + 2)} ${f(y + 1.2)}L${f(r - 2)} ${f(y + 1.2)}`, woodL, 0.6, 0.5); }   // the planks
  let mesh = '';
  for (let i = 0; i <= 12; i++) { const t = i / 12; mesh += `M${f(a0 + (b0 - a0) * t)} 486L${f(a1 + (b1 - a1) * t)} 566`; }
  k.line(mesh, night ? '#5a5a5e' : '#7a7a76', 0.4, 0.45);   // the grip mesh
  for (const side of [0, 1]) {   // edge boards and their posts
    const p0 = side ? b0 : a0, p1 = side ? b1 : a1, d = side ? 1 : -1;
    k.cut([[p0, 484, 1], [p0 + d * 4, 484, 1], [p1 + d * 9, 566, 1], [p1, 566, 1]], woodD, { smooth: false, sh: 0.15, j: 0.3 });
    for (const y of [496, 536]) { const [l, r] = bx(y), x = side ? r + 3 : l - 3; k.cut([[x - 2.4, y + 10, 1], [x - 2.4, y - 6, 1], [x + 2.4, y - 7, 1], [x + 2.4, y + 10, 1]], shade(wood, -0.4), { smooth: false, sh: 0.18, j: 0.2 }); }
  }
  k.cut([[-10, 490], [60, 484], [96, 486], [90, 492], [60, 490], [-10, 498]], moss, { sh: 0.08, j: 1.2 });
  // ponga fronds arching in from the right edge, and a smaller one low on the left
  const frondAt = (x0, y0, x1, y1, bend, s, col) => {
    const cx = (x0 + x1) / 2 + bend[0], cy = (y0 + y1) / 2 + bend[1];
    let lf = '';
    for (let t = 0.06; t < 0.98; t += 0.035) {
      const px = (1 - t) ** 2 * x0 + 2 * t * (1 - t) * cx + t * t * x1, py = (1 - t) ** 2 * y0 + 2 * t * (1 - t) * cy + t * t * y1;
      const dx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy), L = Math.hypot(dx, dy) || 1, ll = 14 * s * Math.sin(Math.PI * (0.08 + t * 0.88)) ** 0.8 + 1;
      lf += `M${f(px - (dy / L) * ll + (dx / L) * ll * 0.5)} ${f(py + (dx / L) * ll + (dy / L) * ll * 0.5)}L${f(px)} ${f(py)}L${f(px + (dy / L) * ll + (dx / L) * ll * 0.5)} ${f(py - (dx / L) * ll + (dy / L) * ll * 0.5)}`;
    }
    k.line(`M${x0} ${y0}Q${f(cx)} ${f(cy)} ${x1} ${y1}`, shade(col, -0.2), 2 * s);
    k.line(lf, col, 2.2 * s);
    if (!night) k.line(lf, '#ffffff', 0.5 * s, 0.25, ' transform="translate(0 -.6)"');   // the silver fern's pale underside showing at the edges
  };
  frondAt(404, 60, 300, 120, [10, -40], 1, frond);
  frondAt(404, 120, 320, 200, [0, -30], 0.85, frondL);
  frondAt(404, 30, 340, 12, [-10, -30], 0.7, frondL);
  frondAt(-6, 420, 70, 470, [0, -40], 0.75, frond);
  // a little fiddlehead uncurling by the boardwalk, tiny fungi in the litter
  k.line('M330 494q-2 -16 6 -20q8 -2 6 6q-2 6 -8 2', night ? '#22322a' : '#7aa04e', 2.4);
  for (let i = 0; i < 5; i++) k.raw(dot(20 + i * 16 + Jr(5), 506 + Jr(4), 2 + rnd() * 1.4, night ? '#4a4038' : '#d9c48a', 0.9));
}

const SCENES = {
  hokkaido_marsh: [hokkaidoBack, hokkaidoFront],
  andes_antpitta_farm: [andesBack, andesFront],
  nz_sanctuary_island: [nzBack, nzFront],
};

/** Where each bird of the place stands in its wilderness (fractions of the design box; see the header). */
const px = (x, y, w, flip) => ({ x: x / W, y: y / H, w: w / W, ...(flip ? { flip: true } : {}) });
export const WILD_SPOTS = {
  hokkaido_marsh: {
    ural_owl: px(66, 224, 84),               // on the elm's long limb
    red_crowned_crane: px(156, 344, 120),    // out on the snowfield
    crested_kingfisher: px(312, 310, 70, true),   // on the low birch branch over the water
    whooper_swan: px(234, 412, 104),         // on the open water (right of the crane, so its "?" stays clear of the crane's legs)
    stellers_sea_eagle: px(322, 424, 100, true),  // on the drift ice
    blakistons_fish_owl: px(88, 446, 110),   // on the snowy rock by the stream
  },
  andes_antpitta_farm: {
    andean_cock_of_the_rock: px(128, 248, 104),        // on the big tree's mossy limb
    plate_billed_mountain_toucan: px(298, 186, 96, true), // high on the right-hand tree
    sword_billed_hummingbird: px(214, 318, 92),         // at the passionflower vine
    marvelous_spatuletail: px(92, 372, 96),              // under the feeder on the limb
    giant_antpitta: px(206, 450, 100),                   // on the trail, at the worm spot
    jocotoco_antpitta: px(330, 458, 96, true),           // at the edge of the bamboo
  },
  nz_sanctuary_island: {
    kaka: px(124, 276, 96),                  // on the pōhutukawa's long branch
    hihi: px(332, 312, 84, true),            // at the sugar-water feeder on its post
    takahe: px(232, 380, 104, true),         // grazing in the clearing
    kea: px(304, 462, 96, true),             // on the rock
    north_island_brown_kiwi: px(180, 470, 92),   // in the leaf litter
    kakapo: px(70, 458, 100),                // by the track under the bush
  },
};
/** Where the legend's sign goes before it is named: in the near reeds, under the feeder limb, in the leaf litter. */
export const WILD_Q = {
  hokkaido_marsh: { x: 86 / W, y: 288 / H },        // eyes in the elm's shadow (the splash on the bank below goes with them)
  andes_antpitta_farm: { x: 118 / W, y: 296 / H },  // a whirr of wings under the limb, by the feeder's wire
  nz_sanctuary_island: { x: 92 / W, y: 418 / H },   // by the chews on the flax (the prints cross the track beside them)
};

/** The legend's sign before it is named, drawn in the scene's own coordinates (a full-box svg laid over the land, under the
 *  near frame) so it sits exactly on its branch or bank: '' where the place has none (the porch screen then uses its small
 *  sign by the "?"). Hokkaido: the fish owl's big eyes shining out of the elm's shadow, and on the snow at the stream's
 *  edge the splash and the scattered scales where it took a fish. New Zealand: the kākāpō's chews and its X-shaped prints. */
export function wildSignSVG(expeditionId, { timeOfDay = 'day' } = {}) {
  const night = timeOfDay === 'night', dusk = timeOfDay === 'dusk';
  let g = '';
  if (expeditionId === 'hokkaido_marsh') {
    const u = 'ws' + (++UID).toString(36);
    g += `<defs><filter id="${u}b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter></defs>`;
    // up in the elm, on the low limb: a deep shadow and two big round eyes, set wide
    g += `<ellipse cx="86" cy="290" rx="17" ry="15" fill="#1d1820" opacity="${night ? 0.8 : dusk ? 0.6 : 0.42}" filter="url(#${u}b)"/>`;
    g += `<g class="pb-wq-eyes2">${[78.6, 92.4].map(x => `<circle cx="${x}" cy="287" r="3.9" fill="#ffc21a"/><circle cx="${x}" cy="287" r="1.9" fill="#1d1612"/><circle cx="${x - 1.1}" cy="285.9" r=".7" fill="#fff8e0"/>`).join('')}</g>`;
    // the splash at the water's edge below, and silver fish scales flicked over the snow
    const rip = night ? '#9fb0d0' : '#ffffff';
    g += `<g fill="none" stroke="${rip}" stroke-linecap="round"><ellipse cx="150" cy="402" rx="13" ry="3" stroke-width="1.5" opacity=".9"/><ellipse cx="150" cy="402" rx="23" ry="5.2" stroke-width="1.1" opacity=".55"/><path d="M142 396l-3 -7M148 394l-1 -9M155 395l3 -8M160 398l5 -5" stroke-width="1.5" opacity=".95"/></g>`;
    g += [[118, 428, -20], [126, 433, 30], [134, 427, 10], [142, 435, -40], [149, 429, 60], [130, 439, -10], [154, 437, 20], [112, 435, 45], [138, 442, 70]]
      .map(([x, y, r]) => `<path d="M${x - 3.2} ${y}q3.2 -3.2 6.4 0q-3.2 1.8 -6.4 0z" transform="rotate(${r} ${x} ${y})" fill="${night ? '#a9b6cc' : '#b9c8d6'}" stroke="${night ? '#5e6a80' : '#6f8096'}" stroke-width=".6"/>`).join('');
  }
  if (expeditionId === 'nz_sanctuary_island') {
    // the kākāpō's sign, not the kiwi's: its "chews" (wads of chewed fibre left hanging on a flax blade) in the litter, and a
    // trail of its big pigeon-toed X-shaped prints (two toes forward, two back) across the track
    const leaf = night ? '#1e3020' : '#4d7a3e', chew = night ? '#8a8676' : '#ede2c4', chewD = night ? '#5e5a4e' : '#b8a984';
    g += `<path d="M84 452Q86 430 96 412M90 452Q96 434 112 422M78 452Q74 436 66 426" fill="none" stroke="${leaf}" stroke-width="3.4" stroke-linecap="round"/>`;
    for (const [x, y, r] of [[95, 418, 4], [108, 425, 3.4], [69, 430, 3.6]]) g += `<ellipse cx="${x}" cy="${y + r * 0.8}" rx="${r}" ry="${r * 1.1}" fill="${chew}" stroke="${chewD}" stroke-width=".6"/><path d="M${x - r * 0.6} ${y}q${r * 0.3} ${r * 0.8} ${r * 0.1} ${r * 1.6}M${x + r * 0.5} ${y + 0.4}q${-r * 0.4} ${r * 0.7} 0 ${r * 1.5}" fill="none" stroke="${chewD}" stroke-width=".5"/>`;
    const ink = night ? '#14120e' : '#5e4528';
    const print = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})" fill="none" stroke="${ink}" stroke-width="1.5" stroke-linecap="round" opacity="${night ? 0.6 : 0.75}"><path d="M0 0L-2.6 -5.6M0 0L2.6 -5.6M0 0L-2 3.6M0 0L2 3.6"/></g>`;
    g += [[118, 452, 72], [128, 444, 64], [140, 449, 72], [151, 441, 64], [163, 446, 72], [174, 438, 64], [186, 443, 72], [198, 435, 64]].map(p => print(...p)).join('');
  }
  if (!g) return '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" class="pb-wq-scene" aria-hidden="true">${g}</svg>`;
}

/** The wilderness behind the birds ('back') or in front of them ('front'). */
export function wildernessSVG(expeditionId, { timeOfDay = 'day', layer = 'back' } = {}) {
  const tod = ['dawn', 'day', 'dusk', 'night'].includes(timeOfDay) ? timeOfDay : 'day';
  const pair = Object.prototype.hasOwnProperty.call(SCENES, expeditionId) ? SCENES[expeditionId] : null;
  const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" class="wild-${layer === 'front' ? 'front' : 'back'}" aria-hidden="true"`;
  if (!pair) return `${open}></svg>`;
  const u = 'wd' + (++UID).toString(36);
  const k = kit(`${expeditionId}:${layer}:${tod === 'night' ? 'n' : 'd'}`, u);
  if (layer === 'front') { pair[1](k, tod); wash(k, tod, true); }
  else {
    pair[0](k, tod);
    wash(k, tod);
    // paper grain
    k.defs.push(`<filter id="${u}g" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="7" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .2  0 0 0 0 .15  0 0 0 0 .12  0 0 0 .8 -.34"/></filter>`);
    k.raw(`<rect width="${W}" height="${H}" filter="url(#${u}g)" opacity="${tod === 'night' ? 0.12 : 0.18}"/>`);
  }
  const { defs, body } = k.out();
  return `${open} data-expedition="${expeditionId}" data-time="${tod}"><defs>${defs}</defs>${body}</svg>`;
}
