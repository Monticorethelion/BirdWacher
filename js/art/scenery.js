// Porchlight Birds — porch and region backdrops.
// Torn- and cut-paper collage views from a porch, one per region, in four colour moods.
//
//   backdropSVG(regionId, { timeOfDay = 'day', porch = true, rail = true, items, hooks, lights, lamps })
//       -> full-bleed SVG string (viewBox 390x560, width/height 100%, preserveAspectRatio
//          "xMidYMax slice": the porch floor always stays at the bottom, the sky is what gets cropped).
//          porch:false gives only the regional view (the ground carries on to the bottom edge).
//   porchSVG({ regionId, timeOfDay, rail = true, items, hooks, lights, lamps })
//       -> the porch foreground alone on a transparent background, same viewBox, so it can be
//          layered over a backdrop drawn with porch:false.
//
//   items: [{ id, spot }]  what is placed on the porch (spot = 'feeder' or a porch spot index).
//          The porch then draws ONLY the hardware those items need: a screw hook (or a hook on a
//          chain) over each hanging item, the long chains of a porch swing, and a warm pool of light
//          under each lantern at dusk and night. With no items the beam is bare.
//   hooks: [spotIndex]     alternative to items: draw just these beam hooks.
//   lamps: [{ x, y, r? }]  extra pools of lamplight on the boards (fractions of the design box).
//   lights: string lights pinned along the beam face; default on at dusk and night.
//
// The view is composed as a calm stage: two or three big regional shapes (a tree, a lighthouse, a
// butte...) sit on the LEFT and along the horizon, while the right-hand middle, behind the feeder
// bracket, is open sky over a quiet distant band so the feeder always reads. Below the horizon there
// are only a couple of broad paper bands.
//
//   PORCH_ANCHORS -> every useful point as fractions of the 390x560 design box:
//       feederHook {x,y}         where the feeder's hanging ring goes
//       hooks[6] {x,y,chain}     beam hook for a hanging item in porch spot i (chain = hangs lower)
//       floor[6] {x,y,row}       where the base of a standing item in porch spot i goes
//                                (row 1 = front row, spots 0-2; row 0 = back row, spots 3-5, drawn smaller)
//       railTop, floorTop, floorMid, horizon, beam   heights
//   porchPlacement(itemId, spot, { width })
//       -> { mount: 'hang' | 'floor', left, top, width, height, z, anchor, scale, row }: the item's
//          square box as fractions of the design box. Width defaults to a per-item size (a porch swing
//          is human-sized, toys are small, the back row is smaller), so pass no width unless you
//          really mean to. Slots are laid out so that no two standing pieces overlap and hanging
//          things never reach the furniture, whatever is placed where. Put z into z-index.
//   DESIGN_BOX_CSS -> inline style for an overlay element that covers exactly the design box under
//          "xMidYMax slice", whatever the container's shape; position items inside it with
//          left/top/width in % from porchPlacement().
//          The container needs `position:relative; overflow:hidden; container-type:size`.
//   ITEM_SCALE, TIMES_OF_DAY, SCENERY_REGIONS
//
// Everything is deterministic (seeded per region), self-contained, ids unique per call.

import { ITEM_MOUNT, ITEM_ANCHOR } from './items.js';

const W = 390, H = 560;
const RAIL_Y = 344, FLOOR_Y = 428;
const BEAM_Y = 41;                  // underside of the roof beam
const POST_X = 350, POST_W = 18;    // corner post
const FEEDER_HOOK = [290, 172];
// beam hooks per porch spot: four short screw hooks and two on chains (spots 3 and 4), spread so
// that nothing hanging overlaps its neighbours or the feeder on its bracket
const HOOKS = [[40, 52, 0], [112, 52, 0], [184, 52, 0], [76, 124, 1], [148, 124, 1], [256, 52, 0]];
// floor slots: front row (spots 0-2) and a back row (spots 3-5) standing just in front of the rail.
// The back row's tops stay clear of the hanging zone and the front row's tops stay below the back
// row's feet, so pieces never cover one another.
const FLOOR = [[62, 552, 1], [196, 553, 1], [328, 552, 1], [104, 440, 0], [204, 441, 0], [304, 440, 0]];
const BACK_SCALE = 0.8, FRONT_MAX = 0.31, BACK_MAX = 0.24;
const SWING = { width: 0.42, seat: 422 }; // the porch swing: seat bottom just above the boards
let UID = 0;

export const TIMES_OF_DAY = ['dawn', 'day', 'dusk', 'night'];
export const SCENERY_REGIONS = ['eastern_backyard', 'pacific_coast', 'desert_canyon', 'english_hedgerow', 'rainforest_lodge', 'outback_station'];

/** Default placed width of each item, as a fraction of the design-box width (front row). */
export const ITEM_SCALE = {
  // feeders (on the bracket)
  tray_feeder: 0.3, tube_feeder: 0.29, hopper_feeder: 0.3, suet_cage: 0.27, nectar_feeder: 0.28, fruit_spike: 0.27,
  // standing furniture and toys
  rocking_chair: 0.31, flower_box: 0.27, bird_bath: 0.26, lantern: 0.22, rain_barrel: 0.25, potted_fern: 0.22,
  trellis: 0.3, welcome_mat: 0.29, pinwheel: 0.21, dust_bath: 0.26, nest_box: 0.21,
  // hanging
  porch_swing: SWING.width, wind_chime: 0.2, mirror_bell: 0.17, rope_perch: 0.2, pinecone_puzzle: 0.17, mini_swing: 0.19, wool_ball: 0.16,
};

const fr = ([x, y]) => ({ x: x / W, y: y / H });
/** Fractions of the design box (x of 390, y of 560). */
export const PORCH_ANCHORS = {
  horizon: 0.38,                 // roughly where the regional scenery ends
  railTop: RAIL_Y / H,           // birds can stand along the top of the railing
  floorTop: FLOOR_Y / H,         // far edge of the porch boards
  floorMid: (FLOOR_Y + 66) / H,  // a good baseline for things standing on the boards
  beam: BEAM_Y / H,              // underside of the roof beam
  feederHook: fr(FEEDER_HOOK),   // the iron bracket on the corner post
  postHook: fr(FEEDER_HOOK),     // (older name for feederHook)
  hooks: HOOKS.map(([x, y, chain]) => ({ x: x / W, y: y / H, chain: !!chain })),
  floor: FLOOR.map(([x, y, row]) => ({ x: x / W, y: y / H, row })),
};

/** Overlay box that matches the SVG's "xMidYMax slice" design box inside any container. */
export const DESIGN_BOX_CSS = `position:absolute;left:50%;bottom:0;width:max(100%, calc(100cqh * ${W} / ${H}));aspect-ratio:${W}/${H};transform:translateX(-50%);pointer-events:none`;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Where an item's square box goes on the porch (fractions of the design box). */
export function porchPlacement(itemId, spot = 0, { width } = {}) {
  const feeder = spot === 'feeder';
  const mount = feeder ? 'hang' : (ITEM_MOUNT[itemId] || 'floor');
  const a = ITEM_ANCHOR[itemId] || (mount === 'hang' ? { x: 0.5, y: 0.054 } : { x: 0.5, y: 0.9 });
  const i = feeder ? 0 : ((Number(spot) | 0) % 6 + 6) % 6;
  let w = width ?? ITEM_SCALE[itemId] ?? (feeder ? 0.3 : mount === 'hang' ? 0.18 : 0.25);
  let pt, z, row = null, chain = null;
  if (feeder) { pt = PORCH_ANCHORS.feederHook; z = 3; }
  else if (itemId === 'porch_swing') {
    // human-sized: hangs low on long chains from its beam hook, seat just above the far boards
    const hx = clamp(HOOKS[i][0], 92, 262), wpx = w * W;
    const ringY = SWING.seat - (96 - (ITEM_ANCHOR.porch_swing?.y ?? 0.03) * 120) / 120 * wpx;
    pt = { x: hx / W, y: ringY / H }; z = 3; chain = { x: hx / W, y: BEAM_Y / H };
  } else if (mount === 'hang') {
    const h = PORCH_ANCHORS.hooks[i]; pt = h; z = h.chain ? 2 : 1;
  } else {
    const fl = PORCH_ANCHORS.floor[i]; pt = fl; row = fl.row;
    if (width == null) w = fl.row ? Math.min(w, FRONT_MAX) : Math.min(w * BACK_SCALE, BACK_MAX);
    z = fl.row ? 5 : 4;
  }
  const height = w * W / H;
  return {
    mount, width: w, height, row, z, chain,
    left: pt.x - a.x * w,
    top: pt.y - a.y * height,
    scale: w / 0.25,
    anchor: { x: pt.x, y: pt.y },
  };
}

// ───────────────────────── colour ─────────────────────────
const f = (n) => String(Math.round(n * 10) / 10);
function rngFrom(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function hex2rgb(h) {
  h = h.replace('#', '');
  if (h.length === 3) h = [...h].map((x) => x + x).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a, b, t) {
  const A = hex2rgb(a), B = hex2rgb(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

// How each time of day stains the paper, and the sky (top -> horizon).
const MOOD = {
  dawn: { c1: '#f6b9a4', a1: 0.18, c2: '#8a86c4', a2: 0.08, sky: ['#b3bfe0', '#d6c2d8', '#f4cdb9', '#fde3b8'], cloud: '#fbe6dc', glow: '#fff1c9' },
  day: { c1: '#ffffff', a1: 0, c2: '#ffffff', a2: 0, sky: null, cloud: '#fdfaf0', glow: '#fff6d8' },
  dusk: { c1: '#e0805a', a1: 0.2, c2: '#4a3a6a', a2: 0.14, sky: ['#6a5a92', '#a46a8c', '#e0907a', '#f6c486'], cloud: '#f4b49a', glow: '#ffd27a' },
  night: { c1: '#1b2550', a1: 0.48, c2: '#0f1530', a2: 0.22, sky: ['#121a3c', '#1a2550', '#24336c', '#33447e'], cloud: '#3a4a86', glow: '#ffe9a8' },
};

const REGION = {
  eastern_backyard: { hz: 214, sunX: 314, sunY: 92, dawnX: 216, duskX: 214, sky: ['#8fbfe0', '#aed3ea', '#c9e3f0', '#e3f1f2'], skyMix: null, clouds: 2,
    porch: { paint: '#f6efe0', wood: '#c69a6c', trim: 'scallop' } },
  pacific_coast: { hz: 206, sky: ['#9fb9c2', '#b7cdd2', '#cddcdc', '#e2eae6'], skyMix: ['#b9c6c6', 0.28], clouds: 2, sunX: 314, sunY: 92, duskX: 214, dawnX: 210,
    porch: { paint: '#8fa9b0', wood: '#a99a86', trim: 'shingle' } },
  desert_canyon: { hz: 226, sky: ['#7fb9d9', '#a6d0e2', '#d3e3da', '#f4e3c4'], skyMix: ['#f0b98a', 0.08], clouds: 1, sunX: 314, sunY: 92, duskX: 214, dawnX: 212,
    porch: { paint: '#d98a5c', wood: '#c9a070', trim: 'viga' } },
  english_hedgerow: { hz: 208, sky: ['#93bfdd', '#b3d3e6', '#cfe3ec', '#e9f1ea'], skyMix: null, clouds: 3, sunX: 314, sunY: 92, dawnX: 210, duskX: 214,
    porch: { paint: '#9dbb9a', wood: '#bf9a72', trim: 'thatch' } },
  rainforest_lodge: { hz: 204, sunX: 314, sunY: 92, dawnX: 210, duskX: 214, sky: ['#8fcfc6', '#b3dfcf', '#d3ecd3', '#eef4d3'], skyMix: ['#bfe3c9', 0.12], clouds: 2,
    porch: { paint: '#8a5f3f', wood: '#a87850', trim: 'palm' } },
  outback_station: { hz: 222, sky: ['#6fb3df', '#98cbe6', '#c6e0e6', '#f3e2c6'], skyMix: ['#f2b68a', 0.06], clouds: 1, sunX: 314, sunY: 92, dawnX: 210, duskX: 214,
    porch: { paint: '#b9a48a', wood: '#b88860', trim: 'tin' } },
};

// ───────────────────────── paper kit ─────────────────────────
function kit(seed, tod) {
  const rnd = rngFrom(seed);
  const m = MOOD[tod];
  const uid = `pbs${++UID}`;
  const defs = [];
  let o = [];
  let np = 0;
  const glows = {};
  const J = (a) => (rnd() - 0.5) * 2 * a;
  const T = (c) => (c[0] === '#' ? mix(mix(c, m.c1, m.a1), m.c2, m.a2) : c);
  const dstr = (pts, smooth) => {
    if (!smooth) return 'M' + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join('L') + 'Z';
    const n = pts.length; let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      const c1 = p1[2] ? p1 : [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = p2[2] ? p2 : [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
    }
    return d + 'Z';
  };
  const put = (d, fill, opt = {}) => {
    let s = '';
    if (opt.sh !== false) s += `<path d="${d}" transform="translate(${opt.sx ?? 1.4} ${opt.sy ?? 2.2})" fill="#1f1820" opacity="${opt.so ?? 0.15}"/>`;
    s += `<path d="${d}" fill="${opt.raw ? fill : T(fill)}"${opt.o ? ` opacity="${opt.o}"` : ''}/>`;
    o.push(s);
  };
  const k = {
    rnd, J, T, tod, m, uid,
    /** torn paper strip filling everything below yFn(x); pale ripped rim along the top */
    torn(yFn, fill, opt = {}) {
      const top = [], rim = [];
      const jag = opt.jag ?? 1.4, step = opt.step || 6;
      for (let x = -8; x <= W + 8; x += step) {
        const y = yFn(x) + J(jag);
        top.push([x + J(1), y]);
        rim.push([x + J(1.4), y - (opt.rimW ?? 2.2) * (0.25 + rnd() * 1.0 + (rnd() < 0.1 ? 1.3 : 0))]);
      }
      const bot = opt.bottom ?? H + 6;
      const close = (pts) => 'M' + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join('L') + `L${W + 8} ${bot}L-8 ${bot}Z`;
      const col = opt.raw ? fill : T(fill);
      let s = '';
      if (opt.sh !== false && !opt.o) s += `<path d="${close(rim)}" transform="translate(1.5 -3)" fill="#1f1820" opacity="${opt.so ?? 0.11}"/>`;
      if (opt.rim !== false) s += `<path d="${close(rim)}" fill="${mix(col, tod === 'night' ? '#8d9bd0' : '#fffaf0', tod === 'night' ? 0.2 : 0.45)}"${opt.o ? ` opacity="${opt.o}"` : ''}/>`;
      s += `<path d="${close(top)}" fill="${col}"${opt.o ? ` opacity="${opt.o}"` : ''}/>`;
      o.push(s);
    },
    /** cut shape; points flagged [x,y,1] are sharp when smooth */
    cut(pts, fill, opt = {}) {
      const j = opt.jit ?? 0.7;
      put(dstr(pts.map((p) => [p[0] + J(j), p[1] + J(j), p[2]]), opt.smooth !== false), fill, opt);
    },
    poly(pts, fill, opt = {}) { k.cut(pts, fill, { ...opt, smooth: false }); },
    /** lumpy hand-cut blob */
    blob(cx, cy, rx, ry, fill, opt = {}) {
      const n = opt.n || 10, pts = [], off = rnd() * 6.28, jit = opt.lump ?? 0.1;
      for (let i = 0; i < n; i++) {
        const a = off + (i / n) * Math.PI * 2, q = 1 + J(jit);
        pts.push([cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q]);
      }
      put(dstr(pts, true), fill, opt);
    },
    rect(x, y, w, h, fill, opt) { k.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill, opt); },
    line(pts, stroke, w = 1.2, opt = {}) {
      let d;
      if (opt.smooth) {
        d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
        for (let i = 0; i < pts.length - 1; i++) {
          const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
          d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
        }
      } else d = 'M' + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join('L');
      const col = opt.raw ? stroke : T(stroke);
      const a = ` fill="none" stroke-linecap="${opt.cap || 'round'}" stroke-linejoin="round"`;
      let s = '';
      if (opt.sh) s += `<path d="${d}" transform="translate(1.4 2.2)" stroke="#1f1820" stroke-width="${w}" opacity=".15"${a}/>`;
      s += `<path d="${d}" stroke="${col}" stroke-width="${w}"${opt.dash ? ` stroke-dasharray="${opt.dash}"` : ''}${opt.o ? ` opacity="${opt.o}"` : ''}${a}/>`;
      o.push(s);
    },
    dot(x, y, r, fill, opt = {}) { o.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${opt.raw ? fill : T(fill)}"${opt.o ? ` opacity="${opt.o}"` : ''}/>`); },
    raw(s) { o.push(s); },
    def(s) { defs.push(s); },
    pat(kind, c1, c2, s = 8, ang = 0) {
      const pid = `${uid}p${np++}`;
      c1 = T(c1); c2 = T(c2);
      let body = `<rect width="${s}" height="${s}" fill="${c1}"/>`;
      if (kind === 'gingham') body += `<rect width="${s / 2}" height="${s}" fill="${c2}" opacity=".5"/><rect width="${s}" height="${s / 2}" fill="${c2}" opacity=".5"/>`;
      else if (kind === 'dots') body += `<circle cx="${s / 2}" cy="${s / 2}" r="${f(s * 0.18)}" fill="${c2}"/>`;
      else body += `<rect width="${s / 2}" height="${s}" fill="${c2}"/>`;
      defs.push(`<pattern id="${pid}" width="${s}" height="${s}" patternUnits="userSpaceOnUse"${ang ? ` patternTransform="rotate(${ang})"` : ''}>${body}</pattern>`);
      return `url(#${pid})`;
    },
    /** warm light that ignores the time-of-day stain (windows, bulbs, moon): a soft radial glow
     *  that fades to nothing, never a hard disc */
    glow(x, y, r, col = m.glow, o1 = 0.3) {
      const key = col + '|' + o1;
      let id = glows[key];
      if (!id) {
        id = glows[key] = `${uid}r${Object.keys(glows).length}`;
        defs.push(`<radialGradient id="${id}"><stop offset="0" stop-color="${col}" stop-opacity="${o1}"/><stop offset=".45" stop-color="${col}" stop-opacity="${f(o1 * 0.45 * 100) / 100}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`);
      }
      o.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="url(#${id})"/>`);
    },
    lit: tod === 'night' || tod === 'dusk',
    out: () => ({ defs: defs.join(''), body: o.join('') }),
  };
  return k;
}

// ───────────────────────── sky ─────────────────────────
function star(x, y, r, rot) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = (rot + i * 36 - 90) * Math.PI / 180, q = i % 2 ? r * 0.45 : r;
    d += `${i ? 'L' : 'M'}${f(x + Math.cos(a) * q)} ${f(y + Math.sin(a) * q)}`;
  }
  return d + 'Z';
}

function sky(k, R) {
  const { tod, m, rnd, J } = k;
  let cols = m.sky || R.sky;
  if (R.skyMix && tod !== 'night') cols = cols.map((c) => mix(c, R.skyMix[0], R.skyMix[1] * (tod === 'day' ? 0 : 1.6)));
  const hz = R.hz;
  // one smooth wash of sky paper, then two low-contrast torn sheets so it still feels cut and layered
  const gid = `${k.uid}sky`;
  k.def(`<linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="${hz + 30}" gradientUnits="userSpaceOnUse">${cols.map((c, i) => `<stop offset="${f(i / (cols.length - 1) * 100) / 100}" stop-color="${c}"/>`).join('')}</linearGradient>`);
  k.raw(`<rect x="-8" y="-8" width="${W + 16}" height="${H + 16}" fill="url(#${gid})"/>`);
  [0.5, 0.8].forEach((t, i) => {
    const ph = rnd() * 6, amp = 4 + rnd() * 3;
    k.torn((x) => hz * t + Math.sin(x / 80 + ph) * amp, mix(cols[i + 2], cols[i + 1], 0.25), { raw: true, jag: 1.6, rimW: 1.4, so: 0.04, o: 0.5 });
  });
  // sun / moon
  if (tod === 'night') {
    for (let i = 0; i < 30; i++) {
      const x = rnd() * W, y = 50 + rnd() * (hz - 70), big = i % 5 === 0;
      if (big) k.raw(`<path d="${star(x, y, 3.6 + rnd() * 2.2, rnd() * 72)}" fill="#fdf3c9" opacity="${f(0.8 + rnd() * 0.2)}"/>`);
      else k.dot(x, y, 0.8 + rnd() * 0.9, '#fdf6dc', { raw: true, o: 0.55 + rnd() * 0.4 });
    }
    const mx = (R.sunX || 282) - 8, my = R.sunY || 80;
    k.glow(mx + 4, my, 62, '#dfe6ff', 0.32);
    k.raw(`<path d="M${mx + 6} ${my - 24}A25 25 0 1 0 ${mx + 24} ${my + 8}A19.5 19.5 0 1 1 ${mx + 6} ${my - 24}Z" transform="translate(1.6 2.6)" fill="#0a0f26" opacity=".35"/>`
      + `<path d="M${mx + 6} ${my - 24}A25 25 0 1 0 ${mx + 24} ${my + 8}A19.5 19.5 0 1 1 ${mx + 6} ${my - 24}Z" fill="#fbf1cf"/>`);
  } else if (tod === 'day') {
    const sx = R.sunX || 290, sy = R.sunY || 66;
    k.glow(sx, sy, 64, '#fff7d6', 0.6);
    for (let i = 0; i < 12; i++) {
      const a = (i * 30 + 8) * Math.PI / 180, r1 = 29, r2 = 37 + (i % 2) * 5;
      k.cut([[sx + Math.cos(a - 0.1) * r1, sy + Math.sin(a - 0.1) * r1, 1], [sx + Math.cos(a) * r2, sy + Math.sin(a) * r2, 1], [sx + Math.cos(a + 0.1) * r1, sy + Math.sin(a + 0.1) * r1, 1]], '#f8d77a', { sh: false, raw: true, smooth: false, jit: 0.4 });
    }
    k.blob(sx, sy, 23, 23, '#fbe08a', { raw: true, lump: 0.03, n: 12 });
  } else if (tod === 'dawn') {
    const sx = R.dawnX || 96, sy = hz - 22;
    k.glow(sx, sy, 96, '#fff3cf', 0.7);
    k.blob(sx, sy, 26, 26, '#fff0b8', { raw: true, lump: 0.03, n: 12 });
  } else {
    const sx = R.duskX || 286, sy = hz - 34;
    k.glow(sx, sy, 110, '#ffc56e', 0.6);
    k.blob(sx, sy, 32, 32, '#fb9a4b', { raw: true, lump: 0.03, n: 12 });
    k.blob(sx - 3, sy - 3, 24, 24, '#fdb45c', { raw: true, lump: 0.04, n: 12, sh: false });
  }
  // clouds: a couple of torn white scraps, kept to the upper left so the feeder side stays open
  const n = tod === 'night' ? Math.min(1, R.clouds) : R.clouds;
  for (let i = 0; i < n; i++) {
    const cx = 40 + i * 120 + rnd() * 40, cy = 64 + rnd() * (hz * 0.25), w = 40 + rnd() * 26, h = 8 + rnd() * 5;
    const pts = [];
    for (let j = 0; j <= 9; j++) pts.push([cx - w + (2 * w * j) / 9, cy + h * 0.5 + J(1.2), 1]);
    for (let j = 9; j >= 0; j--) { const t = j / 9; pts.push([cx - w + 2 * w * t + J(3), cy - h * (0.3 + 1.5 * Math.sin(Math.PI * t) * (0.6 + rnd() * 0.5))]); }
    k.cut(pts, m.cloud, { raw: true, o: tod === 'night' ? 0.5 : 0.92, so: 0.08, jit: 0.2 });
  }
}

// paper tooth: a light grain + a few fibres. Kept faint so colours stay clean.
function fibres(k, n = 36) {
  const g = `${k.uid}g`;
  k.def(`<filter id="${g}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">`
    + `<feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="7" result="fine"/>`
    + `<feColorMatrix in="fine" type="matrix" values="0 0 0 0 .2  0 0 0 0 .15  0 0 0 0 .12  0 0 0 .8 -.34"/></filter>`);
  k.raw(`<rect x="0" y="0" width="${W}" height="${H}" filter="url(#${g})" opacity="${k.tod === 'night' ? 0.14 : 0.2}"/>`);
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = k.rnd() * W, y = k.rnd() * H, a = k.rnd() * Math.PI, l = 3 + k.rnd() * 7, w = i % 3 === 0;
    s += `<path d="M${f(x)} ${f(y)}q${f(Math.cos(a) * l * 0.5 + 1)} ${f(Math.sin(a) * l * 0.5 - 1)} ${f(Math.cos(a) * l)} ${f(Math.sin(a) * l)}" fill="none" stroke="${w ? '#3b2f2a' : '#fffaf0'}" stroke-width=".6" opacity="${w ? 0.07 : 0.16}" stroke-linecap="round"/>`;
  }
  k.raw(s);
}

// ───────────────────────── scenery pieces ─────────────────────────
const bumps = (x, period, amp, ph = 0) => -Math.abs(Math.sin((x + ph) / period * Math.PI)) * amp;

function fir(k, x, base, h, w, col, tiers = 5) {
  const L = [], Rr = [];
  for (let i = 0; i < tiers; i++) {
    const t1 = (i + 1) / tiers;
    const y1 = base - h + h * t1 * 0.94, wOut = w * (0.22 + 0.78 * t1), wIn = w * (0.1 + 0.5 * t1);
    if (i === 0) L.push([x, base - h, 1]);
    L.push([x - wOut + k.J(1.5), y1 + k.J(1.5), 1]); L.push([x - wIn, y1 - h * 0.035, 1]);
    Rr.unshift([x + wOut + k.J(1.5), y1 + k.J(1.5), 1]); Rr.unshift([x + wIn, y1 - h * 0.035, 1]);
  }
  k.rect(x - w * 0.09, base - h * 0.12, w * 0.18, h * 0.14, '#5b4433', { sh: false });
  k.cut([...L, ...Rr], col, { smooth: false, jit: 0.5 });
}

function saguaro(k, x, base, s, col = '#5f9163') {
  const st = (pts, w) => {
    k.line(pts, col, w, { sh: true, smooth: true });
    k.line(pts, mix(col, '#fffaf0', 0.3), w * 0.16, { smooth: true, o: 0.7, dash: `${f(5 * s)} ${f(4 * s)}` });
  };
  st([[x, base], [x + 1 * s, base - 110 * s]], 17 * s);
  st([[x - 3 * s, base - 46 * s], [x - 24 * s, base - 50 * s], [x - 26 * s, base - 82 * s]], 11 * s);
  st([[x + 4 * s, base - 62 * s], [x + 22 * s, base - 66 * s], [x + 24 * s, base - 96 * s]], 10 * s);
}

function tuft(k, x, y, s, col) {
  for (const a of [-50, -20, 8, 36]) k.line([[x, y], [x + Math.sin(a * Math.PI / 180) * 7 * s, y - Math.cos(a * Math.PI / 180) * 8 * s]], col, 1.2, {});
}

function windowGlow(k, x, y, w, h, frame = '#5b4a44') {
  if (k.lit) { k.glow(x + w / 2, y + h / 2, Math.max(w, h) * 2, k.m.glow, k.tod === 'night' ? 0.55 : 0.35); k.rect(x, y, w, h, '#ffe39a', { raw: true, sh: false, jit: 0.3 }); } else k.rect(x, y, w, h, '#c3d9de', { sh: false, jit: 0.3 });
  k.line([[x + w / 2, y], [x + w / 2, y + h]], frame, 0.9); k.line([[x, y + h / 2], [x + w, y + h / 2]], frame, 0.9);
}

function fireflies(k, n, col = '#f6f39a') {
  if (!k.lit) return;
  for (let i = 0; i < n; i++) { const x = 20 + k.rnd() * 200, y = 250 + k.rnd() * 80; k.glow(x, y, 7, col, 0.7); k.dot(x, y, 1.3, '#fbf8b0', { raw: true }); }
}

// ───────────────────────── regions ─────────────────────────
// Each region: two or three big shapes, on the left and along the horizon; a quiet right-hand middle
// for the feeder; then a couple of broad, plain bands down to the porch.
const SCENE = {};

SCENE.eastern_backyard = (k, R) => {
  const hz = R.hz;
  k.torn((x) => hz - 18 + bumps(x, 70, 8) + Math.sin(x / 90) * 4, '#a9c9a4', { jag: 1.1 });
  k.torn((x) => hz + 2 + Math.sin(x / 120 + 2) * 5, '#93bd7a', { jag: 1.2 });
  // a little red barn far off on the left
  const bx = 124;
  k.rect(bx, hz - 30, 44, 34, '#c8553d', { jit: 0.5 });
  k.poly([[bx - 6, hz - 28], [bx + 22, hz - 48], [bx + 50, hz - 28]], '#5b4a44', { jit: 0.5 });
  k.rect(bx + 16, hz - 16, 12, 20, '#f4ead5', { sh: false, jit: 0.3 });
  k.line([[bx + 16, hz - 16], [bx + 28, hz + 4]], '#c8553d', 1.2); k.line([[bx + 28, hz - 16], [bx + 16, hz + 4]], '#c8553d', 1.2);
  // picket fence: one clean run across the lawn, low enough to sit under the feeder
  k.torn((x) => hz + 40 + Math.sin(x / 140 + 1) * 4, '#8ab86e', { jag: 1.2 });
  for (let x = 4; x < W + 10; x += 16) k.poly([[x, hz + 58], [x + 5, hz + 51], [x + 10, hz + 58], [x + 10, hz + 88], [x, hz + 88]], '#f6efe0', { sh: x % 32 < 16, jit: 0.4, so: 0.1 });
  k.rect(-4, hz + 64, W + 8, 4.5, '#e9dfc8', { sh: false, jit: 0.4 }); k.rect(-4, hz + 78, W + 8, 4.5, '#e9dfc8', { sh: false, jit: 0.4 });
  // the big maple on the left
  k.cut([[44, hz + 100, 1], [54, hz + 20], [46, hz - 40], [70, hz - 40], [68, hz + 20], [78, hz + 100, 1]], '#7a5a44');
  k.line([[64, hz - 14], [94, hz - 36]], '#7a5a44', 6, { sh: true });
  k.blob(30, hz - 88, 64, 52, '#5f8f55', { lump: 0.12 });
  k.blob(98, hz - 104, 54, 44, '#76a565', { lump: 0.12 });
  const leafy = k.pat('dots', '#6b9c5c', '#86b273', 10);
  k.blob(54, hz - 134, 52, 38, leafy, { lump: 0.12 });
  for (const [x, y] of [[20, hz - 62], [80, hz - 124], [118, hz - 92], [46, hz - 104]]) k.blob(x, y, 5, 4, '#d9703f', { sh: false, n: 6 });
  // calm lawn down to the porch
  k.torn((x) => hz + 96 + Math.sin(x / 130 + 3) * 6, '#80ad64', { jag: 1.2 });
  for (const [x, y, c] of [[30, hz + 92, '#fbf6ea'], [118, hz + 94, '#f2c14e'], [220, hz + 92, '#eba59c'], [300, hz + 94, '#fbf6ea'], [362, hz + 92, '#f2c14e']]) { tuft(k, x, y + 2, 0.8, '#5f8f55'); k.dot(x, y - 6, 2.4, c); }
  fireflies(k, 5);
};

SCENE.pacific_coast = (k, R) => {
  const hz = R.hz;
  // far headland with a lighthouse
  k.cut([[-10, hz - 40, 1], [40, hz - 48], [96, hz - 34], [150, hz - 8], [176, hz + 4, 1], [-10, hz + 4, 1]], '#8fa9a6', { sh: false });
  k.poly([[104, hz - 60], [113, hz - 60], [115, hz - 28], [102, hz - 28]], '#f6f1e3', { jit: 0.3 });
  k.rect(103, hz - 50, 11, 5, '#c8553d', { sh: false, jit: 0.2 });
  k.poly([[101, hz - 67], [116, hz - 67], [113, hz - 59], [104, hz - 59]], '#c8553d', { jit: 0.3, sh: false });
  if (k.lit) k.glow(108, hz - 63, 22, k.m.glow, 0.85);
  // sea: two plain bands and a few wave slivers
  k.torn((x) => hz + Math.sin(x / 50) * 0.8, '#6f9fa8', { jag: 0.7, rimW: 1.2 });
  k.cut([[150, hz + 22, 1], [156, hz - 14], [166, hz - 44], [178, hz - 40], [184, hz - 8], [192, hz + 22, 1]], '#4a5a5c', { jit: 1 });
  k.blob(170, hz - 42, 7, 3.4, '#6f8f5b', { sh: false, n: 6 });
  k.torn((x) => hz + 30 + Math.sin(x / 40) * 2, '#5f8f9c', { jag: 1.1 });
  for (const [x, y, w] of [[210, hz + 14, 40], [300, hz + 10, 34], [250, hz + 42, 50]]) k.cut([[x, y, 1], [x + w * 0.5, y - 2.4], [x + w, y, 1], [x + w * 0.5, y + 1.2]], '#eef4ef', { sh: false, o: 0.8, jit: 0.5 });
  // soft mist over the water
  k.torn((x) => hz - 14 + Math.sin(x / 80) * 5, '#f2f4ee', { o: 0.35, rim: false, jag: 2, bottom: hz + 6 });
  // mossy bluff and the dune grass below
  k.torn((x) => hz + 62 + Math.sin(x / 120 + 2) * 6, '#7c9f86', { jag: 1.4 });
  // framing firs on the left
  fir(k, 70, hz + 92, 186, 42, '#4f7566');
  fir(k, 22, hz + 110, 246, 56, '#35594c', 6);
  k.torn((x) => hz + 108 + Math.sin(x / 90 + 4) * 5, '#6b9079', { jag: 1.3 });
  for (const [x, y] of [[140, hz + 104], [250, hz + 100], [340, hz + 104]]) { tuft(k, x, y, 0.9, '#4f7566'); k.dot(x - 3, y - 9, 2.4, '#eba59c'); k.dot(x + 4, y - 10, 2.2, '#eba59c'); }
  if (k.tod !== 'night') for (const [x, y, s] of [[200, 92, 1], [226, 104, 0.7]]) k.line([[x - 8 * s, y - 2 * s], [x - 3 * s, y - 5 * s], [x, y], [x + 3 * s, y - 5 * s], [x + 8 * s, y - 2 * s]], '#4a5a5c', 1.3, { smooth: true });
};

SCENE.desert_canyon = (k, R) => {
  const hz = R.hz;
  // a pale distant mesa line
  const step = (x) => (x < 70 ? -24 : x < 150 ? -40 : x < 215 ? -18 : x < 300 ? -30 : -22);
  k.torn((x) => hz - 6 + step(x) + Math.sin(x / 20) * 1.2, '#e3b89f', { jag: 1.4 });
  // the big striped butte on the left
  const strata = k.pat('stripes', '#c8603f', '#d4744e', 22, 90);
  k.cut([[-10, hz + 14, 1], [6, hz - 44, 1], [22, hz - 60, 1], [28, hz - 112, 1], [96, hz - 118, 1], [104, hz - 100, 1], [140, hz - 96, 1], [146, hz - 54, 1], [174, hz - 40, 1], [190, hz + 14, 1]], strata, { smooth: false, jit: 1.2 });
  k.cut([[28, hz - 112, 1], [96, hz - 118, 1], [104, hz - 100, 1], [100, hz - 60, 1], [72, hz - 42, 1], [50, hz - 62, 1], [34, hz - 60, 1]], '#b5502f', { smooth: false, jit: 1, sh: false, o: 0.45 });
  // desert floor
  k.torn((x) => hz + 6 + Math.sin(x / 100) * 4, '#e6b987', { jag: 1.3 });
  saguaro(k, 318, hz + 20, 0.24);
  k.torn((x) => hz + 54 + Math.sin(x / 140 + 2) * 5, '#dfa973', { jag: 1.3 });
  // one tall saguaro in the left foreground
  saguaro(k, 84, hz + 116, 0.9, '#6b9a68');
  // a prickly pear in fruit
  for (const [x, y, rx, ry] of [[312, hz + 96, 12, 15], [328, hz + 80, 9, 12], [296, hz + 82, 8, 11]]) { k.blob(x, y, rx, ry, '#6fa070', { lump: 0.06, n: 9, so: 0.18 }); k.dot(x - 3, y - 2, 0.8, '#fbf6ea'); k.dot(x + 3, y + 3, 0.8, '#fbf6ea'); }
  for (const [x, y] of [[324, hz + 67], [333, hz + 70], [292, hz + 70]]) k.blob(x, y, 3.2, 3.8, '#d6477a', { n: 6, sh: false });
  k.torn((x) => hz + 108 + Math.sin(x / 120 + 4) * 6, '#d69b66', { jag: 1.3 });
};

SCENE.english_hedgerow = (k, R) => {
  const hz = R.hz;
  k.torn((x) => hz - 30 + Math.sin(x / 80 + 1) * 9, '#b7d3aa', { jag: 1.1 });
  // patchwork hill: three soft fields
  const hill = (x) => hz - 4 - Math.sin((x + 40) / 420 * Math.PI) * 24;
  k.torn(hill, '#9cc47a', { jag: 1.1 });
  const p1 = k.pat('stripes', '#e3cf7a', '#dac46c', 7, 68), p2 = k.pat('stripes', '#a9cf88', '#9cc47a', 8, -30);
  k.poly([[150, hill(150) + 5], [236, hill(236) + 4], [246, hz + 34], [138, hz + 34]], p1, { sh: false, jit: 1 });
  k.poly([[244, hill(244) + 4], [W + 10, hill(W) + 6], [W + 10, hz + 34], [256, hz + 34]], p2, { sh: false, jit: 1 });
  for (const pts of [[[240, hill(240) + 2], [250, hz + 34]], [[146, hill(146) + 3], [136, hz + 34]]]) k.line(pts, '#4f7a4a', 3.2, { dash: '5 2.5' });
  // the thatched cottage on the left
  const cx = 40, cy = hz - 30;
  k.rect(cx + 44, cy - 34, 11, 26, '#b9735a', { jit: 0.4 });
  if (k.tod !== 'night') { k.blob(cx + 54, cy - 46, 7, 5, '#fbf6ea', { o: 0.8, sh: false, n: 7 }); k.blob(cx + 64, cy - 58, 9, 6, '#fbf6ea', { o: 0.65, sh: false, n: 7 }); }
  k.rect(cx, cy, 76, 50, '#f6efe0', { jit: 0.5 });
  windowGlow(k, cx + 8, cy + 24, 13, 13); windowGlow(k, cx + 54, cy + 24, 13, 13);
  k.cut([[cx + 32, cy + 50, 1], [cx + 32, cy + 30], [cx + 39, cy + 25], [cx + 46, cy + 30], [cx + 46, cy + 50, 1]], '#5f9ea0', { sh: false, jit: 0.3 });
  k.cut([[cx - 9, cy + 8, 1], [cx - 2, cy - 14], [cx + 20, cy - 30], [cx + 58, cy - 30], [cx + 80, cy - 14], [cx + 86, cy + 8, 1], [cx + 60, cy + 4], [cx + 38, cy + 10], [cx + 16, cy + 4]], '#c39a62', { jit: 0.6 });
  for (let i = 0; i < 7; i++) k.line([[cx + 4 + i * 11, cy - 12 + Math.abs(3 - i) * 2], [cx + 2 + i * 11.5, cy + 2]], '#a17a45', 0.9, { o: 0.6 });
  // the hedgerow, with dog-roses
  k.torn((x) => hz + 40 + bumps(x, 30, 7, 5) + Math.sin(x / 70) * 3, '#4f7a4a', { jag: 1.3 });
  for (let i = 0; i < 14; i++) { const x = 10 + i * 27 + k.rnd() * 10; k.dot(x, hz + 44 + k.rnd() * 14, 2, i % 3 ? '#f3c3c6' : '#fbf6ea'); }
  // meadow down to the porch
  k.torn((x) => hz + 70 + Math.sin(x / 120 + 2) * 5, '#9cc47a', { jag: 1.2 });
  for (let i = 0; i < 8; i++) { const x = 20 + i * 46 + k.rnd() * 14, y = hz + 84 + k.rnd() * 26; k.dot(x, y, 2.1, ['#fbf6ea', '#f2c14e', '#c9a0d0'][i % 3]); }
  k.torn((x) => hz + 116 + Math.sin(x / 100 + 5) * 5, '#8ab86c', { jag: 1.2 });
};

SCENE.rainforest_lodge = (k, R) => {
  const hz = R.hz;
  k.torn((x) => hz - 56 + Math.sin(x / 70) * 14 + Math.sin(x / 23) * 3, '#a9d2c2', { jag: 1.3 });
  k.torn((x) => hz - 26 + Math.sin(x / 52 + 2) * 10 + (x > 126 && x < 176 ? -8 : 0), '#7fb8a0', { jag: 1.3 });
  // waterfall in the notch
  k.poly([[146, hz - 36], [158, hz - 36], [162, hz + 14], [144, hz + 14]], '#f2f7f0', { sh: false, jit: 1 });
  k.line([[150, hz - 30], [151, hz + 8]], '#bfe0dc', 1.2, { dash: '6 4' }); k.line([[155, hz - 32], [157, hz + 8]], '#bfe0dc', 1.2, { dash: '4 5' });
  k.torn((x) => hz - 8 + Math.sin(x / 70 + 1) * 5, '#f2f6e8', { o: 0.32, rim: false, jag: 2, bottom: hz + 12 });
  // the canopy, with one palm
  k.torn((x) => hz + 10 + bumps(x, 40, 11, 8) + Math.sin(x / 80) * 4, '#4a9a6c', { jag: 1.3 });
  {
    const x = 86, y = hz - 6, s = 1;
    k.line([[x, y + 34 * s], [x + 3 * s, y]], '#6e5a44', 3 * s, { sh: true });
    for (const a of [-160, -125, -90, -55, -20, 15, 195]) { const r = a * Math.PI / 180, l = 26 * s; k.cut([[x + 3 * s, y, 1], [x + 3 * s + Math.cos(r - 0.25) * l * 0.6, y + Math.sin(r - 0.25) * l * 0.6], [x + 3 * s + Math.cos(r) * l, y + Math.sin(r) * l + 5 * s, 1], [x + 3 * s + Math.cos(r + 0.25) * l * 0.6, y + Math.sin(r + 0.25) * l * 0.6]], '#2f7453', { sh: false, jit: 0.5 }); }
  }
  // the clearing in front of the lodge
  k.torn((x) => hz + 62 + Math.sin(x / 110) * 6, '#5fa877', { jag: 1.2 });
  // big leaves framing the top-left corner
  const leafBig = (x, y, len, ang, col, vein) => {
    const r = ang * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), w = len * 0.3;
    const P = (t, u) => [x + c * len * t - s * w * u, y + s * len * t + c * w * u];
    k.cut([[...P(0, 0), 1], P(0.2, 0.8), P(0.55, 1), P(0.85, 0.6), [...P(1, 0), 1], P(0.85, -0.6), P(0.55, -1), P(0.2, -0.8)], col, { jit: 1 });
    k.line([P(0.03, 0), P(0.95, 0)], vein, 1.4);
    for (const t of [0.3, 0.55, 0.75]) { k.line([P(t, 0), P(t + 0.12, 0.7 * Math.sin(Math.PI * t))], vein, 0.9); k.line([P(t, 0), P(t + 0.12, -0.7 * Math.sin(Math.PI * t))], vein, 0.9); }
  };
  leafBig(-14, 150, 120, -18, '#2f7453', '#4a9a6c');
  leafBig(-10, 96, 104, 14, '#4fa06a', '#2f7453');
  leafBig(-8, 60, 92, 40, '#3f8f62', '#2f7453');
  // heliconia and a bromeliad low on the left, a fern on the right
  {
    const x = 40, b = hz + 116;
    k.line([[x, b], [x - 2, b - 64]], '#2f7453', 2.4);
    for (let i = 0; i < 5; i++) { const y = b - 62 + i * 10, s = i % 2 ? 1 : -1; k.cut([[x - 2, y + 4, 1], [x - 2 + s * 13, y - 2], [x - 2 + s * 16, y - 8, 1], [x - 2 + s * 4, y - 3]], i % 2 ? '#e9683f' : '#f2a03a', { sh: false, jit: 0.4 }); }
    k.cut([[x, b, 1], [x + 18, b - 28], [x + 32, b - 58, 1], [x + 11, b - 30]], '#2f7453', { jit: 0.6 });
  }
  for (const a of [-70, -40, -12, 12, 40, 70]) { const x = 352, y = hz + 112, r = (a - 90) * Math.PI / 180; k.cut([[x - 3, y, 1], [x + Math.cos(r) * 24, y + Math.sin(r) * 20, 1], [x + 3, y, 1]], '#3f8f62', { smooth: false, jit: 0.4, so: 0.14 }); }
  k.torn((x) => hz + 112 + Math.sin(x / 90 + 2) * 5, '#4c9567', { jag: 1.2 });
  fireflies(k, 6, '#d8f6a0');
};

SCENE.outback_station = (k, R) => {
  const hz = R.hz;
  k.torn((x) => hz - 14 + Math.sin(x / 130 + 1) * 4 + (x > 60 && x < 170 ? -10 : 0), '#c79aae', { jag: 1.1 });
  k.torn((x) => hz + Math.sin(x / 150) * 2, '#dd8a58', { jag: 1.1 });
  // windmill
  const wx = 160, wy = hz - 80;
  k.line([[wx, wy], [wx - 15, hz + 14]], '#6b6a68', 2, { sh: true }); k.line([[wx, wy], [wx + 15, hz + 14]], '#6b6a68', 2, { sh: true });
  for (let i = 1; i <= 4; i++) { const y = wy + i * 19, w = i * 3; k.line([[wx - w, y], [wx + w, y]], '#6b6a68', 1.1); }
  for (let i = 0; i < 12; i++) { const a = (i * 30 + 10) * Math.PI / 180; k.cut([[wx + Math.cos(a) * 5, wy + Math.sin(a) * 5, 1], [wx + Math.cos(a - 0.17) * 24, wy + Math.sin(a - 0.17) * 24, 1], [wx + Math.cos(a + 0.17) * 24, wy + Math.sin(a + 0.17) * 24, 1]], i % 2 ? '#c9cfcc' : '#aab3b0', { smooth: false, sh: i % 3 === 0, jit: 0.4, so: 0.12 }); }
  k.dot(wx, wy, 3.4, '#6b6a68');
  k.poly([[wx + 6, wy - 2], [wx + 38, wy - 9], [wx + 38, wy + 8], [wx + 6, wy + 2]], '#c8553d', { jit: 0.5, so: 0.12 });
  // red earth
  k.torn((x) => hz + 16 + Math.sin(x / 120 + 2) * 4, '#d67c4b', { jag: 1.2 });
  // the ghost gum on the left
  const tr = '#f1e9d6';
  k.cut([[38, hz + 96, 1], [46, hz + 30], [38, hz - 20], [32, hz - 70], [44, hz - 72], [52, hz - 24], [62, hz + 28], [66, hz + 96, 1]], tr, { jit: 0.8 });
  k.line([[46, hz - 10], [82, hz - 52], [100, hz - 88]], tr, 6.5, { sh: true, smooth: true });
  k.line([[40, hz - 34], [12, hz - 70], [2, hz - 104]], tr, 5.5, { sh: true, smooth: true });
  for (const [x, y] of [[48, hz + 10], [54, hz + 50]]) k.blob(x, y, 3, 5, '#cfc3ae', { sh: false, n: 6 });
  for (const [x, y, rx, ry, c] of [[40, hz - 106, 46, 22, '#8fa58a'], [104, hz - 102, 34, 18, '#a3b596'], [0, hz - 118, 30, 16, '#a3b596'], [70, hz - 134, 36, 16, '#7f9a80']]) k.blob(x, y, rx, ry, c, { lump: 0.18, n: 11, so: 0.12 });
  // calm red plain down to the porch, a faint track and two clumps of spinifex
  k.torn((x) => hz + 60 + Math.sin(x / 140 + 4) * 5, '#cf7145', { jag: 1.2 });
  for (const dx of [0, 1]) k.line([[226 + dx * 14, hz + 62], [210 + dx * 26, hz + 90], [196 + dx * 40, hz + 124]], '#e6a878', 3.4 + dx * 1.4, { smooth: true, o: 0.6 });
  for (const [x, y, s] of [[120, hz + 86, 1.1], [330, hz + 92, 1.2]]) { k.blob(x, y, 11 * s, 5 * s, '#d9b866', { lump: 0.2, so: 0.12 }); tuft(k, x - 4 * s, y - 2, s, '#b8963f'); tuft(k, x + 5 * s, y - 2, s, '#b8963f'); }
  k.torn((x) => hz + 114 + Math.sin(x / 110 + 1) * 5, '#c5683f', { jag: 1.2 });
};

// ───────────────────────── porch foreground ─────────────────────────
const IRON = '#3b3f45';

function stringLights(k) {
  // pinned along the face of the beam in shallow swags, so they never cross the hooks below it
  const pts = [], n = 36, x0 = 12, x1 = POST_X - 6, swags = 6;
  for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + t * (x1 - x0); pts.push([x, 24 + Math.abs(Math.sin(t * Math.PI * swags)) * 9]); }
  k.line(pts, '#2d2826', 1, { raw: true, smooth: true });
  const cols = ['#ffe08a', '#ffc27a', '#fff0b8', '#ffd0a0'];
  pts.forEach(([x, y], i) => {
    if (i === 0 || i === n || i % 2) return;
    k.glow(x, y + 6, k.tod === 'night' ? 17 : 13, '#ffe39a', k.tod === 'night' ? 0.7 : 0.5);
  });
  pts.forEach(([x, y], i) => {
    if (i === 0 || i === n || i % 2) return;
    k.raw(`<rect x="${f(x - 1.5)}" y="${f(y)}" width="3" height="2.6" fill="#2d2826"/><ellipse cx="${f(x)}" cy="${f(y + 6.2)}" rx="3.4" ry="4.2" fill="${cols[(i / 2) % 4]}"/><ellipse cx="${f(x - 1)}" cy="${f(y + 5)}" rx="1.1" ry="1.6" fill="#fffbe8" opacity=".8"/>`);
  });
}

// the roof edge, dressed per region
function fascia(k, kind, paint, paintD, wood) {
  const band = (y1, col, opt) => k.poly([[-8, -8], [W + 8, -8], [W + 8, y1], [-8, y1 + 0.6]], col, { jit: 0.5, ...opt });
  if (kind === 'shingle') {
    for (let r = 1; r >= 0; r--) for (let x = -14 + r * 11; x < W + 10; x += 22) k.poly([[x, -8 + r * 10], [x + 21.4, -8 + r * 10], [x + 21, 10 + r * 10], [x + 0.6, 10.6 + r * 10]], mix(paint, (x + r) % 3 ? '#5d7780' : '#c6d3d3', 0.22 + ((x * 7 + r * 3) % 5) * 0.05), { jit: 0.7, so: 0.2, sy: 2 });
  } else if (kind === 'viga') {
    const pts = [[-8, -8], [W + 8, -8]];
    for (let x = W + 8; x >= -8; x -= 22) pts.push([x, 18 + Math.sin(x / 31) * 1.4]);
    k.cut(pts.map((p, i) => (i < 2 ? [...p, 1] : p)), paint, { jit: 0.6 });
    k.line([[-8, 6], [W + 8, 5]], '#fffaf0', 1.2, { o: 0.25, raw: true });
  } else if (kind === 'thatch') {
    const pts = [[-8, -8, 1], [W + 8, -8, 1]];
    for (let x = W + 8, i = 0; x >= -8; x -= 6.5, i++) pts.push([x, (i % 2 ? 15 : 22) + k.J(2), 1]);
    k.cut(pts, '#c9a460', { smooth: false, jit: 0.3, so: 0.22 });
    for (let x = -4; x < W + 6; x += 9) k.line([[x + k.J(2), -4], [x + k.J(3), 14 + k.J(3)]], '#a17a45', 0.9, { o: 0.55 });
    k.line([[-8, 6], [W + 8, 5]], '#8a6a3a', 2.2); k.line([[-8, 6], [W + 8, 5]], '#e6cf9a', 1, { dash: '5 6' });
  } else if (kind === 'palm') {
    band(6, '#6e5a44', { so: 0.1 });
    for (let x = -10, i = 0; x < W + 14; x += 13, i++) { const L = 12 + ((i * 7) % 4) * 3, c = ['#8a9a52', '#a89a58', '#6f8a4a', '#b8a868'][i % 4]; k.cut([[x - 7, 0, 1], [x + 7, 0, 1], [x + 5.4, L * 0.6 + 4], [x + k.J(3), L + 6, 1], [x - 5.4, L * 0.6 + 4]], c, { jit: 0.6, so: 0.2, sy: 2 }); }
  } else if (kind === 'tin') {
    const tin = k.pat('stripes', '#c3cac7', '#a3acaa', 7, 0);
    const pts = [[-8, -8, 1], [W + 8, -8, 1]];
    for (let x = W + 8, i = 0; x >= -8; x -= 3.5, i++) pts.push([x, 16 + (i % 2 ? 1.6 : -1.6)]);
    k.cut(pts, tin, { jit: 0.1, so: 0.24 });
    for (const [x, y, r] of [[60, 6, 4], [208, 8, 5], [300, 4, 3.4]]) k.blob(x, y, r * 1.6, r, '#b9623a', { n: 7, sh: false, o: 0.4 });
    k.line([[-8, 19.4], [W + 8, 18.6]], '#8a9391', 3, { sh: true });
  } else {
    band(10, paint, { sh: false });
    for (let x = -3; x < W + 12; x += 18.4) { k.blob(x, 11, 9.4, 8.6, paint, { lump: 0.02, n: 12, so: 0.2, sy: 2 }); k.dot(x, 13.5, 1.6, paintD); }
    band(9.4, paint, { sh: false });
    k.line([[-8, 4], [W + 8, 3.4]], paintD, 1, { o: 0.45, dash: '3 3' });
  }
}

// one little thing on the corner post that says whose porch it is (below the feeder bracket)
function accent(k, kind) {
  const px = POST_X, pw = POST_W, y0 = 236;
  if (kind === 'shingle') {       // net float on a rope
    k.line([[px + 4, y0], [px + 3, y0 + 26]], '#cfc3ae', 1.6); k.blob(px + 3, y0 + 36, 9, 10.4, '#c8553d', { n: 9, so: 0.22 }); k.line([[px - 6, y0 + 35], [px + 12, y0 + 36]], '#fbf6ea', 3);
  } else if (kind === 'viga') {   // chilli ristra
    k.line([[px + 5, y0 - 6], [px + 4, y0 + 6]], '#a9865a', 1.4);
    for (let i = 0; i < 8; i++) { const y = y0 + 8 + i * 6.4, s = i % 2 ? 1 : -1; k.cut([[px + 4, y, 1], [px + 4 + s * 7, y + 3], [px + 4 + s * 5, y + 12, 1], [px + 4 + s * 1.4, y + 5]], i % 3 ? '#c8402f' : '#a2301f', { jit: 0.4, so: 0.18, sy: 1.4 }); }
  } else if (kind === 'thatch') { // a climbing rose low on the post
    k.line([[px + 14, FLOOR_Y - 10], [px + 2, FLOOR_Y - 46], [px + 15, FLOOR_Y - 92], [px + 4, FLOOR_Y - 140]], '#4f7a4a', 2, { smooth: true, sh: true });
    for (const [x, y, a] of [[4, FLOOR_Y - 40, 200], [15, FLOOR_Y - 80, -20], [5, FLOOR_Y - 120, 190]]) { const r = a * Math.PI / 180; k.cut([[px + x, y, 1], [px + x + Math.cos(r - 0.5) * 6, y + Math.sin(r - 0.5) * 6], [px + x + Math.cos(r) * 12, y + Math.sin(r) * 12, 1], [px + x + Math.cos(r + 0.5) * 6, y + Math.sin(r + 0.5) * 6]], '#6f9a5c', { sh: false, jit: 0.4 }); }
    for (const [x, y, r] of [[3, FLOOR_Y - 58, 5], [16, FLOOR_Y - 100, 5.6], [5, FLOOR_Y - 136, 4.8]]) { k.blob(px + x, y, r, r, '#e58fa6', { n: 7, so: 0.2, sy: 1.4 }); k.blob(px + x, y, r * 0.45, r * 0.45, '#f6c9d2', { n: 6, sh: false }); }
  } else if (kind === 'palm') {   // bamboo joints
    for (let y = 92; y < FLOOR_Y - 16; y += 52) { k.line([[px - 1, y], [px + pw + 1, y + 0.6]], '#5b3d2a', 2.6); k.line([[px, y + 3], [px + pw, y + 3.4]], '#c9a878', 1, { o: 0.6 }); }
  } else if (kind === 'tin') {    // lucky horseshoe
    k.raw(`<path d="M${px + 4} ${y0 + 6}a5.4 6 0 1 1 10.4 0" fill="none" stroke="${k.T('#6b6a68')}" stroke-width="2.6" stroke-linecap="round"/>`);
  } else {                        // house number
    k.rect(px + 2.6, y0, 12.8, 16, '#5f9ea0', { jit: 0.4, so: 0.2 }); k.raw(`<text x="${px + 9}" y="${y0 + 12.6}" font-family="Caveat, 'Segoe Print', cursive" font-weight="700" font-size="12" text-anchor="middle" fill="${k.T('#fbf6ea')}">7</text>`);
  }
}

// a hook only where something hangs: a screw hook under the beam, or a chain down to a lower hook
function hook(k, x, y) {
  const chain = y > 60, top = BEAM_Y - 1, col = k.T(IRON);
  let s = `<rect x="${f(x - 3.4)}" y="${top - 2}" width="6.8" height="3.4" rx="1.2" fill="${col}"/>`;
  if (chain) s += `<path d="M${x} ${top}V${y - 8}" stroke="${col}" stroke-width="2.4" stroke-dasharray="3.2 2" fill="none"/>`;
  s += `<path d="M${x} ${chain ? y - 8 : top}V${y - 4.4}a3.5 3.5 0 1 0 3.7 3.6" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round"/>`;
  k.raw(`<g opacity=".2" transform="translate(1.6 2.6)">${s.replaceAll(col, '#1f1820')}</g>${s}`);
}
// the porch swing's chains: two runs from the beam that meet the swing's ring bar
function swingChains(k, x, ringY, wpx) {
  const col = k.T(IRON), top = BEAM_Y - 1, spread = wpx * 0.36, y = ringY + 2;
  let s = '';
  for (const d of [-1, 1]) s += `<rect x="${f(x + d * spread - 3.4)}" y="${top - 2}" width="6.8" height="3.4" rx="1.2" fill="${col}"/><path d="M${f(x + d * spread)} ${top}L${f(x + d * wpx * 0.42)} ${f(y)}" stroke="${col}" stroke-width="2.4" stroke-dasharray="3.2 2" fill="none"/>`;
  k.raw(`<g opacity=".2" transform="translate(1.6 2.6)">${s.replaceAll(col, '#1f1820')}</g>${s}`);
}

function porch(k, R, { rail = true, lights, lamps, items, hooks } = {}) {
  const paint = R.porch.paint, wood = R.porch.wood, kind = R.porch.trim;
  const paintD = mix(paint, '#3b2f2a', 0.18), paintL = mix(paint, '#fffaf0', 0.3), woodD = mix(wood, '#3b2f2a', 0.28), woodL = mix(wood, '#fffaf0', 0.22);
  const lit = lights ?? k.lit;
  // what the placed items need
  const hard = [], pools = [...(lamps || [])];
  for (const it of items || []) {
    const id = it.id || it.itemId; if (!id || it.spot === 'feeder' || it.spot == null) continue;
    const p = porchPlacement(id, it.spot);
    if (id === 'porch_swing') hard.push({ swing: true, x: p.anchor.x * W, y: p.anchor.y * H, w: p.width * W });
    else if (p.mount === 'hang') hard.push({ x: p.anchor.x * W, y: p.anchor.y * H });
    if (id === 'lantern') pools.push({ x: p.anchor.x, y: p.anchor.y, r: p.row ? 0.3 : 0.22 });
  }
  for (const i of hooks || []) { const h = HOOKS[((Number(i) | 0) % 6 + 6) % 6]; hard.push({ x: h[0], y: h[1] }); }

  if (rail) {
    for (let x = 12; x < W; x += 30.5) k.poly([[x, RAIL_Y + 6], [x + 7, RAIL_Y + 6], [x + 7.4, FLOOR_Y - 6], [x - 0.4, FLOOR_Y - 6]], paintD, { jit: 0.5, so: 0.12 });
    k.poly([[-8, FLOOR_Y - 13], [W + 8, FLOOR_Y - 13], [W + 8, FLOOR_Y - 5], [-8, FLOOR_Y - 5]], paint, { jit: 0.6 });
    k.poly([[-8, RAIL_Y], [W + 8, RAIL_Y - 1], [W + 8, RAIL_Y + 10], [-8, RAIL_Y + 11]], paint, { jit: 0.6, so: 0.2 });
    k.line([[-8, RAIL_Y + 2.4], [W + 8, RAIL_Y + 1.6]], '#fffaf0', 1.2, { o: 0.35, raw: true });
  }
  // boards
  k.poly([[-8, FLOOR_Y], [W + 8, FLOOR_Y], [W + 8, H + 8], [-8, H + 8]], wood, { sh: false, jit: 0.5 });
  const boards = 9;
  for (let i = 0; i <= boards; i++) {
    const t = i / boards, xt = t * W, xb = W / 2 + (xt - W / 2) * 1.7;
    if (i % 2 === 0 && i < boards) k.poly([[xt, FLOOR_Y + 3], [(i + 1) / boards * W, FLOOR_Y + 3], [W / 2 + ((i + 1) / boards * W - W / 2) * 1.7, H + 8], [xb, H + 8]], woodL, { sh: false, jit: 0.4, o: 0.5 });
    k.line([[xt, FLOOR_Y + 3], [xb, H + 8]], woodD, 1.2, { o: 0.7 });
    k.dot(xt + (xb - xt) * 0.1 + 5, FLOOR_Y + 14, 1, woodD); k.dot(xt + (xb - xt) * 0.75 + 7, FLOOR_Y + 92, 1.2, woodD);
  }
  k.poly([[-8, FLOOR_Y - 2], [W + 8, FLOOR_Y - 2], [W + 8, FLOOR_Y + 5], [-8, FLOOR_Y + 5]], woodD, { sh: false, jit: 0.5 });
  k.raw(`<path d="M-8 ${FLOOR_Y + 5}H${W + 8}V${FLOOR_Y + 13}L-8 ${FLOOR_Y + 16}Z" fill="#1f1820" opacity=".12"/>`);
  // lamplight on the boards (dusk and night)
  if (k.lit) {
    if (lit) { const g = `${k.uid}w`; k.def(`<linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd98a" stop-opacity=".18"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></linearGradient>`); k.raw(`<rect x="-8" y="${FLOOR_Y + 5}" width="${W + 16}" height="80" fill="url(#${g})"/>`); }
    pools.forEach((l, i) => {
      const g = `${k.uid}l${i}`, x = l.x * W, y = l.y * H;
      k.def(`<radialGradient id="${g}"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".6"/><stop offset=".55" stop-color="#ffd27a" stop-opacity=".24"/><stop offset="1" stop-color="#ffc56e" stop-opacity="0"/></radialGradient>`);
      k.raw(`<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f((l.r || 0.3) * W)}" ry="${f((l.r || 0.3) * W * 0.26)}" fill="url(#${g})"/>`);
    });
  }
  // corner post (right) and the wall pilaster (left edge)
  const px = POST_X, pw = POST_W;
  k.poly([[-8, BEAM_Y - 4], [8, BEAM_Y - 4], [9, FLOOR_Y + 3], [-8, FLOOR_Y + 3]], paint, { jit: 0.5 });
  k.poly([[px, BEAM_Y - 4], [px + pw, BEAM_Y - 4], [px + pw + 1, FLOOR_Y + 3], [px - 1, FLOOR_Y + 3]], paint, { jit: 0.6, so: 0.22 });
  k.line([[px + 4, BEAM_Y + 12], [px + 4.6, FLOOR_Y - 18]], paintL, 2, { o: 0.6 });
  k.poly([[px - 4, FLOOR_Y - 15], [px + pw + 4, FLOOR_Y - 15], [px + pw + 5, FLOOR_Y + 4], [px - 5, FLOOR_Y + 4]], paintD, { jit: 0.5 });
  k.cut([[px, BEAM_Y, 1], [px - 30, BEAM_Y, 1], [px - 14, BEAM_Y + 8], [px - 4, BEAM_Y + 20], [px, BEAM_Y + 36, 1]], paintD, { jit: 0.4 });
  k.poly([[W + 8, BEAM_Y - 4], [W + 8, BEAM_Y + 30], [px + pw, BEAM_Y + 12], [px + pw, BEAM_Y - 4]], paintD, { jit: 0.4, sh: false });
  accent(k, kind);
  // roof beam, then the eave over it
  k.poly([[-8, 18], [W + 8, 17], [W + 8, BEAM_Y - 0.6], [-8, BEAM_Y]], wood, { jit: 0.5, so: 0.24, sy: 3.2 });
  k.line([[-8, BEAM_Y - 3.4], [W + 8, BEAM_Y - 4]], woodD, 1, { o: 0.5 });
  k.poly([[px - 5, BEAM_Y - 4], [px + pw + 5, BEAM_Y - 4], [px + pw + 4, BEAM_Y + 6], [px - 4, BEAM_Y + 6]], paintD, { jit: 0.5 });
  fascia(k, kind, paint, paintD, wood);
  if (lit) stringLights(k);
  // hardware for what actually hangs
  for (const h of hard) if (h.swing) swingChains(k, h.x, h.y, h.w); else hook(k, h.x, h.y);
  // wrought-iron bracket for the feeder
  const [hx, hy] = FEEDER_HOOK, col = k.T(IRON), ay = hy - 20;
  const br = `<path d="M${px + 1} ${ay}H${hx - 2}c-8 0 -9 9 -2.4 9.4" fill="none" stroke="${col}" stroke-width="3.2" stroke-linecap="round"/>`
    + `<path d="M${px + 1} ${ay + 36}C${px - 20} ${ay + 34} ${px - 34} ${ay + 20} ${px - 36} ${ay + 2}" fill="none" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/>`
    + `<path d="M${px - 8} ${ay + 12}a5.4 5.4 0 1 1 -8 -4.6" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="round"/>`
    + `<path d="M${hx + 8} ${ay}V${hy - 4.4}a3.5 3.5 0 1 0 3.7 3.6" transform="translate(-8 0)" fill="none" stroke="${col}" stroke-width="2.2" stroke-linecap="round"/>`
    + `<rect x="${px - 1.6}" y="${ay - 5}" width="4.4" height="46" rx="1.4" fill="${col}"/>`;
  k.raw(`<g opacity=".2" transform="translate(2 3)">${br.replaceAll(col, '#1f1820')}</g>${br}`);
}

// ───────────────────────── public API ─────────────────────────
const svgOpen = (cls, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" class="${cls}" viewBox="0 0 ${W} ${H}" width="100%" height="100%" preserveAspectRatio="xMidYMax slice" aria-hidden="true"${extra}>`;
const pickTime = (t) => (TIMES_OF_DAY.includes(t) ? t : 'day');
const pickRegion = (r) => (REGION[r] ? r : 'eastern_backyard');

export function backdropSVG(regionId, { timeOfDay = 'day', porch: withPorch = true, rail = true, lights, lamps, items, hooks } = {}) {
  const rid = pickRegion(regionId), tod = pickTime(timeOfDay), R = REGION[rid];
  const k = kit(rid, tod);
  sky(k, R);
  SCENE[rid](k, R);
  // night: a soft veil so the ground sits back behind the porch
  if (tod === 'night') k.raw(`<rect x="-8" y="${R.hz + 40}" width="${W + 16}" height="${H}" fill="#0f1530" opacity=".1"/>`);
  fibres(k);
  if (withPorch) { const kp = kit(rid + ':porch', tod); porch(kp, R, { rail, lights, lamps, items, hooks }); const p = kp.out(); k.raw((p.defs ? `<defs>${p.defs}</defs>` : '') + p.body); }
  const { defs, body } = k.out();
  return `${svgOpen('backdrop-art', ` data-region="${rid}" data-time="${tod}" style="display:block"`)}${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>`;
}

export function porchSVG({ regionId, timeOfDay = 'day', rail = true, lights, lamps, items, hooks } = {}) {
  const rid = pickRegion(regionId), tod = pickTime(timeOfDay);
  const k = kit(rid + ':porch', tod);
  porch(k, REGION[rid], { rail, lights, lamps, items, hooks });
  const { defs, body } = k.out();
  return `${svgOpen('porch-art', ` data-region="${rid}" data-time="${tod}" style="display:block"`)}${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>`;
}
